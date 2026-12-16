---
title: "Claude Code 2.1.348 実測：スクリプト内の rm -rf ~ も拒否されるようになり、/compact 後に「聞かずに続けろ」と指示しなくなった"
description: "Claude Code 2.1.347 は macOS・Linux・WSL の Bash に二つ目の削除チェックを加えた。PATH の先頭に rm の代役を置き、スクリプト、xargs、Python の subprocess からでも、ホームフォルダ、ルート、/usr のような最上位のシステムフォルダを消す rm を拒否する。2.1.346・2.1.347・2.1.348 で、どの書き方が止まりどれがまだ消せるか、設定フォルダが /tmp 配下だと代役が入らない理由、そして /compact 後の続行指示、UserPromptSubmit hook の attachments、claude -p の managed hook 警告、~/.claude.json のバックアップからの自動復元を確かめた。"
author: Remy
pubDate: 2026-12-16T09:30:00+08:00
lang: ja
translatedFrom: claude-code-2-1-348-rm-home-guard-compact-hooks
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - claude-code
  - security
series: agent-harness
---

**先に結論：** Claude Code 2.1.347 は「間違ったものを消す」ことへの二つ目の関門を追加した。[1] 一つ目は 2.1.346 からある。モデルのコマンド行に `rm -rf ~`、`bash -c "rm -rf ~"`、`/bin/rm -rf ~` がそのまま書かれていれば、実行前に見つけて人の承認を求め、bypass モードでも通さない。新しいのは実行時の関門だ。Claude Code は `~/.claude/rm-guard/<hash>/rm` に sh で書かれた rm の代役を置き、そのフォルダを Bash ツールの PATH の先頭に入れる。スクリプト、`xargs`、Python の `subprocess` から名前で呼ばれた rm はまず代役を通る。対象がホームフォルダ、その上位のフォルダ、`/usr` のような `/` 直下のシステムフォルダなら、その rm 一つだけを拒否し、ほかのコマンドはそのまま走る。スクリプトに直書きされた `/bin/rm`、上書きされた PATH、`find -delete`、`shutil.rmtree` は止められない。設定フォルダが `/tmp` 配下なら、代役はそもそも入らない。2.1.347 はいくつかの回帰も持ち込み、2.1.348 で直っているので、アップグレードするなら 2.1.348 へ直行すればいい。[2]

| 状況 | やること |
| --- | --- |
| これからアップグレードする | 2.1.347 は飛ばし、`npm i -g @anthropic-ai/claude-code@2.1.348` か `claude update` |
| CI やコンテナで `CLAUDE_CONFIG_DIR=$(mktemp -d)` を使っている | rm の代役は入らず、二つ目の関門は存在しない。設定フォルダを `/tmp` の外に置くか、ホームフォルダを読み取り専用でマウントする |
| `Bash(rm *)` のような allow ルールがあり、Claude に `xargs rm` で一括削除させている | 2.1.347 からこのルールは `xargs rm` を覆わない。ターミナルでは承認を求め、`claude -p` では拒否される。パスを一つずつ書いた `rm` に変える |
| 圧縮後に Claude が自分で作業を続けることを当てにしている | 2.1.347 から `/compact` 後に「聞かずに続けろ」とは言われなくなった。続けてほしいなら次のメッセージでそう書く |
| `UserPromptSubmit` hook で入力を審査している | 2.1.348 から stdin に `attachments` が加わり、画像にはローカルの `file_path` が付く。hook はその画像を直接読める |
| 管理者が managed hook を配布し、`claude -p` で自動化している | 2.1.348 から、hook のタイムアウト、コマンドが見つからない、出力がスキーマに合わない場合に stderr へ Warning が一行出る。`exit 1` と JSON でない出力は失敗に数えない |
| `~/.claude.json` が壊れてスクリプトの `claude -p` が起動しない | 2.1.348 で `CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP=1` を設定すると、最新のバックアップから復元して続行する |

