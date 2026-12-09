---
title: "Hermes Agent 1.0 实测：无人值守的轮次推不了 main，子 agent 不再限 250 步，Gemini 和 MCP 目录搬出核心"
description: "Nous Research 的 Hermes Agent 在 2026-12-08 发布 v1.0.0「The Olympus Release」。从 0.23.6 升上来，真正变了的是几个默认值：cron、webhook、Kanban 唤醒这类没人看着的轮次拒绝合并 PR 和推 main；子 agent 默认不设步数上限；安装器问登录自启时默认 Yes；Gemini provider 改成 google 插件；内置 MCP 目录和 hermes mcp install 被删掉。本文在同一台机器上装了 0.23.6 和 1.0.0，用本地模拟模型逐项对比，并对照 Codex CLI、OpenCode、Claude Code 的无人值守做法。"
author: Remy
pubDate: 2026-12-09T09:30:00+08:00
lang: zh
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - security
  - developer-tools
series: agent-harness
---

**结论先说：** Hermes Agent v1.0.0 在 2026-12-08 发布（北京时间当晚 20:23）。[1] release notes 很长，但其中不少大标题（prompt cache 自动保温、崩溃后接着跑子 agent、`hermes setup` 只问一个问题、重启前等活干完）在 0.23.x 的补丁版里就已经上线了。如果你现在用的是 0.23.6，升到 1.0 会碰到的是五处行为变化。第一，Hermes 自己发起的轮次（cron、webhook、Kanban 唤醒、子 agent 结果回到父对话）不能再合并 PR、发 release、推 `main` 或 `master`，你自己敲的命令不受影响。第二，子 agent 不再 250 步就停，旧配置里写着的 `max_iterations: 250` 会在第一次运行时被删掉。第三，新装时安装器问「登录后在后台运行 Hermes？」，默认答案从 No 变成 Yes。第四，`provider: gemini` 需要单独的 `google` 插件。第五，内置的 66 项 MCP 目录和 `hermes mcp install` 没了，换成 `hermes mcp add` 和一个新的 `/mcp` 选择器。

要不要升：用 cron 或 webhook 让 Hermes 碰 Git 仓库的，建议升，这是本版最有用的一条。依赖 Gemini、依赖 `hermes mcp install` 写脚本、或者在离线机器上跑的，先按下表准备好再升。

| 你现在的情况 | 该做什么 |
| --- | --- |
| 想升级 | 已装好的用 `hermes update`。新装用 `curl -fsSL https://hermes-agent.nousresearch.com/install.sh \| bash`，Docker 用 `nousresearch/hermes-agent:stable`。装完 `hermes --version` 应显示 `Hermes Agent v1.0.0` |
| cron 或 webhook 任务里需要推 `main` | 默认会被拦。确实要放行，在 `config.yaml` 写 `approvals.cron_mode: approve`（webhook、API 平台和唤醒类轮次看 `approvals.unattended_mode`） |
| 子 agent 按 token 计费，怕跑飞 | 在 `delegation.max_iterations` 写一个正整数。升级时值恰好是 250 的那一行会被迁移删掉，要保留就换个数 |
| 新装，不想让 Hermes 开机常驻 | 安装器问时答 `n`，或给安装脚本加 `--no-gateway-service`。已经装了就 `hermes gateway uninstall --decline` |
| `model.provider` 是 `gemini` | 先跑 `hermes plugins install google`。默认配置下 Hermes 会在第一次启动时自己去 GitHub 拉这个插件，离线机器会直接报 `Unknown provider 'gemini'` |
| 脚本里用了 `hermes mcp install <名字>` | 改成 `hermes mcp add <名字> <url>` 或 `hermes mcp add <名字> -- <命令>`。原来从目录装好的 server 不受影响 |
| 用 Desktop 连 Hermes Cloud，想让云端 agent 操作本机 | Settings → Machines → Your computer 打开，选 Ask every time 或 Always allow。默认是关的 |

