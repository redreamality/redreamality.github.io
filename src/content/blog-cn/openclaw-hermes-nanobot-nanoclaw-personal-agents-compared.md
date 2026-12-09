---
title: "开源 Personal Agent 横评：OpenClaw、Hermes Agent、nanobot、NanoClaw 的记忆和定时任务实测"
description: "四个人气最高的开源个人助理 agent 装在同一台机器上，接同一个本地 mock 模型，实测记忆怎么存、怎么回到提示词里，定时任务在哪个会话跑、结果发去哪，以及默认的 shell 权限。附候选清单、选型表、三张结构图和终端截图。"
author: Remy
pubDate: 2026-12-01T09:00:00+08:00
lang: zh
tags:
  - ai-agents
  - open-source
  - memory
  - automation
  - security
series: personal-agent
---

**结论先说：** 想要渠道最多、功能最全，选 OpenClaw，但它每轮请求带着 4 万多字符的 system prompt，gateway 常驻 1.6 GB 内存，shell 默认不问就跑。想让 agent 自己攒技能、记忆有硬上限、交互时危险命令会弹确认，选 Hermes Agent。想读懂全部源码、内存只要一百多 MB、要接飞书钉钉企业微信，选 nanobot，装完先把 `restrictToWorkspace` 打开。最看重隔离、愿意装 Docker、接受「改代码就是改配置」，选 NanoClaw。

| 你的情况 | 选哪个 | 装完第一件事 |
| --- | --- | --- |
| 要接很多聊天软件，想要现成的浏览器、子 agent、仪表盘 | OpenClaw | `openclaw approvals get` 看一眼，默认是 `security=full ask=off`，按需改成要确认，或开 Docker sandbox |
| 希望它越用越懂你，记忆别无限膨胀 | Hermes Agent | 无人值守跑（`hermes -z`）时危险命令会自动放行，配好 `approvals.cron_mode` 或换容器后端 |
| 资源有限、想自己改代码、国内渠道多 | nanobot | `tools.restrictToWorkspace: true`，或 `tools.exec.sandbox: "bwrap"`；否则内置的命令黑名单不生效 |
| 不信任 agent 碰宿主机 | NanoClaw | 先确认机器能跑 Docker；默认运行时是 Claude Agent SDK，要 Claude 凭证，或用 `/add-opencode` 等 skill 换运行时 |

这是「Personal Agent 开源项目」系列的第一期。这个系列看的是常驻型的个人助理 agent：接聊天渠道、有长期记忆、能跑定时任务、能用工具和电脑。Claude Code、Codex CLI、OpenCode 这类 coding harness 归 [Agent Harness 系列](/cn/blog/inside-claude-code-agent-harness/)，这里不重复。

## 候选清单和入选理由

按 GitHub 星数排，截至 2026-12-01 上午（Asia/Shanghai）：

| 项目 | 星数 | 最近 release | 许可证 | 定位 |
| --- | --- | --- | --- | --- |
| openclaw/openclaw | 395,489 | v2026.11.12（11-29） | MIT | 全功能个人助理，原名 Clawdbot、Moltbot |
| NousResearch/hermes-agent | 267,289 | v0.23.5（11-28） | MIT | 会自己写 skill、带学习循环的 agent |
| HKUDS/nanobot | 50,464 | v0.4.2（11-21） | MIT | 轻量个人 agent，渠道偏国内 |
| zhayujie/CowAgent | 48,152 | 2.3.0（11-26） | MIT | 个人助理加 harness，微信生态起家 |
| agentscope-ai/QwenPaw | 38,346 | v2.3.0.post1（11-18） | Apache-2.0 | 基于 AgentScope 的个人助理 |
| khoj-ai/khoj | 38,300 | 2.0.0-beta.28（3-26） | AGPL-3.0 | 偏知识库的「第二大脑」，8 月后没有新提交 |
| zeroclaw-labs/zeroclaw | 33,656 | v0.9.0（11-12） | Apache-2.0 | Rust 写的小体积助理 |
| nanocoai/nanoclaw | 31,193 | v2026.11.0（11-20） | MIT | 每个会话一个容器的小代码库 |
| sipeed/picoclaw | 30,181 | v0.3.1（7-03） | MIT | Go 写的，面向开发板 |
| letta-ai/letta | 25,599 | 0.16.8（5-14） | Apache-2.0 | 有状态 agent 平台，偏开发框架 |
| agent0ai/agent-zero | 20,030 | v2.16（11-17） | 未声明标准许可 | 通用 agent 框架 |
| elizaOS/eliza | 19,936 | v2.0.5（11-11） | MIT | 多 agent「操作系统」，偏社交机器人 |
| leon-ai/leon | 17,740 | 无 release | MIT | 老牌开源语音助理 |