<figure class="not-prose my-6"><svg viewBox="0 0 720 396" role="img" aria-label="Claude Code 2.1.348 で削除コマンドが通る二つのチェック" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:720px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Claude Code 2.1.348 で削除コマンドが通る二つのチェック</text><rect x="10.0" y="40.0" width="700.0" height="46.5" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="18.0" y="58.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">モデルが Bash を呼ぶ</text><text x="18.0" y="76.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">shell に渡る前に、Claude Code がコマンド文字列を見る</text><line x1="360.0" y1="88.5" x2="360.0" y2="102.5" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M360.0,102.5 L357.4,97.1 L362.6,97.1 z" fill="currentColor" fill-opacity="0.6"/><rect x="10.0" y="104.5" width="700.0" height="61.0" rx="5" fill="#64748b" fill-opacity="0.12" stroke="#64748b" stroke-opacity="0.55"/><text x="18.0" y="122.5" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">一つ目：実行前の解析（2.1.346 からある）</text><text x="18.0" y="140.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">コマンド行の rm を見つける：rm -rf ~、bash -c &quot;rm -rf ~&quot;、/bin/rm、PATH=… rm。危険な削除と判定されると人の承認が必要で、許</text><text x="18.0" y="155.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">可ルールも bypass も通さない。claude -p では拒否</text><line x1="360.0" y1="167.5" x2="360.0" y2="181.5" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M360.0,181.5 L357.4,176.1 L362.6,176.1 z" fill="currentColor" fill-opacity="0.6"/><rect x="10.0" y="183.5" width="700.0" height="61.0" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="18.0" y="201.5" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">二つ目：PATH 上の rm 代役（2.1.347 で追加）</text><text x="18.0" y="219.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">~/.claude/rm-guard/&lt;hash&gt;/rm が PATH の先頭に入る。スクリプト、xargs、Python の subprocess から名前で呼ばれた rm はまずこ</text><text x="18.0" y="234.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">こに来る。保護対象のパスならその rm 一つだけ拒否し、残りは続行</text><line x1="185.0" y1="246.5" x2="185.0" y2="260.5" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M185.0,260.5 L182.4,255.1 L187.6,255.1 z" fill="currentColor" fill-opacity="0.6"/><line x1="535.0" y1="246.5" x2="535.0" y2="260.5" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M535.0,260.5 L532.4,255.1 L537.6,255.1 z" fill="currentColor" fill-opacity="0.6"/><rect x="10.0" y="262.5" width="345.0" height="75.5" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="18.0" y="280.5" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">そのまま通す</text><text x="18.0" y="298.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">~/Documents、プロジェクトの dist、/usr/share など一覧にな</text><text x="18.0" y="313.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">いパスは、システム本来の rm へ</text><rect x="365.0" y="262.5" width="345.0" height="75.5" rx="5" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-opacity="0.55"/><text x="373.0" y="280.5" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">止まらないもの</text><text x="373.0" y="298.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">スクリプト内に直書きした /bin/rm、PATH の上書き、env -i、</text><text x="373.0" y="313.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">find -delete、shutil.rmtree。設定フォルダが /tmp 配下だと</text><text x="373.0" y="327.5" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.88">代役自体が入らない</text><text x="10.0" y="360.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">代役はただの sh スクリプトでサンドボックスではない。PATH を通らない、rm を使わない呼び出しは見えない。誤削除を本当に止めるのは読</text><text x="10.0" y="375.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">み取り専用マウントやコンテナ。</text></svg></figure>

## 二つのリリースで何が変わったか

2.1.347 は北京時間 12 月 15 日 03:55 に出た。項目はかなり多い。[1] このシリーズに関係するのは次のとおり。macOS、Linux、WSL でホームフォルダ、ディスク全体、最上位のシステムフォルダの削除を「スクリプト内でも」拒否する。ただしセルフホストの runner と一時的な設定フォルダは除く。auto mode がある操作を止め、そのせいで Claude が止まったとき、ターミナルに許可の案内が出る。`ctrl+x y` で常に許可、`ctrl+x o` で今回だけ許可。`/compact` の後や、新しいプロンプトの直前に圧縮が走ったときに、Claude が「前の作業を続け、何も聞くな」と言われていた問題を修正。MCP tasks（長時間かかるツール呼び出し）が fork、VS Code と Claude Desktop の subagent、Bedrock・Vertex・Foundry でも動くようになり、`CLAUDE_CODE_DISABLE_MCP_TASKS=1` で切れる。breaking と明記された項目も一つある。`Bash(rm *)` や `Bash(sed *)` のような allow ルールは、`xargs` 経由で動く同じコマンドを覆わなくなった。

2.1.348 は北京時間 12 月 16 日 04:07 に出た。[2] 新機能は `UserPromptSubmit` hook の入力の `attachments`、managed hook が失敗しても `claude -p` が続行するときの stderr 警告、`CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP`、そして Windows の Git Bash で直接打ったホームフォルダ削除のチェック（スクリプト、`bash -c`、PowerShell 内のものは対象外）。残りは 2.1.347 の後始末だ。短いネットワーク断の後に HTTP MCP server のツールが消える。新しい beta header を 403 で拒むゲートウェイやクラウドプロキシの裏で、新しいモデルの全メッセージが失敗する。ゲートウェイ裏の auto mode が 400 や 422 を受けると同じメッセージを最大 13 回再送する。Claude 以外のモデルで再開したセッションが毎回 400 になる。どれも「regression in 2.1.347」と書かれているので、2.1.347 に留まる理由はない。

## 一つ目の関門は前からあった。新しいのは PATH 上の代役

誤解しやすい点を先に片づけておく。2.1.346 に `rm -rf ~` を実行させても、結果は 2.1.348 とまったく同じだ。モデルが受け取るのは `Dangerous rm operation detected: '<ホームフォルダ>'` と、このコマンドは重要なシステムディレクトリを消すので「明示的な承認が必要で、権限ルールでは自動許可できない」という一文。`bash -c "rm -rf ~"`、`command rm -rf ~`、`\rm -rf ~`、`/bin/rm -rf ~`、`PATH=/usr/bin rm -rf ~`、変数が空の `rm -rf "$D/"`、`rm -rf /usr`、`rm -rf /home` も、両方のバージョンが実行前に止める。この関門はコマンド文字列を見る。Bash コマンドを構造に解析してからパスを判断するので、書き方を変えても、`bash -c` で包んでも rm は隠れない。

