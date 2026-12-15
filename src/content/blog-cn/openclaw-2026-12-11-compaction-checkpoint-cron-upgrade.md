---
title: "OpenClaw 2026.12.11 实测：压缩改成任务状态检查点，升级回不去，定时任务被拦终于算失败"
description: "OpenClaw 从 2026.12.4 到 12.11 一周发了七个正式版。实测四件跟常驻个人助理直接相关的事：上下文压缩从五段摘要换成九段任务状态检查点，模型不守格式时宁可不压；旧配置和数据库一升级就回不到 12.4；被 exec 策略拦下的定时任务从「成功」改报「失败」；新会话每轮固定输入少了一半多。附升级步骤和坑。"
author: Remy
pubDate: 2026-12-15T09:00:00+08:00
lang: zh
tags:
  - ai-agents
  - open-source
  - security
  - memory
series: personal-agent
---

**结论先说：** 值得升，但要按顺序来。OpenClaw 2026.12.11 相对 12.4 有三处会直接影响常驻用法：压缩（compaction）改成了九段式的「任务状态检查点」，用户原话逐字保留，模型写不出合格的检查点就干脆不压；12.4 的压缩配置项被整体退役，数据库 schema 也会被迁到新版本，**升上去之后旧版本打不开你的数据**；定时任务里命令被策略拦下时，运行记录终于从 `ok` 变成 `error`。另外，新会话第一轮请求的体积从 78.6 KB 降到 37.5 KB。

升级前后建议这样做：

```bash
openclaw backup create                 # 先备份，这是唯一的回退路径
npm i -g openclaw@2026.12.11
openclaw doctor --fix --non-interactive  # 删掉退役配置、迁移数据库
openclaw config validate               # 看到 Config valid 再重启网关
```

| 变化 | 12.4 的表现 | 12.11 的表现 | 你要做什么 |
| --- | --- | --- | --- |
| 压缩格式 | 单独的摘要请求，5 个标题，外加一段确定性记录 | 9 个标题的检查点，引用 `[m:n]`，原话由 OpenClaw 贴回 | 自定义 `compaction.mode`、`qualityGuard`、压缩 provider 插件的，要重新看文档 |
| 模型不守格式 | 重试后写入「degraded」摘要，会话照用 | 重写一次、换 cold 请求再重写一次，仍不行就**什么都不写** | 本地小模型当主模型的，留意 `/compact` 报错，必要时 `/new` |
| 旧配置 | — | CLI 直接拒跑，网关启动时自动删键 | 跑 `doctor --fix` |
| 回退 | — | 12.4 拒绝打开 schema 42 的库 | 升级前 `backup create` |
| 定时任务里命令被拒 | `status: ok`，`succeeded` | `status: error`，`failed`，CLI 退出码 1 | 有监控脚本看 `cron runs` 的，现在能抓到这类失败了 |
| 新会话第一轮请求 | system 48,456 字符，17 个工具 | system 16,811 字符，14 个工具 | 什么都不用做 |

这是「Personal Agent 开源项目」系列第三期。前两期是横评：[第一期比记忆和定时任务](/cn/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)，[第二期比微信飞书接入和部署成本](/cn/blog/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/)。从这一期起，稳定跟踪的几个项目有了实质新版本，就单独拿出来深测。

## 这周为什么只测 OpenClaw

下表数字来自 2026-12-15 上午 9 点多（Asia/Shanghai）的 GitHub API，release 日期为 UTC。

| 项目 | 星数 | 最新正式版 | 本周变化 | 本期 |
| --- | --- | --- | --- | --- |
| OpenClaw | 396,186 | v2026.12.11（12-14） | 12.5 到 12.11 七个正式版，压缩、定时任务、权限都有改动 | 深测 |
| Hermes Agent | 272,307 | v1.0.4（12-14） | 补丁版，官方说完整说明随 1.1.0 发 | 跳过，1.0 本身见 [Hermes 1.0 实测](/cn/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/) |
| nanobot | 50,767 | v0.5.1（12-14） | 补丁版：复用稳定提示内容、断线恢复 | 跳过 |
| ZeroClaw | 33,776 | v0.9.1（12-13） | 修了一个 shell 路径检查漏洞，Telegram 群信任 | 跳过，等大版本 |
| CowAgent | 48,344 | 2.3.0（11-26） | 无新版 | — |
| QwenPaw | 38,786 | v2.3.0.post1（11-18） | 仍是 v2.3.1 beta | — |
| NanoClaw | 31,281 | v2026.11.0（11-20） | 无新版 | — |
| n8n-io/nod | 7,555 | nod-v0.10.16（12-14） | 几乎每天发版，桌面应用为主，Linux 仍是预览 | 观察 |
| CopilotKit/OpenBot | 15,772 | v1.2.22（12-13） | 自托管 Compose，删除类操作改成先确认 | 观察 |
| andrewyng/openworker | 23,576 | v0.3.1（10-05） | 有推送，无新版 | 观察 |

