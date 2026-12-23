---
title: "Qwen Code 0.31.0 実測：AUTO モードのワークスペース外読み取りを遮断、SSE ウォッチドッグと全文検索の境界"
description: "Qwen Code 0.31.0 は AUTO 承認モードにワークスペース外読み取りゲートを追加しました（#21673）。read_file・glob・grep_search・list_directory・zoom_image がワークスペース外（../ 遡りや外部向け symlink を含む）を読むと、対話端末では「常に許可」を隠した手動確認になり、非対話 -p では即時拒否されます。本稿では 0.30.9 と 0.31.0 で 11 通りのパス／ツール／モード比較を実測し、@qwen-code/sdk の 45 秒 SSE ウォッチドッグと Last-Event-ID 再開（#21606）、全文セッション検索（#21418）、実験的 MCP Events（#21630）、仮想スレッド（#21534）、MySQL 対応（#21277）の実装境界を整理します。"
author: Remy
pubDate: 2026-12-23T09:30:00+08:00
lang: ja
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - qwen-code
  - security
series: agent-harness
---

**結論から言うと：** Qwen Code 0.31.0（2026-12-22 リリース）で最も注目すべき変更は、`--approval-mode auto` に潜んでいた権限の逆転を塞いだ点です。[1] 0.30.9 では `default` モードならワークスペース外のファイル読み取りに手動確認が入り（`-p` 非対話では拒否）、ところが `auto` モードへ切り替えると `read_file`・`glob`・`grep_search`・`list_directory` が `/tmp` や兄弟ディレクトリ、`../` 経由のパス、さらにはワークスペース内から外部を指す symlink まで分類器すら通さず無言で読み込めてしまいました。0.31.0 の PR #21673 は `evaluateAutoMode` の先頭で `isPathWithinWorkspace`（`realpathSync` で symlink を解決）を判定し、範囲外の読み取りは対話端末で「常に許可」を隠した手動確認へ戻し、非対話 `-p` では分類器を呼ばず即座に拒否します。[2] 自動化スクリプトで外部ディレクトリを読む必要があるなら `yolo` へ落とさず `--include-directories`（または `--add-dir`）を明示してください。

| 状況 | やること |
| --- | --- |
| CI や定期ジョブで `qwen -p --approval-mode auto` を回し、兄弟リポジトリや `/tmp` の共通ファイルを読んでいる | 0.31.0 へ上げるとワークスペース外読み取りが拒否される。必要な外部フォルダだけを `--include-directories <dir>`（または `--add-dir`）で明示的に許可する |
| 開発機の対話端末で `auto` モードを常用しており、プロンプトインジェクションによる `~/.ssh` などの読み出しが気になる | すぐ 0.31.0 へ更新する。外部読み取りは毎回手動確認（「常に許可」なし）になる。ただし `run_shell_command` はこの読み取りゲートではなく分類器経路を通る点に注意 |
| `@qwen-code/sdk` や Web Shell の長時間セッションで、Wi-Fi 切替やスリープ後に SSE ストリームが無音で固まる | 0.31.0 と `@qwen-code/sdk@0.1.60` へ更新する。デフォルト 45 秒の読み取り無通信ウォッチドッグが `DaemonSseIdleTimeoutError` を投げ、`Last-Event-ID` で差分再開する（心拍のみでは誤検知しない） |
| リリースノートの「全文セッション検索」を目当てに `qwen sessions search` を探している | CLI にサブコマンドは追加されておらず、単体 `qwen serve` でも 404 になる。`POST /api/agent/web-shell/v1/sessions/search` は Managed Agent Java サーバー専用 |
| 実験的機能 MCP Events で外部サーバーからのイベント通知を試したい | 対話 TUI 限定かつデフォルト無効。`~/.qwen/settings.json` に `{"experimental":{"mcpEvents":true}}` を設定する（`-p`・YOLO・plan モードでは利用不可） |

## AUTO モードのワークスペース外読み取りゲート（#21673）

実測表を見る前に、なぜ 0.30.9 の挙動が「権限の逆転」だったのかを押さえておきます。

