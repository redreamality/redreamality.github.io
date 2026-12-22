---
title: "Jinjing Liang 与 Orca：从婚礼直播、AI 测试到 20 万星 ADE，三次转向里留下的判断"
seoTitle: "Orca 创始人 Jinjing Liang：Lovecast、Stably 到 20 万星 ADE 的三次转向与委派工程"
description: "Orca 创始人 Jinjing Liang（Stably AI 联合创始人兼 CEO）与联合创始人 Neil Parker 的创业路径拆解：Chrome 测试与发布基础设施、YC W22 的婚礼直播 Lovecast、AI 测试平台 Stably，再到 2026 年 3 月开源的 agent 开发环境 Orca。结合 2026 年 8 月课代表立正访谈与她在 X 上的原帖，分析三次转向的结构性瓶颈、从 Chrome 基建迁移到多 agent 委派的工程思维，以及不训模型、不绑厂商路线的护城河与脆弱点。"
author: Remy
pubDate: 2026-12-22T12:00:00+08:00
lang: zh
tags:
  - ai-agents
  - ai-coding
  - agent-harness
  - developer-tools
  - open-source
---

**先给答案：** Jinjing Liang 是 Stably AI 的联合创始人兼 CEO，Orca 由她和联合创始人 Neil Parker 带队开发。Orca 是一个 MIT 开源的 agent 开发环境（ADE），让一个开发者同时调度 Claude Code、Codex 等多个 coding agent。[1][2] 它的 GitHub 仓库建于 2026 年 3 月 17 日，到 12 月 22 日已有 202,579 颗星。[3] 小团队能在九个月里做到这一步，靠的不是训练模型，而是把前两段创业攒下的东西重新组装：婚礼直播 Lovecast 留下了怎么问用户的方法，约两年的 AI 测试产品 Stably 留下了 agent 会话管理、任务调度和结果验证的底子，她在 Chrome 做测试与发布基础设施的经历则决定了产品的工程取向。[4][5][6]

这段经历里最值得复用的有三条判断。第一，一个方向走不下去时，先弄清楚当初哪条假设错了，再盘点已经积累的能力里哪些还能接着用，换方向不等于清零。第二，当通用 coding agent 开始吞掉垂直工具的活，与其守着一个被挤压的细分场景，不如把底下那层通用能力抽出来，做成对所有 agent 都开放的一层。第三，多 agent 的瓶颈不在启动多少个任务，而在人能不能找回来、看得懂、验得了；所以要把「什么时候继续、什么时候停下、拿什么给人验收」提前设计好。

