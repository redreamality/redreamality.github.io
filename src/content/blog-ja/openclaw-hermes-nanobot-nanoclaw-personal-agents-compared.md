---
title: "オープンソース Personal Agent 比較：OpenClaw、Hermes Agent、nanobot、NanoClaw の記憶と定期実行を実測"
description: "人気上位のオープンソース個人アシスタント agent 四つを同じマシンに入れ、同じローカル mock モデルにつないで、記憶の保存とプロンプトへの戻り方、定期ジョブがどのセッションで動き結果がどこへ行くか、既定の shell 権限を実測した。候補一覧、選び方の表、構成図三枚と端末のスクリーンショット付き。"
author: Remy
pubDate: 2026-12-01T09:00:00+08:00
lang: ja
translatedFrom: openclaw-hermes-nanobot-nanoclaw-personal-agents-compared
tags:
  - ai-agents
  - open-source
  - memory
  - automation
  - security
series: personal-agent
---

**先に結論：** チャネルの数と機能の多さなら OpenClaw。ただし毎リクエストに 4 万字超の system prompt が付き、gateway は常駐で 1.6 GB のメモリを使い、shell は既定で確認なしに実行する。agent に自分で skill を育てさせたい、記憶に上限を設けたい、対話中は危険なコマンドで確認してほしいなら Hermes Agent。コード全体を読める規模で、メモリ 150 MB 程度、Feishu・DingTalk・WeCom につなぎたいなら nanobot。入れたらまず `restrictToWorkspace` を有効にする。隔離を最優先し、Docker を用意でき、「設定を変える＝コードを変える」を受け入れられるなら NanoClaw。

| 状況 | 選ぶもの | 導入後に最初にやること |
| --- | --- | --- |
| 多くのチャットアプリにつなぎ、ブラウザ・サブ agent・ダッシュボードも欲しい | OpenClaw | `openclaw approvals get` を確認する。既定は `security=full ask=off`。必要なら確認必須にするか Docker sandbox を使う |
| 使うほど自分を理解してほしいが、記憶が際限なく膨らむのは困る | Hermes Agent | 無人実行（`hermes -z`）では危険コマンドが自動承認される。`approvals.cron_mode` を設定するかコンテナ backend に切り替える |
| リソースが限られ、コードを自分で直したい。中国系のチャットアプリが多い | nanobot | `tools.restrictToWorkspace: true` か `tools.exec.sandbox: "bwrap"`。そうしないと組み込みのコマンド拒否リストが効かない |
| agent にホストを触らせたくない | NanoClaw | Docker が動くか先に確認する。既定のランタイムは Claude Agent SDK で Claude の認証情報が要る。`/add-opencode` などの skill でランタイムを替えられる |

「オープンソースの Personal Agent」シリーズの第 1 回。このシリーズが扱うのは常駐型の個人アシスタント agent で、チャットアプリにつながり、長期記憶を持ち、定期ジョブを走らせ、ツールやコンピュータを使う。Claude Code、Codex CLI、OpenCode のような coding harness は [Agent Harness シリーズ](/ja/blog/inside-claude-code-agent-harness/) の担当なので、ここでは扱わない。

## 候補一覧と選んだ理由

GitHub のスター数順、2026-12-01 午前（Asia/Shanghai）時点：

| プロジェクト | スター | 最新 release | ライセンス | 位置づけ |
| --- | --- | --- | --- | --- |
| openclaw/openclaw | 395,489 | v2026.11.12（11-29） | MIT | 多機能な個人アシスタント。旧名 Clawdbot、Moltbot |
| NousResearch/hermes-agent | 267,289 | v0.23.5（11-28） | MIT | 自分で skill を書く学習ループ付き agent |
| HKUDS/nanobot | 50,464 | v0.4.2（11-21） | MIT | 軽量な個人 agent。中国系チャネルに強い |
| zhayujie/CowAgent | 48,152 | 2.3.0（11-26） | MIT | 個人アシスタント兼 harness。WeChat ボット出身 |
| agentscope-ai/QwenPaw | 38,346 | v2.3.0.post1（11-18） | Apache-2.0 | AgentScope ベースの個人アシスタント |
| khoj-ai/khoj | 38,300 | 2.0.0-beta.28（3-26） | AGPL-3.0 | 知識ベース寄りの「第二の脳」。8 月以降コミットなし |
| zeroclaw-labs/zeroclaw | 33,656 | v0.9.0（11-12） | Apache-2.0 | Rust 製の小型アシスタント |
| nanocoai/nanoclaw | 31,193 | v2026.11.0（11-20） | MIT | セッションごとに 1 コンテナの小さなコードベース |
| sipeed/picoclaw | 30,181 | v0.3.1（7-03） | MIT | Go 製、開発ボード向け |
| letta-ai/letta | 25,599 | 0.16.8（5-14） | Apache-2.0 | ステートフル agent の開発者向け基盤 |
| agent0ai/agent-zero | 20,030 | v2.16（11-17） | 標準ライセンスの宣言なし | 汎用 agent フレームワーク |
| elizaOS/eliza | 19,936 | v2.0.5（11-11） | MIT | マルチ agent の「OS」。ソーシャルボット寄り |
| leon-ai/leon | 17,740 | release なし | MIT | 古くからあるオープンソース音声アシスタント |

