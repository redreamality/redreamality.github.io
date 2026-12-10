---
title: "Nano Banana 3, Feature by Feature: Layers, Transparency, Editable SVG and 8K Turn Image Output into Asset Files"
description: "Google released Nano Banana 3 (gemini-nano-banana-3) on December 8, 2026. This guide walks through native transparency, 3-to-6-layer decomposition, click-to-isolate editing, hex recoloring and font swaps by name, layered SVG with editable text, 8K upscaling, multi-image consistency and in-image text, with real examples from X, pricing and access pitfalls, the gap between self-reported and third-party benchmarks, and how it compares with GPT Image 2.6, FLUX 3.1 and Midjourney V9."
pubDate: 2026-12-10T18:35:00+08:00
author: "Remy"
tags: ["nano-banana", "gemini", "image-generation", "image-editing", "google-deepmind"]
lang: "en"
---

**Short answer:** Nano Banana 3 (API name `gemini-nano-banana-3`) is the image generation and editing model Google DeepMind released on December 8, 2026. It shipped as GA, and its model card says it was adapted from Gemini 3.6 Flash.[1][3][5] The biggest change in this generation is what it hands back. It can return PNGs with a real alpha channel, split one image into 3 to 6 full-canvas layers, cut out individual objects, export layered SVG whose text stays editable, and upscale an existing image straight to 8K.[2] From 1K to 4K it costs exactly the same as Nano Banana 2.1: \$0.0336 per 1K image, roughly a quarter of Nano Banana Pro. There is no free API tier.[4]

Who should use it: people producing e-commerce and ad assets who need transparent backgrounds and exact brand colors; people making games and animation who need cut-apart parts and multiple views; and people making infographics and comics who need the text inside the image to hold up. If all you want is the most photorealistic portrait, OpenAI's GPT Image models still rank ahead of it in third-party blind tests.[21][23]

| Question | Short answer |
|---|---|
| What's new | Native RGBA, 3–6 layer decomposition, object segmentation, layered SVG, hard-mask editing, direct upscaling to 8K, segmentation/depth/normal maps [2] |
| Who it suits | E-commerce and brand assets, game and animation parts, infographics and comics, design drafts that need precise multi-turn edits |
| What it costs | Per image: 1K \$0.0336, 2K \$0.0504, 4K \$0.113, 8K \$0.3402; Batch is half price; layers and SVG are billed per layer [3][4] |
| Where to use it | Gemini app, Google Search AI Mode, Gemini Notebook, Flow, AI Studio and the paid Gemini API tier, Vertex (global endpoint only) [1][3] |
| Weak spots | Photoreal faces are disputed, small text and long paragraphs still blur, occluded regions are inferred [5][26][30] |

