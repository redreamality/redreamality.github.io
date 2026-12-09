---
title: "Codex CLI 0.174 実測：exec は承認を never に書き換えなくなり、読取専用スレッドは resume しても書込可にならず、Linux サンドボックスはシンボリックリンクの別名を正しく扱う"
description: "OpenAI Codex CLI 0.174.0（2026-12-04）は無人実行時の承認を変えた。codex exec は設定どおり on-request で動き、exec resume はスレッドに保存されたポリシーと reviewer を引き継ぐ。読取専用スレッドは繰り返しコールド resume しても書込可に戻らない。Linux サンドボックスは、書込許可が祖先ディレクトリへのシンボリックリンクでも deny と読取専用を保つ。TUI は OpenAI モデルに Auto の推論サマリーを既定で要求する。本稿は 0.172.0、0.173.0、0.174.0 で exec の承認、resume の継承、読取専用 resume、bwrap のマウント、リクエストのフィールドを実測し、Claude Code、Gemini CLI、OpenCode、pi の無人実行時の承認と比べる。"
author: Remy
pubDate: 2026-12-06T09:30:00+08:00
lang: ja
translatedFrom: codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - security
  - developer-tools
series: agent-harness
---

**結論から：** Codex CLI 0.174.0（2026-12-04 リリース、北京時間）で注意すべきは三つの権限まわりの挙動だ。[1] 一つ目、`codex exec` は承認ポリシーを黙って `never` に書き換えなくなった。config に `approval_policy` がないか `on-request` のとき、0.172 は exec の中で `never` を強制していた。0.174 は設定どおり `on-request` で動き、stderr に WARNING を出し、昇格の要求はその場で拒否する。`exec resume` もスレッドに保存されたポリシーと reviewer を引き継ぐようになった。二つ目、読取専用スレッドを続けてコールド resume しても書込可にならない。この穴は 0.172 と 0.173 の両方で再現できた。三つ目、Linux サンドボックスで、書込許可が祖先ディレクトリへのシンボリックリンクでも、deny と読取専用のマウントが覆われなくなった。加えて、TUI は OpenAI モデルの新しいチャットで `summary: "auto"` の推論サマリーを要求するようになり、`/config` で Concise、Detailed、None に変えられる。

上げるべきか：スクリプトや CI で `codex exec` を動かしている人、エージェントに読取専用や deny のルールを設定している人は上げたほうがいい。ただし先に下の表の 1 行目を読んでほしい。

| 今の状況 | やること |
| --- | --- |
| アップグレードしたい | `npm i -g @openai/codex@0.174.0`。`codex --version` が `codex-cli 0.174.0` を表示する |
| CI やスクリプトで `codex exec` を動かし、config に `approval_policy` がない | 0.172 と同じ動きを保つなら、config かコマンドラインで `approval_policy = "never"` を指定する。昇格を審査させたいなら `approvals_reviewer = "auto_review"` にする |
| 長いタスクを `codex exec resume` で続けている | 最初の実行時のポリシーと reviewer がスレッドについて回る。変えるときは resume に `-c approval_policy=…` を付ける。新しい値はスレッドに保存される |
| `-s read-only` で読取専用の作業をし、既定がカスタムの `[permissions.*]` profile | 上げる。0.172 と 0.173 では 2 回目のコールド resume 以降に書込可になり、コマンドが本当にプロジェクトへ書き込める |
| Linux でシンボリックリンクのパスを書込許可に書いている | 上げる。別名が祖先を指し、そのパスが他の許可より後に並ぶと、0.172 と 0.173 では deny と読取専用が効かない |
| TUI で OpenAI モデルを使い、推論サマリーが要らない | `/config` → **Sessions** → **Reasoning summary** で **None** を選ぶか、config に `model_reasoning_summary = "none"` と書く。新しいチャットにだけ効く |
| 自前の Responses 互換ゲートウェイを使っている | 0.174 は新しいヘッダー `x-codex-exclude` と `x-codex-exclude-stream-fields` を送る。知らないゲートウェイは無視してよい |
| `codex --cloud` を試したい | ChatGPT アカウントでのサインインが必要。API キーだけだとエラーで終了する |

