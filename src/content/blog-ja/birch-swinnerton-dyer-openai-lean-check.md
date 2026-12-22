---
title: "BSD 予想と OpenAI の 226 万行 Lean 証明：独立検証 48 項目すべて通過、主要係数はなお門外"
description: "OpenAI が openai/math に Family 386 の 4 本のプレプリントと Lean 4 形式化を公開し、有理数体上の楕円曲線に対する弱 BSD ランク予想、Tate–Shafarevich 群の有限性、楕円曲線のリーマン予想の証明を主張した。MIT の Andrew Sutherland 氏は隔離環境で複数カーネルによる 6 課題・計 48 項目の独立検証を実行し全件通過を確認。弱 BSD と強 BSD の違い、48 項目が保証する範囲、ビットコイン暗号と無関係な理由、百万行級 AI 証明を読む判断軸を整理する。"
author: "Remy"
pubDate: 2026-12-22T16:35:00+08:00
lang: ja
tags:
  - openai
  - mathematics
  - formal-verification
  - research
---

**結論から言うと：** 2026 年 12 月 19 日、OpenAI は `openai/math` リポジトリに Family 386（*The Birch and Swinnerton-Dyer rank conjecture and Tate–Shafarevich groups*）を追加し、非公開の内部モデルが生成した 4 本のプレプリントと、19,775 モジュール・約 226.6 万行のコードにおよぶ Lean 4 形式化証明を公開した。[1][2] 主な主張は、有理数体 ℚ 上の楕円曲線に対する弱 BSD ランク予想、数体上のアーベル多様体に対する Tate–Shafarevich 群 Ш の有限性、楕円曲線のリーマン予想、そして正標数における因子の Tate 予想（および大域関数体上の完全版 BSD 公式）の証明である。[1][2] 翌 12 月 20 日、MIT の数学者 Andrew Sutherland 氏はネットワークを遮断した隔離 AWS インスタンス上でキャッシュなしにソースから再ビルドを行い、6 つの定理チャレンジ×各 8 項目、計 48 項目の独立チェックを実施した。結果は 48/48 すべて終了コード 0 で通過している。[2] さらに決定的なのは、主定理 `WeierstrassCurve.Affine.Rat.weakBSD` が Google DeepMind のベンチマーク `FormalConjectures` の記述と一字一句一致し、Lean 上で定義的等価（`rfl`）として受理された点だ。[2][3] 一方で門外に残る課題も明確である。ℚ 上の強 BSD における正確な主要係数公式は一般には未解決のままで、プレプリントに含まれる一部の一般化も Lean には入っていない。また、クレイ数学研究所が求める査読付き論文誌での発表と 2 年間のコミュニティ受容期間もまだ始まっていない。[1][2][4] 一言でまとめれば、ℚ 上の弱 BSD ランク予想は教科書準拠のステートメントに対して極めて強固なマルチカーネル機械証明書を得たが、精密公式と人間の数学的理解はこれからである。

1 週間前の 12 月 13 日に OpenAI が公開した[abc 予想のプレプリント](/ja/blog/abc-conjecture-openai-preprint-lean-check/)と比べると、今回の Family 386 は機械検証の完成度が一段引き上がった。こうした発表を冷静に見極めるには、以下の 5 層に分けて確認すると見通しがよい。

| 層 | 確認すべき問い | 12 月 13 日 abc プレプリント | 12 月 19 日 BSD Family 386 |
| --- | --- | --- | --- |
| ステートメント忠実度 | Lean 内の定理は数学界で合意された予想そのものか | 古典的主張は短く教科書と一致するが、検証者は等価性を別途保証せず | `weakBSD` が DeepMind `FormalConjectures` と一字一句一致。展開後は Mathlib 標準概念のみで `rfl` 通過[2][3] |
| 機械証明書 | 隔離・キャッシュなしの環境で複数の独立カーネルが全通過するか | 4 課題中 3 課題が全通過、`MinimalFourTermException` は 2 項目失敗 | 6 課題 × 8 項目 = 48/48 全通過。使用公理は `propext`、`Classical.choice`、`Quot.sound` に厳格限定[2] |
| 論文と Lean の境界 | プレプリントの主張はすべて Lean に形式化されているか | 82 頁 PDF と Lean の対応関係は公開検証なし | 主定理群は形式化済み。高次対称べき RH、任意次元の Tate 予想、強 BSD 主要係数は Lean 外[1][2] |
| 人間の理解とミレニアム要件 | 専門家が理解し、クレイ賞 100 万ドルの条件を満たしたか | 査読は未着手 | 査読は未着手。226 万行からの概念抽出と査読誌掲載後 2 年の検証期間が必要[2][4] |
| 暗号・実社会への影響 | ビットコインや TLS の楕円曲線暗号は破られるか | 暗号とは無関係 | ビットコイン ECDSA/secp256k1 とは完全無関係（後者は有限体 `𝔽_p` 上の離散対数問題に依拠） |

