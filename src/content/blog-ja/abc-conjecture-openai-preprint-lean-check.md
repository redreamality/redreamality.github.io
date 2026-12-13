---
title: "abc 予想と OpenAI の 82 ページのプレプリント：Lean は独立検証を通過、査読はこれから"
description: "OpenAI は openai/math リポジトリに 82 ページのプレプリント The abc conjecture を公開し、abc 予想の証明と明示的な上界を主張している。rad(abc) と質の具体的な数値から出発し、abc 予想の帰結、望月氏とショルツェ・スティックスの論争、プレプリントの主張と方法、AI の関与の度合いと Levent Alpöge の発表との関係、Sutherland の Lean 検証が何を示し何を示さないかを整理し、「証明」の信頼度を層ごとに見分けるチェックリストを示す。"
author: "Remy"
pubDate: 2026-12-13T10:35:00+08:00
lang: ja
tags:
  - openai
  - mathematics
  - formal-verification
  - research
---

**結論から:** OpenAI は `openai/math` リポジトリに 82 ページのプレプリント『The abc conjecture』を置いた。abc 予想の証明（整数に対する明示的な上界つき）を主張し、非公開の内部モデルが生成したと述べている。[1][2] 12 月 13 日午前の時点で手元にあるのは機械的な証明書である。12 月 12 日に MIT の Andrew Sutherland がリポジトリの abc 関連の Lean 形式化を独立に検証し、古典的 abc と明示的 abc の二つのチャレンジはすべての検査を通った。[6] 欠けているのは人間の合意だ。査読はなく、82 ページの議論そのものについて数学者による公の評価もまだ出ていない。Sutherland 自身も、検査したのは機械証明書であり、陳述が論文の言うものと一致するかは判断していないと書いている。[6] したがって今いちばん正確な言い方は「第三者の Lean 検証を通ったが、人間の専門家がまだ読み終えていない証明の主張」であって、解決済みでも、単なる自己申告でもない。

この種のニュースは、層ごとに見ると整理しやすい。下の表がその対照で、本文では abc のプレプリントについて順に埋めていく。

| 層 | 問うべきこと | abc プレプリントの現状 |
| --- | --- | --- |
| 陳述 | Lean の定理は、みんなが言う予想そのものか | 古典的な陳述は十数行で教科書の書き方と一致する。DeepMind の formal-conjectures にも Lean の陳述がある[12][13] |
| 機械証明書 | 証明はコンパイルできるか。使う公理は何か。複数の検査器は一致するか | Sutherland の再検証：古典的、明示的、sharp higher abc の三つは全通過。四つ目の MinimalFourTermException は二つの検査で失敗[6] |
| 論文と形式化の対応 | 82 ページの PDF は Lean が証明しているものを論じているか | 公開された独立の突き合わせはない |
| 独立した情報源 | 互いに無関係な第二の証明はあるか | まだない。Alpöge 側が公開したのは陳述だけの Lean 41 ファイルのみ[8][9] |
| 人間の理解と査読 | 専門家は理解したか。論文誌は受理したか | 始まっていない、少なくとも公の記録はない |

## abc 予想は何を言っているか

まず具体例から。1 + 8 = 9 で、三つの数は互いに素である。掛け合わせると 72 になり、これを割る相異なる素数だけを残すと 2 と 3、それぞれ一回ずつ数えて積は 6。この 6 が abc の根基（radical）で、`rad(abc)` と書く。各素因数を、指数がいくつであっても一回だけ数える。[14] ここでは c = 9 が `rad(abc)` = 6 より大きく、ささやかな「例外」になっている。

次に 3 + 125 = 128、つまり 3 と 5 の三乗の和が 2 の七乗になる例。根基は 2 × 3 × 5 = 30 で、c = 128 はそれよりずっと大きい。c の対数を `rad(abc)` の対数で割ったものがその三つ組の質（quality）で、3 + 125 = 128 では約 1.43 になる。[14] 知られている最高の質の三つ組は Eric Reyssat による 2 + 3¹⁰·109 = 23⁵、すなわち 2 + 6,436,341 = 6,436,343 で、`rad(abc)` はわずか 15,042、質は約 1.63 である。[14]

