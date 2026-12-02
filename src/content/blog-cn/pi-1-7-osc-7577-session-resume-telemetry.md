---
title: "pi 1.7.0 实测：终端重启后会话自己回来，恢复命令带着原来的限制，安装遥测删了"
description: "pi 1.7.0 接入 Program Resume Protocol（OSC 7577）：支持的终端重启后能把 pi 会话原样拉回来，恢复命令会带上启动时的 --tools、--no-extensions、--skill 等限制，token 不再漏给子进程；同时删掉了 /api/report-install 安装上报和 enableInstallTelemetry 设置。本文在 1.6.1 和 1.7.0 上实测了 OSC 7577 序列、子进程环境、--agent-dir、遥测请求、OpenRouter 归属头和切换 thinking level 时的请求前缀，并和 Claude Code、Codex、OpenCode、Gemini CLI、Qwen Code 的会话恢复做了对照。"
author: Remy
pubDate: 2026-12-02T09:30:00+08:00
lang: zh
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - security
  - developer-tools
series: agent-harness
---

**结论先说：** pi 1.7.0（2026-11-28 发布，北京时间）有三件事值得你注意。[1] 第一，它支持了 Program Resume Protocol（OSC 7577，一种终端转义序列协议）：终端在环境变量里给一个 `OSC7577_TOKEN`，pi 就把「怎么恢复这个会话」的命令报给终端，终端重启后照着命令把会话拉回来。报上去的命令会原样重复你启动时写的 `--tools`、`--no-extensions`、`--skill` 这类限制，token 也不再传给 pi 启动的任何子进程。[2] 第二，安装和升级时的匿名上报 `/api/report-install` 删了，`enableInstallTelemetry` 设置和 `PI_TELEMETRY` 环境变量跟着一起没了。第三，GitHub Copilot 上的 Claude 5.x 和 GPT-6 切换 thinking level 不再丢 prompt cache。

| 你现在的情况 | 该做什么 |
| --- | --- |
| 想升级 | `npm i -g @earendil-works/pi-coding-agent@1.7.0`，`pi --version` 应显示 `1.7.0` |
| 在意 pi 往外发什么 | 1.7.0 不再请求 `/api/report-install`，但启动时仍会问 `pi.dev/api/latest-version`，缺 `fd` 时还会去 GitHub 下载。一个请求都不想要，就设 `PI_OFFLINE=1` |
| 以前设过 `enableInstallTelemetry: false` | 这个开关在 1.6.1 里还顺带关掉发给 OpenRouter、NVIDIA NIM、OpenCode 的归属头。1.7.0 删了设置，这些头改为总是发送 |
| 用 Rex 这类支持 OSC 7577 的终端 | 照官方文档给每种 flag 组合写一条信任规则。没有规则匹配的命令，终端只会给你一个普通 shell |
| 用 `PI_CODING_AGENT_DIR` 给项目分配置 | 升级。1.7.0 退出时提示的命令带 `--agent-dir`；1.6.1 的提示拿到别的 shell 里跑会报 `No session found` |
| 在 Copilot 上用 Claude 5.x / GPT-6 | 升级即可。`cacheWarming` 默认是 `idle`，Copilot 的 Claude 模型现在也会被保温，不想要就设 `"off"` |
| 自己接 Anthropic 兼容端点 | 在 `models.json` 的 `compat` 里打开 `supportsMidConvoEffort`，前提是你的上游真的支持。1.6.1 也认这个字段 |

<figure class="not-prose my-6"><svg viewBox="0 0 700 348" role="img" aria-label="OSC 7577：pi 怎样把「恢复命令」交给终端（pi 1.7.0 实测）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:700px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">OSC 7577：pi 怎样把「恢复命令」交给终端（pi 1.7.0 实测）</text><rect x="10.0" y="44.0" width="160.0" height="100.0" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="18.0" y="62.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">① 终端</text><text x="18.0" y="82.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">启动 shell 时放一个</text><text x="18.0" y="96.5" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">随机 token：</text><text x="18.0" y="111.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">OSC7577_TOKEN=…</text><line x1="171.0" y1="94.0" x2="182.0" y2="94.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M182.0,94.0 L176.6,96.6 L176.6,91.4 z" fill="currentColor" fill-opacity="0.6"/><rect x="183.0" y="44.0" width="160.0" height="100.0" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="191.0" y="62.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">② pi 启动</text><text x="191.0" y="82.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">main() 第一件事：</text><text x="191.0" y="96.5" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">取出 token 并从</text><text x="191.0" y="111.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">process.env 删掉</text><text x="191.0" y="125.5" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">（所有模式都删）</text><line x1="344.0" y1="94.0" x2="355.0" y2="94.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M355.0,94.0 L349.6,96.6 L349.6,91.4 z" fill="currentColor" fill-opacity="0.6"/><rect x="356.0" y="44.0" width="160.0" height="100.0" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="364.0" y="62.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">③ pi 上报</text><text x="364.0" y="82.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">ESC]7577;pid:time:</text><text x="364.0" y="96.5" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">argv=b64,…:cwd=b64:</text><text x="364.0" y="111.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">mac=sha256(正文:token)</text><text x="364.0" y="125.5" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">ESC\</text><line x1="517.0" y1="94.0" x2="528.0" y2="94.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M528.0,94.0 L522.6,96.6 L522.6,91.4 z" fill="currentColor" fill-opacity="0.6"/><rect x="529.0" y="44.0" width="160.0" height="100.0" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="537.0" y="62.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">④ 终端</text><text x="537.0" y="82.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">核对 mac</text><text x="537.0" y="96.5" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">+ 信任规则匹配 argv</text><text x="537.0" y="111.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">重启后在 cwd 里</text><text x="537.0" y="125.5" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">执行 argv</text><line x1="263.0" y1="144.0" x2="263.0" y2="178.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5" stroke-dasharray="3 3"/><rect x="183.0" y="178.0" width="507.0" height="58.0" rx="5" fill="#ef4444" fill-opacity="0.08" stroke="#ef4444" stroke-opacity="0.55"/><text x="191.0" y="196.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">pi 启动的子进程：bash 工具、编辑器、扩展</text><text x="191.0" y="214.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">1.7.0：env 里没有 token（实测 grep -c = 0）</text><text x="191.0" y="228.5" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">1.6.1：照样继承（读到 tok-abc123），子进程能拿它自己向终端注册命令</text><rect x="10.0" y="258.0" width="96.0" height="18.0" rx="5" fill="#10b981" fill-opacity="0.18"/><text x="58.0" y="271.0" font-size="10.2" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">上报</text><text x="114.0" y="271.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">新会话第一条消息后；resume / fork 时更新</text><rect x="10.0" y="280.0" width="96.0" height="18.0" rx="5" fill="#64748b" fill-opacity="0.18"/><text x="58.0" y="293.0" font-size="10.2" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">清除 clear=1</text><text x="114.0" y="293.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">/quit、Ctrl+D；带 flag 时从别的目录打开会话</text><rect x="10.0" y="302.0" width="96.0" height="18.0" rx="5" fill="#f59e0b" fill-opacity="0.18"/><text x="58.0" y="315.0" font-size="10.2" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">保留</text><text x="114.0" y="315.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">SIGHUP / SIGTERM（终端关掉或重启时）</text><text x="10.0" y="340.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">命令里只有 argv 和 cwd；pi 的环境变量不会跟过去，所以非默认的配置目录要写成 --agent-dir。</text></svg></figure>

