---
title: "Hermes Agent v1.1.2 実測：Plugin SDK、バックグラウンド事前圧縮、細粒度権限、Skill 失効リスト"
description: "Debian 13 で git tag v1.1.2 から Hermes Agent を実環境導入・検証。hermes_sdk beta と TestHost、事前圧縮による 4.4 ms 結合、approvals.tools 宛先別制御、350 件の Skill 失効リストを実測。"
author: Remy
pubDate: 2026-12-29T09:00:00+08:00
lang: ja
translatedFrom: hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills
tags:
  - ai-agents
  - open-source
  - security
  - memory
  - automation
series: personal-agent
---

**先に結論：** Hermes Agent を常駐運用しているなら、あるいは「長い会話での圧縮待ち」や「無人実行時の粗い権限管理」を理由に主力採用を迷っていたなら、**v1.1.2 へそのまま上げる価値がある**。リリースノート先頭の動画生成機能は有料プランや `FAL_KEY` 前提の派手な目玉にすぎない。常駐運用の実用性を一段引き上げたのは、公式 Python プラグイン SDK（`hermes_sdk` beta）、デフォルト有効のバックグラウンド事前圧縮、宛先単位まで書ける `approvals.tools` 硬質ポリシー、そして `skills.sh` / `ClawHub` の完全廃止と 350 件の Skill 失効リストという四つの堅実な基盤改修だ。

アップデート前に押さえておくべき落とし穴は三つある。

1. **PyPI から入れないこと。** PyPI 上の `hermes-agent` は 0.19.0 のまま止まっている。v1.1.2（commit `d8778557d325`）は `git clone` と `uv sync --frozen` で導入する。`pyproject.toml` のコア依存はすべて `python_version >= '3.14'` かつ完全固定ピン（`==X.Y.Z`）になっており、`uv` が自動で Python 3.14.10 を用意する。なお `v1.1.2` タグ内の `pyproject.toml` は `version = "1.0.6"` のままなので、確認には `hermes --version` を使う。
2. **デフォルトで API 消費が増える項目がある。** v1.1.0 から `display.prompt_suggestions` がデフォルト有効（毎ターン追加で 1 回モデル呼出）、`/goal` の既定上限が 250 ターン、プラグイン自動更新 `plugins.auto_apply` も既定有効になった。従量課金 API を使うなら導入直後に `config.yaml` を絞っておきたい。
3. **秘密情報の透過と旧 Skill ソースは即座に遮断される。** ターミナル実行に Hermes・プラグイン・MCP ヘッダのシークレットが渡らなくなった（必要な変数だけ `terminal.env_passthrough` に明記する）。スクリプトに `skills-sh/...` や `clawhub/...` が残っていると `hermes skills install` はエラー終了する。

[第 1 回の 4 プロジェクト横並び比較](/ja/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)で測った v0.23.5 ベースライン、v1.0.x 移行期、そして今回 Debian 13 で実測した v1.1.2 を並べると変化がはっきり見える。

| 比較項目 | v0.23.5（第 1 回ベースライン） | v1.0.x（移行期） | v1.1.2（今回実測） |
| --- | --- | --- | --- |
| GitHub スター / 公開日 | 267,289 / 2026-11-28 | 約 275k / 2026-12 上中旬 | 276,981 / 2026-12-28（v1.1.0 + 1.1.1 + 1.1.2 統合） |
| Python と依存ピン | 通常の範囲指定 | Python 3.14 へ移行 | Python 3.14.10 必須、78 パッケージ完全固定（`==`）、`.venv` 178 MB |
| プラグイン開発 | 旧式 `register(ctx)`、内部結合が強い | `hermes-official-plugins` 分離 | `hermes_sdk`（`0.1.0-beta`）＋オフライン `TestHost`＋profile 別ストレージ |
| コンテキスト圧縮 | 閾値到達時に前面で同期停止 | `agent/compaction/` 再構築 | `compression.prepare_ahead` 既定有効、ヒット時の前面停止は **4.4 ms** |
| 権限管理 | 危険コマンド拒否リスト、`-z` 無人実行は通過 | ゲートウェイ承認キュー追加 | `approvals.tools`（ツール/引数/宛先別 `allow/ask/deny`）＋フェイルクローズ |
| Skill サプライチェーン | `skills.sh`・`ClawHub` 対応 | `skills_guard` 静的スキャン導入 | `skills.sh`・`ClawHub` 廃止、350 件の失効リストで導入済みも読込拒否 |

