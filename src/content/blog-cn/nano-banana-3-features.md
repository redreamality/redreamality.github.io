---
title: "Nano Banana 3 功能逐项拆解：图层、透明背景、可编辑 SVG 和 8K，出图开始变成素材文件"
description: "Google 于 2026 年 12 月 8 日发布 Nano Banana 3（gemini-nano-banana-3）。逐项讲清原生透明背景、3 到 6 层拆分、点选抠图、按 hex 改色和按字体名换字、带可编辑文字的分层 SVG、8K 放大、多图一致性和图中文字，附 X 上的真实案例、价格与接入的坑、官方自报和第三方榜单的差别，以及和 GPT Image 2.6、FLUX 3.1、Midjourney V9 的取舍。"
pubDate: 2026-12-10T18:35:00+08:00
author: "Remy"
tags: ["nano-banana", "gemini", "image-generation", "image-editing", "google-deepmind"]
lang: "zh"
---

**直接回答：** Nano Banana 3（API 名 `gemini-nano-banana-3`）是 Google DeepMind 在 2026 年 12 月 8 日发布的图像生成和编辑模型，发布即 GA，模型卡说它由 Gemini 3.6 Flash 改造而来。[1][3][5] 这一代最大的变化在交付物上：它能直接给出带 alpha 通道的 PNG，能把一张图拆成 3 到 6 个全画布图层，能把单个物体抠出来，能输出文字仍可编辑的分层 SVG，还能把已有图片直接放大到 8K。[2] 价格在 1K 到 4K 与 Nano Banana 2.1 完全相同，1K 一张 0.0336 美元，大约是 Nano Banana Pro 的四分之一，API 没有免费档。[4]

谁该用它：做电商和广告素材、要透明底和品牌色的人；做游戏和动画、要拆件和多视图的人；做信息图、漫画、要求图里文字靠得住的人。如果你只要一张最写实的人像，第三方盲测里 OpenAI 的 GPT Image 系列目前仍然排在它前面。[21][23]

| 问题 | 简答 |
|---|---|
| 新在哪 | 原生 RGBA、3–6 层拆分、物体分割、分层 SVG、硬蒙版编辑、直接放大到 8K、分割/深度/法线图 [2] |
| 适合谁 | 电商与品牌素材、游戏和动画拆件、信息图与漫画、需要多轮精确修改的设计稿 |
| 多少钱 | 每张 1K 0.0336、2K 0.0504、4K 0.113、8K 0.3402 美元；Batch 半价；图层和 SVG 按层计费 [3][4] |
| 在哪用 | Gemini app、Google 搜索 AI Mode、Gemini Notebook、Flow、AI Studio 与 Gemini API 付费档、Vertex（仅 global 端点）[1][3] |
| 短板 | 写实人像有争议，小字和长段落仍会糊，被遮挡区域是推测出来的 [5][26][30] |

![Google 官方博客 Nano Banana 3 发布页头部](/assets/nano-banana-3-features/shot-google-blog.webp)

*图：Google 官方博客的发布页，标题是「Nano Banana 3 brings precise creative control to your images」。[1]*

## 一张图变成一组文件

过去用图像模型，拿到手的是一张压平的位图。要抠图、分层、改字、换品牌色，得把它拖进 Photoshop 或 Figma 手工处理，模型的活到出图那一刻就结束了。Nano Banana 3 把这些下游步骤搬进了模型本身，同一个模型 ID 可以按任务交出不同形态的文件。

<figure class="not-prose my-6"><svg viewBox="0 0 640 432" role="img" aria-label="一次调用，七种交付物" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">一次调用，七种交付物</text><rect x="14" y="150" width="190" height="96" rx="10" fill="#3b82f6" fill-opacity="0.15" stroke="#3b82f6" stroke-width="1.5"/><text x="109" y="190" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">gemini-nano-banana-3</text><text x="109" y="214" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">一段提示 + 0 到 14 张参考图</text><line x1="204" y1="198" x2="300" y2="68" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="50" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="74" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">RGBA PNG</text><text x="452" y="74" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">原生透明背景</text><line x1="204" y1="198" x2="300" y2="118" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="100" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="124" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">3–6 个图层</text><text x="452" y="124" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">全画布 PNG，补画被挡区域</text><line x1="204" y1="198" x2="300" y2="168" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="150" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="174" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">物体抠图</text><text x="452" y="174" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">单个或多个物体，透明底</text><line x1="204" y1="198" x2="300" y2="218" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="200" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="224" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">分层 SVG</text><text x="452" y="224" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">图像层 + 可编辑 &lt;text&gt;</text><line x1="204" y1="198" x2="300" y2="268" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="250" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="274" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">硬蒙版编辑</text><text x="452" y="274" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">只改白色区域</text><line x1="204" y1="198" x2="300" y2="318" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="300" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="324" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">直接放大</text><text x="452" y="324" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">2K / 4K / 8K</text><line x1="204" y1="198" x2="300" y2="368" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="350" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="374" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">稠密感知图</text><text x="452" y="374" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">分割 / 深度 / 法线</text><text x="10" y="420" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">下游：Figma、Photoshop、网页、游戏引擎、3D 管线</text></svg></figure>