Hacker News 和 X 上这一周没有冒出新的、热度够高的开源个人助理项目；X 上被转得最多的是一个「personal agent RL 环境」，那是训练用的环境，不是助理本身。

## 一周七个正式版，改了什么

12-08 到 12-14，OpenClaw 发了 12.5、12.6、12.7、12.8、12.9、12.10、12.11 七个正式版，中间还穿插着 beta。体量最大的是 12.6（release 页写着 3,422 个 PR、217 位贡献者）和 12.9（`v2026.12.8..v2026.12.9` 之间 2,752 个提交）。大部分条目是控制台和移动端的修补，跟「常驻个人助理」相关的集中在四块：

- **上下文压缩**（12.9）：换成结构化检查点，退役一批配置。这是本期的重点。
- **定时任务**（12.6、12.9）：被拒命令算失败，所有权转移，账号退出后不再自动停用任务，可选的「把数值巡检转成脚本」。
- **权限跟着会话走**（12.5 起陆续）：网关直连请求、MCP Apps、ACP agent 都按使用它们的会话和 agent 的策略执行；12.11 的 `pairing approve` 默认只给私聊权限，不再顺手把对方设成命令 owner。
- **记忆的「不可信写入」**（12.6）：一轮里用过托管网页搜索、召回过被隔离的笔记、或者子 agent 的答案来自网络，之后写进 `MEMORY.md` / `USER.md` 的内容都标成不可信，不进自动上下文，等你在编辑器里改过一次才恢复。

前两块实测了，后两块按文档描述，文末单独列出。

## 压缩：从「摘要」变成「任务状态检查点」

个人助理和 coding agent 最大的区别之一，是一个会话可能拖上几周。上下文总会满，满了就得压。压得好不好，决定了它三天后还记不记得你说过「只要靠窗座位」。

测法：同一个 mock 模型，同一段五轮对话（东京团建行程：靠窗、每人预算 1800、航班候选、订酒店的编号 `QX7-4421-TYO`、改选全日空、两家酒店待比较），然后 `openclaw sessions compact`，再看下一轮请求里模型实际收到了什么。