## BSD 予想は何を問うているか：弱版は通過、強版の主要係数はなお門外

OpenAI が今回何を証明し、何を残したのかを正確に押さえるには、楕円曲線の「代数的ランク」と「解析的ランク」を切り分ける必要がある。

有理数体 ℚ 上で定義された楕円曲線 `E` は、典型的には 3 次方程式 `y² = x³ + ax + b`（`a`, `b` は有理数で右辺に重根なし）で書かれる。具体的な例として `y² = x³ − 2` を取ってみよう。`5² = 25 = 3³ − 2` なので、有理点 `P = (3, 5)` がすぐ見つかる。楕円曲線が特別なのは、有理点の集合 `E(ℚ)` に接線や割線を使った幾何学的な加法が定義でき、アーベル群をなす点だ。`P = (3, 5)` で曲線に接線を引き、第 3 の交点を x 軸で折り返すと、新しい有理点 `2P = (129/100, −383/1000)` が現れる。実際に方程式へ代入すると両辺ともちょうど `146,689 / 1,000,000` になる。この加法を繰り返せば、`y² = x³ − 2` 上には無限個の有理点が生まれる。

20 世紀初頭の Mordell–Weil の定理は、ℚ 上の楕円曲線にどれだけ多くの有理点があっても、群 `E(ℚ)` は常に有限生成であり、必ず `E(ℚ) ≅ E(ℚ)_tors ⊕ ℤ^r` の形に分解されることを保証する。[4] 前半の `E(ℚ)_tors` は有限位数のねじれ部分群（何度も足すと原点に戻る点）、後半の `ℤ^r` は互いに独立な無限位数の生成元が `r` 個あることを表す。この非負整数 `r` が**代数的ランク（rank）**である。`r = 0` なら有理点は有限個、`r ≥ 1` なら無限個あり、`r` が大きいほど独立な有理点の方向が増える。しかし与えられた方程式から `r` を求めることは、整数論で最も難しい問題の一つであり続けてきた。

もう一つのまったく異なる入り口が複素解析にある。方程式 `y² = x³ + ax + b` を素数 `p` を法とする有限体 `𝔽_p` 上で考え、解の個数 `#E(𝔽_p)` を数える。あらゆる素数 `p` にわたる局所的な点の個数をオイラー積にまとめ上げると、曲線に付随する Hasse–Weil の L 関数 `L(E, s)` が定義される。[4] この無限積はもともと `Re(s) > 3/2` の領域でしか収束しないが、Wiles、Taylor–Wiles、そして Breuil–Conrad–Diamond–Taylor によって 1995〜2001 年に確立されたモジュラー性定理のおかげで、ℚ 上のすべての楕円曲線はモジュラー形式に対応し、`L(E, s)` は複素平面 ℂ 全体へ解析接続され、中心点 `s = 1` でも完全に定義される。[4]

1960 年代初頭、ケンブリッジの Bryan Birch と Peter Swinnerton-Dyer は初期の計算機 EDSAC で膨大な数値実験を行い、驚くべき法則を見出した。有理点が多い曲線ほど局所解 `#E(𝔽_p)` も多くなり、`L(E, s)` が `s = 1` でゼロへ近づく位数 `ord_{s=1} L(E, s)`（**解析的ランク**）が、代数的ランク `r` とことごとく一致するように見えたのである。[4] 両者を等号で結んだものが**弱 BSD 予想（BSD ランク予想）**だ。

> `rank E(ℚ) = ord_{s=1} L(E, s)`

左辺はディオファントス方程式の有理点の大域的な代数構造であり、右辺は複素関数の一点 `s = 1` における零点の位数である。注目すべきは、Andrew Wiles 氏がクレイ数学研究所のために執筆した賞金 100 万ドルのミレニアム懸賞問題公式記述が、まさにこのランク等式を本題として定式化し、より精密な主要係数公式を Remark 1（注記 1）に置いている点だ。[4]

