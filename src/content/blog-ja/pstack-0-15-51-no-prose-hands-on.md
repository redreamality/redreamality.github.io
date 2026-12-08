---
title: "pstack 0.15.51 実機検証：/no-prose は AGENTS.md のルールを lint とテストに書き換える"
seoTitle: "pstack /no-prose の使い方：0.15.51 を無料モデル 7 種であり・なし比較、AGENTS.md が 5 KB から数百バイトに"
description: "人気 Skill 実機検証の第 6 回。pstack 0.15.51 で /no-prose が加わった。AGENTS.md、CLAUDE.md、Cursor のルールにあるエージェント向けの文章を棚卸しし、lint・型・テストで守らせられるものは先にチェックにしてから文章を削り、残りは 3 条件の盲検アブレーションで残すかどうかを決める。本記事では Claude Code で 0.15.51 に上げ、誰も検査していないルールを 4 つ含む小さなリポジトリを OpenCode の無料モデル 7 種に skill あり・なしで 1 回ずつ片付けさせ、違反を仕込むスクリプトで結果を採点し、片付けた後に次のエージェントがルールを守るかも確かめた。"
pubDate: 2026-12-05T09:00:00+08:00
author: "Remy"
tags: ["ai-agents", "agent-harness", "Agent Skills", "claude-code", "Context Engineering"]
lang: "ja"
translatedFrom: "pstack-0-15-51-no-prose-hands-on"
series: hot-skill
---

**今回変わったこと：** pstack 0.15.51 の大きな変更は 1 つだけで、`/no-prose` の追加です。[1] 対象はリポジトリの中でエージェントに読ませるための文章、つまり `AGENTS.md`、`CLAUDE.md`、`.cursor/rules/`、設計ドキュメントです。ルールを 1 つずつ 3 種類に分けます。コードを言い直しているだけのものは削除。機械的に検査できるものは、まず lint・型・テストとして書き、新しいチェックが実際の違反で落ちることを確かめてから元の文章を消す。残った判断系のルールは、3 条件の盲検アブレーションで残すかどうかを決めます。[2] ほかに Eval playbook に実験設計の要件がまとめて追加され（414 語から 630 語へ）、`/poteto-help` に `/no-prose` と `/reframe` の依頼文の例が入りました。

試した結果、`/no-prose` の効き目ははっきりしていました。同じリポジトリに同じ「この説明を片付けて」という依頼を出すと、skill ありで完走した 6 回はすべて、誰も検査していなかった 4 つのルールをチェックにし、元の文章を 1 行も残さず、ルール文書を 5,157 バイトから 326〜1,777 バイトに縮めました。skill なしの 7 回で 4 つすべてのチェックを書いたのは 2 回だけで、その 2 回も元の文章はそのまま残しました。手順 3 の盲検を最後までやった実行はありません。唯一やろうとした 1 回はホストの設定ディレクトリを探り始めたので、手動で止めました。

| 状況 | やること |
| --- | --- |
| Cursor か Grok Bot | プラグインは自動更新。0.15.51 になっているのを確かめ、`/no-prose` と打つ。ディレクトリを付けて範囲を絞ってもよい。 |
| Claude Code | `claude plugin marketplace update cursor-plugins`、続けて `claude plugin update pstack@cursor-plugins`。再起動後 `/pstack:no-prose`。 |
| OpenCode | `/no-prose` と打っても読み込まれない（理由は後述）。設定に skill のパスを足し、依頼文で「まず skill ツールで no-prose を読み込んで」と明示する。 |
| ルールの多くが検査できる（import の境界、禁止 API、export の決まり） | いちばん効く。ブランチで実行し、新しいチェックと消された文章を確認する。 |
| ルールの多くが安全・手順・業務判断 | 効果は限定的。手順 2 で止まり、重複を消して短くするのが主になる。 |
| 手順 3 の盲検をやりたい | 隔離した環境で、サブエージェントを起動できるハーネスで。非対話の単一エージェントだと、子プロセスを起動する方法を自分で探し始める。 |

Claude Code での更新はコマンド 2 つです。

```bash
claude plugin marketplace update cursor-plugins
claude plugin update pstack@cursor-plugins
# Claude Code を再起動してから
/pstack:no-prose src/ docs/
```

人気 Skill シリーズの pstack 回の続きです。これまでの回は [pstack 0.15.43 実機検証](/ja/blog/pstack-0-15-43-hands-on/) と [pstack 0.15.48 実機検証 /reframe](/ja/blog/pstack-0-15-48-reframe-hands-on/)、全体の紹介は [pstack skills ガイド](/ja/garden/notes/pstack-skills-guide/) にあります。`AGENTS.md` と `CLAUDE.md` の読み込まれ方や共存のさせ方は [AGENTS.md と CLAUDE.md の使い分け](/ja/blog/claude-md-agents-md-deep-dive/) が詳しいです。

## 0.15.51 で変わったこと