<figure class="not-prose my-6"><svg viewBox="0 0 800 510" role="img" aria-label="OpenClaw 压缩：12.4 的摘要 vs 12.11 的任务状态检查点" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="26.0" font-size="15" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">OpenClaw 压缩：12.4 的摘要 vs 12.11 的任务状态检查点</text><rect x="20.0" y="44.0" width="370.0" height="360.0" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.55"/><text x="205.0" y="66.0" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2026.12.4（safeguard 摘要）</text><rect x="410.0" y="44.0" width="370.0" height="360.0" rx="5" fill="#3b82f6" fill-opacity="0.06" stroke="#3b82f6" stroke-opacity="0.55"/><text x="595.0" y="66.0" font-size="13" text-anchor="middle" font-weight="bold" fill="#3b82f6" fill-opacity="1">2026.12.11（任务状态检查点）</text><rect x="32.0" y="80.0" width="346.0" height="82.0" rx="5" fill="#64748b" fill-opacity="0.13" stroke="#64748b" stroke-opacity="0.55"/><text x="42.0" y="99.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">单独发一个摘要请求：不带工具，换成摘要专用 system</text><text x="42.0" y="115.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">5 个标题：Decisions / Open TODOs /</text><text x="42.0" y="131.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Constraints/Rules / Pending user asks /</text><text x="42.0" y="147.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Exact identifiers</text><line x1="205.0" y1="162.0" x2="205.0" y2="178.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M205.0,178.0 L202.4,172.6 L207.6,172.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="32.0" y="180.0" width="346.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.13" stroke="#f59e0b" stroke-opacity="0.55"/><text x="42.0" y="199.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">另附：拆分回合的前缀摘要</text><text x="42.0" y="215.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">另附：确定性记录（用户原话、</text><text x="42.0" y="231.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">高频标识符），不经模型</text><line x1="205.0" y1="246.0" x2="205.0" y2="262.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M205.0,262.0 L202.4,256.6 L207.6,256.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="32.0" y="264.0" width="346.0" height="66.0" rx="5" fill="#ef4444" fill-opacity="0.13" stroke="#ef4444" stroke-opacity="0.55"/><text x="42.0" y="283.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">质量审计不过 → 重试（maxRetries）</text><text x="42.0" y="299.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">仍不过 → 写入「degraded」摘要，</text><text x="42.0" y="315.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">会话照样可用，但细节可能丢</text><rect x="422.0" y="80.0" width="346.0" height="66.0" rx="5" fill="#3b82f6" fill-opacity="0.13" stroke="#3b82f6" stroke-opacity="0.55"/><text x="432.0" y="99.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">warm：在下一次请求末尾追加检查点指令，</text><text x="432.0" y="115.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">前缀和工具不变，能吃到 prompt cache</text><text x="432.0" y="131.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">装不下才改发 cold 请求</text><line x1="595.0" y1="146.0" x2="595.0" y2="156.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,156.0 L592.4,150.6 L597.6,150.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="158.0" width="346.0" height="66.0" rx="5" fill="#3b82f6" fill-opacity="0.13" stroke="#3b82f6" stroke-opacity="0.55"/><text x="432.0" y="177.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">9 个标题：Goal / Pending asks / In progress /</text><text x="432.0" y="193.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Next / Done / Decisions / Constraints /</text><text x="432.0" y="209.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Exact identifiers / Unverified；预算 6,000 token</text><line x1="595.0" y1="224.0" x2="595.0" y2="234.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,234.0 L592.4,228.6 L597.6,228.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="236.0" width="346.0" height="66.0" rx="5" fill="#10b981" fill-opacity="0.13" stroke="#10b981" stroke-opacity="0.55"/><text x="432.0" y="255.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">模型只写 [m:n] 引用，OpenClaw 把</text><text x="432.0" y="271.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">被引用的用户原话逐字贴回去</text><text x="432.0" y="287.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">再压缩时在旧检查点上原地更新</text><line x1="595.0" y1="302.0" x2="595.0" y2="312.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,312.0 L592.4,306.6 L597.6,306.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="314.0" width="346.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.13" stroke="#f59e0b" stroke-opacity="0.55"/><text x="432.0" y="333.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">缺标题 / 引用不存在 / 超预算 → 重写一次</text><text x="432.0" y="349.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">→ cold 请求再来一轮 → 仍失败：</text><text x="432.0" y="365.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">什么都不写，历史保持原样</text><rect x="20.0" y="418.0" width="760.0" height="76.0" rx="5" fill="#8b5cf6" fill-opacity="0.1" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="36.0" y="440.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">实测（同一 mock 模型、同一段 5 轮对话）</text><text x="36.0" y="462.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">• 守格式：12.4 调 2 次模型；12.11 调 1 次</text><text x="36.0" y="482.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">• 不守格式：12.4 调 6 次，写入 degraded 摘要；12.11 调 4 次，拒绝压缩</text></svg></figure>

**12.4 的做法**是另开一个摘要请求：换一个摘要专用的 system prompt，不带工具，把对话拼成纯文本，要求按 Decisions、Open TODOs、Constraints/Rules、Pending user asks、Exact identifiers 五个标题写。回合被切成两半时还要再写一段前缀摘要。最后 OpenClaw 自己再附一段不经模型的「确定性记录」：被压掉的用户原话、出现最多的标识符。守格式的模型下，这一步调两次模型，注入的摘要块 2,400 字符，用户原话在「最近几轮原样保留」和「确定性记录」里各出现一遍。

**12.11 的做法**是 warm 请求：直接在下一次正常请求的末尾追加一段检查点指令，system prompt 和 14 个工具都不变，所以前缀能命中 prompt cache；只有装不下时才退回 cold 请求。指令要求九个标题，顺序固定：Goal、Pending asks、In progress、Next、Done、Decisions、Constraints、Exact identifiers、Unverified，预算 6,000 token。关键的一条规则是：Pending asks 和 Constraints 每项都要用 `[m:n]` 引用原消息，模型不要转述，OpenClaw 会把被引用的那条原话逐字贴在引用后面。