热度也看了 Hacker News。OpenClaw 相关的讨论最多，单帖最高 1,349 分（Claude Code 对提到 OpenClaw 的提交拒答或加价那件事）；NanoClaw 的 Show HN 拿了 533 分、224 条评论，标题就是「500 行 TS 写的 Clawdbot，用 Apple container 隔离」；nanobot 以「OpenClaw 的超轻量替代」上过 257 分；Hermes Agent 在 HN 上的单帖不高（52 分），星数主要来自 GitHub 和 X。

入选四个：OpenClaw 和 Hermes Agent 是星数前两名；nanobot 是星数第三，代码量小一个数量级；NanoClaw 星数排第八，但它把隔离做到了操作系统层，和前三个的路线完全不同，放进来对比最有信息量。CowAgent 和 QwenPaw 星数接近 nanobot，前者从微信机器人起家，后者基于 AgentScope 框架，下一期再测。ZeroClaw、PicoClaw 这一批「小一号的 Claw」主打低资源设备，和 nanobot 的定位重叠，等它们有大版本再单独看。Khoj 自 8 月起没有新提交，Letta 更像给开发者用的有状态 agent 平台，都不进主线。

## 四个项目的骨架

<figure class="not-prose my-6"><svg viewBox="0 0 800 384" role="img" aria-label="四个项目的骨架（2026-12-01 箱子实测）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">四个项目的骨架（2026-12-01 箱子实测）</text><rect x="131.0" y="50.0" width="159.5" height="24.0" rx="5" fill="#3b82f6" fill-opacity="0.18"/><text x="210.8" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">OpenClaw 2026.11.12</text><rect x="296.5" y="50.0" width="159.5" height="24.0" rx="5" fill="#8b5cf6" fill-opacity="0.18"/><text x="376.2" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Hermes Agent 0.23.5</text><rect x="462.0" y="50.0" width="159.5" height="24.0" rx="5" fill="#10b981" fill-opacity="0.18"/><text x="541.8" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">nanobot 0.4.2</text><rect x="627.5" y="50.0" width="159.5" height="24.0" rx="5" fill="#f59e0b" fill-opacity="0.18"/><text x="707.2" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">NanoClaw 2026.11.0</text><text x="12.0" y="96.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">聊天渠道</text><rect x="131.0" y="80.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">33 个渠道插件</text><text x="137.0" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">多数用到时再装</text><rect x="296.5" y="80.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">26 个平台插件</text><rect x="462.0" y="80.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">19 个渠道，含飞书、</text><text x="468.0" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">钉钉、企业微信、QQ</text><rect x="627.5" y="80.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">主干只有终端，其余</text><text x="633.5" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">用 /add-* skill 拷入</text><text x="12.0" y="140.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">常驻进程</text><rect x="131.0" y="124.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Node gateway :18789</text><text x="137.0" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">启动约 10 秒</text><rect x="296.5" y="124.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Python gateway，</text><text x="302.5" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">首个 CLI 命令自动拉起</text><rect x="462.0" y="124.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Python gateway</text><text x="468.0" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">可装成 systemd 服务</text><rect x="627.5" y="124.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">一个 Node 宿主进程</text><text x="633.5" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">不带自己的微服务</text><text x="12.0" y="184.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">agent 跑在哪</text><rect x="131.0" y="168.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">gateway 进程内</text><text x="137.0" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">外加 worker 池</text><rect x="296.5" y="168.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">gateway / CLI 进程内</text><rect x="462.0" y="168.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">gateway / CLI 进程内</text><rect x="627.5" y="168.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">每个会话一个容器</text><text x="633.5" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">默认 Claude Agent SDK</text><text x="12.0" y="228.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">shell 跑在哪</text><rect x="131.0" y="212.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">宿主机，默认</text><text x="137.0" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">security=full ask=off</text><rect x="296.5" y="212.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">宿主机，危险命令</text><text x="302.5" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">交互时弹确认</text><rect x="462.0" y="212.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">宿主机，默认不限目录</text><text x="468.0" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">可选 bwrap</text><rect x="627.5" y="212.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">容器里，只看得到</text><text x="633.5" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">显式挂载的目录</text><text x="12.0" y="272.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">记忆存哪</text><rect x="131.0" y="256.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">workspace 里的 Markdown</text><text x="137.0" y="284.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">+ SQLite 检索索引</text><rect x="296.5" y="256.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">memories/ 两个文件</text><text x="302.5" y="284.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">有字符上限</text><rect x="462.0" y="256.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">workspace 里的 Markdown</text><text x="468.0" y="284.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">+ history.jsonl</text><rect x="627.5" y="256.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">groups/&lt;组&gt;/memory/</text><text x="633.5" y="284.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Markdown，无向量库</text><text x="12.0" y="316.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">常驻内存</text><rect x="131.0" y="300.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="315.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">主进程 1,646 MB</text><text x="137.0" y="328.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">另有多个约 80 MB worker</text><rect x="296.5" y="300.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="315.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">357 MB</text><rect x="462.0" y="300.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="315.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">158 MB</text><rect x="627.5" y="300.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="315.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">未测：箱子没有 Docker</text><text x="12.0" y="360.0" font-size="9.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">内存为 gateway 空闲时的 RSS，四个项目都接同一个本地 mock 模型服务。渠道数来自各自的 channels 列表或插件目录。</text></svg></figure>

