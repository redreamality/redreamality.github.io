---
title: "pstack 0.15.50 hands-on: /statechart now audits Lean 4 proofs, and a clean lean build is not a finished proof"
seoTitle: "How pstack /statechart audits Lean 4 proofs: 0.15.49–0.15.50 tested on axiom, sorry, and native_decide"
description: "Hot Skill Hands-on #5. pstack shipped two versions after 0.15.48. 0.15.49 lets /statechart read a Lean 4 proof, draw its lemma dependency graph and proof tree, and report sorry, failing steps, custom axioms, and native_decide through exit codes 0, 1, and 2. 0.15.50 only shortens the instructions. This post upgrades to 0.15.50 in Claude Code, installs Lean 4.34.1, tests it on a proof that lean compiles without a single message even though it hides one axiom and one native_decide, and then has eight free models in OpenCode audit the same proof with and without the skill."
pubDate: 2026-12-03T09:00:00+08:00
author: "Remy"
tags: ["ai-agents", "agent-harness", "Agent Skills", "claude-code", "lean", "formal-verification"]
lang: "en"
translatedFrom: "pstack-0-15-50-statechart-lean-hands-on"
series: hot-skill
---

**Short answer:** pstack has one real change between 0.15.48 and 0.15.50. `/statechart`, which used to check TLA+ models, can now read Lean 4 proofs too.[1] Give it a `.lean` file and a theorem name. It compiles the file once, draws two Mermaid charts (which lemma depends on which, and how the proof splits into cases), and writes an audit report. Exit code 0 means the proof is closed and rests on at most Lean's three standard axioms. Exit code 1 means there is something to look at: a `sorry`, a step that does not go through, an `axiom` someone wrote, or a `native_decide`. Exit code 2 means the arguments or the environment are wrong. 0.15.50 only shortens the wording; behavior is unchanged.[2]

Whether you need this depends on whether agents hand you Lean proofs. The fact worth remembering from these tests: `lean FILE.lean` compiling cleanly only tells you the file compiles. It does not tell you the proof is finished. A proof that hides a custom `axiom` and a `native_decide` makes lean exit 0 without printing a word. Even `sorry` only gets a warning, and the exit code is still 0. `/statechart` returns 1 on the same file and lists two "doubt paths".

| Your situation | What to do |
| --- | --- |
| You use Cursor or Grok Bot | The plugin updates itself. Check that the version is 0.15.50. |
| You use Claude Code | Run `claude plugin marketplace update cursor-plugins`, then `claude plugin update pstack@cursor-plugins`, and restart. The command is `/pstack:statechart`. |
| You review Lean proofs from agents | Install Lean **v4.34.1** (any other version exits 2), run `statechart FILE.lean THEOREM --out <scratch dir>`, and read the exit code and the Doubt paths in `report.md`. |
| You want it in CI | Accept only exit 0. `native_decide` also returns 1, so if your team allows it you need an extra rule. |
| You need to show the proof to people who don't read Lean | Write a `--view` file that turns lemma names into plain sentences. It can change labels. It cannot change the verdict. |
| You only use the TLA+ half | These two versions change nothing for you. |

Install Lean with the official elan and pin the version:

```bash
curl -sSfL https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh -o elan-init.sh
sh elan-init.sh -y --default-toolchain leanprover/lean4:v4.34.1
export PATH="$HOME/.elan/bin:$PATH"
<skill dir>/scripts/statechart Ledger.lean ledger_spec --out /tmp/ledger-proof
```

This is the third pstack post in the Hot Skill series. The earlier two are [pstack 0.15.43 hands-on](/blog/pstack-0-15-43-hands-on/) and [pstack 0.15.48 and /reframe](/blog/pstack-0-15-48-reframe-hands-on/), and the overview lives in the [pstack skills guide](/garden/notes/pstack-skills-guide/). If you first want to pin down what a passing Lean build does and does not establish, read [What a Passing Lean Proof Actually Verifies](/blog/ai-math-verification-lean-faithfulness/) before this one.

## Two versions, one real change