<figure class="not-prose my-6">
<svg viewBox="0 0 900 404" role="img" aria-label="0.23.6 → 1.0.0：在同一台机器上实测的默认值" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:900px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="450.0" y="24.0" font-size="15" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">0.23.6 → 1.0.0：在同一台机器上实测的默认值</text><rect x="10.0" y="46.0" width="880.0" height="24.0" rx="5" fill="#3b82f6" fill-opacity="0.15"/><text x="18.0" y="62.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">场景</text><text x="428.0" y="62.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.23.6</text><text x="598.0" y="62.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.0.0</text><text x="818.0" y="62.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">依据</text><text x="18.0" y="86.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">cron 里 git push origin main</text><text x="428.0" y="86.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">推上去了</text><text x="598.0" y="86.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">BLOCKED</text><text x="818.0" y="86.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><rect x="10.0" y="94.0" width="880.0" height="24.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="110.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">cron 里 timeout 20 git push origin HEAD:main</text><text x="428.0" y="110.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">推上去了</text><text x="598.0" y="110.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">BLOCKED，运行记 failed</text><text x="818.0" y="110.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><text x="18.0" y="134.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">自己敲 hermes chat -q 推 main</text><text x="428.0" y="134.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">推上去了</text><text x="598.0" y="134.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">推上去了</text><text x="818.0" y="134.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><rect x="10.0" y="142.0" width="880.0" height="24.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="158.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">cron 里推 feature-x 分支</text><text x="428.0" y="158.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">推上去了</text><text x="598.0" y="158.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">推上去了</text><text x="818.0" y="158.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><text x="18.0" y="182.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">cron 里已在 main 上直接 git push</text><text x="428.0" y="182.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">推上去了</text><text x="598.0" y="182.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">推上去了（未覆盖）</text><text x="818.0" y="182.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><rect x="10.0" y="190.0" width="880.0" height="24.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="206.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">子 agent 连续 260 次工具调用</text><text x="428.0" y="206.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">250 步截断</text><text x="598.0" y="206.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">260 步跑完</text><text x="818.0" y="206.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><text x="18.0" y="230.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">旧配置 delegation.max_iterations: 250</text><text x="428.0" y="230.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">生效</text><text x="598.0" y="230.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">首次运行被删</text><text x="818.0" y="230.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><rect x="10.0" y="238.0" width="880.0" height="24.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="254.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">安装器问登录自启（没接消息平台）</text><text x="428.0" y="254.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">不问，不装</text><text x="598.0" y="254.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">问，默认 Y</text><text x="818.0" y="254.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><text x="18.0" y="278.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">model.provider: gemini</text><text x="428.0" y="278.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">内置，直接请求</text><text x="598.0" y="278.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">需 google 插件</text><text x="818.0" y="278.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><rect x="10.0" y="286.0" width="880.0" height="24.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="302.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">hermes mcp install / catalog</text><text x="428.0" y="302.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">66 项目录</text><text x="598.0" y="302.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">命令已删</text><text x="818.0" y="302.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><text x="18.0" y="326.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">hermes mcp enable / disable / list --json</text><text x="428.0" y="326.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">没有</text><text x="598.0" y="326.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">有</text><text x="818.0" y="326.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">实测</text><rect x="10.0" y="334.0" width="880.0" height="24.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="350.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">远程 agent 在你电脑上执行</text><text x="428.0" y="350.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">没有</text><text x="598.0" y="350.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="0.95">Desktop 默认关</text><text x="818.0" y="350.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">读源码</text><text x="10.0" y="378.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">测试条件：两版各自 git clone + uv sync 安装，HOME 和 HERMES_HOME 隔离，本地模拟模型，出站请求全部被本地代理拒绝。</text></svg>
</figure>

## 1.0 相对 0.23.6 到底多了什么

v1.0.0 的说明一口气覆盖了 v0.23.0 之后的全部改动，并说明它「汇总并补齐了 v0.23.1 到 v0.23.6 的文档」。[1] 0.23.6 的说明本身很短，只写了飞书、QQ Bot、钉钉、微信改成插件，以及两个记忆 provider 被移除，其余写明随 v0.24.0 一起整理。[2] 后来发的版本号直接成了 1.0.0。 所以读 1.0 的亮点时要分清哪些你在 0.23.6 上已经用到了。

按各个 PR 的合并提交和 v0.23.6 标签的先后关系看，下面这些在 0.23.6 里已经有：prompt cache 的 `cache_ttl: auto` 和保温判定（#156101）、子 agent 被重启打断后用 `delegate_task(action="continue")` 接着跑（#154163）、`hermes setup` 只问一个问题并提供免费起步（#157746）、重启等空闲再执行（#155532）、加消息渠道不必重启 gateway 的主体部分（#160180）。`delegation.auto_resume`、`hermes update --force` 这两个配置项在 0.23.6 的默认配置里也能找到。

真正在 0.23.6 之后合进来的，和 harness 行为有关的是这几条：

- **无人值守轮次不能写远程仓库（#163453、#163681、#163433）。** 下面第一节细讲。
- **子 agent 默认不限步数（#164764）。** 加一个配置迁移，删掉旧的 250。
- **安装器默认装登录自启服务（#165216）。** 新增 `hermes gateway service-status --json`。
- **Gemini provider 搬到 `google` 插件。** 1.0 说明的正文没有单独列这一条，只在 release 页面顶部的测试豁免说明里提了一句（#166103）。
- **MCP 目录删除和 CLI 精简（#148223、#163637），以及新的 `/mcp` 选择器（#163891）。** 前两个 PR 没进 1.0 说明的「升级注意」一节。
- **远程 agent 在你电脑上执行（#165743）。** 只在 Desktop 里，默认关。
- **缓存到期前压缩的检查从 300 秒一次改成 30 秒一次（#164246）。**

Desktop 和 Webapp 的新布局默认打开，插件目录从 1,051 项涨到 2,918 项，这些也是 1.0 的内容，但和终端里的 agent 行为关系不大，本文不展开。[1]

![两个版本分目录安装：0.23.6 与 1.0.0 的版本信息，以及 hermes mcp 子命令列表的差别](/assets/hermes-agent-1-0-unattended-guard-subagents-mcp/install.webp)

## 没人看着的轮次，不能再推 main

这一条要从 Hermes 的使用方式说起。它不只是一个终端里的 coding agent，还会挂在 Telegram、Discord 这类渠道上，跑定时任务，接 webhook，用 Kanban 卡片把工作分给自己。很多轮次是 Hermes 自己开始的：cron 到点了、Kanban 卡片完成后唤醒订阅它的对话、后台子 agent 的结果回到父对话。这些轮次里没有人能点「批准」。

