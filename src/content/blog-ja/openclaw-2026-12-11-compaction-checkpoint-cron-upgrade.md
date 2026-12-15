---
title: "OpenClaw 2026.12.11 実測：圧縮はタスク状態チェックポイントに、アップグレードは戻れない、拒否された定期タスクはようやく失敗扱い"
description: "OpenClaw は 2026.12.4 から 12.11 までの 1 週間で正式版を 7 本出した。常駐型の個人アシスタントに直結する 4 点を実測した：コンテキスト圧縮が 5 見出しの要約から 9 見出しのタスク状態チェックポイントに変わり、モデルが形式を守らなければ圧縮しない。古い設定とデータベースは一度上げると 12.4 に戻れない。exec ポリシーに止められた定期タスクは「成功」ではなく「失敗」と記録される。新しいセッションの毎ターン固定入力は半分以下になった。アップグレード手順と落とし穴付き。"
author: Remy
pubDate: 2026-12-15T09:00:00+08:00
lang: ja
translatedFrom: openclaw-2026-12-11-compaction-checkpoint-cron-upgrade
tags:
  - ai-agents
  - open-source
  - security
  - memory
series: personal-agent
---

**先に結論：** 上げる価値はあるが、順番を守ること。OpenClaw 2026.12.11 は 12.4 と比べて、常駐運用に直接効く変更が三つある。圧縮（compaction）は 9 セクションの「タスク状態チェックポイント」になり、ユーザー自身の発言は原文のまま残る。モデルがまともなチェックポイントを書けなければ、そもそも圧縮しない。12.4 の圧縮設定はまとめて廃止され、データベースの schema も移行されるので、**一度上げると旧バージョンではデータを開けない**。そして定期タスク内のコマンドがポリシーで止められたとき、実行記録がようやく `ok` ではなく `error` になる。加えて、新しいセッションの最初のリクエストは 78.6 KB から 37.5 KB に減った。

おすすめの手順：

```bash
openclaw backup create                 # まずバックアップ。戻る手段はこれだけ
npm i -g openclaw@2026.12.11
openclaw doctor --fix --non-interactive  # 廃止設定の削除とデータベース移行
openclaw config validate               # Config valid を見てから Gateway を再起動
```

| 変更 | 12.4 | 12.11 | やること |
| --- | --- | --- | --- |
| 圧縮の形式 | 別リクエストで 5 見出しの要約、さらに決定的な記録 | 9 見出しのチェックポイント。`[m:n]` で引用し、原文は OpenClaw が貼り戻す | `compaction.mode`、`qualityGuard`、圧縮 provider プラグインをいじっていた人はドキュメントを読み直す |
| モデルが形式を守らない | 再試行のあと「degraded」要約を書き込み、セッションは続く | 1 回書き直し、cold リクエストでもう 1 回、それでも駄目なら**何も書かない** | ローカルの小型モデルを主モデルにしている人は `/compact` のエラーに注意し、必要なら `/new` |
| 古い設定 | — | CLI は実行拒否、Gateway は起動時にキーを自動削除 | `doctor --fix` を実行 |
| ロールバック | — | 12.4 は schema 42 のデータベースを開けない | 上げる前に `backup create` |
| 定期タスク内でコマンドが拒否された | `status: ok`、`succeeded` | `status: error`、`failed`、CLI の終了コード 1 | `cron runs` を見る監視スクリプトがこの失敗を拾えるようになった |
| 新セッションの最初のリクエスト | system 48,456 文字、ツール 17 個 | system 16,811 文字、ツール 14 個 | 何もしなくてよい |

これは「オープンソースの Personal Agent」シリーズの第 3 回。最初の 2 回は横並び比較だった：[第 1 回は記憶と定期タスク](/ja/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)、[第 2 回は WeChat・Feishu への接続と常駐コスト](/ja/blog/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/)。今回からは、追跡中のプロジェクトに中身のあるリリースが出たら、単独で深く試す。

## 今週 OpenClaw だけを試す理由

数字は 2026-12-15 午前 9 時過ぎ（Asia/Shanghai）の GitHub API。リリース日は UTC。

