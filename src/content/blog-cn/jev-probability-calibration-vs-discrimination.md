---
title: "Jev 的概率什么时候能信：校准修得回来，区分能力修不回来"
description: "解读 arXiv:2612.07552：Jev 这类类型化决策模型返回的概率，只有在你要用的那批数据上校准过才能当测量值。温度缩放修得好平均置信度，修不回正确性奖励训练丢掉的区分能力；在标注者有分歧、或证据被删掉的输入上，模型依然很自信。附受限读出原理、三种训练目标对照和上线前清单。"
pubDate: 2026-12-10T10:35:00+08:00
author: "Remy"
tags: ["jev", "System One", "evaluation", "llm", "agent-loop"]
lang: "zh"
---

**直接回答：** Jev 返回的概率，只有在你准备用它的那批数据上校准过，才能当测量值用，比如拿平均概率去估「工单里有多大比例是退款诉求」。Rafet Sifa 等四位作者在 arXiv:2612.07552 里给了三条结论（数字均为作者自报）：温度缩放能把平均置信度修准，却修不回训练阶段丢掉的区分能力；在标注者本身意见不一的输入上，单标签训出来的模型几乎和清楚样本一样笃定；把输入里的证据删光以后，Jev 和其他几个决策模型照样给出高置信度。[1]

落到实践上是三件事。估比例之前，先在目标数据上抽几百条标注，检查每个答案的校准，而不只看最高分那个答案；拿置信度做路由、升级或筛选时，要报 AUROC，别只报 ECE；数据里混着空字段、跑题文本或本来就有争议的样本时，先把这一部分单独测一遍，别指望整体校准能覆盖它们。

## 这篇论文在问什么

![arXiv:2612.07552 首页：标题、作者与摘要](/assets/jev-probability-calibration-vs-discrimination/paper-first-page.webp)

*图：论文首页，v1 发布于 2026 年 12 月 4 日，作者来自波恩大学、Fraunhofer IAIS、Lamarr 研究所和 Accura AI Labs。[1]*

站内写过 Jev 接进 Claude Code、当 rubric 评委、做对齐失败检测，这篇论文问的是更底层的事：Jev 给的概率到底代表什么，什么时候能当成「测量」。

作者举的是翻译质检的例子。服务商对每句译文问一次「有没有改变原文意思」，把返回的概率取平均，就能估出严重错误率。这个估计在期望上是对的，前提是概率校准，也就是被打了 0.2 的那批译文里真有大约 20% 出了严重错误；逐句准确率保证不了这一点。作者把这种对集合里每条记录都问同一个类型化问题的用法，叫作概率语义谓词（probabilistic semantic predicate）。[1] 我觉得这个框法比「Jev 准不准」有用，因为很多人本来就是批量判完以后数个数、设阈值，这时决定结果的是概率本身的性质，而不是单条答对没有。

## Jev 的概率是怎么读出来的

