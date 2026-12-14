---
title: "OpenSpec 2.3 実地検証：lifecycle actions の書き方と発火タイミング、update がグローバル skill に触れなくなった件"
description: "OpenSpec 2.3.0 で lifecycle actions が入った。openspec/config.yaml に名前付きの指示を書き、change の作成・実装・アーカイブの前後にある 6 つのチェックポイントに結び付けると、agent がその時点で自動実行するか、先に確認してくる。本記事では Linux 上で 2.2.0 のプロジェクトを 2.3.0 に上げ、auto と suggest の action を設定し、openspec lifecycle actions、instructions の JSON 出力、設定を壊したときのエラーを確かめ、OpenCode で作成・実装・アーカイブを実行し、プロジェクト内の update がグローバル skill を変えなくなった修正も検証した。"
author: Remy
pubDate: 2026-12-07T09:00:00+08:00
lang: ja
translatedFrom: openspec-2-3-lifecycle-actions-hands-on
tags:
  - openspec
  - sdd
  - ai-coding
  - ai-agents
  - cli
series: openspec
---

**先に結論：** OpenSpec 2.3.0 の目玉は lifecycle actions だ。`openspec/config.yaml` に `lifecycle:` ブロックを書き、チェックポイントに指示を 1 つ結び付ける。たとえば「実装が終わったらテストを流す」「アーカイブ後に release note を書くか聞く」といった指示だ。agent は `auto` ならそのまま実行し、`suggest` なら先にあなたに確認する。バックグラウンドジョブでも CI でもない。OpenSpec 自身は何も実行せず、agent が `openspec instructions` を読むときに、該当する action を一緒に渡すだけだ。[1][2] 修正も 2 つ押さえておきたい。独自の skill を持つプロジェクトで `openspec update` を実行しても、マシンのグローバル skill はもう書き換わらない（#2332）。`/openspec` は未導入の skill が必要になると、別の手順で代用せず、止まって導入方法を案内するようになった（#2328）。アップグレードのリスクは低く、`lifecycle:` を書かないプロジェクトの挙動は変わらない。上げてよいと思う。

| 状況 | やること |
| --- | --- |
| CLI を上げる | `npm install -g @fission-ai/openspec@latest`（Node 22.20.0 以上が必要）。そのあと使っている場所ごとに `openspec update` を 1 回実行する。 |
| skill をプロジェクトに置いている | プロジェクトで `openspec update` を実行し、変更 8 件と削除 1 件（`references/without-skills.md`）をコミットする。`config.yaml` には触れない。 |
| skill をマシンのグローバルに入れている | どのプロジェクトにも属さないフォルダで `openspec update` を実行する。独自 skill を持つプロジェクトの中で実行すると、更新されるのはプロジェクトだけで、グローバルには「古くなっている」という 1 行の案内が出るだけだ。 |
| 特定のタイミングで agent にもう 1 手やらせたい | `openspec/config.yaml` に `lifecycle:` を追加して `actions` と `triggers` を書き、`openspec lifecycle actions` で確認する。 |
| `auto` か `suggest` か | 定型で繰り返しても安全なもの（テスト実行、issue のステータス更新）は `auto`。やるかどうか自分で決めたいもの（release note の下書き）は `suggest`。 |
| 必ず実行させたいチェック | CI に置く。lifecycle action は agent への指示にすぎず、OpenSpec は実行も結果によるブロックも保証しない。 |
| チームにまだ 2.2.0 の人がいる | 混在は可能。ただし 2.2.0 の CLI と古い skill は `lifecycle:` を黙って無視するので、その人の環境では action が 1 つも動かない。 |

OpenSpec シリーズの第 3 回。前回の [OpenSpec 2.2 実地検証](/ja/blog/openspec-2-2-router-skill-hands-on/) では `/openspec` ルーター skill を、その前の [OpenSpec 2.1 実地検証](/ja/blog/openspec-2-1-hands-on-upgrade/) では `/opsx` の廃止とグローバル skill を扱った。OpenSpec が初めてなら [OpenSpec チュートリアル：CLI のインストール、コマンド、AGENTS.md と例](/ja/blog/openspec-tutorial-cli-commands-agents-md-examples/) から。複数リポジトリなら [OpenSpec Stores ガイド](/ja/blog/openspec-1-5-stores-beta-update-guide/) を。