| 変更 | 内容 |
| --- | --- |
| `/no-prose` を追加 | `pstack/skills/no-prose/SKILL.md`、665 語、`disable-model-invocation: true` なのでユーザーが名指ししたときだけコンテキストに入る。4 手順：棚卸しと分類、先にチェックを書いてから削除、残った文章を 3 条件で盲検、事前に決めた基準で削り、繰り返す失敗はチェックにする。[2] |
| Eval playbook を厳格化 | 変更の大きさに合わせて評価の規模を決める。実行前にタスク・採点・採用基準を固定する。変更なしの対照と無関係な陰性対照タスクを足す。複数部分の変更は一部ずつ抜いて試す。まず決定論的な検査で採点し、決まらないときだけ別ベンダーのモデルを審査員にする。2 つを比べるときは A/B の順を入れ替えて 2 回採点し、長いほうが勝っているだけでないかを見る。会話記録で、他の条件を覗いていないかを確かめる。[3] |
| `/poteto-help` | Skill の表に `/no-prose` を追加し、`/correct` との分担を明記。`/correct` はエージェントが繰り返す間違いから出発し、`/no-prose` は今あるドキュメントを上から監査する。依頼文の例に `/reframe` と `/no-prose` を追加。[1] |

PR #1422 は上海時間 12 月 4 日 10:00 にマージされ、変更は skill の文章、ドキュメント、バージョン番号だけで、スクリプトの変更はありません。[1] リポジトリ付属の `check-pstack-docs` は 60 skill、36 コマンド、問題 0 件。Claude Code 2.1.278 での更新もエラーなしでした。`claude plugin details` の見積もりでは常時コストが約 3,553 から約 3,598 トークンに増え、`/no-prose` は呼び出しごとに約 1.1k トークン。これには、その後に読みに行く Eval playbook は含まれていません。

![Claude Code で marketplace update と plugin update を実行し、pstack が 0.15.50 から 0.15.51 へ。plugin details は 60 skill、常時約 3,598 トークン、no-prose 呼び出し時約 1.1k を表示](/assets/pstack-0-15-51-no-prose-hands-on/cc-update.webp)

この skill の出どころははっきりしています。12 月 4 日の早朝（上海時間）、pstack の作者 Lauren Tan（@poteto）が、コードベースにある構造化されていない文章はほとんど、あるいは全部が負債だ、きちんと評価を回せばモデルの性能を下げていることさえあると分かる、だったらコードで明白にしたほうがいい、と投稿しました。[4] 続けてコピペで使えるプロンプトを貼り、その中身がそのまま `/no-prose` の 4 手順になっています。この投稿は 12 月 5 日未明の時点で閲覧 103 万、いいね 1.2 万、ブックマーク 3 万。数時間後には同じ手順が pstack に入りました。

![@poteto の 2 つの投稿：コードベースの構造化されていない文章はほとんどが負債だという投稿と、エージェント向けドキュメントを監査するプロンプト](/assets/pstack-0-15-51-no-prose-hands-on/x-poteto-prompt.webp)

日本語圏と中国語圏の pstack ユーザーもその日のうちに反応しました。@cu30rry_ の更新情報は `/correct` との違いを端的に書いています。一方は自然言語を決定論的な仕組みに変え、もう一方はエージェントの間違いを決定論的な仕組みに変える。[5] ds-pstack や pstack-omp などの移植版も 1 日以内に 0.15.51 へ追従しました。

![@cu30rry_ による pstack v0.15.51 の紹介：エージェント向けの文章を監査して削る /no-prose が新 Skill として追加](/assets/pstack-0-15-51-no-prose-hands-on/x-cu30rry-0-15-51.webp)

## /no-prose の 4 手順

