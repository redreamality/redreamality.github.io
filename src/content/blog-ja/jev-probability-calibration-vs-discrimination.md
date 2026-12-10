---
title: "Jev の確率はいつ信用できるか：較正は直せても、識別力は直せない"
description: "arXiv:2612.07552 を読む。Jev のような型付き決定モデルが返す確率は、適用するデータで較正されているときに限って測定値として使える。温度スケーリングは平均的な確信度を直せるが、正解報酬だけの学習で失われた識別力は戻らない。アノテーターの意見が割れる入力や、証拠を削った入力でもモデルは自信を保つ。制限付き読み出しの仕組み、3つの学習目標の比較、導入前チェックリスト付き。"
pubDate: 2026-12-10T10:35:00+08:00
author: "Remy"
tags: ["jev", "System One", "evaluation", "llm", "agent-loop"]
lang: "ja"
---

**結論から：** Jev が返す確率を測定値として使えるのは、それを適用するデータ集合の上で較正されている場合に限られます。たとえば平均確率から「チケットのうち返金依頼が何割か」を見積もるような使い方です。Rafet Sifa ら 4 人の著者は arXiv:2612.07552 で 3 つの結論を出しています（数値はすべて著者報告）。温度スケーリングは平均的な確信度を正しく戻せるものの、学習段階で失われた識別力は戻せないこと。アノテーター自身の意見が割れる入力でも、単一ラベルで学習したモデルは明確な入力とほとんど同じくらい自信を持つこと。そして入力から証拠を消し去っても、Jev をはじめとする複数の決定モデルは高い確信度を返し続けることです。[1]

実務に落とすと 3 点です。割合を見積もる前に、対象データから数百件をラベル付けし、最上位の回答だけでなく各回答の較正を確かめること。確信度でルーティング、エスカレーション、絞り込みを行うなら、ECE だけでなく AUROC も報告すること。空欄、話題違いのテキスト、もともと意見が割れるサンプルが混ざっているなら、その部分を別に測り、全体の較正でカバーできると思い込まないことです。

## この論文が問うていること

![arXiv:2612.07552 の1ページ目：タイトル、著者、要旨](/assets/jev-probability-calibration-vs-discrimination/paper-first-page.webp)

*図：論文の1ページ目。v1 は 2026 年 12 月 4 日公開で、著者はボン大学、Fraunhofer IAIS、Lamarr 研究所、Accura AI Labs の所属です。[1]*

このサイトでは Jev を Claude Code に組み込む話、rubric 評価者として使う話、アラインメント失敗の検出に使う話を書いてきました。この論文が問うのはもっと根本的なことで、Jev が返す確率はそもそも何を表していて、いつ「測定」として扱えるのか、という問題です。

著者が挙げるのは翻訳品質チェックの例です。翻訳サービスが訳文ごとに「原文の意味を変えていないか」を問い、返ってきた確率を平均すれば重大エラー率を見積もれます。この推定が期待値として正しいのは確率が較正されている場合、つまり 0.2 を付けられた訳文のうち実際に約 20% に重大エラーがある場合で、文ごとの正解率はこれを保証しません。著者は、集合のすべてのレコードに同じ型付き質問を投げるこの使い方を、確率的意味述語（probabilistic semantic predicate）と呼びます。[1] 「Jev は正確か」と問うより、この捉え方のほうが役に立つと私は考えます。多くの人はもともとバッチで判定してから件数を数えたり閾値を引いたりしていて、そこで結果を左右するのは個々の回答の正否ではなく、確率そのものの性質だからです。

## Jev の確率はどう読み出されるか

