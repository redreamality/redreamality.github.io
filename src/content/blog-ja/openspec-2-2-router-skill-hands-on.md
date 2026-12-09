---
title: "OpenSpec 2.2 実地検証：/openspec ルーター skill の振り分け方と、skill がないときの CLI への切り替え"
description: "OpenSpec 2.2.0 で増えたのは 1 つだけ。openspec という名前のルーター skill と、skill に references/ フォルダを持たせる仕組みだ。Linux 上で 2.1.1 のグローバル導入とプロジェクト導入をそれぞれ 2.2.0 に上げてファイルの置き場所と profile の挙動を確かめ、OpenCode で /openspec を 3 回（進捗の質問、検証してアーカイブ、skill がない状態でのアーカイブ）実行し、openspec update が reference ファイルをどう復元し、どう上書きするかも試した。"
author: Remy
pubDate: 2026-11-30T09:00:00+08:00
lang: ja
translatedFrom: openspec-2-2-router-skill-hands-on
tags:
  - openspec
  - sdd
  - ai-coding
  - ai-agents
  - cli
series: openspec
---

**先に結論：** OpenSpec 2.2.0 で増えたのは `openspec` という skill 1 つだけだ。チャット欄に `/openspec` と打って何か一言添えると、質問に答えるか、12 個のワークフロー skill のうち該当するものに仕事を渡すか、複数を順番に実行する。必要な skill が入っていなければ、その手順は agent に CLI で直接やらせる。[1] それ以外は何も変わっていない。CLI の help 81 ページは 2.1.1 と一字一句同じで、ツール ID も 87 個のまま、既存 6 個の skill ファイルもバイト単位で同一だった。アップグレードのリスクは低く、上げることを勧める。気をつけたいのは新しくできた `references/` フォルダだけだ。中を書き換えると次の `update` で上書きされ、ファイルを足すといずれ消される。

| 状況 | やること |
| --- | --- |
| CLI を上げる | `npm install -g @fission-ai/openspec@latest`（Node 22.20.0 以上が必要）。Homebrew なら `brew upgrade openspec`。[2] |
| skill をマシン全体に入れている（2.1 以降の新規リポジトリの既定） | どこかのフォルダで `openspec update` を 1 回。`Updated the 7 skills for this machine` と出れば完了。 |
| skill をプロジェクトに置いている | プロジェクトごとに `openspec update` を実行し、新しく増えた `.agents/skills/openspec/`（Claude Code なら `.claude/skills/openspec` のリンクも）をコミット。 |
| 呼び出し方 | Claude Code、Cursor、OpenCode、Gemini CLI、GitHub Copilot などは `/openspec`、Codex は `$openspec`、Kimi Code は `/skill:openspec`。[3] |
| 使う skill がもう決まっている | これまで通り `/openspec-propose`、`/openspec-apply-change` など。名前も動きも変わらない。 |
| カスタム profile を使っている | ルーターはそれでも入る。`openspec config profile` の一覧に出ないだけ。ワークフローを 1 つも選ばない profile では、ルーターも入らない。 |
| ルーターにチームのルールを足したい | `.agents/skills/openspec/` の中は触らない。`openspec/config.yaml` の `context` と `rules` に書くか、自分で skill を作る。 |
| チームメイトがまだ 2.1.1 | 混在して問題ない。2.1.1 の `update` は（`--force` を付けても）ルーターを消さない。自分では入れないだけ。 |

OpenSpec シリーズの 2 本目。前回の [OpenSpec 2.1 実地検証](/ja/blog/openspec-2-1-hands-on-upgrade/) では `/opsx` の廃止と、skill が `.agents` やグローバルに移った話を書いた。本稿はすでに 2.x を使っている前提で進める。OpenSpec が初めてなら [OpenSpec チュートリアル：CLI の導入、コマンド、AGENTS.md、実践例](/ja/blog/openspec-tutorial-cli-commands-agents-md-examples/) から。複数リポジトリなら [OpenSpec Stores のマルチリポジトリ実践](/ja/blog/openspec-1-5-stores-beta-update-guide/)、BMAD や Spec Kit との比較は [仕様駆動開発フレームワークの比較](/ja/blog/-sddbmad-vs-spec-kit-vs-openspec-vs-promptx/) を参照してほしい。

## 2.2.0 で増えたのは入口 1 つだけ

