---
title: "双层玻璃里为什么有一长串灯？从光路算到每一个小光点"
description: "斜着看双层玻璃，一盏灯会变成一长串，每个像还裂成几个小点。本文用一张光路图和一个可以拖动的互动模型，算清楚像从哪里来、为什么等间距、为什么越远越暗、为什么会分裂，并给出几个在自家窗前就能做的验证。"
pubDate: 2027-01-02T11:00:00+08:00
author: "Remy"
tags: ["mathematics", "education"]
lang: "zh"
---

晚上贴着双层玻璃窗斜着看一盏灯，看到的往往不是一个倒影，而是一长串：最亮的是灯本身，旁边的像一个比一个暗，间距差不多，一直排到看不清为止。再仔细看，每个像自己也不是一个点，而是几道挨在一起的细条纹。

我手头正好有这样一张照片，就让 Claude Code 照着它画光路图，后来又改成了可以拖动的互动模型。本来以为一句「光在两片玻璃之间来回反射」就能讲完，真画起来才发现，这句话只解释了「有很多光」，没有解释「为什么是一串分开的像」。**真正的关键在眼睛这一头：眼睛只占一个位置，每一种来回趟数，只有一个角度的光能刚好落进去。**

下面先给模型，再一步步算。

## 先动手：拖一拖光源、眼睛和玻璃

<iframe class="not-prose" src="/assets/double-glazing-ghost-images/demo.html?embed=1&amp;lang=zh" title="双层玻璃光路互动模型" loading="lazy" style="width:100%;height:720px;border:0;border-radius:8px;background:#070a14"></iframe>

*互动模型：上半部分是光路，中间的黑条是眼睛看到的画面。颜色表示入射角，越贴着玻璃越红，越正对玻璃越紫。手机上字比较小，可以[单独打开这个页面](/assets/double-glazing-ghost-images/demo.html?lang=zh)横屏看。*

建议先做三件事：

1. 点「逐个角度扫描」。模型会让一条光线从贴着玻璃的方向慢慢转向正对玻璃，大多数角度都错过眼睛，碰巧射中时，黑条里才亮起一个点。
2. 点黑条里的任意一个小点，看它对应哪一条光线、走了什么路。
3. 把「玻璃厚度」拖到 0，看每个像里的几个小点合成一个。

这三步分别对应下面要讲的三件事：像从哪里来，光走了哪条路，像为什么会分裂。

## 一串像是怎么来的

先把每片玻璃当成一个没有厚度的反射面。光每碰到一次玻璃，就分成两份，一份反射，一份穿过。于是从灯出发的光有很多种走法：

- 在玻璃 1 上直接反射，没进夹层，这是像 1；
- 穿过玻璃 1，在玻璃 2 上反射一次，再穿出来，在夹层里来回 1 趟，这是像 2；
- 在夹层里来回 2 趟，一共反射 3 次，这是像 3；
- 来回 3 趟，反射 5 次，这是像 4，依此类推。

