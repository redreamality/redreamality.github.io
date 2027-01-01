---
title: "自己進化 AI が年末に突きつけた 4 通の請求書：ハーネス改変、参照解なし RL、忘却プラトー突破、そしてスキル編集学習の損益分岐点"
seoTitle: "RSI 最前線 2027-01-01：RSIBench ハーネス汎化、CREST 参照解なし最適化、ReAscent OPD リセット、有限予算スキル編集理論"
description: "RSI 最前線 2027-01-01 号の 3 言語深掘り統合解説。2026 年末最終週の 4 本の重要論文を精読：RSIBench（2612.41450）は 100 件のコンテナ課題で実行制御モジュールの改変（+8.14 pp）がプロンプト改変（+1.87 pp）より遥かに汎化しやすい一方、異ドメイン転移は負にも転じ 30 ラウンド中 26 ラウンドが停滞することを実証；Meta の CREST（2612.47817）は参照解なしの連続最適化環境で Qwen3-8B の KernelBench-40 CUDA 有効生成率を 15.0% から 48.8% へ引き上げ、ベースライン厳密超過ゲートが決定打（+38.6 点）であることを証明；ReAscent（2612.45062）はオンポリシー蒸留（OPD）リセットで RL 忘却プラトーを突破し 6 タスク全勝（マクロ平均 +3.20 pp）；Jiao ら（2612.48676）は有限予算下でスキル編集学習が凍結エディタを上回る必要十分条件を定式化。ローカル CPU 再現実験と RSIBench 単体テスト 144 件の実走結果付き。"
pubDate: 2027-01-01T09:00:00+08:00
author: "Remy"
tags: ["rsi", "ai-agents", "agent-loop", "evaluation", "agent-harness"]
lang: "ja"
series: rsi
---

**結論から先に述べる。** 2026 年末の最終週に相次いで公開された 4 本の論文は、再帰的自己改善（RSI）で避けて通れない 3 つの問い（「この一歩で何を変えているのか」「誰が検証するのか」「スコア上昇は本物か」）にそれぞれ異なる角度から厳しい答えを出した。

1. **ハーネス改変（RSIBench、arXiv:2612.41450）**：モデルの重みを凍結したまま、実行軌跡からオープンソース Pi コーディングハーネスのソースコードを書き換え、50 訓練 / 50 ホールドアウトのコンテナ検証器で採点する。[1] 採択された修正が実行制御モジュール（Agent Loop、Coding Session、Tool Runtime）に限られた 9 本の実行はホールドアウトで **9/9 全勝（平均 +8.14 ポイント）** だったのに対し、プロンプト系のみの 6 本は平均 +1.87 ポイントにとどまり、同一モジュールでもモデルごとに正負が反転した。さらに異ドメイン転移は不安定（GPT-5.6-Sol の 12 方向平均は -0.89 pp）で、30 ラウンド長期実行では後半 26 ラウンドで 1 件もパッチが通らなかった。[1]
2. **参照解なし環境の自動生成（CREST、arXiv:2612.47817）**：参照解・上位教師・外部コーパスを一切使わず、凍結した Qwen3-8B が純 Python の連続最適化問題・実行可能ベースライン・連続採点検証器を自作し、ベースライン厳密超過ゲート付き GRPO で自己学習する。[2] AlgoTune の貪欲高速化比は 1.095× から 1.186×（Best-of-4 で 1.295×）へ伸び、KernelBench-40 の有効 CUDA 生成率は 15.0% から 48.8% へ跳ね上がり、APPS-100（+6.6 pp）と LiveCodeBench-80（+8.5 pp）も上昇した。対照群の人間作成 APPS 1,200 問 RL は APPS こそ伸びるものの KernelBench-40 を 2.5%、AlgoTune を 1.084× へ大きく悪化させた。[2]
3. **RL 忘却プラトーの突破（ReAscent、arXiv:2612.45062）**：モデル規模（Qwen3.5-9B）・データ・検証器を固定したまま、RL 停滞を「獲得率 $A$」と「忘却率 $F$」の差 $S_K(\theta)=A-F$ として解剖する。[3] GRPO をそのまま続行すると問題間の勾配干渉で忘却が獲得を上回り精度が下がるが、ラウンド間にオンポリシー蒸留（OPD）で事前学習ベースモデルへリセットしてから次ラウンドの GRPO を走らせると、数学・コード・医療・金融 QA の 6 タスクすべてで収束済み GRPO 教師を上回り、マクロ平均は 80.12% から 83.32%（+3.20 pp）に達した。[3]
4. **有限予算スキル編集理論（arXiv:2612.48676）**：「スキルライブラリが強くなること」と「エージェントがスキル編集そのものを上手くなること」を厳密に分離し、同一の提案予算・検証・選択プロトコル下でオンライン学習型エディタが凍結エディタを期待終端効用・打ち切り到達時間（確率優位）・必要提案予算で上回るための必要十分条件を証明した。[4] 履歴診断の比較に情報量があり、そのフィードバック文脈が再発し、正の継続価値がある場合に限り学習が報われる。