次回の[OpenSpec 2.4 実地検証](/ja/blog/openspec-2-4-presets-dedicated-checkouts-hands-on/)では、プリセット（lifecycle actions をプリセットに入れてプロジェクト間で共有できる）と dedicated store checkout を扱います。

## 2.3.0 で何が変わったか

2.3.0 は 12 月 2 日に公開された（npm では 23:50 UTC、日本時間 3 日 8:50）。GitHub release のタイトルはそのまま「Lifecycle Actions」だ。[1] lifecycle 関連の PR は 4 本入っている。#2305 が土台（設定形式、検証、新コマンド、instructions 出力への action の追加）、#2306 が apply skill による実装前後のチェックポイント処理、#2307 が propose・new・archive・bulk-archive による作成とアーカイブのチェックポイント処理、#2333 が「change が作られた直後」のチェックポイントの追加だ。[3] 残りは修正 3 件（#2332、#2328、#2326）と依存関係の更新で、`cross-spawn` を 7.1.2 に上げて Windows だけに影響するコマンドインジェクションのアドバイザリに対処している。[2]

CLI 側の変化はわずかだ。2.2.0 と 2.3.0 の全コマンド・サブコマンドの `--help` を書き出して `diff` を取ると、違いは 3 か所だけだった。`openspec lifecycle actions` が増えた（オプションは `--at <hook>`、`--json`、`--store <id>`）。`openspec instructions` の説明に `create` が加わった。`openspec archive --help` の末尾に 2 行増え、AI agent と使うときは archive skill を使うこと、CLI の決定的な spec マージはメンテナンスモードに入りバグ修正だけになることが書かれている（#2033 参照）。[2] ほかのコマンドは一字一句同じだ。

本当の変化は skill の中にある。apply、archive、propose の各 skill は、`lifecycle` フィールドを受け取ったときの扱いを説明する英単語が 100〜200 語ずつ増えた。explore は逆に 55 語減っている。詳しくは以下で見ていく。

## lifecycle actions：6 つのチェックポイントで agent に指示を渡す

まず動く設定を見てほしい。サンプルプロジェクトで使ったもので、action が 3 つ、trigger が 4 つある。

```yaml
lifecycle:
  actions:
    overlap-check:
      title: Check for overlapping changes
      instructions: |
        Run `openspec list --json` and compare active change names and summaries with the new request.
        If one looks like the same work, name it and ask whether to continue it instead. Otherwise continue.
    run-tests:
      title: Run the test suite
      instructions: |
        Run `python3 -m unittest -q` from the repository root.
        Report the result in one line. If tests fail, list the failing tests and stop before archiving.
    release-note:
      title: Draft a release-note entry
      description: Writes a draft to CHANGES.draft.md for review. Publishes nothing.
      instructions: |
        Read the archived proposal and the synced specs.
        Append a two-sentence entry to CHANGES.draft.md. Do not commit or publish it.
  triggers:
    - on: change.create.before
      action: overlap-check
      mode: auto
    - on: change.apply.completed
      action: run-tests
      mode: auto
    - on: change.archive.before
      action: run-tests
      mode: auto
    - on: change.archive.completed
      action: release-note
      mode: suggest
```

構造は 2 段だけだ。`actions` の各エントリは kebab-case の ID を持ち、受け付けるフィールドは 3 つ。必須の `instructions` と、任意の `title`、`description` だ。`triggers` はリストで、各項目の 3 フィールドはすべて必須。`on` がチェックポイント、`action` が上の ID、`mode` が `auto` か `suggest` だ。1 つの action を複数のチェックポイントに付けられる（上の `run-tests` は 2 か所）。同じチェックポイントに複数の action があれば trigger の順に実行される。[4]

チェックポイントは 6 つで、組み込み hook の名前は固定されている。

