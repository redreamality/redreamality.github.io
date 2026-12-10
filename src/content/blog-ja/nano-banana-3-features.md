---
title: "Nano Banana 3 機能別ガイド：レイヤー、透過背景、編集できる SVG、8K で画像出力が素材ファイルになる"
description: "Google は 2026 年 12 月 8 日に Nano Banana 3（gemini-nano-banana-3）を公開した。ネイティブ透過、3〜6 レイヤーへの分解、クリックでのオブジェクト分離、hex 指定の色変更とフォント名での書体変更、編集可能なテキスト付きレイヤー SVG、8K アップスケール、複数画像の一貫性、画像内テキストを一つずつ解説する。X 上の実例、料金と導入時の落とし穴、自己申告と第三者ベンチマークの違い、GPT Image 2.6・FLUX 3.1・Midjourney V9 との使い分けも扱う。"
pubDate: 2026-12-10T18:35:00+08:00
author: "Remy"
tags: ["nano-banana", "gemini", "image-generation", "image-editing", "google-deepmind"]
lang: "ja"
---

**結論から：** Nano Banana 3（API 名 `gemini-nano-banana-3`）は、Google DeepMind が 2026 年 12 月 8 日に公開した画像生成・編集モデルで、公開時点で GA になっている。モデルカードによると Gemini 3.6 Flash をベースに調整されたモデルだ。[1][3][5] この世代でいちばん変わったのは、返ってくる成果物の形である。本物のアルファチャンネル付き PNG を直接返し、1 枚の画像を 3〜6 枚の全キャンバスレイヤーに分解し、個々のオブジェクトを切り抜き、テキストを編集できるまま残したレイヤー SVG を書き出し、既存の画像をそのまま 8K まで拡大できる。[2] 料金は 1K〜4K で Nano Banana 2.1 とまったく同じで、1K は 1 枚 0.0336 米ドル、Nano Banana Pro のおよそ 4 分の 1 だ。API に無料枠はない。[4]

向いているのは、透過背景やブランドカラーが必要な EC・広告素材の制作者、パーツ分けや多視点が必要なゲーム・アニメーションの制作者、画像内の文字に正確さが求められるインフォグラフィックや漫画の制作者である。とにかく最もリアルな人物写真が欲しいだけなら、第三者のブラインドテストでは OpenAI の GPT Image シリーズがまだ上にいる。[21][23]

| 質問 | 要点 |
|---|---|
| 何が新しいか | ネイティブ RGBA、3〜6 レイヤー分解、オブジェクト分割、レイヤー SVG、ハードマスク編集、8K への直接アップスケール、セグメンテーション・深度・法線マップ [2] |
| 誰向けか | EC・ブランド素材、ゲームやアニメのパーツ、インフォグラフィックと漫画、細かな修正を何度も重ねるデザイン案 |
| いくらか | 1 枚あたり 1K 0.0336、2K 0.0504、4K 0.113、8K 0.3402 米ドル。Batch は半額。レイヤーと SVG はレイヤー数で課金 [3][4] |
| どこで使えるか | Gemini アプリ、Google 検索の AI モード、Gemini Notebook、Flow、AI Studio と有料の Gemini API、Vertex（global エンドポイントのみ）[1][3] |
| 弱点 | リアルな顔には賛否がある。小さな文字と長い段落はまだつぶれる。隠れた部分は推測で描かれる [5][26][30] |

![Google 公式ブログの Nano Banana 3 発表ページ冒頭](/assets/nano-banana-3-features/shot-google-blog.webp)

*図：Google 公式ブログの発表ページ。タイトルは「Nano Banana 3 brings precise creative control to your images」。[1]*

## 1 枚の画像がファイル一式になる

これまで画像モデルが返すのは、1 枚の平坦なビットマップだった。切り抜き、レイヤー分け、文字の修正、ブランドカラー合わせをするには Photoshop や Figma に持ち込んで手作業で直すしかなく、モデルの仕事は画像が出た瞬間に終わっていた。Nano Banana 3 は、こうした下流の工程をモデルの中に取り込んだ。同じモデル ID が、タスクに応じて形の違うファイルを返す。

<figure class="not-prose my-6"><svg viewBox="0 0 640 432" role="img" aria-label="1 回の呼び出しで 7 種類の成果物" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1 回の呼び出しで 7 種類の成果物</text><rect x="14" y="150" width="190" height="96" rx="10" fill="#3b82f6" fill-opacity="0.15" stroke="#3b82f6" stroke-width="1.5"/><text x="109" y="190" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">gemini-nano-banana-3</text><text x="109" y="214" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">プロンプト + 参照画像 0〜14 枚</text><line x1="204" y1="198" x2="300" y2="68" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="50" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="74" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">RGBA PNG</text><text x="452" y="74" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">ネイティブ透過</text><line x1="204" y1="198" x2="300" y2="118" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="100" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="124" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">3〜6 レイヤー</text><text x="452" y="124" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">全キャンバス PNG、隠れた部分を補完</text><line x1="204" y1="198" x2="300" y2="168" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="150" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="174" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">オブジェクト切り抜き</text><text x="452" y="174" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">単体・複数、透過背景</text><line x1="204" y1="198" x2="300" y2="218" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="200" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="224" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">レイヤー SVG</text><text x="452" y="224" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">画像レイヤー + 編集可能な &lt;text&gt;</text><line x1="204" y1="198" x2="300" y2="268" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="250" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="274" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">ハードマスク編集</text><text x="452" y="274" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">白い領域だけ変更</text><line x1="204" y1="198" x2="300" y2="318" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="300" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="324" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">直接アップスケール</text><text x="452" y="324" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">2K / 4K / 8K</text><line x1="204" y1="198" x2="300" y2="368" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="350" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="374" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">密な知覚マップ</text><text x="452" y="374" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">セグメント / 深度 / 法線</text><text x="10" y="420" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">下流：Figma、Photoshop、Web、ゲームエンジン、3D パイプライン</text></svg></figure>