## 1.7.0 改了什么

按 release notes 的分类，和 harness 行为有关的是这几条：[1]

- **会话恢复（新增）。** 交互模式下，终端设了 `OSC7577_TOKEN` 时，pi 通过 OSC 7577 上报 `pi --session <id>`。pi 启动时先把这个 token 从自己的环境里删掉。上报的命令重复启动时的限制和资源类 flag，按你输入的样子原样保留。
- **`--agent-dir <dir>`（新增）。** 它是 `PI_CODING_AGENT_DIR` 的命令行写法。配置目录不是默认的 `~/.pi/agent` 时，退出提示和 OSC 7577 上报的命令都会带上它。
- **安装遥测（破坏性删除）。** 去掉 `/api/report-install`、`enableInstallTelemetry` 设置（连同 SDK 里的 `getEnableInstallTelemetry()` / `setEnableInstallTelemetry()`）和 `PI_TELEMETRY`。
- **Copilot prompt cache。** 在支持的 Claude 5.x 和 GPT-6 上切 thinking level 保留缓存；Claude 5.x 改工具也保留；Copilot 的 Claude 模型支持 cache warming（缓存保温）；GPT-5.3 Codex 和 MAI-Code 能收到对话中途的 system 消息。
- **codemode 生图。** 支持 Radius 生图，`models.generateImages()` 第三个参数可以传 `{ aspectRatio, size }` 给 OpenRouter 图像模型。
- **默认模型。** Cloudflare 两个 provider 默认换成 `@cf/zai-org/glm-5.3`，`ant-ling` 换成 `Ling-3.1-flash`，Qwen Token Plan 的 `qwen4-max-preview` 换成 `qwen4-max`。

后面依次说前四条。codemode 生图需要 Radius 或 OpenRouter 的真实账号，这次没测。

## 为什么恢复一个会话要一套终端协议

终端崩溃、升级或者整机重启，里面跑着的 pi 跟着被杀。会话本身没丢，pi 每轮都把会话写进 `sessions/` 下的 jsonl 文件，用 `pi --session <id>` 就能接着聊。缺的是有人知道该敲哪条命令、在哪个目录敲。Rex 这类终端会在重启后替你重新启动程序，但它需要程序事先告诉它命令是什么。

最省事的做法是让程序往终端打印一串约定好的转义序列。问题在于，终端里流过的不只是 pi 自己的输出：`cat` 一个文件、看一段日志、`ssh` 到别的机器，任何内容都可能带着同样格式的字节。如果终端照单全收，一个恶意文件就能在你下次重启终端时以你的身份执行命令。

OSC 7577 用 token 解决这个问题。终端在启动 shell 时把一个随机 token 放进环境变量，程序上报时用它给内容签名，签名的做法是 `sha256(正文:token)`。pi 的实现里有一句注释，说规范故意不用 HMAC，选了普通 SHA-256 拼接，这样 shell 脚本用 `sha256sum` 就能上报。[2][3] 只经过终端的内容拿不到 token，签不出对的 mac，终端不会理会。

签名只证明「这条命令来自持有 token 的进程」，不证明这条命令该被执行。所以终端那头还有第二道关：信任规则。Rex 只恢复规则里列出的命令形状，比如「`pi --session <uuid>`」或「`pi --session <uuid> -t read,grep,find,ls`」；签名对、但形状不在规则里的命令，重启后只会换成一个普通 shell。[2] 两道关各管一半，token 防的是外来内容冒充，规则防的是程序自己报了一条你没预料到的命令。

这个设计有一个直接的推论：token 只能留给真正要上报的那个程序。pi 会启动 bash、编辑器和扩展进程。如果它们继承了 token，就能替换 pi 报的命令，或者注册一条自己的命令。更麻烦的是，一个权限很少的子进程注册的命令，终端重启后会以你的完整权限执行。所以 pi 1.7.0 在 `main()` 的最开头、任何子进程启动之前调用 `takeProgramResumeToken()`，读出 token 后立刻 `delete process.env.OSC7577_TOKEN`。print、JSON、RPC 模式不上报，但同样会删。

## 实测：pi 写给终端的那串序列

测试在 Linux x64 上进行，1.6.1 和 1.7.0 各装在独立目录，`HOME`、`XDG_*` 和 `PI_CODING_AGENT_DIR` 每次运行都换成新的空目录。模型请求发往本机一个返回固定回答的模拟服务，它也负责在模型「要求」时发出 bash 工具调用，全程没有使用任何真实账号。pi 跑在一个真实的伪终端里，环境中设 `OSC7577_TOKEN=tok-abc123`，原始输出整段保存后再解码。