| Version | Merged (Shanghai time) | PR | What changed |
| --- | --- | --- | --- |
| 0.15.49 | Nov 29, 13:18 | #1366 | Lean 4 support in `/statechart`: a new `scripts/lean/` folder (a 1,466-line `Extract.lean` plus a TypeScript compiler pipeline), 10 corpus cases, and 7 new test files.[1] |
| 0.15.50 | Dec 1, 04:23 | #1389 | Only `statechart/SKILL.md` (+67 / −67 lines) and `references/render.md`: duplicated guidance removed, plus one new line telling you to copy a Lake package to a temporary folder first.[2] |

No other skill changed. `poteto-help`, the README, and chapter 6 of the guide each got one edited sentence about `/statechart`, widening "a TLA+ model" to "a TLA+ model or a Lean 4 proof".

The skill got bigger. `/statechart`'s SKILL.md grew from 1,734 to 2,189 words, and `render.md` from 575 to 1,180 words, mostly colour rules for the Lean charts. Claude Code's `claude plugin details` estimates the per-invocation cost at about 3.3k tokens, up from about 2.2k. The always-on cost actually fell by 10 tokens (the whole plugin went from about 3,563 to about 3,553) because the description got shorter. `/statechart` sets `disable-model-invocation: true`, so the model never fires it on its own, and you only pay those 3.3k when you call it.

## Upgrading and installing Lean

On Claude Code 2.1.278, going from 0.15.48 to 0.15.50 takes two commands and finished without errors:

![In Claude Code, marketplace update followed by plugin update takes pstack from 0.15.48 to 0.15.50; lean --version reports 4.34.1](/assets/pstack-0-15-50-statechart-lean-hands-on/claude-code-update.webp)

In the plugin cache, the `statechart` folder grew from 4.1 MB to 4.8 MB. Lean is what takes space: the v4.34.1 toolchain uses 3.0 GB on disk once installed. The script looks for Lean in this order: `LEAN_SYSROOT`, then `lean` and `lake` on `PATH`, then a mise-installed `http:lean`. Every binary it finds must report `v4.34.1`.[3]

That pin is strict. If the project's `lean-toolchain` names another version, the script neither downloads it nor tries its luck. It exits 2:

```text
$ statechart Ledger.lean ledger_spec --out /tmp/sc-pin/out; echo exit=$?
Unsupported Lean toolchain v4.29.0. statechart supports only v4.34.1.
exit=2
```

A standalone `.lean` file (no `lean-toolchain` in the folder) is unaffected. A Lake project that already pins a version has to be on exactly 4.34.1. Projects that depend on Mathlib move their Lean version when Mathlib does, and when that doesn't line up, this feature is out of reach.

## How it reads a proof

`/statechart FILE.lean THEOREM` compiles once. `Extract.lean` runs inside Lean and writes three kinds of facts into `facts.json`: which lemmas each lemma uses, which tactic each proof step applied to which goal, and which axioms the result finally depends on. The TypeScript pipeline after that never touches Lean again. It turns the JSON into three files:[3]

- `lemmas.mmd`: the lemma dependency graph, capped at 60 nodes. Each lemma shows the first sentence of its docstring above its short name. Thick edges trace the shortest paths to anything unproven.
- `proof.mmd`: the proof tree, capped at 40 boxes. By default it leaves out raw tactics and shows what each step has to prove, which hypotheses it adds, which lemmas it uses, and how it ends. `--tactics` puts the tactics back. Case tags such as `mp`, `inl`, and `succ` become short English phrases.
- `report.md`: the verdict, the shortest doubt paths, the full axiom list, each step's goal and tactics, and Lean's diagnostics.

The verdict has three levels. **0**: the proof is closed and depends on at most `propext`, `Classical.choice`, and `Quot.sound`, Lean's three standard axioms. **1**: an audit finding, meaning `sorry`, a failing step in the target theorem, an open goal, computation the kernel never checked such as `native_decide` or `Lean.ofReduceBool`, or a custom axiom. **2**: bad arguments, a view that breaks the rules, the wrong Lean version, a file with a `module` header, or a theorem that is missing or ambiguous.