Hacker News では、OpenClaw の話題が最も多く、最高は 1,349 ポイント（コミットに OpenClaw と書くと Claude Code が拒否したり追加料金を取ったりした件）。NanoClaw の Show HN「500 行の TS で書いた Clawdbot、Apple container で隔離」は 533 ポイント、コメント 224。nanobot は「OpenClaw の超軽量な代替」として 257 ポイント。Hermes Agent の最高は 52 ポイントで、スターは主に GitHub と X から来ている。

選んだのは四つ。OpenClaw と Hermes Agent はスター数の 1 位と 2 位。nanobot は 3 位で、コード量は一桁小さい。NanoClaw は 8 位だが、隔離を OS のレベルまで下げていて他の三つとは路線が違うので、比べる価値が一番大きい。CowAgent と QwenPaw はスター数が nanobot に近い。前者は WeChat ボットから始まり、後者は AgentScope フレームワークの上に作られている。次回に回す。ZeroClaw、PicoClaw など「小さめの Claw」は低リソース機器向けで nanobot と重なるので、大きな版が出たら個別に見る。Khoj は 8 月からコミットがなく、Letta は開発者向けのステートフル agent 基盤に近いので、本線には入れない。

## 四つのプロジェクトの骨格

<figure class="not-prose my-6"><svg viewBox="0 0 800 384" role="img" aria-label="四つのプロジェクトの骨格（2026-12-01 検証機で実測）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">四つのプロジェクトの骨格（2026-12-01 検証機で実測）</text><rect x="131.0" y="50.0" width="159.5" height="24.0" rx="5" fill="#3b82f6" fill-opacity="0.18"/><text x="210.8" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">OpenClaw 2026.11.12</text><rect x="296.5" y="50.0" width="159.5" height="24.0" rx="5" fill="#8b5cf6" fill-opacity="0.18"/><text x="376.2" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Hermes Agent 0.23.5</text><rect x="462.0" y="50.0" width="159.5" height="24.0" rx="5" fill="#10b981" fill-opacity="0.18"/><text x="541.8" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">nanobot 0.4.2</text><rect x="627.5" y="50.0" width="159.5" height="24.0" rx="5" fill="#f59e0b" fill-opacity="0.18"/><text x="707.2" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">NanoClaw 2026.11.0</text><text x="12.0" y="96.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">チャット経路</text><rect x="131.0" y="80.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">チャネルプラグイン 33</text><text x="137.0" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">多くは必要時に導入</text><rect x="296.5" y="80.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">プラットフォーム 26</text><rect x="462.0" y="80.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">19 チャネル。Feishu、</text><text x="468.0" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">DingTalk、WeCom を含む</text><rect x="627.5" y="80.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">本体は端末のみ。他は</text><text x="633.5" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">/add-* skill で追加</text><text x="12.0" y="140.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">常駐プロセス</text><rect x="131.0" y="124.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Node gateway :18789</text><text x="137.0" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">起動に約 10 秒</text><rect x="296.5" y="124.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Python gateway。最初の</text><text x="302.5" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">CLI 実行で自動起動</text><rect x="462.0" y="124.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Python gateway</text><text x="468.0" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">systemd 登録も可</text><rect x="627.5" y="124.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Node のホスト 1 本</text><text x="633.5" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">独自マイクロサービスなし</text><text x="12.0" y="184.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">agent の実行場所</text><rect x="131.0" y="168.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">gateway プロセス内</text><text x="137.0" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">＋ worker プール</text><rect x="296.5" y="168.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">gateway / CLI 内</text><rect x="462.0" y="168.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">gateway / CLI 内</text><rect x="627.5" y="168.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">セッションごとに 1 コンテナ</text><text x="633.5" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">既定は Claude Agent SDK</text><text x="12.0" y="228.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">shell の実行場所</text><rect x="131.0" y="212.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">ホスト。既定は</text><text x="137.0" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">security=full ask=off</text><rect x="296.5" y="212.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">ホスト。危険コマンドは</text><text x="302.5" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">対話時に確認</text><rect x="462.0" y="212.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">ホスト。既定で制限なし</text><text x="468.0" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">bwrap は任意</text><rect x="627.5" y="212.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">コンテナ内。見えるのは</text><text x="633.5" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">明示マウントだけ</text><text x="12.0" y="272.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">記憶の置き場</text><rect x="131.0" y="256.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">workspace の Markdown</text><text x="137.0" y="284.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">＋ SQLite 検索索引</text><rect x="296.5" y="256.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">memories/ の 2 ファイル</text><text x="302.5" y="284.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">文字数上限あり</text><rect x="462.0" y="256.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">workspace の Markdown</text><text x="468.0" y="284.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">＋ history.jsonl</text><rect x="627.5" y="256.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">groups/&lt;グループ&gt;/memory/</text><text x="633.5" y="284.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">Markdown、ベクトルなし</text><text x="12.0" y="316.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">常駐メモリ</text><rect x="131.0" y="300.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="315.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">本体 1,646 MB</text><text x="137.0" y="328.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">＋ 約 80 MB の worker 数本</text><rect x="296.5" y="300.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="315.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">357 MB</text><rect x="462.0" y="300.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="315.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">158 MB</text><rect x="627.5" y="300.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="315.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">未計測：Docker なし</text><text x="12.0" y="360.0" font-size="9.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">メモリはアイドル時 gateway の RSS。四つとも同じローカル mock モデルに接続。チャネル数は各チャネル一覧かプラグインフォルダから数えた。</text></svg></figure>