AI Studio 的更新日志把新增能力列成一张清单：原生 alpha 透明、3 到 6 层的图层拆分、单个或多个物体的分割、像素对齐的实例分割和度量深度与表面法线、直接放大、带 `<text>` 和 `<g>` 分组的分层 SVG、二值蒙版编辑，以及最高 8K 输出和三档思考强度（`minimal`、默认 `medium`、`high`），并支持 Google 网页和图片搜索做 grounding。[2]

![AI Studio 更新日志 12 月 8 日条目](/assets/nano-banana-3-features/shot-changelog.webp)

*图：AI Studio 更新日志里 Nano Banana 3 的条目，写明只开放付费档。[2]*

发布帖的 33 秒演示视频，展示的也正是点选隔离、拆图层和透明背景这三件事。[9] 下面按功能逐项讲：每项能做什么、怎么调用、X 上有人做出了什么、哪里会翻车。

## 图层拆分：3 到 6 层，被挡住的地方会补画

给它一张平面图，它在一次调用里返回 3 到 6 张和原图同尺寸的 PNG：一张背景板，加上几张前景层，每层都和原图对齐，背景板上原本被前景挡住的部分会被补画出来。[2] 这正是设计师最常做、也最烦的活。电商主图换背景、海报换主视觉、给动效师拆层，原来要一个人抠半小时。

官方模型卡里，这一项拿到了全表最高分：Layer Decomposition 的人评 Elo 是 1109，对手 GPT-Image-2.5 Sunburst 是 997，Nano Banana 2.1 没有这个能力。[5] 社区里做得最具体的是 @Rickhuanglp 在 AI Studio 里的测试：一张设计海报拆成 3 个对齐图层，背景自动补全，主体层的 alpha 覆盖率 93.7%，文字层 97.5%（作者自报）。[13]

![@Rickhuanglp 的海报拆层测试](/assets/nano-banana-3-features/x-rickhuanglp-layers.webp)

*图：@Rickhuanglp 把一张海报拆成背景、主体和文字三层的测试截图。[13]（[原帖](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)）*

两点要先想清楚。第一，补出来的背景是模型猜的。HN 上 rafram 对官方「补全被遮挡内容」的说法回了一句：它并不知道后面有什么，只是在猜最可能有什么。[26] 拿来做商品图没问题，拿来做证据、做文物修复就要小心。第二，图层按层计费，层数一多，成本会明显超过单张出图，后面价格一节有算例。

## 原生透明背景：不再画假棋盘格

上一代模型被要求「透明背景」时，常常老老实实画一张灰白棋盘格，看着像透明，导出来是实心像素。Promptslove 的评测把这个差别放在开头：Nano Banana 3 给的是真 alpha，2.1 给的是画出来的棋盘格。[14] 官方模型卡的 Transparency 一项，NB3 是 0.93，2.1 是 0.429，GPT-Image-2.5 Sunburst 是 0.922，基本与 OpenAI 打平。[5]

@kimmonismus 在提前体验期发了 11 项测试，其中两项就是透明：一个咖啡罐放到深色和浅色底上边缘都干净，大理石台面上的阴影也对；一只逆光的金毛幼犬一键去掉背景，毛发边缘没有绿边，被草挡住的爪子也补了出来，只是尾巴尖还留着三根草叶。[12]

![@kimmonismus 的金毛幼犬去背景测试](/assets/nano-banana-3-features/x-kimmonismus-puppy-cutout.webp)

*图：@kimmonismus 的去背景测试，左为原图，右为透明底输出。作者注明这是 Google 邀请的提前体验。[12]（[原帖](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349355316166970)）*

做图标和游戏素材也直接受益。@Rickhuanglp 一次生成了 2048×2048 的 RGBA 悬浮艇图标，拿去就能叠在任何背景上。[13]

![@Rickhuanglp 的透明底图标](/assets/nano-banana-3-features/x-rickhuanglp-transparent-icon.webp)

*图：2048×2048 的 RGBA 悬浮艇图标。[13]（[原帖](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)）*

## 点选或用提示词隔离物体

