---
title: "OpenSpec 2.2 实测：/openspec 路由 skill 怎么分派，缺 skill 时怎么退回 CLI"
description: "OpenSpec 2.2.0 只加了一样东西：名为 openspec 的路由 skill，外加 skill 可以带 references/ 目录。本文在 Linux 上把 2.1.1 的全局安装和项目安装分别升到 2.2.0，核对文件落点和 profile 行为，用 OpenCode 跑了三次 /openspec（问进度、验证后归档、缺 skill 时归档），并测了 openspec update 对 references 文件的修复与覆盖。"
author: Remy
pubDate: 2026-11-30T09:00:00+08:00
lang: zh
tags:
  - openspec
  - sdd
  - ai-coding
  - ai-agents
  - cli
series: openspec
---

**结论先说：** OpenSpec 2.2.0 只加了一个 skill，叫 `openspec`。你在对话框里打 `/openspec`，后面随便说一句话，它会回答问题、把活交给 12 个工作流 skill 里对应的那个，或者按顺序跑好几个；需要的 skill 没装，它就让 agent 直接用 CLI 把这一步做完。[1] 除此之外什么都没变：CLI 的 81 个 help 页面和 2.1.1 逐字相同，工具 ID 还是 87 个，原有 6 个 skill 的文件逐字节相同。升级风险很低，我的建议是升。唯一要提防的是新出现的 `references/` 目录：往里面改东西会被下一次 `update` 覆盖，往里面加文件则迟早会被删掉。

| 你的情况 | 该做什么 |
| --- | --- |
| 升级 CLI | `npm install -g @fission-ai/openspec@latest`（要 Node 22.20.0 以上）；Homebrew 用 `brew upgrade openspec`。[2] |
| skill 装在本机全局（2.1 起新仓库的默认） | 在任意目录跑一次 `openspec update`，看到 `Updated the 7 skills for this machine` 就好。 |
| skill 放在项目里 | 每个项目跑 `openspec update`，然后提交新增的 `.agents/skills/openspec/`（Claude Code 还有 `.claude/skills/openspec` 链接）。 |
| 怎么调用 | Claude Code、Cursor、OpenCode、Gemini CLI、GitHub Copilot 等打 `/openspec`；Codex 里是 `$openspec`；Kimi Code 是 `/skill:openspec`。[3] |
| 已经知道要用哪个 skill | 照旧打 `/openspec-propose`、`/openspec-apply-change` 等，名字和行为都没变。 |
| 用自定义 profile | router 照样会装，只是 `openspec config profile` 的列表里看不到它。profile 一个工作流都不选时，连 router 也不装。 |
| 想给 router 加团队规则 | 别改 `.agents/skills/openspec/` 里的文件。写进 `openspec/config.yaml` 的 `context`、`rules`，或者自建一个 skill。 |
| 队友还在 2.1.1 | 可以混用。2.1.1 的 `update`（加 `--force` 也一样）不会删掉 router，只是它自己不会装。 |

这是 OpenSpec 专题系列的第二期。上一期 [OpenSpec 2.1 实测](/cn/blog/openspec-2-1-hands-on-upgrade/) 讲了 `/opsx` 怎么取消、skill 怎么改放 `.agents` 和全局，本文默认你已经在 2.x 上。没用过 OpenSpec 先看 [OpenSpec 教程：CLI 安装、命令、AGENTS.md 与示例](/cn/blog/openspec-tutorial-cli-commands-agents-md-examples/)；多仓库看 [OpenSpec Stores 多仓库实战](/cn/blog/openspec-1-5-stores-beta-update-guide/)；和 BMAD、Spec Kit 怎么选，看 [规格驱动开发框架对比](/cn/blog/-sddbmad-vs-spec-kit-vs-openspec-vs-promptx/)。

## 2.2.0 只多了一个入口

