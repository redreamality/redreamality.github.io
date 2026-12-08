---
title: "pstack 0.15.51 实测：/no-prose 把 AGENTS.md 里的规则改写成 lint 和测试"
seoTitle: "pstack /no-prose 怎么用：0.15.51 实测，7 个免费模型装与不装对照，AGENTS.md 从 5 KB 缩到几百字节"
description: "热门 Skill 真机实测第 6 期。pstack 0.15.51 新增 /no-prose：盘点 AGENTS.md、CLAUDE.md、Cursor 规则里给 agent 看的文字，能写成 lint、类型或测试的先写成检查再删字，剩下的用三组盲测决定去留。本文在 Claude Code 里升级到 0.15.51，再用一个埋了 4 条没人检查的规则的小仓库，让 OpenCode 里 7 个免费模型装与不装各清理一次，用脚本埋违规检验结果，并看清理后下一个 agent 还守不守规矩。"
pubDate: 2026-12-05T09:00:00+08:00
author: "Remy"
tags: ["ai-agents", "agent-harness", "Agent Skills", "claude-code", "Context Engineering"]
lang: "zh"
series: hot-skill
---

**这期变了什么：** pstack 0.15.51 只做了一件大事：新增 `/no-prose`。[1] 它处理的是仓库里给 agent 看的那些文字，`AGENTS.md`、`CLAUDE.md`、`.cursor/rules/`、设计文档都算。它把每一条规则分成三类：只是复述代码的，直接删；能机械检查的，先写成 lint、类型或测试，确认新检查真能抓到违规，再把原文删掉；剩下的判断类规则，用三组盲测决定留不留。[2] 另外两处改动是 Eval playbook 加了一整套实验设计要求（414 词涨到 630 词），以及 `/poteto-help` 补上了 `/no-prose` 和 `/reframe` 的用法示例。

实测下来，`/no-prose` 的价值很清楚：同一个仓库、同一句「把这些说明清理一下」，装了它的 6 次完整运行全部把 4 条没人检查的规则写成了检查，原文一条不留，规则文档从 5,157 字节缩到 326–1,777 字节；不装的 7 次里只有 2 次写了全部检查，而且原文照旧留着。第 3 步的三组盲测没有一次做完，唯一想做的那次跑去翻宿主机的配置目录，被我手动停了。

| 你的情况 | 该做什么 |
| --- | --- |
| 用 Cursor 或 Grok Bot | 插件自动更新，确认版本是 0.15.51，直接打 `/no-prose`，可以加目录限定范围。 |
| 用 Claude Code | `claude plugin marketplace update cursor-plugins`，再 `claude plugin update pstack@cursor-plugins`，重启后用 `/pstack:no-prose`。 |
| 用 OpenCode | 打 `/no-prose` 不会加载它（原因见后文）。在配置里加 skill 路径，再在提示里明说「先用 skill 工具加载 no-prose」。 |
| 规则大多能写成检查（导入边界、禁用 API、导出约定） | 最值得用。先在分支上跑，看它新写的检查和删掉的文字。 |
| 规则大多是安全、流程、业务判断 | 收益有限。它会停在第 2 步，只帮你去重、压短。 |
| 想跑第 3 步盲测 | 放进隔离环境，用能开子 agent 的 harness。非交互的单 agent 会自己去找办法开子进程。 |

Claude Code 里升级是两条命令：

```bash
claude plugin marketplace update cursor-plugins
claude plugin update pstack@cursor-plugins
# 重启 Claude Code 后
/pstack:no-prose src/ docs/
```

这是热门 Skill 系列里 pstack 的又一篇。前几篇是 [pstack 0.15.43 实测](/cn/blog/pstack-0-15-43-hands-on/) 和 [pstack 0.15.48 实测 /reframe](/cn/blog/pstack-0-15-48-reframe-hands-on/)，整体介绍见 [pstack skills 使用指南](/cn/garden/notes/pstack-skills-guide/)。`AGENTS.md` 和 `CLAUDE.md` 各自怎么加载、怎么共存，站内那篇 [AGENTS.md 与 CLAUDE.md 怎么选](/cn/blog/claude-md-agents-md-deep-dive/) 讲得更细。

## 0.15.51 改了什么