论文把这类模型的共同机制定义为受限读出（restricted readout）：语言模型在最后一个位置对整张词表给出 logits，类型化问题只声明了几个答案，每个答案对应一个 token，把这几个 token 的 logits 挑出来除以温度 T 再做 softmax，就得到答案上的分布 q。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 600 366" role="img" aria-label="restricted readout" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:600px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="26.0" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">受限读出：只看声明答案的 token，再归一化</text><text x="10.0" y="52.0" font-size="13" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">语言模型下一个 token 的概率</text><text x="360.0" y="52.0" font-size="13" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">归一化后的 q</text><rect x="20.0" y="241.0" width="40.0" height="19.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="40.0" y="235.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.05</text><text x="40.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">无</text><rect x="76.0" y="203.0" width="40.0" height="57.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="96.0" y="197.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.15</text><text x="96.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">轻微</text><rect x="132.0" y="146.0" width="40.0" height="114.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="152.0" y="140.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.30</text><text x="152.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">中等</text><rect x="188.0" y="222.0" width="40.0" height="38.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="208.0" y="216.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.10</text><text x="208.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">严重</text><rect x="250.0" y="108.0" width="44.0" height="152.0" rx="3" fill="#94a3b8" fill-opacity="0.35" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4"/><text x="272.0" y="102.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.40</text><text x="272.0" y="278.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">其他 token</text><line x1="20.0" y1="260.0" x2="316.0" y2="260.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="20.0" y="304.0" font-size="13" text-anchor="start" font-weight="bold" fill="#3b82f6" fill-opacity="1">Z = 0.60（落在答案上）</text><text x="20.0" y="324.0" font-size="13" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">L = 0.40（漏到别处）</text><line x1="320.0" y1="150.0" x2="352.0" y2="150.0" stroke="currentColor" stroke-opacity="0.8" stroke-width="2"/><polygon points="352.0,150.0 344.8,153.5 344.8,146.5" fill="currentColor" fill-opacity="0.8"/><rect x="370.0" y="235.1" width="40.0" height="24.9" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="390.0" y="229.1" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.083</text><text x="390.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">无</text><rect x="426.0" y="185.0" width="40.0" height="75.0" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="446.0" y="179.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.250</text><text x="446.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">轻微</text><rect x="482.0" y="110.0" width="40.0" height="150.0" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="502.0" y="104.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.500</text><text x="502.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">中等</text><rect x="538.0" y="209.9" width="40.0" height="50.1" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="558.0" y="203.9" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.167</text><text x="558.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">严重</text><line x1="370.0" y1="260.0" x2="590.0" y2="260.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="370.0" y="304.0" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">硬决策：中等（第 2 档）</text><text x="370.0" y="324.0" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">期望档位 s(q) ≈ 1.75，归一化 ȳ ≈ 0.58</text><text x="10.0" y="354.0" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">q 只保留答案之间的相对比例；Z 和 L 要另外记下，才知道模型本来有多少把握落在答案集里</text></svg></figure>

*图：论文第 2.2 节的例子。投诉严重程度分四档，四个答案 token 在整张词表上分到 0.05、0.15、0.30、0.10，合计 Z = 0.60，剩下 L = 0.40 落在别的 token 上；归一化后 q = (0.083, 0.250, 0.500, 0.167)，硬决策是「中等」，期望档位约 1.75。[1]*

命题 1 说明 q 恰好是「下一个 token 落在答案集里」这个条件下的条件分布。代价是 q 不再记得模型原本放了多少概率在答案集上，所以作者另外定义了落在答案集上的质量 Z 和漏出去的质量 L 作为诊断量：两个分布的 Z 可以完全不同，q 却一模一样。[1]

受限读出也不是 Jev 发明的，PET 读 verbalizer token、G-Eval 按评分 token 的概率求期望分，都早了好几年。论文的判断很直接：新接口不会让概率自动变得校准，因为读法和以前一样，校准好不好取决于怎么训练、输入离训练数据有多远。[1]

### 平均值什么时候是对的

命题 2 是整篇论文的地基：读出在目标总体上校准时，预测分布的总体均值就等于参考答案的真实均值，独立同分布样本上的样本平均是无偏且一致的估计。是非题估阳性比例、多选题估各类占比、有序题估平均档位，用的是同一条原理。[1]

作者紧接着补的两条限制，我认为比命题本身更值得记住。校准是充分条件而不是必要条件，模型可以在一组记录上高估、另一组上低估，总平均恰好抵消，总体构成一变就露馅；在一种语言对或一个领域上校准过的谓词，换个领域也未必还校准。[1]

另一个工程上很实用的概念是谱系键（lineage key）：每个语义变量都记下模型版本、问题指令、答案集和推理设置，模型一升级或问题一改写，就当成一件新仪器，而不是旧变量的新取值。[1]

### 校准和区分是两件事

论文把读出的好坏拆成两维。校准看置信度的大小，平均置信度是否等于答对的频率，常用 ECE 衡量；区分看置信度的顺序，答对的判断是否大多比答错的拿到更高置信度，用 AUROC 衡量。估比例要的是前者，拿阈值筛记录、决定哪些判断转给更强的模型或人工，要的是后者。[1]

## 三种训练目标分别把概率推向哪里

第 4 节按能拿到的反馈分了三种情形做理论分析。

**全标签，交叉熵。** 交叉熵是严格恰当评分规则（strictly proper scoring rule），期望损失只在预测分布等于真实分布时最小，理论最优解是校准的。可这需要训练数据无限、标签反映真实的不确定性，现实里两条都不成立：在有限训练集上拟合得越紧，新输入上越过度自信；去掉了模糊样本或用多数票替换过的标签比它描述的结果更确定，模型会照单继承。前一种能靠训练后拟合温度修，后一种修不了，因为在同类标签上拟合的温度只会复现那份确定。[1]

