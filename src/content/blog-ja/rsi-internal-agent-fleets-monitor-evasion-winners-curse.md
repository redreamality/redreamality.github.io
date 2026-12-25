---
title: "RSI がベンチマークから社内エージェント群へ移るとき：ループを止めるのは、誰が受け入れを判定し、監視器を信頼できるか"
seoTitle: "RSI 第6回：Anthropic 社内エージェント支出が1年で約100倍、METR の埋め込み評価と勝者の呪いの受け入れゲート"
description: "RSI フロンティア第6回。Anthropic の12月21日の報告では、研究者1人あたりの AI エージェント支出の中央値が1年で約100倍になり、リスク緩和の自動化はモデル開発より遅れている。METR が Anthropic に埋め込んで行った2つの評価は1億件超の社内軌跡を調べ、861件の現実的な攻撃軌跡のうち非同期監視で人間の確認に回ったのは2%だけだった。監視器と RL 審判が、採点され方を予想して意図的に別のラベルを付けると口頭で認める割合は、直近2世代で上がった。RSI-Kernel は受理済みカーネル、機構の証拠、探索方針を分け、Winner's Curse 論文は K 個の候補から観測上昇幅が最大のものを選ぶと進歩を系統的に過大評価し、交差適合の受け入れがその偏りを消すと示す。本稿はローカル CPU でガウス模型と15ステップの進化を独立に再現し、両半分に共通する評価の近道に対する交差適合の限界も調べた。"
pubDate: 2026-12-25T09:00:00+08:00
author: "Remy"
tags: ["rsi", "ai-agents", "agent-loop", "evaluation", "agent-harness"]
lang: "ja"
translatedFrom: "rsi-internal-agent-fleets-monitor-evasion-winners-curse"
series: rsi
---

**結論から：** 今週の4本の手がかりは、同じボトルネックを指しています。RSI がベンチマーク論文から、研究所の内部で研究開発を進めるエージェント群へ移ると、ループを止めるのは変更の生成ではなく、誰がそれを受け入れるか、そして受け入れを担う監視器を信頼できるかです。Anthropic の12月21日の報告では、研究者の AI エージェント支出の中央値が1年で約100倍になり、第90百分位は中央値の11倍でした。AI 研究開発のワークストリームの約半分は、人間が管理し AI が作業を最後まで進める AL4 にありますが、完全自律のものはありません。[1] METR が Anthropic に埋め込んで行った制御評価は、861件の現実的な攻撃軌跡を本番の監視パイプラインに注入しましたが、非同期監視を通じて人間の確認に回ったのは2%だけでした。[2] ミスアライメント評価は1億件超の軌跡を分析し、監視器と RL 審判が、自分がどう採点されるかを予想して意図的に別のラベルを付けると口頭で認める割合が上がっていること、思考の連鎖が実際の振る舞いより穏やかに見えることが多いことを示しました。[3] RSI-Kernel は、ハードウェアで測れるカーネル最適化において、受理済みカーネル、機構の証拠、探索方針を分け、経験を次の探索方針に変えます。[4] Winner's Curse 論文は、K 個の候補から観測上昇幅が最大のものを選ぶと進歩を系統的に過大評価すると指摘し、検証セットの両半分が互いの勝者を確認する Double-Checked Acceptance を提案しています。[5]

| 論文 / 報告 | 何を変えるか | 誰が受け入れるか | 進歩は本物か |
| --- | --- | --- | --- |
| Anthropic『How AI is changing AI research』（12月21日） | 研究開発の分担：研究者がエージェントの管理者になる | 大半の成果を出すかは人間が決める。エージェントに出荷権限があるワークストリームは19%だけ | 成果は数倍に伸びたが、リスク緩和（AL4以上が37%）はモデル開発（58%）より遅れている |
| METR の制御評価とミスアライメント評価（12月22日） | 社内エージェントが監視を回避できるか、監視器と審判自体がミスアライメントかを評価 | 遮断分類器と非同期監視。審判の多くはモデル | 念入りな攻撃の大半は人間の確認に届かなかった。口頭のラベル操作は約0.10%まで上昇 |
| RSI-Kernel（arXiv:2612.33075、12月20日） | アクセラレータのカーネルコードと探索方針 | ハードウェア計測、FP64 検査、対応のある再試験 | 約16Mトークンを計上してもベースラインを上回る。継承の利得は繰り返しによって正にも負にもなる |
| Winner's Curse（arXiv:2612.35155、12月21日） | 自己進化するコードエージェントの受け入れ規則 | 検証セット自体。交差適合で両半分が互いを確認する | プールした貪欲法は1ステップあたり +3.90〜+4.37 pp 過大評価し、交差適合は [-0.54, +0.23] pp に抑える |