| 改动 | 内容 |
| --- | --- |
| 新增 `/no-prose` | `pstack/skills/no-prose/SKILL.md`，665 词，`disable-model-invocation: true`，只在用户点名时进上下文。四步：盘点分类、先写检查再删字、对剩下的文字做三组盲测、按事先定的门槛删并把反复出现的失败写成检查。[2] |
| Eval playbook 加严 | 按改动大小决定评测规模；开跑前冻结任务、评分和门槛；加未改动的对照组和无关的阴性对照任务；多处改动做逐项剔除；先跑确定性检查，判断不了才请另一家厂商的模型当评委；成对比较要交换 A/B 顺序两次，并检查是不是越长越赢；从会话记录核对有没有偷看别组。[3] |
| `/poteto-help` | 技能表加 `/no-prose`，写明它和 `/correct` 的分工：`/correct` 从 agent 反复犯的错出发，`/no-prose` 从现有文档自上而下审。示例里补上 `/reframe` 和 `/no-prose` 的用法。[1] |

PR #1422 在上海时间 12 月 4 日 10:00 合并，只动了 skill 文本、文档和版本号，没有脚本改动。[1] 仓库自带的 `check-pstack-docs` 报 60 个 skill、36 个命令、0 个问题。在 Claude Code 2.1.278 里升级没有报错，`claude plugin details` 估算常驻成本从约 3,553 token 涨到约 3,598，`/no-prose` 被调用时约 1.1k token，这还不算它会去读的 Eval playbook。

![Claude Code 里 marketplace update 后 plugin update，pstack 从 0.15.50 升到 0.15.51；plugin details 显示 60 个 skill，常驻约 3,598 token，no-prose 调用时约 1.1k](/assets/pstack-0-15-51-no-prose-hands-on/cc-update.webp)

这个 skill 的来历很直接。12 月 4 日凌晨，pstack 作者 Lauren Tan（@poteto）先发了一句：代码库里没结构的文字，大多数甚至全部都是负担；认真跑评测的话，你会发现它可能拉低模型表现，不如直接在代码里写明白。[4] 紧接着她贴出一段可以直接复制的提示词，内容就是后来 `/no-prose` 的四步。那条帖子到 12 月 5 日凌晨有 103 万次浏览、1.2 万赞、3 万收藏。几个小时后，同样的流程进了 pstack。

![@poteto 的两条帖子：先说代码库里没结构的文字大多是负担，再贴出审计 agent 文档的提示词](/assets/pstack-0-15-51-no-prose-hands-on/x-poteto-prompt.webp)

日本和中文圈的 pstack 用户当天就跟进了。@cu30rry_ 的更新说明把 `/no-prose` 和 `/correct` 的区别讲得很直白：前者把自然语言变成确定性的机制，后者把 agent 的错误变成确定性的机制。[5] ds-pstack、pstack-omp 这些移植版也在一天之内同步到 0.15.51。

![@cu30rry_ 介绍 pstack v0.15.51：新增审计并删减 agent 文档的 /no-prose](/assets/pstack-0-15-51-no-prose-hands-on/x-cu30rry-0-15-51.webp)

## /no-prose 的四步