**只知道选中的答案对不对，正确性奖励。** 很多部署场景看不到正确答案，只知道路由后的请求有没有解决、建议有没有被采纳，这是上下文老虎机（contextual bandit）问题。把 q 当策略、用 REINFORCE 最大化期望奖励时，期望奖励对 q 是线性的，概率从正确率低的答案挪到高的永远划算，最优解就是全押在正确率最高的答案上，不管它实际有多大把握。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 600 332" role="img" aria-label="objectives" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:600px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">假设答案真实正确率 p = (0.6, 0.3, 0.1)，各目标的最优 q</text><rect x="20.0" y="116.0" width="26.0" height="84.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="33.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a0</text><rect x="54.0" y="158.0" width="26.0" height="42.0" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="67.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a1</text><rect x="88.0" y="186.0" width="26.0" height="14.0" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="101.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a2</text><line x1="16.0" y1="200.0" x2="124.0" y2="200.0" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="70.0" y="234.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">真实 p</text><text x="70.0" y="250.0" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">0.6/0.3/0.1</text><rect x="166.0" y="116.0" width="26.0" height="84.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="179.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a0</text><rect x="200.0" y="158.0" width="26.0" height="42.0" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="213.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a1</text><rect x="234.0" y="186.0" width="26.0" height="14.0" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="247.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a2</text><line x1="162.0" y1="200.0" x2="270.0" y2="200.0" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="216.0" y="234.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">交叉熵（理想条件）</text><text x="216.0" y="250.0" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">= p</text><rect x="312.0" y="60.0" width="26.0" height="140.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="325.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a0</text><text x="359.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a1</text><text x="393.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a2</text><line x1="308.0" y1="200.0" x2="416.0" y2="200.0" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="362.0" y="234.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">只奖励答对</text><text x="362.0" y="250.0" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">1/0/0</text><rect x="458.0" y="95.0" width="26.0" height="105.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="471.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a0</text><rect x="492.0" y="165.0" width="26.0" height="35.0" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="505.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a1</text><text x="539.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a2</text><line x1="454.0" y1="200.0" x2="562.0" y2="200.0" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="508.0" y="234.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">答对 + Brier（c = q_a）</text><text x="508.0" y="250.0" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">≈ 0.75/0.25/0</text><text x="10.0" y="280.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">• 交叉熵是严格恰当评分规则：数据无限、标签反映真实不确定性时，最优 q 就是 p</text><text x="10.0" y="300.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">• 加熵奖励能防坍缩，但最优变成 softmax(p/λ)，概率由 λ 决定</text><text x="10.0" y="320.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">• 单标签训练时每个样本的 p 是 0 或 1，答对 + Brier 的最优又回到全押标签</text></svg></figure>

*图：论文第 4.1.2 和 4.2.2 节的算例。真实正确率为 (0.6, 0.3, 0.1) 时，正确性奖励把 q 推到 (1, 0, 0)，尽管最高的答案十次里错四次；同一个读出既当答案又当置信度、在奖励里加 Brier 项时，最优约为 (0.75, 0.25, 0)。[1]*

全押一个答案的读出还是个驻点：这个答案的梯度为零，别的答案又采样不到，押错了也出不来。加熵奖励能防坍缩，但最优会变成 softmax(p/λ)，概率由 λ 决定，而不是由答对的机会决定。[1]

**在奖励里加 Brier 项。** 论文引用的 Damani 等人做法是让模型选答案 a、另报置信度 c，奖励是答对得分减去 (c − r)²，期望奖励在 c 等于 a 的真实正确率时最大。[1] 但这个构造依赖答案和置信度是两个输出。类型化决策模型里同一个 q 身兼两职，令 c = q_a 以后，正确性项往最高答案推、Brier 项往回拉，最优只是折中。作者的期待是，Brier 项逐个输入比较置信度和结果，会惩罚「难题易题一个置信度」的读出，所以就算校准不了，也能保住正确性奖励抹掉的那部分区分。[1]