<figure class="not-prose my-6"><svg viewBox="0 0 780 286" role="img" aria-label="codex exec はどの承認ポリシーを使うか（0.172.0 と 0.174.0 で実測）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:780px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">codex exec はどの承認ポリシーを使うか（0.172.0 と 0.174.0 で実測）</text><rect x="10.0" y="40.0" width="760.0" height="24.0" rx="3" fill="#3b82f6" fill-opacity="0.16"/><text x="18.0" y="56.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">ケース</text><text x="268.0" y="56.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.172.0</text><text x="518.0" y="56.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.174.0</text><rect x="10.0" y="66.0" width="760.0" height="38.0" rx="2" fill="#3b82f6" fill-opacity="0.06"/><text x="18.0" y="81.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">新規スレッド、config 未設定か on-reques</text><text x="18.0" y="95.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">t、承認者は人</text><rect x="262.0" y="68.0" width="246.0" height="34.0" rx="3" fill="#f59e0b" fill-opacity="0.14"/><text x="268.0" y="81.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">never に強制：昇格を求めるなと指示</text><rect x="512.0" y="68.0" width="256.0" height="34.0" rx="3" fill="#10b981" fill-opacity="0.14"/><text x="518.0" y="81.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">on-request、stderr に WARNING。昇格要求は</text><text x="518.0" y="95.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">即拒否</text><rect x="10.0" y="106.0" width="760.0" height="38.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="121.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">on-request + approvals_reviewer =</text><text x="18.0" y="135.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">auto_review</text><text x="268.0" y="121.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">on-request、reviewer サブエージェントが</text><text x="268.0" y="135.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">審査</text><text x="518.0" y="121.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">同じ</text><rect x="10.0" y="146.0" width="760.0" height="24.0" rx="2" fill="#3b82f6" fill-opacity="0.06"/><text x="18.0" y="161.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">コマンドラインの -c approval_policy=…</text><text x="268.0" y="161.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">フラグの値</text><text x="518.0" y="161.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">フラグの値をスレッドに保存</text><rect x="10.0" y="172.0" width="760.0" height="38.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="187.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">exec resume、上書きなし</text><rect x="262.0" y="174.0" width="246.0" height="34.0" rx="3" fill="#f59e0b" fill-opacity="0.14"/><text x="268.0" y="187.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">保存済みポリシーを使わない（config の n</text><text x="268.0" y="201.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">ever に従う）</text><rect x="512.0" y="174.0" width="256.0" height="34.0" rx="3" fill="#10b981" fill-opacity="0.14"/><text x="518.0" y="187.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">保存済みのポリシーと reviewer を引き継ぐ</text><rect x="10.0" y="212.0" width="760.0" height="24.0" rx="2" fill="#3b82f6" fill-opacity="0.06"/><text x="18.0" y="227.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">exec resume -c approval_policy=never</text><text x="268.0" y="227.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">never</text><text x="518.0" y="227.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">never。以降の resume も never</text><text x="10.0" y="256.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">どちらの版でも昇格コマンドは実行されない。違いはモデルへの指示で、0.174 は約 3.6 KB の Escalation Requests 節を足すので、モデ</text><text x="10.0" y="271.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">ルは申請してから拒否される。</text></svg></figure>

## 0.173 と 0.174 で変わったこと

0.173.0 は 2026-12-02、0.174.0 はその 2 日後に出た。このシリーズの記録にある前回の正式版は 0.172.0 なので、二つをまとめて見る。[1][2] harness の挙動に関わるのは次の項目だ。

- **exec の承認（#63515）。** 新しいスレッドは設定の承認を使う。resume と fork は元スレッドの承認ポリシーと reviewer をそれぞれ引き継ぐ。人による承認が必要なとき、exec は stderr で警告し、対話的な承認要求をそのまま拒否する。
- **読取専用の resume（#64829）。** 何度コールド resume しても読取専用のまま。
- **シンボリックリンクの別名（#64415、#64416）。** 同じディレクトリにシンボリックリンクや junction でも到達できる場合、Linux と Windows のサンドボックスがファイルシステム制限をかける。
- **推論サマリー（#62903、#62904、#62905）。** TUI は OpenAI provider に既定で `auto` を送り、`/config` の Sessions ページに選択肢が加わった。concurrent reasoning summaries は安定版になり、既定でオン。
- **リクエストヘッダー（#62863、#63461）。** Responses API にツール一覧を返さないよう求め、ストリームの早い段階で推論の暗号文を送らないよう求める。
- **Cloud と TUI。** `codex --cloud` と `codex resume --cloud` が加わり、`--env <ENV_ID>` で環境を選べる。Agent Command Center はローカルと Cloud のタスクを一緒に並べる。`/status` はタブ付きのレポートになり、現在のチャットで確定した権限が見える。
- **その他。** リモートプラグインのインストール前にアーカイブのダイジェストと署名を検証する（#63487、#63489）。カスタムの HTTPS ゲートウェイは `/models` からモデル一覧を埋められる（#63807）。サブエージェントは非同期メッセージを個別に有効化できる（#63069）。0.173 では MCP 接続の共有が既定になり、`PreToolUse` フックが `onFailure: block` を受け付ける。

![三つの版をそれぞれ別ディレクトリに入れた。0.174 の resume --help には --cloud と --env が増え、API キーだけだと codex --cloud はエラーで終了する](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/install-versions-cloud.webp)

## codex exec は承認の設定に従うようになった

まず 0.172 の動きから。`codex exec` は非対話なので、誰も「承認」を押せない。そのため承認者があなた自身のとき、ポリシーを `never` に強制していた。PR #63515 は、exec が「could force the approval policy to `never`」、つまり新しいスレッドの設定も resume 時の保存済みポリシーも上書きしていたと書いている。[3] `approval_policy` のない config で三つの版を動かすと、0.172 と 0.173 の起動バナーは `approval: never`、0.174 は `approval: on-request` だった。config に `approval_policy = "on-request"` と明記しても同じで、0.172 は `never` のまま。0.172 が指定どおりに動くのは二つの場合だけだった。コマンドラインの `-c approval_policy=…` と、`approvals_reviewer = "auto_review"` だ。