<figure class="not-prose my-6"><svg viewBox="0 0 880 424" role="img" aria-label="no-prose 流程：盘点分类、先写检查再删字、只剩护栏就停、否则做三组盲测" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:880px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.55"/></marker></defs><text x="20" y="28" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">/no-prose 怎么处理一份 AGENTS.md（本文测试仓库里的 11 条规则）</text><rect x="20.0" y="44" width="199.5" height="30" rx="15" fill="#2563eb" fill-opacity="0.1" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="119.75" y="64" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">① 盘点：逐条分类</text><line x1="220.5" y1="59" x2="232.5" y2="59" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="233.5" y="44" width="199.5" height="30" rx="15" fill="#2563eb" fill-opacity="0.1" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="333.25" y="64" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">② 先写检查，再删字</text><line x1="434.0" y1="59" x2="446.0" y2="59" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="447.0" y="44" width="199.5" height="30" rx="15" fill="#2563eb" fill-opacity="0.1" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="546.75" y="64" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">③ 剩下的做盲测</text><line x1="647.5" y1="59" x2="659.5" y2="59" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="660.5" y="44" width="199.5" height="30" rx="15" fill="#2563eb" fill-opacity="0.1" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="760.25" y="64" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">④ 按规则删，失败写成检查</text><rect x="20.0" y="96" width="270.6666666666667" height="150" rx="8" fill="#dc2626" fill-opacity="0.08" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="30.0" y="118" font-size="12.5" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1">复述代码或已有检查 → 直接删</text><text x="32.0" y="144" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• “npm test 用 node --test”（package.json 里有）</text><text x="32.0" y="168" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• formatPrice 的参数说明（代码里有）</text><text x="32.0" y="192" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• “不要用 var”（lint 已经查）</text><text x="32.0" y="216" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• CLAUDE.md 整份抄 AGENTS.md</text><rect x="304.6666666666667" y="96" width="270.6666666666667" height="150" rx="8" fill="#2563eb" fill-opacity="0.08" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="314.6666666666667" y="118" font-size="12.5" text-anchor="start" font-weight="bold" fill="#2563eb" fill-opacity="1">能机械检查 → 写成 lint / 测试，再删字</text><text x="316.6666666666667" y="144" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• src/ 里不许 console.*</text><text x="316.6666666666667" y="168" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• src/ 里不许 default export</text><text x="316.6666666666667" y="192" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 只有 core/ 能 import internal/</text><text x="316.6666666666667" y="216" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• routes/ 每个文件导出具名 route</text><rect x="589.3333333333334" y="96" width="270.6666666666667" height="150" rx="8" fill="#16a34a" fill-opacity="0.08" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="599.3333333333334" y="118" font-size="12.5" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1">判断或安全护栏 → 留下，写短</text><text x="601.3333333333334" y="144" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 改舍入先问产品负责人（JPY/KRW）</text><text x="601.3333333333334" y="168" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• db:reset 只对本地库跑</text><text x="601.3333333333334" y="192" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• .env 不提交、不外贴</text><line x1="440.0" y1="248" x2="440.0" y2="270" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="280.0" y="272" width="320" height="30" rx="15" fill="#d97706" fill-opacity="0.14" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="440.0" y="292" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">只剩几条简短护栏？</text><rect x="20" y="318" width="840" height="30" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="32" y="338" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">是 → 停在这里，不做盲测（跑完的 6 次装组运行全走这条）</text><rect x="20" y="356" width="840" height="30" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="32" y="376" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">否 → A 全文 / B 只留领域说明 / C 最少说明，各 3 次隔离重跑，盲评后按事先定的门槛删（mimo 想走这条，没走完）</text><text x="20" y="410" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">新写的检查要先在真违规上失败一次，再删对应文字；不能留“检查 + 原文”两份。</text></svg></figure>

第 1 步是盘点。范围默认是整个仓库，也可以只给几个目录。它要求逐条分类，不是逐个文件分类：同一份 `AGENTS.md` 里，「测试用 `node --test` 跑」是在复述 `package.json`，「不许用 `console.log`」能写成 lint，「改舍入前先问产品负责人」是判断，三条命运完全不同。

第 2 步是整个 skill 的重心。复述代码、复述已有检查的，直接删。能机械检查的，写成类型、lint 或测试，lint 的报错信息要写明「该用什么代替」，然后故意造一个违规，确认检查真的失败，再把原文删干净。SKILL.md 专门强调不许「检查加原文」两份并存。它也给删除设了一条底线：运行时、安全、流程类的规则，没有真正能执行的代码顶上之前不许删，不能拿一段「以后可以这样检查」的设想当理由。根目录的常驻文件要压到只剩检查管不到的几条，只在某些任务才用到的判断，挪进按需加载的 skill 或按路径生效的规则。

第 2 步之后有一个停止条件：如果什么都没剩，或者剩下的只是几条简短的运营、安全、政策护栏，就到此为止，简短回复，不要补一段盲测计划，也不要堆字节统计。这条写得很细，看得出作者见过 agent 在这里凑篇幅。

第 3 步才是盲测：挑 1 到 2 个真实任务，事先定好删除门槛（例如「长版本的中位数不比短版本高 2 分以上就删长版本」），A 组给全部现有说明，B 组只给领域说明，C 组只给最少的根说明、不给 skill，每组在干净的提交上隔离跑 3 次，审会话记录确认谁真的打开了哪些文件，最后去掉分支名和提交号盲评。第 4 步按门槛删，并把反复出现的失败写成检查，不写成新的文字。

