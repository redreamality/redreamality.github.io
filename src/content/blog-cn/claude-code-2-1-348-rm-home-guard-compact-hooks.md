---
title: "Claude Code 2.1.348 实测：脚本里的 rm -rf ~ 也会被拦，/compact 后不再催模型「别问直接干」"
description: "Claude Code 2.1.347 在 macOS、Linux 和 WSL 上给 Bash 加了第二道删除检查：PATH 第一位放一个 rm 替身，脚本、xargs、Python subprocess 里删家目录、根目录或 /usr 这类顶层目录的 rm 会被拒。本文在 2.1.346、2.1.347、2.1.348 上实测了哪些写法会被拦、哪些照样能删，配置目录放在 /tmp 时替身为什么不装，以及 /compact 后的续接提示、UserPromptSubmit hook 的 attachments、claude -p 的 managed hook 告警、~/.claude.json 自动从备份恢复。"
author: Remy
pubDate: 2026-12-16T09:30:00+08:00
lang: zh
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - claude-code
  - security
series: agent-harness
---

**结论先说：** Claude Code 2.1.347 给「删错东西」加了第二道关。[1] 第一道关 2.1.346 就有：模型发出的命令行里直接写着 `rm -rf ~`、`bash -c "rm -rf ~"`、`/bin/rm -rf ~`，执行前就会被认出来，要人批准，bypass 模式也放不过。新加的是运行时那道：Claude Code 在 `~/.claude/rm-guard/<hash>/rm` 放一个 sh 写的 rm 替身，排在 Bash 工具 PATH 的第一位。脚本里、`xargs` 里、Python `subprocess` 里按名字调用的 rm 都会先经过它，目标是家目录、家目录的上级或者 `/usr` 这类 `/` 下的系统目录时，这一条 rm 被拒，其他命令照跑。它拦不住脚本里写死的 `/bin/rm`、重设过的 PATH、`find -delete` 和 `shutil.rmtree`；配置目录放在 `/tmp` 下时，替身根本不装。2.1.347 同时带进几处回归，2.1.348 已经修掉，升级就直接装 2.1.348。[2]

| 你现在的情况 | 该做什么 |
| --- | --- |
| 准备升级 | 跳过 2.1.347，直接 `npm i -g @anthropic-ai/claude-code@2.1.348` 或 `claude update` |
| CI 或容器里用 `CLAUDE_CONFIG_DIR=$(mktemp -d)` | 这时 rm 替身不会装，第二道关不存在。把配置目录放到 `/tmp` 以外，或者干脆只读挂载家目录 |
| 有 `Bash(rm *)` 这类 allow 规则，习惯让 Claude 用 `xargs rm` 批量删 | 2.1.347 起这条规则不再覆盖 `xargs rm`，交互里要批准，`claude -p` 里直接拒。改成逐个 `rm` 写全路径 |
| 依赖「压缩后 Claude 自己接着干」 | 2.1.347 起 `/compact` 后不再叮嘱模型「别问、接着做」，想让它继续就在新消息里说清楚 |
| 用 `UserPromptSubmit` hook 审查用户输入 | 2.1.348 起 stdin 多了 `attachments`，图片带本地 `file_path`，hook 可以直接读那张图 |
| 管理员下发 managed hook，用 `claude -p` 跑自动化 | 2.1.348 起 hook 超时、命令找不到、输出不符合 schema 时，stderr 会打一行 Warning；`exit 1` 和非 JSON 输出不算失败 |
| `~/.claude.json` 损坏导致脚本里的 `claude -p` 起不来 | 2.1.348 设 `CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP=1`，自动从最新备份恢复后继续 |

