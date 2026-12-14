---
title: "OpenSpec 2.3 实测：lifecycle actions 怎么配、什么时候触发，以及 update 不再动全局 skill"
description: "OpenSpec 2.3.0 新增 lifecycle actions：在 openspec/config.yaml 里写一段具名指令，挂到创建、实现、归档 change 前后的六个检查点上，由 agent 在对应时机自动执行或先问你。本文在 Linux 上把 2.2.0 项目升到 2.3.0，配了 auto 和 suggest 两种 action，核对 openspec lifecycle actions、instructions 的 JSON 输出和写错配置时的报错，用 OpenCode 跑了创建、实现、归档三个环节，并验证了项目内 update 不再改全局 skill 的修复。"
author: Remy
pubDate: 2026-12-07T09:00:00+08:00
lang: zh
tags:
  - openspec
  - sdd
  - ai-coding
  - ai-agents
  - cli
series: openspec
---

**结论先说：** OpenSpec 2.3.0 的主角是 lifecycle actions。你在 `openspec/config.yaml` 里写一个 `lifecycle:` 块，给某个检查点挂一条指令，比如「实现做完后跑一遍测试」「归档后问我要不要写 release note」。agent 读到这些指令后，`auto` 的直接做，`suggest` 的先问你。它不是后台任务，也不是 CI，OpenSpec 自己一条都不执行，只负责在 agent 读取 `openspec instructions` 时把该做的 action 一起交给它。[1][2] 另外两处修复值得一提：在自带 skill 的项目里跑 `openspec update`，不会再顺手改掉本机的全局 skill（#2332）；`/openspec` 遇到没装的 skill 时，会停下来告诉你怎么装，不再自己想办法绕过去（#2328）。升级风险低，不配 `lifecycle:` 的项目行为不变，我的建议是升。

| 你的情况 | 该做什么 |
| --- | --- |
| 升级 CLI | `npm install -g @fission-ai/openspec@latest`（要 Node 22.20.0 以上），然后在每个用到的地方跑一次 `openspec update`。 |
| skill 放在项目里 | 项目里跑 `openspec update`，提交 8 个修改和 1 个删除（`references/without-skills.md`）。`config.yaml` 不会被动。 |
| skill 装在本机全局 | 换到任意项目之外的目录跑 `openspec update`。在自带 skill 的项目里跑，只更新项目，全局只会收到一句「已过期」的提示。 |
| 想在某个时机让 agent 多做一步 | 在 `openspec/config.yaml` 加 `lifecycle:`，写 `actions` 和 `triggers`，再跑 `openspec lifecycle actions` 检查。 |
| 选 `auto` 还是 `suggest` | 例行、可重复、不会出事的动作用 `auto`（跑测试、更新 issue 状态）；可有可无、要你拍板的用 `suggest`（写 release note）。 |
| 需要必须执行的检查 | 放 CI。lifecycle action 只是写给 agent 的指令，OpenSpec 不保证它执行，也不拦截结果。 |
| 队友还在 2.2.0 | 可以混用，但 2.2.0 的 CLI 和旧 skill 会静默忽略 `lifecycle:`，他们那边一个 action 都不会跑。 |

这是 OpenSpec 专题系列的第三期。上一期 [OpenSpec 2.2 实测](/cn/blog/openspec-2-2-router-skill-hands-on/) 讲了 `/openspec` 路由 skill，再往前的 [OpenSpec 2.1 实测](/cn/blog/openspec-2-1-hands-on-upgrade/) 讲了 `/opsx` 取消和全局 skill。没用过 OpenSpec 先看 [OpenSpec 教程：CLI 安装、命令、AGENTS.md 与示例](/cn/blog/openspec-tutorial-cli-commands-agents-md-examples/)；多仓库看 [OpenSpec Stores 多仓库实战](/cn/blog/openspec-1-5-stores-beta-update-guide/)。

下一期 [OpenSpec 2.4 实测](/cn/blog/openspec-2-4-presets-dedicated-checkouts-hands-on/) 讲预设（lifecycle actions 可以放进预设跨项目共享）和 dedicated store checkout。

