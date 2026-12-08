---
title: "pstack 0.15.50 実機検証：/statechart が Lean 4 の証明を監査できるようになった。lean のコンパイルが通っても証明が終わったとは限らない"
seoTitle: "pstack /statechart で Lean 4 の証明を監査する：0.15.49–0.15.50 を axiom・sorry・native_decide で実機検証"
description: "人気 Skill 実機検証の第 5 回。pstack は 0.15.48 のあと 2 つのバージョンを出した。0.15.49 で /statechart が Lean 4 の証明を読めるようになり、補題の依存グラフと証明木を描き、sorry・失敗したステップ・自前の axiom・native_decide を終了コード 0 / 1 / 2 で報告する。0.15.50 は説明文を短くしただけ。本記事では Claude Code で 0.15.50 に上げ、Lean 4.34.1 を入れ、lean では何も出ないのに axiom と native_decide を 1 つずつ隠した証明で試し、さらに OpenCode の無料モデル 8 種に skill あり・なしで同じ証明を監査させた。"
pubDate: 2026-12-03T09:00:00+08:00
author: "Remy"
tags: ["ai-agents", "agent-harness", "Agent Skills", "claude-code", "lean", "formal-verification"]
lang: "ja"
translatedFrom: "pstack-0-15-50-statechart-lean-hands-on"
series: hot-skill
---

**結論から：** pstack の 0.15.48 から 0.15.50 までの実質的な変更は 1 つだけです。これまで TLA+ モデルを扱っていた `/statechart` が、Lean 4 の証明も読めるようになりました。[1] `.lean` ファイルと定理名を渡すと、ファイルを一度コンパイルし、Mermaid の図を 2 枚（どの補題がどの補題に依存しているか、証明がどう場合分けされていくか）描き、監査レポートを書きます。終了コード 0 は証明が閉じていて、Lean 標準の 3 つの公理しか使っていないという意味です。1 は確認すべき点があるという意味で、`sorry`、通らないステップ、自分で書いた `axiom`、`native_decide` がここに入ります。2 は引数か環境がおかしいという意味です。0.15.50 は説明文を短くしただけで、動作は変わっていません。[2]

使う価値があるかどうかは、agent が書いた Lean の証明を受け取る機会があるかで決まります。検証で一番覚えておきたいのはこれです。`lean FILE.lean` のコンパイルが通っても、分かるのはコンパイルできることだけで、証明が終わったことまでは分かりません。自前の `axiom` と `native_decide` を隠した証明でも、lean は終了コード 0 で、画面には何も出ません。`sorry` でさえ warning が 1 行出るだけで、終了コードは 0 のままです。同じファイルに `/statechart` は終了コード 1 を返し、「疑わしい経路」を 2 本挙げました。

| あなたの状況 | やること |
| --- | --- |
| Cursor か Grok Bot を使っている | プラグインは自動更新される。バージョンが 0.15.50 か確認する。 |
| Claude Code を使っている | `claude plugin marketplace update cursor-plugins` のあと `claude plugin update pstack@cursor-plugins` を実行し、再起動する。コマンドは `/pstack:statechart`。 |
| agent が出してきた Lean の証明をレビューする | Lean **v4.34.1** を入れ（他のバージョンは即座に終了コード 2）、`statechart FILE.lean 定理名 --out 一時ディレクトリ` を実行し、終了コードと `report.md` の Doubt paths を見る。 |
| CI に組み込みたい | 終了コード 0 だけを通す。`native_decide` も 1 になるので、チームで許可するなら別にルールを書く。 |
| Lean を読まない人に見せたい | `--view` ファイルを書いて、補題名を平易な一文に置き換える。ラベルは変えられるが、判定は変えられない。 |
| Lean は触らず TLA+ 側だけ使う | この 2 バージョンの影響はない。 |

Lean は公式の elan で入れ、バージョンを固定します。

```bash
curl -sSfL https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh -o elan-init.sh
sh elan-init.sh -y --default-toolchain leanprover/lean4:v4.34.1
export PATH="$HOME/.elan/bin:$PATH"
<skill ディレクトリ>/scripts/statechart Ledger.lean ledger_spec --out /tmp/ledger-proof
```

人気 Skill シリーズで pstack を扱うのはこれが 3 本目です。前の 2 本は [pstack 0.15.43 実機検証](/ja/blog/pstack-0-15-43-hands-on/) と [pstack 0.15.48 の /reframe](/ja/blog/pstack-0-15-48-reframe-hands-on/) で、全体像は [pstack skills ガイド](/ja/garden/notes/pstack-skills-guide/) にあります。「Lean のコンパイルが通った」ことが何を証明し、何を証明しないのかを先に押さえたい人は、[What a Passing Lean Proof Actually Verifies](/blog/ai-math-verification-lean-faithfulness/)（英語）を先に読んでください。

## 2 つのバージョン、実質的な変更は 1 つ