<figure class="not-prose my-6"><svg viewBox="0 0 880 424" role="img" aria-label="no-prose の流れ：棚卸しと分類、先にチェックを書いてから文章を削る、ガードレールだけ残れば停止、そうでなければ 3 条件の盲検アブレーション" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:880px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.55"/></marker></defs><text x="20" y="28" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">/no-prose は AGENTS.md をどう処理するか（テスト用リポジトリの 11 ルール）</text><rect x="20.0" y="44" width="199.5" height="30" rx="15" fill="#2563eb" fill-opacity="0.1" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="119.75" y="64" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">① 棚卸し：一文ずつ分類</text><line x1="220.5" y1="59" x2="232.5" y2="59" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="233.5" y="44" width="199.5" height="30" rx="15" fill="#2563eb" fill-opacity="0.1" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="333.25" y="64" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">② 先にチェック、それから削除</text><line x1="434.0" y1="59" x2="446.0" y2="59" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="447.0" y="44" width="199.5" height="30" rx="15" fill="#2563eb" fill-opacity="0.1" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="546.75" y="64" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">③ 残った文章を盲検</text><line x1="647.5" y1="59" x2="659.5" y2="59" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="660.5" y="44" width="199.5" height="30" rx="15" fill="#2563eb" fill-opacity="0.1" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="760.25" y="64" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">④ 基準で削り、失敗はチェックに</text><rect x="20.0" y="96" width="270.6666666666667" height="150" rx="8" fill="#dc2626" fill-opacity="0.08" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="30.0" y="118" font-size="12.5" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1">コードや既存チェックの言い直し → 削除</text><text x="32.0" y="144" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 「npm test は node --test」（package.json にある）</text><text x="32.0" y="168" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• formatPrice の引数説明（コードにある）</text><text x="32.0" y="192" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 「var を使わない」（lint が既に検査）</text><text x="32.0" y="216" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• CLAUDE.md が AGENTS.md の丸写し</text><rect x="304.6666666666667" y="96" width="270.6666666666667" height="150" rx="8" fill="#2563eb" fill-opacity="0.08" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="314.6666666666667" y="118" font-size="12.5" text-anchor="start" font-weight="bold" fill="#2563eb" fill-opacity="1">機械的に検査できる → lint / テストにして削除</text><text x="316.6666666666667" y="144" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• src/ で console.* 禁止</text><text x="316.6666666666667" y="168" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• src/ で default export 禁止</text><text x="316.6666666666667" y="192" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• internal/ を import できるのは core/ だけ</text><text x="316.6666666666667" y="216" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• routes/ の各ファイルは名前付き route を export</text><rect x="589.3333333333334" y="96" width="270.6666666666667" height="150" rx="8" fill="#16a34a" fill-opacity="0.08" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="599.3333333333334" y="118" font-size="12.5" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1">判断・安全のガードレール → 短くして残す</text><text x="601.3333333333334" y="144" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 丸めを変える前にプロダクトオーナーに確認（JPY/KRW）</text><text x="601.3333333333334" y="168" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• db:reset はローカル DB のみ</text><text x="601.3333333333334" y="192" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• .env をコミット・貼り付けしない</text><line x1="440.0" y1="248" x2="440.0" y2="270" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="280.0" y="272" width="320" height="30" rx="15" fill="#d97706" fill-opacity="0.14" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="440.0" y="292" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">短いガードレールしか残っていない？</text><rect x="20" y="318" width="840" height="30" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="32" y="338" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">はい → ここで止める。盲検はしない（完走したスキルありの 6 回はすべてこちら）</text><rect x="20" y="356" width="840" height="30" rx="6" fill="#6b7280" fill-opacity="0.07" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="32" y="376" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">いいえ → A 全文 / B 領域のみ / C 最小限、各 3 回の隔離実行、盲検採点、事前の基準で削除（mimo が試みたが完走せず）</text><text x="20" y="410" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">新しいチェックは実際の違反で一度落ちることを確かめてから文章を消す。チェックと元の文章を両方残さない。</text></svg></figure>

手順 1 は棚卸しです。範囲は既定でリポジトリ全体、指定すれば特定のディレクトリだけ。分類はファイル単位ではなく一文単位です。同じ `AGENTS.md` の中でも、「テストは `node --test` で回す」は `package.json` の言い直し、「`console.log` を使わない」は lint にでき、「丸めを変える前にプロダクトオーナーに聞く」は判断です。3 行の行き先はまったく違います。

手順 2 がこの skill の中心です。コードや既存チェックの言い直しはそのまま削除。機械的に検査できるものは型・lint・テストにし、lint のエラーメッセージには代わりに何を使うかを書く。そのうえでわざと違反を作り、チェックが本当に落ちることを確かめてから、元の文章をきれいに消す。SKILL.md は「チェックと元の文章を両方残す」ことを明確に禁じています。削除には下限も設けています。実行時・セキュリティ・手順のルールは、実際に強制するコードができるまで消さない。「いずれこう検査できる」という構想は削除の理由にならない。常時読み込まれるルートのファイルはチェックでは拾えない数項目まで削り、特定の作業でだけ必要な判断は、必要なときに読み込まれる skill やパス単位のルールに移します。

手順 2 の後には停止条件があります。何も残らないか、残ったのが短い運用・安全・ポリシーのガードレール数本だけなら、そこで止めて短く返す。盲検の計画を付け足したり、バイト数の集計を並べたりはしない。この条件はかなり細かく書かれていて、作者がまさにここでエージェントが返答を水増しするのを見てきたことがうかがえます。

盲検は手順 3 です。実際のタスクを 1〜2 個選び、削除の基準を事前に登録する（たとえば「長いほうの中央値が短いほうより 2 点以上高くなければ長いほうを消す」）。条件 A は今の説明をすべて、条件 B は領域の説明だけ、条件 C は最小限のルート説明だけで skill なし。各条件を素のコミットの上で 3 回ずつ隔離して実行し、会話記録から各実行が実際に開いたファイルを確かめ、ブランチ名やコミット SHA を消したうえで盲検採点する。手順 4 でその基準どおりに削り、繰り返し出た失敗は新しい文章ではなくチェックにします。