## 2.3.0 改了什么

2.3.0 在 12 月 2 日发布（npm 时间 23:50 UTC，北京时间 3 日早上 7:50），GitHub release 的标题就叫「Lifecycle Actions」。[1] 版本里合了四个 lifecycle 相关的 PR：#2305 打地基（配置格式、校验、新命令、把 action 塞进 instructions 输出），#2306 让 apply skill 处理实现前后的检查点，#2307 让 propose、new、archive、bulk-archive 处理创建和归档的检查点，#2333 又补了一个「change 刚建好」的检查点。[3] 其余是三处修复和一次依赖升级：#2332、#2328、#2326，以及把 `cross-spawn` 升到 7.1.2，修一个只影响 Windows 的命令注入公告。[2]

CLI 层面的变化很少。我把 2.2.0 和 2.3.0 所有命令和子命令的 `--help` 各导出一遍做 `diff`，只有三处不同：多了 `openspec lifecycle actions`（参数 `--at <hook>`、`--json`、`--store <id>`）；`openspec instructions` 的说明从「artifacts、apply、archive」变成多了一个 `create`；`openspec archive --help` 末尾多了两行，说跟 AI agent 一起用时应该用 archive skill，CLI 的确定性 spec 合并进入维护模式，只修 bug 不加功能（见 #2033）。[2] 其他命令一个字没变。

变化主要在 skill 里。apply、archive、propose 这三个 skill 各多了一两百个英文单词，讲收到 `lifecycle` 字段时怎么办；explore 反而少了 55 个词。下文会细说。

## lifecycle actions：在六个检查点给 agent 递一条指令

先看一份能跑的配置。这是我在示例项目里写的，三条 action，四个 trigger：

```yaml
lifecycle:
  actions:
    overlap-check:
      title: Check for overlapping changes
      instructions: |
        Run `openspec list --json` and compare active change names and summaries with the new request.
        If one looks like the same work, name it and ask whether to continue it instead. Otherwise continue.
    run-tests:
      title: Run the test suite
      instructions: |
        Run `python3 -m unittest -q` from the repository root.
        Report the result in one line. If tests fail, list the failing tests and stop before archiving.
    release-note:
      title: Draft a release-note entry
      description: Writes a draft to CHANGES.draft.md for review. Publishes nothing.
      instructions: |
        Read the archived proposal and the synced specs.
        Append a two-sentence entry to CHANGES.draft.md. Do not commit or publish it.
  triggers:
    - on: change.create.before
      action: overlap-check
      mode: auto
    - on: change.apply.completed
      action: run-tests
      mode: auto
    - on: change.archive.before
      action: run-tests
      mode: auto
    - on: change.archive.completed
      action: release-note
      mode: suggest
```

结构只有两层。`actions` 下每个 action 用一个 kebab-case 的 ID，只认三个字段：必填的 `instructions`，可选的 `title` 和 `description`。`triggers` 是一个列表，每项三个字段都必填：`on` 是检查点，`action` 指向上面的 ID，`mode` 只能是 `auto` 或 `suggest`。同一个 action 可以挂到多个检查点（上面的 `run-tests` 就挂了两处），同一个检查点挂多个 action 时按 trigger 的顺序执行。[4]

检查点一共六个，内置的 hook 名字是固定的：