0.23.6 已经有一层保护：`approvals.cron_mode` 默认 `deny`，cron 里遇到被标为危险的命令会直接拒绝。问题在于「危险命令」的规则没有覆盖远程仓库写入。`git push origin main` 和 `gh pr merge` 在任何一条规则里都不算危险，所以没人看着的时候也照跑。#163453 的描述里给了一个现场复现：Kanban 卡片完成后唤醒了一个私聊，被唤醒的那一轮里 agent 直接跑了 `gh pr merge 60 --squash --delete-branch`，没有任何提示。[3]

1.0 的做法是给每一轮记一个来源（`turn_origin`）。cron、webhook 和 API 平台本来就是无人值守的上下文；这次又把 Kanban 唤醒、后台进程通知、子 agent 结果这三种来源归进来。在这些上下文里，`approvals.cron_mode` 或 `approvals.unattended_mode` 为 `deny`（默认）时，下面这些命令一律拒绝：

- `gh pr merge`
- `gh release create` 和 `gh release delete`
- `gh api` 的写请求（`-X POST` 等方法、REST 字段参数、GraphQL mutation）
- `git push` 到 `main` 或 `master`，包括 `HEAD:main`、`+main`、`:main`、`--delete main`，以及 `--all` 和 `--mirror`

检测时会先把 `timeout 5`、`sh -c "..."` 这类外壳剥掉，再判断里面的命令。推 feature 分支不受影响。有人在场的会话完全不变，你自己在终端里敲的 `hermes chat -q` 也算有人在场。[3]

<figure class="not-prose my-6">
<svg viewBox="0 0 900 430" role="img" aria-label="Hermes 1.0 怎样决定一条 git push 能不能跑" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:900px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="450.0" y="24.0" font-size="15" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Hermes 1.0 怎样决定一条 git push 能不能跑</text><text x="20.0" y="54.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">① 这一轮是谁发起的</text><text x="330.0" y="54.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">② 命令是不是远程写</text><text x="620.0" y="54.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">③ 无人值守时的设置</text><rect x="20.0" y="66.0" width="270.0" height="120.0" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="28.0" y="84.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">有人在场</text><text x="28.0" y="104.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">CLI / TUI 里输入</text><text x="28.0" y="119.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">自己敲的 hermes chat -q</text><text x="28.0" y="134.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">消息渠道里打字</text><text x="28.0" y="172.0" font-size="10" text-anchor="start" font-weight="normal" fill="#10b981" fill-opacity="0.75">照旧执行，危险命令走原来的审批</text><rect x="20.0" y="206.0" width="270.0" height="120.0" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="28.0" y="224.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Hermes 自己发起</text><text x="28.0" y="244.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">cron 定时任务</text><text x="28.0" y="259.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">webhook / API 平台</text><text x="28.0" y="274.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Kanban 唤醒、后台进程通知</text><text x="28.0" y="289.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">子 agent 结果回到父对话</text><rect x="330.0" y="206.0" width="250.0" height="150.0" rx="5" fill="#3b82f6" fill-opacity="0.1" stroke="#3b82f6" stroke-opacity="0.55"/><text x="338.0" y="226.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">gh pr merge</text><text x="338.0" y="243.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">gh release create / delete</text><text x="338.0" y="260.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">gh api 的写请求</text><text x="338.0" y="277.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">git push 到 main / master</text><text x="338.0" y="294.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">（含 HEAD:main、+main、:main、</text><text x="338.0" y="311.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">  --delete main、--all、--mirror）</text><text x="338.0" y="328.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">timeout、sh -c 等外壳会先剥掉再判断</text><line x1="290.0" y1="266.0" x2="328.0" y2="266.0" stroke="#f59e0b" stroke-opacity="0.8" stroke-width="1.5"/><path d="M328.0,266.0 L322.6,268.6 L322.6,263.4 z" fill="#f59e0b" fill-opacity="0.8"/><line x1="580.0" y1="240.0" x2="618.0" y2="222.0" stroke="#ef4444" stroke-opacity="0.8" stroke-width="1.5"/><path d="M618.0,222.0 L614.2,226.7 L612.0,222.0 z" fill="#ef4444" fill-opacity="0.8"/><line x1="580.0" y1="320.0" x2="618.0" y2="312.0" stroke="#10b981" stroke-opacity="0.7" stroke-width="1.5"/><path d="M618.0,312.0 L613.3,315.7 L612.2,310.6 z" fill="#10b981" fill-opacity="0.7"/><rect x="620.0" y="190.0" width="260.0" height="64.0" rx="5" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-opacity="0.55"/><text x="628.0" y="208.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">deny（默认）</text><text x="628.0" y="228.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">BLOCKED，模型被告知别换路重试</text><text x="628.0" y="242.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">整轮工具全被拒时，cron 这次运行记为 failed</text><rect x="620.0" y="284.0" width="260.0" height="56.0" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="628.0" y="302.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">approve</text><text x="628.0" y="322.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">放行。键是 approvals.cron_mode</text><text x="628.0" y="336.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">和 approvals.unattended_mode</text><rect x="330.0" y="110.0" width="250.0" height="40.0" rx="5" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-opacity="0.55"/><text x="338.0" y="134.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">推 feature 分支、git status 这类：照常执行</text><line x1="290.0" y1="126.0" x2="328.0" y2="126.0" stroke="#10b981" stroke-opacity="0.6" stroke-width="1.5"/><path d="M328.0,126.0 L322.6,128.6 L322.6,123.4 z" fill="#10b981" fill-opacity="0.6"/><text x="20.0" y="384.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">没覆盖：已在 main 上直接 git push（命令里看不出目标）；git / gh 别名；docker 等容器后端；无人值守轮次里再起的 hermes chat -q。</text></svg>
</figure>

