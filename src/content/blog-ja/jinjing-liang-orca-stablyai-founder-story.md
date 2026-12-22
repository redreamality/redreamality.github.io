---
title: "Jinjing Liang と Orca：結婚式ライブ配信、AI テストから 20 万スターの ADE へ、3 度の転換に残った判断"
seoTitle: "Orca 創業者 Jinjing Liang：Lovecast、Stably から 20 万スターの ADE までの 3 度の転換と委任のエンジニアリング"
description: "Orca の創業者 Jinjing Liang（Stably AI 共同創業者兼 CEO）と共同創業者 Neil Parker の歩みを読み解く。Chrome のテスト・リリース基盤、YC W22 の結婚式ライブ配信 Lovecast、AI テストプラットフォーム Stably、そして 2026 年 3 月に公開された agent 開発環境 Orca まで。2026 年 8 月の課代表立正によるインタビューと本人の X 投稿をもとに、各転換を迫った構造的な壁、Chrome の基盤づくりの発想が複数 agent への委任にどう引き継がれたか、モデルを訓練せず特定ベンダーに縛られない路線の強みと弱点を分析する。"
author: Remy
pubDate: 2026-12-22T12:00:00+08:00
lang: ja
translatedFrom: jinjing-liang-orca-stablyai-founder-story
tags:
  - ai-agents
  - ai-coding
  - agent-harness
  - developer-tools
  - open-source
---

**先に答えを言うと：** Jinjing Liang は Stably AI の共同創業者兼 CEO で、Orca は彼女と共同創業者 Neil Parker が率いるチームが開発している。Orca は MIT ライセンスのオープンソースの agent 開発環境（ADE）で、一人の開発者が Claude Code や Codex など複数のコーディング agent を同時に動かせるようにするものだ。[1][2] GitHub リポジトリは 2026 年 3 月 17 日に作られ、12 月 22 日時点で 202,579 スターに達している。[3] 小さなチームが 9 か月でここまで来られたのは、モデルを訓練したからではない。以前の 2 つの事業で積み上げたものを組み直したからだ。結婚式ライブ配信の Lovecast からはユーザーへの聞き方という方法が残り、約 2 年間の AI テスト製品 Stably からは agent のセッション管理、タスクのスケジューリング、結果の検証という土台が残った。Chrome でテストとリリースの基盤を作った経験は、製品のエンジニアリング上の優先順位を決めた。[4][5][6]

この歩みから再利用できる判断は 3 つある。第一に、ある方向が行き詰まったら、最初のどの前提が間違っていたのかを確かめ、積み上げた能力のうち何がまだ使えるかを棚卸しする。方向転換はゼロから始めることと同じではない。第二に、汎用のコーディング agent が垂直ツールの仕事を吸収し始めたら、狭くなっていくニッチを守るより、その下にある汎用の層を取り出して、あらゆる agent に開いた層にするほうがよいことがある。第三に、複数 agent のボトルネックは、いくつのタスクを起動できるかではなく、人が作業を探し直し、理解し、検収できるかどうかにある。だから、タスクがいつ続行してよいか、いつ止まるべきか、人に何を見せて検収してもらうかを、あらかじめ設計しておく。

