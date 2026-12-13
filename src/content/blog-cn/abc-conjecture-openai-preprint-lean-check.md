---
title: "abc 猜想与 OpenAI 的 82 页预印本：Lean 过了独立检查，同行评议还在后面"
description: "OpenAI 在 openai/math 仓库放出 82 页预印本《The abc conjecture》，声称证明 abc 猜想并给出显式界。本文从 rad(abc) 和质量的具体数字讲起，梳理 abc 的后果、Mochizuki 与 Scholze–Stix 的争论，读预印本的主张与方法，说明 AI 参与程度与 Levent Alpöge 的关系，并拆开 Sutherland 的 Lean 复核到底证明了什么、没证明什么，给出判断一个「证明」是否可信的分层清单。"
author: "Remy"
pubDate: 2026-12-13T10:35:00+08:00
lang: zh
tags:
  - openai
  - mathematics
  - formal-verification
  - research
---

**结论先说：** OpenAI 在 `openai/math` 仓库里放了一份 82 页的预印本《The abc conjecture》，声称证明了 abc 猜想（含整数情形的显式界），并且说结果由一个未公开的内部模型产出。[1][2] 到 12 月 13 日上午，它手里有的是一张机器证书：MIT 的 Andrew Sutherland 在 12 月 12 日对仓库里 abc 相关的 Lean 形式化做了独立检查，经典 abc 和显式 abc 两个挑战的全部检查通过。[6] 它还没有的是人类共识：没有同行评议，也还没有数学家对这 82 页论证本身给出公开评价，Sutherland 自己也写明他检查的只是机器证书，没有判断陈述是否等于论文所说。[6] 所以现在最准确的说法是「一个通过了第三方 Lean 检查、尚未被人类专家读完的证明主张」，既不是已经解决，也不是纯属自述。

读这类消息，可以按下面这张表逐层对照。后文会把 abc 这一篇填进去。

| 层 | 要问的问题 | abc 预印本现状 |
| --- | --- | --- |
| 陈述 | Lean 里写的定理，是不是大家说的那个猜想 | 经典陈述只有十来行，对照教科书写法一致；DeepMind 的 formal-conjectures 项目也收录了它的 Lean 陈述[12][13] |
| 机器证书 | 证明在 Lean 里编译通过吗，用了哪些公理，多个检查器是否一致 | Sutherland 复核：经典、显式、sharp higher abc 三项全过；第四项 MinimalFourTermException 有两个检查失败[6] |
| 论文与形式化的对应 | 82 页的 PDF 讲的就是 Lean 里证的东西吗 | 没有独立核对的公开结果 |
| 独立来源 | 有没有第二条互不依赖的证明 | 暂时没有：Alpöge 一方公开的只有 41 个只含陈述的 Lean 文件[8][9] |
| 人的理解与评议 | 专家读懂了吗，期刊收了吗 | 尚未开始，至少没有公开记录 |

## abc 猜想说的是什么

先看一个具体的例子。1 + 8 = 9，三个数两两互素。把 1、8、9 乘起来得到 72，只看它含哪些素数：2 和 3，各算一次，乘起来是 6。这个 6 叫 abc 的根基（radical），记作 `rad(abc)`：每个素因子只数一次，不管它的指数有多高。[14] 这里 c = 9 比 `rad(abc)` = 6 大，算是个小小的「异常」。

再看 3 + 125 = 128，也就是 3 加 5 的三次方等于 2 的七次方。`rad` 是 2 × 3 × 5 = 30，而 c = 128 比它大得多。把 c 的对数除以 `rad(abc)` 的对数，得到的数叫这个三元组的质量（quality），3 + 125 = 128 的质量约是 1.43。[14] 已知质量最高的三元组是 Eric Reyssat 找到的 2 + 3¹⁰·109 = 23⁵，也就是 2 + 6,436,341 = 6,436,343，`rad(abc)` 只有 15,042，质量约 1.63。[14]