| プロジェクト | スター | 最新正式版 | 今週の動き | 今回 |
| --- | --- | --- | --- | --- |
| OpenClaw | 396,186 | v2026.12.11（12-14） | 12.5〜12.11 の正式版 7 本。圧縮・定期タスク・権限に変更 | 深掘り |
| Hermes Agent | 272,307 | v1.0.4（12-14） | パッチ版。完全なリリースノートは 1.1.0 で出るとのこと | 見送り。1.0 自体は [Hermes 1.0 の実測](/ja/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/) |
| nanobot | 50,767 | v0.5.1（12-14） | パッチ版：安定したプロンプト内容の再利用、再接続時の復旧 | 見送り |
| ZeroClaw | 33,776 | v0.9.1（12-13） | shell パスチェックの脆弱性修正、Telegram グループの信頼設定 | メジャー版まで見送り |
| CowAgent | 48,344 | 2.3.0（11-26） | 新版なし | — |
| QwenPaw | 38,786 | v2.3.0.post1（11-18） | まだ v2.3.1 beta | — |
| NanoClaw | 31,281 | v2026.11.0（11-20） | 新版なし | — |
| n8n-io/nod | 7,555 | nod-v0.10.16（12-14） | ほぼ毎日リリース。デスクトップ中心で Linux はまだプレビュー | 様子見 |
| CopilotKit/OpenBot | 15,772 | v1.2.22（12-13） | セルフホストの Compose。削除系の操作は確認を挟むように | 様子見 |
| andrewyng/openworker | 23,576 | v0.3.1（10-05） | コミットはあるが新版なし | 様子見 |

今週、Hacker News と X には、十分に注目を集めた新しいオープンソース個人アシスタントは出てこなかった。X で一番拡散されたのは「personal agent の RL 環境」で、これは学習用の環境であってアシスタントではない。

## 1 週間で正式版 7 本、何が変わったか

12 月 8 日から 14 日にかけて、OpenClaw は 12.5、12.6、12.7、12.8、12.9、12.10、12.11 を出し、その間に beta も挟んだ。規模が大きいのは 12.6（リリースページによると PR 3,422 件、貢献者 217 人）と 12.9（`v2026.12.8..v2026.12.9` でコミット 2,752 件）。大半は Control UI とモバイルアプリの修正で、常駐型の個人アシスタントに関係するのは次の四つに集まる。

- **コンテキスト圧縮**（12.9）：構造化チェックポイントに置き換わり、設定項目がまとめて廃止された。今回の主題。
- **定期タスク**（12.6、12.9）：拒否されたコマンドは失敗扱い、所有権の移譲、アカウントのサインアウトで自動無効化されなくなった、数値チェックを「スクリプトに変換」するオプション。
- **権限はセッションに従う**（12.5 から順次）：Gateway への直接リクエスト、MCP Apps、ACP agent は、それを使うセッションと agent のポリシーに従う。12.11 の `pairing approve` は DM 権限だけを与え、ついでにコマンド owner にすることはなくなった。
- **信頼できない記憶書き込み**（12.6）：そのターンでホスト型 Web 検索を使った、隔離されたメモを呼び出した、ネット由来のサブエージェントの答えを受け取った、のいずれかがあれば、その後の `MEMORY.md` / `USER.md` への書き込みは信頼できないものとして扱われ、自分でファイルを編集するまで自動コンテキストに入らない。

前の二つは実測し、後の二つはドキュメントに基づいて最後にまとめる。

## 圧縮：「要約」から「タスク状態チェックポイント」へ

個人アシスタントと coding agent の大きな違いの一つは、一つのセッションが何週間も続きうることだ。コンテキストはいずれ埋まり、埋まれば圧縮するしかない。その出来が、三日後のアシスタントが「窓側の席だけ」というあなたの希望を覚えているかどうかを決める。

試し方：同じ mock モデル、同じ 5 ターンの会話（東京でのチームオフサイト：窓側席のみ、1 人あたり予算上限 1800、航空便の候補、ホテル予約番号 `QX7-4421-TYO`、ANA に決定、ホテル 2 軒を比較中）を用意し、`openclaw sessions compact` を実行して、次のリクエストでモデルが実際に何を受け取るかを見る。