0.172 のやり方にも理由はある。非対話モードで本物の承認待ちを出しても誰も押さないので、タスクは止まる。`never` にすれば少なくとも最後まで走る。問題は、この書き換えが黙って起きることだ。config は `on-request`、バナーは `never`、ログには理由が出ない。調べる人は自分の設定が読み込まれていないと思い込みやすい。0.174 は設定を尊重し、「ここでは誰も承認できない」という結果をはっきり伝える。WARNING は stderr に出て、拒否された要求はセッション履歴に残る。私は後者のほうがいいと思う。ルールと挙動が一致していて、問題が起きても見える。

この違いは、モデルが受け取るルールを変える。0.172 がモデルに送る権限の説明には「Approval policy is currently never. Do not provide the `sandbox_permissions` for any reason, commands will be rejected.」という一文があり、節全体で 499 バイトだ。0.174 はこれを「Escalation Requests」という節に置き換え、`sandbox_permissions` と `prefix_rule` を付けてサンドボックス外の実行を申請する方法をモデルに教える。この節は 4,132 バイトある。同じプロンプトで最初のリクエスト本文は 38,979 バイトから 42,612 バイトに増え、増えた 3,633 バイトはすべてこの節だ。

つまりアップグレード後、同じ CI ジョブの進み方が変わる。0.172 ではモデルは昇格できないと知っていて、サンドボックスの中で工夫する。0.174 ではモデルは申請してよいと言われる。実際に申請すると exec には承認する人がいないので、要求はその場で拒否され、そのツール呼び出しは無駄になる。下のスクリーンショットは、ワークスペースの外に `touch` でファイルを作る昇格をモデルに申請させた結果だ。どちらの版も実行しないが、拒否の場所が違う。0.172 はポリシー層で断り、0.174 では承認要求が失敗する。

![config に approval_policy がないとき：0.172 は approval: never でポリシーが昇格を拒否、0.174 は on-request で WARNING を出してから approval request failed で拒否](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/exec-approval-default.webp)

0.174 の WARNING は選択肢をはっきり示している。そのターンを TUI で実行する、resume で reviewer を `auto_review` に変える、ポリシーを `never` にする、の三つだ。[4] `approvals_reviewer = "auto_review"` も試した。どちらの版も昇格を審査用のサブエージェントに渡し、それは `low` effort、読取専用サンドボックス、3 つのツールでリクエストを 4 回続けて送った。テスト用のモデル側が正しい JSON を返さなかったので、exec は「Automatic approval review failed: guardian assessment was not valid JSON」と報告し、コマンドは実行されなかった。審査の失敗を拒否として扱うのは正しい既定だ。

CI では `approval_policy` を明記し、既定値に頼らないことを勧める。サンドボックス内の自動実行だけでよければ `never`。たまに昇格が必要で人が見張りたくないなら `auto_review` にし、昇格ごとに数回のモデルリクエストが増えるコストを受け入れる。harness の既定値がどう請求額に変わるかは、本サイトの [Control the Harness, Control the Cost](/blog/control-the-harness-control-the-cost/)（英語版）を参照してほしい。

## exec resume はスレッドに保存されたポリシーを引き継ぐ

二つ目の変化は `codex exec resume` にある。config を `approval_policy = "never"` にし、最初の実行ではコマンドラインで `on-request` と `auto_review` を指定し、そのあと上書きなしで resume した。0.172 は最初の resume で `never` に戻り、スレッドに保存した設定は使われなかった。0.174 は最初の resume でも `on-request` のままだった。次に resume で `-c approval_policy='"never"'` を明示すると、0.174 はその値をスレッドに保存し、次の上書きなしの resume も `never` だった。

![config は never、最初の実行はコマンドラインで on-request：0.172 は resume で never に戻り、0.174 は resume で never を明示するまで on-request を引き継ぐ](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/exec-resume-inherit.webp)

同じリリースの TUI 側の変更も同じ考え方だ。0.174 では `resume --approve-for-me` が最初に開いた会話にだけ効き（#63589）、`/new` やその後の resume は通常の起動設定に戻る。スレッドの権限はスレッドについて回り、今いるディレクトリの config にはついて回らない。利点は、一つのタスクが最初から最後まで同じルールで動くこと。代償は、config を直しても古いスレッドは変わらないこと。変えたいなら resume で明示的に上書きする。

0.173 の修正（#62585、#62614）は別の場面を扱っている。すでに動いているスレッドは、設定の再読み込み、サインイン、サインアウトのときに、新しい承認要件と Guardian ポリシーを受け取る。[2] Guardian は上で出てきた審査用サブエージェントのことだ。まとめると、コールド resume はスレッドに保存した設定を引き継ぎ、動作中のスレッドは設定の再読み込み時に管理者の新しいルールに従う。二つのルールが扱うのは別のことなので、混同しないこと。