<figure class="not-prose my-6"><svg viewBox="0 0 860 640" role="img" aria-label="双层玻璃光路图：四条光线从光源出发，在夹层里来回 0 到 3 趟后进入眼睛，反向延长线落在四个等间距的虚像上" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:860px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><rect x="60" y="167" width="790" height="6" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8"/><rect x="60" y="217" width="790" height="6" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8"/><text x="850.0" y="158.0" font-size="15" fill="currentColor" text-anchor="end" font-weight="normal">玻璃 1（靠近你）</text><text x="850.0" y="244.0" font-size="15" fill="currentColor" text-anchor="end" font-weight="normal">玻璃 2（靠外）</text><text x="66.0" y="200.0" font-size="14" fill="currentColor" text-anchor="start" font-weight="normal">空气层</text><line x1="130.0" y1="70.0" x2="130.0" y2="590.0" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.50" stroke-dasharray="3 5"/><line x1="130.0" y1="70.0" x2="255.0" y2="170.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#16a34a" fill-opacity="1.00" transform="translate(192.5,120.0) rotate(38.7)"/><line x1="255.0" y1="170.0" x2="317.5" y2="220.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="317.5" y1="220.0" x2="380.0" y2="170.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="380.0" y1="170.0" x2="442.5" y2="220.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="442.5" y1="220.0" x2="505.0" y2="170.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="505.0" y1="170.0" x2="567.5" y2="220.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="567.5" y1="220.0" x2="630.0" y2="170.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="630.0" y1="170.0" x2="780.0" y2="50.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#16a34a" fill-opacity="1.00" transform="translate(705.0,110.0) rotate(-38.7)"/><line x1="130.0" y1="570.0" x2="630.0" y2="170.0" stroke="#16a34a" stroke-width="1.5" stroke-opacity="0.60" stroke-dasharray="7 6"/><circle cx="130" cy="570" r="5.8" fill="#16a34a" fill-opacity="0.55"/><text x="112.0" y="576.0" font-size="17" fill="#16a34a" text-anchor="end" font-weight="bold">像 4</text><line x1="130.0" y1="70.0" x2="284.8" y2="170.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#a855f7" fill-opacity="1.00" transform="translate(207.4,120.0) rotate(32.9)"/><line x1="284.8" y1="170.0" x2="362.1" y2="220.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><line x1="362.1" y1="220.0" x2="439.5" y2="170.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><line x1="439.5" y1="170.0" x2="516.9" y2="220.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><line x1="516.9" y1="220.0" x2="594.3" y2="170.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><line x1="594.3" y1="170.0" x2="780.0" y2="50.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#a855f7" fill-opacity="1.00" transform="translate(687.1,110.0) rotate(-32.9)"/><line x1="130.0" y1="470.0" x2="594.3" y2="170.0" stroke="#a855f7" stroke-width="1.5" stroke-opacity="0.60" stroke-dasharray="7 6"/><circle cx="130" cy="470" r="7.2" fill="#a855f7" fill-opacity="0.70"/><text x="112.0" y="476.0" font-size="17" fill="#a855f7" text-anchor="end" font-weight="bold">像 3</text><line x1="130.0" y1="70.0" x2="333.1" y2="170.0" stroke="#3b82f6" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#3b82f6" fill-opacity="1.00" transform="translate(231.6,120.0) rotate(26.2)"/><line x1="333.1" y1="170.0" x2="434.7" y2="220.0" stroke="#3b82f6" stroke-width="2.2" stroke-opacity="1.00"/><line x1="434.7" y1="220.0" x2="536.2" y2="170.0" stroke="#3b82f6" stroke-width="2.2" stroke-opacity="1.00"/><line x1="536.2" y1="170.0" x2="780.0" y2="50.0" stroke="#3b82f6" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#3b82f6" fill-opacity="1.00" transform="translate(658.1,110.0) rotate(-26.2)"/><line x1="130.0" y1="370.0" x2="536.2" y2="170.0" stroke="#3b82f6" stroke-width="1.5" stroke-opacity="0.60" stroke-dasharray="7 6"/><circle cx="130" cy="370" r="8.6" fill="#3b82f6" fill-opacity="0.85"/><text x="112.0" y="376.0" font-size="17" fill="#3b82f6" text-anchor="end" font-weight="bold">像 2</text><line x1="130.0" y1="70.0" x2="425.5" y2="170.0" stroke="#e8590c" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="1.00" transform="translate(277.7,120.0) rotate(18.7)"/><line x1="425.5" y1="170.0" x2="780.0" y2="50.0" stroke="#e8590c" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="1.00" transform="translate(602.7,110.0) rotate(-18.7)"/><line x1="130.0" y1="270.0" x2="425.5" y2="170.0" stroke="#e8590c" stroke-width="1.5" stroke-opacity="0.60" stroke-dasharray="7 6"/><circle cx="130" cy="270" r="10.0" fill="#e8590c" fill-opacity="1.00"/><text x="112.0" y="276.0" font-size="17" fill="#e8590c" text-anchor="end" font-weight="bold">像 1</text><line x1="154.0" y1="470.0" x2="154.0" y2="570.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><line x1="148.0" y1="470.0" x2="160.0" y2="470.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><line x1="148.0" y1="570.0" x2="160.0" y2="570.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><text x="168.0" y="575.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="bold">相邻两像相距 2d</text><line x1="800.0" y1="170.0" x2="800.0" y2="220.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><text x="808.0" y="200.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="bold">d</text><line x1="500.0" y1="430.0" x2="534.0" y2="430.0" stroke="#e8590c" stroke-width="3" stroke-opacity="1.00"/><text x="546.0" y="436.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">玻璃 1 直接反射</text><line x1="500.0" y1="462.0" x2="534.0" y2="462.0" stroke="#3b82f6" stroke-width="3" stroke-opacity="1.00"/><text x="546.0" y="468.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">夹层来回 1 趟，反射 1 次</text><line x1="500.0" y1="494.0" x2="534.0" y2="494.0" stroke="#a855f7" stroke-width="3" stroke-opacity="1.00"/><text x="546.0" y="500.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">夹层来回 2 趟，反射 3 次</text><line x1="500.0" y1="526.0" x2="534.0" y2="526.0" stroke="#16a34a" stroke-width="3" stroke-opacity="1.00"/><text x="546.0" y="532.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">夹层来回 3 趟，反射 5 次</text><line x1="500.0" y1="558.0" x2="534.0" y2="558.0" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.70" stroke-dasharray="7 6"/><text x="546.0" y="564.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">虚线：眼睛沿直线倒推</text><circle cx="130" cy="70" r="12" fill="#facc15" stroke="#f08c00" stroke-width="2"/><text x="108.0" y="76.0" font-size="17" fill="currentColor" text-anchor="end" font-weight="bold">光源</text><path d="M778,50 q22,-22 46,0 q-24,22 -46,0 Z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="795" cy="50" r="7"/><text x="800.0" y="28.0" font-size="17" fill="currentColor" text-anchor="middle" font-weight="bold">眼睛</text></svg></figure>