骨格が後の違いをほぼ決める。OpenClaw は大きな gateway 一つで、チャネル、セッション、cron、記憶の索引、ブラウザ制御がすべて一つの Node プロセスとその worker プールに入っている。リポジトリが追跡するファイルは 65,993。Hermes は Python 製で形は OpenClaw に近く、gateway 一つにプラグインという構成で、ファイル数は 27,866。nanobot も単一プロセスだが 2,510 ファイルしかなく、週末一回で本体を読み切れる。NanoClaw のホストプロセスはルーティングとスケジュールだけを受け持ち、agent 本体はコンテナで動く。ファイル数は 1,404。

チャネルの増やし方も違う。OpenClaw のチャネルはプラグインで、`openclaw channels list --all` には 33 個並ぶ。このマシンで最初から入っていたのは Telegram、X、A2A など少数で、残りは使うときに入れる。Hermes は 26 のプラットフォームを `plugins/platforms/` に置き、本体と一緒に配っている。nanobot は 19 チャネルすべてを `config.json` に書き、チャネルごとの設定ブロックの `enabled` で切り替える。NanoClaw はさらに踏み込んでいて、本体には端末チャネルしかない。Telegram、Slack、WeChat などは別ブランチにあり、`/add-telegram` のような skill を実行すると、coding agent がそのコードを自分のフォークへコピーする。自分のコードには使うチャネルだけが残る代わりに、アップグレード時のマージは自分で面倒を見ることになる。

メモリ使用量の差はさらに大きい。四つとも同じローカル mock モデルにつなぎ、gateway がアイドルのときに測ると、OpenClaw の本体プロセスは RSS 1,646 MB、ほかに約 80 MB の worker プロセスが数本あり、起動ログで `ready` まで約 10 秒かかった。Hermes は 357 MB、nanobot は 158 MB。メモリ 2 GB の小さな VPS なら、OpenClaw は実質的に候補から外れる。

## 観点一：記憶をどう保存し、どうプロンプトに戻すか

四つとも記憶には Markdown ファイルを使っていて、長期記憶を中身の見えないデータベースに隠すものはない。違いは三点、誰が書くか、どこまで大きくなれるか、いつ注入するかだ。

### まず毎リクエストの固定コスト

記憶は最終的に system prompt に入るので、まず system prompt そのものの大きさを測った。mock はリクエスト本文をそのまま記録する。同じ hello から出た最初のリクエストがこれだ。

<figure class="not-prose my-6"><svg viewBox="0 0 780 310" role="img" aria-label="毎リクエストの固定コスト：system prompt とツール schema（文字数）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:780px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="390.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">毎リクエストの固定コスト：system prompt とツール schema（文字数）</text><text x="12.0" y="63.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">OpenClaw</text><text x="12.0" y="76.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">初回（BOOTSTRAP 付き）</text><rect x="170.0" y="50.0" width="323.9" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><rect x="493.9" y="50.0" width="151.4" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.18"/><text x="651.3" y="65.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">58,034 + 27,131</text><text x="12.0" y="97.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">OpenClaw</text><text x="12.0" y="110.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">通常の会話</text><rect x="170.0" y="84.0" width="264.1" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><rect x="434.1" y="84.0" width="151.4" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.18"/><text x="591.5" y="99.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">47,318 + 27,131</text><text x="12.0" y="131.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">OpenClaw</text><text x="12.0" y="144.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">cron 実行</text><rect x="170.0" y="118.0" width="228.0" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><rect x="398.0" y="118.0" width="151.4" height="22.0" rx="3" fill="#3b82f6" fill-opacity="0.18"/><text x="555.4" y="133.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">40,851 + 27,131</text><text x="12.0" y="165.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">Hermes</text><text x="12.0" y="178.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">会話</text><rect x="170.0" y="152.0" width="47.2" height="22.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><rect x="217.2" y="152.0" width="167.5" height="22.0" rx="3" fill="#8b5cf6" fill-opacity="0.18"/><text x="390.7" y="167.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">8,458 + 30,006</text><text x="12.0" y="199.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">Hermes</text><text x="12.0" y="212.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">cron</text><rect x="170.0" y="186.0" width="57.8" height="22.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><rect x="227.8" y="186.0" width="174.3" height="22.0" rx="3" fill="#8b5cf6" fill-opacity="0.18"/><text x="408.1" y="201.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">10,363 + 31,225</text><text x="12.0" y="233.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">nanobot</text><text x="12.0" y="246.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">会話</text><rect x="170.0" y="220.0" width="19.1" height="22.0" rx="3" fill="#10b981" fill-opacity="0.55"/><rect x="189.1" y="220.0" width="119.6" height="22.0" rx="3" fill="#10b981" fill-opacity="0.18"/><text x="314.7" y="235.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">3,431 + 21,422</text><rect x="170.0" y="262.0" width="14.0" height="10.0" rx="2" fill="#64748b" fill-opacity="0.55"/><text x="190.0" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">system prompt</text><rect x="310.0" y="262.0" width="14.0" height="10.0" rx="2" fill="#64748b" fill-opacity="0.18"/><text x="330.0" y="271.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">ツール schema</text><text x="12.0" y="294.0" font-size="9.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">同じ mock が記録したリクエスト本文。OpenClaw の初回は起動ガイドを含み、終わると 47,318 に下がる。</text></svg></figure>