本稿は「オープンソースの Personal Agent」シリーズ第 5 回だ。これまで[4 プロジェクト初回比較](/ja/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)、[WeChat/Feishu 導入と運用コスト実測](/ja/blog/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/)、[OpenClaw チェックポイント圧縮と cron 深掘り](/ja/blog/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/)、[CowAgent 2.3.1 サンドボックスとバックグラウンド処理検証](/ja/blog/cowagent-2-3-1-sandbox-background-tasks-sync-guests/)を扱ってきた。今回は [NousResearch/hermes-agent](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent) の大型更新 v1.1.0（9,880 コミット / 2,250 PR）、v1.1.1 のモバイル認証ヘッダ修正、さらに 343 PR をまとめた [v1.1.2](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Freleases%2Ftag%2Fv1.1.2) を実環境で検証する。

再現スクリプト一式、ローカル mock OpenAI サーバ、自作 `hermes_sdk` プラグイン、匿名化ログは[検証サンドボックスリポジトリ（`2026-12-29/`）](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Fpersonal-agent-series%2Ftree%2Fmain%2F2026-12-29)に公開した。

## 1. 導入ベースライン、コールドスタート、アップグレード注意点

8 コアの Debian 13（システム Python 3.13.5）で `v1.1.2` タグを浅くクローンし `uv sync --frozen` を走らせると、uv キャッシュありで 3.72 秒で構築が完了した。導入パッケージは 78 個、`.venv` の容量は **178 MB** だった。

`pyproject.toml` 冒頭のコメントによれば、2026 年 5 月に Mini Shai-Hulud ワームが PyPI の `mistralai 2.4.6` を汚染した事件を受け、直接依存をすべて `==X.Y.Z` で固定し、特定バックエンド向けライブラリ（`anthropic`、`fal-client`、`firecrawl-py` など）をコア依存から外したという。サプライチェーン被害の爆発半径を抑える判断だが、旧 Python 環境では `uv` が Python 3.14.10 を別途取得することになる。

隔離した `HERMES_HOME` で CLI の起動時間とピーク RSS を 5 回計測した結果は以下の通りだ。

- `hermes --version`：初回 4,759.4 ms、以降中央値 **1,708.0 ms**、ピーク RSS **36.7 MB**（オンラインで `Up to date` を確認する分が効いている）。
- `hermes --help`：初回 2,379.1 ms、以降中央値 **948.2 ms**、ピーク RSS **88.9 MB**。
- `import hermes_cli.main, run_agent` 全体読込：**4,203.5 ms**、ピーク RSS **168.1 MB**（第 1 回で測った v0.23.5 常駐ゲートウェイ全体は 357 MB だった）。

冒頭の三点以外にも、[v1.1.0 Upgrade notes](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Freleases%2Ftag%2Fv1.1.0) には見落としやすい既定値変更がある。

- **LSP は一度オフにリセットされる**：以前 `lsp.enabled: true` を保存していても再設定が必要（`hermes config set lsp.enabled true`）。
- **エージェント実行コマンドは低 CPU 優先度で動く**：Linux / macOS でホスト全体の応答性を守る配慮だが、余力の少ないコンテナではビルドが少し遅く感じる場合がある。
- **音声文字起こしは API キーがあるだけでは課金されない**：有料プロバイダを継続するなら `stt.provider` を明示する。
- **旧内部モジュールの直接インポート廃止予告**：`hermes_state` 等を使う既存プラグインは v1.2 まで動作し、v1.3.0 で削除される。