[![課代表立正の対談番組のカバー画像：左が孫煜征、右が Jinjing Liang、タイトルは「ADE とは？400 の AI タスクを同時に管理する」](/assets/jinjing-liang-orca-stablyai-founder-story/interview-thumbnail.webp)](https://www.superlinear.academy/c/recording/orca)

*図：2026 年 8 月に課代表立正が Jinjing Liang と行った対談のタイトル画像。この対談は、彼女の起業の道のりとエンジニアリングの考え方について、現時点で最も詳しい一次情報である。[5]*

## 彼女は誰か：Cornell の同窓生 2 人が、2 度一緒に起業した

公開情報で確認できる経歴はそれほど複雑ではない。YC の創業者ページによると、Jinjing Liang は以前 Google Chrome のシニアエンジニアで、Cornell の卒業生、今回が 2 度目の起業であり、以前の勤務先として Goldman Sachs と Fiberspark も挙がっている。[1] YC の企業ページは、彼女が Chrome で、数十億人のユーザーに Chrome を届けるテストとリリースの基盤を作ったと補足している。[2] InfoQ の報道は、その期間を「約 5 年」としている。[6] X での自己紹介では、「originally from China」であり、以前 Google Chrome で働き、YC の創業者でもあると書いている。[7] 中国語の対談番組や InfoQ は彼女の名前を「梁津晶」と表記しているが、本人の英語の公開プロフィールには中国語名が出てこないため、本稿では一貫して Jinjing Liang と書く。

Neil Parker は YC のページで「Prev TL @Uber」と紹介され、企業ページでは Uber で最も若いテックリードの一人として、Uber の Safety チームで複数の大規模な機械学習プロジェクトを率いたとされている。[2][8] 彼の GitHub の自己紹介には Stably.ai の CTO とある。[9] 2 人の最初の起業には、とても個人的なきっかけがあった。Lovecast 公式サイトの創業者ストーリーによると、Neil と Jinjing は世界の異なる地域の出身で、同じ大学で出会った。結婚式の準備を始めたとき、友人や家族が各地に散らばっていて、祖父母を含む多くの招待客が会場に来られないことがわかった。既存の配信手段は彼らにとっても招待客にとっても複雑すぎたため、結婚式を簡単にライブ配信できる製品を作った。[10] Cornell のスタートアップ名簿では、Jinjing Liang は Cornell '16、Neil Parker は '15 とされている。[11]

1 つ、数字の範囲をはっきりさせておく必要がある。YC の企業ページに現在記載されているチーム規模は 25 人である。[2] Vercel が 2026 年 2 月に出した顧客事例では、Stably は 6 人のチームとされていた。[4] 一方、8 月のインタビュー時点で Orca を作っていたコアチームは 4 人だった。[5][6] 「4 人で 18 万スター」というのは Orca のコアチームの話であり、会社全体が 4 人という意味ではない。

## 1 度目の転換：結婚式ライブ配信は利用頻度の壁にぶつかった

Lovecast はパンデミックの終わりごろに始まり、すぐにユーザーと売上を得て、YC W22 にも入った。[5][6] 問題は需要の頻度だった。結婚式は頻繁に買うものではなく、一度挙げたカップルはそのアプリを二度と開かないかもしれない。企業イベントも継続的な利用を支えるほど頻繁ではなかった。その結果、毎月新しいユーザーを取り直す必要があり、売上は作れたが、規模を伸ばし続けるのは難しかった。[5][6]

この失敗から残ったのはコードではなく、需要を見極める方法だった。Jinjing Liang によると、チームは新しい方向を始めるたびに約 100 人のユーザーと深く話し合う。一人ずつ電話をかけ、その人が過去に実際に何をしたかを尋ねる。なぜこの種の製品を探し始めたのか、以前どんな代替手段を試し、どこが不満だったのか、そしてこの問題のためにもういくら使ったのか。彼女は最後の質問を特に重視する。「私の製品にお金を払いますか」とは聞かないからだ。人はアイデアには簡単に賛同するが、すでに使った時間やお金のほうが、その問題がその人の中でどれくらい優先されているかをよく表す。[5] この方法は、その後 Stably でも Orca でも使われ続けた。

## 2 度目の転換：Chrome での経験を生かした AI テスト

企業向けソフトウェアに移った後、チームは AI テスト製品の Stably を作った。コードの変更を理解し、エンドツーエンドのテストを自動で生成・実行する AI の QA エンジニアという位置づけで、エンジニア、プロダクトマネージャー、QA が Playwright や Cypress のスクリプトを手で書かなくて済むようにするものだった。[2] この選択は、彼女の Chrome での経験と直接つながっている。テストとリリースの基盤の中心的な仕事は、すべての変更を確実に検証し、通すか止めるかを決めることであり、Stably はその仕事を agent に任せた。

Stably は失敗したわけではない。2025 年に Vercel の AI Accelerator に選ばれ、Vercel Ventures から投資を受けた。[4][6] Vercel が 2026 年 2 月 17 日に出した顧客事例によると、当時 Stably にはすでに売上があり、企業のパイロットを契約に変えているところで、6 人で数時間のうちに新しい製品ラインを立ち上げられた。[4] この事例の中で彼女は、チームの合言葉の変化を振り返っている。「We used to say, if you see something, say something」と言っていたのが、後に「if you see something, just do it」に変わったという。[4] 2026 年 5 月の Kernel の顧客事例でも、Stably は AI によるエンドツーエンドのテストプラットフォームと Orca の両方を作る会社として紹介されており、テストプラットフォームのブラウザのコールドスタートは 10〜20 秒から 30 ミリ秒に縮んだとされている。[12] つまり、Orca へ方向転換した時点で、テスト事業がすぐに消えたわけではない。

2 度目の転換を促したのは、汎用コーディング agent の進歩だった。Claude Code や Codex のようなツールができることはどんどん増え、以前は独立した開発者ツールが必要だったテストや社内作業の一部を、直接任せられるようになった。AI テストがかつてはっきり持っていた製品の境界が変わり始めたのである。[5] すでに売上と企業顧客があるチームにとって、垂直ツールの余地が縮んでいると認め、自ら方向を変えるのは、成長が止まってから動くよりずっと難しい。

## 3 度目の転換：テスト agent の土台を取り出して Orca を作る

彼らが取った方法は、約 2 年間のテスト agent 開発で積み上げたセッション管理を取り出し、より汎用的な製品にすることだった。[5] テスト agent が毎日していることは、まさに大量の並行セッションの管理である。ブラウザを起動し、各 agent がどこまで進んだかを追跡し、途中の状態を保存し、結果が信頼できるかを判断する。Kernel の事例では、Stably のユーザーが一度に 200 以上の並行ブラウザセッションを必要とすることがよくあったとされている。[12] こうした能力は、「一人で数十のコーディング agent を管理する」のに必要な能力と大きく重なる。

<svg viewBox="0 0 900 470" width="100%" role="img" aria-label="2022 年から 2026 年までの Stably AI チームの 3 つの転換：Chrome のインフラ経験、Lovecast の結婚式ライブ配信、Stably の AI テスト、Orca" style="display:block;margin:1.5rem auto;max-width:900px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="pv-ja" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker>
    <marker id="pv2-ja" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/></marker>
  </defs>
  <text x="20" y="30" font-size="16" font-weight="700" fill="currentColor">Chrome から Orca へ：3 つの転換と、それぞれ持ち越したもの</text>
  <rect x="16" y="52" width="196" height="150" rx="12" fill="#64748b" fill-opacity="0.10" stroke="#64748b" stroke-width="1.6"/>
  <text x="30" y="78" font-size="14" font-weight="700" fill="currentColor">Google Chrome</text>
  <text x="30" y="102" font-size="12" fill="currentColor" opacity="0.85">テストとリリースの</text>
  <text x="30" y="122" font-size="12" fill="currentColor" opacity="0.85">インフラを担当</text>
  <text x="30" y="142" font-size="12" fill="currentColor" opacity="0.85">信頼性は最低条件</text>
  <text x="30" y="184" font-size="11.5" fill="#64748b">起業前 · 約 5 年</text>
  <line x1="214" y1="127" x2="240" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-ja)"/>
  <rect x="242" y="52" width="196" height="150" rx="12" fill="#ec4899" fill-opacity="0.10" stroke="#db2777" stroke-width="1.6"/>
  <text x="256" y="78" font-size="14" font-weight="700" fill="#db2777">Lovecast · 2022</text>
  <text x="256" y="102" font-size="12" fill="currentColor" opacity="0.85">結婚式・イベント配信</text>
  <text x="256" y="122" font-size="12" fill="currentColor" opacity="0.85">YC W22</text>
  <text x="256" y="142" font-size="12" fill="currentColor" opacity="0.85">有料ユーザーと売上あり</text>
  <text x="256" y="184" font-size="11.5" fill="#64748b">法人名 Lovecast Inc.</text>
  <line x1="440" y1="127" x2="466" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-ja)"/>
  <rect x="468" y="52" width="196" height="150" rx="12" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.6"/>
  <text x="482" y="78" font-size="14" font-weight="700" fill="#2563eb">Stably · AI テスト</text>
  <text x="482" y="102" font-size="12" fill="currentColor" opacity="0.85">AI による E2E テスト</text>
  <text x="482" y="122" font-size="12" fill="currentColor" opacity="0.85">Vercel AI Accelerator 2025</text>
  <text x="482" y="142" font-size="12" fill="currentColor" opacity="0.85">企業顧客と売上</text>
  <text x="482" y="184" font-size="11.5" fill="#64748b">約 2 年 · 6 人（2026-02）</text>
  <line x1="666" y1="127" x2="692" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-ja)"/>
  <rect x="694" y="52" width="190" height="150" rx="12" fill="#10b981" fill-opacity="0.11" stroke="#059669" stroke-width="1.6"/>
  <text x="708" y="78" font-size="14" font-weight="700" fill="#059669">Orca · 2026-03〜</text>
  <text x="708" y="102" font-size="12" fill="currentColor" opacity="0.85">OSS の ADE、MIT</text>
  <text x="708" y="122" font-size="12" fill="currentColor" opacity="0.85">中立な層、既存の契約で動く</text>
  <text x="708" y="142" font-size="12" fill="currentColor" opacity="0.85">コアは 4 人（2026-08）</text>
  <text x="708" y="184" font-size="11.5" fill="#64748b">2026-12 に 20 万スター超</text>
  <rect x="242" y="222" width="196" height="92" rx="10" fill="#dc2626" fill-opacity="0.07" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="256" y="246" font-size="12.5" font-weight="700" fill="#dc2626">転換を迫った壁</text>
  <text x="256" y="268" font-size="12" fill="currentColor" opacity="0.85">結婚式は一度きりの低頻度</text>
  <text x="256" y="288" font-size="12" fill="currentColor" opacity="0.85">企業イベントも頻度不足</text>
  <text x="256" y="306" font-size="12" fill="currentColor" opacity="0.85">毎月ユーザーを取り直す</text>
  <rect x="468" y="222" width="196" height="92" rx="10" fill="#dc2626" fill-opacity="0.07" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="482" y="246" font-size="12.5" font-weight="700" fill="#dc2626">転換を迫った壁</text>
  <text x="482" y="268" font-size="12" fill="currentColor" opacity="0.85">汎用コーディング agent が進化</text>
  <text x="482" y="288" font-size="12" fill="currentColor" opacity="0.85">独立したテストツールを吸収</text>
  <text x="482" y="306" font-size="12" fill="currentColor" opacity="0.85">垂直領域の境界が変わる</text>
  <rect x="694" y="222" width="190" height="92" rx="10" fill="#d97706" fill-opacity="0.08" stroke="#d97706" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="708" y="246" font-size="12.5" font-weight="700" fill="#b45309">この路線の弱点</text>
  <text x="708" y="268" font-size="12" fill="currentColor" opacity="0.85">複数モデル・ツールの併存が前提</text>
  <text x="708" y="288" font-size="12" fill="currentColor" opacity="0.85">上流ツールと機能が重複</text>
  <text x="708" y="306" font-size="12" fill="currentColor" opacity="0.85">数機能の先行は堀ではない</text>
  <line x1="340" y1="202" x2="340" y2="220" stroke="#dc2626" stroke-width="1.5" marker-end="url(#pv-ja)"/>
  <line x1="566" y1="202" x2="566" y2="220" stroke="#dc2626" stroke-width="1.5" marker-end="url(#pv-ja)"/>
  <line x1="789" y1="202" x2="789" y2="220" stroke="#d97706" stroke-width="1.5" marker-end="url(#pv-ja)"/>
  <rect x="16" y="336" width="868" height="116" rx="12" fill="#059669" fill-opacity="0.06" stroke="#059669" stroke-width="1.4"/>
  <text x="30" y="360" font-size="13" font-weight="700" fill="#047857">各転換で持ち越した資産</text>
  <text x="30" y="384" font-size="12" fill="currentColor" opacity="0.88">Chrome → 全段階：リリースとテスト基盤の習慣、信頼性優先、復元・分離・検収を製品機能として扱う</text>
  <text x="30" y="406" font-size="12" fill="currentColor" opacity="0.88">Lovecast → Stably / Orca：ユーザーインタビューの方法（約 100 人と深く話し、既にいくら使ったかを聞く）、成長と定着の経験</text>
  <text x="30" y="428" font-size="12" fill="currentColor" opacity="0.88">Stably → Orca：約 2 年のテスト agent で培ったセッション管理、タスクのスケジューリング、状態保存、結果の検証</text>
  <text x="30" y="446" font-size="11.5" fill="#64748b">出典：Lovecast 公式サイト、YC 企業ページ、Vercel 顧客事例（2026-02-17）、課代表立正インタビュー（2026-08）、InfoQ（2026-12-21）</text>