![OpenClaw 2026.12.11 压缩后，下一轮请求里注入的检查点：九个标题，每条引用后面跟着用户原话](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/compact-1211.webp)

这个设计我认为是对的。摘要最容易出事的地方，是模型把「预算上限 1800」转述成「预算适中」，或者把编号抄错一位。12.11 把这类信息的「抄写」从模型手里拿走了：模型只负责判断哪条消息是约束、哪条是待办，原文由程序贴。检查点结尾还附了一句：要找更早的细节，用 `sessions_search` 和 `sessions_history` 去查，不要猜。守格式的模型下，这一步只调一次模型，检查点块 1,319 字符，比 12.4 短了将近一半。

一个小插曲说明 12.4 的兜底并不可靠：它的确定性记录里，「出现最多的标识符」只抓到了文件路径 `/home/me/trips/tokyo-2027.md`，订单号 `QX7-4421-TYO` 没进去，只能靠原话那段保住。

### 模型不守格式时，两版的选择正好相反

把 mock 换成不按标题写的回复，差别就出来了：

![模型不按要求的标题写时：12.4 写入 degraded 摘要并给出警告，12.11 拒绝压缩、历史原样保留](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/compact-fail.webp)

12.4 调了六次模型（主摘要和前缀摘要各重试），最后还是写入了一份标记为 degraded 的摘要，命令行打出警告，退出码 0。12.11 调了四次（warm 重写一次，cold 再来一轮），然后报 `nothing was compacted`，退出码 1，历史一个字没动。

12.11 的选择更适合个人助理：一份缺了约束的坏摘要会悄悄替换掉原始历史，之后每一轮都建立在错误的记忆上；拒绝压缩至少让问题停在原地，你还能 `/new` 或换个大一点的模型。代价也要看清楚：如果主模型是本地的小模型，经常写不出九个标题，那自动压缩会反复失败，等上下文真的装不下时，这一轮就以错误结束。用小模型跑 OpenClaw 的，升级后第一件事是手动 `/compact` 一次，看能不能过。

另外两项跟压缩相关的新开关：`agents.defaults.compaction.idle`（默认关）会在缓存过期后的第一次请求前，对 15 万 token 以上的会话提前压缩；`notifyUser` 打开后压缩开始和结束都会在聊天里提示。degraded 的警告则不受这个开关控制，总会出现。

## 升级是单向的

12.9 的说明里有一句容易被忽略的话：Doctor 改过的配置，回退代码不会自动撤销。实测比这句话更严格。

拿一份 12.4 用过的状态目录（配置里有 `compaction.mode: safeguard`、`qualityGuard.maxRetries`、`contextLimits.postCompactionMaxChars` 三个后来退役的键），直接换上 12.11：

![12.4 的配置换上 12.11：config validate 报未识别的键，agent --local 直接拒跑；gateway run 自动删键并迁移数据库](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/upgrade.webp)

两条路径表现不同。命令行的 `openclaw agent --local` 直接拒跑，说配置无效，让你跑 `doctor --fix`。`openclaw gateway run` 则不问，启动时自己把三个键删掉，把 state 库从 schema 41 迁到 42，照常起来。也就是说，用系统服务跑网关的人，升级后重启一次就完成了迁移，可能根本没意识到配置被改过。

用 Doctor 迁移是另一份同样的副本，26 秒跑完，会在库旁边留 `.pre-startup-migration-*.bak`；网关自动迁移那条路径没有留这类文件。

![doctor --fix：保存迁移前的 SQLite 备份，agent 库从 v43 升到 v47，删掉三个退役配置键，之后 config validate 通过](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/doctor-fix.webp)

然后试着退回 12.4：

![回退到 2026.12.4：state 库是 schema 42，旧版只支持 41，拒绝打开，提示还原升级前用 backup create 做的备份](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/rollback.webp)

12.4 拒绝打开，理由写得很清楚：库是 schema 42，它只认 41；要用旧版，就还原升级前 `openclaw backup create` 做的备份。在测试机上 `backup create` 用了 6 秒，归档 2.1 MB，里面是五个 SQLite 库的在线拷贝加校验。几十个会话、跑了几个月的实例会大很多，但这一步省不得。