<figure class="not-prose my-6"><svg viewBox="0 0 640 262" role="img" aria-label="图：三个三元组的质量" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="24" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">三个三元组的质量（log c / log rad(abc)）</text><text x="10" y="64" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1 + 8 = 9</text><text x="10" y="82" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">rad = 6</text><rect x="230" y="52" width="232.94" height="30" rx="3" fill="#3b82f6" fill-opacity="0.8"/><text x="470.94" y="73" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.23</text><text x="10" y="118" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">3 + 125 = 128</text><text x="10" y="136" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">rad = 30</text><rect x="230" y="106" width="271.13" height="30" rx="3" fill="#3b82f6" fill-opacity="0.8"/><text x="509.13" y="127" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.43</text><text x="10" y="172" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2 + 3¹⁰·109 = 23⁵</text><text x="10" y="190" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">rad = 15,042</text><rect x="230" y="160" width="309.7" height="30" rx="3" fill="#3b82f6" fill-opacity="0.8"/><text x="547.7" y="181" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.63</text><line x1="420" y1="40" x2="420" y2="210" stroke="currentColor" stroke-opacity="0.7" stroke-width="1.5" stroke-dasharray="5 4"/><text x="420" y="226" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">质量 = 1</text><text x="10" y="248" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">猜想：质量高于 1 + ε 的三元组只有有限个</text></svg></figure>

*三个三元组的质量：质量越大，c 比 `rad(abc)` 超出得越多。abc 猜想说，质量超过 1 + ε 的三元组只有有限个。数据见 [14]；1 + 8 = 9 与 3 + 125 = 128 的质量为本文按定义计算*

abc 猜想（Masser 与 Oesterlé 在 1985 年前后提出）就是对这种异常设了个上限：给定任意小的 ε > 0，满足 `c > rad(abc)^(1+ε)` 的互素三元组只有有限个。[1] 换成「常数版」的说法，是存在只依赖 ε 的常数 Kε，使 `c ≤ Kε · rad(abc)^(1+ε)` 对所有互素的 a + b = c 成立。质量大于 1 的三元组有无穷多个，猜想预言的是：质量只要比 1 大哪怕 0.0001，就只剩有限个。[14]

指数 1 + ε 里的 1 没法再往下压，这一点预印本开头就给了两个小例子。对 1 + (2ᵐ − 1) = 2ᵐ，`rad(abc)` 不超过 2c，所以指数不可能低于 1。更微妙的是，即使指数正好取 1，也不存在固定的乘数常数：令 m = 2ʲ，3ᵐ − 1 能被 2ʲ⁺² 整除（j ≥ 1），于是 1 + (3ᵐ − 1) = 3ᵐ 的 c / `rad(abc)` 至少是 2ʲ⁺¹ / 3，随 j 无界增长。[1] 拿 j = 2 验证一下：1 + 80 = 81，`rad` = 2 × 3 × 5 = 30，比值 2.7，确实不小于 8/3。

多项式世界里有个现成的类比：Mason–Stothers 定理说，互素多项式 f + g = h 的最高次数，不超过 fgh 不同根的个数减 1。预印本引它来说明系数 1 从哪来。[1] 整数版的 abc 就是在问，这个干净的不等式在整数上能不能保住，哪怕差一个 ε。

## 为什么数学家在乎它

abc 是数论里一个枢纽，很多看起来不相干的猜想是它的推论。预印本自己梳理了几条线：

它起源于 Masser 和 Oesterlé 对 Szpiro 猜想的思考。Frey–Hellegouarch 曲线 y² = x(x − a)(x + b) 的判别式是 16(abc)²；在奇素数 p 整除 abc 时，曲线在 p 处是乘性约化，导子只把每个这样的素数数一次，不管它在判别式里的指数多高。判别式能不能被导子的某个固定次幂控制，于是自然变成 log c / log `rad(abc)` 有没有界的问题。[1]

Elkies 在 1991 年用 Belyi 映射证明，number field 上的 abc 蕴含 Mordell 猜想（即 Faltings 定理）。[1][14] 费马大定理也和它有关：Wikipedia 的说法是，指数 n ≥ 6 的情形可以从 abc 弱化版的有效形式很容易推出来，当然 Wiles 的证明早就在那里了。[14] 另外 Szpiro 猜想（修正版与 abc 等价）、Fermat–Catalan、Beal 猜想的有限性都挂在它下面。[14]