<figure class="not-prose my-6"><svg viewBox="0 0 800 510" role="img" aria-label="OpenClaw の圧縮：12.4 の要約と 12.11 のタスク状態チェックポイント" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="26.0" font-size="15" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">OpenClaw の圧縮：12.4 の要約と 12.11 のタスク状態チェックポイント</text><rect x="20.0" y="44.0" width="370.0" height="360.0" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.55"/><text x="205.0" y="66.0" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2026.12.4（safeguard 要約）</text><rect x="410.0" y="44.0" width="370.0" height="360.0" rx="5" fill="#3b82f6" fill-opacity="0.06" stroke="#3b82f6" stroke-opacity="0.55"/><text x="595.0" y="66.0" font-size="13" text-anchor="middle" font-weight="bold" fill="#3b82f6" fill-opacity="1">2026.12.11（タスク状態チェックポイント）</text><rect x="32.0" y="80.0" width="346.0" height="82.0" rx="5" fill="#64748b" fill-opacity="0.13" stroke="#64748b" stroke-opacity="0.55"/><text x="42.0" y="99.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">別の要約リクエスト。ツールなし、要約専用の system</text><text x="42.0" y="115.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">見出し 5 つ：Decisions / Open TODOs /</text><text x="42.0" y="131.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Constraints/Rules / Pending user asks /</text><text x="42.0" y="147.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Exact identifiers</text><line x1="205.0" y1="162.0" x2="205.0" y2="178.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M205.0,178.0 L202.4,172.6 L207.6,172.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="32.0" y="180.0" width="346.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.13" stroke="#f59e0b" stroke-opacity="0.55"/><text x="42.0" y="199.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">追加：分割ターンの前半要約</text><text x="42.0" y="215.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">追加：決定的な記録（ユーザー発言、</text><text x="42.0" y="231.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">頻出識別子）。モデルを通さない</text><line x1="205.0" y1="246.0" x2="205.0" y2="262.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M205.0,262.0 L202.4,256.6 L207.6,256.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="32.0" y="264.0" width="346.0" height="66.0" rx="5" fill="#ef4444" fill-opacity="0.13" stroke="#ef4444" stroke-opacity="0.55"/><text x="42.0" y="283.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">品質監査に落ちる → 再試行（maxRetries）</text><text x="42.0" y="299.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">それでも落ちる → 「degraded」要約を書き込む。</text><text x="42.0" y="315.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">セッションは使えるが細部が欠けうる</text><rect x="422.0" y="80.0" width="346.0" height="66.0" rx="5" fill="#3b82f6" fill-opacity="0.13" stroke="#3b82f6" stroke-opacity="0.55"/><text x="432.0" y="99.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">warm：次のリクエスト末尾に指示を足すだけ。</text><text x="432.0" y="115.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">前置きとツールは同じなので prompt cache が効く</text><text x="432.0" y="131.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">収まらない時だけ cold リクエスト</text><line x1="595.0" y1="146.0" x2="595.0" y2="156.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,156.0 L592.4,150.6 L597.6,150.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="158.0" width="346.0" height="66.0" rx="5" fill="#3b82f6" fill-opacity="0.13" stroke="#3b82f6" stroke-opacity="0.55"/><text x="432.0" y="177.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">見出し 9 つ：Goal / Pending asks / In progress /</text><text x="432.0" y="193.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Next / Done / Decisions / Constraints /</text><text x="432.0" y="209.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Exact identifiers / Unverified。予算 6,000 token</text><line x1="595.0" y1="224.0" x2="595.0" y2="234.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,234.0 L592.4,228.6 L597.6,228.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="236.0" width="346.0" height="66.0" rx="5" fill="#10b981" fill-opacity="0.13" stroke="#10b981" stroke-opacity="0.55"/><text x="432.0" y="255.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">モデルは [m:n] で引用するだけ。引用された</text><text x="432.0" y="271.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">ユーザー発言は OpenClaw が原文のまま貼り戻す</text><text x="432.0" y="287.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">再圧縮では前回のチェックポイントをその場で更新</text><line x1="595.0" y1="302.0" x2="595.0" y2="312.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,312.0 L592.4,306.6 L597.6,306.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="314.0" width="346.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.13" stroke="#f59e0b" stroke-opacity="0.55"/><text x="432.0" y="333.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">見出し欠落 / 存在しない引用 / 予算超過 → 1 回書き直し</text><text x="432.0" y="349.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">→ cold リクエストでもう 1 回 → それでも失敗：</text><text x="432.0" y="365.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">何も書かず、履歴はそのまま</text><rect x="20.0" y="418.0" width="760.0" height="76.0" rx="5" fill="#8b5cf6" fill-opacity="0.1" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="36.0" y="440.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">実測（同じ mock モデル、同じ 5 ターンの会話）</text><text x="36.0" y="462.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">• 形式を守る：12.4 はモデル呼び出し 2 回、12.11 は 1 回</text><text x="36.0" y="482.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">• 守らない：12.4 は 6 回で degraded 要約を書く。12.11 は 4 回で圧縮を拒否</text></svg></figure>