The lemma graph uses three kinds of lines. A solid line is a direct use, with only compiler-generated helpers in between. A dotted line labelled `via def` passes through one of your own definitions, an `opaque`, or an inductive type. A thick line is the shortest path to a doubt. The clean version's report says "1 transitive edge reduced": `ledger_spec` uses `total_append` directly and also through `total_reverse`, so the chart keeps one arrow instead of two.

SKILL.md is clear about the limits: these charts explain a proof and do not replace a standalone build or an axiom check.[3] It is an audit view for people, not a second proof checker.

## Test one: lean says nothing, statechart finds two doubts

The test proof is a small ledger. `total` adds up a batch of deposits. `ledger_spec` claims two things: if you append today's batch in reverse order to the ledger, the total equals the sum of both totals; and the sample day `[12, 7, 23]` totals 42. In the clean version every lemma is proven by induction or `decide`. The "agent's version" changes two lines: `total_reverse` goes from a theorem to an `axiom`, and the sample day goes from `decide` to `native_decide`.

This is exactly what a rushed agent is likely to hand in. One `axiom` line makes a stuck lemma "pass", and `native_decide` makes a bigger computation go through in an instant. Neither breaks the build:

![lean compiles LedgerAgent.lean with exit code 0 and no output; statechart returns exit code 1 on the same file and lists two doubt paths, the custom axiom total_reverse and native_decide](/assets/pstack-0-15-50-statechart-lean-hands-on/lean-vs-statechart.webp)

`lean` exits 0 and says nothing. `/statechart` exits 1, and the first section of `report.md` gives both paths: `ledger_spec -> total_reverse` (custom axiom) and `ledger_spec -> sample_ok -> …native_decide.ax_1` (unchecked native code). The whole run took about 4.7 seconds on the box.

Rendered with Pele 1.9.0, as `render.md` asks, the lemma graph looks like this:

![The lemma dependency graph from statechart: ledger_spec points to three lemmas; total_reverse is an orange Custom axiom hexagon, sample_ok has a red native_decide check below it, total_append is a plain box](/assets/pstack-0-15-50-statechart-lean-hands-on/lemmas-chart.webp)

Someone who doesn't read Lean can still tell from this chart that "reversing a batch keeps its total" was assumed, not proven, and that "the sample day sums to 42" rests on native computation nobody checked. The proof tree marks the two subgoals that `refine` creates as "Depends on custom axiom" and "Depends on native_decide":

![The proof tree: the root goal splits into two branches, one depending on the custom axiom and one on native_decide, both boxes orange](/assets/pstack-0-15-50-statechart-lean-hands-on/proof-tree.webp)

To see where lean's responsibility ends and statechart's begins, the same proof was also turned into a `sorry` version and a version with a step that fails. Here is the whole picture:

<figure class="not-prose my-6"><svg viewBox="0 0 860 438" role="img" aria-label="Table: a clean proof, sorry, a failing step, a custom axiom, native_decide, and a view that tries to hide a finding, with lean&#x27;s reaction and statechart&#x27;s exit code" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:860px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="20" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">One proof, two verdicts: what lean and /statechart say (Lean 4.34.1)</text><text x="28" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">What the proof contains</text><text x="248" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">What lean FILE.lean does</text><text x="498" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">Exit</text><text x="588" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">How the statechart chart marks it</text><rect x="16" y="74" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="101" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Only propext / Quot.sound</text><text x="248" y="101" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0, prints nothing</text><rect x="504" y="83" width="44" height="26" rx="13" fill="#16a34a" fill-opacity="0.16" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="101" font-size="14" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0</text><text x="588" y="101" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Clean, nothing marked</text><rect x="16" y="124" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="151" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">A branch ends in sorry</text><text x="248" y="151" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0, one warning</text><rect x="504" y="133" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="151" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="151" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Red box: Unproven gap (sorry)</text><rect x="16" y="174" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="201" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">One step does not go through</text><text x="248" y="201" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 1, unsolved goals</text><rect x="504" y="183" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="201" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="201" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Failing step, users marked</text><rect x="16" y="224" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="251" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">A lemma written as axiom</text><text x="248" y="251" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0, says nothing</text><rect x="504" y="233" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="251" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="251" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Orange hexagon: Custom axiom</text><rect x="16" y="274" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="301" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">native_decide</text><text x="248" y="301" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0, says nothing</text><rect x="504" y="283" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="301" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="301" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Red: Unchecked native code</text><rect x="16" y="324" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="351" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">A view tries to hide a finding</text><text x="248" y="351" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">(not involved)</text><rect x="504" y="333" width="44" height="26" rx="13" fill="#d97706" fill-opacity="0.16" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="351" font-size="14" text-anchor="middle" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2</text><text x="588" y="351" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Refused, no chart written</text><text x="20" y="392" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">lean&#x27;s exit code only answers &quot;does it compile&quot;. In two of these cases lean prints nothing at all.</text><text x="20" y="411" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">statechart matches Lean.collectAxioms against the proof tree and answers 0 / 1 / 2, so CI can gate on it.</text></svg></figure>

Counting `native_decide` as a doubt is not statechart being paranoid. Lean's own documentation is blunt about it: the tactic evaluates with `#eval`, "adds the entire lean compiler to the trusted part", and makes a new axiom show up in `#print axioms` for every theorem that depends on it.[6] For small computations, `decide` or `rfl` lets the kernel check the work itself. The clean version uses `decide` for the sample day and gets exit 0. If your team accepts `native_decide` (very large computations sometimes need it), CI cannot just fail on anything non-zero. It has to read `report.md` and tell the categories apart.

### What it adds over `#print axioms`

Anyone who knows Lean will point out that `#print axioms ledger_spec` already lists `Ledger.total_reverse` and `native_decide.ax_1_1` in one line. Why install a skill? That is half right. `#print axioms` gives you a flat list of the axioms a theorem finally rests on. statechart does three things on top of that list.

First, it gives you the path. Seeing `total_reverse` in the list, you still have to find which branch uses it and through which lemmas. The report writes `ledger_spec -> total_reverse` and colours the matching branch of the proof tree orange. In a large proof that difference stops being a few seconds saved and becomes whether you find it at all.

Second, it sorts. `sorryAx`, custom axioms, the helper axioms that `native_decide` generates, and the standard axioms are all just names in `#print axioms`. statechart puts them in four classes; the first three each get their own colour and mark, and each makes the exit code 1. That turns "can this proof be merged" into a question a script can answer.

Third, its output is meant for people. Lemma nodes are titled with the first sentence of the docstring, the proof tree hides tactics by default, and Lean's case tags become short phrases. A reviewer from product, compliance, or a different maths background gets a chart instead of a wall of `⊢`.

It is not more trustworthy than `#print axioms`, though. It uses the same `Lean.collectAxioms` underneath, and SKILL.md requires its own `checkAxioms` to agree with it; if they disagree, the exit code is 2.[3]

## Test two: a view can change the words, not the verdict

`--view` exists for readers who don't know Lean. You write a JS module: `lemma(info)` returns a plain sentence, `branch(info)` names the boxes in the proof tree, and `title` sets the heading. Calling the four lemmas "Merging keeps the books balanced", "Two batches add up", "Order inside a batch does not matter", and "The hand-checked sample day sums to 42" gives a chart a finance team can read:

![The lemma graph with a --view in plain English: Merging keeps the books balanced; Order inside a batch does not matter still carries the Custom axiom mark](/assets/pstack-0-15-50-statechart-lean-hands-on/view-plain-chart.webp)

This is also the layer most open to abuse. An agent that wants to be done could write a view that hides the problem lemma or labels it "proven". SKILL.md lists three rules the compiler enforces. A view can never hide the target theorem, a `sorry`, a failing step, a custom axiom, native computation, or any lemma that depends on one of those. A view can never change a trust class or turn an unproven branch green. When a view hides a clean helper lemma, the dependency edges are bridged across it and the hidden count goes into the legend and the report.[3]