論文はこの種のモデルに共通する仕組みを制限付き読み出し（restricted readout）として定義します。言語モデルは最後の位置で語彙全体に logits を出し、型付き質問はいくつかの回答だけを宣言していて、各回答には 1 つのトークンが対応します。そのトークンの logits を取り出して温度 T で割り、softmax をかけると、回答上の分布 q が得られます。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 600 366" role="img" aria-label="restricted readout" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:600px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="26.0" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">制限付き読み出し：回答トークンだけ残して正規化する</text><text x="10.0" y="52.0" font-size="13" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">次トークン確率</text><text x="360.0" y="52.0" font-size="13" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">正規化後の q</text><rect x="20.0" y="241.0" width="40.0" height="19.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="40.0" y="235.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.05</text><text x="40.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">なし</text><rect x="76.0" y="203.0" width="40.0" height="57.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="96.0" y="197.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.15</text><text x="96.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">軽度</text><rect x="132.0" y="146.0" width="40.0" height="114.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="152.0" y="140.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.30</text><text x="152.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">中程度</text><rect x="188.0" y="222.0" width="40.0" height="38.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="208.0" y="216.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.10</text><text x="208.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">重度</text><rect x="250.0" y="108.0" width="44.0" height="152.0" rx="3" fill="#94a3b8" fill-opacity="0.35" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4"/><text x="272.0" y="102.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.40</text><text x="272.0" y="278.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">その他のトークン</text><line x1="20.0" y1="260.0" x2="316.0" y2="260.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="20.0" y="304.0" font-size="13" text-anchor="start" font-weight="bold" fill="#3b82f6" fill-opacity="1">Z = 0.60（回答に乗った分）</text><text x="20.0" y="324.0" font-size="13" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">L = 0.40（漏れた分）</text><line x1="320.0" y1="150.0" x2="352.0" y2="150.0" stroke="currentColor" stroke-opacity="0.8" stroke-width="2"/><polygon points="352.0,150.0 344.8,153.5 344.8,146.5" fill="currentColor" fill-opacity="0.8"/><rect x="370.0" y="235.1" width="40.0" height="24.9" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="390.0" y="229.1" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.083</text><text x="390.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">なし</text><rect x="426.0" y="185.0" width="40.0" height="75.0" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="446.0" y="179.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.250</text><text x="446.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">軽度</text><rect x="482.0" y="110.0" width="40.0" height="150.0" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="502.0" y="104.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.500</text><text x="502.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">中程度</text><rect x="538.0" y="209.9" width="40.0" height="50.1" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="558.0" y="203.9" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.167</text><text x="558.0" y="278.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">重度</text><line x1="370.0" y1="260.0" x2="590.0" y2="260.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="370.0" y="304.0" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">ハード判定：中程度（レベル 2）</text><text x="370.0" y="324.0" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">期待レベル s(q) ≈ 1.75、正規化 ȳ ≈ 0.58</text><text x="10.0" y="354.0" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">q は回答間の比率しか残さない。Z と L は別に記録する必要がある</text></svg></figure>

*図：論文 2.2 節の例。苦情の深刻度を 4 段階で問うと、4 つの回答トークンは語彙全体で 0.05、0.15、0.30、0.10 を得て合計 Z = 0.60、残りの L = 0.40 は他のトークンに乗ります。正規化すると q = (0.083, 0.250, 0.500, 0.167)、ハード判定は「中程度」、期待レベルは約 1.75 です。[1]*

命題 1 は、q がちょうど「次のトークンが回答集合に入る」という条件の下での条件付き分布であることを示します。その代わり、q はモデルがもともと回答集合にどれだけの確率を置いていたかを忘れてしまうので、著者は回答集合に乗った質量 Z と漏れた質量 L を診断量として別に定義しています。2 つの分布の Z がまったく違っても、q は同じになり得ます。[1]

制限付き読み出しは Jev の発明でもありません。PET の verbalizer トークン読み出しや、評価トークンの確率で期待スコアを出す G-Eval は何年も前からあります。論文の判断ははっきりしていて、新しいインターフェースだからといって確率が自動的に較正されるわけではなく、読み方は以前と同じであり、較正の良し悪しはどう学習したか、入力が学習データからどれだけ離れているかで決まる、というものです。[1]

### 平均が正しくなるのはいつか

命題 2 が論文全体の土台です。読み出しが対象母集団で較正されていれば、予測分布の母集団平均は参照回答の真の平均に等しく、独立同分布のサンプルでは標本平均が不偏かつ一致な推定量になります。はい／いいえ問題の陽性割合、多肢選択の各クラスの割合、順序尺度の平均レベルは、すべて同じ原理で推定できます。[1]

著者がすぐ後に付け加える 2 つの制限は、命題そのものより覚えておく価値があると私は思います。較正は十分条件であって必要条件ではなく、ある群で過大評価し別の群で過小評価すれば全体平均はたまたま打ち消し合いますが、母集団の構成が変われば崩れます。また、ある言語対や分野で較正された述語が、別の分野でも較正されているとは限りません。[1]

もう一つ、工学的に実用的な概念が系譜キー（lineage key）です。各意味変数にモデルのバージョン、質問の指示、回答集合、推論設定を記録しておけば、モデルの更新や質問の書き換えは古い変数の新しい値ではなく、新しい計測器として扱えます。[1]

### 較正と識別は別物

論文は読み出しの良し悪しを 2 つの軸に分けます。較正は確信度の大きさの話で、平均確信度が正解の頻度に等しいかを見ます。よく使われる指標は ECE です。識別は確信度の順序の話で、正しい判断がおおむね誤った判断より高い確信度を得ているかを見ます。こちらは AUROC で測ります。割合の推定に必要なのは前者で、閾値でレコードを選んだり、どの判断をより強いモデルや人に回すか決めたりするのに必要なのは後者です。[1]

## 3 つの学習目標は確率をどこへ押しやるか

第 4 節は、得られるフィードバックによって 3 つの状況に分けて理論的に分析しています。

**完全なラベル、交差エントロピー。** 交差エントロピーは狭義に適切なスコア規則（strictly proper scoring rule）で、予測分布が真の分布に一致するときだけ期待損失が最小になるので、理論上の最適解は較正されています。ただしそれには学習データが無限であること、ラベルが結果の本当の不確実性を反映していることが必要で、現実にはどちらも成り立ちません。有限の学習集合にきつく当てはめるほど新しい入力で過信するようになり、曖昧なサンプルを除いたラベルや多数決で置き換えたラベルは、それが描く結果より確実なので、モデルはその確実さをそのまま受け継ぎます。前者は学習後の温度フィットで直せますが、後者は直せません。同じ種類のラベルで温度をフィットしても、その確実さを再現するだけだからです。[1]