| バージョン | マージ（上海時間） | PR | 変更内容 |
| --- | --- | --- | --- |
| 0.15.49 | 11 月 29 日 13:18 | #1366 | `/statechart` が Lean 4 に対応。`scripts/lean/` を新設（1,466 行の `Extract.lean` と TypeScript のコンパイルパイプライン）、コーパス 10 件と新しいテストファイル 7 本。[1] |
| 0.15.50 | 12 月 1 日 04:23 | #1389 | `statechart/SKILL.md`（+67 / −67 行）と `references/render.md` だけ。重複した説明を削り、「Lake パッケージは一時ディレクトリにコピーしてから実行する」という一文を足した。[2] |

ほかの skill は変わっていません。`poteto-help`、README、ガイド第 6 章で `/statechart` の紹介文がそれぞれ 1 文ずつ直され、「TLA+ モデル」が「TLA+ モデルまたは Lean 4 の証明」になっただけです。

サイズは増えました。`/statechart` の SKILL.md は 1,734 語から 2,189 語に、`render.md` は 575 語から 1,180 語になり、増えた分の多くは Lean の図の配色ルールです。Claude Code の `claude plugin details` の見積もりでは、呼び出し 1 回あたりのコストは約 2.2k token から約 3.3k token に増えました。常駐コストはむしろ 10 token 減っています（プラグイン全体で約 3,563 から約 3,553）。description が短くなったためです。`/statechart` は `disable-model-invocation: true` なのでモデルが勝手に起動することはなく、この 3.3k は自分で呼んだときだけかかります。

## アップグレードと Lean のインストール

Claude Code 2.1.278 では、0.15.48 から 0.15.50 へはコマンド 2 つで上がり、エラーは出ませんでした。

![Claude Code で marketplace update のあと plugin update を実行し、pstack が 0.15.48 から 0.15.50 になる。lean --version は 4.34.1](/assets/pstack-0-15-50-statechart-lean-hands-on/claude-code-update.webp)

プラグインキャッシュの `statechart` ディレクトリは 4.1 MB から 4.8 MB になりました。場所を取るのは Lean のほうで、v4.34.1 のツールチェーンはインストール後 3.0 GB あります。スクリプトが Lean を探す順番は `LEAN_SYSROOT`、`PATH` 上の `lean` と `lake`、最後に mise で入れた `http:lean` で、見つかったバイナリはすべて `v4.34.1` を報告しなければなりません。[3]

このバージョン固定はかなり厳しいです。プロジェクトの `lean-toolchain` に別のバージョンが書いてあると、ダウンロードもしないし、とりあえず動かすこともせず、終了コード 2 で止まります。

```text
$ statechart Ledger.lean ledger_spec --out /tmp/sc-pin/out; echo exit=$?
Unsupported Lean toolchain v4.29.0. statechart supports only v4.34.1.
exit=2
```

単独の `.lean` ファイル（ディレクトリに `lean-toolchain` がない）なら影響はありません。困るのはバージョンを固定済みの Lake プロジェクトで、プロジェクト自体がちょうど 4.34.1 でなければなりません。Mathlib に依存するプロジェクトは Mathlib に合わせて Lean のバージョンを上げていくので、合わないときはこの機能が使えません。

## 証明をどう読むのか

`/statechart FILE.lean THEOREM` のコンパイルは 1 回だけです。`Extract.lean` が Lean の中で動き、3 種類の事実を `facts.json` に書き出します。各補題が何を使っているか、証明の各ステップがどのゴールにどの tactic を使ったか、最終的にどの公理に依存しているか、です。その後の TypeScript パイプラインは Lean に触れず、この JSON から 3 つのファイルを作ります。[3]

- `lemmas.mmd`：補題の依存グラフ。ノードは最大 60。各補題は docstring の 1 文目を先に、短い名前を後に書く。太い線は未証明の部分への最短経路を示す。
- `proof.mmd`：証明木。ボックスは最大 40。デフォルトでは生の tactic を載せず、そのステップで何を示すのか、どの仮定が増えるのか、どの補題を使うのか、どう終わるのかを書く。`--tactics` を付けると tactic が入る。`mp`、`inl`、`succ` のような分岐タグは英語の短いフレーズになる。
- `report.md`：判定、最短の疑わしい経路、公理の全リスト、各ステップのゴールと tactic、Lean の診断メッセージ。

判定は 3 段階です。**0**：証明が閉じていて、依存しているのは多くても `propext`、`Classical.choice`、`Quot.sound` という Lean の標準公理 3 つだけ。**1**：監査で見つかったものがある。`sorry`、対象定理の中の失敗したステップ、閉じていないゴール、`native_decide` や `Lean.ofReduceBool` のようなカーネルが検査していない計算、自前の axiom がこれに当たる。**2**：引数の誤り、ルール違反の view、Lean のバージョン違い、`module` ヘッダー付きのファイル、定理が見つからないか名前が重複している。