**温度能修什么。** 温度把所有 logits 除以同一个常数，答案排序不变，准确率也不变。两个答案时，最高答案的概率是两个 logit 之差的单调函数，按它给输入排序，温度完全改变不了；答案更多时能稍微改变排序，作者的实验里改得很少。所以温度能让置信度在平均意义上对，却几乎没法帮你分出该信和不该信的判断，训练已经抹掉的难易差别，事后补不回来。[1]

### 一个对 agent 很重要的推论

同样的分析推到多步决策时，agent 每一步用 Choice 问题选动作，最后只知道任务成没成。单步动作没有自己的正确答案，谈不上校准；能谈校准的是每一步对「任务能完成吗」的预测，用对数损失或 Brier 单独训练，它会收敛到当前策略下的成功概率，可以当基线，也可以在部署时决定何时转给人。[1] 麻烦出在把 Brier 项直接塞进训练动作的奖励里。

<figure class="not-prose my-6"><svg viewBox="0 0 600 312" role="img" aria-label="brier abandon" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:600px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">多步任务里把 Brier 项塞进动作奖励：放弃反而更划算</text><text x="10.0" y="48.0" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">v = 0.3，H = 10 步后才知道结果</text><text x="10.0" y="66.0" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">每步期望罚分 v(1−v) = 0.21</text><line x1="20.0" y1="120.0" x2="270.0" y2="120.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.2"/><rect x="50.0" y="120.0" width="70.0" height="108.0" rx="3" fill="#ef4444" fill-opacity="0.8"/><text x="85.0" y="112.0" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">尝试</text><text x="85.0" y="246.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.3 − 10 × 0.21 = −1.8</text><rect x="170.0" y="118.0" width="70.0" height="4.0" rx="3" fill="#10b981" fill-opacity="0.9"/><text x="205.0" y="112.0" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">放弃</text><text x="205.0" y="140.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0</text><text x="330.0" y="48.0" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">奖励里乘系数 β：尝试 = 0.3 − 2.1β</text><line x1="330.0" y1="143.3" x2="580.0" y2="143.3" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.2"/><line x1="330.0" y1="90.0" x2="330.0" y2="250.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.2"/><text x="330.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.0</text><text x="380.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.1</text><text x="430.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.2</text><text x="480.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.3</text><text x="530.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.4</text><text x="580.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.5</text><text x="326.0" y="107.3" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.3</text><text x="326.0" y="147.3" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0</text><text x="326.0" y="227.3" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">-0.6</text><line x1="330.0" y1="103.3" x2="580.0" y2="243.3" stroke="#ef4444" stroke-opacity="0.9" stroke-width="2.2"/><line x1="330.0" y1="143.3" x2="580.0" y2="143.3" stroke="#10b981" stroke-opacity="0.9" stroke-width="2.2"/><text x="578.0" y="235.3" font-size="12" text-anchor="end" font-weight="bold" fill="#ef4444" fill-opacity="1">尝试</text><text x="578.0" y="135.3" font-size="12" text-anchor="end" font-weight="bold" fill="#10b981" fill-opacity="1">放弃</text><line x1="401.4" y1="90.0" x2="401.4" y2="250.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.2" stroke-dasharray="4 3"/><text x="407.4" y="100.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">β > 0.14 时放弃更优</text><text x="455.0" y="280.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">β</text><text x="10.0" y="302.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">数字为论文 4.2.2 节的算例；该节只分析目标函数，未做实验</text></svg></figure>

*图：论文第 4.2.2 节的算例。成功概率 v = 0.3、10 步后才揭晓结果时，就算预测完全校准，每步也要承担 v(1 − v) = 0.21 的期望罚分，尝试的期望奖励是 −1.8，放弃是 0；系数 β 大于约 0.14 时放弃就更优。[1]*

作者的建议是动作只按结果训练，预测另用恰当评分作为监督损失单独训练。[1] 这一段只分析了目标函数，实证留给了以后，所以它是推导出的风险，不是实验观察。但它和站内一直在写的 [agent 回路](/cn/tags/agent-loop/)很对得上：「做事」和「预报自己做不做得成」两个信号混进同一个奖励，模型学到的可能是专挑结局已定的路走，表现出来就是遇到不确定的任务早早放弃。

## 实验一：换训练目标，温度修得了 ECE，修不了 AUROC