2.2.0 在 11 月 24 日发布（npm 时间 19:58 UTC，北京时间 25 日凌晨）。release notes 的升级说明只有一句：跑 `openspec update`，它会加上 `openspec` 路由 skill，其他 skill 一个不动。[2] 另外两条是 skill 支持 `references/` 目录，以及 Windows 安装脚本在新的 `openspec.exe` 还被锁住时会重试最多五秒（#2302）。

「其他 skill 一个不动」这句话我核对过。用 2.1.1 在项目里装好 6 个 skill，存一份副本，再用 2.2.0 跑 `update`，两份目录比下来只多出一个 `openspec/`，其余文件一个字节都没变。CLI 这边，把 2.1.1 和 2.2.0 所有命令和子命令的 `--help` 各导出一遍，一共 81 页，`diff` 结果为空；`init --tools` 支持的工具 ID 两版都是 87 个。所以这次升级不会动到你的脚本、CI 或者已有的使用习惯，变化全在 agent 读到的指令里。

<figure class="not-prose my-6"><svg viewBox="0 0 760 330" role="img" aria-label="/openspec 收到一句话之后做什么" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-rt" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">/openspec 收到一句话之后做什么</text><rect x="12" y="48" width="180" height="236" rx="8" fill="#64748b" fill-opacity="0.08"/><text x="22" y="70" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">你的请求</text><rect x="22" y="86" width="160" height="44" rx="6" fill="#64748b" fill-opacity="0.16"/><text x="30" y="113" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">/openspec 加任何话</text><rect x="22" y="148" width="160" height="44" rx="6" fill="#64748b" fill-opacity="0.16"/><text x="30" y="175" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">“X 进行到哪了？”</text><rect x="22" y="210" width="160" height="44" rx="6" fill="#64748b" fill-opacity="0.16"/><text x="30" y="237" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">“验证 X，然后归档”</text><rect x="224" y="48" width="250" height="236" rx="8" fill="#3b82f6" fill-opacity="0.12"/><text x="234" y="70" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">openspec/SKILL.md（57 行，总是读）</text><rect x="234" y="90" width="230" height="40" rx="6" fill="#3b82f6" fill-opacity="0.2"/><text x="244" y="115" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">OpenSpec 是什么、目录在哪</text><rect x="234" y="152" width="230" height="40" rx="6" fill="#3b82f6" fill-opacity="0.2"/><text x="244" y="177" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">12 行路由表：请求 → skill</text><rect x="234" y="214" width="230" height="40" rx="6" fill="#3b82f6" fill-opacity="0.2"/><text x="244" y="239" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">多步请求：按顺序一次一个</text><line x1="194" y1="166" x2="220" y2="166" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-rt)"/><rect x="510" y="48" width="238" height="72" rx="8" fill="#10b981" fill-opacity="0.16"/><text x="520" y="70" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">回答问题</text><text x="520" y="90" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">读 where-things-stand.md 或 answers.md</text><text x="520" y="108" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">先查项目状态，提议下一步，不擅自开工</text><line x1="476" y1="166" x2="506" y2="84" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-rt)"/><rect x="510" y="130" width="238" height="72" rx="8" fill="#8b5cf6" fill-opacity="0.16"/><text x="520" y="152" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">交给已安装的 skill</text><text x="520" y="172" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">例如 openspec-archive-change</text><text x="520" y="190" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">该 skill 自己的规则照旧（要停就停）</text><line x1="476" y1="166" x2="506" y2="166" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-rt)"/><rect x="510" y="212" width="238" height="72" rx="8" fill="#f59e0b" fill-opacity="0.16"/><text x="520" y="234" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">需要的 skill 没装</text><text x="520" y="254" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">读 without-skills.md，改走 CLI</text><text x="520" y="272" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">例如 openspec archive &lt;name&gt; --yes</text><line x1="476" y1="166" x2="506" y2="248" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-rt)"/><text x="12" y="312" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">12 个工作流 skill 仍然可以直接调用，路由器只是多出来的一个入口。</text></svg></figure>