<figure class="not-prose my-6"><svg viewBox="0 0 760 386" role="img" aria-label="六个内置 hook 在工作流里的位置（本文示例配置）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-hk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">六个内置 hook 在工作流里的位置（本文示例配置）</text><rect x="12" y="44" width="736" height="82" rx="8" fill="#64748b" fill-opacity="0.05"/><text x="22" y="68" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">创建 change</text><text x="22" y="86" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">propose / new / ff / explore</text><rect x="196" y="54" width="150" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="271" y="74" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">before</text><rect x="196" y="92" width="150" height="24" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="271.0" y="108" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">overlap-check · auto</text><line x1="348" y1="69" x2="372" y2="69" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="376" y="54" width="196" height="30" rx="6" fill="#8b5cf6" fill-opacity="0.16"/><text x="474" y="74" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">openspec new change</text><line x1="574" y1="69" x2="598" y2="69" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="600" y="54" width="140" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="670" y="74" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">completed</text><rect x="600" y="92" width="140" height="24" rx="5" fill="#64748b" fill-opacity="0.05" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="670.0" y="108" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">未配置</text><text x="474" y="110" font-size="9.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">之后、写 proposal 之前</text><rect x="12" y="136" width="736" height="82" rx="8" fill="#64748b" fill-opacity="0.05"/><text x="22" y="160" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">实现</text><text x="22" y="178" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">apply-change（onboard 同）</text><rect x="196" y="146" width="150" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="271" y="166" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">before</text><rect x="196" y="184" width="150" height="24" rx="5" fill="#64748b" fill-opacity="0.05" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="271.0" y="200" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">未配置</text><line x1="348" y1="161" x2="372" y2="161" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="376" y="146" width="196" height="30" rx="6" fill="#8b5cf6" fill-opacity="0.16"/><text x="474" y="166" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">改代码、勾任务</text><line x1="574" y1="161" x2="598" y2="161" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="600" y="146" width="140" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="670" y="166" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">completed</text><rect x="600" y="184" width="140" height="24" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="670.0" y="200" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">run-tests · auto</text><text x="474" y="202" font-size="9.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">任务全部勾完（all_done）时</text><rect x="12" y="228" width="736" height="82" rx="8" fill="#64748b" fill-opacity="0.05"/><text x="22" y="252" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">归档</text><text x="22" y="270" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">archive / bulk-archive</text><rect x="196" y="238" width="150" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="271" y="258" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">before</text><rect x="196" y="276" width="150" height="24" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="271.0" y="292" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">run-tests · auto</text><line x1="348" y1="253" x2="372" y2="253" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="376" y="238" width="196" height="30" rx="6" fill="#8b5cf6" fill-opacity="0.16"/><text x="474" y="258" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">同步 spec、移入 archive/</text><line x1="574" y1="253" x2="598" y2="253" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="600" y="238" width="140" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="670" y="258" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">completed</text><rect x="600" y="276" width="140" height="24" rx="5" fill="#f59e0b" fill-opacity="0.28"/><text x="670.0" y="292" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">release-note · suggest</text><text x="474" y="294" font-size="9.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">移动之后，没同步也算</text><rect x="12" y="326" width="14" height="12" rx="3" fill="#10b981" fill-opacity="0.4"/><text x="32" y="336" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">auto：直接做</text><rect x="200" y="326" width="14" height="12" rx="3" fill="#f59e0b" fill-opacity="0.4"/><text x="220" y="336" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">suggest：先问，等回答</text><text x="12" y="358" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">继续一个已有 change 不会触发创建的两个 hook；Apply 中途暂停或 blocked 不触发 completed。</text><text x="12" y="376" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">直接在终端跑 openspec new change、openspec archive 不会执行任何 action。</text></svg></figure>

有几个时间点容易理解错，源码和文档写得很清楚。`change.create.completed` 在 `openspec new change` 成功之后、写 proposal 之前，change 只是个空目录，所以它适合「把 change 名字记到 issue 上」，不适合检查计划写得好不好，后者应该挂在 `change.apply.before`。`change.apply.completed` 只在任务全部勾完（`all_done`）时触发，实现中途暂停或者被 blocked 都不会触发。`change.archive.completed` 在移动到 `archive/` 之后触发，没同步 spec 也算。继续一个已有的 change 不会重放创建的两个 hook。[4][5] 除了这六个，你还可以写 `custom.` 开头的 hook，比如 `custom.security-review.completed`，内置 skill 不会读它，留给你自己的 skill 或编排脚本用。

新命令 `openspec lifecycle actions` 是只读的，用来看配置有没有写对：