HN 上有位数学家把它的地位说得很直白：对数学家来说，abc 表达的是加法和素因子分解之间一条精细而根本的关系，可以当作一条基本的算术「自然律」；至于密码学，它能给攻击的运行时间定界，但几乎所有人本来就相信它，所以证明了也不改变什么。[10] 这是个有用的参照：不要期待 abc 被证明之后马上有什么工程应用，它的分量在数学内部。

## 2012 到 2026：一场没有结论的争论

abc 的近代故事绕不开 Shinichi Mochizuki。他从 2012 年 8 月起宣称证明了 Szpiro 猜想，从而证明 abc，用的是自己发展的宇宙际 Teichmüller 理论（inter-universal Teichmüller theory，IUT）。[14] Quanta 在 2018 年的报道里写到，这一系列论文超过 500 页，文风难以进入，还要引用另外 500 页的材料。[15]

转折在 2018 年 3 月。Peter Scholze 和 Jakob Stix 去京都与 Mochizuki 讨论了一周，随后写出报告《Why abc is still a conjecture》，指出第三篇论文中 Corollary 3.12 证明末尾的一段推理有根本问题。[15][17] Scholze 当时说：「我认为 abc 猜想仍然是开放的。谁都有机会去证明它。」[15] Mochizuki 则回应说他们误解了理论的关键部分。[14]

分歧没有被消解。2020 年 4 月京都大学数理解析研究所宣布这套论文将发表在该所的期刊 PRIMS 上，Nature 的报道说这难以让多少研究者转向 Mochizuki 一边；2021 年 3 月论文刊出。[14][16] 到 2026 年，Wikipedia 的条目仍写着主流数学界认为那份证明不完整。[14] 十四年里，社区没有对「abc 是否已被证明」达成一致，这就是 OpenAI 这篇预印本落地时的背景。预印本自己也提到了这条线，只用一句话说明 Corollary 3.12 的论证有争议，并称自己的证明与 IUT 无关。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 780 320" role="img" aria-label="abc 相关事件时间线" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:780px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="24" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">abc 的时间线（不按比例）</text><text x="10" y="54" font-size="14" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="1">Mochizuki 一线</text><line x1="40" y1="100" x2="740" y2="100" stroke="currentColor" stroke-opacity="0.45" stroke-width="2"/><circle cx="60.0" cy="100" r="6" fill="#f59e0b"/><text x="60.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2012-08</text><text x="60.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Mochizuki</text><text x="60.0" y="139" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">宣称证明</text><circle cx="225.0" cy="100" r="6" fill="#f59e0b"/><text x="225.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2018-03</text><text x="225.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Scholze、Stix</text><text x="225.0" y="139" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">赴京都讨论</text><circle cx="390.0" cy="100" r="6" fill="#f59e0b"/><text x="390.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2018-09</text><text x="390.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Quanta</text><text x="390.0" y="139" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">报道分歧</text><circle cx="555.0" cy="100" r="6" fill="#f59e0b"/><text x="555.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2020-04</text><text x="555.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">宣布将刊于</text><text x="555.0" y="139" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">PRIMS</text><circle cx="720.0" cy="100" r="6" fill="#f59e0b"/><text x="720.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2021-03</text><text x="720.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">论文刊出</text><text x="10" y="194" font-size="14" text-anchor="start" font-weight="bold" fill="#3b82f6" fill-opacity="1">2026 年 12 月</text><line x1="40" y1="240" x2="740" y2="240" stroke="currentColor" stroke-opacity="0.45" stroke-width="2"/><circle cx="60.0" cy="240" r="6" fill="#3b82f6"/><text x="60.0" y="226" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">12-07</text><text x="60.0" y="264" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Alpöge 发帖</text><text x="60.0" y="279" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">41 个只含陈述</text><text x="60.0" y="294" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">的 Lean 文件</text><circle cx="390.0" cy="240" r="6" fill="#3b82f6"/><text x="390.0" y="226" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">12-11</text><text x="390.0" y="264" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">预印本</text><text x="390.0" y="279" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">落款日期</text><circle cx="720.0" cy="240" r="6" fill="#3b82f6"/><text x="720.0" y="226" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">12-12</text><text x="720.0" y="264" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">仓库更新</text><text x="720.0" y="279" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Sutherland 公布</text><text x="720.0" y="294" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Lean 复核</text></svg></figure>