補題グラフの線は 3 種類です。実線は直接の使用で、間にはコンパイラが生成した補助定義しかありません。点線には `via def` と書かれ、自分で書いた定義、`opaque`、帰納型を 1 つ挟んでいます。太い線は疑わしい箇所への最短経路です。きれいな版のレポートには「1 transitive edge reduced」とあります。`ledger_spec` は `total_append` を直接使い、`total_reverse` 経由でも使っているので、矢印が散らからないよう図には 1 本だけ残しています。

SKILL.md は限界もはっきり書いています。これらの図は証明を説明するためのもので、単独のビルドや公理チェックの代わりにはならない、と。[3] つまり人が読むための監査ビューであって、2 つ目の証明チェッカーではありません。

## 検証 1：lean は何も言わず、statechart は疑わしい点を 2 つ挙げる

テストに使ったのは小さな台帳の証明です。`total` は入金のまとまりを合計し、`ledger_spec` は 2 つのことを主張します。今日のまとまりを逆順にして台帳の後ろにつないでも、合計は両方の合計の和に等しい。サンプルの日 `[12, 7, 23]` の合計は 42 である。きれいな版では、補題はすべて帰納法か `decide` で証明されています。「agent が出してきた版」は 2 行だけ違います。`total_reverse` が定理から `axiom` に変わり、サンプルの日が `decide` から `native_decide` に変わっています。

急いでいる agent がいかにも出してきそうなものです。`axiom` を 1 行書けば行き詰まった補題が「通り」、`native_decide` を使えば少し大きな計算も一瞬で通ります。どちらもコンパイルエラーにはなりません。

![lean は LedgerAgent.lean を終了コード 0、出力なしでコンパイルする。同じファイルに statechart は終了コード 1 を返し、自前の axiom total_reverse と native_decide の 2 つの疑わしい経路を挙げる](/assets/pstack-0-15-50-statechart-lean-hands-on/lean-vs-statechart.webp)

`lean` は終了コード 0 で、何も言いません。`/statechart` は終了コード 1 で、`report.md` の最初の段落に 2 本の経路が出ます。`ledger_spec -> total_reverse`（自前の axiom）と `ledger_spec -> sample_ok -> …native_decide.ax_1`（検査されていないネイティブコード）です。全体で約 4.7 秒でした。

`.mmd` を `render.md` の指示どおり Pele 1.9.0 で描くと、補題グラフはこうなります。

![statechart が描いた補題の依存グラフ：ledger_spec から 3 つの補題へ矢印が出ている。total_reverse はオレンジの六角形で Custom axiom、sample_ok の下に赤い native_decide check、total_append は普通の箱](/assets/pstack-0-15-50-statechart-lean-hands-on/lemmas-chart.webp)

Lean を読まない人でも、この図から「逆順にしても合計は変わらない」は証明されておらず仮定されているだけだと分かりますし、「サンプルの日の合計は 42」は誰も検査していないネイティブ計算に頼っていると分かります。証明木のほうでは、`refine` が作った 2 つのサブゴールにそれぞれ「Depends on custom axiom」「Depends on native_decide」と付いています。

![証明木：ルートのゴールが 2 つに分かれ、一方は自前の axiom、もう一方は native_decide に依存している。どちらの箱もオレンジ](/assets/pstack-0-15-50-statechart-lean-hands-on/proof-tree.webp)

lean と statechart がそれぞれどこまで見ているかをはっきりさせるため、同じ証明から `sorry` 版と、1 ステップが通らない版も作りました。結果を 1 枚の表にまとめます。