<figure class="not-prose my-6"><svg viewBox="0 0 800 350" role="img" aria-label="从 12.4 升到 12.11：哪一步是单向的" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="26.0" font-size="15" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">从 12.4 升到 12.11：哪一步是单向的</text><rect x="20.0" y="50.0" width="230.0" height="104.0" rx="5" fill="#64748b" fill-opacity="0.12" stroke="#64748b" stroke-opacity="0.55"/><text x="30.0" y="70.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2026.12.4 的状态</text><text x="30.0" y="90.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">openclaw.json 里有</text><text x="30.0" y="105.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">compaction.mode / qualityGuard</text><text x="30.0" y="120.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">contextLimits.postCompactionMaxChars</text><text x="30.0" y="135.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">state 库 schema 41</text><line x1="250.0" y1="102.0" x2="280.0" y2="102.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M280.0,102.0 L274.6,104.6 L274.6,99.4 z" fill="currentColor" fill-opacity="0.6"/><rect x="282.0" y="62.0" width="210.0" height="80.0" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="292.0" y="82.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">先做：openclaw backup create</text><text x="292.0" y="102.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">测试机上约 6 秒，</text><text x="292.0" y="117.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">归档 2.1 MB（含 5 个 SQLite 库）</text><line x1="492.0" y1="90.0" x2="540.0" y2="70.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,70.0 L536.0,74.5 L534.0,69.7 z" fill="currentColor" fill-opacity="0.6"/><line x1="492.0" y1="114.0" x2="540.0" y2="170.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,170.0 L534.5,167.6 L538.5,164.2 z" fill="currentColor" fill-opacity="0.6"/><rect x="542.0" y="40.0" width="238.0" height="66.0" rx="5" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-opacity="0.55"/><text x="552.0" y="60.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">12.11 CLI（agent --local）</text><text x="552.0" y="80.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">config is invalid，直接拒跑</text><text x="552.0" y="95.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">提示 openclaw doctor --fix</text><rect x="542.0" y="130.0" width="238.0" height="82.0" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="552.0" y="150.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">12.11 gateway run</text><text x="552.0" y="170.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">自动删掉退役的键</text><text x="552.0" y="185.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">state 库原地迁到 schema 42</text><text x="552.0" y="200.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">照常启动</text><line x1="660.0" y1="212.0" x2="660.0" y2="238.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M660.0,238.0 L657.4,232.6 L662.6,232.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="542.0" y="240.0" width="238.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="552.0" y="260.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">回退到 12.4</text><text x="552.0" y="280.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">拒绝打开：schema 42 &gt; 41</text><text x="552.0" y="295.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">只能还原升级前的备份</text><line x1="387.0" y1="142.0" x2="387.0" y2="272.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" stroke-dasharray="3 3"/><line x1="387.0" y1="272.0" x2="540.0" y2="272.0" stroke="#10b981" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,272.0 L534.6,274.6 L534.6,269.4 z" fill="#10b981" fill-opacity="0.6"/><text x="20.0" y="336.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.9">迁移只删不还：回退代码不会把删掉的配置加回来</text></svg></figure>

如果你有自定义的压缩 provider 插件，或者维护着用 `registerCompactionProvider()` 的插件，12.9 起这些接口已移除，官方的插件迁移文档里有对应条目。12.4 文档里「设了 provider 就强制 safeguard 模式」的那套行为也随之没了，自定义的摘要逻辑现在归 context engine 管。

## 定时任务：被拦下的命令终于算失败

[第一期](/cn/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)测过 OpenClaw 的定时任务投递，第二期提到 12.4 让定时任务按调用者的权限执行。这次看另一个问题：权限拦下了，运行记录怎么写。

测法：`openclaw exec-policy preset deny-all` 把命令执行整体关掉，再建一个 isolated 定时任务，内容是让 agent 调 `exec` 在 `/tmp` 下建一个文件，然后 `openclaw cron run <id> --wait`。

![同一个定时任务、同一个 deny-all 策略：12.4 记为 ok / succeeded，12.11 记为 error / failed 并给出被拒原因](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/cron-deny.webp)

两版都没让命令执行，文件都没建出来，安全上没差别。差别在记录：12.4 写的是 `status: ok`、`succeeded`，摘要里藏着一句工具返回的 `exec denied`；12.11 写的是 `status: error`、`failed`，错误字段直接是 `execution_denied failure from exec (SYSTEM_RUN_DENIED)`，CLI 退出码也变成 1。