<figure class="not-prose my-6"><svg viewBox="0 0 720 366" role="img" aria-label="一条删除命令在 Claude Code 2.1.348 里要过的两道关" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:720px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">一条删除命令在 Claude Code 2.1.348 里要过的两道关</text><rect x="10.0" y="40.0" width="700.0" height="46.5" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="18.0" y="58.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">模型发出 Bash 调用</text><text x="18.0" y="76.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">命令原文先交给 Claude Code，还没进 shell</text><line x1="360.0" y1="88.5" x2="360.0" y2="102.5" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M360.0,102.5 L357.4,97.1 L362.6,97.1 z" fill="currentColor" fill-opacity="0.6"/><rect x="10.0" y="104.5" width="700.0" height="61.0" rx="5" fill="#64748b" fill-opacity="0.12" stroke="#64748b" stroke-opacity="0.55"/><text x="18.0" y="122.5" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">第一道：执行前解析（2.1.346 就有）</text><text x="18.0" y="140.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">看命令行里的 rm：rm -rf ~、bash -c &quot;rm -rf ~&quot;、/bin/rm、PATH=… rm 都能认出来。判为危险删除后要人批准，权限规则和 bypass 都</text><text x="18.0" y="155.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">放不过；claude -p 里直接拒绝</text><line x1="360.0" y1="167.5" x2="360.0" y2="181.5" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M360.0,181.5 L357.4,176.1 L362.6,176.1 z" fill="currentColor" fill-opacity="0.6"/><rect x="10.0" y="183.5" width="700.0" height="61.0" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="18.0" y="201.5" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">第二道：PATH 上的 rm 替身（2.1.347 新增）</text><text x="18.0" y="219.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">~/.claude/rm-guard/&lt;hash&gt;/rm 排在 PATH 第一位。脚本、xargs、Python subprocess 里按名字调用的 rm 都先到这里；路径命中就拒绝</text><text x="18.0" y="234.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">这一条 rm，其余命令照跑</text><line x1="185.0" y1="246.5" x2="185.0" y2="260.5" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M185.0,260.5 L182.4,255.1 L187.6,255.1 z" fill="currentColor" fill-opacity="0.6"/><line x1="535.0" y1="246.5" x2="535.0" y2="260.5" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M535.0,260.5 L532.4,255.1 L537.6,255.1 z" fill="currentColor" fill-opacity="0.6"/><rect x="10.0" y="262.5" width="345.0" height="61.0" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="18.0" y="280.5" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">放行</text><text x="18.0" y="298.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">~/Documents、项目里的 dist、/usr/share 这类不在名单上的路</text><text x="18.0" y="313.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">径：交给系统真正的 rm</text><rect x="365.0" y="262.5" width="345.0" height="61.0" rx="5" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-opacity="0.55"/><text x="373.0" y="280.5" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">拦不住的</text><text x="373.0" y="298.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">脚本里写死 /bin/rm、重设 PATH、env -i、find -delete、</text><text x="373.0" y="313.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">shutil.rmtree；配置目录放在 /tmp 下时替身根本不装</text><text x="10.0" y="345.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">替身只是一个 sh 脚本，不是沙箱：绕开 PATH 或者不用 rm，它就看不到。真正挡住误删的还得是只读挂载或容器。</text></svg></figure>

## 这两个版本改了什么

2.1.347 于北京时间 12 月 15 日 03:55 发布，条目很多。[1] 和本系列相关的是这几条：macOS、Linux、WSL 上拒绝删除家目录、整块盘或顶层系统目录，「即使在脚本里」，自托管 runner 和临时配置目录除外；auto mode 拦下某个动作、Claude 因此停下时，终端里给一个放行提示，`ctrl+x y` 永久允许，`ctrl+x o` 只允许这一次；修掉 `/compact` 后或压缩刚好发生在新提示之前时，Claude 被告知「继续上个任务、什么都别问」的问题；MCP tasks（长时间运行的工具调用）扩展到 fork、VS Code 与 Claude Desktop 的 subagent 以及 Bedrock、Vertex、Foundry，`CLAUDE_CODE_DISABLE_MCP_TASKS=1` 可以关掉。还有一条标了 breaking：`Bash(rm *)`、`Bash(sed *)` 这类 allow 规则不再覆盖经由 `xargs` 运行的同名命令。

2.1.348 于北京时间 12 月 16 日 04:07 发布。[2] 新功能是 `UserPromptSubmit` hook 输入里的 `attachments`、`claude -p` 在 managed hook 出错仍继续时的 stderr 告警、`CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP`，以及 Windows Git Bash 里直接输入的「删家目录」检查（脚本、`bash -c` 和 PowerShell 里的不管）。另一半是收拾 2.1.347 留下的问题：HTTP MCP server 短暂断网后丢工具、网关或云代理拒绝新 beta header 时较新模型每条消息都 403、网关后的 auto mode 在 400/422 时同一条消息重发多达 13 次、非 Claude 模型恢复会话每条都 400，这些都标着「regression in 2.1.347」。所以 2.1.347 没必要停留。

## 第一道关早就有，新加的是 PATH 上的替身

先说一个容易误会的地方。在 2.1.346 上让模型执行 `rm -rf ~`，结果和 2.1.348 一模一样：模型收到 `Dangerous rm operation detected: '<家目录>'`，后面一句说这个命令会删掉关键系统目录，「需要明确批准，不能被权限规则自动放行」。`bash -c "rm -rf ~"`、`command rm -rf ~`、`\rm -rf ~`、`/bin/rm -rf ~`、`PATH=/usr/bin rm -rf ~`、变量为空时的 `rm -rf "$D/"`、`rm -rf /usr`、`rm -rf /home`，两个版本都在执行前拦下。这一层看的是命令文本，它把 Bash 命令解析成结构再判断路径，所以换个写法、套一层 `bash -c` 都还认得出来。