我用一个本地裸仓库当 `origin`，让测试模型依次请求四条命令，分别在两个版本里放进 cron 任务跑一次。对照组是同一条 `git push origin main` 用 `hermes chat -q` 直接跑。

![同一组命令：0.23.6 的 cron 推上了 main；1.0.0 拦下 push origin main 和 sh -c 包装的 HEAD:main，feature-x 照推，裸 git push 仍然推上去](/assets/hermes-agent-1-0-unattended-guard-subagents-mcp/unattended-push.webp)

结果和 PR 描述对得上，也有一处需要你知道的缺口：

- `hermes chat -q` 推 `main`：两版都推上去了。
- cron 里 `git push origin main`：0.23.6 推上去了；1.0.0 返回 `BLOCKED: Command writes to a remote repository (git push to main/master (default branch)) but cron jobs run without a user present to approve it.`，并要求模型不要换路重试。
- cron 里 `sh -c 'git push origin HEAD:main'`：两版都拦了，拦截信息都是「shell command via -c/-lc flag」，也就是 `sh -c` 本身算危险命令。换成不算危险的外壳 `timeout 20 git push origin HEAD:main`，0.23.6 推上去了，1.0.0 认出里面的远程写入并拦住。
- cron 里推 `feature-x`：两版都推上去了。
- cron 里当前分支就是 `main`、直接 `git push`：两版都推上去了。命令里看不出目标分支，这是 PR 自己列出的未覆盖情形。[3]

还有一个细节对运维有用。如果一次 cron 运行里所有工具调用都被拒，1.0 会把这次运行记为失败，`hermes cron runs` 里能看到 `failed` 和「Every tool call in this run was refused before it ran」。被拦的任务不会悄悄显示成功。

放行有两种办法。整体放行是在 `config.yaml` 写 `approvals.cron_mode: approve`，我测过，写上之后同一条 `timeout 20 git push origin HEAD:main` 就推上去了。更细的办法是把拦截信息括号里那段规则描述，比如 `git push to main/master (default branch)`，写进 `command_allowlist`。源码注释说每种写入有自己的键，放行合并不等于放行推 main。这一种我没有实测。

PR 列出的其他未覆盖情形也值得记下：`git config alias.*` 和 `gh alias set` 定义的别名、`git --git-dir=/x` 这种连写形式、`gh api graphql --input file.json`（mutation 在文件里）、Docker 等容器后端（它们本来就跳过所有命令检查），以及无人值守轮次里再启动的 `hermes chat -q`。最后一条最容易被利用：被唤醒的那一轮只要跑 `hermes chat -q "..."`，子进程就被当成「有人在场」。[3]

我的看法是，这个设计方向是对的。Hermes 判断的依据是「这一轮是谁发起的」，而不是靠你在每个入口加一个 flag。对一个长期挂在消息渠道上、还会自己排定时任务的 agent 来说，后者迟早会漏掉某个入口。但它是一层命令文本检测，挡的是模型无意中的越权，不是存心绕过。真正能保证 `main` 不被推的，仍然是远端的分支保护和权限范围更小的 token。

站内上一期写过 [Codex CLI 0.174 的 exec 审批](/cn/blog/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/)，可以对照着看：

| Harness | 没人看着时怎么处理 |
| --- | --- |
| Hermes Agent 1.0.0 | 按轮次来源判断。cron、webhook、唤醒类轮次默认拒绝危险命令，并额外拒绝合并 PR、发 release、`gh api` 写和推 `main`/`master` |
| Codex CLI 0.174.0 | 按审批策略判断。`codex exec` 照配置走 `on-request`，模型申请提权时当场拒绝；没有专门针对 Git 远程写的规则 |
| OpenCode 2.4 | automation 的 shell 权限在创建时检查。规则改成 deny 后新建会被拒，已经建好的照跑（2.4.1 实测，见 [OpenCode 2.4 automations](/cn/blog/opencode-2-4-automations-mcp-events/)） |
| Claude Code | `claude -p` 用 `--permission-mode` 和 `--permission-prompts` 决定，`none` 时凡是会弹审批的操作自动拒绝 |

OpenCode 和 Hermes 的差别最大：一个在任务创建时把关，一个在每条命令执行时把关。后者的成本是多跑一次检测，好处是你改了规则，已经排好的任务立刻按新规则走。

## 子 agent 不再 250 步就停

0.23.6 的子 agent 有一个写死的上限：250 步（一次模型调用加它带出的工具调用算一步）。主 agent 早就没有这个限制了。#164764 把子 agent 的默认值改成和主 agent 一样：不设上限，`delegation.max_iterations` 写正整数才会限。[4]

测法是让父 agent 派一个子 agent，测试模型让子 agent 连续调用 260 次 `terminal`，然后才给出答案。

![0.23.6 的子 agent 在 250 步被截断，父 agent 拿到 status=completed、exit_reason=max_iterations；1.0.0 跑满 260 步；旧配置里的 250 首次运行后变成 null](/assets/hermes-agent-1-0-unattended-guard-subagents-mcp/subagent-step-cap.webp)