[![课代表立正对谈节目封面：左为孙煜征，右为 Jinjing Liang，标题「什么是 ADE？同时管 400 个 AI 任务」](/assets/jinjing-liang-orca-stablyai-founder-story/interview-thumbnail.webp)](https://www.superlinear.academy/c/recording/orca)

*图：课代表立正 2026 年 8 月与 Jinjing Liang 对谈的节目标题图。这期访谈是目前关于她创业路径和工程方法最完整的一手来源。[5]*

## 她是谁：两位 Cornell 校友，两次一起创业

公开资料里能确认的履历并不复杂。YC 的创始人页面写着，Jinjing Liang 此前是 Google Chrome 的高级工程师，Cornell 校友，这是她第二次创业；她的履历里还列有 Goldman Sachs 和 Fiberspark。[1] YC 公司页补充说，她在 Chrome 做的是把 Chrome 发布给数十亿用户的测试与发布基础设施。[2] InfoQ 的报道给出了「约 5 年」这个时长。[6] 她在 X 上的自我介绍是：「originally from China」，此前在 Google Chrome 工作，也是 YC 创始人。[7] 中文访谈节目和 InfoQ 报道把她的名字写作「梁津晶」，但她本人的英文公开资料里没有出现中文名，本文统一用 Jinjing Liang。

Neil Parker 在 YC 页面上的标签是「Prev TL @Uber」，YC 公司页称他是 Uber 最年轻的 Tech Lead 之一，带过 Uber Safety 团队的多个大型机器学习项目。[2][8] 他的 GitHub 简介写的是 Stably.ai 的 CTO。[9] 两人的第一段创业，起因相当私人：Lovecast 官网的创始人故事写到，Neil 和 Jinjing 来自世界不同的地方，在同一所大学相识，后来筹备婚礼时发现亲友分散各地，包括祖父母在内的很多客人无法到场，而当时的直播方案对他们和客人来说都太复杂，于是做了一个让婚礼可以轻松线上直播的产品。[10] Cornell 的创业项目名录显示，Jinjing Liang 是 Cornell '16，Neil Parker 是 '15。[11]

有一个数字需要分清口径。YC 公司页目前列出的团队规模是 25 人；[2] Vercel 在 2026 年 2 月的客户案例里说 Stably 是 6 人团队；[4] 而 8 月访谈时，做 Orca 的核心团队是 4 个人。[5][6] 「4 人做出 18 万星」说的是 Orca 核心团队，不等于整家公司只有 4 个人。

## 第一次转向：婚礼直播卡在频率上

Lovecast 赶上了疫情尾声，很快有了用户和收入，也进了 YC W22。[5][6] 问题出在需求频率。婚礼不是高频消费，一对新人办完婚礼，很可能再也不会打开这个应用；公司活动也不够高频，撑不起持续使用。结果是每个月都要重新获取一批用户，收入能做出来，规模却很难继续往上走。[5][6]

这段经历留下的不是代码，而是一套判断需求的方法。Jinjing Liang 说，团队每开始一个方向，都会深入聊大约 100 个用户，而且是逐个打电话，追问对方过去真的做过什么：为什么开始找这类产品，之前试过哪些替代方案、哪里不够，以及已经为这个问题花了多少钱。她特别强调最后一个问题，因为她不会问「你愿不愿意为我的产品付钱」；人对一个设想很容易表示支持，已经花掉的时间和钱更能说明这件事在他心里排第几。[5] 这套方法后来在 Stably 和 Orca 上都继续用。

## 第二次转向：用 Chrome 的老本行做 AI 测试

转向企业软件后，团队做了 AI 测试产品 Stably。它的定位是一个 AI QA 工程师：读懂代码变更，自动生成和运行端到端测试，让工程师、产品经理和 QA 不用手写 Playwright 或 Cypress 脚本。[2] 这个选择和她在 Chrome 的经历直接相关。测试和发布基础设施的核心工作，就是让每次变更都能被稳定地验证、放行或拦下，Stably 等于把这件事交给 agent 去做。

Stably 并不是没有做成。2025 年它入选 Vercel 的 AI Accelerator，并获得 Vercel Ventures 投资。[4][6] Vercel 2026 年 2 月 17 日的客户案例说，当时 Stably 已经有收入，正在把企业试点转成合同，6 个人就能在几小时内推出新的产品线。[4] 她在这篇案例里回忆团队口号的变化：「We used to say, if you see something, say something」，后来改成了「if you see something, just do it」。[4] 到 2026 年 5 月，Kernel 的客户案例仍把 Stably 描述为同时做 AI 端到端测试平台和 Orca 的公司，测试平台的浏览器冷启动从 10 到 20 秒降到了 30 毫秒。[12] 也就是说，转向 Orca 时，测试业务并没有立刻消失。

真正推动第二次转向的，是通用 coding agent 的进步。Claude Code、Codex 这类工具能做的事越来越多，过去需要一款独立开发者工具完成的测试和内部工作，有一部分可以直接交给它们。AI 测试原本清楚的产品边界开始改变。[5] 对一个已经有收入、有企业客户的团队来说，这时候承认垂直工具的空间在缩小，并且主动换方向，比等到增长停滞再动要难得多。

## 第三次转向：把测试 agent 的底座抽出来做 Orca

他们的做法是，把过去约两年在测试 agent 里积累的会话管理抽出来，做成更通用的产品。[5] 测试 agent 每天要做的事，恰恰是管理大量并行会话：启动浏览器、跟踪每个 agent 跑到哪一步、保存中间状态、判断结果是否可信。Kernel 案例里提到，Stably 的用户经常需要一次拉起 200 个以上的并行浏览器会话。[12] 这些能力和「一个人同时管几十个 coding agent」需要的能力高度重合。

<svg viewBox="0 0 900 470" width="100%" role="img" aria-label="2022 到 2026 年 Stably AI 团队的三次转向：Chrome 基础设施经验、Lovecast 婚礼直播、Stably AI 测试、Orca" style="display:block;margin:1.5rem auto;max-width:900px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="pv-cn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker>
    <marker id="pv2-cn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/></marker>
  </defs>
  <text x="20" y="30" font-size="16" font-weight="700" fill="currentColor">从 Chrome 到 Orca：三次转向，每次带走什么</text>
  <rect x="16" y="52" width="196" height="150" rx="12" fill="#64748b" fill-opacity="0.10" stroke="#64748b" stroke-width="1.6"/>
  <text x="30" y="78" font-size="14" font-weight="700" fill="currentColor">Google Chrome</text>
  <text x="30" y="102" font-size="12" fill="currentColor" opacity="0.85">测试与发布基础设施</text>
  <text x="30" y="122" font-size="12" fill="currentColor" opacity="0.85">服务数十亿用户的发布链路</text>
  <text x="30" y="142" font-size="12" fill="currentColor" opacity="0.85">可靠性是底线</text>
  <text x="30" y="184" font-size="11.5" fill="#64748b">离职前 · 约 5 年</text>
  <line x1="214" y1="127" x2="240" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-cn)"/>
  <rect x="242" y="52" width="196" height="150" rx="12" fill="#ec4899" fill-opacity="0.10" stroke="#db2777" stroke-width="1.6"/>
  <text x="256" y="78" font-size="14" font-weight="700" fill="#db2777">Lovecast · 2022</text>
  <text x="256" y="102" font-size="12" fill="currentColor" opacity="0.85">婚礼 / 活动线上直播</text>
  <text x="256" y="122" font-size="12" fill="currentColor" opacity="0.85">YC W22</text>
  <text x="256" y="142" font-size="12" fill="currentColor" opacity="0.85">有付费用户与收入</text>
  <text x="256" y="184" font-size="11.5" fill="#64748b">法律主体 Lovecast Inc.</text>
  <line x1="440" y1="127" x2="466" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-cn)"/>
  <rect x="468" y="52" width="196" height="150" rx="12" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.6"/>
  <text x="482" y="78" font-size="14" font-weight="700" fill="#2563eb">Stably · AI 测试</text>
  <text x="482" y="102" font-size="12" fill="currentColor" opacity="0.85">AI 端到端测试 agent</text>
  <text x="482" y="122" font-size="12" fill="currentColor" opacity="0.85">Vercel AI Accelerator 2025</text>
  <text x="482" y="142" font-size="12" fill="currentColor" opacity="0.85">企业客户与收入</text>
  <text x="482" y="184" font-size="11.5" fill="#64748b">约两年 · 6 人团队（2026-02）</text>
  <line x1="666" y1="127" x2="692" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-cn)"/>
  <rect x="694" y="52" width="190" height="150" rx="12" fill="#10b981" fill-opacity="0.11" stroke="#059669" stroke-width="1.6"/>
  <text x="708" y="78" font-size="14" font-weight="700" fill="#059669">Orca · 2026-03 起</text>
  <text x="708" y="102" font-size="12" fill="currentColor" opacity="0.85">开源 ADE，MIT</text>
  <text x="708" y="122" font-size="12" fill="currentColor" opacity="0.85">中立编排层，复用订阅</text>
  <text x="708" y="142" font-size="12" fill="currentColor" opacity="0.85">核心团队 4 人（2026-08）</text>
  <text x="708" y="184" font-size="11.5" fill="#64748b">2026-12 超过 20 万星</text>
  <rect x="242" y="222" width="196" height="92" rx="10" fill="#dc2626" fill-opacity="0.07" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="256" y="246" font-size="12.5" font-weight="700" fill="#dc2626">被迫转向的瓶颈</text>
  <text x="256" y="268" font-size="12" fill="currentColor" opacity="0.85">婚礼是一次性低频消费</text>
  <text x="256" y="288" font-size="12" fill="currentColor" opacity="0.85">公司活动也不够高频</text>
  <text x="256" y="306" font-size="12" fill="currentColor" opacity="0.85">每月都要重新获客</text>
  <rect x="468" y="222" width="196" height="92" rx="10" fill="#dc2626" fill-opacity="0.07" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="482" y="246" font-size="12.5" font-weight="700" fill="#dc2626">被迫转向的瓶颈</text>
  <text x="482" y="268" font-size="12" fill="currentColor" opacity="0.85">通用 coding agent 变强</text>
  <text x="482" y="288" font-size="12" fill="currentColor" opacity="0.85">吸收原本独立的测试工具</text>
  <text x="482" y="306" font-size="12" fill="currentColor" opacity="0.85">垂直产品边界被改写</text>
  <rect x="694" y="222" width="190" height="92" rx="10" fill="#d97706" fill-opacity="0.08" stroke="#d97706" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="708" y="246" font-size="12.5" font-weight="700" fill="#b45309">这条路线的脆弱点</text>
  <text x="708" y="268" font-size="12" fill="currentColor" opacity="0.85">依赖多模型、多工具并存</text>
  <text x="708" y="288" font-size="12" fill="currentColor" opacity="0.85">功能与上游大量重合</text>
  <text x="708" y="306" font-size="12" fill="currentColor" opacity="0.85">领先几个功能不是永久护城河</text>
  <line x1="340" y1="202" x2="340" y2="220" stroke="#dc2626" stroke-width="1.5" marker-end="url(#pv-cn)"/>
  <line x1="566" y1="202" x2="566" y2="220" stroke="#dc2626" stroke-width="1.5" marker-end="url(#pv-cn)"/>
  <line x1="789" y1="202" x2="789" y2="220" stroke="#d97706" stroke-width="1.5" marker-end="url(#pv-cn)"/>
  <rect x="16" y="336" width="868" height="116" rx="12" fill="#059669" fill-opacity="0.06" stroke="#059669" stroke-width="1.4"/>
  <text x="30" y="360" font-size="13" font-weight="700" fill="#047857">每次转向带走的资产</text>
  <text x="30" y="384" font-size="12" fill="currentColor" opacity="0.88">Chrome → 全程：发布与测试基建的工程习惯，可靠性优先，把恢复、隔离和验收当成产品能力</text>
  <text x="30" y="406" font-size="12" fill="currentColor" opacity="0.88">Lovecast → Stably / Orca：用户访谈方法（逐个深聊约 100 人，问已经花过多少钱）、做增长与留存的经验</text>
  <text x="30" y="428" font-size="12" fill="currentColor" opacity="0.88">Stably → Orca：约两年测试 agent 积累的会话管理、任务调度、工作状态保存与结果验证</text>
  <text x="30" y="446" font-size="11.5" fill="#64748b">来源：Lovecast 官网、YC 公司页、Vercel 客户案例（2026-02-17）、课代表立正访谈（2026-08）、InfoQ（2026-12-21）</text>