*图：四条进入眼睛的光线，以及它们反向延长后落到的虚像。这张图的颜色只用来区分四条光线，和互动模型里的颜色含义不同。*

到这里为止，只能说明有很多份光从玻璃里射出来。要解释「分开的像」，得问一个更具体的问题：来回 $k$ 趟的光里，哪一条能进眼睛？

设灯到玻璃 1 的距离是 $a$，眼睛到玻璃 1 的距离是 $b$，两者沿玻璃方向相距 $X$，两片玻璃的间距是 $d$。两片玻璃平行，所以反射多少次，光线和玻璃垂线的夹角 $\theta$（入射角）都不变。来回 $k$ 趟的光，在垂直玻璃的方向上一共走了 $a+b+2kd$，横向就走了这个数乘以 $\tan\theta$。它要刚好落进眼睛，横向必须正好走完 $X$：

$$
\tan\theta_k = \frac{X}{a+b+2kd}
$$

对每个 $k$，这个方程只有一个解。模型默认的位置是 $X=920$、$a=80$、$b=110$、$d=48$（单位是像素，只有比例有意义），代进去得到：

| 像 | 来回趟数 $k$ | $a+b+2kd$ | 入射角 |
| --- | --- | --- | --- |
| 像 1 | 0 | 190 | 78.3° |
| 像 2 | 1 | 286 | 72.7° |
| 像 3 | 2 | 382 | 67.5° |
| 像 4 | 3 | 478 | 62.5° |

来回趟数只能是整数，角度也就只能一格一格地跳。眼睛不知道光拐过弯，只会沿着光进来的方向直线倒推，以为那个方向上有一盏灯。四个分开的方向，就是四盏分开的「灯」。

这也说明了为什么灯明明朝所有方向发光，我们却看不到一片连续的光带。78.3° 和 72.7° 之间的光同样在玻璃里反射，同样会射出来，只是落在了眼睛旁边。你把头挪一下，接住的就换成另一组角度，那串像也跟着移动。

## 为什么间距相等

上面的公式还有一个更直观的读法。入射角 $\theta_k$ 的光，看起来和一盏放在玻璃后面 $a+2kd$ 处的灯发出来的一样。像 1 在玻璃 1 后面 $a$ 处，就是普通镜子里的像；之后每多来回一趟，像就再往深处退 $2d$。

**相邻两个像的距离，等于两片玻璃间距的两倍。** 这里只用到了「两片玻璃平行」，和灯在哪、人在哪都没有关系。

照片里的间距是「差不多」相等，不是严格相等，原因是透视：这些像排在一条垂直于玻璃的直线上，越往后离你越远，相同的距离看起来就越短。算一下相邻两像的方向差就能看到，像 1 到像 2 差 5.6°，像 2 到像 3 差 5.3°，像 3 到像 4 差 4.9°，在慢慢收窄。

反过来，如果你看到的那串像明显一段疏一段密，或者排成了弧线，多半说明两片玻璃并不完全平行，或者玻璃有点弯。这一点模型没有算，因为它假定四个表面严格平行。

## 为什么斜着看才有这么长

正对着双层玻璃看，通常只能看到两个像，斜着看才会冒出一长串。差别在反射率。

光从空气射向普通玻璃（折射率约 1.5），正对着时一个表面只反射 4%，越贴着玻璃反射越强，接近 90° 时趋向 100%。具体数值由菲涅耳公式给出。[1] 把一片玻璃前后两个表面的反射合在一起，记作 $R$，各个像的亮度就是：