**選んだ回答が正しかったかだけが分かる場合、正解報酬。** 多くの運用では正解は見えず、ルーティングした依頼が解決したか、提案が採用されたかしか分かりません。これは文脈付きバンディット（contextual bandit）問題です。q を方策とし REINFORCE で期待報酬を最大化すると、期待報酬は q について線形なので、正解率の低い回答から高い回答へ確率を移すと常に得をし、最適解は実際の確からしさにかかわらず、正解率が最も高い回答に全確率を賭けることになります。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 600 332" role="img" aria-label="objectives" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:600px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">各回答の真の正解確率が p = (0.6, 0.3, 0.1) のとき、各目標の最適 q</text><rect x="20.0" y="116.0" width="26.0" height="84.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="33.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a0</text><rect x="54.0" y="158.0" width="26.0" height="42.0" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="67.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a1</text><rect x="88.0" y="186.0" width="26.0" height="14.0" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="101.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a2</text><line x1="16.0" y1="200.0" x2="124.0" y2="200.0" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="70.0" y="234.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">真の p</text><text x="70.0" y="250.0" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">0.6/0.3/0.1</text><rect x="166.0" y="116.0" width="26.0" height="84.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="179.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a0</text><rect x="200.0" y="158.0" width="26.0" height="42.0" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="213.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a1</text><rect x="234.0" y="186.0" width="26.0" height="14.0" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="247.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a2</text><line x1="162.0" y1="200.0" x2="270.0" y2="200.0" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="216.0" y="234.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">交差エントロピー（理想条件）</text><text x="216.0" y="250.0" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">= p</text><rect x="312.0" y="60.0" width="26.0" height="140.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="325.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a0</text><text x="359.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a1</text><text x="393.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a2</text><line x1="308.0" y1="200.0" x2="416.0" y2="200.0" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="362.0" y="234.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">正解報酬のみ</text><text x="362.0" y="250.0" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">1/0/0</text><rect x="458.0" y="95.0" width="26.0" height="105.0" rx="3" fill="#3b82f6" fill-opacity="0.85"/><text x="471.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a0</text><rect x="492.0" y="165.0" width="26.0" height="35.0" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="505.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a1</text><text x="539.0" y="214.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">a2</text><line x1="454.0" y1="200.0" x2="562.0" y2="200.0" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="508.0" y="234.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">正解 + Brier（c = q_a）</text><text x="508.0" y="250.0" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.85">≈ 0.75/0.25/0</text><text x="10.0" y="280.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">• 交差エントロピーは狭義に適切なスコア規則。データ無限かつラベルが不確実性を保てば最適 q は p</text><text x="10.0" y="300.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">• エントロピーボーナスは崩壊を防ぐが、最適は softmax(p/λ) に移り λ で決まる</text><text x="10.0" y="320.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">• 単一ラベル学習では各例の p は 0 か 1。正解 + Brier の最適も再びラベル全賭け</text></svg></figure>

*図：論文 4.1.2 節と 4.2.2 節の計算例。真の正解確率が (0.6, 0.3, 0.1) のとき、正解報酬は q を (1, 0, 0) へ押しやります。最上位の回答は 10 回に 4 回間違えるにもかかわらずです。同じ読み出しを回答と確信度の両方に使い、報酬に Brier 項を加えると、最適はおよそ (0.75, 0.25, 0) です。[1]*

1 つの回答に全確率を賭けた読み出しは停留点でもあります。その回答の勾配はゼロで、他の回答はサンプリングされないので、間違っていても抜け出せません。エントロピーボーナスで崩壊は防げますが、最適は softmax(p/λ) に移り、確率は正解の見込みではなく λ で決まってしまいます。[1]

**報酬に Brier 項を加える。** 論文が引用する Damani らの方法では、モデルが回答 a を選び、別に確信度 c を報告し、報酬は正解の得点から (c − r)² を引いたものです。期待報酬は c が a の真の正解確率に等しいとき最大になります。[1] ただしこの構成は、回答と確信度が別々の出力であることに依存しています。型付き決定モデルでは同じ q が両方を兼ねるので、c = q_a とすると正解項は q を最上位の回答へ押し、Brier 項が引き戻し、最適は折衷にとどまります。それでも Brier 項は入力ごとに確信度と結果を比べるので、「難しい入力にも易しい入力にも同じ確信度」という読み出しを罰し、較正はできなくても、正解報酬が消してしまう識別の一部は保てるはずだ、というのが著者の見立てです。[1]