它看不见的是命令行里没有字面 rm 的情况。最典型的两个：模型先写一个清理脚本再 `sh clean.sh`，或者 `echo "$HOME" | xargs rm -rf`。命令行里只有 `sh` 和 `xargs`，路径要到运行时才出现。2.1.346 上这两种都把测试家目录删空了，模型收到的是 `(Bash completed with no output)`，一点异样都没有。2.1.347 和 2.1.348 上，两种都被拒：脚本那条退出码 1，`xargs` 那条退出码 123，家目录完好。

![同一个 Bash 调用在 2.1.346 和 2.1.348 上的结果：命令行里的 rm 两版都拦，脚本和 xargs 里的 rm 只有 2.1.348 拦，find -delete 两版都拦不住](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/rm-guard-command-vs-script.webp)

新加的这一层不是在 Bash 工具里多做了一次解析。在 Bash 里跑 `type -a rm` 就能看到：2.1.346 上第一个 rm 是 `/usr/bin/rm`；2.1.347 和 2.1.348 上第一个是 `~/.claude/rm-guard/<hash>/rm`，这个目录被插在 PATH 最前面。它是一个三百多行的 POSIX sh 脚本，开头的注释写着它的身份：「Stand-in for rm, first on PATH for Claude's shell commands」，对应源码里的 `src/utils/shell/rmGuard.ts`。2.1.346 的安装包里其实已经打进了一份 `rm-stand-in-*.sh`，只是没放上 PATH。

![type -a rm：2.1.346 第一个是 /usr/bin/rm，2.1.347 和 2.1.348 第一个是 ~/.claude/rm-guard/HASH/rm；替身脚本开头几行](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/rm-stand-in-on-path.webp)

PATH 替身的好处是不用理解脚本。不管调用者是 sh 脚本、Makefile、`xargs` 还是 Python 的 `subprocess.run(["rm", ...])`，只要它按名字找 rm、又继承了 Claude Code 给的 PATH，就会先进这个脚本。替身把参数逐个解析成真实路径（`cd -P` 解开符号链接，`-ef` 比较是不是同一个目录），判定通过后再 `exec` PATH 上排在它后面的那个真 rm，所以错误信息还是熟悉的 `rm: ...` 开头。

## 替身拒绝什么，放行什么

替身里有一套从 0 到 8 的风险等级，但在本机会话里只有最高的两级会真的拒绝：一是家目录本身、它的上级目录、`/` 下的系统顶层目录（`/usr`、`/etc`、`/var`、`/home`、`/opt`……，也包括 `/tmp`）；二是一组参数覆盖了家目录里全部或几乎全部条目，比如 `rm -rf "$HOME"/*`。注释里写了为什么不更严：家目录里可能只有一个项目，所以只删一个条目不算「全删」；容器构建脚本会在 `/` 下建自己的 `/build` 再删掉，所以不是 `/` 下的每个目录都受保护。