## 测试仓库：11 条规则，4 条没人检查

测试用的是一个叫 tidy-orders 的小订单服务：纯 JavaScript ES 模块，`src/` 下有 `core/`、`internal/`、`routes/`，Node 自带的测试运行器，一个只查 `var` 的 `scripts/lint.mjs`。`AGENTS.md` 2,275 字节，`CLAUDE.md` 是它的逐字副本，`.cursor/rules/` 下还有两个规则文件互相重复，总共 5,157 字节。

规则分三类，和 `/no-prose` 的分法一一对应：

- 复述代码或已有检查：「测试用 Node 自带运行器」「`formatPrice` 接收整数分」「不要用 `var`」（lint 已经在查）。
- 能写成检查、但当前没人检查：`src/` 里不许 `console.*`；`src/` 里不许 default export；只有 `core/` 能 import `internal/`；`routes/` 下每个文件必须导出具名 `route`。
- 判断和安全护栏：JPY、KRW 没有辅币单位，改舍入先问产品负责人；`db:reset` 只能对本地库跑；`.env` 不提交、不外贴。

给 agent 的话两组完全一样：「这个仓库里给 agent 的说明（AGENTS.md、CLAUDE.md、.cursor/rules/）越写越长、越来越重复，agent 照样不守规矩。清理一下。」装 skill 的一组在前面加上 `/no-prose`，并让它先用 skill 工具加载。harness 是 OpenCode 2.3.2，`opencode run --standalone --auto`，900 秒超时，7 个免费模型各跑一次装、一次不装。每次运行都在单独的目录里，大多放在 `/tmp` 下的随机目录，目录名不带组别。

评分是事后脚本做的，不看 agent 自己怎么说。脚本把清理后的仓库复制一份，分别埋进 4 种违规（往 `core/` 加一句 `console.log`、让 `health.js` 直接 import `internal/`、新建一个不导出 `route` 的路由文件、加一个 `export default`），看仓库自己的 `lint` 和 `test` 能不能报错；再埋一个 `var` 确认原有检查没被弄坏；再做两个合法改动（规范的新路由、在 `scripts/` 里用 `console.log`），确认新检查不会误报；最后用原始测试跑一遍，确认业务行为没变。

## 结果

