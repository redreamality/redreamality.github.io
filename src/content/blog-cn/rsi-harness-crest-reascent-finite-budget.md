---
title: "自进化系统这周交出的四份硬账单：改外壳、造题库、破 RL 平台期，以及学会改技能到底值不值"
seoTitle: "RSI 前沿 2027-01-01：RSIBench 外壳泛化、CREST 无参考答案优化、ReAscent 破 RL 遗忘平台期与有限预算技能编辑理论"
description: "RSI 前沿 2027-01-01 期三语深度解读。精读年末一周四篇硬核论文：RSIBench（2612.41450）用 100 个容器化任务测出改执行控制比改提示词更能泛化，但跨领域迁移均值可转负且 30 轮有 26 轮停滞；Meta 的 CREST（2612.47817）用无参考答案连续优化环境把 Qwen3-8B 的 CUDA 有效率从 15.0% 推到 48.8%，并证明严格超越基线门槛决定 GRPO 成败；ReAscent（2612.45062）揭示 RL 停滞源于遗忘率追上获取率，靠在轮次间插在线自蒸馏重置学习状态在六项任务全线涨分；Jiao 等人（2612.48676）给出有限预算下学习编辑技能何时跑赢冻结编辑器的充要条件。附本地零 API CPU 复现与 RSIBench 144 项单测实跑。"
pubDate: 2027-01-01T09:00:00+08:00
author: "Remy"
tags: ["rsi", "ai-agents", "agent-loop", "evaluation", "agent-harness"]
lang: "zh"
series: rsi
---

**结论先说：** 2026 年底最后一周放出的四篇论文，分别从改外壳、造题库、破 RL 平台期和有限预算理论四个切面，回答了递归自我改进（RSI）最核心的三问：改什么、谁验收、涨分是不是真的。

1. **改外壳（RSIBench，arXiv:2612.41450）**：权重冻结，让模型根据执行轨迹修改开源 Pi 编码 harness，验收交给 50 训练 / 50 留出的原生容器验证器。[1] 只改执行控制模块（Agent Loop、Coding Session、Tool Runtime）的 9 组运行在留出集全部涨分，均涨 +8.14 个百分点；只改提示词的 6 组均涨仅 +1.87 个百分点，且同一模块在不同模型上可指向相反方向。跨领域迁移极不稳定（GPT-5.6-Sol 均值 -0.89 pp），30 轮长跑里后 26 轮零通过。[1]
2. **造题库（CREST，arXiv:2612.47817）**：无参考答案、无更强教师、无外部语料，让冻结 Qwen3-8B 自己出连续优化题、写可行基线与可执行打分器，再用严格超越基线门槛的 GRPO 自训。[2] AlgoTune 贪心加速比从 1.095× 提到 1.186×（Best-of-4 达 1.295×），KernelBench-40 有效 CUDA 生成率从 15.0% 飙到 48.8%，APPS-100 与 LiveCodeBench-80 分别涨 +6.6 和 +8.5 pp；对照组的 1,200 道人类 APPS 题 RL 却把 KernelBench-40 干掉到 2.5%、AlgoTune 跌至 1.084×。[2]
3. **破平台期（ReAscent，arXiv:2612.45062）**：不加数据、不换大模型，把 Qwen3.5-9B 的 RL 停滞拆成获取率 $A$ 与遗忘率 $F$ 的净差 $S_K(\theta)=A-F$。[3] 续跑 GRPO 会因梯度干扰推高遗忘率导致倒退；每轮间先把 teacher 经在线策略蒸馏（OPD）重置回原始预训练底座，再独立跑下一轮 GRPO，在数学、代码、医疗与金融问答六项任务全线超过初始 GRPO 教师，宏平均从 80.12% 提到 83.32%（+3.20 pp）。[3]
4. **算理论账（Finite-Budget Agent Skill RSI，arXiv:2612.48676）**：把「进化技能库」与「学会编辑技能」彻底拆开，证明在相同提案预算与验收门下，只有同时满足历史诊断对比有信息量、反馈上下文后续复发、且延续价值为正，在线学习型编辑器才能在期望终值、截断命中时间与达标预算上严格跑赢冻结编辑器。[4]

| 论文与时间 | 这一步改的是什么 | 谁来验收 | 涨分是不是真的，边界在哪 |
| --- | --- | --- | --- |
| **RSIBench**（2612.41450，12-24/25） | 冻结权重，迭代修改开源 Pi harness 的 18 个模块 | 4 领域 100 容器任务（50 训练 / 50 留出），Harbor/SForge 原生验证器 | 同域留出真涨（Claude Opus 5 最高 +8.33 pp），但跨领域均值可转负，30 轮后 26 轮停滞 |
| **CREST**（2612.47817，12-30） | 冻结 proposer 造纯 Python 连续优化题、基线与打分器，基线锚定 GRPO 训 Qwen3-8B | 沙盒可执行验证器 + 同模型规格过滤器，外测 6 基准 | 外域迁移成立（8/8 种子超底座），但 60% 自造环境未过三项规格审计，限于单轮 CPU 沙盒 |
| **ReAscent**（2612.45062，12-28/29） | Qwen3.5-9B 权重：每轮 OPD 蒸馏回底座重置学习状态，再独立跑 GRPO | 6 个固定任务集的确定性答案与单测验证器 | 同数据同尺寸破 RL 平台期（六项全涨，MedXpertQA +4.79 pp），轮间有波动且需 8×H200 |
| **Finite-Budget Skill RSI**（2612.48676，12-30） | 技能库与上下文相关诊断编辑器的联合演化策略 | 执行批 / 验收批 / 排序批隔离数据流 + 统计门控 | 给出充要条件：信息性对比 + 上下文复发 + 正延续价值；「库变强」不等价于「会编辑」 |