这件事对常驻助理比看起来重要。「每天早上 8 点汇总邮件」这种任务，你不会每天去看运行日志，只会在出错时收到提醒。12.4 下，权限配置一改，任务就静悄悄地每天「成功」一次，什么也没干。12.11 下它会进失败列表，侧栏 Automations 图标上有红点。

同期定时任务还有几处改动值得知道（按 release 说明）：

- 账号退出或重新登录后，定时任务不再被自动停用；记录的账号被删掉时，下次运行会换用同一 provider 的其他账号，身份和计费可能随之变化。之前因此被停用的任务，要手动 `openclaw automations enable <id>` 一次。
- 任务所有权可以转移，接收方确认前，任务仍按原 owner 和原计划运行。
- `cron.skipMissedJobs: true` 可以让网关离线期间错过的周期任务直接跳到下一次，不补跑。
- 12.9 新增可选的「转成脚本」：只针对单条命令的数值巡检，满足「最近 20 次里有安静和告警两种结果、之后又有 4 次一致」才会提示，转换要你明确同意，转成脚本后每次启动仍按当前请求者的权限检查。

## 新会话每轮固定输入少了一半多

同样的默认安装、同一个 mock 模型，新会话第一轮请求的体积：

![2026.12.4 与 12.11 新会话第一轮请求：system 字符数、工具数、工具 schema 字节数、请求体总字节数](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/prompt-size.webp)

| | 12.4 | 12.11 |
| --- | --- | --- |
| system prompt | 48,456 字符 | 16,811 字符 |
| 工具数 | 17 | 14 |
| 工具 schema | 27,621 字节 | 18,607 字节 |
| 请求体 | 78,641 字节 | 37,497 字节 |

12.6 的说明解释了原因：延迟加载的工具目录只列名字，两个 skill 工具都在时 skill 也只列名字，没有消息路由的会话不再带 `message` 工具；记忆、委派、会话、界面相关的长说明从 system prompt 挪进了各工具的描述。实测工具列表里，`subagents`、`agents_wait`、`message`、`github_publish` 不再默认展开，需要时通过 `tool_search` 找。说明里也写了，这只对新会话生效，已有会话保持原来的提示。第一期量到的日常对话 system prompt 是 47,318 字符，这次的 12.4 也在这个量级，12.11 降到三分之一左右。

内存上，两版都开 lean 档，网关启动完成那一刻自报的常驻内存，12.4 是 1,716 MB，12.11 是 1,280 MB。这只是各一次的样本，波动不小，不能当成稳定的节省；OpenClaw 依然是这个系列里最重的一家，1 GB 内存的小 VPS 放不下。

## 没实测、但升级前该知道的

- **不可信记忆写入**（12.6）：一轮里出现过托管网页搜索、召回过被隔离的笔记、或者子 agent 的答案来自网络，之后写进 `MEMORY.md`、`USER.md` 的内容记为不可信，不进自动上下文；你在控制台或编辑器里改过一次（内容真有变化）才恢复。每日记忆文件始终排除在外。这是对提示注入经网页进入长期记忆的正面防御，用 OpenClaw 做「越用越懂你」的人值得留意它会让某些记忆「看起来没生效」。
- **配对只给私聊权限**（12.11）：`openclaw pairing approve <channel> <code>` 不再顺带让对方成为命令 owner，要 owner 得加 `--owner`。
- **后台服务跨重启存活**（12.9）：符合条件的后台命令在网关重启后由系统服务管理器接着跑，仅限 Linux 用户服务或 macOS 登录会话。
- **长等待中可以插话**（12.9）：等本地命令、子任务或电脑操作时发新指令，不会杀掉正在跑的命令。

## 踩到的坑

- 网关在跑的时候，`openclaw agent --local`、`openclaw exec-policy preset` 这类命令会被拒，提示需要独占离线状态。前者去掉 `--local` 走网关即可，后者得先停网关。
- `openclaw gateway stop` 现在会拒绝停一个前台起的网关，提示这会停掉「operator 的网关服务」，要加 `--force`。第二期里它是停不掉，现在是不肯停，结果一样，自己起的测试网关只能自己结束进程。
- 斜杠命令不能通过 `openclaw agent -m "/compact"` 发，CLI 会提示改用 `openclaw sessions compact <key>`，而这条命令要走网关。
- 删掉 `agents/main/sessions/` 下的文件不等于清空会话：会话存在 SQLite 库里，同一个 session key 的旧消息还在，检查点的消息索引里会出现重复项。做对照实验要换新的 session key。
- 12.11 的 lean 档网关起来后有 16 个 worker，启动阶段常驻内存过 1.2 GB，在共享机器上跑两个版本对照时要错开。

