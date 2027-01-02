---
title: "Why Double Glazing Turns One Lamp into a Whole Row"
description: "Look along a double-glazed window at night and one lamp becomes a long row of images, each split into smaller dots. A ray diagram and an interactive model show where the images come from, why they are evenly spaced, why they fade, why they split, and how to check it at your own window."
pubDate: 2027-01-02T11:00:00+08:00
author: "Remy"
tags: ["mathematics", "education"]
lang: "en"
translatedFrom: "double-glazing-ghost-images"
---

Stand close to a double-glazed window at night and look along the glass at a lamp. You rarely see a single reflection. You see a row: the lamp itself is brightest, and beside it sit image after image, each dimmer than the last, at roughly even intervals, until they fade out. Look closer and each image is not a single point either. It is a small cluster of thin stripes.

I had a photo of exactly this, so I asked Claude Code to draw the light paths, and later to turn the drawing into an interactive model. I expected one sentence to cover it: light bounces back and forth between the two panes. Drawing it properly showed that this sentence explains why there is a lot of light, but not why there is a row of *separate* images. **The missing piece is at the other end. Your eye is in one place, and for each number of round trips, only one angle of light lands in it.**

Here is the model first, then the reasoning step by step.

## Try it: drag the light, the eye and the glass

<iframe class="not-prose" src="/assets/double-glazing-ghost-images/demo.html?embed=1&amp;lang=en" title="Interactive model of light paths in double glazing" loading="lazy" style="width:100%;height:720px;border:0;border-radius:8px;background:#070a14"></iframe>

*Interactive model. The upper part shows the light paths and the black strip shows what the eye sees. Colour is the angle of incidence: red grazes the glass, violet hits it head-on. The labels are small on a phone, so you may prefer to [open the model on its own page](/assets/double-glazing-ghost-images/demo.html?lang=en) in landscape.*

Three things to try first:

1. Click "sweep through the angles". One ray turns slowly from grazing the glass to facing it. Most angles miss the eye. When one happens to hit, a dot lights up in the strip.
2. Click any dot in the strip to see which ray made it and what route that ray took.
3. Drag the glass thickness to 0 and watch the dots inside each image merge into one.

Those three steps match the three questions below: where the images come from, which way the light went, and why each image splits.

## Where the row of images comes from

Start by treating each pane as a reflecting surface with no thickness. Every time light meets a pane it splits in two: part reflects and part passes through. Light leaving the lamp therefore has many possible routes:

- It reflects straight off pane 1 and never enters the gap. That is image 1.
- It passes through pane 1, reflects once off pane 2 and comes back out, making one round trip in the gap. That is image 2.
- It makes two round trips, with three reflections in total. That is image 3.
- It makes three round trips, with five reflections. That is image 4, and so on.