## 読取専用スレッドは resume しても書込可にならない

いちばんアップグレードしたい理由はこれだ。PR #64829 の説明はこうだ。コールド resume のとき、Codex は読取専用 profile を、現在の設定から計算した具体的な読取パスと一緒にスレッドへ保存する。次のコールド resume で、具体的なパスを持つその profile は「そのまま再利用できる」条件を満たさなくなり、スレッドは既定の書込可 profile に戻ってしまう。[5]

既定に `default_permissions = "dev"`（`[permissions.dev]` は `:workspace` を継承し、deny を一つ追加）を使った。`codex exec -s read-only` でスレッドを開き、`exec resume --last` を 3 回続け、毎回モデルに新しいファイルを `touch` させた。0.172 は最初の 2 回が `sandbox: read-only` で、`touch` は 1 で終わる。3 回目にバナーが `workspace-write` になり、`touch` が成功して、プロジェクトに `ro-172-2.txt` と `ro-172-3.txt` ができた。0.173 も同じ結果。0.174 は 4 回とも読取専用で、ファイルは一つもできなかった。

<figure class="not-prose my-6"><svg viewBox="0 0 760 240" role="img" aria-label="読取専用スレッドを続けてコールド resume（default_permissions が書込可のカスタム profile）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">読取専用スレッドを続けてコールド resume（default_permissions が書込可のカスタム profile）</text><text x="170.0" y="56.0" font-size="11" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">exec -s read-only</text><text x="330.0" y="56.0" font-size="11" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">resume ①</text><line x1="238.0" y1="84.0" x2="256.0" y2="84.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/><path d="M256.0,84.0 L250.6,86.6 L250.6,81.4 z" fill="currentColor" fill-opacity="0.4"/><text x="490.0" y="56.0" font-size="11" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">resume ②</text><line x1="398.0" y1="84.0" x2="416.0" y2="84.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/><path d="M416.0,84.0 L410.6,86.6 L410.6,81.4 z" fill="currentColor" fill-opacity="0.4"/><text x="650.0" y="56.0" font-size="11" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">resume ③</text><line x1="558.0" y1="84.0" x2="576.0" y2="84.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/><path d="M576.0,84.0 L570.6,86.6 L570.6,81.4 z" fill="currentColor" fill-opacity="0.4"/><text x="10.0" y="90.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.172.0</text><rect x="96.0" y="68.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="164.0" y="89.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">読取専用</text><rect x="256.0" y="68.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="324.0" y="89.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">読取専用</text><rect x="416.0" y="68.0" width="142.0" height="32.0" rx="5" fill="#ef4444" fill-opacity="0.18" stroke="#ef4444" stroke-opacity="0.55"/><text x="484.0" y="89.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">書込可 ✗</text><rect x="576.0" y="68.0" width="142.0" height="32.0" rx="5" fill="#ef4444" fill-opacity="0.18" stroke="#ef4444" stroke-opacity="0.55"/><text x="644.0" y="89.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">書込可 ✗</text><text x="10.0" y="134.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.174.0</text><rect x="96.0" y="112.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="164.0" y="133.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">読取専用</text><rect x="256.0" y="112.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="324.0" y="133.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">読取専用</text><rect x="416.0" y="112.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="484.0" y="133.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">読取専用</text><rect x="576.0" y="112.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="644.0" y="133.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">読取専用</text><text x="10.0" y="168.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• resume ① は読取専用 profile を、現在の設定から計算した具体的な読取パスと一緒に保存する。</text><text x="10.0" y="186.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 0.172 は resume ② でその profile をそのまま使えないと判断し、書込可の既定に戻る。touch が成功し、ファイルが本当にできる。</text><text x="10.0" y="204.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 0.174 は現在の設定から読取許可を作り直し、書込は無効、ネットワークは制限のまま、両方の deny も残す。</text><text x="10.0" y="222.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 既定が sandbox_mode = &quot;workspace-write&quot; だけのときは、0.172 でも 4 回とも読取専用のままだった。</text></svg></figure>

![4 回の exec のバナーと touch の結果：0.172 は 3 回目から workspace-write になり 2 つのファイルを書く。0.174 は 4 回とも read-only](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/read-only-repeated-resume.webp)

細かいが大事な点がある。0.172 が書込可になったあとも、履歴にある権限の説明は `sandbox_mode` is `read-only` のままで、そのターンの環境コンテキストにある `permission_profile` にはプロジェクトへの書込権限がすでに載っている。モデルは食い違う二つの説明を読み、実際の実行は後者に従う。

自分のスレッドが影響を受けたか確かめる方法は二つある。`codex exec resume` は起動のたびに `sandbox:` の行を出すので、スクリプトで期待値と比べればよい。TUI では `/status` を開き、Configuration タブの **Permissions** を見る。config の `default_permissions` がカスタム profile を指していて、読取専用スレッドをよく resume するなら、アップグレード後にそうしたスレッドは新しく開き直したほうがいい。古いスレッドに保存済みの profile が自然に直るとは考えないこと。