</svg>

*図：3 度の転換の道筋。どの転換も構造的な壁に迫られたものだが、前の段階で得た方法と土台は次の段階に持ち越された。*

Orca は自らを ADE と位置づけており、Jinjing Liang は harness との違いを明確に説明している。Claude Code、Codex、OpenCode のような harness は実行を担う。ファイルを読み、コマンドを実行し、コードを編集しながら、タスクを一歩ずつ進める。Orca は独自の harness をもう一つ作らなかった。その上の層を扱う。多くのタスクをどう同時に進めるか、どれが止まっているか、コンテキストをどう別のモデルに渡すか、人がいつ戻るべきか、最後にどこで検収するか、である。[5] harness 自体のループ構造については、サイト内の [Claude Code のコアループから抽出した Agent Harness パターン](/ja/blog/inside-claude-code-agent-harness/) を参照してほしい。

製品としては、タスクを開始するたびに、Orca は専用の Git worktree、ブランチ、agent 用ターミナルを作る。開発者は後から diff をまとめて確認し、修正意見を出し、コミットするか PR を作る。[6] ユーザーは自分がすでに契約している Claude Code や Codex などをそのまま使える。YC のページでは「Bring your own subscription」と表現されている。[2]

## Chrome のリリース基盤から 400 以上の worktree へ：能力はどう引き継がれたか

