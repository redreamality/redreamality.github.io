---
title: "The BSD Conjecture and OpenAI's 2.26-Million-Line Lean Proof: 48/48 Checks Pass, Leading Coefficient Still Open"
description: "OpenAI added Family 386 to openai/math with four preprints and a 2.26-million-line Lean 4 formalization claiming proofs of the weak Birch–Swinnerton-Dyer rank conjecture over ℚ, finiteness of Tate–Shafarevich groups, and the elliptic-curve Riemann hypothesis. MIT mathematician Andrew Sutherland passed all 48 independent multi-kernel checks on isolated machines. Here is what weak vs. strong BSD means, what the machine certificate actually locks down, why Bitcoin cryptography is unaffected, and how to judge million-line AI proofs."
author: "Remy"
pubDate: 2026-12-22T16:35:00+08:00
lang: en
tags:
  - openai
  - mathematics
  - formal-verification
  - research
---

**The short version:** On December 19, 2026, OpenAI added Family 386 (*The Birch and Swinnerton-Dyer rank conjecture and Tate–Shafarevich groups*) to its `openai/math` repository, publishing four preprints produced by an unnamed internal model alongside a Lean 4 formalization spanning 19,775 modules and 2,266,284 lines of code.[1][2] The package claims proofs of the weak Birch–Swinnerton-Dyer (BSD) rank conjecture for elliptic curves over ℚ, finiteness of Tate–Shafarevich groups Ш for abelian varieties over arbitrary number fields, the Riemann hypothesis for elliptic curves, and the Tate conjecture for divisors in positive characteristic (with the full BSD formula over global function fields).[1][2] On December 20, MIT mathematician Andrew Sutherland recompiled the entire dependency closure from source with zero cache on network-isolated AWS instances and ran 8 independent checks across 6 theorem challenges—all 48 of 48 checks exited 0.[2] Equally important, the main theorem `WeierstrassCurve.Affine.Rat.weakBSD` matches Google DeepMind's `FormalConjectures` benchmark statement word-for-word, accepted by Lean as definitionally equal (`rfl`).[2][3] Two major boundaries remain outside the gate: the strong BSD leading-coefficient formula over ℚ is still left undetermined in general (along with two broader paper-only generalizations not yet formalized in Lean), and human peer review—plus the Clay Mathematics Institute's two-year community acceptance period—has not begun.[1][2][4] Verdict in one sentence: the weak BSD rank conjecture over ℚ now carries a remarkably strong multi-kernel machine certificate on a textbook-standard statement, while the refined formula and human mathematical comprehension still lie ahead.

Compared with OpenAI's [abc conjecture preprint](/blog/abc-conjecture-openai-preprint-lean-check/) released just a week earlier on December 13, Family 386 raises the bar substantially on machine verification. Evaluating announcements like this works best when you separate five distinct layers:

| Layer | Question to Ask | Dec 13 abc Preprint | Dec 19 BSD Family 386 |
| --- | --- | --- | --- |
| Statement fidelity | Does the Lean theorem match the recognized conjecture? | Short classical statement aligned with textbooks, though verifier did not separately certify fidelity | `weakBSD` matches DeepMind's `FormalConjectures` word-for-word; unfolds to pure Mathlib notions, accepted via `rfl`[2][3] |
| Machine certificate | Do multiple independent kernels pass in an isolated, zero-cache build? | 3 of 4 challenges passed; `MinimalFourTermException` failed 2 checks | 6 challenges × 8 checks = 48/48 passed; axioms strictly limited to `propext`, `Classical.choice`, `Quot.sound`[2] |
| Paper vs. Lean boundary | Are all claims in the PDFs formalized in Lean? | 82-page PDF correspondence to Lean unchecked publicly | Core theorems formalized; higher symmetric powers RH, arbitrary-dimension Tate, and strong BSD leading term remain outside Lean[1][2] |
| Human comprehension & Clay rules | Have experts digested it and cleared the 1 million USD prize rules? | Peer review not started | Peer review not started; 2.26M lines await conceptual distillation plus refereed publication and 2-year acceptance[2][4] |
| Cryptographic impact | Does this threaten Bitcoin or TLS elliptic-curve keys? | Unrelated to cryptography | Zero impact on Bitcoin ECDSA/secp256k1, which relies on discrete logarithms over finite fields `𝔽_p` |