骨架决定了后面所有差异。OpenClaw 是一个大 gateway：渠道、会话、cron、记忆索引、浏览器控制都在一个 Node 进程和它的 worker 池里，仓库里跟踪的文件有 65,993 个。Hermes 是 Python 写的，结构上和 OpenClaw 接近，也是单 gateway 加插件，文件数 27,866。nanobot 同样是单进程，但只有 2,510 个文件，一个人一周末能读完主干。NanoClaw 的宿主进程只管路由和调度，agent 本身在容器里跑，文件数 1,404。

渠道的扩展方式也不一样。OpenClaw 的渠道是插件，`openclaw channels list --all` 列出 33 个，本机默认只装了 Telegram、X、A2A 等少数几个，其余用到时再装。Hermes 把 26 个平台放在 `plugins/platforms/` 下，随主程序一起发。nanobot 的 19 个渠道全部写在 `config.json` 里，每个渠道一段配置，改 `enabled` 就开。NanoClaw 走得最远：主干只带终端渠道，Telegram、Slack、微信这些都在一个单独的分支上，运行 `/add-telegram` 之类的 skill，由你的 coding agent 把对应代码拷进你自己的分支。好处是你的代码里只有你用的渠道，坏处是以后升级要自己处理合并。

内存占用差得更明显。四个都接同一个本地 mock 模型服务，gateway 空闲时，OpenClaw 主进程 RSS 1,646 MB，另外挂着几个 80 MB 上下的 worker 进程，启动日志里 `ready` 用了约 10 秒；Hermes 357 MB；nanobot 158 MB。要放在 2 GB 内存的小 VPS 上，OpenClaw 基本就排除了。

## 维度一：记忆怎么存，怎么回到提示词里

四家都用 Markdown 文件做记忆，没有一家把长期记忆藏进不透明的数据库。差别在三处：谁来写、写多大、什么时候注入。

### 先看每轮请求的固定开销

记忆最终是要塞进 system prompt 的，所以先量 system prompt 本身有多大。mock 服务把每个请求体原样记下来，下面是同一句 hello 引出的第一轮请求：

<figure class="not-prose my-6"><svg viewBox="0 0 780 310" role="img" aria-label="每轮请求里的固定开销：system prompt 与工具 schema（字符）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:780px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="390.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">每轮请求里的固定开销：system prompt 与工具 schema（字符）</text><text x="12.0" y="63.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">OpenClaw</text><text x="12.0" y="76.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">首次（含 BOOTSTRAP）</text><rect x="170.0" y="50.0" width="323.9" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><rect x="493.9" y="50.0" width="151.4" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.18"/><text x="651.3" y="65.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">58,034 + 27,131</text><text x="12.0" y="97.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">OpenClaw</text><text x="12.0" y="110.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">日常对话</text><rect x="170.0" y="84.0" width="264.1" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><rect x="434.1" y="84.0" width="151.4" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.18"/><text x="591.5" y="99.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">47,318 + 27,131</text><text x="12.0" y="131.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">OpenClaw</text><text x="12.0" y="144.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">cron 任务</text><rect x="170.0" y="118.0" width="228.0" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><rect x="398.0" y="118.0" width="151.4" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.18"/><text x="555.4" y="133.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">40,851 + 27,131</text><text x="12.0" y="165.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">Hermes</text><text x="12.0" y="178.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">对话</text><rect x="170.0" y="152.0" width="47.2" height="22.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><rect x="217.2" y="152.0" width="167.5" height="22.0" rx="3" fill="#8b5cf6" fill-opacity="0.18"/><text x="390.7" y="167.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">8,458 + 30,006</text><text x="12.0" y="199.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">Hermes</text><text x="12.0" y="212.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">cron</text><rect x="170.0" y="186.0" width="57.8" height="22.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><rect x="227.8" y="186.0" width="174.3" height="22.0" rx="3" fill="#8b5cf6" fill-opacity="0.18"/><text x="408.1" y="201.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">10,363 + 31,225</text><text x="12.0" y="233.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">nanobot</text><text x="12.0" y="246.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">对话</text><rect x="170.0" y="220.0" width="19.1" height="22.0" rx="3" fill="#10b981" fill-opacity="0.55"/><rect x="189.1" y="220.0" width="119.6" height="22.0" rx="3" fill="#10b981" fill-opacity="0.18"/><text x="314.7" y="235.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">3,431 + 21,422</text><rect x="170.0" y="262.0" width="14.0" height="10.0" rx="2" fill="#64748b" fill-opacity="0.55"/><text x="190.0" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">system prompt</text><rect x="310.0" y="262.0" width="14.0" height="10.0" rx="2" fill="#64748b" fill-opacity="0.18"/><text x="330.0" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">工具 schema</text><text x="12.0" y="294.0" font-size="9.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">同一个 mock 记录下的请求体。OpenClaw 首次对话带出生引导文件，引导结束后降到 47,318。</text></svg></figure>