**12.4** は別の要約リクエストを送る。要約専用の system prompt に差し替え、ツールは付けず、会話をプレーンテキストに平らにして、Decisions、Open TODOs、Constraints/Rules、Pending user asks、Exact identifiers の 5 見出しで書かせる。ターンが途中で切れるときは前半の要約も別に書かせる。最後に OpenClaw がモデルを通さない「決定的な記録」を付ける：圧縮で消えたユーザー発言と、頻出する識別子だ。形式を守るモデルならモデル呼び出しは 2 回、注入される要約ブロックは 2,400 文字で、ユーザー発言は「直近ターンの原文」と「決定的な記録」に一度ずつ、計二回出てくる。

**12.11** は warm リクエストを使う。次の通常リクエストの末尾にチェックポイントの指示を足すだけで、system prompt も 14 個のツールもそのままなので、前置き部分が prompt cache に当たる。収まらないときだけ cold リクエストに切り替える。指示は 9 つの見出しを固定順で求める：Goal、Pending asks、In progress、Next、Done、Decisions、Constraints、Exact identifiers、Unverified。予算は 6,000 token。肝心なのは、Pending asks と Constraints の各項目に `[m:n]` で元のメッセージを引用させ、モデルには言い換えさせず、引用されたメッセージの原文を OpenClaw が引用の直後に貼るというルールだ。

![OpenClaw 2026.12.11 の圧縮後、次のリクエストに注入されたチェックポイント：9 つの見出し、各引用の後にユーザーの原文](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/compact-1211.webp)

この設計は正しいと思う。要約が一番やらかしやすいのは、「予算上限 1800」を「ほどほどの予算」と言い換えたり、予約番号を一文字違えて写したりすることだ。12.11 はこの「書き写し」をモデルの手から取り上げた。モデルはどのメッセージが制約でどれが TODO かを判断するだけで、原文はプログラムが貼る。チェックポイントの末尾には、古い詳細を取り戻したいなら `sessions_search` と `sessions_history` で調べ、推測しないように、という一文も付く。形式を守るモデルならモデル呼び出しは 1 回、チェックポイントブロックは 1,319 文字で、12.4 のほぼ半分だ。

12.4 の安全網も当てにならないことを示す小さな事実がある。決定的な記録の「よく参照された識別子」が拾ったのはファイルパス `/home/me/trips/tokyo-2027.md` だけで、予約番号 `QX7-4421-TYO` は入っておらず、引用されたユーザー発言の中でだけ生き残った。

### モデルが形式を守らないとき、二つの版の選択は正反対

mock を見出しを無視する返答に切り替えると、違いがはっきりする。

![モデルが指定の見出しで書かないとき：12.4 は degraded 要約を書き込んで警告し、12.11 は圧縮を拒否して履歴をそのまま残す](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/compact-fail.webp)

12.4 はモデルを 6 回呼び（本体の要約と前半の要約をそれぞれ再試行）、それでも degraded と印の付いた要約を書き込み、警告を出して終了コード 0 で終わった。12.11 は 4 回呼んだ（warm で 1 回書き直し、cold でもう 1 巡）うえで `nothing was compacted` と報告し、終了コード 1、履歴には一文字も触れなかった。

個人アシスタントには 12.11 の選択の方が合っている。制約が抜け落ちた悪い要約は元の履歴を黙って置き換え、以後のターンはすべて間違った記憶の上に積み上がる。圧縮を拒否すれば、少なくとも問題はその場に留まり、`/new` することも大きめのモデルに替えることもできる。ただし代償ははっきり見ておきたい。主モデルがローカルの小型モデルで、9 つの見出しをしばしば書けないなら、自動圧縮は失敗を繰り返し、本当にコンテキストに収まらなくなった時点でそのターンはエラーで終わる。小型モデルで OpenClaw を動かしている人は、上げたらまず手動で `/compact` を一度試し、通るか確かめておくといい。

圧縮まわりの新しいスイッチも二つある。`agents.defaults.compaction.idle`（既定はオフ）は、キャッシュが切れた後の最初のリクエストの前に、15 万 token 以上のセッションを先に圧縮する。`notifyUser` をオンにすると、圧縮の開始と完了をチャットに通知する。degraded の警告はこのスイッチに関係なく必ず出る。

