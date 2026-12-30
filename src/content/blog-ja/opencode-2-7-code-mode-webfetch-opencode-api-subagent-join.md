---
title: "OpenCode 2.7 実測：独立 webfetch 廃止、Code Mode からの opencode:// 直呼び出し、サブエージェント連携の常時有効化"
description: "OpenCode 2.7.0 では独立した webfetch ツールが廃止され、Web 取得と許可リスト内の内部 API 呼び出しが Code Mode の fetch() に統合されました。新設の opencode_api 権限や常時有効化された subagent_join・10 分シェルタイムアウト・compaction_jobs について、隔離環境で v2.6.7 と v2.7.0 を実測比較し、Claude Code・Codex CLI・pi との設計の違いを整理します。"
author: Remy
pubDate: 2026-12-30T09:30:00+08:00
lang: ja
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - opencode
  - security
series: agent-harness
---

**結論から言うと：** OpenCode 2.7.0 は、分散していたツールを Code Mode の単一実行面へ集約するリリースです。[1] 既存の設定や制限付きエージェントに直接影響する変更が 3 点あります。1 つ目に、独立した `webfetch` ツールが完全に削除され、Web 取得は Code Mode の `fetch()`（従来どおり `webfetch` 権限で制御）に一本化されました。組み込みの `explore` エージェントはこれに伴い `execute` がデフォルト許可になりましたが、`execute` を拒否しているカスタムエージェントはアップグレード後に直接 URL を取得できなくなります。[2][4] 2 つ目に、Code Mode から `fetch("opencode:///api/...")` で許可リスト内の内部 API を標準で呼べるようになり、専用の `opencode_api` 権限が新設されました。組み込みの `plan` はデフォルトで拒否しますが、旧来の `shell: "opencode api*" -> deny` ルールでは `opencode://` を止められません。[5][6][7][8] 3 つ目に、`subagent_join`・`codemode_shell_timeout`・`opencode_api`・`compaction_jobs`・`litellm_gateways` の 5 つの実験フラグが正式昇格し、`opencode.json` に残した `experimental.<flag>: false` は無視されます。[9][10][11]

| 現在の状況 | やること |
| --- | --- |
| アップグレード予定 | `opencode upgrade` または GitHub Release `v2.7.0` を導入し、カスタムエージェントと権限ルールを確認する。[1] |
| `execute: deny` のカスタムエージェントで URL 取得が必要 | 2.7.0 で独立 `webfetch` が消えたため、`webfetch` も `execute` も無くなる。`execute` を許可して細粒度ルールで絞るか、取得不可のまま運用する。 |
| これまで `shell` ルールで `opencode api*` を禁止していた | `{ "action": "opencode_api", "resource": "*", "effect": "deny" }`（または `POST /api/session` などのルート別ルール）を追加する。旧 `shell` ルールは `opencode://` を防げない。 |
| `opencode.json` に `experimental.subagent_join: false` 等を書いている | 無効になったフラグを削除する。5 機能は常時有効化されており `false` は効かない。制御は `permissions` に移す。 |
| `opencode api GET ... > file` でファイル保存している | 2.7.0 では非 TTY の stdout に末尾 `\n` を自動付与しなくなった。余分な 1 バイトを削る回避策があれば外す。[16] |
| 同一リポジトリで大文字混在 HTTPS とユーザー名なし SCP remote が混在 | 2.7.0 で単一の Git プロジェクト ID に正規化され、セッションや保存済み権限も自動移行される。[15] |
| 自前プロキシ向けに provider の `headers` で `Authorization` / `Content-Type` を上書きしている | 2.7.0 から大文字小文字を区別せずデフォルト認証ヘッダと `content-type` を正しく上書きできるようになった。[17] |

## 独立 `webfetch` の廃止：Code Mode への統合と影響範囲

PR #75741 により、独立した `webfetch` ツール、HTML から Markdown への変換実装、および不要になった `htmlparser2` 依存が削除されました。[2] Web 取得自体は Code Mode のグローバル `fetch()` に統合されています。Code Mode 内でレスポンスを受け取れば、数行のスクリプトで JSON 解析・ページネーション・本文抽出まで柔軟に処理でき、固定ラッパーのツール定義にコンテキストを割く必要がなくなります。