![mock が記録したリクエスト本文：OpenClaw、Hermes、nanobot の system prompt 文字数、ツール数、ツール schema 文字数](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/prompt-size.webp)

OpenClaw の最初の system prompt は 58,034 文字で、初対面で名前を聞きアバターを選ばせる「誕生手順」BOOTSTRAP.md が含まれる。手順が終わるとこのファイルは消え、通常の会話では 47,318 文字に下がる。cron ジョブ用の isolated セッションは 40,851。Hermes は 8,458、nanobot は 3,431。ツール schema は三つとも 2 万から 3 万文字。OpenClaw が直接渡すツールは 16 個で、残りの数十個は `tool_search` と `tool_describe` で必要なときに読み込む。Hermes も同じ方式（直接 18 個、遅延 7 個）で、nanobot は 21 個を全部渡す。

4 万字超はおよそ 1 万トークン超で、毎ターン払うことになる。従量課金の API なら予算に入れるべきだし、小さなローカルモデルならコンテキストのかなりの部分を食う。

### OpenClaw：ファイル群と検索索引

OpenClaw の workspace には `AGENTS.md`、`SOUL.md`、`IDENTITY.md`、`USER.md` があり、記憶は三層に分かれる。`USER.md` はユーザーの好みを置き、専用に 4,000 文字の枠がある。`MEMORY.md` は長期の事実と決定を置き、**メインセッションでしか読み込まない**。グループチャットや他人との DM では読み込まない。`memory/YYYY-MM-DD.md` は日ごとのログ。想起は `memory_search` と `memory_get` の二つのツールで行い、裏には SQLite の索引があって、embedding を設定すればベクトル検索も加わる。

agent に `write` ツールで `USER.md` を書き換えさせ、新しいセッションを開くと、二つの好みがそのまま system prompt の `USER.md` 部分に現れた。`openclaw memory search "digest"` は `USER.md:6-7` をスコア 0.395 で返した。embedding がないと gateway のログに「Vector recall degraded」と出て、全文一致に落ちるが、使える。OpenClaw は「Memory Dreaming Promotion」という定期ジョブも自分で作り、毎日 3 時に日ごとのログから安定した内容を長期ファイルへ移す。

落とし穴：`openclaw memory status` などのコマンドは状態ディレクトリの排他所有を要求し、gateway が動いている間は実行を断る。

### Hermes：上限付きの記憶ツール

Hermes には専用の `memory` ツールがあり、対象は二つ。`user` は `memories/USER.md` に書き、上限 1,375 文字。`memory` は `memories/MEMORY.md` に書き、上限 2,200 文字。注入時には `USER PROFILE (who the user is) [5% — 79/1,375 chars]` のような使用量の行が付くので、モデルは毎ターン残りを見られる。

![Hermes：memory ツールで USER.md に書くと次のセッションの system prompt が伸びる。1,400 文字の項目は上限を 107 文字超えるとして拒否](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/hermes-memory.webp)

79 文字の好みを一件書くと、次のセッションの system prompt は 8,458 から 8,686 文字になった。1,400 文字の項目はそのまま拒否され、「上限を 107 文字超える。古い項目の削除と追加を一回の操作にまとめて再実行せよ」と返ってきた。agent に取捨選択を強いる設計で、記憶が伸び続けることはない。

Hermes は skill を優先する。作業中に学んだ手順、落とし穴、好みは対応する skill（`skill_manage`）に書き、関係するときだけ読み込む。`memory` はどのセッションでも必要な事実だけに使う、と system prompt に書いてある。過去の会話は `session_search` で SQLite FTS5 を使って検索できる。既定で「バックグラウンドの振り返り」も有効で、ターンの後に子タスクを分岐させ、skill と記憶を更新すべきか判断する。さらにユーザーの 10 ターンごとに「保存すべき記憶はないか」と促す。間隔は `memory.nudge_interval` で変えられ、0 で止まる。二つのファイルで足りないときは外部の記憶サービスをつなげる。リポジトリの `plugins/memory/` には ByteRover と RetainDB のアダプタが入っている。

### nanobot：書けばすぐ効く Markdown ファイル一枚

nanobot には記憶ツールがない。workspace には `SOUL.md`、`USER.md`、`memory/MEMORY.md` があり、agent は普通の `write_file` や `edit_file` で書き換える。組み込みの `memory` skill が、何をどのファイルに残すかを説明している。

![nanobot：write_file で memory/MEMORY.md を書くと、その内容が次のセッションの system prompt に現れる](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/nanobot-memory.webp)