<figure class="not-prose my-6"><svg viewBox="0 0 760 386" role="img" aria-label="6 つの組み込み hook はワークフローのどこにあるか（本記事の設定例）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-hk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">6 つの組み込み hook はワークフローのどこにあるか（本記事の設定例）</text><rect x="12" y="44" width="736" height="82" rx="8" fill="#64748b" fill-opacity="0.05"/><text x="22" y="68" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">change を作る</text><text x="22" y="86" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">propose / new / ff / explore</text><rect x="196" y="54" width="150" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="271" y="74" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">before</text><rect x="196" y="92" width="150" height="24" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="271.0" y="108" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">overlap-check · auto</text><line x1="348" y1="69" x2="372" y2="69" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="376" y="54" width="196" height="30" rx="6" fill="#8b5cf6" fill-opacity="0.16"/><text x="474" y="74" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">openspec new change</text><line x1="574" y1="69" x2="598" y2="69" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="600" y="54" width="140" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="670" y="74" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">completed</text><rect x="600" y="92" width="140" height="24" rx="5" fill="#64748b" fill-opacity="0.05" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="670.0" y="108" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">未設定</text><text x="474" y="110" font-size="9.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">直後、proposal を書く前</text><rect x="12" y="136" width="736" height="82" rx="8" fill="#64748b" fill-opacity="0.05"/><text x="22" y="160" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">実装</text><text x="22" y="178" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">apply-change（onboard も）</text><rect x="196" y="146" width="150" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="271" y="166" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">before</text><rect x="196" y="184" width="150" height="24" rx="5" fill="#64748b" fill-opacity="0.05" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="271.0" y="200" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">未設定</text><line x1="348" y1="161" x2="372" y2="161" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="376" y="146" width="196" height="30" rx="6" fill="#8b5cf6" fill-opacity="0.16"/><text x="474" y="166" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">コード変更、タスクにチェック</text><line x1="574" y1="161" x2="598" y2="161" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="600" y="146" width="140" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="670" y="166" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">completed</text><rect x="600" y="184" width="140" height="24" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="670.0" y="200" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">run-tests · auto</text><text x="474" y="202" font-size="9.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">タスクが all_done になった時</text><rect x="12" y="228" width="736" height="82" rx="8" fill="#64748b" fill-opacity="0.05"/><text x="22" y="252" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">アーカイブ</text><text x="22" y="270" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">archive / bulk-archive</text><rect x="196" y="238" width="150" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="271" y="258" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">before</text><rect x="196" y="276" width="150" height="24" rx="5" fill="#10b981" fill-opacity="0.28"/><text x="271.0" y="292" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">run-tests · auto</text><line x1="348" y1="253" x2="372" y2="253" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="376" y="238" width="196" height="30" rx="6" fill="#8b5cf6" fill-opacity="0.16"/><text x="474" y="258" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">spec 同期、archive/ へ移動</text><line x1="574" y1="253" x2="598" y2="253" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-hk)"/><rect x="600" y="238" width="140" height="30" rx="6" fill="#3b82f6" fill-opacity="0.16"/><text x="670" y="258" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">completed</text><rect x="600" y="276" width="140" height="24" rx="5" fill="#f59e0b" fill-opacity="0.28"/><text x="670.0" y="292" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">release-note · suggest</text><text x="474" y="294" font-size="9.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">移動の後（同期なしでも）</text><rect x="12" y="326" width="14" height="12" rx="3" fill="#10b981" fill-opacity="0.4"/><text x="32" y="336" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">auto：そのまま実行</text><rect x="200" y="326" width="14" height="12" rx="3" fill="#f59e0b" fill-opacity="0.4"/><text x="220" y="336" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">suggest：聞いて待つ</text><text x="12" y="358" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">既存の change を続ける場合、作成の 2 つの hook は動かない。Apply が途中停止や blocked なら completed は来ない。</text><text x="12" y="376" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">ターミナルで openspec new change や openspec archive を直接実行しても action は動かない。</text></svg></figure>

タイミングには取り違えやすい点があるが、ソースとドキュメントの記述は明確だ。`change.create.completed` は `openspec new change` が成功した直後、proposal を書く前に来る。この時点の change は空のフォルダなので、「change 名を issue に記録する」には向くが、「計画の出来を確認する」には向かない。後者は `change.apply.before` に付ける。`change.apply.completed` はタスクがすべてチェックされた（`all_done`）ときだけ来る。実装が途中で止まったり blocked になったりした場合は来ない。`change.archive.completed` は `archive/` への移動後に来て、spec を同期していなくても来る。既存の change を続ける場合、作成の 2 つの hook は再生されない。[4][5] この 6 つのほかに、`custom.security-review.completed` のように `custom.` で始まる hook も書ける。組み込み skill はこれを読まないので、自作の skill やオーケストレーション用スクリプトのためのものだ。

新しい `openspec lifecycle actions` は読み取り専用で、設定が正しいかの確認に使う。