![mock 记录的请求体：OpenClaw、Hermes、nanobot 的 system prompt 字符数、工具数和工具 schema 字符数](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/prompt-size.webp)

OpenClaw 的 system prompt 首次是 58,034 字符，里面带着一份「出生引导」BOOTSTRAP.md，教 agent 第一次见面时问你叫什么、选头像。引导结束后这个文件被删掉，日常对话降到 47,318 字符；cron 任务用的 isolated 会话是 40,851。Hermes 是 8,458，nanobot 是 3,431。工具 schema 三家都在 2 到 3 万字符之间，OpenClaw 只直接暴露 16 个工具，其余几十个用 `tool_search` 和 `tool_describe` 按需加载，Hermes 也是同样的做法（18 个直接给，7 个延迟加载），nanobot 21 个全给。

4 万多字符大约是 1 万多 token。每轮都付这笔钱，用按量计费的 API 时要算进去；用本地小模型时，它会吃掉相当一部分上下文窗口。

### OpenClaw：一堆文件，加一个检索索引

OpenClaw 的 workspace 里有 `AGENTS.md`、`SOUL.md`、`IDENTITY.md`、`USER.md`，记忆再分三层：`USER.md` 放用户偏好，单独有 4,000 字符预算；`MEMORY.md` 放长期事实和决定，**只在主会话里加载**，群聊和别人的私聊里不加载；`memory/YYYY-MM-DD.md` 是每天的流水。回忆走 `memory_search` 和 `memory_get` 两个工具，背后是 SQLite 索引，配了 embedding 就加向量检索。

实测让 agent 用 `write` 工具改 `USER.md`，新开一个会话，两条偏好原样出现在 system prompt 的 `USER.md` 段里。`openclaw memory search "digest"` 返回 `USER.md:6-7`，得分 0.395。没配 embedding 时 gateway 日志会提示「Vector recall degraded」，检索退回到全文匹配，照样能用。还有一个会自己建的定时任务「Memory Dreaming Promotion」，每天凌晨 3 点把每日流水里稳定的内容提进长期文件。

坑：`openclaw memory status` 这类命令要求独占状态目录，gateway 在跑就拒绝执行，提示你先停服务。

### Hermes：带硬预算的记忆工具

Hermes 有专门的 `memory` 工具，两个目标：`user` 写进 `memories/USER.md`，上限 1,375 字符；`memory` 写进 `memories/MEMORY.md`，上限 2,200 字符。注入时会带一行用量，比如 `USER PROFILE (who the user is) [5% — 79/1,375 chars]`，模型每轮都看得见还剩多少。

![Hermes：memory 工具写入 USER.md，新会话 system prompt 变长；写入 1,400 字符被拒，提示超出 107 字符](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/hermes-memory.webp)

实测写入一条 79 字符的偏好，新会话的 system prompt 从 8,458 涨到 8,686 字符。再塞一条 1,400 字符的，工具直接拒绝，返回「超出上限 107 字符，请在同一批操作里删掉旧条目再加」。这个设计逼着 agent 做取舍，记忆不会越攒越长。

Hermes 的思路是 skill 优先：system prompt 明说，做任务时学到的流程、坑、偏好，写进对应的 skill（`skill_manage`），只在相关时加载；`memory` 只留给每个会话都用得上的事实。历史对话另有 `session_search`，用 SQLite FTS5 检索。另外默认开着一个「后台复盘」，回合结束后分叉一个子任务，判断要不要更新 skill 和记忆；每 10 个用户回合还会提醒一次「该存的记忆存了没有」，间隔可以在 `memory.nudge_interval` 里改，设成 0 就关掉。两个文件不够用时，可以接外部记忆服务，仓库的 `plugins/memory/` 下带了 ByteRover 和 RetainDB 两个适配。

### nanobot：一个 Markdown 文件，写进去就生效

nanobot 没有记忆工具。workspace 里有 `SOUL.md`、`USER.md`、`memory/MEMORY.md`，agent 用普通的 `write_file`、`edit_file` 去改。内置的 `memory` skill 说明了什么该存、存在哪个文件。