$$
I_0 = R,\qquad I_k = (1-R)^2 R^{2k-1}\quad (k\ge 1)
$$

$(1-R)^2$ 是穿进、穿出玻璃 1 各打一次折扣，$R^{2k-1}$ 是在夹层里反射的 $2k-1$ 次。从像 2 开始，每往后一个像，亮度就乘一次 $R^2$。以灯本身为 100%，算出来是这样：

| 入射角 | 像 1 | 像 2 | 像 3 | 像 4 |
| --- | --- | --- | --- | --- |
| 0°（正对） | 7.7% | 6.6% | 0.039% | 0.0002% |
| 60° | 15% | 7.5% | 0.66% | 0.06% |
| 80°（贴着看） | 54% | 10% | 2.6% | 0.91% |

正对着看，$R$ 约为 7.7%，$R^2$ 约为 0.6%，像 3 一下子暗到像 2 的约 1/170，所以只剩两个像。转到 80°，像 3 从 0.039% 升到 2.6%，亮了近 70 倍，像 4 也还有接近 1%。人眼和相机对明暗的感觉接近对数，百分之几的亮度在夜里已经很显眼，一长串像就这样露出来了。

表里有一处值得多看一眼：正对着时，像 1 和像 2 几乎一样亮。很多人以为里面那片玻璃的倒影应该暗得多，其实光只是多穿过两次玻璃 1，损失很小。

## 每个像为什么又裂成几个小点

现在把厚度放回来。一片玻璃有前、后两个表面，都会反光，所以「被玻璃反射一次」其实有几种走法：在前表面直接折回；钻进玻璃，在后表面折回；或者在玻璃里面多来回几次再出来。

<figure class="not-prose my-6"><svg viewBox="0 0 720 300" role="img" aria-label="一片玻璃的放大图：同一条入射光在前表面、后表面和玻璃内部多次反射后，射出几束互相平行、错开一点的光" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:720px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><rect x="20" y="120" width="680" height="90" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8"/><line x1="20.6" y1="55.0" x2="160.0" y2="120.0" stroke="#e8590c" stroke-width="2.6" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="1.00" transform="translate(90.3,87.5) rotate(25.0)"/><line x1="160.0" y1="120.0" x2="299.4" y2="55.0" stroke="#e8590c" stroke-width="2.4" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="1.00" transform="translate(229.7,87.5) rotate(-25.0)"/><text x="299.4" y="44.0" font-size="15" fill="currentColor" text-anchor="middle" font-weight="normal">前表面反射</text><line x1="160.0" y1="120.0" x2="228.2" y2="210.0" stroke="#e8590c" stroke-width="2" stroke-opacity="1.00"/><line x1="228.2" y1="210.0" x2="296.5" y2="120.0" stroke="#e8590c" stroke-width="2" stroke-opacity="0.85"/><line x1="228.2" y1="210.0" x2="292.6" y2="240.0" stroke="#e8590c" stroke-width="1.8" stroke-opacity="0.70"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="0.70" transform="translate(260.4,225.0) rotate(25.0)"/><line x1="296.5" y1="120.0" x2="435.9" y2="55.0" stroke="#e8590c" stroke-width="2.4" stroke-opacity="0.72"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="0.72" transform="translate(366.2,87.5) rotate(-25.0)"/><text x="435.9" y="44.0" font-size="15" fill="currentColor" text-anchor="middle" font-weight="normal">后表面反射</text><line x1="296.5" y1="120.0" x2="364.7" y2="210.0" stroke="#e8590c" stroke-width="2" stroke-opacity="0.72"/><line x1="364.7" y1="210.0" x2="433.0" y2="120.0" stroke="#e8590c" stroke-width="2" stroke-opacity="0.61"/><line x1="364.7" y1="210.0" x2="429.1" y2="240.0" stroke="#e8590c" stroke-width="1.8" stroke-opacity="0.50"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="0.50" transform="translate(396.9,225.0) rotate(25.0)"/><line x1="433.0" y1="120.0" x2="572.4" y2="55.0" stroke="#e8590c" stroke-width="2.4" stroke-opacity="0.44"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="0.44" transform="translate(502.7,87.5) rotate(-25.0)"/><text x="572.4" y="44.0" font-size="15" fill="currentColor" text-anchor="middle" font-weight="normal">玻璃内再来回一次</text><line x1="640.0" y1="120.0" x2="640.0" y2="210.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><text x="630.0" y="170.0" font-size="15" fill="currentColor" text-anchor="end" font-weight="normal">玻璃厚度 t</text></svg></figure>