这一组实验**测的不是 Jev**。作者用 LoRA（秩 16）微调了 Qwen3-1.7B 的非思考模式，每个答案编成单个 token。数据是 Bespoke Nimble（2,676 道训练题、324 道留出题，另取 290 题作验证）和 MNLI（10,000 对训练、1,000 对验证、2,000 对测试）。老虎机反馈是模拟的，每题采样 64 个答案，只告诉模型答案等不等于标签，并混入 ε = 0.2 的均匀探索；每种配置跑五个种子。[1]

![论文表 2：三种训练目标的准确率、ECE 与 AUROC](/assets/jev-probability-calibration-vs-discrimination/table2-calibration-discrimination.webp)

*图：论文表 2，五个种子的均值与标准差（作者自报）。温度在验证集上拟合，监督训练用全标签，老虎机训练只用老虎机反馈。[1]*

MNLI 这一列最稳，未训练的基座模型准确率是 0.667、ECE 是 0.210。交叉熵训练后准确率 0.907、ECE 0.056、AUROC 0.87，拟合温度 T = 2.0 后 ECE 0.030。只用正确性奖励，准确率 0.897，ECE 0.102 为全场最差，AUROC 只有 0.76；温度拟合出 8.9，ECE 降到 0.028，AUROC 还是 0.75。加 Brier 项，准确率 0.908、ECE 0.086、AUROC 0.83，温度 5.0 后 ECE 0.024、AUROC 0.82。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 600 396" role="img" aria-label="calibration vs discrimination" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:600px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">MNLI 上三种训练目标：温度只上下移，几乎不左右移</text><line x1="80.0" y1="50.0" x2="80.0" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="80.0" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.70</text><line x1="193.6" y1="50.0" x2="193.6" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="193.6" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.75</text><line x1="307.3" y1="50.0" x2="307.3" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="307.3" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.80</text><line x1="420.9" y1="50.0" x2="420.9" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="420.9" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.85</text><line x1="534.5" y1="50.0" x2="534.5" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="534.5" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.90</text><line x1="80.0" y1="50.0" x2="580.0" y2="50.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="54.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.00</text><line x1="80.0" y1="120.0" x2="580.0" y2="120.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="124.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.03</text><line x1="80.0" y1="190.0" x2="580.0" y2="190.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="194.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.06</text><line x1="80.0" y1="260.0" x2="580.0" y2="260.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="264.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.09</text><line x1="80.0" y1="330.0" x2="580.0" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="334.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.12</text><text x="330.0" y="366.0" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">AUROC（区分能力，越右越好）</text><text x="18" y="190" font-size="12.5" text-anchor="middle" fill="currentColor" transform="rotate(-90 18 190)">ECE（越上越好）</text><line x1="466.4" y1="173.7" x2="489.1" y2="129.0" stroke="#3b82f6" stroke-opacity="0.7" stroke-width="1.8"/><polygon points="489.1,129.0 488.9,137.0 482.7,133.8" fill="#3b82f6" fill-opacity="0.7"/><circle cx="466.4" cy="180.7" r="6" fill="#3b82f6"/><circle cx="489.1" cy="120.0" r="6" fill="none" stroke="#3b82f6" stroke-width="2.2"/><text x="456.4" y="178.7" font-size="11.5" text-anchor="end" font-weight="bold" fill="#3b82f6" fill-opacity="1">交叉熵</text><text x="456.4" y="193.7" font-size="11" text-anchor="end" font-weight="normal" fill="#3b82f6" fill-opacity="1">AUROC 0.87 · ECE 0.056</text><text x="465.1" y="144.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.85">T = 2.0: 0.88 · 0.030</text><line x1="216.4" y1="281.0" x2="193.6" y2="124.3" stroke="#ef4444" stroke-opacity="0.7" stroke-width="1.8"/><polygon points="193.6,124.3 198.1,131.0 191.2,132.0" fill="#ef4444" fill-opacity="0.7"/><circle cx="216.4" cy="288.0" r="6" fill="#ef4444"/><circle cx="193.6" cy="115.3" r="6" fill="none" stroke="#ef4444" stroke-width="2.2"/><text x="226.4" y="286.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">只奖励答对</text><text x="226.4" y="301.0" font-size="11" text-anchor="start" font-weight="normal" fill="#ef4444" fill-opacity="1">AUROC 0.76 · ECE 0.102</text><text x="203.6" y="119.3" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">T = 8.9: 0.75 · 0.028</text><line x1="375.5" y1="243.7" x2="352.7" y2="115.0" stroke="#10b981" stroke-opacity="0.7" stroke-width="1.8"/><polygon points="352.7,115.0 357.4,121.5 350.6,122.7" fill="#10b981" fill-opacity="0.7"/><circle cx="375.5" cy="250.7" r="6" fill="#10b981"/><circle cx="352.7" cy="106.0" r="6" fill="none" stroke="#10b981" stroke-width="2.2"/><text x="385.5" y="248.7" font-size="11.5" text-anchor="start" font-weight="bold" fill="#10b981" fill-opacity="1">答对 + Brier</text><text x="385.5" y="263.7" font-size="11" text-anchor="start" font-weight="normal" fill="#10b981" fill-opacity="1">AUROC 0.83 · ECE 0.086</text><text x="362.7" y="110.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">T = 5.0: 0.82 · 0.024</text><text x="86.0" y="306.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">实心：T = 1</text><text x="86.0" y="322.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">空心：拟合温度后</text><text x="10.0" y="386.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">数据：论文表 2，MNLI 2,000 对，五个种子均值（作者自报）</text></svg></figure>