## 2. Hermes Plugin SDK（`hermes_sdk` beta）と `TestHost` 実測

従来のプラグインは `register(ctx)` で内部実装に直結しており、単体テストにも CLI の半分を起動する必要があった。v1.1.0 で入った `hermes_sdk`（`API_VERSION = "0.1.0-beta"`）は宣言とホスト実行系をきれいに分離している。

検証用に三つの拡張点を持つ自作プラグイン `release-guard`（`plugins/release_guard/`）を書いた。
1. `@plugin.tool`（`record_deploy_note`）：profile 別の `ctx.services.settings` から接頭辞を読み、`ctx.services.state` へ追記しつつ一度きりの返信タグを積む。
2. `@plugin.on(model.output, hold_stream=True)`（`attach_release_tag`）：次のモデル応答末尾にタグを付与して消費し、2 ターン目以降は素通しする。
3. `@plugin.command("deploy-notes")`：現 profile の記録を一覧表示するスラッシュコマンド。

```python
from hermes_sdk import CommandContext, HookContext, ModelOutput, Plugin, ToolCall, model

plugin = Plugin()

@plugin.tool
def record_deploy_note(ctx: ToolCall, tag: str, note: str) -> dict:
    """Record a release note in this profile's isolated state store and queue a reply tag."""
    prefix = ctx.services.settings.get("prefix", "REL")
    entry = f"[{prefix}:{tag}] {note}"
    notes = list(ctx.services.state.get("notes", []))
    notes.append(entry)
    ctx.services.state.set("notes", notes)
    ctx.services.state.set("pending_tag", f"{prefix}:{tag}")
    return {"saved": entry, "count": len(notes)}

@plugin.on(model.output, hold_stream=True)
def attach_release_tag(ctx: HookContext, event: ModelOutput) -> str | None:
    pending = ctx.services.state.get("pending_tag")
    if not pending:
        return None
    ctx.services.state.delete("pending_tag")
    return f"{event.response_text} [release-guard:{pending}]"
```

実運用で効いてくるポイントが二つある。一つ目は `hold_stream=True` で、すべての SDK 変換フックが順番に終わるまで出力配信を保留し、変換中に例外が出れば壊れた返信を送らずに止める。二つ目は `TestHost` の守備範囲だ。`hermes_sdk/testing.py` にも明記されている通り、`TestHost` は単一プラグインの契約検証に特化しており、複数プラグイン間のフック結合順序や `plugin_host` サブプロセス RPC、manifest 審査までは模擬しない。

まずオフラインの `TestHost`（ネットワーク・ホームディレクトリ不使用）で検証すると、`call_tool`、`fire_hook(model.output, ...)`（1 回目のみ付与、2 回目は `None`）、`run_command("deploy-notes", "")` のいずれも期待通り通過した。続けて公式オーサリング CLI を実行した。

```bash
hermes plugins manifest ./plugins/release_guard
hermes plugins manifest ./plugins/release_guard --check
hermes plugins validate ./plugins/release_guard --require-sdk
```

`manifest` が `provides_tools` と `provides_hooks` を `plugin.yaml` に自動反映し、`validate --require-sdk` は組込ツール衝突・セキュリティスキャン・隔離実行（`plugins.isolation: host`）を含む全 17 項目を通過した。

![Hermes Agent v1.1.2 Plugin SDK TestHost 単体検証・manifest 審査・profile 分離実測](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/plugin-sdk-testhost-and-validate.png)

さらに実環境の 2 つの独立 profile（`alpha` / `beta`）へ組み込んだところで、CLI の実地トラップと堅実な安全境界を確認できた。