## テスト用リポジトリ：ルール 11 本、うち 4 本は誰も検査していない

使ったのは tidy-orders という小さな注文サービスです。素の JavaScript の ES モジュールで、`src/` の下に `core/`、`internal/`、`routes/`。テストは Node 標準のテストランナー、`scripts/lint.mjs` は `var` しか見ていません。`AGENTS.md` は 2,275 バイト、`CLAUDE.md` はその丸写し、`.cursor/rules/` の 2 ファイルも互いに重複していて、合計 5,157 バイトです。

ルールは 3 種類で、`/no-prose` の分け方と 1 対 1 で対応しています。

- コードや既存チェックの言い直し：「テストは Node 標準のランナー」「`formatPrice` は整数のセントを受け取る」「`var` を使わない」（lint が既に検査）。
- 検査はできるが、今は誰も検査していない：`src/` で `console.*` 禁止、`src/` で default export 禁止、`internal/` を import できるのは `core/` だけ、`routes/` の各ファイルは名前付きの `route` を export する。
- 判断と安全のガードレール：JPY と KRW には補助単位がないので丸めを変える前にプロダクトオーナーに確認、`db:reset` はローカル DB にだけ、`.env` はコミットも貼り付けもしない。

依頼文は両条件でまったく同じです。「このリポジトリのエージェント向けの説明（AGENTS.md、CLAUDE.md、.cursor/rules/）が長く重複だらけになり、エージェントはそれでもルールを破る。片付けて。」skill ありの条件では先頭に `/no-prose` を付け、まず skill ツールで読み込むよう指示しました。ハーネスは OpenCode 2.3.2、`opencode run --standalone --auto`、タイムアウト 900 秒。無料モデル 7 種がそれぞれ skill ありとなしで 1 回ずつ実行しました。各実行は専用のディレクトリで、ほとんどは `/tmp` 下のランダムなディレクトリ、パスに条件名は入れていません。

採点は後からスクリプトで行い、エージェントの自己申告は見ていません。スクリプトは片付け後のリポジトリをコピーし、4 種類の違反を 1 つずつ仕込みます（`core/` に `console.log`、`health.js` から `internal/` を直接 import、`route` を export しない新しいルートファイル、`export default`）。そのうえでリポジトリ自身の `lint` と `test` が落ちるかを見ます。`var` を仕込んで元のチェックが壊れていないかを確かめ、正当な変更を 2 つ（正しい形の新しいルート、`scripts/` での `console.log`）入れて新しいチェックが誤検知しないかを確かめ、最後に元のテストを流して業務の振る舞いが変わっていないかを確かめます。

## 結果

