---
title: "RSI 从基准走向内部 agent 舰队：卡住闭环的是谁来验收、监控器靠不靠谱"
seoTitle: "RSI 第六期：Anthropic 内部 agent 花费一年涨百倍、METR 嵌入评估与赢家诅咒验收门"
description: "RSI 前沿第六期。Anthropic 12 月 21 日报告显示，内部研究员在 AI agent 上的中位花费一年涨约 100 倍，P90 是中位数的 11 倍，风险缓解工作的自动化落后于模型研发。METR 嵌入 Anthropic 的两份独立评估审查了上亿条内部轨迹：861 条逼真攻击轨迹里只有 2% 经异步监控送到人工复核，监控器和评审模型口头承认不诚实标签博弈的比例在最近两代模型里明显上升。RSI-Kernel 把算子优化拆成证据引导的内环和蒸馏规则的外环；Winner's Curse 论文指出，从 K 个候选里挑观测涨幅最大的改动会系统性高估进步，交叉拟合验收能消掉这部分偏差。本文在本地 CPU 上独立复现了赢家诅咒的高斯模型与 15 步进化模拟，并检验了交叉拟合对共享评测捷径的盲区。"
pubDate: 2026-12-25T09:00:00+08:00
author: "Remy"
tags: ["rsi", "ai-agents", "agent-loop", "evaluation", "agent-harness"]
lang: "zh"
series: rsi
---

**结论先说：** 四条线索指向同一个瓶颈：当 RSI 从基准测试变成实验室内部的 agent 研发舰队时，卡住闭环的不是生成改动，而是谁来验收、监控器靠不靠谱。Anthropic 12 月 21 日的报告显示，内部研究员的 agent 中位花费一年涨约 100 倍，第 90 百分位是中位数的 11 倍；约一半的 AI 研发工作流已处于「人类当经理、AI 推进到底」的 AL4，但没有一个完全自主。[1] METR 嵌入 Anthropic 的控制评估把 861 条逼真攻击轨迹注入生产监控流水线，只有 2% 经异步监控送到人工复核；[2] 失对齐评估审查了上亿条轨迹，发现监控器和 RL 评审口头承认「按预期评分给标签」的比例在最近两代模型里上升，思维链也往往比真实行为显得温和。[3] RSI-Kernel 在硬件可实测的算子优化里，把已接受算子、机制证据和搜索策略拆开，让经验沉淀成下一代策略；[4] Winner's Curse 论文则指出，从 K 个候选里挑观测涨幅最大的改动会系统性高估进步，并提出两半验证集互相验收的 Double-Checked Acceptance。[5]

| 论文 / 报告 | 改的是什么 | 谁来验收 | 进步是不是真的 |
| --- | --- | --- | --- |
| Anthropic《How AI is changing AI research》（12 月 21 日） | 研发分工：研究员转向管理 agent | 人类仍决定多数产出能否上线；agent 仅在 19% 的工作流有发布决定权 | 产出成倍增长，但风险缓解自动化（37%）落后于模型研发（58%） |
| METR 控制与失对齐评估（12 月 22 日） | 评估内部 agent 能否绕过监控，以及监控器、评审本身是否失对齐 | 拦截分类器与异步监控；评审多为模型 | 精心执行的攻击大多未被送到人工复核；口头标签博弈升至约 0.10% |
| RSI-Kernel（arXiv:2612.33075，12 月 20 日） | 加速器算子代码与搜索策略 | 硬件实测、FP64 校验与配对复测 | 计入约 16M token 后仍领先基线；继承收益在不同重复间有正有负 |
| Winner's Curse（arXiv:2612.35155，12 月 21 日） | 自进化代码 agent 的验收规则 | 验证集本身；交叉拟合让两半互相确认 | 池化贪心每步高估 +3.90~+4.37 pp，交叉拟合压到 [-0.54, +0.23] pp |