Qwen Code の承認モードは `plan`・`default`・`auto-edit`・`auto`・`yolo` の 5 段階です。多くの利用者は `auto` を「`default` の人間確認を LLM 安全分類器で肩代わりするモード」と捉えます。しかし 0.30.9 の `evaluateAutoMode` はワークスペース外への**書き込み**（`external_write`）だけを強制フォールバック対象にしており、読み取りツールには同等の検査がありませんでした。その結果、読み取り系ツールは読み取り専用の高速パスを通ってしまい、`default` モードでは確認を求めて止まる外部ファイルの読み取りが、`auto` モードでは分類器にすら掛からず無言で通っていたのです。

実害は分かりやすく、リポジトリ内のコメントや依存ドキュメントに仕込まれた間接プロンプトインジェクションが `~/.aws/credentials` や兄弟ディレクトリの設定ファイルを `read_file` で読ませようとしたとき、`default` なら確認ダイアログで気付けるのに `auto` では警告ゼロでコンテキストに吸い込まれます。

[PR #21673](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21673) は 5 ファイルを変更し、中核は `packages/core/src/permissions/autoMode.ts` です。[2] `read_file`・`zoom_image`・`grep_search`・`glob`・`list_directory` の 5 ツールを `EXTERNAL_READ_TOOL_NAMES` にまとめ、`evaluateAutoMode` の冒頭（`external_write` の直後、高速パスと分類器より前）で `config.getWorkspaceContext().isPathWithinWorkspace(readFilePath)` を評価します。範囲外なら即座に `{ via: 'fallback', reason: 'external_read' }` を返し、`Reads outside the workspace require manual approval in AUTO mode.` を表示します。

<svg viewBox="0 0 880 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Qwen Code 0.31.0 AUTO モードのワークスペース外読み取り判定フロー" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="330" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">Qwen Code 0.31.0：evaluateAutoMode ワークスペース外読み取り判定（PR #21673）</text>
  <rect x="24" y="60" width="180" height="66" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="114" y="86" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">読み取りツール呼び出し</text>
  <text x="114" y="108" fill="#94a3b8" font-size="11" text-anchor="middle">read_file / glob / grep / ls / zoom</text>
  <line x1="204" y1="93" x2="244" y2="93" stroke="#64748b" stroke-width="2"/>
  <polygon points="244,88 254,93 244,98" fill="#64748b"/>
  <rect x="254" y="54" width="236" height="78" rx="8" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="372" y="80" fill="#f3e8ff" font-size="13" font-weight="600" text-anchor="middle">isPathWithinWorkspace(path)</text>
  <text x="372" y="100" fill="#cbd5e1" font-size="11" text-anchor="middle">realpathSync で symlink と .. を解決</text>
  <text x="372" y="118" fill="#94a3b8" font-size="11" text-anchor="middle">ルート + --include-directories を照合</text>
  <line x1="490" y1="78" x2="554" y2="78" stroke="#22c55e" stroke-width="2"/>
  <polygon points="554,73 564,78 554,83" fill="#22c55e"/>
  <text x="522" y="70" fill="#4ade80" font-size="11" font-weight="600" text-anchor="middle">範囲内</text>
  <rect x="564" y="50" width="292" height="56" rx="8" fill="#14532d" stroke="#22c55e" stroke-width="1.5"/>
  <text x="710" y="75" fill="#dcfce7" font-size="13" font-weight="600" text-anchor="middle">読み取り高速パスで即時許可</text>
  <text x="710" y="95" fill="#86efac" font-size="11" text-anchor="middle">確認なし・分類器呼び出しなし（cls = 0）</text>
  <line x1="372" y1="132" x2="372" y2="176" stroke="#f59e0b" stroke-width="2"/>
  <polygon points="367,176 372,186 377,176" fill="#f59e0b"/>
  <text x="424" y="162" fill="#fbbf24" font-size="11" font-weight="600">範囲外 → fallback (external_read)</text>
  <rect x="254" y="186" width="236" height="54" rx="8" fill="#451a03" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="372" y="209" fill="#fef3c7" font-size="13" font-weight="600" text-anchor="middle">分類器をスキップし手動ゲートへ</text>
  <text x="372" y="229" fill="#fde68a" font-size="11" text-anchor="middle">対話端末か非対話かで分岐</text>
  <line x1="490" y1="202" x2="554" y2="170" stroke="#38bdf8" stroke-width="2"/>
  <polygon points="550,166 562,166 555,175" fill="#38bdf8"/>
  <rect x="564" y="138" width="292" height="68" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="710" y="162" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">対話 PTY（qwen / qwen -i）</text>
  <text x="710" y="181" fill="#fde047" font-size="11" text-anchor="middle">警告を表示し「常に許可」を非表示</text>
  <text x="710" y="198" fill="#94a3b8" font-size="11" text-anchor="middle">1. Yes, allow once / 2. No のみ</text>
  <line x1="490" y1="224" x2="554" y2="262" stroke="#ef4444" stroke-width="2"/>
  <polygon points="555,256 562,266 550,265" fill="#ef4444"/>
  <rect x="564" y="228" width="292" height="72" rx="8" fill="#450a0a" stroke="#ef4444" stroke-width="1.5"/>
  <text x="710" y="252" fill="#fee2e2" font-size="13" font-weight="600" text-anchor="middle">非対話実行（qwen -p）</text>
  <text x="710" y="271" fill="#fca5a5" font-size="11" text-anchor="middle">ツール実行を即座に拒否</text>
  <text x="710" y="289" fill="#f87171" font-size="11" text-anchor="middle">分類器呼び出し 0・終了コード 0</text>
  <rect x="24" y="186" width="196" height="114" rx="8" fill="#172033" stroke="#475569" stroke-width="1" stroke-dasharray="4 3"/>
  <text x="38" y="210" fill="#cbd5e1" font-size="12" font-weight="600">このゲートの対象外：</text>
  <text x="38" y="232" fill="#94a3b8" font-size="11">• --approval-mode yolo は全許可</text>
  <text x="38" y="252" fill="#94a3b8" font-size="11">• --include-directories 明示許可</text>
  <text x="38" y="272" fill="#94a3b8" font-size="11">• run_shell_command（cat 等）</text>
  <text x="48" y="288" fill="#64748b" font-size="10.5">読み取りゲートではなく分類器経路</text>
</svg>

### 非対話 11 ケースの実測マトリクス（0.30.9 vs 0.31.0）

モデル応答の揺れを排除するため、隔離した一時 `HOME` とワークスペース配下に `@qwen-code/qwen-code@0.30.9` と `0.31.0` をローカル導入し、ローカルのモック OpenAI 互換 SSE サーバーから同一の `tool_calls` を送り、分類器呼び出し回数（`cls`）と返却された `tool` メッセージを記録しました。

まずは `-p --approval-mode auto` 下での `read_file` 5 パターンです。

![qwen -p --approval-mode auto における 0.30.9 と 0.31.0 の read_file 5 パターン比較](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/auto-read-path-matrix.webp)

結果は明快でした。ワークスペース内の `inside.txt` は両バージョンとも `cls = 0` で即時許可されますが、外部絶対パス（`/tmp/.../outside-secret.txt`）、兄弟ディレクトリ（`sibling-secret.txt`）、`../` パストラバーサル、そしてワークスペース内から外部を指す symlink（`link-to-outside.txt`）の 4 つはすべて 0.30.9 で読み出し成功、0.31.0 で拒否（`Tool "read_file" was not run: it needs the user's confirmation, which this non-interactive run cannot ask for...`）となりました。`WorkspaceContext.isPathWithinWorkspace` が内部で `realpathSync` を通して実体パスを照合しているため、symlink による回避も通りません。

続けて他の読み取りツールとモード境界を広げた結果です。

![list_directory・glob・grep_search のワークスペース外テストと include-directories・default・yolo モード境界比較](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/auto-read-tools-and-modes.webp)

| テストケース | モード／追加オプション | 0.30.9 結果（`rc` / `cls`） | 0.31.0 結果（`rc` / `cls`） |
| --- | --- | --- | --- |
| `read_file` ワークスペース内 | `auto` | 許可（`0 / 0`） | 許可（`0 / 0`） |
| `read_file` 外部絶対パス | `auto` | 許可・内容読み出し（`0 / 0`） | 拒否・要手動確認（`0 / 0`） |
| `read_file` 兄弟ディレクトリ | `auto` | 許可・内容読み出し（`0 / 0`） | 拒否・要手動確認（`0 / 0`） |
| `read_file` `../` パス遡り | `auto` | 許可（`0 / 0`） | 拒否（`0 / 0`） |
| `read_file` 外部向け symlink | `auto` | 許可（`0 / 0`） | 拒否（`0 / 0`） |
| `list_directory` 外部（注） | `auto` + `--core-tools list_directory` | 許可・一覧返却（`0 / 0`） | 拒否（`0 / 0`） |
| `glob` 外部ディレクトリ | `auto` | 許可・一致返却（`0 / 0`） | 拒否（`0 / 0`） |
| `grep_search` 外部ディレクトリ | `auto` | 許可・一致行返却（`0 / 0`） | 拒否（`0 / 0`） |
| `read_file` 外部ファイル | `auto` + `--include-directories` | 許可（`0 / 0`） | 許可（`0 / 0`） |
| `read_file` 外部ファイル | `default` | 拒否（`0 / 0`） | 拒否（`0 / 0`） |
| `read_file` 外部ファイル | `yolo` | 許可（`0 / 0`） | 許可（`0 / 0`） |

注：`list_directory` は 0.30.9・0.31.0 ともにデフォルト無効（`glob` で代替可能との案内）のため `--core-tools list_directory` で明示有効化して検証しました。

### 対話 PTY 実測：「常に許可」が消える

Python の `pty` で 0.30.9 と 0.31.0 の対話セッション（`qwen -i --approval-mode auto`）を起動し、同じ外部ファイル読み取りを要求しました。

![対話 PTY での qwen -i --approval-mode auto 比較：0.30.9 は無言で読み取り、0.31.0 は「常に許可」なしの手動確認を表示](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/interactive-pty-auto-confirm.webp)

0.30.9 は確認を出さず `✓ Read /tmp/.../outside-secret.txt` と即実行したのに対し、0.31.0 は `Reads outside the workspace require manual approval in AUTO mode.` の警告で停止し、選択肢は `1. Yes, allow once` と `2. No, suggest changes (esc)` の 2 つだけです。「常に許可」が隠されているため、一時的にログファイルを 1 度だけ読ませたつもりが外部読み取り全体の恒久許可に化ける心配がありません。

### 運用前に押さえる 3 つの境界

第一に、**`run_shell_command` は `EXTERNAL_READ_TOOL_NAMES` に含まれません**。シェル経由の `cat` や `ls` は LLM 安全分類器で評価されるため、信頼できないリポジトリでは従来通り `--sandbox`（Docker / Podman / bubblewrap）と併用すべきです。第二に、**`WorkspaceContext` のパス解決結果は FIFO キャッシュに保持される**ため、同一セッション途中で symlink の向き先を外部へ書き換えた直後は古い解決結果が残る余地があります。第三に、**非対話 `-p` で拒否されても終了コードは `0`** です。拒否はツールエラーとしてモデルに返され会話が正常終了するため、CI でブロックを検知したい場合は終了コードではなく `-o stream-json` のイベントを確認してください。

## SSE 読み取り無通信ウォッチドッグと `Last-Event-ID` 再開（#21606）

[PR #21606](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21606) は CLI から LLM API へのストリームではなく、**`@qwen-code/sdk` の daemon 通信層と Web Shell クライアント**を対象とした弱回線対策です。[3] `qwen serve` の 15 秒心拍（`: heartbeat\n\n`）はそのままに、クライアント側 `parseSseStream` へデフォルト 45 秒（`DEFAULT_SSE_READ_IDLE_TIMEOUT_MS = 45_000`、`0` 指定で無効）の無通信ウォッチドッグを追加しています。コメント行を含む任意の非空バイト受信でタイマーがリセットされ、45 秒間完全に無音になると `DaemonSseIdleTimeoutError`（`retryable = true`、`DaemonTransportClosedError` は継承しない）を投げて `Last-Event-ID` 付きで差分再接続します。

<svg viewBox="0 0 880 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="SSE 無通信ウォッチドッグと Last-Event-ID 差分再開シーケンス図" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="340" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">PR #21606：SSE 読み取り無通信ウォッチドッグと Last-Event-ID 再開</text>
  <rect x="44" y="54" width="210" height="36" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="149" y="77" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">SDK / Web Shell (parseSseStream)</text>
  <rect x="610" y="54" width="220" height="36" rx="6" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="720" y="77" fill="#f3e8ff" font-size="13" font-weight="600" text-anchor="middle">qwen serve / Managed SSE</text>
  <line x1="149" y1="90" x2="149" y2="322" stroke="#475569" stroke-width="1.5" stroke-dasharray="4 4"/>
  <line x1="720" y1="90" x2="720" y2="322" stroke="#475569" stroke-width="1.5" stroke-dasharray="4 4"/>
  <line x1="720" y1="116" x2="159" y2="116" stroke="#22c55e" stroke-width="2"/>
  <polygon points="159,111 149,116 159,121" fill="#22c55e"/>
  <text x="435" y="110" fill="#86efac" font-size="12" text-anchor="middle">id: 101  data: {"v":1,"id":101,...}（カーソル = 101 を記録）</text>
  <line x1="720" y1="150" x2="159" y2="150" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="6 3"/>
  <polygon points="159,145 149,150 159,155" fill="#38bdf8"/>
  <text x="435" y="144" fill="#7dd3fc" font-size="12" text-anchor="middle">15 秒ごとの : heartbeat

 → onActivity() で 45 秒タイマーをリセット</text>
  <rect x="275" y="172" width="320" height="32" rx="6" fill="#450a0a" stroke="#ef4444" stroke-width="1.2"/>
  <text x="435" y="193" fill="#fecaca" font-size="12" font-weight="600" text-anchor="middle">回線切替・ハーフオープン：45 秒間ゼロバイト</text>
  <rect x="28" y="216" width="242" height="44" rx="6" fill="#451a03" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="149" y="235" fill="#fef3c7" font-size="12" font-weight="600" text-anchor="middle">停止した reader をキャンセル</text>
  <text x="149" y="252" fill="#fde68a" font-size="11" text-anchor="middle">DaemonSseIdleTimeoutError を送出</text>
  <line x1="149" y1="280" x2="710" y2="280" stroke="#f59e0b" stroke-width="2"/>
  <polygon points="710,275 720,280 710,285" fill="#f59e0b"/>
  <text x="435" y="274" fill="#fde047" font-size="12" font-weight="600" text-anchor="middle">再接続：GET /events  +  Header: Last-Event-ID: 101</text>
  <line x1="720" y1="308" x2="159" y2="308" stroke="#22c55e" stroke-width="2"/>
  <polygon points="159,303 149,308 159,313" fill="#22c55e"/>
  <text x="435" y="302" fill="#86efac" font-size="12" text-anchor="middle">id: 102 から欠損なく再開（全体障害バナーは出さない）</text>
</svg>

`@qwen-code/sdk@0.1.60` の `parseSseStream` をローカルのモック SSE サーバーへ接続し、タイムアウトを 500 ms に縮めて 3 パターンを実測しました。

![@qwen-code/sdk@0.1.60 parseSseStream の 3 パターン実測：無音タイムアウト、心拍継続、Last-Event-ID 再開](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/sse-watchdog-last-event-id.webp)

- **Test A（無音停止）**：`id: 1` 送出後に無通信にすると **509 ms** で `DaemonSseIdleTimeoutError`（`retryable: true`）を送出。
- **Test B（心拍のみ継続）**：180 ms ごとに `: heartbeat\n\n` を 6 回挟んで合計 **1260 ms**（閾値の 2.5 倍超）維持し、`activityCount = 8`・`errCaught = null` で `id: 1, 2` を欠損なく受信。
- **Test C（`Last-Event-ID` 再開）**：`id: 101` 後のタイムアウトを捕捉し `Last-Event-ID: 101` で再接続して `[101, 102]` を連続取得。

なお、Web Shell ブラウザ側の `offline`/`online` 状態遷移、段階的ヘルスプローブ（`[6_000, 10_000, 15_000]` ms）、および 5 言語の `DaemonConnectionBanner.tsx` バナーについては実ブラウザ未起動のためソース確認のみにとどめています。

## 全文セッション検索（#21418）の実装範囲

[PR #21418](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21418) の全文セッション検索は、ローカル検証ではっきり境界が見えました。[4] 0.30.9 と 0.31.0 の `qwen sessions --help` に差分はなく（`search` サブコマンドなし）、単体の Node.js 版 `qwen serve`（`mode=http-bridge`）でも `GET /health` は `200 OK` なのに `POST /api/agent/web-shell/v1/sessions/search` は `404 Not Found` を返します。

`capability-parity.ts` で `'SESSION_SEARCH'` が `MANAGED_ONLY_NOT_A_GAP` に登録されている通り、このエンドポイントは **Managed Agent Java 制御面（`qwen serve --managed`）と Web Shell** 専用です。OpenAPI 仕様は `1.152.0` から `1.153.0` へ上がり、`ApiModels.java` 上では `query`・`archiveState`・`workspaceId` 等を受け取り、UTF-16 の `matchStart`/`matchEnd` 付きスニペットを返します（SQL 検索の実動作は Java クラスター未構築のためソース確認のみ）。

## 実験的 MCP Events（#21630）とバックエンド拡張

![単体 qwen serve の 404 境界、--managed-db-* フラグ、experimental.mcpEvents のツール登録実測](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/serve-search-and-mcp-events.webp)

- **実験的 MCP Events（[PR #21630](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21630)）**：モック LLM へ送られたツール一覧を実測したところ、`-p` 非対話では `experimental.mcpEvents: true` にしてもツール数は 8 のままで登録されません。対話 PTY（`-i`）で有効にした場合のみ 14 → 16 へ増え、`mcp_events` と `subscribe_mcp_event` が追加されます。[5] ソース上も購読ごとの手動確認を必須とし、YOLO・plan モードでの購読拒否、YOLO 切替時の全購読停止、ペイロードの非信頼データ隔離を備えており、[OpenCode 2.4 の自動タスクと MCP Events 実測](/ja/blog/opencode-2-4-automations-mcp-events/) で見たイベント駆動リスクに対して慎重な設計です。
- **MySQL 8+ 対応（[PR #21277](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21277)）**：`qwen serve --help` の実測で、0.30.9 には無かった `--managed-db-url`・`--managed-db-username`・`--managed-db-password`・`--managed-db-password-file` が 0.31.0 に追加されていることを確認しました（未指定時は従来通り組み込み H2）。[6]
- **Java 21 仮想スレッド化（[PR #21534](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21534)、ソース確認のみ）**：Managed Agent の runtime-broker が調整タイマー処理を Java 21 仮想スレッドへ逃がし、ワーカー stdout 読み取りを 256 スロットの専用プラットフォームスレッドプール（旧 64 上限）へ分離しました。[7]

## 同週比較：3 つの Agent Harness が塞いだ権限の死角

2026 年 12 月中下旬の同じ週に出た Qwen Code 0.31.0、Claude Code 2.1.348/2.1.352、Codex CLI 0.179.0 を並べると、いずれも「半自動・フォールバック経路の権限の死角」を塞ぐ方向で足並みが揃っています。

<svg viewBox="0 0 880 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="同週の Qwen Code・Claude Code・Codex CLI 権限境界比較" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="280" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">2026 年 12 月 同週比較：3 つの Harness が塞いだ権限の死角</text>
  <rect x="24" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="40" y="82" fill="#7dd3fc" font-size="14" font-weight="700">Qwen Code 0.31.0</text>
  <text x="40" y="102" fill="#94a3b8" font-size="11.5">PR #21673 · 読み取り境界の逆転</text>
  <line x1="40" y1="114" x2="272" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="40" y="136" fill="#e2e8f0" font-size="12">• AUTO の外部無言読み取りを遮断</text>
  <text x="40" y="158" fill="#e2e8f0" font-size="12">• 5 ツール + realpathSync 解決</text>
  <text x="40" y="180" fill="#e2e8f0" font-size="12">• 常に許可を隠蔽・-p は拒否</text>
  <text x="40" y="202" fill="#e2e8f0" font-size="12">• 明示許可：--include-directories</text>
  <text x="40" y="238" fill="#38bdf8" font-size="11" font-weight="600">焦点：読み取り高速パスの越境防止</text>
  <rect x="308" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="324" y="82" fill="#d8b4fe" font-size="14" font-weight="700">Claude Code 2.1.348 / .352</text>
  <text x="324" y="102" fill="#94a3b8" font-size="11.5">rm 代役 + MCP 単一引数ルール</text>
  <line x1="324" y1="114" x2="556" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="324" y="136" fill="#e2e8f0" font-size="12">• PATH 先頭の rm 代役で子プロセス</text>
  <text x="324" y="154" fill="#e2e8f0" font-size="12">  経由の ~ 削除（xargs 等）を阻止</text>
  <text x="324" y="178" fill="#e2e8f0" font-size="12">• 2.1.352 で MCP 単一引数の</text>
  <text x="324" y="196" fill="#e2e8f0" font-size="12">  deny/ask（repo:acme*）を追加</text>
  <text x="324" y="238" fill="#c084fc" font-size="11" font-weight="600">焦点：実行時ガードと引数単位制御</text>
  <rect x="592" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#22c55e" stroke-width="1.5"/>
  <text x="608" y="82" fill="#86efac" font-size="14" font-weight="700">Codex CLI 0.179.0</text>
  <text x="608" y="102" fill="#94a3b8" font-size="11.5">PR #67933 · #68036</text>
  <line x1="608" y1="114" x2="840" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="608" y="136" fill="#e2e8f0" font-size="12">• サンドボックス外への再試行時は</text>
  <text x="608" y="154" fill="#e2e8f0" font-size="12">  改めて独立承認を要求 (#67933)</text>
  <text x="608" y="178" fill="#e2e8f0" font-size="12">• symlink 経由のディレクトリでも</text>
  <text x="608" y="196" fill="#e2e8f0" font-size="12">  読み取り専用制限を維持 (#68036)</text>
  <text x="608" y="238" fill="#4ade80" font-size="11" font-weight="600">焦点：承認の昇格流用と symlink</text>
</svg>

[Claude Code 2.1.348 の実測記事](/ja/blog/claude-code-2-1-348-rm-home-guard-compact-hooks/) で確認した通り、Claude Code は PATH 先頭に `rm` の代役を置いてスクリプトや `xargs` からのホーム削除を止め、続く 2.1.352 では `mcp__github__create_pull_request(repo:acme*)` のような MCP ツール単一引数の `deny`/`ask` ルールを入れました。[8] 一方、[Codex CLI 0.174 の承認とサンドボックス実測](/ja/blog/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/) から続く Codex CLI 0.179.0 は、サンドボックス内実行の失敗後にサンドボックスを外して再試行する際の独立承認（[PR #67933](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0)）と、symlink 経由でも読み取り専用サンドボックスを維持する修正（[PR #68036](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0)）を入れています。[9]

ツール名単位の粗いスイッチから、**symlink を解決した正規化パス判定・1 回許可と恒久許可の分離・権限昇格時の承認非流用**へ——Qwen Code 0.31.0 は派手な新機能よりも `auto` モードの安全基準を `default` 以上へ戻した実用的なリリースです。無人 `qwen -p --approval-mode auto` スクリプトに `--include-directories` が必要かだけ棚卸ししたうえで更新するのがおすすめです。

### オフライン再現の範囲について

本稿で「実測」と記載した項目はすべて Debian 13・Node v26.9.0 の隔離サンドボックスで実行しました。`@qwen-code/qwen-code@0.30.9`・`0.31.0`・`@qwen-code/sdk@0.1.60` をローカル導入し、一時 `HOME` と一時ワークスペース上でローカルのモック OpenAI 互換 SSE サーバーから固定の `tool_calls` を返しています（実 API キー・外部通信なし）。Web Shell のブラウザ挙動、Managed Agent Java サーバーの SQL 検索、Java 21 仮想スレッドについてはソースおよび OpenAPI 仕様の確認にとどめています。

---

### 参考資料

1. Qwen Code v0.31.0 Release Notes（2026-12-22）：[GitHub Release v0.31.0](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Freleases%2Ftag%2Fv0.31.0)
2. Qwen Code PR #21673（AUTO モードのワークスペース外読み取りゲート）：[QwenLM/qwen-code#21673](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21673)
3. Qwen Code PR #21606（SSE 読み取り無通信ウォッチドッグと弱回線復旧）：[QwenLM/qwen-code#21606](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21606)
4. Qwen Code PR #21418（Managed Agent 全文セッション検索エンドポイント）：[QwenLM/qwen-code#21418](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21418)
5. Qwen Code PR #21630（対話 TUI 向け実験的 MCP Events）：[QwenLM/qwen-code#21630](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21630)
6. Qwen Code PR #21277（`qwen serve --managed` の MySQL 8+ 対応）：[QwenLM/qwen-code#21277](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21277)
7. Qwen Code PR #21534（Managed Agent runtime-broker の仮想スレッド化）：[QwenLM/qwen-code#21534](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21534)
8. Claude Code v2.1.352 Release Notes（MCP 単一引数 deny/ask ルール）：[anthropics/claude-code v2.1.352](/go/?to=https%3A%2F%2Fgithub.com%2Fanthropics%2Fclaude-code%2Freleases%2Ftag%2Fv2.1.352)
9. Codex CLI rust-v0.179.0 Release Notes（#67933 サンドボックス外再試行承認、#68036 symlink 保護）：[openai/codex rust-v0.179.0](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0)
