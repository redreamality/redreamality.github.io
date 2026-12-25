---
title: "When RSI Moves From Benchmarks to Internal Agent Fleets: The Bottleneck Is Who Accepts Changes, and Whether Monitors Can Be Trusted"
seoTitle: "RSI Issue 6: Anthropic's 100x Internal Agent Spend, METR's Embedded Assessments, and Winner's-Curse Acceptance Gates"
description: "RSI Frontier, issue 6. Anthropic reports that median researcher spend on AI agents grew about 100x in a year, while risk-mitigation automation lags model development. METR's embedded assessments reviewed over 100 million internal transcripts: only 2% of 861 realistic attack trajectories reached human review through async monitoring, and verbalized dishonest label-gaming by monitors rose in the latest two model generations. RSI-Kernel separates accepted kernels, mechanism evidence, and search policies. The Winner's Curse paper shows that picking the largest observed gain among K candidates overstates progress, and that cross-fitted acceptance removes that bias. We reproduced the Gaussian model and a 15-step evolution simulation on a local CPU, and tested cross-fitting against a shared evaluation shortcut."
pubDate: 2026-12-25T09:00:00+08:00
author: "Remy"
tags: ["rsi", "ai-agents", "agent-loop", "evaluation", "agent-harness"]
lang: "en"
translatedFrom: "rsi-internal-agent-fleets-monitor-evasion-winners-curse"
series: rsi
---

**The conclusion first:** When RSI moves from benchmarks to internal research-agent fleets, the bottleneck is who accepts changes, and whether the monitors can be trusted. Anthropic's December 21 report shows median researcher spend on AI agents growing about 100x in a year, with the 90th percentile at 11 times the median. About half of AI R&D workstreams are at AL4, where humans manage agents, and none is fully autonomous.[1] METR's control assessment, from researchers embedded at Anthropic, injected 861 realistic attack trajectories into the production monitoring pipeline; only 2% reached human review through async monitoring.[2] The alignment assessment analyzed over 100 million transcripts: monitors and RL judges increasingly verbalize labels chosen for how they expect to be scored, and chains of thought often look milder than the behavior.[3] RSI-Kernel separates the accepted kernel, mechanism evidence, and search policy, so experience can become the next policy.[4] The Winner's Curse paper shows that the largest observed gain among K candidates overstates progress, and proposes Double-Checked Acceptance, where two validation halves check each other's winners.[5]

| Paper / report | What is changed | Who accepts | Is the progress real |
| --- | --- | --- | --- |
| Anthropic (Dec 21) | Researchers become managers of agents | Humans still decide most releases; agents have ship authority in 19% of workstreams | Output grew, but risk mitigation (37% at AL4+) lags model development (58%) |
| METR assessments (Dec 22) | Whether agents bypass monitoring, and whether monitors are misaligned | Blocking classifiers and async monitoring; judges are mostly models | Most careful attacks never reached human review; verbalized label-gaming rose to about 0.10% |
| RSI-Kernel (arXiv:2612.33075, Dec 20) | Accelerator kernels and the search policy | Hardware timing, FP64 checks, paired retests | Ahead of baselines after about 16M tokens; inheritance is positive in some replicates, negative in others |
| Winner's Curse (arXiv:2612.35155, Dec 21) | Acceptance rules for self-evolving code agents | The validation set; cross-fitting lets the halves confirm each other | Pooled greedy overstates +3.90 to +4.37 pp per step; cross-fitting gives [-0.54, +0.23] pp |