## 和其他几家比，这次改动意味着什么

[第一期](/cn/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)里，Hermes Agent 的记忆靠容量上限逼着 agent 自己整理，nanobot 和 NanoClaw 靠文件。OpenClaw 这次在会话内的连续性上走得最远：检查点有固定结构、原话由程序保留、写不好就不写。它没解决的是跨会话的记忆，那仍然靠 `MEMORY.md`、`USER.md` 和记忆检索，12.6 只是给写入加了不可信标记。

对照 [Hermes 1.0](/cn/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/) 的无人值守保护，两家在定时任务上的思路正在靠拢：都把「没人看着时出的事」当成必须显式报出来的失败，而不是静默处理。如果你在意压缩的成本账，[Claude Haiku 5.5 当压缩引擎的那篇](/cn/blog/claude-haiku-5-5-subagent-compaction-cost-model/)可以配合着看：12.11 的 warm 请求复用整段前缀，有 prompt cache 时压缩本身很便宜，没有缓存的 provider 上则是一次完整的大请求。

## 后续怎么跟

下一期继续从 OpenClaw、Hermes Agent、nanobot、NanoClaw、CowAgent 里挑有实质新版本的写。Hermes 1.1.0 会带上 1.0 以来的完整说明，是下一个候选；QwenPaw 等 v2.3.1 正式版，ZeroClaw 等大版本；nod 和 OpenBot 的自托管版本稳定后考虑首测。

## 测了什么，没测什么

测了：

- OpenClaw 2026.12.4 和 2026.12.11 用 npm 装在同一台 Linux 机器上，各用独立的 HOME，`onboard --non-interactive` 接本地 OpenAI 兼容 mock 模型，网关开 lean 档。
- mock 按消息里的指令返回固定回复或工具调用，记录每个请求体；压缩请求、注入的检查点、system prompt 大小、工具列表都来自这些请求体。「守格式」和「不守格式」是 mock 的两种固定回复。
- 压缩：同一段五轮对话，`openclaw sessions compact`，对比请求次数、请求形态、注入内容和失败行为。
- 升级：12.4 状态目录的两份副本，分别走 `gateway run` 自动迁移和 `doctor --fix --non-interactive`；再用 12.4 打开迁移后的目录；`backup create` 的耗时和体积。
- 定时任务：`exec-policy preset deny-all` 下的 isolated 任务，`cron run --wait` 和 `cron runs` 的记录。

没测：

- 真实模型的检查点质量。mock 只说明管线怎么走，真实模型能不能稳定写出九个标题、引用对不对，要看具体模型。
- 自动压缩（上下文接近上限时触发）和 idle 压缩，只测了手动压缩。
- 不可信记忆写入、配对权限、后台服务跨重启、长等待插话，均按 release 说明描述。
- 从 `backup create` 的归档实际还原回 12.4。
- 真实聊天渠道上的定时任务投递。

## 参考来源

1. OpenClaw release 列表：<https://github.com/openclaw/openclaw/releases>；v2026.12.11：<https://github.com/openclaw/openclaw/releases/tag/v2026.12.11>
2. 2026.12.6 更新说明（不可信记忆写入、定时任务、提示瘦身）：<https://docs.openclaw.ai/releases/2026.12.6>
3. 2026.12.9 更新说明（检查点式压缩与迁移、定时任务）：<https://docs.openclaw.ai/releases/2026.12.9>
4. 2026.12.11 更新说明（配对权限等）：<https://docs.openclaw.ai/releases/2026.12.11>
5. 压缩概念文档：<https://docs.openclaw.ai/concepts/compaction>
6. 数据库 schema 与回退说明：<https://docs.openclaw.ai/reference/database-schemas>
7. 本期跳过的版本：Hermes Agent v1.0.4 <https://github.com/NousResearch/hermes-agent/releases/tag/v1.0.4>、nanobot v0.5.1 <https://github.com/HKUDS/nanobot/releases/tag/v0.5.1>、ZeroClaw v0.9.1 <https://github.com/zeroclaw-labs/zeroclaw/releases/tag/v0.9.1>
8. 观察中的新项目：<https://github.com/n8n-io/nod>、<https://github.com/CopilotKit/OpenBot>、<https://github.com/andrewyng/openworker>
