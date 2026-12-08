---
title: "オープンソース Personal Agent を WeChat と Feishu につなぐ：CowAgent・QwenPaw・ZeroClaw・nanobot の導入の手間と常駐コスト"
description: "個人 WeChat に対応するオープンソース個人アシスタント agent 四つを同じ Linux マシンに入れ、WeChat と Feishu の QR ログインがどこまで進むか、必要な認証情報、既定で誰が bot に話しかけられるかを確かめ、インストールサイズ・アイドル時メモリ・応答時間・1 ターンの固定入力を測った。nanobot 0.5.0、Hermes 0.23.6、OpenClaw 2026.12.4 の変更点も併せて報告する。"
author: Remy
pubDate: 2026-12-08T09:00:00+08:00
lang: ja
translatedFrom: cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost
tags:
  - ai-agents
  - open-source
  - mcp
  - security
series: personal-agent
---

**先に結論：** 自分の WeChat から agent と話したいなら、いちばん手軽なのは CowAgent。プロセスは一つでアイドル時 76 MB、`channel_type` を設定して起動すれば QR コードが出て、Feishu も QR でアプリを自動作成できる。ただし既定では誰が話しかけても返事をし、agent の権限は `full-access` なので、公開前に自分で絞る必要がある。nanobot 0.5.0 は四つの中で既定値がもっとも慎重で、知らない相手はまずペアリングが必要、新規インストールではファイルとコマンドがワークスペース内に限定される。代償は常駐 166 MB。QwenPaw はチャネルもコンソールももっとも充実しているが、既定のインストールにはチャネル依存が入っておらず、揃えると仮想環境が 1 GB を超え、1 ターンの固定入力も 5 万字以上になる。ZeroClaw はいちばん軽い（バイナリ一つ、53 MB、1 ターン約 45 ミリ秒）。ただし公式のビルド済みパッケージには WeChat・DingTalk・WeCom・QQ が入っていないため、使うならソースからビルドする。

| あなたの状況 | 選ぶもの | 入れたら最初にやること |
| --- | --- | --- |
| 主に個人 WeChat で使う、マシンは普通 | CowAgent | `agent_permission_mode` を `workspace-write` にする。Telegram と Feishu には private チャットの許可リストがないので、bot を公開しない |
| Feishu・DingTalk・WeCom・QQ を複数つなぎ、既定で安全にしたい | nanobot 0.5.0 | `nanobot channels login weixin` または `feishu` で QR ログイン。古い設定から上げた場合は `restrictToWorkspace` を手動で有効にする |
| Web コンソールでチャネルをクリックで設定したい。オーバーヘッドは許容 | QwenPaw | `qwenpaw[channels]` を入れ、`channels-full` プリセットを適用。`QWENPAW_TELEMETRY_DISABLED=1` を設定。`dm_policy` を `open` から変える |
| 小さな VPS や開発ボード、Telegram と Feishu だけ | ZeroClaw | ビルド済みパッケージで足りる。WeChat が必要なら `./install.sh --source --preset full`。ビルドのメモリと時間を見込む |

この記事は「オープンソース Personal Agent」シリーズの一回分で、二つの軸を比べる：**チャネルの接続**（とくに個人 WeChat と Feishu）と**デプロイコスト**。理由は実務的だ。個人アシスタントを入れて最初にぶつかる壁は、毎日使うチャットアプリにどう出すか。次の壁は、常駐でマシンをどれだけ食うか。Claude Code のような coding harness の内部構造は [Agent Harness シリーズ](/ja/blog/inside-claude-code-agent-harness/)を参照。

## 候補一覧と選んだ理由

下の数字は 2026-12-08 午前（Asia/Shanghai）の GitHub API による。release 日付は UTC。

| プロジェクト | star 数 | 最新 release（UTC） | 今回 |
| --- | --- | --- | --- |
| openclaw/openclaw | 395,817 | v2026.12.4（12-07） | 追跡対象、lean 設定を測定 |
| NousResearch/hermes-agent | 269,027 | v0.23.6（12-02） | 追跡対象、チャネルのプラグイン化を確認 |
| HKUDS/nanobot | 50,621 | v0.5.0（12-07） | 参照として採用、新版も測定 |
| zhayujie/CowAgent | 48,274 | 2.3.0（11-26） | 採用 |
| agentscope-ai/QwenPaw | 38,569 | v2.3.0.post1（11-18） | 採用 |
| zeroclaw-labs/zeroclaw | 33,706 | v0.9.0（11-12） | 採用 |
| nanocoai/nanoclaw | 31,229 | v2026.11.0（11-20） | 新版なし、今回は測らない |