では、その注記にある**強 BSD 予想（精密版 BSD 公式）**は何を付け加えるのか。強 BSD は零点の位数が `r` であることにとどまらず、`s = 1` でのテイラー展開の最初の非ゼロ係数 `L^(r)(E, 1) / r!` の厳密な値を、実周期、レギュレーター、各素数での玉河数、有理ねじれ部分群の位数、そして謎めいた Tate–Shafarevich 群の位数 `#Ш(E/ℚ)` という 5 つの算術的不変量で表す公式を予言する。[4] そもそもこの公式が意味を持つためには、分子に現れる `Ш(E/ℚ)` が有限群であることを先に証明しなければならない。

OpenAI の 12 月 19 日の主論文は、この境界線を極めて率直に記している。ℚ 上の弱 BSD ランク等式 `rank E(ℚ) = ord_{s=1} L(E, s)` と、数体上のすべてのアーベル多様体に対する `Ш` の有限性は証明した一方で、**ℚ 上の一般的な場合における主要テイラー係数は未決定のまま残している**と明言しているのである。[1]（論文では、2026 年 10 月 7 日付の OpenAI による低 Selmer 余ランクに関する先行論文が余ランク 0 および 1 の場合に完全公式を与える旨のみ言及されている。[1]）要するに Family 386 は、クレイ問題の主題であるランク等式と `Ш` の有限性を Lean に収めたが、強 BSD の正確な主要係数はなお門外にある。

<svg viewBox="0 0 640 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="弱 BSD、関数体 BSD、および Lean 外に残る未解決・未形式化範囲の対比図" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit">
  <rect x="10" y="10" width="620" height="290" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
  <text x="320" y="36" text-anchor="middle" font-size="13.5" font-weight="700" fill="currentColor">Family 386 の到達範囲：Lean 検証済み領域と門外に残る課題</text>

  <rect x="26" y="54" width="186" height="228" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/>
  <text x="119" y="76" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">有理数体 ℚ：Lean 検証済</text>
  <text x="119" y="94" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.72">独立チェック 48/48 通過</text>
  <line x1="40" y1="104" x2="198" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="38" y="124" font-size="10.8" fill="currentColor">• 弱 BSD ランク予想</text>
  <text x="46" y="140" font-size="9.8" fill="currentColor" fill-opacity="0.78">rank E(ℚ) = ord L(E, 1)</text>
  <text x="38" y="164" font-size="10.8" fill="currentColor">• Ш 群の有限性</text>
  <text x="46" y="180" font-size="9.8" fill="currentColor" fill-opacity="0.78">楕円曲線・数体上アーベル多様体</text>
  <text x="38" y="204" font-size="10.8" fill="currentColor">• 楕円曲線のリーマン予想</text>
  <text x="46" y="220" font-size="9.8" fill="currentColor" fill-opacity="0.78">完備 L 関数の零点は実部 1</text>
  <text x="38" y="244" font-size="10.8" fill="currentColor">• p-主 Selmer 余ランク</text>
  <text x="46" y="260" font-size="9.8" fill="currentColor" fill-opacity="0.78">全素数 p で MW ランクと一致</text>

  <rect x="227" y="54" width="186" height="228" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/>
  <text x="320" y="76" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">大域関数体：Lean 検証済</text>
  <text x="320" y="94" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.72">正標数では完全公式まで到達</text>
  <line x1="241" y1="104" x2="399" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="239" y="124" font-size="10.8" fill="currentColor">• 完全版 BSD 公式</text>
  <text x="247" y="140" font-size="9.8" fill="currentColor" fill-opacity="0.78">標数 p の p-主部も包含</text>
  <text x="239" y="164" font-size="10.8" fill="currentColor">• アーベル多様体 Ш 有限</text>
  <text x="247" y="180" font-size="9.8" fill="currentColor" fill-opacity="0.78">大域関数体上の全対象をカバー</text>
  <text x="239" y="204" font-size="10.8" fill="currentColor">• 曲面因子の Tate 予想</text>
  <text x="247" y="220" font-size="9.8" fill="currentColor" fill-opacity="0.78">有限体上・次元 ≤ 2 の滑射影</text>
  <text x="247" y="236" font-size="9.8" fill="currentColor" fill-opacity="0.78">ℚ_ℓ および ℤ_ℓ 係数とも形式化</text>

  <rect x="428" y="54" width="186" height="228" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="521" y="76" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">未形式化 / 依然として未解決</text>
  <text x="521" y="94" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.72">紙面の拡張と強 BSD の残課題</text>
  <line x1="442" y1="104" x2="600" y2="104" stroke="currentColor" stroke-opacity="0.18"/>
  <text x="440" y="124" font-size="10.8" fill="currentColor">• ℚ 上の強 BSD 主要係数</text>
  <text x="448" y="140" font-size="9.8" fill="currentColor" fill-opacity="0.78">論文中でも一般には未決定</text>
  <text x="440" y="164" font-size="10.8" fill="currentColor">• 高次対称べき RH</text>
  <text x="448" y="180" font-size="9.8" fill="currentColor" fill-opacity="0.78">プレプリントのみで Lean 未収録</text>
  <text x="440" y="204" font-size="10.8" fill="currentColor">• 任意次元の Tate 予想</text>
  <text x="448" y="220" font-size="9.8" fill="currentColor" fill-opacity="0.78">正標数有限生成体の拡張は紙面のみ</text>
  <text x="440" y="244" font-size="10.8" fill="currentColor">• 人間による査読</text>
  <text x="448" y="260" font-size="9.8" fill="currentColor" fill-opacity="0.78">およびクレイ賞の 2 年間検証</text>