</svg>

*图：三次转向的路径。每次转向都由一个结构性瓶颈逼出来，但前一段积累的方法和底子都被带到了下一段。*

Orca 把自己定位为 ADE，Jinjing Liang 专门区分过它和 harness 的差别。Claude Code、Codex、OpenCode 这类 harness 负责执行：读文件、跑命令、改代码，一步步把任务做下去。Orca 没有再做一套自己的 harness，它处理的是上一层：很多任务怎样同时推进，谁卡住了，上下文怎样交给另一个模型，人应该什么时候回来，最后去哪里验收。[5] 关于 harness 本身的循环结构，可以参考站内的 [Agent Harness 模式：从 Claude Code 核心循环中提炼的工程蓝图](/cn/blog/inside-claude-code-agent-harness/)。

产品形态上，每启动一个任务，Orca 就为它创建独立的 Git worktree、分支和 agent 终端，开发者再统一查看 diff、给修改意见、提交或创建 PR。[6] 用户可以继续用自己已经订阅的 Claude Code、Codex 等工具，YC 页面的说法是「Bring your own subscription」。[2]

## 从 Chrome 发布基建到 400 多个 worktree：能力是怎么迁移的

8 月访谈时，Jinjing Liang 自己的 Orca 环境里积累了 400 多个 Git worktree，其中 200 多个已经变成定时运行的固定流程。[5] 访谈方特别说明，这是持久保存的工作区和流程，并不意味着她同时盯着 400 个正在运行的 agent。[13] 她花时间做的是另一件事：写清楚一个流程从哪里开始、做到什么算完成、哪些错误可以自己重试、什么情况必须来问人。[5]