## What BSD Actually Asks: Weak Rank Equality vs. the Strong Leading Coefficient

To understand what OpenAI proved and what remains open, you need to separate two sides of an elliptic curve: its algebraic rank and its analytic rank.

An elliptic curve `E` defined over the rational numbers ℚ is most familiarly written as a cubic equation `y² = x³ + ax + b`, where `a` and `b` are rational numbers and the right-hand side has no repeated roots. Take a concrete curve: `y² = x³ − 2`. You can spot a rational solution immediately at `P = (3, 5)`, because `5² = 25 = 3³ − 2`. What makes elliptic curves extraordinary is that their rational points `E(ℚ)` form an abelian group under a geometric chord-and-tangent addition law. Draw the tangent line to `y² = x³ − 2` at `P = (3, 5)`, find its third intersection with the curve, and reflect across the x-axis: out pops a brand-new rational point `2P = (129/100, −383/1000)`. Plug it back into the equation and both sides evaluate to `146,689 / 1,000,000` on the nose. Keep adding `P` to itself and this single curve spins out infinitely many distinct rational points.

The early twentieth-century Mordell–Weil theorem guarantees that no matter how many rational points an elliptic curve over ℚ possesses, the group `E(ℚ)` is always finitely generated. Its structure always splits as `E(ℚ) ≅ E(ℚ)_tors ⊕ ℤ^r`.[4] The first piece, `E(ℚ)_tors`, is a finite torsion subgroup of points that eventually loop back to the identity when added to themselves. The second piece, `ℤ^r`, records `r` independent generators of infinite order. That non-negative integer `r` is the curve's **algebraic rank**: `r = 0` means only finitely many rational points exist, while `r ≥ 1` means infinitely many exist, with higher rank measuring more independent directions of rational solutions. Computing `r` for an arbitrary curve has been one of number theory's hardest problems for over a century.

A completely different window onto the same curve comes from complex analysis. Reduce the equation `y² = x³ + ax + b` modulo each prime `p` and count the number of solutions `#E(𝔽_p)` over the finite field `𝔽_p`. Packaging those local point counts across all primes into an Euler product produces the curve's Hasse–Weil L-function `L(E, s)`.[4] That infinite product initially converges only in the half-plane `Re(s) > 3/2`. Thanks to the modularity theorem established by Andrew Wiles, Richard Taylor, Christophe Breuil, Brian Conrad, Fred Diamond, and Richard Taylor between 1995 and 2001, every elliptic curve over ℚ corresponds to a modular form, which guarantees that `L(E, s)` extends analytically to the entire complex plane ℂ and is well-defined at the central point `s = 1`.[4]

In the early 1960s, Bryan Birch and Peter Swinnerton-Dyer ran numerical experiments on Cambridge's EDSAC computer and noticed a striking pattern: curves with more rational points tended to have larger local counts `#E(𝔽_p)`, causing `L(E, s)` to vanish to higher order at `s = 1`. The order of vanishing `ord_{s=1} L(E, s)`—the curve's **analytic rank**—appeared to match the algebraic rank `r` every single time.[4] Equating the two gives the **weak BSD conjecture (the BSD rank conjecture)**:

> `rank E(ℚ) = ord_{s=1} L(E, s)`

On the left sits the global algebraic structure of rational solutions to a Diophantine equation; on the right sits the order of vanishing of a complex analytic function at a single point `s = 1`. Notably, Andrew Wiles's official Clay Mathematics Institute problem description for the 1 million USD Millennium Prize formulates the prize around this exact rank equality, relegating the refined leading-term formula to Remark 1.[4]