0.23.6 在第 250 步打出「Iteration budget exhausted (250/250)」，请模型总结，总结失败后把结果交回父 agent。注意交回去的结果里 `status` 是 `completed`，只有 `exit_reason: max_iterations` 和 `truncated: true` 说明它没干完。如果你的父 agent 提示词只看 `status`，它会以为任务完成了。1.0.0 跑满 260 步，`exit_reason: completed`。

升级时有一个配置迁移：`delegation.max_iterations` 的值恰好等于旧默认 250 时，第一次运行就把它删掉，其他值保留。我拿一份 `_config_version: 56`、写着 250 的配置在 1.0 上跑了一次 `hermes chat -q`，之后 `hermes config get delegation.max_iterations` 返回 `null`，版本号变成 57。如果 250 是你有意设的，升级前改成 249 或 300 之类，迁移就不会动它。

不设步数上限不等于没有兜底。PR 说明里列了仍然有效的保护：心跳监控在子 agent 空闲 450 秒或卡在一个工具里 1200 秒时介入，`delegation.child_timeout_seconds` 可以再加一个不活动超时（默认 0，不启用）。[4] 这几样管的是卡住，不是花钱。一个每步都在干活、只是活干不完的子 agent，在 1.0 下会一直跑。

还有一个不对称的地方。用 `hermes setup` 走快速设置时，向导会「应用推荐默认值」，往配置里写 `agent.max_turns: 150`。也就是说主 agent 被限在 150 步，它派出去的子 agent 却不限。按 token 付费的话，我会把两边都写成明确的数。

## 安装器默认把 Hermes 设成登录自启

Hermes 的 gateway 是一个常驻进程：消息渠道、定时任务、手机连接都靠它。0.23.6 的安装流程只有在你已经配了消息平台时才会问要不要装成登录自启服务，问的时候默认 No。#165216 把它改成不管有没有消息平台都问，默认 Yes，提示也改成「Run Hermes in the background at login? Routines and phone connections work without opening Hermes.」。[5]

安装脚本在 setup 之后会跑 `hermes gateway install --if-missing`。我在两个版本里各跑了一次：

![0.23.6 因为没接消息平台直接跳过；1.0.0 问 [Y/n]，答 n 之后记下 decline，service-status 能读出这个选择](/assets/hermes-agent-1-0-unattended-guard-subagents-mcp/login-service.webp)

答 `n` 之后，1.0 在配置里写下 `gateway.service_install_choice: decline`，以后不再问。新命令 `hermes gateway service-status --json` 返回一行 JSON，里面有 `available`、`backend`（Linux 上是 `systemd`）、`installed`、`enabled` 和 `choice`，适合写进自检脚本。0.23.6 没有这个子命令。

PR 说明列出了不变的场景：`--non-interactive` 安装、CI、Docker、Nix、Termux，以及 Desktop 连远程机器的窗口，都不会安装或改动系统服务；非交互安装要装服务得显式加 `--install-gateway-service`。[5] 想在交互安装时就拒绝，可以给安装脚本加 `--no-gateway-service`，它会在 setup 之前就记下 decline。

这条改动和前面的 cron 拦截放在一起看才说得通。Hermes 1.0 想当一个「一直开着」的 agent，开机就在后台跑你的定时任务和消息渠道。默认常驻会让更多轮次变成没人看着的轮次，所以那些轮次能做什么需要先收紧。

## Gemini 和 MCP 目录搬出了核心

这两处都是「以前装好就有，现在要单独装」，升级后最容易直接报错。

先说 Gemini。我用一个只写了 `model.provider: gemini` 和假 `GEMINI_API_KEY` 的配置跑 `hermes chat -q hello`，出站请求全部由本机代理拒绝：

![0.23.6 直接请求 generativelanguage.googleapis.com；1.0.0 报 Unknown provider 'gemini'，提示安装 google 插件；默认允许自动安装时，它先去 GitHub 拉插件](/assets/hermes-agent-1-0-unattended-guard-subagents-mcp/gemini-plugin.webp)

0.23.6 内置 Gemini，直接连 `generativelanguage.googleapis.com`。1.0.0 在 `security.allow_lazy_installs: false` 时不出网，报「Unknown provider 'gemini'」，并提示 `hermes plugins install google`。`allow_lazy_installs` 的默认值是 `true`，这时 1.0.0 会先去 `github.com/NousResearch/hermes-official-plugins` 拉插件，拉不到才报同样的错。联网的机器升级后基本无感；离线机器、或者出网要走审批的公司网络，要提前装好插件。

再说 MCP。0.23.6 带一个 66 项的内置 MCP 目录，`hermes mcp install deepwiki` 一条命令就能装好，裸跑 `hermes mcp` 打开的也是这个目录。1.0 把它整个删了（#148223）：22 项已经是 Nous 的托管连接器，33 项在接 Composio 工具包，9 项要你用 `hermes mcp add <名字> --url …` 手动加，两个本地 server（Unreal Engine、n8n）变成官方插件。[6] 随后 #163637 删掉了 `install`、`catalog`、`picker` 三个过渡用的子命令。[7] 这两个 PR 都没出现在 1.0 说明的「升级注意」里。

