---
title: "Four Hard Receipts for Self-Evolving AI: Harness Edits, Reference-Free RL, Breaking RL Plateaus, and When Learning to Edit Skills Pays Off"
seoTitle: "RSI Frontier 2027-01-01: RSIBench Harness Generalization, CREST Reference-Free Optimization, ReAscent OPD Resets, and Finite-Budget Skill RSI"
description: "RSI Frontier 2027-01-01 deep synthesis of four year-end papers: RSIBench (2612.41450) tests Pi harness evolution across 100 containerized tasks and shows execution-control edits generalize (+8.14 pp) far better than prompt edits (+1.87 pp), while cross-domain transfer can turn negative and 26 of 30 rounds stall; Meta's CREST (2612.47817) uses reference-free continuous optimization environments to lift Qwen3-8B KernelBench-40 CUDA validity from 15.0% to 48.8% and proves baseline-anchored GRPO gating is decisive (+38.6 pts); ReAscent (2612.45062) breaks RL forgetting plateaus via on-policy distillation resets (+3.20 pp macro-average across six tasks); and Jiao et al. (2612.48676) prove necessary and sufficient finite-budget conditions for online skill editors to beat frozen editors. Includes zero-API CPU verification and RSIBench unit test audit."
pubDate: 2027-01-01T09:00:00+08:00
author: "Remy"
tags: ["rsi", "ai-agents", "agent-loop", "evaluation", "agent-harness"]
lang: "en"
series: rsi
---

**Bottom line first:** Four papers released in the final week of 2026 attack recursive self-improvement (RSI) from four distinct angles, each giving a concrete answer to the three questions that matter most: what is actually being modified, who verifies the change, and whether the score gains hold up outside the training loop.

1. **Evolving the harness (RSIBench, arXiv:2612.41450):** Model weights stay frozen while the agent edits the source code of its open-source Pi coding harness from execution trajectories, verified by native container graders across 50 training and 50 held-out tasks.[1] Runs whose accepted edits stay inside execution-control modules (Agent Loop, Coding Session, Tool Runtime) improve on held-out tasks 9 out of 9 times (mean +8.14 percentage points). Prompt-only runs average just +1.87 pp and can swing in opposite directions on the exact same module across models. Cross-domain transfer is fragile (mean -0.89 pp for GPT-5.6-Sol across 12 directed transfers), and in two 30-round runs the final 26 rounds accept zero revisions.[1]
2. **Generating reference-free environments (CREST, arXiv:2612.47817):** With no reference solutions, no stronger teacher, and no external corpus, a frozen Qwen3-8B proposer authors pure-Python continuous optimization tasks, feasible baselines, and executable verifiers, then trains itself with baseline-anchored GRPO.[2] It lifts AlgoTune greedy speedup from 1.095× to 1.186× (Best-of-4 to 1.295×), pushes KernelBench-40 valid CUDA generation from 15.0% to 48.8%, and raises APPS-100 (+6.6 pp) and LiveCodeBench-80 (+8.5 pp). By contrast, compute-matched RL on 1,200 human-authored APPS problems pushes APPS/LCB higher but degrades every other benchmark, collapsing KernelBench-40 validity to 2.5% and AlgoTune to 1.084×.[2]
3. **Breaking RL plateaus (ReAscent, arXiv:2612.45062):** Holding model size (Qwen3.5-9B), data, and verifiers fixed, ReAscent diagnoses RL stagnation as a learning-state balance $S_K(\theta) = A - F$, where forgetting ($F$) from cross-problem gradient interference catches up to acquisition ($A$).[3] Continuing GRPO directly degrades accuracy, whereas resetting a fresh student from the pretrained base via on-policy distillation (OPD) between GRPO rounds restores $A > F$ and beats the converged GRPO teacher on all six math, code, medical, and financial QA benchmarks (macro-average 80.12% to 83.32%, +3.20 pp).[3]
4. **Finite-budget theory of skill editing (arXiv:2612.48676):** Separating an improving skill library from an editor that actually gets better at editing, Jiao et al. prove necessary and sufficient conditions under a matched proposal budget for an online editor learning from historical diagnostic comparisons to beat a frozen editor in expected terminal utility, stochastic dominance of capped hitting times, and proposal budget.[4] Without context recurrence, informative comparisons, and positive continuation value, learning buys nothing.

| Paper & Date | What Gets Modified | Who Verifies It | Are Gains Real, and Where Do They Stop? |
| --- | --- | --- | --- |
| **RSIBench** (arXiv:2612.41450, Dec 24–25) | Frozen weights; iterative edits to 18 source modules of the open-source Pi harness | Native deterministic container verifiers (Harbor & SForge) on 100 tasks (50 train / 50 held-out) | Genuine in-domain held-out gains (Claude Opus 5 +8.33 pp; execution modules +8.14 pp), but cross-domain mean transfer can turn negative and 26/30 long-run rounds stall |
| **CREST** (arXiv:2612.47817, Dec 30) | Frozen proposer authors pure-Python continuous optimization tasks, baselines, and verifiers; baseline-gated GRPO updates Qwen3-8B weights | Executable sandbox continuous verifier + same-model spec filter; external eval on 6 benchmarks | Broad out-of-domain transfer (8/8 seeds beat base), yet 60% of self-authored envs fail at least one strict spec-audit check; scope stays in single-turn CPU Python |
| **ReAscent** (arXiv:2612.45062, Dec 28–29) | Qwen3.5-9B weights: each round resets to pretrained base via OPD from previous teacher, then runs independent GRPO | Deterministic answer and unit-test graders across 6 fixed datasets (MathQA, GSM8K, TACO, MedXpertQA, CSQA, FinRAG) | Breaks RL plateaus with fixed data and model size (+3.20 pp macro-average, MedXpertQA +4.79 pp), but oscillates across rounds and needs 8×H200 full fine-tuning |
| **Finite-Budget Skill RSI** (arXiv:2612.48676, Dec 30) | Joint evolution of skill libraries and context-dependent diagnostic editors under a matched proposal budget | Three isolated batches per round (execution, validation, ranking) + acceptance/selection gates | Exact necessary and sufficient conditions proven: informative history + recurring context + positive continuation value; stronger library does not imply stronger editor |