`MEMORY.md` が初期テンプレートのままなら注入されない。実際の内容が入ると新しいセッションに付く。system prompt は 3,431 から 3,551 文字になり、書いた約 120 文字とちょうど合う。会話ログは `memory/history.jsonl` に書かれ、gateway は dream というシステムジョブを登録して 2 時間ごとに整理する。上限はないので、ファイルが長くなればプロンプトも長くなり、自分で見張る必要がある。その代わり透明で、エディタで一行直せば新しいセッションに反映され、ツールもコマンドも通さない。

### NanoClaw：グループごとに分かれた記憶

NanoClaw の記憶は `groups/<グループ>/memory/` にあり、コンテナの `/workspace/agent/memory/` にマウントされる。新しいコンテキストが始まるとき（起動時、クリア後、圧縮後）に hook が注入するのは `index.md` と `system/definition.md` の二つだけで、他のファイルは agent が索引をたどって読む。データベースも embedding もないと公式ドキュメントに明記されている。

要はグループにある。グループは一つの agent で、自分の記憶、指示ファイル、コンテナを持つ。Telegram のグループと Discord のサーバーにそれぞれ別のグループを割り当てれば、互いの記憶は見えない。OpenClaw は同じ境界を「MEMORY.md はメインセッションだけ」というプロンプトの規則で守り、NanoClaw はマウントで守る。後者のほうが固い。

### 事実として書くか、指示として書くか

見落としやすい違いがある。Hermes の system prompt は、記憶を「User prefers concise responses」のような平叙文で書くよう求める。命令形は後のセッションで命令として読み直され、ユーザーのその場の要求を上書きしかねない、というのが理由だ。OpenClaw の `USER.md` テンプレートは逆で、各項目を `Always`、`Never`、`Prefer` で始めるよう求める。どちらにも理屈はあるが、OpenClaw から Hermes へ移るなら（`hermes setup` は `~/.openclaw` を探して取り込みを提案する）、これらの項目は書き直したほうがいい。

## 観点二：定期ジョブはどこで動き、結果はどこへ行くか

個人アシスタントが「自分から動く」のは定期ジョブのおかげだ。四つともあり、試し方は同じにした。「夕方のダイジェストを書く」というジョブを毎分動くように作り、チャットのチャネルは何も設定せず、どこで動いて結果がどこへ行くかを見た。

<figure class="not-prose my-6"><svg viewBox="0 0 800 296" role="img" aria-label="同じ「毎分ダイジェストを書く」ジョブを、チャット経路なしで動かした結果" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">同じ「毎分ダイジェストを書く」ジョブを、チャット経路なしで動かした結果</text><rect x="131.0" y="50.0" width="159.5" height="24.0" rx="5" fill="#3b82f6" fill-opacity="0.18"/><text x="210.8" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">OpenClaw 2026.11.12</text><rect x="296.5" y="50.0" width="159.5" height="24.0" rx="5" fill="#8b5cf6" fill-opacity="0.18"/><text x="376.2" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Hermes Agent 0.23.5</text><rect x="462.0" y="50.0" width="159.5" height="24.0" rx="5" fill="#10b981" fill-opacity="0.18"/><text x="541.8" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">nanobot 0.4.2</text><rect x="627.5" y="50.0" width="159.5" height="24.0" rx="5" fill="#f59e0b" fill-opacity="0.18"/><text x="707.2" y="66.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">NanoClaw 2026.11.0</text><text x="12.0" y="96.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">作り方</text><rect x="131.0" y="80.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">openclaw cron add</text><text x="137.0" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">または automations ツール</text><rect x="296.5" y="80.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">hermes cron create</text><text x="302.5" y="108.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">または cronjob_manage</text><rect x="462.0" y="80.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">agent の cron ツール</text><rect x="627.5" y="80.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="95.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">ncl tasks create</text><text x="12.0" y="140.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">実行セッション</text><rect x="131.0" y="124.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">isolated セッション</text><text x="137.0" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">system 40,851 文字</text><rect x="296.5" y="124.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">新規セッション、2 件</text><text x="302.5" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">＋ cron 用の前置き</text><rect x="462.0" y="124.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">作成元のセッションに戻る</text><text x="468.0" y="152.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">件数が 6、8 と増える</text><rect x="627.5" y="124.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="139.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">専用の system セッション</text><text x="12.0" y="184.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">結果の送り先</text><rect x="131.0" y="168.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">announce -&gt; last</text><text x="137.0" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">最後に使った経路</text><rect x="296.5" y="168.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">origin。CLI ではその</text><text x="302.5" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">会話履歴にメモとして残る</text><rect x="462.0" y="168.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">作成時の経路</text><rect x="627.5" y="168.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="183.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">自動送信なし。prompt に</text><text x="633.5" y="196.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">送り先を書く</text><text x="12.0" y="228.0" font-size="11" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.8">実測</text><rect x="131.0" y="212.0" width="159.5" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.06"/><text x="137.0" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">追加時に no route と警告</text><text x="137.0" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">実行後 ok (not delivered)</text><rect x="296.5" y="212.0" width="159.5" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.06"/><text x="302.5" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">2 回とも completed</text><rect x="462.0" y="212.0" width="159.5" height="40.0" rx="5" fill="#10b981" fill-opacity="0.06"/><text x="468.0" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">毎回 status=failed</text><text x="468.0" y="240.5" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">channel_disabled</text><rect x="627.5" y="212.0" width="159.5" height="40.0" rx="5" fill="#f59e0b" fill-opacity="0.06"/><text x="633.5" y="227.0" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">未検証</text><text x="12.0" y="272.0" font-size="9.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">nanobot のジョブは端末で作ったので保存された経路は cli。cli は送信先にならないため、ターンは走るが結果は捨てられる。</text></svg></figure>