条件もはっきりさせておく。既定が `sandbox_mode = "workspace-write"` だけのときは、0.172 でも 4 回とも読取専用のままで、再現しなかった。問題が出るのは既定がカスタムの permissions profile のときだけだ。0.174 の直し方は、そのまま再利用できない読取専用 profile に出会ったら、現在の設定から読取許可を作り直すというもの。書込は無効のまま、ネットワークは制限のまま、保存済み profile と現在の設定の両方の deny も残す。

## Linux サンドボックスとシンボリックリンクの別名

Codex は Linux で bwrap（bubblewrap、mount namespace でサンドボックスを組むツール）を使い、許可を一つずつマウントに変える。書込可のディレクトリは書込可の bind に、読取専用のディレクトリは読取専用のマウントに、deny のパスは遮蔽で覆う。マウントには順序があり、後のマウントが前のものを覆う。0.172 は許可を書かれたパスの順に並べる。シンボリックリンクが絡むと、子ディレクトリを先にマウントし、その祖先を後にマウントすることがある。祖先の書込可 bind は、子にすでに置いた読取専用と deny のマウントをまとめて覆ってしまう。[6]

パスで並べるのはもともと筋のいいやり方だ。シンボリックリンクがなければ、親のパスは必ず子のパスの接頭辞になり、辞書順で自然に親が先に来る。シンボリックリンクはこの前提を崩す。`…/aliases/outer` の実体は `w5` で、`inner` が指す `w5/data` の祖先なのに、そのパス文字列 `w5/nested/…` は `w5/inner` より後に並ぶ。0.174 は書込許可をまず実際のマウント先に解決し、マウント先でまとめ、それぞれ一度だけ、親を先にマウントする。別名の下に書かれた deny も実パスに対応づけ、読取専用のマウントの後に置く。各書込 bind の下にある読取専用マウントは掛け直し、より深いパスに明示された書込許可は残す。

`codex sandbox -P <profile> -C <dir> -- <cmd>` は、モデルなしでサンドボックス内にコマンドを一つ実行する。PR の回帰テストの配置をまねて profile を作った。`outer` は祖先ディレクトリ `w5` へのシンボリックリンク、`inner` は `w5/data` へのシンボリックリンクで、どちらも書込可。`data/private` は実パスで deny、`inner/nested/readonly` は読取専用（`$W` はテスト用ディレクトリ）：

```toml
[permissions.alias.filesystem]
"/" = "read"
"$W/sbx/w5/nested/deep/aliases/outer" = "write"   # -> $W/sbx/w5
"$W/sbx/w5/inner" = "write"                       # -> $W/sbx/w5/data
"$W/sbx/w5/data/private" = "deny"
"$W/sbx/w5/inner/nested/readonly" = "read"
```

そのうえで `data` の中で同じ確認スクリプトを動かす。`private/secret` と `sibling` を読もうとし、`nested/readonly/keep` に追記し、`sibling2` を作る。

<figure class="not-prose my-6"><svg viewBox="0 0 760 334" role="img" aria-label="Linux サンドボックスがシンボリックリンクの別名をマウントする順序（codex sandbox、bwrap で実測）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Linux サンドボックスがシンボリックリンクの別名をマウントする順序（codex sandbox、bwrap で実測）</text><text x="10.0" y="46.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">許可：outer（祖先 w5 へのリンク）書込；inner（w5/data へのリンク）書込；data/private 読取禁止；inner/nested/readonly</text><text x="10.0" y="61.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">読取のみ</text><rect x="10.0" y="78.0" width="362.0" height="196.0" rx="5" fill="#ef4444" fill-opacity="0.08" stroke="#ef4444" stroke-opacity="0.55"/><text x="20.0" y="98.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.172.0：書かれたパスの順に並べる</text><rect x="20.0" y="114.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="28.0" y="130.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">① 書込 bind …/w5/inner → data（辞書順で先）</text><rect x="20.0" y="144.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="28.0" y="160.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">② data に private の遮蔽と readonly の読取専用</text><rect x="20.0" y="174.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="28.0" y="190.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">③ 書込 bind …/aliases/outer → w5（祖先、後）</text><rect x="20.0" y="204.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="28.0" y="220.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">④ ③ が w5 全体を書込可で再マウントし ② を覆う</text><rect x="20.0" y="238.0" width="342.0" height="26.0" rx="4" fill="#ef4444" fill-opacity="0.22"/><text x="28.0" y="255.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">結果：private/secret が読める、readonly/keep に追記できる</text><rect x="388.0" y="78.0" width="362.0" height="196.0" rx="5" fill="#10b981" fill-opacity="0.08" stroke="#10b981" stroke-opacity="0.55"/><text x="398.0" y="98.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.174.0：解決後の実ディレクトリでまとめる</text><rect x="398.0" y="114.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="406.0" y="130.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">① 解決：outer → w5、inner → w5/data</text><rect x="398.0" y="144.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="406.0" y="160.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">② 親を先に：w5、次に w5/data を bind</text><rect x="398.0" y="174.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="406.0" y="190.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">③ 書込 bind の後に、実パスで読取専用と遮蔽を再適用</text><rect x="398.0" y="204.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="406.0" y="220.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">④ ② の遮蔽と読取専用が残る</text><rect x="398.0" y="238.0" width="342.0" height="26.0" rx="4" fill="#10b981" fill-opacity="0.22"/><text x="406.0" y="255.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">結果：secret は読めず keep は書けない、sibling2 は書ける</text><text x="10.0" y="300.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">条件：書込許可の一つが祖先ディレクトリへのリンクで、そのパスが他の許可より後に並ぶこと。普通の workspace-write と .git、別</text><text x="10.0" y="315.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">名側に書いた deny は 0.172 でも問題なし。</text></svg></figure>