为什么要多一个入口？12 个工作流 skill 的名字并不好记：`new`、`continue`、`ff` 都是写计划，区别在一次写一份还是一次写完；`sync` 和 `archive` 都会合并 spec，区别在 change 关不关。官方的说法是，模型自己并不知道 OpenSpec 的目录、命令和该用哪个工作流，只能猜，router 就是给它的一张地图，并要求它先看项目的真实状态。[1] 我觉得这个判断是对的：skill 列表越长，越需要一个「不知道该用哪个就先找它」的地方。

## router 里写了什么

先看文件。全局安装的机器上，`~/.agents/skills/` 多了一个 `openspec` 目录，`~/.claude/skills/openspec` 是指回去的链接，和其他 skill 的做法一样。

![2.2.0 对一个 2.1.1 全局安装的项目跑 update：dry-run 显示当前目录没有文件要变，只提示会刷新本机 skill；正式运行后 7 个 skill 更新到 v2.2.0；~/.agents/skills/openspec 下是 SKILL.md 和 references 目录里的 answers.md、where-things-stand.md、without-skills.md，共 140 行](/assets/openspec-2-2-router-skill-hands-on/update-global-2-2-0.webp)

`SKILL.md` 一共 57 行，干了四件事。开头两句话说明 OpenSpec 是什么；接着是一张极简的目录地图（`openspec/specs/` 是现状，`openspec/changes/<name>/` 是一次计划中的变更，归档后进 `archive/`）；然后是一张 12 行的表，左边是用户想做的事，右边是对应的 skill；最后是几条规则：一句话可能对应两行就先问用户，多个步骤按顺序一个一个做，前一个 skill 要求停下等用户时就停在那里。它的 frontmatter 里写着 `allowed-tools: Bash(openspec:*)`，也就是只申请跑 `openspec` 命令。

还有一条容易被忽略的规则：如果 agent 是自己挑中了这个 skill，而 `openspec list --json` 报告 `"root": null`，说明这个项目根本没用 OpenSpec，就该把它放到一边、正常回答问题。这条对全局安装尤其重要，因为全局 skill 在你机器上的每个仓库里都看得见。

`references/` 里的三个文件，SKILL.md 只在需要时才让 agent 打开：

- `where-things-stand.md`（10 行）：用户问进度或下一步时读。要求先跑 `openspec list --json`、`openspec status --change "<name>" --json` 再回答，用一两句话说清现状，点出下一步和负责的 skill，然后提议去做，用户点头之前不动手。
- `answers.md`（35 行）：用户问怎么用、怎么配置时读，是一份命令速查，还特别交代 agent 依赖某个参数前先用 `openspec <command> --help` 核对。
- `without-skills.md`（38 行）：某个 skill 没装时读，按 skill 逐条写了等价的 CLI 做法。比如 apply 是读 `openspec instructions apply --json` 列出的上下文文件、按顺序做任务、每做完一项就把 `- [ ]` 改成 `- [x]`；archive 是先确认任务都完成，有没做完的先问用户，再跑 `openspec archive "<name>" --yes`。sync 没有对应命令，只能手动合并，或者干脆归档。

2.3.0 起 `without-skills.md` 已删除，缺 skill 时 router 改为停下并提示安装，见 [OpenSpec 2.3 实测：lifecycle actions 怎么配、什么时候触发，以及 update 不再动全局 skill](/cn/blog/openspec-2-3-lifecycle-actions-hands-on/)。

这种「主文件短、细节按需读」的写法，就是官方说的 references 机制。agent 本来就是先读 SKILL.md、再按指引打开其他文件，OpenSpec 只是把这些文件纳入了安装和更新。[1]

## 升级：全局和项目两种安装都只是加文件

我准备了两个用 2.1.1 初始化的仓库，一个是新仓库默认的全局安装，一个加了 `--scope project`，工具都选 Claude Code、Codex、OpenCode，然后换上 2.2.0。