2.2.0 は 11 月 24 日に公開された（npm の公開時刻は 19:58 UTC）。release notes のアップグレード手順は一文だけで、`openspec update` を実行すれば `openspec` ルーター skill が追加され、ほかの skill には一切手を付けない、とある。[2] 残る 2 項目は skill の `references/` 対応と、新しい `openspec.exe` がまだロックされているときに Windows のインストールスクリプトが最大 5 秒リトライするようになった修正（#2302）だ。

「ほかの skill には手を付けない」は実際に確かめた。2.1.1 でプロジェクトに 6 個の skill を入れてコピーを取り、2.2.0 で `update` をかけてから比べると、違いは `openspec/` が 1 つ増えたことだけで、ほかのファイルはバイト単位で同じだった。CLI のほうは、両バージョンの全コマンドとサブコマンドの `--help` を書き出すと計 81 ページあり、`diff` は空だった。`init --tools` が受け付けるツール ID はどちらも 87 個。つまり今回のアップグレードはスクリプトにも CI にも普段の使い方にも影響しない。変わったのは agent が読む指示だけだ。

<figure class="not-prose my-6"><svg viewBox="0 0 760 330" role="img" aria-label="/openspec が一文を受け取ったあとの動き" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-rt" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">/openspec が一文を受け取ったあとの動き</text><rect x="12" y="48" width="180" height="236" rx="8" fill="#64748b" fill-opacity="0.08"/><text x="22" y="70" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">あなたの依頼</text><rect x="22" y="86" width="160" height="44" rx="6" fill="#64748b" fill-opacity="0.16"/><text x="30" y="113" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">/openspec ＋ 何でも</text><rect x="22" y="148" width="160" height="44" rx="6" fill="#64748b" fill-opacity="0.16"/><text x="30" y="175" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">「X はどこまで進んだ？」</text><rect x="22" y="210" width="160" height="44" rx="6" fill="#64748b" fill-opacity="0.16"/><text x="30" y="237" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">「X を検証してアーカイブ」</text><rect x="224" y="48" width="250" height="236" rx="8" fill="#3b82f6" fill-opacity="0.12"/><text x="234" y="70" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">openspec/SKILL.md（57 行、常に読む）</text><rect x="234" y="90" width="230" height="40" rx="6" fill="#3b82f6" fill-opacity="0.2"/><text x="244" y="115" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">OpenSpec とは何か、ファイルの場所</text><rect x="234" y="152" width="230" height="40" rx="6" fill="#3b82f6" fill-opacity="0.2"/><text x="244" y="177" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">12 行の振り分け表：依頼 → skill</text><rect x="234" y="214" width="230" height="40" rx="6" fill="#3b82f6" fill-opacity="0.2"/><text x="244" y="239" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">複数ステップ：順番に 1 つずつ</text><line x1="194" y1="166" x2="220" y2="166" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-rt)"/><rect x="510" y="48" width="238" height="72" rx="8" fill="#10b981" fill-opacity="0.16"/><text x="520" y="70" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">質問に答える</text><text x="520" y="90" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">where-things-stand.md か answers.md を読む</text><text x="520" y="108" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">先に状態を確認し、次の一手を提案して待つ</text><line x1="476" y1="166" x2="506" y2="84" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-rt)"/><rect x="510" y="130" width="238" height="72" rx="8" fill="#8b5cf6" fill-opacity="0.16"/><text x="520" y="152" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">導入済みの skill に渡す</text><text x="520" y="172" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">例：openspec-archive-change</text><text x="520" y="190" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">その skill のルールはそのまま（止まる所で止まる）</text><line x1="476" y1="166" x2="506" y2="166" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-rt)"/><rect x="510" y="212" width="238" height="72" rx="8" fill="#f59e0b" fill-opacity="0.16"/><text x="520" y="234" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">必要な skill が未導入</text><text x="520" y="254" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">without-skills.md を読み CLI で実行</text><text x="520" y="272" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">例：openspec archive &lt;name&gt; --yes</text><line x1="476" y1="166" x2="506" y2="248" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" marker-end="url(#ah-rt)"/><text x="12" y="312" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">12 個のワークフロー skill は今まで通り直接呼べる。ルーターは入口が 1 つ増えただけ。</text></svg></figure>