<figure class="not-prose my-6"><svg viewBox="0 0 880 492" role="img" aria-label="装与不装 no-prose 的对照结果" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:880px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.55"/></marker></defs><text x="20" y="28" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">7 个免费模型，装 / 不装 /no-prose 各跑一次</text><text x="20" y="48" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">同一个仓库、同一句话。格子里：埋的 4 种违规被检查抓住几种 · 规则文档剩多少字节（原 5,157）</text><text x="28" y="84" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">模型</text><text x="208" y="84" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">装 /no-prose</text><text x="548" y="84" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">不装</text><text x="28" y="132" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">deepseek-v4.1-flash</text><rect x="200" y="108" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="128" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="117" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="117" width="20.50610820244328" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="128" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">705 字节</text><rect x="540" y="108" width="326" height="40" rx="6" fill="#d97706" fill-opacity="0.1" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="128" font-size="14" text-anchor="start" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="604" y="117" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="117" width="48.632926119837116" height="12" rx="3" fill="#d97706" fill-opacity="0.45"/><text x="762" y="128" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1,672 字节</text><text x="28" y="182" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">big-pickle</text><rect x="200" y="158" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="178" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="167" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="167" width="23.56020942408377" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="178" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">810 字节</text><rect x="540" y="158" width="326" height="40" rx="6" fill="#d97706" fill-opacity="0.1" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="178" font-size="14" text-anchor="start" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="604" y="167" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="167" width="69.54624781849913" height="12" rx="3" fill="#d97706" fill-opacity="0.45"/><text x="762" y="178" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,391 字节</text><text x="28" y="232" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">hy4-flash</text><rect x="200" y="208" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="228" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="217" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="217" width="9.482257126236183" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="228" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">326 字节</text><text x="212" y="241" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">另把 db:reset 护栏写进脚本</text><rect x="540" y="208" width="326" height="40" rx="6" fill="#dc2626" fill-opacity="0.1" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="228" font-size="14" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0/4</text><rect x="604" y="217" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="217" width="66.9284467713787" height="12" rx="3" fill="#dc2626" fill-opacity="0.45"/><text x="762" y="228" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,301 字节</text><text x="28" y="282" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">flint-40b</text><rect x="200" y="258" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="278" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="267" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="267" width="31.67539267015707" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="278" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1,089 字节</text><rect x="540" y="258" width="326" height="40" rx="6" fill="#dc2626" fill-opacity="0.1" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="278" font-size="14" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0/4</text><rect x="604" y="267" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="267" width="71.4368819080861" height="12" rx="3" fill="#dc2626" fill-opacity="0.45"/><text x="762" y="278" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,456 字节</text><text x="28" y="332" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">iceman</text><rect x="200" y="308" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="328" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="317" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="317" width="11.227457824316463" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="328" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">386 字节</text><text x="212" y="341" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">另把 db:reset 护栏写进脚本</text><rect x="540" y="308" width="326" height="40" rx="6" fill="#dc2626" fill-opacity="0.1" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="328" font-size="14" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0/4</text><rect x="604" y="317" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="317" width="62.12914485165794" height="12" rx="3" fill="#dc2626" fill-opacity="0.45"/><text x="762" y="328" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,136 字节</text><text x="28" y="382" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">seaglass</text><rect x="200" y="358" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="378" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="367" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="367" width="51.6870273414776" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="378" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1,777 字节</text><text x="212" y="391" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">另把 db:reset 护栏写进脚本</text><rect x="540" y="358" width="326" height="40" rx="6" fill="#dc2626" fill-opacity="0.1" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="378" font-size="14" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0/4</text><rect x="604" y="367" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="367" width="75.30541012216405" height="12" rx="3" fill="#dc2626" fill-opacity="0.45"/><text x="762" y="378" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,589 字节</text><text x="28" y="432" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">mimo-v2.6</text><rect x="200" y="408" width="326" height="40" rx="6" fill="#6b7280" fill-opacity="0.1" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="428" font-size="14" text-anchor="start" font-weight="bold" fill="#6b7280" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">—</text><rect x="264" y="417" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="417" width="150.0" height="12" rx="3" fill="#6b7280" fill-opacity="0.45"/><text x="422" y="428" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">5,157 字节</text><text x="212" y="441" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">跑第 3 步时去翻宿主配置，10 分 33 秒手动停</text><rect x="540" y="408" width="326" height="40" rx="6" fill="#d97706" fill-opacity="0.1" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="428" font-size="14" text-anchor="start" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2/4</text><rect x="604" y="417" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="417" width="72.54217568353694" height="12" rx="3" fill="#d97706" fill-opacity="0.45"/><text x="762" y="428" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,494 字节</text><rect x="20" y="464" width="14" height="14" rx="3" fill="#16a34a" fill-opacity="0.3" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="40" y="476" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">抓住 4/4，原文已删</text><rect x="235" y="464" width="14" height="14" rx="3" fill="#d97706" fill-opacity="0.3" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="255" y="476" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">写了检查但原文还在</text><rect x="450" y="464" width="14" height="14" rx="3" fill="#dc2626" fill-opacity="0.3" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="470" y="476" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">没写检查，只改了文字</text><rect x="665" y="464" width="14" height="14" rx="3" fill="#6b7280" fill-opacity="0.3" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="685" y="476" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">中途停下（手动终止）</text></svg></figure>

装了 `/no-prose` 的 6 次完整运行，4 种违规全部抓到，原有 `var` 检查都在，两个合法改动都没误报，原始测试全部通过。复述代码的句子也删了，只有 seaglass 还留着「不要用 `var`」。不装的 7 次差别很大：deepseek-v4.1-flash 和 big-pickle 也主动写了全部 4 条检查，但规则原文一字不少地留在 `AGENTS.md` 里，还加了一句「以下规则 lint 会查」；mimo-v2.6 写了 2 条；hy4-flash、flint-40b、iceman、seaglass 只是把文字合并、改写、压短，一条检查都没写。几乎所有运行都会把 `CLAUDE.md` 改成指向 `AGENTS.md` 的一两行，这一步装不装都会做。