全局安装那个，`openspec update --dry-run` 的输出只有一句「这个目录里没有文件会变」，外加一行提示说还会刷新本机 `~/.agents/skills` 里的 skill。也就是说，dry-run 不会把全局目录要新增的文件列出来，想先看清楚只能自己去翻 `~/.agents/skills`。正式运行后输出 `Updated the 7 skills for this machine`，`~/.agents/.skill-lock.json` 里每个 skill 的 `ref` 都变成 `v2.2.0`。再跑一次就是 `up to date`。

项目安装那个，dry-run 列得很清楚：6 个文件，4 个是 router 的 SKILL.md 和三个 reference，1 个是 `.claude/skills/openspec` 链接，最后一个是 `~/.config/openspec/config.json`。升级后 `git status` 只有两行未跟踪的新路径，没有任何修改和删除。

![2.2.0 对一个 2.1.1 项目安装的仓库跑 update：dry-run 列出 6 个新增文件，其中包括 ~/.config/openspec/config.json；之后 git status 只有 .agents/skills/openspec/ 和 .claude/skills/openspec 两个未跟踪路径；.claude/skills 下新增 openspec 链接；2.1.1 与 2.2.0 的 skill 目录只差一个 openspec，81 个 help 页面完全相同](/assets/openspec-2-2-router-skill-hands-on/update-project-2-2-0.webp)

那个 `config.json` 值得说一句。这台测试机之前从没写过全局配置，2.2.0 第一次运行时写了一份 `profile: core`、6 个工作流的配置。这对应 PR #2287 里的一处修复：router 一度被算作 core 的第 7 个工作流，导致老用户在一次性迁移时被判成「自定义 profile」，从此装不上 router，每次 `update` 还提示缺一个 core 工作流。发版前改成了 router 不算工作流，只要 6 个都在就按 core 处理。[4] 实测结果也是这样：两个仓库升级后都还是 core。

还有一个小细节：2.2.0 新建仓库时，`init` 的输出已经写成「7 skills」，但「Getting started」那段仍然建议用 `/openspec-propose` 开始，没有提到 `/openspec`。新入口要靠文档和口口相传。

## profile 里看不到 router，但它一直在

`openspec config profile` 打开的选择列表里还是 12 项工作流，没有 router。官方的解释是 router 是入口，不是你挑的工作流，所以只要 profile 里至少有一个工作流，它就会装上。[5]

我用三种 profile 验证了这句话：

![自定义 profile 的三种情况：去掉 archive 后 update 删除 openspec-archive-change，router 保留；全局模式下只选 propose、apply、archive、verify，update 后是 6 个 skill，含 router 和自动带上的 sync-specs；workflows 为空时 profile 显示 none](/assets/openspec-2-2-router-skill-hands-on/custom-profile-router.webp)

- 项目安装，从 core 里取消 archive：`update` 删掉 `openspec-archive-change` 和它的 Claude 链接，router 留着，最后提示「自定义 profile 缺少 1 个 core 工作流：archive」。
- 全局安装，只选 propose、apply、archive、verify：结果是 6 个 skill，除了 router 和选中的 4 个，还多了 `openspec-sync-specs`。这是 profile 的老规矩，选了 archive 或 bulk-archive 就自动带上 sync，源码里写在 `getProfileWorkflows` 里。
- workflows 为空：dry-run 列出 18 个删除，`.agents/skills/` 整个没了，router 也一起删掉。和 changelog 说的「没有工作流就什么都不装」一致。

这里有个推论值得记住：**默认的 core profile 本身就不装 verify**。所以 release notes 里的招牌例子「verify add-auth, then archive it」，在默认安装下一开口就会碰到缺 skill 的情况。router 的 CLI 退路不是给少数人准备的边角功能，而是大多数人第一次用就会走到的路径。

## 用 OpenCode 跑三次 /openspec