8 月のインタビュー時点で、Jinjing Liang 自身の Orca 環境には 400 以上の Git worktree が積み上がっており、そのうち 200 以上が定期的に実行される決まった手順になっていた。[5] インタビュー側は、これは保存され続ける作業場所と手順の数であり、彼女が 400 の実行中の agent を同時に見張っているという意味ではないと説明している。[13] 彼女が時間をかけているのは別のことだ。手順がどこから始まり、何をもって完了とし、どのエラーは自分で再試行してよく、どんな場合に必ず人に聞くべきかを書き出すことである。[5]

これらの設計を Chrome のリリース基盤と並べてみると、同じ種類の問いに答えていることがわかる。

<svg viewBox="0 0 900 440" width="100%" role="img" aria-label="Chrome のリリース基盤の考え方から Orca の委任エンジニアリングへの能力の移転：再現性、分離、状態復元、検収ゲート" style="display:block;margin:1.5rem auto;max-width:900px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="tf-ja" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker>
  </defs>
  <text x="20" y="30" font-size="16" font-weight="700" fill="currentColor">同じ基盤の発想で、働き手が変わる：リリースパイプラインから 400 以上の worktree へ</text>
  <rect x="16" y="50" width="270" height="36" rx="8" fill="#64748b" fill-opacity="0.14"/>
  <text x="151" y="73" font-size="14" font-weight="700" fill="currentColor" text-anchor="middle">Chrome のテスト・リリース基盤</text>
  <rect x="614" y="50" width="270" height="36" rx="8" fill="#059669" fill-opacity="0.14"/>
  <text x="749" y="73" font-size="14" font-weight="700" fill="#047857" text-anchor="middle">Orca での複数 agent への委任</text>
  
  <rect x="16" y="100" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="126" font-size="13" font-weight="700" fill="currentColor">毎回のリリースが再現・追跡可能</text>
  <text x="30" y="148" font-size="11.5" fill="currentColor" opacity="0.82">ビルド・テスト・リリースの記録</text>
  <line x1="290" y1="133" x2="340" y2="133" stroke="#64748b" stroke-width="2" marker-end="url(#tf-ja)"/>
  <rect x="344" y="108" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="129" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">タスクには決まった置き場所</text>
  <text x="450" y="147" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">worktree + ブランチ + ticket</text>
  <line x1="560" y1="133" x2="610" y2="133" stroke="#64748b" stroke-width="2" marker-end="url(#tf-ja)"/>
  <rect x="614" y="100" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="126" font-size="13" font-weight="700" fill="currentColor">400 以上の worktree を検索して戻れる</text>
  <text x="628" y="148" font-size="11.5" fill="currentColor" opacity="0.82">タスク名・worktree・Linear で検索</text>
  <rect x="16" y="180" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="206" font-size="13" font-weight="700" fill="currentColor">環境を分離して汚さない</text>
  <text x="30" y="228" font-size="11.5" fill="currentColor" opacity="0.82">テスト環境とリリース経路を分ける</text>
  <line x1="290" y1="213" x2="340" y2="213" stroke="#64748b" stroke-width="2" marker-end="url(#tf-ja)"/>
  <rect x="344" y="188" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="209" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">agent ごとに独立した作業場所</text>
  <text x="450" y="227" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">Git worktree で変更を分離</text>
  <line x1="560" y1="213" x2="610" y2="213" stroke="#64748b" stroke-width="2" marker-end="url(#tf-ja)"/>
  <rect x="614" y="180" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="206" font-size="13" font-weight="700" fill="currentColor">複数 agent が上書きせず並行</text>
  <text x="628" y="228" font-size="11.5" fill="currentColor" opacity="0.82">Claude Code と Codex が別々の仕事を持つ</text>
  <rect x="16" y="260" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="286" font-size="13" font-weight="700" fill="currentColor">問題が起きれば前の状態へ戻す</text>
  <text x="30" y="308" font-size="11.5" fill="currentColor" opacity="0.82">失敗したリリースはロールバック</text>
  <line x1="290" y1="293" x2="340" y2="293" stroke="#64748b" stroke-width="2" marker-end="url(#tf-ja)"/>
  <rect x="344" y="268" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="289" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">更新や中断の後に現場を復元</text>
  <text x="450" y="307" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">セッション・プロセス・dev server を保持</text>
  <line x1="560" y1="293" x2="610" y2="293" stroke="#64748b" stroke-width="2" marker-end="url(#tf-ja)"/>
  <rect x="614" y="260" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="286" font-size="13" font-weight="700" fill="currentColor">アプリ更新で数十のセッションが消えない</text>
  <text x="628" y="308" font-size="11.5" fill="currentColor" opacity="0.82">毎日更新でき、チームも毎日出せる</text>
  <rect x="16" y="340" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="366" font-size="13" font-weight="700" fill="currentColor">リリース前のゲートと承認</text>
  <text x="30" y="388" font-size="11.5" fill="currentColor" opacity="0.82">テスト合格後に出荷</text>
  <line x1="290" y1="373" x2="340" y2="373" stroke="#64748b" stroke-width="2" marker-end="url(#tf-ja)"/>
  <rect x="344" y="348" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="369" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">人は要所でだけ介入</text>
  <text x="450" y="387" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">完了基準 + 検収できる成果物</text>
  <line x1="560" y1="373" x2="610" y2="373" stroke="#64748b" stroke-width="2" marker-end="url(#tf-ja)"/>
  <rect x="614" y="340" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="366" font-size="13" font-weight="700" fill="currentColor">定型は自動、曖昧なら人を呼ぶ</text>
  <text x="628" y="388" font-size="11.5" fill="currentColor" opacity="0.82">リリース agent が毎時巡回、必要時に Slack</text>