![在示例项目里查看 lifecycle 配置：openspec lifecycle actions 按 hook 列出四个 trigger，标出 auto 或 suggest；加 --at change.archive.completed 会把这条 action 的 instructions 全文打出来；openspec validate --all 多了一项 config/lifecycle 并通过](/assets/openspec-2-3-lifecycle-actions-hands-on/lifecycle-actions-list.webp)

默认输出只列 ID、模式和标题，`--at <hook>` 才会打印 instructions 全文，`--json` 给脚本用。`openspec validate --all` 现在会多出一项 `config/lifecycle`。顺带一提，用 2.3.0 新建项目时生成的 `config.yaml` 模板和 2.2.0 完全一样，里面没有 `lifecycle:` 的注释示例，想用得自己加。

## action 怎么送到 agent 手里

这是我最想弄清楚的一点：skill 是安装时写死的文件，项目自己的 action 是怎么让 agent 看到的？答案是 action 根本不进 skill 文件，它跟着 `openspec instructions` 的 JSON 输出走。官方管这个叫 dynamic delivery。

<figure class="not-prose my-6"><svg viewBox="0 0 760 278" role="img" aria-label="action 怎么送到 agent 手里：跟着 instructions 走，不写进 skill 文件" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-dl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">action 怎么送到 agent 手里：跟着 instructions 走，不写进 skill 文件</text><rect x="12" y="48" width="146" height="92" rx="8" fill="#64748b" fill-opacity="0.14"/><text x="20" y="70" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">openspec/config.yaml</text><text x="20" y="96" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">lifecycle:</text><text x="20" y="118" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">actions + triggers</text><line x1="160" y1="94" x2="174" y2="94" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-dl)"/><rect x="178" y="48" width="212" height="92" rx="8" fill="#3b82f6" fill-opacity="0.14"/><text x="186" y="70" font-size="9.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">openspec instructions apply --json</text><text x="186" y="96" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">CLI 只查表、不执行</text><text x="186" y="118" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">按 hook 挑出 action</text><line x1="392" y1="94" x2="406" y2="94" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-dl)"/><rect x="410" y="48" width="182" height="92" rx="8" fill="#8b5cf6" fill-opacity="0.14"/><text x="418" y="70" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">JSON 里多一个字段</text><text x="418" y="96" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">lifecycle.before / completed</text><text x="418" y="118" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">lifecycle.handling（怎么做）</text><line x1="594" y1="94" x2="608" y2="94" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-dl)"/><rect x="612" y="48" width="136" height="92" rx="8" fill="#10b981" fill-opacity="0.14"/><text x="620" y="70" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">apply-change skill（agent）</text><text x="620" y="96" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">改代码前做 before</text><text x="620" y="118" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">all_done 后做 completed</text><line x1="284" y1="142" x2="284" y2="168" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" stroke-dasharray="3 3" marker-end="url(#ah-dl)"/><rect x="178" y="170" width="414" height="52" rx="8" fill="#ef4444" fill-opacity="0.12"/><text x="188" y="192" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">配置写错：</text><text x="188" y="212" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">返回 lifecycleError，不返回 lifecycle，skill 要求先报错、不改任何文件</text><text x="12" y="248" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">skill 文件里只有通用的处理规则，没有任何项目的 action 内容。改了 config.yaml，下一次操作就生效，不用跑 update。</text><text x="12" y="266" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">2.2.0 的 CLI 不输出这个字段，旧 skill 也不认它，两边都会静默跳过。</text></svg></figure>

具体看三个命令的输出。`openspec instructions create --json` 是 2.3.0 新加的，propose、new、ff、explore 这些会创建 change 的 skill 都改成先调它做项目检查；`instructions apply` 和 `instructions archive` 是原来就有的读取，只是多了一个可选的 `lifecycle` 字段：

![三个 instructions 命令的 JSON：create 返回 lifecycle.before 里的 overlap-check 和一段 handling 文字；apply 在 ready 状态下就返回了 completed 里的 run-tests；archive 同时带 before 的 run-tests 和 completed 的 release-note，handling 里写明 suggest 要先问、等用户回答再继续](/assets/openspec-2-3-lifecycle-actions-hands-on/lifecycle-json-delivery.webp)