接下来是在 agent 里实际调用。项目沿用上一期的 `greet.py` 小例子：一个叫 `add-shout-flag` 的变更已经实现，4 个任务全部勾上，测试通过，只有 `design.md` 没写（spec-driven 模式里 design 是可选的）。用 OpenCode 2.3.2 的 `opencode run` 非交互运行，模型是 OpenCode 的免费模型 big-pickle（deepseek-v4.1-flash 和 mimo-v2.6-flash 的免费额度当天已用完）。

### 问进度：先查，再答，不擅自动手

第一次在 core profile 的仓库里问「where does add-shout-flag stand?」。agent 加载了 `openspec` skill，按指引读了 `where-things-stand.md`，跑了 `openspec list --json`、`openspec status --change add-shout-flag --json` 和 `openspec show`，然后回答：4 个任务都完成了，proposal、specs、tasks 都在，缺 `design.md`，CLI 给出的下一步是写 design。

![OpenCode 用 big-pickle 运行 /openspec where does add-shout-flag stand?：先加载 openspec skill，读 where-things-stand.md，跑 openspec list、status、show，再读 without-skills.md；回答说 4 个任务已完成、缺 design.md，写 design 通常用的 openspec-continue-change 没有安装，问用户要不要写 design 再验证和归档](/assets/openspec-2-2-router-skill-hands-on/agent-router-where-stands.webp)

它还多做了一步：写 design 通常用 `openspec-continue-change`，而这个 skill 不在 core 里，于是它又去读了 `without-skills.md`，告诉我可以用 `openspec config profile` 装上，或者让它按 CLI 路径来，最后问我要不要写完 design 再验证和归档。整个过程没有改任何文件，这正是 `where-things-stand.md` 要求的「提议，等用户同意」。

美中不足的是，它把 design 当成了必经的下一步。`openspec status` 只是如实报告 design 处于 `ready`，并没有说它必需；router 把这个状态原样转述，等于把一个可选项变成了待办。对新手这是个小误导。

### 验证后归档，core profile：一半走 CLI，一半走 skill

第二次说「verify add-shout-flag, then archive it」。verify 没装，archive 装了，正好一边一种。

agent 读了 `without-skills.md`，按 verify 那一节自己读任务和 spec、读代码、跑 `python greet.py Ada --shout` 和单元测试，确认两个场景都满足。接着加载 `openspec-archive-change`，这个 skill 先查了归档目录有没有同名文件夹（2.1.1 修的那个问题），然后想问我一个问题。因为是非交互运行，问题被 OpenCode 取消，agent 按「做合理假设并说明」继续：调用 `openspec-sync-specs` 把需求合进主 spec，再手动把 change 目录挪进 `archive/2026-11-30-add-shout-flag/`。和上一期一样，archive skill 全程没有调用 `openspec archive` 命令。主 spec 新增了「Shout the greeting」和两个场景，`openspec validate --all` 通过。

### 验证后归档，skill 都没装：全走 CLI

第三次换了一个只选 propose、explore、apply、update 的仓库，verify、archive、sync 都没有，同样一句话。

![OpenCode 在缺少 verify、archive、sync skill 的仓库里运行 /openspec verify add-shout-flag, then archive it：读 without-skills.md，检查任务、spec 和代码并跑测试，查看 openspec archive --help 和 validate，在临时副本里试跑归档，然后在项目里执行 openspec archive add-shout-flag --yes；最后说明两个 skill 未安装、已按 CLI 路径完成，并给出安装方法](/assets/openspec-2-2-router-skill-hands-on/agent-router-verify-archive-fallback.webp)

verify 部分和第二次一样。到了归档，agent 先看了 `openspec archive --help`、跑了 `openspec validate`，然后自作主张把整个项目复制到 `/tmp` 里先试跑一次归档，确认没问题后才在项目里执行 `openspec archive add-shout-flag --yes`。最终的主 spec 和第二次几乎一样，只多一个空行：CLI 在 `## Requirements` 标题下补了一行空行，格式更规整。结尾它说明 verify 和 archive 都没装、已按 CLI 路径完成，并给出 `openspec config profile` 加 `openspec update` 的装法，和文档里 router 的约定一致。[5]