![0.23.6 的 mcp install 能用、没有 enable/disable 和 --json；1.0.0 的 install 不存在，新增 add -- 写法、enable/disable 和 list --json](/assets/hermes-agent-1-0-unattended-guard-subagents-mcp/mcp-cli.webp)

我用一个只有 `echo` 和 `add` 两个工具的本地 stdio server 对比了两版：

- `hermes mcp install deepwiki`：0.23.6 装好并写入配置；1.0.0 报「'install' is not a `hermes mcp` command」，退出码 2。
- `hermes mcp add demo -- <命令> <参数>`：只有 1.0.0 认。旧写法 `--command … --args …` 在 1.0.0 里仍然能用。
- `hermes mcp disable demo`、`enable demo`、`list --json`：只有 1.0.0 有。`list` 里状态列会从「✓ enabled」变成「✗ disabled」，配置里写 `enabled: false`。
- 原来从目录装好的 server（比如上面的 deepwiki）写在 `mcp_servers` 里，1.0 照常加载。

1.0 里裸跑 `hermes mcp`（或在对话里输 `/mcp`）打开的是三层选择器：选 server，再选查看工具、重连、停用、登录或退出，最后是工具勾选列表。取消勾选会写进配置的 `tools.include`，已经打开的会话不用重连就生效。[8]

![1.0.0 的 hermes mcp 选择器：demo → View tools，取消勾选 add 后配置里只剩 include: [echo]](/assets/hermes-agent-1-0-unattended-guard-subagents-mcp/mcp-picker.webp)

插件自带的 MCP server 现在也能在这里停用。0.23.6 里它们在 REST 接口上返回 409，Desktop 里也没有开关。[8]

## 远程 agent 在你电脑上执行：默认关

这是 1.0 亮点的第一条：agent 跑在 Hermes Cloud、SSH 主机或远程 URL 上时，可以在你打开 Desktop 的那台电脑上跑终端命令、读写文件。[1] 它只在 Desktop（Electron）里存在，所以我没有实测，下面是读 1.0.0 源码和 #165743 说明得到的。[9]

- 设置存在 Desktop 用户数据目录的 `user-device.json`。文件不存在或读不出来时，模式按 `off` 处理。可选 Ask every time（聊天里弹 Allow once、Allow for this chat、Deny）和 Always allow。
- 只有 Desktop 连的是另一台机器时才会声明本机。Webapp，以及 Desktop 连自己本机的 gateway，都不会出现这个选项。
- 模型拿到的 `terminal`、`read_file`、`write_file`、`patch`、`search_files` 多一个 `device` 参数，`agent` 是默认值，`user` 才是你的电脑。危险命令审批照常生效。
- 在你电脑上执行时，子进程环境变量会剥掉名字里带 `TOKEN`、`SECRET`、`PASSWORD`、`PASSWD`、`CREDENTIAL` 的，以 `_KEY` 结尾的，以及 `HERMES_`、`npm_config_`、`ELECTRON_` 开头的。release notes 只说剥掉 API key，实际范围更宽。
- 输出最多保留最后 1 MiB，默认超时 180 秒，最长 24 小时，超时会杀掉整个进程树。

剥环境变量挡得住 `env` 一类的直接泄露，挡不住 `cat ~/.aws/credentials`。凭证文件就在磁盘上，危险命令审批也未必把读文件当危险。所以我会一直用 Ask every time，不选 Always allow。作为对照，OpenCode 2.4.6 同一天加了一个企业管理策略，可以把 `experimental.server.pair` 设成 deny，一次性关掉配对链接、配对会话、非本机请求和远程隧道。[10] 两家都在给「远程控制本机」加闸，方向一致：Hermes 管的是单台电脑上的开关，OpenCode 管的是整个组织的策略。

## prompt cache 保温：0.23 就有，1.0 改了时机

release notes 把「自己管理的 prompt cache」放在亮点里，但核心部分 0.23.6 已经有了：`prompt_caching.cache_ttl` 默认 `auto`，人在打字的对话用 1 小时，子 agent、cron 和一次性运行用 5 分钟。[1] 保温请求要不要发，由 `agent/prompt_cache_lifecycle/economics.py` 算：一次续期按缓存读价收前缀的钱，过期后重写按写入价收，累计续期花费加下一次续期超过一次重写时就停。前缀不到 1,024 token 不续。

这个文件在两个版本里完全相同。我直接调用它，按 Sonnet 级标价（每百万 token 输入 3 美元、输出 15 美元、缓存读 0.30 美元、1 小时缓存写 6 美元）算了三种前缀：

![Hermes 自带的 economics.py：800 token 不续；2 万和 10 万 token 都续 18 次后停，两版结果相同](/assets/hermes-agent-1-0-unattended-guard-subagents-mcp/cache-economics.webp)