**温度で何が直せるか。** 温度はすべての logits を同じ定数で割るので、回答の順位も正解率も変わりません。回答が 2 つなら最上位回答の確率は 2 つの logit の差の単調関数で、その確率で入力を並べた順序は温度ではまったく変わりません。回答がもっと多ければ順序は少し変わり得ますが、著者の実験ではほとんど変わりませんでした。つまり温度は確信度を平均として正しくはできても、信じるべき判断とそうでない判断を見分ける助けにはほとんどならず、学習で消えた難易の差は後からは戻りません。[1]

### エージェントにとって重要な帰結

同じ分析を多段の決定に広げると、エージェントは各ステップで Choice 質問によって行動を選び、最後にタスクが成功したかだけを知ります。1 ステップの行動にはそれ自体の正解がないので較正は語れず、語れるのは各ステップでの「このタスクは完了できるか」という予測です。これを対数損失か Brier スコアで別に学習すれば、現在の方策の下での成功確率に収束し、ベースラインにも使えるし、運用時にいつ人へ引き渡すかの判断にも使えます。[1] 問題は、Brier 項を行動を学習する報酬に直接入れたときに起きます。

<figure class="not-prose my-6"><svg viewBox="0 0 600 312" role="img" aria-label="brier abandon" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:600px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">多段タスクで Brier 項を行動報酬に入れると、諦めるほうが得になる</text><text x="10.0" y="48.0" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">v = 0.3、結果は H = 10 ステップ後に判明</text><text x="10.0" y="66.0" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">1 ステップあたりの期待ペナルティ v(1−v) = 0.21</text><line x1="20.0" y1="120.0" x2="270.0" y2="120.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.2"/><rect x="50.0" y="120.0" width="70.0" height="108.0" rx="3" fill="#ef4444" fill-opacity="0.8"/><text x="85.0" y="112.0" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">挑戦</text><text x="85.0" y="246.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0.3 − 10 × 0.21 = −1.8</text><rect x="170.0" y="118.0" width="70.0" height="4.0" rx="3" fill="#10b981" fill-opacity="0.9"/><text x="205.0" y="112.0" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">放棄</text><text x="205.0" y="140.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">0</text><text x="330.0" y="48.0" font-size="12.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">係数 β を掛けると：挑戦 = 0.3 − 2.1β</text><line x1="330.0" y1="143.3" x2="580.0" y2="143.3" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.2"/><line x1="330.0" y1="90.0" x2="330.0" y2="250.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.2"/><text x="330.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.0</text><text x="380.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.1</text><text x="430.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.2</text><text x="480.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.3</text><text x="530.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.4</text><text x="580.0" y="264.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.5</text><text x="326.0" y="107.3" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.3</text><text x="326.0" y="147.3" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0</text><text x="326.0" y="227.3" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">-0.6</text><line x1="330.0" y1="103.3" x2="580.0" y2="243.3" stroke="#ef4444" stroke-opacity="0.9" stroke-width="2.2"/><line x1="330.0" y1="143.3" x2="580.0" y2="143.3" stroke="#10b981" stroke-opacity="0.9" stroke-width="2.2"/><text x="578.0" y="235.3" font-size="12" text-anchor="end" font-weight="bold" fill="#ef4444" fill-opacity="1">挑戦</text><text x="578.0" y="135.3" font-size="12" text-anchor="end" font-weight="bold" fill="#10b981" fill-opacity="1">放棄</text><line x1="401.4" y1="90.0" x2="401.4" y2="250.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.2" stroke-dasharray="4 3"/><text x="407.4" y="100.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">β > 0.14 で放棄が優位</text><text x="455.0" y="280.0" font-size="12" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">β</text><text x="10.0" y="302.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">数値は論文 4.2.2 節の計算例。目的関数の分析のみで実験はない</text></svg></figure>

*図：論文 4.2.2 節の計算例。成功確率 v = 0.3 で結果が 10 ステップ後に分かる場合、予測が完全に較正されていても 1 ステップごとに v(1 − v) = 0.21 の期待ペナルティを負い、挑戦の期待報酬は −1.8、放棄は 0 です。係数 β が約 0.14 を超えると放棄のほうが有利になります。[1]*

著者の提案は、行動は結果だけで学習し、予測は独自の適切なスコアを教師あり損失として別に学習することです。[1] この部分は目的関数の分析だけで実証は今後の課題とされているので、実験で観察されたことではなく導かれたリスクです。それでも、このサイトで書いてきた[エージェントループ](/ja/tags/agent-loop/)の話とよく噛み合います。「タスクをこなす」と「自分が成功できるか予報する」の 2 つの信号を同じ報酬に混ぜると、モデルは結末がすでに決まった道ばかり選ぶことを覚えかねず、それは不確実なタスクを早々に投げ出す振る舞いとして表れます。

## 実験 1：学習目標を変えると、温度は ECE を直せても AUROC は直せない