*图：放大一片玻璃。同一条入射光变成几束互相平行、错开一点的反射光。*

这张图容易带来一个误会：几束光互相平行，方向完全相同，那眼睛看到的应该是同一个方向，怎么会分裂？

答案还是要回到「眼睛只占一个位置」。图里那几束平行光来自**同一条**入射光，它们错开了一段距离，不会同时进入眼睛。真正进入眼睛的，是**几条不同的**入射光。走后表面的光要多穿两次玻璃，横向会多走一小段；要想仍然落在眼睛里，它出发时就得陡一点点。角度差一点，看到的方向就差一点，一个像便成了几个挨着的小点。

用上一节的写法，每多钻一趟厚度为 $t$ 的玻璃，横向就多走 $2t\tan\theta'$，$\theta'$ 是光在玻璃里的折射角，满足 $\sin\theta = 1.5\sin\theta'$。模型默认厚度是 14，像 2 的四个主要小点落在 72.3°、71.9°、71.4° 和 71.0°。厚度拖到 0，它们全部合并到 72.7°，正好是上一张表里的数；厚度加到 30，四个点就散开到 71.8° 和 68.6° 之间。

换成真实尺寸也能估一估。假设玻璃厚 5 毫米，夹层 12 毫米，以 72° 左右斜看，多钻一趟玻璃相当于把像往后推 2.7 毫米左右，而相邻两个像差 24 毫米。小点之间的距离大约是像间距的九分之一，所以看起来是一组一组的，不会混成一片。正对着看时这个数会变成 6.7 毫米，分裂反而更明显，只是那时能看见的像少得多。

### 最亮的不一定是第一个小点

算亮度时，我碰到一个没想到的结果：像 3 里最亮的是第二个小点（0.46%），第一个只有 0.25%；像 4 里最亮的是第三个。

原因是走法的数量。像 3 要反射 3 次，第一个小点要求三次都在近侧表面折回，只有一种走法。第二个小点要求其中一次改在远侧表面折回，这一次可以是三次里的任何一次，于是有三种走法，角度完全相同，亮度加在一起。每次改走远侧表面，光要多穿两次表面，会损失一些，但在这个角度上，三种走法加起来还是超过了一种。反射次数越多，组合越多，最亮的点就越往后挪，整个像也越来越像一团模糊的条纹，而不是「一个亮点加几个淡影」。

## 上色上错过一次

互动模型较早的一版能跑，也通过了测试，但颜色是错的：光线按「最后属于哪个像」来上色，像 1 红、像 2 蓝、像 3 紫，不成像的光是灰色。

它的数据没有错，问题是把因果讲反了。光从灯出发时，并不知道自己会变成哪个像。同一条光线碰到玻璃后会分成好几份，可能有一份在来回 1 趟后射出，另一份在来回 2 趟后射出。把它涂成「像 2 的颜色」，等于先假定了结果，再回头解释过程。看图的人会以为灯里发出了几种不同的光，而这恰恰是要破除的误解。

改法是按入射角连续上色。入射角在光线出发时就定了，之后反射、折射多少次，回到空气里都还是这个角度，所以一条光线从头到尾只有一个颜色。这样一来，像的颜色不用另外规定，它就是落进眼睛的那条光线的颜色，黑条上从右到左的颜色变化，直接就是角度变化。

我从这里得到的经验是，做解释型的图，**颜色应该编码原因，不要编码结论**。用结论上色，图会显得很清楚，读者却看不出结论是怎么来的。

## 在自家窗前验证

模型能给出几个可以动手检查的预测：

1. **从斜看慢慢转到正对。** 那串像应该越来越短，最后只剩两个像。
2. **正对玻璃数小火苗。** 拿一个小而亮的点光源（手机闪光灯或打火机）靠近玻璃，双层玻璃有四个表面，每个表面反射约 4%，应该能数出四个亮度接近的倒影，分成两对。三层玻璃则是六个，分成三对。
3. **比较两种间距。** 一对之内的间距来自玻璃厚度，两对之间的间距来自夹层。夹层越宽，两对离得越远。
4. **用偏光镜。** 入射角在 60° 到 70° 之间时，从像 3 往后，98% 以上的光都是同一个偏振方向。原因是这个角度离布儒斯特角（普通玻璃约 56°）不远，另一个偏振方向几乎不反射，再连续反射几次就更没剩多少了。[2] 慢慢转动偏光镜，后面那些像应该会在某个方向上几乎全部消失。