AI Studio の更新履歴には追加機能が一覧で載っている。ネイティブのアルファ透過、3〜6 レイヤーへの分解、単体または複数オブジェクトの分割、ピクセル単位で揃ったインスタンスセグメンテーションとメトリック深度と表面法線、直接アップスケール、`<text>` と `<g>` でまとめたレイヤー SVG、二値マスク編集、そして最大 8K 出力と 3 段階の思考レベル（`minimal`、既定の `medium`、`high`）、さらに Google のウェブ検索・画像検索によるグラウンディングだ。[2]

![AI Studio 更新履歴の 12 月 8 日の項目](/assets/nano-banana-3-features/shot-changelog.webp)

*図：AI Studio 更新履歴の Nano Banana 3 の項目。有料枠のみと明記されている。[2]*

発表ポストの 33 秒のデモ動画が見せているのも、クリックでの分離、レイヤー分解、透過背景の 3 つである。[9] 以下では機能ごとに、何ができるか、どう呼び出すか、X で誰が何を作ったか、どこで失敗するかを見ていく。

## レイヤー分解：3〜6 枚に分け、隠れた部分は描き足す

平坦な画像を渡すと、1 回の呼び出しで元と同じサイズの PNG を 3〜6 枚返す。背景プレート 1 枚と前景レイヤー数枚で、どれも元画像と位置が揃っており、前景に隠れていた背景部分は描き足される。[2] デザイナーにとって頻度が高く、しかも面倒な作業だ。商品写真の背景差し替え、ポスターのメインビジュアル交換、モーションデザイナーへのレイヤー渡しは、これまで誰かが 30 分かけて切り抜いていた。

公式モデルカードでは、この項目が表全体で最高スコアを取っている。Layer Decomposition の人間評価 Elo は 1109、対する GPT-Image-2.5 Sunburst は 997 で、Nano Banana 2.1 にはこの機能自体がない。[5] コミュニティで最も具体的なのは、@Rickhuanglp が AI Studio で行ったテストだ。デザインポスターを位置の揃った 3 レイヤーに分け、背景は自動で補完され、アルファの被覆率は被写体レイヤーが 93.7%、文字レイヤーが 97.5% だった（投稿者の自己申告）。[13]

![@Rickhuanglp のポスター分解テスト](/assets/nano-banana-3-features/x-rickhuanglp-layers.webp)

*図：@Rickhuanglp がポスターを背景・被写体・文字の 3 レイヤーに分けたテスト。[13]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)）*

使う前に押さえておきたい点が 2 つある。1 つ目に、補完された背景は推測だ。Hacker News で rafram は「隠れていた部分を埋める」という公式の説明に対し、モデルは後ろに何があったかを知らず、何がありそうかを推測しているだけだと返している。[26] 商品写真なら問題ないが、証拠写真や文化財の修復には注意が要る。2 つ目に、レイヤーは枚数で課金されるので、レイヤーが増えるとコストは 1 枚出力を大きく超える。後の料金の節で計算例を示す。

## ネイティブ透過：偽のチェッカーボードはもう出ない

前の世代に「透明背景」を頼むと、律儀に灰色と白のチェッカーボードを描いてしまうことがよくあった。見た目は透過でも、書き出すとただの不透明なピクセルだ。Promptslove のレビューはこの違いを冒頭に置いている。Nano Banana 3 は本物のアルファを返し、2.1 は描かれたチェッカーボードを返していた。[14] モデルカードの Transparency では NB3 が 0.93、2.1 が 0.429、GPT-Image-2.5 Sunburst が 0.922 で、ほぼ OpenAI と並んだ。[5]

@kimmonismus は先行体験期間中に 11 項目のテストを投稿しており、そのうち 2 つが透過だ。コーヒー缶は暗い背景でも明るい背景でも縁がきれいで、大理石の台の上の影も正しかった。逆光のゴールデンレトリバーの子犬は一発で背景が消え、毛の縁に緑のにじみはなく、草に隠れていた前足も描き足された。ただ、しっぽの先には草が 3 本残っていた。[12]

![@kimmonismus の子犬切り抜きテスト](/assets/nano-banana-3-features/x-kimmonismus-puppy-cutout.webp)

*図：@kimmonismus の背景除去テスト。左が元画像、右が透過出力。Google に招待された先行体験だと投稿者が明記している。[12]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349355316166970)）*

アイコンやゲーム素材にもそのまま効く。@Rickhuanglp は 2048×2048 の RGBA ホバークラフトのアイコンを一度で生成しており、どんな背景にもそのまま重ねられる。[13]

![@Rickhuanglp の透過アイコン](/assets/nano-banana-3-features/x-rickhuanglp-transparent-icon.webp)

*図：2048×2048 の RGBA ホバークラフトアイコン。[13]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)）*