この実験群で**テストしているのは Jev ではありません**。著者は Qwen3-1.7B の非思考モードを LoRA（ランク 16）で微調整し、各回答を 1 トークンに符号化しました。データは Bespoke Nimble（学習 2,676 問、ホールドアウト 324 問、検証用に別途 290 問）と MNLI（学習 10,000 ペア、検証 1,000 ペア、テスト 2,000 ペア）です。バンディットフィードバックは模擬で、1 問につき 64 個の回答をサンプリングし、ラベルと一致したかだけをモデルに伝え、ε = 0.2 の一様探索を混ぜています。各設定は 5 シードで実行しました。[1]

![論文の表 2：3 つの学習目標の正解率、ECE、AUROC](/assets/jev-probability-calibration-vs-discrimination/table2-calibration-discrimination.webp)

*図：論文の表 2。5 シードの平均と標準偏差（著者報告）。温度は検証分割でフィットし、教師あり学習は完全ラベル、バンディット学習はバンディットフィードバックのみを使います。[1]*

いちばん安定しているのは MNLI の列で、学習前のベースモデルは正解率 0.667、ECE 0.210 です。交差エントロピーで学習すると正解率 0.907、ECE 0.056、AUROC 0.87 で、T = 2.0 をフィットすると ECE は 0.030 になります。正解報酬だけでは正解率 0.897、ECE 0.102 で全設定中最悪、AUROC は 0.76 しかありません。フィットした温度は 8.9 で ECE は 0.028 まで下がりますが、AUROC は 0.75 のままです。Brier 項を加えると正解率 0.908、ECE 0.086、AUROC 0.83 で、温度 5.0 の後は ECE 0.024、AUROC 0.82 です。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 600 396" role="img" aria-label="calibration vs discrimination" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:600px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">MNLI での3つの学習目標：温度は点を上下に動かすが、左右にはほぼ動かさない</text><line x1="80.0" y1="50.0" x2="80.0" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="80.0" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.70</text><line x1="193.6" y1="50.0" x2="193.6" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="193.6" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.75</text><line x1="307.3" y1="50.0" x2="307.3" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="307.3" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.80</text><line x1="420.9" y1="50.0" x2="420.9" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="420.9" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.85</text><line x1="534.5" y1="50.0" x2="534.5" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="534.5" y="346.0" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.90</text><line x1="80.0" y1="50.0" x2="580.0" y2="50.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="54.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.00</text><line x1="80.0" y1="120.0" x2="580.0" y2="120.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="124.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.03</text><line x1="80.0" y1="190.0" x2="580.0" y2="190.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="194.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.06</text><line x1="80.0" y1="260.0" x2="580.0" y2="260.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="264.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.09</text><line x1="80.0" y1="330.0" x2="580.0" y2="330.0" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2"/><text x="74.0" y="334.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.7">0.12</text><text x="330.0" y="366.0" font-size="12.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="1">AUROC（識別力、右ほど良い）</text><text x="18" y="190" font-size="12.5" text-anchor="middle" fill="currentColor" transform="rotate(-90 18 190)">ECE（上ほど良い）</text><line x1="466.4" y1="173.7" x2="489.1" y2="129.0" stroke="#3b82f6" stroke-opacity="0.7" stroke-width="1.8"/><polygon points="489.1,129.0 488.9,137.0 482.7,133.8" fill="#3b82f6" fill-opacity="0.7"/><circle cx="466.4" cy="180.7" r="6" fill="#3b82f6"/><circle cx="489.1" cy="120.0" r="6" fill="none" stroke="#3b82f6" stroke-width="2.2"/><text x="456.4" y="178.7" font-size="11.5" text-anchor="end" font-weight="bold" fill="#3b82f6" fill-opacity="1">交差エントロピー</text><text x="456.4" y="193.7" font-size="11" text-anchor="end" font-weight="normal" fill="#3b82f6" fill-opacity="1">AUROC 0.87 · ECE 0.056</text><text x="465.1" y="144.0" font-size="11" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.85">T = 2.0: 0.88 · 0.030</text><line x1="216.4" y1="281.0" x2="193.6" y2="124.3" stroke="#ef4444" stroke-opacity="0.7" stroke-width="1.8"/><polygon points="193.6,124.3 198.1,131.0 191.2,132.0" fill="#ef4444" fill-opacity="0.7"/><circle cx="216.4" cy="288.0" r="6" fill="#ef4444"/><circle cx="193.6" cy="115.3" r="6" fill="none" stroke="#ef4444" stroke-width="2.2"/><text x="226.4" y="286.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="#ef4444" fill-opacity="1">正解報酬のみ</text><text x="226.4" y="301.0" font-size="11" text-anchor="start" font-weight="normal" fill="#ef4444" fill-opacity="1">AUROC 0.76 · ECE 0.102</text><text x="203.6" y="119.3" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">T = 8.9: 0.75 · 0.028</text><line x1="375.5" y1="243.7" x2="352.7" y2="115.0" stroke="#10b981" stroke-opacity="0.7" stroke-width="1.8"/><polygon points="352.7,115.0 357.4,121.5 350.6,122.7" fill="#10b981" fill-opacity="0.7"/><circle cx="375.5" cy="250.7" r="6" fill="#10b981"/><circle cx="352.7" cy="106.0" r="6" fill="none" stroke="#10b981" stroke-width="2.2"/><text x="385.5" y="248.7" font-size="11.5" text-anchor="start" font-weight="bold" fill="#10b981" fill-opacity="1">正解 + Brier</text><text x="385.5" y="263.7" font-size="11" text-anchor="start" font-weight="normal" fill="#10b981" fill-opacity="1">AUROC 0.83 · ECE 0.086</text><text x="362.7" y="110.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">T = 5.0: 0.82 · 0.024</text><text x="86.0" y="306.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">塗り：T = 1</text><text x="86.0" y="322.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">白抜き：温度フィット後</text><text x="10.0" y="386.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">データ：論文の表 2、MNLI 2,000 ペア、5 シード平均（著者報告）</text></svg></figure>