隔離環境でローカルのモック OpenAI 互換サーバーを使い、v2.6.7 と v2.7.0 がモデルへ渡すツール一覧を比較すると、違いがはっきり表れます。

- **`build` エージェント**：12 個から 11 個へ減少し、`webfetch` のみが消えています。
- **`explore` エージェント**：総数は 6 個のまま中身が入れ替わりました。v2.6.7 では `glob, grep, read, shell, webfetch, websearch`（`execute` なし）でしたが、v2.7.0 では PR #77063 により `explore` へデフォルトで `execute: allow` が追加され、`glob, grep, read, shell, websearch, execute` に変わっています。[4]
- **`execute: deny` のカスタムエージェント**：v2.6.7 では `webfetch` を含む 32 ツールが公開されており URL を取得できましたが、v2.7.0 では 30 ツールへ減り、`webfetch` も `execute` も無いため直接の HTTP 取得ができなくなります。

![v2.6.7 と v2.7.0 の build・explore・カスタム noexec エージェントのツール一覧比較](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/01-tool-catalog-diff.webp)
*図 1：隔離環境で取得したモデル向けツール一覧の差分。`build` から `webfetch` が消え、`explore` は `webfetch` の代わりに `execute` を獲得し、`noexec` は直接取得手段を失う。[2][4]*

見落としやすい点として、廃止されたのは **`webfetch` ツール** であり、**`webfetch` 権限アクション** は残っています。`packages/core/src/codemode/fetch.ts` では、通常の `http(s)://` 呼び出し前に `permission.assert({ action: "webfetch", resources: [url], ... })` を実行し、リダイレクトも最大 20 ホップまで 1 ホップずつ `webfetch` の `deny` ルールを再検証します（`file://` や認証情報付き URL は拒否）。[2] 実測でも `webfetch: deny` を設定すると、両バージョンとも `Error: Permission denied: webfetch` で確実に遮断されました。

さらに PR #75480 で `psychoscript` が `0.20.0` から `0.21.0` へ更新され、`AbortController`・`AbortSignal`・`DOMException` と `fetch(url, { signal })` が利用可能になっています。[3] 3 秒遅延するエンドポイントに対して `AbortSignal.timeout(80)` を渡したところ、v2.6.7 は `ReferenceError: Unknown identifier 'AbortSignal'` で失敗し、v2.7.0 は `TimeoutError: The operation timed out.` で正常に中断されました。

![Code Mode fetch の webfetch 権限遮断と AbortSignal.timeout の実測比較](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/02-fetch-webfetch-abort.webp)
*図 2：`webfetch: deny` は両バージョンで Code Mode `fetch()` を遮断。`AbortSignal.timeout(80)` は v2.6.7 で未定義エラー、v2.7.0 で正常に `TimeoutError` となる。[2][3]*

## Code Mode から内部 API を呼ぶ：`opencode://` 許可リストと `opencode_api` 権限

2.7.0 で最も大きなアーキテクチャ変更は、`fetch("opencode:///api/...")` の正式有効化です（PR #76688・#76081・#77067・#77072）。[5][6][7][8] 従来のように `shell` 経由で `opencode api` を起動して標準出力をパースする必要がなくなり、サーバー到達前に 4 段階の防御ゲートが挟まれます。