`lifecycle` 里有三样东西：`before` 和 `completed` 两个列表，以及一段 `handling` 文字。`handling` 是 CLI 根据实际出现的模式拼出来的，没有 `suggest` 就不写 `suggest` 那句。它对 `suggest` 的要求相当严格：按标题和描述把 action 提出来，然后停下等用户回答，在这之前什么都不做，包括后面的 action 和任何文件修改。对 `auto` 只有一句：直接照做，但 agent 原有的工具权限照样生效。[5]

skill 文件里写的是通用的处理规则。拿 apply skill 来说，2.3.0 加的内容大意是：只从第 3 步那一次 `instructions apply` 读取 action，之后每做完一个任务重读进度时忽略 `lifecycle`；`before` 在改代码前做一次；`completed` 在 `all_done` 时做一次，暂停时不做；看到 `lifecycleError` 就报告并停在改代码之前。我对比了 2.2.0 和 2.3.0 生成的 skill，项目里配不配 `lifecycle:`，skill 文件都一样，`openspec update` 也一直显示 up to date。

这个设计有两个直接后果。好的一面是改了 `config.yaml`，下一次操作就生效，不用重新生成 skill。另一面是它依赖新 CLI 和新 skill 同时在场：2.2.0 的 `instructions apply` 根本不输出这个字段，2.2.0 的 skill 也不知道要找它。我用 2.2.0 的 CLI 对同一个项目跑 `validate --all`，结果是全部通过，`config/lifecycle` 那一项直接不存在，没有任何提示。团队里只要有人没升级，他那边的 action 就会静悄悄地不执行。

## 配置写错了会怎样

我故意改坏了四处：给 action 加一个 `command:` 字段，把 trigger 的 action 名字拼错，把 `mode` 写成 `ask`，再加一个 `on: change.done`。

![写错 lifecycle 配置后的输出：validate --all 列出四条 ERROR（未知字段 command、release-notes 找不到对应 action、mode ask 不支持、change.done 不是已知 hook）；openspec lifecycle actions 打印同样四条并给出修复提示；instructions apply 返回 lifecycle 为 null、lifecycleError 写明 4 个问题；openspec list 照常工作；2.2.0 的 validate --all 全部通过](/assets/openspec-2-3-lifecycle-actions-hands-on/lifecycle-invalid-config.webp)

读配置的代码是故意写成严格模式的，未知字段一律报错。四个错一次全报出来，每条都指到具体位置，比如 `lifecycle.triggers[3].mode`。注释里写得很明白：这个严格的读取器和平时那个宽松的 `config.yaml` 读取器是分开的，所以 `lifecycle:` 写坏了不会影响别的命令。[5] 实测也是这样，`openspec list`、`openspec validate add-shout-flag` 都照常通过，只有和 lifecycle 有关的读取受影响：`instructions apply` 返回 `lifecycleError`，不返回 `lifecycle`。而 skill 收到 `lifecycleError` 时被要求报告问题、停在改文件之前。也就是说，配置写坏的后果是 agent 不肯开工，而不是悄悄跳过 action，我觉得这个取舍是对的。

有两个字段值得单独说。一是没有 `command:`，想跑脚本就把命令写进 `instructions`，由 agent 用自己的工具去跑。二是代码里专门为 `policy` 写了一条报错，说「暂不支持」，看起来以后可能会有比 `auto` 和 `suggest` 更细的策略。

## 在 agent 里跑一遍

CLI 只负责把 action 交出去，真正执行要看 agent 听不听话。我用 OpenCode 2.3.2 的 `opencode run --auto`（非交互）和免费模型 big-pickle，在一个 `greet.py` 小项目里跑了三次，项目里装的是 2.3.0 的 project scope skill，配置就是上面那份。