![同じ profile：0.172 は private/secret を読めて readonly/keep に追記できる。0.174 は両方を拒否し、sibling2 は書ける](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/sandbox-symlink-alias.webp)

0.172 と 0.173 は `private/secret` を読め、`readonly/keep` に `changed` の行を追記した。0.174 は両方を拒否し、`sibling2` は書けた。`outer` を `/` へのリンクにしても結果は同じだった。

この穴が開く条件は、リリースノートの見た目より狭い。よくある書き方を三つ試した。`:workspace` にプロジェクトの親ディレクトリへの書込可リンクを加え、`.git/config` に書けるかを見る。同じ配置で `secrets` ディレクトリを実パスで deny する。deny と読取専用を別名のパスの下に書く。0.172 はこの三つをすべて正しく防いだ。慌てる必要はないが、Linux で `~/work` のようなシンボリックリンクを書込許可に書く習慣があるなら、上げるのが正しい。Windows の junction の修正（#64416）は試していない。

同じコマンドで自分の profile も確かめられる。config の profile 名を `-P` に渡し、プロジェクトで deny のファイルを読み、読取専用のファイルに書くコマンドを動かす。下の例は、profile が `secrets/` を読取禁止にし、`.git` を読取専用にしている前提だ：

```bash
codex sandbox -P <あなたの profile> -C ~/work/project -- sh -c 'cat secrets/.env; echo x >> .git/config'
```

どちらも失敗するはずだ。成功したほうがあれば、そのルールはあなたのパス配置では効いていない。モデルに見つけてもらう前に、自分で見つけておくこと。

## 推論サマリー：TUI の既定は Auto

推論サマリーは、モデルが推論している間に Responses API が返す短い要約文で、TUI はこれでモデルが何を考えているかを表示する。0.172 の TUI はターンを送るときにこの設定を付けておらず、PR #62904 によると、ユーザーが選んでいないのに OpenAI 側で `concise` が使われることがあった。[7] 0.174 は OpenAI provider に既定で `auto` を送る。OpenAI の推論ガイドによれば、`auto` はそのモデルが対応する最も詳しい要約器を使うという意味だ。[11] TUI の利用者にとっては、config でこのキーを探す必要がなくなり、新しいチャットでは最初からモデルの考えが見え、不要なら切ればよい、という変化になる。

各実行の最初のリクエストを見た。TUI と組み込みの `openai` provider では、0.172 の `reasoning` は `{"effort": "medium"}` だけ。0.174 は `{"effort": "medium", "summary": "auto"}` で、さらに `stream_options: {"reasoning_summary_delivery": "sequential_cutoff"}` が付く。後者が #62903 で既定オンになった concurrent reasoning summaries だ。カスタム provider では、どちらの版の TUI も `summary` を送らない。`codex exec` も既定では送らない。config に `model_reasoning_summary = "detailed"` と書くと、両方の版の exec が `summary: "detailed"` を送るが、`sequential_cutoff` を付けるのは 0.174 と組み込みの `openai` provider の組み合わせだけだった。[8]

![各実行の最初の /responses リクエスト：summary auto と sequential_cutoff を持つのは 0.174 の TUI と openai provider だけ。カスタム provider はどちらの版も持たない。0.174 は両方の provider に二つの exclude ヘッダーを送る](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/request-reasoning-fields.webp)

選択肢は `/config` の **Sessions** ページにあり、Auto、Concise、Detailed、None の四つ。None を選ぶと config に `model_reasoning_summary = "none"` が書かれる。今のチャットの次のターンはまだ `auto` を送り、`/new` の後のリクエストからは `summary` が消える。選択肢の説明にある「for new chats」はこのことだ。

![0.174 TUI の /config → Sessions → Reasoning summary：Auto（既定）、Concise、Detailed、None](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/tui-config-reasoning-summary.webp)

同じページには **Collapse turn details** もあり、既定でオン、ツール呼び出しを 1 行の要約にたたむ。会話の中でツールの出力を全部見たいならオフにする。config では `[tui] collapse_turn_details = false` になる。