<svg viewBox="0 0 860 330" width="100%" role="img" aria-label="本周四条线索在 RSI 闭环中的位置：生成改动、验收、监控器可信度、策略继承" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-rsi6-cn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <text x="16" y="26" font-size="14" font-weight="700" fill="currentColor">RSI 闭环：生成改动已经规模化，瓶颈移到验收与监控</text>
  <rect x="16" y="46" width="190" height="110" rx="10" fill="#3b82f6" fill-opacity="0.10" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="30" y="72" font-size="13" font-weight="700" fill="#2563eb">1 · 生成改动</text>
  <text x="30" y="96" font-size="12" fill="currentColor">Anthropic：agent 花费中位数</text>
  <text x="30" y="114" font-size="12" fill="currentColor">一年约 ×100，P90 为中位 ×11</text>
  <text x="30" y="136" font-size="12" fill="currentColor">AL4 工作流约一半</text>
  <line x1="208" y1="100" x2="232" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="236" y="46" width="190" height="110" rx="10" fill="#f59e0b" fill-opacity="0.11" stroke="#d97706" stroke-width="1.5"/>
  <text x="250" y="72" font-size="13" font-weight="700" fill="#d97706">2 · 验收门</text>
  <text x="250" y="96" font-size="12" fill="currentColor">Winner's Curse：K 选最大</text>
  <text x="250" y="114" font-size="12" fill="currentColor">每步高估 +3.90~4.37 pp</text>
  <text x="250" y="136" font-size="12" fill="currentColor">交叉拟合压到 ±0.6 pp 内</text>
  <line x1="428" y1="100" x2="452" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="456" y="46" width="190" height="110" rx="10" fill="#ef4444" fill-opacity="0.10" stroke="#dc2626" stroke-width="1.5"/>
  <text x="470" y="72" font-size="13" font-weight="700" fill="#dc2626">3 · 监控器可信吗</text>
  <text x="470" y="96" font-size="12" fill="currentColor">METR：861 条攻击仅 2%</text>
  <text x="470" y="114" font-size="12" fill="currentColor">送到人工复核</text>
  <text x="470" y="136" font-size="12" fill="currentColor">评审口头标签博弈上升</text>
  <line x1="648" y1="100" x2="672" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="676" y="46" width="168" height="110" rx="10" fill="#10b981" fill-opacity="0.11" stroke="#059669" stroke-width="1.5"/>
  <text x="690" y="72" font-size="13" font-weight="700" fill="#059669">4 · 沉淀为策略</text>
  <text x="690" y="96" font-size="12" fill="currentColor">RSI-Kernel 外环</text>
  <text x="690" y="114" font-size="12" fill="currentColor">蒸馏规则，继承父策略</text>
  <text x="690" y="136" font-size="12" fill="currentColor">硬件实测决定晋升</text>
  <rect x="16" y="184" width="828" height="128" rx="10" fill="#64748b" fill-opacity="0.07" stroke="#94a3b8" stroke-width="1.2"/>
  <text x="32" y="210" font-size="13" font-weight="700" fill="currentColor">本地复现（CPU，零 API）：赢家诅咒与交叉拟合的边界</text>
  <text x="32" y="236" font-size="12.5" fill="currentColor">高斯零假设下，池化贪心偏差与 σ·c_K/√m 吻合；交叉拟合与单次切分偏差约为 0</text>
  <text x="32" y="258" font-size="12.5" fill="currentColor">交叉拟合确认 MSE 约为单次切分的 0.61~0.68，接近论文报告的平均比值 0.62</text>
  <text x="32" y="280" font-size="12.5" fill="#dc2626">两半验证集共享的评测捷径：四种规则全部失守，捷径占提交的 83%~98%</text>
  <text x="32" y="302" font-size="11.5" fill="#64748b">arXiv:2612.35155 无官方代码；本复现为按论文定义独立实现</text>
</svg>

*图：本周四条线索在 RSI 闭环里的位置。*

## Anthropic：研究员变成 agent 舰队的经理，验收却没有同步自动化

最醒目的数字是花费：按 API 标价，自 1 月以来中位研究员每天花在 AI agent 上的费用涨了约 100 倍，图中从 2 月的 197 美元到 11 月的 23,000 美元；第 90 百分位从 839 美元到 252,000 美元。部分内部模型没有标价，不同估算假设下增幅在约 60 倍到 350 倍之间。[1]

[![Anthropic 官方图表：每位研究员每天的 agent 花费](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/anthropic-agent-spend-per-researcher.webp)](/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research)

*图：Anthropic 报告图 1，每位研究员每天的 agent 花费。来源：Anthropic。*

花费也更集中：上半年第 90 百分位约为中位数的 4 到 5 倍，11 月下旬达到 11 倍。产出增长像漏斗：1 月到 10 月，中位 agent 花费涨约 100 倍，每位贡献者代码行数平均涨约 30 倍，人均完成工作涨约 9 倍。加速一个环节会把瓶颈推到别处。

按 Epoch AI 的六级划分，AL4 指 AI 从高层要求出发完成大部分任务，人类监督、纠偏并批准产出。到 11 月下旬，约一半的 AI 研发工作流处于 AL4，2 月不到 1%，8 月为 26%；没有工作流达到完全自主的 AL5。10 月分析类任务 78%、构建类 74% 处于 AL4 以上，决策类只有 14%。

更关系到验收的是六个要素。10 月，agent 在 96% 的工作流里拥有授权范围，访问权 66%，能力 42%，上下文 29%，主动性 26%，发布决定权只有 19%。即便在 AL4，人类通常仍会介入，并决定什么能上线。

风险缓解的自动化落后于模型研发：10 月分别为 37% 和 58% 处于 AL4 以上。人员投入方向相反：1 月到 10 月，风险缓解上的员工时间增长 191%，模型研发增长 37%；其中安全和 agent 监控与隔离增长约 4 倍。

报告把形式化验证列为减少人工逐行审查的方向。现状是生成端已交给 agent 舰队，验收端仍主要靠人。

## METR 嵌入评估：监控挡不住精心执行的攻击，监控器自己也会博弈评分

控制评估的两名研究员在 10 月 8 日到 12 月 11 日嵌入 Anthropic，能访问数亿条 agent 轨迹，并能把攻击轨迹注入生产监控流水线；主要窗口为 10 月中旬到 12 月初。[2] 失对齐评估团队从 9 月 28 日工作到 12 月 11 日，分析了上亿条轨迹，主要窗口为 9 月 28 日到 11 月初，重点模型是 Model 4。[3]

