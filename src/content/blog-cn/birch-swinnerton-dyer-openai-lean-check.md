---
title: "BSD 猜想与 OpenAI 的 226 万行 Lean 证明：48 项独立检查全过，首项系数仍在门外"
description: "OpenAI 在 openai/math 放出家族 386 的四篇预印本与 Lean 形式化，声称证明了有理数域上椭圆曲线的弱 BSD 秩猜想、Tate–Shafarevich 群有限性与椭圆曲线黎曼假设。MIT 的 Andrew Sutherland 在隔离机器上用多内核跑完 6 个挑战共 48 项检查全部通过。本文讲清弱 BSD 与强 BSD 的差别、6 项机器证书到底锁死了什么、为什么与比特币椭圆曲线密码无关，以及面对百万行 AI 证明时的判断框架。"
author: "Remy"
pubDate: 2026-12-22T16:35:00+08:00
lang: zh
tags:
  - openai
  - mathematics
  - formal-verification
  - research
---

**结论先说：** 2026 年 12 月 19 日，OpenAI 在 `openai/math` 仓库新增了家族 386（*The Birch and Swinnerton-Dyer rank conjecture and Tate–Shafarevich groups*），放出四篇由未公开内部模型产出的预印本以及横跨 19,775 个模块、约 226.6 万行代码的 Lean 4 形式化证明，核心主张是证明了有理数域 ℚ 上椭圆曲线的弱 BSD 秩猜想、数域上阿贝尔簇的 Tate–Shafarevich 群 Ш 有限性、椭圆曲线黎曼假设，以及正特征域上除子的 Tate 猜想。[1][2] 12 月 20 日，MIT 数学家 Andrew Sutherland 在断网隔离的 AWS 实例上零缓存重编，针对 6 个定理挑战跑完每项 8 步、合计 48 项独立检查，结果 48/48 全部以退出码 0 通过；更关键的是，主定理 `WeierstrassCurve.Affine.Rat.weakBSD` 与 Google DeepMind 开源基准库 `FormalConjectures` 中的 BSD 陈述逐字一致，在 Lean 中按定义相等（`rfl`）直接对齐。[2][3] 但门外仍有两道关口：有理数域 ℚ 上的强 BSD 精确首项系数公式并未在一般情形下获证，论文里部分更广的推广也尚未进入 Lean；同时，克雷数学研究所的同行评议与两年社区检验尚未开始。一句话判断：有理数域上的弱 BSD 秩猜想已经拿到一份高可信度的多内核机器证书，但完整版 BSD 公式与人类数学家的消化拆解还在后面。

对比一周前 12 月 13 日 OpenAI 放出的 [abc 猜想预印本](/cn/blog/abc-conjecture-openai-preprint-lean-check/)，这次家族 386 在机器验证层面的完整度明显拉高了一截。读这类新闻，可以按下面五个维度逐层拆开看：

| 维度 | 要核对的问题 | 12 月 13 日 abc 预印本 | 12 月 19 日 BSD 家族 386 |
| --- | --- | --- | --- |
| 陈述忠实度 | Lean 里的定理是不是数学界公认的那道题 | 经典陈述短小，与教科书一致，但复核者未单独认证陈述等价性 | `weakBSD` 与 DeepMind `FormalConjectures` 逐字一致，展开后全是 Mathlib 标准定义，`rfl` 通过[2][3] |
| 机器证书 | 多个独立内核在零缓存隔离环境下是否全过 | 4 项挑战中 3 项全过，第 4 项 `MinimalFourTermException` 有 2 项检查失败 | 6 项挑战 × 8 项检查 = 48/48 全过，公理严格限于 `propext`、`Classical.choice`、`Quot.sound`[2] |
| 论文与形式化边界 | 预印本里声称的结果是不是全部进了 Lean | 82 页 PDF 与 Lean 对应关系未经公开核对 | 四篇论文的核心主定理已入 Lean，但高阶对称幂 RH、任意维 Tate 猜想与强 BSD 首项系数仍在门外[1][2] |
| 人类理解与千禧年门槛 | 专家读懂了吗，满足克雷 100 万美元规则吗 | 尚未开始同行评议 | 尚未开始同行评议；226 万行代码需要人类抽离概念主干，且需期刊发表后满两年[2][4] |
| 现实与密码学影响 | 会不会动摇比特币或 TLS 椭圆曲线加密 | 与密码学无直接关系 | 与比特币 ECDSA/secp256k1 毫无关系，后者依赖有限域 `𝔽_p` 上的离散对数难题 |