What does that **strong (refined) BSD conjecture** add? Rather than stopping at the order of vanishing `r`, it predicts the exact value of the leading nonzero Taylor coefficient `L^(r)(E, 1) / r!` in terms of five arithmetic invariants of `E`: the real period, the elliptic regulator, the local Tamagawa numbers at primes of bad reduction, the order of the rational torsion subgroup, and the order `#Ш(E/ℚ)` of the mysterious Tate–Shafarevich group.[4] Even stating that formula meaningfully requires knowing first that `Ш(E/ℚ)` is finite, so that `#Ш(E/ℚ)` is an actual integer rather than an undefined infinity.

OpenAI's December 19 lead manuscript is refreshingly explicit about where its proof stops. It proves the weak BSD rank equality `rank E(ℚ) = ord_{s=1} L(E, s)` over ℚ and proves finiteness of `Ш` for all abelian varieties over number fields, while explicitly stating that it **does not determine the leading Taylor coefficient in general over ℚ**.[1] The authors note only that OpenAI's earlier October 7, 2026 paper on low Selmer corank yields the full formula in coranks 0 and 1.[1] In short, Family 386 puts the Clay rank statement and finiteness of `Ш` inside Lean, while leaving the general strong BSD leading coefficient outside the door.

<svg viewBox="0 0 640 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scope boundary comparing Weak BSD, Function Field BSD, and open items outside Lean" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit">
  <rect x="10" y="10" width="620" height="290" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
  <text x="320" y="36" text-anchor="middle" font-size="13.5" font-weight="700" fill="currentColor">Family 386 Scope Boundary: Formalized in Lean vs. Still Open</text>

  <rect x="26" y="54" width="186" height="228" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/>
  <text x="119" y="76" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Over ℚ: Verified in Lean</text>
  <text x="119" y="94" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.72">48/48 checks passed</text>
  <line x1="40" y1="104" x2="198" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="38" y="124" font-size="10.8" fill="currentColor">• Weak BSD Rank Conjecture</text>
  <text x="46" y="140" font-size="9.8" fill="currentColor" fill-opacity="0.78">rank E(ℚ) = ord L(E, 1)</text>
  <text x="38" y="164" font-size="10.8" fill="currentColor">• Finiteness of Ш</text>
  <text x="46" y="180" font-size="9.8" fill="currentColor" fill-opacity="0.78">Elliptic curves &amp; abelian varieties</text>
  <text x="38" y="204" font-size="10.8" fill="currentColor">• Elliptic Curve RH</text>
  <text x="46" y="220" font-size="9.8" fill="currentColor" fill-opacity="0.78">Completed L-zeros have Re(s) = 1</text>
  <text x="38" y="244" font-size="10.8" fill="currentColor">• p-Primary Selmer Corank</text>
  <text x="46" y="260" font-size="9.8" fill="currentColor" fill-opacity="0.78">Equals Mordell–Weil rank for all p</text>

  <rect x="227" y="54" width="186" height="228" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/>
  <text x="320" y="76" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Function Fields: In Lean</text>
  <text x="320" y="94" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.72">Full formula in char p</text>
  <line x1="241" y1="104" x2="399" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="239" y="124" font-size="10.8" fill="currentColor">• Full BSD Formula</text>
  <text x="247" y="140" font-size="9.8" fill="currentColor" fill-opacity="0.78">Includes p-primary part in char p</text>
  <text x="239" y="164" font-size="10.8" fill="currentColor">• Finiteness of Ш</text>
  <text x="247" y="180" font-size="9.8" fill="currentColor" fill-opacity="0.78">All abelian varieties over global FF</text>
  <text x="239" y="204" font-size="10.8" fill="currentColor">• Tate Conjecture (dim ≤ 2)</text>
  <text x="247" y="220" font-size="9.8" fill="currentColor" fill-opacity="0.78">Smooth projective over finite field</text>
  <text x="247" y="236" font-size="9.8" fill="currentColor" fill-opacity="0.78">Both ℚ_ℓ and ℤ_ℓ coefficients</text>

  <rect x="428" y="54" width="186" height="228" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="521" y="76" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Not in Lean / Still Open</text>
  <text x="521" y="94" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.72">Paper extensions &amp; open gaps</text>
  <line x1="442" y1="104" x2="600" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="440" y="124" font-size="10.8" fill="currentColor">• Strong BSD Leading Term</text>
  <text x="448" y="140" font-size="9.8" fill="currentColor" fill-opacity="0.78">Unresolved in general over ℚ</text>
  <text x="440" y="164" font-size="10.8" fill="currentColor">• Higher Symmetric Power RH</text>
  <text x="448" y="180" font-size="9.8" fill="currentColor" fill-opacity="0.78">In preprint only, not formalized</text>
  <text x="440" y="204" font-size="10.8" fill="currentColor">• Arbitrary-Dim Tate</text>
  <text x="448" y="220" font-size="9.8" fill="currentColor" fill-opacity="0.78">Finitely generated char p fields</text>
  <text x="440" y="244" font-size="10.8" fill="currentColor">• Human Peer Review</text>
  <text x="448" y="260" font-size="9.8" fill="currentColor" fill-opacity="0.78">Plus Clay 2-year acceptance rule</text>