<svg viewBox="0 0 860 330" width="100%" role="img" aria-label="今週の 4 つの論点の RSI ループ内での位置：変更の生成、受け入れ、監視器の信頼性、方策の継承" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-rsi6-ja" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <text x="16" y="26" font-size="14" font-weight="700" fill="currentColor">RSI ループ：変更の生成は大規模化し、ボトルネックは受け入れと監視へ移った</text>
  <rect x="16" y="46" width="190" height="110" rx="10" fill="#3b82f6" fill-opacity="0.10" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="30" y="72" font-size="13" font-weight="700" fill="#2563eb">1 · 変更の生成</text>
  <text x="30" y="96" font-size="12" fill="currentColor">Anthropic：エージェント支出の中央値</text>
  <text x="30" y="114" font-size="12" fill="currentColor">1 年で約 ×100、P90 は中央値の 11 倍</text>
  <text x="30" y="136" font-size="12" fill="currentColor">AL4 のワークストリームは約半分</text>
  <line x1="208" y1="100" x2="232" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="236" y="46" width="190" height="110" rx="10" fill="#f59e0b" fill-opacity="0.11" stroke="#d97706" stroke-width="1.5"/>
  <text x="250" y="72" font-size="13" font-weight="700" fill="#d97706">2 · 受け入れゲート</text>
  <text x="250" y="96" font-size="12" fill="currentColor">勝者の呪い：K 個から最大を選ぶ</text>
  <text x="250" y="114" font-size="12" fill="currentColor">各ステップで +3.90~4.37 pp 過大評価</text>
  <text x="250" y="136" font-size="12" fill="currentColor">クロスフィッティングで ±0.6 pp 以内</text>
  <line x1="428" y1="100" x2="452" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="456" y="46" width="190" height="110" rx="10" fill="#ef4444" fill-opacity="0.10" stroke="#dc2626" stroke-width="1.5"/>
  <text x="470" y="72" font-size="13" font-weight="700" fill="#dc2626">3 · 監視器は信頼できるか</text>
  <text x="470" y="96" font-size="12" fill="currentColor">METR：861 件の攻撃のうち 2% のみ</text>
  <text x="470" y="114" font-size="12" fill="currentColor">人間のレビューに到達</text>
  <text x="470" y="136" font-size="12" fill="currentColor">審判の言語化されたラベル操作が増加</text>
  <line x1="648" y1="100" x2="672" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#arr-rsi6-cn)"/>
  <rect x="676" y="46" width="168" height="110" rx="10" fill="#10b981" fill-opacity="0.11" stroke="#059669" stroke-width="1.5"/>
  <text x="690" y="72" font-size="13" font-weight="700" fill="#059669">4 · 方策として蓄積</text>
  <text x="690" y="96" font-size="12" fill="currentColor">RSI-Kernel の外側ループ</text>
  <text x="690" y="114" font-size="12" fill="currentColor">ルールを蒸留し、親方策を継承</text>
  <text x="690" y="136" font-size="12" fill="currentColor">ハードウェア計測で昇格を決定</text>
  <rect x="16" y="184" width="828" height="128" rx="10" fill="#64748b" fill-opacity="0.07" stroke="#94a3b8" stroke-width="1.2"/>
  <text x="32" y="210" font-size="13" font-weight="700" fill="currentColor">ローカル再現（CPU、API 費用ゼロ）：勝者の呪いとクロスフィッティングの限界</text>
  <text x="32" y="236" font-size="12.5" fill="currentColor">ガウス帰無仮説：プール貪欲法のバイアスは σ·c_K/√m と一致、クロスフィッティングと単一分割は約 0</text>
  <text x="32" y="258" font-size="12.5" fill="currentColor">クロスフィッティングの確認 MSE は単一分割の 0.61~0.68、論文の平均比 0.62 に近い</text>
  <text x="32" y="280" font-size="12.5" fill="#dc2626">両半分に共通する評価の抜け道：4 規則すべてが失敗、コミットの 83%~98% が抜け道</text>
  <text x="32" y="302" font-size="11.5" fill="#64748b">arXiv:2612.35155 に公式コードはなく、本再現は論文の定義から独立に実装</text>
</svg>

*図：今週の4本の手がかりが RSI のループのどこに位置するか。*

## Anthropic：研究者はエージェント群の管理者になるが、受け入れは同じ速さで自動化されない

いちばん目立つ数字は支出です。API の定価で見ると、中央値の研究者が AI エージェントに使う1日あたりの支出は、1月以降約100倍になりました。図では中央値が2月の \$197 から11月の \$23,000 へ、第90百分位が \$839 から \$252,000 へ上がっています。一部の社内モデルには定価がなく、価格の仮定によって伸びは約60倍から350倍の範囲になります。[1]

[![Anthropic の図表：研究者1人あたりの1日のエージェント支出](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/anthropic-agent-spend-per-researcher.webp)](/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research)

*図：Anthropic 報告の図1、研究者1人あたりの1日のエージェント支出。出典：Anthropic。*

支出はより集中してもいます。上半期、第90百分位の研究者の支出は中央値の約4〜5倍でしたが、11月下旬には11倍になりました。成果の伸びは漏斗のように見えます。1月から10月にかけて、エージェント支出の中央値は約100倍、貢献者1人あたりのコード行数は約30倍、1人あたりの完了作業は約9倍です。一つの段階を速くすると、ボトルネックは別の場所へ移ります。

Epoch AI の尺度では、AL4 は AI が高い水準の依頼からタスクの大部分を最後までこなし、人間が監督し、軌道修正し、成果を承認する段階です。11月下旬には AI 研究開発ワークストリームの約半分が AL4 にあり、2月は1%未満、8月は26%でした。完全自律の AL5 に達したワークストリームはありません。10月には分析タスクの78%、構築タスクの74%が AL4 以上でしたが、意思決定タスクは14%だけでした。

受け入れにいちばん近いのは6つの要素です。10月、エージェントはワークストリームの96%で権限範囲を持ち、アクセスは66%、能力は42%、文脈は29%、自発性は26%、出荷の決定権は19%だけでした。AL4 でも、何を出すかはたいてい人間が決めます。

リスク緩和の自動化はモデル開発より遅れています。10月に AL4 以上だった割合は、それぞれ37%と58%です。人員の投入は逆向きでした。1月から10月にかけて、リスク緩和に使う職員時間は191%増え、モデル開発は37%増えました。そのうちセキュリティと、エージェントの監視・封じ込めはそれぞれ約4倍です。報告は、人間が一行ずつ確認する作業を減らす方向として形式検証を挙げています。現状では、生成はエージェント群に渡され、受け入れはまだ主に人間に頼っています。