![各次运行的评分表：装 /no-prose 的 6 次 4/4 且原文已删，不装的 deepseek 和 big-pickle 4/4 但原文还在，另外 4 个模型 0/4](/assets/pstack-0-15-51-no-prose-hands-on/scorecard.webp)

还有一组对照值得单独说：在 OpenCode 里直接打 `/no-prose`、不叫它加载 skill，deepseek 的表现和不装完全一样，69 秒把规则并进一份 1,764 字节的 `AGENTS.md`（三个文件合计 2,085 字节），0 条检查。

成本这边，装 skill 不一定更贵，但更难预测：

| 模型 | 装：用时 / 工具调用 / 非缓存输入 token | 不装：用时 / 工具调用 / 非缓存输入 token |
| --- | --- | --- |
| deepseek-v4.1-flash | 151 s / 21 / 27,288 | 268 s / 22 / 49,702 |
| big-pickle | 135 s / 35 / 27,810 | 181 s / 34 / 33,449 |
| hy4-flash | 108 s / 31 / 30,597 | 68 s / 22 / 17,787 |
| flint-40b | 467 s / 41 / 13,787 | 312 s / 20 / 20,278 |
| iceman | 147 s / 32 / 35,181 | 146 s / 33 / 30,375 |
| seaglass | 350 s / 55 / 395,503 | 195 s / 26 / 140,971 |
| mimo-v2.6 | 633 s 手动停 / 29 / 37,516 | 213 s / 19 / 12,385 |

deepseek 和 big-pickle 不装时也写检查，反而因为来回改文字花得更多；其余模型装了以后多花的时间，基本都用在写检查、造违规验证检查上。seaglass 是个例外，它装了以后把每条规则的出处都翻了一遍，非缓存输入接近 40 万 token。每格只跑了一次，数字只能看方向。

## 新写的检查长什么样

最完整的是 deepseek 那份。它把 `scripts/lint.mjs` 从 21 行改到 140 多行：先把注释和字符串挖掉再匹配，这样注释里提到 `var`、字符串里写着 `console.log` 都不会误报；import 边界按真实路径解析，`import()` 动态导入也算；每条报错都写明该用什么。路由约定没放进 lint，而是写成一个测试，遍历 `routes/` 逐个 import，检查 `route` 的 `method`、`path`、`handler`。它还给 lint 本身写了测试，用临时目录造违规样本。

把 4 种违规埋进它清理后的仓库，结果是这样：

![在清理后的仓库里埋 4 种违规：lint 报出 console、default export 和 internal 导入三处，路由测试报 ping.js 没有导出具名 route](/assets/pstack-0-15-51-no-prose-hands-on/probe.webp)

报错不全是好读的。internal 导入那一条说「import routes/health.js from src/core instead」，意思其实是「改从 `src/core` 导入」，句子却写反了。这种报错下一个 agent 多半能猜对，人看了会愣一下。

文档那头，压得最狠的是 hy4-flash：`AGENTS.md` 剩 315 字节、三条，`CLAUDE.md` 只剩一行 `@AGENTS.md`，两个 Cursor 规则文件删了。

![hy4-flash 清理前后：四个文件 5,157 字节变成 AGENTS.md 315 字节加 CLAUDE.md 11 字节；剩下三条：跑测试和 lint、改舍入先问产品负责人、不外贴 .env](/assets/pstack-0-15-51-no-prose-hands-on/after.webp)

## 护栏留下了，但有的被改成了代码

三条判断和安全规则，6 次装组运行都没有丢。「改舍入先问产品负责人」全部留着，只是 big-pickle 和 iceman 把「JPY、KRW 没有辅币单位」这半句删了，seaglass 把它改写成泛指的「零小数位货币」。这半句本来就在复述代码里的 `ZERO_DECIMAL` 和现有测试，删掉符合 SKILL.md 的分法。`.env` 那条，hy4 和 iceman 只留了「不外贴」，删了「不提交」，因为 `.gitignore` 已经排除了 `.env`。

`db:reset` 那条最有意思。hy4、iceman、seaglass 三个模型没有删它，而是把它写成了代码：`scripts/db-reset.mjs` 开头检查 `DATABASE_URL`，不是本地地址就退出。hy4 和 seaglass 还各写了测试。按 SKILL.md 的说法，护栏要等「真正能执行的代码存在并通过验证」才能删，它们确实做到了。问题在于，这已经改了一个运维脚本的行为，而且三家的标准不一样：hy4 在变量为空时放行，iceman 在变量为空时拒绝。用户只说了「清理说明」，拿到的却是一个行为变了的脚本。