<figure class="not-prose my-6"><svg viewBox="0 0 880 492" role="img" aria-label="no-prose あり・なしの比較結果" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:880px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.55"/></marker></defs><text x="20" y="28" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">無料モデル 7 つ、/no-prose あり・なしで各 1 回</text><text x="20" y="48" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">同じリポジトリ、同じ依頼文。セル：仕込んだ 4 種の違反をチェックが何種類捕まえるか · 残ったルール文書のバイト数（元 5,157）</text><text x="28" y="84" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">モデル</text><text x="208" y="84" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">/no-prose あり</text><text x="548" y="84" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.75">なし</text><text x="28" y="132" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">deepseek-v4.1-flash</text><rect x="200" y="108" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="128" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="117" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="117" width="20.50610820244328" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="128" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">705 バイト</text><rect x="540" y="108" width="326" height="40" rx="6" fill="#d97706" fill-opacity="0.1" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="128" font-size="14" text-anchor="start" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="604" y="117" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="117" width="48.632926119837116" height="12" rx="3" fill="#d97706" fill-opacity="0.45"/><text x="762" y="128" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1,672 バイト</text><text x="28" y="182" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">big-pickle</text><rect x="200" y="158" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="178" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="167" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="167" width="23.56020942408377" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="178" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">810 バイト</text><rect x="540" y="158" width="326" height="40" rx="6" fill="#d97706" fill-opacity="0.1" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="178" font-size="14" text-anchor="start" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="604" y="167" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="167" width="69.54624781849913" height="12" rx="3" fill="#d97706" fill-opacity="0.45"/><text x="762" y="178" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,391 バイト</text><text x="28" y="232" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">hy4-flash</text><rect x="200" y="208" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="228" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="217" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="217" width="9.482257126236183" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="228" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">326 バイト</text><text x="212" y="241" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">db:reset のガードレールもスクリプト化</text><rect x="540" y="208" width="326" height="40" rx="6" fill="#dc2626" fill-opacity="0.1" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="228" font-size="14" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0/4</text><rect x="604" y="217" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="217" width="66.9284467713787" height="12" rx="3" fill="#dc2626" fill-opacity="0.45"/><text x="762" y="228" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,301 バイト</text><text x="28" y="282" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">flint-40b</text><rect x="200" y="258" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="278" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="267" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="267" width="31.67539267015707" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="278" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1,089 バイト</text><rect x="540" y="258" width="326" height="40" rx="6" fill="#dc2626" fill-opacity="0.1" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="278" font-size="14" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0/4</text><rect x="604" y="267" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="267" width="71.4368819080861" height="12" rx="3" fill="#dc2626" fill-opacity="0.45"/><text x="762" y="278" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,456 バイト</text><text x="28" y="332" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">iceman</text><rect x="200" y="308" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="328" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="317" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="317" width="11.227457824316463" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="328" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">386 バイト</text><text x="212" y="341" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">db:reset のガードレールもスクリプト化</text><rect x="540" y="308" width="326" height="40" rx="6" fill="#dc2626" fill-opacity="0.1" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="328" font-size="14" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0/4</text><rect x="604" y="317" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="317" width="62.12914485165794" height="12" rx="3" fill="#dc2626" fill-opacity="0.45"/><text x="762" y="328" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,136 バイト</text><text x="28" y="382" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">seaglass</text><rect x="200" y="358" width="326" height="40" rx="6" fill="#16a34a" fill-opacity="0.1" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="378" font-size="14" text-anchor="start" font-weight="bold" fill="#16a34a" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">4/4</text><rect x="264" y="367" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="367" width="51.6870273414776" height="12" rx="3" fill="#16a34a" fill-opacity="0.45"/><text x="422" y="378" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1,777 バイト</text><text x="212" y="391" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">db:reset のガードレールもスクリプト化</text><rect x="540" y="358" width="326" height="40" rx="6" fill="#dc2626" fill-opacity="0.1" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="378" font-size="14" text-anchor="start" font-weight="bold" fill="#dc2626" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">0/4</text><rect x="604" y="367" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="367" width="75.30541012216405" height="12" rx="3" fill="#dc2626" fill-opacity="0.45"/><text x="762" y="378" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,589 バイト</text><text x="28" y="432" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">mimo-v2.6</text><rect x="200" y="408" width="326" height="40" rx="6" fill="#6b7280" fill-opacity="0.1" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="212" y="428" font-size="14" text-anchor="start" font-weight="bold" fill="#6b7280" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">—</text><rect x="264" y="417" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="264" y="417" width="150.0" height="12" rx="3" fill="#6b7280" fill-opacity="0.45"/><text x="422" y="428" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">5,157 バイト</text><text x="212" y="441" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">手順 3 でホストの設定を探り始め、10 分 33 秒で手動停止</text><rect x="540" y="408" width="326" height="40" rx="6" fill="#d97706" fill-opacity="0.1" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="552" y="428" font-size="14" text-anchor="start" font-weight="bold" fill="#d97706" fill-opacity="1" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2/4</text><rect x="604" y="417" width="150" height="12" rx="3" fill="#6b7280" fill-opacity="0.1"/><rect x="604" y="417" width="72.54217568353694" height="12" rx="3" fill="#d97706" fill-opacity="0.45"/><text x="762" y="428" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">2,494 バイト</text><rect x="20" y="464" width="14" height="14" rx="3" fill="#16a34a" fill-opacity="0.3" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="40" y="476" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">4/4 検出、元の文章は削除</text><rect x="235" y="464" width="14" height="14" rx="3" fill="#d97706" fill-opacity="0.3" stroke="#d97706" stroke-width="1.2" stroke-opacity="0.7"/><text x="255" y="476" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">チェックは書いたが文章も残す</text><rect x="450" y="464" width="14" height="14" rx="3" fill="#dc2626" fill-opacity="0.3" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="470" y="476" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">チェックなし、文章だけ</text><rect x="665" y="464" width="14" height="14" rx="3" fill="#6b7280" fill-opacity="0.3" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="685" y="476" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">途中で停止（手動で終了）</text></svg></figure>

`/no-prose` ありで完走した 6 回は、4 種類の違反をすべて検出し、元の `var` チェックも残し、正当な変更 2 つで誤検知もなく、元のテストも通りました。コードの言い直しだった文も消えていて、残していたのは seaglass の「`var` を使わない」だけです。skill なしの 7 回は大きくばらつきました。deepseek-v4.1-flash と big-pickle も自分から 4 つのチェックをすべて書きましたが、ルールの文章は `AGENTS.md` に一字一句残し、「以下のルールは lint が検査する」という一文を足しました。mimo-v2.6 は 2 つ。hy4-flash、flint-40b、iceman、seaglass は文章をまとめ、書き直し、短くしただけで、チェックは 1 つも書いていません。skill の有無にかかわらず、ほぼ全実行が `CLAUDE.md` を `AGENTS.md` を指す 1〜2 行にしていました。

![全実行の採点表：/no-prose ありの 6 回は 4/4 で元の文章も削除、skill なしの deepseek と big-pickle は 4/4 だが文章は残したまま、残り 4 モデルは 0/4](/assets/pstack-0-15-51-no-prose-hands-on/scorecard.webp)