把这些设计和 Chrome 发布基础设施放在一起看，会发现它们在回答同一类问题。

<svg viewBox="0 0 900 440" width="100%" role="img" aria-label="从 Chrome 发布基础设施思维到 Orca 委派工程的能力迁移：可复现、隔离、状态恢复、验收门禁" style="display:block;margin:1.5rem auto;max-width:900px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="tf-cn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker>
  </defs>
  <text x="20" y="30" font-size="16" font-weight="700" fill="currentColor">同一套基建思维，换了一个执行者：从发布流水线到 400 多个 worktree</text>
  <rect x="16" y="50" width="270" height="36" rx="8" fill="#64748b" fill-opacity="0.14"/>
  <text x="151" y="73" font-size="14" font-weight="700" fill="currentColor" text-anchor="middle">Chrome 测试与发布基础设施</text>
  <rect x="614" y="50" width="270" height="36" rx="8" fill="#059669" fill-opacity="0.14"/>
  <text x="749" y="73" font-size="14" font-weight="700" fill="#047857" text-anchor="middle">Orca 里的多 agent 委派</text>
  
  <rect x="16" y="100" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="126" font-size="13" font-weight="700" fill="currentColor">每次发布可复现、可追溯</text>
  <text x="30" y="148" font-size="11.5" fill="currentColor" opacity="0.82">构建、测试、发布链路有记录</text>
  <line x1="290" y1="133" x2="340" y2="133" stroke="#64748b" stroke-width="2" marker-end="url(#tf-cn)"/>
  <rect x="344" y="108" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="129" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">任务要有固定的家</text>
  <text x="450" y="147" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">worktree + 分支 + ticket</text>
  <line x1="560" y1="133" x2="610" y2="133" stroke="#64748b" stroke-width="2" marker-end="url(#tf-cn)"/>
  <rect x="614" y="100" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="126" font-size="13" font-weight="700" fill="currentColor">400 多个 worktree 可搜索找回</text>
  <text x="628" y="148" font-size="11.5" fill="currentColor" opacity="0.82">按任务名、worktree、Linear 检索</text>
  <rect x="16" y="180" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="206" font-size="13" font-weight="700" fill="currentColor">环境隔离，互不污染</text>
  <text x="30" y="228" font-size="11.5" fill="currentColor" opacity="0.82">测试环境与发布通道分开</text>
  <line x1="290" y1="213" x2="340" y2="213" stroke="#64748b" stroke-width="2" marker-end="url(#tf-cn)"/>
  <rect x="344" y="188" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="209" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">每个 agent 一间独立工作区</text>
  <text x="450" y="227" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">Git worktree 隔离改动</text>
  <line x1="560" y1="213" x2="610" y2="213" stroke="#64748b" stroke-width="2" marker-end="url(#tf-cn)"/>
  <rect x="614" y="180" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="206" font-size="13" font-weight="700" fill="currentColor">多个 agent 并行而不互相覆盖</text>
  <text x="628" y="228" font-size="11.5" fill="currentColor" opacity="0.82">Claude Code、Codex 各接各的活</text>
  <rect x="16" y="260" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="286" font-size="13" font-weight="700" fill="currentColor">出问题能回到上一个状态</text>
  <text x="30" y="308" font-size="11.5" fill="currentColor" opacity="0.82">发布失败可回滚</text>
  <line x1="290" y1="293" x2="340" y2="293" stroke="#64748b" stroke-width="2" marker-end="url(#tf-cn)"/>
  <rect x="344" y="268" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="289" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">更新和中断后恢复现场</text>
  <text x="450" y="307" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">会话、进程、dev server 保留</text>
  <line x1="560" y1="293" x2="610" y2="293" stroke="#64748b" stroke-width="2" marker-end="url(#tf-cn)"/>
  <rect x="614" y="260" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="286" font-size="13" font-weight="700" fill="currentColor">应用更新不打断几十个会话</text>
  <text x="628" y="308" font-size="11.5" fill="currentColor" opacity="0.82">用户敢每天更新，团队得以日更</text>
  <rect x="16" y="340" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="366" font-size="13" font-weight="700" fill="currentColor">发布前有门禁和签核</text>
  <text x="30" y="388" font-size="11.5" fill="currentColor" opacity="0.82">测试通过才放行</text>
  <line x1="290" y1="373" x2="340" y2="373" stroke="#64748b" stroke-width="2" marker-end="url(#tf-cn)"/>
  <rect x="344" y="348" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="369" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">人只在关键节点出手</text>
  <text x="450" y="387" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">完成标准 + 可验收的产物</text>
  <line x1="560" y1="373" x2="610" y2="373" stroke="#64748b" stroke-width="2" marker-end="url(#tf-cn)"/>
  <rect x="614" y="340" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="366" font-size="13" font-weight="700" fill="currentColor">重复流程自动跑，歧义才叫人</text>
  <text x="628" y="388" font-size="11.5" fill="currentColor" opacity="0.82">发布 agent 每小时巡检，需要时 Slack 通知</text>