</svg>

*Scope boundary of Family 386: weak BSD and finiteness of Ш over ℚ and full BSD over global function fields carry Lean certificates, whereas the general strong BSD leading coefficient over ℚ and two paper extensions remain outside Lean. Sources: [1][2].*

## Inside Family 386: Four Preprints, and Where Lean Stops

OpenAI frames `openai/math` candidly as raw research data and proof artifacts generated by an unnamed internal model rather than polished journal articles.[1] Family 386 (verified at commit `25d68c071b48`) bundles four interlocking manuscripts. Separating what is formalized in Lean from what lives only in prose is essential if you want an accurate picture of the release:[1][2]

1. **`On the Birch and Swinnerton-Dyer Conjecture for elliptic curves over ℚ`**: The flagship paper establishes `rank E(ℚ) = ord_{s=1} L(E, s)` by proving the two opposing inequalities separately, drawing on the companion results on elliptic-curve RH and finiteness of `Ш`.[1] This core argument is fully formalized in Lean, while the leading Taylor coefficient over ℚ is explicitly left open in general.[1][2]
2. **`Finiteness of Tate–Shafarevich groups of abelian varieties over number fields`**: This paper proves that `Ш` is finite for every abelian variety over every number field. In Lean, the formalization goes hand-in-hand with proving that for every prime `p`, the `p`-primary Selmer corank equals the Mordell–Weil rank.[1][2]
3. **`The Riemann hypothesis for elliptic curves over ℚ and their symmetric powers`**: Here an important boundary appears. As an ingredient in the rank proof, Lean formalizes the Riemann hypothesis for elliptic curves over ℚ itself—every zero of the completed L-function has real part `1`. However, the manuscript's extension of RH to higher symmetric powers is not formalized in Lean.[1][2]
4. **`The Tate conjecture for divisors in positive characteristic`**: In positive characteristic, the paper deduces the **full BSD formula** and finiteness of `Ш`—including the notoriously delicate `p`-primary part in characteristic `p`—for all abelian varieties over global function fields.[1][2] Once again, there is a clean boundary: Lean formalizes the Tate conjecture for divisors on smooth projective schemes of dimension at most 2 over a finite field (with both `ℚ_ℓ` and `ℤ_ℓ` coefficients) together with the resulting function-field BSD theorem, whereas the manuscript's extension to arbitrary dimension over finitely generated fields of positive characteristic remains unformalized in prose.[2]

Taken together, the structure of Family 386 reveals a deliberate engineering choice: lock down the hardest, load-bearing arithmetic-geometry theorems inside Lean so the central claims cannot be dismissed as hand-waving, while leaving broader prose extensions and the rational leading-term formula for future work.

## Andrew Sutherland's 48/48 Verification: Isolation, Multi-Kernel Checking, and Statement Fidelity