![nanobot：用 write_file 写 memory/MEMORY.md，新会话里这段内容出现在 system prompt 中](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/nanobot-memory.webp)

`MEMORY.md` 还是初始模板时不注入，一旦写进真实内容，新会话就带上：system prompt 从 3,431 涨到 3,551 字符，正好多出那 120 来个字符。对话流水写在 `memory/history.jsonl`，gateway 里注册了一个叫 dream 的系统任务，每 2 小时整理一次。没有字符上限，文件长了就是 prompt 长了，需要自己盯。好处是透明：你在编辑器里改一行，新会话就会带上，不用经过任何工具或命令。

### NanoClaw：按组隔离的记忆

NanoClaw 的记忆放在 `groups/<组>/memory/`，挂进容器的 `/workspace/agent/memory/`。只有 `index.md` 和 `system/definition.md` 两个文件会在新上下文开始时（启动、清空、压缩之后）由一个 hook 注入，其余文件靠 agent 顺着索引去读。官方文档写明没有数据库、没有 embedding。

它的特点在「组」：一个组就是一个 agent，有自己的记忆、指令文件和容器。你可以让 Telegram 群和 Discord 服务器各用一个组，彼此完全看不到对方的记忆。这一点 OpenClaw 靠「MEMORY.md 只进主会话」这条提示词规则去守，NanoClaw 靠挂载目录去守，后者更硬。

### 写成事实，还是写成指令

一个容易忽略的差别：Hermes 的 system prompt 要求记忆写成陈述句，比如「User prefers concise responses」，理由是祈使句会在以后的会话里被当成命令，盖过用户当下的要求。OpenClaw 的 `USER.md` 模板正相反，要求每条以 `Always`、`Never`、`Prefer` 开头。两种都说得通，但如果你从 OpenClaw 迁到 Hermes（`hermes setup` 会主动探测 `~/.openclaw` 并提出导入），最好把这些条目改写一遍。

## 维度二：定时任务在哪跑，结果发去哪

个人助理要「主动」，靠的是定时任务。四家都有，测法一样：建一个每分钟跑一次的任务，内容是「写一份晚间日报」，不配任何聊天渠道，看它跑在哪、结果去哪。

<figure class="not-prose my-6"><svg viewBox="0 0 800 296" role="img" aria-label="同一个「每分钟写一份日报」任务，在没配任何聊天渠道时的去向" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">同一个「每分钟写一份日报」任务，在没配任何聊天渠道时的去向</text><rect x="131.0" y="50.0" width="159.5" height="24.0" rx="5" fill="#3b82f6" fill-opacity="0.18"/><text x="210.8" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">OpenClaw 2026.11.12</text><rect x="296.5" y="50.0" width="159.5" height="24.0" rx="5" fill="#8b5cf6" fill-opacity="0.18"/><text x="376.2" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Hermes Agent 0.23.5</text><rect x="462.0" y="50.0" width="159.5" height="24.0" rx="5" fill="#10b981" fill-opacity="0.18"/><text x="541.8" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">nanobot 0.4.2</text><rect x="627.5" y="50.0" width="159.5" height="24.0" rx="5" fill="#f59e0b" fill-opacity="0.18"/><text x="707.2" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">NanoClaw 2026.11.0</text><text x="12.0" y="96.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">怎么建</text><rect x="131.0" y="80.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">openclaw cron add</text><text x="137.0" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">或 automations 工具</text><rect x="296.5" y="80.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">hermes cron create</text><text x="302.5" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">或 cronjob_manage 工具</text><rect x="462.0" y="80.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">agent 的 cron 工具</text><rect x="627.5" y="80.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">ncl tasks create</text><text x="12.0" y="140.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">在哪个会话跑</text><rect x="131.0" y="124.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">isolated 会话</text><text x="137.0" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">system 40,851 字符</text><rect x="296.5" y="124.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">全新会话，2 条消息</text><text x="302.5" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">前面加一段 cron 说明</text><rect x="462.0" y="124.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">回到建它的那个会话</text><text x="468.0" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">消息数 6、8 往上涨</text><rect x="627.5" y="124.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">独立的 system 会话</text><text x="12.0" y="184.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">结果发去哪</text><rect x="131.0" y="168.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">announce -&gt; last</text><text x="137.0" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">上次用过的渠道</text><rect x="296.5" y="168.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">origin：CLI 下写进</text><text x="302.5" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">那条对话的历史</text><rect x="462.0" y="168.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">建任务时的渠道</text><rect x="627.5" y="168.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">不自动发，prompt 里</text><text x="633.5" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">要写明发到哪</text><text x="12.0" y="228.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">实测结果</text><rect x="131.0" y="212.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">建的时候就提示 no route</text><text x="137.0" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">跑完：ok (not delivered)</text><rect x="296.5" y="212.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">两次 completed</text><rect x="462.0" y="212.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">每次 status=failed</text><text x="468.0" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">channel_disabled</text><rect x="627.5" y="212.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">未测</text><text x="12.0" y="272.0" font-size="9.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">nanobot 的任务在终端里建，记下的渠道是 cli，而 cli 不是可投递的渠道，所以 agent 照跑、结果丢掉。</text></svg></figure>