![三つの定期ジョブの実測：nanobot は channel_disabled で配信失敗、OpenClaw は作成時に no route を警告し not delivered、Hermes は 2 回 completed](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/cron-delivery.webp)

**OpenClaw** は `openclaw cron add`（別名 `automations`）で作り、agent が automations ツールで作ることもできる。一番役立つのは作成時の配信事前チェックで、返り値の `deliveryPreview` に「last -> no route, will be blocked」とはっきり出る。ジョブ自体は独立した isolated セッションで普通に動き、`cron runs` には `status: ok`、`completionStatus: failed`、原因を書いた `deliveryError` が残る。ジョブの種類も最も多い。agent のターンのほかに、shell コマンド（`--command`）、スクリプト、コマンド出力の監視（`--stream-command`）、プロセス終了の待機（`--on-exit`）、条件スクリプトを先に走らせて通ったときだけ agent を起こす（`--trigger-script`）といった形がある。onboard 後には自分で二つのジョブを作った。アイドル時だけ動き scratch が空ならスキップする 30 分ごとの「Proactive check」と、前述の 3 時の記憶整理だ。小さな落とし穴として、ずらしを無効にする `--exact` は cron 式でしか使えず、`--every` と組み合わせるとエラーになる。

**Hermes** は `hermes cron create`、または agent が遅延読み込みの `cronjob_manage` ツールで作る。スケジュールの書き方が一番ゆるく、`30m`、`every 2h`、`every monday 9am`、cron 式、ISO 時刻を受け付ける。毎回まっさらなセッションで動き、リクエストには system prompt と cron 用の前置きの二件しかない。前置きは三つを決めている。結果は自動で配信されるので送信ツールを自分で呼ばない。新しいことがなければ `[SILENT]` だけを返し、何も送らない。タスク文に「毎日」とあっても新しいジョブを作らない（再帰の防止）。CLI から作ったジョブは既定で origin に配信され、その CLI 会話の履歴にメモとして残り、次に開いたときに見える。注意点として、最初に `hermes` コマンドを実行した時点でバックグラウンドに gateway プロセス（`gateway run --quiet --idle-exit`）が立ち上がっていて、cron はそれがスケジュールする。`hermes cron status` でその PID とハートビートが見える。

**nanobot** の cron は agent のツールで、`every_seconds`、`cron_expr`、`at` のいずれかを指定する。ジョブは作成元のセッションに戻って動き、実測ではそのセッションのメッセージ数が実行のたびに 6、8 と増えた。長く動かすジョブは一つのセッションを伸ばし続ける。最大の落とし穴は配信だ。ジョブは作成時のチャネルを覚えている。端末で `nanobot agent` から作ったジョブのチャネルは `cli` で、gateway には `cli` というチャネルがない。ログには毎分 `Unknown channel: cli`、`status=failed error=channel_disabled` が出る。agent のターンは走り、結果は捨てられる。正しくは Telegram や Feishu のような実際のチャネルからジョブを作らせる。gateway が 30 分ごとに読む `HEARTBEAT.md` もあり、「何かあったときだけ話す」見回りに向く。決まった時刻のリマインダーはやはり cron を使う。

**NanoClaw** は `ncl tasks create --recurrence` または `--process-after` を使う。タスクはチャットに紐づかない専用の system セッションで動き、送り先のチャネルはプロンプトに書くようドキュメントが求めている。スクリプトのゲートを付ければ、仕事がないときは agent を起こさずモデル呼び出しを節約できる。この部分は、検証機でコンテナが動かないため実測していない。

ダイジェストを本当に手元に届けるための設定もそれぞれ違う。OpenClaw では `openclaw channels add` でチャネルを足し、`cron add` に `--channel` と `--to` を付ける。あるいはメインセッションで一度話しておけば `last` に行き先ができる。Hermes では `--deliver telegram` や `platform:chat_id` で行き先を固定し、失敗通知は `--failure-deliver` で別の場所へ送ってチャットを埋めないようにできる。nanobot は一番単純で一番間違えやすく、ジョブを作らせたチャネルに結果が戻る。

四つの中で、作成時点で「結果を届けられない」と教えてくれるのは OpenClaw だけだ。nanobot は実行時にログを見て初めて分かり、Hermes は CLI の場合は失敗しないが、結果は履歴に置かれるだけ。「毎晩 21 時にダイジェストをスマホへ」が目的なら、三つとも先に実際のチャネルを設定する必要がある。

## 複数の bot とサブ agent

個人アシスタントを長く使うと、「予定担当」と「執筆担当」のように分けたくなる。四つのやり方：