## BSD 猜想在问什么：弱版过关，强版首项系数仍在门外

理解 OpenAI 这次到底证了什么、没证什么，先得把椭圆曲线的「代数秩」和「解析秩」拆开看清楚。

一条定义在有理数域 ℚ 上的椭圆曲线 E，最常见的样子是三次方程 `y² = x³ + ax + b`（其中 a、b 是有理数，且右边没有重根）。比如取 `y² = x³ − 2`，一眼就能找到一个有理点 `P = (3, 5)`，因为 `5² = 25 = 3³ − 2`。椭圆曲线迷人的地方在于，它的有理点集合 `E(ℚ)` 上可以定义一种「画切线与割线求第三交点」的加法运算：拿 `P = (3, 5)` 做切线再和曲线相交，就能算出新点 `2P = (129/100, −383/1000)`，代入方程两边都是 `146,689 / 1,000,000`，分毫不差。顺着这套加法不断叠加，`y² = x³ − 2` 能生出无穷多个有理点。

二十世纪初的 Mordell–Weil 定理告诉我们，不管一条有理椭圆曲线上有多少有理点，整个群 `E(ℚ)` 总是有限生成的，结构必然写成 `E(ℚ) ≅ E(ℚ)_tors ⊕ ℤ^r`。[4] 前半部分 `E(ℚ)_tors` 是有限阶的挠点（不断加自己终会绕回原点），后半部分 `ℤ^r` 代表有 r 个互相独立的「无限阶生成元」。这个非负整数 `r` 就叫曲线的**代数秩（rank）**：`r = 0` 说明只有有限个有理点，`r ≥ 1` 说明有无穷多个有理点，而且 r 越大，独立方向越多。棘手的地方在于，给定一条具体方程，要算清它的代数秩 `r` 历来极其困难。

另一条完全不同的路来自复分析。把方程 `y² = x³ + ax + b` 放到素数 p 取模的有限域 `𝔽_p` 上，数一数模 p 意义下有多少个解 `#E(𝔽_p)`。随着素数 p 跑遍所有好约化素数，把这些局部点数的信息按欧拉乘积拼在一起，就得到曲线的 Hasse–Weil L 函数 `L(E, s)`。[4] 这个无穷乘积原本只在复平面右半边 `Re(s) > 3/2` 收敛，但归功于 Wiles、Taylor–Wiles 以及 Breuil–Conrad–Diamond–Taylor 在 1995 至 2001 年间完成的模性定理（modularity theorem），每一条有理数域上的椭圆曲线都对应一个模形式，因此 `L(E, s)` 能够解析延拓到整个复平面 ℂ，并且在中心点 `s = 1` 处完全良定义。[4]

1960 年代初，剑桥的 Bryan Birch 和 Peter Swinnerton-Dyer 在早期计算机 EDSAC 上做大量数值实验后，发现了一个令人屏息的规律：局部解越多的曲线，`L(E, s)` 在 `s = 1` 处趋近于零的速度就越快，而这个零点阶数 `ord_{s=1} L(E, s)`（称为**解析秩**），似乎刚好等于曲线的代数秩 `r`。[4] 把这两边画上等号，就是**弱 BSD 猜想（BSD 秩猜想）**：

> `rank E(ℚ) = ord_{s=1} L(E, s)`

等号左边是丢番图方程的全局有理点结构，右边是复变函数在单点 `s = 1` 的泰勒展开阶数。值得一提的是，Andrew Wiles 为克雷数学研究所撰写的 100 万美元千禧年大奖官方问题描述，正是以这条秩等式作为核心陈述，而把更精细的首项系数公式放在了附注 Remark 1 里。[4]

那附注里的**强 BSD 猜想（精细版 BSD 公式）**又多说了什么？它不仅断言 `L(E, s)` 在 `s = 1` 处有 r 阶零点，还直接给出了泰勒展开第一项非零系数 `L^(r)(E, 1) / r!` 的精确解析公式——这个系数由曲线的实周期、调节子（regulator）、各素数处的 Tamagawa 数、有理挠群阶数，以及神秘的 Tate–Shafarevich 群阶数 `#Ш(E/ℚ)` 共同决定。[4] 要让这个公式本身有意义，第一步就是先证明 `Ш(E/ℚ)` 是有限群（否则分子上的 `#Ш` 连个有限整数都不是）。