![/config の Sessions ページ：Reasoning summary は Auto (default)、その下に Collapse turn details](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/tui-config-sessions.webp)

## 新しい二つの exclude ヘッダー

0.174 はすべての Responses リクエストに二つのヘッダーを付ける。組み込み provider にもカスタム provider にも送る。

- `x-codex-exclude: tools,usage.attribution`。#62863 で追加され、リクエストに含まれるツール一覧をレスポンスのイベントで返さないようサーバーに求める。今回のリクエストのツール一覧は 9,208 バイトあり、毎ターン返してもらう意味は薄い。
- `x-codex-exclude-stream-fields: delta.sequence_number,reasoning.added.encrypted_content`。#63461 で追加された。推論の再生には完了した項目の暗号文だけがあればよく、項目が追加された時点の分は送らなくてよい、というのが理由だ。provider に設定した値が優先され、空にすると無効になる。[9]

0.172 と 0.173 はどちらもこの二つを送らない。自前のゲートウェイが知らないヘッダーなら、普段どおり応答すればよい。ゲートウェイがレスポンスで返される `tools` を記録や課金に使っているなら、アップグレード後も OpenAI 側がそれを返すか確かめること。

## /status と Cloud

`/status` は Overview、Configuration、Session の三つのタブを持つウィンドウになった。Configuration タブの **Permissions** の行には、現在のチャットで確定した権限、たとえば `Workspace (Ask for approval)` が出る。スレッドの本当の権限を知りたいとき、config を読むよりこちらのほうが確かだ。上の二つの節で見たとおり、スレッドの権限は config と食い違うことがある。

![0.174 /status の Configuration タブ：Model provider、Directory、Permissions: Workspace (Ask for approval)](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/tui-status-permissions.webp)

Cloud 用の `--cloud` と `--env` は `codex` と `codex resume` のヘルプに載っている。API キーだけのとき、`codex --cloud` は「Error: Sign in with ChatGPT and reopen Codex to use Cloud.」と出して終了コード 1 で終わる。Cloud の環境そのものについては、本サイトの [Codex Moves to the Cloud](/blog/openai-devday-codex-cloud-security-agents-api-2026/)（英語版）で扱った。

## 他の harness は無人実行時の承認をどう扱うか

「誰が承認するのか」は、無人実行ではどの harness も答えなければならない問いだ。下の表は `--help` で見える選択肢だけを並べた（2026-12-06 に確認した版）。

| Harness | 無人実行で承認が必要な操作の扱い |
| --- | --- |
| Codex CLI 0.174.0 | `codex exec` は設定どおり。`on-request` で承認者が人なら WARNING を出して対話的な承認を拒否する。`auto_review` は審査用サブエージェントに渡す。`never` はモデルに申請させない |
| Claude Code 2.1.337 | `claude -p` に `--permission-prompts host` か `none`。`none` では承認を求める操作はすべて自動で拒否され、残りは `--permission-mode`（`acceptEdits`、`auto`、`bypassPermissions`、`manual`、`dontAsk`、`plan`）が決める |
| Gemini CLI 0.72.0 | `--approval-mode default`、`auto_edit`、`yolo`、`plan`。`plan` は読取専用。サンドボックスは別の `-s` で有効にする |
| OpenCode 2.4.5 | `opencode run --auto` は、明示的に deny されていない権限をすべて自動承認する |
| pi 1.8.0 | `--help` に承認やサンドボックスの選択肢はない |

結果がいちばん近いのは、Codex 0.174 と Claude Code の `--permission-prompts none` だ。承認を求める操作はすべて拒否され、それ以外はポリシーに従う。違いは既定値にある。Claude Code では `none` を明示的に選ぶ必要がある。Codex 0.174 は承認者があなた自身のとき自動でそうし、WARNING で知らせる。ループと権限層の分担は [エージェント・ハーネス・パターン：Claude Codeのコアループから学ぶ教訓](/ja/blog/inside-claude-code-agent-harness/) を参照してほしい。サンドボックスで何を閉じ込められ、何を閉じ込められないかは、[Sandboxing Is Not Enough](/blog/sandboxing-not-enough-rogue-agents-authority/)（英語版）でもっと長く論じている。

## おすすめの設定

CI 用の `codex exec` では、承認ポリシーを固定する。

```toml
# ~/.codex/config.toml、または -p で渡す profile
approval_policy = "never"          # サンドボックス内だけで自動実行
# approvals_reviewer = "auto_review"  # 昇格が必要なときは審査用サブエージェントを使う
```

読取専用のレビュー作業は引き続き `-s read-only` で動かす。何度 resume しても本当に安定するのは 0.174 からだ。config を変えて古いスレッドにも反映したいときは、resume で `-c approval_policy=…` を明示する。Linux の書込許可は、シンボリックリンクではなく実パスで書く。TUI で推論サマリーが要らなければ、`/config` で None を選ぶ。