*図：表 2 の MNLI の数値を「識別 × 較正」平面に描いたもの。3 本の矢印は温度フィットによる移動で、ほぼ垂直です。ECE は大きく改善し、AUROC はほとんど動きません。[1]*

温度フィット後は 3 つの目標すべての ECE が 0.024 から 0.030 に収まり、平均確信度だけでは優劣がほとんど分かりません。一方、左右の位置は学習時に決まっていて、正解報酬は最も左にあり、温度では引き戻せず、Brier 項が差の大半を埋めています。Nimble でも順序は同じですが、差はシード間のばらつきの範囲内です。[1]

![論文の図 1：学習中の過信](/assets/jev-probability-calibration-vs-discrimination/fig1-overconfidence-training.webp)

*図：論文の図 1。実線は T = 1、点線と白抜きの点は各エポック後に温度をフィットした結果です（著者報告）。[1]*

図 1 は時間軸を加えています。交差エントロピーの読み出しはエポックが進むにつれて過信を強め、正解率はほとんど変わりません。正解報酬は最初のエポックの終わりにはほぼ全確率を最上位の回答に乗せています。Brier 項はどのエポックでも少し良いものの、ずっと過信したままです。著者の説明は的確で、単一ラベルの学習では各サンプルで回答が正しい確率は 1 か 0 のどちらかであり、そうした入力では組み合わせ報酬の最適もまたラベルへの全賭けに戻るので、Brier 項は過信の増加を遅らせるだけで、ラベルに当てはまりきると抑えられなくなる、というものです。[1] さらに、Nimble でフィットした温度は補正しすぎて、読み出しはむしろ少し自信不足になります。検証問題が別のソース系統から来ていて、テスト問題より難しいからです。温度が較正するのは、フィットに使った分布だけです。

## 実験 2：アノテーターの意見が割れるサンプルでも、モデルは自信満々

次に著者は、MNLI で学習し温度も MNLI の検証分割でフィットした読み出しを ChaosNLI で測りました。ChaosNLI の 1,599 ペアにはそれぞれ 100 人のアノテーターのラベルがあり、まさに意見が割れるサンプルが選ばれています。著者は各ペアを 100 票に展開して数えるので、あるペアでの回答の正解率はその得票率になります。[1]

![論文の表 3：ChaosNLI の争点サンプルにおける MNLI 読み出しの較正](/assets/jev-probability-calibration-vs-discrimination/table3-chaosnli.webp)

*図：論文の表 3（著者報告）。後半 4 列は多数派回答の得票率でペアを分け、最も意見が割れるものから最も明確なものへ並べています。[1]*

MNLI のテスト分割では 3 設定とも較正が良く、ECE は 0.024 から 0.030 です。ChaosNLI では正解率が 0.52 前後に落ちる一方で平均確信度は 0.85 から 0.88 にとどまり、ECE は 0.33 から 0.36、10 倍以上に悪化します。より示唆的なのはグループ別の列で、多数派の得票率が半分未満の 191 ペアから 0.8 以上の 289 ペアまで、多数派の得票は半分未満から 5 分の 4 超へ上がるのに、確信度の上昇はどの設定でも 0.07 未満です。交差エントロピーの読み出しは 0.81 から 0.87 に上がるだけです。[1]

つまり、これらの読み出しの MNLI での較正は、その入力の混ざり具合がたまたま合っていたことに支えられていて、入力ごとの不確実性を推定した結果ではありません。著者は原因を学習目標ではなく学習データに求めています。各ペアにラベルが 1 つしかないので、意見の割れは「似た文に別のラベルが付いている」ことから間接的に学ぶしかなく、温度はすべての入力を一律に縮めるので、特定の入力の確信度だけを下げることもできません。対応する処方はアノテーターの票をソフトラベルとして学習することですが、論文はこの実験をしていません。[1]

### 割合の推定はどれくらい外れるか

![論文の表 4：割合推定の誤差](/assets/jev-probability-calibration-vs-discrimination/table4-prevalence.webp)

*図：論文の表 4。3 つの回答について、平均確率と真の割合の差の絶対値の最大値をパーセントポイントで示したもの（著者報告）。最終行は参照用の一様分布です。[1]*