*abc 相关的主要事件。上半部分是 Mochizuki 一线，下半部分是 2026 年 12 月的两周。日期来自 [8][3][6][14][15]*

## 这份预印本到底主张什么

PDF 共 82 页，署名只有「OpenAI」，日期 2026 年 12 月 11 日。[1] 摘要里有四件事：

第一，Theorem A，整数上的显式 abc。设 ε > 0 为实数，令 N = 1 + ⌈1/ε⌉，则对所有互素的正整数 a + b = c，有 c ≤ max{tow₆(10¹⁵N), `rad(abc)^(1+ε)`}。其中 tow 是 2 的塔：tow₀(t) = t，towⱼ₊₁(t) = 2^towⱼ(t)。也就是说它给出了 Kε = tow₆(10¹⁵N) 这个明确的常数，对有理数 ε，最小的 Kε 还「可计算」。[1]

这个常数大到没有实际意义：光塔的第一层 2^(10¹⁵) 就有约 3 × 10¹⁴ 位十进制数，往上还有五层。所以它不是拿来检验某个具体丢番图方程的工具，价值在于「存在而且可算」，不在于「可用」。

第二，Theorem D，关于例外区间。把 log c 按双指数切成区间 Iⱼ = [2^(2ʲ), 2^(2ʲ⁺¹))，对固定的 0 < η < 1，含有 `rad(abc) ≤ c^(1−η)` 的三元组的区间个数，不超过 exp exp exp(C/η)，其中 C 可取 10¹²。[1] 这是一个只数「在哪些尺度上有例外」的上界，作者自己承认光靠它排除不了任意远处的例外，Theorem A 的显式阈值是另一回事。[1]