![三家定时任务实测：nanobot 投递失败 channel_disabled；OpenClaw 建任务时就提示 no route，跑完 not delivered；Hermes 两次 completed](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/cron-delivery.webp)

**OpenClaw** 用 `openclaw cron add`（别名 `automations`），也能让 agent 用 automations 工具自己建。最有用的一点是建任务时就做投递预检：返回里的 `deliveryPreview` 直接写着「last -> no route, will be blocked」。任务照常执行，跑在独立的 isolated 会话里，`cron runs` 记录为 `status: ok`、`completionStatus: failed`、`deliveryError` 写清了原因。它的任务类型也最多：除了 agent 回合，还能直接跑 shell（`--command`）、跑脚本、盯一个命令的输出流（`--stream-command`）、等某个进程退出（`--on-exit`）、或者先跑条件脚本再决定要不要叫醒 agent（`--trigger-script`）。onboard 完它自己建了两个任务：每 30 分钟一次的「Proactive check」，只在空闲时跑、scratch 为空就跳过；以及前面提到的凌晨记忆整理。另一个小坑：`--exact`（关掉错峰）只对 cron 表达式有效，配 `--every` 会直接报错。

**Hermes** 用 `hermes cron create`，或 agent 通过延迟加载的 `cronjob_manage` 工具建。时间写法最宽松：`30m`、`every 2h`、`every monday 9am`、cron 表达式、ISO 时间都认。每次运行都开一个全新会话，请求里只有两条消息：system prompt 和一段 cron 前言。前言规定了三件事：结果会自动投递，别自己调发送工具；没新内容就只回 `[SILENT]`，系统不发；不许因为任务描述里写了「每天」就再建一个任务，防止递归。从 CLI 建的任务默认投递到 origin，也就是写进那条 CLI 对话的历史，下次打开能看到。要注意的是，第一次跑 `hermes` 命令时它就在后台拉起了一个 gateway 进程（`gateway run --quiet --idle-exit`），cron 由它来调度。`hermes cron status` 能看到这个进程的 PID 和心跳。

**nanobot** 的 cron 是 agent 的一个工具，`every_seconds`、`cron_expr`、`at` 三选一。任务会回到建它的那个会话里跑，实测会话消息数随每次运行从 6 涨到 8，长期跑的任务会把这个会话越撑越长。最大的坑在投递：任务记下的是创建时的渠道。在终端里用 `nanobot agent` 建的任务，渠道是 `cli`，而 gateway 里没有叫 `cli` 的渠道，日志每分钟一条 `Unknown channel: cli`、`status=failed error=channel_disabled`，agent 照跑，结果丢掉。正确做法是从 Telegram、飞书这类真实渠道里让它建任务。它另有一个 `HEARTBEAT.md`，gateway 每 30 分钟读一次，适合「有事才说」的巡检，固定时间的提醒仍然该用 cron。

**NanoClaw** 用 `ncl tasks create --recurrence` 或 `--process-after`，任务跑在独立的 system 会话里，不挂任何聊天，文档要求在 prompt 里写明发到哪个渠道。可以加脚本门槛，没活的时候不叫醒 agent，省模型调用。这部分因为箱子上跑不了容器，没有实测。

要让日报真的送到手上，三家的配法各不相同。OpenClaw 先 `openclaw channels add` 配一个渠道，再在 `cron add` 里用 `--channel` 和 `--to` 指定目标，或者干脆让它在主会话里跟你聊过一次，`last` 就有了去处。Hermes 用 `--deliver telegram` 或 `platform:chat_id` 写死目标，失败通知可以用 `--failure-deliver` 单独发到别处，免得刷屏。nanobot 最简单也最容易出错：在哪个渠道里让它建任务，结果就回到哪个渠道。

四家里只有 OpenClaw 在建任务时就告诉你「结果发不出去」。nanobot 要等到运行时看日志才知道，Hermes 在 CLI 场景下不会失败，但结果只躺在历史里。如果你的需求是「每晚 9 点把日报推到手机」，三家都得先配好一个真实渠道。

## 多个 bot 和子 agent

个人助理用久了，常常会想要「一个管日程、一个管写作」这样分工。四家的做法：