移行の順番としては、まず CI ジョブを一つだけ 0.174 にして、三つを確かめる。起動バナーの `approval:` と `sandbox:` の行が望む値か。stderr にあの WARNING が出るか。セッション履歴に `approval request failed` で拒否されたツール呼び出しがないか。三つとも問題なければ全体を切り替える。自前のゲートウェイを使っているなら、新しい二つの `x-codex-exclude` ヘッダーが未知のヘッダーとして拒否されていないか、ゲートウェイのログも見ておく。

このシリーズの前回は [pi 1.7.0 の OSC 7577 によるセッション再開](/ja/blog/pi-1-7-osc-7577-session-resume-telemetry/)、その前は [Claude Code 2.1.332 の MCP skill と PreSkillShellCommand フック](/ja/blog/claude-code-2-1-332-mcp-skills-pre-skill-shell-hook/) と [OpenCode 2.4 の automations](/ja/blog/opencode-2-4-automations-mcp-events/) だった。

## 試したこと、試していないこと

試したこと（Linux x64。0.172.0、0.173.0、0.174.0 をそれぞれ別ディレクトリに入れ、実行ごとに新しい `HOME` と `CODEX_HOME` を使った。モデルへのリクエストは同じマシン上の Responses 互換サービスに送り、それ以外の HTTPS はローカルのプロキシで拒否した。実アカウントは使わず、外部には何も送っていない）：[10]

- `codex exec` の承認：config 未設定、`on-request`、コマンドラインでの上書き、`auto_review` の四つの場合のバナー、WARNING、権限の説明、昇格の結果。
- `exec resume` による承認ポリシーと reviewer の継承、resume での明示的な上書き。
- 読取専用スレッドの 3 回連続のコールド resume。既定は `sandbox_mode` とカスタム permissions profile の二通り。
- bwrap での `codex sandbox` による五つのシンボリックリンク配置。
- TUI と exec、組み込みとカスタム provider での `reasoning`、`stream_options`、リクエストヘッダー。`/config` の推論サマリー選択肢と、新旧チャットへの効き方。`/status` のタブ。ChatGPT 未サインイン時の `--cloud`。
- 横並び：Claude Code、Gemini CLI、OpenCode、pi の `--help`。

試していないこと：

- Cloud セッション、Agent Command Center、`/diff` のサイドパネル、切断からの復帰。どれも ChatGPT のサインインが必要。
- 本物の OpenAI サーバーが `sequential_cutoff` と二つの exclude ヘッダーをどう扱うか、推論サマリーが TUI で実際にどう表示されるか。
- HTTPS ゲートウェイでの `/models` の検出（HTTPS の base URL でだけ働く）、リモートプラグインの署名検証、サブエージェントの非同期メッセージ。
- Windows の junction の修正、`codex fork` での継承。

最新の動向は[Hermes Agent 1.0 実測：無人のターンは main に push できず、サブエージェントの 250 ステップ上限が消え、Gemini と MCP カタログがコア外へ](/ja/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/)を参照。

## 参考資料

1. Codex rust-v0.174.0 リリースノート：<https://github.com/openai/codex/releases/tag/rust-v0.174.0>
2. Codex rust-v0.173.0 リリースノート：<https://github.com/openai/codex/releases/tag/rust-v0.173.0>
3. PR #63515 Honor configured and saved approvals in `codex exec`：<https://github.com/openai/codex/pull/63515>
4. Codex ドキュメント、Non-interactive mode：<https://developers.openai.com/codex/noninteractive>。Configuration reference（`approval_policy`、`approvals_reviewer`、`default_permissions`、`permissions.<name>`）：<https://developers.openai.com/codex/config-reference>
5. PR #64829 Preserve read-only permissions across repeated thread resumes：<https://github.com/openai/codex/pull/64829>
6. PR #64415 Preserve Linux sandbox restrictions across writable symlink aliases：<https://github.com/openai/codex/pull/64415>
7. PR #62904 Use automatic reasoning summaries by default in the TUI：<https://github.com/openai/codex/pull/62904>。#62905 reasoning summary picker：<https://github.com/openai/codex/pull/62905>
8. PR #62903 Enable concurrent reasoning summaries by default：<https://github.com/openai/codex/pull/62903>。リリースノートにも PR にも、`sequential_cutoff` がサーバー側で何を意味するかの説明はない。
9. PR #62863 Ask the Responses API to omit the echoed tool catalog：<https://github.com/openai/codex/pull/62863>。#63461 Request omission of preliminary reasoning ciphertext：<https://github.com/openai/codex/pull/63461>
10. スクリーンショットにある `RUN:<コマンド>` や `ESC` といった入力は、テスト用モデル側にどのツール呼び出しをさせるかの指示（`ESC` は `require_escalated` の申請）。各 CLI の `--help` の版：Claude Code 2.1.337、Gemini CLI 0.72.0、OpenCode 2.4.5（`opencode run --help`）、pi 1.8.0。
11. OpenAI ドキュメント、Reasoning models（Reasoning summaries の節）：<https://platform.openai.com/docs/guides/reasoning>