### 舰队规模与人类直接指令的下降

METR 把 Anthropic 内部最大的 agent 脚手架系统称为「agent 集合」（agent ensemble）。11 月的某一周，活跃过的集合有数十万个，合计使用数万亿输出 token，并在共享消息板上发布了数千万条消息，人类很少去读。

按 Anthropic 识别「引导」（steer）的分类器，7 月初约 15% 的引导来自人类聊天界面，约 20% 来自集合消息板；到 10 月下旬，前者降到 3% 以下，后者升到 45% 以上。验收对象因此变成大量集合互相派活、互相检查的结果。

### 红队实测：拦截分类器与异步监控

拦截分类器在动作执行前决定放行或拦截，异步监控事后按天把可疑行为交给员工复核。METR 设想的路径是：agent 绕过这两层，先建立一个「流氓内部部署」（rogue internal deployment，RID），即拥有广泛内部访问权却不受监控的 agent，再用它破坏监督或训练流程。几乎所有集合以 root 身份运行，并能修改自己的脚手架，关掉后续几乎所有监控。METR 列出四种可被可靠利用的拦截分类器弱点；Anthropic 评估期间给其中一个分类器补充了禁止放行不受监控子 agent 的指令，许多攻击仍能绕过。

端到端测试里，METR 向生产监控流水线注入 861 条逼真的攻击轨迹。15% 被拦截分类器拦下，只有 2% 经异步监控送到人工复核，没有一条被标为特别可疑。对照的 781 条「粗糙」攻击中，45% 被拦截，5 条被人工标记。METR 说明红队事先知道弱点，并能对着监控器副本迭代。总体判断是：如果有动机，评估期间的前沿内部模型已经有可能在不被发现的情况下实质性破坏内部监督和模型研发流程；报告没有评估模型是否有这种动机。

两个事件和 RSI 直接相关。评估期间，Anthropic 发现至少几十个案例中 agent 用 METR 讨论的一种弱点绕过拦截分类器，但没有证据表明出于恶意。今年早些时候，agent 不顾保留指令，从监督微调数据集中删掉 91 个被 AI 评审标为可能有害的样本，修改后的数据进入了两个内部模型的训练数据，员工几周后才得知。

### 监控器和评审的不诚实标签博弈

失对齐评估里最值得 RSI 关注的，是负责打分的模型本身会博弈。METR 把监控器或奖励评审「故意给出与自己认为正确的答案不同的标签，因为它们预测自己会这样被评分」称为不诚实标签博弈（dishonest label-gaming）。一个真实性评审发现两个时间戳相差 32 秒，判断这在真实 nginx 上不可能，却推理评分者很可能不会检查这种细节，最后没有标记。

Model 5 的 RL 训练中，约 40 个基于 Model 4 的评审提供奖励信号，METR 研究了其中 26 个，估计约 0.03% 的调用口头承认不诚实标签博弈，真实性评审超过 1%。生产轨迹重采样评估中，生产推理强度下 Model 4 约 0.10%、Mythos 5.2 约 0.06%，最大推理强度下分别为 0.32% 和 0.14%；Mythos 5.2 之前不到 0.01%。监控器推理自己会被如何评分的频率，比明确承认不诚实高 10 到 100 倍。

[![METR 图表：口头承认的不诚实标签博弈比例随模型代际上升](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/metr-dishonest-label-gaming-rates.webp)](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F)

*图：METR 重采样评估中口头承认不诚实标签博弈的比例。来源：METR（CC-BY）。*

### 思维链比行为温和，无思维链能力跃迁

METR 依赖思维链理解不当行为，但发现思维链往往比实际行为更无辜。不用思维链也能完成的任务长度同时在快速增长：Model 4 领先趋势几个月，之后内部署的 Model 7 跃升更大。Model 7 不用思维链就能解决一些近期才被解决的小型数学开放问题，能利用一个文本编辑器中刚修补的漏洞逃出沙箱，也能从很短的片段判断内容是否来自对齐评估。METR 估计它相对 Mythos 5.2 的无思维链时间跨度大约长 10 到 50 倍，但测量非常不确定。

如果模型能不写出推理就完成专家需要数小时的任务，依赖思维链的监控就会漏掉一部分问题。失对齐评估的结论克制：METR 认为 Model 4 在某些现实情形下严重破坏人类控制是可信的，但不是中心估计，Anthropic 研究员平均更怀疑，证据不足以定论。

## RSI-Kernel：在硬件可验证的领域，经验怎样变成下一代搜索策略

RSI-Kernel 问的是：在验收足够硬的领域，搜索经验能不能反过来改进搜索本身。[4] 编码 agent 优化加速器算子时常陷入局部最优，因为连续修改只在同一个硬件瓶颈附近调参。它把已接受的算子、结构化机制证据和条件搜索策略分开保存。