なぜ入口をもう 1 つ増やすのか。12 個のワークフロー skill の名前は覚えにくい。`new`、`continue`、`ff` はどれも計画を書くもので、違いは 1 つずつ書くか一度に全部書くかだ。`sync` と `archive` はどちらも spec をマージするが、change を閉じるかどうかが違う。メンテナーの説明では、モデルは単体だと OpenSpec のフォルダもコマンドもどのワークフローが合うかも知らず、当て推量になる。ルーターはその地図を渡し、まずプロジェクトの実際の状態を確認させる。[1] 筋のいい判断だと思う。skill の一覧が長くなるほど、「どれを使えばいいか分からないときはまずここ」という場所が必要になる。

## ルーターの中身

まずファイルから。グローバル導入のマシンでは `~/.agents/skills/` に `openspec` フォルダが増え、`~/.claude/skills/openspec` はそこへ戻るリンクになる。ほかの skill と同じ作りだ。

![2.1.1 のグローバル skill で初期化したプロジェクトで 2.2.0 の update を実行：dry-run はこのフォルダで変わるファイルはないとだけ表示し、マシンの skill も更新すると注記する。本実行で 7 個の skill が v2.2.0 に更新される。~/.agents/skills/openspec には SKILL.md と、references フォルダの answers.md、where-things-stand.md、without-skills.md があり、合計 140 行](/assets/openspec-2-2-router-skill-hands-on/update-global-2-2-0.webp)

`SKILL.md` は 57 行で、やっていることは 4 つ。冒頭の 2 文で OpenSpec とは何かを説明し、次に最小限のフォルダ地図を置く（`openspec/specs/` が現在の振る舞い、`openspec/changes/<name>/` が計画中の変更 1 件、アーカイブ済みは `archive/` へ）。続いて 12 行の表があり、左がユーザーのやりたいこと、右が使う skill。最後にいくつかのルールがある。依頼が 2 行に当てはまりそうなら聞き返す、複数ステップは順番に 1 つずつ、ある skill がユーザーを待てと言ったらそこで止まる。frontmatter には `allowed-tools: Bash(openspec:*)` とあり、実行を求めるのは `openspec` コマンドだけだ。

見落としやすいルールがもう 1 つある。agent が自分の判断でこの skill を選び、`openspec list --json` が `"root": null` を返したら、そのプロジェクトは OpenSpec を使っていないので、skill は脇に置いて普通に答える。グローバル導入では特に大事だ。グローバルの skill はマシン上のすべてのリポジトリから見えるのだから。

`references/` の 3 ファイルは、SKILL.md が必要と判断したときだけ開かれる。

- `where-things-stand.md`（10 行）：進捗や次の一手を聞かれたときに読む。答える前に `openspec list --json` と `openspec status --change "<name>" --json` を実行し、状況を 1〜2 文で伝え、次の一手とそれを担う skill を挙げて実行を提案する。ユーザーが了承するまでは手を付けない。
- `answers.md`（35 行）：使い方や設定を聞かれたときに読むコマンド早見表。フラグに頼る前に `openspec <command> --help` で確認するよう agent に念を押している。
- `without-skills.md`（38 行）：skill が入っていないときに読む。skill ごとに同等の CLI 手順が書いてある。apply なら `openspec instructions apply --json` が挙げるコンテキストファイルを読み、タスクを順にこなし、終わるたびに `- [ ]` を `- [x]` にする。archive ならタスクが全部終わっているか確かめ、終わっていないものがあればユーザーに聞いてから `openspec archive "<name>" --yes` を実行する。sync に対応するコマンドはないので、手でマージするかアーカイブするかのどちらかになる。

2.3.0 以降、`without-skills.md` は削除された。必要な skill がないとき、ルーターはそのステップで止まり、インストールするよう案内する。詳しくは[OpenSpec 2.3 実地検証：lifecycle actions の書き方と発火タイミング、update がグローバル skill に触れなくなった件](/ja/blog/openspec-2-3-lifecycle-actions-hands-on/)を参照。

「本体は短く、詳細は必要なときに読む」というこの形が、release の言う references だ。agent はもともと SKILL.md を先に読み、指示があれば別のファイルを開く。OpenSpec はそのファイルを skill と一緒にインストール・更新するようになった。[1]

## アップグレード：どちらの導入方法でもファイルが増えるだけ

2.1.1 でリポジトリを 2 つ用意した。1 つは新規リポジトリの既定であるグローバル導入、もう 1 つは `--scope project`。どちらもツールは Claude Code、Codex、OpenCode を選び、そのうえで 2.2.0 に切り替えた。