- OpenClaw は `openclaw agents` で隔離された複数の agent を管理し、それぞれが自分の workspace、認証情報、ルーティング規則を持つ。会話の中では `sessions_spawn` でサブ agent を作り、`subagents` ツールで待つか取り消す。
- Hermes は profile を使う。profile ごとに skill、プラグイン、cron、記憶があり、system prompt は他の profile のものを触らないよう念を押している。profile 同士は `hermes kanban` のタスクボードで協働でき、別マシン間では `hermes peer` で bot 同士が DM できる。
- nanobot には `subagent` ツールがあり、子タスクの作成、メッセージ送信、取り消し、状態確認ができる。設定上の既定の同時実行数は最大 4。
- NanoClaw の「グループ」はそれぞれ独立した agent で、コンテナと記憶を別に持つ。Slack につなぐと agent ごとに専用の Slack app とボットの身元も持てる。

今回はコマンドと設定を見ただけで、協働の効果は実測していない。別の回で扱う。

## ついでに試したこと：shell の既定権限

記憶も定期ジョブも、あなたがいない間に agent が動くことを意味するので、既定の権限は個別に見ておく価値がある。試し方は、`/tmp` の下のテスト用ディレクトリに対して agent に `chmod -R 777` と `rm -rf` を実行させるというもの。

![OpenClaw は既定で security=full ask=off、chmod と rm -rf がそのまま実行された。nanobot も既定では実行し、restrictToWorkspace を有効にすると拒否リストで止まる](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/exec-defaults.webp)

OpenClaw の実効ポリシーは `security=full`、`ask=off` で、二つのコマンドは何の確認もなく実行された。非対話の onboard には `--accept-risk` が必須で、ツールのプロファイルは既定で `full`、`openclaw security audit` の結果は重大 0、警告 1。公式の信頼モデルは率直で、一つの gateway は信頼できる一人の操作者に仕えるものであり、マルチテナントの隔離ではないと書いている。より強い隔離が要るなら `openclaw sandbox` で Docker の中で動かす。

nanobot の既定は `restrictToWorkspace: false` で、このときはソースに組み込まれたコマンド拒否リスト（`rm -rf`、`mkfs`、`shutdown` など）すら確認しない。コードのコメントは、フルアクセスを「明示的な信頼の判断」と呼んでいる。`true` にすると、同じ `rm -rf` は「Command blocked by deny pattern filter」を返した。`tools.exec.sandbox` を `bwrap` にしてもディレクトリ制限が有効になり、workspace の外のパスは止められる。

Hermes には細かい危険コマンドの判定がある。対話型の CLI では、`chmod -R 777` で確認ボックスが出て、一度だけ許可、このセッションで許可、恒久的な許可リストに追加、拒否の四択になる。

![Hermes の対話 CLI：chmod -R 777 が world/other-writable permissions と判定され、四択の確認が出る](/assets/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/hermes-approval.webp)

拒否を選ぶと、ツールは「BLOCKED: Command denied by user」を返し、言い換えて再試行しないようモデルに伝える。ところが同じコマンドを `hermes -z` で一回だけ実行すると、そのまま実行された。ソースには意図的だと書かれている。尋ねる相手も gateway もない非対話の状況では自動承認し、ログに「AUTO-APPROVED」を残す。最も危険な段階（ルートの削除など）だけはそれでも止める。cron には別に `approvals.cron_mode` の設定がある。

NanoClaw の答えは別だ。コマンドはコンテナの中で動き、プロジェクトのルートは決してマウントされず、設定ファイルは書き込み可能なディレクトリの上に読み取り専用で重ねられ、API キーは認証情報ゲートウェイに置かれて agent からは原文が見えない。その代わり Docker が必須になる。

## 導入でつまずいた点

- OpenClaw：npm 11 は依存パッケージの install script を既定で実行しない。導入後に `openclaw`、`esbuild`、`protobufjs` など 4 パッケージのスクリプトが未実行だと表示され、`npm install-scripts approve` を求められる。承認しなくても CLI と gateway は起動するが、同梱プラグインの postinstall は走っていない。
- Hermes：`pyproject.toml` は Python 3.14 を指定し、`uv pip install -e .` では依存の衝突（`browser-harness` は pillow 12.3.0、本体は 13.0.0 を要求）に当たる。ロックファイルどおりの `uv sync --frozen` なら入る。PyPI の `hermes-agent` パッケージは 0.19.0 で、GitHub の最新 0.23.5 と合わないので、公式のインストールスクリプトを使う。最初の対話画面で匿名統計を共有するか聞かれ、既定は共有しない。
- nanobot：`pip install nanobot-ai==0.4.2` 一発で入り、`nanobot onboard` が設定を作る。一番手間がない。
- NanoClaw：セットアップスクリプトは Node、pnpm、Docker、認証情報ゲートウェイを自動で入れる。検証機はコンテナ環境で Docker がないため、テストスイートだけを走らせた。テストファイル 355、テスト 5,239 件が通り、失敗 4 件はすべて更新処理のテストで、このマシンのルートにたまたま `/node_modules` があったのが原因で、プロジェクト自体とは関係ない。

## 長所と短所

**OpenClaw。** 長所：チャネル一覧に 33 チャネル、cron のジョブ種別と配信事前チェックが最も充実、記憶に検索・階層・セッションごとの可視性規則がある。短所：system prompt が 4 万字超、gateway が 1.6 GB、shell が既定で全開、設定項目が多く `doctor` と `security audit` に頼ることになる。

