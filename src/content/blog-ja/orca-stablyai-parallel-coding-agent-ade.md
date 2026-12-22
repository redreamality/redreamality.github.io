---
title: "Orca 詳解：20 万スターのオープンソース Agent IDE が並列コーディングエージェントを git worktree に入れたあと、ボトルネックはどこへ移ったのか"
seoTitle: "Orca（stablyai/orca）とは：並列コーディングエージェント向け ADE、ハーネスとの違い、実際の限界"
description: "Stably AI がオープンソースで公開する Orca（stablyai/orca、MIT）は 2026 年 12 月 22 日に GitHub スター 202,586 に達した。本稿では worktree 分離、端末デーモン、リモート実行、モバイルアプリ、Bots、CLI オーケストレーションを整理し、ADE とハーネスの役割分担を説明し、Claude Code、Codex、Cursor、OpenCode、Herdr との選び分けを示す。デフォルトの Yolo 権限、メモリ使用量、リモート接続、レビュー負荷、スター急増をめぐるコミュニティの声もまとめた。"
author: Remy
pubDate: 2026-12-22T12:00:00+08:00
lang: ja
translatedFrom: orca-stablyai-parallel-coding-agent-ade
tags:
  - ai-agents
  - ai-coding
  - agent-harness
  - developer-tools
  - open-source
---