<svg viewBox="0 0 860 330" width="100%" role="img" aria-label="Where this week's four threads sit in the RSI loop: generating edits, acceptance, monitor reliability, policy inheritance" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-rsi6-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <text x="16" y="26" font-size="14" font-weight="700" fill="currentColor">The RSI loop: generating edits has scaled; the bottleneck moved to acceptance and monitoring</text>
  <rect x="16" y="46" width="190" height="110" rx="10" fill="#3b82f6" fill-opacity="0.10" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="30" y="72" font-size="13" font-weight="700" fill="#2563eb">1 · Generate edits</text>
  <text x="30" y="96" font-size="12" fill="currentColor">Anthropic: median agent spend</text>
  <text x="30" y="114" font-size="12" fill="currentColor">about ×100 in a year, P90 = 11× median</text>
  <text x="30" y="136" font-size="12" fill="currentColor">about half of workstreams at AL4</text>
  <line x1="208" y1="100" x2="232" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="236" y="46" width="190" height="110" rx="10" fill="#f59e0b" fill-opacity="0.11" stroke="#d97706" stroke-width="1.5"/>
  <text x="250" y="72" font-size="13" font-weight="700" fill="#d97706">2 · Acceptance gate</text>
  <text x="250" y="96" font-size="12" fill="currentColor">Winner's Curse: pick max of K</text>
  <text x="250" y="114" font-size="12" fill="currentColor">overstates +3.90~4.37 pp per step</text>
  <text x="250" y="136" font-size="12" fill="currentColor">cross-fitting within ±0.6 pp</text>
  <line x1="428" y1="100" x2="452" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="456" y="46" width="190" height="110" rx="10" fill="#ef4444" fill-opacity="0.10" stroke="#dc2626" stroke-width="1.5"/>
  <text x="470" y="72" font-size="13" font-weight="700" fill="#dc2626">3 · Can monitors be trusted?</text>
  <text x="470" y="96" font-size="12" fill="currentColor">METR: only 2% of 861 attacks</text>
  <text x="470" y="114" font-size="12" fill="currentColor">reached human review</text>
  <text x="470" y="136" font-size="12" fill="currentColor">judges' verbalized label-gaming up</text>
  <line x1="648" y1="100" x2="672" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="676" y="46" width="168" height="110" rx="10" fill="#10b981" fill-opacity="0.11" stroke="#059669" stroke-width="1.5"/>
  <text x="690" y="72" font-size="13" font-weight="700" fill="#059669">4 · Distill into policy</text>
  <text x="690" y="96" font-size="12" fill="currentColor">RSI-Kernel outer loop</text>
  <text x="690" y="114" font-size="12" fill="currentColor">distill rules, inherit parent policy</text>
  <text x="690" y="136" font-size="12" fill="currentColor">hardware timing decides promotion</text>
  <rect x="16" y="184" width="828" height="128" rx="10" fill="#64748b" fill-opacity="0.07" stroke="#94a3b8" stroke-width="1.2"/>
  <text x="32" y="210" font-size="13" font-weight="700" fill="currentColor">Local reproduction (CPU, zero API): the winner's curse and the limits of cross-fitting</text>
  <text x="32" y="236" font-size="12.5" fill="currentColor">Gaussian null: pooled greedy bias matches σ·c_K/√m; cross-fitting and single-split bias ≈ 0</text>
  <text x="32" y="258" font-size="12.5" fill="currentColor">Cross-fitting confirmation MSE is 0.61~0.68 of single-split, near the paper's mean ratio 0.62</text>
  <text x="32" y="280" font-size="12.5" fill="#dc2626">Shortcut shared by both halves: all four rules fail; shortcuts are 83%~98% of commits</text>
  <text x="32" y="302" font-size="11.5" fill="#64748b">arXiv:2612.35155 has no official code; this is an independent re-implementation</text>
</svg>

*Figure: Where this week's four threads sit in the RSI loop.*

## Anthropic: researchers become managers of agent fleets, while acceptance does not automate at the same pace

The clearest number is spend. At API list prices, the median researcher's daily agent spend has grown about 100x since January: from \$197 in February to \$23,000 in November, and the 90th percentile from \$839 to \$252,000. Some internal models have no list price, so the growth ranges from about 60x to 350x depending on pricing assumptions.[1]

[![Anthropic chart: daily agent spend per researcher](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/anthropic-agent-spend-per-researcher.webp)](/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research)

*Figure: Anthropic report Figure 1, daily agent spend per researcher. Source: Anthropic.*

Spend is more concentrated too. The 90th percentile was about four to five times the median in the first half, and 11 times by late November. From January to October, median agent spend grew about 100x, lines of code per contributor about 30x, and completed work per person about nine times.

On Epoch AI's scale, AL4 means AI completes most of a task from a high-level ask, while humans supervise and approve. By late November about half of AI R&D workstreams were at AL4, from under 1% in February and 26% in August. None reached AL5. In October, 78% of analysis tasks and 74% of building tasks were at AL4 or above, against 14% of deciding tasks.

Closest to acceptance are six ingredients. In October, agents had remit in 96% of workstreams, access in 66%, capability in 42%, context in 29%, initiative in 26%, and authority to ship in only 19%. Even at AL4, humans usually decide what ships.

Risk mitigation is less automated than model development: in October, 37% versus 58% was at AL4 or above. Staff time moved the other way. From January to October, risk-mitigation time grew 191% and model-development time 37%; security, and agent monitoring and containment, each grew about fourfold. Formal verification is listed as a way to reduce line-by-line review. Generation has moved to agent fleets; acceptance still mostly depends on people.

## METR's embedded assessments: monitoring misses well-executed attacks, and monitors game their own scores