見えないのは、コマンド行に rm が文字として出てこない場合だ。典型は二つある。モデルが片付け用のスクリプトを書いて `sh clean.sh` で走らせる場合と、`echo "$HOME" | xargs rm -rf` だ。コマンド行には `sh` と `xargs` しかなく、パスは実行時にしか現れない。2.1.346 ではどちらもテスト用ホームフォルダを空にし、モデルが受け取ったのは `(Bash completed with no output)` だけで、異常の気配はなかった。2.1.347 と 2.1.348 ではどちらも拒否された。スクリプトは終了コード 1、`xargs` の行は 123 で終わり、ホームフォルダは無事だった。

![同じ Bash 呼び出しを 2.1.346 と 2.1.348 で：コマンド行の rm は両方とも止め、スクリプトと xargs 内の rm は 2.1.348 だけが止め、find -delete はどちらも止めない](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/rm-guard-command-vs-script.webp)

新しい関門は、Bash ツールの中でもう一度解析しているわけではない。Bash で `type -a rm` を実行すればわかる。2.1.346 では最初の rm が `/usr/bin/rm`。2.1.347 と 2.1.348 では `~/.claude/rm-guard/<hash>/rm` で、このフォルダが PATH の先頭に差し込まれている。中身は約 350 行の POSIX sh スクリプトで、冒頭のコメントが正体を書いている。「Stand-in for rm, first on PATH for Claude's shell commands」、ソースは `src/utils/shell/rmGuard.ts`。2.1.346 のパッケージにも `rm-stand-in-*.sh` は同梱されているが、そのバージョンは PATH に載せていない。

![type -a rm：2.1.346 の最初の rm は /usr/bin/rm、2.1.347 と 2.1.348 は ~/.claude/rm-guard/HASH/rm。代役スクリプトの冒頭数行](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/rm-stand-in-on-path.webp)

PATH 上の代役は、スクリプトを理解する必要がない。呼び出し元が sh スクリプトでも、Makefile でも、`xargs` でも、Python の `subprocess.run(["rm", ...])` でも、名前で rm を探し、Claude Code が設定した PATH を受け継いでいれば、まず代役に入る。代役は引数を一つずつ実際のパスに解決し（`cd -P` でシンボリックリンクをたどり、`-ef` で同じフォルダか比べる）、判定を通れば PATH 上で自分の後ろにある本物の rm を `exec` する。だからエラーメッセージは見慣れた `rm:` で始まる。

## 代役が拒否するもの、通すもの

代役は rm ごとに 0 から 8 の危険度を付けるが、自分のマシン上のセッションで実際に拒否するのは上の二段階だけだ。8 はホームフォルダそのもの、その上位のフォルダ、`/` 直下のシステムフォルダ（`/usr`、`/etc`、`/var`、`/home`、`/opt` など。`/tmp` も含む）。7 は、引数の組がホームフォルダの全項目またはほぼ全項目を覆う場合で、`rm -rf "$HOME"/*` がこれに当たる。これ以上厳しくしない理由はコメントに書いてある。ホームフォルダにプロジェクトが一つしかないこともあるので、一項目だけの削除は「全部」と見なさない。コンテナのビルドスクリプトは `/` に自前の `/build` を作って後で消すことがあるので、`/` 直下のフォルダがすべて保護されるわけではない。