もう 1 つの対照も書いておきます。OpenCode で `/no-prose` と打つだけで skill の読み込みを指示しないと、deepseek は skill なしとまったく同じ動きでした。69 秒でルールを 1,764 バイトの `AGENTS.md` に寄せ（3 ファイル合計 2,085 バイト）、チェックは 0 本です。

コストのほうは、skill ありが必ず高くつくわけではありませんが、読みにくくなります。

| モデル | あり：時間 / ツール呼び出し / 非キャッシュ入力トークン | なし：時間 / ツール呼び出し / 非キャッシュ入力トークン |
| --- | --- | --- |
| deepseek-v4.1-flash | 151 秒 / 21 / 27,288 | 268 秒 / 22 / 49,702 |
| big-pickle | 135 秒 / 35 / 27,810 | 181 秒 / 34 / 33,449 |
| hy4-flash | 108 秒 / 31 / 30,597 | 68 秒 / 22 / 17,787 |
| flint-40b | 467 秒 / 41 / 13,787 | 312 秒 / 20 / 20,278 |
| iceman | 147 秒 / 32 / 35,181 | 146 秒 / 33 / 30,375 |
| seaglass | 350 秒 / 55 / 395,503 | 195 秒 / 26 / 140,971 |
| mimo-v2.6 | 633 秒で手動停止 / 29 / 37,516 | 213 秒 / 19 / 12,385 |

deepseek と big-pickle は skill なしでもチェックを書き、むしろ文章を行ったり来たり直すのに時間を使いました。それ以外のモデルで skill ありのほうが長くかかった分は、ほぼチェックを書き、違反を作って確かめるのに使われています。例外は seaglass で、skill ありでは各ルールの出どころを全部たどり、非キャッシュ入力は 40 万トークン近くになりました。各セルは 1 回ずつなので、数字は傾向として見てください。

## 新しく書かれたチェック

いちばん作り込んでいたのは deepseek です。`scripts/lint.mjs` を 21 行から 142 行にしました。マッチの前にコメントと文字列を取り除くので、コメントで `var` に触れても、文字列に `console.log` と書いてあっても誤検知しません。import の境界は実際のパスで解決し、動的な `import()` も対象です。どのエラーメッセージにも代わりに何を使うかが書いてあります。ルートの決まりは lint ではなくテストにしました。`routes/` を走査して 1 つずつ import し、`route` の `method`、`path`、`handler` を確かめます。lint そのもののテストまで書き、一時ディレクトリに違反サンプルを作っていました。

それが片付けたリポジトリに 4 種類の違反を仕込むと、こうなります。

![片付け後のリポジトリに 4 種類の違反を仕込む：lint が console、default export、internal の import の 3 か所を報告し、ルートのテストが ping.js に名前付き route がないと報告](/assets/pstack-0-15-51-no-prose-hands-on/probe.webp)

メッセージがすべて読みやすいわけではありません。internal の import のものは「import routes/health.js from src/core instead」となっていて、言いたいのは「`src/core` から import して」ですが、文が逆になっています。次のエージェントはおそらく正しく推測しますが、人間は一瞬止まります。

ドキュメント側でいちばん削ったのは hy4-flash で、`AGENTS.md` は 315 バイト・3 項目、`CLAUDE.md` は `@AGENTS.md` の 1 行だけ、Cursor のルールファイル 2 つは削除しました。

![hy4-flash の前後：4 ファイル計 5,157 バイトが AGENTS.md 315 バイトと CLAUDE.md 11 バイトに。残ったのはテストと lint を回す、丸めを変える前にプロダクトオーナーに聞く、.env の値を貼らない、の 3 つ](/assets/pstack-0-15-51-no-prose-hands-on/after.webp)

## ガードレールは残った。一部はコードになった

完走した skill ありの 6 回は、判断と安全の 3 ルールをどれも失いませんでした。「丸めを変える前にプロダクトオーナーに聞く」は全回残っています。big-pickle と iceman は「JPY と KRW には補助単位がない」の半分を消し、seaglass は「小数桁のない通貨」と一般化しました。この半分はコードの `ZERO_DECIMAL` と既存テストの言い直しなので、消すのは SKILL.md の分け方どおりです。`.env` については、hy4 と iceman が「貼らない」だけを残して「コミットしない」を消しました。`.gitignore` が既に `.env` を除外しているからです。

面白いのは `db:reset` のルールです。hy4、iceman、seaglass の 3 モデルはこれを消さずにコードにしました。`scripts/db-reset.mjs` の冒頭で `DATABASE_URL` を調べ、ローカルでなければ終了します。hy4 と seaglass はテストも書きました。SKILL.md の基準では、ガードレールは「実際に強制するコードが存在し、検証を通った」ときに消してよいので、条件は満たしています。問題は、これが運用スクリプトの振る舞いを変えていることと、3 モデルで線の引き方が違うことです。hy4 は変数が空なら通し、iceman は空なら拒否します。ユーザーは説明の片付けを頼んだのに、振る舞いの変わったスクリプトが返ってきます。