</svg>

*图：发布基础设施关心的四件事，换成 agent 当执行者之后，在 Orca 里对应的设计。*

**可复现和可找回。** 发布系统要能说清楚某个版本是怎么构建、怎么测出来的。Orca 面对的是「三天前做过一个登录问题，但不记得开在哪个窗口」：它同时索引任务名、worktree 名和 Linear ticket，让用户从一个模糊的关键词回到原来的工作现场。[5]

**隔离。** 每个任务一个 worktree，agent 之间不会直接覆盖对方的改动。[6] 不过 worktree 隔离的是代码工作区，不是权限。InfoQ 指出，Orca 官方文档里部分 agent 的默认启动配置会带权限绕过参数，所以不能因为目录分开了，就认为安全和权限问题也解决了。[6] 隔离目录和限制权限是两件事，前者防止 agent 互相覆盖代码，后者才决定 agent 能碰哪些文件和网络。

**状态恢复。** 这是最能体现基建思维的一处。团队自己就是 Ghostty 和 iTerm 的重度用户，被一个不起眼的问题反复折磨：应用一更新，原来正在跑的会话就没了。只开一两个终端时，重新打开也就算了；一个人同时跑五十个 agent，就要重新分辨哪些还在工作、哪些已经结束、哪些 dev server 原本开着，很多用户索性不更新。[5] Orca 因此保存每个终端背后的运行现场，更新之后聊天记录要回来，原本在跑的进程和 dev server 也要继续。保存和恢复本身不难，几百个终端同时存在时，内存、缓存、代码存储和状态追踪才是难点。[5] 这件事直接影响迭代速度：用户相信更新不会弄丢工作，才敢每天更新；大多数人停在最新版本，团队收到的反馈才更快、更一致。[5] 8 月访谈时，这个 4 人核心团队每天发布一个稳定版本，每版包含上百个 PR。[14]