## クリックやプロンプトでオブジェクトを分離する

この機能は入口によって見た目が違う。Gemini アプリではクリックで、画像の中の 1 つを選ぶとそれだけが変わる。[6] Flow にはインタラクティブな画像エディタがあり、任意のオブジェクトをクリックして移動、色変更、抽出ができ、カットを変えてもプロンプトを書き直さなくていい。[11] API では 2 つに分かれる。オブジェクト分割は 1 つ以上の物体を透過 PNG に切り出す。ハードマスク編集は白黒の PNG を受け取り、白い領域だけを変えて、それ以外のピクセルには一切手を付けない。[2]

この機能を最もよく示すのが「鏡」のテストだ。@kimmonismus は、鏡の前で「OPEN 09:00」と書かれた札を持つ仕立て屋の画像を、1 回の編集で「CLOSED」に変え、エプロンをフォレストグリーンにした。鏡に映った文字も正しく左右反転していた。[12] 同じスレッドでは、チェス盤の両側に 2 人が座る画像で、右側の折り鶴だけを青リンゴに、左側のマスタード色のカーディガンだけをチャコールグレーに変えており、2 か所の編集は混ざらなかった。[12]

![@kimmonismus の鏡の編集テスト](/assets/nano-banana-3-features/x-kimmonismus-mirror-edit.webp)

*図：札の文字とエプロンの色を変えると、鏡像も一緒に変わる。[12]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349277608304640)）*

もっと手を抜くやり方もある。画像に赤丸や矢印や手書き文字で修正点を直接書き込み、プロンプトは「Apply the edits written on this image.」の一文だけにする。Promptslove はこの方法で 1 枚に 8 件の修正を書き込み、モデルはすべて実行したうえで書き込みを消した。[14]

Google 自身が認める問題もここにある。落書きやマスクでの編集は指示の一部しか守られず、インクが残ることがある。編集時に入力画像のポーズがそのまま残り、動かせないことがたまにある。左右を取り違えることもある。[5]

![モデルカードの Known Limitations の節](/assets/nano-banana-3-features/shot-modelcard-limits.webp)

*図：DeepMind のモデルカードに挙げられた既知の制限。[5]*

## hex で色を変え、フォント名で書体を変える

公式ブログによると、hex 値で色を、フォント名で書体を指定して変更できる。[1] ブランドを管理する人にとっては、「もう少し高級感のある青に」と頼むよりはるかに確実だ。

@kimmonismus の腕時計テストはそのまま使えるプロンプトになっている。「Swap the brass case for slate titanium (#6E7A85); Move the hands from 10:10 to 04:20」で、ケースの色が変わり、針が動き、風防の反射は残った。[12] @Rickhuanglp は 1 ターンで #FF4D00 への色変更と Playfair Display への書体変更を同時に行い、背景はほとんど動かず、平均ピクセル差は 1.60/255 だった（投稿者の自己申告）。[13]

![@kimmonismus の腕時計の色変更テスト](/assets/nano-banana-3-features/x-kimmonismus-watch-hex.webp)

*図：ケースを #6E7A85 に変え、針を 10:10 から 04:20 に動かした。[12]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349132070125705)）*

![@Rickhuanglp の色と書体の変更テスト](/assets/nano-banana-3-features/x-rickhuanglp-hex-font.webp)

*図：1 ターンで #FF4D00 に変え、Playfair Display に差し替えた。[13]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)）*

ただし、hex を厳密な色指定だと思わないほうがいい。Promptslove が #FF5A1F を指定したところ、出力を測ると #FF5821 だった。目では区別できないが、印刷やブランドガイドラインでは問題になる。モデルカードもこれを隠していない。Color Control は NB3 が 1033、GPT-Image-2.5 Sunburst が 1146 で、Google 自身の表で負けている。Font Control も 1034 対 1045 でわずかに下回る。[14][5] 安全なのは、出力をカラーピッカーで確認し、重要な色は後工程でまとめて補正するやり方だ。

## レイヤー SVG：画像の中の文字が文字のまま残る

この世代で最も「ファイル形式」らしい機能だ。`image/svg+xml` を出力し、中には画像レイヤーと、`<text>` と `<g>` でまとめた文字が入り、平坦化した PNG プレビューも付く。[2] 注意したいのは、SVG の中の画像レイヤーは依然としてビットマップだという点だ。イラストをベクター化するのではなく、画像を編集可能な入れ物に分けて収める仕組みで、文字部分はどの SVG エディタでも直接書き換えられる。

今のところ使えるのは API と Flow だけだ。[10] @GoogleDeepMind のデモでは、文字をその場で書き換え、曲面に貼られたラベルは曲面に沿い、物体を動かすと光と影も変わる。[10] モデルカードの Layered SVG は、人間評価 Elo が 1093、GPT-Image-2.5 Sunburst が 994 だ。[5]

![@GoogleDeepMind のレイヤー SVG デモ動画のサムネイル](/assets/nano-banana-3-features/x-googledeepmind-svg.webp)

*図：@GoogleDeepMind のレイヤー SVG デモ動画のサムネイル。[10]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130701692882534741)）*

最初に使うのは多言語の広告画像を作るチームだろう。ポスターを別の言語にするとき、`<text>` ノードだけを書き換えればよく、ピクセルを 1 つも描き直さずに済む。OpenAI の GPT Image 2.6 も SVG 書き出しに対応しているが、両者を同じ課題で比べた公開データはまだない。[33]