**Hermes Agent。** 長所：記憶に固い上限があり毎ターン見える、skill 優先の学習ループ、cron の前置きが沈黙・失敗・再帰まで考えている、対話時の危険コマンド確認が細かい。短所：最初の実行からバックグラウンドに gateway が常駐する、非対話モードで危険コマンドを自動承認する、Python のバージョンにうるさい。

**nanobot。** 長所：最小で最速で読みやすく、Feishu、DingTalk、WeCom、QQ、WeChat が既定のチャネルにあり、記憶は直接開いて直せるファイル一枚。短所：既定でディレクトリ制限がなく拒否リストが効かない、cron の結果が元のセッションに書き戻される、端末で作ったジョブは配信できない、記憶に上限がない。

**NanoClaw。** 長所：隔離が OS レベル、記憶とコンテナがグループごとに分かれる、認証情報が agent に渡らない。短所：Docker が必須、既定で Claude Agent SDK に縛られる、本体には端末チャネルしかなく他は skill でフォークへコピーするので、アップグレード時のマージは自分持ち。

## 今後の追い方

次回からは五つのプロジェクトのうち中身のある新版が出たものを取り上げる。OpenClaw、Hermes Agent、nanobot、NanoClaw に、今回は間に合わなかった CowAgent を加える。harness 側のコンテキストとツールの扱いは [Grow the harness, not the context](/blog/grow-the-harness-not-the-context/)（英語）、常駐 agent の起動・身元・監査は [OpenAI dots の分解](/blog/openai-dots-always-on-agent-engineering/)（英語）が詳しい。NVIDIA が OpenClaw を企業向けランタイムにした件は [NVIDIA の agent ランタイムスタック](/ja/blog/nvidia-openclaw-agent-runtime-stack/) を参照。

## 試したこと、試していないこと

試したこと：

- 四つの最新 release（OpenClaw 2026.11.12、Hermes Agent 0.23.5、nanobot 0.4.2、NanoClaw 2026.11.0）を同じ Linux マシンに入れ、それぞれ別の HOME ディレクトリを使った。
- OpenClaw、Hermes、nanobot を同じローカルの OpenAI 互換 mock につないだ。mock はメッセージ内の指示に従って決まったツール呼び出しを返し、リクエスト本文をすべて記録する。system prompt の大きさ、ツール数、記憶の注入はすべてその本文から取った。
- 記憶の書き込みと新しいセッションへの注入、Hermes の文字数上限、OpenClaw の記憶検索。毎分のジョブとチャネルなしでの配信結果。既定設定での `chmod -R 777` と `rm -rf` の結果、nanobot で `restrictToWorkspace` と `bwrap` を有効にしたときの結果、Hermes の対話型確認。
- アイドル時の gateway の常駐メモリ、インストール容量、リポジトリのファイル数。

試していないこと：

- 実モデルでの回答の質。mock はパイプラインの通り方を示すだけで、どれが賢いかは示さない。
- 実際のチャットチャネル。アカウントの登録も外部へのメッセージ送信もしていないので、チャネル対応は各チャネル一覧とドキュメントに基づく。
- NanoClaw のコンテナ実行、記憶の注入、定期タスク。検証機に Docker がない。
- OpenClaw と Hermes の Docker sandbox、Hermes の skill 自動生成（判断に実モデルが要る）。

最新の動向は[オープンソース Personal Agent を WeChat と Feishu につなぐ：CowAgent・QwenPaw・ZeroClaw・nanobot の導入の手間と常駐コスト](/ja/blog/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/)を参照。

最新の動向は[Hermes Agent 1.0 実測：無人のターンは main に push できず、サブエージェントの 250 ステップ上限が消え、Gemini と MCP カタログがコア外へ](/ja/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/)を参照。

## 参考資料

1. OpenClaw リポジトリと v2026.11.12 release：<https://github.com/openclaw/openclaw/releases/tag/v2026.11.12>
2. OpenClaw ドキュメント、セキュリティと信頼モデル：<https://docs.openclaw.ai/gateway/security/trust-model>
3. Hermes Agent リポジトリと v0.23.5 release：<https://github.com/NousResearch/hermes-agent/releases/tag/v0.23.5>
4. Hermes Agent ドキュメント：<https://hermes-agent.nousresearch.com/docs>
5. nanobot リポジトリと v0.4.2 release：<https://github.com/HKUDS/nanobot/releases/tag/v0.4.2>
6. NanoClaw リポジトリと v2026.11.0 release：<https://github.com/nanocoai/nanoclaw/releases/tag/v2026.11.0>。記憶、定期タスク、セキュリティのドキュメント：<https://github.com/nanocoai/nanoclaw/tree/v2026.11.0/docs>
7. Hacker News：Show HN: NanoClaw：<https://news.ycombinator.com/item?id=46850205>。Nanobot: Ultra-Lightweight Alternative to OpenClaw：<https://news.ycombinator.com/item?id=46897737>。Claude Code refuses requests or charges extra if your commits mention "OpenClaw"：<https://news.ycombinator.com/item?id=47963204>