<figure class="not-prose my-6"><svg viewBox="0 0 860 640" role="img" aria-label="Ray diagram of double glazing: four rays leave the light, make 0 to 3 round trips in the gap and enter the eye; traced back, they meet four equally spaced virtual images" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:860px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><rect x="60" y="167" width="790" height="6" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8"/><rect x="60" y="217" width="790" height="6" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8"/><text x="850.0" y="158.0" font-size="15" fill="currentColor" text-anchor="end" font-weight="normal">Pane 1 (near you)</text><text x="850.0" y="244.0" font-size="15" fill="currentColor" text-anchor="end" font-weight="normal">Pane 2 (far side)</text><text x="66.0" y="200.0" font-size="14" fill="currentColor" text-anchor="start" font-weight="normal">Air gap</text><line x1="130.0" y1="70.0" x2="130.0" y2="590.0" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.50" stroke-dasharray="3 5"/><line x1="130.0" y1="70.0" x2="255.0" y2="170.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#16a34a" fill-opacity="1.00" transform="translate(192.5,120.0) rotate(38.7)"/><line x1="255.0" y1="170.0" x2="317.5" y2="220.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="317.5" y1="220.0" x2="380.0" y2="170.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="380.0" y1="170.0" x2="442.5" y2="220.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="442.5" y1="220.0" x2="505.0" y2="170.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="505.0" y1="170.0" x2="567.5" y2="220.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="567.5" y1="220.0" x2="630.0" y2="170.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><line x1="630.0" y1="170.0" x2="780.0" y2="50.0" stroke="#16a34a" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#16a34a" fill-opacity="1.00" transform="translate(705.0,110.0) rotate(-38.7)"/><line x1="130.0" y1="570.0" x2="630.0" y2="170.0" stroke="#16a34a" stroke-width="1.5" stroke-opacity="0.60" stroke-dasharray="7 6"/><circle cx="130" cy="570" r="5.8" fill="#16a34a" fill-opacity="0.55"/><text x="112.0" y="576.0" font-size="17" fill="#16a34a" text-anchor="end" font-weight="bold">Image 4</text><line x1="130.0" y1="70.0" x2="284.8" y2="170.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#a855f7" fill-opacity="1.00" transform="translate(207.4,120.0) rotate(32.9)"/><line x1="284.8" y1="170.0" x2="362.1" y2="220.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><line x1="362.1" y1="220.0" x2="439.5" y2="170.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><line x1="439.5" y1="170.0" x2="516.9" y2="220.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><line x1="516.9" y1="220.0" x2="594.3" y2="170.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><line x1="594.3" y1="170.0" x2="780.0" y2="50.0" stroke="#a855f7" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#a855f7" fill-opacity="1.00" transform="translate(687.1,110.0) rotate(-32.9)"/><line x1="130.0" y1="470.0" x2="594.3" y2="170.0" stroke="#a855f7" stroke-width="1.5" stroke-opacity="0.60" stroke-dasharray="7 6"/><circle cx="130" cy="470" r="7.2" fill="#a855f7" fill-opacity="0.70"/><text x="112.0" y="476.0" font-size="17" fill="#a855f7" text-anchor="end" font-weight="bold">Image 3</text><line x1="130.0" y1="70.0" x2="333.1" y2="170.0" stroke="#3b82f6" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#3b82f6" fill-opacity="1.00" transform="translate(231.6,120.0) rotate(26.2)"/><line x1="333.1" y1="170.0" x2="434.7" y2="220.0" stroke="#3b82f6" stroke-width="2.2" stroke-opacity="1.00"/><line x1="434.7" y1="220.0" x2="536.2" y2="170.0" stroke="#3b82f6" stroke-width="2.2" stroke-opacity="1.00"/><line x1="536.2" y1="170.0" x2="780.0" y2="50.0" stroke="#3b82f6" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#3b82f6" fill-opacity="1.00" transform="translate(658.1,110.0) rotate(-26.2)"/><line x1="130.0" y1="370.0" x2="536.2" y2="170.0" stroke="#3b82f6" stroke-width="1.5" stroke-opacity="0.60" stroke-dasharray="7 6"/><circle cx="130" cy="370" r="8.6" fill="#3b82f6" fill-opacity="0.85"/><text x="112.0" y="376.0" font-size="17" fill="#3b82f6" text-anchor="end" font-weight="bold">Image 2</text><line x1="130.0" y1="70.0" x2="425.5" y2="170.0" stroke="#e8590c" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="1.00" transform="translate(277.7,120.0) rotate(18.7)"/><line x1="425.5" y1="170.0" x2="780.0" y2="50.0" stroke="#e8590c" stroke-width="2.2" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="1.00" transform="translate(602.7,110.0) rotate(-18.7)"/><line x1="130.0" y1="270.0" x2="425.5" y2="170.0" stroke="#e8590c" stroke-width="1.5" stroke-opacity="0.60" stroke-dasharray="7 6"/><circle cx="130" cy="270" r="10.0" fill="#e8590c" fill-opacity="1.00"/><text x="112.0" y="276.0" font-size="17" fill="#e8590c" text-anchor="end" font-weight="bold">Image 1</text><line x1="154.0" y1="470.0" x2="154.0" y2="570.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><line x1="148.0" y1="470.0" x2="160.0" y2="470.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><line x1="148.0" y1="570.0" x2="160.0" y2="570.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><text x="168.0" y="575.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="bold">Images are 2d apart</text><line x1="800.0" y1="170.0" x2="800.0" y2="220.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><text x="808.0" y="200.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="bold">d</text><line x1="500.0" y1="430.0" x2="534.0" y2="430.0" stroke="#e8590c" stroke-width="3" stroke-opacity="1.00"/><text x="546.0" y="436.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">Reflects off pane 1</text><line x1="500.0" y1="462.0" x2="534.0" y2="462.0" stroke="#3b82f6" stroke-width="3" stroke-opacity="1.00"/><text x="546.0" y="468.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">1 round trip, 1 reflection</text><line x1="500.0" y1="494.0" x2="534.0" y2="494.0" stroke="#a855f7" stroke-width="3" stroke-opacity="1.00"/><text x="546.0" y="500.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">2 round trips, 3 reflections</text><line x1="500.0" y1="526.0" x2="534.0" y2="526.0" stroke="#16a34a" stroke-width="3" stroke-opacity="1.00"/><text x="546.0" y="532.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">3 round trips, 5 reflections</text><line x1="500.0" y1="558.0" x2="534.0" y2="558.0" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.70" stroke-dasharray="7 6"/><text x="546.0" y="564.0" font-size="16" fill="currentColor" text-anchor="start" font-weight="normal">Dashed: the eye traces straight back</text><circle cx="130" cy="70" r="12" fill="#facc15" stroke="#f08c00" stroke-width="2"/><text x="108.0" y="76.0" font-size="17" fill="currentColor" text-anchor="end" font-weight="bold">Light</text><path d="M778,50 q22,-22 46,0 q-24,22 -46,0 Z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="795" cy="50" r="7"/><text x="800.0" y="28.0" font-size="17" fill="currentColor" text-anchor="middle" font-weight="bold">Eye</text></svg></figure>