![サンプルプロジェクトで lifecycle 設定を確認：openspec lifecycle actions は 4 つの trigger を hook ごとに auto か suggest 付きで一覧表示し、--at change.archive.completed を付けるとその action の instructions 全文が出る。openspec validate --all には config/lifecycle の項目が増え、合格している](/assets/openspec-2-3-lifecycle-actions-hands-on/lifecycle-actions-list.webp)

既定の出力は ID、モード、タイトルだけで、instructions 全文は `--at <hook>` で出る。`--json` はスクリプト向けだ。`openspec validate --all` には `config/lifecycle` という項目が 1 つ増える。なお、2.3.0 が新規プロジェクトに書き出す `config.yaml` のテンプレートは 2.2.0 とまったく同じで、`lifecycle:` のコメント例は入っていない。使うなら自分で書き足す。

## action はどうやって agent に届くか

いちばん確かめたかったのはここだ。skill はインストール時に書き出されるファイルなのに、プロジェクト固有の action を agent はどうやって知るのか。答えは、action は skill ファイルにまったく入らず、`openspec instructions` の JSON 出力に乗って届く、というものだ。OpenSpec はこれを dynamic delivery と呼んでいる。

<figure class="not-prose my-6"><svg viewBox="0 0 760 278" role="img" aria-label="action が agent に届く経路：skill ファイルではなく instructions の応答に乗る" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-dl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">action が agent に届く経路：skill ファイルではなく instructions の応答に乗る</text><rect x="12" y="48" width="146" height="92" rx="8" fill="#64748b" fill-opacity="0.14"/><text x="20" y="70" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">openspec/config.yaml</text><text x="20" y="96" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">lifecycle:</text><text x="20" y="118" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">actions + triggers</text><line x1="160" y1="94" x2="174" y2="94" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-dl)"/><rect x="178" y="48" width="212" height="92" rx="8" fill="#3b82f6" fill-opacity="0.14"/><text x="186" y="70" font-size="9.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">openspec instructions apply --json</text><text x="186" y="96" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">CLI は引くだけ、実行しない</text><text x="186" y="118" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">hook ごとに action を選ぶ</text><line x1="392" y1="94" x2="406" y2="94" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-dl)"/><rect x="410" y="48" width="182" height="92" rx="8" fill="#8b5cf6" fill-opacity="0.14"/><text x="418" y="70" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">JSON にフィールドが 1 つ増える</text><text x="418" y="96" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">lifecycle.before / completed</text><text x="418" y="118" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">lifecycle.handling（扱い方）</text><line x1="594" y1="94" x2="608" y2="94" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-dl)"/><rect x="612" y="48" width="136" height="92" rx="8" fill="#10b981" fill-opacity="0.14"/><text x="620" y="70" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">apply-change skill（agent）</text><text x="620" y="96" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">before：編集の前に</text><text x="620" y="118" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">completed：all_done の後に</text><line x1="284" y1="142" x2="284" y2="168" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" stroke-dasharray="3 3" marker-end="url(#ah-dl)"/><rect x="178" y="170" width="414" height="52" rx="8" fill="#ef4444" fill-opacity="0.12"/><text x="188" y="192" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">設定が不正：</text><text x="188" y="212" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">lifecycle の代わりに lifecycleError，skill は報告して何も編集しない</text><text x="12" y="248" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">skill ファイルにあるのは汎用の扱い方だけで、プロジェクトの action は入らない。config.yaml を直せば次の操作から反映、update は不要。</text><text x="12" y="266" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">2.2.0 の CLI はこのフィールドを出さず、旧 skill も読まない。どちらも黙って action を飛ばす。</text></svg></figure>

3 つのコマンドの出力を見てみる。`openspec instructions create --json` は 2.3.0 で増えたコマンドで、change を作る skill（propose、new、ff、explore）はまずこれをプロジェクトチェックとして呼ぶようになった。`instructions apply` と `instructions archive` は既存の読み取りで、任意の `lifecycle` フィールドが増えただけだ。

![3 つの instructions コマンドの JSON：create は lifecycle.before に overlap-check と handling の段落を返す。apply は ready 状態の時点で completed に run-tests を返す。archive は before に run-tests、completed に release-note を持ち、handling には suggest は提示してから回答を待てと書かれている](/assets/openspec-2-3-lifecycle-actions-hands-on/lifecycle-json-delivery.webp)