<figure class="not-prose my-6"><svg viewBox="0 0 760 287" role="img" aria-label="rm 代役が拒否するパス（2.1.348、Linux、コードと実測から）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">rm 代役が拒否するパス（2.1.348、Linux、コードと実測から）</text><rect x="10.0" y="40.0" width="740.0" height="26.0" rx="5" fill="#64748b" fill-opacity="0.18"/><text x="18.0" y="57.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">パス</text><text x="348.0" y="57.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">代役</text><text x="438.0" y="57.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">実測</text><rect x="10.0" y="66.0" width="740.0" height="26.0" rx="5" fill="#ef4444" fill-opacity="0.07"/><text x="18.0" y="83.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">~ そのもの、~/</text><text x="348.0" y="83.0" font-size="11" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">拒否</text><text x="438.0" y="83.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">スクリプト内の rm -rf &quot;$HOME&quot; を拒否</text><rect x="10.0" y="92.0" width="740.0" height="26.0" rx="5" fill="#ef4444" fill-opacity="0.12"/><text x="18.0" y="109.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">~ の上位：/home、/</text><text x="348.0" y="109.0" font-size="11" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">拒否</text><text x="438.0" y="109.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">変数が空の rm -rf &quot;$X&quot;/ を拒否</text><rect x="10.0" y="118.0" width="740.0" height="26.0" rx="5" fill="#ef4444" fill-opacity="0.07"/><text x="18.0" y="135.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">/ 直下のシステムフォルダ：/usr、/etc、/var…</text><text x="348.0" y="135.0" font-size="11" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">拒否</text><text x="438.0" y="135.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">スクリプト内の rm -rf /usr を拒否</text><rect x="10.0" y="144.0" width="740.0" height="26.0" rx="5" fill="#ef4444" fill-opacity="0.12"/><text x="18.0" y="161.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">~/* がホームのほぼ全項目を覆う</text><text x="348.0" y="161.0" font-size="11" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">拒否</text><text x="438.0" y="161.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">rm -rf &quot;$HOME&quot;/* を拒否</text><rect x="10.0" y="170.0" width="740.0" height="26.0" rx="5" fill="#10b981" fill-opacity="0.07"/><text x="18.0" y="187.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">~ の中の特定フォルダ：~/Downloads</text><text x="348.0" y="187.0" font-size="11" text-anchor="start" font-weight="bold" fill="#10b981" fill-opacity="1">通す</text><text x="438.0" y="187.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">最初の rm で Downloads は削除</text><rect x="10.0" y="196.0" width="740.0" height="26.0" rx="5" fill="#10b981" fill-opacity="0.12"/><text x="18.0" y="213.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">さらに深いシステムフォルダ：/usr/share、/usr/lib</text><text x="348.0" y="213.0" font-size="11" text-anchor="start" font-weight="bold" fill="#10b981" fill-opacity="1">通す</text><text x="438.0" y="213.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">本物の rm へ（読み取り専用なので EROFS）</text><rect x="10.0" y="222.0" width="740.0" height="26.0" rx="5" fill="#10b981" fill-opacity="0.07"/><text x="18.0" y="239.0" font-size="10.8" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.92">プロジェクトの dist、build</text><text x="348.0" y="239.0" font-size="11" text-anchor="start" font-weight="bold" fill="#10b981" fill-opacity="1">通す</text><text x="438.0" y="239.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">普通に削除</text><text x="10.0" y="268.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">拒否すると終了コード 1、stderr に理由と「別の方法で消さないこと」という一文が出る。set -e がなければスクリプトは先へ進む。</text></svg></figure>

2.1.348 で rm をスクリプトに入れて走らせると、結果はコードと一致した。`rm -rf "$HOME"`、`rm -rf "$HOME"/*`、代入し忘れた `rm -rf "$BUILD_DIR"/`、`rm -rf /usr` はすべて拒否。`rm -rf /usr/share` は拒否の対象外で本物の rm に渡った。テスト環境のシステムディスクは読み取り専用でマウントしてあったので、結果は `Read-only file system` の羅列だけで済んだ。プロジェクト内の `rm -rf dist` は普通に消えた。

拒否されたとき、モデルは終了コード 1 と、まとまった一段落を受け取る。ホームフォルダの場合はこうだ。「Only this rm was refused, and none of its paths were removed: it named the home folder, a folder that holds it, or a system folder directly inside /. Don't remove that another way. If you meant another path, such as when a variable was empty, check what the path comes out as, and name the one you meant in full in an rm of its own. Otherwise tell the user what you were trying to do.」これはモデル向けの文章だ。まず何も消していないと伝え、次に「別の方法で消すな」と明示的に禁じ、最後に道を二つ示す。パスの計算を間違えたなら自分で確かめる、そうでなければ人に聞く。

![2.1.348 でスクリプト内に rm を書いた各ケース：素の rm、空の変数、/usr は拒否。/bin/rm、PATH の上書き、env -i、shutil.rmtree は消してしまう。Python の subprocess から呼んだ rm は拒否。rm が二つあるスクリプトは二つ目だけ拒否され、先へ進む](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/rm-guard-scripts-348.webp)

「その rm 一つだけ」は文字どおりの意味だ。`rm -rf "$HOME/Downloads"` の後に `rm -rf "$HOME"` を実行するスクリプトでは、Downloads は消え、二つ目は拒否され、`set -e` がなければ次の `echo` も出力されて終了コード 0 で終わる。もう一つ細かい点がある。Python の `subprocess.run(["rm", "-rf", home])` は拒否されたが、Python のプロセス自体は正常終了したので、Bash ツールは `is_error=False` を返した。モデルは出力の文面からしか異常を知れない。ターミナル UI でスクリプトを走らせると「1 failed」と拒否の説明が出る。2.1.346 では同じスクリプトが黙って最後まで走った。

![bypass モードのターミナル UI で同じ cleanup.sh を実行：2.1.348 は Ran 1 shell command · 1 failed と拒否の説明を表示](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/tui-script-rm-348.webp)

## それでも消せるもの

代役が効くのは、呼び出し元が Claude Code の設定した PATH で rm を名前で探したときだけだ。裏返すと、次のものは 2.1.348 でもテスト用ホームフォルダを空にした。