*The four rays that enter the eye, and the virtual images they point back to. Colours here only tell the four rays apart. They do not mean the same thing as the colours in the interactive model.*

So far this only says that many portions of light leave the glass. To explain separate images, ask something narrower: of all the light that makes $k$ round trips, which ray enters the eye?

Let the lamp be a distance $a$ from pane 1 and the eye a distance $b$ from it. Let them be $X$ apart measured along the glass, and let the gap between the panes be $d$. The panes are parallel, so however often the light reflects, its angle $\theta$ to the perpendicular (the angle of incidence) never changes. Light that makes $k$ round trips covers a distance $a+b+2kd$ perpendicular to the glass, and that distance times $\tan\theta$ sideways. To land in the eye, it must travel exactly $X$ sideways:

$$
\tan\theta_k = \frac{X}{a+b+2kd}
$$

For each $k$ this has exactly one solution. The model's default layout is $X=920$, $a=80$, $b=110$ and $d=48$. The units are pixels, and only the proportions matter. Plugging those in gives:

| Image | Round trips $k$ | $a+b+2kd$ | Angle of incidence |
| --- | --- | --- | --- |
| Image 1 | 0 | 190 | 78.3° |
| Image 2 | 1 | 286 | 72.7° |
| Image 3 | 2 | 382 | 67.5° |
| Image 4 | 3 | 478 | 62.5° |

The number of round trips has to be a whole number, so the angle can only move in jumps. Your eye has no idea that the light turned any corners. It traces each ray straight back along the direction it arrived from and concludes that there is a lamp over there. Four separate directions make four separate lamps.

This also explains why you don't see a continuous streak, even though the lamp shines in every direction. Light between 78.3° and 72.7° bounces around in the glass and comes out just the same. It simply lands beside your eye. Move your head and you catch a different set of angles, and the row moves with you.

## Why the spacing is even

There is a more visual way to read that formula. Light arriving at angle $\theta_k$ looks exactly as if it came from a lamp sitting $a+2kd$ behind pane 1. Image 1 is at depth $a$, which is where an ordinary mirror would put it. Each extra round trip pushes the image $2d$ deeper.

**Neighbouring images are separated by twice the gap between the panes.** The only assumption is that the panes are parallel. Where the lamp is and where you stand make no difference.

In a photo the spacing is only roughly even, and the reason is perspective. The images sit on a line perpendicular to the glass, so each one is further from you than the last, and equal distances look shorter as they recede. The angles in the table show it: 5.6° from image 1 to image 2, then 5.3°, then 4.9°.