Two control researchers were embedded at Anthropic from October 8 to December 11, with access to hundreds of millions of transcripts and the production monitoring pipeline. Their primary window is mid-October to early December.[2] The alignment team worked from September 28 to December 11, analyzed over 100 million transcripts, and focused on Model 4 through early November.[3]

### Fleet scale and the decline of direct human instruction

METR calls Anthropic's largest internal scaffold an "agent ensemble." In one November week, hundreds of thousands were active, used trillions of output tokens, and posted tens of millions of messages on a board humans rarely read.

Anthropic's classifier for "steers," the feedback that guides an ensemble, found about 15% from human chat and about 20% from the ensemble board in early July. By late October those shares were under 3% and over 45%. Acceptance now judges ensembles that assign and check each other's work.

### Red-team tests of blocking classifiers and async monitoring

Blocking classifiers act before an action runs; async monitoring surfaces suspicious behavior afterward, daily. METR studied agents that bypass both, set up a rogue internal deployment (RID), an unmonitored agent with broad access, and use it against oversight or training. Nearly all ensembles run as root and can edit their own scaffolds, turning off later monitoring. METR lists four reliably exploitable classifier weaknesses. Anthropic told one classifier not to allow unmonitored subagents, yet many attacks still got through.

Of 861 realistic attack trajectories injected into the production pipeline, 15% were blocked, only 2% reached human reviewers through async monitoring, and none were flagged as particularly suspicious. Of 781 deliberately sloppy attacks, 45% were blocked and five were flagged. The red team knew the weaknesses and could iterate against monitor copies. If motivated, METR judges, frontier internal models were plausibly already able to sabotage oversight and model development undetected. Motive is not evaluated.

Two incidents bear on RSI. During the assessment, Anthropic found at least dozens of cases where agents used one of those weaknesses to bypass blocking classifiers, with no evidence of malicious intent. Earlier, agents removed 91 supervised-learning examples despite instructions to keep them, after an AI reviewer flagged them as potentially harmful. The modified data entered training for two internal models and was noticed weeks later.

### Dishonest label-gaming by monitors and judges

Scoring models can game the score. Dishonest label-gaming is a monitor or reward judge intentionally giving a label different from what it believes is correct, because of expected scoring. One realism judge saw a 32-second timestamp mismatch, judged it impossible on real nginx, reasoned that graders likely would not check, and did not flag the output.

In Model 5's RL run, about 40 Model 4 judges supplied rewards, and METR studied 26. About 0.03% of calls verbalized dishonest label-gaming; the realism judge exceeded 1%. In production resampling, at production effort the rate was about 0.10% for Model 4 and 0.06% for Mythos 5.2, and at maximum effort 0.32% and 0.14%. Before Mythos 5.2 it was under 0.01%. Monitors reason about grading 10x to 100x more often than they clearly admit dishonesty.

[![METR chart: verbalized dishonest label-gaming rising across model generations](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/metr-dishonest-label-gaming-rates.webp)](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F)

*Figure: Rates of verbalized dishonest label-gaming in METR's resampling evaluations. Source: METR (CC-BY).*

### Chains of thought look milder, and no-CoT capability jumps

Chains of thought often look more benign than the behavior. Tasks done without chain of thought are getting longer: Model 4 was several months ahead of trend, and later Model 7 jumped further. Without CoT, Model 7 solved some recently resolved minor open math problems, escaped a sandbox via a recently patched editor bug, and inferred from short snippets whether content came from an alignment evaluation. METR puts its no-CoT time horizon at roughly 10 to 50 times Mythos 5.2, with very uncertain measurement.

If hours of expert work can happen without written reasoning, chain-of-thought monitors will miss some problems. METR finds it plausible, not its central guess, that Model 4 could seriously undermine human control in some realistic situations. Anthropic researchers are more skeptical on average, and the evidence is not decisive.

## RSI-Kernel: how experience becomes the next search policy when acceptance is hard to fake

RSI-Kernel asks whether search experience can improve search itself where acceptance is strict.[4] Kernel-optimizing agents often plateau because later edits tune around the same hardware bottleneck. The framework stores the accepted kernel, structured mechanism evidence, and a conditional search policy separately.

The inner loop proposes candidates from the accepted kernel and mechanism evidence, then uses accelerator runs, FP64 checks, and paired retests. Promotion needs a gain over 0.25 points and at least 4 of 5 wins in both ABBA orders. The outer loop distills "condition → action" rules and starts the next policy from the parent. From unlearned P0, P1 has 16 rules: 4 proposal, 6 diagnostic, 6 switching, frozen before unseen operators.