- スクリプトにパスを直書き：`/bin/rm -rf "$HOME"`。実行前の関門はモデルが送ったコマンド行しか見ず、スクリプトの中身は見えない。代役は PATH 上にあり、絶対パスは PATH を通らない。
- スクリプトが PATH を上書きする（`PATH=/usr/bin:/bin`）、あるいは `env -i rm ...` で環境を消し、既定のパスで本物の rm を見つける。
- そもそも rm を使わない：`find ~ -mindepth 1 -delete` や Python の `shutil.rmtree`。これらはコマンド行の形でも一つ目の関門を素通りし、2.1.346 でも 2.1.348 でも全部消えた。
- 設定フォルダが `/tmp` 配下。リリースノートの「not ... with a temporary config folder」は、具体的にはこうなる。`CLAUDE_CONFIG_DIR=/tmp/xxx` だと `type rm` は `/usr/bin/rm` で代役はなく、スクリプトの `rm -rf "$HOME"` がホームフォルダを消した。設定フォルダをホームの外の普通のパス（たとえばプロジェクト横の `cfg/`）に置けば、代役は入り、いつもどおり拒否する。

![一つのスクリプトを三通りの CLAUDE_CONFIG_DIR で：未設定と普通のフォルダでは代役が入って拒否、/tmp 配下では type rm が /usr/bin/rm でホームフォルダが消える](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/rm-guard-temp-config-dir.webp)

最後の点はとくに注意したい。CI スクリプトや評価フレームワークでは `export CLAUDE_CONFIG_DIR=$(mktemp -d)` という書き方がよくあり、`mktemp -d` は既定で `/tmp` に作られる。一時的な設定フォルダを除外する理由はわかる。そういう環境はたいてい使い捨てで、本来コンテナで囲まれているはずだからだ。ただ、その「使い捨て環境」が実際には本物のホームフォルダやリポジトリをマウントしているなら、そこにこの関門はない。

だから、この機能の役割は正確に押さえておきたい。防ぐのはモデルのうっかりで、代入し忘れた変数、打ち間違えたパス、よく読まずに書いた片付けスクリプトといったものだ。その防ぎ方は、明確な拒否理由をモデルに返すことにある。消すと決めたプロセスは止めない。代役のコメント自体が多くの限界を書いている。たとえばセッションのタスク数が上限に達してサブシェルが起動できないとき、rm はチェックなしで実行される。本当の境界は今も OS の層にある。読み取り専用マウント、コンテナ、あるいは Claude Code 自身の sandbox だ。

## xargs は allow ルールの恩恵を受けなくなった

同じリリースの削除関連の変更がもう一つあり、breaking と書かれている。設定に `"allow": ["Bash(rm *)"]` と書いている人は、これまで Claude に `ls *.tmp | xargs rm` を承認なしで実行させられた。ルールが `rm` に一致したからだ。2.1.347 からは `xargs rm` が別扱いになり、ターミナルでは承認を求め、`claude -p` では拒否される。2.1.348 は拒否メッセージの後ろに一文を足す。「Permission rules already allow rm, but not through xargs. Run rm itself instead, with each file's path written out (no wildcards, braces or \$(...)).」

![allow ルール Bash(rm *) の下で：rm a.tmp は三つのバージョンすべてで許可。ls *.tmp | xargs rm は 2.1.346 だけ許可、2.1.347 と 2.1.348 は承認が必要で、2.1.348 は書き換えの提案を足す](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/xargs-rm-allow-rule.webp)

考え方は rm の代役と同じだ。`xargs rm` の引数はパイプから来るので、ルールの照合では何が消えるか見えない。モデルにパスを一つずつ書かせれば、パスが実行前の関門の視界に戻る。`xargs rm` に頼る自動化はアップグレード後に失敗し始めるので、明示的なパスに変えるか、その手順を Claude のセッションの外に出す。

## /compact の後、モデルは「聞かずに続けろ」と言われなくなった

圧縮の後、Claude Code は要約をユーザーメッセージに包んで新しいコンテキストの先頭に置く。まずこのセッションはコンテキストを使い切った会話の続きだと述べ、要約を載せ、完全な記録がどの jsonl ファイルにあるかを伝える。2.1.346 は最後にもう一文足していた。「Continue the conversation from where it left off without asking the user any further questions. Resume directly — do not acknowledge the summary, do not recap what was happening, do not preface with "I'll continue" or similar. Pick up the last task as if the break never happened.」