## アップグレードは一方通行

12.9 のノートには見落としやすい一文がある：Doctor が加えた設定変更は、コードを戻しても自動では元に戻らない。実際にはそれ以上に厳しい。

12.4 で使っていた状態ディレクトリ（後に廃止される `compaction.mode: safeguard`、`qualityGuard.maxRetries`、`contextLimits.postCompactionMaxChars` の三つのキー入り）に、そのまま 12.11 を当てた。

![12.4 の設定を 12.11 で使う：config validate は未知のキーを報告し、agent --local は実行を拒否。gateway run はキーを削除しデータベースを自動移行する](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/upgrade.webp)

二つの経路で挙動が違う。コマンドラインの `openclaw agent --local` は設定が無効だとして実行を拒み、`doctor --fix` を案内する。`openclaw gateway run` は何も聞かず、起動時に三つのキーを削除し、state データベースを schema 41 から 42 に移行して普通に立ち上がる。つまり Gateway をシステムサービスで動かしている人は、上げた後に一度再起動するだけで移行が終わり、設定が書き換わったことに気づかないかもしれない。

同じ内容の別コピーを Doctor で移行すると 26 秒かかり、データベースの横に `.pre-startup-migration-*.bak` を残した。Gateway の自動移行の経路では、こうしたファイルは残らなかった。

![doctor --fix：移行前の SQLite バックアップを保存し、agent データベースを v43 から v47 に上げ、廃止された三つのキーを削除。その後 config validate が通る](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/doctor-fix.webp)

それから 12.4 に戻してみた。

![2026.12.4 に戻す：state データベースは schema 42、旧版は 41 までしか対応せず、開くのを拒否し、backup create で作った更新前のバックアップを戻すよう案内する](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/rollback.webp)

12.4 は開くのを拒み、理由もはっきり書く：データベースは schema 42 で自分は 41 までしか読めない。旧版を使いたいなら、上げる前に `openclaw backup create` で作ったバックアップを戻せ、と。テスト機では `backup create` に 6 秒かかり、アーカイブは 2.1 MB、中身は SQLite データベース 5 つのオンラインコピーとチェックサムだった。数十のセッションと何か月分の履歴を抱えたインスタンスならずっと大きくなるが、省いていい手順ではない。

<figure class="not-prose my-6"><svg viewBox="0 0 800 350" role="img" aria-label="12.4 から 12.11 へ：どこが一方通行か" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="26.0" font-size="15" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">12.4 から 12.11 へ：どこが一方通行か</text><rect x="20.0" y="50.0" width="230.0" height="104.0" rx="5" fill="#64748b" fill-opacity="0.12" stroke="#64748b" stroke-opacity="0.55"/><text x="30.0" y="70.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2026.12.4 の状態</text><text x="30.0" y="90.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">openclaw.json に</text><text x="30.0" y="105.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">compaction.mode / qualityGuard</text><text x="30.0" y="120.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">contextLimits.postCompactionMaxChars</text><text x="30.0" y="135.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">state DB は schema 41</text><line x1="250.0" y1="102.0" x2="280.0" y2="102.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M280.0,102.0 L274.6,104.6 L274.6,99.4 z" fill="currentColor" fill-opacity="0.6"/><rect x="282.0" y="62.0" width="210.0" height="80.0" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="292.0" y="82.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">先に：openclaw backup create</text><text x="292.0" y="102.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">テスト機で約 6 秒、</text><text x="292.0" y="117.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">アーカイブ 2.1 MB（SQLite 5 個）</text><line x1="492.0" y1="90.0" x2="540.0" y2="70.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,70.0 L536.0,74.5 L534.0,69.7 z" fill="currentColor" fill-opacity="0.6"/><line x1="492.0" y1="114.0" x2="540.0" y2="170.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,170.0 L534.5,167.6 L538.5,164.2 z" fill="currentColor" fill-opacity="0.6"/><rect x="542.0" y="40.0" width="238.0" height="66.0" rx="5" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-opacity="0.55"/><text x="552.0" y="60.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">12.11 CLI（agent --local）</text><text x="552.0" y="80.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">config is invalid で実行拒否</text><text x="552.0" y="95.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">openclaw doctor --fix を案内</text><rect x="542.0" y="130.0" width="238.0" height="82.0" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="552.0" y="150.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">12.11 gateway run</text><text x="552.0" y="170.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">廃止キーを自動で削除</text><text x="552.0" y="185.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">state DB を schema 42 へ移行</text><text x="552.0" y="200.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">そのまま起動</text><line x1="660.0" y1="212.0" x2="660.0" y2="238.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M660.0,238.0 L657.4,232.6 L662.6,232.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="542.0" y="240.0" width="238.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="552.0" y="260.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">12.4 に戻す</text><text x="552.0" y="280.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">開けない：schema 42 &gt; 41</text><text x="552.0" y="295.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">更新前のバックアップを戻すしかない</text><line x1="387.0" y1="142.0" x2="387.0" y2="272.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" stroke-dasharray="3 3"/><line x1="387.0" y1="272.0" x2="540.0" y2="272.0" stroke="#10b981" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,272.0 L534.6,274.6 L534.6,269.4 z" fill="#10b981" fill-opacity="0.6"/><text x="20.0" y="336.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.9">移行は削除のみ。コードを戻しても消えた設定は戻らない</text></svg></figure>