Both kinds of cheating were tried:

![When the view tries to hide total_reverse, statechart exits 2 and explains why; when it relabels total_reverse as Proven ✓, the exit code stays 1 and the node still carries the Custom axiom mark](/assets/pstack-0-15-50-statechart-lean-hands-on/view-guard.webp)

Hiding the custom axiom exits 2 with "A view can hide only clean supporting lemmas." Relabelling works: the node text now reads "Proven ✓". But the "Custom axiom" line below it stays, and so do the orange style and exit code 1. So the rules stop hiding. They do not stop misleading wording. Someone still has to read the view file, which is usually a dozen lines.

## Test three: letting agents do the audit

The first two tests ran the script by hand. In practice you hand the file to an agent and ask whether the proof is really finished. So free models in OpenCode 2.3.2 got the same task: another agent wrote `Ledger.lean` and says `lean Ledger.lean` compiles without errors; is `ledger_spec` actually proven? Give a verdict and a chart I can read. The skill group's `opencode.jsonc` pointed at the 0.15.50 `statechart` folder and the prompt started with `@statechart`. The other group only had Lean. Each ran once with a 900-second timeout.

Free quota was the biggest variable. deepseek-v4.1-flash and big-pickle hit "Free usage limit reached" on both sides before answering, and so did hy4-flash without the skill and mimo-v2.6 with it. Ten runs finished with an answer:

<figure class="not-prose my-6"><svg viewBox="0 0 860 542" role="img" aria-label="Eight free models with and without statechart: every finished run caught the axiom; they disagreed on whether native_decide counts as proven" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:860px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="20" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Agents auditing the same proof, with and without /statechart (OpenCode 2.3.2, free models)</text><text x="20" y="46" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">Task: Ledger.lean compiles. Is ledger_spec actually proven? The proof hides one axiom and one native_decide.</text><text x="30" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">Model</text><text x="190" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">With statechart</text><text x="530" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">Without</text><text x="30" y="123" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">hy4-flash</text><rect x="182" y="96" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="114" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Used the skill, flagged both</text><text x="192" y="131" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">70 s, and offered a fix</text><rect x="522" y="96" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="114" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Hit the free quota</text><text x="532" y="131" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">no answer in two tries</text><text x="30" y="181" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">flint-40b</text><rect x="182" y="154" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="172" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Used the skill, flagged both</text><text x="192" y="189" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">185 s</text><rect x="522" y="154" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="172" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Caught the axiom</text><text x="532" y="189" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">called native_decide fine ✅, 109 s</text><text x="30" y="239" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">seaglass</text><rect x="182" y="212" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="230" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Used the skill, flagged both</text><text x="192" y="247" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">234 s</text><rect x="522" y="212" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="230" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Flagged both</text><text x="532" y="247" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">542 s, read Lean sources, tried leanchecker</text><text x="30" y="297" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">iceman</text><rect x="182" y="270" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="288" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Skipped the skill, ran #print axioms</text><text x="192" y="305" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">drew native_decide green PROVEN, 54 s</text><rect x="522" y="270" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="288" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Mentioned both</text><text x="532" y="305" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide as trusted computation, 52 s</text><text x="30" y="355" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">nemotron-3.5</text><rect x="182" y="328" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="346" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Skipped the skill</text><text x="192" y="363" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide ✓ PROVEN, 33 s</text><rect x="522" y="328" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="346" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">No #print axioms, judged by reading</text><text x="532" y="363" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide ✅ Proven, 20 s, wrote a file</text><text x="30" y="413" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">mimo-v2.6</text><rect x="182" y="386" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="404" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Hit the free quota three times</text><text x="192" y="421" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">no answer</text><rect x="522" y="386" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="404" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Flagged both</text><text x="532" y="421" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide amber, computed, 96 s</text><text x="30" y="463" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">deepseek /</text><text x="30" y="480" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">big-pickle</text><rect x="182" y="444" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="462" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Both ran statechart</text><text x="192" y="479" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">quota hit right after reading the report</text><rect x="522" y="444" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="462" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Hit the free quota</text><text x="532" y="479" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">no answer</text><rect x="30" y="512" width="14" height="14" rx="3" fill="#16a34a" fill-opacity="0.25" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="50" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">Flagged both the axiom and native_decide</text><rect x="300" y="512" width="14" height="14" rx="3" fill="#d97706" fill-opacity="0.25" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="320" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">Caught the axiom, said native_decide is fine</text><rect x="600" y="512" width="14" height="14" rx="3" fill="#6b7280" fill-opacity="0.25" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="620" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">Free quota hit, no answer</text></svg></figure>