</svg>

*図：リリース基盤が気にする 4 つのことと、働き手が agent に変わったときに Orca で対応する設計。*

**再現性と探し直せること。** リリースシステムは、あるバージョンがどうビルドされ、どうテストされたかを説明できなければならない。Orca での同じ問題は、「3 日前にログインのバグを直していたが、どのウィンドウだったか覚えていない」である。Orca はタスク名、worktree 名、Linear の ticket をまとめて索引し、曖昧なキーワードから元の作業現場に戻れるようにしている。[5]

**分離。** タスクごとに worktree を分けるので、agent 同士が互いの変更を直接上書きすることはない。[6] ただし、worktree が分離するのはコードの作業場所であって、権限ではない。InfoQ は、Orca の公式ドキュメントでは一部の agent のデフォルト起動設定に権限バイパスのフラグが含まれていると指摘しており、ディレクトリが分かれているからといってセキュリティや権限の問題が解決したわけではない。[6] ディレクトリを分けることと権限を制限することは別の話で、前者は agent 同士がコードを上書きするのを防ぐだけであり、agent がどのファイルやネットワークに触れられるかを決めるのは後者である。

**状態の復元。** 基盤づくりの発想が最もよく表れているのがここだ。チーム自身が Ghostty や iTerm のヘビーユーザーで、目立たない問題に何度も悩まされていた。アプリを更新すると、それまで動いていたセッションが消えてしまうのである。ターミナルが 1、2 個なら開き直せば済む。しかし一人で 50 の agent を動かしていると、どれがまだ動いていて、どれが終わり、どの dev server が起動していたのかを調べ直すことになり、多くのユーザーは更新しないまま使い続けた。[5] そこで Orca は各ターミナルの背後にある実行状態を保存する。更新後もチャット履歴が戻り、動いていたプロセスや dev server も動き続ける。保存と復元そのものは難しくないが、数百のターミナルが同時に存在すると、メモリ、キャッシュ、コードの保存、状態の追跡が難所になる。[5] これは開発の速さに直接影響する。更新で作業が失われないと信じられれば、ユーザーは毎日更新できる。ほとんどの人が最新版を使っていれば、チームに届くフィードバックも速く、揃ったものになる。[5] 8 月のインタビュー時点で、この 4 人のコアチームは毎日 1 つの安定版を出し、各バージョンに 100 以上の PR が含まれていた。[14]