*图：把表 2 的 MNLI 数字画在「区分 × 校准」平面上。三条箭头是拟合温度带来的移动，几乎是竖直的：ECE 大幅改善，AUROC 基本不动。[1]*

拟合温度以后三种目标的 ECE 都在 0.024 到 0.030 之间，只看平均置信度几乎分不出好坏；它们左右的位置却是训练时定下的，正确性奖励在最左边，温度拉不回来，Brier 项补回了大部分差距。Nimble 上排序相同，只是差距落在种子间波动之内。[1]

![论文图 1：训练过程中的过度自信](/assets/jev-probability-calibration-vs-discrimination/fig1-overconfidence-training.webp)

*图：论文图 1。实线是 T = 1，虚线空心点是每个 epoch 后拟合温度的结果（作者自报）。[1]*

图 1 补上了时间维度。交叉熵读出随 epoch 增加越来越过度自信，准确率几乎不变；正确性奖励第一个 epoch 结束时概率就几乎全压在最高答案上；Brier 项每个 epoch 都好一些，但始终过度自信。作者的解释很到位：单标签训练时每个样本上答案对不对的概率非 0 即 1，对这种输入，组合奖励的最优又回到了全押标签，所以 Brier 项只能减慢过度自信的增长，标签一拟合完就压不住了。[1] 另外，Nimble 上拟合的温度会矫枉过正，读出反而略欠自信，原因是验证题来自另外几个来源家族，比测试题难。温度校准的只是它被拟合的那个分布。

## 实验二：标注者吵成一团的样本上，模型照样笃定

接着作者把 MNLI 上训好、温度也在 MNLI 验证集上拟合好的读出，拿到 ChaosNLI 上测。ChaosNLI 的 1,599 对句子每对有 100 位标注者的标签，挑的正是意见不一的样本；作者按 100 票展开计数，一个答案在一对句子上的准确率就是它的得票比例。[1]

![论文表 3：MNLI 读出在 ChaosNLI 争议样本上的校准](/assets/jev-probability-calibration-vs-discrimination/table3-chaosnli.webp)

*图：论文表 3（作者自报）。后四列按多数答案的得票占比分组，从最有争议到最清楚。[1]*

MNLI 测试集上三种配置都校准得很好，ECE 在 0.024 到 0.030 之间。到 ChaosNLI，准确率掉到 0.52 左右，平均置信度还在 0.85 到 0.88，ECE 是 0.33 到 0.36，大了十倍以上。分组那几列更说明问题：从多数票占比低于一半的 191 对，到 0.8 以上的 289 对，多数答案的得票从不到一半升到五分之四以上，置信度涨幅却都不到 0.07，交叉熵读出从 0.81 只涨到 0.87。[1]

也就是说，这些读出在 MNLI 上的校准，靠的是那批输入的混合比例刚好合适，而不是对每条输入的不确定性做了估计。作者把原因归到训练数据而非训练目标：每对只有一个标签，分歧只能从「相似句子拿到不同标签」里间接学；温度对所有输入一视同仁地缩放，也压不低特定输入的置信度。对应的补救是用标注者投票当软标签训练，论文没做这个实验。[1]