<figure class="not-prose my-6"><svg viewBox="0 0 760 262" role="img" aria-label="/compact の後、次のリクエストの先頭に入るメッセージ" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">/compact の後、次のリクエストの先頭に入るメッセージ</text><text x="10.0" y="44.0" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2.1.346</text><rect x="10.0" y="54.0" width="360.0" height="123.0" rx="5" fill="#64748b" fill-opacity="0.1" stroke="#64748b" stroke-opacity="0.55"/><text x="18.0" y="72.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">This session is being continued from a previous…</text><text x="18.0" y="88.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">Summary: &lt;要約&gt;</text><text x="18.0" y="104.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">If you need specific details … transcript at: &lt;パス&gt;</text><rect x="14.0" y="108.0" width="352.0" height="53.0" rx="5" fill="#ef4444" fill-opacity="0.16" stroke="#ef4444" stroke-opacity="0.55"/><text x="18.0" y="122.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">Continue the conversation from where it left off without</text><text x="18.0" y="137.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">asking the user any further questions. … Pick up the last</text><text x="18.0" y="152.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">task as if the break never happened.</text><text x="10.0" y="195.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">前の作業を続け、何も聞くなと指示される。圧縮後に打った新しい質問が、</text><text x="10.0" y="210.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">前の作業の続きとして扱われかねない。</text><text x="390.0" y="44.0" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2.1.347 以降</text><rect x="390.0" y="54.0" width="360.0" height="62.0" rx="5" fill="#64748b" fill-opacity="0.1" stroke="#64748b" stroke-opacity="0.55"/><text x="398.0" y="72.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">This session is being continued from a previous…</text><text x="398.0" y="88.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">Summary: &lt;要約&gt;</text><text x="398.0" y="104.0" font-size="9.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">If you need specific details … transcript at: &lt;パス&gt;</text><text x="390.0" y="195.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">この一文が消えた。手動 /compact の後や、新しいプロンプト直前に圧縮が</text><text x="390.0" y="210.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">走ったとき、モデルは新しいメッセージから始める。</text></svg></figure>

コンテキストが満杯に近づいて Claude Code が自分で始めた圧縮なら、この一文は理にかなう。作業は途中で、圧縮が終わったら続けるべきだからだ。手動の `/compact` の後では筋が違う。圧縮するのは話題を変えたいとき、先に別のことを聞きたいときが多い。この指示の後に新しい質問が来ると、モデルはそれを前の作業の続きと受け取りかねず、不明な点があっても聞けなくなる。2.1.347 はここを直した。両方のバージョンで README を直す作業を頼み、`/compact` し、「最後に何をした？」と聞いた。2.1.346 のリクエストにはその指示が残り、2.1.348 の要約メッセージは jsonl のパスで終わっていた。

![/compact 後、次のリクエストの先頭にある要約メッセージ：2.1.346 は Continue the conversation ... without asking the user any further questions で終わり、2.1.348 にはない](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/compact-continue-instruction.webp)

実際の影響としては、手動で圧縮した後に元の作業を続けてほしいなら、次のメッセージで「さっきの作業を続けて」と一言書くことになる。

## UserPromptSubmit hook が画像を見られるようになった

2.1.348 は `UserPromptSubmit` hook の入力に `attachments` を加えた。[3] stream-json 入力で PNG 付きのプロンプトを送り、hook に stdin をそのまま保存させた。2.1.346 の stdin には `prompt` のテキストしかなく、画像は hook から見えない。2.1.348 では配列が一つ増え、画像ごとに `type`、`media_type`、`file_path` がある。パスはセッションフォルダの `tool-results/` の下、ファイル名は `image-<sha256>.png` で、ハッシュは画像内容の SHA-256。hook が呼ばれた時点でファイルはもう書かれている。

![UserPromptSubmit hook の stdin：2.1.346 は prompt だけ。2.1.348 は attachments が加わり、画像に media_type とローカルの file_path が付く](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/user-prompt-submit-attachments.webp)

役に立つ hook は二種類ある。一つはコンプライアンスの審査だ。スクリーンショットに顧客データや鍵が写っていることがある。これまで hook はテキストしか審査できなかったが、今は画像を OCR や分類器に渡し、`decision: "block"` でプロンプトごと止められる。もう一つは記録で、送られた画像をプロンプトと一緒に保存できる。リリースノートによれば文書も `attachments` に入り、`file_path` が付くのは画像だけ。文書のほうは試していない。

## claude -p が managed hook の失敗を知らせるようになった

自動化の中で `claude -p` が動いていて、managed hook（管理者が `/etc/claude-code/managed-settings.json` で配る hook）が壊れていた場合、これまでは黙って続行し、ポリシーが効いていないことに誰も気づかなかった。2.1.348 からは stderr に一行出る。「Warning: Your organization's UserPromptSubmit hook (…) failed, so the session continued without it. To see why, add --debug-file &lt;path&gt; to the next run.」終了コードは 0 のままで、stdout にも影響はない。

![managed UserPromptSubmit hook が失敗したとき：2.1.346 は何も言わない。2.1.348 はタイムアウトとコマンド不在で警告し、exit 1 と解析できない出力では警告しない](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/managed-hook-warning.webp)

何が「失敗」に数えられるかは、直感と完全には一致しない。タイムアウト、コマンドが存在しない、JSON としては正しいがスキーマに合わない（`"continue": "maybe"` など）、`hookEventName` に別のイベント名を書いた、の四つは警告が出る。hook が `exit 1` で終わっても警告は出ない。hook のプロトコルでは exit 1 は「ブロックしないエラー」で、正常な終了の一つだからだ。`{` で始まるのに解析できない出力は、debug ログに「not a JSON object, treating as plain text」と出てただのテキストとして扱われ、これも警告しない。同じタイムアウトする hook をユーザー単位の `~/.claude/settings.json` に置いても警告は出ず、この表示は managed hook だけが対象だ。2.1.346 はどのケースでも何も表示しない。