![pi 1.6.1 和 1.7.0 分别装在独立目录；只有 1.7.0 的 --help 里有 --agent-dir](/assets/pi-1-7-osc-7577-session-resume-telemetry/install-versions.webp)

启动、在信任提示里选 Trust、发一条消息、让模型调一次 bash、按两次 Ctrl+D 退出。1.7.0 在这个过程里一共写出两条 OSC 7577：

![1.7.0 写出的 OSC 7577：第一条消息后上报恢复命令，退出时 clear=1；1.6.1 和没给 token 时一条都没有](/assets/pi-1-7-osc-7577-session-resume-telemetry/osc-7577-reports.webp)

第一条出现在第一条消息之后。在此之前会话还没有文件，没有东西可恢复，所以 pi 不报。线上格式是 `ESC]7577;pid=…:time=…:argv=…:cwd=…:mac=…ESC\`，argv 的每一项和 cwd 都做了 base64，用 `tok-abc123` 重算 mac 能对上。解开后 argv 是 `pi --agent-dir <配置目录> --session <id> --tools read,bash --no-extensions --skill ./skills/demo --system-prompt "You are terse."`，cwd 是启动目录。

第二条是 Ctrl+D 退出时发的 `clear=1`。你主动退出，意思是这个会话不需要恢复了，pi 就把终端里存的命令撤掉。换成给 pi 进程发 SIGHUP，模拟终端窗口被关掉，只看到第一条上报，没有 clear，命令留在终端里等它重启。不设 `OSC7577_TOKEN` 时 1.7.0 一个字节的 OSC 7577 都不写；1.6.1 不管给不给 token 都不写。

用短写法启动 `pi -t read,bash -ne`，上报的就是 `-t read,bash -ne`，没有被展开成长名。源码注释写明这是故意的：终端要拿上报的命令和它看到的进程命令行比对，`-t read` 必须还是 `-t read`，`./ext.ts` 必须还是相对路径。[2] 代价是信任规则要按你实际敲的写法逐个组合写。文档还提到一个限制：Rex 规则里的 `flags` 表目前对 pi 不起作用，因为 Node 会改写 Rex 用来比对的进程命令行，只能一种组合写一条规则。[2]

协议本身也有边界。pi 的编码函数遇到控制字符、相对路径的程序名或 cwd、超过 64 个参数或整条序列超过 2048 字节的命令，会改发 `clear=1`，免得终端拿着一条旧命令去恢复。[3]

想在自己机器上看到这串序列，不需要真的装一个支持 OSC 7577 的终端。用任意能记录原始输出的伪终端启动 pi，环境里随便给一个 token，聊一句再退出，然后从记录里把序列挑出来解码：

```python
import re, base64, hashlib, sys
raw, token = open(sys.argv[1], "rb").read(), sys.argv[2]
for m in re.finditer(rb"\x1b\]7577;(.*?)\x1b\\", raw):
    body, mac = m.group(1).decode().rsplit(":mac=", 1)
    ok = hashlib.sha256(f"{body}:{token}".encode()).hexdigest() == mac
    fields = dict(kv.split("=", 1) for kv in body.split(":"))
    argv = [base64.b64decode(x).decode() for x in fields.get("argv", "").split(",") if x]
    print("mac ok" if ok else "mac mismatch", argv or fields)