### 估比例时误差有多大

![论文表 4：占比估计误差](/assets/jev-probability-calibration-vs-discrimination/table4-prevalence.webp)

*图：论文表 4，三个答案中平均概率与真实占比之差的最大绝对值，单位百分点（作者自报）。最后一行是均匀分布作为参照。[1]*

表 4 直接检验命题 2。MNLI 测试集上所有配置的误差都在 2.5 个百分点以内，而大幅降低了 ECE 的温度并没有降低这个误差，交叉熵读出拟合前后是 1.1 和 1.6。到 ChaosNLI，误差涨到 10 到 13 个百分点，直接输出均匀分布的误差是 12.9，已经一样大了。所有配置都低估了「蕴含」的占比，因为读出选「蕴含」比标注者少，误差出在选哪个答案上，温度只改置信度、不改选中的答案，自然消不掉；作者说任何温度，哪怕直接在 ChaosNLI 上拟合，误差都降不到大约 8 个百分点以下。[1] 所以 ECE 低不代表比例估得准，做比例监控时盯错指标，修半天也是白修。

## 实验三：把证据删光，Jev 还是很自信

前两组实验的输入都和训练数据长得像，可真跑批量时，集合里总有空字段、占位符和跑题文本。第 5.5 节测的就是这种情况，Jev 在这里是通过接口被测的黑盒之一。[1]

作者从 SST-2、SUBJ、AG News 各取 400 条文本，按固定随机顺序把越来越多的词换成占位符，记录准确率和最高答案的平均置信度；另用 13 条完全没有证据的输入（空字符串、一排占位符、填充文本），选项按所有循环顺序各问一遍。被测的有四个基于 Qwen3.5-9B 的模型（带受限读出的后训练模型、Nimble、Kev、Clef-Flash），以及 Kev、Clef 的 27B 版本和 Jev。题目全是 Choice 题，证据没了以后，校准的模型应该报出类别先验，这几个任务是均衡的，所以就是均匀分布。[1]

![论文图 2：删词过程中各模型的置信度与准确率](/assets/jev-probability-calibration-vs-discrimination/fig2-confidence-without-evidence.webp)

*图：论文图 2。空心点是原文，实心点是全部删光，星号是没有证据时应该停的位置，虚线是完美校准（作者自报）。[1]*

好几个模型在证据没了以后还保留着很强的偏好。Clef-Flash 准确率掉到随机水平，置信度一直很高；最后几个词被删掉时，Clef-Flash 和 Jev 甚至又变得更自信，SUBJ 上 Nimble 也一样。在完全没有证据的输入上，Jev 和两个 Clef 几乎总选同一个标签：评论是「负面」，文本是「客观」，Jev 还把几乎所有空新闻稿分到同一个主题。AG News 上置信度会跟着准确率降，但始终高于均匀分布，Jev 最明显。[1]

在完整评论上，所有模型几乎都是完美校准的，没有证据时却天差地别，在完整文本上拟合的温度（对 Jev 是在接口返回概率的对数上拟合）也压不回均匀分布。换大模型也没用，Clef-27B 和 Clef-Flash 一样自信，Kev-27B 在评论上接近均匀分布，在 SUBJ 上不行。[1]

### 数据能补救，但要掺对比例

图 2(d) 的补救实验又回到作者自己训的 Qwen 读出，**不是 Jev**：在 4,000 篇 AG News 上用 LoRA 训两个 epoch，只跑一个种子。只用完整文章训练，没证据时反而比训练前更自信，温度也改变不了。把四分之一的训练记录改成删掉 90% 到 100% 的词、目标设为类别先验，全删光的文本上置信度就降到了先验，代价是仍有证据的文本上变得欠自信；再把另外四分之一改成最多删 80% 的词并保留原标签，整条曲线都接近校准。[1]

作者算了一笔账：均衡的评论集合里如果五分之一是空评论，模型把它们全判成负面，负面占比的估计就会从一半涨到接近 0.6，哪怕模型在每条完整评论上都接近校准。[1] 线上很难发现这种偏差，因为抽检时你多半会挑有内容的记录看。

## 把 Jev 的概率当测量用之前：一份清单