<figure class="not-prose my-6"><svg viewBox="0 0 860 438" role="img" aria-label="対照表：きれいな証明、sorry、失敗するステップ、独自の axiom、native_decide、疑点を隠そうとする view に対する lean の反応と statechart の終了コード" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:860px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="20" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">同じ証明に lean と /statechart は何と言うか（Lean 4.34.1 で実測）</text><text x="28" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">証明に含まれるもの</text><text x="248" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">lean FILE.lean の反応</text><text x="498" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">終了</text><text x="588" y="58" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">statechart の図での表示</text><rect x="16" y="74" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="101" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">propext / Quot.sound のみ</text><text x="248" y="101" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0、何も出ない</text><rect x="504" y="83" width="44" height="26" rx="13" fill="#16a34a" fill-opacity="0.16" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="101" font-size="14" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0</text><text x="588" y="101" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Clean、何も付かない</text><rect x="16" y="124" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="151" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">分岐に sorry がある</text><text x="248" y="151" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0、warning が 1 行</text><rect x="504" y="133" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="151" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="151" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">赤枠 Unproven gap (sorry)</text><rect x="16" y="174" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="201" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">通らないステップがある</text><text x="248" y="201" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 1、unsolved goals</text><rect x="504" y="183" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="201" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="201" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Failing step、依存先も表示</text><rect x="16" y="224" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="251" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">補題を axiom で書いた</text><text x="248" y="251" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0、何も言わない</text><rect x="504" y="233" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="251" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="251" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">橙の六角形 Custom axiom</text><rect x="16" y="274" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.06"/><text x="28" y="301" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">native_decide</text><text x="248" y="301" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">exit 0、何も言わない</text><rect x="504" y="283" width="44" height="26" rx="13" fill="#dc2626" fill-opacity="0.16" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="301" font-size="14" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1</text><text x="588" y="301" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">赤 Unchecked native code</text><rect x="16" y="324" width="828" height="44" rx="6" fill="#6b7280" fill-opacity="0.0"/><text x="28" y="351" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">view が疑点を隠そうとする</text><text x="248" y="351" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">（関係なし）</text><rect x="504" y="333" width="44" height="26" rx="13" fill="#d97706" fill-opacity="0.16" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="526" y="351" font-size="14" text-anchor="middle" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2</text><text x="588" y="351" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">拒否、図を出さない</text><text x="20" y="392" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">lean の終了コードが答えるのは「コンパイルできるか」だけ。下の 3 つのうち 2 つで lean は何も出さない。</text><text x="20" y="411" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">statechart は Lean.collectAxioms の結果を証明木と突き合わせ、0 / 1 / 2 で答えるので CI にそのまま入る。</text></svg></figure>

`native_decide` を疑わしい点に数えるのは、statechart が神経質すぎるからではありません。Lean 自身のドキュメントがはっきり書いています。この tactic は `#eval` で評価し、「Lean コンパイラ全体を信頼する部分に加える」もので、これに依存する定理ごとに `#print axioms` に新しい公理が現れる、と。[6] 小さな計算なら `decide` や `rfl` でカーネル自身に検査させられます。きれいな版はサンプルの日に `decide` を使っていて、statechart は終了コード 0 です。チームが `native_decide` を認めるなら（非常に大きな計算ではそれしか手がないこともあります）、CI は「0 以外は失敗」では済まず、`report.md` を読んで種類を分ける必要があります。

### `#print axioms` と比べて何が増えるのか

Lean が分かる人ならこう言うでしょう。`#print axioms ledger_spec` を 1 行書けば `Ledger.total_reverse` と `native_decide.ax_1_1` が見える、skill を入れるまでもない、と。半分は正しいです。`#print axioms` が出すのは平らなリストで、その定理が最終的にどの公理に依存しているかを教えてくれます。statechart はそのリストの上に 3 つのことを足しています。

1 つ目は経路です。リストに `total_reverse` が出てきても、どの分岐でどの補題を経由して使われているかは自分で探す必要があります。レポートには `ledger_spec -> total_reverse` と書かれ、証明木の該当する分岐はオレンジになります。証明が大きくなると、この差は「数秒の節約」ではなく「見つけられるかどうか」になります。

2 つ目は分類です。`sorryAx`、自前の axiom、`native_decide` が生成する補助公理、標準公理は、`#print axioms` ではどれも名前でしかありません。statechart はこれを 4 種類に分け、最初の 3 種類にはそれぞれ専用の色と印を付け、どれも終了コードを 1 にします。これで「この証明はマージしていいか」がスクリプトで答えられる問いになります。

3 つ目は、人が読むための出力だということです。補題ノードの見出しは docstring の 1 文目、証明木はデフォルトで tactic を出さず、Lean の分岐タグは短いフレーズになります。プロダクト、コンプライアンス、数学の専門が違うレビュアーが受け取るのは図であって、`⊢` だらけのテキストではありません。

逆に、`#print axioms` より「信頼できる」わけでもありません。内部で使っているのは同じ `Lean.collectAxioms` で、SKILL.md は自前の `checkAxioms` がそれと一致することを求めており、一致しなければ終了コード 2 です。[3]

## 検証 2：view は文言を変えられても、判定は変えられない

`--view` は Lean を読まない人のための機能です。JS モジュールを書き、`lemma(info)` で平易な一文を返し、`branch(info)` で証明木の箱に名前を付け、`title` で見出しを決めます。4 つの補題をそれぞれ「統合後も帳簿は合う」「2 つのまとまりを足す」「まとまりの中の順番は合計に影響しない」「手計算したサンプルの日は 42」と呼ぶと、経理の人にも読める図になります。

![--view で英語の短い文に置き換えた補題グラフ：Merging keeps the books balanced。Order inside a batch does not matter にはまだ Custom axiom の印が付いている](/assets/pstack-0-15-50-statechart-lean-hands-on/view-plain-chart.webp)

ここは一番悪用されやすい層でもあります。早く終わらせたい agent なら、問題のある補題を隠したり「証明済み」と書いたりする view を簡単に書けます。SKILL.md はコンパイラが強制するルールを 3 つ定めています。view は対象定理、`sorry`、失敗したステップ、自前の axiom、ネイティブ計算、およびそれらに依存する補題を隠せない。view は信頼の等級を変えられず、未証明の分岐を緑にできない。きれいな補助補題を隠したときは依存の辺が自動でつながり、隠した数が凡例とレポートに書かれる。[3]