<figure class="not-prose my-6"><svg viewBox="0 0 700 320" role="img" aria-label="OpenCode v2.6.7 の分散ツール経路と v2.7.0 Code Mode 統合 fetch 権限ゲートウェイの比較" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:700px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="12" y="24" font-size="15" font-weight="bold" fill="currentColor">v2.6.7 分散経路 vs v2.7.0 Code Mode 統合 fetch() 権限ゲートウェイ</text><rect x="12" y="44" width="208" height="256" rx="6" fill="#64748b" fill-opacity="0.10" stroke="#64748b" stroke-opacity="0.45"/><text x="24" y="66" font-size="13" font-weight="bold" fill="currentColor">v2.6.7（分散経路）</text><rect x="24" y="82" width="184" height="54" rx="4" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.5"/><text x="34" y="102" font-size="12" font-weight="bold" fill="currentColor">独立 webfetch ツール</text><text x="34" y="120" font-size="10.5" fill="currentColor" fill-opacity="0.85">HTML→MD 変換、webfetch 権限</text><rect x="24" y="150" width="184" height="58" rx="4" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.5"/><text x="34" y="170" font-size="12" font-weight="bold" fill="currentColor">shell 経由 opencode api</text><text x="34" y="188" font-size="10.5" fill="currentColor" fill-opacity="0.85">粗い shell ルールのみ、ルート制御不可</text><rect x="24" y="222" width="184" height="62" rx="4" fill="#ef4444" fill-opacity="0.10" stroke="#ef4444" stroke-opacity="0.45"/><text x="34" y="242" font-size="12" font-weight="bold" fill="currentColor">opencode:// は標準オフ</text><text x="34" y="260" font-size="10.5" fill="currentColor" fill-opacity="0.85">実験フラグ必須；explore は execute なし</text><line x1="226" y1="172" x2="256" y2="172" stroke="currentColor" stroke-opacity="0.5" stroke-width="2"/><polygon points="256,167 266,172 256,177" fill="currentColor" fill-opacity="0.6"/><rect x="272" y="44" width="416" height="256" rx="6" fill="#10b981" fill-opacity="0.08" stroke="#10b981" stroke-opacity="0.45"/><text x="286" y="66" font-size="13" font-weight="bold" fill="currentColor">v2.7.0（Code Mode 統合 fetch() ゲートウェイ）</text><rect x="286" y="82" width="130" height="74" rx="4" fill="#3b82f6" fill-opacity="0.14" stroke="#3b82f6" stroke-opacity="0.55"/><text x="296" y="104" font-size="12" font-weight="bold" fill="currentColor">http(s):// URL</text><text x="296" y="122" font-size="10.5" fill="currentColor" fill-opacity="0.85">→ webfetch 権限</text><text x="296" y="138" font-size="10.5" fill="currentColor" fill-opacity="0.85">→ 各リダイレクト検証</text><text x="296" y="152" font-size="10.5" fill="currentColor" fill-opacity="0.85">→ AbortSignal 対応</text><rect x="286" y="170" width="130" height="114" rx="4" fill="#8b5cf6" fill-opacity="0.14" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="296" y="192" font-size="12" font-weight="bold" fill="currentColor">opencode:///api/...</text><text x="296" y="210" font-size="10.5" fill="currentColor" fill-opacity="0.85">ホスト空 + /api/ のみ</text><text x="296" y="226" font-size="10.5" fill="currentColor" fill-opacity="0.85">auth_token クエリ禁止</text><text x="296" y="242" font-size="10.5" fill="currentColor" fill-opacity="0.85">HEAD / OPTIONS 禁止</text><text x="296" y="258" font-size="10.5" fill="currentColor" fill-opacity="0.85">認証ヘッダを自動剥離</text><line x1="416" y1="226" x2="444" y2="226" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8"/><polygon points="444,221 452,226 444,231" fill="currentColor" fill-opacity="0.6"/><rect x="454" y="82" width="220" height="202" rx="4" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="466" y="104" font-size="12" font-weight="bold" fill="currentColor">opencode:// の 4 段階ガード</text><text x="466" y="126" font-size="10.5" fill="currentColor" fill-opacity="0.9">1. ルート許可リスト（CodeModeApi）</text><text x="466" y="142" font-size="10" fill="currentColor" fill-opacity="0.75">   対象外 GET /api/fs/read は即拒否</text><text x="466" y="164" font-size="10.5" fill="currentColor" fill-opacity="0.9">2. セッション権限昇格の遮断</text><text x="466" y="180" font-size="10" fill="currentColor" fill-opacity="0.75">   body の permissions 指定を拒否</text><text x="466" y="202" font-size="10.5" fill="currentColor" fill-opacity="0.9">3. external_directory 検証</text><text x="466" y="218" font-size="10" fill="currentColor" fill-opacity="0.75">   query・header・body 全ディレクトリ検証</text><text x="466" y="240" font-size="10.5" fill="currentColor" fill-opacity="0.9">4. opencode_api 権限照合</text><text x="466" y="256" font-size="10" fill="currentColor" fill-opacity="0.75">   METHOD /path 一致；plan は標準 deny</text><text x="466" y="274" font-size="10" fill="currentColor" fill-opacity="0.75">   許可保存は POST /api/session 等</text></svg></figure>