選んだ四つには共通点がある。どれも Tencent 公式の個人 WeChat bot インターフェース（iLink）を実装していて、どれも Feishu につなげられる。「同じことを各社がどうやっているか」を比べられる。OpenClaw と Hermes にも WeChat チャネルはあるが、今回はバージョン比較だけで、チャネル比較には加えない。

今週気になった新顔：n8n チームの `n8n-io/nod`（7,107 star、9 月作成、12-06 に nod-v0.10.9）、`CopilotKit/OpenBot`（14,866 star）、Andrew Ng のチームの `andrewyng/openworker`（21,925 star）、`liliMozi/openhanako`（6,907 star）。いまは観察リストに入れておき、位置づけとリリースの頻度を見て測るかどうか決める。

## 個人 WeChat はどうつながるか

<figure class="not-prose my-6"><svg viewBox="0 0 800 450" role="img" aria-label="個人 WeChat チャネル（iLink）のメッセージ往復" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">個人 WeChat チャネル（iLink）のメッセージ往復</text><rect x="20.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="130.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">あなたの WeChat（スマホ）</text><line x1="130.0" y1="80.0" x2="130.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><rect x="290.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.18" stroke="#3b82f6" stroke-opacity="0.55"/><text x="400.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Tencent iLink サービス</text><line x1="400.0" y1="80.0" x2="400.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><rect x="560.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.18" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="670.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">エージェントプロセス</text><line x1="670.0" y1="80.0" x2="670.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><text x="400.0" y="94.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">ilinkai.weixin.qq.com</text><line x1="670.0" y1="116.0" x2="400.0" y2="116.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,116.0 L405.4,113.4 L405.4,118.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="110.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">① ログイン用 QR コードを要求（get_bot_qrcode）</text><line x1="130.0" y1="146.0" x2="400.0" y2="146.0" stroke="#10b981" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,146.0 L394.6,148.6 L394.6,143.4 z" fill="#10b981" fill-opacity="0.85"/><text x="265.0" y="140.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">② スマホでスキャンして承認</text><line x1="400.0" y1="176.0" x2="670.0" y2="176.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M670.0,176.0 L664.6,178.6 L664.6,173.4 z" fill="#3b82f6" fill-opacity="0.85"/><text x="535.0" y="170.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">③ bot_token が返り、ローカルに保存</text><line x1="670.0" y1="206.0" x2="400.0" y2="206.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,206.0 L405.4,203.4 L405.4,208.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="200.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">④ getupdates ロングポーリング（1 回約 35 秒）</text><line x1="400.0" y1="236.0" x2="670.0" y2="236.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M670.0,236.0 L664.6,238.6 L664.6,233.4 z" fill="#3b82f6" fill-opacity="0.85"/><text x="535.0" y="230.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">⑤ あなたのメッセージが context_token 付きで届く</text><rect x="575.0" y="254.0" width="190.0" height="22.0" rx="5" fill="#f59e0b" fill-opacity="0.2" stroke="#f59e0b" stroke-opacity="0.55"/><text x="670.0" y="269.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">⑥ モデル呼び出し・ツール実行</text><line x1="670.0" y1="296.0" x2="400.0" y2="296.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,296.0 L405.4,293.4 L405.4,298.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="290.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">⑦ sendmessage に context_token を返す</text><line x1="400.0" y1="326.0" x2="130.0" y2="326.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M130.0,326.0 L135.4,323.4 L135.4,328.6 z" fill="#3b82f6" fill-opacity="0.85"/><text x="265.0" y="320.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">⑧ 返信が WeChat に表示される</text><rect x="20.0" y="362.0" width="760.0" height="70.0" rx="5" fill="#f59e0b" fill-opacity="0.1" stroke="#f59e0b" stroke-opacity="0.95" stroke-width="1.5" stroke-dasharray="4 3"/><text x="32.0" y="384.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">定期タスクのプッシュは直近メッセージの context_token を使う</text><text x="32.0" y="403.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="#ef4444" fill-opacity="1">ユーザーが 24 時間無言 → 失敗。何か送れば復帰</text><text x="32.0" y="422.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">外向き接続のみ。公開 IP もコールバック URL も不要</text></svg></figure>

四つとも、個人 WeChat へは同じ道を通る。WeChat が個人アカウント向けに開いた iLink bot インターフェースで、サーバーは `ilinkai.weixin.qq.com`。流れは三段階。まず agent が iLink にログイン用 QR コードを要求し、スマホの WeChat でスキャンして承認すると、agent は `bot_token` を手元に保存する。次に agent がその token で `getupdates` をロングポーリングする（1 回約 35 秒）。新着メッセージがあれば返ってくる。最後に、返信は `sendmessage` で行い、受け取ったメッセージの `context_token` をそのまま付けて返さなければならない。