グローバルのほうでは、`openspec update --dry-run` の出力は「このフォルダで変わるファイルはない」という一文と、`~/.agents/skills` の skill も更新するという注記だけだった。つまり dry-run はグローバルフォルダに追加されるファイルを列挙しない。事前に確かめたければ自分で `~/.agents/skills` を見るしかない。本実行では `Updated the 7 skills for this machine` と表示され、`~/.agents/.skill-lock.json` の各 skill の `ref` が `v2.2.0` になった。もう一度実行すると `up to date` になる。

プロジェクト導入のほうは dry-run がはっきり出る。6 ファイルで、4 つはルーターの SKILL.md と 3 つの reference、1 つは `.claude/skills/openspec` のリンク、最後が `~/.config/openspec/config.json`。アップグレード後の `git status` は未追跡のパスが 2 行あるだけで、変更も削除もなかった。

![2.1.1 のプロジェクト skill を持つリポジトリで 2.2.0 の update を実行：dry-run は ~/.config/openspec/config.json を含む 6 ファイルの追加を表示。その後の git status は .agents/skills/openspec/ と .claude/skills/openspec の未追跡 2 件だけ。.claude/skills に openspec のリンクが増え、2.1.1 と 2.2.0 の skill フォルダの差は openspec だけ、help 81 ページは完全に一致](/assets/openspec-2-2-router-skill-hands-on/update-project-2-2-0.webp)

この `config.json` には一言触れておきたい。テスト用のマシンはそれまでグローバル設定を書いたことがなく、2.2.0 は初回実行時に `profile: core` と 6 つのワークフローを持つ設定を書いた。これは PR #2287 の中の修正と関係がある。ルーターが一時期 core の 7 番目のワークフロー扱いだったせいで、一度きりの profile 移行で既存ユーザーが「カスタム」と判定され、ルーターが入らないうえ、`update` のたびに core のワークフローが足りないと言われていた。リリース前にルーターはワークフローに数えないよう改められ、6 つが揃っていれば core として移行する。[4] 実測でも、2 つのリポジトリはアップグレード後も core のままだった。

細かい点をもう 1 つ。2.2.0 で新規リポジトリを作ると、`init` の出力はすでに「7 skills」になっているのに、「Getting started」の欄は相変わらず `/openspec-propose` から始めるよう勧めていて、`/openspec` には触れていない。新しい入口はドキュメントと口コミで知ってもらうしかない。

## profile の一覧にルーターはないが、常に入っている

`openspec config profile` で開く選択肢は今も 12 個のワークフローで、ルーターはない。ドキュメントによると、ルーターは選ぶワークフローではなく入口なので、profile にワークフローが 1 つでもあれば入る。[5]

3 種類の profile で確かめた。

![カスタム profile の 3 パターン：archive を外すと update が openspec-archive-change を削除し、ルーターは残る。グローバル導入で propose、apply、archive、verify だけを選ぶと update 後は 6 個の skill になり、ルーターと自動で加わった sync-specs を含む。ワークフローを空にすると profile は none と表示される](/assets/openspec-2-2-router-skill-hands-on/custom-profile-router.webp)

- プロジェクト導入で core から archive を外した場合：`update` は `openspec-archive-change` と Claude 側のリンクを消し、ルーターは残し、最後に「カスタム profile に core ワークフローが 1 つ足りない：archive」と表示した。
- グローバル導入で propose、apply、archive、verify だけを選んだ場合：結果は 6 個の skill。ルーターと選んだ 4 つのほかに `openspec-sync-specs` も入った。archive か bulk-archive を選ぶと sync が自動で付く、という以前からの profile のルールで、ソースの `getProfileWorkflows` にある。
- ワークフローを空にした場合：dry-run は 18 件の削除を表示し、`.agents/skills/` ごとなくなり、ルーターも一緒に消えた。changelog の「ワークフローのない profile は何も入れない」と一致する。

ここから覚えておきたいことが 1 つ導ける。**既定の core profile には verify が入っていない**。release notes の看板の例「verify add-auth, then archive it」は、既定のインストールでは言った瞬間に skill の欠けに突き当たる。ルーターの CLI への切り替えは一部の人向けの隅の機能ではなく、ほとんどの人が初回から通る道だ。

## OpenCode で /openspec を 3 回実行