第一次是实现。change `add-shout-flag` 有两个任务，代码还没写。agent 调用 `openspec instructions apply` 时拿到了 `completed` 里的 `run-tests`，改完 `greet.py` 和测试、两个任务都勾上后，它说了一句「All tasks complete. Running the lifecycle test suite」，跑了 `python3 -m unittest -q`，2 个测试通过。

第二次是归档。`instructions archive` 一次给了 `before` 的 `run-tests`（auto）和 `completed` 的 `release-note`（suggest）。agent 先跑测试，再同步 spec、把 change 移进 `archive/2026-12-07-add-shout-flag/`，最后在总结里写：这是一个 suggest action，我没有执行，需要的话说一声。`CHANGES.draft.md` 确实没有生成。

![OpenCode 两次运行的节选：apply-change 读到 lifecycle.completed 里的 run-tests，改完 greet.py 和 test_greet.py 后跑测试，2 个测试通过；archive-change 读取 instructions archive 后先跑测试，归档完成后把 release-note 作为 suggest action 提出来，没有执行](/assets/openspec-2-3-lifecycle-actions-hands-on/agent-apply-archive.webp)

第三次是创建。我先手动建了一个只有 proposal 的 change `add-env-default`，内容是「没有参数时从 `GREET_NAME` 环境变量读名字」，然后让 agent 用 `/openspec-propose` 提一个几乎一样的需求。`overlap-check` 是 auto，agent 调完 `instructions create` 就跑了 `openspec list --json`，指出 `add-env-default` 是同一件事，问我是继续那个 change 还是新建一个，一个文件都没写。auto 不等于不问：action 的 instructions 里写了「像是重复就问」，agent 就会问。

![OpenCode 运行节选：/openspec-propose 先调用 instructions create，执行 overlap-check 后发现已有的 add-env-default 是同一项工作，列出继续或新建两个选项等待回答；/openspec 收到先 verify 再 archive 的请求，因为 verify skill 没装而在第一步停下，给出 openspec config profile 和 openspec update 的安装方法](/assets/openspec-2-3-lifecycle-actions-hands-on/agent-propose-router.webp)

三次运行里，四个 trigger 都在该出现的时候出现了，`suggest` 也真的没有自作主张。有一处要提醒：归档时 archive skill 本来要问「现在同步 spec 吗」，但非交互模式下提问被工具取消，agent 按推荐选项继续了。这不是 lifecycle 的问题，但说明在 `--auto` 这类无人值守的运行里，凡是靠「先问用户」来刹车的地方，包括 `suggest`，都只能指望模型自觉。这一次 big-pickle 守住了，换一个模型未必。

## /openspec 缺 skill 时会停下（#2328）

上一期测过，2.2.0 的 router 在需要的 skill 没装时会读 `references/without-skills.md`，让 agent 改用 CLI 把这一步做完。2.3.0 把这条退路删了：router 的规则改成「需要的 skill 不可用时，停在这一步，告诉用户用 `openspec config profile` 加上它再跑 `openspec update`；除非用户明确要求，不要换别的工作流顶替」。多步请求按顺序执行，遇到第一个缺失的 skill 就停，前面做完的保留。[2] `openspec update` 时 `without-skills.md` 也会被删掉。

我在 core profile（没有 verify）的项目里让 `/openspec` 先 verify 再 archive，agent 加载 router 后在第一步就停了，说 verify 没装、给出安装命令，同时指出这个 change 只有 proposal、本来也不该归档，没有改任何文件。见上图后半段。和 2.2.0 相比，行为变得更保守、更好预测。代价是这次运行花了 80 多秒，agent 为了确认 verify 到底有没有，翻了 `openspec config profile`、CLI 帮助，甚至去 `node_modules` 里读 OpenSpec 自己的源码。

## 升级：项目里只改 skill，全局 skill 不再被顺手改（#2332）

先看项目安装。2.2.0 用 `--scope project` 初始化、工具选 Claude Code、Codex、OpenCode，提交后换 2.3.0 跑 `update`：