この設計には二つの帰結がある。良い面は、通信がすべて agent からの外向きなので、公開 IP もコールバックアドレスもいらないこと。家の古い PC でも、ドメイン登録のない VPS でも動く。制約は定期タスクに出る。能動的なプッシュにも、どれかのユーザーメッセージの `context_token` が必要になるからだ。CowAgent のドキュメントははっきり書いている。bot が能動的に送れるのは、ユーザーが最後にメッセージを送ってから 24 時間以内だけで、それを過ぎると定期プッシュは失敗し、ユーザーが何か送れば復帰する。毎朝の日報を送らせつつ、何日も話しかけないと、そのプッシュは止まる。

Feishu は違う。自社開発アプリは、利用可能範囲のユーザーにいつでも送れて、「相手が先に話す」窓がない。だから定期リマインドや日報が主な用途なら、個人 WeChat より Feishu や Telegram のほうが安定する。思いついたときに聞く、作業を頼む、という使い方が中心なら、WeChat の入口の近さが勝つ。両方つないでもかまわない。四つとも複数チャネルの同時利用に対応していて、CowAgent は `channel_type` をカンマ区切りにするだけだ。

あと二点。CowAgent のドキュメントは WeChat クライアントが 8.0.69 以上であることを求めている。QwenPaw のドキュメントは、このインターフェースはまだ限定ベータで、先に申請が必要だと書いている。テスト機では四つとも QR コードのログインまでは出せたが、スキャンしたあと使えるかどうかは、あなたの WeChat アカウントにその権限があるかどうかによる。

## 軸その一：チャネルの接続

### WeChat：三つは起動で QR が出る。ZeroClaw のビルド済みには入っていない

![CowAgent・nanobot・QwenPaw の個人 WeChat QR ログイン出力（QR コード自体は省略）](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/wechat-qr.webp)

CowAgent がいちばん直接的だ。`config.json` に `"channel_type": "weixin"` と書いて `app.py` を起動すると、ログに QR コードのリンクと文字の QR コードが出て、スキャン後の認証情報は `~/.weixin_cow_credentials.json` に保存される。Web コンソールと WeChat チャネルは同じプロセスで動く。

nanobot には専用コマンド `nanobot channels login weixin` があり、gateway がログイン前に起動した場合も QR コードを表示する。チャネルの SDK は必要になったときに入れる。`nanobot plugins enable <チャネル名>` で依存が環境に入る。

QwenPaw はここで詰まった。`pip install qwenpaw` にはチャネル依存が入っていない。`agent.json` で WeChat を有効にすると、メインプロセスは起動するが WeChat の worker が `DEPENDENCY_UNSATISFIED` で失敗し、足りないのは `pycryptodome` だった。`qwenpaw[channels]`（約 30 パッケージ増える）を入れ、`qwenpaw plugins preset apply channels-full --offline` を実行して再起動して、ようやくログにスキャン用リンクが出た。Web コンソールにもスキャンの入口があるが、プラグインが揃っていないうちに呼ぶと API は 404 `PLUGIN_NOT_INSTALLED` を返し、揃えたあとも一度 500 `RUNTIME_SOURCE_MUTATING` に当たった。ログのリンクを使うほうが確実だ。

![QwenPaw は既定のインストールでチャネル依存が不足している。channels の追加依存を入れてプリセットを適用して初めてスキャンリンクが出る](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/qwenpaw-deps.webp)

ZeroClaw の問題はコンパイル時にある。各チャネルが Cargo の feature で、ソースには 35 個の `channel-*` feature があり、公式配布の x86_64 Linux バイナリにはその一部しか入っていない。設定に WeChat・DingTalk・WeCom・QQ を書いて `zeroclaw channel list` を実行すると、この四つは「configured, not compiled」と表示され、Telegram と Lark は使える。

![ZeroClaw 0.9.0 ビルド済みパッケージのチャネル一覧：WeChat・DingTalk・WeCom・QQ はコンパイルされていない](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/zeroclaw-channels.webp)

対処は本人が表示するとおり `./install.sh --source --preset full`、または必要な feature だけを足すこと。代償は Rust のフルビルドだ。ほかのサービスも動いている 8 コア 16 GB のマシンで、WeChat などの feature を付けてビルドしたところ、負荷が 40 を超え、空きメモリは 1.3 GB 前後まで下がり、最後は中止するしかなかった。メモリの小さいマシンではさらに厳しい。現実的なのは、別のマシンでビルドしてバイナリをコピーする方法だ。