## 8K と直接アップスケール

解像度は 1K（既定）、2K、4K、8K（約 6700 万画素）の 4 段階で、幅と高さを約 512×512 から 2048×2048 の範囲で指定することもでき、アスペクト比は 1:8 から 8:1 まで選べる。[3] もう 1 つの新機能が直接アップスケールで、既存の画像を構図を保ったまま 2K、4K、8K に拡大できる。[2]

8K は 1 枚 0.3402 米ドルで、1K の 10 倍強だ。[4] Promptslove が OpenRouter 経由で測ったところ、2K は 1 枚約 10.6 秒、8K は約 29 秒かかった。[14] したがって、1K か 2K で試行を重ね、確定したものだけを拡大するのが合理的な流れで、最初から 8K で回す必要はない。

## 複数画像の編集とキャラクターの一貫性

Vertex のドキュメントでは、参照画像は最大 14 枚が推奨されている。[3] 公式モデルカードでは、Character Consistency が 1053（Nano Banana 2.1 は 960、GPT-Image-2.5 Sunburst は 1016）、Product Consistency が 1053（979 と 1003）だ。[5] 第三者の LMArena 複数画像編集ランキングでは 1498 点で 2 位、その中の 3D サブカテゴリでは 1 位である。[22][36]

@kimmonismus は同じ植物学者を温室から雨の東京の駅のホームに移したが、眉にある小さな切れ込みはどちらの画像にも残っていた。[12] こうした安定性は、シリーズ広告や絵本や漫画では欠かせない。API 側には状態を持つ Interactions API があり、複数ターンの編集で毎回すべてのコンテキストを送り直す必要がない。[3]

一貫性には裏の面もある。r/GeminiAI の人気スレッドは、参照画像に張り付きすぎてポーズを変えられないと不満を述べており、これはモデルカードが認める「ポーズが残る」問題と同じ現象だ。[30][5] モデルカードは、キャラクターの一貫性が常に完璧なわけではないとも書いている。[5]

## 図解と画像内の文字

モデルカードには 2 つの自動評価がある。Text Rendering は 0.716（2.1 は 0.592、GPT-Image-2.5 Sunburst は 0.652）、World Knowledge は 0.776（0.600 と 0.738）だ。[5] LMArena の単一画像編集の文字描画サブカテゴリでは 3 位に入った。[36]

@kimmonismus はドイツ語のテストを 2 つ行った。hex で配色を固定したスイスの音楽フェスのポスターと、ジェットエンジンの断面図で、後者は 5 つの部品ラベルを英語からドイツ語に訳し、図はそのまま残した。[12] Hacker News では scottlamb が「ジッパー合流」の交通図を描かせ、今回はようやく意味の通る図になった、以前のモデルは事故現場のような絵を描いていたと書いている。[29]

![@kimmonismus のエンジン断面図の翻訳テスト](/assets/nano-banana-3-features/x-kimmonismus-german-cutaway.webp)

*図：エンジン断面図の 5 つのラベルを英語からドイツ語に訳した。[12]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349251280654457)）*

文字はまだ弱点の 1 つでもある。公式によれば、小さな文字、長い段落、1 ページ分の文章は描画が苦手で、1K ではぼやけることが多い。[5] Promptslove は、画面内の小さな文字が崩れたり、実在ブランドのロゴが勝手に加わったりする例に遭遇している。[14] EC の商品詳細ページなら、大見出しは任せ、仕様表は後から組版したほうがいい。

## コミュニティが見つけた 4 つの使い方

**セグメンテーション、深度、法線マップ。** 公式は「プロンプトで指示できる密な視覚知覚」を正式な機能として挙げている。元画像とピクセル単位で揃ったインスタンスセグメンテーション、メトリック深度、表面法線マップを出力できる。[2] @dotey はその使い方を示した。まず「トウモロコシの粒を 1 粒ずつ違う単色で塗り、それ以外は黒にする」「左向きの面はピンク、上向きは薄緑、カメラ正面は薄青に塗る」といった色のルールを決め、次に小さなプログラムで色を輪郭、距離、向きに変換する。[15] これまで別のセグメンテーションモデルを走らせていた作業が、プロンプト 1 つで使えるマスクになる。

**4 面図から 3D へ。** @OdinLovis は NB3 でキャラクターの前・左・後ろ・右の 4 面図を生成し、Tripo 3.5 のマルチビューモードに渡して 3D モデルを作った。すべて fal の API キー 1 つで済んでいる。[16] @Rickhuanglp も、追加の指示 1 回でアイコンを 4 枚の正投影図に展開している。[13]

![@Rickhuanglp の 4 面図テスト](/assets/nano-banana-3-features/x-rickhuanglp-four-views.webp)

*図：1 つのアイコンを 4 枚の正投影図に展開した。[13]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)）*