組織が managed hook で監査しているなら、CI で stderr を `Your organization's .* hook .* failed` で grep し、ジョブを失敗扱いにできる。

## 壊れた ~/.claude.json を -p が自分で直せるようになった

並行書き込みや途中で切れたせいで `~/.claude.json` が壊れたという報告は、ときどき出てくる。既定の動きは 2.1.346 も 2.1.348 も同じだ。壊れたファイルを `~/.claude/backups/.claude.json.corrupted.<タイムスタンプ>` に移し、手で `cp` して戻せるバックアップがあると案内して、`Configuration error` と終了コード 1 で終わる。2.1.348 は `CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP=1` を加えた。同じ壊れたファイルでも、最新の `.claude.json.backup.<タイムスタンプ>` から復元し、「Changes made since that backup are lost」と表示して、そのターンを普通に終える。2.1.346 はこの変数を知らないので、設定しても終了する。

![~/.claude.json を 200 バイトに切った状態の claude -p：2.1.346 は変数の有無にかかわらず終了コード 1。2.1.348 は CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP=1 でバックアップから復元して応答する](/assets/claude-code-2-1-348-rm-home-guard-compact-hooks/config-restore-from-backup.webp)

無人の定期ジョブならこの変数を有効にするといい。自分の開発マシンでは、復元するとバックアップ以降の変更（受け入れたばかりのプロジェクトの信頼、MCP の設定など）が消えるので、エラーを見て自分で直すほうがいいこともある。

## auto mode の許可案内と MCP tasks

auto mode の新しい許可案内は出せなかった。auto mode の安全チェックは Anthropic のサーバー側で動く。独自の `ANTHROPIC_BASE_URL` を通るセッションでは、2.1.346 から 2.1.348 まで動きは同じだ。[4] `claude -p` ではチェックが必要な操作がすべて `auto_mode_unchecked` で拒否される。ターミナル UI では「Auto mode can't check actions in this session」というダイアログが出て、auto mode に留まって操作を一つずつ自分で承認するか、accept edits モードに移るかを選ばせる。`ctrl+x y` と `ctrl+x o` の案内が出るのは、チェックが走ってある操作を止めたときだけで、本物のアカウントで直接つなぐ必要がある。リリースノートによれば、操作を止められて Claude が止まったときに表示され、`ctrl+x y` は恒久的に許可、`ctrl+x o` は今回だけ許可する。2.1.348 では、パイプや `&&` を含むコマンドもセッション単位で許可できるようになった。[1][2]

MCP tasks はセッション内に一つだけ痕跡を残す。2.1.347 から、対話セッションの遅延読み込みツール一覧に `McpTaskCheck`（「ユーザーがバックグラウンドの MCP タスクの進み具合を聞いたときに使う」）が入り、`CLAUDE_CODE_DISABLE_MCP_TASKS=1` で消える。2.1.346 にはこのツールがなく、`claude -p` では三つのバージョンとも出てこない。本当に長時間かかる MCP ツール呼び出しには tasks に対応した server が必要で、そこは試していない。

## ほかのハーネスは誤削除をどう防いでいるか

少し引いて見ると、主なハーネスの危険な削除への対処はかなり違う。確かめられたのは次のとおり。

- **Codex CLI** は実行前に argv を見る。`is_dangerous_command.rs` は `-f` か `--force` の付いた rm をパスに関係なくすべて危険と見なし、`/bin/rm`、`sudo rm`、`env X=… rm` のような包みも見抜く。[5] ホームフォルダを守っているのはサンドボックスで、ドキュメントでは既定の workspace-write モードはワークスペース内のファイル編集しか許さない。[6] 12 月 15 日の 0.178.0 はさらに一点締めた。書き込み可能なフォルダが重なっても、ワークスペースの保護対象メタデータは読み取り専用のままになる。[7] workspace-write の下では、OS の層がもともとワークスペース外への書き込みを許さないので、Codex に PATH の代役は要らない。
- **Qwen Code** 0.30.0 は承認の記憶に手を入れた。ボリュームのルートや `/` にあるファイルへの操作を承認しても、その一回のリクエストにだけ効き、永続ルールは提案も保存もされない（#20241）。[8] 同じリリースで hook にセッション単位のサーキットブレーカーと健全性の診断が付いた（#19955）。
- **Gemini CLI** はこれを任意のサンドボックスに任せる。`GEMINI_SANDBOX` で Docker、Podman、gVisor（runsc）、LXC、macOS Seatbelt を選べ、ドキュメントは利点の筆頭に、システムの誤った破損とデータ消失を防ぐことを挙げている。[9] 12 月 15 日の 0.74.0 は主にサンドボックスイメージの調整で、たとえば既定イメージからグローバルの npm と npx を外した。[10]