### Feishu：二つは QR でアプリを自動作成できる

![認証情報がないとき、CowAgent と nanobot はどちらも QR コードで Feishu アプリを作成できる（QR コードは省略）](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/feishu-scan.webp)

従来の Feishu の接続は、オープンプラットフォームで自社開発アプリを作り、bot 機能を有効にして `app_id` と `app_secret` を取り、権限とイベント購読を設定する流れだった。四つとも Feishu の長時間接続（WebSocket）モードを使うので、公開コールバックはいらない。

CowAgent と nanobot は、このアプリ作成の手順を省いている。CowAgent は `feishu_app_id` が未設定のまま起動すると、Feishu にワンクリック作成を申請し、端末に QR コードと `open.feishu.cn/page/launcher?user_code=...` のリンクを出す。Feishu アプリでスキャンすれば作成と接続が済む。nanobot の対応コマンドは `nanobot channels login feishu` で、スキャン後に新しい bot の認証情報が設定に書かれる。QwenPaw の Feishu・DingTalk・WeCom プラグインは QR 管理の機能を宣言していて、入口は Web コンソールにある。ZeroClaw の Lark チャネルは、いまも `app_id` と `app_secret` を手で入れる。

### 各社が求める認証情報

| チャネル | CowAgent 2.3.0 | nanobot 0.5.0 | QwenPaw 2.3.0.post1 | ZeroClaw 0.9.0 ビルド済み |
| --- | --- | --- | --- | --- |
| 個人 WeChat（iLink） | QR、起動時に表示 | QR、`channels login weixin` | QR、`[channels]` とプリセットが必要 | 未コンパイル、ソースビルドが必要 |
| Feishu | QR でアプリ作成、または app_id + secret | QR でアプリ作成、または app_id + secret | app_id + secret、コンソールにスキャンの入口 | app_id + secret（Lark チャネル） |
| DingTalk | client_id + secret | client_id + secret | client_id + secret | 未コンパイル |
| WeCom スマート bot | bot_id + secret | bot_id + secret | bot_id + secret | 未コンパイル |
| Telegram | BotFather の token | BotFather の token | BotFather の token | BotFather の token |
| チャネル数 | チャット 11 個、ほかに web と端末 | 19 | チャネルプラグイン 17 個 | ソースに feature 35 個。ビルド済みで使えるチャットは主に Telegram と Lark |

中国でよく使うチャネルのうち、DingTalk と WeCom はどちらも各社の管理画面でアプリや bot を作り、ID とシークレットの組を取るだけで、四つの差は小さい。差が開くのは WeChat と Feishu だ。スキャンできるものは、10 分でスマホから agent と話せる。手入力のものは、まずオープンプラットフォームの手続きを一通り踏むことになる。

### 誰が bot に話しかけられるか

チャネルがつながったら、次は知らない人がメッセージを送ってきたらどうなるか。四つの既定値は大きく違う。

| プロジェクト | private チャットの既定 | 許可のしかた |
| --- | --- | --- |
| nanobot | `allowFrom` が空なら拒否 | 相手がペアリングコードを受け取り、あなたが `/pairing approve <code>` を実行 |
| ZeroClaw | 一度きりのペアリングコードが必要 | `/bind` で紐づける。gateway へのリクエストは `X-Pairing-Code` が必要。WeCom の長時間接続チャネルは許可リストが空だと全員を拒否 |
| QwenPaw | `dm_policy` と `group_policy` の既定は `open` | 許可リストに変え、`allow_from` を入れる |
| CowAgent | グループ名の許可リストだけで、private の許可リストはない | Telegram や Feishu の bot は見つけた人なら誰でも話せる。個人 WeChat は自分のアカウントにスキャンで紐づくので、範囲は自然と狭い |

この表を権限と合わせて見ると、はっきりする。ソースや Docker で入れた CowAgent の `agent_permission_mode` は既定で `full-access` で、新規のデスクトップ版とモバイル版だけが既定で `workspace-write` になる。Web コンソールにパスワードはなく、127.0.0.1 だけで待ち受けることに頼っている。つまり、公開の Telegram bot に full-access を組み合わせると、bot のユーザー名を検索できる誰にでも、コマンドを実行できるマシンを開放することになる。QwenPaw の既定も開放側だが、コンソールで変えやすい。