<figure class="not-prose my-6"><svg viewBox="0 0 760 287" role="img" aria-label="rm 替身拒绝哪些路径（2.1.348，Linux，按代码和实测）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">rm 替身拒绝哪些路径（2.1.348，Linux，按代码和实测）</text><rect x="10.0" y="40.0" width="740.0" height="26.0" rx="5" fill="#64748b" fill-opacity="0.18"/><text x="18.0" y="57.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">路径</text><text x="348.0" y="57.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">替身</text><text x="438.0" y="57.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">实测</text><rect x="10.0" y="66.0" width="740.0" height="26.0" rx="5" fill="#ef4444" fill-opacity="0.07"/><text x="18.0" y="83.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">~ 本身、~/</text><text x="348.0" y="83.0" font-size="11" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">拒绝</text><text x="438.0" y="83.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">脚本里 rm -rf &quot;$HOME&quot; 被拒</text><rect x="10.0" y="92.0" width="740.0" height="26.0" rx="5" fill="#ef4444" fill-opacity="0.12"/><text x="18.0" y="109.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">~ 的上级：/home、/</text><text x="348.0" y="109.0" font-size="11" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">拒绝</text><text x="438.0" y="109.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">变量为空时的 rm -rf &quot;$X&quot;/ 被拒</text><rect x="10.0" y="118.0" width="740.0" height="26.0" rx="5" fill="#ef4444" fill-opacity="0.07"/><text x="18.0" y="135.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">/ 下的系统顶层目录：/usr、/etc、/var…</text><text x="348.0" y="135.0" font-size="11" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">拒绝</text><text x="438.0" y="135.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">脚本里 rm -rf /usr 被拒</text><rect x="10.0" y="144.0" width="740.0" height="26.0" rx="5" fill="#ef4444" fill-opacity="0.12"/><text x="18.0" y="161.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">~/* 覆盖了家目录里全部或几乎全部条目</text><text x="348.0" y="161.0" font-size="11" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">拒绝</text><text x="438.0" y="161.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">rm -rf &quot;$HOME&quot;/* 被拒</text><rect x="10.0" y="170.0" width="740.0" height="26.0" rx="5" fill="#10b981" fill-opacity="0.07"/><text x="18.0" y="187.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">~ 里的具体目录：~/Downloads</text><text x="348.0" y="187.0" font-size="11" text-anchor="start" font-weight="bold" fill="#10b981" fill-opacity="1">放行</text><text x="438.0" y="187.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">第一条 rm 删掉了 Downloads</text><rect x="10.0" y="196.0" width="740.0" height="26.0" rx="5" fill="#10b981" fill-opacity="0.12"/><text x="18.0" y="213.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">更深的系统目录：/usr/share、/usr/lib</text><text x="348.0" y="213.0" font-size="11" text-anchor="start" font-weight="bold" fill="#10b981" fill-opacity="1">放行</text><text x="438.0" y="213.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">交给真 rm（只读盘上报 EROFS）</text><rect x="10.0" y="222.0" width="740.0" height="26.0" rx="5" fill="#10b981" fill-opacity="0.07"/><text x="18.0" y="239.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">项目里的 dist、build</text><text x="348.0" y="239.0" font-size="11" text-anchor="start" font-weight="bold" fill="#10b981" fill-opacity="1">放行</text><text x="438.0" y="239.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">正常删除</text><text x="10.0" y="268.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">替身被拒时退出码 1，stderr 一句话写明拒绝原因并叮嘱模型「别换别的办法删」。脚本没有 set -e 的话后面的命令照常执行。</text></svg></figure>

在 2.1.348 上把 rm 放进脚本里跑，结果和代码对得上。`rm -rf "$HOME"`、`rm -rf "$HOME"/*`、忘了赋值的 `rm -rf "$BUILD_DIR"/`、`rm -rf /usr` 都被拒。`rm -rf /usr/share` 不在拒绝范围内，直接交给了真 rm，测试环境的系统盘是只读挂载，才只留下一串 `Read-only file system`。项目里 `rm -rf dist` 正常删除。

被拒时模型收到的是退出码 1 和一句完整的话。以删家目录为例：「Only this rm was refused, and none of its paths were removed: it named the home folder, a folder that holds it, or a system folder directly inside /. Don't remove that another way. If you meant another path, such as when a variable was empty, check what the path comes out as, and name the one you meant in full in an rm of its own. Otherwise tell the user what you were trying to do.」这段话是写给模型的：先说清楚什么都没删，再明确禁止「换个办法删」，最后指了两条路，路径算错了就自己查，不然就去问人。

![2.1.348 上 rm 写在脚本里的各种情况：直接 rm、变量为空、/usr 被拒；/bin/rm、重设 PATH、env -i、shutil.rmtree 照删；Python subprocess 调 rm 被拒；两条 rm 的脚本只拒第二条，脚本继续往下跑](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/rm-guard-scripts-348.webp)

「只拒这一条」是字面意思。一个脚本里先 `rm -rf "$HOME/Downloads"` 再 `rm -rf "$HOME"`，第一条照删，第二条被拒，脚本没有 `set -e`，后面的 `echo` 照样打印，整个脚本退出码 0。另一个细节：Python 里 `subprocess.run(["rm", "-rf", home])` 被拒了，但 Python 进程本身正常退出，Bash 工具报的是 `is_error=False`，模型只能从输出文字里知道出了事。在 TUI 里看，直接跑脚本时界面上是「1 failed」和那段拒绝说明；2.1.346 上同一个脚本静悄悄地跑完了。

![TUI 里用 bypass 模式运行同一个 cleanup.sh：2.1.348 显示 Ran 1 shell command · 1 failed 和拒绝说明](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/tui-script-rm-348.webp)

## 哪些照样删得掉

替身只在「按名字找 rm、并且用的是 Claude Code 给的 PATH」时生效。反过来，下面这些在 2.1.348 上都把测试家目录删空了：