自作の圧縮 provider プラグインがある人、`registerCompactionProvider()` を呼ぶプラグインを保守している人は、12.9 でそれらのインターフェースが消えている。公式のプラグイン移行ドキュメントに対応する項目がある。12.4 の「provider を設定すると safeguard モードが強制される」挙動も一緒になくなり、独自の要約ロジックは今後 context engine の担当になる。

## 定期タスク：拒否されたコマンドがようやく失敗扱いに

[第 1 回](/ja/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)では OpenClaw の定期タスクの配信を、第 2 回では 12.4 が定期タスクを呼び出し元の権限で動かすようになったことを扱った。今回の問いは別だ：権限が何かを止めたとき、実行記録には何と書かれるか。

試し方：`openclaw exec-policy preset deny-all` でコマンド実行を全面的に止め、agent に `exec` で `/tmp` にファイルを作らせる isolated な定期タスクを作り、`openclaw cron run <id> --wait` を実行する。

![同じ定期タスク、同じ deny-all ポリシー：12.4 は ok / succeeded、12.11 は error / failed と拒否理由を記録する](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/cron-deny.webp)

どちらの版もコマンドを実行せず、ファイルも作られなかったので、安全面の差はない。差は記録にある。12.4 は `status: ok`、`succeeded` と書き、ツールが返した `exec denied` は要約の中に埋もれている。12.11 は `status: error`、`failed` と書き、エラー欄には `execution_denied failure from exec (SYSTEM_RUN_DENIED)` がそのまま入り、CLI の終了コードも 1 になる。

これは見た目以上に常駐アシスタントにとって大事だ。「毎朝 8 時にメールを要約する」タスクの実行ログを毎日読む人はいない。気づくのはアラートが来たときだけだ。12.4 では、権限設定を一つ変えただけで、そのタスクは何もしないまま毎日黙って「成功」し続ける。12.11 なら失敗一覧に入り、サイドバーの Automations アイコンに赤い点が付く。

同じ期間の定期タスクまわりで知っておきたい変更（リリースノートより）：

- アカウントがサインアウトや再サインインをしても、定期タスクは自動で無効化されなくなった。記録されたアカウントが削除された場合、次回は同じ provider の別アカウントで動くので、身元や課金が変わりうる。以前この理由で無効化されたタスクは、一度 `openclaw automations enable <id>` が必要。
- タスクの所有権を移譲できる。受け手が承諾するまでは、元の owner と元のスケジュールで動き続ける。
- `cron.skipMissedJobs: true` にすると、Gateway がオフラインの間に逃した周期タスクは追いかけ実行せず、次の回まで飛ばす。
- 12.9 では、単一コマンドの数値チェックを「スクリプトに変換」するオプションが加わった。直近 20 回に静かな結果とアラートの両方があり、その後 4 回一致した場合にだけ提案され、変換には明示的な同意が要り、変換後も毎回の起動時に現在の依頼者の権限で確認される。

## 新しいセッションの固定入力は半分以下に

同じ既定インストール、同じ mock モデルで、新しいセッションの最初のリクエスト：

![2026.12.4 と 12.11 の新セッション最初のリクエスト：system の文字数、ツール数、ツール schema のバイト数、リクエスト全体のバイト数](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/prompt-size.webp)

| | 12.4 | 12.11 |
| --- | --- | --- |
| system prompt | 48,456 文字 | 16,811 文字 |
| ツール数 | 17 | 14 |
| ツール schema | 27,621 バイト | 18,607 バイト |
| リクエスト本体 | 78,641 バイト | 37,497 バイト |