表 4 は命題 2 を直接検証しています。MNLI のテスト分割ではすべての設定で誤差は 2.5 ポイント以内で、ECE を大きく下げた温度スケーリングもこの誤差は下げていません。交差エントロピーの読み出しはフィット前後で 1.1 と 1.6 です。ChaosNLI では誤差が 10 から 13 ポイントに広がり、一様分布をそのまま出したときの 12.9 と同じくらいの大きさです。すべての設定が「含意」の割合を過小評価していて、読み出しがアノテーターより「含意」を選ぶ回数が少ないためです。誤差はどの回答を選ぶかにあり、温度は確信度を変えても選ぶ回答は変えないので、取り除けません。著者によれば、ChaosNLI 自体でフィットした温度を含めどんな温度でも、誤差は約 8 ポイントを下回りませんでした。[1] つまり ECE が低くても割合が正しく推定できているとは限らず、割合を監視するときに見る指標を間違えると、いくら調整しても無駄になります。

## 実験 3：証拠を消しても、Jev は自信を保つ

実際のバッチ処理には、空欄、プレースホルダー、話題違いのテキストが必ず混ざります。5.5 節が測るのはその状況で、ここで Jev はインターフェース越しにテストされるブラックボックスの 1 つです。[1]

著者は SST-2、SUBJ、AG News から各 400 件のテキストを取り、固定のランダム順で単語をプレースホルダーに置き換える割合を増やしながら、各段階の正解率と最上位回答の平均確信度を記録しました。さらに、空文字列、プレースホルダーの列、埋め草テキストといった証拠がまったくない 13 件の入力を用意し、選択肢をすべての巡回順で問いました。テスト対象は Qwen3.5-9B を基にした 4 モデル（制限付き読み出しを持つ事後学習モデル、Nimble、Kev、Clef-Flash）と、Kev と Clef の 27B 版、そして Jev です。質問はすべて Choice で、証拠がなくなれば較正されたモデルはクラス事前分布を返すべきであり、これらのタスクは均衡しているので一様分布が正解になります。[1]

![論文の図 2：単語を削る過程での各モデルの確信度と正解率](/assets/jev-probability-calibration-vs-discrimination/fig2-confidence-without-evidence.webp)

*図：論文の図 2。白抜きの点は原文、塗りつぶしの点は全削除、星は証拠がないときに到達すべき位置、点線は完全な較正です（著者報告）。[1]*

いくつかのモデルは証拠がなくなっても強い好みを保ちました。Clef-Flash は正解率がチャンスレベルまで落ちても確信度は高いままです。最後の数語が消えると Clef-Flash と Jev はかえって再び自信を強め、SUBJ では Nimble も同様でした。証拠のない入力では Jev と 2 つの Clef はほぼ常に同じラベルを選び、レビューは「否定的」、テキストは「客観的」とされます。Jev は空のニュース記事もほとんどすべて同じトピックに振り分けました。AG News では確信度は正解率とともに下がるものの、一様分布より上にとどまり、それが最もはっきりしているのが Jev です。[1]

完全なレビューではどのモデルもほぼ完全に較正されているのに、証拠がなくなると大きく差が出て、完全なテキストでフィットした温度（Jev の場合はインターフェースが返す確率の対数でフィット）でも確信度を一様分布まで下げられません。大きなモデルにしても解決せず、Clef-27B は Clef-Flash と同じくらい自信を持ち、Kev-27B はレビューでは一様分布に近づくものの SUBJ では近づきません。[1]

### データで直せるが、混ぜ方が大事

図 2(d) の対処実験は著者自身が学習した Qwen の読み出しに戻っていて、**Jev ではありません**。AG News の 4,000 記事で LoRA により 2 エポック学習し、シードは 1 つだけです。完全な記事だけで学習すると、証拠がないときの自信は学習前よりむしろ強くなり、温度でも変わりません。学習レコードの 4 分の 1 を単語の 90% から 100% を削りクラス事前分布を目標にしたレコードに変えると、全削除テキストでの確信度は事前分布まで下がりますが、まだ証拠のあるテキストでは自信不足になります。さらに別の 4 分の 1 を、最大 80% の単語を削って元のラベルを残したレコードに変えると、曲線全体が較正に近くなりました。[1]

著者はこの影響を試算しています。均衡したレビュー集合の 5 分の 1 が空のレビューで、モデルがそれをすべて否定的と判定すれば、否定的レビューの割合の推定は半分から 0.6 近くまで上がります。完全なレビュー 1 件 1 件ではほぼ較正されていてもです。[1] 抜き取り検査ではたいてい中身のあるレコードを見るので、本番ではこの偏りに気付きにくいでしょう。

## Jev の確率を測定値として使う前のチェックリスト

第 6 節は実験結果を利用上の要件に落としています。導入の順に整理し、括弧内に私の補足を付けます。[1]