実測で確認できた防御境界は次の 4 点です。

1. **URI・メソッド正規化**：ホストなしの `opencode:///api/...` のみ受理し、`?auth_token=` クエリや `HEAD`/`OPTIONS` を禁止しています（`HttpRouter` が `HEAD` を `GET` に自動ルーティングするため、`GET` 拒否ルールの回避を防ぐ設計です）。[6]
2. **許可リスト（`CodeModeApi.allowed`）**：セッション・ジョブ・automation・worktree・VCS・モデル/MCP/plugin 参照など厳選ルートのみ開放されます。対象外の `GET /api/fs/read` を呼ぶと、権限確認以前に `Error: opencode:// does not expose GET /api/fs/read.` で即拒否されます。
3. **セッション権限昇格の防止**：`POST /api/session` 等のボディに `permissions` フィールドを含めると `Error: opencode:// cannot set session permissions.` で遮断されます。
4. **`external_directory` と `opencode_api` の多段チェック**：PR #77067 により、クエリ `location[directory]`・ヘッダ `x-opencode-directory`・ボディ内ディレクトリのすべてが重複排除の上で `external_directory` 検証を通過します。[7] その後に `opencode_api` 権限が `METHOD /api/path` 形式で評価され、組み込みの `plan` エージェントは PR #77072 によりデフォルトで `opencode_api: deny` となっています。[8]