![2.2.0 项目升级到 2.3.0：dry-run 列出 10 项，7 个 SKILL.md 和 answers.md 更新、references/without-skills.md 删除、新增 ~/.config/openspec/config.json；git diff --stat 显示 9 个文件 82 行增加 70 行删除](/assets/openspec-2-3-lifecycle-actions-hands-on/upgrade-project-2-3-0.webp)

git 里是 8 个修改、1 个删除，没有新文件，`openspec/config.yaml` 原封不动。sync-specs 只改了一个 store 说明里的命令列表；update-change 除此之外改了一句，把「建议用 `openspec archive` 归档」换成「检查完成的工作，然后让用户发起归档」，这就是 #2326 修的回归：CLI 归档有时会拒绝 archive skill 能处理的 spec 改动。[2]

再看 #2332。2.2.0 的 `update` 有个副作用：只要这台机器装过全局 skill，在任何项目里跑 `update`，除了更新项目自己的 skill，还会把 `~/.agents/skills` 也刷新一遍。CHANGELOG 对 2.3.0 的说法是「在自带 skill 的项目里运行时不再改全局 skill」。[2]

<figure class="not-prose my-6"><svg viewBox="0 0 760 206" role="img" aria-label="在哪儿跑 openspec update，会动到哪些 skill" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-up" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">在哪儿跑 openspec update，会动到哪些 skill</text><text x="22" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">你在哪儿跑</text><text x="372" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">2.2.0</text><text x="560" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">2.3.0</text><rect x="12" y="66" width="736" height="48" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="95" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">项目自带 skill 的仓库（.agents/skills/ 或 skillsScope: project）</text><rect x="366" y="74" width="180" height="32" rx="5" fill="#ef4444" fill-opacity="0.2"/><text x="374" y="95" font-size="10.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">项目 + 本机全局都刷新</text><rect x="554" y="74" width="188" height="32" rx="5" fill="#10b981" fill-opacity="0.2"/><text x="562" y="95" font-size="10" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">只刷新项目；全局旧了就提示一句</text><rect x="12" y="122" width="736" height="48" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="151" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">项目外，或 skill 装在全局的仓库</text><rect x="366" y="130" width="180" height="32" rx="5" fill="#64748b" fill-opacity="0.2"/><text x="374" y="151" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">刷新本机全局</text><rect x="554" y="130" width="188" height="32" rx="5" fill="#64748b" fill-opacity="0.2"/><text x="562" y="151" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">刷新本机全局（不变）</text><text x="12" y="194" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">实测：2.3.0 在项目里跑 update（含 --force），~/.agents/skills 哈希和 .skill-lock.json 的 ref 都不变；换到项目外再跑才升到 v2.3.0。</text></svg></figure>

我准备了一台既有全局 skill（2.2.0）又有一个 project scope 仓库的机器，用一个小脚本把 `~/.agents/skills` 下所有文件的 sha256 合成一个值，再数一下 `.skill-lock.json` 里的 `ref`。先往全局的 explore skill 末尾加一行，在项目里跑 2.2.0 的 `update`：项目显示 up to date，但最后一行是「Updated the 7 skills for this machine」，哈希回到原值，加的那行没了。换成 2.3.0 在同一个项目里跑 `update`，项目 skill 升到 v2.3.0，全局哈希不变、`ref` 还是 v2.2.0，结尾多一句「Global skills are out of date. Run openspec update outside this project to update them.」。加上 `--force` 也一样不碰全局。最后到项目外的空目录跑 `update`，全局才升到 v2.3.0。