第四条有个容易弄错的地方。偏光太阳镜挡的是水平偏振的光，适合对付路面和水面的反光。窗户是竖着的，你从侧面斜看时，留下来的那个偏振方向大致是竖直的，所以正着戴太阳镜几乎不起作用，要把镜片转 90° 才行。这几条都是模型的预测，第四条我没有实拍过，欢迎你试了以后告诉我结果。

## 自己算一遍

角度和亮度可以用下面这段 Python 复现，不需要任何第三方库：

```python
from math import asin, cos, degrees, radians, sin, tan

N = 1.5  # refractive index of ordinary glass


def angle(X, air, glass):
    """Incidence angle whose total sideways travel is exactly X."""
    lo, hi = 0.0, radians(89.999)
    for _ in range(60):
        mid = (lo + hi) / 2
        travel = air * tan(mid) + glass * tan(asin(sin(mid) / N))
        lo, hi = (mid, hi) if travel < X else (lo, mid)
    return degrees(lo)


def brightness(deg, k):
    """Image after k round trips in the gap, lamp = 1, averaged over s and p."""
    i = radians(deg)
    r = asin(sin(i) / N)
    rs = ((cos(i) - N * cos(r)) / (cos(i) + N * cos(r))) ** 2
    rp = ((N * cos(i) - cos(r)) / (N * cos(i) + cos(r))) ** 2
    total = 0
    for surface in (rs, rp):
        R = 2 * surface / (1 + surface)  # one pane = two surfaces
        total += R if k == 0 else (1 - R) ** 2 * R ** (2 * k - 1)
    return total / 2


X, a, b, d, t = 920, 80, 110, 48, 14
for k in range(4):
    first = 2 * t if k else 0  # in and out through pane 1
    dots = [angle(X, a + b + 2 * k * d, first + 2 * t * e) for e in range(3)]
    print(k + 1, [f"{x:.1f}" for x in dots], f"{brightness(dots[0], k):.2%}")
```

输出是每个像的编号、前三个小点的入射角，以及第一个小点所在角度上整个像的亮度：

```text
1 ['78.3', '78.0', '77.7'] 48.23%
2 ['72.3', '71.9', '71.4'] 10.91%
3 ['67.0', '66.5', '65.9'] 1.18%
4 ['62.0', '61.5', '60.9'] 0.08%
```

互动模型算亮度用的是另一种办法：逐个表面追踪每一份光，按穿过玻璃的次数分别累加。两种算法得到的亮度在测试里互相核对过，差别小于 0.02 个百分点。测试还检查了每条画出来的光线：终点和眼睛的距离小于 0.01 像素，离开灯和到达眼睛时的角度都和它的颜色一致。

## 这个模型没有算什么

- **玻璃的吸收。** 普通玻璃略微发绿，光穿过的次数多了，后面的像会更暗，也会偏色。
- **镀膜。** 很多节能窗在夹层一侧镀了低辐射膜，那个表面的反射率和颜色都和普通玻璃不同，四个小火苗里会有一个颜色不一样，上面的亮度表也就不能直接套用。
- **干涉。** 模型把各份光的亮度直接相加。窗玻璃有几毫米厚，普通灯光的相干长度远小于这个尺度，这样处理没有问题；换成激光就不行了。
- **玻璃不平行或弯曲。** 前面说过，它会让像的排列变得不规则。

## 小结

一长串灯，可以拆成三个互相独立的问题。像的**位置**由夹层间距决定，每多来回一趟就往后退 $2d$。像的**亮度**由入射角决定，越贴着玻璃看，能看清的像越多。像的**分裂**由玻璃厚度决定，厚度为零就没有分裂。

串起这三件事的是同一句话：眼睛只占一个位置，所以每条路只有一个角度能被看见。下次晚上路过双层玻璃窗，可以先贴着玻璃斜看，再慢慢转到正对，看着那一串灯一个一个熄掉。

## 参考

1. Wikipedia，[Fresnel equations](https://en.wikipedia.org/wiki/Fresnel_equations)：界面反射率随入射角和偏振方向变化的公式。
2. Wikipedia，[Brewster's angle](https://en.wikipedia.org/wiki/Brewster%27s_angle)：布儒斯特角、偏光太阳镜的原理，以及用偏光镜拍摄窗户反光的对比照片。