| 論文と公開日 | 何を改善するのか | 誰が検証するのか | スコア上昇は本物か、限界はどこか |
| --- | --- | --- | --- |
| **RSIBench**（arXiv:2612.41450、12/24–25） | 重み凍結。オープンソース Pi ハーネスの 18 モジュールを反復編集 | 4 領域 100 件のコンテナ課題（50 訓練 / 50 ホールドアウト）、Harbor / SForge 原生検証器 | 同一領域ホールドアウトは本物（Claude Opus 5 最大 +8.33 pp、実行制御系 +8.14 pp）だが、異領域平均は負に転じ得て 30 輪中 26 輪が停滞 |
| **CREST**（arXiv:2612.47817、12/30） | 凍結 proposer が純 Python 連続最適化問題・ベースライン・検証器を生成し、ベースライン固定 GRPO で Qwen3-8B 重みを更新 | サンドボックス実行可能連続検証器＋同モデル仕様フィルタ、外部 6 ベンチマーク評価 | 領域外転移は確実（8/8 シードがベース超え）だが、自作環境の 60% が厳格 3 項目仕様監査に不合格。単ターン CPU Python に限定 |
| **ReAscent**（arXiv:2612.45062、12/28–29） | Qwen3.5-9B の重み：各ラウンドで事前学習ベースへ OPD 蒸留リセット後、独立 GRPO を実行 | 固定 6 データセット（MathQA、GSM8K、TACO、MedXpertQA、CSQA、FinRAG）の決定論的採点器 | 同一データ・同規模で RL プラトーを突破（6 タスク全勝、MedXpertQA +4.79 pp）だが、ラウンド間変動があり 8×H200 全パラメータ学習が必要 |
| **Finite-Budget Skill RSI**（arXiv:2612.48676、12/30） | 同一提案予算下でのスキルライブラリと文脈依存診断エディタの共進化 | 実行バッチ・検証バッチ・順位バッチの 3 系統分離データ＋統計受け入れゲート | 必要十分条件を厳密証明：情報的比較＋文脈再発＋正の継続価値。「ライブラリ向上」と「編集能力向上」は同値ではない |

サイト内の [自己進化エージェント総説 2026](/ja/blog/self-evolving-agents-survey-2026/) および [再帰的自己改善総説（英語）](/blog/rsi-recursive-self-improvement-survey-2026/) の地図に重ねると、明確な転換点が見える。これまで [第 1 回 Resolution Hypothesis](/ja/blog/agent-evolution-resolution-hypothesis-elite/)、[第 2 回 SealedLoop](/ja/blog/self-evolving-skills-stall-sealed-judge/)、[第 5 回 Onus 統計ゲート](/ja/blog/ai-research-agents-reckless-rsi-verification-gate/) では「検証器自体がザルではないか」を追ってきた。今週の 4 論文は決定論的・分離済みの検証を前提に据えたうえで、その次の壁（なぜ硬い検証器があっても異領域転移、信用割当、勾配忘却、有限予算で頭打ちになるのか）へ踏み込んでいる。

<svg viewBox="0 0 880 270" width="100%" role="img" aria-label="2027-01-01 の 4 つの RSI 路線比較：RSIBench ハーネス改変、CREST 参照解なし最適化、ReAscent OPD リセット、有限予算スキル編集理論" style="display:block;margin:1.5rem auto;max-width:880px;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="8" y="8" width="864" height="254" rx="12" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="440" y="34" text-anchor="middle" font-size="14.5" font-weight="700" fill="currentColor">4 つの自己進化路線：介入点と現実のボトルネック</text>
  <rect x="24" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#0284c7" stroke-width="1.6"/>
  <text x="122" y="78" text-anchor="middle" font-size="12.5" font-weight="700" fill="#0284c7">1. RSIBench ハーネス</text>
  <text x="122" y="99" text-anchor="middle" font-size="10.8" fill="currentColor" fill-opacity="0.85">重み凍結・Pi ソース編集</text>
  <line x1="40" y1="112" x2="204" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="34" y="132" font-size="10.5" fill="currentColor">• 実行制御系 9/9 (+8.14 pp)</text>
  <text x="34" y="152" font-size="10.5" fill="currentColor">• プロンプト系 +1.87 pp 平均</text>
  <text x="34" y="172" font-size="10.5" fill="#dc2626">• 異領域転移は負 (-0.89)</text>
  <text x="34" y="192" font-size="10.5" fill="#dc2626">• 30 輪中 26 輪が停滞</text>
  <text x="122" y="226" text-anchor="middle" font-size="10.5" font-weight="600" fill="#0284c7">壁：異領域転移と回帰ロック</text>
  <rect x="236" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.6"/>
  <text x="334" y="78" text-anchor="middle" font-size="12.5" font-weight="700" fill="#059669">2. CREST 最適化環境</text>
  <text x="334" y="99" text-anchor="middle" font-size="10.8" fill="currentColor" fill-opacity="0.85">参照解なし連続採点 RL</text>
  <line x1="252" y1="112" x2="416" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="246" y="132" font-size="10.5" fill="currentColor">• 有効タスク供給 2.8× 拡大</text>
  <text x="246" y="152" font-size="10.5" fill="currentColor">• CUDA 有効率 15%→48.8%</text>
  <text x="246" y="172" font-size="10.5" fill="currentColor">• 基準ゲートで +38.6 点</text>
  <text x="246" y="192" font-size="10.5" fill="#dc2626">• 60% が 3 項目仕様監査落ち</text>
  <text x="334" y="226" text-anchor="middle" font-size="10.5" font-weight="600" fill="#059669">壁：厳密ゲートと仕様忠実性</text>
  <rect x="448" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#d97706" stroke-width="1.6"/>
  <text x="546" y="78" text-anchor="middle" font-size="12.5" font-weight="700" fill="#d97706">3. ReAscent 重み更新</text>
  <text x="546" y="99" text-anchor="middle" font-size="10.8" fill="currentColor" fill-opacity="0.85">OPD ベースリセット＋GRPO</text>
  <line x1="464" y1="112" x2="628" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="458" y="132" font-size="10.5" fill="currentColor">• 学習状態 S_K = 獲得 A - 忘却 F</text>
  <text x="458" y="152" font-size="10.5" fill="currentColor">• 6 タスク全勝 (+3.20 pp)</text>
  <text x="458" y="172" font-size="10.5" fill="currentColor">• MedXpertQA +4.79 pp</text>
  <text x="458" y="192" font-size="10.5" fill="#dc2626">• 継続 GRPO は -1.55 pp 低下</text>
  <text x="546" y="226" text-anchor="middle" font-size="10.5" font-weight="600" fill="#d97706">壁：勾配干渉と忘却相殺</text>
  <rect x="660" y="54" width="196" height="190" rx="9" fill="currentColor" fill-opacity="0.04" stroke="#7c3aed" stroke-width="1.6"/>
  <text x="758" y="78" text-anchor="middle" font-size="12.5" font-weight="700" fill="#7c3aed">4. 有限予算スキル理論</text>
  <text x="758" y="99" text-anchor="middle" font-size="10.8" fill="currentColor" fill-opacity="0.85">診断履歴からの編集学習</text>
  <line x1="676" y1="112" x2="840" y2="112" stroke="currentColor" stroke-opacity="0.15"/>
  <text x="670" y="132" font-size="10.5" fill="currentColor">• ライブラリ増 ≠ 編集力向上</text>
  <text x="670" y="152" font-size="10.5" fill="currentColor">• 到達時間の確率優位条件</text>
  <text x="670" y="172" font-size="10.5" fill="currentColor">• 予算削減 B_on ≤ B_fr</text>
  <text x="670" y="192" font-size="10.5" fill="#dc2626">• 文脈非再発なら利得ゼロ</text>
  <text x="758" y="226" text-anchor="middle" font-size="10.5" font-weight="600" fill="#7c3aed">壁：文脈再発とステップ上限</text>