<figure class="not-prose my-6"><svg viewBox="0 0 640 262" role="img" aria-label="図：三つの三つ組の質" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="24" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">三つの三つ組の質（log c / log rad(abc)）</text><text x="10" y="64" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1 + 8 = 9</text><text x="10" y="82" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">rad = 6</text><rect x="230" y="52" width="232.94" height="30" rx="3" fill="#3b82f6" fill-opacity="0.8"/><text x="470.94" y="73" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.23</text><text x="10" y="118" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">3 + 125 = 128</text><text x="10" y="136" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">rad = 30</text><rect x="230" y="106" width="271.13" height="30" rx="3" fill="#3b82f6" fill-opacity="0.8"/><text x="509.13" y="127" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.43</text><text x="10" y="172" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2 + 3¹⁰·109 = 23⁵</text><text x="10" y="190" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">rad = 15,042</text><rect x="230" y="160" width="309.7" height="30" rx="3" fill="#3b82f6" fill-opacity="0.8"/><text x="547.7" y="181" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1.63</text><line x1="420" y1="40" x2="420" y2="210" stroke="currentColor" stroke-opacity="0.7" stroke-width="1.5" stroke-dasharray="5 4"/><text x="420" y="226" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">質 = 1</text><text x="10" y="248" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">予想：質が 1 + ε を超える三つ組は有限個しかない</text></svg></figure>

*三つの三つ組の質。高いほど c が `rad(abc)` を大きく超えている。予想は、質が 1 + ε を超える三つ組は有限個しかないと言う。データは [14]。1 + 8 = 9 と 3 + 125 = 128 の質は定義から本稿で計算した*

abc 予想（1985 年前後に Masser と Oesterlé が提起）は、こうした例外に上限を設ける。任意の ε > 0 に対し、`c > rad(abc)^(1+ε)` を満たす互いに素な三つ組は有限個しかない。[1] 「定数版」で言えば、ε だけに依存する定数 Kε が存在して、互いに素な a + b = c すべてで `c ≤ Kε · rad(abc)^(1+ε)` が成り立つ。質が 1 を超える三つ組は無限にあるが、予想は、質が 1.0001 を超えるものでさえ有限個しか残らないと予言する。[14]

指数 1 + ε の 1 はこれ以上下げられない。プレプリントは冒頭で小さな例を二つ挙げている。1 + (2ᵐ − 1) = 2ᵐ では `rad(abc)` は 2c 以下なので、1 未満の指数は不可能。もう少し微妙なのは、指数をちょうど 1 にしても固定の乗数定数は存在しないことだ。m = 2ʲ とすると 3ᵐ − 1 は 2ʲ⁺² で割り切れる（j ≥ 1）ので、1 + (3ᵐ − 1) = 3ᵐ における c / `rad(abc)` は少なくとも 2ʲ⁺¹ / 3 で、j とともに増え続ける。[1] j = 2 で確かめると、1 + 80 = 81、`rad` = 2 × 3 × 5 = 30、比は 2.7 で、たしかに 8/3 以上である。

多項式には手頃な類似がある。Mason–Stothers の定理は、互いに素な多項式 f + g = h の最大次数が fgh の相異なる根の個数マイナス 1 以下だと言う。プレプリントは係数 1 の由来を説明するためにこれを引いている。[1] 整数の abc は、この簡潔な不等式が整数でも、ε の分だけ譲れば成り立つかを問うものだ。

## 数学者がなぜ気にするか

abc は数論のハブで、一見無関係な多くの主張がここから出てくる。プレプリント自身がいくつかの筋道を整理している。

出発点は、Masser と Oesterlé が Szpiro 予想を理解しようとしたことだった。Frey–Hellegouarch 曲線 y² = x(x − a)(x + b) の判別式は 16(abc)² で、abc を割る奇素数では乗法的還元になり、導手は判別式での指数に関係なくその素数を一回だけ数える。判別式が導手の固定冪で抑えられるかという問いは、log c / log `rad(abc)` が有界かという問いに置き換わる。[1]

1991 年に Elkies は Belyi 写像を使い、数体上の abc から Mordell 予想（Faltings の定理）が従うことを示した。[1][14] フェルマーの最終定理とも関係がある。Wikipedia によれば、指数 n ≥ 6 の場合は abc の弱い形の有効版から容易に出るが、もちろん Wiles の証明はとうに存在する。[14] 修正 Szpiro 予想（abc と同値）、Fermat–Catalan、Beal 予想の有限性の側面もこの下にぶら下がる。[14]