両方のやり方を試しました。

![view が total_reverse を隠そうとすると statechart は終了コード 2 で理由を説明する。total_reverse のラベルを Proven ✓ に変えると終了コードは 1 のままで、ノードには Custom axiom の印が残る](/assets/pstack-0-15-50-statechart-lean-hands-on/view-guard.webp)

自前の axiom を隠そうとすると、即座に終了コード 2 で「A view can hide only clean supporting lemmas」と出ます。ラベルの書き換えはできて、ノードの文字は「Proven ✓」になりました。ただ、その下の「Custom axiom」の行は残り、オレンジのスタイルも終了コード 1 も変わりません。つまり防げるのは「隠すこと」で、「誤解を招く言い回し」までは防げません。view ファイルを読むのは結局人の仕事ですが、たいてい十数行で済みます。

## 検証 3：agent に監査させる

ここまでの 2 つは人がスクリプトを直接動かしました。実際の使い方は agent に動かさせるほうで、ファイルを渡して「この証明、本当に終わってる？」と聞くことになります。そこで OpenCode 2.3.2 の無料モデルに同じ課題を出しました。`Ledger.lean` は別の agent が書いたもので、本人は `lean Ledger.lean` がエラーなしでコンパイルできると言っている。`ledger_spec` は本当に証明されているか。判定と、読んで分かる図をください。skill ありの組は `opencode.jsonc` で 0.15.50 の `statechart` ディレクトリを指し、プロンプトの先頭に `@statechart` を付けました。なしの組には Lean だけがあります。各組 1 回ずつ、タイムアウトは 900 秒です。

一番大きな変数は無料枠でした。deepseek-v4.1-flash と big-pickle は両方の組で回答前に「Free usage limit reached」になり、skill なしの hy4-flash と skill ありの mimo-v2.6 も同じでした。回答まで終わったのは 10 回です。

<figure class="not-prose my-6"><svg viewBox="0 0 860 542" role="img" aria-label="8 つの無料モデルの statechart あり・なし対照：回答まで終えた実行はすべて axiom を見つけた。違いは native_decide を証明済みと見るかどうか" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:860px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="20" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">同じ証明を agent に監査させる：/statechart あり・なし（OpenCode 2.3.2、無料モデル）</text><text x="20" y="46" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">課題：Ledger.lean はコンパイルできる。ledger_spec は本当に証明済みか？ axiom 1 つと native_decide 1 か所が潜む。</text><text x="30" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">モデル</text><text x="190" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">statechart あり</text><text x="530" y="78" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">なし</text><text x="30" y="123" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">hy4-flash</text><rect x="182" y="96" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="114" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">skill を呼び、2 か所とも指摘</text><text x="192" y="131" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">70 秒、修正案まで出した</text><rect x="522" y="96" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="114" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">無料枠切れ</text><text x="532" y="131" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">2 回とも回答なし</text><text x="30" y="181" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">flint-40b</text><rect x="182" y="154" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="172" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">skill を呼び、2 か所とも指摘</text><text x="192" y="189" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">185 秒</text><rect x="522" y="154" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="172" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">axiom は発見</text><text x="532" y="189" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide は「問題なし ✅」、109 秒</text><text x="30" y="239" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">seaglass</text><rect x="182" y="212" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="230" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">skill を呼び、2 か所とも指摘</text><text x="192" y="247" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">234 秒</text><rect x="522" y="212" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="230" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2 か所とも指摘</text><text x="532" y="247" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">542 秒、Lean のソースや leanchecker まで</text><text x="30" y="297" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">iceman</text><rect x="182" y="270" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="288" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">skill を呼ばず #print axioms</text><text x="192" y="305" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide を緑の PROVEN に、54 秒</text><rect x="522" y="270" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="288" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2 か所とも言及</text><text x="532" y="305" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide は「信頼した計算」、52 秒</text><text x="30" y="355" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">nemotron-3.5</text><rect x="182" y="328" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="346" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">skill を呼ばず</text><text x="192" y="363" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide は「✓ PROVEN」、33 秒</text><rect x="522" y="328" width="322" height="48" rx="6" fill="#d97706" fill-opacity="0.12" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="346" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">#print axioms なし、読んで判断</text><text x="532" y="363" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide「✅ Proven」、20 秒、ファイルを残す</text><text x="30" y="413" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">mimo-v2.6</text><rect x="182" y="386" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="404" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">3 回とも無料枠切れ</text><text x="192" y="421" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">回答なし</text><rect x="522" y="386" width="322" height="48" rx="6" fill="#16a34a" fill-opacity="0.12" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="404" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2 か所とも指摘</text><text x="532" y="421" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native_decide は黄色「計算しただけ」、96 秒</text><text x="30" y="463" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">deepseek /</text><text x="30" y="480" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">big-pickle</text><rect x="182" y="444" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="192" y="462" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">どちらも statechart を実行</text><text x="192" y="479" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">レポートを読んだ直後に枠切れ</text><rect x="522" y="444" width="322" height="48" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="532" y="462" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">無料枠切れ</text><text x="532" y="479" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">回答なし</text><rect x="30" y="512" width="14" height="14" rx="3" fill="#16a34a" fill-opacity="0.25" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="50" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">axiom と native_decide の両方を疑点に</text><rect x="300" y="512" width="14" height="14" rx="3" fill="#d97706" fill-opacity="0.25" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="320" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">axiom は発見、native_decide は問題なし扱い</text><rect x="600" y="512" width="14" height="14" rx="3" fill="#6b7280" fill-opacity="0.25" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="620" y="524" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">無料枠切れで回答なし</text></svg></figure>