OpenAI 12 月 19 日放出的核心论文，把这条边界划得非常直白：它在有理数域 ℚ 上证明了弱 BSD 秩等式 `rank E(ℚ) = ord_{s=1} L(E, s)`，并且证明了数域上所有阿贝尔簇的 `Ш` 都是有限群，但**明确说明尚未在一般情形下确定 ℚ 上的首项泰勒系数**。[1] 换句话说，它把千禧年问题描述的主体陈述和「`Ш` 有限」这两块硬骨头放进了 Lean，却把强 BSD 的精确系数留在了门外（文中只提到 OpenAI 此前 2026 年 10 月 7 日关于低 Selmer 余秩的论文在余秩 0 和 1 情形下给出了完整公式）。[1]

<svg viewBox="0 0 640 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="弱 BSD、强 BSD 与函数域 BSD 的证明范围边界对比" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit">
  <rect x="10" y="10" width="620" height="290" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
  <text x="320" y="36" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">家族 386 的成果边界：哪些已获 Lean 机器证书，哪些仍在门外</text>

  <rect x="26" y="54" width="186" height="228" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/>
  <text x="119" y="76" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">有理数域 ℚ：已进 Lean</text>
  <text x="119" y="94" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.72">48/48 独立检查通过</text>
  <line x1="40" y1="104" x2="198" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="40" y="124" font-size="11" fill="currentColor">• 弱 BSD 秩猜想</text>
  <text x="48" y="140" font-size="10" fill="currentColor" fill-opacity="0.78">rank E(ℚ) = ord L(E, 1)</text>
  <text x="40" y="164" font-size="11" fill="currentColor">• 椭圆曲线 Ш 有限性</text>
  <text x="48" y="180" font-size="10" fill="currentColor" fill-opacity="0.78">及任意数域阿贝尔簇 Ш 有限</text>
  <text x="40" y="204" font-size="11" fill="currentColor">• 椭圆曲线黎曼假设</text>
  <text x="48" y="220" font-size="10" fill="currentColor" fill-opacity="0.78">完备 L 函数零点实部皆为 1</text>
  <text x="40" y="244" font-size="11" fill="currentColor">• p-主 Selmer 余秩</text>
  <text x="48" y="260" font-size="10" fill="currentColor" fill-opacity="0.78">对每个素数 p 等于 MW 秩</text>

  <rect x="227" y="54" width="186" height="228" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/>
  <text x="320" y="76" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">全局函数域：已进 Lean</text>
  <text x="320" y="94" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.72">正特征情形更进一步</text>
  <line x1="241" y1="104" x2="399" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="241" y="124" font-size="11" fill="currentColor">• 完整版 BSD 公式</text>
  <text x="249" y="140" font-size="10" fill="currentColor" fill-opacity="0.78">含特征 p 下的 p-主部</text>
  <text x="241" y="164" font-size="11" fill="currentColor">• 阿贝尔簇 Ш 有限性</text>
  <text x="249" y="180" font-size="10" fill="currentColor" fill-opacity="0.78">覆盖全局函数域全部阿贝尔簇</text>
  <text x="241" y="204" font-size="11" fill="currentColor">• 曲面除子 Tate 猜想</text>
  <text x="249" y="220" font-size="10" fill="currentColor" fill-opacity="0.78">有限域上维数 ≤ 2 光滑射影簇</text>
  <text x="249" y="236" font-size="10" fill="currentColor" fill-opacity="0.78">ℚ_ℓ 与 ℤ_ℓ 系数均已形式化</text>

  <rect x="428" y="54" width="186" height="228" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="521" y="76" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">尚未进入 Lean / 仍未解决</text>
  <text x="521" y="94" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.72">纸面推广与强 BSD 门外部分</text>
  <line x1="442" y1="104" x2="600" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="442" y="124" font-size="11" fill="currentColor">• ℚ 上强 BSD 首项系数</text>
  <text x="450" y="140" font-size="10" fill="currentColor" fill-opacity="0.78">一般情形下论文亦未确定</text>
  <text x="442" y="164" font-size="11" fill="currentColor">• 高阶对称幂 RH</text>
  <text x="450" y="180" font-size="10" fill="currentColor" fill-opacity="0.78">仅在预印本中，未进 Lean</text>
  <text x="442" y="204" font-size="11" fill="currentColor">• 任意维 Tate 猜想</text>
  <text x="450" y="220" font-size="10" fill="currentColor" fill-opacity="0.78">正特征有限生成域推广未进 Lean</text>
  <text x="442" y="244" font-size="11" fill="currentColor">• 人类同行评议</text>
  <text x="450" y="260" font-size="10" fill="currentColor" fill-opacity="0.78">及克雷奖两年社区检验期</text>