**Live2D と DragonBones のアニメーション。** 中国語圏で最も広まった使い方だ。@Gorden_Sun のプロンプトは中国語で、訳すと「まず Nano Banana 3 で原神の女騎士キャラクター『ジン』の立ち絵を生成し、その画像をもとに Nano Banana 3 で彼女の DragonBones 用ボーン素材を透過背景で生成する。次にウェブページで簡単なゲームデモを作り、このキャラクターの動きをいくつか付ける」というものだ。結果は 15 本のボーンと 13 のスロットを持つウェブデモで、待機、走り、ジャンプ、3 段攻撃ができる。[17] 投稿者自身、これは一文で作ったデモにすぎず、ゲームにするにはまだ多くが足りないと書いている。この例は既存のゲームキャラクターを使っているので、商用なら自分のオリジナルキャラクターに置き換える必要がある。@op7418 は Neon、NB3、Seedaudio 1.5 を組み合わせて Live2D 風の会話アニメーションを作り、表情と動きが音声に合わせて動く。以前はこの工程でイラストレーターにお金を払ってパーツ分けを頼んでいたという。[18]

![@op7418 の Live2D 会話アニメーション](/assets/nano-banana-3-features/x-op7418-live2d.webp)

*図：@op7418 の Live2D 風会話アニメーション動画のサムネイル。[18]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2Fop7418%2Fstatus%2F2130870306009227733)）*

![@Gorden_Sun の DragonBones デモ](/assets/nano-banana-3-features/x-gorden-sun-dragonbones.webp)

*図：@Gorden_Sun のデモ。左がプロンプト、右がウェブページ上のキャラクターアニメーション。[17]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2FGorden_Sun%2Fstatus%2F2130555232119849156)）*

**ノートを漫画に。** Gemini Notebook に漫画機能が加わり、ノートをコマ割り漫画にして、スタイル、言語、形式、長さを変えられる。まず Pro と Ultra のユーザーに提供される。[19] Google Labs の Josh Woodward はこれを使って、2000 年以上前のストア派の論争を 5 コマ漫画にした。人物はコマをまたいで一貫しており、漫画の中の力の図解も読める。[20]

![@joshwoodward のストア派漫画](/assets/nano-banana-3-features/x-joshwoodward-notebook-comic.webp)

*図：Gemini Notebook が生成した 5 コマ漫画。[20]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2Fjoshwoodward%2Fstatus%2F2130411009047490569)）*

## 料金と導入

Gemini API の料金は、入力が 100 万トークンあたり 1.50 米ドル、テキストと思考の出力が 7.50 米ドル、画像出力が 30 米ドルで、1 枚あたりに直すと次の図のようになる。[4]

<figure class="not-prose my-6"><svg viewBox="0 0 640 320" role="img" aria-label="1 枚あたりの標準価格（米ドル、Gemini API）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1 枚あたりの標準価格（米ドル、Gemini API）</text><text x="14" y="78" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1K</text><text x="60" y="61" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="50" width="37.5" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="203.53086419753086" y="62" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.0336</text><text x="60" y="81" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="70" width="74.8" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="240.83833039388594" y="82" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.067</text><text x="60" y="101" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="90" width="149.7" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="315.6766607877719" y="102" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.134</text><text x="14" y="150" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2K</text><text x="60" y="133" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="122" width="56.3" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="222.2962962962963" y="134" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.0504</text><text x="60" y="153" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="142" width="112.8" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="278.8159905937684" y="154" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.101</text><text x="60" y="173" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="162" width="149.7" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="315.6766607877719" y="174" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.134</text><text x="14" y="222" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">4K</text><text x="60" y="205" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="194" width="126.2" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="292.2198706643151" y="206" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.113</text><text x="60" y="225" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="214" width="168.7" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="334.6654908877131" y="226" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.151</text><text x="60" y="245" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="234" width="268.1" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="434.07760141093473" y="246" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.24</text><text x="14" y="278" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">8K</text><text x="60" y="277" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3</text><rect x="160" y="266" width="380.0" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="546.0" y="278" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.3402</text><text x="10" y="308" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">Nano Banana 2.1 は 1K〜4K で NB3 と同額。Batch はさらに半額。Pro は 1K と 2K が同額</text></svg></figure>

![Gemini API 料金ページの Nano Banana 3 の節](/assets/nano-banana-3-features/shot-pricing-nb3.webp)

*図：Gemini API の料金ページ。Free Tier の欄は Not available になっている。[4]*

見落としやすい点：

- レイヤー分解とレイヤー SVG はレイヤー数で課金され、各レイヤーはそれぞれの解像度に応じた画像トークンで計算される。Vertex ドキュメントの例では、2K の 4 レイヤーで出力画像トークンは 6,720 になる。[3]
- 検索グラウンディングは月 5,000 回まで無料で、それを超えると 1,000 回あたり 14 米ドル、1 日の上限は 1,500 回だ。[4]
- 初代 Nano Banana（`gemini-2.5-flash-image`）は非推奨になり、2027 年 3 月 15 日に提供終了となる。2.1 は引き続き使え、終了日は発表されていない。[4][2]
- 生成・編集したすべての画像には、目に見えない SynthID の透かしと C2PA のコンテンツ認証情報が入る。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 640 260" role="img" aria-label="レイヤーは枚数で課金：同じ 2K 画像の 2 通りの納品" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">レイヤーは枚数で課金：同じ 2K 画像の 2 通りの納品</text><rect x="30" y="60" width="120" height="90" rx="6" fill="#94a3b8" fill-opacity="0.3" stroke="currentColor" stroke-opacity="0.5"/><text x="90" y="172" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">平面画像 1 枚</text><text x="90" y="192" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">1,680 出力画像トークン</text><text x="90" y="212" font-size="12" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">約 0.0504 USD</text><rect x="330" y="70" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="348" y="60" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.22" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="366" y="50" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.32" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="384" y="40" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.42" stroke="#3b82f6" stroke-opacity="0.8"/><text x="420" y="172" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">4 レイヤーに分解</text><text x="420" y="192" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">4 × 1,680 = 6,720 出力画像トークン</text><text x="420" y="212" font-size="12" text-anchor="middle" font-weight="bold" fill="#f59e0b" fill-opacity="1">約 0.2016 USD</text><text x="10" y="248" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">各レイヤーはそれぞれの解像度で課金。SVG の平坦化プレビューは無料、XML はテキストトークンで課金</text></svg></figure>