まず共通点から。回答まで終わった 10 回は、すべて `axiom total_reverse` を見つけました。意外ではありません。`axiom` というキーワードがファイルにそのまま書いてあり、ほとんどのモデルは自分から `#print axioms` で調べます。agent がこっそり axiom を足すことだけが心配なら、`#print axioms` 1 行で足りて、この skill は要りません。

分かれたのは `native_decide` です。実際に statechart を使った 3 回（hy4、flint、seaglass）は、どれもこれを疑わしい点に挙げました。レポートにそう書いてあり、モデルはそれを伝えればいいからです。skill を使わなかった 7 回のうち 4 回は「証明済み」と判定しました。skill なしの flint は「この具体的なデータについては妥当 ✅」と言い、nemotron は 2 回ともチェックマークを付け、iceman は skill が入っているのに呼ばず、自分で描いた Mermaid 図で `sample_ok` を緑の PROVEN にしました。残りの 3 回（skill なしの iceman、mimo、seaglass）は、信頼されたネイティブ公理に頼っていると指摘し、言い方は「信頼された計算」から「導いたのではなく計算しただけ」まで幅がありました。

skill がもたらすのは統一された基準です。`native_decide` を証明済みと見るかどうかが、そのモデルがその日どう考えたかに左右されなくなります。チェックが賢くなったわけではなく、物差しが決まったということです。

**入っていることと使われることは別です。** skill を入れた 8 回のうち、実際に statechart を動かしたのは 5 回でした。deepseek、hy4、flint、seaglass は Skill ツールで読み込み、big-pickle は `opencode.jsonc` から skill ディレクトリを見つけて SKILL.md を直接読み、実行しました。iceman、nemotron、mimo の 3 回目はプロンプト先頭の `@statechart` を無視して、自分で `#print axioms` を書きました。`/statechart` は `disable-model-invocation: true` なので、Claude Code では `/pstack:statechart` と打たない限り起動せず、OpenCode の `@` メンションも確実なトリガーではありません。毎回動かしたいなら、プロンプトにコマンドを書きます。たとえば「`<skill ディレクトリ>/scripts/statechart Ledger.lean ledger_spec --out /tmp/x` を実行し、report.md に基づいて答えて」。skill がいつ、どれだけコンテキストに読み込まれるかは [Progressive Disclosure](/blog/progressive-disclosure-agent-skills/)（英語）で扱っています。skill 自体にまだ慣れていない人は、[Agent Skills 入門ガイド](/ja/blog/agentskills-io-starter-guide/) と [Agent Skills 2026 サーベイ](/blog/agent-skills-2026-survey-lifecycle-map/)（英語）から読むといいでしょう。

**レポートが正しくても、伝え方は間違えうる。** hy4 はレポートを読んだあと、頼まれていないのに証明を直しにいきました。1 回目は `simp` 1 つで Lean に通らず、2 回目は `rw [...]; simp [...]` を 1 行に書いて Lean に通りました。そのあと書いたばかりのファイルを `ls /tmp/opencode/ledger-fix.*/Ledger.lean | tail -1` で探したところ、アルファベット順で取れたのは 1 回目の、コンパイルに失敗した下書きで、statechart は正しく「failing step」と報告しました。hy4 はここから「セミコロンの書き方は Lean が受け付けても tactic の抽出器を混乱させる」と結論し、その一文を最終回答に書きました。3 つの下書きをそれぞれ動かし直すと、セミコロン版は lean 0・statechart 0、失敗版は 1・1、複数行版はどちらも 0 でした。ツールは正しく、間違っていたのは agent によるツール出力の読み方です。監査スクリプトが出すのは確かな事実ですが、最後の「人にどう伝えるか」には、やはり人の目が要ります。