Placed inside the map drawn by our [2026 self-evolving agents survey](/blog/self-evolving-agents-survey-2026/) and [recursive self-improvement survey](/blog/rsi-recursive-self-improvement-survey-2026/), this week marks a clear shift. Earlier issues focused heavily on whether the verifier itself leaks signal, from [Issue 1's Resolution Hypothesis](/blog/agent-evolution-resolution-hypothesis-elite/) and [Issue 2's SealedLoop](/blog/self-evolving-skills-stall-sealed-judge/) to [Issue 5's Onus statistical gate](/blog/ai-research-agents-reckless-rsi-verification-gate/). All four papers here lock down deterministic or isolated verification first, then confront the next layer of failure: why verified self-improvement still hits walls in cross-domain transfer, credit assignment, gradient forgetting, and finite budgets.

<svg viewBox="0 0 880 270" width="100%" role="img" aria-label="Comparison of four RSI routes from late December 2026: RSIBench harness edits, CREST reference-free optimization, ReAscent OPD resets, and finite-budget skill editing theory" style="display:block;margin:1.5rem auto;max-width:880px;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="8" y="8" width="864" height="254" rx="12" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="440" y="34" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">Four RSI Levers and Their Real Bottlenecks (2027-01-01)</text>
  <rect x="24" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#0284c7" stroke-width="1.6"/>
  <text x="122" y="78" text-anchor="middle" font-size="13" font-weight="700" fill="#0284c7">1. RSIBench (Harness)</text>
  <text x="122" y="99" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity="0.85">Lever: Edit Pi code, freeze weights</text>
  <line x1="40" y1="112" x2="204" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="34" y="132" font-size="10.8" fill="currentColor">• Exec modules: 9/9 (+8.14 pp)</text>
  <text x="34" y="152" font-size="10.8" fill="currentColor">• Prompts only: +1.87 pp mean</text>
  <text x="34" y="172" font-size="10.8" fill="#dc2626">• Cross-domain: down to -0.89</text>
  <text x="34" y="192" font-size="10.8" fill="#dc2626">• 26/30 long rounds stall</text>
  <text x="122" y="226" text-anchor="middle" font-size="10.8" font-weight="600" fill="#0284c7">Wall: Transfer &amp; regression lock</text>
  <rect x="236" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.6"/>
  <text x="334" y="78" text-anchor="middle" font-size="13" font-weight="700" fill="#059669">2. CREST (Opt Envs)</text>
  <text x="334" y="99" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity="0.85">Lever: Ref-free continuous RL</text>
  <line x1="252" y1="112" x2="416" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="246" y="132" font-size="10.8" fill="currentColor">• 2.8× active task supply</text>
  <text x="246" y="152" font-size="10.8" fill="currentColor">• CUDA valid: 15% → 48.8%</text>
  <text x="246" y="172" font-size="10.8" fill="currentColor">• Baseline gate: +38.6 pts</text>
  <text x="246" y="192" font-size="10.8" fill="#dc2626">• 60% fail 3-check spec audit</text>
  <text x="334" y="226" text-anchor="middle" font-size="10.8" font-weight="600" fill="#059669">Wall: Gating &amp; verifier fidelity</text>
  <rect x="448" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#d97706" stroke-width="1.6"/>
  <text x="546" y="78" text-anchor="middle" font-size="13" font-weight="700" fill="#d97706">3. ReAscent (Weights)</text>
  <text x="546" y="99" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity="0.85">Lever: Base OPD reset + GRPO</text>
  <line x1="464" y1="112" x2="628" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="458" y="132" font-size="10.8" fill="currentColor">• Learning state S_K = A - F</text>
  <text x="458" y="152" font-size="10.8" fill="currentColor">• 6/6 tasks up (+3.20 pp avg)</text>
  <text x="458" y="172" font-size="10.8" fill="currentColor">• MedXpertQA: +4.79 pp</text>
  <text x="458" y="192" font-size="10.8" fill="#dc2626">• Cont. GRPO drops -1.55 pp</text>
  <text x="546" y="226" text-anchor="middle" font-size="10.8" font-weight="600" fill="#d97706">Wall: Interference &amp; forgetting</text>
  <rect x="660" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#7c3aed" stroke-width="1.6"/>
  <text x="758" y="78" text-anchor="middle" font-size="13" font-weight="700" fill="#7c3aed">4. Finite-Budget Theory</text>
  <text x="758" y="99" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity="0.85">Lever: Learn diagnostic editor</text>
  <line x1="676" y1="112" x2="840" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="670" y="132" font-size="10.8" fill="currentColor">• Library gain ≠ editor skill</text>
  <text x="670" y="152" font-size="10.8" fill="currentColor">• Hitting-time dominance</text>
  <text x="670" y="172" font-size="10.8" fill="currentColor">• Lower budget B_on ≤ B_fr</text>
  <text x="670" y="192" font-size="10.8" fill="#dc2626">• No recurrence ⇒ zero gain</text>
  <text x="758" y="226" text-anchor="middle" font-size="10.8" font-weight="600" fill="#7c3aed">Wall: Recurrence &amp; step bound</text>
</svg>

---

## 1. RSIBench: Execution-Control Edits Generalize, Prompt Edits Often Do Not

Keeping model weights frozen and letting an agent inspect its own failure trajectories to rewrite its harness has become the most popular lightweight RSI story in engineering circles. [RSIBench](https://arxiv.org/abs/2612.41450) (open-source repository [AgentExams/RSIBench](https://github.com/AgentExams/RSIBench), released December 24–25, 2026; distinct from the earlier December 2 Scale Labs benchmark) finally subjects that story to a clean train/held-out counterfactual protocol.[1]

The benchmark selects 100 containerized tasks across four domains, split evenly into 50 training and 50 held-out test tasks with a 3,600-second timeout cap and native deterministic verifiers: Terminal-Bench 2.1 (15 train / 15 test), EdgeBench Environment Learning (15 / 15), DeepSWE (8 / 8, with disjoint repositories across train and test), and ScienceAgentBench (12 / 12).[1] In each round, the agent runs training tasks with its current open-source Pi harness, inspects the trajectories, and proposes source-code patches. Only patches clearing the training gate advance to the next round, and held-out generalization is measured strictly on the unseen 50-task test split after five rounds.

### Five-round held-out lifts: where the gains actually come from

All seven frontier models post positive overall held-out lifts after five rounds, though the spread is wide: Claude Opus 5 reaches 44.75% (+8.33 pp, \$294.30 per held-out task including search and evaluation), Kimi K3 reaches 28.29% (+7.05 pp, \$57.74), GLM-5.3 reaches 34.74% (+3.44 pp, \$146.77), DeepSeek V4 Pro reaches 34.56% (+2.67 pp, \$26.71), Claude Opus 4.8 reaches 35.61% (+2.44 pp, \$154.12), GPT-5.6-Sol reaches 33.17% (+1.78 pp, \$61.82), and GPT-5.5 reaches 29.91% (+0.55 pp, \$103.72).[1]

The real lesson sits beneath the leaderboard. Across all 28 main runs (140 scheduled rounds), agents touch 11 of the 18 editable Pi modules. Tool Runtime is edited most frequently (37 rounds), while Coding Session achieves the highest acceptance rate (9/17, 52.9%).[1] Grouping runs by which modules their accepted patches modify produces a stark split:

- **Execution-control runs (9 runs touching only Agent Loop, Coding Session, or Tool Runtime):** Every single run (9/9) improves on held-out tasks, with a mean lift of **+8.14 pp**. In a concrete SWE round-3 example, Claude Opus 5 edits `agent-session.ts` so that after a successful tool call and normal stop, the harness can reopen the session once and ask the agent to list every original requirement and verify it against the code or by running a command. That deterministic guard fires in 16/24 training rollouts and 19/24 held-out rollouts, catching a redundant version-suffix bug on Actionlint even after the agent had already committed its patch.[1]
- **Prompt-only runs (6 runs touching only Prompt or Prompt Loader):** Only 4 of 6 improve, averaging **+1.87 pp**. On Science, both Claude Opus 4.8 and GPT-5.5 modify Prompt Loader alone, yet Opus 4.8 gains +11.11 pp while GPT-5.5 drops -8.33 pp.[1] Open-ended advice ("remember to verify your work") leaves enforcement up to the model at inference time and frequently passes the training gate without transferring.

![RSIBench Figure 7: Module edits and acceptance counts across 28 main runs and 140 rounds, showing Coding Session with the highest acceptance rate](/assets/rsi-harness-crest-reascent-finite-budget/rsibench-module-edits.webp)
*Figure 1: RSIBench Figure 7 showing module edit frequency and acceptance rates across 28 main runs (140 rounds). Source: Zhang et al., arXiv:2612.41450 [1].*

### Three reality checks: cross-domain transfer, 30-round stalls, and post-training cost

First, **cross-domain transfer is erratic and often negative on average**. Taking five-round harnesses evolved in one source domain and evaluating them across the other three domains (12 directed transfers per model) yields +5.00 pp mean transfer for Claude Opus 5 (6 gains, 4 losses, 2 ties), but **-0.89 pp** for GPT-5.6-Sol and **-0.53 pp** for GPT-5.5 (each 5 gains, 6 losses, 1 tie).[1] A retry loop tuned on Terminal tasks regularly misfires when dropped onto Science or EdgeBench.

![RSIBench Figure 4: Cross-domain transfer matrix after five rounds of harness evolution, showing negative mean off-diagonal transfer for GPT-5.6-Sol and GPT-5.5](/assets/rsi-harness-crest-reascent-finite-budget/rsibench-cross-domain-transfer.webp)
*Figure 2: RSIBench Figure 4 cross-domain transfer matrix (columns = evolution source, rows = held-out test domain; blue = gain, red = loss). Source: Zhang et al., arXiv:2612.41450 [1].*

Second, **running more rounds does not automatically compound**. In two independent 30-round Terminal runs costing \$937 (GPT-5.6-Sol) and \$1,319 (Claude Opus 5), the last 26 rounds produce zero accepted revisions. GPT-5.6-Sol accepts edits in rounds 3 and 4 (lifting held-out score from 48.89 to 53.33, +4.44 pp) and then stalls completely; Opus 5 never replaces its initial harness (66.67%).[1] Once 36 of 45 training rollouts pass, a candidate needs at least 37 passes without breaking solved cases, and 12 of the 17 candidates that reach full evaluation are rejected first for severe regressions on previously solved tasks. That matches the monotonic-gate lock-in we saw in [Issue 4](/blog/self-improving-agents-improve-at-improving/).

Third, **harness RSI is not automatically cheaper than weight updates**. Comparing five rounds on Terminal + SWE against the estimated compute cost of one weight-update epoch over 284.25M tokens (across 39B–300B active parameters), the weight-update estimate is actually lower than harness RSI for four of the seven models, spanning ratios from 0.04× (GLM-5.3) to 4.03× (DeepSeek V4 Pro). For GPT-5.6-Sol, five rounds cost \$1,369 for +2.90 pp task-weighted lift versus an estimated \$1,401 for a 300B-active-parameter update alone, though generating a full-benchmark trajectory corpus (1,780 Terminal + 2,260 SWE rollouts) adds roughly \$10,993 before filtering.[1]

---

## 2. CREST: Reference-Free Optimization Environments and Why Baseline Gating Is Everything

Meta's [CREST](https://arxiv.org/abs/2612.47817) (Continuous Reference-free Environment Self-Training, Kevin Phuong, December 30, 2026) updates model weights directly without reference solutions, without a stronger teacher, and without an external problem corpus.[2] Prior self-play RL frameworks such as AZR or R-Zero require either an answer key or majority-vote pseudo-labels, which caps problem difficulty at what the model can already solve. CREST exploits a clean asymmetry: **a model can write an executable score function that measures an improvement long before it can produce an optimal solution.**

In CREST-Frozen, a frozen Qwen3-8B proposer generates three artifacts per task: a pure-Python continuous optimization specification $q$, a working feasible baseline $b_0$, and an executable continuous verifier $V$.[2] The solver trains with GRPO ($G=8$, 30 rounds, 1,050 total steps) to strictly beat the current baseline $b$. Whenever the solver discovers a strictly better feasible program, target promotion elevates that discovery into the next round's harder baseline.

### Out-of-domain transfer versus human-authored APPS RL

Evaluated across eight independent seeds after 1,050 GRPO steps on purely self-authored Python optimization tasks, CREST-Frozen transfers well beyond its training domain:[2]

- **AlgoTune runtime optimization:** Greedy speedup rises from 1.095× to **1.186×** and Best-of-4 from 1.185× to **1.295×** (7/8 seeds beat Base), surpassing the much larger pretrained Qwen3-Coder-30B-A3B-Instruct (1.138× / 1.174×).
- **KernelBench-40 GPU kernels:** Numerically valid CUDA generation (compiling and matching PyTorch references) jumps 3.3× from 15.0% to **48.8% ± 3.8%**, closing 90% of the gap to Base 30B-A3B (52.5%). The paper notes honestly that floored geometric speedup moves only from 1.000× to 1.004×, so the gain is primarily unlocking valid kernel synthesis rather than low-level speed records.
- **Discrete pass/fail coding:** Without training on discrete pass/fail sets, APPS-100 climbs from 15.0% to **21.6%** (+6.6 pp) and LiveCodeBench-80 from 21.2% to **29.7%** (+8.5 pp), beating Base on 8/8 seeds (exact sign-flip $p=0.0078$), while preserving ClassEval (30.0% vs. 29.0%) and unlocking greedy feasibility on ALE-Bench (0.00 to 0.10).[2]

The control arm tells an equally sharp story. Running **compute-matched RL (1,050 GRPO steps) on 1,200 real human-authored APPS problems** pushes APPS-100 (26.5%) and LCB-80 (36.6%) higher, yet degrades every external benchmark below Base: AlgoTune drops to 1.084× greedy (1.131× Bo4), KernelBench-40 CUDA validity collapses from 15.0% to **2.5%**, ALE-Bench Bo8 falls from 0.20 to 0.07, and ClassEval drops from 29.0% to 26.0%.[2] Narrow pass/fail contest RL specializes at the expense of general engineering optimization.

![CREST Figure 4: Performance deltas vs Base Qwen3-8B for CREST-Frozen vs compute-matched human APPS RL, showing human APPS RL degrading AlgoTune, KernelBench-40, and ClassEval](/assets/rsi-harness-crest-reascent-finite-budget/crest-vs-human-rl.webp)
*Figure 3: CREST Figure 4 contrasting self-generated continuous optimization RL against 1,200 human-authored APPS problems at matched compute. Source: Phuong, arXiv:2612.47817 [2].*

### Two decisive ablations: 2.8× task supply and baseline-anchored credit

First, **dropping reference solutions nearly triples active training supply**. Across identical 1,440-proposal batches (3 seeds), forcing the 8B proposer to also write a strictly improving reference solution slashes quality-filtered environments from 266 to 65 (4.1× loss) and cuts active tasks that yield a mixed win/loss signal in an 8-sample screen from 152 down to 54 (**2.8×** supply advantage for CREST).[2]

Second, **positive GRPO credit must be gated strictly above the baseline**. CREST awards $r(y) = 1 + 3\Delta(y)$ only when a candidate is feasible and strictly beats the baseline ($g(y) > 10^{-6}$), assigning $0$ to everything else.[2] On a dual-verified hidden suite of 160 continuous optimization tasks (120 main + 40 unseen-family, 8 paired blocks, promotion disabled), unthresholded within-group range rewards send **41%** of positive GRPO advantage across 44,800 training groups to outputs that tied, echoed, or regressed below $b_0$, merely because they outscored crashed rollouts. That teaches the model to play safe rather than optimize, pulling Qwen3-8B down to **44.9 ± 9.8** (below Base 52.4) and collapsing Qwen2.5-Coder-7B from 46.6 to 10.5. Enforcing the strict baseline gate sends 100% of positive advantage to genuine improvements and jumps the hidden score to **83.5 ± 5.1** (**+38.6 pts**, sign-flip $p=0.0156$, bootstrap $p=0.0002$; unseen-family tasks jump from 36.0 to 83.4 across 8/8 blocks).[2] Once gated, binary beat-baseline rewards ($\lambda=0$, 82.1) match graded rewards ($\lambda=3$, 82.1): the gate itself, not the reward curvature, does the heavy lifting.

![CREST Figure 6: Baseline-anchored credit ablation showing 41% positive GRPO advantage leaking to non-improvements under unthresholded range rewards vs +38.6 pts with baseline gating](/assets/rsi-harness-crest-reascent-finite-budget/crest-baseline-gate-ablation.webp)
*Figure 4: CREST Figure 6 isolating baseline-anchored credit on 120 hidden optimization tasks across 44,800 training groups. Source: Phuong, arXiv:2612.47817 [2].*

<svg viewBox="0 0 860 230" width="100%" role="img" aria-label="Credit assignment flow in CREST: unthresholded range rewards leak 41 percent positive GRPO advantage to non-improvements while baseline gating routes 100 percent to strict improvements" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-en-crest" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor"/>
    </marker>
  </defs>
  <rect x="8" y="8" width="844" height="214" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="430" y="32" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">Why Unthresholded GRPO Teaches Policies to Play Safe</text>
  <rect x="24" y="50" width="185" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#dc2626" stroke-width="1.5"/>
  <text x="116" y="73" text-anchor="middle" font-size="11.8" font-weight="700" fill="#dc2626">Unthresholded Range</text>
  <text x="116" y="92" text-anchor="middle" font-size="10.8" fill="currentColor">Crash=0 | Echo b₀=50 | No beat</text>
  <text x="116" y="107" text-anchor="middle" font-size="10.2" fill="currentColor" fill-opacity="0.75">Within-group norm crowns 50</text>
  <line x1="209" y1="83" x2="255" y2="83" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-en-crest)"/>
  <rect x="260" y="50" width="260" height="66" rx="8" fill="#dc2626" fill-opacity="0.08" stroke="#dc2626" stroke-width="1.4"/>
  <text x="390" y="74" text-anchor="middle" font-size="11.8" font-weight="700" fill="#dc2626">41% Positive Credit Leaks</text>
  <text x="390" y="94" text-anchor="middle" font-size="10.8" fill="currentColor">Rewards avoiding crashes, not gains</text>
  <text x="390" y="109" text-anchor="middle" font-size="10.2" fill="currentColor" fill-opacity="0.75">Measured across 44,800 GRPO groups</text>
  <line x1="520" y1="83" x2="566" y2="83" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-en-crest)"/>
  <rect x="571" y="50" width="264" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#dc2626" stroke-width="1.4"/>
  <text x="703" y="74" text-anchor="middle" font-size="11.8" font-weight="700" fill="#dc2626">Degrades: 44.9 ± 9.8 (&lt; Base 52.4)</text>
  <text x="703" y="94" text-anchor="middle" font-size="10.8" fill="currentColor">Qwen2.5-Coder-7B collapses to 10.5</text>
  <text x="703" y="109" text-anchor="middle" font-size="10.2" fill="currentColor" fill-opacity="0.75">Policy avoids risky algorithmic edits</text>
  <rect x="24" y="136" width="185" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.5"/>
  <text x="116" y="159" text-anchor="middle" font-size="11.8" font-weight="700" fill="#059669">Strict Baseline Gate</text>
  <text x="116" y="178" text-anchor="middle" font-size="10.8" fill="currentColor">V(y) ≤ V(b₀)+10⁻⁶ → r=0</text>
  <text x="116" y="193" text-anchor="middle" font-size="10.2" fill="currentColor" fill-opacity="0.75">Strict beat earns 1 + 3Δ(y)</text>
  <line x1="209" y1="169" x2="255" y2="169" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-en-crest)"/>
  <rect x="260" y="136" width="260" height="66" rx="8" fill="#059669" fill-opacity="0.08" stroke="#059669" stroke-width="1.4"/>
  <text x="390" y="160" text-anchor="middle" font-size="11.8" font-weight="700" fill="#059669">100% Credit to True Gains</text>
  <text x="390" y="180" text-anchor="middle" font-size="10.8" fill="currentColor">All-fail groups yield zero advantage</text>
  <text x="390" y="195" text-anchor="middle" font-size="10.2" fill="currentColor" fill-opacity="0.75">Blocks baseline-echoing by construction</text>
  <line x1="520" y1="169" x2="566" y2="169" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-en-crest)"/>
  <rect x="571" y="136" width="264" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.4"/>
  <text x="703" y="160" text-anchor="middle" font-size="11.8" font-weight="700" fill="#059669">Jumps to 83.5 ± 5.1 (+38.6 pts)</text>
  <text x="703" y="180" text-anchor="middle" font-size="10.8" fill="currentColor">40 unseen families: 36.0 → 83.4</text>
  <text x="703" y="195" text-anchor="middle" font-size="10.2" fill="currentColor" fill-opacity="0.75">Sign-flip p=0.0156, 8/8 paired blocks</text>