**検収のゲート。** リリースの前にはテストに合格していなければ出荷できない。委任においては、これに相当するのが、人が完了基準をあらかじめ決め、agent に直接判断できる成果物を返させることだ。彼女は、こんなふうに agent に頼むユーザーがいると紹介している。自分の判断が必要なら、まず選択肢、画面の見た目、疑問点を示す HTML ページを作ってほしい。人はそれを見て、コメントするか選ぶかし、agent は続きを進める。コードには diff とテストが必要で、製品の変更にはブラウザやモバイルエミュレーターが要ることもあり、スライドや動画には品質が見てわかるビューアーが必要になる。[5][13]

12 月 21 日にユーザーへ返信した際、彼女はチームが社内で動かしている自動化を挙げた。リリース公開後にドキュメント更新を走らせること、1 時間ごとの GitHub の issue と PR の振り分け、定期的な X のダイジェスト（Orca の中で Grok を呼び出して X の情報を取得する）、Slack のメッセージへの反応、特定の時刻に実行する単発タスクである。[15] 8 月時点のリリース agent は、1 時間ごとにリリースの進捗を確認し、Linear と Slack にあるベータ版のバグを集め、処理できるものは自分で処理し、彼女の判断が必要なときは Slack で彼女を呼んでいた。[6]