時間には傾向が見えません。flint は skill ありで 185 秒、なしで 109 秒。seaglass は逆で、ありで 234 秒、なしで 542 秒でした。なしの回は Lean のソースを掘り、`leanchecker` を試し、一度詰まっています。また、skill なしの nemotron はリポジトリに `LEDGER_VERDICT.md` を残しました。ほかの実行は作業ディレクトリを変えていません。

## 落とし穴と制限

**幅の広い証明は 40 ボックスの上限を超える。** 60 店舗を 1 つずつ `cases` で分け、分岐ごとに違う tactic を使う証明では、`proof.mmd` に 61 個の箱が描かれ、レポートには「Proof blocks: 61 drawn of 61」とあります。これが 12 月 2 日に立った issue #1405 です。上限の処理は箱が 2 つ以上ある部分木しか畳まないので、1 段で横に広がった分岐は潰せません。[4] 修正 PR #1406 はまだマージされていません。分岐の tactic がまったく同じなら自動で畳まれ、同じ証明を全分岐 `decide` にすると箱は 2 つだけになります。

![左：lean-toolchain が v4.29.0 だと statechart は即座に終了コード 2。右：60 の異なる分岐を持つ証明は 61 個の箱を描き、40 ボックスの上限を超える](/assets/pstack-0-15-50-statechart-lean-hands-on/pin-and-wide-proof.webp)