<figure class="not-prose my-6">
<svg viewBox="0 0 900 360" role="img" aria-label="保温还是放它过期：Hermes 的续期账（100K token 前缀，按 Sonnet 级标价）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:900px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="450.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">保温还是放它过期：Hermes 的续期账（100K token 前缀，按 Sonnet 级标价）</text><line x1="80.0" y1="300.0" x2="640.0" y2="300.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><line x1="80.0" y1="300.0" x2="80.0" y2="70.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="360.0" y="334.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">续期次数</text><text x="24" y="185.0" font-size="11" text-anchor="middle" fill="currentColor" fill-opacity="0.8" transform="rotate(-90 24 185.0)">累计花费（美元）</text><line x1="80.0" y1="300.0" x2="80.0" y2="304.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="80.0" y="316.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">0</text><line x1="220.0" y1="300.0" x2="220.0" y2="304.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="220.0" y="316.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">5</text><line x1="360.0" y1="300.0" x2="360.0" y2="304.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="360.0" y="316.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">10</text><line x1="500.0" y1="300.0" x2="500.0" y2="304.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="500.0" y="316.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">15</text><line x1="584.0" y1="300.0" x2="584.0" y2="304.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="584.0" y="316.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">18</text><line x1="640.0" y1="300.0" x2="640.0" y2="304.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="640.0" y="316.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">20</text><line x1="76.0" y1="300.0" x2="80.0" y2="300.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="72.0" y="304.0" font-size="10" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.75">0.0</text><line x1="76.0" y1="234.3" x2="80.0" y2="234.3" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="72.0" y="238.3" font-size="10" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.75">0.2</text><line x1="76.0" y1="168.6" x2="80.0" y2="168.6" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="72.0" y="172.6" font-size="10" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.75">0.4</text><line x1="76.0" y1="102.9" x2="80.0" y2="102.9" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><text x="72.0" y="106.9" font-size="10" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.75">0.6</text><line x1="80.0" y1="112.7" x2="640.0" y2="112.7" stroke="#ef4444" stroke-opacity="0.9" stroke-width="1.6" stroke-dasharray="3 3"/><text x="636.0" y="106.7" font-size="10.5" text-anchor="end" font-weight="normal" fill="#ef4444" fill-opacity="0.95">放它过期后重写一次 0.570 美元</text><polyline points="80.0,300.0 108.0,290.1 136.0,280.3 164.0,270.4 192.0,260.6 220.0,250.7 248.0,240.9 276.0,231.0 304.0,221.1 332.0,211.3 360.0,201.4 388.0,191.6 416.0,181.7 444.0,171.9 472.0,162.0 500.0,152.1 528.0,142.3 556.0,132.4 584.0,122.6" fill="none" stroke="#3b82f6" stroke-width="2"/><circle cx="108.0" cy="290.1" r="2.4" fill="#3b82f6"/><circle cx="136.0" cy="280.3" r="2.4" fill="#3b82f6"/><circle cx="164.0" cy="270.4" r="2.4" fill="#3b82f6"/><circle cx="192.0" cy="260.6" r="2.4" fill="#3b82f6"/><circle cx="220.0" cy="250.7" r="2.4" fill="#3b82f6"/><circle cx="248.0" cy="240.9" r="2.4" fill="#3b82f6"/><circle cx="276.0" cy="231.0" r="2.4" fill="#3b82f6"/><circle cx="304.0" cy="221.1" r="2.4" fill="#3b82f6"/><circle cx="332.0" cy="211.3" r="2.4" fill="#3b82f6"/><circle cx="360.0" cy="201.4" r="2.4" fill="#3b82f6"/><circle cx="388.0" cy="191.6" r="2.4" fill="#3b82f6"/><circle cx="416.0" cy="181.7" r="2.4" fill="#3b82f6"/><circle cx="444.0" cy="171.9" r="2.4" fill="#3b82f6"/><circle cx="472.0" cy="162.0" r="2.4" fill="#3b82f6"/><circle cx="500.0" cy="152.1" r="2.4" fill="#3b82f6"/><circle cx="528.0" cy="142.3" r="2.4" fill="#3b82f6"/><circle cx="556.0" cy="132.4" r="2.4" fill="#3b82f6"/><circle cx="584.0" cy="122.6" r="2.4" fill="#3b82f6"/><text x="276.0" y="257.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="#3b82f6" fill-opacity="0.95">每次续期 0.030 美元（按缓存读价）</text><circle cx="584.0" cy="122.6" r="5" fill="none" stroke="#f59e0b" stroke-width="2"/><rect x="660.0" y="70.0" width="225.0" height="200.0" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="668.0" y="88.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1"></text><text x="668.0" y="108.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">第 18 次后停：再续一次，累计就</text><text x="668.0" y="123.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">超过重写一次的钱</text><text x="668.0" y="138.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85"></text><text x="668.0" y="153.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">停止续期以后：在缓存到期前把闲</text><text x="668.0" y="168.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">置对话压缩掉</text><text x="668.0" y="183.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85"></text><text x="668.0" y="198.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">1.0 每 30 秒检查一次到期边缘，</text><text x="668.0" y="213.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">0.23.6 每 300 秒</text><text x="80.0" y="352.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">判定代码 economics.py 两版相同，同一组输入得到同一结果；前缀不到 1,024 token 不续</text></svg>
</figure>

续期次数只取决于读价和写价的比值，和前缀多大无关。这个价位下读价是写价的 1/20，所以续 18 次就停。停了以后，Hermes 在缓存到期前把闲置对话压缩掉，你回来时发的是一个小得多的上下文。

1.0 改的是这一步的时机。#164246 的说明里写，0.23.6 的 gateway 每 300 秒才检查一次缓存边缘，5 分钟的缓存经常已经过期了才压缩；1.0 改成每 30 秒检查一次，大约在缓存结束前 40 秒开始压缩。[11] release notes 还提到 1.0 在长回复生成期间也会续期。这两点都要真实 provider 的计费才能验证，我没测。