`lifecycle` の中身は 3 つ。`before` と `completed` の 2 つのリストと、`handling` という文章だ。`handling` は実際に出てくるモードに合わせて CLI が組み立てるので、`suggest` がなければ `suggest` の文は入らない。その `suggest` の文はかなり厳しい。タイトルと説明で action を提示し、ユーザーの返事があるまで止まって待ち、それまでは後続の action もファイル変更も含めて何もしない、という内容だ。`auto` は 1 文だけで、確認せずに指示どおり実行し、agent の通常のツール権限はそのまま適用される、とある。[5]

skill ファイルにあるのは汎用の扱い方だけだ。apply skill に 2.3.0 で加わった内容は大まかに次のとおり。action はステップ 3 の `instructions apply` の 1 回の読み取りからだけ取り、タスクごとの進捗の読み直しでは `lifecycle` を無視する。`before` はコードを編集する前に 1 回。`completed` は `all_done` のときに 1 回で、一時停止中は扱わない。`lifecycleError` があれば報告して、編集の前で止まる。`lifecycle:` の有無で生成される skill を比べたところ、まったく同じだった。`openspec update` もどちらの場合も up to date と表示する。

この設計から直接 2 つのことが言える。良い点は、`config.yaml` を直せば次の操作から反映され、skill を作り直す必要がないことだ。もう一方は、新しい CLI と新しい skill がそろっていないと動かないことだ。2.2.0 の `instructions apply` はこのフィールドを出さないし、2.2.0 の skill もそれを探さない。同じプロジェクトで 2.2.0 の CLI の `validate --all` を実行すると、すべて合格し、`config/lifecycle` の項目自体がなく、警告も出なかった。チームに 1 人でも上げていない人がいれば、その人の環境では action が黙って動かない。

## 設定を間違えるとどうなるか

わざと 4 か所壊してみた。action に `command:` フィールドを足し、trigger の action 名を打ち間違え、`mode` を `ask` にし、`on: change.done` を追加した。

![lifecycle 設定を壊した後の出力：validate --all は 4 件の ERROR（未知のキー command、release-notes に対応する action がない、mode ask は非対応、change.done は既知の hook ではない）を列挙。openspec lifecycle actions は同じ 4 件と修正方法を表示。instructions apply は lifecycle が null で、4 件の問題を示す lifecycleError を返す。openspec list は普通に動き、2.2.0 の validate --all はすべて合格](/assets/openspec-2-3-lifecycle-actions-hands-on/lifecycle-invalid-config.webp)

設定の読み取りは意図的に厳格で、未知のキーはすべてエラーになる。4 つの誤りは一度に報告され、`lifecycle.triggers[3].mode` のように場所も示される。ソースのコメントによれば、この厳格な読み取りは `config.yaml` のほかの部分を読む寛容な読み取りとは別物で、`lifecycle:` が壊れていてもほかのコマンドには影響しない。[5] 実際そのとおりで、`openspec list` も `openspec validate add-shout-flag` も普通に通った。変わったのは lifecycle の読み取りだけで、`instructions apply` は `lifecycle` の代わりに `lifecycleError` を返した。skill は `lifecycleError` を受け取ったら問題を報告し、ファイルを変更する前に止まるよう指示されている。つまり設定が壊れていると、agent は action を黙って飛ばすのではなく、作業を始めようとしない。この判断は正しいと思う。

2 つのフィールドについて補足しておく。`command:` フィールドは存在しない。スクリプトを実行したいなら、コマンドを `instructions` に書き、agent に自分のツールで実行させる。また、コードには `policy` 専用のエラーがあり、「まだサポートしていない」と書かれている。将来は `auto` と `suggest` より細かいポリシーが入るのかもしれない。

## agent で実際に動かす

CLI は action を渡すだけで、実行されるかどうかは agent 次第だ。OpenCode 2.3.2 の `opencode run --auto`（非対話）と無料モデル big-pickle を使い、小さな `greet.py` プロジェクトで 3 回実行した。プロジェクトには 2.3.0 の skill をプロジェクトスコープで入れ、設定は上のものを使った。

1 回目は実装。change `add-shout-flag` にはタスクが 2 つあり、コードはまだない。agent は `openspec instructions apply` を呼んだ時点で `completed` の `run-tests` を受け取った。`greet.py` とテストを編集して 2 つのタスクにチェックを付けたあと、「All tasks complete. Running the lifecycle test suite」と言って `python3 -m unittest -q` を実行し、2 件のテストが通った。