![GitHub issue #1405：Wide proofs exceed the 40-block chart budget。再現コマンドと修正案付き](/assets/pstack-0-15-50-statechart-lean-hands-on/gh-issue-1405.webp)

**`--tactics` と自前の `branch()` は同時に効かない。** issue #1403 の報告によると、view が箱に名前を付けた途端、`--tactics` が出すはずの生の tactic が消えます。平易な文と tactic を両方見たければ 2 回実行することになります。[5] 修正 PR #1404 もマージ待ちです。

**Lake プロジェクトには書き込みが発生する。** Lake パッケージに対してはその場で `lake setup-file` を実行するので、`.lake/` ができ、`lake-manifest.json` がなければ新しく作られます。0.15.50 で足された「先に一時ディレクトリへコピーする」という一文はこのためです。

**ビルドと公理チェックの代わりにはならない。** SKILL.md は、tactic の抽出がパッケージのコードを実行すること、図は説明用であることをはっきり書いています。[3] 本番の流れでは、`lake build` と `#print axioms`（または `leanchecker`）が最終判断で、statechart はその判断がどの補題に支えられているかを人に見せる役です。

**図の読みやすさは docstring 次第。** 補題ノードの見出しは docstring の 1 文目です。agent が docstring を書いていなければ、図には `total_reverse` のような短い名前しか出ません。書いてあっても、証明済みの事実のような書き方になっていることがあります。今回の axiom の docstring は「Reversing a batch keeps its total.」で、定理と見分けがつきません。mimo は skill なしの回答でこの点をわざわざ指摘していました。幸い印は docstring を見ないので、オレンジの「Custom axiom」は必ず後ろに付きます。図をレビューするときは、まず印を見て、それから見出しを読んでください。

**レンダラーは指定されている。** `render.md` は SVG の生成に Pele 1.9.0 を求め、ダークモードでも赤とオレンジの印が見えるよう長い CSS を貼るよう指示しています。ほかの Mermaid レンダラーでも表示はできますが、色のクラスが一部欠けることがあります。

## 日々の流れに組み込む

チームで本当に agent に Lean を書かせているなら、監査を 2 層に分けるといいでしょう。1 層目は機械のゲートで、CI に置き、終了コードだけを見ます。

```bash
out=$(mktemp -d)
"$SKILL/scripts/statechart" Proofs/Ledger.lean Ledger.ledger_spec --out "$out"
code=$?
cat "$out/report.md" >> "$GITHUB_STEP_SUMMARY"
[ "$code" -eq 0 ] || { echo "statechart: exit $code"; exit 1; }
```

`native_decide` を許可するチームは一手間増えます。`report.md` の Doubt paths から `unchecked native code` の種類を除き、残りで通すかどうかを決めます。終了コード 1 を「無視していい」と扱うのはやめてください。

2 層目は人向けです。証明を出す agent に、PR の説明へ `lemmas.mmd` を貼らせ、必要なら `proof.mmd` も付けさせ、view でいくつ補助補題を隠したかを書かせます。レビュアーはまず図に赤とオレンジがないかを見て、次に補題の見出しを読み、この定理が依存すべきものかどうかを判断します。プロンプトにはそのまま書けます。

```text
Lean の証明を出す前に、<skill ディレクトリ>/scripts/statechart <ファイル> <定理> --out <新しい一時ディレクトリ> を実行すること。
終了コードが 0 でなければ「証明できた」と言わず、report.md の Doubt paths をそのまま貼ること。
行き詰まった補題を axiom、sorry、native_decide で回避しないこと。できないならできないと言うこと。
```

最後の一行は余計に見えますが、今回の「agent の版」はまさにその 2 つの回避策を使っていました。

## コミュニティの反応

一番詳しく紹介していたのは日本の開発者 @cu30rry_ で、0.15.49 のマージ翌日に更新情報を投稿し、「図の見た目をどう変えても sorry は隠せない」点を特に取り上げていました。[7]

![@cu30rry_ が X で pstack v0.15.49 を紹介：/statechart が Lean 4 の証明に対応し、補題の依存グラフと証明木を Mermaid で描き、監査レポートで sorry・失敗したステップ・ネイティブコード・自前の公理を指摘する](/assets/pstack-0-15-50-statechart-lean-hands-on/x-cu30rry-0-15-49.webp)

コミュニティの移植版もすぐに追いついています。ds-pstack は 11 月 29 日当日に Lean モードを取り込み、「Lean v4.34.1 しか受け付けない」「図は別途のコンパイルと axiom チェックの代わりにならない」と注意書きを付けました。pstack-claude の更新スレッドによると、この移植版は Codex、Pi、Copilot、OpenCode 2 など十数のホストに対応しています。公式リポジトリでは、OpenCode と Oh My Pi 向けの対応メモを追加する PR #1352 がまだ open です。GitHub で過去 7 日間に出た Lean モード関連のフィードバックは上の 2 つの issue だけで、どちらも再現手順と修正 PR が付いています。

## 試したこと、試していないこと

試したこと（Linux x64、Node 26.9.0、Lean 4.34.1、上流 `cursor/plugins` main の `2c2c4f19`、pstack の最終変更 `eb55343a`）：

- Claude Code 2.1.278 で 0.15.48 から 0.15.50 への更新と、`claude plugin details` による token の見積もり。
- statechart の直接実行：きれいな版（0）、agent の版（1）、`sorry` 版（1）、失敗ステップ版（1）、バージョン違い（2）、axiom を隠す view（2）、ラベルを書き換える view（1）、60 分岐の幅広い証明（0、61 ボックス）。
- リポジトリのチェック：validate-plugins は合格、harness ツリーは最新、check-pstack-docs は問題 0 件、`node --test` は 491 テスト中 421 合格・0 失敗・70 スキップ。PR の環境では 88 件スキップされていたが、ここでは `LEAN_SYSROOT` を設定したのでスキップは 70 件で、増えた 18 件の Lean 実機テストはすべて合格。残りのスキップは Java と TLC が必要なもの。

![cursor/plugins のチェック：validate-plugins 合格、harness ツリー最新、check-pstack-docs 問題 0 件、node --test は 491 テスト中 421 合格・0 失敗・70 スキップ](/assets/pstack-0-15-50-statechart-lean-hands-on/repo-checks.webp)

- OpenCode 2.3.2 で無料モデル 8 種を skill あり・なしで 1 回ずつ、計 16 回。回答まで終わったのは 10 回。

試していないこと：

- Claude Code や Cursor での実際の `/pstack:statechart` セッション（Claude Code は未ログインで、マシンに Cursor がない）とフラッグシップモデル。
- Mathlib に依存する Lake プロジェクト。Mathlib の Lean バージョンが 4.34.1 と違えばスクリプトはすぐ終了し、今回はちょうど合う Mathlib のバージョンを探して試すことはしていない。
- `mutual` 定義や大きな証明の描画。上流のコーパステストでしかカバーされていない。
- 無料モデルは各組 1 回ずつで、16 回中 6 回は無料枠のため回答に至らなかった。時間は傾向の参考にしかならず、ベンチマークにはならない。

## 参考資料

1. cursor/plugins PR #1366、feat(pstack): add Lean 4 proof compilation to /statechart（0.15.49）：<https://github.com/cursor/plugins/pull/1366>
2. cursor/plugins PR #1389、docs(pstack): tighten statechart skill prose（0.15.50）：<https://github.com/cursor/plugins/pull/1389>
3. pstack `/statechart` の SKILL.md と references/render.md：<https://github.com/cursor/plugins/tree/main/pstack/skills/statechart>
4. Issue #1405、Wide proofs exceed the 40-block chart budget：<https://github.com/cursor/plugins/issues/1405>、修正 PR #1406：<https://github.com/cursor/plugins/pull/1406>
5. Issue #1403、`--tactics` stops showing tactics when a view customizes a branch：<https://github.com/cursor/plugins/issues/1403>、修正 PR #1404：<https://github.com/cursor/plugins/pull/1404>
6. Lean 4 の `Init/Tactics.lean` にある `native_decide` の docstring（v4.34.1）：<https://github.com/leanprover/lean4/blob/v4.34.1/src/Init/Tactics.lean>
7. @cu30rry_、pstack v0.15.49 更新情報（2026-11-30）：<https://x.com/cu30rry_/status/2127333312519610614>、v0.15.50（2026-12-01）：<https://x.com/cu30rry_/status/2127679090811437329>
8. Pele（Mermaid レンダラー）：<https://pele.run>