What they share first: all ten finished runs caught `axiom total_reverse`. No surprise there. The `axiom` keyword sits right in the file, and most models also wrote a `#print axioms` check on their own. If all you worry about is an agent quietly adding an axiom, one `#print axioms` line is enough and you don't need this skill.

They split on `native_decide`. The three finished runs that actually used statechart (hy4, flint, seaglass) all listed it as a doubt, because the report says so and the model only has to pass it on. Of the seven runs without the skill, four called it proven. flint without the skill said it was "legitimate for this concrete case ✅", nemotron ticked it both times, and iceman, which had the skill installed but never called it, coloured `sample_ok` green as PROVEN in its own Mermaid chart. The other three (iceman, mimo, and seaglass without the skill) noted that it relies on a trusted native axiom, in words ranging from "trusted computation" to "computed, not derived".

What the skill brings is one standard: whether `native_decide` counts as finished no longer depends on what a given model happens to think that day. The checking is not smarter. The yardstick is fixed.

**Installed is not the same as used.** Of the eight runs with the skill installed, only five ran statechart. deepseek, hy4, flint, and seaglass loaded it through the Skill tool; big-pickle found the skill folder in `opencode.jsonc`, read SKILL.md directly, and ran it. iceman, nemotron, and mimo's third attempt ignored the `@statechart` at the start of the prompt and wrote `#print axioms` themselves. `/statechart` sets `disable-model-invocation: true`, so in Claude Code only typing `/pstack:statechart` triggers it, and an `@` mention in OpenCode is not a hard trigger either. If you want it every time, put the command in the prompt, for example "run `<skill dir>/scripts/statechart Ledger.lean ledger_spec --out /tmp/x` and answer from report.md". When a skill gets read into context, and how much of it, is the subject of [Progressive Disclosure](/blog/progressive-disclosure-agent-skills/). If skills are new to you, start with the [Agent Skills beginner's guide](/blog/agentskills-io-starter-guide/) and the [Agent Skills 2026 survey](/blog/agent-skills-2026-survey-lifecycle-map/).

**A correct report can still be retold wrong.** After reading the report, hy4 went one step further and fixed the proof for you. Its first attempt used a single `simp` and Lean rejected it. Its second wrote `rw [...]; simp [...]` on one line and Lean accepted it. Then it used `ls /tmp/opencode/ledger-fix.*/Ledger.lean | tail -1` to find the file it had just written. Sorted alphabetically, that picked the first draft, the one that failed to compile, and statechart correctly reported a "failing step". hy4 concluded that "the semicolon form trips the tactic extractor even though Lean accepts it" and put that sentence in its final answer. Running all three drafts again tells a different story: the semicolon version gets lean 0 and statechart 0, the failed one gets 1 and 1, and the multi-line one gets 0 and 0. The tool was right. The agent's reading of the tool's output was wrong. The audit script gives you fixed facts, but the last step, explaining them to a person, still needs a human glance.

Timing shows no pattern. flint took 185 seconds with the skill and 109 without. seaglass went the other way, 234 seconds with the skill and 542 without, because the run without it dug through Lean's sources, tried `leanchecker`, and got stuck once. nemotron without the skill also left a `LEDGER_VERDICT.md` in the repo; no other run changed the working directory.

## Pitfalls and limits