HN のある数学者は、その位置づけを率直にこう書いている。数学者にとって abc は加法と素因数分解の間の繊細で根本的な関係を表す、算術の基本的な「自然法則」である。暗号については攻撃の実行時間に上界を与えられるが、ほぼ全員がもともと正しいと信じていたので、証明されても何も変わらない。[10] 目安として、abc が証明された翌日に工学的な応用が出るとは期待しないほうがいい。その重みは数学の内部にある。

## 2012 年から 2026 年まで：決着のつかない論争

近年の abc の歴史は望月新一氏を抜きには語れない。望月氏は 2012 年 8 月から Szpiro 予想、したがって abc の証明を主張しており、自身が構築した宇宙際タイヒミュラー理論（IUT）を用いている。[14] Quanta の 2018 年の記事によれば、論文群は 500 ページを超え、読み解くのが極めて難しい文体で、さらに 500 ページ分の背景文献を引いている。[15]

転機は 2018 年 3 月だった。Peter Scholze と Jakob Stix が京都を訪れて望月氏と一週間議論し、その後 *Why abc is still a conjecture* という報告を書いて、第三論文の Corollary 3.12 の証明の終わり近くの推論が根本的に誤っていると主張した。[15][17] Scholze は当時「abc 予想はまだ未解決だと思う。誰にでも証明するチャンスがある」と語った。[15] 望月氏は、二人が理論の肝心な部分を誤解していると反論した。[14]

不一致は解消されなかった。2020 年 4 月、京都大学数理解析研究所は論文群が同研究所の PRIMS 誌に掲載されると発表し、Nature は、これで望月氏側に移る研究者は多くないだろうと書いた。論文は 2021 年 3 月に刊行された。[14][16] 2026 年になっても、Wikipedia の項目は、主流の数学界が証明を不完全とみなしていると記している。[14] 十四年を経ても、abc が証明されたかどうかについて数学界は合意していない。これが OpenAI のプレプリントが現れた背景である。プレプリント自身もこの筋に一文だけ触れ、Corollary 3.12 の議論は争われており、自分たちの証明は IUT とは独立だと述べている。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 780 320" role="img" aria-label="abc 関連の出来事の年表" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:780px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="24" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">abc 予想の年表（縮尺は不同）</text><text x="10" y="54" font-size="14" text-anchor="start" font-weight="bold" fill="#f59e0b" fill-opacity="1">望月氏の線</text><line x1="40" y1="100" x2="740" y2="100" stroke="currentColor" stroke-opacity="0.45" stroke-width="2"/><circle cx="60.0" cy="100" r="6" fill="#f59e0b"/><text x="60.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2012-08</text><text x="60.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">望月氏が</text><text x="60.0" y="139" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">証明を主張</text><circle cx="225.0" cy="100" r="6" fill="#f59e0b"/><text x="225.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2018-03</text><text x="225.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">ショルツェ、スティックス</text><text x="225.0" y="139" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">が京都で議論</text><circle cx="390.0" cy="100" r="6" fill="#f59e0b"/><text x="390.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2018-09</text><text x="390.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Quanta が</text><text x="390.0" y="139" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">対立を報道</text><circle cx="555.0" cy="100" r="6" fill="#f59e0b"/><text x="555.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2020-04</text><text x="555.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">PRIMS 掲載を</text><text x="555.0" y="139" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">発表</text><circle cx="720.0" cy="100" r="6" fill="#f59e0b"/><text x="720.0" y="86" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2021-03</text><text x="720.0" y="124" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">論文が刊行</text><text x="10" y="194" font-size="14" text-anchor="start" font-weight="bold" fill="#3b82f6" fill-opacity="1">2026 年 12 月</text><line x1="40" y1="240" x2="740" y2="240" stroke="currentColor" stroke-opacity="0.45" stroke-width="2"/><circle cx="60.0" cy="240" r="6" fill="#3b82f6"/><text x="60.0" y="226" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">12-07</text><text x="60.0" y="264" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Alpöge が陳述のみ</text><text x="60.0" y="279" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">の Lean 41 ファイル</text><text x="60.0" y="294" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">を公開</text><circle cx="390.0" cy="240" r="6" fill="#3b82f6"/><text x="390.0" y="226" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">12-11</text><text x="390.0" y="264" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">プレプリント</text><text x="390.0" y="279" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">の日付</text><circle cx="720.0" cy="240" r="6" fill="#3b82f6"/><text x="720.0" y="226" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">12-12</text><text x="720.0" y="264" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">リポジトリ更新、</text><text x="720.0" y="279" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Sutherland が</text><text x="720.0" y="294" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.88">Lean 検証を公開</text></svg></figure>