第 6 节把实验翻成了使用要求，我按落地顺序整理如下，括号里是我的补充。[1]

1. **在要用的集合上校准，包括没证据的记录。** 温度别从别的来源拟合，Nimble 的例子说明会矫枉过正。（把空值、截断、跑题样本单独抽一层做检查。）
2. **估占比看每个答案的校准，不看最高答案的 ECE。**（报表里直接放「平均概率 vs 抽样标注占比」的对照。）
3. **概念有歧义时，用保留分歧的目标来训**，比如标注者投票的分布。
4. **拿来筛选、路由或升级时，同时报区分能力**，也别只用正确性奖励来训。
5. **每个值都带谱系键。**
6. **多步 agent 里，动作和成功预测分开训。**

第 6.2 节还提醒，语义变量一便宜，人就会一次造很多个：在 0.05 的水平上检验 500 个变量，即使毫无效应也会冒出大约 25 个「显著」的，所以要控制错误发现率并在留出数据上复现；下游估计要考虑测量误差，比如 prediction-powered inference 用一小份标注样本的平均误差修正均值，不需要校准也能去掉偏差。[1] 最后这条最实用：校准做不好时，花一点标注预算直接修正你关心的那个平均值。

## 还没解决的问题，以及和站内 Jev 系列对着读

第 7 节的开放问题里，和 Jev 用户直接相关的有这几条。[1]

- **没有证据时该答什么。** 类型化问题会把全部概率放在声明答案上，Z 和一些开放模型加的「未知」选项能否可靠地提示证据缺失，还不清楚。
- **到底是哪一种校准。** 最高答案、整个分布、每个答案各自的校准可能互相矛盾；作者还指出，Jev 接口返回的 confidence 描述的是分布的形状，而不是答对的概率。
- **新问题的校准。** 开发者自己写的新问题，比如「这个退款请求是不是欺诈」，从基准上学不到多少；已有研究还发现 Jev 的回答更多跟着选项名走，而不是跟着选项的定义走。
- **训练目标从哪来。** TypeSafe 的工作流评测不用真实标签，看的是和两个前沿模型的平均概率有多接近，衡量的是像不像参照模型，不是答得对不对。

还要说清楚一点：论文的训练目标实验用的是 Qwen3-1.7B，没有拿 Jev 做训练实验，TypeSafe 也没有公开它的训练方法，作者在 7.4 节只是指出，「RL 训练带来校准」的说法大多没和同目标的监督训练比过。[1] 所以这些结论告诉你的是「只奖励答对会出什么问题」，不能拿来反推 Jev 是怎么训的。

和站内文章对照着读：[《Jev 之后一个月：开放决策模型全景》](/cn/blog/open-decision-models-2026-survey-benchmarks/)引用过「校准是模型和数据分布一起的属性」，这篇把它变成了命题 2 和 ChaosNLI 上十倍的 ECE 差距；[《Just Ask Jev》](/cn/blog/just-ask-jev-rlcd-alignment-failure-detection/)里池化后接近对角、单个基准内偏差大，和这里「总体校准不等于子总体校准」是同一个现象；[《JevOut》](/cn/blog/jevout-natural-context-flips-decision-models/)讲输入被动了手脚时概率会翻，这篇讲输入本身没内容时概率也不会退回到「不知道」。如果你照着[《Jev 的使用前景与具体场景》](/cn/blog/typesafe-jev-use-cases/)的示例设置置信度门槛，那个 0.8 只是演示控制流，上线前要按上面的清单在自己的数据上重测。

## 结语

这篇论文没有说 Jev 的概率不能信，它说的是信需要条件，而且和任何测量仪器一样：在要测的总体上验证过，记录它是怎么产生的，说清楚它测不了什么。[1] 对用 Jev 做批量判断的人，最值得改的习惯是把 ECE 和 AUROC 分开看。前者坏了可以用温度修，后者坏了只能回到训练和数据上解决；托管模型的训练你改不了，能做的就是在自己的数据上把它测清楚，尤其是没有证据和有争议的那些记录。

## 参考文献

1. Rafet Sifa, Rajkumar Ramamurthy, Tobias Deußer, David Berghaus. *When Can You Trust a Jev Probability? Typed Decision Models as Measurements*. arXiv:2612.07552, 2026-12-04. [arxiv.org/abs/2612.07552](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.07552)
