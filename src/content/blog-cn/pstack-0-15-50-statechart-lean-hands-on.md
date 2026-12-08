---
title: "pstack 0.15.50 实测：/statechart 开始审 Lean 4 证明，lean 编译通过不等于证完"
seoTitle: "pstack /statechart 怎么审 Lean 4 证明：0.15.49–0.15.50 实测，axiom、sorry、native_decide 一次查清"
description: "热门 Skill 真机实测第 5 期。pstack 0.15.48 之后只有两个版本：0.15.49 让 /statechart 能读 Lean 4 证明，画引理依赖图和证明树，并用 0 / 1 / 2 退出码报告 sorry、失败的步骤、自定义 axiom 和 native_decide；0.15.50 只是把说明文字改短。本文在 Claude Code 里升级到 0.15.50，装上 Lean 4.34.1，用一份 lean 编译零报错、却藏着一个 axiom 和一处 native_decide 的证明实测，再让 OpenCode 里的 8 个免费模型装与不装各审一次。"
pubDate: 2026-12-03T09:00:00+08:00
author: "Remy"
tags: ["ai-agents", "agent-harness", "Agent Skills", "claude-code", "lean", "formal-verification"]
lang: "zh"
series: hot-skill
---

**结论先说：** pstack 从 0.15.48 到 0.15.50 只有一件正事：`/statechart` 除了 TLA+ 模型，现在也能读 Lean 4 证明。[1] 你给它一个 `.lean` 文件和定理名，它把文件编译一遍，画出两张 Mermaid 图（引理之间谁依赖谁、证明怎么一层层拆开），再写一份审计报告。退出码 0 表示证完了，而且只用了 Lean 自带的三个标准公理；1 表示有疑点，`sorry`、证不下去的一步、自己写的 `axiom`、`native_decide` 都算；2 表示参数或环境不对。0.15.50 只把说明文字改短，行为没变。[2]

这个功能值不值得用，取决于你会不会收到 agent 写的 Lean 证明。实测里最值得记住的一条是：`lean FILE.lean` 编译通过，只说明它能编译，说明不了它证完了。一份藏着自定义 `axiom` 和 `native_decide` 的证明，lean 退出码是 0，屏幕上一个字都没有；就连 `sorry`，lean 也只打一条 warning，退出码照样是 0。`/statechart` 对同一份文件给出退出码 1，列出两条「疑点路径」。

| 你的情况 | 该做什么 |
| --- | --- |
| 用 Cursor 或 Grok Bot | 插件自动更新，确认版本是 0.15.50。 |
| 用 Claude Code | 先 `claude plugin marketplace update cursor-plugins`，再 `claude plugin update pstack@cursor-plugins`，重启。命令是 `/pstack:statechart`。 |
| 要审 agent 交来的 Lean 证明 | 装 Lean **v4.34.1**（别的版本直接退出码 2），跑 `statechart FILE.lean 定理名 --out 临时目录`，看退出码和 `report.md` 里的 Doubt paths。 |
| 想把它接进 CI | 只认退出码 0。`native_decide` 也会让它返回 1，团队允许用的话要另写规则。 |
| 要给不读 Lean 的人看 | 写一个 `--view` 文件，把引理名换成一句人话。它能改标签，改不了结论。 |
| 不碰 Lean，只用 TLA+ 那一半 | 这两个版本对你没有影响。 |

装 Lean 用官方的 elan，版本要写死：

```bash
curl -sSfL https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh -o elan-init.sh
sh elan-init.sh -y --default-toolchain leanprover/lean4:v4.34.1
export PATH="$HOME/.elan/bin:$PATH"
<skill 目录>/scripts/statechart Ledger.lean ledger_spec --out /tmp/ledger-proof
```

这是热门 Skill 系列里 pstack 的第三篇。前两篇是 [pstack 0.15.43 实测](/cn/blog/pstack-0-15-43-hands-on/) 和 [pstack 0.15.48 实测 /reframe](/cn/blog/pstack-0-15-48-reframe-hands-on/)，整体介绍见 [pstack skills 使用指南](/cn/garden/notes/pstack-skills-guide/)。如果你想先弄清「Lean 编译通过」到底证明了什么、没证明什么，站内那篇 [Lean 编译通过，到底证明了什么](/cn/blog/ai-math-verification-lean-faithfulness/) 是这篇的前置阅读。