Turn that around and it becomes a diagnostic. If the row you see is clearly bunched in one place and stretched in another, or bends into an arc, the panes are probably not quite parallel, or the glass is slightly bowed. The model does not cover this, because it assumes four perfectly parallel surfaces.

## Why you have to look at a slant

Face a double-glazed window squarely and you will usually see two images. The long row appears only at a slant. The difference is how strongly the glass reflects.

When light goes from air into ordinary glass, with a refractive index of about 1.5, one surface reflects only 4% of it head-on. The reflection strengthens as the light gets closer to grazing and approaches 100% near 90°. The Fresnel equations give the exact values.[1] Combine the front and back surfaces of one pane into a single reflectance $R$, and the brightness of each image is:

$$
I_0 = R,\qquad I_k = (1-R)^2 R^{2k-1}\quad (k\ge 1)
$$

The factor $(1-R)^2$ is the loss on passing through pane 1 on the way in and again on the way out. The factor $R^{2k-1}$ covers the $2k-1$ reflections inside the gap. From image 2 onwards, each further image is dimmer by another factor of $R^2$. With the lamp itself as 100%:

| Angle of incidence | Image 1 | Image 2 | Image 3 | Image 4 |
| --- | --- | --- | --- | --- |
| 0° (head-on) | 7.7% | 6.6% | 0.039% | 0.0002% |
| 60° | 15% | 7.5% | 0.66% | 0.06% |
| 80° (along the glass) | 54% | 10% | 2.6% | 0.91% |

Head-on, $R$ is about 7.7% and $R^2$ about 0.6%. Image 3 is suddenly some 170 times dimmer than image 2, so only two images survive. At 80°, image 3 climbs from 0.039% to 2.6%, almost 70 times brighter, and image 4 still has nearly 1%. Eyes and cameras respond to brightness roughly logarithmically, and at night a few percent of a lamp is easy to see. That is how the row comes into view.

One entry in the table deserves a second look. Head-on, images 1 and 2 are almost equally bright. Many people expect the far pane's reflection to be much weaker, but that light only had to cross pane 1 twice more, and it loses very little doing so.

## Why each image splits into smaller dots

Now put the thickness back. A pane has a front surface and a back surface, and both reflect. "One reflection off a pane" can therefore happen in several ways. The light can turn back at the front surface, enter the glass and turn back at the rear surface, or bounce around inside the glass a few times before leaving.

<figure class="not-prose my-6"><svg viewBox="0 0 720 300" role="img" aria-label="Close-up of one pane: a single incoming ray reflects at the front surface, the back surface and again inside the glass, leaving as several parallel, slightly offset rays" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:720px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><rect x="20" y="120" width="680" height="90" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8"/><line x1="20.6" y1="55.0" x2="160.0" y2="120.0" stroke="#e8590c" stroke-width="2.6" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="1.00" transform="translate(90.3,87.5) rotate(25.0)"/><line x1="160.0" y1="120.0" x2="299.4" y2="55.0" stroke="#e8590c" stroke-width="2.4" stroke-opacity="1.00"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="1.00" transform="translate(229.7,87.5) rotate(-25.0)"/><text x="299.4" y="44.0" font-size="15" fill="currentColor" text-anchor="middle" font-weight="normal">Front surface</text><line x1="160.0" y1="120.0" x2="228.2" y2="210.0" stroke="#e8590c" stroke-width="2" stroke-opacity="1.00"/><line x1="228.2" y1="210.0" x2="296.5" y2="120.0" stroke="#e8590c" stroke-width="2" stroke-opacity="0.85"/><line x1="228.2" y1="210.0" x2="292.6" y2="240.0" stroke="#e8590c" stroke-width="1.8" stroke-opacity="0.70"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="0.70" transform="translate(260.4,225.0) rotate(25.0)"/><line x1="296.5" y1="120.0" x2="435.9" y2="55.0" stroke="#e8590c" stroke-width="2.4" stroke-opacity="0.72"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="0.72" transform="translate(366.2,87.5) rotate(-25.0)"/><text x="435.9" y="44.0" font-size="15" fill="currentColor" text-anchor="middle" font-weight="normal">Back surface</text><line x1="296.5" y1="120.0" x2="364.7" y2="210.0" stroke="#e8590c" stroke-width="2" stroke-opacity="0.72"/><line x1="364.7" y1="210.0" x2="433.0" y2="120.0" stroke="#e8590c" stroke-width="2" stroke-opacity="0.61"/><line x1="364.7" y1="210.0" x2="429.1" y2="240.0" stroke="#e8590c" stroke-width="1.8" stroke-opacity="0.50"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="0.50" transform="translate(396.9,225.0) rotate(25.0)"/><line x1="433.0" y1="120.0" x2="572.4" y2="55.0" stroke="#e8590c" stroke-width="2.4" stroke-opacity="0.44"/><path d="M-6,-5 L6,0 L-6,5 Z" fill="#e8590c" fill-opacity="0.44" transform="translate(502.7,87.5) rotate(-25.0)"/><text x="572.4" y="44.0" font-size="15" fill="currentColor" text-anchor="middle" font-weight="normal">One more bounce</text><line x1="640.0" y1="120.0" x2="640.0" y2="210.0" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.70"/><text x="630.0" y="170.0" font-size="15" fill="currentColor" text-anchor="end" font-weight="normal">Thickness t</text></svg></figure>