2 回目はアーカイブ。`instructions archive` は `before` の `run-tests`（auto）と `completed` の `release-note`（suggest）を一度に返した。agent はまずテストを流し、spec を同期し、change を `archive/2026-12-07-add-shout-flag/` に移した。最後のまとめには「これは suggest action なので実行していない。必要なら言ってほしい」とあった。`CHANGES.draft.md` は実際に作られていなかった。

![OpenCode の 2 回の実行の抜粋：apply-change は lifecycle.completed の run-tests を読み、greet.py と test_greet.py を編集してからテストを流し 2 件合格。archive-change は instructions archive を読んで先にテストを流し、アーカイブ完了後に release-note を suggest action として提示し、実行はしていない](/assets/openspec-2-3-lifecycle-actions-hands-on/agent-apply-archive.webp)

3 回目は作成。先に proposal だけの change `add-env-default` を手で作っておいた。内容は「引数がないときは環境変数 `GREET_NAME` から名前を読む」。そのうえで `/openspec-propose` にほぼ同じ要望を出した。`overlap-check` は `auto` なので、agent は `instructions create` の直後に `openspec list --json` を実行し、`add-env-default` が同じ作業だと指摘して、その change を続けるか新しく作るかを尋ねてきた。ファイルは 1 つも書いていない。`auto` は「決して聞かない」という意味ではない。action の instructions に「重複らしければ聞く」と書いてあれば、agent は聞く。

![OpenCode の実行の抜粋：/openspec-propose は instructions create を呼び、overlap-check を実行して既存の add-env-default が同じ作業だと見つけ、続けるか新規作成かの 2 択を示して待つ。/openspec は「検証してからアーカイブ」の依頼を受け、verify skill が未導入なので最初のステップで止まり、openspec config profile と openspec update での導入方法を示す](/assets/openspec-2-3-lifecycle-actions-hands-on/agent-propose-router.webp)

3 回の実行で、4 つの trigger はいずれも来るべきタイミングで現れ、`suggest` の action が agent の判断で勝手に実行されることもなかった。1 つ注意がある。アーカイブ中、archive skill は「今 spec を同期するか」と聞こうとしたが、非対話モードでは質問がツールに取り消され、agent は推奨の選択肢で進めた。lifecycle の不具合ではない。ただ、`--auto` のような無人実行では、`suggest` も含め「先にユーザーに聞く」ことで歯止めをかけている箇所はすべてモデルの自制頼みになる。今回の big-pickle は守ったが、別のモデルでも守れるとは限らない。

## /openspec は skill がないと止まるようになった（#2328）

前回確かめたとおり、2.2.0 のルーターは必要な skill がないと `references/without-skills.md` を読み、agent に CLI でそのステップを済ませさせていた。2.3.0 はこの代替経路を削除した。ルーターのルールは「必要な skill が使えなければそのステップで止まり、`openspec config profile` で追加してから `openspec update` するようユーザーに伝える。ユーザーが明示的に求めない限り、別のワークフローで代用しない」になった。複数ステップの依頼は順に実行し、最初に欠けている skill で止まり、それまでの作業は残す。[2] `openspec update` を実行すると `without-skills.md` も削除される。

core プロファイル（verify なし）のプロジェクトで、`/openspec` に change を検証してからアーカイブするよう頼んだ。agent はルーターを読み込み、最初のステップで止まった。verify が未導入であることと導入コマンドを示し、さらにこの change には proposal しかないのでそもそもアーカイブすべきでないと指摘し、ファイルは何も変えなかった。上の画像の後半がそれだ。2.2.0 と比べて挙動は保守的になり、予測しやすくなった。代償として、この実行には 80 秒以上かかった。verify が本当にないのかを確かめるために、agent は `openspec config profile`、CLI のヘルプ、さらには `node_modules` にある OpenSpec 自身のソースまで読んでいた。

## アップグレード：変わるのはプロジェクトの skill だけ、グローバル skill は触られない（#2332）

まずプロジェクト導入のケース。2.2.0 で `--scope project`、ツールは Claude Code、Codex、OpenCode で初期化してコミットし、2.3.0 に替えて `update` を実行した。