1. **適用する集合の上で較正する。証拠のないレコードも含めて。** 温度を別のソースでフィットしないこと。Nimble の例のとおり補正しすぎることがあります。（空値、切り詰め、話題違いのサンプルを別の層として抜き出して確認する。）
2. **割合の推定では、最上位回答の ECE ではなく各回答の較正を見る。**（レポートに「平均確率と抽出ラベルの割合」の対比を直接載せる。）
3. **概念が曖昧なら、意見の割れを残した目標で学習する。** たとえばアノテーターの票の分布です。
4. **レコードの選別、ルーティング、エスカレーションに使うなら、識別力も報告する。** 正解報酬だけで学習しないこと。
5. **すべての値に系譜キーを付ける。**
6. **多段のエージェントでは、行動と成功予測を分けて学習する。**

6.2 節はさらに、意味変数が安くなると人は一度に大量に作るようになると注意しています。有意水準 0.05 で 500 個の変数を検定すれば、効果がまったくなくても約 25 個が「有意」になるので、偽発見率を制御しホールドアウトデータで再現する必要があります。下流の推定でも測定誤差を考慮すべきで、たとえば prediction-powered inference は同じ集合の小さなラベル付きサンプルでの平均誤差で平均を補正し、較正がなくても偏りを取り除けます。[1] 最後の点が最も実用的だと思います。較正がうまくいかないときは、少しのラベル付け予算で、関心のある平均値を直接補正すればよいのです。

## 未解決の問題と、このサイトの Jev シリーズとの読み合わせ

第 7 節の未解決問題のうち、Jev のユーザーに直接関係するのは次の点です。[1]

- **証拠がないとき何と答えるべきか。** 型付き質問は宣言された回答に全確率を置きます。Z や、一部のオープンモデルが加えている明示的な「不明」選択肢が証拠の欠如を確実に知らせるかは、まだ分かっていません。
- **どの較正なのか。** 最上位回答、分布全体、各回答それぞれの較正は互いに食い違い得ます。著者は、Jev のインターフェースが返す confidence が正解確率ではなく分布の形を表していることも指摘しています。
- **新しい質問の較正。** 開発者が書いた新しい質問、たとえば「この返金依頼は不正か」について、ベンチマーク上の較正結果から分かることはわずかです。Jev の回答は選択肢に付けた定義より選択肢の名前に従う傾向があることも、既存研究で示されています。
- **学習目標の出どころ。** TypeSafe のワークフロー評価は正解ラベルを使わず、2 つのフロンティアモデルの平均確率にどれだけ近いかでモデルを採点しています。それが測るのは参照モデルとの似かたであって、答えの正しさではありません。

一点はっきりさせておくと、論文の学習目標の実験は Qwen3-1.7B で行われていて、Jev 自体を学習する実験はしておらず、TypeSafe も学習方法を公開していません。著者は 7.4 節で、「強化学習が較正をもたらす」という主張の多くが同じ目標での教師あり学習と比較されていないと指摘しているだけです。[1] ですからこれらの結論が教えてくれるのは「正解だけに報酬を与えると何が起きるか」であり、Jev がどう学習されたかを逆算する材料にはなりません。

このサイトの記事と読み合わせるなら、[『One Month After Jev』](/blog/open-decision-models-2026-survey-benchmarks/)（英語）が引いた「較正はモデル単体ではなくモデルとデータ分布の組の性質だ」という見方を、この論文は命題 2 と ChaosNLI での 10 倍の ECE 差に置き換えています。[『Just Ask Jev』](/blog/just-ask-jev-rlcd-alignment-failure-detection/)（英語）で見た「プールすると対角線に近いが、個々のベンチマーク内では偏差が大きい」は、ここでの「母集団の較正は部分母集団の較正ではない」と同じ現象です。[『JevOut』](/blog/jevout-natural-context-flips-decision-models/)（英語）は入力に手を加えると確率が反転する話で、この論文は入力に中身がないときも確率が「分からない」に戻らない話です。[『Jev の利用前景と具体シーン』](/ja/blog/typesafe-jev-use-cases/)の例に倣って確信度の閾値を設定する場合、その 0.8 は制御フローを示すための値にすぎないので、本番前には上のチェックリストに沿って自分のデータで測り直してください。

## おわりに

この論文は Jev の確率を信用できないと言っているのではありません。信用には条件があり、それはどんな測定器にも求められるもの、つまり測る母集団での検証、どう作られた値かの記録、何を捉えていないかの明示だと言っているのです。[1] Jev でバッチ判定をしている人がまず変えるべき習慣は、ECE と AUROC を分けて見ることです。前者が悪ければ温度で直せますが、後者が悪ければ学習とデータに戻るしかありません。ホスト型モデルの学習は変えられないので、できるのは自分のデータで、とりわけ証拠のないレコードと意見の割れるレコードで、きちんと測ることです。

## 参考文献

1. Rafet Sifa, Rajkumar Ramamurthy, Tobias Deußer, David Berghaus. *When Can You Trust a Jev Probability? Typed Decision Models as Measurements*. arXiv:2612.07552, 2026-12-04. [arxiv.org/abs/2612.07552](/go/?to=https%3A%2F%2Farxiv.org%2Fabs%2F2612.07552)