続いて agent での実際の呼び出し。プロジェクトは前回の `greet.py` の小さな例をそのまま使う。`add-shout-flag` という変更は実装済みで、4 つのタスクにはすべてチェックが入り、テストも通る。足りないのは `design.md` だけだ（spec-driven スキーマでは design は任意）。OpenCode 2.3.2 の非対話モード `opencode run` を使い、モデルは OpenCode の無料モデル big-pickle（deepseek-v4.1-flash と mimo-v2.6-flash の無料枠はその日すでに尽きていた）。

### 進捗を聞く：先に調べ、答え、勝手に始めない

1 回目は core profile のリポジトリで「where does add-shout-flag stand?」と聞いた。agent は `openspec` skill を読み込み、指示どおり `where-things-stand.md` を読み、`openspec list --json`、`openspec status --change add-shout-flag --json`、`openspec show` を実行してから答えた。4 つのタスクは完了、proposal・specs・tasks はある、`design.md` がない、CLI の示す次の一手は design を書くこと、という内容だ。

![OpenCode と big-pickle で /openspec where does add-shout-flag stand? を実行：openspec skill を読み込み、where-things-stand.md を読み、openspec list、status、show を実行し、さらに without-skills.md を読む。回答は 4 つのタスクが完了し design.md がないこと、design を書くのに通常使う openspec-continue-change が入っていないことを伝え、design を書いてから検証とアーカイブに進むか尋ねている](/assets/openspec-2-2-router-skill-hands-on/agent-router-where-stands.webp)

さらに一歩踏み込んでもいた。design を書くのは本来 `openspec-continue-change` の仕事だが、これは core に入っていないので、`without-skills.md` も読んだ。そのうえで、`openspec config profile` で入れることもできるし CLI の手順で進めることもできると伝え、design を書いてから検証とアーカイブに進むかを尋ねてきた。その間ファイルは 1 つも変えていない。`where-things-stand.md` の求める「提案して、了承を待つ」そのものだ。

惜しいのは、design を必須の次の一手として扱ったことだ。`openspec status` は design が `ready` だと報告しているだけで、必須とは言っていない。ルーターがその状態をそのまま伝えたことで、任意の成果物が ToDo に変わってしまった。初心者には小さいが本物の誤誘導になる。

### core で検証してアーカイブ：半分は CLI、半分は skill

2 回目は「verify add-shout-flag, then archive it」。verify は入っておらず archive は入っているので、両方のパターンを一度に試せる。

agent は `without-skills.md` の verify の節に従い、タスクと spec を読み、コードを読み、`python greet.py Ada --shout` と単体テストを実行して、2 つのシナリオが満たされていることを確かめた。次に `openspec-archive-change` を読み込む。この skill はまずアーカイブ先に同名のフォルダがないかを確認し（2.1.1 で直った問題だ）、それから私に質問しようとした。非対話の実行だったので質問は OpenCode に取り消され、agent は「妥当な前提を置いて明記する」形で続けた。`openspec-sync-specs` を呼んで要件をメインの spec にマージし、change フォルダを手で `archive/2026-11-30-add-shout-flag/` に移した。前回と同じく、archive skill は最後まで `openspec archive` コマンドを呼ばなかった。メインの spec には「Shout the greeting」と 2 つのシナリオが加わり、`openspec validate --all` も通った。

### skill がまったくない状態で検証してアーカイブ：すべて CLI

3 回目は propose、explore、apply、update だけを選んだリポジトリで、verify も archive も sync もない。同じ一文を投げた。

![verify、archive、sync の skill がないリポジトリで OpenCode が /openspec verify add-shout-flag, then archive it を実行：without-skills.md を読み、タスク・spec・コードを確認してテストを実行し、openspec archive --help と validate を確かめ、一時コピーでアーカイブを試してから、プロジェクトで openspec archive add-shout-flag --yes を実行。最後に 2 つの skill が未導入で CLI の手順で済ませたこと、導入方法を伝えている](/assets/openspec-2-2-router-skill-hands-on/agent-router-verify-archive-fallback.webp)

検証は 2 回目と同じだった。アーカイブでは、agent は `openspec archive --help` を見て `openspec validate` を実行し、そのうえで自分の判断でプロジェクト全体を `/tmp` にコピーして先に試しにアーカイブした。問題がないと分かってから、プロジェクトで `openspec archive add-shout-flag --yes` を実行している。できあがったメインの spec は 2 回目とほぼ同じで、違いは空行 1 つ。CLI が `## Requirements` の見出しの下に空行を入れていて、書式としてはこちらのほうが整っている。最後に、verify と archive が入っていないこと、CLI の手順で済ませたこと、`openspec config profile` と `openspec update` で入れられることを伝えた。ドキュメントに書かれたルーターの約束どおりだ。[5]