![2.2.0 のプロジェクトを 2.3.0 に更新：dry-run は 10 項目を表示し、7 つの SKILL.md と answers.md が update、references/without-skills.md が delete、~/.config/openspec/config.json が add。git diff --stat は 9 ファイル、82 行追加、70 行削除](/assets/openspec-2-3-lifecycle-actions-hands-on/upgrade-project-2-3-0.webp)

git 上は変更 8 件、削除 1 件で、新規ファイルはなく、`openspec/config.yaml` もそのままだ。sync-specs は store の説明にあるコマンド一覧が変わっただけ。update-change はもう 1 か所変わり、「`openspec archive` でアーカイブするよう勧める」が「完了した作業を確認してから、この change のアーカイブを依頼する」になった。これが #2326 で直された退行で、CLI のアーカイブは archive skill なら調整できる spec の変更を拒否することがある。[2]

次に #2332。2.2.0 の `update` には副作用があった。マシンにグローバル skill があると、どのプロジェクトで `update` を実行しても、プロジェクト自身の skill に加えて `~/.agents/skills` も更新していた。2.3.0 の CHANGELOG は、独自の skill を持つプロジェクトで実行したときはグローバル skill を変えなくなった、と書いている。[2]

<figure class="not-prose my-6"><svg viewBox="0 0 760 206" role="img" aria-label="openspec update をどこで実行すると、どの skill が変わるか" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-up" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">openspec update をどこで実行すると、どの skill が変わるか</text><text x="22" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">実行場所</text><text x="372" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">2.2.0</text><text x="560" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">2.3.0</text><rect x="12" y="66" width="736" height="48" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="95" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">独自の skill を持つリポジトリ（.agents/skills/ か skillsScope: project）</text><rect x="366" y="74" width="180" height="32" rx="5" fill="#ef4444" fill-opacity="0.2"/><text x="374" y="95" font-size="10.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">プロジェクトとグローバル両方を更新</text><rect x="554" y="74" width="188" height="32" rx="5" fill="#10b981" fill-opacity="0.2"/><text x="562" y="95" font-size="10" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">プロジェクトのみ（古ければ案内）</text><rect x="12" y="122" width="736" height="48" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="151" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">プロジェクトの外、またはグローバル skill を使うリポジトリ</text><rect x="366" y="130" width="180" height="32" rx="5" fill="#64748b" fill-opacity="0.2"/><text x="374" y="151" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">グローバルを更新</text><rect x="554" y="130" width="188" height="32" rx="5" fill="#64748b" fill-opacity="0.2"/><text x="562" y="151" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">グローバルを更新（変化なし）</text><text x="12" y="194" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">実測：2.3.0 をプロジェクト内で update（--force でも）しても ~/.agents/skills のハッシュと lock の ref は不変。外で実行して初めて v2.3.0 に。</text></svg></figure>

グローバル skill（2.2.0）とプロジェクトスコープのリポジトリを 1 つずつ持つマシンを用意した。小さなスクリプトで `~/.agents/skills` 以下の全ファイルの sha256 を 1 つの値にまとめ、`.skill-lock.json` の `ref` も数える。まずグローバルの explore skill の末尾に 1 行足し、プロジェクト内で 2.2.0 の `update` を実行した。プロジェクトは up to date と出たが、最後の行は「Updated the 7 skills for this machine」で、ハッシュは元に戻り、足した行は消えていた。次に同じプロジェクトで 2.3.0 の `update` を実行した。プロジェクトの skill は v2.3.0 になり、グローバルのハッシュは変わらず、`ref` は v2.2.0 のまま。出力の最後に「Global skills are out of date. Run openspec update outside this project to update them.」と出た。`--force` を付けてもグローバルには触れない。プロジェクトの外の空フォルダで `update` を実行して、ようやくグローバルが v2.3.0 になった。