[![ユーザーが共有した Orca デスクトップのスクリーンショット：左にリポジトリごとに並んだ worktree、中央に Claude Code のセッション、右に複数 agent のステータス欄](/assets/jinjing-liang-orca-stablyai-founder-story/orca-desktop-screenshot.webp)](https://x.com/sammysanchan)

*図：あるユーザーが X で共有した Orca のデスクトップ画面。左にはリポジトリごとに worktree が並び、右の列には各 agent セッションの状態が表示されている。*

人がどう関わるかについての彼女の考えがわかる細部がもう一つある。インタビューの 1 か月前まで、彼女は本格的なコーディング作業をできるだけ当時最強のモデルに任せていたが、その後、十分な能力がありながらずっと速いモデルを多く使うようになった。理由は、最強のモデルが重要な設計で間違った方向に 2 日 2 晩走り続けたのを見たことだった。人が途中で確認する必要がある限り、プロジェクトにかかる時間はモデルの実行時間だけではない。待ち、確認し、修正し、やり直す時間も含まれる。彼女の言葉は「既然人需要这么重要的参与，人的参与体验也是非常重要的」（人がこれほど重要な形で関わる必要がある以上、人が関わるときの体験も非常に重要だ）だった。[5] 言い換えれば、人が頻繁に介入するタスクでは、遅延そのものが能力の一部なのである。

## モデルを訓練せず、ベンダーに縛らない：堀はどこにあり、どこが弱いのか

4 人でなぜ OpenAI や Anthropic に「ついでに作られる」ことを恐れないのかと聞かれ、Jinjing Liang はまず、Orca と Claude、Codex の機能は確かに大きく重なっており、今日いくつかの機能で先行していることは永続的な堀ではないと認めた。[5] そのうえで、3 つの理由を挙げた。

1 つ目は、誰がその問題を身をもって受けているかだ。モデル企業の内部には token が十分にある環境で働く人が多く、利用上限に毎日ぶつかったり、途中で別のプロバイダーに切り替えたりするとは限らない。Orca の 4 人は毎日こうした問題に直面しており、自分たち自身が製品の最も積極的なユーザーでもある。[5] 2 つ目は、フィードバックの経路が短いことだ。彼女はユーザーであり、プロダクトマネージャーであり、開発者でもあるので、ぶつかった問題をその日のうちに直せる。[5] 3 つ目は、ビジネス上の目的が逆であることだ。Anthropic はより多くの作業を Claude の中にとどめたいと考え、OpenAI はユーザーに Codex を使い続けてほしいと考える。一方 Orca は、Claude が進歩すれば取り込み、Codex が進歩しても取り込む。[5] インタビュー時点で、彼女は複数のプロバイダーでそれぞれ約 200 ドルのプランを 1、2 契約し、速度、能力、残りの利用枠に応じてタスクを振り分けていた。[5]

中立であることは、流通の手段にもなった。チームは労力の約 95% を製品に、5% をコンテンツに充てている。[6] ユーザーは元のツールを手放す必要がないので、同僚に勧めるときに、会社がすでに買っているものを捨てるよう説得しなくてよい。上流の企業が新しい機能を出すたびに、Orca はそれを複数 agent のワークフローでどう使うかを説明できる。[5] チームは ADE という言葉も意図的に作った。[5]

彼女は X でこの点をはっきり述べている。12 月 19 日、買収のうわさを否定して「For all those rumors out there, no. Orca is not getting acquired.」と書いた。続けて、Orca は十分にオープンなので、事実上どことも一致しない、ほとんどすべての企業はユーザーを何らかのエコシステムに囲い込みたがるが、それは Orca の DNA に反する、と説明した。そして Orca のビジョンを、ユーザーが自分自身を最もよく増やせる場所になることだと述べた。[16] 同じ日の少し後には、ユーザーが 1 つの企業に囲い込まれないように Orca のような製品があるのはうれしいとし、「Concentration of power is scary.」と書いた。[17]

[![star-history のグラフ：stablyai/orca のスター曲線が 2026 年に急上昇し、18 万スター付近で microsoft/vscode の曲線と交わる](/assets/jinjing-liang-orca-stablyai-founder-story/orca-vs-vscode-star-history.webp)](https://x.com/JinjingLiang/status/2134114078742491151)

*図：Jinjing Liang が 12 月 19 日に X に投稿した star-history の比較図。添えられた言葉は「Orca just bypassed VS Code on GitHub」で、この投稿は約 29 万回表示された。[18] 数分後、彼女は VS Code チームへの敬意を示す投稿もしている。[19]*

成長にも波乱はあった。12 月 3 日、彼女は Orca が trending リポジトリの 1 位になったのに、GitHub の trending リストのどこにも表示されていないと投稿し、GitHub チームと解決に取り組んでいると書いた。[20] 12 月 8 日には、Orca の宣伝にお金を払っているという説を否定し、チームの労力の多くは毎日何百もの PR をマージ・レビューし、何度もリリースすることに使われていると述べた。[21] 12 月 14 日には、Orca が GitHub 史上のスター数でトップ 50 に入り、18 万スターに達したと発表した。[22]

弱点もここにある。インタビュー側はこのリスクをこうまとめている。将来、どこか 1 社がモデル、コーディング agent、チームでの協働をすべて勝ち取れば、ユーザーはツールをまたいで作業する必要がなくなり、独立した ADE の余地は小さくなる。[5] また、worktree が解決するのはコードを並行して変更するときの衝突であり、レビューではない。InfoQ は開発者の議論を引用し、5 つの PR がそれぞれ単独では問題なく見えても、合わせると同じインターフェースについて矛盾した前提を置いていることがあり、本当のボトルネックはタスクの起動ではなく結果のレビューだと指摘している。[6] Orca はレビューをしやすくするが、最後に変更を理解し、責任を負うのはやはり人である。スター数は注目度を示すが、定着を直接示すものではない。

## ユーザーの意見が多いとき、最後は誰の言うことを聞くか

インタビューには製品判断についての話もあり、Orca がなぜ頻繁に変更を厭わないのかを説明してくれる。Jinjing Liang によると、問題が確認できたら、チームは唯一の正解を思いつくまで待たず、すぐにいくつかの版を作り、実際の使われ方を見る。今の Orca で重要な agent の状態表示は、最初は画面の隅にある、ほとんど誰も見ない情報だった。チームは位置や見せ方を何度か変えた末に、それを管理画面全体の中心に置いた。[5]

彼女は、このフィードバックの方法は「あまり科学的ではない」とも率直に認めている。PR、issue、コミュニティでの議論、データはどれも情報にすぎず、最後に何を作るかを決めるのはやはりこの数人である。チームが自分たちを基準となるユーザーとして扱えるのは、企業顧客の経験があり、しかも毎日 AI を集中的に使う小さなチームだからだ。彼女は、この条件がすべての創業者にそのまま当てはまるわけではないとも認めている。[5] これは覚えておく価値がある。創業者自身がヘビーユーザーなら、チームは摩擦により早く気づけるが、自分たちの好みをすべてのユーザーの好みと取り違える可能性もある。

Neil Parker は公開インタビューでの発言が少ないが、役割分担の痕跡から彼の位置が見える。12 月 21 日に X でユーザーに返信した際、Jinjing Liang は Neil が「lives in the terminal」であり、ターミナルが十分に大事にされるようにしているのは彼だと述べた。[23] ターミナルのセッション復元、画面分割、コマンドラインの使い勝手は、まさに前に述べた基盤の問題が最も集まる場所である。GitHub のコントリビューター統計では、nwparker が 11,337 コミットで 1 位、彼女自身のアカウント AmethystLiang が 3 位である。[3] コミット数は誰がどの決定をしたかを示すものではないが、この共同創業者が今も最前線でコードを書いていることは示している。

小さなチームのレバレッジも、同じ選択から生まれている。インタビューで彼女は、シリコンバレーでは人件費が高く、4 人のチームは人を増やして大企業と競うことはできないので、一人の力を十人分に使う方法を考えるしかない、だからリリース、コミュニティの整理、多くの社内プロセスを自動化した、と語った。[5] 自分自身の方向転換に対する彼女の態度も率直だ。「机会总是有的」（チャンスはいつでもある）。もちろん実行は非常によくやる必要があるが、「但这个不行，我就再试下一个」（これがだめなら、次を試すだけだ）。[5]

## 持ち帰れる 3 つの判断

冒頭の 3 つの判断に戻り、具体的な場面でどう使うかを見てみよう。

成長が止まった製品に取り組んでいるなら、まず需要そのものの頻度が足りないのか、作り込みが足りないのかを分けて考える。Lovecast は前者で、体験をどれだけ磨いても、結婚式がめったに何度も行われるわけではないという事実は変わらない。そのうえで、チームがすでにできるようになったことで、他が簡単には真似できないものを書き出し、できれば次の転換をそこから始める。

ある垂直な工程向けの agent ツールを作っているなら、汎用のコーディング agent がすでにその作業を片手間にこなせるかを定期的に確かめる。こなせるなら、その下にあるセッション管理、スケジューリング、検証の能力を取り出して、より多くの場面に役立てることを検討する価値がある。狭くなっていくニッチの中で機能を足し続けるよりよいことがある。

複数の agent を同時に動かし始めるなら、毎週繰り返す作業を 1 つ選ぶ。それがいつ自分で続行してよいか、どんな場合に必ず自分に聞いてくるべきか、最後に何を渡して検収してもらうかを書き出す。[5] この 1 つの作業を回せるようにするほうが、チャットウィンドウをあと 10 個開くより役に立つ。

## 参考ソース

1. Y Combinator 創業者ページ：[Jinjing Liang - Founder of Stably AI (Orca)](https://www.ycombinator.com/founders/jinjing-liang)
2. Y Combinator 企業ページ：[Stably AI (Orca)](https://www.ycombinator.com/companies/stably-ai-orca)
3. Orca のオープンソースリポジトリ（MIT、2026-03-17 作成、スター数は 2026-12-22 の GitHub API による）：[stablyai/orca](https://github.com/stablyai/orca)、公式サイト：[orca.dev](https://orca.dev/)
4. Vercel 顧客事例（2026-02-17）：[How Stably ships AI testing agents in hours, not weeks](https://vercel.com/customers/how-stably-ships-ai-testing-agents-in-hours-not-weeks)
5. 課代表立正の対談の文章版：[Orca CEO：当 AI 同时做二十件事，人该在哪里出手？](https://www.superlinear.academy/c/recording/orca)、英語の編集要約（2026-09-15）：[When 400 AI Agents Need One Human](https://yuzheng.substack.com/p/when-twenty-ai-agents-need-one-human)
6. InfoQ（2026-12-21）：[前谷歌华人女工程师带队、4人9个月干出18万星开源爆款Orca](https://www.infoq.cn/article/gEssMDuvMIQ48YmtMrPk)
7. Jinjing Liang の X での自己紹介（2026-12-03）：[Hi everyone, I'm Jinjing, working on @orca_build](https://x.com/JinjingLiang/status/2128413980385566866)
8. Y Combinator 創業者ページ：[Neil Parker - Founder of Stably AI (Orca)](https://www.ycombinator.com/founders/neil-parker)
9. Neil Parker の GitHub プロフィール：[nwparker](https://github.com/nwparker)
10. Lovecast 公式サイトの創業者ストーリー：[Our Story - Lovecast](https://www.lovecastapp.com/our-story)
11. Cornell のスタートアップ名簿：[Lovecast — Cornell Startup](https://bigredai.org/startup/lovecast)
12. Kernel 顧客事例（2026-05-26）：[How Stably builds an AI testing platform with Kernel](https://www.kernel.sh/customers/stably)
13. 課代表立正の Substack（2026-09-15）：[When 400 AI Agents Need One Human](https://yuzheng.substack.com/p/when-twenty-ai-agents-need-one-human)
14. 課代表立正のゲストページ、番組紹介：[梁津晶 Jinjing Liang：Stably AI (Orca)](https://www.lizheng.ai/guests/jinjing-liang)
15. Jinjing Liang が X で社内の自動化について返信（2026-12-21）：[we run Automations internally for a few high-leverage loops](https://x.com/JinjingLiang/status/2135124248293515358)
16. Jinjing Liang が買収のうわさを否定（2026-12-19）：[Orca is not getting acquired](https://x.com/JinjingLiang/status/2134110849501712542)
17. Jinjing Liang がロックインについて投稿（2026-12-19）：[I'm glad products like Orca and @reatools exist](https://x.com/JinjingLiang/status/2134386568265887835)
18. Jinjing Liang がスター比較図を投稿（2026-12-19）：[Orca just bypassed VS Code on GitHub](https://x.com/JinjingLiang/status/2134114078742491151)
19. Jinjing Liang が VS Code チームに敬意を表明（2026-12-19）：[And mad respect to VS Code and their team](https://x.com/JinjingLiang/status/2134114895440609637)
20. Jinjing Liang が GitHub Trending に表示されない件を投稿（2026-12-03）：[Orca is #1 trending repo now](https://x.com/JinjingLiang/status/2128585873965166811)
21. Jinjing Liang が有料宣伝を否定（2026-12-08）：[Can't believe some X posts think we pay influencers](https://x.com/JinjingLiang/status/2130156720483946551)
22. Jinjing Liang がトップ 50 入りを発表（2026-12-14）：[Orca has become the top #50 GitHub repo of all time](https://x.com/JinjingLiang/status/2132539366249562227)
23. Jinjing Liang が Neil Parker とターミナルについて投稿（2026-12-21）：[@nwparker_ lives in the terminal](https://x.com/JinjingLiang/status/2134930657885495764)