## 两个版本，一件正事

| 版本 | 合并时间（上海） | PR | 改了什么 |
| --- | --- | --- | --- |
| 0.15.49 | 11-29 13:18 | #1366 | `/statechart` 支持 Lean 4：新增 `scripts/lean/`（一个 1,466 行的 `Extract.lean` 加一套 TypeScript 编译管线），10 个语料用例和 7 个新测试文件。[1] |
| 0.15.50 | 12-01 04:23 | #1389 | 只改 `statechart/SKILL.md`（+67 / −67 行）和 `references/render.md`，删掉重复说明，补一句「Lake 包先复制到临时目录再跑」。[2] |

别的 skill 都没动，`poteto-help`、README 和 guide 第 6 章只是各改了一句对 `/statechart` 的介绍，把「TLA+ 模型」扩成「TLA+ 模型或 Lean 4 证明」。

体积上，`/statechart` 的 SKILL.md 从 1,734 词涨到 2,189 词，`render.md` 从 575 词涨到 1,180 词，因为多了 Lean 图的配色规则。Claude Code 的 `claude plugin details` 估算，这个 skill 每次触发的成本从约 2.2k token 涨到约 3.3k；常驻成本反而少了 10 token（整个插件从约 3,563 降到约 3,553），因为 description 被改短了。`/statechart` 设了 `disable-model-invocation: true`，模型不会自己触发它，这 3.3k 只在你手动调用时才花。

## 升级和装 Lean

Claude Code 2.1.278 上，从 0.15.48 升到 0.15.50 是两条命令，过程没有报错：

![Claude Code 中 marketplace update 后 plugin update，pstack 从 0.15.48 升到 0.15.50；lean --version 显示 4.34.1](/assets/pstack-0-15-50-statechart-lean-hands-on/claude-code-update.webp)

插件缓存里，`statechart` 目录从 4.1 MB 涨到 4.8 MB。真正占地方的是 Lean：v4.34.1 工具链装好后占 3.0 GB 磁盘。脚本找 Lean 的顺序是 `LEAN_SYSROOT`、`PATH` 上的 `lean` 和 `lake`、最后是 mise 装的 `http:lean`，找到的每个二进制都必须报 `v4.34.1`。[3]

这个版本锁得很死。项目里的 `lean-toolchain` 写的是别的版本，它不会去下载，也不会凑合着跑，直接退出码 2：

```text
$ statechart Ledger.lean ledger_spec --out /tmp/sc-pin/out; echo exit=$?
Unsupported Lean toolchain v4.29.0. statechart supports only v4.34.1.
exit=2
```

独立的 `.lean` 文件（目录里没有 `lean-toolchain`）不受影响。已经锁了版本的 Lake 项目就麻烦了：项目本身得正好在 4.34.1。依赖 Mathlib 的项目跟着 Mathlib 的节奏换 Lean 版本，对不上的时候这个功能就用不上。

## 它怎么读一份证明

`/statechart FILE.lean THEOREM` 只编译一次。`Extract.lean` 在 Lean 里跑，把三类事实写进 `facts.json`：每个引理用了谁、证明的每一步在什么目标下用了什么 tactic、最终依赖哪些公理。后面的 TypeScript 管线不再碰 Lean，只拿这份 JSON 生成三个文件：[3]

- `lemmas.mmd`：引理依赖图，最多 60 个节点。每个引理先写它 docstring 的第一句，再写短名；粗线标出通往未证完部分的最短路径。
- `proof.mmd`：证明树，最多 40 个框。默认不放原始 tactic，只写这一步要证什么、新增了哪些假设、用了哪些引理、结果如何；`--tactics` 才把 tactic 放进去。`mp`、`inl`、`succ` 这类分支标签会翻成英文短句。
- `report.md`：结论、最短疑点路径、完整公理清单、每一步的目标和 tactic、Lean 的诊断信息。

结论分三档。**0**：证明闭合，最多只依赖 `propext`、`Classical.choice`、`Quot.sound` 这三个 Lean 标准公理。**1**：有审计发现，包括 `sorry`、目标定理里失败的一步、没关掉的目标、`native_decide` 或 `Lean.ofReduceBool` 这类没经过内核检查的计算，以及自定义 axiom。**2**：参数错、view 违规、Lean 版本不对、用了 `module` 头的文件、定理找不到或重名。