第三，Theorem B 和 C，更一般的高度不等式：对固定次数范围内的数域上的带标记点曲线，每个接触素数只数一次的计数项，系数是 (2g − 2 + #D) / N 减去任意小的 η，误差项对方程与标记点的高度、对数根判别式都是线性的。作者特意说明，这两条定理里的误差常数不是有效的。[1] 由 Theorem B 直接得到「在每一个固定数域上的 abc」。

第四，与 Vojta 猜想的关系：摘要里说用到的是有效的截断 Vojta 不等式，及其在 0、1、∞ 三点标记的直线上的数值特化。[1] 这些配套结果放在同仓库的另外两篇预印本里（Vojta 与强 Bombieri–Lang、有效 Zilber–Pink）。[3]

## 它声称怎么证的

从引言的提纲能读出主线。作者先假设某个 ε 下没有任何乘数 Kε 够用，于是有一串三元组，高度 H = log c 增长得任意快，而 R = log `rad(abc)` 始终不超过 (1 − η)H。[1] 接下来的想法大致分三步。

第一步是「算术上的节省」。假如能为一个三元组造出一个非零整数 N，让它对 a、b、c 各有一种表达，在无穷处的大小由较小的 a 控制，在每个整除 x 的素数上又能榨出 (x / `rad(x)`) 的高次幂因子，那么把所有位置上的对数范数加起来，上界是 (R − H)/2 加一个有界量。R 比 H 小一个固定比例时，这个和是个很大的负数，而非零整数的乘积公式要求它不能为负，矛盾就出来了。[1] 小的那一项在求和里互相抵消，哪怕 a = 1 也一样。作者把这个理想情形实现成每个三元组上的三个整数矩阵，称为 probe。

第二步是把这些局部估计粘到一起。作者在大素数 p 上约化这些矩阵，用 Witt 向量上的「jet」构造一个多项式矩阵 G，让三个乘积在每个三元组的编码点处高阶一致。这里有两套权重：次数权重 pʲ，和作者称作「能量」的第二权重 j·pʲ，用来让三个方向（X、Y、X + Y 作首变量）上的消去同时成立。[1]

第三步是「检测一个特殊位置」，也是预印本最特别的部分：把张量的每个指标放到一个欧氏平面的点上，用 OpenAI 同一批预印本里发展出的「算术张量几何」和「张量的欧氏几何」提供一个几何泛函，它在张量积上可加、不会因这些线性映射而增大。[1] 泛函里的一个具体例子，是几个点上同一指标取值一致时，系数恰好是凸包周长的一半，也就是 Bryant 与 Tupper 研究过的平面 mean-width diversity（论文引用的是他们 2014 年的文章）。[1] 这套工具与仓库 11 月 24 日发布的矩阵乘法指数、整数乘法、有限傅里叶变换等结果是同一条线。[3]

这三步的细节要等数论专家逐页去读，现在能说清的只有提纲。能确认的只有一点：预印本自己声明独立于 IUT；至于和 Alpöge 一方的路线是否相同，对方没有公开证明，无从比较。

## 谁写的，AI 参与了多少

署名页只写了「OpenAI」，没有个人作者。仓库 README 的说法是：仓库里的稿件和辅助证明产物由一个未命名的内部 OpenAI 模型生成；大多数结果用同一套流程得到，平均每个结果用了约 3 小时的 ChatGPT Pro 思考算力，整个评测中模型被问了大约 4000 道题。[2] README 列出的例外只有两项，黎曼 ζ 函数 Re(s) > 11/12 的无零区域（写作经人工编辑）和 CM 阿贝尔簇上的 Hodge 猜想，abc 不在其中。[2] 论文引言里还有一句：这套「算术张量几何」是「借助 AI 发展出来的」。[1]

README 同时把期望放得很低：这些稿件「最好被理解为原始研究数据，而不是打磨过的学术论文」，其中有些未形式化的结果「可能有问题」，署名与先后问题「完全交给数学界裁定」。[2] 至于有没有人类数学家通读、改写或确认过这篇 abc 稿，仓库和论文都没有交代，这一点目前只能留白。

与 Levent Alpöge 的关系，有三份一手材料可以拼出来：

12 月 7 日美西下午，Alpöge（Sutherland 的页面注明他在 Anthropic[18]）在 X 上发帖，说他和一位「暂时匿名」的同事「大量借助 Claude」得到一批结果，第一条就是 abc（数域上的、一致的、一阶最优的、Szpiro……），同时附了一个 41 个 Lean 文件的压缩包，里面只有陈述，证明处全是 `sorry`；证明他说「很快会出来」。[8][9] 后来有人写了一份逐文件解读，明确说这个压缩包里没有任何东西能证明陈述为真。[9]

OpenAI 在 12 月 11 日日期的预印本里承认了这条线：Alpöge 宣布过借助 Claude 证明 abc，那份存档只有陈述；本文「不主张优先权」，并说自己的工作是在不知道那些证明的情况下独立完成的。[1] 仓库 12 月 12 日的更新说明末尾也点名了 Alpöge 的 12 月 7 日公告。[3]

Alpöge 一方的证明目前没有公开。HN 上讨论最热的一条线是「谁先谁后」：有人说 Anthropic 一方迟迟不放证明，被 OpenAI 抢了先，也有人回应说既然 Alpöge 已公开宣称有结果，别的实验室当然可以另起炉灶；还有评论猜两家路线不同。[10] 这些都停在评论层面，Alpöge 的路线没有公开，没有可核实的材料，哪一边的说法都还只是猜测。

## Lean 检查查了什么，没查什么

仓库为 abc 这一族（family 383）附了 Lean 形式化，范围说明文件里列出的主要结果包括：对任意实数 ε > 0 存在显式界；对有理 ε，最优常数可用原始递归函数列出并计算；以及数域上的 abc。[4] 三条经典陈述放在 `ClassicalABC.lean` 里，每条都是十几行的定理，radical 定义为 `n.primeFactors.prod id`，质量定义为 `log c / log rad(abc)`。[5] 这是读者可以自己亲手读的部分：它们用的是 Mathlib 的概念，写法和教科书一致。

Sutherland 的页面是目前最重要的独立证据。他在 12 月 12 日（页面生成于 UTC 21:39）对仓库的 0a7d702 提交，在 192 核机器上做了完整复核：沙箱里无网络构建 1,189 个模块、约 24.8 万行 Lean，零错误；`#print axioms` 显示 11 条定理都只依赖 propext、Classical.choice、Quot.sound 这三条标准公理；Lean 内核和 lean4lean 对每个模块重放，全部接受；他还用 con-leche、con-ron 等多个检查器比较挑战文件和解答。[6] 结果：经典 abc、显式 abc、sharp higher abc 三个挑战每项检查都通过；第四个 MinimalFourTermException 在 lake comparator 和独立 Comparator 里被拒绝，原因是一个自动生成的类型类实例在挑战文件与解答里证明项不同（语句一致，证明项长度 7,881 与 7,688 字符），他的结论是这不影响定理陈述，但「按已发布的形式没有通过 Comparator」。[6]

[![Andrew Sutherland 的 abc 复核页面截图：四个挑战中三个全部检查通过，MinimalFourTermException 有两项失败](/assets/abc-conjecture-openai-preprint-lean-check/sutherland-abc-verification.webp)](https://math.mit.edu/~drew/abc/)

*截图：Sutherland 的 abc 验证页面首屏（math.mit.edu，页面生成于 2026-12-12 21:39 UTC）[6]*

这张证书的边界，页面开头自己写得很清楚：检查的是 OpenAI 挑战文件里的陈述，「这些陈述是否等于论文所说，是另一个问题，这些检查没有回答」。[6] 换句话说，有三件事没有被机器覆盖：

一是定义对不对。HN 上有人提醒，Lean 证明可能回答了一个错的问题；另一位回答说对 abc 这类著名猜想，已有公认的 Lean 陈述，DeepMind 的 formal-conjectures 项目里就有。[11][12] 这确实降低了风险，但没把它降到零。

二是论文和形式化是否对应。站内之前写过一篇《OpenAI 数学撤稿周》，里面讲到剑桥团队用《Navier–Stokes lost in translation》指出，Lean 编译通过并不能为论文里的自然语言证明作保。[20] 对 abc，这件事没有公开的人去做。

三是理解。机器证书让「证明有没有漏洞」从一个信任问题变成了一个计算问题，却没有让任何一位数论学家读懂 82 页的论证。这恰好是和 Mochizuki 案最大的差别：那里是人读不懂、也无法机器检查，这里是机器已经检查了、人还没读。

至于 Lean 内核本身出错的风险，多个独立检查器的重放已经把它压得很低；`#print axioms` 只出现三条标准公理，也说明证明里没有 `sorry` 或额外假设的公理。[6] 这一层在本题里风险最小。

<figure class="not-prose my-6"><svg viewBox="0 0 720 322" role="img" aria-label="可信度分层对照" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:720px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="24" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">一条主张可信到哪一层：abc 预印本与庞加莱预印本</text><text x="470" y="58" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">abc 预印本</text><text x="640" y="58" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">庞加莱预印本（12-04）</text><text x="10" y="94" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">陈述可读、公认</text><rect x="400" y="76" width="140" height="28" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="470" y="95" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">已有</text><rect x="570" y="76" width="140" height="28" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="640" y="95" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">已有</text><line x1="10" y1="112" x2="710" y2="112" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="10" y="138" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">机器证书（独立复核）</text><rect x="400" y="120" width="140" height="28" rx="5" fill="#f59e0b" fill-opacity="0.28"/><text x="470" y="139" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">大部分</text><rect x="570" y="120" width="140" height="28" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="640" y="139" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">已有</text><line x1="10" y1="156" x2="710" y2="156" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="10" y="182" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">第二条独立证明</text><rect x="400" y="164" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="470" y="183" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">暂无</text><rect x="570" y="164" width="140" height="28" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="640" y="183" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">已有</text><line x1="10" y1="200" x2="710" y2="200" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="10" y="226" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">论文与 Lean 逐条对照</text><rect x="400" y="208" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="470" y="227" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">暂无公开</text><rect x="570" y="208" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="640" y="227" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">本文未核实</text><line x1="10" y1="244" x2="710" y2="244" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="10" y="270" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">专家读完、同行评议</text><rect x="400" y="252" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="470" y="271" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">暂无公开</text><rect x="570" y="252" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="640" y="271" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">本文未核实</text><line x1="10" y1="288" x2="710" y2="288" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><rect x="10" y="294" width="16" height="14" rx="3" fill="#10b981" fill-opacity="0.35"/><text x="34" y="306" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">已有</text><rect x="210" y="294" width="16" height="14" rx="3" fill="#f59e0b" fill-opacity="0.35"/><text x="234" y="306" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">大部分</text><rect x="410" y="294" width="16" height="14" rx="3" fill="#94a3b8" fill-opacity="0.35"/><text x="434" y="306" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">暂无 / 未核实</text></svg></figure>

*一条主张可信到哪一层。绿色是已有公开证据，橙色是大部分已有，灰色是暂无公开证据或本文未核实；庞加莱一列只核实了前三行。依据 [6][8][9][18]*

## HN 与 X 上的反应

HN 帖子 12 月 12 日美西上午 10:11 发出，到 13 日上午有 493 分、476 条评论。[10] 评论大致分三类。

第一类是「谁先」。顶部评论就是 Anthropic 一方没有立刻放出证明、被 OpenAI 抢先发布这件事，下面回复里吵的是署名、时间戳和是否算抢；这些没有可核实的材料，只能当作社区情绪。[10]

第二类是「Lean 证书能信到什么程度」，也就是前面的第一条边界。截图里这组讨论很有代表性：一位说著名猜想有公认陈述，所以问题被正确提出的概率很高；另一位指出自己没找到 Mathlib 里的形式化；第三位回了 DeepMind 的陈述库。[11][12]

[![HN 评论截图：GolDDranks 谈 Lean 陈述是否与猜想一致，wavemode 与 yorwba 补充 DeepMind formal-conjectures](/assets/abc-conjecture-openai-preprint-lean-check/hn-lean-statement-faithfulness.webp)](https://news.ycombinator.com/item?id=50868249)

*截图：HN 评论串，讨论「Lean 陈述是否等于猜想本身」（2026-12-13 截取）[11][12]*

第三类是技术谱系。有评论指出，OpenAI 的「张量欧氏几何」与 Bryant、Tupper 的 diversity 理论有重叠，预印本里的 mean-width diversity 是他们早已研究的概念；[10] 目前这一版 PDF 已经把他们列进了参考文献。[1]

X 上最有分量的两条是源头：Alpöge 12 月 7 日那条，截至 12 月 13 日上午有约 1,000 万次曝光、三万多个赞；[8] 还有 OpenAI 的 Dan Roberts 在 12 月 12 日发的一句「We made a transcendent update to our math repo.」，附一个链接，没有更多说明。[19] 其余大量转发是在说「OpenAI 证明了 abc」，没有新信息。

## 一个「证明」可不可信，怎么看

我的做法是把一次宣布拆开，问上面表里那五层各自有什么证据，而不是只看谁说的。拿同一个仓库 12 月 4 日的《Exotic four-spheres detected by Khovanov homology》做对照，更能看出 abc 现在站在哪里。

庞加莱那篇主张光滑四维庞加莱猜想不成立。12 月 7 日前后，Sutherland 复核了两套互不共享代码的 Lean 证明：一套来自 OpenAI，另一套由 Ciprian Manolescu 发布，据其 README 由 Anthropic 的 Alpöge 产出；他列出的各项检查两套都通过。[18] 也就是说，两个独立的团队用不同的方法得到了同一个结论，各自都过了机器检查。这比单个证书强一大截，因为错误同时出现在两条互不相干的路径上的可能性很小。

abc 目前只有一条路径。Alpöge 一方的 41 个文件是纯陈述，没有证明。[9] 如果之后他们放出了证明，并且同样通过检查，就和庞加莱同级；在那之前，它是一个单源、过了机器检查、没有人类审读的结果。

同时，不同题目的风险结构不一样。对 abc，陈述短而公认，机器证书的价值就大；对一个陈述需要大量自定义定义才能写出来的问题，证书的价值要打折扣。我倾向于这样排序：陈述简单且公认 + 多检查器通过 + 有第二条独立路径，是最强的组合；缺第二条路径时，再等专家读完、给出公开的评价；论文与形式化的对照检查，是我认为最该有人补的一步。

最后说回 Mochizuki 案，它教的是「证明被发表」并不等于「证明被接受」。期刊发了，社区没认。这篇预印本走的是另一条路：不靠期刊，也不靠权威，而是把可检查性交给机器。这条路能不能让社区更快接受，要看后面几个月数论学家怎么读那 82 页。

## 接下来看什么

有这么几个信号可以关注，哪个先出现都会改变上面的判断：

数论学家对那 82 页论证的公开评价，尤其是对「算术张量几何」那一步的看法；有没有人做论文与 Lean 陈述的逐条对照；Alpöge 一方是否放出证明，以及与 OpenAI 的路线是否相同；OpenAI 是否修掉 MinimalFourTermException 的 Comparator 问题；Sutherland 或其他人是否把检查扩展到更多挑战。在这些之前，我会把这件事写成「有 Lean 证书的预印本主张」，不会写成「abc 猜想已被证明」。

## 参考

1. OpenAI，《The abc conjecture》预印本（82 页，2026-12-11）：<https://github.com/openai/math/blob/main/preprints/The-abc-conjecture-December-11-2026/paper.pdf>
2. openai/math README（How the results were produced）：<https://github.com/openai/math/blob/main/README.md>
3. openai/math history.md（December 12, 2026 条目与 November 24 条目）：<https://github.com/openai/math/blob/main/history.md>
4. openai/math，lean/docs/383.md（Diophantine problems 的 Lean 范围说明）：<https://github.com/openai/math/blob/main/lean/docs/383.md>
5. openai/math，ComparatorChallenges/ClassicalABC.lean：<https://github.com/openai/math/blob/main/lean/ComparatorChallenges/ClassicalABC.lean>
6. Andrew Sutherland（MIT），The abc conjecture: verification status（2026-12-12）：<https://math.mit.edu/~drew/abc/>
7. Andrew Sutherland，主页（近期验证列表）：<https://math.mit.edu/~drew/>
8. Levent Alpöge，X 帖子（2026-12-07）：<https://x.com/__alpoge__/status/2130080183470411888>
9. Claude、Codex 与 Gemini，《Alpöge's 41 Lean files described》（Michael Rubinstein 主页托管，draft 0.5，2026-12-07）：<https://www.math.uwaterloo.ca/~mrubinst/alpoge_41_statements/>
10. Hacker News，《The abc conjecture [pdf]》：<https://news.ycombinator.com/item?id=50867875>
11. Hacker News 评论，GolDDranks：<https://news.ycombinator.com/item?id=50868249>
12. Hacker News 评论，wavemode 与 yorwba（DeepMind formal-conjectures）：<https://news.ycombinator.com/item?id=50868342>
13. Google DeepMind，formal-conjectures：<https://github.com/google-deepmind/formal-conjectures>
14. Wikipedia，abc conjecture：<https://en.wikipedia.org/wiki/Abc_conjecture>
15. Erica Klarreich，Titans of Mathematics Clash Over Epic Proof of ABC Conjecture，Quanta Magazine（2018-09-20）：<https://www.quantamagazine.org/titans-of-mathematics-clash-over-epic-proof-of-abc-conjecture-20180920/>
16. Mochizuki，Inter-universal Teichmüller Theory IV，Publications of the RIMS 57(1)（2021）：<https://www.ems-ph.org/journals/show_issue.php?issn=0034-5318&vol=57&iss=1>
17. Scholze 与 Stix，Why abc is still a conjecture（2018-08 版）：<http://www.kurims.kyoto-u.ac.jp/~motizuki/SS2018-08.pdf>
18. Andrew Sutherland，Two Lean proofs that the smooth Poincaré conjecture fails in dimension four（2026-12-08 更新）：<https://math.mit.edu/~drew/exotic4sphere/>
19. Dan Roberts，X 帖子（2026-12-12）：<https://x.com/danintheory/status/2131803672946630736>
20. 站内：OpenAI 数学撤稿周：Lean 编译通过，到底证明了什么：/cn/blog/ai-math-verification-lean-faithfulness/