```

mac 对得上，说明这条序列确实出自持有 token 的进程；在 1.7.0 里，这个进程只能是 pi 本身。argv 解出来以后，可以直接和退出时屏幕上打印的那条命令对比：两者的差别正好就是被重复的那些 flag。

## token 不再漏给子进程

在同一个会话里，模拟模型让 bash 工具执行 `env | grep -c OSC7577_TOKEN; echo TOKEN_IN_CHILD=${OSC7577_TOKEN:-absent}`。

![pi 1.7.0 的 TUI：bash 工具里 grep 计数为 0，TOKEN_IN_CHILD=absent](/assets/pi-1-7-osc-7577-session-resume-telemetry/tui-1-7-0-token-stripped.webp)

![pi 1.6.1 的 TUI：同一条命令读到 tok-abc123](/assets/pi-1-7-osc-7577-session-resume-telemetry/tui-1-6-1-token-inherited.webp)

1.7.0 下计数是 0；1.6.1 下是 1，子进程原样读到 `tok-abc123`。带不带 `--tools`、`--no-extensions` 结果一样，从模拟服务收到的 tool_result 也对得上。

![五次运行里 bash 工具的 tool_result：1.6.1 两次都读到 token，1.7.0 三次都没有](/assets/pi-1-7-osc-7577-session-resume-telemetry/token-in-child-env.webp)

1.6.1 本身不会上报，按理说 token 漏出去也没人用。但在支持 OSC 7577 的终端里，你用 pi 跑的任何脚本、模型写出来的任何命令，都能拿着这个 token 给终端注册一条重启后自动执行的命令。1.7.0 把 token 收在 pi 进程里，子进程想上报就得自己拿到 token，而终端只给第一个进程。

## 恢复命令为什么要原样带上 flag

终端重启后执行的只有 argv 和 cwd，pi 当初的环境变量不会跟过去。这一点决定了恢复命令里必须放什么。

<figure class="not-prose my-6"><svg viewBox="0 0 760 246" role="img" aria-label="三种恢复命令各带了什么（PI_CODING_AGENT_DIR 非默认，启动时带 -t / -nc 等）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">三种恢复命令各带了什么（PI_CODING_AGENT_DIR 非默认，启动时带 -t / -nc 等）</text><rect x="11.0" y="40.0" width="208.0" height="24.0" rx="5" fill="#64748b" fill-opacity="0.14"/><text x="115.0" y="56.0" font-size="10.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">命令</text><rect x="221.0" y="40.0" width="64.0" height="24.0" rx="5" fill="#64748b" fill-opacity="0.14"/><text x="253.0" y="56.0" font-size="10.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">--session</text><rect x="287.0" y="40.0" width="74.0" height="24.0" rx="5" fill="#64748b" fill-opacity="0.14"/><text x="324.0" y="56.0" font-size="10.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">--agent-dir</text><rect x="363.0" y="40.0" width="98.0" height="24.0" rx="5" fill="#64748b" fill-opacity="0.14"/><text x="412.0" y="56.0" font-size="10.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">限制/资源 flag</text><rect x="463.0" y="40.0" width="286.0" height="24.0" rx="5" fill="#64748b" fill-opacity="0.14"/><text x="606.0" y="56.0" font-size="10.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">实测：去掉 pi 的环境后执行</text><rect x="11.0" y="68.0" width="738.0" height="42.0" rx="5" fill="#ef4444" fill-opacity="0.07"/><text x="18.0" y="85.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.6.1 退出提示</text><text x="18.0" y="101.0" font-size="9.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">pi --session &lt;id&gt;</text><text x="253.0" y="94.0" font-size="11" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">✓</text><text x="324.0" y="94.0" font-size="11" text-anchor="middle" font-weight="bold" fill="#ef4444" fill-opacity="1">✗</text><text x="412.0" y="94.0" font-size="11" text-anchor="middle" font-weight="bold" fill="#ef4444" fill-opacity="1">✗</text><text x="470.0" y="85.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">No session found：</text><text x="470.0" y="101.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">去默认目录找会话</text><rect x="11.0" y="114.0" width="738.0" height="42.0" rx="5" fill="#f59e0b" fill-opacity="0.07"/><text x="18.0" y="131.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.7.0 退出提示</text><text x="18.0" y="147.0" font-size="9.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">pi --agent-dir … --session &lt;id&gt;</text><text x="253.0" y="140.0" font-size="11" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">✓</text><text x="324.0" y="140.0" font-size="11" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">✓</text><text x="412.0" y="140.0" font-size="11" text-anchor="middle" font-weight="bold" fill="#ef4444" fill-opacity="1">✗</text><text x="470.0" y="131.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">会话找回、历史完整；</text><text x="470.0" y="147.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">但 -nc 的会话读进了 AGENTS.md</text><rect x="11.0" y="160.0" width="738.0" height="42.0" rx="5" fill="#10b981" fill-opacity="0.07"/><text x="18.0" y="177.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.7.0 OSC 7577 上报</text><text x="18.0" y="193.0" font-size="9.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">… --session &lt;id&gt; -t read,bash -ne</text><text x="253.0" y="186.0" font-size="11" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">✓</text><text x="324.0" y="186.0" font-size="11" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">✓</text><text x="412.0" y="186.0" font-size="10" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">✓ 原样</text><text x="470.0" y="177.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">和启动时一样：</text><text x="470.0" y="193.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">工具、skill、system prompt 对得上</text><text x="10.0" y="220.0" font-size="9.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">model、thinking level、会话名记在会话文件里，不重复；--api-key 这类密钥从不进命令。</text><text x="10.0" y="235.0" font-size="9.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">flag 按输入原样保留：-t 还是 -t，./skills/demo 还是相对路径，所以终端规则要逐个组合写。</text></svg></figure>

先看配置目录。用 `PI_CODING_AGENT_DIR` 启动的会话，1.6.1 退出时提示 `pi --session <id>`。把这条命令拿到一个没设该变量的 shell 里执行，pi 去默认的 `~/.pi/agent` 找会话，结果是 `No session found matching '…'`。1.7.0 的提示变成 `pi --agent-dir <目录> --session <id>`，同样的条件下会话连同 7 条历史消息一起回来了。

![去掉 PI_CODING_AGENT_DIR 后执行退出提示：1.6.1 找不到会话，1.7.0 带历史恢复](/assets/pi-1-7-osc-7577-session-resume-telemetry/agent-dir-resume.webp)

找不到会话还算好的，至少你会发现。release notes 里描述的更糟的情况是，会话以默认目录的 settings 和 auth 回来，用错了账号和配置还不报错。[1] 给每个项目一套 pi 配置的人，常见做法是写个 shell 函数，进某个目录就设 `PI_CODING_AGENT_DIR`，这类用法受影响最大。

再看限制类 flag。哪些 flag 会被重复，源码里有一张白名单：`--tools`/`-t`、`--exclude-tools`、`--no-tools`、`--no-builtin-tools`、`--extension`/`-e`、`--no-extensions`、`--no-mcp`、`--skill`、`--no-skills`、`--prompt-template`、`--no-prompt-templates`、`--theme`、`--no-themes`、`--no-context-files`/`-nc`、`--system-prompt`、`--append-system-prompt`、`--approve`/`-a`、`--no-approve`、`--models`，以及它们的短写。[2] model、thinking level、会话名记在会话文件里，恢复时自动还原，不需要重复；`--api-key` 这类密钥终端不该存，也不放进去。

不带这些 flag 会怎样，要分情况。在我的测试里，`--tools read,bash --system-prompt "You are terse."` 启动的会话，用不带 flag 的 `pi --session <id>` 恢复，请求里仍然只有 read 和 bash 两个工具，system prompt 也还是那句话，说明这两样已经跟着会话记下了。上下文文件就不是这样。项目里放一个 `AGENTS.md`，用 `-nc`（`--no-context-files`）开会话，第一条请求里没有它；用退出提示的命令恢复后，第二条请求里就出现了 `AGENTS.md` 的内容；按 OSC 7577 上报的写法带上 `-nc` 恢复，第三条请求里同样能看到它，因为第二次恢复已经把它写进了会话历史。

![-nc 会话的三次请求：不带 flag 恢复后 AGENTS.md 进了上下文，之后再带 -nc 也去不掉](/assets/pi-1-7-osc-7577-session-resume-telemetry/flagless-resume-context-files.webp)

最后一点最值得记住。一个限制只要在某次恢复时漏掉一次，它放进来的东西就可能留在会话里，下次再补上 flag 也撤不回。扩展的情况类似：`--no-extensions` 漏掉，恢复出来的进程就会加载扩展代码，release notes 说的「可能拿到更多权限」主要是这一类。[1] 所以 1.7.0 把这些 flag 交给终端，而不是指望你每次自己记着补。

退出时打印的那条命令，release notes 明确说「不变」，也就是不重复 flag。[1] 你自己复制粘贴恢复时，这些限制得自己加回去。

还有一个边界：如果启动时带了 flag，之后在 pi 里打开了另一个目录的会话，pi 会撤掉终端里的命令。flag 里的相对路径（比如 `./skills/demo`）在另一个目录里指向别的东西，pi 宁可不让终端恢复，也不让会话丢掉限制。[2] 这一条我是按源码和文档写的，没有实际切换目录去测。

## 安装遥测：删掉了什么，还剩什么

1.6.1 的上报逻辑在交互模式里。设置里没有 `lastChangelogVersion`，或者升级后有新的 changelog 条目时，pi 调一次 `reportInstallTelemetry()`，发出 `GET https://pi.dev/api/report-install?version=1.6.1`，带的 User-Agent 是 `pi/1.6.1 (linux; node/v24.22.1; x64)`。没有 cookie，也没有机器 ID，就是版本号加平台信息。`PI_OFFLINE` 设了不发，`enableInstallTelemetry: false` 或 `PI_TELEMETRY=0` 也不发。