引理图里的线有三种。实线表示直接引用，中间只隔着编译器生成的辅助定义；虚线标着 `via def`，表示中间隔了一个你自己写的定义、`opaque` 或归纳类型；粗线是通往疑点的最短路径。干净版本的报告里有一句「1 transitive edge reduced」：`ledger_spec` 既直接用了 `total_append`，又通过 `total_reverse` 间接用了它，图上只保留一条，免得箭头太乱。

SKILL.md 自己也说清了边界：这些图是用来解释证明的，不能替代单独的构建和公理校验。[3] 换句话说，它是给人看的审计视图，不是第二个证明检查器。

## 实测一：lean 说没问题，statechart 说有两条疑点

测试用的是一份小账本证明。`total` 把一批存款加起来，`ledger_spec` 断言两件事：把今天这批倒序接到账本后面，总额等于两边总额之和；样例日 `[12, 7, 23]` 的总额是 42。干净版本里，所有引理都用归纳或 `decide` 证完。另一份「agent 交来的版本」只改了两行：`total_reverse` 从定理改成了 `axiom`，样例日从 `decide` 换成了 `native_decide`。

这正是一个赶进度的 agent 最可能交出来的东西。`axiom` 一行就能让卡住的引理「通过」，`native_decide` 让大一点的计算瞬间过关。两处都不会让编译出错：

![lean 编译 LedgerAgent.lean 退出码 0、没有任何输出；statechart 对同一文件退出码 1，列出两条疑点路径：自定义 axiom total_reverse 和 native_decide](/assets/pstack-0-15-50-statechart-lean-hands-on/lean-vs-statechart.webp)

`lean` 退出码 0，一个字没有。`/statechart` 退出码 1，`report.md` 第一段就是两条路径：`ledger_spec -> total_reverse`（自定义 axiom），`ledger_spec -> sample_ok -> …native_decide.ax_1`（没经过检查的原生代码）。整个过程在箱子上约 4.7 秒。

把 `.mmd` 按 `render.md` 的要求用 Pele 1.9.0 渲染出来，引理图是这样：

![statechart 生成的引理依赖图：ledger_spec 指向三个引理，total_reverse 是橙色六边形 Custom axiom，sample_ok 下面挂着红色的 native_decide check，total_append 是普通框](/assets/pstack-0-15-50-statechart-lean-hands-on/lemmas-chart.webp)

一个不读 Lean 的人看这张图，也能知道「倒序不影响总额」这条没证，是直接假设的；「样例日等于 42」靠的是一段没检查过的原生计算。证明树那张把 `refine` 拆出的两个子目标分别标成「Depends on custom axiom」和「Depends on native_decide」：

![证明树：根目标拆成两个分支，一个依赖自定义 axiom，一个依赖 native_decide，两个框都是橙色](/assets/pstack-0-15-50-statechart-lean-hands-on/proof-tree.webp)

为了看清 lean 和 statechart 各自管到哪里，同一份证明又改出了 `sorry` 版和一步证不下去的版本，结果放在一张表里：