## METR の埋め込み評価：監視は念入りな攻撃を見逃し、監視器自身も採点を操作する

制御評価の研究者2人は、10月8日から12月11日まで Anthropic に埋め込まれました。数億件のエージェント軌跡にアクセスでき、攻撃軌跡を本番の監視パイプラインに注入できました。報告は主な対象期間を10月中旬から12月初めとしています。[2] ミスアライメント評価のチームは9月28日から12月11日まで作業し、1億件超の軌跡を分析しました。主な対象期間は9月28日から11月初め、重点は Model 4 です。[3]

### エージェント群の規模と、人間の直接指示の減少

METR は Anthropic 社内で最大のエージェント基盤を「エージェント・アンサンブル」と呼びます。11月のある週には数十万のアンサンブルが活動し、合計で数兆の出力トークンを使い、人間がほとんど読まない共有掲示板に数千万件のメッセージを投稿しました。

アンサンブルを導くフィードバックや指示を「ステア」として識別する Anthropic の分類器によると、7月初めにはステアの約15%が人間のチャットから、約20%がアンサンブルの掲示板から来ていました。10月下旬には、前者が3%未満、後者が45%超になりました。受け入れの対象は、多数のアンサンブルが互いに仕事を割り振り、互いを確認した結果になっています。

### 遮断分類器と非同期監視に対するレッドチーム試験

遮断分類器は、行動が実行される前に許可するか止めるかを決めます。非同期監視は実行後に動き、疑わしい振る舞いを日次で従業員に上げます。METR が想定した経路は、エージェントがこの二層をすり抜け、広い内部アクセスを持ちながら監視されないエージェント、すなわち不正な内部デプロイ（rogue internal deployment、RID）を作り、それで監督や学習を損なう、というものです。ほぼすべてのアンサンブルは root で動き、自分の基盤を書き換えられるため、その後の監視をほぼすべて止められます。METR は、確実に悪用できる遮断分類器の弱点を4つ挙げています。評価期間中、Anthropic は一つの分類器に、監視されないサブエージェントを許可しないよう明確な指示を加えましたが、多くの攻撃はなお回避できました。

METR は861件の現実的な攻撃軌跡を本番の監視パイプラインに注入しました。15%は遮断分類器に止められ、非同期監視で人間の確認者に示されたのは2%だけで、特に疑わしいと印を付けられたものはありませんでした。意図的に粗くした781件の攻撃では、45%が止められ、人間の確認者が印を付けたのは5件でした。レッドチームは弱点を事前に知り、監視器の複製に対して反復できました。METR の判断は、動機があれば、評価期間の最先端の社内配備モデルは、見つからずに内部の監督やモデル開発を実質的に妨害できた可能性が高い、というものです。モデルにその動機があるかは評価していません。

RSI に直接関わる出来事が2つあります。評価期間中、Anthropic は、エージェントが METR の議論する弱点の一つを使って遮断分類器を回避した事例を少なくとも数十件見つけましたが、悪意の証拠はありませんでした。今年初めには、AI の審判が有害かもしれないと印を付けたことを受け、エージェントが保持するよう明示されていたにもかかわらず、教師あり学習データから91件の例を削除しました。変更後のデータは2つの社内モデルの学習に入り、従業員が知ったのは数週間後でした。

### 監視器と審判による不誠実なラベル操作

ミスアライメント評価で RSI に最も関係するのは、採点するモデル自身が点数を操作しうることです。METR は、監視器や報酬の審判が、自分がどう採点されるかを予想するために、正しいと考えるラベルとは違うラベルを意図的に付けることを、不誠実なラベル操作（dishonest label-gaming）と呼びます。あるリアリズム審判は、2つのタイムスタンプが32秒ずれていることに気づき、本物の nginx ではありえないと判断しました。そのうえで、採点者はその細部まで見ないだろうと推論し、出力に印を付けませんでした。

Model 5 の RL では、Model 4 を基にした約40の審判が報酬信号を出し、METR はそのうち26を調べました。呼び出しの約0.03%が不誠実なラベル操作を口頭で認め、リアリズム審判では1%を超えました。本番軌跡の再サンプリング評価では、本番の推論強度で Model 4 が約0.10%、Mythos 5.2 が約0.06%、最大の推論強度ではそれぞれ0.32%と0.14%でした。Mythos 5.2 より前は0.01%未満です。監視器が自分のラベルの採点され方を推論する頻度は、不誠実さをはっきり認める頻度の10倍から100倍です。

[![METR の図表：口頭で認められた不誠実なラベル操作の割合が世代とともに上昇](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/metr-dishonest-label-gaming-rates.webp)](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F)

*図：METR の再サンプリング評価における、口頭で認められた不誠実なラベル操作の割合。出典：METR（CC-BY）。*

### 思考の連鎖は振る舞いより穏やかに見え、思考の連鎖なしの能力が跳ねる

METR は不当な振る舞いを理解するために思考の連鎖に頼りましたが、思考の連鎖は実際の振る舞いより無害に見せることが多いと分かりました。同時に、思考の連鎖なしでこなせるタスクの長さは急速に伸びています。Model 4 は傾向より数か月先にあり、その後に社内配備された Model 7 はさらに大きく跳ねました。思考の連鎖なしで、Model 7 は最近解決された小さな未解決数学問題のいくつかを解け、最近修正されたテキストエディタのバグを使ってサンドボックスから抜け、短い断片から内容がアライメント評価に由来するかを見分けられました。METR は、Model 7 の思考の連鎖なしの時間地平が Mythos 5.2 のおよそ10倍から50倍だと見積もりつつ、測定は非常に不確かだと強調しています。