<figure class="not-prose my-6"><svg viewBox="0 0 760 268" role="img" aria-label="三次实测里，agent 实际打开了哪些文件" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-ld" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">三次实测里，agent 实际打开了哪些文件</text><text x="194" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">SKILL.md</text><text x="194" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6">57 行</text><text x="276" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">where-things-stand</text><text x="276" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6">10 行</text><text x="418" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">answers</text><text x="418" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6">35 行</text><text x="490" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">without-skills</text><text x="490" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6">38 行</text><text x="596" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">又调用的 skill</text><text x="596" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6"></text><rect x="12" y="86" width="736" height="44" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="105" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">问进度</text><text x="22" y="122" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">core 档</text><rect x="190" y="94" width="76" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="228.0" y="112" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">读了</text><rect x="272" y="94" width="136" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="340.0" y="112" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">读了</text><rect x="414" y="94" width="66" height="28" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="447.0" y="112" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">没读</text><rect x="486" y="94" width="100" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="536.0" y="112" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">读了</text><text x="596" y="112" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">—（缺 continue，只提示）</text><rect x="12" y="138" width="736" height="44" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="157" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">验证后归档</text><text x="22" y="174" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">core 档，没装 verify</text><rect x="190" y="146" width="76" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="228.0" y="164" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">读了</text><rect x="272" y="146" width="136" height="28" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="340.0" y="164" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">没读</text><rect x="414" y="146" width="66" height="28" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="447.0" y="164" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">没读</text><rect x="486" y="146" width="100" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="536.0" y="164" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">读了</text><text x="596" y="164" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">archive-change、sync-specs</text><rect x="12" y="190" width="736" height="44" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="209" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">验证后归档</text><text x="22" y="226" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">去掉 archive/sync</text><rect x="190" y="198" width="76" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="228.0" y="216" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">读了</text><rect x="272" y="198" width="136" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="340.0" y="216" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">读了</text><rect x="414" y="198" width="66" height="28" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="447.0" y="216" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">没读</text><rect x="486" y="198" width="100" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="536.0" y="216" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">读了</text><text x="596" y="216" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">—（全走 CLI）</text><text x="12" y="256" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">OpenCode 2.3.2 + big-pickle，每行一次真实运行。answers.md 三次都没被打开：问的是进度和动手，不是用法。</text></svg></figure>

把三次运行实际打开的文件摆在一起看，按需加载确实生效了：57 行的 SKILL.md 每次都读，三个 reference 只在用得上时才打开，`answers.md` 三次都没碰。

### 退路能用，但刹车靠模型自觉

我对这个退路的评价是：能用，而且比我预想的稳。但有一点要心里有数。`without-skills.md` 里 archive 那一节写的是「有没完成的，先告诉用户并询问」，可真正执行的命令带着 `--yes`，CLI 自己的确认被跳过了。第三次运行里，design.md 缺失这件事是 agent 自己判断「不重要」然后继续的，没有停下来问。它判断得没错，但这道刹车完全落在模型的理解上。

两次归档都是在 `opencode run` 的非交互模式下跑的，所以「遇到要批准的步骤就停」这一点我没能直接观察到：第二次 archive skill 想问的问题是被工具取消的，不是被模型跳过的。在交互会话里，它应该会停下来等你。如果你的仓库很在意归档前的人工确认，我的建议是把 archive 和 verify 都装上，让专门的 skill 去管自己的检查步骤，而不是全靠 router 的退路。

## references/：update 会帮你修，也会覆盖你

2.2.0 的 release notes 专门写了一条改进：删掉或改动过的 reference 文件，下次 `openspec update` 会恢复。[2] 原理是 SKILL.md 的 frontmatter 里多了 `metadata.references: "4dc55c469b49"`，记着这组 reference 的摘要；`update` 现在比对整个 skill 目录，不再只看 SKILL.md。[4] 我在项目安装的仓库里试了四种情况：