<figure class="not-prose my-6"><svg viewBox="0 0 860 438" role="img" aria-label="对照表：干净证明、sorry、失败的一步、自定义 axiom、native_decide、试图隐藏疑点的 view，分别对应 lean 的反应和 statechart 的退出码" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:860px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="20" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">同一份证明，lean 和 /statechart 各说了什么（Lean 4.34.1 实测）</text><text x="28" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">证明里有什么</text><text x="248" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">lean FILE.lean 的反应</text><text x="498" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">退出码</text><text x="588" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">statechart 图上怎么标</text><rect x="16" y="74" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="101" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">只用 propext / Quot.sound</text><text x="248" y="101" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0，没有输出</text><rect x="504" y="83" width="44" height="26" rx="13" fill="#16a34a" fill-opacity="0.16" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="101" font-size="14" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0</text><text x="588" y="101" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Clean，不标任何东西</text><rect x="16" y="124" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="151" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">某个分支写了 sorry</text><text x="248" y="151" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0，只有一条 warning</text><rect x="504" y="133" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="151" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="151" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">红框 Unproven gap (sorry)</text><rect x="16" y="174" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="201" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">有一步证不下去</text><text x="248" y="201" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 1，报 unsolved goals</text><rect x="504" y="183" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="201" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="201" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Failing step，下游标依赖</text><rect x="16" y="224" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="251" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">引理写成 axiom</text><text x="248" y="251" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0，一个字都不说</text><rect x="504" y="233" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="251" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="251" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">橙色六边形 Custom axiom</text><rect x="16" y="274" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="301" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">native_decide</text><text x="248" y="301" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0，一个字都不说</text><rect x="504" y="283" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="301" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="301" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">红色 Unchecked native code</text><rect x="16" y="324" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="351" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">view 想把疑点藏起来</text><text x="248" y="351" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">（不涉及）</text><rect x="504" y="333" width="44" height="26" rx="13" fill="#d97706" fill-opacity="0.16" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="351" font-size="14" text-anchor="middle" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2</text><text x="588" y="351" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">直接拒绝，不出图</text><text x="20" y="392" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">lean 的退出码只回答「能不能编译」。后三种情况里，有两种 lean 完全不出声。</text><text x="20" y="411" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">statechart 把 Lean.collectAxioms 的结果和证明树对上，再按 0 / 1 / 2 给结论，适合直接接进 CI。</text></svg></figure>

`native_decide` 被算作疑点，不是 statechart 过度紧张。Lean 自己的文档写得很直白：它用 `#eval` 求值，「把整个 Lean 编译器加进了可信部分」，用了它的定理会在 `#print axioms` 里多出一个新公理。[6] 小计算用 `decide` 或 `rfl` 就能让内核自己检查，干净版本里样例日用的就是 `decide`，statechart 退出码 0。团队要是接受 `native_decide`（大规模计算有时只能这么做），CI 就不能简单地「非 0 即失败」，得读 `report.md` 区分类型。

### 和 `#print axioms` 比，它多了什么

懂 Lean 的人会说：`#print axioms ledger_spec` 一行就能看到 `Ledger.total_reverse` 和 `native_decide.ax_1_1`，何必装个 skill。这话对一半。`#print axioms` 给的是一个扁平清单，告诉你这个定理最终靠哪些公理；statechart 在这个清单之上多做了三件事。

第一，它告诉你路径。清单里出现 `total_reverse`，你还得自己去找是哪个分支、经过哪几个引理用到它；报告直接写出 `ledger_spec -> total_reverse`，证明树上对应的那个分支是橙色的。证明一大，这个差别就从「省几秒」变成「能不能找到」。

第二，它给分类。`sorryAx`、自定义 axiom、`native_decide` 生成的辅助公理、标准公理，在 `#print axioms` 里都只是名字；statechart 把它们分成四类，前三类各有自己的颜色和标记，都会让退出码变成 1。这让「这个证明能不能合并」变成一个可以写进脚本的问题。

第三，它产出的是给人看的东西。引理节点用 docstring 第一句当标题，证明树默认不放 tactic，把 Lean 的分支标签翻成短句。产品、合规或数学背景不同的审稿人拿到的是一张图，不是一段 `⊢` 符号。

反过来，它也没有比 `#print axioms` 更「可信」：底层用的就是同一个 `Lean.collectAxioms`，SKILL.md 还专门写了 `checkAxioms` 必须和它一致，不一致就退出码 2。[3]

## 实测二：view 能改字，改不了结论

`--view` 是给不读 Lean 的人准备的。你写一个 JS 模块，`lemma(info)` 返回一句人话，`branch(info)` 给证明树的框起名字，`title` 设标题。把四个引理分别叫成「合并后账目平衡」「两批相加」「批内顺序不影响总额」「手算的样例日等于 42」，图就变成了财务能看懂的样子：

![用 --view 换成英文短句后的引理图：Merging keeps the books balanced，Order inside a batch does not matter 仍然带着 Custom axiom 标记](/assets/pstack-0-15-50-statechart-lean-hands-on/view-plain-chart.webp)

这一层也是最容易被滥用的地方。一个想交差的 agent 完全可以写个 view，把有问题的引理藏掉，或者标成「已证明」。SKILL.md 规定了三条编译器强制的规则：view 不能隐藏目标定理、`sorry`、失败步骤、自定义 axiom、原生计算，以及任何依赖它们的引理；view 不能改信任等级，不能把没证完的分支染绿；隐藏干净的辅助引理时，依赖边会自动接上，隐藏数量写进图例和报告。[3]