实测时所有 HTTPS 都走本机代理，代理用临时 CA 在本地终结 TLS、记下请求行、回 204，什么都不往外转。

![每次全新配置目录启动交互模式时的 HTTPS 请求：只有 1.6.1 默认和升级场景会请求 /api/report-install](/assets/pi-1-7-osc-7577-session-resume-telemetry/startup-requests-telemetry.webp)

1.6.1 全新安装和从 1.6.0 升上来两种情况都发了 `report-install`，关掉设置或设 `PI_TELEMETRY=0` 后不发。1.7.0 在全新安装、从 1.6.1 升级、settings 里写 `enableInstallTelemetry: true`、环境里设 `PI_TELEMETRY=1` 四种情况下都没有这个请求。留在 settings 里的旧键不报错，直接被忽略。

上报只发生在交互模式。print 模式下用全新配置目录跑 1.6.1，即使 `enableInstallTelemetry` 为 `true`，代理也没有收到任何请求，连版本检查都没有，因为这两段逻辑都挂在交互界面的启动流程上。CI 里用 `pi -p` 的人，1.6.1 时就不会触发这个上报。

剩下两个请求两个版本都有：`pi.dev/api/latest-version` 是版本检查，`github.com/sharkdp/fd/releases/latest` 是本机没装 `fd` 时 pi 去下载它（`fd` 是一个文件查找工具）。`PI_SKIP_VERSION_CHECK=1` 只去掉前一个；`PI_OFFLINE=1` 两个都去掉，1.6.1 和 1.7.0 实测都是零请求。文档还说 pi 会从 pi.dev 刷新模型目录，`PI_OFFLINE` 同样会关掉它。[4]

有一处变化 release notes 没写。1.6.1 的设置说明里，`enableInstallTelemetry` 管两件事：安装上报，以及「部分 provider 的归属头」。[5] 源码里，关掉它会让 `getClientIdentity()` 返回 `attribution: null`。1.7.0 里这个函数直接写死 `attribution: PI_ATTRIBUTION`。

![provider 的 baseUrl 含 openrouter.ai 时的请求头：1.6.1 关掉设置后没有归属头，1.7.0 不论设置如何都发](/assets/pi-1-7-osc-7577-session-resume-telemetry/attribution-headers.webp)

把一个自定义 provider 的 baseUrl 指向 `http://127.0.0.1:18787/openrouter.ai`，pi 判断目标是 OpenRouter 的条件只是「provider 叫 openrouter 或 baseUrl 包含 openrouter.ai」。1.6.1 设 `false` 时请求里没有归属头，1.7.0 设 `false` 时照样带着 `HTTP-Referer: https://pi.dev`、`X-OpenRouter-Title: pi`、`X-OpenRouter-Categories: cli-agent`。按源码，NVIDIA NIM 会收到 `X-BILLING-INVOKE-ORIGIN: Pi`，OpenCode 会收到 `x-opencode-client: pi`，其他 provider 不加归属头。这些头只说明请求来自 pi，不带你的身份。但如果你当初关设置就是为了一个请求都不额外标记，1.7.0 里这个开关已经没了。文档说 `models.json` 里配置的 header 会覆盖默认头；我试过把它们设为 `null`，`models.json` 校验不通过，没有找到能去掉它们的配置。

## Copilot 缓存：目录里打开了几个开关

切换 thinking level 为什么会丢缓存，要从 Anthropic 的请求结构说起。adaptive thinking 模式下，思考力度写在请求顶层的 `output_config.effort` 里。prompt cache 按 tools、system、messages 的顺序匹配前缀，顶层参数变了，前面缓存的部分就对不上了。从 low 切到 high，下一轮请求就要按未缓存价重算整个前缀。

pi 的做法是让顶层永远不变。打开 `supportsMidConvoEffort` 的模型，顶层 `output_config.effort` 固定写 `low`，`thinking` 里加 `block_binding: { prefix_mismatch_behavior: "drop_block" }`。真正的力度放在消息列表末尾，追加一条空内容的 system 消息 `{"role":"system","content":[],"output_config":{"effort":"high"}}`，请求头带上 `mid-conversation-output-config-2026-07-01` 和 `thinking-binding-controls-2026-08-01` 两个 beta。[6] 源码注释解释了为什么顶层固定为 `low`：组织可以给 effort 设上限，请求里只要出现超过上限的值就会被拒，写最低一档最安全。