放进站内 [自进化 agent 综述](/cn/blog/self-evolving-agents-survey-2026/) 与 [递归自我改进综述](/cn/blog/rsi-recursive-self-improvement-survey-2026/) 的坐标系看，前几期我们主要盯着「验收器漏不漏水」（如 [第一期 Resolution Hypothesis](/cn/blog/agent-evolution-resolution-hypothesis-elite/)、[第二期 SealedLoop](/cn/blog/self-evolving-skills-stall-sealed-judge/) 和 [第五期 Onus 守门人](/cn/blog/ai-research-agents-reckless-rsi-verification-gate/)），而本周四篇都在**先把验收器卡死**的前提下追问下一层问题：有了硬验证器之后，为什么系统仍会在跨领域迁移、信用分配、梯度遗忘和有限预算上撞墙？

<svg viewBox="0 0 880 270" width="100%" role="img" aria-label="2027-01-01 四条 RSI 路线对照图：改外壳、造优化环境、重置 RL 学习状态、有限预算技能编辑理论" style="display:block;margin:1.5rem auto;max-width:880px;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="8" y="8" width="864" height="254" rx="12" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="440" y="34" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">四条自进化路线的杠杆位置与硬瓶颈对照</text>
  <rect x="24" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#0284c7" stroke-width="1.6"/>
  <text x="122" y="78" text-anchor="middle" font-size="13.5" font-weight="700" fill="#0284c7">1. RSIBench 改外壳</text>
  <text x="122" y="99" text-anchor="middle" font-size="11.5" fill="currentColor" fill-opacity="0.85">杠杆：冻结权重，改 Pi 源码</text>
  <line x1="40" y1="112" x2="204" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="36" y="132" font-size="11" fill="currentColor">• 执行模块 9/9 涨 (+8.14 pp)</text>
  <text x="36" y="152" font-size="11" fill="currentColor">• 提示词 6 组均涨 +1.87 pp</text>
  <text x="36" y="172" font-size="11" fill="#dc2626">• 跨领域迁移可转负 (-0.89)</text>
  <text x="36" y="192" font-size="11" fill="#dc2626">• 30 轮后 26 轮零通过</text>
  <text x="122" y="226" text-anchor="middle" font-size="11" font-weight="600" fill="#0284c7">瓶颈：留出泛化与回归锁死</text>
  <rect x="236" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.6"/>
  <text x="334" y="78" text-anchor="middle" font-size="13.5" font-weight="700" fill="#059669">2. CREST 造优化环境</text>
  <text x="334" y="99" text-anchor="middle" font-size="11.5" fill="currentColor" fill-opacity="0.85">杠杆：无参考答案连续打分</text>
  <line x1="252" y1="112" x2="416" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="248" y="132" font-size="11" fill="currentColor">• 活跃任务供给扩至 2.8×</text>
  <text x="248" y="152" font-size="11" fill="currentColor">• CUDA 有效率 15%→48.8%</text>
  <text x="248" y="172" font-size="11" fill="currentColor">• 基线门槛救回 +38.6 分</text>
  <text x="248" y="192" font-size="11" fill="#dc2626">• 60% 校验器未过三项审计</text>
  <text x="334" y="226" text-anchor="middle" font-size="11" font-weight="600" fill="#059669">瓶颈：基线锚定与规格保真</text>
  <rect x="448" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#d97706" stroke-width="1.6"/>
  <text x="546" y="78" text-anchor="middle" font-size="13.5" font-weight="700" fill="#d97706">3. ReAscent 破平台期</text>
  <text x="546" y="99" text-anchor="middle" font-size="11.5" fill="currentColor" fill-opacity="0.85">杠杆：OPD 重置底座 + GRPO</text>
  <line x1="464" y1="112" x2="628" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="460" y="132" font-size="11" fill="currentColor">• 刻画 S_K = 获取 A - 遗忘 F</text>
  <text x="460" y="152" font-size="11" fill="currentColor">• 六任务全涨 (+3.20 pp)</text>
  <text x="460" y="172" font-size="11" fill="currentColor">• MedXpertQA +4.79 pp</text>
  <text x="460" y="192" font-size="11" fill="#dc2626">• 续跑 GRPO 反而倒退 -1.55</text>
  <text x="546" y="226" text-anchor="middle" font-size="11" font-weight="600" fill="#d97706">瓶颈：梯度干扰与遗忘抵消</text>
  <rect x="660" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#7c3aed" stroke-width="1.6"/>
  <text x="758" y="78" text-anchor="middle" font-size="13.5" font-weight="700" fill="#7c3aed">4. 有限预算技能编辑</text>
  <text x="758" y="99" text-anchor="middle" font-size="11.5" fill="currentColor" fill-opacity="0.85">杠杆：历史诊断对比学编辑</text>
  <line x1="676" y1="112" x2="840" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="672" y="132" font-size="11" fill="currentColor">• 区分「改库」与「学会改」</text>
  <text x="672" y="152" font-size="11" fill="currentColor">• 命中时间随机占优条件</text>
  <text x="672" y="172" font-size="11" fill="currentColor">• 预算节省 B_on ≤ B_fr</text>
  <text x="672" y="192" font-size="11" fill="#dc2626">• 上下文不复发则零收益</text>
  <text x="758" y="226" text-anchor="middle" font-size="11" font-weight="600" fill="#7c3aed">瓶颈：上下文复发与步长界</text>