![#2332 前后对比：2.2.0 在项目里 update 会把改过的全局 skill 恢复原样；2.3.0 在项目里 update（含 --force）后全局哈希和 v2.2.0 的 ref 都不变，只提示全局已过期；到项目外跑 update 才把全局升到 v2.3.0](/assets/openspec-2-3-lifecycle-actions-hands-on/update-keeps-global-skills.webp)

判断「项目自带 skill」的条件有三个，满足任意一个就只更新项目：仓库里有 OpenSpec 生成的 skill，`config.yaml` 写了 `skillsScope: project`，或者 skill 还放在某个工具的旧目录里（比如 `.kimi`、`.windsurf`）。[6] 对两种安装方式混用的人，升级步骤因此多了一步：项目里跑一次，再到项目外跑一次。

## 社区反馈，以及接下来

发版后到 12 月 6 日，OpenSpec 仓库里没有关于 lifecycle actions 的 bug 报告。新开的 bug 只有两个：#2337 说 `cross-spawn` 被锁在有漏洞的版本，已经随 2.3.0 修掉；#2347 说 `validate --strict` 会放过 `.openspec.yaml` 不是合法 YAML 的 change，和新功能无关。[7] main 上 2.3.0 之后只多了一个文档提交（#2308，lifecycle actions 的使用指南），没有未发版的代码。npm 的 dist-tags 是 `latest: 2.3.0`。

更值得关注的是维护者 12 月 3 日前后开的几份方向性 issue。#2348 写明「这是我们要走的方向」：以后的默认流程不再强制写 delta spec，也不再在最后单独合并 spec，改成直接编辑 spec。[8] #2341 说 13 个 SKILL.md 加起来约 29000 个英文单词，explore 一个就超过 3300 词，打算逐个精简。[9] 结合 2.3.0 把 CLI 归档的 spec 合并标为维护模式来看，OpenSpec 正在把越来越多的判断交给 skill 和 agent，CLI 退回到查询和校验的位置。lifecycle actions 也是同一个思路：CLI 只决定「这个时候该做哪些事」，怎么做全交给 agent。

## 没测到的

- 在 Claude Code、Codex 里实际触发 action（这台机器没有登录这两个工具）；Linear、GitHub issue 这类需要集成的 action。
- 交互会话里 `suggest` 被接受或拒绝之后的流程。三次 agent 运行都是非交互的，只验证了「提出来、不执行」。
- `change.create.completed`、`change.apply.before` 和 `custom.` hook 在 agent 里的实际表现；bulk-archive、ff、new、explore 创建 change 时对 action 的处理；Stores 里的 lifecycle 配置。
- onboarding 改用标准 archive 流程（#2328 的一部分），core profile 不含 onboard。
- Windows 上的 `cross-spawn` 修复、Homebrew、Nix 和独立二进制安装；big-pickle 以外的模型。

## 参考来源

1. OpenSpec v2.3.0 release notes：<https://github.com/Fission-AI/OpenSpec/releases/tag/v2.3.0>
2. OpenSpec CHANGELOG，2.3.0：<https://github.com/Fission-AI/OpenSpec/blob/main/CHANGELOG.md>
3. PR [#2305](https://github.com/Fission-AI/OpenSpec/pull/2305)、[#2306](https://github.com/Fission-AI/OpenSpec/pull/2306)、[#2307](https://github.com/Fission-AI/OpenSpec/pull/2307)、[#2333](https://github.com/Fission-AI/OpenSpec/pull/2333)：lifecycle actions
4. OpenSpec 文档，Lifecycle actions：<https://openspec.dev/docs/lifecycle-actions>（源文件 PR [#2308](https://github.com/Fission-AI/OpenSpec/pull/2308)）
5. OpenSpec 源码 `src/core/lifecycle.ts`（v2.3.0）：<https://github.com/Fission-AI/OpenSpec/blob/v2.3.0/src/core/lifecycle.ts>
6. PR [#2332](https://github.com/Fission-AI/OpenSpec/pull/2332)：fix(update): prevent project-local updates from changing global skills
7. Issue [#2337](https://github.com/Fission-AI/OpenSpec/issues/2337)：cross-spawn package is locked to a vulnerable version；Issue [#2347](https://github.com/Fission-AI/OpenSpec/issues/2347)：validate --strict passes a change whose .openspec.yaml is not valid YAML
8. Issue [#2348](https://github.com/Fission-AI/OpenSpec/issues/2348)：Direction: Make direct spec editing the default and move beyond delta specs
9. Issue [#2341](https://github.com/Fission-AI/OpenSpec/issues/2341)：Simplify OpenSpec skills, one at a time