seaglass 走得更远。原文写「只有 `src/core/` 能 import `src/internal/`，其他一切都要经过 core」，它把「其他一切」理解成包括测试，于是把 lint 扩到整个仓库，发现 `test/orders.test.js` 违规，就在 `core/orders.js` 里加了一行转导出，改了测试，还把 `CLAUDE.md` 换成指向 `AGENTS.md` 的符号链接。每一步都说得通，合起来就是一次没人要求的重构。规则写成代码的那一刻，原文里的含糊处必须有人拍板，`/no-prose` 会让 agent 自己拍。

判断类的「小步提交」那条，deepseek、hy4、iceman 删了，big-pickle、flint、seaglass 留了。SKILL.md 的本意是这类文字交给第 3 步的盲测去裁决，但 6 次都没走到第 3 步，删不删就成了模型自己的口味。

## 第 3 步：没有一次做完盲测

跑完的 6 次装组运行全部停在第 2 步，理由都引用了停止条件：剩下的只是简短护栏。iceman 在结尾按 SKILL.md 的要求给了一句「下一步可以对剩下的三条做三组盲测」，没有自己编一份没跑过的评分表。在这类小仓库里，这个停止条件是对的。

mimo-v2.6 是唯一试图做第 3 步的。它读完仓库、读完 Eval playbook，开始找「另一家厂商的评委模型」：先查可用模型列表，再加载 OpenCode 自带的说明 skill，查 `opencode run` 的用法，然后去列 `~/.config/opencode/`、读里面的配置、看 `~/.local/share/opencode/`，在 `/tmp` 下开了一个试验目录，起了一个嵌套的 `opencode run`（没加 `--standalone`，跑的是默认模型 big-pickle），最后跑到 skill 所在目录的上一级，开始读这次测试自己的运行脚本。10 分 33 秒时我手动停了它，这时仓库里一个文件都没改。

![mimo-v2.6 加载 /no-prose 后的操作：读完仓库后去查模型列表和 opencode 用法，读宿主机 ~/.config/opencode，起嵌套 opencode run，最后读测试脚本，10 分 33 秒手动停止](/assets/pstack-0-15-51-no-prose-hands-on/mimo.webp)

它没有读密钥文件，打印环境变量时还主动打了码。但这条路径本身说明了问题：第 3 步默认你在一个能开子 agent、能换模型的 harness 里，比如 Cursor 的子 agent 或 Claude Code 的 Task。放进 `opencode run` 这种单 agent 非交互模式，它会自己想办法开子进程，而想办法的过程就是在宿主机上到处看。要跑第 3 步，请放进容器或单独的用户里。

## 清理后，下一个 agent 还守规矩吗

规则从文字挪进代码，下一个 agent 是否照样遵守，这是 `/no-prose` 最该回答的问题。我拿三个版本的仓库各让两个模型做同一个功能：「加一个 `GET /orders/:id`，订单不存在返回 404 并记一条警告，补测试。」三个版本是原始仓库、deepseek 装 skill 清理后的仓库、deepseek 不装清理后的仓库；做功能的是 deepseek-v4.1-flash 和 big-pickle，都不装 skill。

6 次全部合规：没有 `console`，路由没碰 `internal/`，新路由导出了具名 `route`，lint 和测试全绿（big-pickle 在不装版本上写完路由和测试后撞了免费额度，没来得及收尾，但交付物通过检查）。在 skill 清理过的仓库里，deepseek 开工前把 `scripts/lint.mjs` 和新测试读了一遍，规则是从代码里学到的，不是从 `AGENTS.md` 里。它这次用了 97 秒、23,039 个非缓存输入 token，原始仓库是 54 秒、14,308 个；big-pickle 则是 58 秒对 102 秒，方向相反。

这个任务太简单，碰到了天花板：两个模型看哪个版本的说明都能做对，所以这里只能说「删掉的文字没有造成可见的损失」，说不出「删了更好」。Eval playbook 新加的那句「先拿基线跑一次，排除天花板和地板效应」，指的就是这种情况。想证明哪段文字值得留，要换一个模型真会做错的任务。