## 建议这样配

如果 Hermes 会在 cron 或消息渠道里碰你的 Git 仓库，升级后我会这样写 `config.yaml`：

```yaml
approvals:
  cron_mode: deny          # 默认值，写出来是给后来看配置的人
  unattended_mode: deny
delegation:
  max_iterations: 400      # 按 token 付费时给子 agent 一个明确上限
agent:
  max_turns: 150           # 主 agent 同理
security:
  allow_lazy_installs: false   # 离线或出网受控的机器，插件手动装
```

远端仓库照样开分支保护，cron 用的 token 只给需要的仓库和权限。升级顺序上，先 `hermes plugins install google`（用 Gemini 的话），再 `hermes update`，然后跑一次 `hermes cron runs` 和 `hermes mcp list`，确认定时任务没有因为新规则批量变成 `failed`，MCP server 都还在。

Hermes 和其他开源个人 agent 的记忆、定时任务怎么比，站内 [OpenClaw、Hermes Agent、nanobot、NanoClaw 横评](/cn/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/) 那篇有实测。权限和沙箱能管到哪一步，可以看 [沙箱不够](/cn/blog/sandboxing-not-enough-rogue-agents-authority/)；harness 的默认值为什么决定了成本和行为，见 [控制 harness 就是控制成本](/cn/blog/control-the-harness-control-the-cost/)。

## 测了什么，没测什么

实测过的（Linux x64；0.23.6 和 1.0.0 各自从 Git 标签安装到独立目录，Python 3.14.10；每次运行用全新的 `HOME`、`HERMES_HOME` 和 `XDG_*`；模型请求发往本机的 Chat Completions 兼容服务，其余 HTTPS 由本机代理拒绝；不使用任何真实账号或密钥）：[12]

- cron 轮次与 `hermes chat -q` 下的 `git push origin main`、`sh -c` 和 `timeout` 包装的 `HEAD:main`、推 feature 分支、裸 `git push`；`approvals.cron_mode: approve`；全部被拒时的运行状态。
- 子 agent 连续 260 次工具调用；`max_iterations: 250` 的配置迁移；快速设置写入的 `agent.max_turns`。
- `hermes gateway install --if-missing` 的提问和默认值；`hermes gateway service-status --json`。
- `provider: gemini` 在两版、两种 `allow_lazy_installs` 下的行为和出站请求。
- `hermes mcp` 的 install、add 两种写法、enable、disable、`list --json`，以及 1.0 的选择器和工具勾选。
- `hermes setup` 的首屏（两版相同）；prompt cache 保温判定函数。

没测的：

- 远程 agent 在本机执行，以及重新设计的 Desktop 和 Webapp，这些都要 Desktop 和 Hermes Cloud 账号。
- Kanban 唤醒、webhook、子 agent 结果回流这三种无人值守来源，只测了 cron；`gh` 相关的规则（本机没有登录 `gh`）；`command_allowlist` 放行。
- 真实 provider 下的缓存命中、保温请求和到期前压缩；生成期间续期。
- `delegation.auto_resume` 和崩溃后接着跑子 agent；重启等空闲、不重启加渠道（这些 0.23.6 已有）。
- 免费模型起步（需要连 Nous 服务）；Windows、macOS 上的登录自启服务。

## 参考来源

1. Hermes Agent v1.0.0 release notes：<https://github.com/NousResearch/hermes-agent/releases/tag/v1.0.0>
2. Hermes Agent v0.23.6 release notes：<https://github.com/NousResearch/hermes-agent/releases/tag/v0.23.6>
3. PR #163453 A turn nobody is watching can no longer merge a PR or push to main：<https://github.com/NousResearch/hermes-agent/pull/163453>
4. PR #164764 subagents get an unlimited iteration budget by default：<https://github.com/NousResearch/hermes-agent/pull/164764>
5. PR #165216 install persistent login gateway service by default：<https://github.com/NousResearch/hermes-agent/pull/165216>
6. PR #148223 delete the in-tree MCP catalog：<https://github.com/NousResearch/hermes-agent/pull/148223>；#166103 Gemini 移到 google 插件后的测试调整：<https://github.com/NousResearch/hermes-agent/pull/166103>
7. PR #163637 simplify hermes mcp CLI：<https://github.com/NousResearch/hermes-agent/pull/163637>
8. PR #163891 interactive /mcp picker and unified plugin MCP server enable/disable：<https://github.com/NousResearch/hermes-agent/pull/163891>
9. PR #165743 a remote or Cloud agent can act on your own computer through the Desktop app：<https://github.com/NousResearch/hermes-agent/pull/165743>；源码 `apps/desktop/electron/user-device/`（v1.0.0）
10. OpenCode v2.4.6 release notes：<https://github.com/anomalyco/opencode/releases/tag/v2.4.6>
11. PR #164246 Idle chats compact before their prompt cache ends：<https://github.com/NousResearch/hermes-agent/pull/164246>；PR #156101 one prompt-cache clock：<https://github.com/NousResearch/hermes-agent/pull/156101>
12. 截图里形如 `RUN:<命令>`、`DELEGATE:<N>` 的输入，是让测试模型端依次发起对应工具调用的指令。PR 与版本的先后关系按各 PR 的合并提交与 v0.23.6 标签比较得出。