工具变化用的是同一个思路。打开 `supportsMidConvoToolChanges` 后，请求顶层的工具列表固定为初始工具加一个占位工具 `__pi_deferred_placeholder__`，之后新增的工具放进对话中途 system 消息里的 `tool_addition` 块，撤掉的用 `tool_removal`，请求头带 `inline-tools-2026-09-15`。

GPT-6 走的是 OpenAI Responses 接口，思路相同，换了个载体：打开 `supportsMidConvoEffort` 后，切换 thinking level 时不改请求里的 `reasoning.effort`，而是在 input 里追加一条 `configuration_update` 条目。[6] 我没有在 Responses 接口上做同样的对比，这里依据的是文档。

这些机制在 1.6.1 里就有。1.7.0 改的是 GitHub Copilot 那份模型目录。逐条比对两版的 `github-copilot.json`：10 个 Copilot Claude 模型新增了 `promptCache: { short: 300, long: 3600 }`；Claude Fable 5.1、Fable 5.2、Haiku 5.5、Opus 5.5、Sonnet 5.5 打开了 `supportsMidConvoEffort`；这 5 个加上 Fable 5 和 Opus 4.8 打开了 `supportsMidConvoToolChanges`；7 个 GPT-6 系列模型打开了 `supportsMidConvoEffort`；GPT-5.3 Codex 和 3 个 MAI-Code 模型打开了 `supportsMidConvoSystemMessages`。

Copilot 需要真实登录，这条路由没有实测。我在本地模拟服务上配了三个 Anthropic 兼容的自定义模型：一个不开新开关，一个开 `supportsMidConvoEffort`，一个再加 `supportsMidConvoToolChanges`。在同一个会话里先用 `--thinking low` 跑一轮，再用 `--thinking high` 接着跑，比对两次请求体。

![两轮请求的对比：不开开关时顶层 effort 从 low 变 high；打开后顶层不变，末尾追加一条 effort 消息；改工具时只有打开 ToolChanges 的模型保持 tools 不变](/assets/pi-1-7-osc-7577-session-resume-telemetry/thinking-level-cache-prefix.webp)

不开开关时，第二轮的 tools、system、thinking 都没变，唯独顶层 `output_config.effort` 从 `low` 变成 `high`。打开 `supportsMidConvoEffort` 后，顶层四个字段全部不变，第一轮的 messages 是第二轮的严格前缀，新增的只有助手回复、新的用户消息，以及末尾那条 `effort: high` 的 system 消息。1.6.1 用同样的配置跑出的请求形状完全一样，这也印证了 1.7.0 的改动在目录数据上。

工具那组更直观。第二轮从 `--tools read,bash` 换成 `read,bash,edit`：只开 effort 开关的模型，顶层 tools 数组变了，两次请求的公共前缀只剩 5114 个字符里的 1503 个，因为 tools 排在最前面；打开 `supportsMidConvoToolChanges` 的模型，顶层 tools 保持 `[read, bash, 占位]`，`edit` 以 `tool_addition` 的形式出现在追加的 system 消息里。

这只能说明 pi 发出的请求前缀没有变。Copilot 服务端是否真的按这个前缀命中缓存，要看真实账单里的 cached tokens，我这边测不了。请求前缀怎样影响缓存，可以对照之前 OpenCode 那期：[OpenCode 2.3.2 与 GPT-6.2 的 prompt cache 前缀](/cn/blog/opencode-2-3-2-gpt-6-2-prompt-cache-prefix/)。

cache warming 是另一件事。`cacheWarming` 设置默认是 `idle`：运行期间和两次运行之间最多 30 分钟内，pi 会替声明了缓存寿命的模型发保温请求，前提是它估算能省下至少 0.05 美元的缓存未命中费用。[5][7] 1.7.0 给 Copilot 的 Claude 模型补上了 `promptCache` 寿命，这些模型从此满足保温条件。保温请求的用量计入会话统计，Copilot 是否按次计费我没有核实；不想要就把 `cacheWarming` 设成 `"off"`，想看花了多少就打开 `notices.cacheWarming`。

## 其他几家怎么恢复会话