</svg>

CREST is transparent about its limits. A larger same-family auditor (Qwen3-Coder-30B-A3B-Instruct, calibrated at 85% human agreement, $\kappa=0.70$) audited 100 self-authored environments under strict checks for scoring direction, hard constraints, and objective formula: only **40%** passed all three checks (60% failed at least one, versus 61% pass rate for Reference-Gated Static).[2] Multiplied by the 4.1× authoring yield, CREST still delivers **2.67×** as many strictly sound environments per proposal (95% CI $[1.96\times, 3.52\times]$), and 81.3% of 544 winning programs still beat their baselines on five unseen inputs (83.9% at 2× input scale). Even so, a 60% specification-defect rate shows that faithful verifier synthesis remains unsolved once you leave single-turn Python CPU sandboxes. Also, CREST-Static (273 fixed tasks, 1.189× AlgoTune greedy) and online-promoted CREST-Frozen (1.186×) tie within seed variance at 30 rounds, meaning most of the near-term gain comes from reference-free continuous tasks plus strict baseline gating rather than online curriculum promotion alone.

---

## 3. ReAscent: Breaking RL Forgetting Plateaus with On-Policy Distillation Resets

Even with fixed tasks and exact verifiers, weight-based RL hits a ceiling. Guanyu Wang and Xu Chu ([ReAscent](https://arxiv.org/abs/2612.45062), December 28–29, 2026) frame net RL progress over $K$ steps as a learning state $S_K(\theta) = A - F$, where $A$ is the acquisition rate on previously unsolved problems and $F$ is the forgetting rate on previously solved ones.[3] As RL updates accumulate, cross-problem gradient interference pushes $F$ up until $A approx F$ (plateau) or $A < F$ (decline).

ReAscent breaks that lock without new data or a larger model: **between GRPO rounds, it initializes a fresh student from the original pretrained base weights, transfers the previous teacher's problem-solving strategies through on-policy distillation (OPD, reverse KL), and lets the reset student run independent GRPO to become the next teacher.**[3]

Trained with full-parameter fine-tuning on Qwen3.5-9B (8× NVIDIA H200 GPUs, 8,192-token cap), ReAscent outperforms the converged initial GRPO teacher and three weight-based RSI baselines (Satori, RLoop, RISE) across all six math, code, medical, and financial QA benchmarks:[3]

| Benchmark | Initial GRPO | Satori | RLoop | RISE | ReAscent | Gain vs. GRPO |
| --- | --- | --- | --- | --- | --- | --- |
| **MathQA** | 88.98% | 91.26% | 91.46% | 90.72% | **92.93%** | **+3.95 pp** |
| **GSM8K** | 96.06% | 96.44% | 96.13% | 96.29% | **97.35%** | **+1.29 pp** |
| **TACO (Code)** | 75.89% | 77.98% | 78.68% | 77.55% | **80.16%** | **+4.27 pp** |
| **MedXpertQA** | 39.39% | 42.22% | 42.98% | 41.46% | **44.18%** | **+4.79 pp** |
| **CommonsenseQA** | 87.06% | 87.71% | 87.88% | 88.12% | **88.86%** | **+1.80 pp** |
| **FinRAG** | 93.35% | 95.65% | 95.95% | 94.90% | **96.45%** | **+3.10 pp** |
| **Macro-average** | 80.12% | 81.88% | 82.18% | 81.51% | **83.32%** | **+3.20 pp** |

![ReAscent Figure 3: Multi-round accuracy trajectories across six benchmarks, showing upward step-wise gains over the initial GRPO teacher with round-to-round fluctuations](/assets/rsi-harness-crest-reascent-finite-budget/reascent-multiround-curve.webp)
*Figure 5: ReAscent Figure 3 showing peak accuracy across nine RSI rounds on TACO, MedXpertQA, MathQA, GSM8K, CommonsenseQA, and FinRAG. Source: Wang & Chu, arXiv:2612.45062 [3].*

The ablations nail down the mechanism. Continuing GRPO directly from the converged teacher drops MedXpertQA from 39.39% to 39.17% ($S_K = -0.22$) and FinRAG from 93.35% to 91.80% ($S_K = -1.55$), whereas resetting via OPD first raises them to 41.57% ($S_K = +1.31$) and 95.40% ($S_K = +2.30$).[3] Update-direction interventions show why: on MedXpertQA, the teacher's own updates suffer a **9.58%** forgetting rate (vs. 7.29% acquisition, net -2.29), while the OPD-reset student cuts forgetting to **6.42%** (vs. 7.73% acquisition, net +1.31). On FinRAG, forgetting drops from 1.40% to **0.50%**. Replacing OPD with standard SFT on correct trajectories causes round-2/round-3 regressions (MedXpertQA 41.24% → 41.02%; FinRAG 95.65% → 94.70%), while OPD climbs monotonically across the first three rounds.[3]

<svg viewBox="0 0 860 220" width="100%" role="img" aria-label="ReAscent OPD reset loop vs continued GRPO showing acquisition and forgetting rates on MedXpertQA and FinRAG" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="8" y="8" width="844" height="204" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="430" y="32" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">How ReAscent Flips S_K = A - F Back to Positive</text>
  <rect x="24" y="48" width="380" height="146" rx="8" fill="#dc2626" fill-opacity="0.05" stroke="#dc2626" stroke-width="1.4"/>
  <text x="214" y="70" text-anchor="middle" font-size="12.2" font-weight="700" fill="#dc2626">Path A: Continued GRPO (No Reset)</text>
  <text x="38" y="96" font-size="11" fill="currentColor">Converged Teacher T₀ → More GRPO → Interference builds</text>
  <text x="38" y="120" font-size="11" fill="currentColor">MedXpertQA: Acquisition A=7.29%, Forgetting F=9.58%</text>
  <text x="38" y="142" font-size="11" font-weight="700" fill="#dc2626">Learning state S_K = -2.29 pp (plateau → decline)</text>
  <text x="38" y="168" font-size="10.8" fill="currentColor" fill-opacity="0.8">FinRAG continued GRPO drops 93.35% → 91.80% (-1.55 pp)</text>
  <rect x="456" y="48" width="380" height="146" rx="8" fill="#059669" fill-opacity="0.05" stroke="#059669" stroke-width="1.4"/>
  <text x="646" y="70" text-anchor="middle" font-size="12.2" font-weight="700" fill="#059669">Path B: ReAscent (OPD Reset + Independent GRPO)</text>
  <text x="470" y="96" font-size="11" fill="currentColor">Pretrained Base θ₀ ← Reverse-KL OPD from T_k → GRPO → T_{k+1}</text>
  <text x="470" y="120" font-size="11" fill="currentColor">MedXpertQA: Acquisition A=7.73%, Forgetting F=6.42%</text>
  <text x="470" y="142" font-size="11" font-weight="700" fill="#059669">Learning state S_K = +1.31 pp (reaches 44.18% by R9)</text>
  <text x="470" y="168" font-size="10.8" fill="currentColor" fill-opacity="0.8">FinRAG forgetting cut to 0.50%, climbing to 96.45% (+3.10 pp)</text>
</svg>

The boundaries are equally clear: GSM8K peaks at round 4 (97.35%), CommonsenseQA at round 6 (88.86%), and MathQA at round 7 (92.93%), with later rounds fluctuating; Table 2 reports the best checkpoint across rounds. Periodic OPD resets delay saturation and reclaim plasticity, but they do not remove the ceiling altogether, and full-parameter H200 resets carry real compute cost. Conceptually, CREST and ReAscent pair naturally: CREST expands task supply while ReAscent clears accumulated weight fatigue.

---

## 4. Finite-Budget Theory: When Does Learning to Edit Agent Skills Actually Pay Off?

Yuling Jiao, Lican Kang, Defeng Sun, and Xiang Zeng ([arXiv:2612.48676](https://arxiv.org/abs/2612.48676), December 30, 2026, 63 pages) supply the missing finite-budget mathematics for Agent Skill RSI.[4] Their central distinction is razor-sharp: **a frozen skill editor paired with a validation gate will still produce a stronger skill library over $H$ rounds, so rising library scores alone never prove that the agent learned how to edit skills better.**

Each round $b$ uses three isolated batches: an execution batch $I_b^{\text{run}}$ to observe trajectory feedback context $z_b$, a validation batch $I_b^{\text{val}}$ to accept or revert each proposed skill edit, and a ranking batch $I_b^{\text{rank}}$ to pick the next library and score diagnostic methods for updating the online editor. Comparing an online editor against a frozen editor under the exact same proposal budget $H$, initial library, and gates yields four core theorems:[4]

1. **First-order gain vs. second-order penalty (Theorem 5.6):** Under full ranking and small step size $\eta > 0$, expected terminal utility satisfies $\mathbb{E}[\widehat{J}_n(K_{\mathrm{on}}^{(H)})] - \mathbb{E}[\widehat{J}_n(K_{\mathrm{fr}}^{(H)})] \ge \eta \mathcal{G}_{J,n} - \eta^2 C_J$. Oversized learning rates or finite-sample ranking and credit errors ($\delta_s^{\text{ord}}, e_s$, Theorem 5.4) can wipe out or invert the gain.
2. **Necessary and sufficient strict-gain conditions (Theorem 5.6):** The right derivative at $\eta = 0^+$ is strictly positive if and only if there exist rounds $0 \le r < b < H$ and a diagnostic method $j$ such that under the frozen policy, three events occur together with positive probability: **context recurrence** ($z_r = z_b$), **informative historical comparison** ($P_{r,j} > 0$), and **positive continuation value** ($S_{b,j}^J(K^{(b)}, h_b) > 0$) from exploiting that credit in round $b$.[4]
3. **Hitting-time dominance and budget savings (Theorem 5.10, Corollaries 5.11–5.12):** Under the same regime, the capped hitting time to reach target utility $u$ stochastically dominates the frozen editor ($T_{\mathrm{on}}(u) \preceq_{\mathrm{st}} T_{\mathrm{fr}}(u)$), lowering the proposal budget required for success probability $1-\delta$ ($B_{\mathrm{on}}(u,\delta) \le B_{\mathrm{fr}}(u,\delta)$).
4. **Library progress vs. editor competence (Corollary 5.14):** Evaluating both editors on a fixed common library $K$ and feedback $h$ shows that editor weights concentrate on the best diagnostic method with high probability only after enough informative comparisons accumulate. Outside that regime, library improvement and editor improvement can diverge.

![Finite-Budget Agent Skill RSI Figure 1: Roadmap separating run-level library performance and budget savings on the left from common-target editor competence on the right](/assets/rsi-harness-crest-reascent-finite-budget/finite-budget-roadmap.webp)
*Figure 6: Jiao et al. Figure 1 roadmap separating run-level library utility and budget savings (left) from editor-level competence on a common target (right). Source: Jiao et al., arXiv:2612.48676 [4].*

A companion paper from the same week, [MO-GEPA](https://arxiv.org/abs/2612.41428) (December 24), extends reflective prompt and program evolution to multi-objective Pareto frontiers (balancing accuracy against cost or latency), reinforcing the same lesson: without execution-level guards and recurring contexts, prompt-space optimization alone struggles to generalize.[5] Together with [SAGE statistical acceptance gates](/blog/sage-statistical-acceptance-gate-self-evolving-skills/) and [Issue 2's analysis of stalled self-evolving skills](/blog/self-evolving-skills-stall-sealed-judge/), the division of labor is now clear: statistical gates seal $I_b^{\text{val}}$, while Jiao et al. tell you when turning on an online meta-editor is worth the complexity. If your production failure contexts rarely repeat, a frozen editor plus a hard statistical gate is provably the right call.

---

## 5. Local CPU Verification and Open-Source Reproducibility

To ground these mechanisms in runnable code rather than paper summaries alone, we audited the upstream RSIBench repository and ran a zero-API, deterministic-seed (`--seed 20270101`) CPU verification suite, published cleanly at [i3u8/rsi-series/2027-01-01](https://github.com/i3u8/rsi-series/tree/main/2027-01-01) (commit `961507a`):[6]

1. **Upstream RSIBench audit and boundaries:** Cloning [AgentExams/RSIBench](https://github.com/AgentExams/RSIBench) and running `python3 -m pytest -rs -q` on CPU passes **144 of 145 tests in 6.39 seconds**, automatically skipping only the Docker end-to-end test (`tests/test_container_e2e.py:612: Docker daemon is not available`). Repo inspection confirms three harness manifests (`pi_agent`, `claude_code_agent`, `codex_agent`) and six split files: the four paper suites (`deepswe` 15/15, `edgebench` 15/15, `scienceagentbench` 12/12, `terminal-bench-2-1` 15/15) plus `frontier-bench` (12/12) and `programbench` (15/15). Boundary note: running the full 100-task five-round RSIBench loop requires Docker/Harbor or E2B containers and paid frontier-model APIs, while full CREST and ReAscent training requires multi-GPU clusters (such as 8×H200); our CPU sandbox verifies the upstream test suite and core mechanisms deterministically.
2. **Deterministic CPU mechanism suite (`run_experiments.py --seed 20270101`):**
   - **CREST baseline-anchored GRPO ablation** (8 paired blocks × 120 tasks, $G=8$, 8 rounds): Untuned base scores **42.84 / 100**. Unthresholded range rewards leak **88.1%** of positive GRPO advantage to non-improving safe rollouts and stall at **50.89 ± 0.99**. Enforcing the strict baseline gate cuts leakage to **0.0%** and lifts the score to **74.89 ± 0.60** (**+24.01 pts**, 8/8 paired blocks, exact two-sided sign-flip $p = 0.0078125$).
   - **Finite-budget skill editor across three regimes** (500 coupled runs, $H=15$, target $u=0.78$): Under recurring contexts with moderate $\eta=0.55$ and noise $0.05$, the online editor raises expected terminal utility from 0.8264 to **0.9310** (+0.1046), boosts hit rate by horizon $H$ from 65.8% to **93.2%**, and lowers the 70%-success proposal budget from unreachable within 15 rounds to **13 rounds**. When contexts never recur, coupled online and frozen trajectories match to four decimal places (**0.8255 vs. 0.8255**, $\Delta = +0.0000$). With oversized $\eta=4.50$ and high ranking noise ($0.35$), the terminal gain shrinks by nearly 70% to **+0.0320**.
   - **ReAscent $S_K = A - F$ toy dynamics** (1,000 items, 4 rounds): Continued GRPO degrades as forgetting overtakes acquisition ($S_K$ from -1.7 to -6.5, accuracy down to 44.9%), while OPD resets suppress forgetting and hold positive net progress across the first three rounds (+2.2, +0.7, +0.3, reaching 63.2%).

![Terminal screenshot: RSIBench pytest 144 passed 1 skipped and deterministic seed=20270101 CPU reproduction of CREST gating, finite-budget context recurrence, and ReAscent learning state](/assets/rsi-harness-crest-reascent-finite-budget/local-repro-terminal.webp)
*Figure 7: Local CPU terminal output showing RSIBench 144/145 unit tests passing (1 Docker-only E2E skipped) and `run_experiments.py --seed 20270101`. Code published at [i3u8/rsi-series/2027-01-01](https://github.com/i3u8/rsi-series/tree/main/2027-01-01) [6].*

---

## 6. Three Practical Takeaways for Engineering Teams

1. **When evolving an agent harness, prioritize execution-control guards over prompt tweaks.** RSIBench shows deterministic retry loops, requirement-by-requirement verification checks, and regression guards generalize cleanly (9/9 positive, +8.14 pp). Cap evolution around five rounds and always test on a cross-domain held-out split rather than assuming 30 rounds will compound.
2. **Build self-evolving RL around three primitives: continuous executable environments, strict baseline gating, and periodic OPD resets.** Dropping reference solutions expands active task supply by 2.8×, but GRPO must assign zero credit to any rollout that fails to strictly beat the baseline. Once forgetting overtakes acquisition, resetting to the pretrained base via OPD outperforms grinding extra RL steps.
3. **Measure context recurrence before deploying a learning meta-editor.** Jiao et al. prove that online skill-editor learning saves budget only when diagnostic contexts recur, comparisons separate good methods from bad ones, and remaining budget is large enough to cash in the lesson. For one-off long-tail failures, stick to a frozen editor behind a strict statistical gate such as [Issue 5's Onus](/blog/ai-research-agents-reckless-rsi-verification-gate/) or [SAGE](/blog/sage-statistical-acceptance-gate-self-evolving-skills/).

For the full arc of this series, start from our [2026 self-evolving agents survey](/blog/self-evolving-agents-survey-2026/) and [recursive self-improvement survey](/blog/rsi-recursive-self-improvement-survey-2026/), or revisit earlier issues: [Issue 1](/blog/agent-evolution-resolution-hypothesis-elite/), [Issue 2](/blog/self-evolving-skills-stall-sealed-judge/), [Issue 4](/blog/self-improving-agents-improve-at-improving/), and [Issue 5](/blog/ai-research-agents-reckless-rsi-verification-gate/).

---

## References

1. Yuxuan Zhang, Haoxiang Cao, Weicheng Gu, Kelsey R. Allen et al., *RSIBench: Can AI Agents Improve Their Own Harnesses?*, arXiv:2612.41450, 2026-12-24: <https://arxiv.org/abs/2612.41450>; Repository: <https://github.com/AgentExams/RSIBench>
2. Kevin Phuong (Meta), *CREST: Self-Evolving LLMs via Reference-Solution-Free Optimization Environments*, arXiv:2612.47817, 2026-12-30: <https://arxiv.org/abs/2612.47817>
3. Guanyu Wang, Xu Chu, *ReAscent: Recursive Self-Improvement Beyond Reinforcement Learning Plateaus*, arXiv:2612.45062, 2026-12-28: <https://arxiv.org/abs/2612.45062>
4. Yuling Jiao, Lican Kang, Defeng Sun, Xiang Zeng, *When Does Learning to Edit Agent Skills Pay Off? A Finite-Budget Theory of Recursive Self-Improvement*, arXiv:2612.48676, 2026-12-30: <https://arxiv.org/abs/2612.48676>
5. MO-GEPA, *Multi-Objective Reflective Prompt and Program Evolution*, arXiv:2612.41428, 2026-12-24: <https://arxiv.org/abs/2612.41428>
6. Deterministic zero-API CPU verification sandbox (`--seed 20270101`, commit `961507a`): <https://github.com/i3u8/rsi-series/tree/main/2027-01-01>