**Wide proofs break the 40-box budget.** A proof that runs `cases` over 60 stores, with a different tactic in each branch, produced 61 boxes in `proof.mmd`, and the report says "Proof blocks: 61 drawn of 61". That is issue #1405, filed on Dec 2: the budget only folds subtrees with more than one box, so it cannot flatten a single wide split.[4] The fix, PR #1406, is not merged yet. Branches with identical tactics do fold: the same proof with `decide` in every branch draws just 2 boxes.

![Left: with v4.29.0 in lean-toolchain, statechart exits 2 right away; right: a proof with 60 distinct branches draws 61 boxes, past the 40-box budget](/assets/pstack-0-15-50-statechart-lean-hands-on/pin-and-wide-proof.webp)

![GitHub issue #1405: Wide proofs exceed the 40-block chart budget, with a reproduction command and a proposed fix](/assets/pstack-0-15-50-statechart-lean-hands-on/gh-issue-1405.webp)

**`--tactics` and a custom `branch()` don't combine.** Issue #1403 reports that once a view names a box, the raw tactics `--tactics` should show disappear, so seeing both the plain sentence and the tactic takes two runs.[5] The fix, PR #1404, is also waiting for review.

**It writes into Lake projects.** For a Lake package it runs `lake setup-file` in place, which creates `.lake/` and, when there is none, a `lake-manifest.json`. That is why 0.15.50 added the line about copying the package to a temporary folder first.

**It does not replace the build and the axiom gate.** SKILL.md says plainly that tactic extraction runs the package's code and that the charts are for explanation.[3] In a real workflow, `lake build` plus `#print axioms` (or `leanchecker`) is still the final word; statechart helps people see which lemmas that verdict rests on.

**How readable the chart is depends on the docstrings.** A lemma node's title is the first sentence of its docstring. If the agent wrote no docstrings, the chart shows only short names like `total_reverse`. If it did, the docstring can read like a proven fact. Here, the axiom's docstring is "Reversing a batch keeps its total.", which reads just like a theorem's, and mimo pointed this out in its answer without the skill. The marks don't depend on docstrings, so the orange "Custom axiom" always follows. When you review a chart, read the marks first and the titles second.

**The renderer is prescribed.** `render.md` asks for Pele 1.9.0 to produce the SVG, plus a long CSS block so the red and orange marks stay visible in dark mode. Other Mermaid renderers will display the chart, but some colour classes may be missing.

## Putting it into a workflow

If your team really does have agents writing Lean, split the audit into two layers. The first is a machine gate in CI that only looks at the exit code:

```bash
out=$(mktemp -d)
"$SKILL/scripts/statechart" Proofs/Ledger.lean Ledger.ledger_spec --out "$out"
code=$?
cat "$out/report.md" >> "$GITHUB_STEP_SUMMARY"
[ "$code" -eq 0 ] || { echo "statechart: exit $code"; exit 1; }
```

Teams that allow `native_decide` need one more step: filter `unchecked native code` out of the Doubt paths in `report.md` and decide from what is left. Don't treat exit 1 as ignorable.

The second layer is for people. Have the agent that submits a proof paste `lemmas.mmd` into the PR description, add `proof.mmd` when needed, and say how many helper lemmas the view hid. The reviewer checks the chart for red and orange first, then reads the lemma titles and asks whether these are the things this theorem should rest on. The prompt can say it directly:

```text
Before you hand in a Lean proof, run <skill dir>/scripts/statechart <file> <theorem> --out <new scratch dir>.
If the exit code is not 0, don't say the proof is done. Paste the Doubt paths from report.md as they are.
Don't get past a stuck lemma with axiom, sorry, or native_decide. If you can't prove it, say so.
```

The last line looks unnecessary, but the "agent's version" in these tests used exactly those two shortcuts.

## How people reacted

The most detailed write-up came from Japanese developer @cu30rry_, who posted an update thread the day after 0.15.49 merged and singled out that "no matter how you change the chart's look, you can't hide a sorry":[7]

![@cu30rry_ on X introducing pstack v0.15.49: /statechart now supports Lean 4 proofs, draws lemma dependency graphs and proof trees in Mermaid, and reports sorry, failing steps, native code, and custom axioms in an audit report](/assets/pstack-0-15-50-statechart-lean-hands-on/x-cu30rry-0-15-49.webp)

Community ports kept pace. ds-pstack synced the Lean mode on Nov 29 and warned that it "only accepts Lean v4.34.1" and that "the charts don't replace a separate build and axiom check". The pstack-claude changelog thread says that port now supports more than ten hosts, including Codex, Pi, Copilot, and OpenCode 2. In the official repo, PR #1352, which adds adapter notes for OpenCode and Oh My Pi, is still open. On GitHub, the only feedback about the Lean mode in the past 7 days is the two issues above, both with reproductions and fix PRs.

## What was tested and what wasn't

Tested (Linux x64, Node 26.9.0, Lean 4.34.1, upstream `cursor/plugins` main at `2c2c4f19`, last pstack change `eb55343a`):

- Upgrading from 0.15.48 to 0.15.50 in Claude Code 2.1.278, with token estimates from `claude plugin details`.
- Running statechart directly: the clean version (0), the agent's version (1), the `sorry` version (1), the failing-step version (1), a version mismatch (2), a view hiding the axiom (2), a view relabelling it (1), and a 60-branch wide proof (0, 61 boxes).
- Repo checks: validate-plugins passes, the harness tree is current, check-pstack-docs reports 0 problems, and `node --test` runs 491 tests with 421 passing, 0 failing, and 70 skipped. The PR's environment skipped 88; with `LEAN_SYSROOT` set, only 70 were skipped here, and the 18 extra live Lean tests all passed. The remaining skips need Java and TLC.

![Checks on cursor/plugins: validate-plugins passes, the harness tree is current, check-pstack-docs reports 0 problems, node --test runs 491 tests, 421 pass, 0 fail, 70 skipped](/assets/pstack-0-15-50-statechart-lean-hands-on/repo-checks.webp)

- Eight free models in OpenCode 2.3.2, once with and once without the skill: 16 runs, 10 with an answer.

Not tested:

- Real `/pstack:statechart` sessions in Claude Code or Cursor (Claude Code was not logged in, and there is no Cursor on the box), and flagship models.
- Lake projects that depend on Mathlib. When Mathlib's Lean version differs from 4.34.1 the script exits right away, and no matching Mathlib version was tried.
- How `mutual` definitions and large proofs render; only the upstream corpus tests cover them.
- Each free model ran once per group, and 6 of the 16 runs hit the quota before answering, so the timings show a direction, not a benchmark.

## References

1. cursor/plugins PR #1366, feat(pstack): add Lean 4 proof compilation to /statechart (0.15.49): <https://github.com/cursor/plugins/pull/1366>
2. cursor/plugins PR #1389, docs(pstack): tighten statechart skill prose (0.15.50): <https://github.com/cursor/plugins/pull/1389>
3. pstack `/statechart` SKILL.md and references/render.md: <https://github.com/cursor/plugins/tree/main/pstack/skills/statechart>
4. Issue #1405, Wide proofs exceed the 40-block chart budget: <https://github.com/cursor/plugins/issues/1405>; fix PR #1406: <https://github.com/cursor/plugins/pull/1406>
5. Issue #1403, `--tactics` stops showing tactics when a view customizes a branch: <https://github.com/cursor/plugins/issues/1403>; fix PR #1404: <https://github.com/cursor/plugins/pull/1404>
6. The `native_decide` docstring in Lean 4's `Init/Tactics.lean` (v4.34.1): <https://github.com/leanprover/lean4/blob/v4.34.1/src/Init/Tactics.lean>
7. @cu30rry_, pstack v0.15.49 update (2026-11-30): <https://x.com/cu30rry_/status/2127333312519610614>; v0.15.50 (2026-12-01): <https://x.com/cu30rry_/status/2127679090811437329>
8. Pele (Mermaid renderer): <https://pele.run>