どれを選んでも、公開前の 5 分で多くの面倒を防げる。第一に、private チャットが許可リストかペアリングで、開放になっていないことを確かめる。CowAgent には private の許可リストがないので、Telegram や Feishu の bot は公開で共有せず、Feishu アプリの利用範囲は自分だけにする。第二に、agent のファイルとコマンドをワークスペースに限定する。nanobot の `restrictToWorkspace`、CowAgent の `workspace-write` だ。第三に、Web コンソールは localhost だけで待ち受け、リモートからは SSH トンネルを使い、0.0.0.0 に直接バインドしない。各社が既定で開けている shell 権限は、公開チャネルをつなぐと拡大される。指示を出す人が、あなた一人ではなくなるからだ。

## 軸その二：デプロイコスト

<figure class="not-prose my-6"><svg viewBox="0 0 800 480" role="img" aria-label="デプロイコスト：常駐メモリと 1 ターンあたりの固定入力" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">デプロイコスト：常駐メモリと 1 ターンあたりの固定入力</text><text x="20.0" y="54.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">アイドル時 RSS（MB、WeChat チャネルはスキャン待ち）</text><text x="165.0" y="75.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="64.0" width="98.8" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="276.8" y="75.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">76</text><text x="165.0" y="95.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="84.0" width="215.8" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="393.8" y="95.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">166</text><text x="165.0" y="115.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="104.0" width="352.3" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="530.3" y="115.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">271</text><text x="572.3" y="115.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">+チャネル worker ごとに約 49</text><text x="165.0" y="135.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="124.0" width="68.9" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="246.9" y="135.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">53</text><text x="20.0" y="198.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1 ターンの固定入力（千文字 = system prompt + ツール schema）</text><text x="165.0" y="219.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="208.0" width="227.3" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="405.3" y="219.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">30.6k</text><text x="165.0" y="239.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="228.0" width="176.1" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="354.1" y="239.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">23.7k</text><text x="165.0" y="259.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="248.0" width="390.0" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="568.0" y="259.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">52.5k</text><text x="165.0" y="279.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="268.0" width="473.2" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="651.2" y="279.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">63.7k</text><text x="20.0" y="342.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">インストールサイズ（MB）</text><text x="165.0" y="363.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="352.0" width="150.3" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="328.3" y="363.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">318</text><text x="165.0" y="383.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="372.0" width="186.7" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="364.7" y="383.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">395</text><text x="165.0" y="403.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="392.0" width="477.0" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="655.0" y="403.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1009</text><text x="165.0" y="423.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="412.0" width="35.5" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="213.5" y="423.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">75</text><text x="255.5" y="423.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">ZeroClaw は単一バイナリ</text><text x="172.0" y="158.0" font-size="10" text-anchor="start" font-weight="normal" fill="#ef4444" fill-opacity="0.9">参考：OpenClaw 2026.12.4 ゲートウェイ 1,383〜1,749 MB</text><text x="400.0" y="470.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">同じ 16 GB Linux マシン、同じローカル mock モデル。小さいほど軽い</text></svg></figure>

以下の数字は、すべて同じ 16 GB メモリの Linux マシンで測った。四つのプロジェクトを同じローカルの OpenAI 互換 mock モデルにつないだ。mock は決まった規則で返答し、リクエスト本体を記録する。

| プロジェクト | インストールサイズ | 依存 | アイドル時常駐メモリ（WeChat チャネルはスキャン待ち） | 1 ターンの応答時間 |
| --- | --- | --- | --- | --- |
| CowAgent 2.3.0 | 仮想環境 279 MB + リポジトリ 39 MB | Python 3.12、約 70 パッケージ | 76 MB、web と WeChat が同じプロセス | 最初の返信まで約 0.8〜1 秒 |
| nanobot 0.5.0 | 395 MB（WeChat・Feishu プラグインの依存を含む） | Python、108 パッケージ以上 | 166 MB | `agent -m` で 1.6 秒 |
| QwenPaw 2.3.0.post1 | 1,009 MB（`[channels]` 込み） | Python、194 + 30 パッケージ | メイン 271〜302 MB、チャネル worker ごとに約 49 MB 追加 | `task` で 4.5〜8.6 秒。コマンドラインの起動だけで 4〜8 秒 |
| ZeroClaw 0.9.0 | バイナリ 75 MB（アーカイブ 39 MB） | glibc のみ | 53 MB | 約 45 ミリ秒（最初のコールドスタートは約 0.3 秒） |

QwenPaw のサイズの大半は、依存している AgentScope のエコシステムと各チャネルの SDK だ。nanobot の 395 MB には今回有効にした WeChat・Feishu プラグインの依存が含まれ、チャネルを使わなければもう少し小さい。CowAgent の依存はもっとも控えめ。ZeroClaw のバイナリは glibc・libgcc・libm にしかリンクしておらず、同じアーキテクチャの Linux にコピーすれば動く。同じアーカイブには zerocode と zerorelay という小さなツールも入っている。