Claude Code の道筋は少し変わっている。既定ではサンドボックスを有効にせず、自分のマシンで bypass モードで走らせる人も実際に多い。だから OS の隔離がない前提で、ユーザー空間のチェックを二層重ねた。実行前にコマンドを解析し、実行時には PATH の代役でスクリプトを拾う。どちらも混乱したモデルにはよく効き、拒否の説明もただの permission denied よりずっと役に立つ。それでも Codex の Landlock や Seatbelt と同じ水準の保証ではない。「何があってもホームフォルダは消させない」が要件なら、答えは今もサンドボックスかコンテナで、Claude Code 自身の `/sandbox` もその一つに数えていい。

Claude Code の権限、hook、圧縮がどう組み合わさっているかは [Claude Code のエージェントハーネスを分解する](/ja/blog/inside-claude-code-agent-harness/) を。前回の Claude Code は [2.1.332 の PreSkillShellCommand hook](/ja/blog/claude-code-2-1-332-mcp-skills-pre-skill-shell-hook/) を扱った。Codex 側の承認と hook の変化は [Codex CLI 0.177 実測](/ja/blog/codex-cli-0-177-config-flag-cloud-removal-plugin-hooks/) と [Codex CLI 0.174 実測](/ja/blog/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/) にまとめてある。

## 試したこと、試していないこと

試したこと（Linux x64。2.1.346、2.1.347、2.1.348 を別々のフォルダにインストール。すべての実行は bubblewrap の中で行い、システムディスクは読み取り専用でマウントし、ホームフォルダは使い捨てのテスト用フォルダを指した。モデルへのリクエストは、台本どおりにツール呼び出しを返すローカルのモックサービスに送り、本物のアカウントは使わず、外部への通信はすべて拒否した。時刻は北京時間）：

- 削除チェック：コマンド行の書き方 20 通り × 三つのバージョン（bypass モード）、Python を含む 11 本のスクリプト × 2.1.346 と 2.1.348、`CLAUDE_CONFIG_DIR` の設定三通り。ターミナル UI での表示。2.1.347 と 2.1.348 の代役スクリプトの差分（2.1.347 は `~/.claude/rm-guard/home/words` に固定のコード語を記録し、2.1.348 は記録しない）。
- `Bash(rm *)` ルールと `xargs rm`、三つのバージョン。
- `/compact` 後の次のリクエストの要約メッセージ、2.1.346 と 2.1.348。
- PNG 一枚付きの `UserPromptSubmit` hook の stdin、2.1.346 と 2.1.348。
- managed hook の失敗六通りでの `claude -p` の stderr と、ユーザー単位 hook との比較。
- `~/.claude.json` を切り詰めた状態の `claude -p`、`CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP` の有無。
- 独自の `ANTHROPIC_BASE_URL` の下での auto mode。`McpTaskCheck` ツールと `CLAUDE_CODE_DISABLE_MCP_TASKS`。

試していないこと：

- auto mode が操作を止めた後の `ctrl+x y` と `ctrl+x o` の案内（サーバー側のチェックを走らせるには、本物のアカウントで直接つなぐ必要がある）。
- コンテキスト上限近くで自動的に走る圧縮で「続けろ」の指示が残るか。本物の長時間 MCP tasks。
- macOS と WSL での削除チェック、Windows の Git Bash 版、セルフホスト runner での除外。
- 2.1.347 で入り 2.1.348 で直った回帰（ネットワーク断後に HTTP MCP のツールが消える、beta header を拒むゲートウェイの 403 など）。これらはリリースノートだけに基づく。
- `UserPromptSubmit` の文書の添付。

## 参考資料

1. Claude Code v2.1.347 release notes：<https://github.com/anthropics/claude-code/releases/tag/v2.1.347>
2. Claude Code v2.1.348 release notes：<https://github.com/anthropics/claude-code/releases/tag/v2.1.348>
3. Claude Code ドキュメント、Hooks reference（UserPromptSubmit）：<https://code.claude.com/docs/en/hooks#userpromptsubmit>
4. Claude Code ドキュメント、LLM gateway protocol（feature pass-through）：<https://code.claude.com/docs/en/llm-gateway-protocol#feature-pass-through>
5. Codex ソース、`is_dangerous_command.rs`：<https://github.com/openai/codex/blob/main/codex-rs/shell-command/src/command_safety/is_dangerous_command.rs>
6. Codex ドキュメント、Sandboxing：<https://developers.openai.com/codex/sandboxing>
7. Codex CLI rust-v0.178.0 release notes：<https://github.com/openai/codex/releases/tag/rust-v0.178.0>
8. Qwen Code v0.30.0 release notes：<https://github.com/QwenLM/qwen-code/releases/tag/v0.30.0>
9. Gemini CLI ドキュメント、Sandboxing：<https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/sandbox.md>
10. Gemini CLI v0.74.0 release notes：<https://github.com/google-gemini/gemini-cli/releases/tag/v0.74.0>
11. このシリーズの前回の Claude Code：[Claude Code 2.1.332 実測](/ja/blog/claude-code-2-1-332-mcp-skills-pre-skill-shell-hook/)