</svg>

*Family 386 の証明境界：有理数体 ℚ の弱 BSD・Ш 有限性と大域関数体の完全版 BSD は Lean で検証済みだが、ℚ 上の強 BSD 主要係数と 2 つの紙面拡張は今回の Lean 範囲外にある。出典：[1][2]。*

## Family 386 の 4 本のプレプリント：何が Lean に入り、何が紙面に残ったか

OpenAI は `openai/math` リポジトリの位置づけを率直に示している。ここに置かれているのは査読向けに磨き上げられた学術論文ではなく、非公開の内部モデルが生成した生の研究データと証明アーティファクトである。[1] 12 月 19 日に追加された Family 386（検証対象コミット `25d68c071b48`）は互いに連動する 4 本のプレプリントで構成されており、機械が保証した部分と紙面にとどまる部分を切り分けて読む必要がある。[1][2]

1 本目は主論文《*On the Birch and Swinnerton-Dyer Conjecture for elliptic curves over ℚ*》だ。主要係数を一挙に計算するのではなく、対称べきのリーマン予想と `Ш` 有限性に関する姉妹論文の結果を土台に、代数的ランクと解析的ランクの間の二つの不等式を別個に証明して挟み撃ちにし、`rank E(ℚ) = ord_{s=1} L(E, s)` を導いている。[1] この主軸はまるごと Lean に形式化された。

2 本目は《*Finiteness of Tate–Shafarevich groups of abelian varieties over number fields*》で、`Ш` の有限性を有理数体上の楕円曲線から任意の数体上のすべてのアーベル多様体へ拡張する。対応する Lean コードでは `Ш` の有限性に加え、すべての素数 `p` について `p`-主 Selmer 群の余ランクが Mordell–Weil ランクに等しいことも形式化されている。[1][2]

3 本目は《*The Riemann hypothesis for elliptic curves over ℚ and their symmetric powers*》である。ここで一つ重要な境界線が引かれる。弱 BSD の議論に組み込まれる形で、楕円曲線そのもののリーマン予想——完備 L 関数のすべての零点の実部が `1` であるという主張——は Lean で形式化されている。しかし、論文で展開されている高次対称べき（higher symmetric powers）への拡張は Lean には入っていない。[1][2]

4 本目は《*The Tate conjecture for divisors in positive characteristic*》だ。正標数の世界では、因子の Tate 予想から大域関数体上のすべてのアーベル多様体に対する**完全版 BSD 公式**と `Ш` の有限性（難所として知られる標数 `p` での `p`-主部を含む）を導いている。[1][2] ただしここにも境界がある。Lean が形式化したのは有限体上の次元 2 以下の滑らかな射影スキームにおける因子の Tate 予想（`ℚ_ℓ` および `ℤ_ℓ` 係数）とそこから導かれる関数体 BSD までであり、正標数の有限生成体上における任意次元への拡張はプレプリントの文章にとどまっている。[2]

4 本を並べて見ると、OpenAI の戦略は極めて実務的だ。算術幾何の証明チェーンの中で最も硬く、最も懐疑的な目で見られやすい中核定理群をまず Lean で完全に固め、より広い紙面上の拡張や ℚ 上の主要係数は無理に混ぜず次の課題として切り分けている。