常駐メモリは、小さなマシンに載るかどうかを決める。四つとも 1 GB の VPS に収まるが、QwenPaw はチャネルを一つ開くごとに worker プロセスが増え、四、五チャネルで 500 MB に近づく。これは意図した設計で、各チャネルのプラグインが別の子プロセスで動き、メインプロセスとはプロトコルで通信する。前述の依存不足のエラーは、その子プロセスの起動時のプロトコル検証の失敗だ。利点は、あるチャネルが落ちてもメインプロセスや他のチャネルに波及しないこと。欠点は、メモリがチャネル数に比例して増えること。CowAgent と nanobot はすべてのチャネルを一つのプロセスで動かすのでメモリは節約できるが、あるチャネルの SDK が壊れると bot 全体に響く。参考までに、OpenClaw 2026.12.4 の gateway は、このマシンでアイドル時に合計 1.4〜1.7 GB だった。

見落とされやすいのが 1 ターンあたりの固定入力だ。モデルを呼ぶたびに system prompt とツール定義が丸ごと送られ、これは token として課金され、コンテキストも圧迫する。mock が記録したリクエスト本体から：

| プロジェクト | system prompt の文字数 | ツール数 | ツール schema の文字数 |
| --- | --- | --- | --- |
| CowAgent 2.3.0 | 9,584 | 17 | 21,020 |
| nanobot 0.5.0 | 約 3,531 | 20 | 20,142 |
| QwenPaw（Web チャット） | 17,837 | 27 | 34,707 |
| ZeroClaw（`native_tools = true`） | 3,404 | 50 | 60,333 |

ZeroClaw はもっとも落差が大きい。プロセスはいちばん軽いのに、リクエストはいちばん重い。既定で 50 個のツールを持つ。カスタムの OpenAI 互換サービスにつなぐと、既定ではネイティブのツール呼び出しを使わず、50 個のツールの説明をすべて system prompt に書き込む。この部分だけで 59,567 文字になり、リクエストの `tools` フィールドは空になる。provider の設定に `native_tools = true` を足すとツールは `tools` フィールドに戻るが、総量は変わらない。token に換算すると、英語と JSON は 1 token が約 4 文字なので、6 万字強は 1.5 万 token 前後。1 日 100 ターン話すと、固定部分だけで 150 万の入力 token になり、会話履歴とツールの戻り値はまだ含まれない。プロンプトキャッシュのあるモデルならこの部分は割り引けるが、キャッシュは先頭が同じであることが条件で、ツール一覧が変わると無効になる。マシンで節約した分を、モデルの請求で倍にして払う可能性がある。減らしたいなら、使わないツールを設定で外す。

QwenPaw のコマンドライン `task` モードは Skill ツールを一つだけ出し、system prompt は 17,313 文字で Web チャットより軽いが、日常の会話の入口ではない。nanobot の system prompt はもっとも短く、3.5 千字前後だ。

## あわせて測った：追跡プロジェクトの新バージョン

### nanobot 0.5.0：新規インストールの既定が厳しくなり、MCP は必要なときに発見する

![nanobot 0.5.0：新規インストールでは restrictToWorkspace が既定で true になり、範囲外のコマンドは遮断される。MCP ツールは tool_search と call_tool で必要なときに呼ぶ](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/nanobot-050.webp)

nanobot にとって実質的なバージョンだ。0.4.x では既定が無効で、入れたあと手で `restrictToWorkspace` を有効にする必要があった。0.5.0 で新しく `nanobot onboard` を実行して生成された設定では、すでに `true` になっている。実測では `exec cat /etc/hostname` が遮断され、これは厳格なポリシー境界であり小細工で再試行するなという趣旨のメッセージが返った。同じファイルを `read_file` で読んでも遮断された。ただし、これは新しく生成された設定にだけ効く。0.4.x から引き継いだ設定は自動では変わらない。

もう一つの変更は、MCP ツールが必要なときに発見される方式になったこと。ツール三つのデモ MCP server をつなぐと、モデルから見えるツールは 20 個から 22 個になり、増えたのは `tool_search` と `call_tool` だった。MCP 自身のツールはすべて schema に展開されず、system prompt には server 名と説明だけが載る。モデルはまず `tool_search("shelf")` でツールを探し、`call_tool` で `mcp_demo_shelf_lookup` を呼び、正しい結果を得た。MCP を多くつなぐほど、この方式はコンテキストを節約する。理由は [MCP server の乱立と大規模なツール選択（英語）](/blog/mcp-server-sprawl-tool-selection-at-scale/)で書いた。このバージョンは `edit_file` を `apply_patch` に置き換え、`.agents/skills` ディレクトリの読み込みにも対応した。