*abc 関連の主な出来事。上段は望月氏の線、下段は 2026 年 12 月の二週間。日付は [8][3][6][14][15]*

## プレプリントは何を主張しているか

PDF は 82 ページ、著者名は「OpenAI」のみで、日付は 2026 年 12 月 11 日。[1] アブストラクトには四つの主張がある。

第一に Theorem A、整数上の明示的な abc。ε > 0 を実数とし N = 1 + ⌈1/ε⌉ とすると、互いに素な正整数 a + b = c すべてで c ≤ max{tow₆(10¹⁵N), `rad(abc)^(1+ε)`} が成り立つ。ここで tow は 2 の塔で、tow₀(t) = t、towⱼ₊₁(t) = 2^towⱼ(t) である。つまり Kε = tow₆(10¹⁵N) という具体的な定数を与え、有理数 ε に対しては最小の Kε が「計算可能」だという。[1]

この定数は実用には大きすぎる。塔の一段目 2^(10¹⁵) だけで十進で約 3 × 10¹⁴ 桁あり、その上にさらに五段が乗る。具体的なディオファントス方程式を調べる道具ではなく、価値は定数が存在し計算可能だという点にある。

第二に Theorem D、例外区間について。log c を二重指数の区間 Iⱼ = [2^(2ʲ), 2^(2ʲ⁺¹)) に切る。固定した 0 < η < 1 に対し、`rad(abc) ≤ c^(1−η)` を満たす三つ組を含む区間の個数は exp exp exp(C/η) 以下で、C は 10¹² にとれる。[1] これは例外がどのスケールに存在しうるかを数えるだけの上界で、著者たち自身、これだけでは任意に遠い区間の例外は排除できないと認めている。Theorem A の明示的な閾値は別の話だ。[1]