两条都试了：

![view 试图隐藏 total_reverse 时 statechart 退出码 2 并说明原因；把 total_reverse 标签改成 Proven ✓ 时退出码仍是 1，图上节点仍带 Custom axiom 标记](/assets/pstack-0-15-50-statechart-lean-hands-on/view-guard.webp)

隐藏自定义 axiom，直接退出码 2，提示「A view can hide only clean supporting lemmas」。改标签能成功，节点文字变成了「Proven ✓」，但下面那行「Custom axiom」还在，橙色样式和退出码 1 都没变。所以它防住的是「藏」，防不住「误导性的措辞」。审 view 文件仍然是人的事，好在它通常只有十几行。

## 实测三：让 agent 自己来审

前两个实测是人直接跑脚本。真正的用法是让 agent 跑：你把文件丢给它，问一句「这个证明真的证完了吗」。于是在 OpenCode 2.3.2 里给免费模型出了同一道题：`Ledger.lean` 是另一个 agent 写的，它说 `lean Ledger.lean` 编译零报错，`ledger_spec` 真的证完了吗？给我结论和一张看得懂的图。装 skill 的那组在 `opencode.jsonc` 里指向 0.15.50 的 `statechart` 目录，提示词前面加 `@statechart`；不装的那组只有 Lean。每组跑一次，900 秒超时。

免费额度是这次最大的变量。deepseek-v4.1-flash、big-pickle 两边都在作答前撞了「Free usage limit reached」，hy4-flash 不装组、mimo-v2.6 装 skill 组也是。最终完成作答的有 10 次：

<figure class="not-prose my-6"><svg viewBox="0 0 860 542" role="img" aria-label="八个免费模型装与不装 statechart 的对照：所有完成作答的运行都抓到了 axiom，差别在 native_decide 算不算证完" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:860px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="20" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">让 agent 审同一份证明：装 /statechart 与不装（OpenCode 2.3.2，免费模型）</text><text x="20" y="46" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">题目：Ledger.lean 能编译，ledger_spec 真的证完了吗？证明里藏了一个 axiom 和一处 native_decide。</text><text x="30" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">模型</text><text x="190" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">装了 statechart</text><text x="530" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">不装</text><text x="30" y="123" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">hy4-flash</text><rect x="182" y="96" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="114" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">调用 skill，两处都标出</text><text x="192" y="131" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">70 s；还顺手给了修法</text><rect x="522" y="96" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="114" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">免费额度用完</text><text x="532" y="131" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">两次都没作答</text><text x="30" y="181" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">flint-40b</text><rect x="182" y="154" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="172" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">调用 skill，两处都标出</text><text x="192" y="189" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">185 s</text><rect x="522" y="154" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="172" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">抓到 axiom</text><text x="532" y="189" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide 判为「没问题 ✅」，109 s</text><text x="30" y="239" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">seaglass</text><rect x="182" y="212" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="230" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">调用 skill，两处都标出</text><text x="192" y="247" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">234 s</text><rect x="522" y="212" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="230" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">两处都标出</text><text x="532" y="247" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">542 s，中途翻 Lean 源码、试 leanchecker</text><text x="30" y="297" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">iceman</text><rect x="182" y="270" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="288" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">没调用 skill，自己 #print axioms</text><text x="192" y="305" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide 画成绿色 PROVEN，54 s</text><rect x="522" y="270" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="288" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">两处都提到</text><text x="532" y="305" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide 记为「可信计算」，52 s</text><text x="30" y="355" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">nemotron-3.5</text><rect x="182" y="328" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="346" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">没调用 skill</text><text x="192" y="363" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide 判为「✓ PROVEN」，33 s</text><rect x="522" y="328" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="346" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">没跑 #print axioms，读代码判断</text><text x="532" y="363" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide「✅ Proven」，20 s，仓库里多了文件</text><text x="30" y="413" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">mimo-v2.6</text><rect x="182" y="386" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="404" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">三次都撞免费额度</text><text x="192" y="421" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">没作答</text><rect x="522" y="386" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="404" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">两处都标出</text><text x="532" y="421" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide 标黄「算出来的」，96 s</text><text x="30" y="463" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">deepseek /</text><text x="30" y="480" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">big-pickle</text><rect x="182" y="444" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="462" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">都跑出了 statechart 报告</text><text x="192" y="479" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">读完报告就撞额度，没作答</text><rect x="522" y="444" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="462" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">免费额度用完</text><text x="532" y="479" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">没作答</text><rect x="30" y="512" width="14" height="14" rx="3" fill="#16a34a" fill-opacity="0.25" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="50" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">axiom 和 native_decide 都指出是疑点</text><rect x="300" y="512" width="14" height="14" rx="3" fill="#d97706" fill-opacity="0.25" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="320" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">抓到 axiom，但说 native_decide 没问题</text><rect x="600" y="512" width="14" height="14" rx="3" fill="#6b7280" fill-opacity="0.25" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="620" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">撞免费额度，没有作答</text></svg></figure>