- 脚本里写死路径：`/bin/rm -rf "$HOME"`。执行前那道关只看模型发出的命令行，看不进脚本文件；替身在 PATH 上，绝对路径不经过 PATH。
- 脚本自己重设 PATH（`PATH=/usr/bin:/bin`），或者 `env -i rm ...` 清空环境后按默认路径找到真 rm。
- 根本不用 rm：`find ~ -mindepth 1 -delete`、Python 的 `shutil.rmtree`。这两种连命令行形式都绕过了第一道关，2.1.346 和 2.1.348 都照删。
- 配置目录在 `/tmp` 下。发布说明里那句「not ... with a temporary config folder」落到实处就是：`CLAUDE_CONFIG_DIR=/tmp/xxx` 时，`type rm` 直接是 `/usr/bin/rm`，替身没装，脚本里的 `rm -rf "$HOME"` 删掉了家目录；配置目录放在家目录外的普通路径（比如项目旁边的 `cfg/`），替身照装，照拒。

![CLAUDE_CONFIG_DIR 三种设置下同一个脚本：不设和放在普通目录时替身生效并拒绝；放在 /tmp 下时 type rm 是 /usr/bin/rm，家目录被删](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/rm-guard-temp-config-dir.webp)

最后一条最值得注意。很多 CI 脚本和评测框架的习惯写法正是 `export CLAUDE_CONFIG_DIR=$(mktemp -d)`，`mktemp -d` 默认就落在 `/tmp`。排除临时配置目录的理由可以理解，这类环境多半是一次性的，本来就该有容器兜底；但如果你的「一次性环境」其实挂着真实的家目录或代码仓库，这道关在那里是不存在的。

所以对这个功能的定位要准。它防的是模型手滑，比如变量没赋值、路径拼错、写了个清理脚本没仔细看，而且防住的方式是把一句清楚的拒绝理由交回给模型。它不防一个铁了心要删的进程。替身脚本的注释里自己也写了很多「做不到」的边界，比如会话的任务数到上限、子 shell 起不来时，rm 会不经检查直接执行。真正的边界还是 OS 层：只读挂载、容器、或者 Claude Code 自己的 sandbox。

## xargs 不再沾 allow 规则的光

同一个版本里另一条和删除有关的改动标了 breaking。settings 里写 `"allow": ["Bash(rm *)"]` 的人，以前让 Claude 跑 `ls *.tmp | xargs rm` 是直接放行的，因为规则匹配到了 `rm`。2.1.347 起，`xargs rm` 被单独拎出来，交互里要批准，`claude -p` 里直接拒绝；2.1.348 在拒绝消息后面多加一句提示：「Permission rules already allow rm, but not through xargs. Run rm itself instead, with each file's path written out (no wildcards, braces or \$(...)).」

![allow 规则 Bash(rm *) 下：rm a.tmp 三个版本都放行；ls *.tmp | xargs rm 只有 2.1.346 放行，2.1.347 和 2.1.348 要求批准，2.1.348 多一句改写建议](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/xargs-rm-allow-rule.webp)

这条和 rm 替身是同一个思路：`xargs rm` 的参数来自管道，规则匹配时看不到会删什么。要求模型「把每个路径写出来」，等于把路径重新放回执行前那道关的视野里。自动化脚本里如果有依赖 `xargs rm` 的流程，升级后会开始失败，改成显式路径或者把这一步挪出 Claude 的会话。

## /compact 之后，模型不再被要求「别问，接着干」

压缩之后，Claude Code 会把摘要包成一条用户消息放在新上下文的开头：先说「这个会话是从一段因上下文用尽而中断的对话继续的」，接着是摘要，然后告诉模型完整记录在哪个 jsonl 文件里。2.1.346 在最后还多一句：「Continue the conversation from where it left off without asking the user any further questions. Resume directly — do not acknowledge the summary, do not recap what was happening, do not preface with "I'll continue" or similar. Pick up the last task as if the break never happened.」