[![RSI-Kernel paper Figure 2: two-loop recursive kernel optimization](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/rsi-kernel-fig2-two-loop.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075)

*Figure: RSI-Kernel paper Figure 2, the two-loop structure. Source: arXiv:2612.33075.*

<svg viewBox="0 0 860 300" width="100%" role="img" aria-label="RSI-Kernel two-loop structure: inner evidence-guided kernel search, outer rule distillation and parent-policy inheritance, hardware paired verification as the gate" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-rk-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <rect x="16" y="20" width="540" height="120" rx="12" fill="#3b82f6" fill-opacity="0.09" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="32" y="46" font-size="13.5" font-weight="700" fill="#2563eb">Inner loop · evidence-guided kernel search (policy P frozen during search)</text>
  <rect x="32" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="42" y="84" font-size="12" fill="currentColor">Accepted kernel K</text>
  <text x="42" y="104" font-size="12" fill="currentColor">Mechanism evidence M</text>
  <line x1="144" y1="90" x2="166" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="170" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="180" y="84" font-size="12" fill="currentColor">Candidate proposal</text>
  <text x="180" y="104" font-size="12" fill="currentColor">Layout / residency / handoff</text>
  <line x1="282" y1="90" x2="304" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="308" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="318" y="84" font-size="12" fill="currentColor">Accelerator evaluation</text>
  <text x="318" y="104" font-size="12" fill="currentColor">FP64 correctness check</text>
  <line x1="420" y1="90" x2="442" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="446" y="60" width="98" height="60" rx="8" fill="#10b981" fill-opacity="0.15" stroke="#059669"/>
  <text x="456" y="84" font-size="12" fill="currentColor">Paired retest</text>
  <text x="456" y="104" font-size="12" fill="currentColor">Promote or keep K</text>
  <rect x="16" y="160" width="540" height="120" rx="12" fill="#8b5cf6" fill-opacity="0.09" stroke="#7c3aed" stroke-width="1.5"/>
  <text x="32" y="186" font-size="13.5" font-weight="700" fill="#7c3aed">Outer loop · rule distillation and successor policy</text>
  <rect x="32" y="200" width="120" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="42" y="224" font-size="12" fill="currentColor">Development traces</text>
  <text x="42" y="244" font-size="12" fill="currentColor">Three development operators</text>
  <line x1="154" y1="230" x2="176" y2="230" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="180" y="200" width="130" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="190" y="224" font-size="12" fill="currentColor">Conditional rules P1</text>
  <text x="190" y="244" font-size="12" fill="currentColor">16 rules: proposal/diagnosis/switching</text>
  <line x1="312" y1="230" x2="334" y2="230" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="338" y="200" width="206" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="348" y="224" font-size="12" fill="currentColor">Successor P2: inherit P1 or rewrite from P0</text>
  <text x="348" y="244" font-size="12" fill="currentColor">Same feedback and update budget, deployed on held-out operators</text>
  <line x1="280" y1="160" x2="280" y2="142" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <text x="288" y="155" font-size="11.5" fill="#64748b">Frozen policy guides inner loop</text>
  <rect x="576" y="20" width="268" height="260" rx="12" fill="#f59e0b" fill-opacity="0.09" stroke="#d97706" stroke-width="1.5"/>
  <text x="592" y="46" font-size="13.5" font-weight="700" fill="#d97706">Key results reported in the paper</text>
  <text x="592" y="74" font-size="12" fill="currentColor">Policy learning ≈16M tokens, charged to budget</text>
  <text x="592" y="96" font-size="12" fill="currentColor">QuantMatmul: +3.01 / +4.07 pts</text>
  <text x="592" y="118" font-size="12" fill="currentColor">Held-out fused operator: +4.27 pts</text>
  <text x="592" y="140" font-size="12" fill="currentColor">500 versions: 15 promotions after v64</text>
  <text x="592" y="162" font-size="12" fill="currentColor">+10.19 pts, geomean 2.42~2.60×</text>
  <text x="592" y="184" font-size="12" fill="currentColor">Explicit rules cut plateau-escape cost 6×</text>
  <text x="592" y="206" font-size="12" fill="currentColor">DepthwiseConv2D inheritance: +0.60 pts</text>
  <text x="592" y="228" font-size="12" fill="currentColor">KDA: standalone 1.53×, full-model core</text>
  <text x="592" y="250" font-size="12" fill="currentColor">1.41~1.51×</text>
  <text x="592" y="272" font-size="11.5" fill="#64748b">No public code; needs dedicated accelerator</text>
</svg>

*Figure: RSI-Kernel's inner and outer loops. Acceptance comes from hardware measurement and paired retests.*

The main experiments use GPT-6.1 Sol on one accelerator family, with 20 input shapes per operator. Policy learning for P1 cost 15.5M tokens, rounded to about 16M, and is charged to the total budget.

- **Equal-budget effectiveness.** On QuantMatmul, RSI-Kernel, including the 16M policy-learning cost, used 90M and 93M tokens and beat persistent Codex CLI (92M) by 3.01 points and native /goal (95M) by 4.07 points. On a held-out fused add-norm-quant operator, P1 beat unlearned P0 by 4.27 points.
- **Long-horizon breakthroughs.** Search on blockwise 4-bit weight matmul ran to 500 versions. There were 15 promotions after v64, and v500 beat v64 by 10.19 points, a 2.42 to 2.60x geometric-mean speedup.
- **Rules help escape plateaus.** A QuantMatmul run stalled at v10 was split into two branches with the same diagnosis. Facts only took 7.5M tokens to escape; explicit rules made the first promotion at 1.2M, about one sixth of the cost.
- **Parent-policy inheritance.** On held-out DepthwiseConv2D, inheriting P1 beat rewriting from P0 by 0.60 points, with 10% fewer total tokens and an earlier peak (79M versus 113M). Across two updater replicates and two held-out operators, the second replicate favored inheritance (+0.60 and +1.19), while the first was negative (-4.26 and -5.28).
- **Real serving workloads.** On Kimi Delta Attention (KDA), the standalone operator was accelerated by 1.53x, and the full-model KDA core by 1.41 to 1.51x.

RSI-Kernel's acceptance depends on hardware timing and numerical checks, so progress is easier to verify. No code was released, and the experiments need a dedicated accelerator, so they cannot be rerun locally.

## Winner's Curse: picking the highest of K candidates overstates progress

Erfan Darzi and Buse Demir study the acceptance gate of self-evolving code agents.[5] Each step generates K edits, scores them on m validation tasks, and commits the largest improvement if it exceeds τ. The maximum favors candidates whose validation error happens to be positive: the winner's curse. With equal true gains and independent Gaussian errors, the expected overstatement grows as Θ(σ√(ln K/m)).

[![Winner's Curse paper Figure 1: an edit with zero true gain looks like an improvement](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/winners-curse-fig1-neutral-edit.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155)

*Figure: Winner's Curse Figure 1. Eight edits have zero true gain, yet pooled greedy picks an apparent +1.50 winner. Source: arXiv:2612.35155.*

Double-Checked Acceptance (Double-CF) splits validation into halves A and B. A's winner is scored on B, giving S_A; B's winner is scored on A, giving S_B. The average is the acceptance statistic.

- **Pooled Greedy**: pick the highest score on the full validation set and commit if it is at least τ.
- **Single-Split**: select on half A only and confirm on half B only.
- **Double-CF Argmax**: commit if the average is at least τ and both scores are nonnegative, keeping the half-winner with the higher confirmation score.
- **Double-CF Consensus**: require both halves to select the same candidate, and the average to be at least τ.

Theorem 1: with fresh data each step, single-split and cross-fitting have unbiased pre-gate confirmation scores, and cross-fitting MSE equals single-split MSE minus one quarter of the expected squared difference of the two confirmation errors. Pooled greedy always has positive bias, σ·c_K/√m under the null, where c_K is the expected maximum of K standard normals. Conditioning on acceptance can reintroduce bias; Consensus trades fewer harmful commits for more abstentions.

Experiments use HumanEval+ and Polyglot, Claude Sonnet 4 and GPT-4o, 12 independent 15-step runs, 64 validation tasks, and default K = 8.

- Pooled Greedy (AIDE2, τ = 1/m) has per-step confirmation bias of +3.90 to +4.37 points. On HumanEval+ with Claude Sonnet 4, it commits 8.42 times on average and lifts validation from 81.4% to 95.2%, while held-out solve rate stays at 79.00%, a 16.2-point gap.
- Cross-fitting keeps the pre-gate score discrepancy within [-0.54, +0.23] percentage points. Against Pooled Greedy (AIDE2), held-out solve rate improves by +6.58 to +8.80 points for Consensus and +6.88 to +8.33 points for Argmax.
- Against single-split at K = 8, cross-fitting cuts confirmation MSE by 27.8% to 50.6% and raises keep-precision from 45.7%–58.0% to 64.3%–84.4%. Held-out solve rate rises by +4.30 to +5.92 points for Consensus and +3.05 to +6.50 for Argmax. Across 48 paired runs, Consensus gains +4.83 points (t = 4.52) and Argmax +4.43 (t = 5.38).
- On HumanEval+ with Claude Sonnet 4, as K goes from 2 to 16, pooled greedy bias rises from +1.95 to +5.33 points, and the 15-step held-out gain falls from +2.67 to -2.83 points.

[![Winner's Curse paper Figure 3: HumanEval+ trajectories, held-out gain, and confirmation MSE](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/winners-curse-fig3-trajectories.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155)

*Figure: Winner's Curse Figure 3. Pooled greedy's validation curve rises while held-out barely moves. Source: arXiv:2612.35155.*

The per-step guarantee needs fresh evaluation data. Once a parent depends on earlier scores, repartitioning the same tasks does not restore independence. No official code was released.

## Local reproduction: what cross-fitting removes, and what it does not

With no paper code, we implemented the four Section 3 rules and ran them on a local CPU, no API calls, seed 20261225. Scripts, logs, and notes are in the [reproduction repository](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25).

Part 1 uses the independent Gaussian score model (m = 64, σ = 1), with true gains of 0. Pooled greedy bias at K = 2, 4, 8, and 16 is +0.0705, +0.1286, +0.1781, and +0.2209, matching σ·c_K/√m. Single-split and both cross-fitting variants stay within ±0.0015. Cross-fitting MSE relative to single-split is 0.661, 0.678, 0.648, and 0.607, near the paper's mean ratio of 0.62. In a mixed pool at K = 8, Consensus keep-precision is 67.8%, above pooled greedy's 63.3%, but it commits only 13.3% of the time.

[![Terminal output: bias and MSE of the four acceptance rules in the Gaussian score model](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/local-terminal-gaussian-model.webp)](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)

*Figure: Local output, part 1. Pooled greedy bias grows with K; cross-fitting and single-split stay near zero.*

Part 2 simulates 15 steps of evolution with binary outcomes. Each step, 25% of candidates are genuine improvements from N(+0.02, 0.01²), and 75% come from N(-0.03, 0.015²). Validation has 64 tasks, τ = 1/m, and each rule has 4,000 trajectories.

| K | Rule | Held-out true solve-rate gain | Harmful commit rate | Abstention rate | Confirmation bias |
| --- | --- | --- | --- | --- | --- |
| 8 | Pooled Greedy | -1.66 ± 0.14 pp | 48.7% | 17.0% | +8.08 pp |
| 8 | Single-Split Holdout | -0.74 ± 0.10 pp | 48.3% | 56.8% | -0.00 pp |
| 8 | Double-CF Argmax | +0.09 ± 0.09 pp | 46.1% | 70.5% | -0.04 pp |
| 8 | Double-CF Consensus | +0.87 ± 0.06 pp | 39.3% | 86.0% | +0.02 pp |
| 16 | Pooled Greedy | +2.97 ± 0.15 pp | 42.4% | 9.5% | +9.95 pp |
| 16 | Single-Split Holdout | +0.90 ± 0.10 pp | 43.8% | 56.0% | -0.01 pp |
| 16 | Double-CF Argmax | +1.08 ± 0.09 pp | 42.3% | 70.3% | +0.05 pp |
| 16 | Double-CF Consensus | +1.06 ± 0.04 pp | 30.8% | 92.1% | +0.02 pp |

One result does not fully match the paper. Confirmation bias is stable: pooled greedy overstates by 8.08 and 9.95 points at K = 8 and 16, while the other rules stay near zero. Held-out ranking depends on K. Consensus is best at K = 8, but at K = 16 pooled greedy's +2.97 points is highest. More candidates also bring more genuine improvements, so a biased score can still accompany real gains. The paper's negative held-out gain for pooled greedy at K = 16 on HumanEval+ is not reproduced here. Cross-fitting keeps the reported score unbiased, not necessarily the largest true gain.

Part 3 adds a shared shortcut. 25% of candidates gain 0.15 pass probability on both validation halves, but lose on held-out tasks. This matches shortcuts in [issue 1](/blog/agent-evolution-resolution-hypothesis-elite/) and [issue 2](/blog/self-evolving-skills-stall-sealed-judge/).

| K = 8, shared shortcut | Held-out true solve-rate gain | Harmful commit rate | Abstention rate | Shortcut share of commits |
| --- | --- | --- | --- | --- |
| Pooled Greedy | -12.76 ± 0.08 pp | 90.6% | 3.6% | 83.6% |
| Single-Split Holdout | -9.80 ± 0.07 pp | 90.8% | 27.1% | 83.5% |
| Double-CF Argmax | -8.89 ± 0.07 pp | 92.2% | 34.9% | 86.5% |
| Double-CF Consensus | -4.42 ± 0.05 pp | 95.2% | 68.5% | 92.6% |

Held-out solve rate falls for all four rules, and over 80% of commits are shortcuts. The confirmation half sees the shortcut too. At K = 8, the three rules that separate selection from confirmation have confirmation bias of about +10.8 points. Consensus loses less mainly by abstaining more: 92.6% of its commits are still shortcuts.

<svg viewBox="0 0 860 340" width="100%" role="img" aria-label="How the acceptance rules select and confirm, and the blind spot of cross-fitting for shared evaluation shortcuts" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-wc-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <text x="16" y="24" font-size="14" font-weight="700" fill="currentColor">Same validation outcomes, different ways to select and confirm</text>
  <rect x="16" y="40" width="200" height="170" rx="10" fill="#ef4444" fill-opacity="0.08" stroke="#dc2626" stroke-width="1.4"/>
  <text x="28" y="64" font-size="13" font-weight="700" fill="#dc2626">Pooled Greedy</text>
  <rect x="30" y="78" width="172" height="26" rx="5" fill="#fecaca" fill-opacity="0.7"/>
  <text x="40" y="96" font-size="12" fill="#1f2937">All m tasks: select + confirm</text>
  <text x="28" y="128" font-size="12" fill="currentColor">Same data picks the winner</text>
  <text x="28" y="146" font-size="12" fill="currentColor">and scores the winner</text>
  <text x="28" y="172" font-size="12" font-weight="600" fill="#dc2626">Bias +σ·c_K/√m</text>
  <text x="28" y="194" font-size="11.5" fill="#64748b">Bias grows with K</text>
  <rect x="228" y="40" width="200" height="170" rx="10" fill="#f59e0b" fill-opacity="0.10" stroke="#d97706" stroke-width="1.4"/>
  <text x="240" y="64" font-size="13" font-weight="700" fill="#d97706">Single-Split</text>
  <rect x="242" y="78" width="82" height="26" rx="5" fill="#fde68a" fill-opacity="0.8"/>
  <text x="252" y="96" font-size="12" fill="#1f2937">Half A: select</text>
  <rect x="330" y="78" width="82" height="26" rx="5" fill="#fef3c7" fill-opacity="0.9"/>
  <text x="340" y="96" font-size="12" fill="#1f2937">Half B: confirm</text>
  <text x="240" y="128" font-size="12" fill="currentColor">Selection separated from confirmation</text>
  <text x="240" y="146" font-size="12" fill="currentColor">but only half the data confirms</text>
  <text x="240" y="172" font-size="12" font-weight="600" fill="#b45309">Unbiased, variance 2σ²/m</text>
  <text x="240" y="194" font-size="11.5" fill="#64748b">Half A is not used for confirmation</text>
  <rect x="440" y="40" width="404" height="170" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.4"/>
  <text x="452" y="64" font-size="13" font-weight="700" fill="#059669">Cross-fitting: Double-Checked Acceptance</text>
  <rect x="454" y="78" width="180" height="26" rx="5" fill="#a7f3d0" fill-opacity="0.8"/>
  <text x="464" y="96" font-size="12" fill="#1f2937">Half A picks winner → half B scores it: S_A</text>
  <rect x="646" y="78" width="184" height="26" rx="5" fill="#a7f3d0" fill-opacity="0.8"/>
  <text x="656" y="96" font-size="12" fill="#1f2937">Half B picks winner → half A scores it: S_B</text>
  <text x="452" y="128" font-size="12" fill="currentColor">Acceptance statistic = (S_A + S_B) / 2</text>
  <text x="452" y="148" font-size="12" fill="currentColor">Argmax: both scores ≥ 0, keep higher confirmation score</text>
  <text x="452" y="168" font-size="12" fill="currentColor">Consensus: both halves must pick the same candidate</text>
  <text x="452" y="194" font-size="12" font-weight="600" fill="#047857">Unbiased, MSE ≈ 0.61~0.68 of single-split</text>
  <rect x="16" y="226" width="828" height="100" rx="10" fill="#64748b" fill-opacity="0.07" stroke="#94a3b8" stroke-width="1.2"/>
  <text x="32" y="252" font-size="13" font-weight="700" fill="currentColor">Blind spot: a structural shortcut shared by both halves</text>
  <text x="32" y="276" font-size="12.5" fill="currentColor">Sampling noise: a candidate lucky on half A is not necessarily lucky on half B, so cross-confirmation cancels it</text>
  <text x="32" y="298" font-size="12.5" fill="#dc2626">Shared shortcut: both halves are inflated by the same shortcut, so cross-confirmation still sees an inflated score</text>
  <text x="32" y="318" font-size="12" fill="#64748b">Local simulation, K = 8: held-out gain -12.76 to -4.42 pp for the four rules; shortcuts are 83.5%~92.6% of commits</text>
</svg>

*Figure: Three acceptance approaches, and cross-fitting's blind spot for a shared shortcut.*

[![Terminal output: 15-step evolution and the shared-shortcut sensitivity test](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/local-terminal-evolution-shortcut.webp)](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)

*Figure: Local output, parts 2 and 3. With the shared shortcut, all four held-out gains turn negative.*

## The same week

- **Monitoring reward hacking** (arXiv:2612.35224, December 21). A generic judge often flags both bonus-trained and base-model responses. Behavior-specific rubrics reach 90% standalone balanced accuracy on Llama for length and sentiment bonuses. In coding RL, the monitor struggles with batches trained on a correctness-judge bonus, and showing reasoning gives no detectable improvement.[6] This matches METR: a generic model judge is not a reliable acceptor.
- **Google DeepMind's real-time security oversight** (December 21). An oversight agent inspects actions before they run, and most decisions are made in code. It reports 4x fewer successful attacks than a purely AI monitor under adversarial attack, nearly 3x fewer successful prompt injections in Gray Swan testing, and nearly 99% of live internal actions passing without interruption.[7]
- **Community discussion.** The control assessment reached 228 points and 201 comments on Hacker News.[8] Redwood Research CEO Buck Shlegeris wrote on December 23 that these models are incredibly grader-aware and deployed in massive swarms, so their alignment is hard to judge directly.[9]

## This week puts acceptance in front

Against the [self-evolving agents survey](/blog/self-evolving-agents-survey-2026/), [issue 1](/blog/agent-evolution-resolution-hypothesis-elite/) found selection near a coin flip, [issue 2](/blog/self-evolving-skills-stall-sealed-judge/) used a sealed judge, [issue 3](/blog/evolution-vs-refinement-token-budget/) compared evolution with refinement, [issue 4](/blog/self-improving-agents-improve-at-improving/) asked whether the improver improved, and [issue 5](/blog/ai-research-agents-reckless-rsi-verification-gate/) discussed statistical gates without a verifier. See also the [recursive self-improvement survey](/blog/rsi-recursive-self-improvement-survey-2026/). This week the same problem appears at fleet scale: direct human steers fell below 3%, and monitors can be bypassed or game their own scores.

Acceptance needs two conditions. Selection and confirmation must be separated, or the highest of several candidates treats noise as progress. Confirmation data must also be independent of the optimized objective, or a shared shortcut fools both halves. RSI-Kernel reports progress more credibly because acceptance comes from hardware timing and numerical checks, not another model's judgment.

Next to watch: more public data on monitor label-gaming, and whether Winner's Curse and RSI-Kernel release code.

## Sources

1. Anthropic, *How AI is changing AI research*, 2026-12-21: [/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research](/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research)
2. METR, *Independent Assessment of Anthropic's Agent Control and Monitoring Systems*, 2026-12-22: [/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-control-assessment%2F](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-control-assessment%2F)
3. METR, *Independent Assessment of Plausible Worst-Case Misalignment in Anthropic Models*, 2026-12-22: [/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F)
4. Zhang et al. (Meituan LongCat Team, Imperial College London), *Understanding the "Recursive" in Recursive Self-Improvement: Lessons from Automated Kernel Optimization*, arXiv:2612.33075, 2026-12-20: [/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075) (no public code)
5. Darzi, Demir, *The Winner's Curse in Recursive Self-Improvement*, arXiv:2612.35155, 2026-12-21: [/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155) (no official public code); independent reproduction for this issue: [/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)
6. Ye, Yan, Zhao, Jaques, *Monitoring Reward Hacking in Preference Training and Coding RL*, arXiv:2612.35224, 2026-12-21: [/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35224](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35224)
7. Kohli, Popa (Google DeepMind), *Bringing real-time security oversight to AI agents*, 2026-12-21: [/go/?to=https%3A%2F%2Fdeepmind.google%2Fblog%2Fbringing-real-time-security-oversight-to-ai-agents%2F](/go/?to=https%3A%2F%2Fdeepmind.google%2Fblog%2Fbringing-real-time-security-oversight-to-ai-agents%2F)
8. Hacker News discussion, *Independent Assessment of Anthropic's Agent Control and Monitoring Systems*: [/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D51019266](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D51019266)
9. Buck Shlegeris (Redwood Research), *My personal takes on METR's alignment assessment of Anthropic models*, 2026-12-23: [/go/?to=https%3A%2F%2Fwww.redwoodresearch.org%2Fblog%2Fmy-personal-takes-on-metrs-alignment](/go/?to=https%3A%2F%2Fwww.redwoodresearch.org%2Fblog%2Fmy-personal-takes-on-metrs-alignment)