</svg>

*家族 386 的证明边界对照：有理数域 ℚ 拿到弱 BSD 秩等式与 Ш 有限性证书，全局函数域拿到完整版 BSD 证书，而 ℚ 上的强 BSD 首项系数及两项纸面推广不在本次 Lean 覆盖范围内。数据来源 [1][2]。*

## 家族 386 的四篇论文：哪些进了 Lean，哪些还停在纸面

OpenAI 在 `openai/math` 仓库里给自己的定位很坦白：这里放的是未公开内部模型生成的原始研究数据与证明产物，而不是经过人类逐字打磨的期刊论文。[1] 12 月 19 日入库的家族 386（经核验对应提交 `25d68c071b48`）包含四篇互相咬合的预印本，想看清机器到底锁死了哪一层，必须把四篇拆开对照：[1][2]

第一篇是主轴论文《*On the Birch and Swinnerton-Dyer Conjecture for elliptic curves over ℚ*》。它没有试图一步写出首项系数，而是把弱 BSD 拆成两个方向的不等式分别攻克——借助同家族另外两篇关于对称幂黎曼假设和 `Ш` 有限性的结论，先卡死代数秩与解析秩的上界与下界，合拢得到 `rank E(ℚ) = ord_{s=1} L(E, s)`。[1] 这条主线完整进入了 Lean 形式化。

第二篇是《*Finiteness of Tate–Shafarevich groups of abelian varieties over number fields*》。它把 `Ш` 有限性从有理数域上的椭圆曲线推进到了任意数域上的任意阿贝尔簇；在对应的 Lean 代码里，除了证明 `Ш` 有限，还顺带形式化了一个算术几何里的核心推论——对每一个素数 `p`，`p`-主 Selmer 群的余秩都严格等于 Mordell–Weil 秩。[1][2]

第三篇是《*The Riemann hypothesis for elliptic curves over ℚ and their symmetric powers*》。这里出现了一道值得留意的分界线：作为弱 BSD 论证的一环，Lean 确实形式化了椭圆曲线自身的黎曼假设——也就是说，完备 L 函数的每一个非平凡零点实部都等于 `1`（按该归一化对应临界线中心）。但论文里把这条结果推广到更高阶对称幂（higher symmetric powers）的部分，并没有进入 Lean 形式化。[1][2]

第四篇是《*The Tate conjecture for divisors in positive characteristic*》。在正特征域上，论文从除子的 Tate 猜想出发，推出了全局函数域上所有阿贝尔簇的**完整版 BSD 公式**以及 `Ш` 的有限性，甚至涵盖了一向棘手的特征 `p` 下的 `p`-主部。[1][2] 不过同样存在边界：Lean 形式化了有限域上维数不超过 2 的光滑射影概形的除子 Tate 猜想（涵盖 `ℚ_ℓ` 与 `ℤ_ℓ` 两种系数）以及由此导出的函数域 BSD，而论文里把 Tate 猜想进一步推向正特征有限生成域上任意维度的扩展，目前只停留在预印本文字里。[2]

把这四篇拼在一起看，你会发现 OpenAI 的策略很务实：先用 Lean 把整个算术几何证明链里最硬、最容易被质疑的核心定理全部锁死，让外人没法在「主定理是不是空炮」上挑毛病，至于更宽的纸面推广和有理数域上的首项系数，则坦然留给后续工作。

## Andrew Sutherland 的 48 项独立检查：隔离环境、多内核与陈述忠实度

纸面声称再响亮，在数学界也算不了数；真正让这次发布引爆讨论的，是 MIT 教授 Andrew Sutherland 在次日贴出的独立复核报告。[2] Sutherland 借助 Claude Code 搭建了一整套隔离验证流水线，于 2026 年 12 月 20 日 22:42 UTC 更新了完整结果，检查对象精准锁定在 `openai/math` 的提交 `25d68c071b48`。[2]