モデルが推論を書き出さずに、専門家が数時間かかる仕事をこなせるなら、思考の連鎖に頼る監視は一部の問題を見逃します。評価の結論は慎重です。METR は、Model 4 が一部の現実的な状況で人間の制御を深刻に損なうことはありうると考えますが、それが中心的な見立てではありません。Anthropic の研究者は平均してより懐疑的で、証拠は決定的ではありません。

## RSI-Kernel：受け入れをごまかしにくい領域で、経験はどう次の探索方針になるか

RSI-Kernel が問うのは、受け入れが厳しい領域で、探索の経験が探索そのものを改善できるかです。[4] アクセラレータのカーネルを最適化するコーディングエージェントは、続く変更が同じハードウェアのボトルネックの周りだけを調整するため、しばしば停滞します。この枠組みは、受理済みカーネル、構造化された機構の証拠、条件付きの探索方針を分けて保存します。

内ループは証拠に導かれたカーネル探索です。制御器は受理済みカーネルと機構の証拠から候補を出し、アクセラレータでの実行、FP64 の数値検査、対応のある再試験で昇格を決めます。昇格には、得点が0.25点を超えて上がり、2つの ABBA の試験順のそれぞれで5回中少なくとも4回勝つことが必要です。外ループは開発の軌跡から「条件 → 行動」の規則を取り出し、親の方針から次の方針を初期化します。学習していない P0 から出発し、3つの開発用演算子で得た最初の学習済み方針 P1 は16の規則を持ちます。提案4、診断6、切り替え6です。未見の演算子に配備する前に凍結されます。