这项能力在不同入口长得不一样。Gemini app 里是点选：点中图里的一个东西，只改它。[6] Flow 里有交互式图像编辑器，点任意物体可以移动、改色或单独抽出来，换镜头时不用重写提示词。[11] API 里则分成两种：物体分割把一个或多个物体抠成透明 PNG；硬蒙版编辑接收一张黑白 PNG，只改白色区域，其余像素保持不变。[2]

社区里最能说明问题的是「镜子」测试。@kimmonismus 让裁缝对着镜子举一块写着「OPEN 09:00」的牌子，一次编辑改成「CLOSED」，围裙换成森林绿，镜子里的字也正确地左右反转了。[12] 同一组测试里，棋盘两边各坐一人，只把右边的折纸鹤变成青苹果、只把左边的芥末黄开衫变成炭灰，两处互不串改。[12]

![@kimmonismus 的镜像编辑测试](/assets/nano-banana-3-features/x-kimmonismus-mirror-edit.webp)

*图：改牌子文字和围裙颜色，镜中的倒影跟着变。[12]（[原帖](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349277608304640)）*

还有一种更省事的写法：直接在图上用红圈、箭头和手写字标出改动，提示词只写一句「Apply the edits written on this image.」Promptslove 用这个方法一次写了 8 条修改，模型全部执行并擦掉了标记。[14]

官方自己承认的问题也在这里：涂鸦和蒙版编辑有时只执行一部分指令，会留下墨迹；编辑时偶尔保留输入图的姿态，不肯动；左右偶尔会混淆。[5]

![模型卡 Known Limitations 一节](/assets/nano-banana-3-features/shot-modelcard-limits.webp)

*图：DeepMind 模型卡列出的已知限制。[5]*

## 按 hex 改色，按字体名换字

官方博客说可以用 hex 色值改颜色、用字体名换字体。[1] 对做品牌的人，这比「换成高级一点的蓝」靠谱得多。