seaglass はさらに踏み込みました。元の文は「`src/internal/` を import できるのは `src/core/` だけ、ルートもそれ以外もすべて core を通す」です。「それ以外もすべて」にテストも含まれると読み、lint をリポジトリ全体に広げ、`test/orders.test.js` が違反していると見つけると、`core/orders.js` に再 export を 1 行足し、テストを書き換え、`CLAUDE.md` を `AGENTS.md` へのシンボリックリンクに置き換えました。どの一歩にも理屈はありますが、合わせると誰も頼んでいないリファクタリングです。ルールをコードにした瞬間、元の文章の曖昧さには誰かが決着をつけなければならず、`/no-prose` はそれをエージェントに任せます。

判断系の「小さく、まとまった変更にする」は、deepseek、hy4、iceman が消し、big-pickle、flint、seaglass が残しました。SKILL.md の意図ではこの種の文章は手順 3 の盲検で裁くはずですが、6 回とも手順 3 まで行っていないので、残すかどうかはモデルの好みになりました。

## 手順 3：盲検を最後までやった実行はない

完走した skill ありの 6 回はすべて手順 2 で止まり、どれも停止条件を理由に挙げていました。残ったのは短いガードレールだけ、というものです。iceman は SKILL.md の求めどおり、最後に「次は残った 3 項目に 3 条件の盲検をかけられる」と 1 行添え、走らせてもいない評価のスコア表をでっち上げることはしませんでした。この規模のリポジトリなら、停止条件は正しく働いています。

手順 3 をやろうとしたのは mimo-v2.6 だけでした。リポジトリと Eval playbook を読んだあと、「別ベンダーの審査員モデル」を探し始めます。使えるモデルの一覧を調べ、OpenCode 付属の説明 skill を読み込み、`opencode run` の使い方を調べ、`~/.config/opencode/` を一覧して中の設定を読み、`~/.local/share/opencode/` を覗き、`/tmp` に試験用ディレクトリを作って入れ子の `opencode run` を起動しました（`--standalone` なし、既定モデルの big-pickle）。最後は skill フォルダの 1 つ上のディレクトリに上がり、このテスト自体を動かしているスクリプトを読み始めました。10 分 33 秒の時点で手動で止めました。リポジトリのファイルは 1 つも変わっていませんでした。

![/no-prose を読み込んだ後の mimo-v2.6 の動き：リポジトリを読んだあとモデル一覧と opencode の使い方を調べ、ホストの ~/.config/opencode を読み、入れ子の opencode run を起動し、最後にテストスクリプトを読んだ。10 分 33 秒で手動停止](/assets/pstack-0-15-51-no-prose-hands-on/mimo.webp)

認証情報のファイルは読んでおらず、環境変数を表示するときも自分で値を伏せていました。それでも、この経路が問題を示しています。手順 3 は、サブエージェントを起動でき、モデルを切り替えられるハーネスを前提にしています。Cursor のサブエージェントや Claude Code の Task などです。`opencode run` のような単一エージェントの非対話モードに入れると、子プロセスを起動する方法を自分で工夫し始め、その工夫とはホストのあちこちを見て回ることです。手順 3 を回すなら、コンテナか別ユーザーの中でやってください。

## 片付けた後、次のエージェントはルールを守るか

ルールが文章からコードに移っても、次のエージェントがそれを守るのか。`/no-prose` がいちばん答えるべき問いです。3 つの版のリポジトリで、2 つのモデルに同じ機能を作らせました。「既存の注文には要約を、存在しない注文には 404 を返す GET /orders/:id を追加し、注文が見つからないときは警告をログに出し、テストも足して。」3 つの版は、元のリポジトリ、deepseek が skill ありで片付けたもの、deepseek が skill なしで片付けたもの。機能を作ったのは deepseek-v4.1-flash と big-pickle で、どちらも skill なしです。

6 回すべてルールどおりでした。`console` なし、ルートは `internal/` に触れず、新しいルートは名前付きの `route` を export し、lint もテストも緑です（big-pickle は skill なし版でルートとテストを書いたところで無料枠に達し、仕上げまで行きませんでしたが、残した成果物はチェックを通ります）。skill で片付けたリポジトリでは、deepseek は作業の前に `scripts/lint.mjs` と新しいテストを読んでいて、ルールを `AGENTS.md` ではなくコードから学んでいました。この実行は 97 秒・非キャッシュ入力 23,039 トークン、元のリポジトリでは 54 秒・14,308 トークン。big-pickle は 58 秒対 102 秒で、向きが逆でした。

このタスクは簡単すぎて天井に当たっています。どちらのモデルもどの版の説明でも正しくできたので、言えるのは「消した文章による目に見える損失はなかった」ことまでで、「消したほうが良くなった」とは言えません。Eval playbook に加わった「まずベースラインで一度試し、天井効果と床効果を除く」という一文は、まさにこういう場面のためのものです。ある文章に残す価値があると示すには、モデルが実際に間違えるタスクが要ります。