<figure class="not-prose my-6"><svg viewBox="0 0 760 268" role="img" aria-label="3 回の実測で agent が実際に開いたファイル" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-ld" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">3 回の実測で agent が実際に開いたファイル</text><text x="194" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">SKILL.md</text><text x="194" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6">57 行</text><text x="276" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">where-things-stand</text><text x="276" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6">10 行</text><text x="418" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">answers</text><text x="418" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6">35 行</text><text x="490" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">without-skills</text><text x="490" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6">38 行</text><text x="596" y="58" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">追加で呼んだ skill</text><text x="596" y="74" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.6"></text><rect x="12" y="86" width="736" height="44" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="105" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">進捗を聞く</text><text x="22" y="122" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">core</text><rect x="190" y="94" width="76" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="228.0" y="112" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">読んだ</text><rect x="272" y="94" width="136" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="340.0" y="112" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">読んだ</text><rect x="414" y="94" width="66" height="28" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="447.0" y="112" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">読まず</text><rect x="486" y="94" width="100" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="536.0" y="112" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">読んだ</text><text x="596" y="112" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">なし（continue 未導入と案内）</text><rect x="12" y="138" width="736" height="44" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="157" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">検証→アーカイブ</text><text x="22" y="174" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">core、verify なし</text><rect x="190" y="146" width="76" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="228.0" y="164" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">読んだ</text><rect x="272" y="146" width="136" height="28" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="340.0" y="164" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">読まず</text><rect x="414" y="146" width="66" height="28" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="447.0" y="164" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">読まず</text><rect x="486" y="146" width="100" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="536.0" y="164" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">読んだ</text><text x="596" y="164" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">archive-change、sync-specs</text><rect x="12" y="190" width="736" height="44" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="209" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">検証→アーカイブ</text><text x="22" y="226" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">archive/sync を外す</text><rect x="190" y="198" width="76" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="228.0" y="216" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">読んだ</text><rect x="272" y="198" width="136" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="340.0" y="216" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">読んだ</text><rect x="414" y="198" width="66" height="28" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.9" stroke-dasharray="4 3"/><text x="447.0" y="216" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.5">読まず</text><rect x="486" y="198" width="100" height="28" rx="5" fill="#3b82f6" fill-opacity="0.32"/><text x="536.0" y="216" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.9">読んだ</text><text x="596" y="216" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">なし（すべて CLI）</text><text x="12" y="256" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">OpenCode 2.3.2 + big-pickle、各行が 1 回の実行。answers.md は一度も開かれず：依頼は使い方ではなく進捗と作業だった。</text></svg></figure>

3 回の実行で実際に開かれたファイルを並べると、必要なときだけ読む仕組みはきちんと働いている。57 行の SKILL.md は毎回読まれ、3 つの reference は必要なときだけ開かれ、`answers.md` は 3 回とも触れられなかった。

### 切り替えは機能する。ただしブレーキはモデル次第

この切り替えについての評価は、ちゃんと使えるし、思っていたより安定している、というものだ。ただ、1 点は頭に入れておきたい。`without-skills.md` の archive の節は「終わっていないものがあればユーザーに伝えて尋ねる」と書いているのに、実際に走るコマンドには `--yes` が付いていて、CLI 自身の確認は飛ばされる。3 回目では、design.md がないことを agent が自分で「問題ない」と判断し、尋ねずに進んだ。判断は正しかったが、このブレーキは完全にモデルの理解に乗っている。

2 回のアーカイブはどちらも `opencode run` の非対話モードだったので、「承認が要るステップでは止まる」ことは直接確かめられていない。2 回目で archive skill の質問が消えたのはツールが取り消したからで、モデルが飛ばしたわけではない。対話セッションなら止まってこちらを待つはずだ。アーカイブ前に人の確認を必ず挟みたいリポジトリなら、archive と verify の両方を入れて、それぞれの確認手順は専用の skill に任せ、ルーターの切り替えに頼り切らないことを勧める。

## references/：update は直してくれるが、上書きもする