@kimmonismus 的手表测试写法可以直接抄：「Swap the brass case for slate titanium (#6E7A85); Move the hands from 10:10 to 04:20」，表壳换色，指针改时间，镜面反光保留。[12] @Rickhuanglp 在单轮里同时做了 #FF4D00 改色和 Playfair Display 换字体，背景几乎没动，平均像素差 1.60/255（作者自报）。[13]

![@Rickhuanglp 的改色换字测试](/assets/nano-banana-3-features/x-rickhuanglp-hex-font.webp)

*图：单轮内改成 #FF4D00 并换成 Playfair Display。[13]（[原帖](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)）*

![@kimmonismus 的手表改色测试](/assets/nano-banana-3-features/x-kimmonismus-watch-hex.webp)

*图：表壳改成 #6E7A85，指针从 10:10 调到 04:20。[12]（[原帖](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349132070125705)）*

但别把 hex 当成精确取色。Promptslove 要求 #FF5A1F，实测出来是 #FF5821，肉眼看不出，印刷和品牌规范却会在意。[14] 官方模型卡也没回避：Color Control 一项 NB3 是 1033，GPT-Image-2.5 Sunburst 是 1146，Google 自己的表里这一项输了；Font Control 1034 对 1045，也略输。[5] 稳妥的做法是出图后用取色器核一遍，关键色在后期统一校正。

## 分层 SVG：图里的字还是字

这是这一代最像「文件格式」的功能。它输出 `image/svg+xml`，里面是图像层和用 `<text>`、`<g>` 分组的文字，同时附带一张压平的 PNG 预览。[2] 要注意 SVG 里的图像层仍然是位图，它不是把插画矢量化，而是把一张图拆成可编辑的容器，文字部分能在任何 SVG 编辑器里直接改。

目前只在 API 和 Flow 里能用。[10] @GoogleDeepMind 的演示里，字能原地改，贴在曲面上的标签会跟着曲面走，移动物体时光影也会变。[10] 模型卡里 Layered SVG 的人评 Elo 是 1093，GPT-Image-2.5 Sunburst 是 994。[5]

![@GoogleDeepMind 的分层 SVG 演示视频封面](/assets/nano-banana-3-features/x-googledeepmind-svg.webp)

*图：@GoogleDeepMind 的分层 SVG 演示视频封面。[10]（[原帖](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130701692882534741)）*

做多语言广告图的人会最先用上：同一张海报换一种语言，只改 `<text>` 节点，画面一个像素都不用重算。OpenAI 的 GPT Image 2.6 也支持 SVG 导出，两家的 SVG 目前还没有公开的同题对比。[33]

## 8K 和直接放大

分辨率有 1K（默认）、2K、4K 和 8K（约 6700 万像素）四档，也可以自定义宽高，范围约 512×512 到 2048×2048，画幅比例从 1:8 到 8:1。[3] 另一个新能力是直接放大：把已有的图放大到 2K、4K 或 8K，构图保持不变。[2]

8K 一张 0.3402 美元，是 1K 的 10 倍多。[4] Promptslove 通过 OpenRouter 实测，2K 一张约 10.6 秒，8K 约 29 秒。[14] 所以合理的流程是用 1K 或 2K 反复试，定稿后再放大，别一上来就开 8K。

## 多图编辑与角色一致性

Vertex 文档建议最多给 14 张参考图。[3] 官方模型卡里，Character Consistency 1053 对 Nano Banana 2.1 的 960 和 GPT-Image-2.5 Sunburst 的 1016，Product Consistency 1053 对 979 和 1003。[5] 第三方的 LMArena 多图编辑榜上它排第 2，得分 1498，在其中的 3D 子类排第 1。[22][36]

@kimmonismus 把同一位植物学家从温室挪到东京下雨的电车站，眉毛上的一道缺口两张图里都在。[12] 这种稳定性对做系列广告、绘本和漫画很关键。API 侧还提供有状态的 Interactions API，多轮修改时不必每次重传全部上下文。[3]

一致性也有反面。r/GeminiAI 上的热帖抱怨它对参考图「贴得太死」，想改姿势改不动，这和模型卡承认的「姿态粘连」是同一个现象。[30][5] 模型卡同样写明角色一致性并不总是完美。[5]

## 图表和图中文字

模型卡里两项自动评分：Text Rendering 0.716（2.1 是 0.592，GPT-Image-2.5 Sunburst 是 0.652），World Knowledge 0.776（0.600 和 0.738）。[5] LMArena 单图编辑的文字渲染子类，它排第 3。[36]

@kimmonismus 做了两个德语测试：一张固定 hex 配色的瑞士音乐节海报，一张喷气发动机剖面图，五个部件标签从英语翻成德语，图没动。[12] HN 上 scottlamb 让它画「拉链式并线」的交通示意图，说这次终于画对了，之前的模型画得像车祸现场。[29]

![@kimmonismus 的发动机剖面图翻译测试](/assets/nano-banana-3-features/x-kimmonismus-german-cutaway.webp)

*图：发动机剖面图的五个标签从英语翻成德语。[12]（[原帖](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349251280654457)）*

文字仍是它的弱项之一。官方说小字、长段落和整页文字渲染较差，1K 下常常模糊。[5] Promptslove 遇到过屏幕里的小字变成乱码，以及凭空加上真实品牌的 logo。[14] 做电商详情页时，大标题可以交给它，参数表最好还是后期排版。

## 社区玩出来的四种用法

**分割、深度和法线图。** 官方把「可提示的稠密视觉感知」列为正式能力：输出与原图逐像素对齐的实例分割、度量深度和表面法线图。[2] @dotey 演示了做法：先约定颜色规则，比如「每颗玉米粒涂一种不同的纯色，其余涂黑」，或者「朝左的面涂粉红、朝上的涂浅绿、正对镜头的涂浅蓝」，再用小程序把颜色换算成轮廓、距离或朝向。[15] 以前要单独跑一个分割模型的事，现在一句提示就能出一张可用的掩码。

**四视图转 3D。** @OdinLovis 先用 NB3 生成角色的前、左、后、右四个视图，再交给 Tripo 3.5 的多视图模式生成 3D 模型，全程只用 fal 的一个 API key。[16] @Rickhuanglp 也在一次追问里把一个图标展开成四张正交视图。[13]

![@Rickhuanglp 的四视图测试](/assets/nano-banana-3-features/x-rickhuanglp-four-views.webp)

*图：同一个图标展开成四张正交视图。[13]（[原帖](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)）*

**Live2D 和 DragonBones 动画。** 这是中文圈传播最广的玩法。@Gorden_Sun 的提示词是：「先使用Nano Banana 3生成一张原神女骑士角色"琴"的立绘图，然后根据这张图，再使用Nano Banana 3生成她的dragonbones龙骨图，透明底。然后再在web网页里做一个简单的游戏demo，制作这个角色的一些动作」。结果是一个有 15 根骨骼、13 个插槽的网页 demo，能做待机、奔跑、跳跃和三连击。[17] 作者自己也说，这只是一句话 demo，离做成游戏还差很多。示例用的是现成游戏角色，商用要换成自己的原创角色。@op7418 用 Neon、NB3 和 Seedaudio 1.5 做了 Live2D 式的对话动画，表情和动作跟着音频走，他说以前这一步要花钱请画师拆件。[18]

![@op7418 的 Live2D 对话动画](/assets/nano-banana-3-features/x-op7418-live2d.webp)

*图：@op7418 的 Live2D 式对话动画视频封面。[18]（[原帖](/go/?to=https%3A%2F%2Fx.com%2Fop7418%2Fstatus%2F2130870306009227733)）*

![@Gorden_Sun 的 DragonBones 演示截图](/assets/nano-banana-3-features/x-gorden-sun-dragonbones.webp)

*图：@Gorden_Sun 的演示，左侧是提示词，右侧是网页里的角色动画。[17]（[原帖](/go/?to=https%3A%2F%2Fx.com%2FGorden_Sun%2Fstatus%2F2130555232119849156)）*

**笔记变漫画。** Gemini Notebook 新增了漫画功能，把笔记画成多格漫画，可以改风格、语言、格式和长度，先向 Pro 和 Ultra 用户开放。[19] Google Labs 的 Josh Woodward 用它把一场两千多年前的斯多葛学派争论画成 5 格漫画，人物前后一致，图里的受力示意图也读得懂。[20]

![@joshwoodward 的斯多葛漫画](/assets/nano-banana-3-features/x-joshwoodward-notebook-comic.webp)

*图：Gemini Notebook 生成的 5 格漫画。[20]（[原帖](/go/?to=https%3A%2F%2Fx.com%2Fjoshwoodward%2Fstatus%2F2130411009047490569)）*

## 价格与接入

Gemini API 的计价是：输入每百万 token 1.50 美元，文本和思考输出 7.50 美元，图像输出 30 美元，折成每张就是下面这张图。[4]

<figure class="not-prose my-6"><svg viewBox="0 0 640 320" role="img" aria-label="每张图的标准价（美元，Gemini API）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">每张图的标准价（美元，Gemini API）</text><text x="14" y="78" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1K</text><text x="60" y="61" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="50" width="37.5" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="203.53086419753086" y="62" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.0336</text><text x="60" y="81" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="70" width="74.8" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="240.83833039388594" y="82" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.067</text><text x="60" y="101" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="90" width="149.7" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="315.6766607877719" y="102" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.134</text><text x="14" y="150" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2K</text><text x="60" y="133" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="122" width="56.3" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="222.2962962962963" y="134" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.0504</text><text x="60" y="153" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="142" width="112.8" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="278.8159905937684" y="154" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.101</text><text x="60" y="173" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="162" width="149.7" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="315.6766607877719" y="174" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.134</text><text x="14" y="222" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">4K</text><text x="60" y="205" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="194" width="126.2" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="292.2198706643151" y="206" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.113</text><text x="60" y="225" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="214" width="168.7" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="334.6654908877131" y="226" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.151</text><text x="60" y="245" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="234" width="268.1" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="434.07760141093473" y="246" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.24</text><text x="14" y="278" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">8K</text><text x="60" y="277" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3</text><rect x="160" y="266" width="380.0" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="546.0" y="278" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.3402</text><text x="10" y="308" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">Nano Banana 2.1 在 1K–4K 与 NB3 同价；Batch 再打五折；Pro 在 1K 和 2K 同价</text></svg></figure>

![Gemini API 定价页 Nano Banana 3 一节](/assets/nano-banana-3-features/shot-pricing-nb3.webp)

*图：Gemini API 定价页，Free Tier 一栏写着 Not available。[4]*

几个容易漏看的点：

- 图层拆分和分层 SVG 按图层数计费，每层按自己的分辨率档收图像 token。Vertex 文档的例子是 4 层 2K 等于 6,720 个输出图像 token。[3]
- 搜索 grounding 每月 5,000 次免费，超出后每千次 14 美元，每天上限 1,500 次。[4]
- 旧的 Nano Banana（`gemini-2.5-flash-image`）已被标为弃用，2027 年 3 月 15 日关停；2.1 仍可用，没有公布关停日期。[4][2]
- 每张生成或编辑的图都带不可见的 SynthID 水印和 C2PA 内容凭证。[1]

<figure class="not-prose my-6"><svg viewBox="0 0 640 260" role="img" aria-label="图层按层计费：同一张 2K 图的两种交付" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">图层按层计费：同一张 2K 图的两种交付</text><rect x="30" y="60" width="120" height="90" rx="6" fill="#94a3b8" fill-opacity="0.3" stroke="currentColor" stroke-opacity="0.5"/><text x="90" y="172" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">平面图 1 张</text><text x="90" y="192" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">1,680 输出图像 token</text><text x="90" y="212" font-size="12" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">约 0.0504 USD</text><rect x="330" y="70" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="348" y="60" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.22" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="366" y="50" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.32" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="384" y="40" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.42" stroke="#3b82f6" stroke-opacity="0.8"/><text x="420" y="172" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">拆成 4 层</text><text x="420" y="192" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">4 × 1,680 = 6,720 输出图像 token</text><text x="420" y="212" font-size="12" text-anchor="middle" font-weight="bold" fill="#f59e0b" fill-opacity="1">约 0.2016 USD</text><text x="10" y="248" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">每层按自己的分辨率档计 token；SVG 的压平预览不计费，XML 文本按文本 token 计</text></svg></figure>

接入方面，普通用户可以在 Gemini app、Google 搜索的 AI Mode 和 Lens 的创作功能、Gemini Notebook 里用；AI Pro 和 Ultra 订阅者还能在 Google Pics、Docs、Slides 和 Drive 里用；Flow 对 Pro 和 Ultra 开放额外工具；Adobe、Figma Weave、Comfy 和 Unreal Engine 的集成在陆续上线。[1] Gemini app 限 18 岁以上，额度按订阅不同，一次最多出 4 张，Pro 和 Ultra 是 10 张。[6] 搜索里的创作功能要求登录、年满 18 岁，并且身处 AI Mode 支持的地区和语言。[7] 企业用户走 Google Cloud。[8]

开发者在 Vertex 上要注意这些限制：[3]

- 只在 `global` 端点提供，发布时不支持数据驻留和客户管理加密密钥（CMEK）。对数据出境有要求的团队，这一条可能直接卡住。
- 设置 `temperature`、`topP`、`topK`、`seed`、`logprobs` 会返回 HTTP 400 `INVALID_ARGUMENT`。从旧代码迁移时，记得把这些参数删掉。
- 不支持函数调用、结构化输出、代码执行、URL context 和调优。
- `thinkingConfig.includeThoughts` 默认是 `false`。

![Vertex 文档的行为规格](/assets/nano-banana-3-features/shot-vertex-specs.webp)

*图：Vertex 文档列出的分辨率、端点和采样参数限制。[3]*

## 榜单和口碑：官方自报和第三方分开看

**官方自报。** 模型卡里的数字来自 Google 内部评测集，并排人评 Elo 加单边自动评分。[5] 对手只选了 Nano Banana 2.1 和 GPT-Image-2.5 Sunburst，没有 11 月 4 日已经发布的 GPT Image 2.6。[5][33] 在这张自己出题的表里，NB3 仍然输了两项：Color Control（1033 对 1146）和 Stylization（1040，比 2.1 的 1098 还低）。[5]

![模型卡的编辑类评测表](/assets/nano-banana-3-features/shot-modelcard-editing.webp)

*图：模型卡里编辑类的评测结果。[5]*

**第三方榜单。** LMArena 的单图编辑榜上，NB3 发布当天排第 4，1480 ±10 分，3,471 票；前三名都是 OpenAI：GPT-Image-2.5 Sunburst 1518、2.5 Flare 1485、2.6 Sunburst（Medium）1481。Nano Banana 2.1 排第 12，1416 分。[21] 子类里它的 3D 排第 2、文字渲染第 3，写实照片第 5，人像只排第 7。[36] 多图编辑榜排第 2，文生图榜排第 7。[22] Artificial Analysis 的文生图榜上，它排第 4，1212 ±14，排名区间 3 到 7，5,035 个样本；第 1 名是 GPT Image 2.6 Sunburst（max）1266，FLUX 3.1 Image（Fast）第 8，1186，Nano Banana 2.1 第 11，1171。[23] 票数还少，分数会漂。

![Artificial Analysis 文生图榜](/assets/nano-banana-3-features/shot-aa-t2i.webp)

*图：Artificial Analysis 文生图榜，NB3 排第 4，价格栏为每千张 33.60 美元，OpenAI max 档为 210.72 美元。[23]*

这两个榜都是让人对两张平面图投票。图层、透明通道、分层 SVG 这些 NB3 最强的能力，在投票里根本看不到。所以榜单告诉你的是「单张图好不好看」，不告诉你「交付物好不好用」。

Hacker News 的发布讨论串拿到了 1,297 分。[24] 其中一个用户做了 NB3 对 2.1 的盲投网页，几千票下来 NB3 胜率约 60%；他也指出两代都有同样的毛病，让画「抛三个橙子的凤头鹦鹉」，两个模型都画了 4 个。[25] TechRadar 用三个提示词对比 ChatGPT，NB3 赢了两局，作者也承认三组不够下结论，而且没测人脸编辑。[31]

**争议集中在人脸。** r/GeminiAI 的热帖「Image generation sucks now」说脸被画得更年轻、更像娃娃，对参考图贴得太死，刷新多少次结果都几乎一样；有跟帖说在 Flow 里并排出四张，2.1 四张各不相同，NB3 的四张几乎是同一张。[30] HN 上也是两种声音：minimaxir 在他的老测试集上觉得 NB3 明显更写实，没有 AI 塑料感；pupppet 则说它看起来比 Gemini 3 Pro 假得多。[27][28] @DavidRunsAds 拿它和 2.1、GPT Image 2.6、Higgsfield Soul 2.0 做 UGC 人像对比，结论是「nothing game changing」。[32]

![@DavidRunsAds 的四模型人像对比](/assets/nano-banana-3-features/x-davidrunsads-faces.webp)

*图：@DavidRunsAds 的对比，从左到右为 Nano Banana 3、Nano Banana 2.1、GPT Image 2.6、Higgsfield Soul 2.0。[32]（[原帖](/go/?to=https%3A%2F%2Fx.com%2FDavidRunsAds%2Fstatus%2F2130372434050072600)）*

## 和 GPT Image 2.6、FLUX 3.1、Midjourney V9 怎么选

**GPT Image 2.6**（11 月 4 日）分 Flare 和 Sunburst 两档，比 2.5 快 50%，支持 GIF、SVG 导出和标注式编辑，在 LMArena 和 Artificial Analysis 两个榜上都压着 NB3。[33][21][23] 代价是贵：Artificial Analysis 折算的每千张价格是 NB3 的 6 倍多。[23] 一张图要打动人，选它。

**FLUX 3.1 Image**（12 月 3 日）主打速度和价格，1MP 约 3 秒，fast 档每张 0.015 美元、quality 档 0.030 美元，支持掩码、hex、最多 10 张参考图和边界框，权重可以授权部署。[34] 要大批量、要私有化，选它。

**Midjourney V9**（12 月 9 日成为默认版本）提示词可以比 V8.2 长 4 倍，文字渲染更可靠，新增 Thinking 模式和 4K 放大器，编辑仍用 V8.2 的编辑模型。[35] 要风格和审美，它仍是那条路。

**Nano Banana 3** 的位置很清楚：出图之后还要进设计工具、游戏引擎或网页的场景，图层、透明、SVG 和精确编辑都在一个便宜的 API 里。竞品各有其中几项，但还没有一家把图层拆分也做进来。

## 我的看法：图像模型在变成文件格式

看完这些功能，我的结论是 Nano Banana 3 押的方向和榜单测的东西不在一个维度。榜单还在比谁的单张图更像照片，Google 把力气花在了「输出能不能直接进下一道工序」上：透明通道让图能叠，图层让图能拆，SVG 让字能改，蒙版让改动有边界，深度和法线让图能进 3D。每一项单看都不惊艳，合起来，模型交付的就从一张图变成了一组素材文件。

这对做内容和电商的人意义很实际。以前一套商品图要经过生图、抠图、排版、改色、出多语言版本好几道手，现在前四道可以压进一次 API 调用，按层付钱。真正的门槛变成了你的下游工具能不能吃进这些文件，以及你愿不愿意为每张图多核一遍颜色、多看一眼小字。

写实人像上它确实没赢，人脸争议也值得认真对待。但如果你的工作是生产素材，而不是在投票里赢一张图，这一代值得马上接进流水线试一试。

## 参考文献

1. Google. *Nano Banana 3 brings precise creative control to your images*. 2026-12-08. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Finnovation-and-ai%2Fmodels-and-research%2Fgemini-models%2Fnano-banana-3%2F)
2. Google AI Studio. *Release notes*（2026-12-08 条目）. [aistudio.google.com/docs/changelog](/go/?to=https%3A%2F%2Faistudio.google.com%2Fdocs%2Fchangelog)
3. Google Cloud. *Gemini Nano Banana 3*（Vertex / Gemini platform 模型文档）. [docs.cloud.google.com](/go/?to=https%3A%2F%2Fdocs.cloud.google.com%2Fgemini%2Fplatform%2Fmodels%2Fgemini%2Fnano-banana-3)
4. Google. *Gemini API pricing*. [ai.google.dev/gemini-api/docs/pricing](/go/?to=https%3A%2F%2Fai.google.dev%2Fgemini-api%2Fdocs%2Fpricing)
5. Google DeepMind. *Nano Banana 3 model card*. [deepmind.google](/go/?to=https%3A%2F%2Fdeepmind.google%2Fmodels%2Fmodel-cards%2Fnano-banana-3%2F)
6. Google. *Nano Banana 3 in the Gemini app*. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Finnovation-and-ai%2Fproducts%2Fgemini-app%2Fnano-banana-3-gemini-app%2F)
7. Google. *Nano Banana 3 in Search*. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Fproducts-and-platforms%2Fproducts%2Fsearch%2Fnano-banana-3-search%2F)
8. Google Cloud. *Announcing Nano Banana 3*. [cloud.google.com](/go/?to=https%3A%2F%2Fcloud.google.com%2Fblog%2Fproducts%2Fai-machine-learning%2Fannouncing-nano-banana-3)
9. @GoogleDeepMind 发布帖. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130347348953845824)
10. @GoogleDeepMind 分层 SVG 演示. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130701692882534741)
11. @FlowbyGoogle 交互式图像编辑器. [x.com](/go/?to=https%3A%2F%2Fx.com%2FFlowbyGoogle%2Fstatus%2F2130357266599797197)
12. @kimmonismus 的 11 项测试串（#GooglePartner 提前体验）. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349067033301424)
13. @Rickhuanglp 的 AI Studio 测试. [x.com](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)
14. Promptslove. *Nano Banana 3 review*. [promptslove.com](/go/?to=https%3A%2F%2Fpromptslove.com%2Fblog%2Fnano-banana-3-review%2F)
15. @dotey 分割、深度与法线演示. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fdotey%2Fstatus%2F2130438265517830420)
16. @OdinLovis 四视图转 3D. [x.com](/go/?to=https%3A%2F%2Fx.com%2FOdinLovis%2Fstatus%2F2130424945025106326)
17. @Gorden_Sun DragonBones 演示. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGorden_Sun%2Fstatus%2F2130555232119849156)；在线 demo：[gordensun.github.io](/go/?to=https%3A%2F%2Fgordensun.github.io%2FDragonBonesAnimateDemo%2F)
18. @op7418 Live2D 对话动画. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fop7418%2Fstatus%2F2130870306009227733)
19. @Gemini_Notebook *Introducing comics*. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGemini_Notebook%2Fstatus%2F2130352308068524537)
20. @joshwoodward 斯多葛漫画. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fjoshwoodward%2Fstatus%2F2130411009047490569)
21. LMArena. *Image Edit Arena: single-image*. [arena.ai](/go/?to=https%3A%2F%2Farena.ai%2Fleaderboard%2Fimage%2Fimage-edit%2Fsingle-image)
22. @arena 关于 Nano Banana 3 的榜单帖. [x.com](/go/?to=https%3A%2F%2Fx.com%2Farena%2Fstatus%2F2130431738749055058)；多图编辑数据：[huggingface.co](/go/?to=https%3A%2F%2Fhuggingface.co%2Fdatasets%2Flmarena-ai%2Fleaderboard-dataset%2Fviewer%2Fimage_edit%2Flatest)
23. Artificial Analysis. *Text to Image leaderboard*（AA-Image-T2I v2.1）. [artificialanalysis.ai](/go/?to=https%3A%2F%2Fartificialanalysis.ai%2Fimage%2Fleaderboard%2Ftext-to-image)
24. Hacker News. *Nano Banana 3* 讨论串. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50810966)
25. Hacker News 评论：NB3 对 2.1 盲投. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50812110)
26. Hacker News 评论：rafram 谈遮挡补全. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811146)
27. Hacker News 评论：minimaxir. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811960)
28. Hacker News 评论：pupppet. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50814428)
29. Hacker News 评论：scottlamb 的并线示意图. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811205)
30. r/GeminiAI. *Image generation sucks now*. [reddit.com](/go/?to=https%3A%2F%2Fwww.reddit.com%2Fr%2FGeminiAI%2Fcomments%2F1yg8o4d%2Fimage_generation_sucks_now%2F)
31. TechRadar. *Nano Banana 3 is "atrocious"? I tested it against ChatGPT Images*. [techradar.com](/go/?to=https%3A%2F%2Fwww.techradar.com%2Fai-platforms-assistants%2Fnano-banana-3-is-atrocious-googles-new-ai-image-generator-is-getting-a-kicking-on-reddit-so-i-tested-it-against-chatgpt-images-to-see-if-it-really-is-that-bad)
32. @DavidRunsAds 四模型人像对比. [x.com](/go/?to=https%3A%2F%2Fx.com%2FDavidRunsAds%2Fstatus%2F2130372434050072600)
33. OpenAI. *Introducing Images 2.6*. [openai.com](/go/?to=https%3A%2F%2Fopenai.com%2Findex%2Fintroducing-images-2-6%2F)
34. Black Forest Labs. *FLUX 3.1*. [bfl.ai](/go/?to=https%3A%2F%2Fbfl.ai%2Fblog%2Fflux-3-1)
35. Midjourney. *Version*. [docs.midjourney.com](/go/?to=https%3A%2F%2Fdocs.midjourney.com%2Fhc%2Fen-us%2Farticles%2F32199405667853-Version)
36. LMArena. *Nano Banana 3 模型页（子类排名）*. [arena.ai](/go/?to=https%3A%2F%2Farena.ai%2Fleaderboard%2Fimage%2Fimage-edit%2Fsingle-image%2Fmodels%2Fgemini-nano-banana-3-jjha)