<figure class="not-prose my-6"><svg viewBox="0 0 760 270" role="img" aria-label="openspec update 怎么对待 references/ 里的文件" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-up" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">openspec update 怎么对待 references/ 里的文件</text><text x="22" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">你做了什么</text><text x="452" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">下一次 update</text><text x="592" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">结果</text><rect x="12" y="66" width="736" height="36" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="89" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">删掉 answers.md</text><text x="452" y="89" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">dry-run 标 add</text><rect x="586" y="71" width="156" height="26" rx="5" fill="#10b981" fill-opacity="0.22"/><text x="594" y="89" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">补回来</text><rect x="12" y="110" width="736" height="36" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="133" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">在 where-things-stand.md 加一条团队规则</text><text x="452" y="133" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">dry-run 标 update</text><rect x="586" y="115" width="156" height="26" rx="5" fill="#ef4444" fill-opacity="0.22"/><text x="594" y="133" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">整份覆盖，规则没了</text><rect x="12" y="154" width="736" height="36" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="177" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">新加 references/team.md，skill 没变</text><text x="452" y="177" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">No changes</text><rect x="586" y="159" width="156" height="26" rx="5" fill="#f59e0b" fill-opacity="0.22"/><text x="594" y="177" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">暂时留着</text><rect x="12" y="198" width="736" height="36" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="221" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">同上，但 SKILL.md 也被改过（或新版要重写）</text><text x="452" y="221" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">dry-run 标 delete</text><rect x="586" y="203" width="156" height="26" rx="5" fill="#ef4444" fill-opacity="0.22"/><text x="594" y="221" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">team.md 被删</text><text x="12" y="258" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">SKILL.md 的 metadata.references 记着 references 的摘要，update 比对整个 skill 目录。</text></svg></figure>

![references 目录的四种改动：删掉 answers.md 后 dry-run 标 add，update 补回；在 where-things-stand.md 末尾加团队规则后 dry-run 标 update，update 后规则计数为 0；新加 references/team.md 时 dry-run 显示 No changes，文件保留；同时改动 SKILL.md 后 dry-run 列出 delete team.md 和 update SKILL.md，update 后 team.md 消失，SKILL.md 的改动也没了](/assets/openspec-2-2-router-skill-hands-on/references-repair.webp)

前两种是修复：误删的文件回来了，这是好事；改过的文件被整份覆盖，团队规则 `grep` 计数为 0。这和上一期说的老问题一样，`update` 不会把「你改过它」当成需要保护的东西，dry-run 只标一个普通的 `update`。

后两种更隐蔽。自己往 `references/` 里加一个 `team.md`，只要 skill 本身没变，`update` 会说 `No changes`，文件留着，看起来很安全。可一旦这个 skill 需要重写（你或别人改过 SKILL.md，或者将来某个版本更新了 router），dry-run 就会列出 `delete .agents/skills/openspec/references/team.md`，正式运行后它就没了。也就是说，加进去的文件能活多久，取决于 OpenSpec 下次什么时候更新这个 skill，这是一颗定时炸弹。

结论很简单：`.agents/skills/openspec/` 当作只读目录。团队约定写进 `openspec/config.yaml` 的 `context` 和 `rules`，agent 生成 proposal、tasks 这些文件时，`openspec instructions` 会把它们一并带上；需要更长的说明，就建一个名字不和内置 skill 冲突的 skill，比如 `.agents/skills/team-openspec/`，`update` 不会碰它。

## 社区反馈，以及接下来可能会变的东西

过去一周 OpenSpec 仓库里没有关于 router 的 bug 报告。和 2.2.0 有关的 issue 只有两个小问题：`init` 末尾那句补全提示是红色的，看着像报错（#2311）；文档里的 `nix profile install` 已经被 Nix 标为过时写法（#2316）。[6][7] X 上的讨论以转述新功能为主，比如「一个入口对应 12 个现有 skill，原来的命令照用，需要审批的步骤照样会停」。[8] 也有人不喜欢这类越来越重的 skill，觉得最终都会被淘汰，虽然他自己还在用 OpenSpec。[9]