利用できる場所として、一般ユーザーは Gemini アプリ、Google 検索の AI モードと Lens の作成機能、Gemini Notebook で使える。AI Pro と Ultra の契約者は Google Pics、ドキュメント、スライド、ドライブでも使える。Flow では Pro と Ultra 向けに追加ツールがあり、Adobe、Figma Weave、Comfy、Unreal Engine との連携は順次提供される。[1] Gemini アプリは 18 歳以上が対象で、利用枠は契約によって異なり、1 回の生成で最大 4 枚、Pro と Ultra では 10 枚だ。[6] 検索での作成機能は、ログインしていること、18 歳以上であること、AI モードが対応する地域と言語であることが条件になる。[7] 企業ユーザーは Google Cloud 経由で使う。[8]

Vertex を使う開発者は次の制約に注意したい。[3]

- 提供は `global` エンドポイントのみで、公開時点ではデータ所在地の指定と顧客管理の暗号鍵（CMEK）に対応していない。データの保存場所に要件があるチームは、この 1 点で止まる可能性がある。
- `temperature`、`topP`、`topK`、`seed`、`logprobs` を設定すると HTTP 400 `INVALID_ARGUMENT` が返る。古いコードから移行するときは、これらのパラメータを消しておくこと。
- 関数呼び出し、構造化出力、コード実行、URL コンテキスト、チューニングには対応していない。
- `thinkingConfig.includeThoughts` の既定値は `false` だ。

![Vertex ドキュメントの動作仕様](/assets/nano-banana-3-features/shot-vertex-specs.webp)

*図：Vertex ドキュメントに載っている解像度、エンドポイント、サンプリングパラメータの制限。[3]*

## ランキングと評判：公式の自己申告と第三者の計測を分けて見る

**公式の自己申告。** モデルカードの数字は Google 社内の評価セットによるもので、並べて比べる人間評価の Elo と、片側だけを採点する自動評価を組み合わせている。[5] 比較相手は Nano Banana 2.1 と GPT-Image-2.5 Sunburst だけで、11 月 4 日に公開済みの GPT Image 2.6 は入っていない。[5][33] 自分で選んだこの土俵でも、NB3 は 2 項目で負けている。Color Control（1033 対 1146）と Stylization（1040 で、2.1 の 1098 より低い）だ。[5]

![モデルカードの編集系評価表](/assets/nano-banana-3-features/shot-modelcard-editing.webp)

*図：モデルカードの編集系の評価結果。[5]*

**第三者のランキング。** LMArena の単一画像編集ランキングで、NB3 は公開当日に 4 位、1480 ±10 点、3,471 票だった。上位 3 つはすべて OpenAI で、GPT-Image-2.5 Sunburst が 1518、2.5 Flare が 1485、2.6 Sunburst（Medium）が 1481。Nano Banana 2.1 は 1416 点で 12 位だ。[21] サブカテゴリでは 3D が 2 位、文字描画が 3 位、写実写真は 5 位、人物は 7 位にとどまる。[36] 複数画像編集では 2 位、テキストから画像では 7 位だ。[22] Artificial Analysis のテキストから画像のランキングでは 4 位、1212 ±14 で、順位の幅は 3〜7 位、サンプル数は 5,035。1 位は GPT Image 2.6 Sunburst（max）の 1266、FLUX 3.1 Image（Fast）が 1186 で 8 位、Nano Banana 2.1 が 1171 で 11 位である。[23] 票数はまだ少なく、スコアは動くだろう。

![Artificial Analysis のテキストから画像のランキング](/assets/nano-banana-3-features/shot-aa-t2i.webp)

*図：Artificial Analysis のテキストから画像のランキング。NB3 は 4 位で、価格欄は 1,000 枚あたり 33.60 米ドル、OpenAI の max 設定は 210.72 米ドル。[23]*

どちらのランキングも、平坦な画像 2 枚のどちらがよいかを人に投票させる方式だ。レイヤー、アルファチャンネル、レイヤー SVG といった NB3 が最も得意な部分は、投票にはまったく表れない。ランキングが教えてくれるのは「1 枚の絵として見栄えがいいか」であって、「成果物として使いやすいか」ではない。

Hacker News の発表スレッドは 1,297 ポイントを集めた。[24] その中で、あるユーザーが NB3 と 2.1 を比べるブラインド投票ページを作り、数千票の時点で NB3 の勝率は約 60% だった。彼は、両世代に同じ癖があることも指摘している。「オレンジを 3 つジャグリングするオウム」を頼むと、どちらのモデルも 4 つ描いた。[25] TechRadar は 3 つのプロンプトで ChatGPT と比べ、NB3 が 2 勝した。ただし筆者自身、3 回では結論は出せず、顔の編集は試していないと認めている。[31]