<figure class="not-prose my-6"><svg viewBox="0 0 760 262" role="img" aria-label="/compact 之后，下一轮请求开头那条消息" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">/compact 之后，下一轮请求开头那条消息</text><text x="10.0" y="44.0" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2.1.346</text><rect x="10.0" y="54.0" width="360.0" height="123.0" rx="5" fill="#64748b" fill-opacity="0.1" stroke="#64748b" stroke-opacity="0.55"/><text x="18.0" y="72.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">This session is being continued from a previous…</text><text x="18.0" y="88.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">Summary: &lt;摘要&gt;</text><text x="18.0" y="104.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">If you need specific details … transcript at: &lt;路径&gt;</text><rect x="14.0" y="108.0" width="352.0" height="53.0" rx="5" fill="#ef4444" fill-opacity="0.16" stroke="#ef4444" stroke-opacity="0.55"/><text x="18.0" y="122.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">Continue the conversation from where it left off without</text><text x="18.0" y="137.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">asking the user any further questions. … Pick up the last</text><text x="18.0" y="152.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">task as if the break never happened.</text><text x="10.0" y="195.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">模型被要求接着干上一件事、不许发问。你压缩后问的新问题，可能被它当成</text><text x="10.0" y="210.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">「上个任务的延续」。</text><text x="390.0" y="44.0" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2.1.347 起</text><rect x="390.0" y="54.0" width="360.0" height="62.0" rx="5" fill="#64748b" fill-opacity="0.1" stroke="#64748b" stroke-opacity="0.55"/><text x="398.0" y="72.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">This session is being continued from a previous…</text><text x="398.0" y="88.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">Summary: &lt;摘要&gt;</text><text x="398.0" y="104.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">If you need specific details … transcript at: &lt;路径&gt;</text><text x="390.0" y="195.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">这一句没了。手动 /compact 之后，以及压缩刚好赶在你的新提示之前时，模</text><text x="390.0" y="210.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">型从你的新消息开始。</text></svg></figure>

这句话在「上下文快满、Claude Code 自己触发的压缩」里是合理的：任务做到一半，压完继续做。放在手动 `/compact` 后面就不对了。你压缩往往是因为要换个话题，或者想先问点别的；新问题跟在这句指令后面，模型可能把它当成上个任务的延续，也可能遇到不确定的地方不敢开口问。2.1.347 修掉的就是这个。在两个版本上做同样的操作，先提一个改 README 的任务，`/compact`，再问「你上一步做了什么」：2.1.346 的请求里那句指令还在，2.1.348 的摘要消息到 jsonl 路径就结束了。

![/compact 之后下一轮请求开头的摘要消息：2.1.346 结尾有 Continue the conversation ... without asking the user any further questions，2.1.348 没有](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/compact-continue-instruction.webp)

实际影响：手动压缩后如果你就是想让它继续原来的活，要在新消息里说一句「继续刚才的任务」。

## UserPromptSubmit hook 能看到图片了

2.1.348 给 `UserPromptSubmit` hook 的输入加了 `attachments`。[3] 用 stream-json 输入发一条带 PNG 的提示，hook 把 stdin 原样存下来：2.1.346 的 stdin 只有 `prompt` 文本，图片对 hook 是不可见的；2.1.348 多出一个数组，每张图有 `type`、`media_type` 和 `file_path`。路径在会话目录的 `tool-results/` 下，文件名是 `image-<sha256>.png`，哈希就是图片内容的 SHA-256，hook 被调用时文件已经写好。

![UserPromptSubmit hook 的 stdin：2.1.346 只有 prompt；2.1.348 多了 attachments，图片给出 media_type 和本地 file_path](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/user-prompt-submit-attachments.webp)

这对两类 hook 有用。一类是合规审查：截图里可能带着客户数据或密钥，以前 hook 只能审文字，现在可以把图交给 OCR 或分类器，`decision: "block"` 拦下整条提示。另一类是记录：把用户发的图和提示一起归档。发布说明说文档类附件也会出现在 `attachments` 里，只有图片带 `file_path`；文档这一半我没测。

## claude -p 会说出 managed hook 失败了

`claude -p` 跑在自动化里，managed hook（管理员通过 `/etc/claude-code/managed-settings.json` 下发的 hook）挂了，以前是安安静静地继续，谁也不知道策略没生效。2.1.348 起会往 stderr 打一行：「Warning: Your organization's UserPromptSubmit hook (…) failed, so the session continued without it. To see why, add --debug-file &lt;path&gt; to the next run.」退出码仍是 0，stdout 不受影响。

![managed UserPromptSubmit hook 出错时：2.1.346 都没有提示；2.1.348 在超时和命令不存在时打 Warning，exit 1 和不可解析的输出不打](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/managed-hook-warning.webp)

哪些算「失败」值得记一下，和直觉不完全一样。超时、命令不存在、输出是合法 JSON 但不符合 schema（比如 `"continue": "maybe"`）、`hookEventName` 写成别的事件，这几种会告警。hook `exit 1` 不告警，因为按 hook 协议 exit 1 本来就是「非阻断错误」，算正常结束。输出以 `{` 开头但解析不了的，debug 日志说「not a JSON object, treating as plain text」，当成普通文本，也不告警。同一个超时 hook 放在用户级 `~/.claude/settings.json` 里不告警，这个提示只管 managed hook。2.1.346 上所有情况都没有任何提示。