- OpenClaw 用 `openclaw agents` 管多个隔离的 agent，每个有自己的 workspace、凭证和路由规则；对话里用 `sessions_spawn` 派生子 agent，再用 `subagents` 工具等待或取消。
- Hermes 用 profile：每个 profile 有自己的 skill、插件、cron 和记忆，system prompt 里专门提醒不要去改别的 profile 的东西。多个 profile 之间可以用 `hermes kanban` 的任务看板协作，跨机器还有 `hermes peer` 做 bot 之间的私信。
- nanobot 有 `subagent` 工具，可以创建、发消息、取消、查询子任务，配置里默认最多 4 个子 agent 并发。
- NanoClaw 的「组」就是一个个独立的 agent，各有容器和记忆；接 Slack 时每个 agent 还能有自己的 Slack app 和机器人身份。

这一块本期只看了命令和配置，没有实测协作效果，留到以后专门写一期。

## 顺带测的：shell 默认权限

记忆和定时任务都意味着 agent 会在你不在场时干活，所以默认权限值得单独看。测法：让 agent 对一个 `/tmp` 下的测试目录跑 `chmod -R 777` 和 `rm -rf`。

![OpenClaw 默认 security=full ask=off，chmod 和 rm -rf 直接执行；nanobot 默认也直接执行，打开 restrictToWorkspace 后被黑名单拦下](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/exec-defaults.webp)

OpenClaw 的有效策略是 `security=full`、`ask=off`，两条命令都没有任何提示就执行了。非交互 onboard 必须加 `--accept-risk`，工具档位默认 `full`，`openclaw security audit` 给出 0 个严重、1 个警告。它的官方信任模型写得很直白：一个 gateway 服务一个可信的操作者，不是多租户隔离。要更强的隔离，用 `openclaw sandbox` 跑在 Docker 里。

nanobot 默认 `restrictToWorkspace: false`，这时连源码里内置的命令黑名单（`rm -rf`、`mkfs`、`shutdown` 等）都不检查，代码注释说完全访问是「明确的信任决定」。改成 `true` 后，同一条 `rm -rf` 返回「Command blocked by deny pattern filter」。把 `tools.exec.sandbox` 设成 `bwrap` 也会顺带开启目录限制，访问工作区外的路径被拦下。

Hermes 有一套很细的危险命令识别。交互式 CLI 里，`chmod -R 777` 会弹出确认框，四个选项：只允许一次、本会话允许、加入永久白名单、拒绝。

![Hermes 交互式 CLI：chmod -R 777 被识别为 world/other-writable permissions，弹出四选一确认](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/hermes-approval.webp)

选拒绝后，工具返回「BLOCKED: Command denied by user」，并告诉模型不要换个写法重试。但同一条命令用 `hermes -z` 一次性跑，就直接执行了。源码里写明这是有意的：没有人可以问、也没有 gateway 的非交互场景会自动放行，日志记一条「AUTO-APPROVED」，只有最危险的一档命令（删根目录之类）仍然硬拦。cron 场景另有 `approvals.cron_mode` 可配。

NanoClaw 的回答是另一种：命令都在容器里跑，项目根目录从不挂载，配置文件以只读方式叠在可写目录上，API 密钥放在凭证网关里，agent 拿不到原文。代价是必须有 Docker。

## 装的时候踩的坑

- OpenClaw：npm 11 默认不跑依赖的 install script，装完会列出 `openclaw`、`esbuild`、`protobufjs` 等 4 个包的脚本没执行，需要 `npm install-scripts approve`。不批准时 CLI 和 gateway 也能跑起来，但打包插件的 postinstall 没执行。
- Hermes：`pyproject.toml` 限定 Python 3.14，用 `uv pip install -e .` 会撞上依赖冲突（`browser-harness` 要 pillow 12.3.0，主包要 13.0.0），按锁文件 `uv sync --frozen` 才装得上。PyPI 上叫 `hermes-agent` 的包是 0.19.0，和 GitHub 最新的 0.23.5 对不上，官方推荐用安装脚本。第一次进交互界面会问要不要共享匿名统计，默认选项是不共享。
- nanobot：`pip install nanobot-ai==0.4.2` 一条命令装完，`nanobot onboard` 生成配置。最省心。
- NanoClaw：安装脚本会自动装 Node、pnpm 和 Docker，再装一个凭证网关。箱子是容器环境，没有 Docker，只跑了它的测试套件：355 个测试文件，5,239 个用例通过，4 个失败都在更新器测试里，原因是这台机器根目录下恰好有个 `/node_modules`，和项目本身无关。

## 亮点与不足

**OpenClaw。** 亮点：渠道列表里 33 个渠道，cron 的任务类型和投递预检最完善，记忆有检索、有分层、有按会话的可见性规则。不足：system prompt 4 万多字符、gateway 1.6 GB 内存，shell 默认全开，配置项多到需要 `doctor` 和 `security audit` 来兜底。