- **落とし穴：`hermes plugins install` はローカル絶対パスを誤解釈する。** 絶対パスを渡すと先頭 2 セグメントを GitHub 省略記法とみなし、存在しないリポジトリのクローンに走って失敗する。ローカル開発時は `<HERMES_HOME>/plugins/<name>/` へ配置する。
- **境界 1：配置しただけでは有効化されない。** `PluginManager.discover_and_load()` はプラグインを検出しても `enabled=False` で止め、`hermes plugins enable release-guard` を明示実行して初めてツール・フック・コマンドが登録される。
- **境界 2：profile ごとに `0600` 権限で状態分離される。** `alpha` と `beta` の実行結果はそれぞれの `plugin-data/agent-plugin-release-guard-a1cb51cb/state.json`（権限 `-rw-------`、`.state.json.lock` 付き）へ分かれて保存された。

自動更新の権限境界も `hermes_cli/plugins_auto_update.py` で確認した。既定は `auto_apply: True`（24 時間周期）だが、更新版が**追加権限を要求した**場合や Git 更新で注意判定が出た場合、`_apply_one()` は自動適用せず `needs_review` で停止させてユーザー承認を待つ。

## 3. バックグラウンド事前圧縮（Background Pre-Compaction）実測

長い会話で突然十数秒フリーズする圧縮待ちを解消するため、v1.1.0 は旧 `compression.micro_compact` を廃止し、既定有効の `compression.prepare_ahead`（`agent/compaction/prepared_compaction.py`）へ切り替えた。

トリガー定数は `PREPARE_BAND_RATIO = 0.12`。プロバイダが返した実測 `prompt_tokens` が圧縮閾値の **88%** に達すると、ライブ履歴と prompt cache には一切触れず、コピー上でバックグラウンド要約スレッドを 1 本だけ起動する。プロセス全体の並列上限は `threading.BoundedSemaphore(2)`、失敗時の最短再試行間隔は 60 秒だ。

ローカルの OpenAI 互換 mock サーバ（`scripts/mock_openai_server.py`）で要約遅延を **1,200 ms** に固定し、`threshold_tokens = 5000`（起動線 `4400`）、14 往復 29 メッセージで 4 シナリオを計測した。

| シナリオ | 条件 | 前面ブロック時間 | LLM 呼出回数 | メッセージ数変化 | 実測結果 |
| --- | --- | --- | --- | --- | --- |
| A. 同期ベースライン | `prepare_ahead=False` で直接 `compress()` | **2,373.4 ms** | 1 | 29 -> 5 | 初回補助モデル解決＋1,200 ms 同期要約 |
| B. 事前圧縮ヒット | 裏処理完了（1,245.3 ms）後に新着 2 件追加で閾値到達 | **4.4 ms** | 1 | 31 -> 7 | 先頭のみ置換し、新着の `u-new`/`a-new` は末尾に原文保持 |
| C. 進行中レース待機 | 裏処理開始 400 ms 時点で前面が閾値到達 | **818.5 ms** | 1 | 29 -> 5 | `_await()` で既存スレッドに合流、**二重呼出なし** |
| D. 不一致フォールバック | 裏処理完了後に先頭側 `message_uid` を改変 | **1,227.2 ms** | 2 | 29 -> 5 | 構造不一致を検知し古い要約を破棄、同期圧縮へ退避 |

![Hermes Agent v1.1.2 バックグラウンド事前圧縮 4 シナリオの実測レイテンシ](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/background-precompaction-latency.png)

公式ノートにある「約 0.1 秒」に対し、純粋なメモリ内結合は **4.4 ms** で完了した。実運用で SQLite 保存や UI 再描画を足しても十分その範囲に収まる。

特に評価したいのが**シナリオ C の合流制御**だ。裏処理が終わる前に次のターンが来ても別リクエストを重複発行せず、ウィンドウが一致していればそのまま残り 818.5 ms だけ待って再利用する。また先頭一致の判定には本文テキストではなく永続 `message_uid`・ロール・tool call ID を使うため、プラグインによる本文マスク等で無駄にキャッシュミスしない設計になっており、要約が元履歴より縮まなかった場合に結合を拒む `_no_shrink` 安全装置も入っている。