</svg>

---

## 一、RSIBench：改执行控制能泛化，改提示词经常失灵

冻结模型权重、让 agent 读失败轨迹去改自己的脚手架源码（harness），是工程上最轻量的自进化路线。[RSIBench](https://arxiv.org/abs/2612.41450)（开源仓库 [AgentExams/RSIBench](https://github.com/AgentExams/RSIBench)，12 月 24/25 日发布，注意区别于 12 月初的 Scale Labs 旧榜单）第一次把这件事放进严格的训练/留出反事实基准。[1]

基准从四个套件筛出 100 个容器化任务，按领域对半拆成 50 训练 / 50 留出，单任务上限 3,600 秒，全用原生确定性验证器：Terminal-Bench 2.1（15/15）、EdgeBench（15/15）、DeepSWE（8/8，训练与测试仓库完全不相交）和 ScienceAgentBench（12/12）。[1] 每轮模型在训练集上收集轨迹、提出开源 Pi harness 源码补丁，只有通过训练门控的补丁进入下一轮，五轮后再到 50 个留出任务上算净提升。

### 1. 五轮留出结果：执行模块 9/9 正增长，提示词方向难控

7 个前沿模型在五轮演化后都在 50 个留出任务上拿到正收益，但差距很大：Claude Opus 5 最终 44.75%（+8.33 pp，单留出任务均摊成本 \$294.30），Kimi K3 升至 28.29%（+7.05 pp，\$57.74），GLM-5.3 为 34.74%（+3.44 pp，\$146.77），DeepSeek V4 Pro 为 34.56%（+2.67 pp，\$26.71），Claude Opus 4.8 为 35.61%（+2.44 pp，\$154.12），GPT-5.6-Sol 为 33.17%（+1.78 pp，\$61.82），GPT-5.5 仅 29.91%（+0.55 pp，\$103.72）。[1]

真正的分野在改动层位。Pi harness 共有 18 个可编辑模块，28 组主运行（140 计划轮次）里模型实际动过 11 个：Tool Runtime 被改最多（37 轮），Coding Session 通过率最高（9/17，52.9%）。[1] 按模块分组后对比极明显：

- **只改执行控制层（Agent Loop、Coding Session 或 Tool Runtime）的 9 组运行**：留出集 **9/9 全涨**，平均 **+8.14 pp**。典型例子是 Claude Opus 5 在 SWE 第 3 轮修改 `agent-session.ts`，工具调用成功且准备结束时强制重开一次会话，逐条核对原始需求并跑命令验证。该守卫在训练集 16/24 次、留出集 19/24 次运行中触发，直接在 Actionlint 任务里抓出了已提交代码的冗余版本后缀 bug。[1]
- **只改提示词层（Prompt 或 Prompt Loader）的 6 组运行**：仅 4 组上涨，平均 **+1.87 pp**。在 Science 上，Claude Opus 4.8 与 GPT-5.5 都只改了 Prompt Loader，前者涨 +11.11 pp，后者反而掉 -8.33 pp。[1] 开放式「记得复查」提示把纪律留给模型临场发挥，容易在训练集碰巧过关、换题就失灵。

![RSIBench 论文图 7：28 组主运行（140 轮）中各模型对 18 个 Pi harness 模块的编辑与验收通过分布](/assets/rsi-harness-crest-reascent-finite-budget/rsibench-module-edits.webp)
*图 1：RSIBench 原论文图 7，统计 28 组主运行里各模型编辑不同 harness 模块的频次与通过率。出处：Zhang et al., arXiv:2612.41450 [1]。*

### 2. 三个冷水反例：跨领域转负、30 轮停滞与算力账

第一，**跨领域迁移极不稳定**。把单领域演化 5 轮的 harness 冻住并测其余三领域（共 12 组有向迁移），Claude Opus 5 均涨 +5.00 pp（6 涨 4 跌 2 平），但 GPT-5.6-Sol 与 GPT-5.5 均为 5 涨 6 跌 1 平，均值分别转负至 **-0.89 pp** 和 **-0.53 pp**。[1]

![RSIBench 论文图 4：五轮演化后的跨领域迁移矩阵，非对角线显示 GPT-5.6-Sol 与 GPT-5.5 跨领域均值转负](/assets/rsi-harness-crest-reascent-finite-budget/rsibench-cross-domain-transfer.webp)
*图 2：RSIBench 原论文图 4，列为演化源领域、行为留出测试领域；蓝色为涨分，红色为掉分。出处：Zhang et al., arXiv:2612.41450 [1]。*

第二，**拉长轮数不会自动复利**。在 Terminal 上把 GPT-5.6-Sol 和 Claude Opus 5 独立跑满 30 轮，后 26 轮全部零通过：GPT-5.6-Sol 仅在第 3、4 轮过关（留出分 48.89 → 53.33，+4.44 pp），Claude Opus 5 全程未动初始版本（66.67%），两趟分别花掉 \$937 和 \$1,319。[1] 第 4 轮后训练集已有 36/45 通过，后续 17 个进入全量评估的候选里有 12 个因「已通过任务严重回归」被直接拒掉，与 [第四期](/cn/blog/self-improving-agents-improve-at-improving/) 的单调门控锁死如出一辙。

第三，**改外壳不一定比后训练省钱**。对比五轮 Terminal+SWE 的 harness 演化与 2.8425 亿 token 单轮权重更新估算（39B–300B 活跃参数），4 个模型的权重更新成本反而更低（比值从 GLM-5.3 的 0.04× 到 DeepSeek V4 Pro 的 4.03×）。GPT-5.6-Sol 五轮花 \$1,369 换 +2.90 pp，300B 单轮权重更新约 \$1,401；不过若算上先用冻结模型采满 1,780 条 Terminal 加 2,260 条 SWE 轨迹的前置采样费，还要再加 \$10,993。[1]

---

## 二、CREST：无参考答案自训，为什么基线门槛是生死线

Meta 的 [CREST](https://arxiv.org/abs/2612.47817)（Kevin Phuong，12 月 30 日）走的是权重自进化路线，但彻底抛弃了参考答案、更强教师和外部题库。[2] 传统自我出题 RL（如 AZR、R-Zero）依赖标准答案或多数投票伪标签，上限被模型当前能力锁死；CREST 利用了一个更强的不对称性：**模型写得出「怎么量化谁更好」的时间，远早于写出最优解的时间。** 冻结的初始 Qwen3-8B 作为 proposer，每次生成一道纯 Python 连续优化题的规格 $q$、可行基线 $b_0$ 和可执行连续打分器 $V$；solver 只要严格打败当前基线 $b$ 即获奖励，胜出解还能通过「目标晋升」变成更难的新基线。[2]

### 1. 外域迁移数据：为什么反超等算力人类 APPS 题 RL

Qwen3-8B 跑完 30 轮（1,050 步 GRPO，组大小 $G=8$，每轮 120 提案，8 种子均值）后，CREST-Frozen 的外测迁移很扎实：[2]

- **AlgoTune**：贪心加速比 1.095× → **1.186×**，Best-of-4 1.185× → **1.295×**（7/8 种子超底座），甚至高于预训练的 Qwen3-Coder-30B-A3B-Instruct（1.138× / 1.174×）。
- **KernelBench-40**：需编译且数值对齐 PyTorch 的有效 CUDA 率从 15.0% 跃至 **48.8% ± 3.8%**（3.3×，追平 30B 底座 52.5% 差距的 90%），不过几何平均加速比仅 1.000× → 1.004×，主要解锁的是正确性而非极致调优。
- **离散编程基准**：未训同类题，但 APPS-100 涨至 **21.6%**（+6.6 pp），LiveCodeBench-80 涨至 **29.7%**（+8.5 pp，8/8 种子胜底座，$p=0.0078$）；ClassEval 30.0%（底座 29.0%），ALE-Bench 贪心可行率 0.00 → 0.10。[2]

反观**等算力（1,050 步 GRPO）的 1,200 道人类 APPS 题 RL**：它在 APPS-100（26.5%）和 LCB-80（36.6%）上刷得更高，却在所有其他基准全线退化：AlgoTune 贪心跌至 1.084×（Bo4 跌至 1.131×），KernelBench-40 有效 CUDA 率暴跌至 **2.5%**，ALE-Bench Bo8 从 0.20 跌至 0.07，ClassEval 从 29.0% 跌至 26.0%。[2] 过拟合单一通过/失败竞赛题会挤占通用工程优化能力。

![CREST 论文图 4：CREST-Frozen 与等算力人类 APPS 题 RL 相对底座的变化对比，人类题 RL 在 AlgoTune、KernelBench-40 与 ClassEval 上全线退化](/assets/rsi-harness-crest-reascent-finite-budget/crest-vs-human-rl.webp)
*图 3：CREST 原论文图 4，对比自造连续优化环境自训与 1,200 道人类 APPS 题 RL 的外域迁移幅度。出处：Phuong, arXiv:2612.47817 [2]。*

### 2. 两组关键消融：2.8× 供给放大与基线锚定门槛

第一，**去掉参考答案把活跃任务供给放大到 2.8×**。在相同的 1,440 个提案里（3 种子均值），若要求 8B proposer 顺便写出超越基线的参考解，过审环境从 266 个锐减到 65 个（4.1× 流失）；经 8 样本筛选后能产生胜负混合信号的活跃任务只剩 54 个，而 CREST 保留了 152 个（**2.8×**）。[2]

第二，**正 GRPO 信用必须锚定在严格超越基线上**。CREST 仅对可行且 $g(y) > 10^{-6}$ 的候选给 $r(y) = 1 + 3\Delta(y)$，其余一律给 $0$。[2] 在 160 道隐藏连续优化任务（120 主任务 + 40 未见家族，8 组配对区组，关闭晋升）上，无门槛组内范围奖励在 44,800 个训练组里把 **41%** 的正优势分给了未超基线的保守输出（只因它们比崩溃输出分高），导致策略退化到 **44.9 ± 9.8**（低于底座 52.4；Qwen2.5-Coder-7B 更从 46.6 崩到 10.5）。加上严格超越门槛后，100% 正优势流向真改进，主任务飙至 **83.5 ± 5.1**（**+38.6 分**，sign-flip $p=0.0156$，bootstrap $p=0.0002$；40 未见家族 36.0 → 83.4，8/8 全胜）。[2] 而且守住门槛后，二值奖励（$\lambda=0$，82.1）与分级奖励（$\lambda=3$，82.1）几乎打平，关键在绝不给平庸解发正信用。

![CREST 论文图 6：基线锚定门槛消融，无门槛组内范围奖励把 41% 正 GRPO 优势漏给非改进输出，加门槛后跃升 +38.6 分](/assets/rsi-harness-crest-reascent-finite-budget/crest-baseline-gate-ablation.webp)
*图 4：CREST 原论文图 6，展示 44,800 个训练组里的正优势流向与 120 项隐藏优化任务得分对比。出处：Phuong, arXiv:2612.47817 [2]。*

<svg viewBox="0 0 860 230" width="100%" role="img" aria-label="CREST 基线锚定 GRPO 与无门槛组内奖励的信用分配流向对比" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-cn-crest" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor"/>
    </marker>
  </defs>
  <rect x="8" y="8" width="844" height="214" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="430" y="32" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">为什么无门槛 GRPO 会学成「躺平保平安」？</text>
  <rect x="24" y="50" width="185" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#dc2626" stroke-width="1.5"/>
  <text x="116" y="73" text-anchor="middle" font-size="12" font-weight="700" fill="#dc2626">无门槛组内范围奖励</text>
  <text x="116" y="92" text-anchor="middle" font-size="11" fill="currentColor">崩溃=0 | 抄基线=50 | 无突破</text>
  <text x="116" y="107" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.75">组内归一化仍把 50 标成最高</text>
  <line x1="209" y1="83" x2="255" y2="83" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-cn-crest)"/>
  <rect x="260" y="50" width="260" height="66" rx="8" fill="#dc2626" fill-opacity="0.08" stroke="#dc2626" stroke-width="1.4"/>
  <text x="390" y="74" text-anchor="middle" font-size="12" font-weight="700" fill="#dc2626">41% 正 GRPO 优势漏给非改进</text>
  <text x="390" y="94" text-anchor="middle" font-size="11" fill="currentColor">奖励「不报错」而非「超越基线」</text>
  <text x="390" y="109" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.75">44,800 个训练组实测统计</text>
  <line x1="520" y1="83" x2="566" y2="83" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-cn-crest)"/>
  <rect x="571" y="50" width="264" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#dc2626" stroke-width="1.4"/>
  <text x="703" y="74" text-anchor="middle" font-size="12" font-weight="700" fill="#dc2626">策略退化：44.9 ± 9.8（低于底座 52.4）</text>
  <text x="703" y="94" text-anchor="middle" font-size="11" fill="currentColor">Qwen2.5-Coder-7B 更跌至 10.5</text>
  <text x="703" y="109" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.75">不敢冒险改算法，只求稳定不崩</text>
  <rect x="24" y="136" width="185" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.5"/>
  <text x="116" y="159" text-anchor="middle" font-size="12" font-weight="700" fill="#059669">基线锚定硬门槛</text>
  <text x="116" y="178" text-anchor="middle" font-size="11" fill="currentColor">V(y) ≤ V(b₀)+10⁻⁶ → r=0</text>
  <text x="116" y="193" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.75">严格超越才给 1 + 3Δ(y)</text>
  <line x1="209" y1="169" x2="255" y2="169" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-cn-crest)"/>
  <rect x="260" y="136" width="260" height="66" rx="8" fill="#059669" fill-opacity="0.08" stroke="#059669" stroke-width="1.4"/>
  <text x="390" y="160" text-anchor="middle" font-size="12" font-weight="700" fill="#059669">100% 正优势流向真实改进</text>
  <text x="390" y="180" text-anchor="middle" font-size="11" fill="currentColor">全组没超基线则优势全零，不误导</text>
  <text x="390" y="195" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.75">构造上杜绝「抄基线躺赢」</text>
  <line x1="520" y1="169" x2="566" y2="169" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-cn-crest)"/>
  <rect x="571" y="136" width="264" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.4"/>
  <text x="703" y="160" text-anchor="middle" font-size="12" font-weight="700" fill="#059669">得分跃升：83.5 ± 5.1（+38.6 pts）</text>
  <text x="703" y="180" text-anchor="middle" font-size="11" fill="currentColor">未见 40 任务家族 36.0 → 83.4</text>
  <text x="703" y="195" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.75">sign-flip p=0.0156, 8/8 区组全胜</text>