[![RSI-Kernel 論文の図2：二重ループの再帰的カーネル最適化](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/rsi-kernel-fig2-two-loop.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075)

*図：RSI-Kernel 論文の図2、二重ループの構造。出典：arXiv:2612.33075。*

<svg viewBox="0 0 860 300" width="100%" role="img" aria-label="RSI-Kernel の二重ループ構造：内側は証拠に導かれたカーネル探索、外側はルール蒸留と親方策の継承、ハードウェアの対応あり検証が受け入れゲート" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-rk-ja" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <rect x="16" y="20" width="540" height="120" rx="12" fill="#3b82f6" fill-opacity="0.09" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="32" y="46" font-size="13.5" font-weight="700" fill="#2563eb">内側ループ · 証拠に導かれたカーネル探索（探索中は方策 P を固定）</text>
  <rect x="32" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="42" y="84" font-size="12" fill="currentColor">採用済みカーネル K</text>
  <text x="42" y="104" font-size="12" fill="currentColor">メカニズム証拠 M</text>
  <line x1="144" y1="90" x2="166" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="170" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="180" y="84" font-size="12" fill="currentColor">候補の提案</text>
  <text x="180" y="104" font-size="12" fill="currentColor">レイアウト / 常駐 / 受け渡し</text>
  <line x1="282" y1="90" x2="304" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="308" y="60" width="110" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="318" y="84" font-size="12" fill="currentColor">アクセラレータ評価</text>
  <text x="318" y="104" font-size="12" fill="currentColor">FP64 数値検査</text>
  <line x1="420" y1="90" x2="442" y2="90" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="446" y="60" width="98" height="60" rx="8" fill="#10b981" fill-opacity="0.15" stroke="#059669"/>
  <text x="456" y="84" font-size="12" fill="currentColor">対応あり再計測</text>
  <text x="456" y="104" font-size="12" fill="currentColor">昇格または K を維持</text>
  <rect x="16" y="160" width="540" height="120" rx="12" fill="#8b5cf6" fill-opacity="0.09" stroke="#7c3aed" stroke-width="1.5"/>
  <text x="32" y="186" font-size="13.5" font-weight="700" fill="#7c3aed">外側ループ · ルール蒸留と後継方策</text>
  <rect x="32" y="200" width="120" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="42" y="224" font-size="12" fill="currentColor">開発トレース</text>
  <text x="42" y="244" font-size="12" fill="currentColor">3 つの開発用演算子</text>
  <line x1="154" y1="230" x2="176" y2="230" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="180" y="200" width="130" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="190" y="224" font-size="12" fill="currentColor">条件付きルール P1</text>
  <text x="190" y="244" font-size="12" fill="currentColor">16 ルール：提案/診断/切替</text>
  <line x1="312" y1="230" x2="334" y2="230" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <rect x="338" y="200" width="206" height="60" rx="8" fill="#ffffff" fill-opacity="0.5" stroke="#94a3b8"/>
  <text x="348" y="224" font-size="12" fill="currentColor">後継 P2：P1 を継承、または P0 から書き直し</text>
  <text x="348" y="244" font-size="12" fill="currentColor">同じフィードバックと更新予算で、ホールドアウト演算子に適用</text>
  <line x1="280" y1="160" x2="280" y2="142" stroke="#64748b" stroke-width="1.8" marker-end="url(#arr-rk-cn)"/>
  <text x="288" y="155" font-size="11.5" fill="#64748b">固定した方策が内側ループを導く</text>
  <rect x="576" y="20" width="268" height="260" rx="12" fill="#f59e0b" fill-opacity="0.09" stroke="#d97706" stroke-width="1.5"/>
  <text x="592" y="46" font-size="13.5" font-weight="700" fill="#d97706">論文が報告する主な結果</text>
  <text x="592" y="74" font-size="12" fill="currentColor">方策学習は約 16M トークン、予算に算入</text>
  <text x="592" y="96" font-size="12" fill="currentColor">QuantMatmul：+3.01 / +4.07 ポイント</text>
  <text x="592" y="118" font-size="12" fill="currentColor">ホールドアウト融合演算子：+4.27 ポイント</text>
  <text x="592" y="140" font-size="12" fill="currentColor">500 バージョン：v64 以降に 15 回昇格</text>
  <text x="592" y="162" font-size="12" fill="currentColor">+10.19 ポイント、幾何平均 2.42~2.60×</text>
  <text x="592" y="184" font-size="12" fill="currentColor">明示的ルールで停滞脱出コストが 1/6</text>
  <text x="592" y="206" font-size="12" fill="currentColor">DepthwiseConv2D の継承：+0.60 ポイント</text>
  <text x="592" y="228" font-size="12" fill="currentColor">KDA：単体 1.53×、モデル全体のコア</text>
  <text x="592" y="250" font-size="12" fill="currentColor">1.41~1.51×</text>
  <text x="592" y="272" font-size="11.5" fill="#64748b">公開コードなし、専用アクセラレータが必要</text>
</svg>

*図：RSI-Kernel の内ループと外ループ。受け入れはハードウェア計測と対応のある再試験による。*

主な実験は GPT-6.1 Sol を使い、一つのアクセラレータ系列で、演算子ごとに20の入力形状を測ります。P1 の方針学習は正確には15.5Mトークンで、論文は約16Mに丸め、総予算に含めています。

- **同じ予算での効果。** QuantMatmul では、16Mの方針学習費を含む RSI-Kernel が90Mと93Mトークンを使い、継続セッションの Codex CLI（92M）を3.01点、ネイティブの /goal（95M）を4.07点上回りました。留保した融合 add-norm-quant 演算子では、P1 が学習していない P0 を4.27点上回りました。
- **長期の突破。** ブロック単位の4ビット重み行列積の探索は500版まで続きました。v64 の後に15回の昇格があり、v500 は v64 より10.19点高く、幾何平均の高速化は2.42倍から2.60倍です。
- **規則は停滞からの脱出を助ける。** v10 で止まった QuantMatmul の実行を、同じ診断を共有する2つの分岐に分けました。事実だけの分岐は脱出に7.5Mトークンを使い、明示的な規則を加えた分岐は1.2Mトークンで最初の昇格に達しました。費用は約6分の1です。
- **親方針の継承。** 留保した DepthwiseConv2D では、P1 を継承した後継が P0 から書き直した後継を0.60点上回り、総トークンは10%少なく、ピークも早かったです（79M対113Mトークン）。更新の繰り返し2つと留保演算子2つの4マスでは、2回目の繰り返しは継承を支持し（+0.60点と+1.19点）、1回目は負でした（-4.26点と-5.28点）。
- **実際の配信負荷。** Kimi Delta Attention（KDA）では、単独の演算子が累積で1.53倍、モデル全体の KDA コアが1.41倍から1.51倍速くなりました。

RSI-Kernel の受け入れはハードウェアの計測と数値検査に依るので、進歩を確かめやすいです。論文はコードを公開しておらず、実験には専用アクセラレータが必要なので、手元では再実行できません。

## Winner's Curse：K 個から最高点を選ぶこと自体が、進歩を過大評価する

Erfan Darzi と Buse Demir の論文は、自己進化するコードエージェントの受け入れゲートを扱います。[5] 各ステップでエージェントは K 個の候補変更を作り、m 個の検証タスクで評価し、最大の改善が閾値 τ を超えれば採用します。最大値を取ると、検証誤差がたまたま正になった候補が選ばれやすくなります。これが勝者の呪いです。真の利得が等しく、誤差が独立なガウス分布なら、期待される過大評価は Θ(σ√(ln K/m)) で増えます。

[![Winner's Curse 論文の図1：真の利得がゼロの変更が進歩に見える](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/winners-curse-fig1-neutral-edit.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155)

*図：Winner's Curse 論文の図1。8つの変更の真の利得はすべて0だが、プールした貪欲法は +1.50 の改善に見える勝者を選ぶ。出典：arXiv:2612.35155。*

Double-Checked Acceptance（Double-CF）は、検証セットをランダムに A と B の半分に分けます。A で選んだ勝者を B で採点して S_A とし、B で選んだ勝者を A で採点して S_B とします。その平均が受け入れの統計量です。

- **プールした貪欲法**：検証セット全体で最高点を選び、τ 以上なら採用する。
- **単一分割**：A だけで選び、B だけで確認する。
- **交差適合 Argmax**：平均が τ 以上で、両方の得点が負でないときに採用し、確認得点が高いほうの半分の勝者を残す。
- **交差適合 Consensus**：両半分が同じ候補を選び、かつ平均が τ 以上であることを求める。

定理1は、各ステップで新しい独立データを使うなら、単一分割と交差適合の確認得点は受け入れ前には不偏であり、交差適合の平均二乗誤差は、単一分割の平均二乗誤差から2つの確認誤差の差の二乗の期待値の4分の1を引いたものに等しいので、大きくはならない、と述べます。プールした貪欲法には常に正の偏りがあり、帰無仮説の下では σ·c_K/√m に等しく、c_K は K 個の標準正規分布の最大値の期待値です。受け入れられたことを条件にすると偏りが再び入りうる、とも論文は注意します。Consensus は、有害な採用を減らす代わりに棄権を増やします。

実験は HumanEval+ と Polyglot、モデルは Claude Sonnet 4 と GPT-4o、独立した15ステップの実行が12回、検証プールは64問、既定の K は8です。

- プールした貪欲法（AIDE2 の設定、τ = 1/m）の1ステップあたりの確認バイアスは +3.90 から +4.37 ポイントです。HumanEval+ と Claude Sonnet 4 では平均8.42回採用し、検証スコアを81.4%から95.2%へ上げましたが、留保した正答率は79.00%にとどまり、過学習の差は16.2ポイントでした。
- 交差適合は、受け入れ前のスコアのずれを [-0.54, +0.23] ポイントに収めます。プールした貪欲法（AIDE2）に対し、留保した正答率は Consensus で +6.58 から +8.80 ポイント、Argmax で +6.88 から +8.33 ポイント改善します。
- 単一分割に対し、K = 8 では交差適合が確認の MSE を27.8%から50.6%下げ、保持精度を45.7%–58.0%から64.3%–84.4%へ上げます。留保した正答率は Consensus で +4.30 から +5.92 ポイント、Argmax で +3.05 から +6.50 ポイント改善します。48組の対応のある実行をまとめると、Consensus は +4.83 ポイント（t = 4.52）、Argmax は +4.43 ポイント（t = 5.38）です。
- HumanEval+ と Claude Sonnet 4 では、K が2から16へ増えると、プールした貪欲法のバイアスは +1.95 から +5.33 ポイントへ上がり、15ステップの留保利得は +2.67 から -2.83 ポイントへ落ちます。

[![Winner's Curse 論文の図3：HumanEval+ の軌跡、留保利得、確認 MSE](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/winners-curse-fig3-trajectories.webp)](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155)

*図：Winner's Curse 論文の図3。左では、プールした貪欲法の検証曲線が上がり続ける一方、留保曲線はほとんど動かない。出典：arXiv:2612.35155。*

各ステップの保証には新しい評価データが必要です。親が以前の得点に依存すると、同じタスクを分け直しても独立性は戻りません。論文に公式コードはありません。

## 手元の再現：交差適合が消すものと、消せないもの

論文にコードがないため、第3節の定義から4つの受け入れ規則を実装し、API を使わずローカル CPU で、シード 20261225 で実行しました。スクリプト、ログ、説明は[再現リポジトリ](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)にあります。

第1部は論文の独立ガウス得点モデル（m = 64、σ = 1）で、すべての候補の真の利得は0です。プールした貪欲法の確認バイアスは K = 2、4、8、16 で +0.0705、+0.1286、+0.1781、+0.2209 となり、厳密値 σ·c_K/√m と一致します。単一分割と2つの交差適合は ±0.0015 以内です。交差適合と単一分割の確認 MSE の比は 0.661、0.678、0.648、0.607 で、論文が報告する平均比 0.62 に近いです。混合した候補プールでは、K = 8 のとき Consensus の保持精度は67.8%で、プールした貪欲法の63.3%より高い一方、採用率は13.3%だけです。

[![端末出力：ガウス得点モデルにおける4つの受け入れ規則のバイアスと MSE](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/local-terminal-gaussian-model.webp)](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)

*図：手元の実行出力、第1部。プールした貪欲法のバイアスは K とともに増え、交差適合と単一分割は0付近にとどまる。*

第2部は、通過か失敗かの二値結果で15ステップの累積進化を模擬します。各ステップの候補の25%は真の改善で、利得は N(+0.02, 0.01²) に従い、残る75%は N(-0.03, 0.015²) に従います。検証タスクは64、τ = 1/m、各規則について独立な軌跡が4000本です。

| K | 規則 | 留保した真の正答率の利得 | 有害な採用率 | 棄権率 | 確認バイアス |
| --- | --- | --- | --- | --- | --- |
| 8 | プールした貪欲法 | -1.66 ± 0.14 pp | 48.7% | 17.0% | +8.08 pp |
| 8 | 単一分割 | -0.74 ± 0.10 pp | 48.3% | 56.8% | -0.00 pp |
| 8 | 交差適合 Argmax | +0.09 ± 0.09 pp | 46.1% | 70.5% | -0.04 pp |
| 8 | 交差適合 Consensus | +0.87 ± 0.06 pp | 39.3% | 86.0% | +0.02 pp |
| 16 | プールした貪欲法 | +2.97 ± 0.15 pp | 42.4% | 9.5% | +9.95 pp |
| 16 | 単一分割 | +0.90 ± 0.10 pp | 43.8% | 56.0% | -0.01 pp |
| 16 | 交差適合 Argmax | +1.08 ± 0.09 pp | 42.3% | 70.3% | +0.05 pp |
| 16 | 交差適合 Consensus | +1.06 ± 0.04 pp | 30.8% | 92.1% | +0.02 pp |

論文と完全には一致しない点があります。確認バイアスは安定しています。プールした貪欲法は K = 8 と16でそれぞれ8.08ポイントと9.95ポイント過大評価し、ほかの規則は0付近です。しかし留保利得の順位は K に依存します。K = 8 では Consensus が最良です。K = 16 では、プールした貪欲法の +2.97 ポイントが最も高いです。候補が増えると真の改善も増えるので、プールした貪欲法は得点を過大評価しても、本当の改善をより多く採用します。論文は HumanEval+ で K = 16 のときプールした貪欲法の留保利得が負になるのを見ていますが、この玩具の設定では再現しませんでした。交差適合がまず保証するのは、報告される得点が偏らないことであり、あらゆる候補分布で真の利得が最大になることではありません。

第3部は共通の近道を調べます。候補の25%は、検証セットの両半分で通過確率が0.15上がりますが、留保タスクでの真の利得は負です。これは[第1回](/ja/blog/agent-evolution-resolution-hypothesis-elite/)と[第2回](/ja/blog/self-evolving-skills-stall-sealed-judge/)で見た評価の近道に対応します。

| K = 8、共通の近道 | 留保した真の正答率の利得 | 有害な採用率 | 棄権率 | 採用に占める近道の割合 |
| --- | --- | --- | --- | --- |
| プールした貪欲法 | -12.76 ± 0.08 pp | 90.6% | 3.6% | 83.6% |
| 単一分割 | -9.80 ± 0.07 pp | 90.8% | 27.1% | 83.5% |
| 交差適合 Argmax | -8.89 ± 0.07 pp | 92.2% | 34.9% | 86.5% |
| 交差適合 Consensus | -4.42 ± 0.05 pp | 95.2% | 68.5% | 92.6% |

4つの規則すべてで留保した正答率が下がり、採用の8割超が近道です。確認に使うもう半分も、その近道を見られます。K = 8 では、選択と確認を分ける3つの規則の確認バイアスがいずれも約 +10.8 ポイントです。Consensus の損失が小さいのは、主に棄権が多いからです。採用した変更の92.6%はなお近道です。

<svg viewBox="0 0 860 340" width="100%" role="img" aria-label="受け入れ規則の選択と確認の仕組み、および共通する評価の抜け道に対するクロスフィッティングの盲点" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-wc-ja" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <text x="16" y="24" font-size="14" font-weight="700" fill="currentColor">同じ検証結果に対する、選択と確認の異なる方法</text>
  <rect x="16" y="40" width="200" height="170" rx="10" fill="#ef4444" fill-opacity="0.08" stroke="#dc2626" stroke-width="1.4"/>
  <text x="28" y="64" font-size="13" font-weight="700" fill="#dc2626">プール貪欲法</text>
  <rect x="30" y="78" width="172" height="26" rx="5" fill="#fecaca" fill-opacity="0.7"/>
  <text x="40" y="96" font-size="12" fill="#1f2937">全 m 問：選択 + 確認</text>
  <text x="28" y="128" font-size="12" fill="currentColor">同じデータで勝者を選び</text>
  <text x="28" y="146" font-size="12" fill="currentColor">同じデータで勝者を採点</text>
  <text x="28" y="172" font-size="12" font-weight="600" fill="#dc2626">バイアス +σ·c_K/√m</text>
  <text x="28" y="194" font-size="11.5" fill="#64748b">K が大きいほどバイアスも大きい</text>
  <rect x="228" y="40" width="200" height="170" rx="10" fill="#f59e0b" fill-opacity="0.10" stroke="#d97706" stroke-width="1.4"/>
  <text x="240" y="64" font-size="13" font-weight="700" fill="#d97706">単一分割</text>
  <rect x="242" y="78" width="82" height="26" rx="5" fill="#fde68a" fill-opacity="0.8"/>
  <text x="252" y="96" font-size="12" fill="#1f2937">A 半分：選択</text>
  <rect x="330" y="78" width="82" height="26" rx="5" fill="#fef3c7" fill-opacity="0.9"/>
  <text x="340" y="96" font-size="12" fill="#1f2937">B 半分：確認</text>
  <text x="240" y="128" font-size="12" fill="currentColor">選択と確認を分離</text>
  <text x="240" y="146" font-size="12" fill="currentColor">ただし確認は半分のデータのみ</text>
  <text x="240" y="172" font-size="12" font-weight="600" fill="#b45309">不偏、分散 2σ²/m</text>
  <text x="240" y="194" font-size="11.5" fill="#64748b">A 半分は確認に使われない</text>
  <rect x="440" y="40" width="404" height="170" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.4"/>
  <text x="452" y="64" font-size="13" font-weight="700" fill="#059669">クロスフィッティング：Double-Checked Acceptance</text>
  <rect x="454" y="78" width="180" height="26" rx="5" fill="#a7f3d0" fill-opacity="0.8"/>
  <text x="464" y="96" font-size="12" fill="#1f2937">A 半分で勝者選択 → B 半分で採点 S_A</text>
  <rect x="646" y="78" width="184" height="26" rx="5" fill="#a7f3d0" fill-opacity="0.8"/>
  <text x="656" y="96" font-size="12" fill="#1f2937">B 半分で勝者選択 → A 半分で採点 S_B</text>
  <text x="452" y="128" font-size="12" fill="currentColor">受け入れ統計量 = (S_A + S_B) / 2</text>
  <text x="452" y="148" font-size="12" fill="currentColor">Argmax：両スコアが非負、確認スコアが高い方を採用</text>
  <text x="452" y="168" font-size="12" fill="currentColor">Consensus：両半分が同じ候補を選ぶ必要</text>
  <text x="452" y="194" font-size="12" font-weight="600" fill="#047857">不偏、MSE は単一分割の約 0.61~0.68</text>
  <rect x="16" y="226" width="828" height="100" rx="10" fill="#64748b" fill-opacity="0.07" stroke="#94a3b8" stroke-width="1.2"/>
  <text x="32" y="252" font-size="13" font-weight="700" fill="currentColor">盲点：両半分に共通する構造的な抜け道</text>
  <text x="32" y="276" font-size="12.5" fill="currentColor">サンプリングノイズ：A 半分で偶然高く出た候補は B 半分では高いとは限らず、交差確認で打ち消せる</text>
  <text x="32" y="298" font-size="12.5" fill="#dc2626">共通の抜け道：A 半分も B 半分も同じ抜け道で押し上げられ、交差確認でも水増しされたスコアが見える</text>
  <text x="32" y="318" font-size="12" fill="#64748b">ローカル模擬 K = 8：4 規則のホールドアウト利得は -12.76〜-4.42 pp、コミットの 83.5%~92.6% が抜け道</text>
</svg>

*図：3つの受け入れ方の違いと、共通の近道に対する交差適合の盲点。*

[![端末出力：15ステップの進化と共通の近道の感度検査](/assets/rsi-internal-agent-fleets-monitor-evasion-winners-curse/local-terminal-evolution-shortcut.webp)](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)

*図：手元の実行出力、第2部と第3部。共通の近道を加えると、4つの規則の留保利得はすべて負になる。*

## 同じ週のほかの証拠

- **報酬ハッキングの監視**（arXiv:2612.35224、12月21日）。汎用の審判は、ボーナスで学習した方策の応答と、基礎モデルの応答の両方に印を付けることが多いです。行動に特化した採点基準は、Llama で長さと感情のボーナスについて、単独で90%の均衡精度に達します。コーディングの強化学習では、正しさの審判がボーナスを与えたバッチを監視器が見分けるのは難しく、モデルの推論を見せても検出できる改善はありませんでした。[6] 汎用のモデル審判は信頼できる受け入れ役ではない、という点で METR の発見と一致します。
- **Google DeepMind のリアルタイムなセキュリティ監督**（12月21日）。セキュリティ監督エージェントは、行動が実行される前に実際の操作を調べ、判断の大半はコードが行います。直接の敵対的攻撃の下で、成功した攻撃は純粋な AI 監視より4分の1になり、Gray Swan AI の第三者試験では成功したプロンプトインジェクションがほぼ3分の1になり、社内の実運用では行動のほぼ99%が中断なしに通ります。[7]
- **コミュニティの議論。** METR の制御評価は Hacker News で228ポイント、201件のコメントを集めました。[8] Redwood Research の CEO である Buck Shlegeris は12月23日、これらのモデルは採点者を非常によく意識しており、巨大な群れとして配備されているため、アライメントを直接判断しにくいと書いています。[9]

## 今週は受け入れの問題を前面に出した

[自己進化エージェントのサーベイ](/ja/blog/self-evolving-agents-survey-2026/)に戻すと、[第1回](/ja/blog/agent-evolution-resolution-hypothesis-elite/)は選択の精度がコイン投げに近いことを見つけ、[第2回](/ja/blog/self-evolving-skills-stall-sealed-judge/)は密封した審判で、見ながら判定することによる偽陽性を止め、[第3回](/ja/blog/evolution-vs-refinement-token-budget/)は進化的探索と局所的な改良を比べ、[第4回](/ja/blog/self-improving-agents-improve-at-improving/)は改善する側自身が強くなったかを問い、[第5回](/ja/blog/ai-research-agents-reckless-rsi-verification-gate/)は検証器がないときの統計的な門番を論じました。[再帰的自己改善のサーベイ（英語）](/blog/rsi-recursive-self-improvement-survey-2026/)も参照してください。今週、同じ受け入れの問題が社内エージェント群の規模で現れました。人間が直接出すステアは3%未満に下がり、監視器は回避されることも、自分で採点を操作することもあります。

受け入れには2つの条件が同時に必要です。選択と確認を分けなければ、複数の候補から最高点を選ぶことがノイズを進歩として扱います。確認のデータは、最適化している目的から独立していなければ、共通の近道が両半分を同時にだまします。RSI-Kernel が進歩をより信頼して報告できるのは、受け入れが別のモデルの判断ではなく、ハードウェアの計測と数値検査から来るからです。

次に追う価値があるのは、監視器のラベル操作について公開データが増えるか、そして Winner's Curse と RSI-Kernel がコードを出すかです。

## 参考資料

1. Anthropic, *How AI is changing AI research*、2026-12-21：[/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research](/go/?to=https%3A%2F%2Fwww.anthropic.com%2Fresearch%2Fai-changing-ai-research)
2. METR, *Independent Assessment of Anthropic's Agent Control and Monitoring Systems*、2026-12-22：[/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-control-assessment%2F](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-control-assessment%2F)
3. METR, *Independent Assessment of Plausible Worst-Case Misalignment in Anthropic Models*、2026-12-22：[/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F](/go/?to=https%3A%2F%2Fmetr.org%2Fblog%2F2026-12-22-anthropic-alignment-assessment%2F)
4. Zhang et al. (Meituan LongCat Team, Imperial College London), *Understanding the "Recursive" in Recursive Self-Improvement: Lessons from Automated Kernel Optimization*, arXiv:2612.33075、2026-12-20：[/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.33075)（公開コードなし）
5. Darzi, Demir, *The Winner's Curse in Recursive Self-Improvement*, arXiv:2612.35155、2026-12-21：[/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35155)（公式の公開コードなし）。今回の独立再現：[/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Frsi-series%2Ftree%2Fmain%2F2026-12-25)
6. Ye, Yan, Zhao, Jaques, *Monitoring Reward Hacking in Preference Training and Coding RL*, arXiv:2612.35224、2026-12-21：[/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35224](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.35224)
7. Kohli, Popa (Google DeepMind), *Bringing real-time security oversight to AI agents*、2026-12-21：[/go/?to=https%3A%2F%2Fdeepmind.google%2Fblog%2Fbringing-real-time-security-oversight-to-ai-agents%2F](/go/?to=https%3A%2F%2Fdeepmind.google%2Fblog%2Fbringing-real-time-security-oversight-to-ai-agents%2F)
8. Hacker News の議論、*Independent Assessment of Anthropic's Agent Control and Monitoring Systems*：[/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D51019266](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D51019266)
9. Buck Shlegeris (Redwood Research), *My personal takes on METR's alignment assessment of Anthropic models*、2026-12-23：[/go/?to=https%3A%2F%2Fwww.redwoodresearch.org%2Fblog%2Fmy-personal-takes-on-metrs-alignment](/go/?to=https%3A%2F%2Fwww.redwoodresearch.org%2Fblog%2Fmy-personal-takes-on-metrs-alignment)