<figure class="not-prose my-6"><svg viewBox="0 0 820 340" role="img" aria-label="Hermes Agent v1.1.2 バックグラウンド事前圧縮のタイムラインとフォールバック状態遷移" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:820px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor">
  <text x="410" y="24" font-size="14" font-weight="bold" text-anchor="middle" fill="currentColor">バックグラウンド事前圧縮（compression.prepare_ahead）のトリガー帯と 3 経路</text>
  <rect x="20" y="48" width="210" height="62" rx="8" fill="#3b82f6" fill-opacity="0.14" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="125" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">1. 88% 事前圧縮帯に到達</text>
  <text x="125" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">tokens &gt;= threshold x 0.88</text>
  <line x1="230" y1="79" x2="268" y2="79" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="268,74 278,79 268,84" fill="currentColor" fill-opacity="0.55"/>
  <rect x="278" y="48" width="230" height="62" rx="8" fill="#8b5cf6" fill-opacity="0.14" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="393" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">2. 非同期スレッドで要約生成</text>
  <text x="393" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">コピー上で実行・キャッシュ維持</text>
  <line x1="508" y1="79" x2="546" y2="79" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="546,74 556,79 546,84" fill="currentColor" fill-opacity="0.55"/>
  <rect x="556" y="48" width="244" height="62" rx="8" fill="#f59e0b" fill-opacity="0.14" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="678" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">3. 閾値到達で compress()</text>
  <text x="678" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">session と message_uid を検証</text>
  <line x1="678" y1="110" x2="678" y2="146" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5"/>
  <line x1="145" y1="146" x2="678" y2="146" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5"/>
  <line x1="145" y1="146" x2="145" y2="174" stroke="#10b981" stroke-width="1.5"/>
  <line x1="410" y1="146" x2="410" y2="174" stroke="#06b6d4" stroke-width="1.5"/>
  <line x1="678" y1="146" x2="678" y2="174" stroke="#ef4444" stroke-width="1.5"/>
  <rect x="20" y="174" width="250" height="134" rx="8" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-width="1.5"/>
  <text x="145" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">経路 A：ヒット結合（Splice Hit）</text>
  <text x="145" y="220" font-size="10.5" text-anchor="middle" fill="currentColor">完了済み＋UID 構造が一致</text>
  <text x="145" y="242" font-size="10.5" text-anchor="middle" fill="currentColor">先頭を置換、新着末尾は原文維持</text>
  <text x="145" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#10b981">実測ブロック時間：4.4 ms</text>
  <text x="145" y="290" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.75">LLM 呼出 1 回（裏処理 1245 ms）</text>
  <rect x="285" y="174" width="250" height="134" rx="8" fill="#06b6d4" fill-opacity="0.12" stroke="#06b6d4" stroke-width="1.5"/>
  <text x="410" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">経路 B：実行中合流（In-Flight Wait）</text>
  <text x="410" y="220" font-size="10.5" text-anchor="middle" fill="currentColor">裏処理が進行中かつ範囲一致</text>
  <text x="410" y="242" font-size="10.5" text-anchor="middle" fill="currentColor">_await() で合流し二重実行を回避</text>
  <text x="410" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#06b6d4">実測待機時間：818.5 ms</text>
  <text x="410" y="290" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.75">LLM 呼出 1 回（重複課金なし）</text>
  <rect x="550" y="174" width="250" height="134" rx="8" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-width="1.5"/>
  <text x="675" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">経路 C：不一致フォールバック</text>
  <text x="675" y="220" font-size="10.5" text-anchor="middle" fill="currentColor">先頭 UID 変化または縮小せず</text>
  <text x="675" y="242" font-size="10.5" text-anchor="middle" fill="currentColor">古い要約を破棄し同期再実行</text>
  <text x="675" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#ef4444">実測ブロック時間：1227.2 ms</text>
  <text x="675" y="290" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.75">LLM 呼出 2 回（安全な退避）</text>