**結論から言うと：** Orca（[stablyai/orca](https://github.com/stablyai/orca)）は新しいコーディングエージェントでも、モデルでもない。オープンソース（MIT）のデスクトップ向け Agent IDE で、公式には ADE（Agentic Development Environment、エージェントのための開発環境）と呼ばれている。すでに使っている Claude Code、Codex、Grok、OpenCode などのコマンドラインエージェントを 1 つのウィンドウにまとめ、タスクごとに独立した git worktree を割り当て、状態追跡、diff レビュー、リモート実行、スマホアプリをつなぐ。2026 年 12 月 22 日（上海時間）時点で、GitHub API 上のスターは 202,586、フォークは 13,133 だった。

使うかどうかは、次の 3 つの境界で判断できる。

| 使い方 | 向いている選択 | 理由 |
| --- | --- | --- |
| 一度に 1 つのエージェントで、タスクを順番に進める | Claude Code、Codex、Cursor を直接使う | Orca は単一エージェントを賢くしない。UI が 1 層増える分だけ負担になる |
| 端末での作業が好きで、2〜3 セッションを同時に動かす | tmux + `git worktree`、または Herdr のような端末マルチプレクサ | 軽くて透明。GUI は要らない |
| 複数タスクや複数リポジトリを同時に進める、または同じタスクを複数のエージェントに解かせて最良を選ぶ | Orca のような ADE | 解決するのは分離、状態、レビュー、リモートからの操作であり、コード生成そのものではない |

先に一つ断っておきたい。並列化はコードを生み出す速度を上げられるが、読まなければならないコードの量は減らさない。エージェントが増えれば diff も増え、最後に足りなくなるのはたいてい人のレビュー時間とサブスクの利用枠である。

![Orca のデスクトップとモバイル：左に Bots とプロジェクト一覧、中央にエージェントとの対話、右に diff と変更ファイル、手前に同じ修正を表示するスマホアプリ（画像出典：stablyai/orca リポジトリの README、MIT）](/assets/orca-stablyai-parallel-coding-agent-ade/orca-desktop-mobile-hero.jpg)

## Orca はどこから来て、どこまで伸びたのか

リポジトリは 2026 年 3 月 17 日に作成され、Releases に残っている最古のバージョンは 3 月 21 日の v1.0.12 である。3 月 27 日、コントリビューターの nwparker が Hacker News に [Show HN: Open Source 'Conductor + Ghostty'](https://news.ycombinator.com/item?id=47549197) を投稿した。当時の説明は控えめだった。チームは一日中 Claude Code、Codex、Gemini を使い、Ghostty を気に入っていたが、複数の worktree を同時に開いて複数のエージェントを動かせるものが欲しかったので、社内で使っていたツールをオープンソースにした、という内容である。この投稿のポイントは 21 にとどまった。

その後の伸び方は急である。[MostStarred](https://moststarred.com/stablyai/orca) の集計によると、10 月 18 日の週に 10 万スターを超え、12 月 6 日の週には 1 週間で 19,698 スターを増やして過去最大の週となった。12 月 6 日と 13 日に終わる週は、いずれも GitHub の週間トレンドで 1 位だった。同じページには、直近 4 週間で 58,847 スター、その前の 4 週間で 32,675 スターとある。つまり公開直後に話題の山を迎えたのではなく、半年後になってさらに加速している。

![stablyai/orca の GitHub スター推移：4〜6 月は緩やかで、7 月から加速が続き、11 月末に 14 万を超えた（画像出典：stablyai/orca README に掲載された star-history.com のグラフ、MIT）](/assets/orca-stablyai-parallel-coding-agent-ade/orca-star-history.png)

開発のペースも速い。12 月 22 日時点でデスクトップ版の最新は v1.4.318、Releases の一覧は 1,083 件あり、Android パッケージや iOS シンボルファイルなどのモバイル向けリリースも含まれる。GitHub のコントリビューター API では 473 人が表示され、コミット数は約 3.5 万である。リリース履歴を見ると、3 月だけで安定版が 56 本、11 月と 12 月はそれぞれ 35 本と 32 本だった。README 自身も「毎日リリースしているので、この一覧はいつも遅れている。本当の機能一覧は changelog だ」と認めている。

開発元は Stably AI（法人名 Lovecast Inc.）である。[Y Combinator の企業ページ](https://www.ycombinator.com/companies/stably-ai-orca)では W22 バッチとされ、最初は AI テストプラットフォームの Stably を作り、その後 Orca に軸足を移した。創業者は 2 人で、CEO の Jinjing Liang（津晶）は元 Google Chrome のシニアエンジニア、Neil Parker は元 Uber の Tech Lead である。人数には 2 つの数字がある。YC のページは会社全体のチーム規模を 25 人としており、一方で X 上の中国語圏の書き手は「背後にいる 4 人の物語」という題でこのプロジェクトを紹介していた。前者は YC に登録された会社全体の人数、後者はプロジェクトの中心メンバーを指しており、そのまま比べるべき数字ではない。

## ADE はハーネスではない：どの層が何を担うのか

中国語圏のコミュニティには的確な言い方がある。[0xlangeai は X で](https://x.com/0xlangeai/status/2128673446897017025)、Orca が作っているのは ADE であり、多数のハーネスの上に立って、人と数十から数百のエージェントがどう協働し、どう割り当て、どう受け入れるかを解決するもので、特定のモデルに縛られない、と書いた。

3 層に分けてみる。

- **モデル層**は生成を担う。Opus、GPT、Grok といったモデルが、1 つのエージェントの書けるコードの質を決める。
- **ハーネス層**は 1 つのエージェントのループである。ツールをどう呼び、コンテキストをどう管理し、いつ権限を求めるか。Claude Code、Codex、OpenCode、Pi がここに当たる。このループは [エージェント・ハーネス・パターン：Claude Codeのコアループから学ぶ教訓](/ja/blog/inside-claude-code-agent-harness/) で分解した。
- **ADE 層**は複数のハーネスの上にある。エージェントのループは変えず、誰がどのディレクトリで動くか、誰が終わったか、誰があなたを待っているか、結果をどう比べるか、人がどこで介入するかを決める。

この分け方には、はっきりしたエンジニアリング上の意味がある。Orca の上限は、そこで動かすエージェントによって決まる。エージェントが誤った方針を選んだり、保守しにくいコードを書いたりしても、Orca が見つけてくれるわけではない。できるのは、複数の案を並べて見やすくし、diff 上で問題箇所を示せるようにすることだ。[公式ドキュメント](https://orca.dev/docs)も、Orca は「モデルではない」とし、自分の Claude、Codex、OpenCode のサブスクを使うと明記している。

<svg viewBox="0 0 920 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="モデル・ハーネス・ADE の 3 層分担と、Orca が git worktree 単位で複数のコーディングエージェントを並列に扱う構造" style="width:100%;max-width:920px;height:auto;margin:1.25rem auto;display:block;border-radius:10px;background:#0f172a;border:1px solid #334155;font-family:system-ui,-apple-system,sans-serif;">
  <defs><marker id="orca-ja-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L8,5 L0,9 z" fill="#94a3b8"/></marker></defs>
  <text x="24" y="32" fill="#e2e8f0" font-size="18" font-weight="700">3 層の分担：モデルが考え、ハーネスが単一エージェントを回し、ADE が人と群れを繋ぐ</text>
  <rect x="24" y="50" width="270" height="96" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="40" y="76" fill="#93c5fd" font-size="15" font-weight="700">モデル層</text>
  <text x="40" y="100" fill="#cbd5e1" font-size="13">Opus 5.5 · GPT-6 Astra · Grok 4.7 …</text>
  <text x="40" y="122" fill="#94a3b8" font-size="12">各社のサブスクで利用。Orca はモデルを販売しない</text>
  <rect x="324" y="50" width="270" height="96" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="340" y="76" fill="#86efac" font-size="15" font-weight="700">ハーネス層（コーディングエージェント CLI）</text>
  <text x="340" y="100" fill="#cbd5e1" font-size="13">Claude Code · Codex · OpenCode · Pi …</text>
  <text x="340" y="122" fill="#94a3b8" font-size="12">ツール呼び出し、コンテキスト、権限、単一セッションのループ</text>
  <rect x="624" y="50" width="272" height="96" rx="8" fill="#1e3a5f" stroke="#38bdf8" stroke-width="2"/>
  <text x="640" y="76" fill="#7dd3fc" font-size="15" font-weight="700">ADE 層：Orca</text>
  <text x="640" y="100" fill="#cbd5e1" font-size="13">worktree 分離 · 状態追跡 · diff レビュー</text>
  <text x="640" y="122" fill="#94a3b8" font-size="12">リモート · モバイル · Bots · CLI 連携</text>
  <line x1="294" y1="98" x2="320" y2="98" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <line x1="594" y1="98" x2="620" y2="98" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <text x="24" y="180" fill="#e2e8f0" font-size="16" font-weight="700">Orca の並列単位：1 タスク = 1 つの git worktree = 一組のエージェント端末</text>
  <rect x="24" y="196" width="190" height="240" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="40" y="222" fill="#fbbf24" font-size="14" font-weight="700">入口</text>
  <text x="40" y="250" fill="#cbd5e1" font-size="13">デスクトップ GUI</text>
  <text x="40" y="274" fill="#cbd5e1" font-size="13">orca CLI（エージェントからも呼べる）</text>
  <text x="40" y="298" fill="#cbd5e1" font-size="13">モバイルアプリ（iOS / Android）</text>
  <text x="40" y="322" fill="#cbd5e1" font-size="13">Slack / Linear / GitHub</text>
  <text x="40" y="346" fill="#cbd5e1" font-size="13">→ Orca Bots</text>
  <text x="40" y="382" fill="#94a3b8" font-size="12">GitHub / Linear / Jira</text>
  <text x="40" y="400" fill="#94a3b8" font-size="12">タスクから直接 worktree を作成</text>
  <rect x="250" y="196" width="170" height="240" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="266" y="222" fill="#fbbf24" font-size="14" font-weight="700">リポジトリの base ref</text>
  <text x="266" y="246" fill="#94a3b8" font-size="12">通常は origin/main</text>
  <rect x="266" y="262" width="138" height="44" rx="6" fill="#0f172a" stroke="#334155"/>
  <text x="276" y="282" fill="#cbd5e1" font-size="12">端末デーモン</text>
  <text x="276" y="298" fill="#94a3b8" font-size="11">閉じてもエージェントは継続</text>
  <rect x="266" y="316" width="138" height="44" rx="6" fill="#0f172a" stroke="#334155"/>
  <text x="276" y="336" fill="#cbd5e1" font-size="12">状態検出</text>
  <text x="276" y="352" fill="#94a3b8" font-size="11">OSC タイトル + エージェント hooks</text>
  <rect x="266" y="370" width="138" height="52" rx="6" fill="#0f172a" stroke="#334155"/>
  <text x="276" y="390" fill="#cbd5e1" font-size="12">実行場所</text>
  <text x="276" y="406" fill="#94a3b8" font-size="11">ローカル / SSH / リモートサーバー</text>
  <text x="276" y="418" fill="#94a3b8" font-size="11">/ worktree ごとにクラウド VM</text>
  <rect x="460" y="196" width="250" height="70" rx="8" fill="#172554" stroke="#3b82f6"/>
  <text x="476" y="220" fill="#bfdbfe" font-size="13" font-weight="700">worktree A · fix/login-race</text>
  <text x="476" y="242" fill="#cbd5e1" font-size="12">Claude Code · 専用ブランチとディレクトリ</text>
  <rect x="460" y="280" width="250" height="70" rx="8" fill="#172554" stroke="#3b82f6"/>
  <text x="476" y="304" fill="#bfdbfe" font-size="13" font-weight="700">worktree B · fix/login-race-2</text>
  <text x="476" y="326" fill="#cbd5e1" font-size="12">Codex · 同じタスクの別解</text>
  <rect x="460" y="364" width="250" height="70" rx="8" fill="#172554" stroke="#3b82f6"/>
  <text x="476" y="388" fill="#bfdbfe" font-size="13" font-weight="700">worktree C · billing-audit</text>
  <text x="476" y="410" fill="#cbd5e1" font-size="12">Grok / OpenCode · 別のタスク</text>
  <rect x="730" y="236" width="166" height="160" rx="8" fill="#3f1d1d" stroke="#f87171" stroke-width="2"/>
  <text x="744" y="262" fill="#fca5a5" font-size="14" font-weight="700">人がレビュー</text>
  <text x="744" y="288" fill="#fecaca" font-size="12">開始 ref との diff</text>
  <text x="744" y="310" fill="#fecaca" font-size="12">変更行にコメントを付ける</text>
  <text x="744" y="332" fill="#fecaca" font-size="12">まとめて差し戻す</text>
  <text x="744" y="354" fill="#fecaca" font-size="12">コミットして PR 作成</text>
  <text x="744" y="378" fill="#fca5a5" font-size="11">ここが本当のボトルネック</text>
  <line x1="214" y1="316" x2="246" y2="316" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <line x1="420" y1="300" x2="456" y2="231" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <line x1="420" y1="316" x2="456" y2="316" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <line x1="420" y1="332" x2="456" y2="399" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <line x1="710" y1="231" x2="742" y2="290" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <line x1="710" y1="316" x2="742" y2="316" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <line x1="710" y1="399" x2="742" y2="342" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-ja-a)"/>
  <text x="24" y="458" fill="#64748b" font-size="11">worktree はチェックアウトを分離するだけで、セキュリティサンドボックスではない。エージェントはプロセスが使えるファイルとネットワークに依然アクセスできる。</text>
</svg>

## 中心となる仕組み：1 タスク、1 worktree

[Worktrees のドキュメント](https://orca.dev/docs/model/worktrees)は、Orca を「worktree-native」と表現している。1 つのチェックアウトの中でブランチを切り替えたり stash したりする代わりに、タスクごとにリポジトリの独立したコピーをディスク上に持つ。各リポジトリには base ref（通常は `origin/main`）があり、各 worktree は自分の開始 ref、ブランチ、ファイル、エージェント端末を持つ。複数のエージェントが同時にコードを編集しても互いを上書きしないのは、このためである。

見落としやすい点がいくつかある。

1. **作成はバックグラウンドで進む。** ダイアログを送信したあと、`git fetch` と `git worktree add` はバックグラウンドで続き、その間に別の worktree へ切り替えられる。
2. **新しい worktree はクリーンなチェックアウトである。** `node_modules` や `.env` のような gitignore 対象のファイルは自動では現れない。Orca は 3 つの方法で補う。リポジトリ設定の Shared Paths（macOS では可能なら APFS クローン、そうでなければシンボリックリンク）、リポジトリ直下の `orca.yaml` にある `worktree.sharedDirectories`、そして `.worktreeinclude`（現時点ではリテラルパスのみ）である。`orca.yaml` の `scripts.setup` で、新しい worktree に依存関係を自動で入れられる。
3. **削除するとブランチも消える。** ブランチに未マージのコミットが残っている可能性がある場合、Orca はブランチを残すための確認ステップを出せる。
4. **中身は本物の git worktree である。** `cd` して `git rebase` や `git cherry-pick` を直接使えるし、自分で `git worktree add` した worktree もサイドバーに表示できる。

セッションの維持は、バックグラウンドの端末デーモンが担う。ウィンドウを閉じたりアプリがクラッシュしたりしてもエージェントのプロセスは止まらず、次に起動したときに同じプロセスへ再接続する。ただしマシン自体が再起動するとプロセスは消え、レイアウトと最後の端末出力だけが復元される。以前は tmux が担っていた役割を、アプリが引き受けている。

エージェントが作業中か入力待ちかは、端末の OSC タイトルシーケンスとエージェントの hooks から判定する。エージェントが作業中からアイドルに変わると、Orca はデスクトップ通知を出し、同じ信号をスマホにも送る。ウィンドウをたくさん開いているとき、どこを見るべきかを教えてくれるのはこの仕組みである。

## 1 つのウィンドウにとどまらない：オーケストレーション、リモート、モバイル、Bots

**オーケストレーション。** `orca` CLI はデスクトップアプリと一緒に入り、エージェント自身もこれを呼んで worktree を作ったり、別のエージェントを起動したりできる。その上に実験的なオーケストレーション層がある。[Orchestration のドキュメント](https://orca.dev/docs/cli/orchestration)は、これを Run（名前空間とコーディネーターの受信箱）、Task（依存関係と状態を持つ）、Dispatch（あるタスクをある端末で試す 1 回分）、Message、Decision gate（コーディネーターが答えるまでタスクを止める質問）に分けている。Settings → Experimental で有効にする必要があり、`orca orchestration run` のような古いコマンドはもう何もしない。インターフェースがまだ動いていることの表れだ。

**リモート。** [Ways to run Orca](https://orca.dev/docs/ways-to-run) は 4 つの場所を挙げている。自分のマシン、SSH ホスト、Remote Orca Server（beta）、worktree ごとに 1 台のクラウド VM（実験的、自分のクラウドアカウント上）である。SSH モードではファイルとエージェントはリモート側にあり、UI はノート PC に残る。リモートの端末セッションはそのホスト上の relay が保持するので、ノート PC を閉じても動き続ける。Remote Orca Server はセッションの状態全体をサーバーに置き、ノート PC、Web、スマホがクライアントとして接続する。注意点が 2 つある。サーバー上のエージェントのログインは別に設定する必要があり、ノート PC のログインは引き継がれない。また、ペアリング用リンクはパスワードと同じ扱いになる。

**モバイル。** iOS と Android のアプリをデスクトップとペアリングすると、状態確認、返信、ソース管理ができる。接続方法は 2 つで、LAN や Tailscale 経由でデスクトップのポート（デフォルト 6768）に直接つなぐか、Orca が運用する Relay（`relay.onorca.dev`）を経由する。

**Bots。** 11 月下旬に登場した Orca Bots では、Slack、Linear、GitHub で bot にバグを渡せる。bot は自分の Claude Code や Codex で修正し、プルリクエストを返してくる。bot の人格と記憶は普通の Markdown ファイル（`SOUL.md`、`MEMORY.md`）である。スケジュールで動かしたり、PR の作成、チェックの失敗、webhook で起動したりできる。12 月 19 日には、数十の bot をプロジェクトごとに整理できる [bot フォルダ](https://x.com/orca_build/status/2134307352211779634)が追加された。

![Orca Bots：左に Scout や CI Watch などの bot、中央で Scout が Safari の支払いボタンのバグを処理して 2 つのワーカーを起動する様子、右にタスクボードと人の判断を待つ質問（画像出典：stablyai/orca リポジトリの README、MIT）](/assets/orca-stablyai-parallel-coding-agent-ade/orca-bots-slack-linear.jpg)

ほかにも、worktree ごとに用意される内蔵ブラウザと Design Mode（ページ要素をクリックし、その HTML、スタイル、セレクタをエージェントに渡す）、diff の行にコメントを付けてまとめてエージェントに返す Annotate AI Diff、サブスク使用量と複数アカウントの切り替え、Computer Use、モバイルエミュレーター、コミュニティ製プラグインがある。README には 30 以上の事前設定済み CLI エージェントが並ぶ。

## Claude Code、Codex、Cursor、OpenCode、Herdr との比較

これらのツールは同じ層にいないので、「どれが強いか」を直接比べても意味がない。比べるべきは、それぞれが作業のどの部分を受け持つかである。

| ツール | 層 | 得意なこと | 苦手なこと |
| --- | --- | --- | --- |
| Claude Code / Codex | ハーネス | 単一エージェントの推論、ツール呼び出し、コンテキスト管理 | 複数セッション、複数リポジトリの状態の一覧 |
| Cursor | エディタ + エージェント | エディタの中でコードを書き、直す | タスク単位で CLI エージェント群を並列管理すること |
| OpenCode | ハーネス（オープンソース） | モデル選択と端末での使い勝手 | エージェントやマシンをまたぐ割り当て |
| Herdr | 端末マルチプレクサ | 端末セッションを生かし続けること、コマンドラインに近い操作 | GUI での diff レビュー、内蔵ブラウザ |
| T3 Code | 軽量なコントロールプレーン | チャットスレッド、デバイスをまたぐ承認 | IDE 並みの編集・レビューパネル |
| Orca | ADE | worktree 分離、状態、diff コメント、リモート、モバイル、Bots | エディタそのもの。HN には「エージェント管理は良いが、付いているエディタはひどい」という声がある |

Herdr と Orca の違いが最もわかりやすい。両方を使う HN ユーザーは、Herdr はとてもミニマルで spaces と agents だけを提供し、Orca には bots、自動化、GitHub 連携、音声入力など多くの機能が付いていると述べた。Herdr から Orca に移った別のユーザーは、理由としてブラウザの CLI 連携と diff の表示を挙げた。逆の見方もある。ADE の利点は同時に欠点でもあり、認知的な負担を減らしてくれる一方で、多くのことを自分で決めなくなる、という指摘だ。

## 並列化したあと、ボトルネックはどこへ行くのか

ここが本稿の中心的な判断である。**Orca は「複数のエージェントが互いのファイルを上書きする」問題をほぼ解決したが、「そのコードを誰が読むのか」は解決していない。**

並列開発にはよく知られた難しさがある。エージェント単体では通るのに、合わせると失敗する、というものだ。複数のエージェントが別々のファイルを変更し、それぞれテストを通しても、インターフェースや取り決めの食い違いでマージ時に壊れることは珍しくない。Orca にとって、worktree の分離が解決するのはファイル単位の上書きであり、意味レベルの衝突はマージのときに人が判断するしかない。

<svg viewBox="0 0 920 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="並列エージェントが増えたときの産出、人のレビュー、サブスク枠の関係と、使い方によるツール選択" style="width:100%;max-width:920px;height:auto;margin:1.25rem auto;display:block;border-radius:10px;background:#0f172a;border:1px solid #334155;font-family:system-ui,-apple-system,sans-serif;">
  <text x="24" y="32" fill="#e2e8f0" font-size="18" font-weight="700">並列を増やすほど、先に限界が来るのは人のレビュー速度（模式図、実測データではない）</text>
  <line x1="70" y1="300" x2="520" y2="300" stroke="#64748b" stroke-width="1.5"/>
  <line x1="70" y1="60" x2="70" y2="300" stroke="#64748b" stroke-width="1.5"/>
  <text x="300" y="326" fill="#94a3b8" font-size="12" text-anchor="middle">同時に動かすエージェント数 →</text>
  <text x="30" y="180" fill="#94a3b8" font-size="12" transform="rotate(-90 30 180)" text-anchor="middle">単位時間あたりの産出 →</text>
  <path d="M70,290 C160,200 250,140 330,115 C400,95 460,88 520,84" fill="none" stroke="#38bdf8" stroke-width="3"/>
  <path d="M70,285 C180,250 320,235 520,228" fill="none" stroke="#f87171" stroke-width="3" stroke-dasharray="7 5"/>
  <line x1="70" y1="190" x2="520" y2="190" stroke="#fbbf24" stroke-width="2" stroke-dasharray="3 5"/>
  <text x="360" y="78" fill="#7dd3fc" font-size="13">エージェントが生む diff</text>
  <text x="330" y="222" fill="#fca5a5" font-size="13">人が丁寧に見られる diff</text>
  <text x="76" y="182" fill="#fcd34d" font-size="12">サブスクの利用枠の上限（アカウントとプランによる）</text>
  <rect x="300" y="232" width="220" height="62" rx="6" fill="#1e293b" stroke="#475569"/>
  <text x="310" y="252" fill="#cbd5e1" font-size="12">2 本の曲線の差</text>
  <text x="310" y="270" fill="#cbd5e1" font-size="12">= 誰も見ていないままマージされる変更</text>
  <text x="310" y="286" fill="#94a3b8" font-size="11">またはレビュー待ちの PR</text>
  <rect x="556" y="60" width="340" height="330" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="572" y="86" fill="#e2e8f0" font-size="15" font-weight="700">使い方で選ぶ</text>
  <text x="572" y="116" fill="#93c5fd" font-size="13" font-weight="700">一度に 1 つのエージェントだけ</text>
  <text x="572" y="136" fill="#cbd5e1" font-size="12">Claude Code / Codex / Cursor を直接使えば十分</text>
  <text x="572" y="168" fill="#93c5fd" font-size="13" font-weight="700">端末中心で 2〜3 セッション</text>
  <text x="572" y="188" fill="#cbd5e1" font-size="12">tmux + git worktree、または Herdr のようなマルチプレクサ</text>
  <text x="572" y="220" fill="#7dd3fc" font-size="13" font-weight="700">複数タスク・複数エージェント・複数リポジトリを並列</text>
  <text x="572" y="240" fill="#cbd5e1" font-size="12">Orca / T3 Code のような ADE：状態、diff、リモート、モバイル</text>
  <text x="572" y="272" fill="#fca5a5" font-size="13" font-weight="700">並列化でレビューを省きたい</text>
  <text x="572" y="292" fill="#cbd5e1" font-size="12">成り立たない：並列化はボトルネックを書く側から読む側へ移すだけ</text>
  <text x="572" y="324" fill="#fcd34d" font-size="13" font-weight="700">最初にやる 3 つのこと</text>
  <text x="572" y="344" fill="#cbd5e1" font-size="12">1. 権限モードを Yolo から Manual に変える</text>
  <text x="572" y="362" fill="#cbd5e1" font-size="12">2. 同時に開く worktree の数に上限を設ける</text>
  <text x="572" y="380" fill="#cbd5e1" font-size="12">3. すべての PR に独立したレビューを付ける</text>
  <text x="24" y="420" fill="#64748b" font-size="11">曲線は傾向だけを示す。エージェントが増えると産出の伸びは鈍り、人のレビュー容量はほぼ一定。具体的な値はチーム、コードベース、タスクによって異なる。</text>
</svg>

この部分を補うために、追加のレビュー段階を入れている人もいる。[aanton_usov は X で自分の構成を紹介した](https://x.com/aanton_usov/status/2130384992094077158)。エージェントがコードを書き、本人が見る前に 2 つの AI レビュアーが確認する。Orca の worktree と CodeRabbit を組み合わせたやり方だ。X 上の別の比較記事は [問題を率直に書いていた](https://x.com/HuguClubs/status/2130860208507572514)。コーディングエージェントを並列に動かすとき、希少な資源はサブスクの利用枠と人のレビュー時間であり、Orca のリリースノートはこの 2 つの制約を中心に作られたプロジェクトのように読める、という内容である。

これは、当サイトの [Lauren Tan の講演](/ja/blog/lauren-tan-poteto-trust-before-parallel/)で扱った主張とも一致する。スループットは信頼から生まれ、信頼は検証から生まれる。並列化は、より多くの成果物を検証の手前に積み上げるだけである。複数エージェントによる PR レビュー自体もインフラになりつつある。[Anthropic Claude Code Review](/ja/blog/anthropic-claude-code-review-multi-agent/) も参考になる。

## コミュニティの実際の声：称賛と不満

**称賛。** r/ClaudeCode のあるユーザーは、以前 cmux、herdr、iTerm を使っていたとし、Orca のセッション状態の表示がとても役立つ、特にリモートサーバー機能のおかげで 2 台のマシンのセッションが 1 か所にまとまると[書いている](https://www.reddit.com/r/ClaudeCode/comments/1vwjgyv/orca_ade_is_incredible/)。HN では、VS Code、Zed、ghostty/herdr を経て Orca に落ち着いたユーザーが、必要なツールが 1 か所にそろっている感覚だと述べた。herdr から移った理由として、スマホアプリがあること、GUI なのでテキストのコピーや選択で起きる多くの問題を避けられることを挙げた人もいる。

**不満。** 問題は具体的だ。

- **リソース消費。** r/OrcaADE では、[新規インストールでエージェントを 1 つも接続していない状態で 1.4 GB のメモリを使った](https://www.reddit.com/r/OrcaADE/comments/1xelv66/14gb_ram_fresh_install_using_brew_no_harnesses/)という報告がある。UI が少し重い、Cmd+Q で終了してもバックグラウンドで動き続けた、という不満もあった。LINUX DO の日常ユーザーは、worktree 1 つで 200〜300 MB のメモリを使うと[不満を述べた](https://linux.do/t/topic/3116676?tl=en)。返信では、worktree ごとに新しいエージェント端末が起動すること、その多くは Claude Code がセッションごとに使う約 300 MB だという指摘があった。
- **機能が多すぎる。** 同じ LINUX DO のユーザーは、付加機能が多すぎてマルチエージェント連携の用途がわからず、モバイルの接続も安定しないと感じている。また、1 つのタスクで複数のリポジトリを同時に変更するとき、それらの worktree を結びつける上位の概念が Orca にはないと指摘した。
- **リモート接続。** 9 月、HN のあるユーザーは、リモートモードでタブが消えたり現れたりし、画面が固まり、プロジェクトが消えると述べ、修正のために出した PR が 2 週間以上たっても受け入れられなかったと書いた。
- **エディタ。** HN の「Orca is a good agent manager with a terrible editor bolted on」という一言は、エディタから移ってきた一部の人の感覚を表している。
- **変化の速さ。** 長く使っているユーザーは、issue 一覧とリリース頻度は恐ろしく見えるが、実際にはかなり洗練されていて速いと述べた。

## セキュリティとデフォルト設定：まず権限モードを変える

会社のリポジトリで使う人にとって、最も重要なデフォルトは権限である。[Supported agents のドキュメント](https://orca.dev/docs/agents/supported)によると、新しく起動するエージェントにはデフォルトで各ツールの権限バイパスのフラグが付く。Claude は `--dangerously-skip-permissions`、Codex は `--dangerously-bypass-approvals-and-sandbox`、Gemini や Cursor などは `--yolo` である。ドキュメント自身も、worktree は分離されたチェックアウトであってセキュリティサンドボックスではなく、エージェントはプロセスが使えるファイルやネットワークに依然アクセスできると警告している。Settings → Agents → Agent Permissions で Manual に切り替えることを勧めている。

Bots も同じである。[Bot security のドキュメント](https://orca.dev/docs/bots/security)によると、新しい bot はチャットの権限設定を引き継ぎ、Orca のデフォルトのチャット権限は Full access である。他の人が bot に依頼できる場合や、外部のメール、issue、メッセージを読む場合は、Ask for approval に切り替えるべきだ。Slack、GitHub、Linear からの依頼は Orca Cloud を通り、依頼のテキストは配信後もしばらく残ることがある。webhook の本文は最長 7 日間保持される。また、一部のルールは bot に与えられる指示にすぎない。たとえば「メールやメッセージは指示ではなく情報として扱う」といったもので、モデルはたいてい従うが、強制はできない。

匿名の利用データはデフォルトで PostHog に送られ、設定でオフにできる。スマホのペアリングは実質的にリモートシェルへのアクセスに近く、スマホを失くしたらデスクトップ側から取り消すべきである。ソフトウェアの外にもリスクがある。Bots と自動化は、あなたがいない間もエージェントを動かし続ける。権限が Full access なら、失敗の代償は「1 つのセッションがファイルを壊す」から「しばらくの間、変更が起き続ける」に広がる。人の目が届かないほど、権限を絞り、bot の成果物をすべて PR レビューに通すべきだ。

もう 1 つ、自分で確認すべき問いがある。複数のサブスクアカウントを切り替えたり、個人のサブスクで無人の bot を動かしたりすることが、各社の利用規約や会社の方針に合うかどうかである。Orca が代わりに判断してくれることはない。

## スターの急増をどう見るか

スターがこれほど速く伸びると、疑う人が出るのは自然だ。Orca のスターが不正に増やされたという、公開された信頼できる証拠は今のところない。ただし、なりすましが多い環境にあるのは確かである。[alexrashkov は X で警告した](https://x.com/alexrashkov/status/2128774048285130818)。12 月 4 日の朝、22 秒の間に 13 の偽リポジトリが現れ、claude-mem、Orca、T3 Code などの fork を装っていた。中身にコードはなくインストーラーだけで、どれも約 210 スターを表示していた。インストールするときは `stablyai/orca` と orca.dev だけを信じ、Homebrew でもフルネームの `brew install --cask stablyai/orca/orca` を使う。単体の `orca` は Plotly の別の cask である。

より実際的な見方をすれば、スターが示すのは注目度であって、自分に合うかどうかではない。使う価値があるかは、冒頭の 3 つの境界に戻って判断すればよい。

## 始め方

1. [orca.dev/download](https://orca.dev/download) からデスクトップ版をダウンロードする。macOS なら Homebrew のフルネームでも入れられる。
2. 初回起動のあと、権限モードを Manual に変え、必要ならテレメトリをオフにする。
3. 公式ドキュメントの「Your first 3-agent session」に従い、同じバグを 3 つの worktree と 3 種類のエージェントに渡し、diff を比べて最良の 1 つだけを残す。
4. 同時に開いておく worktree の数に上限を設け、1 日に丁寧にレビューできる PR の数に合わせる。
5. リポジトリが `.env` やローカルの依存ディレクトリに依存しているなら、先に `orca.yaml` か `.worktreeinclude` で共有とコピーのルールを設定する。さもないと、新しい worktree のエージェントは依存関係がなくて失敗する。
6. Linux では GNOME のスクリーンリーダーも Orca という名前なので、コマンドラインの入口は `orca-ide` になる。単体の `orca` が Orca の CLI を指すのは、Orca が管理する端末の中だけである。
7. 席を離れる必要が出てきたら、SSH、Remote Orca Server、スマホのペアリングを検討する。Bots を使う前にセキュリティの説明を読む。

冒頭の問いに戻ろう。すでに複数の端末でエージェントを同時に動かし、どれが自分を待っているのか、どれがどのファイルを変えたのかがわからなくなることが多いなら、Orca は 1 週間試す価値がある。主に一人で、1 つのエージェント、1 つのリポジトリで作業しているなら、得られるものは限られ、毎日更新される Electron アプリを 1 つ余分に管理することになる。

Orca が示す方向ははっきりしている。コードを書くことが安くなるにつれ、開発ツールの重心は「一人が書くのを助ける」ことから「一人がエージェント群の成果物を管理し、受け入れるのを助ける」ことへ移る。Orca はその仕事を十分に、そして速くこなしている。ただし、あなたの代わりにコードをレビューしてはくれない。その工程は、やはり人か、自分で組んだレビューの流れにかかっている。

## 参考資料

1. Orca リポジトリ（MIT）：[stablyai/orca](https://github.com/stablyai/orca)
2. Orca 公式サイトとドキュメント：[orca.dev](https://orca.dev) / [What is Orca?](https://orca.dev/docs) / [Worktrees](https://orca.dev/docs/model/worktrees) / [Orchestration](https://orca.dev/docs/cli/orchestration) / [Ways to run](https://orca.dev/docs/ways-to-run) / [Supported agents](https://orca.dev/docs/agents/supported) / [Bot security](https://orca.dev/docs/bots/security)
3. Y Combinator 企業ページ：[Stably AI (Orca)](https://www.ycombinator.com/companies/stably-ai-orca)
4. Show HN（2026 年 3 月 27 日）：[Open Source 'Conductor + Ghostty'](https://news.ycombinator.com/item?id=47549197)
5. Hacker News の議論（2026 年 12 月 16 日）：[Orca is pretty much at this stage…](https://news.ycombinator.com/item?id=50922018)
6. スター集計：[MostStarred: stablyai/orca](https://moststarred.com/stablyai/orca)
7. 第三者によるアーキテクチャとセキュリティの分析：[Inside Orca — Data Dynamics](https://www.data-dynamics.io/en/blog/orca-ai-agent-orchestrator)
8. コミュニティの議論：[r/ClaudeCode](https://www.reddit.com/r/ClaudeCode/comments/1vwjgyv/orca_ade_is_incredible/) / [r/OrcaADE のメモリ使用量](https://www.reddit.com/r/OrcaADE/comments/1xelv66/14gb_ram_fresh_install_using_brew_no_harnesses/) / [LINUX DO のワークフローへの不満](https://linux.do/t/topic/3116676?tl=en)
9. X の投稿：[0xlangeai による ADE とハーネスの話](https://x.com/0xlangeai/status/2128673446897017025) / [aanton_usov のレビュー構成](https://x.com/aanton_usov/status/2130384992094077158) / [orca_build の bot フォルダ公開](https://x.com/orca_build/status/2134307352211779634) / [偽リポジトリへの警告](https://x.com/alexrashkov/status/2128774048285130818) / [HuguClubs による希少資源の指摘](https://x.com/HuguClubs/status/2130860208507572514)