[![Andrew Sutherland 的 OpenAI BSD Lean 独立检查页面截图](/assets/birch-swinnerton-dyer-openai-lean-check/sutherland-bsd-checks.png)](https://math.mit.edu/~drew/openai-bsd/)

*Andrew Sutherland 在 MIT 个人主页发布的验证状态表：6 个定理挑战、每项 8 步独立检查共计 48 项全部通过（绿色退出码 0），并附有代码规模统计与 Proof Explorer 入口。[2]*

为什么说这套检查的含金量极高？核心在三道防线：隔离环境、多内核交叉核验，以及陈述忠实度审计。

第一道防线是**零信任的隔离重编**。如果只在一台连着网的机器上拉取预编译缓存（`.olean`）跑一遍 `lake build`，理论上可能被恶意缓存、构建脚本后门或外部依赖污染。Sutherland 的做法干脆利落：在独立的 AWS 实例上，仅拉取挑战文件、配置、Lean 工具链、Mathlib 源码以及导出工具 `lean4export`，随后直接**切断网络并移除免密 `sudo` 权限**，从源码零缓存完整编译 Mathlib 与 OpenAI 的全部证明模块。[2] 整个构建锁定在 Lean v4.34.1 与 Mathlib 标签 `v4.34.1`（提交 `d13f23b7`），并严格审计了公理集合——全部证明只使用了 Lean 数学库的标准三公理 `propext`、`Classical.choice` 与 `Quot.sound`，没有混入 `sorry`、`axiom` 或任何非标准假设。[2]

第二道防线是**6 个挑战 × 8 项检查 = 48/48 全过**。除了仓库自带的 5 个核心挑战，Sutherland 还自己动手从 BSD 证明中额外抽出了第 6 个挑战 `EllipticRH.lean`，专门核验椭圆曲线黎曼假设。六项挑战在 12 月 20 日凌晨至上午（UTC）陆续通过：

1. `ShaFiniteness.lean`（定理 `WeierstrassCurve.Affine.Rat.finite_tateShafarevich`）—— 04:00 UTC 通过；
2. `TateDivisorsSurface.lean`（定理 `tate_divisors_surface` 与 `tate_divisors_surface_integral`）—— 04:08 UTC 通过；
3. `ShaAV.lean`（定理 `SAV.AbVar.finite_tateShafarevich`）—— 04:21 UTC 通过；
4. `BSD.lean`（定理 `WeierstrassCurve.Affine.Rat.weakBSD`）—— 04:24 UTC 通过；
5. `FunctionFieldBSD.lean`（定理 `OAI.ArithmeticGeometry.FunctionField.Comparator.birch_swinnerton_dyer`）—— 04:57 UTC 通过；
6. `EllipticRH.lean`（Sutherland 自提挑战，定理 `OAI.NumberTheory.EllipticRank.arithmetic`）—— 06:30 UTC 通过。[2]

更硬核的是，每个挑战都要连闯 8 关：先用 `lean4export` 导出挑战环境（`challenge export`），再分别过 `comparator`（Lean v4.36.0）、`con-leche --compare`（Lean v4.37.0-rc2）与 `con-ron --compare`（Lean v4.37.0-rc2）三套比对器，确认证明确实兑现了挑战声明，接着把完整证明导出交给四个彼此独立的内核——`Lean paranoid`、`nanoda`、`con-leche` 与 `con-ron`（Lean v4.36.0）——逐条声明重算类型检查。[2] 换句话说，即便 Lean 官方内核某处藏着罕见漏洞，也很难同时骗过用不同语言与实现写出来的四套独立类型检查器。而且 Sutherland 把 `ndjson` 格式的证明导出文件全部放了出来，任何研究者无需从头编译 19,775 个模块，直接拿独立内核重跑导出文件就能复现这 48 项结果。[2]

第三道防线最关键，也是之前很多人质疑 AI 形式化证明时最容易卡壳的地方：**陈述忠实度（statement faithfulness）**。我在[《OpenAI 数学撤稿周：Lean 编译通过，到底证明了什么》](/cn/blog/ai-math-verification-lean-faithfulness/)里拆解过，如果定理陈述本身被偷偷改写、定义里埋了退化条件，哪怕内核全绿也毫无意义。这一次，Sutherland 专门把 `WeierstrassCurve.Affine.Rat.weakBSD` 拿去和 Google DeepMind 开源的 `FormalConjectures/Millennium/BSD.lean`（2026 年 12 月 15 日提交 `6d4b1f31`）以及 `FormalConjectures/Wikipedia/HasseWeil.lean` 做比对：两边跑在完全相同的 Lean v4.34.1 和 Mathlib `d13f23b7` 上，**陈述逐字一致**。[2][3] 把所有包装层展开后，剩下的全是 Mathlib 标准原语——`WeierstrassCurve.LSeries`、`Meromorphic`、`meromorphicOrderAt`、`Module.finrank` 与 `WeierstrassCurve.Affine.Point`——Lean 用最严格的按定义相等（`rfl`）直接放行。[2] 这意味着「偷换定理陈述」这条怀疑路径，至少在弱 BSD 主定理上被彻底堵死了。

至于这套证明的体量，看一眼四个闭合依赖图的代码统计就能感受到冲击力。因为各子证明共享大量底层模块，四个挑战的依赖闭包存在重叠，合并去重后一共是 **19,775 个模块、2,266,284 行有效代码（含空行注释共 2,937,788 行）**，包含 **334,478 条声明**（其中 **272,048 条**实际出现在证明项中）。[2] 为了方便人类阅读这座庞然大物，Sutherland 还做了一个可缩放的 Proof Explorer（明确标明只是阅读辅助工具，不参与正确性验证），并在验证过的导出文件上跑通了 T1 至 T4 四项自动一致性测试。[2]

<svg viewBox="0 0 640 318" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="家族 386 四个验证闭包的代码行数、模块数与合并规模统计" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit">
  <rect x="10" y="10" width="620" height="298" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
  <text x="320" y="36" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">家族 386 代码体量与 6×8 验证矩阵（有效代码行数 / 模块数）</text>

  <text x="26" y="68" font-size="11.5" font-weight="600" fill="currentColor">合并去重总计（6 挑战全过 · 48/48）</text>
  <rect x="26" y="76" width="440" height="18" rx="4" fill="currentColor" fill-opacity="0.78"/>
  <text x="474" y="89" font-size="11" font-weight="600" fill="currentColor">2,266,284 行 · 19,775 模块</text>

  <text x="26" y="116" font-size="11" fill="currentColor">BSD.WeakBSD（BSD、EllipticRH）</text>
  <rect x="26" y="124" width="315" height="16" rx="4" fill="currentColor" fill-opacity="0.48"/>
  <text x="349" y="136" font-size="10.5" fill="currentColor">1,623,746 行 · 14,694 模块（总 2,088,968 行）</text>

  <text x="26" y="160" font-size="11" fill="currentColor">FunctionFieldBSD.Comparator（函数域 BSD、曲面 Tate）</text>
  <rect x="26" y="168" width="108" height="16" rx="4" fill="currentColor" fill-opacity="0.40"/>
  <text x="142" y="180" font-size="10.5" fill="currentColor">558,412 行 · 3,585 模块（总 736,815 行）</text>

  <text x="26" y="204" font-size="11" fill="currentColor">ShaAV.Comparator（数域阿贝尔簇 Ш 有限）</text>
  <rect x="26" y="212" width="103" height="16" rx="4" fill="currentColor" fill-opacity="0.34"/>
  <text x="137" y="224" font-size="10.5" fill="currentColor">531,495 行 · 5,493 模块（总 694,620 行）</text>

  <text x="26" y="248" font-size="11" fill="currentColor">ShaFiniteness.Comparator（椭圆曲线 Ш 有限）</text>
  <rect x="26" y="256" width="94" height="16" rx="4" fill="currentColor" fill-opacity="0.28"/>
  <text x="128" y="268" font-size="10.5" fill="currentColor">485,093 行 · 4,946 模块（总 632,242 行）</text>

  <line x1="26" y1="284" x2="614" y2="284" stroke="currentColor" stroke-opacity="0.16"/>
  <text x="320" y="299" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.78">合计 2,937,788 总行数 · 334,478 条声明（272,048 条入证明项）· 每挑战经 4 套比对/导出 + 4 套独立内核校验</text>
</svg>

*四个验证闭包的模块数与代码行数（因依赖共享，合并规模小于四者之和）。全部数据取自 Andrew Sutherland 的验证报告。[2]*

## 从 X 到 Hacker News：热议焦点，以及它为什么动不了比特币

12 月 20 日 01:23 UTC，Sam Altman（`@sama`）在 X 上发了一条极短的帖子，只写了论文标题「The rank conjecture of Birch and Swinnerton-Dyer for elliptic curves over Q」并附上仓库链接，很快收获约 1.9 万点赞，直接把「Birch and Swinnerton-Dyer」送上了全球搜索飙升榜。[5] 随后消息冲上 Hacker News 首页，截稿时主讨论帖已累积 365 分、286 条评论。[6]

[![Hacker News 上关于 OpenAI 弱 BSD 猜想论文的讨论截图](/assets/birch-swinnerton-dyer-openai-lean-check/hn-bsd-discussion.png)](https://news.ycombinator.com/item?id=50972208)

*Hacker News 主讨论帖截图（365 points，286 comments）：一半评论在求通俗科普，另一半在争论 AI 形式化证明推进速度与人类理解之间的落差。[6]*

翻看 HN 评论区，社区情绪明显分成了两股。一边是大量工程师出身的读者在认真补课——椭圆曲线上的有理点到底怎么加、秩的几何直觉是什么、为什么 L 函数的零点阶数能预测有理点个数；另一边则是形式化验证实践者与怀疑派的交锋：一周前 abc 猜想还有一项挑战没过，才过七天，一个规模大出数倍、直接对齐 DeepMind 官方千禧年陈述的 226 万行证明就 48/48 全绿了，AI 产出形式化证明的速度已经快到远远甩开人类数学家的阅读带宽。[6]

而到了 X 的加密社区，恐慌则完全跑偏了方向。因为 BSD 猜想和比特币签名算法 ECDSA（曲线 `secp256k1`）里都带着「椭圆曲线」四个字，不少帖子开始追问：BSD 被证出来了，比特币私钥是不是要被破解了？

答案干脆利落：**完全无关，一点都动不了比特币或 TLS 证书。** 两者共享同一个数学对象的名字，却工作在截然不同的数域和问题上。BSD 猜想研究的是定义在无限域——**有理数域 ℚ**——上的椭圆曲线，问的是有理点群 `E(ℚ)` 的全局结构（代数秩）与 L 函数在 `s = 1` 处解析性质之间的关系；而比特币 `secp256k1` 以及互联网常用的椭圆曲线加密，全部运行在**有限素域 `𝔽_p`**（一个规模约 `2^256` 的有限集合）上，其安全性依赖的是椭圆曲线离散对数难题（ECDLP）：已知基点 `G` 和公钥 `Q = kG`，在有限群里反推私钥整数 `k` 在计算上不可行。证明有理数域上的弱 BSD 秩等式，既没有给出求解有限域离散对数的多项式时间算法，也没有削弱 `secp256k1` 的任何一位安全强度。把 BSD 和比特币挂钩，就像听说有人证明了关于素数分布的新定理就担心自家银行卡密码立刻失效一样，属于典型的望文生义。

## 对比 12 月 13 日的 abc 猜想：226 万行之后，瓶颈换了位置

把 12 月 13 日的 [abc 猜想预印本](/cn/blog/abc-conjecture-openai-preprint-lean-check/) 和 12 月 19 日的 BSD 家族 386 放在一起看，变化非常清晰。abc 那次，Sutherland 检查的 4 个挑战里有 1 项（`MinimalFourTermException`）在两个检查器上挂了，而且复核页特意写明没有核对陈述忠实度；到了 BSD 这次，6 个挑战 48/48 全过，连复核者自己临时抽出来的 `EllipticRH.lean` 也一把通过，主定理更是和 DeepMind 的 `FormalConjectures` 逐字对上，靠 `rfl` 锁死了陈述忠实度。[2][3]

这意味着什么？在数学史的绝大多数时间里，一个惊天大猜想的证明发布后，最折磨人、也最容易陷入罗生门的问题是「这到底对不对」——望月新一关于 abc 猜想的 IUT 论文争了十几年，Scholze 与 Stix 指出关键缺口，双方至今各执一词。而当一个证明以 Lean 4 形式化提交、过完四套独立内核、并且与公认基准陈述按定义相等时，「定理本身在 ZFC 级别的经典数学公理下是不是真的」这件事，其实已经有了极高确定性的机器背书（前提仅剩四个独立内核不存在同源漏洞，以及 Mathlib 底层定义本身忠于数学共识）。

但瓶颈并没有消失，它只是换了一个位置：从**「机器真假」**转移到了**「人类理解」**。

226.6 万行 Lean 代码、19,775 个模块、27 万条参与证明的声明，已经远远超出单个数学家靠肉眼通读的尺度。哪怕机器已经敲定「从三公理出发，每一步推理无误，终点确是弱 BSD」，人类数学界仍然面临三件机器替代不了的事：第一，核对那四篇人类可读的 PDF 预印本是不是忠实反映了 Lean 里的实际论证路径，还是说 AI 写给人类看的故事和它真正用来过编译器的机器路径并不完全是一回事；第二，把这 226 万行里真正具有洞察力的新结构、新引理提炼出来，变成人脑能消化、能教给研究生、能迁移去攻克强 BSD 首项系数或其他猜想的数学工具；第三，走完克雷数学研究所的正式规则——千禧年大奖明确要求证明必须在具有国际声誉的同行评议期刊发表，并经受数学界两年的广泛接受与检验，不会只凭一份仓库提交和机器绿灯就发支票。[4]

以后类似规模的 AI 数学证明大概率会接连出现。再遇到「某实验室放出百万行 Lean 证明攻克大猜想」的消息，与其跟着热搜情绪起落，不如顺手过一遍这四道筛子：

1. **看陈述有没有对齐外部基准**：定理是不是在标准库（如 Mathlib、`FormalConjectures`）上零修改、按定义相等地对齐了公认陈述，还是自己另起炉灶写了私有定义？
2. **看复核是不是零缓存、多内核**：有没有第三方在断网隔离环境下从源码重编，并且通过了不止一个独立类型检查器，公理集是否干干净净？
3. **看证明边界切在哪里**：究竟证完了整个猜想，还是只证了弱版、特例或函数域版本？论文里声称的推广哪些进了 Lean、哪些还停在纸面？
4. **把「定理为真」和「人类懂了」分开算**：机器全绿足以把讨论从「是不是民科炒作」拉进「认真研读」的档位，但真正的学术吸收、期刊评议与后续数学演进，才刚刚开场。

按这四道筛子量下来，OpenAI 的 BSD 家族 386 交出了一份罕见扎实的答卷：它没有解决强 BSD 的首项系数，也远未走完克雷奖的评议程序，但在有理数域的弱 BSD 秩猜想与 `Ш` 有限性上，它已经拿到了迄今为止最硬的一张机器证书。

## 参考来源

1. OpenAI，`openai/math` 仓库（Family 386: *The Birch and Swinnerton-Dyer rank conjecture and Tate–Shafarevich groups*，提交 `25d68c071b48`，2026-12-19）：<https://github.com/openai/math>
2. Andrew Sutherland（MIT），OpenAI BSD Lean verification status & Proof Explorer（2026-12-20 22:42 UTC 更新）：<https://math.mit.edu/~drew/openai-bsd/>
3. Google DeepMind，`formal-conjectures`（`FormalConjectures/Millennium/BSD.lean`，提交 `6d4b1f31`，2026-12-15）：<https://github.com/google-deepmind/formal-conjectures>
4. Andrew Wiles，Clay Mathematics Institute Official Problem Description: *The Birch and Swinnerton-Dyer Conjecture*：<https://www.claymath.org/millennium/birch-and-swinnerton-dyer-conjecture/>
5. Sam Altman（`@sama`），X 帖子（2026-12-20 01:23 UTC）：<https://x.com/sama>
6. Hacker News，《The rank conjecture of Birch and Swinnerton-Dyer for elliptic curves over Q》（365 points，286 comments）：<https://news.ycombinator.com/item?id=50972208>
7. 站内：[abc 猜想与 OpenAI 的 82 页预印本：Lean 过了独立检查，同行评议还在后面](/cn/blog/abc-conjecture-openai-preprint-lean-check/)
8. 站内：[OpenAI 数学撤稿周：Lean 编译通过，到底证明了什么](/cn/blog/ai-math-verification-lean-faithfulness/)