</svg>

---

## 1. RSIBench：実行制御の修正は汎化し、プロンプト修正は外れやすい

重みを凍結したまま失敗軌跡からハーネス（ループ制御・ツール実行層・プロンプト）を書き換える手法は、最も軽量な RSI として注目されてきた。[RSIBench](https://arxiv.org/abs/2612.41450)（公開リポジトリ [AgentExams/RSIBench](https://github.com/AgentExams/RSIBench)、12 月 24–25 日公開。12 月 2 日の Scale Labs 既存ベンチマークとは別物）は、これを厳格な訓練/ホールドアウト反事実プロトコルで検証した。[1]

4 つの上位スイートから 100 件のコンテナ化タスクを抽出し、各領域で 50 訓練 / 50 ホールドアウトに均等分割した（タイムアウト 3,600 秒、すべて原生決定論検証器）：Terminal-Bench 2.1（15/15）、EdgeBench（15/15）、DeepSWE（8/8、訓練とテストでリポジトリ非重複）、ScienceAgentBench（12/12）。[1] 各ラウンドで訓練軌跡から Pi ハーネスのソース修正を提案し、訓練ゲートを通過したパッチのみが次ラウンドへ昇格する。

### 5 ラウンドのホールドアウト結果：伸びる層と伸びない層

7 つの最先端モデルはすべて 5 ラウンド後にホールドアウトで正の伸びを示したが幅は大きい。Claude Opus 5 が 44.75%（+8.33 pp、ホールドアウト 1 課題あたり検索・評価コスト \$294.30）、Kimi K3 が 28.29%（+7.05 pp、\$57.74）、GLM-5.3 が 34.74%（+3.44 pp、\$146.77）、DeepSeek V4 Pro が 34.56%（+2.67 pp、\$26.71）、Claude Opus 4.8 が 35.61%（+2.44 pp、\$154.12）、GPT-5.6-Sol が 33.17%（+1.78 pp、\$61.82）、GPT-5.5 が 29.91%（+0.55 pp、\$103.72）となった。[1]

核心は編集対象の層にある。Pi ハーネスには 18 の編集可能モジュールがあり、28 本の主実行（140 ラウンド）で実際に変更されたのは 11 モジュールだった。最多編集は Tool Runtime（37 ラウンド）、最高採択率は Coding Session（9/17、52.9%）である。[1]

- **実行制御系のみ（Agent Loop、Coding Session、Tool Runtime）の 9 実行**：ホールドアウトで **9/9 すべて上昇（平均 +8.14 pp）**。具体例として Claude Opus 5 は SWE 第 3 ラウンドで `agent-session.ts` を編集し、ツール成功後の通常終了時にセッションを 1 回だけ再開して元要件を 1 つずつコードやコマンドで照合するガードを入れた。このガードは訓練 16/24、ホールドアウト 19/24 のロールアウトで発火し、Actionlint 課題でコミット済みコードの冗長なバージョン接尾辞バグを実際に捕捉した。[1]
- **プロンプト系のみ（Prompt、Prompt Loader）の 6 実行**：上昇は 4 本のみで平均 **+1.87 pp**。Science では Claude Opus 4.8 と GPT-5.5 がどちらも Prompt Loader を編集したのに、前者は +11.11 pp、後者は -8.33 pp と真逆の結果になった。[1]

![RSIBench 図 7：28 主実行（140 ラウンド）における Pi ハーネス各モジュールの編集回数と採択率](/assets/rsi-harness-crest-reascent-finite-budget/rsibench-module-edits.webp)
*図 1：RSIBench 原論文図 7。モデル別・モジュール別の編集頻度と採択分布。出典：Zhang et al., arXiv:2612.41450 [1]。*

### 3 つの厳しい反例：異領域転移、30 ラウンド停滞、事後学習とのコスト比較

第 1 に、**異領域転移は平均で負になり得る**。単一領域で 5 ラウンド進化させたハーネスを他 3 領域へ適用する 12 方向テストでは、Claude Opus 5 は平均 +5.00 pp だったが、GPT-5.6-Sol は **-0.89 pp**、GPT-5.5 は **-0.53 pp**（いずれも 5 勝 6 敗 1 分）に沈んだ。[1]

![RSIBench 図 4：5 ラウンド進化後の異領域転移マトリクス。非対角成分で GPT-5.6-Sol と GPT-5.5 の平均が負に転じる](/assets/rsi-harness-crest-reascent-finite-budget/rsibench-cross-domain-transfer.webp)
*図 2：RSIBench 原論文図 4。列が進化元領域、行がホールドアウト評価領域（青が上昇、赤が低下）。出典：Zhang et al., arXiv:2612.41450 [1]。*

第 2 に、**ラウンド数を増やしても自動複利は起きない**。Terminal で 30 ラウンドの長期実行を独立実施したところ、GPT-5.6-Sol（総費用 \$937）と Claude Opus 5（\$1,319）のどちらも後半 26 ラウンドで採択ゼロとなった。GPT-5.6-Sol は第 3・4 ラウンドのみ通過（48.89 → 53.33、+4.44 pp）し、Opus 5 は初期ハーネス（66.67%）から一度も動かなかった。[1] 訓練ロールアウト 36/45 が既に通過した後は、完全評価に進んだ 17 候補のうち 12 件が「既解タスクでの深刻な回帰」で棄却されており、[第 4 回](/ja/blog/self-improving-agents-improve-at-improving/) で見た単調ゲートによるロックインと同じ構造である。

第 3 に、**ハーネス改変は必ずしも重み更新より安価ではない**。Terminal+SWE 5 ラウンドの費用を 2.8425 億トークン 1 エポックの重み更新試算（39B–300B 活性パラメータ）と比べると、7 モデル中 4 モデルで重み更新のほうが低コスト（比率 0.04×〜4.03×）だった。GPT-5.6-Sol は 5 ラウンド \$1,369（加重 +2.90 pp）に対し 300B 重み更新単独は約 \$1,401。ただし全ベンチマーク相当の学習軌跡（Terminal 1,780 本＋SWE 2,260 本）を事前生成するとさらに約 \$10,993 が上乗せされる。[1]

---

## 2. CREST：参照解なしの連続最適化環境とベースライン厳密ゲートの決定力

Meta の [CREST](https://arxiv.org/abs/2612.47817)（Kevin Phuong、12 月 30 日）は、参照解・上位教師・外部コーパスを一切持たずにモデル重みを自己進化させる。[2] 従来の自己出題 RL（AZR、R-Zero など）は正解キーや多数決疑似ラベルを必要とするため、既に解ける難易度で上限が閉じる。CREST は **「改善を測る検証器を書く能力は、最適解を書く能力より先に立ち上がる」** という非対称性を突く。凍結 Qwen3-8B の proposer が純 Python 連続最適化の仕様 $q$・実行可能ベースライン $b_0$・連続検証器 $V$ を生成し、solver が GRPO（$G=8$、30 ラウンド、計 1,050 ステップ）でベースライン $b$ を厳密に上回る解を探し、発見した強解を次ラウンドの新ベースラインへ昇格（target promotion）させる。[2]

### 領域外ベンチマークでの転移と人間作成 APPS RL との明暗

純粋な自作 Python 最適化タスクだけで 1,050 ステップ学習した CREST-Frozen（Qwen3-8B、8 シード平均）は、外部ベンチマークへ幅広く転移した：[2]

- **AlgoTune 実行時間最適化**：貪欲高速化比 1.095× → **1.186×**、Best-of-4 で 1.185× → **1.295×**（7/8 シードがベース超え）。より大規模な事前学習済み Qwen3-Coder-30B-A3B-Instruct（1.138× / 1.174×）すら上回った。
- **KernelBench-40 GPU カーネル**：コンパイル通過かつ PyTorch 参照と数値一致する有効 CUDA 生成率が 15.0% → **48.8% ± 3.8%**（3.3 倍、30B ベースの 52.5% との差を 90% 圧縮）。ただし幾何平均高速化比は 1.000× → 1.004× にとどまり、主たる成果は正当なカーネル合成能力の解放である。
- **離散 Pass/Fail プログラミング**：未学習領域にもかかわらず APPS-100 が 15.0% → **21.6%**（+6.6 pp）、LiveCodeBench-80 が 21.2% → **29.7%**（+8.5 pp、8/8 シード全勝、sign-flip $p=0.0078$）。ClassEval（30.0%）を維持し、ALE-Bench の貪欲実行可能率も 0.00 → 0.10 へ解放した。[2]

一方、**同計算量（1,050 GRPO ステップ）で人間作成 APPS 1,200 問を学習した対照群**は、APPS-100（26.5%）と LCB-80（36.6%）こそ上回るものの、他の全外部指標がベースを下回った：AlgoTune 貪欲 1.084×（Bo4 で 1.131×）、KernelBench-40 有効 CUDA 率 **2.5%**、ALE-Bench Bo8 0.07、ClassEval 26.0%。[2]

![CREST 図 4：ベース Qwen3-8B に対する CREST-Frozen と同計算量人間 APPS RL の差分比較](/assets/rsi-harness-crest-reascent-finite-budget/crest-vs-human-rl.webp)
*図 3：CREST 原論文図 4。自作連続最適化環境 RL と人間作成 APPS 1,200 問 RL の外部転移差。出典：Phuong, arXiv:2612.47817 [2]。*

### 2 つの決定的なアブレーション：2.8× の供給拡大と厳密ベースラインゲート

第 1 に、**参照解の撤廃で有効な混合報酬タスク供給が 2.8× に増える**。同一の 1,440 提案（3 シード平均）上で、8B proposer にベースライン超え参照解の同時作成を課すと、品質フィルタ通過環境は 266 から 65（4.1× 減）へ激減し、8 サンプル選別後に勝敗混合シグナルを出す活性タスクも 152 から 54 へ落ちる（**2.8×** 差）。[2]

第 2 に、**正の GRPO 信用はベースライン厳密超過に固定しなければならない**。CREST は実行可能かつ $g(y) > 10^{-6}$ の候補にのみ $r(y) = 1 + 3\Delta(y)$ を与え、それ以外はすべて $0$ とする。[2] 160 件の秘匿連続最適化スイート（主 120＋未知家族 40、8 ペアブロック、昇格オフ）で比較すると、閾値なしのグループ内レンジ報酬は 44,800 訓練グループのうち **41%** の正の優位度を「ベースライン未超過の安全出力（クラッシュよりマシなだけ）」へ配分してしまい、Qwen3-8B はベース 52.4 を下回る **44.9 ± 9.8** へ後退（Qwen2.5-Coder-7B は 46.6 → 10.5 へ崩壊）。厳密ゲートを課すと正の優位度の 100% が真の改善に向かい、スコアは **83.5 ± 5.1**（**+38.6 点**、sign-flip $p=0.0156$、bootstrap $p=0.0002$、未知 40 課題も 36.0 → 83.4）へ急伸した。[2] ゲートさえあれば二値報酬（$\lambda=0$、82.1）と段階報酬（$\lambda=3$、82.1）はほぼ同等で、肝心なのは「引き分け以下に正の信用を与えない」点にある。

![CREST 図 6：ベースライン固定ゲートのアブレーション。閾値なしでは 41% の正の優位度が非改善へ漏れ、ゲート導入で +38.6 点上昇](/assets/rsi-harness-crest-reascent-finite-budget/crest-baseline-gate-ablation.webp)
*図 4：CREST 原論文図 6。44,800 訓練グループにおける正の GRPO 優位度の配分と 120 秘匿課題スコア。出典：Phuong, arXiv:2612.47817 [2]。*

<svg viewBox="0 0 860 230" width="100%" role="img" aria-label="CREST のベースライン厳密ゲートと閾値なし GRPO の信用配分フロー比較" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="arr-ja-crest" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor"/>
    </marker>
  </defs>
  <rect x="8" y="8" width="844" height="214" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="430" y="32" text-anchor="middle" font-size="13.5" font-weight="700" fill="currentColor">なぜ閾値なし GRPO は「安全コピー」へ退化するのか</text>
  <rect x="24" y="50" width="185" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#dc2626" stroke-width="1.5"/>
  <text x="116" y="73" text-anchor="middle" font-size="11.5" font-weight="700" fill="#dc2626">閾値なしレンジ報酬</text>
  <text x="116" y="92" text-anchor="middle" font-size="10.5" fill="currentColor">失敗=0 | 基準コピー=50</text>
  <text x="116" y="107" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.75">組内正規化で 50 が最高に</text>
  <line x1="209" y1="83" x2="255" y2="83" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-ja-crest)"/>
  <rect x="260" y="50" width="260" height="66" rx="8" fill="#dc2626" fill-opacity="0.08" stroke="#dc2626" stroke-width="1.4"/>
  <text x="390" y="74" text-anchor="middle" font-size="11.5" font-weight="700" fill="#dc2626">41% の正の優位度が非改善へ漏出</text>
  <text x="390" y="94" text-anchor="middle" font-size="10.5" fill="currentColor">改善ではなく「落ちない出力」を強化</text>
  <text x="390" y="109" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.75">44,800 訓練グループでの実測値</text>
  <line x1="520" y1="83" x2="566" y2="83" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-ja-crest)"/>
  <rect x="571" y="50" width="264" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#dc2626" stroke-width="1.4"/>
  <text x="703" y="74" text-anchor="middle" font-size="11.5" font-weight="700" fill="#dc2626">退化：44.9 ± 9.8（ベース 52.4 未満）</text>
  <text x="703" y="94" text-anchor="middle" font-size="10.5" fill="currentColor">Qwen2.5-Coder-7B は 10.5 まで崩壊</text>
  <text x="703" y="109" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.75">挑戦的な最適化を避ける方策へ</text>
  <rect x="24" y="136" width="185" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.5"/>
  <text x="116" y="159" text-anchor="middle" font-size="11.5" font-weight="700" fill="#059669">ベースライン厳密ゲート</text>
  <text x="116" y="178" text-anchor="middle" font-size="10.5" fill="currentColor">V(y) ≤ V(b₀)+10⁻⁶ → r=0</text>
  <text x="116" y="193" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.75">厳密超過のみ 1 + 3Δ(y)</text>
  <line x1="209" y1="169" x2="255" y2="169" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-ja-crest)"/>
  <rect x="260" y="136" width="260" height="66" rx="8" fill="#059669" fill-opacity="0.08" stroke="#059669" stroke-width="1.4"/>
  <text x="390" y="160" text-anchor="middle" font-size="11.5" font-weight="700" fill="#059669">100% の正の優位度が真の改善へ</text>
  <text x="390" y="180" text-anchor="middle" font-size="10.5" fill="currentColor">全員未達グループは優位度ゼロで誤学習なし</text>
  <text x="390" y="195" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.75">構造的に安全コピー報酬を遮断</text>
  <line x1="520" y1="169" x2="566" y2="169" stroke="currentColor" stroke-width="1.5" marker-end="url(#arr-ja-crest)"/>
  <rect x="571" y="136" width="264" height="66" rx="8" fill="currentColor" fill-opacity="0.04" stroke="#059669" stroke-width="1.4"/>
  <text x="703" y="160" text-anchor="middle" font-size="11.5" font-weight="700" fill="#059669">急伸：83.5 ± 5.1（+38.6 pts）</text>
  <text x="703" y="180" text-anchor="middle" font-size="10.5" fill="currentColor">未知 40 課題も 36.0 → 83.4</text>
  <text x="703" y="195" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.75">sign-flip p=0.0156、8/8 ブロック全勝</text>