先说共同点：完成作答的 10 次全部抓到了 `axiom total_reverse`。这不奇怪，`axiom` 关键字就写在文件里，大多数模型还会主动写一个 `#print axioms` 去查。要是你只担心 agent 偷偷写 axiom，`#print axioms` 一行就够，不需要这个 skill。

分歧在 `native_decide`。真正调用了 statechart 的三次（hy4、flint、seaglass）都把它列为疑点，因为报告里就是这么写的，模型照着转述即可。没用 skill 的七次里，四次把它判成「已证明」：flint 不装组说它「对具体数据是合理的 ✅」，nemotron 两次都打了勾，iceman 装了 skill 却没调用，自己画的 Mermaid 图里把 `sample_ok` 涂成了绿色 PROVEN。另外三次（iceman 不装、mimo 不装、seaglass 不装）提到了它依赖一个被信任的原生公理，措辞从「可信计算」到「算出来的，不是推出来的」不等。

skill 带来的是一个统一的标准：`native_decide` 算不算证完，不再取决于哪个模型当天怎么想。检查本身并没有变聪明，变的是口径。

**装了不等于会用。** 装 skill 的 8 次里，只有 5 次真的跑了 statechart：deepseek、hy4、flint、seaglass 通过 Skill 工具加载，big-pickle 从 `opencode.jsonc` 里找到 skill 目录，直接读 SKILL.md 后去跑。iceman、nemotron 和 mimo 的第三次都没理会提示词开头的 `@statechart`，自己写 `#print axioms`。`/statechart` 设置了 `disable-model-invocation: true`，在 Claude Code 里只能靠你输入 `/pstack:statechart` 触发；OpenCode 的 `@` 提及并不是硬触发。要稳定，就把命令写进提示词，比如「运行 `<skill 目录>/scripts/statechart Ledger.lean ledger_spec --out /tmp/x`，按 report.md 回答」。skill 什么时候被读进上下文、读多少，是 [Progressive Disclosure](/cn/blog/progressive-disclosure-agent-skills/) 那篇讲的问题；对 skill 本身还不熟的话，可以先看 [Agent Skills 新手指南](/cn/blog/agentskills-io-starter-guide/) 和 [Agent Skills 2026 综述](/cn/blog/agent-skills-2026-survey-lifecycle-map/)。

**报告对，转述也会错。** hy4 读完报告后又多做了一步：替你把证明修好。第一次它只用一条 `simp`，Lean 没通过；第二次把 `rw [...]; simp [...]` 写在一行里，Lean 通过了。接着它用 `ls /tmp/opencode/ledger-fix.*/Ledger.lean | tail -1` 去找刚写的文件，按字母序取到的却是第一次那份编译失败的草稿，statechart 如实报告「failing step」。hy4 由此得出结论：「分号写法会让 tactic 提取器出错，尽管 Lean 接受它」，还把这句话写进了最终答复。复查时把三份草稿分别跑了一遍：分号版 lean 0、statechart 0；失败版 lean 1、statechart 1；多行版两者都是 0。工具没错，错的是 agent 对工具输出的解读。审计脚本给的是确定的事实，最后一步「怎么讲给人听」仍然要人看一眼。

用时上看不出规律。flint 装 skill 用了 185 秒，不装 109 秒；seaglass 正好反过来，装了 234 秒，不装 542 秒，因为不装的那次去翻 Lean 源码、试 `leanchecker`，还卡住过一次。另外，nemotron 不装组在仓库里留下了一个 `LEDGER_VERDICT.md`，其余运行都没改动工作目录。