</svg><figcaption class="text-center text-xs opacity-75 mt-2">agent/compaction/prepared_compaction.py とローカル mock LLM（summary_delay=1200 ms）による実測対照</figcaption></figure>

## 4. 細粒度権限ポリシー（`approvals.tools`）と承認境界

[第 1 回](/ja/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)で最大の注意点だった「`hermes -z` や cron の無人実行では危険コマンドが通りやすい」という課題に対し、v1.1.0〜v1.1.2 は `approval/tool_policy.py` で `approvals.tools` を導入した。

評価はプラグインの `modify` フックと `tool_execution` ミドルウェアが**最終引数を確定させた後**、ツール実行直前の最内層で行われる。判定は純粋な Python コードで完結し、LLM には相談しない。意図的に重複させたルールで五つの境界を実測した。

1. **個別ルールで厳しいルールを緩められない。** `"send_*": ask`、`"send_message": allow`、`"send_message(target=telegram:ops-alert)": allow` を併記しても、結果は厳格優先（`deny > ask > allow`）で **`ask`** になる。
2. **RFC 5322 の複数宛先・表示名すり抜けを阻止。** `to: "ok@a.example, Bob <evil@blocked.example>"` に対し `mcp_gmail_send(to=*@blocked.example): deny` が各宛先と裸アドレスを分解して確実に **`deny`** を返した。
3. **`deny` は `--yolo` でも突破不可。** `tool_policy_block()` は `--yolo` や `approvals.mode: off` でも実行不可と明示して拒否した。
4. **無人実行での `ask` は自動遮断。** 対話端末がない状態で `ask` に該当すると、承認者不在として `BLOCKED` になる。
5. **設定破損時はフェイルクローズ。** 動詞を不正な `read_file: permit_all` に変えると、無制限許可へ落ちるのではなく `read_file` ごとブロックされた。

さらに `ask` 承認の許可キーは正規化引数のハッシュに紐づくため、alice 宛ての送信承認が bob 宛てに流用されることもない。常駐向けの最小設定例は次の通りだ。

```yaml
approvals:
  tools:
    "send_*": ask
    "send_message(target=telegram:blocked-*)": deny
    "mcp_gmail_send(to=*@blocked.example)": deny
    "mcp_gmail_send(to=*@partner.example)": ask
    "terminal": ask
memory:
  write_approval: true
```

![Hermes Agent v1.1.2 approvals.tools 細粒度ポリシー・フェイルクローズ・保留メモリ実測](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/tool-policy-and-pending-memory.png)

あわせて導入された二点のレビュー機能も確認した。
- **記憶書込の保留レビュー（`memory.write_approval: true`）**：実測で `stage_write()` が `<HERMES_HOME>/pending/memory/a7164f58.json` に原子保存され、`/memory pending` または v1.1.2 Desktop のダイアログで承認するまで `MEMORY.md` を汚さないことを確認した。
- **保護対象ファイル書込の diff 承認カード（ソース確認）**：`tui_gateway/contracts/common.py` の `PendingApproval` に、秘密マスク済み unified diff とパスを持つ `file_diff: ApprovalFileDiff` が追加されている。