<figure class="not-prose my-6"><svg viewBox="0 0 780 278" role="img" aria-label="六家 harness 的会话恢复（2026-12-02 核对安装包与 --help）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:780px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">六家 harness 的会话恢复（2026-12-02 核对安装包与 --help）</text><rect x="119.0" y="40.0" width="108.3" height="32.0" rx="5" fill="#3b82f6" fill-opacity="0.22"/><text x="173.2" y="54.0" font-size="10" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">pi</text><text x="173.2" y="67.0" font-size="9" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">1.7.0</text><rect x="229.3" y="40.0" width="108.3" height="32.0" rx="5" fill="#64748b" fill-opacity="0.12"/><text x="283.5" y="54.0" font-size="10" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Claude Code</text><text x="283.5" y="67.0" font-size="9" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">2.1.332</text><rect x="339.7" y="40.0" width="108.3" height="32.0" rx="5" fill="#64748b" fill-opacity="0.12"/><text x="393.8" y="54.0" font-size="10" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Codex</text><text x="393.8" y="67.0" font-size="9" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">0.172.0</text><rect x="450.0" y="40.0" width="108.3" height="32.0" rx="5" fill="#64748b" fill-opacity="0.12"/><text x="504.2" y="54.0" font-size="10" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">OpenCode</text><text x="504.2" y="67.0" font-size="9" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">2.4.2</text><rect x="560.3" y="40.0" width="108.3" height="32.0" rx="5" fill="#64748b" fill-opacity="0.12"/><text x="614.5" y="54.0" font-size="10" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Gemini CLI</text><text x="614.5" y="67.0" font-size="9" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">0.71.1</text><rect x="670.7" y="40.0" width="108.3" height="32.0" rx="5" fill="#64748b" fill-opacity="0.12"/><text x="724.8" y="54.0" font-size="10" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Qwen Code</text><text x="724.8" y="67.0" font-size="9" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">0.29.0</text><text x="12.0" y="99.0" font-size="10.2" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.9">恢复入口</text><rect x="119.0" y="78.0" width="108.3" height="36.0" rx="5" fill="#3b82f6" fill-opacity="0.1"/><text x="173.2" y="93.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">--session &lt;id&gt;</text><text x="173.2" y="106.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">-c / -r</text><rect x="229.3" y="78.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="283.5" y="93.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">-r [id] / -c</text><text x="283.5" y="106.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">--fork-session</text><rect x="339.7" y="78.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="393.8" y="93.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">codex resume</text><text x="393.8" y="106.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">[id] / --last</text><rect x="450.0" y="78.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="504.2" y="93.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">-s &lt;id&gt; / -c</text><text x="504.2" y="106.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">--fork</text><rect x="560.3" y="78.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="614.5" y="93.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">--resume latest</text><text x="614.5" y="106.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">/ 序号</text><rect x="670.7" y="78.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="724.8" y="93.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">-r &lt;id&gt; / -c</text><text x="724.8" y="106.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">--fork-session</text><text x="12.0" y="139.0" font-size="10.2" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.9">终端重启后</text><rect x="119.0" y="118.0" width="108.3" height="36.0" rx="5" fill="#3b82f6" fill-opacity="0.1"/><text x="173.2" y="133.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">OSC 7577</text><text x="173.2" y="146.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">（终端要支持）</text><rect x="229.3" y="118.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.03"/><text x="283.5" y="139.0" font-size="9.4" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">无</text><rect x="339.7" y="118.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.03"/><text x="393.8" y="139.0" font-size="9.4" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">无</text><rect x="450.0" y="118.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.03"/><text x="504.2" y="139.0" font-size="9.4" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">无</text><rect x="560.3" y="118.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.03"/><text x="614.5" y="139.0" font-size="9.4" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">无</text><rect x="670.7" y="118.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.03"/><text x="724.8" y="139.0" font-size="9.4" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">无</text><text x="12.0" y="179.0" font-size="10.2" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.9">限制 flag 谁带</text><rect x="119.0" y="158.0" width="108.3" height="36.0" rx="5" fill="#3b82f6" fill-opacity="0.1"/><text x="173.2" y="173.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">上报命令自动</text><text x="173.2" y="186.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">原样带上</text><rect x="229.3" y="158.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="283.5" y="173.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">你自己再写</text><text x="283.5" y="186.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">system prompt 有快照</text><rect x="339.7" y="158.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="393.8" y="173.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">你自己再写</text><text x="393.8" y="186.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">-s / -a / --add-dir</text><rect x="450.0" y="158.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="504.2" y="173.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">你自己再写</text><text x="504.2" y="186.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">--agent 等</text><rect x="560.3" y="158.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="614.5" y="179.0" font-size="9.4" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">你自己再写</text><rect x="670.7" y="158.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="724.8" y="173.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">你自己再写</text><text x="724.8" y="186.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">--core-tools 等</text><text x="12.0" y="219.0" font-size="10.2" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.9">用量统计默认</text><rect x="119.0" y="198.0" width="108.3" height="36.0" rx="5" fill="#3b82f6" fill-opacity="0.1"/><text x="173.2" y="213.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">安装上报已删</text><text x="173.2" y="226.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">版本检查仍在</text><rect x="229.3" y="198.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="283.5" y="213.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">有 DISABLE_</text><text x="283.5" y="226.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">TELEMETRY 开关</text><rect x="339.7" y="198.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="393.8" y="213.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">app-server</text><text x="393.8" y="226.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">analytics 默认关</text><rect x="450.0" y="198.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.03"/><text x="504.2" y="219.0" font-size="9.4" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">未核对</text><rect x="560.3" y="198.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="614.5" y="213.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">usageStatistics</text><text x="614.5" y="226.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">默认 true</text><rect x="670.7" y="198.0" width="108.3" height="36.0" rx="5" fill="#64748b" fill-opacity="0.07"/><text x="724.8" y="213.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">usageStatistics</text><text x="724.8" y="226.0" font-size="9.2" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">默认开</text><text x="10.0" y="252.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">「你自己再写」：这些 CLI 的恢复命令都接受限制类 flag，但没有机制替你记住并在终端重启时带上。</text><text x="10.0" y="267.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">五个对照安装包里都搜不到 OSC 7577 / OSC7577_TOKEN。用量统计一行依据各包自带文档或二进制里的说明文字。</text></svg></figure>

我在 Claude Code 2.1.332、Codex 0.172.0、OpenCode 2.4.2、Gemini CLI 0.71.1、Qwen Code 0.29.0 的安装包里搜了 `OSC7577_TOKEN` 和 `]7577;`，五个包都没有。也就是说，到这次核对为止，终端重启后自动恢复会话，在这六家里只有 pi 做了。

各家都有手动恢复的入口。Claude Code 是 `-r/--resume [id]`、`-c/--continue`，加 `--fork-session` 开分支；Codex 是 `codex resume [id]` 或 `--last`；OpenCode 是 `-s/--session <id>`、`-c`，加 `--fork`；Gemini CLI 是 `--resume latest` 或序号，另有 `--session-file`；Qwen Code 是 `-r <id>`、`-c`、`--fork-session`。[8]

限制怎么跟着走，各家做法不同。Codex 的 `resume` 子命令自己接受 `-s/--sandbox`、`-a/--ask-for-approval`、`--add-dir`，等于每次恢复都重新声明一次权限。Claude Code 2.1.332 有个 `--system-prompt-snapshot`，默认开启：第一次请求时把 system prompt 渲染好记下来，之后每次请求和每次恢复都原样发送，即使后来启动时传了不同的 `--system-prompt` 也不改，直到会话被压缩。[8] 这和 pi 测出来的「system prompt 跟着会话走」是同一个方向，但权限、工具 flag 还是得你恢复时自己写。OpenCode、Gemini CLI、Qwen Code 的恢复命令同样接受 `--agent`、`--core-tools` 这类 flag，没有机制替你记住它们。