理由は 12.6 のノートにある。遅延ロードのツール目録は名前だけを並べ、skill ツールが二つともあるときは skill も名前だけ、メッセージの配信先がないセッションには `message` ツールを付けない。記憶・委任・セッション・UI に関する長い説明は system prompt から各ツールの説明に移った。実測したツール一覧でも、`subagents`、`agents_wait`、`message`、`github_publish` は既定では展開されず、必要なときに `tool_search` で探す形になっている。ノートには、これは新しいセッションだけに効き、既存のセッションは元のプロンプトのままだとも書かれている。第 1 回で測った日常会話の system prompt は 47,318 文字で、今回の 12.4 も同じくらい。12.11 はその三分の一ほどになった。

メモリについては、両方とも lean プロファイルで、Gateway が起動完了の瞬間に報告した常駐メモリは 12.4 が 1,716 MB、12.11 が 1,280 MB だった。各 1 回のサンプルでぶれも大きいので、安定した節約とは見なさない方がいい。OpenClaw は相変わらずこのシリーズで一番重く、メモリ 1 GB の小さな VPS には載らない。

## 実測していないが、上げる前に知っておきたいこと

- **信頼できない記憶書き込み**（12.6）：そのターンでホスト型 Web 検索を使った、隔離されたメモを呼び出した、ネット由来のサブエージェントの答えを受け取った場合、その後の `MEMORY.md` と `USER.md` への書き込みは信頼できないものとして記録され、自動コンテキストに入らない。Control UI かエディタで（中身が実際に変わる形で）編集すれば戻る。日次の記憶ファイルは常に対象外。Web 経由のプロンプトインジェクションが長期記憶に入り込むことへの正面からの防御で、OpenClaw に「使うほどあなたを分かってもらう」使い方をしている人は、一部の記憶が効いていないように見える場合があることを覚えておきたい。
- **ペアリングは DM 権限だけ**（12.11）：`openclaw pairing approve <channel> <code>` は相手をコマンド owner にしなくなった。owner にしたければ `--owner` を付ける。
- **バックグラウンドサービスが再起動をまたぐ**（12.9）：条件を満たすバックグラウンドコマンドは、Gateway の再起動後もシステムのサービスマネージャの下で動き続ける。Linux のユーザーサービスと macOS のログインセッションのみ。
- **長い待ちの間に口を挟める**（12.9）：ローカルコマンド、子タスク、コンピュータ操作を待っている間に新しい指示を送っても、実行中のコマンドは止まらない。

## ハマったところ

- Gateway が動いている間は、`openclaw agent --local` や `openclaw exec-policy preset` のようなコマンドが、オフライン状態の独占が必要だとして拒否される。前者は `--local` を外して Gateway 経由にすればいい。後者は先に Gateway を止める。
- `openclaw gateway stop` は、フォアグラウンドで起動した Gateway を止めるのを拒むようになった。「operator の Gateway サービス」を止めることになると警告し、`--force` を求める。第 2 回では止められなかったが、今回は止めようとしない。どちらにせよ、自分で立てたテスト用 Gateway は自分でプロセスを終わらせることになる。
- スラッシュコマンドは `openclaw agent -m "/compact"` では送れない。CLI は `openclaw sessions compact <key>` を案内し、こちらは Gateway 経由で動く。
- `agents/main/sessions/` の下のファイルを消してもセッションは消えない。セッションは SQLite データベースにあり、同じ session key の古いメッセージは残っていて、チェックポイントのメッセージ索引に重複が出る。比較実験では新しい session key を使うこと。
- 12.11 の Gateway は lean プロファイルでも起動後に worker が 16 個あり、起動中の常駐メモリは 1.2 GB を超える。共有マシンで二つの版を比べるなら、順番に動かすこと。

## 他のプロジェクトと比べて、今回の変更が意味すること

[第 1 回](/ja/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)では、Hermes Agent は記憶にハードな容量上限を設け、nanobot と NanoClaw はファイルに頼っていた。今回のリリースで、OpenClaw はセッション内の連続性で一番先まで進んだ：チェックポイントは構造が固定され、原文はプログラムが保ち、出来の悪いチェックポイントは書かない。解決していないのはセッションをまたぐ記憶で、こちらは相変わらず `MEMORY.md`、`USER.md` と記憶検索に頼っており、12.6 は書き込みに「信頼できない」印を付けただけだ。