<figure class="not-prose my-6"><svg viewBox="0 0 820 300" role="img" aria-label="Hermes Agent v1.1.2 Plugin SDK、細粒度権限ポリシー、Skill 失効リストの多層防御パイプライン" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:820px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor">
  <text x="410" y="24" font-size="14" font-weight="bold" text-anchor="middle" fill="currentColor">ツール実行・拡張読込における多層検証パイプライン（v1.1.2）</text>
  <rect x="20" y="54" width="165" height="84" rx="8" fill="#6366f1" fill-opacity="0.14" stroke="#6366f1" stroke-width="1.5"/>
  <text x="102" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">ツール呼出要求</text>
  <text x="102" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">組込ツール / MCP /</text>
  <text x="102" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">hermes_sdk プラグイン</text>
  <line x1="185" y1="96" x2="218" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="218,91 228,96 218,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="228" y="54" width="170" height="84" rx="8" fill="#8b5cf6" fill-opacity="0.14" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="313" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">Hook とミドルウェア</text>
  <text x="313" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">modify / tool_execution</text>
  <text x="313" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">最終引数を書き換え可能</text>
  <line x1="398" y1="96" x2="431" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="431,91 441,96 431,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="441" y="44" width="190" height="104" rx="8" fill="#ef4444" fill-opacity="0.14" stroke="#ef4444" stroke-width="1.8"/>
  <text x="536" y="70" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">approvals.tools 硬質判定</text>
  <text x="536" y="90" font-size="10" text-anchor="middle" fill="currentColor">最終引数で評価・LLM 不介入</text>
  <text x="536" y="106" font-size="10" text-anchor="middle" fill="currentColor">厳格優先：deny &gt; ask &gt; allow</text>
  <text x="536" y="122" font-size="10" text-anchor="middle" fill="currentColor">RFC 5322 分解＋フェイルクローズ</text>
  <line x1="631" y1="96" x2="664" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="664,91 674,96 664,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="674" y="54" width="126" height="84" rx="8" fill="#10b981" fill-opacity="0.14" stroke="#10b981" stroke-width="1.5"/>
  <text x="737" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">実行 / 承認カード</text>
  <text x="737" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">ファイル変更 diff 表示</text>
  <text x="737" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">無人実行の ask は遮断</text>
  <rect x="20" y="182" width="378" height="92" rx="8" fill="#f59e0b" fill-opacity="0.11" stroke="#f59e0b" stroke-width="1.4"/>
  <text x="209" y="206" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">Skill 読込側：失効リスト（revoked-skills.json）</text>
  <text x="209" y="226" font-size="10.2" text-anchor="middle" fill="currentColor">同梱 350 件＋ローカルキャッシュ（repo または sha256 で照合）</text>
  <text x="209" y="246" font-size="10.2" text-anchor="middle" fill="currentColor">導入・更新・導入済みの読込もすべて遮断（--force 不可）</text>
  <rect x="422" y="182" width="378" height="92" rx="8" fill="#06b6d4" fill-opacity="0.11" stroke="#06b6d4" stroke-width="1.4"/>
  <text x="611" y="206" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">記憶・プラグイン側：明示有効化＋保留レビュー</text>
  <text x="611" y="226" font-size="10.2" text-anchor="middle" fill="currentColor">ユーザー導入プラグインは enable 必須・権限拡大更新は needs_review</text>
  <text x="611" y="246" font-size="10.2" text-anchor="middle" fill="currentColor">memory.write_approval: true で pending/memory/ に一時保留</text>
</svg><figcaption class="text-center text-xs opacity-75 mt-2">Hermes Agent v1.1.2 におけるツール実行・Skill 読込・記憶/プラグイン変更の三層境界</figcaption></figure>

## 5. Skill 外部ソース整理と失効リスト（Revoked Skill List）

2026 年 12 月の悪性 Skill キャンペーンを受け、Hermes v1.1.0 は二つの明確な遮断策を打った。