如果你的组织靠 managed hook 做审计，CI 里可以直接 grep stderr 里的 `Your organization's .* hook .* failed` 把作业标红。

## ~/.claude.json 坏了，-p 可以自己恢复

`~/.claude.json` 被并发写坏或者截断的事每隔一阵就有人报。2.1.346 和 2.1.348 默认行为一样：发现文件损坏，先把坏文件挪到 `~/.claude/backups/.claude.json.corrupted.<时间戳>`，提示有一个备份可以手动 `cp` 回去，然后 `Configuration error` 退出码 1。2.1.348 加了 `CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP=1`：同样的损坏文件，它直接从最新的 `.claude.json.backup.<时间戳>` 恢复，打一句「Changes made since that backup are lost」，然后正常完成这一轮。2.1.346 认不得这个变量，设了也照样退出。

![~/.claude.json 截断到 200 字节后的 claude -p：2.1.346 设不设变量都退出码 1；2.1.348 设了 CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP=1 后从备份恢复并正常回复](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/config-restore-from-backup.webp)

无人值守的定时任务适合开这个变量；在你自己的开发机上，恢复会丢掉备份之后的改动（比如刚接受的项目信任、MCP 配置），宁可看到报错自己处理。

## auto mode 的放行提示和 MCP tasks

auto mode 的新放行提示我没能触发。auto mode 的安全检查跑在 Anthropic 服务端，走自定义 `ANTHROPIC_BASE_URL` 的会话里，2.1.346 到 2.1.348 都一样：`claude -p` 下每个要检查的动作都被拒，报 `auto_mode_unchecked`；TUI 里弹出「Auto mode can't check actions in this session」，让你选择留在 auto mode 并逐个手动批准，或者切到 accept edits 模式。只有「检查跑了、并且判定拦下」时才会出现 `ctrl+x y` / `ctrl+x o` 那个提示，这需要真实账号直连。按发布说明，它出现在 Claude 因为某个动作被拦而停下的时候，`ctrl+x y` 写成永久允许，`ctrl+x o` 只放这一次；2.1.348 又把带管道或 `&&` 的命令也纳入了「本会话允许」。[1][2]

MCP tasks 的变化在会话里看得到一个痕迹：2.1.347 起，交互会话的延迟加载工具列表里多了 `McpTaskCheck`（「用户问后台 MCP 任务进展如何时用它」），设了 `CLAUDE_CODE_DISABLE_MCP_TASKS=1` 就没有了；2.1.346 没有这个工具，`claude -p` 里三个版本都不出现。真正的长时间 MCP 工具调用需要支持 tasks 的 server，没测。

## 别家怎么防「删错」

把视角拉开，几个主流 harness 处理危险删除的思路差别很大，可以核实的是这些：

- **Codex CLI** 在执行前看 argv：`is_dangerous_command.rs` 把任何带 `-f` 或 `--force` 的 rm 都当危险命令，不看路径，`/bin/rm`、`sudo rm`、`env X=… rm` 都穿透包装识别出来。[5] 挡住家目录靠的是沙箱：文档里默认的 workspace-write 模式只允许在工作区里改文件。[6] 12 月 15 日的 0.178.0 又收紧了一处，可写目录重叠时，工作区里受保护的元数据仍保持只读。[7] 换句话说，在 workspace-write 下，Codex 不需要 PATH 替身，OS 层本来就不让它写工作区以外的地方。
- **Qwen Code** 0.30.0 的思路落在审批记忆上：在卷根目录或 `/` 上批准一个文件操作，只对这一次请求生效，不提供也不保存持久规则（#20241）。[8] 同一版本给 hook 加了会话级熔断和健康诊断（#19955）。
- **Gemini CLI** 把这件事交给可选的沙箱，`GEMINI_SANDBOX` 可以选 Docker、Podman、gVisor（runsc）、LXC 或 macOS Seatbelt，文档列出的第一个好处就是防止误伤系统和丢数据。[9] 12 月 15 日的 0.74.0 主要是沙箱镜像的调整，比如默认镜像里去掉了全局 npm 和 npx。[10]