Preprint claims on GitHub do not move the needle in mathematics on their own. What turned Family 386 into an immediate landmark was MIT professor Andrew Sutherland's independent verification report, built with Claude Code and updated on December 20, 2026 at 22:42 UTC against exact commit `25d68c071b48`.[2]

[![Screenshot of Andrew Sutherland's MIT verification status page for OpenAI's BSD Lean proofs](/assets/birch-swinnerton-dyer-openai-lean-check/sutherland-bsd-checks.png)](https://math.mit.edu/~drew/openai-bsd/)

*Andrew Sutherland's MIT verification page: all 6 theorem challenges passed all 8 independent checks (48/48 green, exit status 0), alongside codebase statistics and a link to the Proof Explorer.[2]*

Sutherland's audit carries unusual weight because it closes three classic loopholes: build-environment contamination, single-kernel bugs, and silent statement drift.

First is **zero-trust isolated recompilation**. Running `lake build` on a networked machine with prebuilt `.olean` caches leaves room for poisoned caches, build-script side effects, or hidden external dependencies. Sutherland spun up isolated AWS instances, fetched only the challenge file, configuration, Lean toolchains, Mathlib source code, and `lean4export`, and then **cut network access and stripped passwordless `sudo`** before compiling Mathlib and OpenAI's proof modules completely from source with zero build cache.[2] Everything ran on Lean v4.34.1 and Mathlib tag `v4.34.1` (commit `d13f23b7`), with axioms strictly restricted to Lean's three standard classical axioms: `propext`, `Classical.choice`, and `Quot.sound`.[2]

Second is the **6 challenges × 8 checks = 48/48 verification matrix**. On top of the five comparator challenges shipped in the repository, Sutherland wrote a sixth challenge himself—`EllipticRH.lean`—extracted directly from the BSD proof to verify the elliptic-curve Riemann hypothesis independently. All six cleared on December 20 (UTC):

1. `ShaFiniteness.lean` (`WeierstrassCurve.Affine.Rat.finite_tateShafarevich`) — passed 04:00 UTC;
2. `TateDivisorsSurface.lean` (`tate_divisors_surface` and `tate_divisors_surface_integral`) — passed 04:08 UTC;
3. `ShaAV.lean` (`SAV.AbVar.finite_tateShafarevich`) — passed 04:21 UTC;
4. `BSD.lean` (`WeierstrassCurve.Affine.Rat.weakBSD`) — passed 04:24 UTC;
5. `FunctionFieldBSD.lean` (`OAI.ArithmeticGeometry.FunctionField.Comparator.birch_swinnerton_dyer`) — passed 04:57 UTC;
6. `EllipticRH.lean` (extracted by Sutherland, theorem `OAI.NumberTheory.EllipticRank.arithmetic`) — passed 06:30 UTC.[2]

Each challenge had to clear eight separate gates: `challenge export` via `lean4export`; three comparators—`comparator` (Lean v4.36.0), `con-leche --compare` (Lean v4.37.0-rc2), and `con-ron --compare` (Lean v4.37.0-rc2)—confirming that the solution genuinely satisfies the challenge statement; and four independent type-checking kernels—`Lean paranoid`, `nanoda`, `con-leche`, and `con-ron` (Lean v4.36.0)—rechecking every single declaration in the exported solution.[2] Even if a subtle soundness bug lurked inside Lean's default kernel, it would be extraordinarily unlikely to slip past four independently implemented checkers simultaneously. Better still, Sutherland published the `ndjson` proof export files so anyone can re-run the independent kernels directly without spending hours rebuilding 19,775 modules from scratch.[2]

Third—and arguably most decisive—is **statement faithfulness**. As I examined in [OpenAI's Math Retraction Week: What Does a Compiling Lean Proof Actually Prove?](/blog/ai-math-verification-lean-faithfulness/), a green kernel means nothing if the formalized theorem quietly weakens the hypotheses or encodes a degenerate definition. Here, Sutherland compared `WeierstrassCurve.Affine.Rat.weakBSD` directly against Google DeepMind's `FormalConjectures/Millennium/BSD.lean` (commit `6d4b1f31`, December 15, 2026) and `FormalConjectures/Wikipedia/HasseWeil.lean` on the exact same Lean v4.34.1 and Mathlib `d13f23b7`. The statements match **word-for-word**.[2][3] Unfolding the wrapper definitions leaves only standard Mathlib primitives—`WeierstrassCurve.LSeries`, `Meromorphic`, `meromorphicOrderAt`, `Module.finrank`, and `WeierstrassCurve.Affine.Point`—which Lean accepts as definitionally equal (`rfl`).[2] That shuts down the "moved goalposts" objection on the weak BSD main theorem.

The sheer scale of the codebase is equally striking. Because the four main verification closures share lower-level libraries, their combined union is smaller than the arithmetic sum of their parts, yet still reaches **19,775 modules and 2,266,284 lines of code (2,937,788 total lines)**, spanning **334,478 declarations** (with **272,048 occurring in proof terms**).[2] To help mathematicians inspect that labyrinth, Sutherland also built a zoomable Proof Explorer—explicitly marked as a reading aid rather than part of verification—and verified it against the checked exports with four automated consistency tests (T1–T4), all passing.[2]

<svg viewBox="0 0 640 318" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Codebase scale across the four verified proof closures and their combined union" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit">
  <rect x="10" y="10" width="620" height="298" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
  <text x="320" y="36" text-anchor="middle" font-size="13.5" font-weight="700" fill="currentColor">Family 386 Proof Scale &amp; 6×8 Verification Matrix (Code Lines / Modules)</text>

  <text x="26" y="68" font-size="11.2" font-weight="600" fill="currentColor">Combined Union (6 Challenges · 48/48 Passed)</text>
  <rect x="26" y="76" width="410" height="18" rx="4" fill="currentColor" fill-opacity="0.78"/>
  <text x="444" y="89" font-size="10.8" font-weight="600" fill="currentColor">2,266,284 lines · 19,775 mods</text>

  <text x="26" y="116" font-size="10.8" fill="currentColor">OAI.NumberTheory.BSD.WeakBSD (BSD, EllipticRH)</text>
  <rect x="26" y="124" width="294" height="16" rx="4" fill="currentColor" fill-opacity="0.48"/>
  <text x="328" y="136" font-size="10.2" fill="currentColor">1,623,746 lines · 14,694 mods (2,088,968 total)</text>

  <text x="26" y="160" font-size="10.8" fill="currentColor">OAI.AlgebraicGeometry.FunctionFieldBSD.Comparator (FF BSD, Tate)</text>
  <rect x="26" y="168" width="101" height="16" rx="4" fill="currentColor" fill-opacity="0.40"/>
  <text x="135" y="180" font-size="10.2" fill="currentColor">558,412 lines · 3,585 mods (736,815 total)</text>

  <text x="26" y="204" font-size="10.8" fill="currentColor">OAI.NumberTheory.ShaAV.Comparator (ShaAV)</text>
  <rect x="26" y="212" width="96" height="16" rx="4" fill="currentColor" fill-opacity="0.34"/>
  <text x="130" y="224" font-size="10.2" fill="currentColor">531,495 lines · 5,493 mods (694,620 total)</text>

  <text x="26" y="248" font-size="10.8" fill="currentColor">OAI.NumberTheory.ShaFiniteness.Comparator (ShaFiniteness)</text>
  <rect x="26" y="256" width="88" height="16" rx="4" fill="currentColor" fill-opacity="0.28"/>
  <text x="122" y="268" font-size="10.2" fill="currentColor">485,093 lines · 4,946 mods (632,242 total)</text>

  <line x1="26" y1="284" x2="614" y2="284" stroke="currentColor" stroke-opacity="0.16"/>
  <text x="320" y="299" text-anchor="middle" font-size="9.8" fill="currentColor" fill-opacity="0.78">2,937,788 total lines · 334,478 declarations (272,048 in proof terms) · 4 export/compare + 4 independent kernels per challenge</text>
</svg>

*Verified module and line counts across the four dependency closures and their overlapping union. All figures from Andrew Sutherland's verification report.[2]*

## From X to Hacker News: What People Debated, and Why Bitcoin Is Safe

At 01:23 UTC on December 20, Sam Altman (`@sama`) posted a terse message on X linking the paper—"The rank conjecture of Birch and Swinnerton-Dyer for elliptic curves over Q"—which rapidly accumulated around 19,000 likes and triggered a global search spike.[5] The discussion quickly climbed to the front page of Hacker News, reaching 365 points and 286 comments by capture time.[6]

[![Screenshot of the Hacker News discussion on OpenAI's weak BSD conjecture preprint](/assets/birch-swinnerton-dyer-openai-lean-check/hn-bsd-discussion.png)](https://news.ycombinator.com/item?id=50972208)

*The Hacker News thread (365 points, 286 comments): split between plain-English math explainers and a sharper debate over AI proof velocity versus human understanding.[6]*

Reading through the Hacker News thread shows a clear split. Half the commenters were engineers asking for grounded intuition—how rational points add on a cubic curve, what algebraic rank looks like geometrically, and why a complex function's zero at `s = 1` should know anything about rational solutions. The other half consisted of skeptics and formal-methods practitioners grappling with the pace of change: one week earlier, OpenAI's abc release still had a failing challenge; seven days later, a proof several times larger aligned word-for-word with DeepMind's Millennium benchmark and passed 48/48 checks, pushing machine-checked output far past human reading bandwidth.[6]

Over on Crypto Twitter, meanwhile, anxiety jumped completely off the rails. Because both BSD and Bitcoin's signature scheme ECDSA (curve `secp256k1`) feature the words "elliptic curve," viral posts began asking whether solving BSD breaks Bitcoin private keys.

The answer is blunt and unambiguous: **it does not touch Bitcoin or TLS cryptography at all.** The two fields share a geometric name, not a mathematical problem. BSD studies rational points `E(ℚ)` over the infinite field of rational numbers ℚ and connects their Mordell–Weil rank to the analytic behavior of `L(E, s)` at `s = 1`. Elliptic-curve cryptography—including Bitcoin's `secp256k1` and modern TLS key exchange—operates exclusively over finite prime fields `𝔽_p` (sets of size roughly `2^256`). Its security rests on the Elliptic Curve Discrete Logarithm Problem (ECDLP): given a base point `G` and a public key `Q = kG` in a finite cyclic group, recovering the secret scalar `k` is computationally infeasible. Proving the weak BSD rank equality over ℚ produces no algorithm for solving discrete logarithms over `𝔽_p` and shaves zero bits off `secp256k1` security. Treating BSD as a Bitcoin threat is like worrying your bank password just broke because someone proved a new theorem about the distribution of prime numbers.

## Comparing Dec 13 (abc) and Dec 19 (BSD): The Bottleneck Has Moved

Set OpenAI's December 13 [abc conjecture preprint](/blog/abc-conjecture-openai-preprint-lean-check/) beside the December 19 BSD release and the shift jumps off the page. On abc, one of Sutherland's four challenges (`MinimalFourTermException`) failed two checks, and the verification page explicitly declined to vouch for statement fidelity. On BSD, all six challenges passed all 48 checks—including `EllipticRH.lean`, which Sutherland extracted himself—and the main theorem matched DeepMind's `FormalConjectures` benchmark word-for-word via `rfl`.[2][3]

For almost all of mathematical history, the hardest bottleneck after a dramatic proof announcement has been establishing bare truth: is the argument actually valid, or is there a hidden gap? Shinichi Mochizuki's IUT papers on the abc conjecture have sat in limbo for over a decade, with Peter Scholze and Jakob Stix pointing to a critical gap and the dispute remaining unresolved. When a theorem is formalized in Lean 4, rechecked from scratch across four independent kernels with only standard axioms, and shown definitionally equal to an external benchmark statement, the question "is this theorem true under standard classical mathematics?" moves onto extraordinarily firm ground—contingent only on the absence of a shared bug across all four kernels and the soundness of Mathlib's base definitions.

Yet the bottleneck has not vanished; it has migrated from **machine truth** to **human comprehension**.

At 2,266,284 lines of code, 19,775 modules, and 272,048 declarations inside proof terms, no single mathematician can read this artifact cover to cover like a 40-page Annals paper. Even after the kernels turn green, human mathematicians still face three irreplaceable jobs. First, checking whether the four human-readable PDF preprints faithfully describe the argument Lean actually verified, or whether the prose narrative diverges from the machine proof's real path. Second, distilling the genuinely new conceptual ideas and reusable lemmas buried inside 19,775 modules so humans can understand them, teach them, and adapt them to attack the strong BSD leading coefficient or neighboring conjectures. Third, clearing the Clay Mathematics Institute's formal rules: a Millennium Prize requires publication in a refereed mathematical venue of worldwide repute followed by two years of general acceptance by the mathematical community—a GitHub commit and green CI logs do not trigger a wire transfer.[4]

Million-line AI proofs are unlikely to remain a one-off curiosity. The next time a lab drops a massive Lean repository claiming a famous conjecture, four quick filters will keep your bearings straight:

1. **Check external statement alignment:** Does the Lean theorem match a standard community benchmark (such as Mathlib or `FormalConjectures`) definitionally with zero custom loopholes?
2. **Check zero-cache, multi-kernel verification:** Has an independent party compiled from source in a network-isolated environment and rechecked the exports across multiple independent kernels with a clean axiom list?
3. **Locate the exact scope boundary:** Did the proof close the full conjecture or a weaker/restricted variant, and which prose extensions actually made it into Lean?
4. **Separate machine truth from human digestion:** A 48/48 multi-kernel pass elevates a claim well beyond hype into serious mathematical fact, while conceptual extraction, peer review, and prize eligibility remain a multi-year human process.

Measured against those four filters, OpenAI's Family 386 clears an unusually high bar. The strong BSD leading coefficient over ℚ remains open and Clay Prize peer review has not started, yet for the weak BSD rank conjecture and finiteness of `Ш` over ℚ, this is by far the strongest machine certificate ever attached to a Millennium-scale problem.

## References

1. OpenAI, `openai/math` repository (Family 386: *The Birch and Swinnerton-Dyer rank conjecture and Tate–Shafarevich groups*, commit `25d68c071b48`, 2026-12-19): <https://github.com/openai/math>
2. Andrew Sutherland (MIT), OpenAI BSD Lean verification status & Proof Explorer (updated 2026-12-20 22:42 UTC): <https://math.mit.edu/~drew/openai-bsd/>
3. Google DeepMind, `formal-conjectures` (`FormalConjectures/Millennium/BSD.lean`, commit `6d4b1f31`, 2026-12-15): <https://github.com/google-deepmind/formal-conjectures>
4. Andrew Wiles, Clay Mathematics Institute Official Problem Description: *The Birch and Swinnerton-Dyer Conjecture*: <https://www.claymath.org/millennium/birch-and-swinnerton-dyer-conjecture/>
5. Sam Altman (`@sama`), X post (2026-12-20 01:23 UTC): <https://x.com/sama>
6. Hacker News, *The rank conjecture of Birch and Swinnerton-Dyer for elliptic curves over Q* (365 points, 286 comments): <https://news.ycombinator.com/item?id=50972208>
7. On-site: [The abc Conjecture and OpenAI's 82-Page Preprint: Lean Passed Independent Checks, Peer Review Still Ahead](/blog/abc-conjecture-openai-preprint-lean-check/)
8. On-site: [OpenAI's Math Retraction Week: What Does a Compiling Lean Proof Actually Prove?](/blog/ai-math-verification-lean-faithfulness/)