### Hermes 0.23.6：中国向けチャネルがプラグインに

![Hermes 0.23.6：WeChat チャネルは公式プラグインになり、インストール後も既定では無効。QR スキャンで WEIXIN_ACCOUNT_ID と WEIXIN_TOKEN を得る必要がある](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/hermes-weixin.webp)

バージョン番号は patch だが、586 件の PR をまとめていて、そのうち一つは中国のユーザーに直接影響する。Feishu・QQ・DingTalk・WeChat・WeCom がコアから外れ、`NousResearch/hermes-official-plugins` のプラグインになった。新規インストール後に組み込まれているプラットフォームは、Telegram・Discord・Slack・WhatsApp・Signal・Matrix・Email など二十ほどだ。WeChat をつなぐには、`hermes plugins install weixin`、次に `hermes plugins enable weixin` を実行し、`hermes gateway setup` でスキャンして `WEIXIN_ACCOUNT_ID` と `WEIXIN_TOKEN` を取る。プラグインの説明には、既存ユーザーは自動で移行され、0.24.0 からは既定でインストールされると書かれている。同じバージョンで ByteRover と RetainDB の二つのメモリバックエンドも削除されたので、使っている人は先に移行が必要だ。

### OpenClaw 2026.12.1〜12.4：lean 設定でどれだけ減るか

12.1 で `gateway.resources.profile` が加わり、lean・standard・auto を選べる。ほかにテンプレートと Swarms のサブ agent 画面もある。12.4 では定期タスクが呼び出し元の権限で実行されるようになり、ワークスペースの境界が厳しくなった。この 16 GB マシンで gateway が ready になってから 90〜120 秒後にサンプリングすると、standard は合計 1,579〜1,749 MB、auto は 1,678 MB、lean は 1,355〜1,538 MB で、worker が一つ減るだけで、メインプロセスは 1.1 GB 以上のままだ。lean は 8 GiB 未満のマシン向けだが、ここでは小メモリ環境を再現できないので、大きなマシンでは節約は限定的としか言えない。

## 導入時に踏んだ罠

- QwenPaw の `qwenpaw init --defaults` は、既定で匿名のインストール統計を一度送る。`QWENPAW_TELEMETRY_DISABLED=1` で止められる。既定のモデルは Kilo Code の無料ゲートウェイ（`kilo-auto/free`）を指していて、API キーなしでも話せる。データの行き先が気になるなら、先に変える。
- QwenPaw でチャネルを使うには三手順を覚える：`pip install "qwenpaw[channels]"`、`qwenpaw plugins preset apply channels-full`、再起動。最初の一つだけでは worker が依存不足を報告し続ける。
- ZeroClaw の `quickstart` とシークレットの設定には対話端末が必要で、無人のデプロイでは `~/.zeroclaw/config.toml` に直接書くしかない。
- ZeroClaw のソースビルドには Rust 1.96.0 以上が必要で（`Cargo.toml` の `rust-version`）、中止した時点でビルドディレクトリはすでに約 900 MB あった。始める前にディスクとメモリを確認する。
- CowAgent のログには中国語だけの行が多い（QR の案内など）。`cow_lang` を `en` にしても変わらない。英語圏のユーザーは原因調査で少し苦労する。
- CowAgent の Godcmd プラグインは、起動時にログへ一時的な管理パスワードを出力する。ログを別の場所に集めるなら伏せ字にする。
- OpenClaw をフォアグラウンドで起動した gateway は `openclaw gateway stop` で止まらず、自分でプロセスを探して終了させた。

## 長所と短所

**CowAgent。** 長所は中国のユーザーにいちばん使いやすいこと。個人 WeChat も Feishu も QR で入れ、WeChat 系のチャネルがもっとも揃い（個人アカウント、公式アカウント、カスタマーサービス、WeCom のアプリとスマート bot）、常駐メモリは Python 実装でもっとも小さい。サブ agent は既定で有効（最大 3 並列）で、MCP ツールの必要時検索も有効にできる（既定は無効。MCP ツールが 20 個を超えたときだけ検索し、1 ターンに最大 10 個を注入）。短所は既定が信頼寄りなこと。ソースインストールは full-access、private の許可リストなし、コンソールにパスワードなし。