第三に Theorem B と C、より一般の高さ不等式。次数が一定範囲の数体上のマーク付き曲線について、各接触素数を一回だけ数える項の係数は (2g − 2 + #D) / N から任意に小さな η を引いたもので、誤差項は方程式とマーク点の高さ、および対数的な根判別式に関して線形である。著者は、この二つの定理の誤差定数は有効ではないとわざわざ断っている。[1] Theorem B から「各固定された数体上の abc」が直接得られる。

第四に Vojta 予想との関係。アブストラクトによれば、有効な截断 Vojta 不等式と、それを 0、1、∞ にマークした直線に数値的に特殊化したものを使う。[1] これらの関連結果は同じリポジトリの別の二つのプレプリント（Vojta と強 Bombieri–Lang、有効 Zilber–Pink）にある。[3]

## どう証明すると主張しているか

主な筋は序論の概説から読み取れる。著者はまず、ある ε についてどんな乗数 Kε も通用しないと仮定する。すると高さ H = log c がいくらでも速く増え、R = log `rad(abc)` が常に (1 − η)H 以下に収まる三つ組の列が存在する。[1] 発想は三段階になる。

第一段は「算術的な節約」。一つの三つ組について、a、b、c のそれぞれに対する表現をもつ非零整数 N を作れたとする。無限遠での大きさは小さいほうの a で抑えられ、x を割る各素数では (x / `rad(x)`) の高い冪が因子として現れる。すると全ての place での対数ノルムの和は (R − H)/2 に有界な項を足したもので上から抑えられる。R が H より一定割合だけ小さいとき、この和は大きな負の数になるが、非零整数の積公式は和が負にならないことを要求する。ここで矛盾が出る。[1] 小さいほうの項は和の中で打ち消し合い、a = 1 でも同じである。著者はこの理想的な状況を、各三つ組につき三つの整数行列（probe と呼ばれる）として実現する。

第二段は局所的な評価の貼り合わせ。大きな素数 p で行列を簡約し、Witt ベクトル上の「jet」を使って多項式行列 G を作り、三つの積がすべての三つ組の符号化された点で高い位数まで一致するようにする。重みは二つあり、次数の重み pʲ と、著者が「エネルギー」と呼ぶ第二の重み j·pʲ である。後者によって、X、Y、X + Y をそれぞれ先頭変数とする三方向で同時に消去が成り立つ。[1]

第三段は「特別な位置の検出」で、これが最も異色の部分だ。テンソルの各添字をユークリッド平面上の点に置き、同じバッチのプレプリントで構築された OpenAI の算術テンソル幾何が与える幾何的な汎関数を使う。この汎関数はテンソル積について加法的で、これらの線形写像によって増えない。[1] 具体例として、複数の点で同じ添字がすべての値が一致するときに成分 1 をとる場合、係数は凸包の周長の半分、すなわち Bryant と Tupper の平面上の mean-width diversity になる（論文が引用するのは彼らの 2014 年の論文）。[1] 同じ道具は、リポジトリで 11 月 24 日に公開された行列積の指数、整数乗算、有限フーリエ変換の結果と同じ系統にある。[3]

三段階の細部は数論の専門家がページごとに読む必要があり、いま言えるのは骨組みまでだ。プレプリントは自ら IUT とは独立だと宣言している。Alpöge 側の道筋と同じかどうかは、証明が公開されていないので比べようがない。

## 誰が書き、AI はどこまで関わったか

表紙には「OpenAI」とあるだけで、個人の著者名はない。リポジトリの README によれば、収録された原稿と補助的な証明成果物は名前のない OpenAI 内部モデルが生成したもので、大半の結果は同じ手順で得られ、結果一件あたり平均約 3 時間の ChatGPT Pro の思考計算を使い、評価全体でモデルに出された問題は約 4,000 問だという。[2] README が挙げる例外は二つだけで、リーマンゼータ関数の Re(s) > 11/12 の零点なし領域（執筆は人手で編集）と、CM アーベル多様体に対する Hodge 予想であり、abc は含まれない。[2] 論文の序論には、算術テンソル幾何の理論が「AI の助けを借りて展開された」という一文もある。[1]

README は期待値もかなり低く置いている。これらの原稿は「磨かれた学術論文ではなく、生の研究データとして理解するのが最善」で、未形式化の結果には「問題があるかもしれない」とし、功績や先取権の判断は数学界に「全面的に委ねる」としている。[2] 人間の数学者がこの abc の原稿を通読、書き直し、確認したかどうかは、リポジトリにも論文にも書かれておらず、現時点では空白のままだ。

Levent Alpöge との関係は、一次資料三点でつなげられる。

12 月 7 日の米西海岸の午後、Alpöge（Sutherland のページでは Anthropic の所属とされる[18]）は X に、「今は匿名の」同僚と二人で「Claude を大いに使って」得た結果の一覧を投稿した。最初の項目が abc（「数体上、一様、一次の意味で最適、Szpiro、…」）である。証明の代わりに `sorry` を置いた、陳述だけの Lean 41 ファイルの圧縮ファイルを添え、証明は「すぐ出る」と書いた。[8][9] 第三者によるファイルごとの解説は、この圧縮ファイルには陳述が真であることを示すものは何もないと明記している。[9]

12 月 11 日付の OpenAI のプレプリントはこの筋を認めている。Alpöge は Claude を使った abc の証明を発表したが、その圧縮ファイルは結果を証明なしで述べているだけで、本研究は「先取権を主張しない」し、それらの証明についての知識なしに独立に行われた、とする。[1] リポジトリの 12 月 12 日付の更新メモも、末尾で Alpöge の 12 月 7 日の発表を名指ししている。[3]

Alpöge 自身の証明はまだ公開されていない。HN で最も盛り上がっているのは「どちらが先か」で、Anthropic 側が証明をなかなか出さず OpenAI に先を越されたという声もあれば、Alpöge が結果を公言した以上、他の研究所が独自に取り組むのは自由だという反論もあり、二つの道筋は違うのではという推測もある。[10] Alpöge の道筋が公開されていない以上、確かめられる材料はなく、どちらの言い分も推測の域を出ない。

## Lean 検証は何を確かめ、何を確かめていないか

abc の族（family 383）にはリポジトリに Lean の形式化がある。範囲を述べた文書が挙げる主な結果は、任意の実数 ε > 0 に対する明示的な上界、有理数 ε に対して最適定数を原始再帰関数で列挙・計算できること、そして数体上の abc である。[4] 古典的な三つの陳述は `ClassicalABC.lean` にあり、どれも十数行の定理で、radical は `n.primeFactors.prod id`、質は `log c / log rad(abc)` と定義されている。[5] ここは読者が自分の目で確かめられる部分で、Mathlib の概念を使い、教科書の書き方と一致している。

Sutherland のページが、今のところ最も重要な独立の証拠である。12 月 12 日（ページ生成は UTC 21:39）に、192 コアのマシンでコミット 0a7d702 を丸ごと再検証した。サンドボックス内でネットワークなしに 1,189 モジュール、約 24.8 万行の Lean をビルドしてエラーはゼロ。`#print axioms` は 11 個の定理がすべて propext、Classical.choice、Quot.sound だけに依存することを示す。Lean のカーネルと lean4lean がすべてのモジュールを再生して全部受理した。さらに con-leche、con-ron など複数の検査器で、チャレンジファイルと解答を比較している。[6] 結果は、古典的 abc、明示的 abc、sharp higher abc の三つのチャレンジが全検査を通過、四つ目の MinimalFourTermException は lake comparator と単独の Comparator の両方で拒否された。自動生成された型クラスのインスタンスの証明項が、チャレンジと解答で異なるためである（陳述は同一で、項の長さは 7,881 文字と 7,688 文字）。彼の結論は、定理の陳述には影響しないが、このチャレンジは「公開された形では Comparator を通らない」というものだ。[6]

[![Andrew Sutherland の abc 検証ページのスクリーンショット：四つのチャレンジのうち三つが全検査通過、MinimalFourTermException は二つ失敗](/assets/abc-conjecture-openai-preprint-lean-check/sutherland-abc-verification.webp)](https://math.mit.edu/~drew/abc/)

*スクリーンショット：Sutherland の abc 検証ページの冒頭（math.mit.edu、2026-12-12 21:39 UTC 生成）[6]*

この証明書の限界は、ページの冒頭に自分で書かれている。検査したのは OpenAI のチャレンジファイルにある陳述であり、「それらが論文の主張と一致するかは別の問題で、この検査では解決されない」。[6] 言い換えると、機械が覆っていないことが三つある。

一つは定義が正しいか。HN では、Lean の証明は間違った問いに答えているかもしれないという指摘があり、別の人は、abc のような有名な予想には検証済みの Lean 陳述がすでにあり、DeepMind の formal-conjectures にもあると答えた。[11][12] これでリスクは下がるが、ゼロにはならない。

二つは論文と形式化が対応しているか。当サイトの以前の記事「OpenAI 数学撤稿週」は、ケンブリッジのチームが *Navier–Stokes lost in translation* で、Lean のビルドが通っても論文中の自然言語の証明は保証されないと指摘した件を取り上げている。[20] abc については、この突き合わせを公にした人はまだいない。

三つは理解である。機械証明書は「証明に穴があるか」を信頼の問題から計算の問題に変えたが、82 ページの議論を数論の専門家の誰かが理解した状態にはしていない。これは望月氏の件との最大の違いだ。あちらは人が読み解けず、機械でも検証できなかった。こちらは機械が検証済みで、人がまだ読んでいない。

Lean のカーネル自体が間違っているリスクについては、独立した複数の検査器による再生がそれを非常に低くしており、`#print axioms` が三つの標準公理だけを示すことは、証明に `sorry` や追加の仮定公理がないことも意味する。[6] この層のリスクが本件では最も小さい。

<figure class="not-prose my-6"><svg viewBox="0 0 720 322" role="img" aria-label="信頼の層" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:720px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="24" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">主張をどの層まで信頼できるか：abc とポアンカレのプレプリント</text><text x="470" y="58" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">abc プレプリント</text><text x="640" y="58" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">ポアンカレ（12-04）</text><text x="10" y="94" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">読めて広く認められた陳述</text><rect x="400" y="76" width="140" height="28" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="470" y="95" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">あり</text><rect x="570" y="76" width="140" height="28" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="640" y="95" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">あり</text><line x1="10" y1="112" x2="710" y2="112" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="10" y="138" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">機械検証（独立の再検証）</text><rect x="400" y="120" width="140" height="28" rx="5" fill="#f59e0b" fill-opacity="0.28"/><text x="470" y="139" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">ほぼあり</text><rect x="570" y="120" width="140" height="28" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="640" y="139" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">あり</text><line x1="10" y1="156" x2="710" y2="156" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="10" y="182" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">独立した第二の証明</text><rect x="400" y="164" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="470" y="183" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">まだない</text><rect x="570" y="164" width="140" height="28" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="640" y="183" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">あり</text><line x1="10" y1="200" x2="710" y2="200" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="10" y="226" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">論文と Lean の逐条対応</text><rect x="400" y="208" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="470" y="227" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">公開なし</text><rect x="570" y="208" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="640" y="227" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">本稿は未確認</text><line x1="10" y1="244" x2="710" y2="244" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="10" y="270" font-size="13.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">専門家の通読・査読</text><rect x="400" y="252" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="470" y="271" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">公開なし</text><rect x="570" y="252" width="140" height="28" rx="5" fill="#94a3b8" fill-opacity="0.18"/><text x="640" y="271" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.75">本稿は未確認</text><line x1="10" y1="288" x2="710" y2="288" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><rect x="10" y="294" width="16" height="14" rx="3" fill="#10b981" fill-opacity="0.35"/><text x="34" y="306" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">あり</text><rect x="210" y="294" width="16" height="14" rx="3" fill="#f59e0b" fill-opacity="0.35"/><text x="234" y="306" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">ほぼあり</text><rect x="410" y="294" width="16" height="14" rx="3" fill="#94a3b8" fill-opacity="0.35"/><text x="434" y="306" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">まだ / 未確認</text></svg></figure>

*主張をどの層まで信頼できるか。緑は公の証拠あり、橙はほぼあり、灰色は公の証拠なしまたは本稿で未確認。ポアンカレの列は最初の三行だけ確認した。根拠は [6][8][9][18]*

## HN と X の反応

HN の投稿は 12 月 12 日の午前 10:11（太平洋時間）に立ち、13 日の朝までに 493 ポイント、476 コメントを集めた。[10] コメントは大きく三種類に分かれる。

一つ目は「どちらが先か」。最上位のコメントは Anthropic 側がすぐ証明を出さなかったことをめぐるもので、返信では功績やタイムスタンプが言い争われている。確かめられる材料はなく、コミュニティの空気として受け止めるしかない。[10]

二つ目は「Lean の証明書をどこまで信じるか」で、上の一つ目の限界にあたる。スクリーンショットのスレッドが代表的で、有名な予想には認められた陳述があるから問題は正しく立てられている可能性が高いという人、Mathlib に形式化が見つからないという人、DeepMind の陳述ライブラリを示す人がいる。[11][12]

[![HN コメントのスクリーンショット：GolDDranks が Lean の陳述と予想の一致を論じ、wavemode と yorwba が DeepMind の formal-conjectures を補足](/assets/abc-conjecture-openai-preprint-lean-check/hn-lean-statement-faithfulness.webp)](https://news.ycombinator.com/item?id=50868249)

*スクリーンショット：Lean の陳述が予想そのものかをめぐる HN のスレッド（2026-12-13 取得）[11][12]*

三つ目は技術的な系譜。OpenAI の「テンソルのユークリッド幾何」は Bryant と Tupper の diversity 理論と重なり、mean-width diversity は彼らがすでに研究していた概念だという指摘がある。[10] 現行版の PDF は、すでに二人を参考文献に挙げている。[1]

X で重いのは出どころの二つの投稿だ。一つは 12 月 7 日の Alpöge の投稿で、12 月 13 日午前の時点で約 1,000 万のインプレッションと 3 万を超える「いいね」があった。[8] もう一つは OpenAI の Dan Roberts が 12 月 12 日に投稿した「We made a transcendent update to our math repo.」で、リンクが付くだけで説明はない。[19]

## 「証明」が信頼できるかをどう見るか

発表を分解して、誰が言ったかだけでなく、表の五つの層それぞれにどんな証拠があるかを問う、というのが私のやり方だ。同じリポジトリの 12 月 4 日のプレプリント『Exotic four-spheres detected by Khovanov homology』と比べると、abc の現在地が見えやすい。

そのプレプリントは、滑らかな四次元ポアンカレ予想が成り立たないと主張する。12 月 7 日前後に、Sutherland はコードを共有しない二つの Lean 証明を検証した。一つは OpenAI のもの、もう一つは Ciprian Manolescu が公開したもので、その README によれば Anthropic の Alpöge が作成したという。彼が挙げた検査は両方とも通過した。[18] つまり独立した二つのチームが別の道筋で同じ結論に達し、それぞれが機械検査を通った。これは単一の証明書よりずっと強い。無関係な二本の道で同じ誤りが同時に出る確率は非常に小さいからだ。

abc にはまだ一本の道しかない。Alpöge 側は陳述だけの 41 ファイルで、証明はない。[9] 彼らが証明を公開し、それも検査を通れば abc はポアンカレと同じ水準になるが、それまでは、機械検査を通り、人間に読まれていない単一ソースの結果である。

問題によってリスクの構造も違う。abc は陳述が短く認められているので機械証明書の価値は大きい。陳述に多くの独自定義が要る問題では、証明書の価値は割り引かれる。私の並べ方はこうだ。単純で認められた陳述、複数の検査器の通過、第二の独立した道筋がそろうのが最強の組合せ。第二の道筋がなければ、専門家が読んで公に評価するのを待つ。論文と形式化の逐条の突き合わせは、誰かがいちばんやるべき一手だと思う。

最後に望月氏の件へ戻ると、そこから学べるのは、出版されることと受け入れられることは別だということだ。論文誌は掲載したが、数学界は認めなかった。今回のプレプリントは別の道を行く。論文誌にも権威にも頼らず、検証可能性を機械に預ける。それで数学界の受容が早まるかどうかは、この先数か月、数論の専門家がその 82 ページをどう読むかにかかっている。

## 次に何を見るか

次のどれが出ても、上の見立ては変わりうる。数論の専門家による 82 ページの公的な評価（とくに「算術テンソル幾何」の段階について）、論文と Lean の陳述の逐条対照、Alpöge 側の証明の公開とその道筋が OpenAI と同じかどうか、そして MinimalFourTermException の Comparator の問題を OpenAI が直すかどうか。それまでは、これを「abc 予想は証明された」ではなく、「Lean の証明書つきのプレプリントの主張」と呼ぶことにする。

## 参考

1. OpenAI『The abc conjecture』プレプリント（82 ページ、2026-12-11）：<https://github.com/openai/math/blob/main/preprints/The-abc-conjecture-December-11-2026/paper.pdf>
2. openai/math README（How the results were produced）：<https://github.com/openai/math/blob/main/README.md>
3. openai/math history.md（December 12, 2026 と November 24 の項）：<https://github.com/openai/math/blob/main/history.md>
4. openai/math, lean/docs/383.md（Diophantine problems の Lean 形式化の範囲）：<https://github.com/openai/math/blob/main/lean/docs/383.md>
5. openai/math, ComparatorChallenges/ClassicalABC.lean：<https://github.com/openai/math/blob/main/lean/ComparatorChallenges/ClassicalABC.lean>
6. Andrew Sutherland（MIT）, The abc conjecture: verification status（2026-12-12）：<https://math.mit.edu/~drew/abc/>
7. Andrew Sutherland, ホームページ（最近の検証一覧）：<https://math.mit.edu/~drew/>
8. Levent Alpöge, X の投稿（2026-12-07）：<https://x.com/__alpoge__/status/2130080183470411888>
9. Claude、Codex、Gemini『Alpöge's 41 Lean files described』（Michael Rubinstein のページにホスト、draft 0.5、2026-12-07）：<https://www.math.uwaterloo.ca/~mrubinst/alpoge_41_statements/>
10. Hacker News『The abc conjecture [pdf]』：<https://news.ycombinator.com/item?id=50867875>
11. Hacker News のコメント（GolDDranks）：<https://news.ycombinator.com/item?id=50868249>
12. Hacker News のコメント（wavemode と yorwba、DeepMind formal-conjectures）：<https://news.ycombinator.com/item?id=50868342>
13. Google DeepMind, formal-conjectures：<https://github.com/google-deepmind/formal-conjectures>
14. Wikipedia, abc conjecture：<https://en.wikipedia.org/wiki/Abc_conjecture>
15. Erica Klarreich, Titans of Mathematics Clash Over Epic Proof of ABC Conjecture, Quanta Magazine（2018-09-20）：<https://www.quantamagazine.org/titans-of-mathematics-clash-over-epic-proof-of-abc-conjecture-20180920/>
16. Mochizuki, Inter-universal Teichmüller Theory IV, Publications of the RIMS 57(1)（2021）：<https://www.ems-ph.org/journals/show_issue.php?issn=0034-5318&vol=57&iss=1>
17. Scholze と Stix, Why abc is still a conjecture（2018-08 版）：<http://www.kurims.kyoto-u.ac.jp/~motizuki/SS2018-08.pdf>
18. Andrew Sutherland, Two Lean proofs that the smooth Poincaré conjecture fails in dimension four（2026-12-08 更新）：<https://math.mit.edu/~drew/exotic4sphere/>
19. Dan Roberts, X の投稿（2026-12-12）：<https://x.com/danintheory/status/2131803672946630736>
20. 当サイト：OpenAI 数学撤稿週：Lean のコンパイルが通ったとは結局何を証明したのか（英語版）：/blog/ai-math-verification-lean-faithfulness/