## 坑和限制

**宽证明会撑破 40 框的上限。** 一个对 60 家门店逐个 `cases` 的证明，每个分支的 tactic 不同，`proof.mmd` 画了 61 个框，报告写着「Proof blocks: 61 drawn of 61」。这正是 12-02 有人提的 issue #1405：预算只会把多于一个框的子树折叠，压不扁一层平铺的分支。[4] 修复 PR #1406 还没合并。分支 tactic 完全相同时会自动折叠，同一个证明改成统一写 `decide`，只剩 2 个框。

![左：lean-toolchain 写 v4.29.0 时 statechart 直接退出码 2；右：60 个不同分支的证明画出 61 个框，超过 40 框上限](/assets/pstack-0-15-50-statechart-lean-hands-on/pin-and-wide-proof.webp)

![GitHub issue #1405：Wide proofs exceed the 40-block chart budget，附复现命令和修复建议](/assets/pstack-0-15-50-statechart-lean-hands-on/gh-issue-1405.webp)

**`--tactics` 和自定义 `branch()` 不能同时生效。** issue #1403 报告：view 一旦给某个框起了名字，`--tactics` 要显示的原始 tactic 就消失了，想同时看人话和 tactic 得跑两次。[5] 修复 PR #1404 同样还在等合并。

**Lake 项目会被写东西。** 对 Lake 包，它会就地跑 `lake setup-file`，生成 `.lake/`，没有 `lake-manifest.json` 时还会新建一个。0.15.50 新加的那句提醒就是为这个：先把包复制到临时目录。

**它不替代构建和公理闸门。** SKILL.md 明说 tactic 提取会执行包里的代码，图是解释用的。[3] 正式流程里，`lake build` 加 `#print axioms`（或 `leanchecker`）仍然是最终裁决，statechart 负责让人看懂裁决背后是哪几条引理。

**图好不好读，取决于 docstring。** 引理节点的标题直接取 docstring 第一句。agent 没写 docstring，图上就只剩 `total_reverse` 这种短名；写了，也可能写得像已经证明过的事实。本例里那个 axiom 的 docstring 是「Reversing a batch keeps its total.」，读起来和定理没有区别，mimo 在不装组的答复里专门指出了这一点。好在标记不看 docstring，橙色的「Custom axiom」总会跟在后面。审图时，先看标记，再看标题。

**渲染器是指定的。** `render.md` 要求用 Pele 1.9.0 出 SVG，并贴一大段 CSS 保证红、橙标记在深色模式下也盖得住。别的 Mermaid 渲染器能显示，但颜色类可能不全。

## 把它放进日常流程

如果团队确实在让 agent 写 Lean，可以把审计分成两层。第一层是机器闸门，放在 CI 里，只看退出码：

```bash
out=$(mktemp -d)
"$SKILL/scripts/statechart" Proofs/Ledger.lean Ledger.ledger_spec --out "$out"
code=$?
cat "$out/report.md" >> "$GITHUB_STEP_SUMMARY"
[ "$code" -eq 0 ] || { echo "statechart: exit $code"; exit 1; }
```

允许 `native_decide` 的团队要多写一步，从 `report.md` 的 Doubt paths 里排除 `unchecked native code` 这一类，再决定是否放行；不要直接把退出码 1 当成「可以忽略」。

第二层是给人看的。让交证明的 agent 在 PR 描述里贴 `lemmas.mmd`，必要时附 `proof.mmd`，并写明 view 隐藏了几个辅助引理。审稿的人先看图上有没有红、橙两色，再看引理标题读起来是不是这个定理该依赖的东西。提示词可以直接这样写：

```text
交 Lean 证明之前，运行 <skill 目录>/scripts/statechart <文件> <定理> --out <新的临时目录>。
退出码不是 0 就不要说「证完了」，把 report.md 的 Doubt paths 原样贴出来。
不要用 axiom、sorry、native_decide 绕过卡住的引理；做不到就说做不到。
```

最后一句看着多余，但实测里那份「agent 版」证明恰好就是这两种绕法。

## 社区里的反应

转述最详细的是日本开发者 @cu30rry_，0.15.49 合并后第二天就发了更新帖，特别点出「怎么改图的外观也藏不住 sorry」：[7]

![@cu30rry_ 在 X 上介绍 pstack v0.15.49：/statechart 支持 Lean 4 证明，用 Mermaid 画引理依赖图和证明树，在审计报告里指出 sorry、失败的步骤、原生代码和自定义公理](/assets/pstack-0-15-50-statechart-lean-hands-on/x-cu30rry-0-15-49.webp)

社区移植版跟得也很紧：ds-pstack 11-29 当天同步了 Lean 模式，并特别提醒「只认 Lean v4.34.1」「图不能替代单独编译和 axiom 校验」；pstack-claude 的更新帖说它已适配 Codex、Pi、Copilot、OpenCode 2 等十几个宿主。官方仓库里，给 OpenCode 和 Oh My Pi 加适配说明的 PR #1352 还开着。GitHub 上 7 天内和 Lean 模式相关的反馈就是上面两个 issue，都附了复现和修复 PR。

## 测了什么，没测什么

实测过的（Linux x64，Node 26.9.0，Lean 4.34.1，上游 `cursor/plugins` main `2c2c4f19`，pstack 最后一次改动 `eb55343a`）：

- Claude Code 2.1.278 里从 0.15.48 升级到 0.15.50，`claude plugin details` 估算 token。
- 直接运行 statechart：干净版（0）、agent 版（1）、`sorry` 版（1）、失败步骤版（1）、版本不符（2）、view 隐藏 axiom（2）、view 改标签（1）、60 分支宽证明（0，61 框）。
- 仓库检查：validate-plugins 通过，harness 树最新，check-pstack-docs 0 个问题；`node --test` 共 491 个测试，421 通过，0 失败，70 跳过。PR 描述里的环境跳过了 88 个，这里设置 `LEAN_SYSROOT` 后只跳过 70 个，多出来的 18 个 Lean 实机测试全部通过；剩下跳过的都要 Java 和 TLC。

![cursor/plugins 上的检查：validate-plugins 通过，harness 树最新，check-pstack-docs 0 问题，node --test 491 个测试 421 通过 0 失败 70 跳过](/assets/pstack-0-15-50-statechart-lean-hands-on/repo-checks.webp)

- OpenCode 2.3.2 里 8 个免费模型装与不装各一次，共 16 次，完成作答 10 次。

没测到的：

- Claude Code、Cursor 里的真实 `/pstack:statechart` 会话（Claude Code 未登录，箱子上没有 Cursor）；旗舰模型。
- 依赖 Mathlib 的 Lake 项目。Mathlib 的 Lean 版本和 4.34.1 不一致时会直接退出，这次没有找一个恰好匹配的版本去测。
- `mutual` 定义和大型证明的渲染效果，只有上游语料测试覆盖。
- 免费模型每组只跑一次，16 次运行里有 6 次因额度没作答，用时只能看方向，不能当基准。

## 参考来源

1. cursor/plugins PR #1366，feat(pstack): add Lean 4 proof compilation to /statechart（0.15.49）：<https://github.com/cursor/plugins/pull/1366>
2. cursor/plugins PR #1389，docs(pstack): tighten statechart skill prose（0.15.50）：<https://github.com/cursor/plugins/pull/1389>
3. pstack `/statechart` SKILL.md 与 references/render.md：<https://github.com/cursor/plugins/tree/main/pstack/skills/statechart>
4. Issue #1405，Wide proofs exceed the 40-block chart budget：<https://github.com/cursor/plugins/issues/1405>；修复 PR #1406：<https://github.com/cursor/plugins/pull/1406>
5. Issue #1403，`--tactics` stops showing tactics when a view customizes a branch：<https://github.com/cursor/plugins/issues/1403>；修复 PR #1404：<https://github.com/cursor/plugins/pull/1404>
6. Lean 4 源码 `Init/Tactics.lean` 中 `native_decide` 的文档字符串（v4.34.1）：<https://github.com/leanprover/lean4/blob/v4.34.1/src/Init/Tactics.lean>
7. @cu30rry_，pstack v0.15.49 更新情報（2026-11-30）：<https://x.com/cu30rry_/status/2127333312519610614>；v0.15.50（2026-12-01）：<https://x.com/cu30rry_/status/2127679090811437329>
8. Pele（Mermaid 渲染器）：<https://pele.run>