## Andrew Sutherland 氏による 48 項目独立検証：隔離環境、複数カーネル、忠実度監査

GitHub にプレプリントを上げただけでは数学界は動かない。今回の発表を一気に歴史的な議論へと押し上げたのは、MIT の Andrew Sutherland 氏が Claude Code とともに構築し、2026 年 12 月 20 日 22:42 UTC に更新した独立検証レポートだった。[2] 検証対象は `openai/math` のコミット `25d68c071b48` に厳密に固定されている。[2]

[![Andrew Sutherland 氏による OpenAI BSD Lean 検証ページのスクリーンショット](/assets/birch-swinnerton-dyer-openai-lean-check/sutherland-bsd-checks.png)](https://math.mit.edu/~drew/openai-bsd/)

*MIT の Andrew Sutherland 氏が公開した検証ステータス表：6 つの定理チャレンジ×各 8 項目、計 48 項目がすべて終了コード 0 で通過し、コード規模統計と Proof Explorer へのリンクも添えられている。[2]*

この監査が並外れた説得力を持つ理由は、隔離再ビルド、複数カーネルによる交差検証、そしてステートメント忠実度監査という三つの防壁にある。

第一の防壁は**ゼロトラストの隔離環境でのフルビルド**だ。ネットワークに繋がったマシンで事前コンパイル済みキャッシュ（`.olean`）を使って `lake build` を走らせるだけでは、汚染されたキャッシュやビルドスクリプトの細工を排除できない。Sutherland 氏は独立した AWS インスタンス上で、チャレンジファイル、設定、Lean ツールチェーン、Mathlib のソースコード、および `lean4export` だけを取得した後、**ネットワークを遮断してパスワードなし `sudo` も剥奪**し、キャッシュなしで Mathlib と OpenAI の全証明モジュールをソースから完全にコンパイルした。[2] 環境は Lean v4.34.1 と Mathlib タグ `v4.34.1`（コミット `d13f23b7`）に固定され、公理集合は Lean 標準の 3 公理（`propext`、`Classical.choice`、`Quot.sound`）のみに厳しく制限されている。[2]

第二の防壁は**6 チャレンジ × 8 チェック = 48/48 全通過**である。リポジトリ付属の 5 課題に加え、Sutherland 氏自身が BSD 証明の中から 6 つ目の課題 `EllipticRH.lean` を抽出して楕円曲線のリーマン予想を独立に検証した。6 課題はいずれも 12 月 20 日（UTC）に通過している。

1. `ShaFiniteness.lean`（`WeierstrassCurve.Affine.Rat.finite_tateShafarevich`）—— 04:00 UTC 通過
2. `TateDivisorsSurface.lean`（`tate_divisors_surface` および `tate_divisors_surface_integral`）—— 04:08 UTC 通過
3. `ShaAV.lean`（`SAV.AbVar.finite_tateShafarevich`）—— 04:21 UTC 通過
4. `BSD.lean`（`WeierstrassCurve.Affine.Rat.weakBSD`）—— 04:24 UTC 通過
5. `FunctionFieldBSD.lean`（`OAI.ArithmeticGeometry.FunctionField.Comparator.birch_swinnerton_dyer`）—— 04:57 UTC 通過
6. `EllipticRH.lean`（Sutherland 氏による抽出課題、定理 `OAI.NumberTheory.EllipticRank.arithmetic`）—— 06:30 UTC 通過[2]

さらに各課題が 8 つの関門をくぐり抜ける。まず `lean4export` による `challenge export`、続いて `comparator`（Lean v4.36.0）、`con-leche --compare`（Lean v4.37.0-rc2）、`con-ron --compare`（Lean v4.37.0-rc2）の 3 つの比較器で解が課題の宣言を満たしていることを確認し、最後に 4 つの独立カーネル——`Lean paranoid`、`nanoda`、`con-leche`、`con-ron`（Lean v4.36.0）——がエクスポートされた解のすべての宣言を一つずつ型検査し直した。[2] たとえ Lean の標準カーネルに未知のバグが潜んでいたとしても、独立して実装された 4 つのチェッカーを同時にすり抜ける可能性は極めて低い。しかも `ndjson` 形式のエクスポートファイルが公開されているため、第三者は 19,775 モジュールを最初からビルドし直さなくても独立カーネルで検証を再現できる。[2]

第三の防壁こそ最も重要であり、AI による形式化証明で常に疑われてきた**ステートメント忠実度**の検証だ。[OpenAI の数学撤回週に関する考察（英語版）](/blog/ai-math-verification-lean-faithfulness/)でも触れたように、定理の定義自体がこっそり弱められていれば、カーネルが緑になっても意味がない。今回 Sutherland 氏は `WeierstrassCurve.Affine.Rat.weakBSD` を、Google DeepMind の `FormalConjectures/Millennium/BSD.lean`（2026 年 12 月 15 日コミット `6d4b1f31`）および `FormalConjectures/Wikipedia/HasseWeil.lean` と直接突き合わせた。まったく同じ Lean v4.34.1 と Mathlib `d13f23b7` の上で、**記述は一字一句一致した**のである。[2][3] ラッパー定義を展開すると残るのは `WeierstrassCurve.LSeries`、`Meromorphic`、`meromorphicOrderAt`、`Module.finrank`、`WeierstrassCurve.Affine.Point` といった Mathlib の標準概念だけであり、Lean は最も厳格な定義的等価（`rfl`）で一致を受理した。[2] 少なくとも弱 BSD の主定理に関して、「都合よく問題を書き換えたのではないか」という疑念は完全に封じられた。

コードベースの規模も桁違いだ。4 つの検証閉包は基盤モジュールを共有しているため重複があるが、統合後の規模は **19,775 モジュール、有効コード 2,266,284 行（総行数 2,937,788 行）**に達し、**334,478 件の宣言**（うち **272,048 件**が証明項に出現）を含む。[2] この巨大な証明構造を人間が辿れるようにするため、Sutherland 氏はズーム可能な Proof Explorer も公開している（検証の一部ではなく閲覧補助ツールと明記されており、検証済みエクスポートに対する 4 つの自動整合性テスト T1〜T4 をすべて通過している）。[2]

<svg viewBox="0 0 640 318" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Family 386 の 4 つの検証閉包と統合規模におけるコード行数・モジュール数" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit">
  <rect x="10" y="10" width="620" height="298" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
  <text x="320" y="36" text-anchor="middle" font-size="13.5" font-weight="700" fill="currentColor">Family 386 の証明規模と 6×8 検証マトリクス（有効コード行数 / モジュール数）</text>

  <text x="26" y="68" font-size="11.2" font-weight="600" fill="currentColor">重複除去後の合計（6 課題・48/48 全通過）</text>
  <rect x="26" y="76" width="420" height="18" rx="4" fill="currentColor" fill-opacity="0.78"/>
  <text x="454" y="89" font-size="10.8" font-weight="600" fill="currentColor">2,266,284 行 · 19,775 個</text>

  <text x="26" y="116" font-size="10.8" fill="currentColor">BSD.WeakBSD（BSD、EllipticRH）</text>
  <rect x="26" y="124" width="301" height="16" rx="4" fill="currentColor" fill-opacity="0.48"/>
  <text x="335" y="136" font-size="10.2" fill="currentColor">1,623,746 行 · 14,694 個（総 2,088,968 行）</text>

  <text x="26" y="160" font-size="10.8" fill="currentColor">FunctionFieldBSD.Comparator（関数体 BSD、曲面 Tate）</text>
  <rect x="26" y="168" width="103" height="16" rx="4" fill="currentColor" fill-opacity="0.40"/>
  <text x="137" y="180" font-size="10.2" fill="currentColor">558,412 行 · 3,585 個（総 736,815 行）</text>

  <text x="26" y="204" font-size="10.8" fill="currentColor">ShaAV.Comparator（数体アーベル多様体 Ш 有限）</text>
  <rect x="26" y="212" width="98" height="16" rx="4" fill="currentColor" fill-opacity="0.34"/>
  <text x="132" y="224" font-size="10.2" fill="currentColor">531,495 行 · 5,493 個（総 694,620 行）</text>

  <text x="26" y="248" font-size="10.8" fill="currentColor">ShaFiniteness.Comparator（楕円曲線 Ш 有限）</text>
  <rect x="26" y="256" width="90" height="16" rx="4" fill="currentColor" fill-opacity="0.28"/>
  <text x="124" y="268" font-size="10.2" fill="currentColor">485,093 行 · 4,946 個（総 632,242 行）</text>

  <line x1="26" y1="284" x2="614" y2="284" stroke="currentColor" stroke-opacity="0.16"/>
  <text x="320" y="299" text-anchor="middle" font-size="9.8" fill="currentColor" fill-opacity="0.78">総計 2,937,788 行 · 334,478 宣言（272,048 件が証明項内）· 各課題とも比較/出力 4 種 + 独立カーネル 4 種で検証</text>
</svg>

*4 つの検証閉包と重複統合後のモジュール数・コード行数。すべての数値は Andrew Sutherland 氏の検証レポートによる。[2]*

## X から Hacker News までの反響、そしてビットコインが一切揺らがない理由

12 月 20 日 01:23 UTC、Sam Altman 氏（`@sama`）が X で論文タイトル「The rank conjecture of Birch and Swinnerton-Dyer for elliptic curves over Q」とリンクだけの短い投稿を行うと、たちまち約 1.9 万件のいいねを集め、BSD 予想の検索数が世界的に急上昇した。[5] 続いて Hacker News のトップページにも浮上し、記録時点で 365 ポイント・286 コメントが集まっている。[6]

[![OpenAI の弱 BSD 予想論文に関する Hacker News の議論スクリーンショット](/assets/birch-swinnerton-dyer-openai-lean-check/hn-bsd-discussion.png)](https://news.ycombinator.com/item?id=50972208)

*Hacker News のスレッド（365 ポイント、286 コメント）：数学の噛み砕いた解説を求める声と、AI による形式証明の加速と人間の理解のギャップを巡る議論に二分された。[6]*

Hacker News のコメント欄を読むと、関心は大きく二つに分かれている。一方はエンジニア層の読者による「そもそも楕円曲線上の有理点の足し算やランクとは何か、なぜ L 関数の零点の位数が有理点と関係するのか」という直感的な解説を求める声。もう一方は形式検証の実務家や懐疑派による議論で、1 週間前の abc 予想では 1 課題が落ちていたのに、わずか 7 日後には数倍の規模で DeepMind 公式ベンチマークと一字一句一致する 226 万行の証明が 48/48 全通過したスピード感と、人間の読解速度との乖離をどう受け止めるかが焦点になっていた。[6]

一方、X の暗号資産界隈ではまったく見当違いのパニックが広がった。BSD 予想とビットコインの署名方式 ECDSA（曲線 `secp256k1`）のどちらにも「楕円曲線」という言葉が入っているため、「BSD が解かれたらビットコインの秘密鍵が破られるのでは」という投稿が相次いだのである。

答えは明快だ。**ビットコインや TLS の楕円曲線暗号には一切影響しない。** 両者は同じ幾何学的対象の名前を共有しているだけで、舞台となる数体も解くべき問題も別世界である。BSD 予想が扱うのは無限体である**有理数体 ℚ** 上の有理点群 `E(ℚ)` のランクと L 関数の解析的性質であるのに対し、ビットコインの `secp256k1` や TLS 鍵交換が動くのは**有限素体 `𝔽_p`**（要素数おおむね `2^256` の有限集合）の上だ。暗号の安全性は楕円曲線離散対数問題（ECDLP）——有限群の中で基準点 `G` と公開鍵 `Q = kG` から秘密鍵 `k` を逆算する計算困難性——に依拠している。ℚ 上の弱 BSD ランク等式が証明されても、有限体上の離散対数を解くアルゴリズムは生まれず、`secp256k1` の安全強度が 1 ビットたりとも下がるわけではない。素数分布の新定理が出たからといって銀行の暗証番号が今すぐ破られると慌てるのと変わらない早合点である。

## 12 月 13 日の abc 予想との対比：226 万行の先でボトルネックが移った

12 月 13 日の[abc 予想プレプリント](/ja/blog/abc-conjecture-openai-preprint-lean-check/)と 12 月 19 日の BSD Family 386 を並べると、変化の輪郭がくっきり浮かぶ。abc 予想のときは 4 課題のうち `MinimalFourTermException` が 2 つのチェックで落ち、検証ページもステートメント忠実度の保証は対象外と明記していた。それが BSD では 6 課題 48/48 全通過となり、検証者が自ら抽出した `EllipticRH.lean` まで通り、主定理は DeepMind の `FormalConjectures` と `rfl` で完全に一致した。[2][3]

数学史のほとんどの時間において、大予想の証明が発表された後の最大の壁は「本当に正しいのか、どこかに致命的な飛躍がないか」を確かめることだった。望月新一氏の abc 予想に関する IUT 論文は 10 年以上も論争が続き、Scholze 氏と Stix 氏が指摘したギャップをめぐる対立は今も解消していない。対照的に、Lean 4 で形式化され、標準公理のみで 4 つの独立カーネルを全通過し、外部ベンチマークと定義的等価であることが確認された定理については、「古典数学の公理のもとで定理が真であるか」という問いは極めて高い確度で機械的に担保される（残る前提は 4 カーネルすべてに共通する欠陥がないことと Mathlib 基盤定義の妥当性のみである）。

それでもボトルネックは消えていない。**「機械的な真偽」**から**「人間の理解」**へと場所を移しただけだ。

226.6 万行の Lean コード、19,775 モジュール、証明項に含まれる 27 万件超の宣言は、ひとりの数学者が頭から通読できるスケールをはるかに超えている。カーネルがすべて緑に光った後でも、人間の数学者には機械に代われない三つの仕事が残る。第一に、人間向けに書かれた 4 本の PDF プレプリントが本当に Lean 内部の実際の証明経路を忠実に語っているのかを照合すること。第二に、19,775 モジュールの中に埋もれた本質的なアイデアや再利用可能な補題を抽出し、人間が理解し、次世代に教え、強 BSD の主要係数や別の予想へ応用できる数学的道具へと昇華させること。第三に、クレイ数学研究所の正式な規定をくぐり抜けることだ。ミレニアム懸賞問題では国際的に権威ある査読付き専門誌への掲載と、その後 2 年間の数学界による広範な受容が必須であり、リポジトリのコミットと緑の検証ログだけで賞金が出るわけではない。[4]

今後、この規模の AI 形式化証明は珍しくなくなっていくはずだ。次に「ある研究所が百万行の Lean 証明で難問を解いた」というニュースに出会ったときは、次の 4 つのフィルターを通しておけば振り回されずに済む。

1. **外部ベンチマークとのステートメント一致を見る：** Mathlib や `FormalConjectures` といった標準基準と定義的等価で一致しているか、それとも独自定義で条件を緩めていないか。
2. **隔離・キャッシュなし・複数カーネルの検証があるか：** 第三者がネットワーク遮断環境でソースから再ビルドし、複数の独立型チェッカーで公理集合まで監査しているか。
3. **証明の境界線がどこに引かれているか：** 予想全体なのか、弱版・限定版・関数体版なのか。論文の主張のうちどこまでが Lean に入っているのか。
4. **「定理の真偽」と「人間の理解」を分けて数える：** 48/48 のマルチカーネル通過は単なる誇張宣伝から本格的な数学的事実へ格上げする十分な根拠になるが、概念の吸収と査読、賞の認定は年単位の人間の営みとしてこれから始まる。

この 4 つの物差しで測ったとき、OpenAI の BSD Family 386 は異例なほど手堅い実績を示した。有理数体上の強 BSD 主要係数はなお未解決でありクレイ賞の査読も始まっていないが、弱 BSD ランク予想と `Ш` 有限性については、ミレニアム級の難問に付された史上最も強固な機械証明書がここに届いたと言ってよい。

## 参考資料

1. OpenAI、`openai/math` リポジトリ（Family 386: *The Birch and Swinnerton-Dyer rank conjecture and Tate–Shafarevich groups*、コミット `25d68c071b48`、2026-12-19）：<https://github.com/openai/math>
2. Andrew Sutherland（MIT）、OpenAI BSD Lean verification status & Proof Explorer（2026-12-20 22:42 UTC 更新）：<https://math.mit.edu/~drew/openai-bsd/>
3. Google DeepMind、`formal-conjectures`（`FormalConjectures/Millennium/BSD.lean`、コミット `6d4b1f31`、2026-12-15）：<https://github.com/google-deepmind/formal-conjectures>
4. Andrew Wiles、Clay Mathematics Institute Official Problem Description: *The Birch and Swinnerton-Dyer Conjecture*：<https://www.claymath.org/millennium/birch-and-swinnerton-dyer-conjecture/>
5. Sam Altman（`@sama`）、X 投稿（2026-12-20 01:23 UTC）：<https://x.com/sama>
6. Hacker News、『The rank conjecture of Birch and Swinnerton-Dyer for elliptic curves over Q』（365 points、286 comments）：<https://news.ycombinator.com/item?id=50972208>
7. サイト内：[abc 予想と OpenAI の 82 頁プレプリント：Lean は独立検証を通過、査読はこれから](/ja/blog/abc-conjecture-openai-preprint-lean-check/)
8. サイト内（英語）：[OpenAI's Math Retraction Week: What Does a Compiling Lean Proof Actually Prove?](/blog/ai-math-verification-lean-faithfulness/)