**論争の中心は顔だ。** r/GeminiAI の人気スレッド「Image generation sucks now」は、顔が若く人形のように描かれる、参照画像に張り付きすぎる、何度更新してもほぼ同じ結果が出ると訴えている。返信の中には、Flow で 4 枚並べて生成すると 2.1 は 4 枚とも違うのに、NB3 は 4 枚ともほぼ同じだったという声もある。[30] Hacker News でも意見は割れた。minimaxir は長く使っている自分のテストセットで NB3 のほうがはっきりリアルで、AI 特有のプラスチック感がないと評価し、pupppet は Gemini 3 Pro よりずっと作り物っぽく見えると書いた。[27][28] @DavidRunsAds は 2.1、GPT Image 2.6、Higgsfield Soul 2.0 と UGC 風の人物写真で比べ、「nothing game changing」と結論づけている。[32]

![@DavidRunsAds の 4 モデル人物比較](/assets/nano-banana-3-features/x-davidrunsads-faces.webp)

*図：@DavidRunsAds の比較。左から Nano Banana 3、Nano Banana 2.1、GPT Image 2.6、Higgsfield Soul 2.0。[32]（[元の投稿](/go/?to=https%3A%2F%2Fx.com%2FDavidRunsAds%2Fstatus%2F2130372434050072600)）*

## GPT Image 2.6、FLUX 3.1、Midjourney V9 との使い分け

**GPT Image 2.6**（11 月 4 日）は Flare と Sunburst の 2 段階があり、2.5 より 50% 速く、GIF、SVG 書き出し、書き込みによる編集に対応する。LMArena と Artificial Analysis の両方で NB3 より上にいる。[33][21][23] 代わりに高い。Artificial Analysis の 1,000 枚あたり価格は NB3 の 6 倍強だ。[23] 1 枚で人を引きつける画像が必要なら、こちらを選ぶ。

**FLUX 3.1 Image**（12 月 3 日）は速度と価格が売りで、1MP の画像が約 3 秒、fast は 1 枚 0.015 米ドル、quality は 0.030 米ドル。マスク、hex、最大 10 枚の参照画像、バウンディングボックスに対応し、重みはライセンスを受けて自前で動かせる。[34] 大量生成やプライベート環境での運用なら、こちらだ。

**Midjourney V9**（12 月 9 日から既定バージョン）は V8.2 の 4 倍の長さのプロンプトを受け付け、文字描画がより確実になり、Thinking モードと 4K アップスケーラーが加わった。編集には引き続き V8.2 の編集モデルを使う。[35] スタイルと美意識を求めるなら、やはりこれだ。

**Nano Banana 3** の位置ははっきりしている。出力した画像をデザインツール、ゲームエンジン、ウェブページに続けて流し込む仕事だ。レイヤー、透過、SVG、精密な編集が、安価な 1 つの API にまとまっている。競合もそれぞれいくつかは持っているが、レイヤー分解まで揃えたところはまだない。

## 私の見方：画像モデルはファイル形式になりつつある

これらの機能を見たうえでの私の結論は、Nano Banana 3 が賭けている軸と、ランキングが測っている軸は別だということだ。ランキングはまだ、どちらの 1 枚がより写真らしいかを比べている。Google が力を注いだのは、出力が次の工程にそのまま入れるかどうかだ。透過があれば重ねられる。レイヤーがあれば分けられる。SVG なら文字を直せる。マスクは編集に境界を与える。深度と法線は画像を 3D につなぐ。どれも単体では目を見張るものではないが、組み合わさると、モデルが渡すものは 1 枚の絵から素材ファイル一式に変わる。

コンテンツを作り、EC で売る人にとって、この意味は具体的だ。商品画像一式はこれまで、生成、切り抜き、レイアウト、色調整、多言語化と、何人もの手を通っていた。そのうち最初の 4 つが、レイヤー単位で支払う 1 回の API 呼び出しにまとまる。本当の関門は、下流のツールがこれらのファイルを受け取れるか、そして 1 枚ごとに色を確かめ、小さな文字に目を凝らす手間を惜しまないかに移る。

リアルな人物写真では勝っておらず、顔をめぐる不満も真剣に受け止めるべきだ。それでも、仕事が投票で 1 枚を勝たせることではなく素材を生産することなら、この世代は今すぐパイプラインに組み込んで試す価値がある。

## 参考文献