默认用量统计也顺便对一下，依据是各包自带的文档或二进制里的说明文字：Gemini CLI 的 `privacy.usageStatisticsEnabled` 默认 `true`；Qwen Code 的 `usageStatisticsEnabled` 默认开启；Claude Code 二进制里有 `DISABLE_TELEMETRY` 和 `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` 两个开关；Codex 的说明写着 app-server 的 analytics 默认关闭，要在 `config.toml` 的 `analytics` 段里主动打开，VS Code 扩展这类第一方场景例外；OpenCode 这次没有核对。pi 1.7.0 删掉安装上报之后，留下的只有版本检查和模型目录刷新，`PI_OFFLINE=1` 能一次关掉。

pi 整体是什么样的 harness，可以看站内的 [Pi 1.0：把 MCP 折进 Codemode 的最小 coding-agent harness](/cn/blog/pi-1-0-codemode-mcp-minimal-harness/) 和 [以 Pi Durable 为中心的 durable harness 对照](/cn/blog/pi-durable-agent-harness-durable-execution/)。上一期写的是 [Claude Code 2.1.332 的 MCP skill 和 PreSkillShellCommand hook](/cn/blog/claude-code-2-1-332-mcp-skills-pre-skill-shell-hook/)，Claude Code 的整体结构见 [Claude Code 的 agent harness 拆解](/cn/blog/inside-claude-code-agent-harness/)。

## 建议这样配

1. 用不用 OSC 7577 终端都值得升 1.7.0。token 剥离和 `--agent-dir` 都是修复，不需要改配置。唯一可能让你不舒服的是归属头开关没了，走 OpenRouter 的人先看第 4 条。
2. 用 Rex 的话，把常用的启动方式固定成几种写法，每种写一条信任规则，flag 顺序和长短写都按你实际敲的来。规则匹配不上，终端只给你一个普通 shell，不会去掉 flag 恢复，这个失败方式是安全的。
3. 自己复制退出提示恢复时，记得把启动时的限制 flag 补上，尤其是 `-nc` 和 `--no-extensions`。漏一次，进来的东西可能就留在会话里了。
4. 在意出站请求的，`PI_OFFLINE=1` 比任何单个开关都可靠。走 OpenRouter 又不想带归属头，目前没有配置能去掉它们。
5. Copilot 用户升级后看一眼 `/session` 里的保温决策。不需要就 `cacheWarming: "off"`。

## 测了什么，没测什么

实测过的（Linux x64，pi 1.6.1 和 1.7.0 各装在独立目录，每次运行都用全新的 `HOME`、`XDG_*` 和配置目录；模型请求发往本机模拟服务，HTTPS 由本机代理应答，不使用任何真实账号，不向外发出请求）：

- OSC 7577：伪终端里的原始序列、mac 校验、上报与 `clear=1` 的时机、SIGHUP 时保留、无 token 时不写；长短两种 flag 写法；1.6.1 对照。
- 子进程环境：bash 工具里的 `OSC7577_TOKEN`，1.6.1 和 1.7.0 对照。
- 恢复命令：去掉 `PI_CODING_AGENT_DIR` 后执行两版的退出提示；不带 flag 恢复时 tools、system prompt 和 `AGENTS.md` 的去留。
- 遥测：全新安装、升级、设置开关、`PI_TELEMETRY`、`PI_OFFLINE`、`PI_SKIP_VERSION_CHECK` 下的启动请求；OpenRouter 归属头与设置的关系。
- prompt cache：自定义 Anthropic 兼容模型上 `supportsMidConvoEffort`、`supportsMidConvoToolChanges` 开关对请求体的影响；两版 Copilot 模型目录的逐条比对。
- 横向：Claude Code、Codex、OpenCode、Gemini CLI、Qwen Code 的 `--help` 与安装包。

没测的：

- 真实的 Rex 终端重启恢复，以及信任规则的匹配行为。
- 带 flag 时从另一个目录打开会话后撤销上报（只读了源码和文档）。
- GitHub Copilot 路由本身、真实的缓存命中、cache warming 的实际请求和计费。
- codemode 的 Radius 和 OpenRouter 生图、几个默认模型的更换。
- 其他几家 harness 的真实会话恢复，以及它们实际发出的遥测请求。

## 参考来源

1. pi v1.7.0 release notes：<https://github.com/earendil-works/pi/releases/tag/v1.7.0>
2. pi 文档，Terminal setup（Program resume）：<https://github.com/earendil-works/pi/blob/v1.7.0/packages/coding-agent/docs/terminal-setup.md#program-resume>
3. Program Resume Protocol（OSC 7577）规范：<https://www.superlogical.com/rex/docs/build/program-resume>
4. pi 文档，Environment variables、Choose a Model：<https://github.com/earendil-works/pi/blob/v1.7.0/packages/coding-agent/docs/environment-variables.md>
5. pi 文档，Settings（v1.6.1 与 v1.7.0）：<https://github.com/earendil-works/pi/blob/v1.6.1/packages/coding-agent/docs/settings.md>，<https://github.com/earendil-works/pi/blob/v1.7.0/packages/coding-agent/docs/settings.md#model-and-thinking>
6. pi 文档，Models configuration（`anthropic-messages` compat 字段）：<https://github.com/earendil-works/pi/blob/v1.7.0/packages/coding-agent/docs/models-configuration.md>；Copilot 缓存 issue：<https://github.com/earendil-works/pi/issues/12316>
7. pi 文档，Prompt Cache Lifetimes：<https://github.com/earendil-works/pi/blob/v1.7.0/packages/coding-agent/docs/models.md#prompt-cache-lifetimes>
8. 各家 CLI 的 `--help`：Claude Code 2.1.332、Codex 0.172.0（`codex resume --help`）、OpenCode 2.4.2（`opencode run --help`）、Gemini CLI 0.71.1、Qwen Code 0.29.0