![#2332 の前後：2.2.0 はプロジェクト内の update で、手を加えたグローバル skill を元に戻す。2.3.0 はプロジェクト内の update（--force でも）でグローバルのハッシュと v2.2.0 の ref を変えず、古いという案内だけを出す。プロジェクトの外で update を実行すると、グローバルが v2.3.0 になる](/assets/openspec-2-3-lifecycle-actions-hands-on/update-keeps-global-skills.webp)

「プロジェクトが独自の skill を持つ」と判定される条件は 3 つあり、どれか 1 つでも当てはまれば update はプロジェクトだけを対象にする。リポジトリに OpenSpec が生成した skill がある、`config.yaml` に `skillsScope: project` がある、または skill がツールの古いフォルダ（`.kimi`、`.windsurf` など）にまだ置かれている、のいずれかだ。[6] 両方の導入方法を併用している人は、アップグレードの手順が 1 つ増える。プロジェクトで 1 回、プロジェクトの外で 1 回、`update` を実行する。

## コミュニティの反応と今後

リリースから 12 月 6 日までに、OpenSpec のリポジトリに lifecycle actions のバグ報告はない。新しいバグ報告は 2 件だけだ。#2337 は `cross-spawn` が脆弱なバージョンに固定されているという報告で、2.3.0 で直っている。#2347 は `validate --strict` が `.openspec.yaml` が正しい YAML でない change を通してしまうという報告で、新機能とは関係ない。[7] main には 2.3.0 以降、ドキュメントのコミット（#2308、lifecycle actions のガイド）が 1 つあるだけで、未リリースのコードはない。npm の dist-tag は `latest: 2.3.0`。

より注目したいのは、メンテナーが 12 月 3 日前後に立てた方針の issue だ。#2348 は「これが目指す方向だ」と明言している。将来の既定のフローでは delta spec の作成も最後の spec マージも必須にせず、spec を直接編集する形にするという。[8] #2341 によれば、13 個の SKILL.md は合計で約 29,000 語あり、explore だけで 3,300 語を超える。これを 1 つずつ簡素化する計画だ。[9] 2.3.0 で CLI のアーカイブの spec マージがメンテナンスモードになったことと合わせると、方向ははっきりしている。OpenSpec は判断をますます skill と agent に任せ、CLI は照会と検証の役に戻りつつある。lifecycle actions も同じ考え方で、CLI が決めるのは「この時点でどの action が該当するか」だけで、どう実行するかは agent に任されている。

## テストしていないこと

- Claude Code や Codex の中での action の実行（このマシンではどちらもログインしていない）。Linear や GitHub issue のような連携が必要な action。
- 対話セッションで `suggest` を承諾または拒否した後の流れ。3 回の agent 実行はすべて非対話で、確かめたのは「提示して、実行しない」ところまで。
- `change.create.completed`、`change.apply.before`、`custom.` hook の agent での実際の挙動。bulk-archive、ff、new、explore が change を作るときの action の扱い。store 内の lifecycle 設定。
- オンボーディングが標準の archive ワークフローを使うようになった点（#2328 の一部）。core プロファイルには onboard が含まれない。
- Windows の `cross-spawn` 修正、Homebrew、Nix、スタンドアロンバイナリ。big-pickle 以外のモデル。

## 参考資料

1. OpenSpec v2.3.0 リリースノート：<https://github.com/Fission-AI/OpenSpec/releases/tag/v2.3.0>
2. OpenSpec CHANGELOG、2.3.0：<https://github.com/Fission-AI/OpenSpec/blob/main/CHANGELOG.md>
3. PR [#2305](https://github.com/Fission-AI/OpenSpec/pull/2305)、[#2306](https://github.com/Fission-AI/OpenSpec/pull/2306)、[#2307](https://github.com/Fission-AI/OpenSpec/pull/2307)、[#2333](https://github.com/Fission-AI/OpenSpec/pull/2333)：lifecycle actions
4. OpenSpec ドキュメント、Lifecycle actions：<https://openspec.dev/docs/lifecycle-actions>（ソースは PR [#2308](https://github.com/Fission-AI/OpenSpec/pull/2308)）
5. OpenSpec ソース `src/core/lifecycle.ts`（v2.3.0）：<https://github.com/Fission-AI/OpenSpec/blob/v2.3.0/src/core/lifecycle.ts>
6. PR [#2332](https://github.com/Fission-AI/OpenSpec/pull/2332)：fix(update): prevent project-local updates from changing global skills
7. Issue [#2337](https://github.com/Fission-AI/OpenSpec/issues/2337)：cross-spawn package is locked to a vulnerable version。Issue [#2347](https://github.com/Fission-AI/OpenSpec/issues/2347)：validate --strict passes a change whose .openspec.yaml is not valid YAML
8. Issue [#2348](https://github.com/Fission-AI/OpenSpec/issues/2348)：Direction: Make direct spec editing the default and move beyond delta specs
9. Issue [#2341](https://github.com/Fission-AI/OpenSpec/issues/2341)：Simplify OpenSpec skills, one at a time