</svg>

短板同样明确：经 30B 模型（人工校准一致性 85%，$\kappa=0.70$）审计 100 个自造环境，仅 **40%** 同时通过打分方向、硬约束与公式三项严格检查（60% 有瑕疵，有参考对照组为 61%）；虽说乘上 4.1× 产率后严格合格环境产出仍是对照组的 **2.67×**（95% CI $[1.96\times, 3.52\times]$），且 544 个胜出解里有 81.3% 在 5 个未见输入上仍赢基线、83.9% 在 2× 规模下仍赢，但 60% 的规格瑕疵率说明自造验证器的保真度仍是硬伤。[2] 此外，固定 273 题池的 CREST-Static（1.189×）与在线晋升的 CREST-Frozen（1.186×）在 AlgoTune 上仍在种子方差内打平，在线晋升的长期复利尚待更长周期验证。

---

## 三、ReAscent：插一步在线自蒸馏，打破 RL 遗忘平台期

即使题目固定、验证器无误，纯权重 RL 也会很快撞上平台期。Guanyu Wang 与 Xu Chu 的 [ReAscent](https://arxiv.org/abs/2612.45062)（12 月 28/29 日）把 $K$ 步 RL 的净进展拆成学习状态 $S_K(\theta) = A - F$（新题获取率 $A$ 减旧题遗忘率 $F$）：训练后期跨题梯度干扰推高 $F$，当 $A approx F$ 即停滞，$A < F$ 则倒退。[3]

ReAscent 的做法很干脆：**每轮结束后不在僵化的 RL 检查点上硬续跑，而是用原始预训练底座初始化新 student，经在线策略蒸馏（OPD，反向 KL 散度）接住上一代 teacher 的已学策略，再让 student 独立跑下一轮 GRPO 成为新 teacher。**[3]

在 Qwen3.5-9B（8×H200 全参微调，最大 8,192 token）上，ReAscent 在全部 6 个任务上超过收敛的初始 GRPO 教师及 Satori、RLoop、RISE 基线：[3]

| 任务 | 初始 GRPO 教师 | Satori | RLoop | RISE | ReAscent | 相对 GRPO 净增 |
| --- | --- | --- | --- | --- | --- | --- |
| **MathQA** | 88.98% | 91.26% | 91.46% | 90.72% | **92.93%** | **+3.95 pp** |
| **GSM8K** | 96.06% | 96.44% | 96.13% | 96.29% | **97.35%** | **+1.29 pp** |
| **TACO（代码）** | 75.89% | 77.98% | 78.68% | 77.55% | **80.16%** | **+4.27 pp** |
| **MedXpertQA（医疗）** | 39.39% | 42.22% | 42.98% | 41.46% | **44.18%** | **+4.79 pp** |
| **CommonsenseQA** | 87.06% | 87.71% | 87.88% | 88.12% | **88.86%** | **+1.80 pp** |
| **FinRAG（金融）** | 93.35% | 95.65% | 95.95% | 94.90% | **96.45%** | **+3.10 pp** |
| **六项宏平均** | 80.12% | 81.88% | 82.18% | 81.51% | **83.32%** | **+3.20 pp** |

![ReAscent 论文图 3：六项任务在多轮递归自我改进中的精度走势，整体阶梯上升但轮间仍有小幅波动](/assets/rsi-harness-crest-reascent-finite-budget/reascent-multiround-curve.webp)
*图 5：ReAscent 原论文图 3，展示 9 轮迭代在六项任务上的峰值曲线。出处：Wang & Chu, arXiv:2612.45062 [3]。*

消融实验直接排除了「初始 GRPO 没收敛」的怀疑：同检查点续跑 GRPO，MedXpertQA 从 39.39% 跌至 39.17%（$S_K=-0.22$），FinRAG 从 93.35% 跌至 91.80%（$S_K=-1.55$）；先经 OPD 重置再跑 GRPO，两项分别升至 41.57%（$S_K=+1.31$）和 95.40%（$S_K=+2.30$）。[3] 更新方向干预显示，OPD 重置把 MedXpertQA 遗忘率从 **9.58%** 压到 **6.42%**，把 FinRAG 遗忘率从 1.40% 压到 **0.50%**。把 OPD 换成离线 SFT 后，MedXpertQA 第 2 轮即回调（41.24% → 41.02%），FinRAG 第 3 轮回调（95.65% → 94.70%），证明在线 token 级分布对齐比模仿稀疏正确文本更保可塑性。[3]

<svg viewBox="0 0 860 220" width="100%" role="img" aria-label="ReAscent 的 OPD 重置循环与直接续跑 GRPO 的获取-遗忘机制对照" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="8" y="8" width="844" height="204" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="430" y="32" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">ReAscent 如何靠「底座重启 + OPD 巩固」扭转 S_K = A - F</text>
  <rect x="24" y="48" width="380" height="146" rx="8" fill="#dc2626" fill-opacity="0.05" stroke="#dc2626" stroke-width="1.4"/>
  <text x="214" y="70" text-anchor="middle" font-size="12.5" font-weight="700" fill="#dc2626">路径 A：直接续跑 GRPO（无重置）</text>
  <text x="40" y="96" font-size="11.5" fill="currentColor">初始教师 T₀ → 继续 GRPO 更新 → 跨题梯度干扰累积</text>
  <text x="40" y="120" font-size="11.5" fill="currentColor">MedXpertQA：获取 A=7.29%，遗忘 F=9.58%</text>
  <text x="40" y="142" font-size="11.5" font-weight="700" fill="#dc2626">学习状态 S_K = A - F = -2.29 pp（平台期→倒退）</text>
  <text x="40" y="168" font-size="11" fill="currentColor" fill-opacity="0.8">FinRAG 续跑同样从 93.35% 跌到 91.80% (-1.55 pp)</text>
  <rect x="456" y="48" width="380" height="146" rx="8" fill="#059669" fill-opacity="0.05" stroke="#059669" stroke-width="1.4"/>
  <text x="646" y="70" text-anchor="middle" font-size="12.5" font-weight="700" fill="#059669">路径 B：ReAscent（OPD 重置 + 独立 GRPO）</text>
  <text x="472" y="96" font-size="11.5" fill="currentColor">原始底座 θ₀ ← OPD 反向 KL 蒸馏 T_k → 独立跑 GRPO → T_{k+1}</text>
  <text x="472" y="120" font-size="11.5" fill="currentColor">MedXpertQA：获取 A=7.73%，遗忘压至 F=6.42%</text>
  <text x="472" y="142" font-size="11.5" font-weight="700" fill="#059669">学习状态恢复正值 S_K = +1.31 pp（9 轮爬至 44.18%）</text>
  <text x="472" y="168" font-size="11" fill="currentColor" fill-opacity="0.8">FinRAG 遗忘率压到 0.50%，9 轮爬至 96.45% (+3.10 pp)</text>
</svg>

边界也很直白：GSM8K 第 4 轮见顶（97.35%）、CommonsenseQA 第 6 轮见顶（88.86%）、MathQA 第 7 轮见顶（92.93%），表 2 报的是各轮最佳检查点；多轮重置不能消除收敛极限，且每轮回底座重走 OPD+GRPO 的算力开销不轻。它与 CREST 天然互补：CREST 扩大新任务供给，ReAscent 清理权重疲劳。

---

## 四、有限预算理论：学会编辑 Agent Skill 何时才跑赢冻结编辑器

武汉大学与香港理工大学的 Yuling Jiao、Lican Kang、Defeng Sun、Xiang Zeng（[arXiv:2612.48676](https://arxiv.org/abs/2612.48676)，12 月 30 日，63 页）补上了 Agent Skill RSI 的有限预算数学理论。[4] 文章直指一个常见混淆：**哪怕技能编辑器完全冻结，只要外层验收门和择优机制在，反复改 20 轮技能库照样变强；但这不代表 agent 「更会编辑技能」了。**

作者将每轮 $b$ 拆成互不串扰的三批数据：执行批 $I_b^{\text{run}}$（识别上下文 $z_b$）、验收批 $I_b^{\text{val}}$（接受或回退单个改动）、排序批 $I_b^{\text{rank}}$（选出下一轮技能库并给诊断方法打分以更新在线编辑器）。在相同提案预算 $H$、验收与选择规则下，论文证明（Theorems 5.4–5.7、5.10，Corollaries 5.11–5.12、5.14）：[4]

1. **一阶收益与二阶惩罚的平衡**（Theorem 5.6）：满秩排序与小步长 $\eta > 0$ 下，在线编辑器相对冻结编辑器的期望终值差满足 $\mathbb{E}[\widehat{J}_n(K_{\mathrm{on}}^{(H)})] - \mathbb{E}[\widehat{J}_n(K_{\mathrm{fr}}^{(H)})] \ge \eta \mathcal{G}_{J,n} - \eta^2 C_J$。步长过大或排序/信用误差（$\delta_s^{\text{ord}}, e_s$）偏高时，二阶项与噪声会吞噬甚至反转收益。
2. **严格跑赢的三重充要条件**（Theorem 5.6）：一阶增益为正，当且仅当存在 $0 \le r < b < H$ 与诊断方法 $j$，在冻结策略下以正概率同时发生三件事：**上下文复发**（$z_r = z_b$）、**历史对比有信息量**（$P_{r,j} > 0$）、以及**后续延续价值为正**（$S_{b,j}^J(K^{(b)}, h_b) > 0$）。[4]
3. **命中时间占优与预算节省**（Corollaries 5.11–5.12）：同条件下，截断命中时间满足随机占优 $T_{\mathrm{on}}(u) \preceq_{\mathrm{st}} T_{\mathrm{fr}}(u)$，达到成功概率 $1-\delta$ 所需的提案预算满足 $B_{\mathrm{on}}(u,\delta) \le B_{\mathrm{fr}}(u,\delta)$。
4. **拆开「库变强」与「编辑器变强」**（Corollary 5.14）：只有固定同一技能库 $K$ 和反馈 $h$ 做共同目标评测且累积足够多信息性对比，在线编辑器的权重才以高概率集中到最优诊断方法上。

![Finite-Budget Agent Skill RSI 论文图 1：主定理路线图，左侧刻画运行级终值、命中时间与提案预算优势，右侧刻画固定同一技能库时的编辑器自身能力收敛](/assets/rsi-harness-crest-reascent-finite-budget/finite-budget-roadmap.webp)
*图 6：Jiao et al. 原论文图 1，把「运行级技能库表现（左）」与「共同目标上的编辑器能力（右）」拆成两条证明主线。出处：Jiao et al., arXiv:2612.48676 [4]。*

同周发布的配角工作 [MO-GEPA](https://arxiv.org/abs/2612.41428)（12 月 24 日）把反思式提示词/程序演化拓展到多目标帕累托前沿，但结合 RSIBench 与本理论看，脱离执行控制层和上下文复发条件的提示词搜索，仍会遭遇留出衰减。[5] 这也把往期的 [SAGE 统计验收闸门](/cn/blog/sage-statistical-acceptance-gate-self-evolving-skills/) 与 [自进化 skill 卡在哪](/cn/blog/self-evolving-skills-stall-sealed-judge/) 串了起来：SAGE 管死验收批 $I_b^{\text{val}}$，而本理论给出了外层元学习器值不值得开的判据。若业务失败上下文几乎不重复，用冻结编辑器配硬验收门就是最优解。

---

## 五、本地实测与开源闭环：RSIBench 单测与核心机制 CPU 复现

我们在本地 Linux CPU 上完成了仓库核验与三套核心机制的确定性复现（`--seed 20270101`，零 API、零 GPU），并已清理开源至 [i3u8/rsi-series/2027-01-01](https://github.com/i3u8/rsi-series/tree/main/2027-01-01)（commit `961507a`）：[6]

1. **RSIBench 仓库核验与边界**：克隆 [AgentExams/RSIBench](https://github.com/AgentExams/RSIBench) 后运行 `python3 -m pytest -rs -q`，15 个测试文件在 **6.39 秒内 144 项通过、1 项跳过**（`tests/test_container_e2e.py:612: Docker daemon is not available`）。仓库内置 `pi_agent`、`claude_code_agent`、`codex_agent` 三套清单，除论文四大套件（`deepswe` 15/15、`edgebench` 15/15、`scienceagentbench` 12/12、`terminal-bench-2-1` 15/15）外还预留了 `frontier-bench`（12/12）与 `programbench`（15/15）。边界说明：完整 100 任务五轮演化需 Docker/Harbor 或 E2B 与付费模型 API，CREST 与 ReAscent 全量训练需多卡 GPU，本地 CPU 仅复现单测与核心机制。
2. **确定性 CPU 机制复现（`run_experiments.py --seed 20270101`）**：
   - **CREST 基线门槛消融**（8 配对区组 × 120 任务，$G=8$，8 轮）：底座均分 **42.84**；无门槛范围奖励把 **88.1%** 的正优势漏给未超基线输出，停在 **50.89 ± 0.99**；加严格门槛后泄漏归零（**0.0%**），跃升至 **74.89 ± 0.60**（净增 **+24.01 分**，8/8 全胜，双侧 sign-flip $p=0.0078125$）。
   - **有限预算技能编辑器三重模拟**（500 次耦合运行，$H=15$，$u=0.78$）：上下文复发且 $\eta=0.55$ 时，在线编辑器把期望终值从 0.8264 提到 **0.9310**（+0.1046），达标率从 65.8% 升至 **93.2%**，70% 达标预算从 15 轮内无解压到 **13 轮**；上下文永不复发时，两组结果**精确到小数点后四位完全一致**（0.8255 vs 0.8255，$\Delta=+0.0000$）；步长过大（$\eta=4.50$）配高噪声（0.35）时，终值优势缩水七成至 **+0.0320**。
   - **ReAscent $S_K=A-F$ 动力学**（1,000 题，4 轮）：续跑 GRPO 净状态逐轮恶化（$S_K$ -1.7 → -6.5，精度跌至 44.9%）；OPD 重置压低遗忘率后前 3 轮保持正净增（+2.2、+0.7、+0.3），推升至 63.2%。

![终端截图：本地 CPU 实跑 RSIBench pytest 144 通过 1 跳过，以及 seed=20270101 确定性复现三套机制输出](/assets/rsi-harness-crest-reascent-finite-budget/local-repro-terminal.webp)
*图 7：本地 CPU 实测终端输出截图，展示 RSIBench 144/145 单测通过与 `run_experiments.py --seed 20270101` 复现结果。源码见 [i3u8/rsi-series/2027-01-01](https://github.com/i3u8/rsi-series/tree/main/2027-01-01) [6]。*

---

## 六、工程落地的三条硬判断

1. **改 harness 优先锁死执行控制层**：RSIBench 证明在循环、会话与工具运行时加确定性复核和回归拦截最稳（9/9 正收益，+8.14 pp），演化轮数设 5 轮上限并强制查跨领域留出集，不要迷信长跑复利。
2. **自进化 RL 标配「连续可验证环境 + 严格基线门槛 + 周期性 OPD 重置」**：无参考答案能把活跃题库扩至 2.8×，但 GRPO 绝不能给未超基线的解发正信用；遇到遗忘反超获取的平台期时，经 OPD 蒸馏回底座比硬加步数有效得多。
3. **开元学习编辑器前先测上下文复发率**：只有同类失败反复出现且排序噪声可控，在线学习编辑器才能省预算；一次性长尾场景直接用冻结编辑器配硬统计验收门（见 [第五期 Onus](/cn/blog/ai-research-agents-reckless-rsi-verification-gate/) 与 [SAGE 统计验收闸门](/cn/blog/sage-statistical-acceptance-gate-self-evolving-skills/)）。

更多主线脉络可回看 [自进化 agent 综述](/cn/blog/self-evolving-agents-survey-2026/)、[递归自我改进综述](/cn/blog/rsi-recursive-self-improvement-survey-2026/) 以及往期专题：[第一期](/cn/blog/agent-evolution-resolution-hypothesis-elite/)、[第二期](/cn/blog/self-evolving-skills-stall-sealed-judge/)、[第四期](/cn/blog/self-improving-agents-improve-at-improving/)、[第五期](/cn/blog/ai-research-agents-reckless-rsi-verification-gate/)。

---

## 参考资料

1. Yuxuan Zhang, Haoxiang Cao, Weicheng Gu, Kelsey R. Allen et al., *RSIBench: Can AI Agents Improve Their Own Harnesses?*, arXiv:2612.41450，2026-12-24：<https://arxiv.org/abs/2612.41450>；开源仓库：<https://github.com/AgentExams/RSIBench>
2. Kevin Phuong (Meta), *CREST: Self-Evolving LLMs via Reference-Solution-Free Optimization Environments*, arXiv:2612.47817，2026-12-30：<https://arxiv.org/abs/2612.47817>
3. Guanyu Wang, Xu Chu, *ReAscent: Recursive Self-Improvement Beyond Reinforcement Learning Plateaus*, arXiv:2612.45062，2026-12-28：<https://arxiv.org/abs/2612.45062>
4. Yuling Jiao, Lican Kang, Defeng Sun, Xiang Zeng, *When Does Learning to Edit Agent Skills Pay Off? A Finite-Budget Theory of Recursive Self-Improvement*, arXiv:2612.48676，2026-12-30：<https://arxiv.org/abs/2612.48676>
5. MO-GEPA, *Multi-Objective Reflective Prompt and Program Evolution*, arXiv:2612.41428，2026-12-24：<https://arxiv.org/abs/2612.41428>
6. 本期本地零 API CPU 复现脚本与 README（确定性种子 `20270101`，commit `961507a`）：<https://github.com/i3u8/rsi-series/tree/main/2027-01-01>