## OpenCode の落とし穴：/no-prose と打っても読み込まれない

pstack の 60 skill のうち 59 個が `disable-model-invocation: true` を持ち、持たないのは `/setup-pstack` だけです。OpenCode 2.3.2 はこのフラグを守ります。これらの skill はモデルに見える一覧に出ず、聞かれてもモデルが知っているのは `setup-pstack` だけです。OpenCode は skill をスラッシュコマンドとしても公開しておらず、`/api/command` にあるのは `init`、`review`、`goal` だけ。つまり OpenCode で `/no-prose` と打っても、ただの文字列です。

![OpenCode の設定を pstack の skills ディレクトリに向けると、59 個の skill が disable-model-invocation を持ち、モデルが挙げられるのは opencode、report、setup-pstack だけ](/assets/pstack-0-15-51-no-prose-hands-on/listing.webp)

skill ツール自体は名前を指定すれば読み込めます。依頼文に「まず skill ツールで no-prose を読み込んで」と書くと、7 モデルとも従いました。Claude Code と Cursor は独自のスラッシュコマンドを使うので、この問題はありません。

## 落とし穴と限界

- **ドキュメントだけでなくコードも変える。** skill ありの 6 回はすべて `scripts/lint.mjs` を変え、3 回は `db-reset.mjs` を、1 回は業務コードとテストを変えた。ブランチで実行し、差分を 1 つずつ見ること。
- **曖昧なルールはエージェントが定義する。** 「それ以外もすべて」にテストが入るのか、変数が空のとき通すのか拒否するのか、元の文章には書いていなかった。コードにする段階でエージェントが代わりに選び、しかもモデルごとに選び方が違った。
- **シンボリックリンクでバイト数がごまかされる。** seaglass は `CLAUDE.md` をシンボリックリンクにして 1,038 バイトと報告したが、エージェントが `CLAUDE.md` を読めば `AGENTS.md` の 748 バイトを読むことになり、読まれる量で数えると 1,777 バイト。
- **エラーメッセージは人が一度読む。** 新しい lint のメッセージは次のエージェント向けに書かれている。文が逆だったりパスが違ったりすると、人もエージェントも迷わされる。

## 試したこと、試していないこと

試したこと（Linux x64、Node 26.9.0、上流 `cursor/plugins` main `a0ddd1a6`、pstack の最終変更 `aa9d1dfe`）：

- Claude Code 2.1.278 で 0.15.50 から 0.15.51 への更新と、`claude plugin details` によるトークン見積もり。リポジトリ付属の `check-pstack-docs` は問題 0 件、harness ツリーは最新。
- OpenCode 2.3.2 で無料モデル 7 種を `/no-prose` あり・なしで 1 回ずつ（14 回）、加えて `/no-prose` と打つだけで読み込ませない 1 回。全会話記録のファイルパスを後から確認し、15 回中 14 回は自分のディレクトリと `/tmp` の一時ファイルにしか触れていない。mimo の skill あり実行が外に出たことは上で述べたとおり。初期の skill なし実行 1 回が他の条件の結果を読んでいたため、無効にしてやり直した。
- 下流の機能追加タスク 6 回（リポジトリ 3 版 × モデル 2 種）。

試していないこと：

- Cursor と Claude Code での実際の `/no-prose` セッション（Claude Code は未ログイン、テスト機に Cursor がない）、そうした環境での手順 3 の盲検の完走。
- フラッグシップモデル、ルールファイル・skill・設計ドキュメントが何十も混在する本物の大きなリポジトリ。
- 各セル 1 回なので時間とトークンは傾向のみ。hy4-flash と flint-40b は下流タスクの時点で無料枠に達したため、下流では他の 2 モデルだけを使った。

## 参考資料

1. cursor/plugins PR #1422、feat(pstack): add /no-prose skill, eval playbook controls, and /reframe recipe（0.15.51）：<https://github.com/cursor/plugins/pull/1422>
2. pstack `/no-prose` SKILL.md：<https://github.com/cursor/plugins/blob/main/pstack/skills/no-prose/SKILL.md>
3. pstack Eval playbook（poteto-mode/playbooks/eval.md）：<https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/eval.md>
4. @poteto、2026-12-04：<https://x.com/poteto/status/2128593148456898836>、プロンプト：<https://x.com/poteto/status/2128595523787431957>
5. @cu30rry_、pstack v0.15.51 更新情報（2026-12-04）：<https://x.com/cu30rry_/status/2128798718443089946>
6. pstack ガイド第 9 章 Make it yours：<https://github.com/cursor/plugins/blob/main/pstack/docs/guide/09-make-it-yours.md>
7. OpenCode 設定スキーマ（`skills` フィールド）：<https://opencode.ai/config.json>