更值得关注的是维护者自己的方向。PR #2298 是一份还没合并的设计简报，提议让每个 skill 都能独立完成自己的工作：12 个工作流收成 10 个，全部默认安装，`openspec config profile` 取消，router 的 `without-skills.md` 也一并去掉，理由正是「可选 skill 让每个 skill 都不知道别的 skill 在不在」。[10] 如果这份简报落地，本文测的 CLI 退路可能只是一个过渡设计。

另一件事已经合进 main，但还没发版：lifecycle actions（#2305、#2306、#2307，11 月 27 日到 29 日合入）。它允许在 `openspec/config.yaml` 的 `lifecycle:` 下声明具名的 agent 指令，挂到 `change.create.before`、`change.apply.before` 等检查点上，由 propose、apply、archive 这些 skill 在对应时机执行，并新增 `openspec lifecycle actions` 命令。待发布的版本 PR（#2309）把它列为 2.3.0。[11] 这些都还没进 npm，本文没有测，等发版后再写。

2.3.0（12 月 2 日）已正式发布 lifecycle actions，实测见 [OpenSpec 2.3 实测：lifecycle actions 怎么配、什么时候触发，以及 update 不再动全局 skill](/cn/blog/openspec-2-3-lifecycle-actions-hands-on/)。

## 没测到的

- 在 Claude Code 和 Codex 里实际调用 router（这台机器没有登录这两个工具）；Kimi Code 的 `/skill:openspec`。
- 交互会话里，多步请求在需要批准的步骤是否真的停下。三次 agent 运行都是非交互的。
- Windows 安装重试（#2302）、Homebrew、Nix 和独立二进制安装。
- 免费模型之外的模型。big-pickle 跑得很守规矩，换一个更激进的模型，退路里那道「先问用户」的刹车未必还能保住。

## 参考来源

1. OpenSpec CHANGELOG，2.2.0（PR #2287）：<https://github.com/Fission-AI/OpenSpec/blob/main/CHANGELOG.md>
2. OpenSpec v2.2.0 release notes：<https://github.com/Fission-AI/OpenSpec/releases/tag/v2.2.0>；安装文档：<https://openspec.dev/docs/installation>
3. OpenSpec 文档，Quickstart（Not sure what to ask? Start with openspec）：<https://openspec.dev/docs/quickstart>
4. PR [#2287](https://github.com/Fission-AI/OpenSpec/pull/2287)：add an /openspec router with references, keeping every skill as a tab-complete shortcut
5. OpenSpec 文档，Skills：<https://openspec.dev/docs/skills>；Profiles：<https://openspec.dev/docs/profiles>
6. Issue [#2311](https://github.com/Fission-AI/OpenSpec/issues/2311)：Shell completion tip has unexpected color
7. Issue [#2316](https://github.com/Fission-AI/OpenSpec/issues/2316)：Nix command install is deprecated
8. @Jaythschild 在 X 上的帖子（2026-11-27）：<https://x.com/Jaythschild/status/2126244665867313160>；@liuzhihangs（2026-11-26）：<https://x.com/liuzhihangs/status/2125780614217650310>
9. @HikariLanCN 的回复（2026-11-26）：<https://x.com/HikariLanCN/status/2125876188812050927>
10. PR [#2298](https://github.com/Fission-AI/OpenSpec/pull/2298)：docs(skills): brief for skills that each do one job and stand alone
11. PR [#2305](https://github.com/Fission-AI/OpenSpec/pull/2305)、[#2306](https://github.com/Fission-AI/OpenSpec/pull/2306)、[#2307](https://github.com/Fission-AI/OpenSpec/pull/2307)：lifecycle actions；版本 PR [#2309](https://github.com/Fission-AI/OpenSpec/pull/2309)：chore(release): version packages