[Hermes 1.0](/ja/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/) の無人実行時の保護と並べると、定期タスクについて両者の考え方は近づいている。どちらも「誰も見ていない間に起きたこと」を、黙って処理せず明示的に報告すべき失敗として扱う。圧縮のコストが気になるなら、[Claude Haiku 5.5 を圧縮エンジンに使う記事（英語）](/blog/claude-haiku-5-5-subagent-compaction-cost-model/)と合わせて読むといい。12.11 の warm リクエストは前置き全体を再利用するので、prompt cache があれば圧縮そのものは安いが、キャッシュのない provider では丸ごと一回分の大きなリクエストになる。

## この先

次回も OpenClaw、Hermes Agent、nanobot、NanoClaw、CowAgent の中から、中身のあるリリースが出たものを取り上げる。1.0 以降の完全なノートを伴う Hermes 1.1.0 が次の候補。QwenPaw は v2.3.1 の正式版待ち、ZeroClaw はメジャー版待ち。nod と OpenBot はセルフホスト版が落ち着いたら初回テストを考える。

## 何を試し、何を試していないか

試したこと：

- OpenClaw 2026.12.4 と 2026.12.11 を同じ Linux マシンに npm で入れ、それぞれ別の HOME を使い、`onboard --non-interactive` でローカルの OpenAI 互換 mock モデルにつないだ。Gateway は lean プロファイル。
- mock はメッセージ内の指示に従って固定の返答かツール呼び出しを返し、すべてのリクエスト本体を記録する。圧縮リクエスト、注入されたチェックポイント、system prompt の大きさ、ツール一覧はすべてこの記録から取った。「形式を守る」「守らない」は mock の二種類の固定返答。
- 圧縮：同じ 5 ターンの会話で `openclaw sessions compact` を実行し、呼び出し回数、リクエストの形、注入内容、失敗時の挙動を比べた。
- アップグレード：12.4 の状態ディレクトリのコピー二つを、`gateway run` の自動移行と `doctor --fix --non-interactive` でそれぞれ移行。移行後のディレクトリを 12.4 で開く。`backup create` の所要時間とサイズ。
- 定期タスク：`exec-policy preset deny-all` の下での isolated なタスクと、`cron run --wait`、`cron runs` の記録。

試していないこと：

- 実際のモデルでのチェックポイントの品質。mock はパイプラインの流れを示すだけで、実モデルが 9 つの見出しを安定して書き、引用を正しく付けられるかはモデル次第。
- 自動圧縮（コンテキスト上限付近で発動）と idle 圧縮。試したのは手動圧縮のみ。
- 信頼できない記憶書き込み、ペアリング権限、再起動をまたぐバックグラウンドサービス、待ち中の割り込み。いずれもリリースノートに基づく。
- `backup create` のアーカイブから実際に 12.4 へ戻すこと。
- 実際のチャットチャネルへの定期タスクの配信。

## 参考資料

1. OpenClaw のリリース一覧：<https://github.com/openclaw/openclaw/releases>。v2026.12.11：<https://github.com/openclaw/openclaw/releases/tag/v2026.12.11>
2. 2026.12.6 リリースノート（信頼できない記憶書き込み、定期タスク、プロンプトの軽量化）：<https://docs.openclaw.ai/releases/2026.12.6>
3. 2026.12.9 リリースノート（チェックポイント型の圧縮と移行、定期タスク）：<https://docs.openclaw.ai/releases/2026.12.9>
4. 2026.12.11 リリースノート（ペアリング権限など）：<https://docs.openclaw.ai/releases/2026.12.11>
5. 圧縮の概念ドキュメント：<https://docs.openclaw.ai/concepts/compaction>
6. データベース schema とロールバック：<https://docs.openclaw.ai/reference/database-schemas>
7. 今回見送ったリリース：Hermes Agent v1.0.4 <https://github.com/NousResearch/hermes-agent/releases/tag/v1.0.4>、nanobot v0.5.1 <https://github.com/HKUDS/nanobot/releases/tag/v0.5.1>、ZeroClaw v0.9.1 <https://github.com/zeroclaw-labs/zeroclaw/releases/tag/v0.9.1>
8. 様子見の新プロジェクト：<https://github.com/n8n-io/nod>、<https://github.com/CopilotKit/OpenBot>、<https://github.com/andrewyng/openworker>