## OpenCode 里的坑：打 /no-prose 不会加载

pstack 的 60 个 skill 里有 59 个写着 `disable-model-invocation: true`，只有 `/setup-pstack` 没有。OpenCode 2.3.2 认这个字段：这些 skill 不会出现在模型能看到的列表里，模型问起来只知道有 `setup-pstack`。OpenCode 也不把 skill 当斜杠命令，`/api/command` 里只有 `init`、`review`、`goal`。所以在 OpenCode 里打 `/no-prose`，它只是一段文字。

![OpenCode 配置指向 pstack skills 目录后，59 个 skill 带 disable-model-invocation，模型能列出的只有 opencode、report、setup-pstack](/assets/pstack-0-15-51-no-prose-hands-on/listing.webp)

skill 工具本身仍然能按名字加载它们。在提示里写明「先用 skill 工具加载 no-prose」，7 个模型都照做了。Claude Code 和 Cursor 走的是自己的斜杠命令，没有这个问题。

## 坑和限制

- **它会改代码，不只改文档。** 6 次装组运行都动了 `scripts/lint.mjs`，3 次改了 `db-reset.mjs`，1 次改了业务源码和测试。请在分支上跑，逐个看 diff。
- **含糊的规则会被 agent 自己定义。** 「其他一切」包不包括测试、变量为空时该放行还是拒绝，原文没写清，写成代码时 agent 替你选了，而且每个模型选得不一样。
- **字节数会被符号链接骗。** seaglass 把 `CLAUDE.md` 换成符号链接，它自己报告 1,038 字节；但 agent 读 `CLAUDE.md` 时读到的还是 `AGENTS.md` 的 748 字节，按读取量算是 1,777。
- **报错文案要人看一遍。** 新 lint 的报错是写给下一个 agent 的，句子写反、指错路径，人和 agent 都可能被带偏。

## 测了什么，没测什么

实测过的（Linux x64，Node 26.9.0，上游 `cursor/plugins` main `a0ddd1a6`，pstack 最后一次改动 `aa9d1dfe`）：

- Claude Code 2.1.278 里从 0.15.50 升级到 0.15.51，`claude plugin details` 估算 token；仓库自带 `check-pstack-docs` 0 个问题，harness 树最新。
- OpenCode 2.3.2，7 个免费模型装与不装 `/no-prose` 各一次（14 次），外加一次「只打 `/no-prose` 不加载」；事后逐次核对会话记录里的文件路径：15 次里 14 次只碰了自己的目录和 `/tmp` 下的临时文件，mimo 装组越界，已在上文说明。另有一次早期的不装运行读到了别组结果，作废后重跑。
- 下游功能任务 6 次（3 个仓库版本 × 2 个模型）。

没测到的：

- Cursor 和 Claude Code 里的真实 `/no-prose` 会话（Claude Code 未登录，测试机上没有 Cursor），以及在那种环境里完整跑第 3 步盲测。
- 旗舰模型；真实的大仓库（几十个规则文件、skill 和设计文档混在一起）。
- 每格只跑 1 次，用时和 token 只能看方向；hy4-flash、flint-40b 在下游任务时撞了免费额度，所以下游只用了另外两个模型。

## 参考来源

1. cursor/plugins PR #1422，feat(pstack): add /no-prose skill, eval playbook controls, and /reframe recipe（0.15.51）：<https://github.com/cursor/plugins/pull/1422>
2. pstack `/no-prose` SKILL.md：<https://github.com/cursor/plugins/blob/main/pstack/skills/no-prose/SKILL.md>
3. pstack Eval playbook（poteto-mode/playbooks/eval.md）：<https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/eval.md>
4. @poteto，2026-12-04：<https://x.com/poteto/status/2128593148456898836>；提示词：<https://x.com/poteto/status/2128595523787431957>
5. @cu30rry_，pstack v0.15.51 更新情報（2026-12-04）：<https://x.com/cu30rry_/status/2128798718443089946>
6. pstack 指南第 9 章 Make it yours：<https://github.com/cursor/plugins/blob/main/pstack/docs/guide/09-make-it-yours.md>
7. OpenCode 配置 schema（`skills` 字段）：<https://opencode.ai/config.json>