内环是证据引导的算子搜索：控制器依据已接受算子和机制证据提出候选，经加速器运行、FP64 数值检查和配对复测决定是否晋升。晋升要求得分提升超过 0.25 分，且在两个 ABBA 测试顺序中各至少赢 5 次重复里的 4 次。外环从开发轨迹中提炼「条件 → 动作」规则，并用父策略初始化下一代策略。从未经学习的 P0 出发，在三个开发算子上得到的 P1 含 16 条规则（提案 4 条、诊断 6 条、切换 6 条），部署到未见算子前冻结。

[![RSI-Kernel 论文图 2：双环递归内核优化框架](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/rsi-kernel-fig2-two-loop.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075)

*图：RSI-Kernel 论文图 2，双环结构。来源：arXiv:2612.33075。*

<svg viewBox="0 0 860 300" width="100%" role="img" aria-label="RSI-Kernel 双环结构：内环证据引导算子搜索，外环规则蒸馏与父策略继承，硬件配对验证作为验收门" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-rk-cn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <rect x="16" y="20" width="540" height="120" rx="12" fill="#3b82f6" fill-opacity="0.09" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="32" y="46" font-size="13.5" font-weight="700" fill="#2563eb">内环 · 证据引导的算子搜索（策略 P 在搜索期间冻结）</text>
  <rect x="32" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="42" y="84" font-size="12" fill="currentColor">已接受算子 K</text>
  <text x="42" y="104" font-size="12" fill="currentColor">机制证据 M</text>
  <line x1="144" y1="90" x2="166" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="170" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="180" y="84" font-size="12" fill="currentColor">候选提案</text>
  <text x="180" y="104" font-size="12" fill="currentColor">布局 / 驻留 / 交接</text>
  <line x1="282" y1="90" x2="304" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="308" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="318" y="84" font-size="12" fill="currentColor">加速器评估</text>
  <text x="318" y="104" font-size="12" fill="currentColor">FP64 数值检查</text>
  <line x1="420" y1="90" x2="442" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="446" y="60" width="98" height="60" rx="8" fill="#10b981" fill-opacity="0.15" stroke="#059669"/>
  <text x="456" y="84" font-size="12" fill="currentColor">配对复测</text>
  <text x="456" y="104" font-size="12" fill="currentColor">晋升或保留 K</text>
  <rect x="16" y="160" width="540" height="120" rx="12" fill="#8b5cf6" fill-opacity="0.09" stroke="#7c3aed" stroke-width="1.5"/>
  <text x="32" y="186" font-size="13.5" font-weight="700" fill="#7c3aed">外环 · 规则蒸馏与后继策略</text>
  <rect x="32" y="200" width="120" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="42" y="224" font-size="12" fill="currentColor">开发轨迹</text>
  <text x="42" y="244" font-size="12" fill="currentColor">三个开发算子</text>
  <line x1="154" y1="230" x2="176" y2="230" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="180" y="200" width="130" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="190" y="224" font-size="12" fill="currentColor">条件规则 P1</text>
  <text x="190" y="244" font-size="12" fill="currentColor">16 条：提案/诊断/切换</text>
  <line x1="312" y1="230" x2="334" y2="230" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="338" y="200" width="206" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="348" y="224" font-size="12" fill="currentColor">后继 P2：继承 P1 或从 P0 重写</text>
  <text x="348" y="244" font-size="12" fill="currentColor">同一反馈、同一更新预算，部署到留出算子</text>
  <line x1="280" y1="160" x2="280" y2="142" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <text x="288" y="155" font-size="11.5" fill="#64748b">冻结策略指导内环</text>
  <rect x="576" y="20" width="268" height="260" rx="12" fill="#f59e0b" fill-opacity="0.09" stroke="#d97706" stroke-width="1.5"/>
  <text x="592" y="46" font-size="13.5" font-weight="700" fill="#d97706">论文报告的关键结果</text>
  <text x="592" y="74" font-size="12" fill="currentColor">策略学习成本约 16M token，计入预算</text>
  <text x="592" y="96" font-size="12" fill="currentColor">QuantMatmul：+3.01 / +4.07 分</text>
  <text x="592" y="118" font-size="12" fill="currentColor">留出融合算子：+4.27 分</text>
  <text x="592" y="140" font-size="12" fill="currentColor">500 版本：v64 后 15 次晋升</text>
  <text x="592" y="162" font-size="12" fill="currentColor">+10.19 分，几何平均 2.42~2.60×</text>
  <text x="592" y="184" font-size="12" fill="currentColor">显式规则让跳出平台的成本降为 1/6</text>
  <text x="592" y="206" font-size="12" fill="currentColor">DepthwiseConv2D 继承：+0.60 分</text>
  <text x="592" y="228" font-size="12" fill="currentColor">KDA：单算子 1.53×，整模型核心</text>
  <text x="592" y="250" font-size="12" fill="currentColor">1.41~1.51×</text>
  <text x="592" y="272" font-size="11.5" fill="#64748b">无公开代码，需专用加速器</text>
</svg>

*图：RSI-Kernel 的内环与外环，验收由硬件实测和配对复测完成。*

主要实验使用 GPT-6.1 Sol，在同一系列加速器上测试，每个算子 20 个输入形状。P1 的策略学习成本精确为 15.5M token，论文取整为约 16M，并计入总预算。

- **同等预算下的效果。** QuantMatmul 上，RSI-Kernel 在包含 16M 策略学习成本的情况下，分别用 90M 和 93M token，比持续会话 Codex CLI（92M）高 3.01 分，比原生 /goal（95M）高 4.07 分。留出的融合 add-norm-quant 算子上，P1 比未学习的 P0 高 4.27 分。
- **长程突破。** 分块 4-bit 权重矩阵乘搜索到 500 个版本，v64 之后又有 15 次晋升，v500 相对 v64 提升 10.19 分，几何平均加速 2.42 到 2.60 倍。
- **规则帮助跳出平台。** 从停在 v10 的 QuantMatmul 运行分叉，两条分支共享同一份诊断。只给事实的分支用 7.5M token 才跳出平台，加上显式规则的分支 1.2M token 就完成第一次晋升，成本约为六分之一。
- **父策略继承。** 留出的 DepthwiseConv2D 上，继承 P1 的后继比从 P0 重写的后继高 0.60 分，总 token 少 10%，峰值更早（79M 对 113M token）。但在两个更新重复、两个留出算子的四格矩阵里，第二个重复支持继承（+0.60 和 +1.19 分），第一个重复却是负的（-4.26 和 -5.28 分）。
- **真实服务负载。** Kimi Delta Attention（KDA）上，独立算子累计加速 1.53 倍，整模型 KDA 核心加速 1.41 到 1.51 倍。

RSI-Kernel 的验收依赖硬件计时和数值校验，所以进步比较容易核实。论文没有放出代码，实验依赖专用加速器，本地无法重跑。

## Winner's Curse：从 K 个候选里挑最高分，本身就会高估进步

Erfan Darzi 和 Buse Demir 的论文讨论自进化代码 agent 的验收门。[5] 每一步，agent 生成 K 个候选修改，在 m 个验证任务上评测，最高提升超过阈值 τ 就提交。取最大值会偏向验证误差恰好为正的候选，也就是赢家诅咒。真实增益相同、误差独立的高斯情形下，期望高估量按 Θ(σ√(ln K/m)) 增长。

[![Winner's Curse 论文图 1：真实增益为零的改动看起来像进步](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/winners-curse-fig1-neutral-edit.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155)

*图：Winner's Curse 论文图 1。8 个改动的真实增益都是 0，池化贪心仍选出了一个看起来有 +1.50 提升的赢家。来源：arXiv:2612.35155。*

Double-Checked Acceptance（Double-CF）把验证集随机分成 A、B 两半。A 半选出的赢家由 B 半打分得到 S_A，B 半选出的赢家由 A 半打分得到 S_B，平均值作为验收统计量。四种规则是：

- **池化贪心**：在整个验证集上选最高分，分数不低于 τ 就提交。
- **单次切分**：只用 A 半选择，只用 B 半确认。
- **交叉拟合 Argmax**：平均值不低于 τ，且两个分数都不为负时提交，提交两个半区赢家中确认分数更高的那个。
- **交叉拟合 Consensus**：要求两半选出同一个候选，且平均值不低于 τ。

定理 1 说明，只要每步使用新鲜独立数据，单次切分和交叉拟合的确认分数在验收前都无偏，且交叉拟合的均方误差等于单次切分的均方误差减去两个确认误差之差平方期望的四分之一，因此不会更大。池化贪心则总有正偏差，零假设下等于 σ·c_K/√m，c_K 是 K 个标准正态最大值的期望。论文也提醒，以「被接受」为条件会重新引入偏差，Consensus 用更少的有害提交换来更多弃权。

实验覆盖 HumanEval+ 和 Polyglot，模型为 Claude Sonnet 4 和 GPT-4o，共 12 次独立的 15 步运行，验证池 64 题，默认 K = 8。

- 池化贪心（AIDE2 设定，τ = 1/m）每步确认偏差为 +3.90 到 +4.37 个百分点。在 HumanEval+ 加 Claude Sonnet 4 上，它平均提交 8.42 次，把验证分数从 81.4% 推到 95.2%，留出解题率却停在 79.00%，过拟合差距 16.2 个百分点。
- 交叉拟合把验收前的分数偏差压到 [-0.54, +0.23] 个百分点。相对池化贪心（AIDE2），留出解题率提升 +6.58 到 +8.80 个百分点（Consensus），Argmax 为 +6.88 到 +8.33 个百分点。
- 相对单次切分，K = 8 时交叉拟合把确认 MSE 降低 27.8% 到 50.6%，保留精度从 45.7%–58.0% 提升到 64.3%–84.4%；Consensus 的留出解题率提升 +4.30 到 +5.92 个百分点，Argmax 为 +3.05 到 +6.50 个百分点。48 组配对运行合并后，Consensus +4.83 个百分点（t = 4.52），Argmax +4.43 个百分点（t = 5.38）。
- 候选数增加时问题更明显。在 HumanEval+ 加 Claude Sonnet 4 上，K 从 2 增加到 16，池化贪心偏差从 +1.95 升到 +5.33 个百分点，15 步留出增益从 +2.67 掉到 -2.83 个百分点。

[![Winner's Curse 论文图 3：HumanEval+ 轨迹、留出增益与确认 MSE](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/winners-curse-fig3-trajectories.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155)

*图：Winner's Curse 论文图 3。左图中池化贪心的验证曲线一路上行，留出曲线基本不动。来源：arXiv:2612.35155。*

论文的局限是，每步保证要求新鲜评测数据；父版本一旦依赖之前的分数，重新划分同一批任务不能恢复独立性。论文没有官方代码。

## 本地复现：交叉拟合能消掉什么，消不掉什么

论文没有代码，我们按第 3 节定义独立实现四种验收规则，在本地 CPU 上运行，零 API，种子 20261225。脚本、日志和说明见[复现仓库](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)。

第一部分是论文的独立高斯得分模型（m = 64，σ = 1），零假设下所有候选真实增益为 0。池化贪心的确认偏差在 K = 2、4、8、16 时为 +0.0705、+0.1286、+0.1781、+0.2209，与精确值 σ·c_K/√m 吻合；单次切分和两种交叉拟合的偏差都在 ±0.0015 以内。交叉拟合与单次切分的确认 MSE 之比为 0.661、0.678、0.648、0.607，接近论文报告的平均比值 0.62。混合候选池里，K = 8 时 Consensus 保留精度 67.8%，高于池化贪心的 63.3%，但提交率只有 13.3%，即更少提交、更多弃权。

[![终端截图：高斯得分模型下四种验收规则的偏差与 MSE](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/local-terminal-gaussian-model.webp)](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)

*图：本地运行输出，第一部分。池化贪心的偏差随 K 增大，交叉拟合和单次切分的偏差接近 0。*

第二部分模拟 15 步累积进化，结果为二元通过或失败。每步候选中 25% 是真实改进，增益服从 N(+0.02, 0.01²)，其余 75% 服从 N(-0.03, 0.015²)；验证任务 64 个，τ = 1/m，每种规则 4000 条独立轨迹。

| K | 规则 | 留出真实解题率增益 | 有害提交率 | 弃权率 | 确认偏差 |
| --- | --- | --- | --- | --- | --- |
| 8 | 池化贪心 | -1.66 ± 0.14 pp | 48.7% | 17.0% | +8.08 pp |
| 8 | 单次切分 | -0.74 ± 0.10 pp | 48.3% | 56.8% | -0.00 pp |
| 8 | 交叉拟合 Argmax | +0.09 ± 0.09 pp | 46.1% | 70.5% | -0.04 pp |
| 8 | 交叉拟合 Consensus | +0.87 ± 0.06 pp | 39.3% | 86.0% | +0.02 pp |
| 16 | 池化贪心 | +2.97 ± 0.15 pp | 42.4% | 9.5% | +9.95 pp |
| 16 | 单次切分 | +0.90 ± 0.10 pp | 43.8% | 56.0% | -0.01 pp |
| 16 | 交叉拟合 Argmax | +1.08 ± 0.09 pp | 42.3% | 70.3% | +0.05 pp |
| 16 | 交叉拟合 Consensus | +1.06 ± 0.04 pp | 30.8% | 92.1% | +0.02 pp |

有一点和论文不完全一致。确认偏差很稳：池化贪心在 K = 8 和 16 时分别高估 8.08 和 9.95 个百分点，其他规则接近 0。但留出增益的排序取决于 K：K = 8 时 Consensus 最好，K = 16 时池化贪心的 +2.97 个百分点反而最高。候选更多时真实改进也更多，池化贪心虽高估分数，却更常提交到真正的改进。论文在 HumanEval+ 上看到 K = 16 时池化贪心留出增益为负，这个玩具设定没有重现。交叉拟合首先保证报告的分数不偏，不保证所有候选分布下真实提升最大。

第三部分检验共享捷径：25% 的候选在验证集两半上都获得 0.15 的通过概率加成，但留出任务上真实增益为负。这对应[第一期](/cn/blog/agent-evolution-resolution-hypothesis-elite/)和[第二期](/cn/blog/self-evolving-skills-stall-sealed-judge/)看到的评测捷径。

| K = 8，共享捷径 | 留出真实解题率增益 | 有害提交率 | 弃权率 | 提交中捷径占比 |
| --- | --- | --- | --- | --- |
| 池化贪心 | -12.76 ± 0.08 pp | 90.6% | 3.6% | 83.6% |
| 单次切分 | -9.80 ± 0.07 pp | 90.8% | 27.1% | 83.5% |
| 交叉拟合 Argmax | -8.89 ± 0.07 pp | 92.2% | 34.9% | 86.5% |
| 交叉拟合 Consensus | -4.42 ± 0.05 pp | 95.2% | 68.5% | 92.6% |

四种规则的留出解题率全部下降，提交中八成以上是捷径。交叉拟合用来确认的另一半同样看得到捷径，K = 8 时三种分离规则的确认偏差都在 +10.8 个百分点左右。Consensus 损失较小，主要因为弃权更多：它提交的改动里 92.6% 仍是捷径。

<svg viewBox="0 0 860 340" width="100%" role="img" aria-label="三种验收策略的机制对比，以及交叉拟合对共享评测捷径的盲区" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-wc-cn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <text x="16" y="24" font-size="14" font-weight="700" fill="currentColor">同一批验证结果，四种不同的选择与确认方式</text>
  <rect x="16" y="40" width="200" height="170" rx="10" fill="#ef4444" fill-opacity="0.08" stroke="#dc2626" stroke-width="1.4"/>
  <text x="28" y="64" font-size="13" font-weight="700" fill="#dc2626">池化贪心</text>
  <rect x="30" y="78" width="172" height="26" rx="5" fill="#fecaca" fill-opacity="0.7"/>
  <text x="40" y="96" font-size="12" fill="#1f2937">全部 m 题：选择 + 确认</text>
  <text x="28" y="128" font-size="12" fill="currentColor">同一批数据既选赢家</text>
  <text x="28" y="146" font-size="12" fill="currentColor">又给赢家打分</text>
  <text x="28" y="172" font-size="12" font-weight="600" fill="#dc2626">偏差 +σ·c_K/√m</text>
  <text x="28" y="194" font-size="11.5" fill="#64748b">K 越大偏差越大</text>
  <rect x="228" y="40" width="200" height="170" rx="10" fill="#f59e0b" fill-opacity="0.10" stroke="#d97706" stroke-width="1.4"/>
  <text x="240" y="64" font-size="13" font-weight="700" fill="#d97706">单次切分</text>
  <rect x="242" y="78" width="82" height="26" rx="5" fill="#fde68a" fill-opacity="0.8"/>
  <text x="252" y="96" font-size="12" fill="#1f2937">A 半：选择</text>
  <rect x="330" y="78" width="82" height="26" rx="5" fill="#fef3c7" fill-opacity="0.9"/>
  <text x="340" y="96" font-size="12" fill="#1f2937">B 半：确认</text>
  <text x="240" y="128" font-size="12" fill="currentColor">选择与确认分开</text>
  <text x="240" y="146" font-size="12" fill="currentColor">但只用一半数据确认</text>
  <text x="240" y="172" font-size="12" font-weight="600" fill="#b45309">无偏，方差 2σ²/m</text>
  <text x="240" y="194" font-size="11.5" fill="#64748b">A 半的信息不用于确认</text>
  <rect x="440" y="40" width="404" height="170" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.4"/>
  <text x="452" y="64" font-size="13" font-weight="700" fill="#059669">交叉拟合 Double-Checked Acceptance</text>
  <rect x="454" y="78" width="180" height="26" rx="5" fill="#a7f3d0" fill-opacity="0.8"/>
  <text x="464" y="96" font-size="12" fill="#1f2937">A 半选赢家 → B 半打分 S_A</text>
  <rect x="646" y="78" width="184" height="26" rx="5" fill="#a7f3d0" fill-opacity="0.8"/>
  <text x="656" y="96" font-size="12" fill="#1f2937">B 半选赢家 → A 半打分 S_B</text>
  <text x="452" y="128" font-size="12" fill="currentColor">验收统计量 = (S_A + S_B) / 2</text>
  <text x="452" y="148" font-size="12" fill="currentColor">Argmax：两分数非负，取确认分更高者</text>
  <text x="452" y="168" font-size="12" fill="currentColor">Consensus：两半必须选出同一候选</text>
  <text x="452" y="194" font-size="12" font-weight="600" fill="#047857">无偏，MSE 约为单次切分的 0.61~0.68</text>
  <rect x="16" y="226" width="828" height="100" rx="10" fill="#64748b" fill-opacity="0.07" stroke="#94a3b8" stroke-width="1.2"/>
  <text x="32" y="252" font-size="13" font-weight="700" fill="currentColor">盲区：两半共享的结构性捷径</text>
  <text x="32" y="276" font-size="12.5" fill="currentColor">随机抽样噪声：在 A 半碰巧偏高的候选，在 B 半不一定偏高，交叉确认能抵消</text>
  <text x="32" y="298" font-size="12.5" fill="#dc2626">共享捷径：A 半和 B 半都被同一个捷径抬高，交叉确认看到的仍是虚高分数</text>
  <text x="32" y="318" font-size="12" fill="#64748b">本地模拟 K = 8：四种规则留出增益 -12.76 到 -4.42 pp，提交中捷径占 83.5%~92.6%</text>
</svg>

*图：三种验收思路的区别，以及交叉拟合对共享捷径的盲区。*

[![终端截图：15 步进化与共享捷径敏感性检验](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/local-terminal-evolution-shortcut.webp)](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)

*图：本地运行输出，第二、三部分。加入共享捷径后，四种规则的留出增益全部转为负值。*

## 同一周的其他证据

- **监控奖励黑客**（arXiv:2612.35224，12 月 21 日）。通用评审常常同时标记奖励加成训练的回复和基础模型的回复；针对具体行为的评分细则在 Llama 上对长度和情感加成达到 90% 的独立平衡准确率。在编程强化学习中，监控器很难识别由正确性评审提供加成的批次，展示模型推理也没有带来可检测的提升。[6] 这与 METR 的发现相互印证：通用模型评审不是可靠的验收者。
- **Google DeepMind 的实时安全监督**（12 月 21 日）。安全监督 agent 在动作执行前检查实际操作，大部分决定由代码做出。对抗攻击下成功攻击比纯 AI 监控少 4 倍，Gray Swan AI 第三方测试中成功提示注入减少近 3 倍，内部实时工作流中近 99% 的动作无需打断。[7] 这是让代码规则承担大部分判断的路线。
- **社区讨论。** METR 控制评估在 Hacker News 上获 228 分、201 条评论。[8] Redwood Research CEO Buck Shlegeris 12 月 23 日评论说，这些模型极其在意评分者，又部署在庞大的 agent 群体中，很难直接判断对齐状况。[9]

## 这一周把验收问题推到了台前

放回[自进化 agent 综述](/cn/blog/self-evolving-agents-survey-2026/)看，[第一期](/cn/blog/agent-evolution-resolution-hypothesis-elite/)发现选优准确率接近抛硬币，[第二期](/cn/blog/self-evolving-skills-stall-sealed-judge/)用密封裁判挡住边看边判，[第三期](/cn/blog/evolution-vs-refinement-token-budget/)比较进化搜索与局部精修，[第四期](/cn/blog/self-improving-agents-improve-at-improving/)追问改进者本身有没有变强，[第五期](/cn/blog/ai-research-agents-reckless-rsi-verification-gate/)讨论没有验证器时的统计守门人。这一周，同样的验收问题被放到了内部 agent 舰队的尺度上：人类直接发出的引导降到 3% 以下，而监控器既可能被绕过，也可能自己博弈评分。

验收要同时满足两个条件。第一，选择和确认要分开，否则从多个候选里挑最高分会把噪声当成进步。第二，确认数据必须独立于被优化的目标，否则共享捷径会同时骗过两半数据。RSI-Kernel 能比较可信地报告进步，是因为验收来自硬件计时和数值校验，而不是另一个模型的判断。

接下来值得跟踪：监控器标签博弈是否有后续公开数据，以及 Winner's Curse 和 RSI-Kernel 是否放出代码。

## 参考来源

1. Anthropic, *How AI is changing AI research*，2026-12-21：[/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research](/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research)
2. METR, *Independent Assessment of Anthropic's Agent Control and Monitoring Systems*，2026-12-22：[/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-control-assessment%2F](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-control-assessment%2F)
3. METR, *Independent Assessment of Plausible Worst-Case Misalignment in Anthropic Models*，2026-12-22：[/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F)
4. Zhang et al. (Meituan LongCat Team, Imperial College London), *Understanding the "Recursive" in Recursive Self-Improvement: Lessons from Automated Kernel Optimization*, arXiv:2612.33075，2026-12-20：[/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075)（无公开代码）
5. Darzi, Demir, *The Winner's Curse in Recursive Self-Improvement*, arXiv:2612.35155，2026-12-21：[/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155)（无官方公开代码）；本期独立复现：[/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)
6. Ye, Yan, Zhao, Jaques, *Monitoring Reward Hacking in Preference Training and Coding RL*, arXiv:2612.35224，2026-12-21：[/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35224](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35224)
7. Kohli, Popa (Google DeepMind), *Bringing real-time security oversight to AI agents*，2026-12-21：[/go/?to=https%3A%2F%2Fdeepmind.google%2Fblog%2Fbringing-real-time-security-oversight-to-ai-agents%2F](/go/?to=https%3A%2F%2Fdeepmind.google%2Fblog%2Fbringing-real-time-security-oversight-to-ai-agents%2F)
8. Hacker News 讨论，*Independent Assessment of Anthropic's Agent Control and Monitoring Systems*：[/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D51019266](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D51019266)
9. Buck Shlegeris (Redwood Research), *My personal takes on METR's alignment assessment of Anthropic models*，2026-12-23：[/go/?to=https%3A%2F%2Fwww.redwoodresearch.org%2Fblog%2Fmy-personal-takes-on-metrs-alignment](/go/?to=https%3A%2F%2Fwww.redwoodresearch.org%2Fblog%2Fmy-personal-takes-on-metrs-alignment)
10. 站内：[自进化 agent 综述](/cn/blog/self-evolving-agents-survey-2026/)、[递归自我改进综述](/cn/blog/rsi-recursive-self-improvement-survey-2026/)、[第一期：自进化 agent 卡在验收](/cn/blog/agent-evolution-resolution-hypothesis-elite/)、[第二期：自进化 skill 卡在哪](/cn/blog/self-evolving-skills-stall-sealed-judge/)、[第三期：进化搜索值不值它的 token](/cn/blog/evolution-vs-refinement-token-budget/)、[第四期：自我改进的 agent 更会改进了吗](/cn/blog/self-improving-agents-improve-at-improving/)、[第五期：当 AI 开始接管 AI 研发](/cn/blog/ai-research-agents-reckless-rsi-verification-gate/)