![opencode:///api/... のデフォルト有効化・plan 拒否・許可リストと権限昇格ガード実測](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/03-opencode-api-guards.webp)
*図 3：v2.6.7 では標準オフだった `opencode://` が v2.7.0 の `build` では `200` を返し、`plan` では拒否される。許可リスト外ルートや `permissions` 指定も確実に遮断される。[5][8]*

アップグレード時に特に注意すべき落とし穴は、旧来の `shell: "opencode api*" -> deny` ルールが `fetch("opencode:///api/...")` を止めない点です。同一設定で実測したところ、`tools.shell({ command: "opencode api GET /api/info" })` は `Permission denied: shell` になった一方、同じスクリプト内の `fetch("opencode:///api/info")` はそのまま `200` で通りました。`shell` を絞っている環境では必ず `opencode_api` ルールを追加してください。

![opencode_api ルート別拒否・external_directory 検証・旧 shell ルールすり抜け実測](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/04-opencode-api-vs-shell.webp)
*図 4：`POST /api/session: deny` は書き込みのみを遮断し、`x-opencode-directory: /tmp` は `external_directory` を発火させる。旧 `shell` ルールは `opencode://` を防げない。[6][7]*

## 5 つの実験フラグが正式昇格：サブエージェント同期・10 分タイムアウト・圧縮チェックポイント

[OpenCode 2.3 のバックグラウンドサブエージェント実測](/ja/blog/opencode-2-3-background-subagents-shell-compaction/)の時点では、サブエージェントがバックグラウンド処理を残したまま終了したり、コンテキスト圧縮後に実行中ジョブを見失ったりする課題が残っていました。2.7.0 では以下の 5 フラグがすべて常時有効化されています。[9][10][11]

- **`subagent_join`（PR #75744）**：サブエージェントは自身が起動したバックグラウンド作業の完了を待ってから親へ報告します。開発サーバーなどの常駐プロセスには `persistent: true` を指定することで、報告後も生かし続けられます。[9]
- **`codemode_shell_timeout`（PR #75726）**：Code Mode の `tools.shell` にデフォルト 10 分のタイムアウトを適用し、`timeout: 0` で無効化できます（従来の 2 時間上限も撤廃）。[10]
- **`compaction_jobs`（PR #75467）**：圧縮チェックポイントにアクティブなサブエージェント（`<subagents>`）とバックグラウンド作業（`<background-work>`）を常に記録し、セッション中断時にはバックグラウンド圧縮も停止します。[11]
- **`opencode_api`（PR #76688）** および **`litellm_gateways`（PR #75096）**：複数名前付き LiteLLM ゲートウェイを含め常時有効化。

<figure class="not-prose my-6"><svg viewBox="0 0 700 264" role="img" aria-label="OpenCode 2.7.0 のサブエージェント同期・persistent バックグラウンドシェル・タイムアウト・圧縮チェックポイントのライフサイクル" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:700px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="12" y="24" font-size="15" font-weight="bold" fill="currentColor">v2.7.0 サブエージェント・バックグラウンドシェル・圧縮ライフサイクル（常時有効）</text><rect x="12" y="46" width="136" height="86" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="22" y="68" font-size="12.5" font-weight="bold" fill="currentColor">親がサブエージェント起動</text><text x="22" y="88" font-size="10.5" fill="currentColor" fill-opacity="0.85">subagent_join 常時有効</text><text x="22" y="106" font-size="10.5" fill="currentColor" fill-opacity="0.85">experimental.*: false</text><text x="22" y="122" font-size="10.5" fill="currentColor" fill-opacity="0.85">の設定は無視される</text><line x1="148" y1="88" x2="178" y2="88" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8"/><polygon points="178,83 186,88 178,93" fill="currentColor" fill-opacity="0.6"/><rect x="188" y="46" width="214" height="86" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="198" y="68" font-size="12.5" font-weight="bold" fill="currentColor">Code Mode の tools.shell</text><text x="198" y="88" font-size="10.5" fill="currentColor" fill-opacity="0.85">標準 10 分タイムアウト</text><text x="198" y="104" font-size="10.5" fill="currentColor" fill-opacity="0.85">timeout: 0 で無効（2 時間上限撤廃）</text><text x="198" y="120" font-size="10.5" fill="currentColor" fill-opacity="0.85">超過時は停止し ToolFailure 送出</text><line x1="402" y1="74" x2="438" y2="74" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8"/><polygon points="438,69 446,74 438,79" fill="currentColor" fill-opacity="0.6"/><rect x="448" y="46" width="238" height="62" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="458" y="68" font-size="12" font-weight="bold" fill="currentColor">通常ジョブ：完了待ちして join</text><text x="458" y="88" font-size="10.5" fill="currentColor" fill-opacity="0.85">全バックグラウンド作業完了後に親へ報告</text><line x1="402" y1="112" x2="438" y2="148" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8"/><polygon points="435,142 446,151 433,152" fill="currentColor" fill-opacity="0.6"/><rect x="448" y="124" width="238" height="58" rx="5" fill="#8b5cf6" fill-opacity="0.12" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="458" y="146" font-size="12" font-weight="bold" fill="currentColor">persistent: true（常駐サーバー）</text><text x="458" y="166" font-size="10.5" fill="currentColor" fill-opacity="0.85">shellID を返し、報告後も稼働継続</text><rect x="12" y="198" width="674" height="52" rx="5" fill="#06b6d4" fill-opacity="0.10" stroke="#06b6d4" stroke-opacity="0.5"/><text x="24" y="218" font-size="12" font-weight="bold" fill="currentColor">コンテキスト圧縮時（compaction_jobs 常時有効）</text><text x="24" y="238" font-size="10.5" fill="currentColor" fill-opacity="0.9">&lt;subagents&gt; と &lt;background-work&gt; をチェックポイントへ保持。セッション中断時はバックグラウンド圧縮も停止。</text></svg></figure>

実測でも、`opencode.json` に 4 つの `experimental.*: false` を明示してもすべて無視され、`opencode:///api/info` は `200`、`timeout: 250` は 0.25 秒で停止、`timeout: 0` は成功、`persistent: true` は `shellID` を返してバックグラウンドへ移行しました。

![昇格フラグで experimental false が無視される実測とタイムアウト・persistent シェル](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/05-graduated-flags-timeout-persistent.webp)
*図 5：`experimental.*: false` を書いても 2.7.0 では無効。`opencode://`・タイムアウト・`timeout: 0`・`persistent: true` がそのまま動作する。[9][10][11]*

## 権限強化と 4 つの実務的な修正点

- **worktree / session ツールの権限補完（PR #77044・#77048・#77050）**：`edit: deny` の読み取り専用エージェントで v2.6.7 は `opencode_worktree_create` が残っていましたが、v2.7.0 では非表示になります。[12] また `external_directory: deny` 下の `opencode_session_create({ directory: "/tmp" })` は v2.6.7 では作成できてしまったのに対し、v2.7.0 では `Permission denied: external_directory` で確実に拒否されます。[14]
- **`opencode api` の非 TTY 末尾改行の廃止（PR #75796）**：パイプ出力された `GET /api/info` は v2.6.7 が **173 バイト**（末尾 `0x0a`）、v2.7.0 が **172 バイト**（末尾 `0x7d`）となり、バイナリダウンロード時の 1 バイト破損が解消されました。[16]
- **Git プロジェクト ID の正規化（PR #75880）**：同一リポジトリの 4 種類の remote（大文字混在 HTTPS・小文字 HTTPS・ユーザー名なし SCP・`git@` SCP）で v2.6.7 は **3 つの別 ID** を生成していましたが、v2.7.0 ではすべて単一 ID `1871f0f757bf86bde2a1d32f52b91e6b66fa13ec` へ統一されました。[15]
- **カスタム provider `headers` の上書き修正（PR #76675）**：v2.6.7 では `settings.apiKey` に押し戻されていた `Authorization` と `Content-Type` が、v2.7.0 では設定どおり上書き送信されます。[17]

![権限強化・非 TTY 改行・Git プロジェクト ID 正規化・provider headers 上書きの実測比較](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/06-hardening-api-newline-git-headers.webp)
*図 6：4 つのエンジニアリング修正点の v2.6.7 と v2.7.0 の実測比較。[12][14][15][16][17]*

## 横断比較：OpenCode 2.7・Claude Code・Codex CLI・pi の設計分岐

| 比較軸 | OpenCode 2.7.0 | Claude Code（2.1.348） | Codex CLI（0.177+） | pi（1.0） |
| --- | --- | --- | --- | --- |
| **実行面 vs 独立ツール** | Code Mode（`execute` + Psychoscript）へ集約。`webfetch` を廃止し内部 API も `fetch()` へ統合 | `WebFetch`・`Bash` 等を独立維持し、Hook と実行時 `rm` ガードで補強 [18] | OS サンドボックス（Seatbelt / Landlock）と exec approvals 中心の統合シェル実行 [19] | 極小 4 ツール核 + 任意の Code Mode MCP 拡張 |
| **内部制御面の権限分離** | `opencode://` 許可リスト + 専用 `opencode_api` 権限 + `permissions` 昇格防止 + `plan` 標準拒否 | ツール単位の allow/deny・`PreToolUse` Hook・管理ポリシーで制御 | 設定・OS サンドボックス・承認フローで制御面と実行面を分離 | 組み込み制御面 API を持たず、境界は拡張側に委譲 |
| **サブエージェントとバックグラウンド** | `subagent_join`・`persistent: true`・`compaction_jobs` が常時有効 | バックグラウンドタスクと `/compact`（2.1.347+ は圧縮後に自動続行を強制しない）[18] | 隔離タスク実行とローカル/クラウド分離 | 軽量ループ、常駐ジョブは外部ランナーや拡張で管理 |

[Claude Code 2.1.348 実測](/ja/blog/claude-code-2-1-348-rm-home-guard-compact-hooks/)や[Claude Code 内部アーキテクチャ解説](/ja/blog/inside-claude-code-agent-harness/)で見られるように、Claude Code は独立ツールと外側の監査・Hook を重視します。Codex CLI は OS サンドボックスに重心を置き、OpenCode 2.7.0 は組み込みスクリプト実行環境へ最も踏み込み、安全境界を「ツール名」から「プロトコルとルート単位の権限」へ押し下げました。

## 再現環境と未検証の範囲

本記事の実測値はすべて Linux x64 の隔離サンドボックス（独立 `HOME` / `XDG_*`、ローカルのモック OpenAI 互換サーバーおよびターゲット HTTP サーバー）で公式バイナリ `v2.6.7` と `v2.7.0` を実行して取得しています。再現スクリプト・設定・匿名化済み JSON 結果は [opencode-2-7-harness-repro](https://github.com/i3u8/opencode-2-7-harness-repro) に公開しています。

未検証の範囲は、Desktop 版 Markdown テーブル再配置と Home フォルダ設定 UI、複数名前付き LiteLLM ゲートウェイの実リモート OAuth 認証、および長時間セッションの自動圧縮後に実モデルが `<subagents>` / `<background-work>` を参照する挙動です（後者は PR #75467 とソースコードで確認済み）。

## 参考資料

1. OpenCode v2.7.0 Release Notes：<https://github.com/anomalyco/opencode/releases/tag/v2.7.0>
2. OpenCode PR #75741（独立 `webfetch` 削除）：<https://github.com/anomalyco/opencode/pull/75741>
3. OpenCode PR #75480（`psychoscript` 0.21.0 と `AbortSignal`）：<https://github.com/anomalyco/opencode/pull/75480>
4. OpenCode PR #77063（`explore` の `execute` 標準許可）：<https://github.com/anomalyco/opencode/pull/77063>
5. OpenCode PR #76688（`opencode://` 標準有効化）：<https://github.com/anomalyco/opencode/pull/76688>
6. OpenCode PR #76081（`opencode_api` 権限）：<https://github.com/anomalyco/opencode/pull/76081>
7. OpenCode PR #77067（`opencode://` の `external_directory` 強化）：<https://github.com/anomalyco/opencode/pull/77067>
8. OpenCode PR #77072（`plan` の `opencode_api` 標準拒否）：<https://github.com/anomalyco/opencode/pull/77072>
9. OpenCode PR #75744（`subagent_join` 常時有効化）：<https://github.com/anomalyco/opencode/pull/75744>
10. OpenCode PR #75726（`codemode_shell_timeout` 常時有効化）：<https://github.com/anomalyco/opencode/pull/75726>
11. OpenCode PR #75467（`compaction_jobs` 常時有効化）：<https://github.com/anomalyco/opencode/pull/75467>
12. OpenCode PR #77044（`worktree_create` の `edit` 権限）：<https://github.com/anomalyco/opencode/pull/77044>
13. OpenCode PR #77048（変更系 `opencode.session.*` の権限検証）：<https://github.com/anomalyco/opencode/pull/77048>
14. OpenCode PR #77050（`session.create` の `external_directory` 検証）：<https://github.com/anomalyco/opencode/pull/77050>
15. OpenCode PR #75880（Git プロジェクト ID 正規化）：<https://github.com/anomalyco/opencode/pull/75880>
16. OpenCode PR #75796（`opencode api` 非 TTY 改行修正）：<https://github.com/anomalyco/opencode/pull/75796>
17. OpenCode PR #76675（provider `headers` の auth / `content-type` 上書き）：<https://github.com/anomalyco/opencode/pull/76675>
18. 本シリーズ関連記事：[Claude Code 2.1.348 実測](/ja/blog/claude-code-2-1-348-rm-home-guard-compact-hooks/)
19. 本シリーズ関連記事：[Codex CLI 0.177 実測](/ja/blog/codex-cli-0-177-config-flag-cloud-removal-plugin-hooks/)
20. 本シリーズ OpenCode 過去回：[OpenCode 2.3 実測](/ja/blog/opencode-2-3-background-subagents-shell-compaction/)、[OpenCode 2.4 実測](/ja/blog/opencode-2-4-automations-mcp-events/)
21. 再現リポジトリ（スクリプト・モックサーバー・実測 JSON）：<https://github.com/i3u8/opencode-2-7-harness-repro>