</svg>

限界も率直に報告されている。30B モデル（人手校正一致率 85%、$\kappa=0.70$）で自作環境 100 件を監査したところ、採点方向・ハード制約・目的式の 3 項目をすべて通過したのは **40%** にとどまった（60% に不備、参照解あり群は 61%）。[2] 4.1× の生成歩留まりを掛ければ提案あたりの厳格合格環境は依然 **2.67×**（95% CI $[1.96\times, 3.52\times]$）あり、勝利プログラム 544 件の 81.3% が未知入力 5 件でもベースライン超え（2× 規模で 83.9%）を維持するものの、仕様忠実性の自動監査は未解決課題である。また AlgoTune では固定 273 課題の CREST-Static（1.189×）とオンライン昇格の CREST-Frozen（1.186×）がシード分散内で並んでいる。

---

## 3. ReAscent：オンポリシー蒸留リセットで RL の忘却プラトーを突破する

課題と検証器が完全に固定されていても、重み更新型 RL はやがて頭打ちになる。Guanyu Wang と Xu Chu の [ReAscent](https://arxiv.org/abs/2612.45062)（12 月 28–29 日）は、$K$ ステップの純進歩を学習状態 $S_K(\theta) = A - F$（新規獲得率 $A$ − 既解忘却率 $F$）として定義する。[3] RL を続けるほど問題間の勾配干渉が蓄積して忘却率 $F$ が上がり、$A \approx F$ で停滞、$A < F$ で後退に転じる。

ReAscent の処方は明快だ。**硬直化した RL チェックポイントから GRPO を続行せず、各ラウンドの合間に元の事前学習ベース重みから新しい student を初期化し、前世代 teacher からオンポリシー蒸留（OPD、逆 KL 発散）で既得方策を引き継いだうえで独立に GRPO を回す。**[3]

Qwen3.5-9B（8×H200 全パラメータ学習、最大 8,192 トークン）での評価では、数学・コード・医療・金融 QA の 6 タスクすべてで収束済み GRPO 教師と 3 つの重み系 RSI ベースライン（Satori、RLoop、RISE）を上回った：[3]

| タスク | 初期 GRPO 教師 | Satori | RLoop | RISE | ReAscent | 初期 GRPO 比 |
| --- | --- | --- | --- | --- | --- | --- |
| **MathQA** | 88.98% | 91.26% | 91.46% | 90.72% | **92.93%** | **+3.95 pp** |
| **GSM8K** | 96.06% | 96.44% | 96.13% | 96.29% | **97.35%** | **+1.29 pp** |
| **TACO（コード）** | 75.89% | 77.98% | 78.68% | 77.55% | **80.16%** | **+4.27 pp** |
| **MedXpertQA（医療）** | 39.39% | 42.22% | 42.98% | 41.46% | **44.18%** | **+4.79 pp** |
| **CommonsenseQA** | 87.06% | 87.71% | 87.88% | 88.12% | **88.86%** | **+1.80 pp** |
| **FinRAG（金融）** | 93.35% | 95.65% | 95.95% | 94.90% | **96.45%** | **+3.10 pp** |
| **6 タスク平均** | 80.12% | 81.88% | 82.18% | 81.51% | **83.32%** | **+3.20 pp** |

![ReAscent 図 3：6 タスクにおける複数ラウンド RSI の精度推移。初期 GRPO 教師から段階的に上昇しつつラウンド間の揺らぎも残る](/assets/rsi-harness-crest-reascent-finite-budget/reascent-multiround-curve.webp)
*図 5：ReAscent 原論文図 3。9 ラウンドにわたる各タスクのピーク精度推移。出典：Wang & Chu, arXiv:2612.45062 [3]。*

アブレーションが仕組みを裏付けている。同一教師からそのまま GRPO を続行すると MedXpertQA は 39.39% → 39.17%（$S_K=-0.22$）、FinRAG は 93.35% → 91.80%（$S_K=-1.55$）へ下がるが、OPD リセットを挟むとそれぞれ 41.57%（$S_K=+1.31$）と 95.40%（$S_K=+2.30$）へ伸びる。[3] 更新方向介入では、OPD リセットが MedXpertQA の忘却率を **9.58% → 6.42%**、FinRAG の忘却率を **1.40% → 0.50%** へ押し下げた。OPD をオフライン SFT に置き換えると第 2〜3 ラウンドで反落（MedXpertQA 41.24% → 41.02%、FinRAG 95.65% → 94.70%）しており、オンポリシーなトークン確率分布の一致が可塑性を保つ鍵となっている。[3]

<svg viewBox="0 0 860 220" width="100%" role="img" aria-label="ReAscent の OPD リセット循環と継続 GRPO の獲得率・忘却率比較" style="display:block;margin:1.5rem auto;max-width:860px;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="8" y="8" width="844" height="204" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="430" y="32" text-anchor="middle" font-size="13.5" font-weight="700" fill="currentColor">ReAscent が「ベース初期化＋OPD 蒸留」で S_K = A - F を正に戻す仕組み</text>
  <rect x="24" y="48" width="380" height="146" rx="8" fill="#dc2626" fill-opacity="0.05" stroke="#dc2626" stroke-width="1.4"/>
  <text x="214" y="70" text-anchor="middle" font-size="12" font-weight="700" fill="#dc2626">経路 A：継続 GRPO（リセットなし）</text>
  <text x="38" y="96" font-size="10.8" fill="currentColor">収束教師 T₀ → そのまま GRPO → 勾配干渉が蓄積</text>
  <text x="38" y="120" font-size="10.8" fill="currentColor">MedXpertQA：獲得 A=7.29%、忘却 F=9.58%</text>
  <text x="38" y="142" font-size="10.8" font-weight="700" fill="#dc2626">学習状態 S_K = -2.29 pp（停滞→後退）</text>
  <text x="38" y="168" font-size="10.5" fill="currentColor" fill-opacity="0.8">FinRAG も 93.35% → 91.80% (-1.55 pp) へ低下</text>
  <rect x="456" y="48" width="380" height="146" rx="8" fill="#059669" fill-opacity="0.05" stroke="#059669" stroke-width="1.4"/>
  <text x="646" y="70" text-anchor="middle" font-size="12" font-weight="700" fill="#059669">経路 B：ReAscent（OPD リセット＋独立 GRPO）</text>
  <text x="470" y="96" font-size="10.8" fill="currentColor">事前学習 θ₀ ← 逆 KL OPD(T_k) → 独立 GRPO → T_{k+1}</text>
  <text x="470" y="120" font-size="10.8" fill="currentColor">MedXpertQA：獲得 A=7.73%、忘却 F=6.42% へ抑制</text>
  <text x="470" y="142" font-size="10.8" font-weight="700" fill="#059669">学習状態 S_K = +1.31 pp（9 輪で 44.18% へ）</text>
  <text x="470" y="168" font-size="10.5" fill="currentColor" fill-opacity="0.8">FinRAG は忘却 0.50% まで下がり 96.45% (+3.10 pp)</text>
</svg>

もっとも GSM8K は第 4 ラウンド（97.35%）、CommonsenseQA は第 6 ラウンド（88.86%）、MathQA は第 7 ラウンド（92.93%）でピークを打ち以後は振動している。表 2 は全ラウンド中の最高チェックポイントであり、収束限界そのものを消せるわけではない。CREST がタスク供給を広げ、ReAscent が重みの疲労を取り除くという補完関係にある。

---

## 4. 有限予算理論：スキル編集を学ぶことが本当に報われる条件

武漢大学と香港理工大学の Yuling Jiao、Lican Kang、Defeng Sun、Xiang Zeng（[arXiv:2612.48676](https://arxiv.org/abs/2612.48676)、12 月 30 日、63 ページ）は、Agent Skill RSI に欠けていた有限予算数学理論を与えた。[4] 核心は明快である。**エディタを凍結したままでも、検証ゲートと選択を繰り返せばスキルライブラリ自体は強くなる。ゆえにライブラリのスコア上昇だけでは「編集が上手くなった」とは言えない。**

各ラウンド $b$ を実行バッチ $I_b^{\text{run}}$（文脈 $z_b$ の観測）、検証バッチ $I_b^{\text{val}}$（編集の採否）、順位バッチ $I_b^{\text{rank}}$（次ライブラリ選択と診断法の採点）の 3 系統に分離し、同一の提案予算 $H$ とゲート下でオンライン学習エディタと凍結エディタを比較した結果、4 つの柱が証明された（Theorems 5.4–5.7、5.10、Corollaries 5.11–5.12、5.14）：[4]

1. **1 次利得と 2 次ペナルティ（Theorem 5.6）**：完全順位と小ステップ $\eta > 0$ のもとで $\mathbb{E}[\widehat{J}_n(K_{\mathrm{on}}^{(H)})] - \mathbb{E}[\widehat{J}_n(K_{\mathrm{fr}}^{(H)})] \ge \eta \mathcal{G}_{J,n} - \eta^2 C_J$ が成り立つ。ステップ幅過大や順位・信用誤差（$\delta_s^{\text{ord}}, e_s$）が大きいと 2 次項とノイズが利得を食いつぶす。
2. **厳密優位の必要十分条件（Theorem 5.6）**：$\eta = 0^+$ での右微分が正になるのは、ある $0 \le r < b < H$ と診断法 $j$ について、凍結方策下で **文脈の再発（$z_r = z_b$）**、**履歴比較の情報性（$P_{r,j} > 0$）**、**正の継続価値（$S_{b,j}^J(K^{(b)}, h_b) > 0$）** の 3 つが同時に正の確率で起きるとき、かつそのときに限る。[4]
3. **到達時間の確率優位と予算削減（Corollaries 5.11–5.12）**：同条件で打ち切り到達時間が確率優位 $T_{\mathrm{on}}(u) \preceq_{\mathrm{st}} T_{\mathrm{fr}}(u)$ を満たし、目標達成確率 $1-\delta$ に必要な提案予算も $B_{\mathrm{on}}(u,\delta) \le B_{\mathrm{fr}}(u,\delta)$ へ縮む。
4. **ライブラリ進歩と編集能力の分離（Corollary 5.14）**：同一のライブラリ $K$ とフィードバック $h$ 上で共通ターゲット比較を行うと、十分な情報的比較が蓄積して初めてオンラインエディタの重みが高確率で最良診断法へ集中する。

![Finite-Budget Agent Skill RSI 図 1：左に実行レベルの終端効用・予算削減、右に共通ターゲット上のエディタ能力収束を分けた定理ロードマップ](/assets/rsi-harness-crest-reascent-finite-budget/finite-budget-roadmap.webp)
*図 6：Jiao et al. 原論文図 1。実行レベルのライブラリ成績（左）とエディタ自身の編集能力（右）を分離した主定理マップ。出典：Jiao et al., arXiv:2612.48676 [4]。*

同週の関連作 [MO-GEPA](https://arxiv.org/abs/2612.41428)（12 月 24 日）は内省的プロンプト・プログラム進化を多目的パレート最適化へ拡張したが、RSIBench と本理論を合わせ読むと、実行制御ガードと文脈再発条件を欠いたプロンプト探索はやはりホールドアウト減衰を免れない。[5] 過去の [SAGE 統計受け入れゲート（英語）](/blog/sage-statistical-acceptance-gate-self-evolving-skills/) が検証バッチ $I_b^{\text{val}}$ を固める技術だとすれば、Jiao らの理論は外側のメタ学習器をオンにすべきかの損益分岐点を与える。失敗文脈がほぼ再発しない一回性の長尾業務なら、凍結エディタ＋硬い統計ゲートが理論上の最適解になる。

---

## 5. ローカル CPU 検証とオープンソース再現リポジトリ

論文の主張をコードで確かめるため、ローカル Linux CPU 環境で RSIBench 単体テストの実行とゼロ API・決定論シード（`--seed 20270101`）の検証スクリプトを構築・実行し、クリーン化した再現パッケージを [i3u8/rsi-series/2027-01-01](https://github.com/i3u8/rsi-series/tree/main/2027-01-01)（commit `961507a`）へ公開した。[6]

1. **上流 RSIBench の監査と実行境界**：[AgentExams/RSIBench](https://github.com/AgentExams/RSIBench) をクローンして `python3 -m pytest -rs -q` を走らせたところ、15 テストファイルが **6.39 秒で 144 件通過・1 件自動スキップ**（`tests/test_container_e2e.py:612: Docker daemon is not available`）となった。リポジトリ内には `pi_agent`、`claude_code_agent`、`codex_agent` の 3 マニフェストと、論文 4 スイート（`deepswe` 15/15、`edgebench` 15/15、`scienceagentbench` 12/12、`terminal-bench-2-1` 15/15）に加えて `frontier-bench`（12/12）と `programbench`（15/15）の分割ファイルが収録されている。なお、RSIBench 本編 100 課題の 5 ラウンド実行には Docker/Harbor や E2B と有料モデル API、CREST と ReAscent の本学習には 8×H200 級の GPU クラスタが必要であり、ローカル CPU では単体テストと中核メカニズムの再現に範囲を限定している。
2. **決定論 CPU 再現（`run_experiments.py --seed 20270101`）**：
   - **CREST ベースライン固定ゲート比較**（8 ペアブロック × 120 課題、$G=8$、8 ラウンド）：未学習ベース **42.84 / 100**。閾値なしレンジ報酬は正の優位度の **88.1%** が未改善出力へ漏れ **50.89 ± 0.99** で停滞。厳密ゲート適用で漏出 **0.0%** となり **74.89 ± 0.60** へ急伸（**+24.01 点**、8/8 ブロック全勝、両側 sign-flip $p=0.0078125$）。
   - **有限予算スキル編集の 3 レジーム**（500 回結合実行、$H=15$、目標 $u=0.78$）：文脈再発＋$\eta=0.55$＋低ノイズ 0.05 ではオンライン型が期待終端効用を 0.8264 → **0.9310**（+0.1046）、達成率を 65.8% → **93.2%** へ引き上げ、70% 達成予算を「15 輪以内未達」から **13 輪**へ短縮。文脈非再発では両者が小数第 4 位まで完全一致（**0.8255 vs 0.8255**、$\Delta=+0.0000$）。過大ステップ（$\eta=4.50$）＋高ノイズ（0.35）では利得が約 7 割縮み **+0.0320** にとどまった。
   - **ReAscent $S_K=A-F$ トイ動力学**（1,000 問、4 ラウンド）：継続 GRPO は忘却増大で $S_K$ が -1.7 → -6.5 へ悪化（精度 44.9%）。OPD リセットは最初の 3 ラウンドを正の純増（+2.2、+0.7、+0.3）に保ち 63.2% へ伸ばした。

![ターミナル画面：ローカル CPU での RSIBench pytest 144 通過 1 スキップおよび seed=20270101 再現出力](/assets/rsi-harness-crest-reascent-finite-budget/local-repro-terminal.webp)
*図 7：ローカル CPU での実測ターミナル出力。RSIBench 単体テスト 144/145 通過と `run_experiments.py --seed 20270101` の検証結果。再現コードは [i3u8/rsi-series/2027-01-01](https://github.com/i3u8/rsi-series/tree/main/2027-01-01) で公開中 [6]。*

---

## 6. エンジニアリングチームへの 3 つの実務判断

1. **ハーネス進化はプロンプト調整より実行制御ガードを優先する**：RSIBench が示す通り、再試行・要件逐次検証・回帰遮断をコード層に置く変更が最も安定して汎化する（9/9 正、+8.14 pp）。進化は 5 ラウンド程度で打ち切り、必ず異領域ホールドアウトを測る。
2. **自己進化 RL は「連続実行環境＋ベースライン厳密ゲート＋周期的 OPD リセット」を基本セットにする**：参照解を外せば活性タスクは 2.8× に増えるが、ベースライン未超過に正の信用を与えた瞬間に方策は安全コピーへ退化する。忘却が獲得に追いついたらステップを足すのではなく OPD でベースへ戻して再出発する。
3. **オンライン学習型メタエディタ導入前に文脈再発率を計測する**：Jiao らの定理通り、同じ失敗文脈が繰り返し現れ、診断の優劣が分離でき、残余予算で回収できる場合にのみ学習が予算を節約する。一回性の長尾障害が多い現場では、凍結エディタに [第 5 回 Onus](/ja/blog/ai-research-agents-reckless-rsi-verification-gate/) や [SAGE 統計ゲート（英語）](/blog/sage-statistical-acceptance-gate-self-evolving-skills/) を組み合わせるほうが確実で安い。

シリーズ全体の流れは [自己進化エージェント総説 2026](/ja/blog/self-evolving-agents-survey-2026/) および [再帰的自己改善総説（英語）](/blog/rsi-recursive-self-improvement-survey-2026/) から辿れる。過去回：[第 1 回](/ja/blog/agent-evolution-resolution-hypothesis-elite/)、[第 2 回](/ja/blog/self-evolving-skills-stall-sealed-judge/)、[第 4 回](/ja/blog/self-improving-agents-improve-at-improving/)、[第 5 回](/ja/blog/ai-research-agents-reckless-rsi-verification-gate/)。

---

## 参考文献

1. Yuxuan Zhang, Haoxiang Cao, Weicheng Gu, Kelsey R. Allen et al., *RSIBench: Can AI Agents Improve Their Own Harnesses?*, arXiv:2612.41450, 2026-12-24: <https://arxiv.org/abs/2612.41450> / Repository: <https://github.com/AgentExams/RSIBench>
2. Kevin Phuong (Meta), *CREST: Self-Evolving LLMs via Reference-Solution-Free Optimization Environments*, arXiv:2612.47817, 2026-12-30: <https://arxiv.org/abs/2612.47817>
3. Guanyu Wang, Xu Chu, *ReAscent: Recursive Self-Improvement Beyond Reinforcement Learning Plateaus*, arXiv:2612.45062, 2026-12-28: <https://arxiv.org/abs/2612.45062>
4. Yuling Jiao, Lican Kang, Defeng Sun, Xiang Zeng, *When Does Learning to Edit Agent Skills Pay Off? A Finite-Budget Theory of Recursive Self-Improvement*, arXiv:2612.48676, 2026-12-30: <https://arxiv.org/abs/2612.48676>
5. MO-GEPA, *Multi-Objective Reflective Prompt and Program Evolution*, arXiv:2612.41428, 2026-12-24: <https://arxiv.org/abs/2612.41428>
6. 本号ローカル CPU 決定論再現サンドボックス（`--seed 20270101`、commit `961507a`）: <https://github.com/i3u8/rsi-series/tree/main/2027-01-01>