第一に **`skills.sh` と `ClawHub` の完全廃止**（PR [#175162](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175162)、[#175226](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175226)）。`hermes skills install skills-sh/...` および `clawhub/...` はいずれも終了コード `1` で明確に拒否された。なお `hermes skills search --source skills-sh` は廃止メッセージを出しつつ終了コード `0` を返すため、CI で終了コードを見る場合は注意がいる。

第二に **全経路での Skill 失効リスト（`tools/skill_revocation.py`）**。v1.1.2 同梱の `hermes_cli/data/revoked-skills.json` には **350 件**が収録されており、再利用されうる Skill 名ではなく GitHub `repo` と `sha256:` コンテンツハッシュのみで照合する。

ローカルに導入済みの `demo-local-skill`（ハッシュ `sha256:5ff96c89f5ee3b64`）で事後失効を検証したところ、キャッシュ側の `revoked-skills.json` にハッシュを追加した直後から `skill_view("demo-local-skill")` が `revoked: true` で即座に読込を拒否し、理由と削除先パスを表示した（`--force` でも迂回不可）。同梱 350 件の `action` 欄には「過去に実行済みなら削除だけでは不十分で、別端末からパスワードと API キーを更新せよ」という明確な復旧指針まで入っている。

![Hermes Agent v1.1.2 外部 Skill ソース廃止・失効 Skill 読込拒否・hermes machines SSH 登録実測](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/skills-revocation-and-machines.png)

## 6. クロスホスト SSH（`hermes machines`）とその他境界のソース確認

複数マシンを跨ぐ運用向けに、`hermes machines` が `<HERMES_HOME>/gateway-connections.json`（v2 スキーマ）を一元管理し、CLI・Desktop・Webapp およびツールの `device="<id>"` 実行で共有する仕組みが整った。

隔離環境での実測では、`machines add`（`--no-test` / `--no-agent` / `--description`）、`deny` / `allow` による `agentExec` 即時切替、`remove` の全手順が正常に永続化された。範囲外ポート `99999` は終了コード `1` で拒否され、`-oProxyCommand=id` のような SSH オプション注入文字列も引数解析段で終了コード `2` として弾かれた。

モバイルアプリや長時間切断、デスクトップ UI に関わる次の 4 点は、捏造を避け**ソースコードと公式リリースノートで確認した境界**として整理する。

- **回線切断からの復帰（6 時間窓）**：`tui_gateway/methods_session.py` と `session_reaper.py` で切断トランスポートを切り離しつつ実行中ターンを維持し、再接続時に `last_seen` 以降のリングバッファを再送する（アイドル回収は 300 秒周期）。
- **`/goal` 既定 250 ターン**：`apps/docs/.../goals.md` で `goals.max_turns: 250` を確認。上限で自動一時停止し `/goal resume` または `/goal clear` を待つ。従量課金では 30〜50 程度へ下げておくのが無難だ。
- **v1.1.1 モバイルログイン ID ヘッダ修正（PR [#175946](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175946)）**：v1.1.0 がレスポンス本文へ入れた `login_id` により既存 Android のログイン失敗・iOS のトークン更新停止が発生したため、v1.1.1 で HTTP レスポンスヘッダへ戻した。アプリ更新なしで復旧するが、`User-Agent` を書き換えるプロキシ経由のゲートウェイ間接続では再ログインが必要になる場合がある。
- **v1.1.2 繰り返しタスク提案カードの試験導入（PR [#176049](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F176049) 他）**：完了後に定期実行を提案するカードは、現時点では**利用統計共有をオンにした新規導入の 50%** に限定したトライアルで、既存環境やチャット連携側には出ない。

## 7. まとめ：いまどう選ぶか

シリーズ 5 回を通じて、主要オープンソース Personal Agent の住み分けはかなり鮮明になった。

- [OpenClaw](/ja/blog/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/) はチャネル数と機能幅で依然トップだが、常駐メモリと設定の重さも最大級。
- [CowAgent 2.3.1](/ja/blog/cowagent-2-3-1-sandbox-background-tasks-sync-guests/) は WeChat 圏、`bwrap` サンドボックス、ゲスト共有の完成度が高い。
- **Hermes Agent v1.1.2** はこれまで弱点だった実運用上の穴をまとめて埋めた。事前圧縮が会話切替を 4.4 ms に抑え、`approvals.tools` が無人運用と宛先単位の安全境界をコードで固定し、350 件の失効リストと完全依存ピンがサプライチェーン攻撃に正面から応えている。

導入するなら、`git clone` と `uv sync --frozen` で Python 3.14 環境を作り、`display.prompt_suggestions` と `goals.max_turns` を予算に合わせて絞り、外部送信・メール・ターミナルに `approvals.tools` を敷いたうえで、日常の定型処理を `TestHost` 付きの `hermes_sdk` プラグインへ切り出す流れが一番無理がない。