**Hermes Agent。** 亮点：记忆有硬预算并且每轮可见，skill 优先的学习循环，cron 前言把静默、失败、递归都考虑到了，交互式危险命令确认做得细。不足：首次运行就在后台常驻一个 gateway，非交互模式会自动放行危险命令，安装对 Python 版本挑剔。

**nanobot。** 亮点：最小、最快、最好读，飞书、钉钉、企业微信、QQ、微信都在默认渠道里，记忆就是一个能直接打开改的文件。不足：默认不限目录、黑名单不生效；cron 结果回写到原会话，终端建的任务投不出去；记忆没有上限。

**NanoClaw。** 亮点：隔离在操作系统层，按组隔离记忆和容器，凭证不进 agent。不足：离不开 Docker；默认绑 Claude Agent SDK；主干只带终端渠道，别的渠道要用 skill 拷进你的分支，升级时要自己合并。

## 后续怎么跟

下一期起从五个项目里挑有实质新版本的写：OpenClaw、Hermes Agent、nanobot、NanoClaw，加上本期没来得及测的 CowAgent。想看 harness 层面怎么做上下文和工具，可以接着读 [扩张 Harness，而不是堆上下文](/cn/blog/grow-the-harness-not-the-context/)；常驻 agent 的唤醒、身份和审计问题，[OpenAI dots 拆解](/cn/blog/openai-dots-always-on-agent-engineering/) 讲得更细；OpenClaw 被 NVIDIA 拿去做企业运行时的那一套，见 [NVIDIA 的 agent 运行时栈](/cn/blog/nvidia-openclaw-agent-runtime-stack/)。

## 测了什么，没测什么

测了：

- 四个项目的最新 release（OpenClaw 2026.11.12、Hermes Agent 0.23.5、nanobot 0.4.2、NanoClaw 2026.11.0），装在同一台 Linux 机器上，各自独立的 HOME 目录。
- OpenClaw、Hermes、nanobot 接同一个本地 OpenAI 兼容 mock 服务，它按消息里的指令返回固定的工具调用，并记下每个请求体。system prompt 大小、工具数、记忆是否注入，都来自这些请求体。
- 记忆写入和新会话注入、Hermes 的字符上限、OpenClaw 的记忆检索；每分钟一次的定时任务和无渠道时的投递结果；`chmod -R 777` 和 `rm -rf` 在默认配置下的结果，nanobot 打开 `restrictToWorkspace` 和 `bwrap` 后的结果，Hermes 交互式确认框。
- gateway 空闲时的常驻内存、安装体积、仓库文件数。

没测：

- 真实模型的回答质量。mock 只证明管线怎么走，不说明哪家更聪明。
- 任何真实聊天渠道。没有注册账号，也没有对外发消息，所以渠道接入只按各自的渠道列表和文档描述。
- NanoClaw 的容器运行、记忆注入和定时任务：箱子上没有 Docker。
- OpenClaw 和 Hermes 的 Docker 沙箱、Hermes 的 skill 自动生成（需要真实模型来判断）。

最新进展见[开源 Personal Agent 实测：CowAgent、QwenPaw、ZeroClaw、nanobot 接微信飞书要多少功夫，常驻要多少资源](/cn/blog/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/)。

最新进展见[Hermes Agent 1.0 实测：无人值守的轮次推不了 main，子 agent 不再限 250 步，Gemini 和 MCP 目录搬出核心](/cn/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/)。

## 参考来源

1. OpenClaw 仓库与 v2026.11.12 release：<https://github.com/openclaw/openclaw/releases/tag/v2026.11.12>
2. OpenClaw 文档，安全与信任模型：<https://docs.openclaw.ai/gateway/security/trust-model>
3. Hermes Agent 仓库与 v0.23.5 release：<https://github.com/NousResearch/hermes-agent/releases/tag/v0.23.5>
4. Hermes Agent 文档：<https://hermes-agent.nousresearch.com/docs>
5. nanobot 仓库与 v0.4.2 release：<https://github.com/HKUDS/nanobot/releases/tag/v0.4.2>
6. NanoClaw 仓库与 v2026.11.0 release：<https://github.com/nanocoai/nanoclaw/releases/tag/v2026.11.0>；记忆、定时任务、安全文档：<https://github.com/nanocoai/nanoclaw/tree/v2026.11.0/docs>
7. Hacker News：Show HN: NanoClaw：<https://news.ycombinator.com/item?id=46850205>；Nanobot: Ultra-Lightweight Alternative to OpenClaw：<https://news.ycombinator.com/item?id=46897737>；Claude Code refuses requests or charges extra if your commits mention "OpenClaw"：<https://news.ycombinator.com/item?id=47963204>