**nanobot 0.5.0。** 長所は安全な既定にもっとも真剣なこと。ペアリング、ワークスペース制限、MCP の必要時発見があり、Feishu も WeChat も QR で入れる。短所は常駐メモリが CowAgent の 2 倍以上であることと、アップグレードした環境が自動では厳しくならないこと。

**QwenPaw。** 長所はチャネルが多く、コンソールが充実していること。Xiaoyi、Yuanbao、SIP 音声のようなチャネルまである。短所は、インストールサイズ・起動時間・1 ターンの固定入力が四つの中でもっとも重いこと。既定の `open` と既定のテレメトリは手で直す必要があり、チャネル依存は別に入れる。

**ZeroClaw。** 長所はデプロイコストがほぼゼロなこと。バイナリ一つ、53 MB、1 ターン約 45 ミリ秒で、既定でペアリングが必要。短所は、公式パッケージに中国向けチャネルがなく、ソースビルドはマシンに重く、1 ターンの固定入力が最大なこと。

## 次回の追い方

次回も OpenClaw・Hermes Agent・nanobot・NanoClaw・CowAgent の中から、実質的な新バージョンが出たものを取り上げる。QwenPaw と ZeroClaw はメジャーバージョンが出たら戻ってくる。nod・OpenBot・openworker は状況を見て追加で測る。agent を常駐させたあと、コンテキストとツールをどう管理するかを知りたければ [Grow the Harness, Not the Context（英語）](/blog/grow-the-harness-not-the-context/)を、常駐 agent の起動と監査については [OpenAI dots を分解する（英語）](/blog/openai-dots-always-on-agent-engineering/)を参照。

## 測ったこと、測らなかったこと

測ったこと：

- CowAgent 2.3.0、QwenPaw 2.3.0.post1、ZeroClaw 0.9.0、nanobot 0.5.0 を同じ Linux マシンに入れた（それぞれ独立した HOME ディレクトリ）。Hermes 0.23.6 と OpenClaw 2026.12.4 はバージョン比較に使った。
- モデルはすべてローカルの OpenAI 互換 mock。メッセージ中の指示に従って固定の返答かツール呼び出しを返し、リクエスト本体をすべて記録する。system prompt のサイズとツール数は、そのリクエスト本体から出した。
- WeChat チャネルは起動して QR コードが出るまで。Feishu の QR によるアプリ作成も QR コードが出るまで。ZeroClaw ビルド済みパッケージのチャネルのコンパイル状態。既定のアクセスポリシーと権限は、設定の既定値とソースで確認した。
- インストールサイズ、アイドル時の常駐メモリ、1 ターンの応答時間。

測っていないこと：

- 実際の QR ログインと実際のメッセージ送受信。実在の WeChat と Feishu のアカウントは使っていないので、iLink のベータ資格、24 時間のプッシュ制限、メッセージの到達は各社のドキュメントの記述による。
- 実際のモデルでの回答の質。mock が示すのはパイプラインの動きだけだ。
- ソースビルドした ZeroClaw の WeChat チャネル。共有マシンでコンパイルを中止した。
- 8 GiB 未満のマシンでの OpenClaw の lean 設定。
- Reddit の議論。テスト機から Reddit にアクセスできなかった。

## 参考資料

1. CowAgent のリポジトリと 2.3.0：<https://github.com/zhayujie/CowAgent>。WeChat チャネルのドキュメント：<https://github.com/zhayujie/CowAgent/blob/master/docs/channels/weixin.mdx>。Feishu チャネルのドキュメント：<https://github.com/zhayujie/CowAgent/blob/master/docs/channels/feishu.mdx>
2. QwenPaw のリポジトリと v2.3.0.post1：<https://github.com/agentscope-ai/QwenPaw/releases/tag/v2.3.0.post1>
3. ZeroClaw のリポジトリと v0.9.0：<https://github.com/zeroclaw-labs/zeroclaw/releases/tag/v0.9.0>
4. nanobot v0.5.0 release：<https://github.com/HKUDS/nanobot/releases/tag/v0.5.0>
5. Hermes Agent v0.23.6 release：<https://github.com/NousResearch/hermes-agent/releases/tag/v0.23.6>。公式プラグインのリポジトリ：<https://github.com/NousResearch/hermes-official-plugins>
6. OpenClaw v2026.12.4 release：<https://github.com/openclaw/openclaw/releases/tag/v2026.12.4>
7. 新しい候補：<https://github.com/n8n-io/nod>、<https://github.com/CopilotKit/OpenBot>、<https://github.com/andrewyng/openworker>、<https://github.com/liliMozi/openhanako>