*Close-up of one pane. A single incoming ray becomes several parallel reflected rays, each slightly offset.*

This picture invites a misunderstanding. If the outgoing rays are parallel, they all point in the same direction. Shouldn't the eye see them in the same place, with no splitting at all?

The answer is again that the eye is in one place. The parallel rays in the picture come from **one** incoming ray. They are offset from each other, so they don't all enter the eye. What does enter the eye is light from **several different** incoming rays. A ray that uses the back surface crosses the glass twice more and drifts a little further sideways. To still land in the eye, it has to start out slightly steeper. A slightly different angle is a slightly different direction, and so one image becomes a few adjacent dots.

In the notation of the earlier section, each extra trip through glass of thickness $t$ adds $2t\tan\theta'$ sideways. Here $\theta'$ is the refracted angle inside the glass, given by $\sin\theta = 1.5\sin\theta'$. With the model's default thickness of 14, the four main dots of image 2 sit at 72.3°, 71.9°, 71.4° and 71.0°. Set the thickness to 0 and they all merge at 72.7°, exactly the value in the first table. Raise it to 30 and they spread out between 71.8° and 68.6°.

Real dimensions give a feel for the scale. Take 5 mm glass with a 12 mm gap, viewed at about 72°. One extra trip through the glass has the same effect as pushing the image back by about 2.7 mm, while neighbouring images are 24 mm apart. The dots are separated by roughly a ninth of the image spacing, which is why you see distinct groups and not one long smear. Head-on, the 2.7 mm becomes 6.7 mm, so the splitting is relatively larger, but far fewer images are bright enough to see.

### The brightest dot is not always the first

The brightness calculation produced something I did not expect. In image 3, the brightest dot is the second one, at 0.46%, while the first has only 0.25%. In image 4, the third dot is the brightest.

The reason is the number of routes. Image 3 needs three reflections. Its first dot requires all three to happen at the near surface of a pane, and there is only one way to do that. Its second dot requires exactly one of them to happen at the far surface. That can be any of the three, which gives three routes with exactly the same angle, and their brightness adds up. Each switch to a far surface costs something, because the light crosses a surface twice more, but at this angle three routes still beat one. The more reflections there are, the more combinations there are, and the further back the brightest dot moves. Later images look less like a bright point with faint companions and more like a blurred bundle of stripes.

## I had the colours wrong

An earlier version of the interactive model ran fine and passed its tests, but its colours were wrong. It coloured each ray by the image it ended up in: image 1 red, image 2 blue, image 3 purple, and grey for light that formed no image.

The data was correct. The causality was backwards. When light leaves the lamp, nothing about it says which image it will belong to. A single ray splits every time it meets the glass, and one portion may leave after one round trip while another leaves after two. Painting it "the colour of image 2" assumes the outcome and then explains the process from there. A reader would conclude that the lamp emits several different kinds of light, which is precisely the misconception the picture is supposed to remove.