**验收门禁。** 发布前要有测试通过才能放行，对应到委派工程里，就是人事先定义好完成标准，并要求 agent 交回一个能直接判断的产物。她提到有用户会要求 agent：如果有事需要我决定，先做一个 HTML 页面，把几个方案、界面效果和疑问展示出来，人看一眼、批注或选择，agent 再继续。代码需要 diff 和测试，产品改动可能需要浏览器或移动端模拟器，幻灯片和视频需要能直接看出质量的查看器。[5][13]

她在 12 月 21 日回复用户时列出了团队内部在跑的自动化：发布新版本后触发文档更新，每小时做一次 GitHub issue 和 PR 分流，定时生成 X 摘要（在 Orca 里调用 Grok 拉取 X 上的内容），响应 Slack 消息，以及指定时间触发的一次性任务。[15] 8 月时的发布 agent 是每小时检查一次发布进度，汇总 Linear 和 Slack 里的内测 bug，能处理的自己处理，需要她决定时再通过 Slack 叫她。[6]

[![用户分享的 Orca 桌面截图：左侧是按仓库分组的 worktree 列表，中间是 Claude Code 会话，右侧是多个 agent 的状态栏](/assets/jinjing-liang-orca-stablyai-founder-story/orca-desktop-screenshot.webp)](https://x.com/sammysanchan)

*图：一位用户在 X 上分享的 Orca 桌面界面。左侧按仓库列出 worktree，右侧一列是各个 agent 会话的状态。*

还有一个细节能看出她怎么看待人的参与。访谈前一个月，她还会把正经的编码工作尽量交给当时最强的模型，之后开始大量使用能力足够但快得多的模型。原因是她见过最强的模型在一个关键设计上沿着错误路线跑了两天两夜。只要人还要中途检查，项目花的时间就不只是模型运行的时间，还包括等待、检查、纠正和重来。她的原话是：「既然人需要这么重要的参与，人的参与体验也是非常重要的。」[5] 换句话说，需要人频繁介入的任务，延迟本身就是能力的一部分。

## 不训模型、不绑厂商：护城河在哪里，又脆弱在哪里

被问到四个人为什么不怕被 OpenAI 和 Anthropic 顺手做掉时，Jinjing Liang 先承认，Orca 和 Claude、Codex 的功能确实大量重合，今天领先几个功能不是永久的护城河。[5] 她给出的理由有三层。

第一是谁在承受问题。模型公司内部的很多人处在 token 充足的环境里，不一定天天遇到额度用完、要换一家接着干的情况；Orca 的四个人每天都在经历这些，而且自己就是产品最激进的用户。[5] 第二是反馈路径短。她既是用户，也是产品经理和开发者，碰到问题当天就能改。[5] 第三是商业目标相反。Anthropic 希望更多工作留在 Claude 里，OpenAI 希望用户继续用 Codex；Orca 则是 Claude 进步就接进来，Codex 进步也接进来。[5] 她在访谈时会在几家各买一两个约 200 美元的订阅，按速度、能力和剩余额度分配任务。[5]

中立也变成了分发方式。团队大约 95% 的精力放在产品上，5% 放在内容上。[6] 因为用户不用放弃原来的工具，推荐给同事时不必劝对方换掉公司已经买好的东西；上游每发布一个新能力，Orca 都可以讲它在多 agent 工作流里怎么用。[5] 团队还主动造了 ADE 这个词。[5]

她在 X 上对这一点说得很直接。12 月 19 日，她否认了收购传闻：「For all those rumors out there, no. Orca is not getting acquired.」接着解释，Orca 足够开放，所以几乎和谁都不完全一致，因为几乎所有人都想把用户锁进某种生态，而这违背 Orca 的 DNA；她把 Orca 的愿景描述为成为用户最好的「自我倍增」之地。[16] 同一天稍晚，她又写道，很高兴有 Orca 这样的产品存在，让用户不被锁在某一家公司里，「Concentration of power is scary.」[17]

[![star-history 图表：stablyai/orca 的星标曲线在 2026 年陡直上升，与 microsoft/vscode 的曲线在 18 万星附近相交](/assets/jinjing-liang-orca-stablyai-founder-story/orca-vs-vscode-star-history.webp)](https://x.com/JinjingLiang/status/2134114078742491151)

*图：Jinjing Liang 12 月 19 日在 X 上发布的 star-history 对比图，配文是「Orca just bypassed VS Code on GitHub」，这条帖子有约 29 万次浏览。[18] 几分钟后她又补了一条，向 VS Code 团队表达敬意。[19]*

增长本身也有波折。12 月 3 日她发帖说 Orca 已经是排名第一的 trending 仓库，但 GitHub 的 trending 列表里一直看不到它，正在和 GitHub 团队沟通解决。[20] 12 月 8 日，她否认了有人付钱请人宣传 Orca 的说法，并说团队大量精力花在每天合并、审查上百个 PR 和多次发布上。[21] 12 月 14 日，她宣布 Orca 进入 GitHub 历史星标前 50，达到 18 万星。[22]

脆弱点也在这里。访谈方总结过这个风险：如果未来某一家厂商同时赢下模型、coding agent 和团队协作，用户不再需要跨工具工作，独立 ADE 的空间就会变小。[5] 另外，worktree 解决的是并行改代码时的冲突，不解决审查。InfoQ 援引开发者的讨论指出，5 个 PR 单独看都没问题，合在一起却可能对同一个接口做出互相矛盾的假设，真正的瓶颈是审查结果，而不是启动任务。[6] Orca 把审查做得更方便，但最后看懂并负责的仍然是人。星标数量说明关注度，不能直接说明留存。

## 用户意见很多，最后听谁的

访谈里还有一段关于产品判断的内容，能解释 Orca 为什么愿意频繁改动。Jinjing Liang 说，问题确认以后，团队不会等着想出唯一正确的解法，而是尽快做出几版，再看真实使用。今天在 Orca 里很关键的 agent 状态，第一版只是界面角落里一个几乎没人看的信息，团队换了好几次位置和呈现方式，才把它放到整个管理界面的中心。[5]

她也坦率地说，这套反馈方法「不太科学」。PR、issue、社区讨论和数据都只是信息，最后仍然要由这几个人决定做什么。团队敢把自己当成标准用户，是因为他们既有企业客户经验，又正好是一个每天高强度使用 AI 的小团队；她也承认，这个条件并不自动适用于所有创业者。[5] 这句话值得记住：创始人自己就是重度用户，能让团队更早看到摩擦，但也可能让团队把自己的偏好误当成所有用户的偏好。

Neil Parker 在公开访谈里的发言不多，但从分工的痕迹能看出他的位置。Jinjing Liang 12 月 21 日在 X 上回复一位用户时说，Neil「lives in the terminal」，是他确保终端得到足够的照顾。[23] Orca 的终端会话恢复、分屏和命令行体验，正好是前文提到的基建问题最集中的地方。GitHub 贡献统计里，nwparker 以 11,337 次提交排在第一，她本人的账号 AmethystLiang 排在第三。[3] 提交数不能说明谁做了哪些决定，但至少说明这位联合创始人一直在一线写代码。

小团队的杠杆也来自这种取舍。访谈里她说，硅谷人力很贵，四人团队不可能靠堆人和大公司竞争，只能想办法让「一份力拆成十份用」，于是发布、社区整理和大量内部流程都被做成了自动化。[5] 她对自己几次转向的态度也很平实：「机会总是有的。你当然要执行得非常好，但这个不行，我就再试下一个。」[5]

## 可以带走的三条判断

回到开头的三条判断，放到具体场景里可以这样用。

如果你在做一个增长卡住的产品，先分清是需求本身频率不够，还是产品没做好。Lovecast 属于前者，再怎么优化体验也改变不了婚礼一年办不了几次。然后列出团队已经会做、别人不容易复制的东西，下一次转向尽量从那里出发。

如果你做的是某个垂直环节的 agent 工具，要定期检查通用 coding agent 是否已经能顺手完成这件事。如果答案是能，值得考虑把底下的会话管理、调度和验证能力抽出来，服务更多场景，而不是继续在一个变窄的场景里加功能。

如果你开始同时跑多个 agent，先挑一件每周都会重复的工作，写清它什么时候可以自己继续，什么情况必须来问你，最后拿什么给你验收。[5] 把这一件事跑通，比多开十个聊天窗口更有用。

## 参考资料

1. Y Combinator 创始人页面：[Jinjing Liang - Founder of Stably AI (Orca)](https://www.ycombinator.com/founders/jinjing-liang)
2. Y Combinator 公司页面：[Stably AI (Orca)](https://www.ycombinator.com/companies/stably-ai-orca)
3. Orca 开源仓库（MIT，创建于 2026-03-17，星数取自 2026-12-22 GitHub API）：[stablyai/orca](https://github.com/stablyai/orca)；官网：[orca.dev](https://orca.dev/)
4. Vercel 客户案例（2026-02-17）：[How Stably ships AI testing agents in hours, not weeks](https://vercel.com/customers/how-stably-ships-ai-testing-agents-in-hours-not-weeks)
5. 课代表立正对谈文字整理：[Orca CEO：当 AI 同时做二十件事，人该在哪里出手？](https://www.superlinear.academy/c/recording/orca)；英文编辑摘要（2026-09-15）：[When 400 AI Agents Need One Human](https://yuzheng.substack.com/p/when-twenty-ai-agents-need-one-human)
6. InfoQ（2026-12-21）：[前谷歌华人女工程师带队、4人9个月干出18万星开源爆款Orca](https://www.infoq.cn/article/gEssMDuvMIQ48YmtMrPk)
7. Jinjing Liang 在 X 上的自我介绍（2026-12-03）：[Hi everyone, I'm Jinjing, working on @orca_build](https://x.com/JinjingLiang/status/2128413980385566866)
8. Y Combinator 创始人页面：[Neil Parker - Founder of Stably AI (Orca)](https://www.ycombinator.com/founders/neil-parker)
9. Neil Parker 的 GitHub 主页：[nwparker](https://github.com/nwparker)
10. Lovecast 官网创始人故事：[Our Story - Lovecast](https://www.lovecastapp.com/our-story)
11. Cornell 创业项目名录：[Lovecast — Cornell Startup](https://bigredai.org/startup/lovecast)
12. Kernel 客户案例（2026-05-26）：[How Stably builds an AI testing platform with Kernel](https://www.kernel.sh/customers/stably)
13. 课代表立正 Substack（2026-09-15）：[When 400 AI Agents Need One Human](https://yuzheng.substack.com/p/when-twenty-ai-agents-need-one-human)
14. 课代表立正嘉宾页，节目简介：[梁津晶 Jinjing Liang：Stably AI (Orca)](https://www.lizheng.ai/guests/jinjing-liang)
15. Jinjing Liang 在 X 上回复内部自动化用法（2026-12-21）：[we run Automations internally for a few high-leverage loops](https://x.com/JinjingLiang/status/2135124248293515358)
16. Jinjing Liang 否认收购传闻（2026-12-19）：[Orca is not getting acquired](https://x.com/JinjingLiang/status/2134110849501712542)
17. Jinjing Liang 谈不被锁定（2026-12-19）：[I'm glad products like Orca and @reatools exist](https://x.com/JinjingLiang/status/2134386568265887835)
18. Jinjing Liang 发布星标对比图（2026-12-19）：[Orca just bypassed VS Code on GitHub](https://x.com/JinjingLiang/status/2134114078742491151)
19. Jinjing Liang 向 VS Code 团队致敬（2026-12-19）：[And mad respect to VS Code and their team](https://x.com/JinjingLiang/status/2134114895440609637)
20. Jinjing Liang 谈 GitHub Trending 未显示（2026-12-03）：[Orca is #1 trending repo now](https://x.com/JinjingLiang/status/2128585873965166811)
21. Jinjing Liang 否认付费推广（2026-12-08）：[Can't believe some X posts think we pay influencers](https://x.com/JinjingLiang/status/2130156720483946551)
22. Jinjing Liang 宣布进入前 50（2026-12-14）：[Orca has become the top #50 GitHub repo of all time](https://x.com/JinjingLiang/status/2132539366249562227)
23. Jinjing Liang 在 X 上谈 Neil Parker 负责终端（2026-12-21）：[@nwparker_ lives in the terminal](https://x.com/JinjingLiang/status/2134930657885495764)