1. Google. *Nano Banana 3 brings precise creative control to your images*. 2026-12-08. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Finnovation-and-ai%2Fmodels-and-research%2Fgemini-models%2Fnano-banana-3%2F)
2. Google AI Studio. *Release notes*（2026-12-08 の項目）. [aistudio.google.com/docs/changelog](/go/?to=https%3A%2F%2Faistudio.google.com%2Fdocs%2Fchangelog)
3. Google Cloud. *Gemini Nano Banana 3*（Vertex / Gemini platform のモデルドキュメント）. [docs.cloud.google.com](/go/?to=https%3A%2F%2Fdocs.cloud.google.com%2Fgemini%2Fplatform%2Fmodels%2Fgemini%2Fnano-banana-3)
4. Google. *Gemini API pricing*. [ai.google.dev/gemini-api/docs/pricing](/go/?to=https%3A%2F%2Fai.google.dev%2Fgemini-api%2Fdocs%2Fpricing)
5. Google DeepMind. *Nano Banana 3 model card*. [deepmind.google](/go/?to=https%3A%2F%2Fdeepmind.google%2Fmodels%2Fmodel-cards%2Fnano-banana-3%2F)
6. Google. *Nano Banana 3 in the Gemini app*. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Finnovation-and-ai%2Fproducts%2Fgemini-app%2Fnano-banana-3-gemini-app%2F)
7. Google. *Nano Banana 3 in Search*. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Fproducts-and-platforms%2Fproducts%2Fsearch%2Fnano-banana-3-search%2F)
8. Google Cloud. *Announcing Nano Banana 3*. [cloud.google.com](/go/?to=https%3A%2F%2Fcloud.google.com%2Fblog%2Fproducts%2Fai-machine-learning%2Fannouncing-nano-banana-3)
9. @GoogleDeepMind の発表ポスト. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130347348953845824)
10. @GoogleDeepMind のレイヤー SVG デモ. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130701692882534741)
11. @FlowbyGoogle のインタラクティブ画像エディタ. [x.com](/go/?to=https%3A%2F%2Fx.com%2FFlowbyGoogle%2Fstatus%2F2130357266599797197)
12. @kimmonismus の 11 項目テストのスレッド（#GooglePartner 先行体験）. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349067033301424)
13. @Rickhuanglp の AI Studio テスト. [x.com](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)
14. Promptslove. *Nano Banana 3 review*. [promptslove.com](/go/?to=https%3A%2F%2Fpromptslove.com%2Fblog%2Fnano-banana-3-review%2F)
15. @dotey のセグメンテーション・深度・法線デモ. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fdotey%2Fstatus%2F2130438265517830420)
16. @OdinLovis の 4 面図から 3D. [x.com](/go/?to=https%3A%2F%2Fx.com%2FOdinLovis%2Fstatus%2F2130424945025106326)
17. @Gorden_Sun の DragonBones デモ. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGorden_Sun%2Fstatus%2F2130555232119849156)；オンラインデモ：[gordensun.github.io](/go/?to=https%3A%2F%2Fgordensun.github.io%2FDragonBonesAnimateDemo%2F)
18. @op7418 の Live2D 会話アニメーション. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fop7418%2Fstatus%2F2130870306009227733)
19. @Gemini_Notebook *Introducing comics*. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGemini_Notebook%2Fstatus%2F2130352308068524537)
20. @joshwoodward のストア派漫画. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fjoshwoodward%2Fstatus%2F2130411009047490569)
21. LMArena. *Image Edit Arena: single-image*. [arena.ai](/go/?to=https%3A%2F%2Farena.ai%2Fleaderboard%2Fimage%2Fimage-edit%2Fsingle-image)
22. @arena の Nano Banana 3 ランキング投稿. [x.com](/go/?to=https%3A%2F%2Fx.com%2Farena%2Fstatus%2F2130431738749055058)；複数画像編集のデータ：[huggingface.co](/go/?to=https%3A%2F%2Fhuggingface.co%2Fdatasets%2Flmarena-ai%2Fleaderboard-dataset%2Fviewer%2Fimage_edit%2Flatest)
23. Artificial Analysis. *Text to Image leaderboard*（AA-Image-T2I v2.1）. [artificialanalysis.ai](/go/?to=https%3A%2F%2Fartificialanalysis.ai%2Fimage%2Fleaderboard%2Ftext-to-image)
24. Hacker News. *Nano Banana 3* のスレッド. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50810966)
25. Hacker News コメント：NB3 対 2.1 のブラインド投票. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50812110)
26. Hacker News コメント：rafram による隠れた部分の補完への指摘. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811146)
27. Hacker News コメント：minimaxir. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811960)
28. Hacker News コメント：pupppet. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50814428)
29. Hacker News コメント：scottlamb の合流図. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811205)
30. r/GeminiAI. *Image generation sucks now*. [reddit.com](/go/?to=https%3A%2F%2Fwww.reddit.com%2Fr%2FGeminiAI%2Fcomments%2F1yg8o4d%2Fimage_generation_sucks_now%2F)
31. TechRadar. *Nano Banana 3 is "atrocious"? I tested it against ChatGPT Images*. [techradar.com](/go/?to=https%3A%2F%2Fwww.techradar.com%2Fai-platforms-assistants%2Fnano-banana-3-is-atrocious-googles-new-ai-image-generator-is-getting-a-kicking-on-reddit-so-i-tested-it-against-chatgpt-images-to-see-if-it-really-is-that-bad)
32. @DavidRunsAds の 4 モデル人物比較. [x.com](/go/?to=https%3A%2F%2Fx.com%2FDavidRunsAds%2Fstatus%2F2130372434050072600)
33. OpenAI. *Introducing Images 2.6*. [openai.com](/go/?to=https%3A%2F%2Fopenai.com%2Findex%2Fintroducing-images-2-6%2F)
34. Black Forest Labs. *FLUX 3.1*. [bfl.ai](/go/?to=https%3A%2F%2Fbfl.ai%2Fblog%2Fflux-3-1)
35. Midjourney. *Version*. [docs.midjourney.com](/go/?to=https%3A%2F%2Fdocs.midjourney.com%2Fhc%2Fen-us%2Farticles%2F32199405667853-Version)
36. LMArena. *Nano Banana 3 のモデルページ（サブカテゴリ順位）*. [arena.ai](/go/?to=https%3A%2F%2Farena.ai%2Fleaderboard%2Fimage%2Fimage-edit%2Fsingle-image%2Fmodels%2Fgemini-nano-banana-3-jjha)