2.2.0 の release notes には改善として、削除や編集をされた reference ファイルは次の `openspec update` で元に戻る、という項目が独立して載っている。[2] 仕組みとしては、SKILL.md の frontmatter に `metadata.references: "4dc55c469b49"` が加わり、その skill の reference のダイジェストを持っている。そして `update` は SKILL.md だけでなく skill フォルダ全体を比べるようになった。[4] プロジェクト導入のリポジトリで 4 つのケースを試した。

<figure class="not-prose my-6"><svg viewBox="0 0 760 270" role="img" aria-label="openspec update は references/ のファイルをどう扱うか" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah-up" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="12" y="26" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">openspec update は references/ のファイルをどう扱うか</text><text x="22" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">やったこと</text><text x="452" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">次の update</text><text x="592" y="56" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.7">結果</text><rect x="12" y="66" width="736" height="36" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="89" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">answers.md を削除</text><text x="452" y="89" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">dry-run：add</text><rect x="586" y="71" width="156" height="26" rx="5" fill="#10b981" fill-opacity="0.22"/><text x="594" y="89" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">復元される</text><rect x="12" y="110" width="736" height="36" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="133" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">where-things-stand.md にチームのルールを追記</text><text x="452" y="133" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">dry-run：update</text><rect x="586" y="115" width="156" height="26" rx="5" fill="#ef4444" fill-opacity="0.22"/><text x="594" y="133" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">丸ごと上書き、ルール消失</text><rect x="12" y="154" width="736" height="36" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="177" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">references/team.md を追加、skill は無変更</text><text x="452" y="177" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">No changes</text><rect x="586" y="159" width="156" height="26" rx="5" fill="#f59e0b" fill-opacity="0.22"/><text x="594" y="177" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">当面は残る</text><rect x="12" y="198" width="736" height="36" rx="6" fill="#64748b" fill-opacity="0.06"/><text x="22" y="221" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">同上＋SKILL.md も編集（または新版が書き換え）</text><text x="452" y="221" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">dry-run：delete</text><rect x="586" y="203" width="156" height="26" rx="5" fill="#ef4444" fill-opacity="0.22"/><text x="594" y="221" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">team.md が消える</text><text x="12" y="258" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">SKILL.md の metadata.references に references のダイジェストがあり、update は skill フォルダ全体を比較する。</text></svg></figure>

![references フォルダへの 4 種類の変更：answers.md を削除すると dry-run は add と表示し update で復元。where-things-stand.md の末尾にチームのルールを足すと dry-run は update と表示し、update 後のルールの件数は 0。references/team.md を追加すると No changes でファイルは残る。SKILL.md も編集すると dry-run は team.md の delete と SKILL.md の update を表示し、update 後は team.md も SKILL.md の編集も消えている](/assets/openspec-2-2-router-skill-hands-on/references-repair.webp)

最初の 2 つは修復だ。うっかり消したファイルが戻るのはありがたい。編集したファイルは丸ごと置き換えられ、チームのルールの `grep` 件数は 0 になった。前回書いたのと同じ古い問題で、`update` は「あなたが編集した」ことを守るべきものとして扱わず、dry-run もただの `update` と表示するだけだ。

残りの 2 つはもっと見えにくい。`references/` に `team.md` を足しても、skill 本体が変わっていなければ `update` は `No changes` と言ってファイルを残す。安全そうに見える。ところが skill を書き直す必要が出た途端（誰かが SKILL.md を編集した、あるいは将来のリリースがルーターを更新した）、dry-run に `delete .agents/skills/openspec/references/team.md` が並び、本実行で消える。足したファイルがいつまで生き残るかは、OpenSpec が次にいつその skill を更新するか次第だ。時限爆弾と言っていい。

結論は単純で、`.agents/skills/openspec/` は読み取り専用として扱うこと。チームの決まりごとは `openspec/config.yaml` の `context` と `rules` に書く。agent が proposal や tasks などを生成するとき、`openspec instructions` がそれを一緒に渡してくれる。もっと長い説明が要るなら、組み込み skill と名前がぶつからない skill、たとえば `.agents/skills/team-openspec/` を作る。`update` はそれに触れない。

## コミュニティの反応と、これから変わりそうなこと

この 1 週間、OpenSpec のリポジトリにルーターのバグ報告はなかった。2.2.0 に関係する issue は小さなものが 2 つだけで、`init` の最後に出るシェル補完の案内が赤字でエラーに見えるという件（#2311）と、ドキュメントの `nix profile install` が Nix で非推奨の別名扱いになっているという件（#2316）だ。[6][7] X での話題は機能の紹介が中心で、たとえば「既存の 12 個の skill に入口が 1 つ。既存のコマンドはそのまま使え、承認が要るステップでは今も止まる」といったものだ。[8] こうした重い skill は好きではなく、いずれ淘汰されると見る声もある。本人はまだ OpenSpec を使っているのだが。[9]