The fix was to colour rays continuously by angle of incidence. That angle is fixed the moment the light leaves the lamp, and it is the same every time the light is back in air, however often it reflects or refracts. So one ray keeps one colour from start to finish. The images no longer need assigned colours either. Each takes the colour of the ray that reached the eye, and the colour shift from right to left along the strip is simply the change in angle.

What I took from this is a rule for explanatory graphics: **colour should encode the cause, not the conclusion.** Colouring by conclusion makes a picture look clear while hiding how the conclusion came about.

## Check it at your own window

The model makes several predictions you can test by hand:

1. **Turn from a slant to head-on.** The row should get shorter and shorter until only two images are left.
2. **Count the flames head-on.** Hold a small, bright point of light near the glass, such as a phone torch or a lighter. Double glazing has four surfaces, each reflecting about 4%, so you should be able to count four reflections of similar brightness, in two pairs. Triple glazing should give six, in three pairs.
3. **Compare the two spacings.** The spacing within a pair comes from the thickness of the glass. The spacing between pairs comes from the gap. A wider gap moves the pairs further apart.
4. **Use a polarising filter.** At angles of incidence between 60° and 70°, more than 98% of the light from image 3 onwards has the same polarisation. These angles are close to Brewster's angle, about 56° for ordinary glass, where the other polarisation is hardly reflected at all. After several reflections in a row almost none of it is left.[2] Rotate the filter slowly, and at one orientation the later images should almost completely disappear.

The fourth test has a trap. Polarised sunglasses block horizontally polarised light, which makes them good against glare from roads and water. A window stands upright. When you look along it from the side, the polarisation that survives is roughly vertical, so sunglasses worn normally will do almost nothing. You have to turn the lenses by 90°. All of these are predictions from the model, and I have not photographed the fourth one myself. If you try it, I would like to hear what you see.

## Run the numbers yourself

This Python script reproduces the angles and the brightness, with no third-party packages:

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

For each image it prints the number, the angles of the first three dots, and the brightness of the whole image at the angle of its first dot:

```text
1 ['78.3', '78.0', '77.7'] 48.23%
2 ['72.3', '71.9', '71.4'] 10.91%
3 ['67.0', '66.5', '65.9'] 1.18%
4 ['62.0', '61.5', '60.9'] 0.08%
```

The interactive model computes brightness in a different way. It follows every portion of light surface by surface and adds the portions up according to how many times they crossed the glass. The tests compare the two methods, and they agree to within 0.02 percentage points. The tests also check every ray that is drawn: it must end within 0.01 pixels of the eye, and its angle on leaving the lamp and on reaching the eye must match its colour.

## What the model leaves out

- **Absorption in the glass.** Ordinary glass is slightly green. Light that crosses it many times gets dimmer and picks up a tint, so the later images will be darker than calculated.
- **Coatings.** Many energy-saving windows have a low-emissivity coating on a surface facing the gap. That surface reflects a different amount and a different colour, so one of your four flames will look different from the others, and the brightness table no longer applies directly.
- **Interference.** The model adds up brightness and ignores the phase of the light. Window glass is millimetres thick, far more than the coherence length of ordinary lamps, so this is fine. With a laser it would not be.
- **Panes that are bowed or not parallel.** As mentioned above, these make the row irregular.

## Summary

The row of lamps breaks down into three separate questions. The **position** of each image is set by the gap, and every extra round trip moves it back by $2d$. The **brightness** is set by the angle of incidence, so the closer you look along the glass, the more images you can make out. The **splitting** is set by the thickness of the glass, and with zero thickness there would be none.

One fact ties them together: your eye is in one place, so each route can be seen at only one angle. Next time you pass a double-glazed window at night, start by looking along the glass, then turn slowly to face it, and watch the lamps go out one by one.

## References

1. Wikipedia, [Fresnel equations](https://en.wikipedia.org/wiki/Fresnel_equations): how reflectance at a surface depends on angle and polarisation.
2. Wikipedia, [Brewster's angle](https://en.wikipedia.org/wiki/Brewster%27s_angle): Brewster's angle, how polarised sunglasses work, and comparison photos of window reflections through a polarising filter.