![Header of Google's Nano Banana 3 launch post](/assets/nano-banana-3-features/shot-google-blog.webp)

*Figure: Google's launch post, titled "Nano Banana 3 brings precise creative control to your images."[1]*

## One image becomes a set of files

Until now, an image model gave you a single flattened bitmap. Cutting out the subject, splitting layers, fixing text or matching a brand color meant dragging it into Photoshop or Figma and doing the work by hand. The model's job ended the moment the picture appeared. Nano Banana 3 pulls those downstream steps into the model itself, so one model ID can return differently shaped files depending on the task.

<figure class="not-prose my-6"><svg viewBox="0 0 640 432" role="img" aria-label="One call, seven kinds of deliverable" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">One call, seven kinds of deliverable</text><rect x="14" y="150" width="190" height="96" rx="10" fill="#3b82f6" fill-opacity="0.15" stroke="#3b82f6" stroke-width="1.5"/><text x="109" y="190" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">gemini-nano-banana-3</text><text x="109" y="214" font-size="11" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">a prompt + 0 to 14 reference images</text><line x1="204" y1="198" x2="300" y2="68" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="50" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="74" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">RGBA PNG</text><text x="452" y="74" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">native transparency</text><line x1="204" y1="198" x2="300" y2="118" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="100" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="124" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">3–6 layers</text><text x="452" y="124" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">full-canvas PNGs, hidden areas filled</text><line x1="204" y1="198" x2="300" y2="168" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="150" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="174" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Object cutouts</text><text x="452" y="174" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">one or many objects, alpha</text><line x1="204" y1="198" x2="300" y2="218" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="200" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="224" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Layered SVG</text><text x="452" y="224" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">image layers + editable &lt;text&gt;</text><line x1="204" y1="198" x2="300" y2="268" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="250" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="274" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Hard-mask edit</text><text x="452" y="274" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">only the white region changes</text><line x1="204" y1="198" x2="300" y2="318" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="300" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="324" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Direct upscale</text><text x="452" y="324" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">2K / 4K / 8K</text><line x1="204" y1="198" x2="300" y2="368" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><rect x="300" y="350" width="330" height="38" rx="7" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.7"/><text x="314" y="374" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Dense perception</text><text x="452" y="374" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">segmentation / depth / normals</text><text x="10" y="420" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">Downstream: Figma, Photoshop, web pages, game engines, 3D pipelines</text></svg></figure>

The AI Studio release notes list the additions: native alpha transparency; layer decomposition into 3 to 6 layers; segmentation of one or many objects; pixel-aligned instance segmentation, metric depth and surface normals; direct upscaling; layered SVG with `<text>` and `<g>` groups; binary-mask editing; and output up to 8K with three thinking levels (`minimal`, the default `medium`, and `high`), plus grounding on Google Web and Image Search.[2]

![The December 8 entry in the AI Studio release notes](/assets/nano-banana-3-features/shot-changelog.webp)

*Figure: The Nano Banana 3 entry in the AI Studio release notes, which states it is paid tier only.[2]*

The 33-second demo video in the launch post shows exactly three of these: click-to-isolate, layer splitting and transparent backgrounds.[9] The sections below take each feature in turn: what it does, how to call it, what people on X built with it, and where it breaks.

## Layer decomposition: 3 to 6 layers, with hidden areas filled in

Give it a flat image and, in one call, it returns 3 to 6 PNGs at the original size: a background plate plus several foreground layers, all aligned with the source. The parts of the background that the foreground used to cover get painted in.[2] This is one of the most common and most tedious jobs a designer does. Swapping the background on a product shot, replacing the hero element on a poster, or handing layers to a motion designer used to cost someone half an hour of masking.

In the official model card this is the highest score in the whole table: Layer Decomposition scores a human-preference Elo of 1109 against 997 for GPT-Image-2.5 Sunburst, and Nano Banana 2.1 cannot do it at all.[5] The most concrete community test comes from @Rickhuanglp in AI Studio. A design poster split into 3 aligned layers, the background was filled in automatically, and alpha coverage came out at 93.7% for the subject layer and 97.5% for the text layer (the author's own numbers).[13]

![@Rickhuanglp's poster layer test](/assets/nano-banana-3-features/x-rickhuanglp-layers.webp)

*Figure: @Rickhuanglp splitting a poster into background, subject and text layers.[13] ([original post](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977))*

Two things to settle before relying on it. First, the filled-in background is a guess. On Hacker News, rafram answered Google's claim that the model "fills in what was hidden": it doesn't know what was there, it guesses what was most likely behind each piece.[26] That is fine for product shots and risky for evidence or restoration work. Second, layers are billed per layer, so the cost climbs quickly past a single image. The pricing section below works through an example.

## Native transparency: no more fake checkerboards

Ask the previous generation for a "transparent background" and it would often dutifully paint a gray-and-white checkerboard. It looked transparent and exported as solid pixels. Promptslove's review leads with this difference: Nano Banana 3 returns real alpha, while 2.1 returned a painted checkerboard.[14] On the model card's Transparency metric, NB3 scores 0.93, 2.1 scores 0.429, and GPT-Image-2.5 Sunburst scores 0.922, so it is roughly level with OpenAI.[5]

@kimmonismus posted 11 tests from early access, and two were about transparency. A coffee tin stayed clean at the edges on both dark and light backgrounds, with a correct shadow on a marble counter. A backlit golden retriever puppy lost its background in one step, with no green fringe in the fur, and the paw hidden by grass was filled in. Three blades of grass were still stuck to the tip of its tail.[12]

![@kimmonismus's golden retriever cutout](/assets/nano-banana-3-features/x-kimmonismus-puppy-cutout.webp)

*Figure: @kimmonismus's background-removal test, original on the left and transparent output on the right. The author notes this was early access by invitation from Google.[12] ([original post](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349355316166970))*

Icons and game assets benefit directly. @Rickhuanglp generated a 2048×2048 RGBA hovercraft icon in one go, ready to drop onto any background.[13]

![@Rickhuanglp's transparent icon](/assets/nano-banana-3-features/x-rickhuanglp-transparent-icon.webp)

*Figure: A 2048×2048 RGBA hovercraft icon.[13] ([original post](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977))*

## Isolating objects by click or by prompt

This feature looks different depending on where you use it. In the Gemini app you click: tap one thing in the picture and only that thing changes.[6] Flow has an interactive image editor where you can click any object to move it, recolor it or pull it out, and you don't need to rewrite the prompt when you change shots.[11] In the API it splits into two capabilities. Object segmentation cuts one or more objects out onto transparent PNGs. Hard-mask editing takes a black-and-white PNG and changes only the white region, leaving every other pixel untouched.[2]

The test that shows this best is the mirror. @kimmonismus had a tailor hold a sign reading "OPEN 09:00" in front of a mirror. In one edit, the sign became "CLOSED," the apron turned forest green, and the reflected text was correctly mirrored.[12] In the same thread, two people sit on either side of a chessboard. The prompt turned only the origami crane on the right into a green apple and only the mustard cardigan on the left into charcoal grey, and neither edit bled into the other.[12]

![@kimmonismus's mirror edit test](/assets/nano-banana-3-features/x-kimmonismus-mirror-edit.webp)

*Figure: The sign text and apron color change, and the reflection follows.[12] ([original post](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349277608304640))*

There is an even lazier way to work. Mark the changes directly on the image with red circles, arrows and handwriting, and make the whole prompt "Apply the edits written on this image." Promptslove wrote 8 edits this way in one image, and the model carried out all of them and erased the marks.[14]

Google's own list of problems belongs here too. Doodle and mask edits sometimes follow only part of the instructions and leave ink behind. Edits occasionally keep the pose from the input image and refuse to move it. Left and right are sometimes confused.[5]

![The Known Limitations section of the model card](/assets/nano-banana-3-features/shot-modelcard-limits.webp)

*Figure: Known limitations listed in the DeepMind model card.[5]*

## Recolor by hex, change fonts by name

Google's post says you can change colors with hex values and change typefaces by font name.[1] For anyone who manages a brand, that beats "make it a more premium blue."

@kimmonismus's watch test is a prompt you can copy: "Swap the brass case for slate titanium (#6E7A85); Move the hands from 10:10 to 04:20." The case changed color, the hands moved, and the reflection on the crystal stayed.[12] @Rickhuanglp did a #FF4D00 recolor and a switch to Playfair Display in a single turn, and the background barely moved, with an average pixel difference of 1.60/255 (the author's own measurement).[13]

![@kimmonismus's watch recolor test](/assets/nano-banana-3-features/x-kimmonismus-watch-hex.webp)

*Figure: The case recolored to #6E7A85 and the hands moved from 10:10 to 04:20.[12] ([original post](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349132070125705))*

![@Rickhuanglp's recolor and font test](/assets/nano-banana-3-features/x-rickhuanglp-hex-font.webp)

*Figure: Recolored to #FF4D00 and switched to Playfair Display in one turn.[13] ([original post](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977))*

Don't treat hex as exact color picking, though. Promptslove asked for #FF5A1F and measured #FF5821 in the output. You can't see the difference, but print work and brand guidelines will. The model card doesn't hide this either. On Color Control, NB3 scores 1033 against 1146 for GPT-Image-2.5 Sunburst, so Google's own table shows a loss here; Font Control is 1034 against 1045, also slightly behind.[14][5] The safe workflow is to check the output with a color picker and correct key colors in post.

## Layered SVG: the text is still text

This is the feature that most makes the model look like a file format. It outputs `image/svg+xml` containing image layers and text grouped with `<text>` and `<g>`, plus a flattened PNG preview.[2] Note that the image layers inside the SVG are still bitmaps. It doesn't vectorize illustrations. It wraps an image in an editable container, and the text can be changed directly in any SVG editor.

For now it is available only in the API and in Flow.[10] In @GoogleDeepMind's demo the text is edited in place, labels on curved surfaces follow the curve, and lighting changes when an object moves.[10] On the model card, Layered SVG scores a human-preference Elo of 1093 against 994 for GPT-Image-2.5 Sunburst.[5]

![Cover of @GoogleDeepMind's layered SVG demo](/assets/nano-banana-3-features/x-googledeepmind-svg.webp)

*Figure: Cover frame of @GoogleDeepMind's layered SVG demo video.[10] ([original post](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130701692882534741))*

Teams running multilingual ad creative will use this first. To localize a poster, you edit only the `<text>` nodes and don't regenerate a single pixel. OpenAI's GPT Image 2.6 also exports SVG, and there is no public side-by-side comparison of the two yet.[33]

## 8K and direct upscaling

There are four resolution tiers: 1K (the default), 2K, 4K and 8K (about 67 megapixels). You can also set a custom width and height from about 512×512 to 2048×2048, with aspect ratios from 1:8 to 8:1.[3] The other new capability is direct upscaling: take an existing image to 2K, 4K or 8K while keeping the composition.[2]

An 8K image costs \$0.3402, a little over 10 times the 1K price.[4] Promptslove measured about 10.6 seconds for a 2K image and about 29 seconds for 8K through OpenRouter.[14] The sensible workflow is to iterate at 1K or 2K and upscale only the final version, rather than starting at 8K.

## Multi-image editing and character consistency

The Vertex documentation recommends up to 14 reference images.[3] On the model card, Character Consistency is 1053 against 960 for Nano Banana 2.1 and 1016 for GPT-Image-2.5 Sunburst, and Product Consistency is 1053 against 979 and 1003.[5] On LMArena's third-party multi-image edit leaderboard it ranks second with 1498 points, and first in the 3D sub-category.[22][36]

@kimmonismus moved the same botanist from a greenhouse to a rainy Tokyo train station, and a small notch in one eyebrow stayed in both images.[12] That kind of stability matters for ad series, picture books and comics. On the API side, the stateful Interactions API means multi-turn edits don't require resending the full context each time.[3]

Consistency has a flip side. A popular r/GeminiAI thread complains that the model sticks too rigidly to the reference and won't change a pose, which is the same "pose sticking" the model card admits.[30][5] The model card also says character consistency isn't always perfect.[5]

## Diagrams and text in images

Two automated scores on the model card: Text Rendering is 0.716 (2.1 scores 0.592, GPT-Image-2.5 Sunburst 0.652), and World Knowledge is 0.776 (against 0.600 and 0.738).[5] In LMArena's single-image edit text-rendering sub-category it ranks third.[36]

@kimmonismus ran two German tests: a Swiss music festival poster with a fixed hex palette, and a jet engine cutaway whose five part labels were translated from English to German without touching the drawing.[12] On Hacker News, scottlamb asked for a traffic diagram of a zipper merge and said it finally made sense, where earlier models drew something closer to a car crash.[29]

![@kimmonismus's engine cutaway translation](/assets/nano-banana-3-features/x-kimmonismus-german-cutaway.webp)

*Figure: The five labels on an engine cutaway translated from English to German.[12] ([original post](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349251280654457))*

Text is still one of its weak points. Google says small text, long paragraphs and page-length text render poorly and are often blurry at 1K.[5] Promptslove saw small on-screen text turn into gibberish and real brand logos appear out of nowhere.[14] For e-commerce detail pages, let it handle headlines and typeset spec tables afterward.

## Four uses the community came up with

**Segmentation, depth and normal maps.** Google lists "promptable dense visual perception" as an official capability: pixel-aligned instance segmentation, metric depth and surface normal maps.[2] @dotey showed how to drive it. First you agree on a color rule, such as "paint each kernel of corn a different solid color and everything else black," or "paint left-facing surfaces pink, upward-facing ones light green and camera-facing ones light blue." Then a small script converts the colors into outlines, distances or orientations.[15] Work that used to need a separate segmentation model now takes one prompt and returns a usable mask.

**Four views to 3D.** @OdinLovis generated front, left, back and right views of a character with NB3, then fed them to Tripo 3.5's multiview mode to build a 3D model, all through a single fal API key.[16] @Rickhuanglp also turned an icon into four orthographic views with one follow-up prompt.[13]

![@Rickhuanglp's four-view test](/assets/nano-banana-3-features/x-rickhuanglp-four-views.webp)

*Figure: One icon expanded into four orthographic views.[13] ([original post](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977))*

**Live2D and DragonBones animation.** This spread furthest among Chinese-speaking creators. @Gorden_Sun's prompt, translated from Chinese: "First use Nano Banana 3 to generate a character illustration of Jean, the female knight from Genshin Impact. Then, based on that image, use Nano Banana 3 again to generate her DragonBones skeleton parts with a transparent background. Then build a simple game demo in a web page with some animations for this character." The result was a web demo with 15 bones and 13 slots that can idle, run, jump and do a three-hit combo.[17] The author says plainly that this is a one-sentence demo, a long way from a game. The example uses an existing game character, so commercial work needs your own original character. @op7418 used Neon, NB3 and Seedaudio 1.5 to make Live2D-style dialogue animation where expressions and motion follow the audio. He said this step used to mean paying an artist to cut the character into parts.[18]

![@op7418's Live2D dialogue animation](/assets/nano-banana-3-features/x-op7418-live2d.webp)

*Figure: Cover frame of @op7418's Live2D-style dialogue animation video.[18] ([original post](/go/?to=https%3A%2F%2Fx.com%2Fop7418%2Fstatus%2F2130870306009227733))*

![@Gorden_Sun's DragonBones demo](/assets/nano-banana-3-features/x-gorden-sun-dragonbones.webp)

*Figure: @Gorden_Sun's demo, with the prompt on the left and the animated character in the web page on the right.[17] ([original post](/go/?to=https%3A%2F%2Fx.com%2FGorden_Sun%2Fstatus%2F2130555232119849156))*

**Notes to comics.** Gemini Notebook added a comics feature that turns notes into multi-panel comics, with control over style, language, format and length, rolling out first to Pro and Ultra users.[19] Josh Woodward of Google Labs used it to draw a Stoic debate from more than two thousand years ago as a 5-panel comic. The characters stay consistent across panels, and the force diagram inside the comic is readable.[20]

![@joshwoodward's Stoic comic](/assets/nano-banana-3-features/x-joshwoodward-notebook-comic.webp)

*Figure: A 5-panel comic generated in Gemini Notebook.[20] ([original post](/go/?to=https%3A%2F%2Fx.com%2Fjoshwoodward%2Fstatus%2F2130411009047490569))*

## Pricing and access

Gemini API pricing is \$1.50 per million input tokens, \$7.50 per million text and thinking output tokens, and \$30 per million image output tokens. Per image, that works out as follows.[4]

<figure class="not-prose my-6"><svg viewBox="0 0 640 320" role="img" aria-label="Standard price per image (USD, Gemini API)" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Standard price per image (USD, Gemini API)</text><text x="14" y="78" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">1K</text><text x="60" y="61" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="50" width="37.5" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="203.53086419753086" y="62" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.0336</text><text x="60" y="81" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="70" width="74.8" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="240.83833039388594" y="82" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.067</text><text x="60" y="101" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="90" width="149.7" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="315.6766607877719" y="102" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.134</text><text x="14" y="150" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2K</text><text x="60" y="133" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="122" width="56.3" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="222.2962962962963" y="134" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.0504</text><text x="60" y="153" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="142" width="112.8" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="278.8159905937684" y="154" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.101</text><text x="60" y="173" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="162" width="149.7" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="315.6766607877719" y="174" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.134</text><text x="14" y="222" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">4K</text><text x="60" y="205" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3 / 2.1</text><rect x="160" y="194" width="126.2" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="292.2198706643151" y="206" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.113</text><text x="60" y="225" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Nano Banana 2</text><rect x="160" y="214" width="168.7" height="14" rx="3" fill="#94a3b8" fill-opacity="0.85"/><text x="334.6654908877131" y="226" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.151</text><text x="60" y="245" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">Pro</text><rect x="160" y="234" width="268.1" height="14" rx="3" fill="#f59e0b" fill-opacity="0.85"/><text x="434.07760141093473" y="246" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.24</text><text x="14" y="278" font-size="14" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">8K</text><text x="60" y="277" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">NB3</text><rect x="160" y="266" width="380.0" height="14" rx="3" fill="#10b981" fill-opacity="0.85"/><text x="546.0" y="278" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">0.3402</text><text x="10" y="308" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">Nano Banana 2.1 matches NB3 from 1K to 4K; Batch halves it again; Pro costs the same at 1K and 2K</text></svg></figure>

![The Nano Banana 3 section of the Gemini API pricing page](/assets/nano-banana-3-features/shot-pricing-nb3.webp)

*Figure: The Gemini API pricing page, where the Free Tier column says Not available.[4]*

Details that are easy to miss:

- Layer decomposition and layered SVG are billed per layer, and each layer is charged image tokens at its own resolution tier. The Vertex documentation's example is 4 layers at 2K, which comes to 6,720 output image tokens.[3]
- Search grounding includes 5,000 free requests a month, then costs \$14 per thousand, with a cap of 1,500 a day.[4]
- The original Nano Banana (`gemini-2.5-flash-image`) is marked deprecated and shuts down on March 15, 2027. Version 2.1 remains available with no announced shutdown date.[4][2]
- Every generated or edited image carries an invisible SynthID watermark and C2PA Content Credentials.[1]

<figure class="not-prose my-6"><svg viewBox="0 0 640 260" role="img" aria-label="Layers are billed per layer: one 2K image, two deliverables" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10" y="26" font-size="16" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Layers are billed per layer: one 2K image, two deliverables</text><rect x="30" y="60" width="120" height="90" rx="6" fill="#94a3b8" fill-opacity="0.3" stroke="currentColor" stroke-opacity="0.5"/><text x="90" y="172" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">1 flat image</text><text x="90" y="192" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">1,680 output image tokens</text><text x="90" y="212" font-size="12" text-anchor="middle" font-weight="bold" fill="#10b981" fill-opacity="1">about 0.0504 USD</text><rect x="330" y="70" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="348" y="60" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.22" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="366" y="50" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.32" stroke="#3b82f6" stroke-opacity="0.8"/><rect x="384" y="40" width="120" height="90" rx="6" fill="#3b82f6" fill-opacity="0.42" stroke="#3b82f6" stroke-opacity="0.8"/><text x="420" y="172" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">4 layers</text><text x="420" y="192" font-size="11.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.8">4 × 1,680 = 6,720 output image tokens</text><text x="420" y="212" font-size="12" text-anchor="middle" font-weight="bold" fill="#f59e0b" fill-opacity="1">about 0.2016 USD</text><text x="10" y="248" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">Each layer is billed at its own resolution tier; the flattened SVG preview is free, the XML is billed as text tokens</text></svg></figure>

For access, anyone can use it in the Gemini app, in Google Search's AI Mode and Lens creation features, and in Gemini Notebook. AI Pro and Ultra subscribers also get it in Google Pics, Docs, Slides and Drive. Flow gives Pro and Ultra users extra tools, and integrations with Adobe, Figma Weave, Comfy and Unreal Engine are rolling out.[1] The Gemini app is limited to users 18 and older, quotas vary by plan, and one generation produces up to 4 images, or 10 on Pro and Ultra.[6] Creating in Search requires being signed in, being 18 or older, and being in a region and language where AI Mode is supported.[7] Enterprise customers go through Google Cloud.[8]

Developers on Vertex should note these constraints:[3]

- It is served only on the `global` endpoint, and data residency and customer-managed encryption keys (CMEK) were not supported at launch. For teams with data-location requirements, this alone may be a blocker.
- Setting `temperature`, `topP`, `topK`, `seed` or `logprobs` returns HTTP 400 `INVALID_ARGUMENT`. When migrating older code, remove these parameters.
- Function calling, structured output, code execution, URL context and tuning are not supported.
- `thinkingConfig.includeThoughts` defaults to `false`.

![Behavioral specifications in the Vertex documentation](/assets/nano-banana-3-features/shot-vertex-specs.webp)

*Figure: Resolution, endpoint and sampling-parameter limits from the Vertex documentation.[3]*

## Leaderboards and reception: separate what Google reports from what others measure

**Self-reported.** The model card's numbers come from Google's internal evaluation sets, using side-by-side human-preference Elo plus single-sided automated raters.[5] The only competitors are Nano Banana 2.1 and GPT-Image-2.5 Sunburst; GPT Image 2.6, released on November 4, is absent.[5][33] Even on this self-chosen test, NB3 loses two rows: Color Control (1033 vs 1146) and Stylization (1040, below 2.1's 1098).[5]

![The editing evaluation table in the model card](/assets/nano-banana-3-features/shot-modelcard-editing.webp)

*Figure: Editing evaluation results from the model card.[5]*

**Third-party leaderboards.** On LMArena's single-image edit leaderboard, NB3 placed fourth on launch day with 1480 ±10 from 3,471 votes. The top three were all OpenAI: GPT-Image-2.5 Sunburst at 1518, 2.5 Flare at 1485, and 2.6 Sunburst (Medium) at 1481. Nano Banana 2.1 sat at twelfth with 1416.[21] By sub-category it ranks second in 3D and third in text rendering, but fifth in photorealism and only seventh in portraits.[36] It is second on the multi-image edit leaderboard and seventh on text-to-image.[22] On Artificial Analysis's text-to-image leaderboard it ranks fourth at 1212 ±14, with a rank range of 3 to 7 over 5,035 samples. First place is GPT Image 2.6 Sunburst (max) at 1266; FLUX 3.1 Image (Fast) is eighth at 1186; Nano Banana 2.1 is eleventh at 1171.[23] Vote counts are still low, and scores will drift.

![The Artificial Analysis text-to-image leaderboard](/assets/nano-banana-3-features/shot-aa-t2i.webp)

*Figure: The Artificial Analysis text-to-image leaderboard. NB3 is fourth, at a listed price of 33.60 USD per 1,000 images against 210.72 USD for OpenAI's max tier.[23]*

Both leaderboards ask people to vote between two flat images. Layers, alpha channels and layered SVG, the things NB3 does best, never show up in a vote. The leaderboards tell you whether a single picture looks good, not whether the deliverable is useful.

The Hacker News launch thread reached 1,297 points.[24] One commenter built a blind-voting page pitting NB3 against 2.1. After a few thousand votes NB3 won about 60% of the time. He also noted that both generations share the same quirks: asked for a cockatoo juggling three oranges, both models drew four.[25] TechRadar compared it with ChatGPT on three prompts and NB3 won two, though the author admits three rounds settle nothing and that face editing wasn't tested.[31]

**The dispute centers on faces.** The popular r/GeminiAI thread "Image generation sucks now" says faces come out younger and doll-like, the model clings too tightly to the reference, and refreshing produces nearly the same result every time. One reply says that generating four images side by side in Flow gave four different results with 2.1 and four near-copies with NB3.[30] Hacker News splits the same way. minimaxir found NB3 clearly more realistic on his long-running test set, without the plastic AI look, while pupppet said it looks much faker than Gemini 3 Pro.[27][28] @DavidRunsAds compared it with 2.1, GPT Image 2.6 and Higgsfield Soul 2.0 for UGC-style portraits and concluded "nothing game changing."[32]

![@DavidRunsAds's four-model portrait comparison](/assets/nano-banana-3-features/x-davidrunsads-faces.webp)

*Figure: @DavidRunsAds's comparison, left to right: Nano Banana 3, Nano Banana 2.1, GPT Image 2.6, Higgsfield Soul 2.0.[32] ([original post](/go/?to=https%3A%2F%2Fx.com%2FDavidRunsAds%2Fstatus%2F2130372434050072600))*

## Choosing between GPT Image 2.6, FLUX 3.1 and Midjourney V9

**GPT Image 2.6** (November 4) comes in Flare and Sunburst tiers, runs 50% faster than 2.5, and supports GIF, SVG export and markup editing. It sits above NB3 on both LMArena and Artificial Analysis.[33][21][23] The cost is price: Artificial Analysis lists it at more than six times NB3's per-thousand-image price.[23] If a single image has to impress, pick it.

**FLUX 3.1 Image** (December 3) is built for speed and price: about 3 seconds per megapixel image, \$0.015 per image on the fast tier and \$0.030 on the quality tier, with masks, hex colors, up to 10 reference images and bounding boxes, and weights that can be licensed for deployment.[34] For high volume or private deployment, pick it.

**Midjourney V9** (the default since December 9) accepts prompts four times longer than V8.2, renders text more reliably, and adds a Thinking mode and a 4K upscaler; editing still uses the V8.2 edit model.[35] For style and taste, it remains the obvious route.

**Nano Banana 3** has a clear place: any job where the image goes on into a design tool, a game engine or a web page afterward. Layers, transparency, SVG and precise editing all sit behind one inexpensive API. Competitors each have some of these, but none has added layer decomposition.

## My take: image models are becoming a file format

After going through these features, my conclusion is that Nano Banana 3 is betting on a different axis than the leaderboards measure. The leaderboards still compare whose single image looks more like a photo. Google spent its effort on whether the output can go straight into the next step of production. Transparency lets images stack. Layers let them come apart. SVG keeps the text editable. Masks put boundaries on edits. Depth and normals let images feed into 3D. None of these is dazzling on its own, but together they change what the model delivers, from a picture to a set of asset files.

For people who produce content and sell online, that has a practical meaning. A set of product images used to pass through generation, cutout, layout, recoloring and localization, each a separate pair of hands. The first four can now collapse into one API call, paid for by the layer. The real bottleneck becomes whether your downstream tools can take these files, and whether you're willing to check the colors and squint at the small text on every image.

It doesn't win on photoreal portraits, and the complaints about faces deserve to be taken seriously. But if your job is producing assets rather than winning a vote with one image, this generation is worth wiring into your pipeline now.

## References

1. Google. *Nano Banana 3 brings precise creative control to your images*. 2026-12-08. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Finnovation-and-ai%2Fmodels-and-research%2Fgemini-models%2Fnano-banana-3%2F)
2. Google AI Studio. *Release notes* (entry for 2026-12-08). [aistudio.google.com/docs/changelog](/go/?to=https%3A%2F%2Faistudio.google.com%2Fdocs%2Fchangelog)
3. Google Cloud. *Gemini Nano Banana 3* (Vertex / Gemini platform model documentation). [docs.cloud.google.com](/go/?to=https%3A%2F%2Fdocs.cloud.google.com%2Fgemini%2Fplatform%2Fmodels%2Fgemini%2Fnano-banana-3)
4. Google. *Gemini API pricing*. [ai.google.dev/gemini-api/docs/pricing](/go/?to=https%3A%2F%2Fai.google.dev%2Fgemini-api%2Fdocs%2Fpricing)
5. Google DeepMind. *Nano Banana 3 model card*. [deepmind.google](/go/?to=https%3A%2F%2Fdeepmind.google%2Fmodels%2Fmodel-cards%2Fnano-banana-3%2F)
6. Google. *Nano Banana 3 in the Gemini app*. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Finnovation-and-ai%2Fproducts%2Fgemini-app%2Fnano-banana-3-gemini-app%2F)
7. Google. *Nano Banana 3 in Search*. [blog.google](/go/?to=https%3A%2F%2Fblog.google%2Fproducts-and-platforms%2Fproducts%2Fsearch%2Fnano-banana-3-search%2F)
8. Google Cloud. *Announcing Nano Banana 3*. [cloud.google.com](/go/?to=https%3A%2F%2Fcloud.google.com%2Fblog%2Fproducts%2Fai-machine-learning%2Fannouncing-nano-banana-3)
9. @GoogleDeepMind launch post. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130347348953845824)
10. @GoogleDeepMind layered SVG demo. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGoogleDeepMind%2Fstatus%2F2130701692882534741)
11. @FlowbyGoogle interactive image editor. [x.com](/go/?to=https%3A%2F%2Fx.com%2FFlowbyGoogle%2Fstatus%2F2130357266599797197)
12. @kimmonismus, thread of 11 tests (#GooglePartner early access). [x.com](/go/?to=https%3A%2F%2Fx.com%2Fkimmonismus%2Fstatus%2F2130349067033301424)
13. @Rickhuanglp, AI Studio tests. [x.com](/go/?to=https%3A%2F%2Fx.com%2FRickhuanglp%2Fstatus%2F2130505203246059977)
14. Promptslove. *Nano Banana 3 review*. [promptslove.com](/go/?to=https%3A%2F%2Fpromptslove.com%2Fblog%2Fnano-banana-3-review%2F)
15. @dotey, segmentation, depth and normals demo. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fdotey%2Fstatus%2F2130438265517830420)
16. @OdinLovis, four views to 3D. [x.com](/go/?to=https%3A%2F%2Fx.com%2FOdinLovis%2Fstatus%2F2130424945025106326)
17. @Gorden_Sun, DragonBones demo. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGorden_Sun%2Fstatus%2F2130555232119849156); live demo: [gordensun.github.io](/go/?to=https%3A%2F%2Fgordensun.github.io%2FDragonBonesAnimateDemo%2F)
18. @op7418, Live2D dialogue animation. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fop7418%2Fstatus%2F2130870306009227733)
19. @Gemini_Notebook, *Introducing comics*. [x.com](/go/?to=https%3A%2F%2Fx.com%2FGemini_Notebook%2Fstatus%2F2130352308068524537)
20. @joshwoodward, Stoic comic. [x.com](/go/?to=https%3A%2F%2Fx.com%2Fjoshwoodward%2Fstatus%2F2130411009047490569)
21. LMArena. *Image Edit Arena: single-image*. [arena.ai](/go/?to=https%3A%2F%2Farena.ai%2Fleaderboard%2Fimage%2Fimage-edit%2Fsingle-image)
22. @arena, Nano Banana 3 leaderboard post. [x.com](/go/?to=https%3A%2F%2Fx.com%2Farena%2Fstatus%2F2130431738749055058); multi-image edit data: [huggingface.co](/go/?to=https%3A%2F%2Fhuggingface.co%2Fdatasets%2Flmarena-ai%2Fleaderboard-dataset%2Fviewer%2Fimage_edit%2Flatest)
23. Artificial Analysis. *Text to Image leaderboard* (AA-Image-T2I v2.1). [artificialanalysis.ai](/go/?to=https%3A%2F%2Fartificialanalysis.ai%2Fimage%2Fleaderboard%2Ftext-to-image)
24. Hacker News. *Nano Banana 3* discussion thread. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50810966)
25. Hacker News comment: NB3 vs 2.1 blind vote. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50812110)
26. Hacker News comment: rafram on occlusion fill. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811146)
27. Hacker News comment: minimaxir. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811960)
28. Hacker News comment: pupppet. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50814428)
29. Hacker News comment: scottlamb's merge diagram. [news.ycombinator.com](/go/?to=https%3A%2F%2Fnews.ycombinator.com%2Fitem%3Fid%3D50811205)
30. r/GeminiAI. *Image generation sucks now*. [reddit.com](/go/?to=https%3A%2F%2Fwww.reddit.com%2Fr%2FGeminiAI%2Fcomments%2F1yg8o4d%2Fimage_generation_sucks_now%2F)
31. TechRadar. *Nano Banana 3 is "atrocious"? I tested it against ChatGPT Images*. [techradar.com](/go/?to=https%3A%2F%2Fwww.techradar.com%2Fai-platforms-assistants%2Fnano-banana-3-is-atrocious-googles-new-ai-image-generator-is-getting-a-kicking-on-reddit-so-i-tested-it-against-chatgpt-images-to-see-if-it-really-is-that-bad)
32. @DavidRunsAds, four-model portrait comparison. [x.com](/go/?to=https%3A%2F%2Fx.com%2FDavidRunsAds%2Fstatus%2F2130372434050072600)
33. OpenAI. *Introducing Images 2.6*. [openai.com](/go/?to=https%3A%2F%2Fopenai.com%2Findex%2Fintroducing-images-2-6%2F)
34. Black Forest Labs. *FLUX 3.1*. [bfl.ai](/go/?to=https%3A%2F%2Fbfl.ai%2Fblog%2Fflux-3-1)
35. Midjourney. *Version*. [docs.midjourney.com](/go/?to=https%3A%2F%2Fdocs.midjourney.com%2Fhc%2Fen-us%2Farticles%2F32199405667853-Version)
36. LMArena. *Nano Banana 3 model page (sub-category rankings)*. [arena.ai](/go/?to=https%3A%2F%2Farena.ai%2Fleaderboard%2Fimage%2Fimage-edit%2Fsingle-image%2Fmodels%2Fgemini-nano-banana-3-jjha)