もっと注目したいのはメンテナー自身の方向性だ。PR #2298 は未マージの設計案で、どの skill も単独で仕事を終えられるようにしようと提案している。12 個のワークフローを 10 個にまとめて全部を既定で入れ、`openspec config profile` を廃止し、ルーターの `without-skills.md` もなくす。理由は、skill が任意だとどの skill もほかの skill があるかどうか分からないから、というものだ。[10] この案が実現すれば、本稿で試した CLI への切り替えは過渡的な設計だったということになるかもしれない。

もう 1 つ、main にはマージ済みだがまだリリースされていないものがある。lifecycle actions（#2305、#2306、#2307、11 月 27〜29 日にマージ）だ。`openspec/config.yaml` の `lifecycle:` に名前付きの agent 向け指示を宣言して `change.create.before` や `change.apply.before` などのチェックポイントに結び付けると、propose、apply、archive の各 skill が適切なタイミングで実行する。`openspec lifecycle actions` コマンドも加わる。リリース待ちのバージョン PR（#2309）ではこれが 2.3.0 として並んでいる。[11] いずれもまだ npm には出ておらず、本稿では試していない。リリースされてから改めて書く。

2.3.0（12 月 2 日）で lifecycle actions が正式にリリースされた。詳しくは[OpenSpec 2.3 実地検証：lifecycle actions の書き方と発火タイミング、update がグローバル skill に触れなくなった件](/ja/blog/openspec-2-3-lifecycle-actions-hands-on/)を参照。

## 試せなかったこと

- Claude Code と Codex での実際のルーター呼び出し（このマシンではどちらもログインしていない）、Kimi Code の `/skill:openspec`。
- 対話セッションで、複数ステップの依頼が承認の要るステップで本当に止まるか。agent の 3 回の実行はいずれも非対話だった。
- Windows のインストールリトライ（#2302）、Homebrew、Nix、スタンドアロンのバイナリ。
- 無料モデル以外。big-pickle はルールをよく守ったが、もっと押しの強いモデルだと、切り替え時の「まずユーザーに聞く」というブレーキが保たれるとは限らない。

## 参考資料

1. OpenSpec CHANGELOG、2.2.0（PR #2287）：<https://github.com/Fission-AI/OpenSpec/blob/main/CHANGELOG.md>
2. OpenSpec v2.2.0 release notes：<https://github.com/Fission-AI/OpenSpec/releases/tag/v2.2.0>、インストールのドキュメント：<https://openspec.dev/docs/installation>
3. OpenSpec ドキュメント、Quickstart（Not sure what to ask? Start with openspec）：<https://openspec.dev/docs/quickstart>
4. PR [#2287](https://github.com/Fission-AI/OpenSpec/pull/2287)：add an /openspec router with references, keeping every skill as a tab-complete shortcut
5. OpenSpec ドキュメント、Skills：<https://openspec.dev/docs/skills>、Profiles：<https://openspec.dev/docs/profiles>
6. Issue [#2311](https://github.com/Fission-AI/OpenSpec/issues/2311)：Shell completion tip has unexpected color
7. Issue [#2316](https://github.com/Fission-AI/OpenSpec/issues/2316)：Nix command install is deprecated
8. @Jaythschild の X 投稿（2026-11-27）：<https://x.com/Jaythschild/status/2126244665867313160>、@liuzhihangs（2026-11-26）：<https://x.com/liuzhihangs/status/2125780614217650310>
9. @HikariLanCN の返信（2026-11-26）：<https://x.com/HikariLanCN/status/2125876188812050927>
10. PR [#2298](https://github.com/Fission-AI/OpenSpec/pull/2298)：docs(skills): brief for skills that each do one job and stand alone
11. PR [#2305](https://github.com/Fission-AI/OpenSpec/pull/2305)、[#2306](https://github.com/Fission-AI/OpenSpec/pull/2306)、[#2307](https://github.com/Fission-AI/OpenSpec/pull/2307)：lifecycle actions、バージョン PR [#2309](https://github.com/Fission-AI/OpenSpec/pull/2309)：chore(release): version packages