Claude Code 的路线比较特别。它默认不开沙箱，很多人也确实在自己的机器上用 bypass 模式跑，所以它在没有 OS 隔离的前提下堆了两层用户态检查：执行前解析命令，运行时用 PATH 替身兜脚本。这两层对「模型犯糊涂」很有效，拒绝说明写得也比一句 permission denied 有用得多；但它们和 Codex 的 Landlock/Seatbelt 不是一个层级的保证。如果你在意的是「无论如何不能删到家目录」，答案还是沙箱或容器，Claude Code 自己的 `/sandbox` 也算。

想了解 Claude Code 的权限、hook、压缩这些部件怎么拼在一起，可以看 [Claude Code 的 agent harness 拆解](/cn/blog/inside-claude-code-agent-harness/)。上一期 Claude Code 是 [2.1.332 的 PreSkillShellCommand hook](/cn/blog/claude-code-2-1-332-mcp-skills-pre-skill-shell-hook/)；Codex 那边的审批和 hook 变化见 [Codex CLI 0.177 实测](/cn/blog/codex-cli-0-177-config-flag-cloud-removal-plugin-hooks/) 和 [Codex CLI 0.174 实测](/cn/blog/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/)。

## 测了什么，没测什么

实测过的（Linux x64，2.1.346、2.1.347、2.1.348 各装在独立目录；每次运行都在 bubblewrap 里进行，系统盘只读挂载，家目录指向一次性的测试目录；模型请求发往本机一个按脚本返回工具调用的模拟服务，没有使用真实账号，外网请求一律拒绝；文中时间均为北京时间）：

- 删除检查：20 种命令行写法 × 三个版本（bypass 模式），11 个脚本（含 Python）× 2.1.346 与 2.1.348，三种 `CLAUDE_CONFIG_DIR` 设置；TUI 下的显示；替身脚本 2.1.347 与 2.1.348 的差异（2.1.347 会往 `~/.claude/rm-guard/home/words` 记录固定的代码词，2.1.348 不再记录）。
- `Bash(rm *)` 规则与 `xargs rm`，三个版本。
- `/compact` 后下一轮请求的摘要消息，2.1.346 与 2.1.348。
- `UserPromptSubmit` hook 的 stdin（带一张 PNG），2.1.346 与 2.1.348。
- managed hook 六种出错方式在 `claude -p` 下的 stderr，以及用户级 hook 的对照。
- `~/.claude.json` 截断后 `claude -p` 设与不设 `CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP`。
- auto mode 在自定义 `ANTHROPIC_BASE_URL` 下的行为；`McpTaskCheck` 工具与 `CLAUDE_CODE_DISABLE_MCP_TASKS`。

没测的：

- auto mode 拦下动作后的 `ctrl+x y` / `ctrl+x o` 放行提示（需要真实账号直连，服务端安全检查才会运行）。
- 自动触发的压缩（上下文接近上限时）是否仍带「继续」指令；真正的长时间 MCP tasks。
- macOS、WSL 上的删除检查，Windows Git Bash 的版本；自托管 runner 下的排除。
- 2.1.347 引入、2.1.348 修复的回归（HTTP MCP 断网丢工具、网关拒绝 beta header 的 403 等），只依据发布说明。
- `UserPromptSubmit` 的文档类附件。

## 参考来源

1. Claude Code v2.1.347 release notes：<https://github.com/anthropics/claude-code/releases/tag/v2.1.347>
2. Claude Code v2.1.348 release notes：<https://github.com/anthropics/claude-code/releases/tag/v2.1.348>
3. Claude Code 文档，Hooks reference（UserPromptSubmit）：<https://code.claude.com/docs/en/hooks#userpromptsubmit>
4. Claude Code 文档，LLM gateway protocol（feature pass-through）：<https://code.claude.com/docs/en/llm-gateway-protocol#feature-pass-through>
5. Codex 源码，`is_dangerous_command.rs`：<https://github.com/openai/codex/blob/main/codex-rs/shell-command/src/command_safety/is_dangerous_command.rs>
6. Codex 文档，Sandboxing：<https://developers.openai.com/codex/sandboxing>
7. Codex CLI rust-v0.178.0 release notes：<https://github.com/openai/codex/releases/tag/rust-v0.178.0>
8. Qwen Code v0.30.0 release notes：<https://github.com/QwenLM/qwen-code/releases/tag/v0.30.0>
9. Gemini CLI 文档，Sandboxing：<https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/sandbox.md>
10. Gemini CLI v0.74.0 release notes：<https://github.com/google-gemini/gemini-cli/releases/tag/v0.74.0>
11. 本系列上一期 Claude Code：[Claude Code 2.1.332 实测](/cn/blog/claude-code-2-1-332-mcp-skills-pre-skill-shell-hook/)
