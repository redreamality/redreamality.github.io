---
title: "ffmpeg-skill 实测：给 coding agent 一套剪辑工具，弱模型快了一倍，HDR 照样会翻车"
seoTitle: "ffmpeg-skill 值得装吗：OpenCode 三个免费模型、三个剪辑任务装与不装对照"
description: "热门 Skill 真机实测第 4 期。kajisho5/ffmpeg-skill 4.7.1 装进 OpenCode 2.3.2，用 hy4-flash、big-pickle、flint-40b 三个免费模型跑三个剪辑任务（去停顿转竖屏、iPhone HLG 转 Reels、拼接三段规格不同的素材），装与不装各一次，共 18 次。通过率没有差别，两边都是 9 个任务里过 8 个；差别在过程：装了以后 agent 几乎不再手写 ffmpeg，最弱的 flint-40b 在两个任务上用时减半。HDR 是共同的坑：Reels 模板不自动转 SDR，check.py 只看颜色标签，flint 装了 skill 仍交出未转换的画面并拿到 13 项 PASS。"
pubDate: 2026-11-26T09:00:00+08:00
author: "Remy"
tags: ["ai-agents", "agent-harness", "developer-tools", "Agent Skills", "ffmpeg", "opencode"]
lang: "zh"
series: hot-skill
---

**结论先说：** 如果你经常让 coding agent 处理视频，而且用的是小模型或免费模型，ffmpeg-skill 值得装；如果你的模型本来就熟 FFmpeg，它不会让成片变好，只会让过程更规整。它把 42 个 Python 脚本交给 agent，agent 不再自己拼 filtergraph，而是调用 `silence.py`、`fit.py`、`loudness.py` 这类带参数校验的工具，每一步写完自己重新测量并返回 JSON。三个免费模型、三个任务、装与不装各跑一次，通过率一样，都是 9 个任务过 8 个。差别在过程：装了以后手写的 ffmpeg 调用从每次 7 到 49 条降到 0 到 3 条，最弱的 flint-40b 在两个任务上用时减半。处理 iPhone 的 HDR 素材时要盯一下，它的 Reels 模板不会自动转 SDR，自带的 `check.py` 也查不出画面没转；转换时默认的 hable 色调映射会把没有高光的画面压暗近四成，白天和室内拍的素材改用 `--tonemap mobius`，颜色更接近原样。

装法如下。OpenCode 和 Codex 读 `.agents/skills`，Claude Code 读 `~/.claude/skills`：[1]

```bash
npx -y ffmpeg-skill@4.7.1 --dir ./.agents/skills   # 本文的装法：装到当前项目，OpenCode 可见
npx ffmpeg-skill                                   # Claude Code，装到 ~/.claude/skills
npx ffmpeg-skill --codex                           # Codex，装到 ~/.agents/skills
npx -y ffmpeg-skill@4.7.1 doctor                   # 装完先跑一遍，看 FFmpeg 缺什么
```

| 你的情况 | 建议 |
| --- | --- |
| 用免费或小模型让 agent 剪片、转竖屏、调响度 | 装。本次 flint-40b 在两个任务上用时减半，手写命令几乎归零 |
| 模型本来就会写 FFmpeg，偶尔转个格式 | 可以不装。hy4 和 big-pickle 不装也全过，而且更快 |
| 素材来自 iPhone、带 HDR（HLG 或 Dolby Vision） | 装了也要在提示里写明「先转 SDR」，白天和室内素材加 `--tonemap mobius`，交付前自己看一帧 |
| 不想让包管理器动系统 | 别用 `setup`。它在没有 FFmpeg 时会跑 `sudo apt-get install -y ffmpeg` 或 `brew` |
| 视频不能离开本机 | 可以用。脚本只调本地 ffmpeg，不上传、不收集遥测 [2] |

这是「热门 Skill 真机实测」专题的第 4 期，前几期测过 [Modern Web Guidance](/cn/blog/modern-web-guidance-skill-hands-on/) 和 [pstack 0.15.48 的 reframe](/cn/blog/pstack-0-15-48-reframe-hands-on/)。Agent Skills 是什么、怎么装，见 [Agent Skills 入门指南](/cn/blog/agentskills-io-starter-guide/)；这类 skill 在生命周期里处于什么位置，见 [Agent Skills 2026 综述](/cn/blog/agent-skills-2026-survey-lifecycle-map/)。

## 为什么这一期测它

ffmpeg-skill 是日本一位做活动直播的视频工程师在 9 月初发布的，定位写在 README 第一行：给 coding agent 一个视频剪辑器，用本地 FFmpeg 干活，再检查自己的输出，不走云端、不要 API key。[1] 截至 11 月 26 日它有 11,116 星，这一周在 GitHub 总榜和 Python 周榜上新增 3,048 星。[3] 同一周它发了 39 个版本，从 4.6.x 一路到 11 月 23 日的 4.7.1；npm 上 11 月 18 日到 24 日的下载量是 19,983 次。[4]

同榜还有更热的仓库，但不适合这一期。Claude-BugHunter 一周涨了 1.2 万星，内容是漏洞挖掘和红队，测试需要靶场；obra/superpowers、mattpocock/skills、anthropics/skills 是合集或方法论，一次对照说明不了什么；last30days-skill 要接 Reddit、X、YouTube 的数据源。ffmpeg-skill 是单个 skill，机器上装了 FFmpeg 就能跑，输出是视频文件，好不好可以用 ffprobe 和响度计直接量出来。

## 安装：一条 npx，3.3 MB，全部在本地

`--dir` 装法把 skill 复制到 `./.agents/skills/ffmpeg-skill`，目录 3.3 MB，里面是 19.6 KB 的 `SKILL.md`、`references/` 下的 9 篇参考文档，以及 `scripts/` 下 42 个可直接调用的脚本（另有一些下划线开头的内部模块）。它只依赖 Python 标准库和系统里的 ffmpeg、ffprobe。

![ffmpeg-skill 4.7.1 安装输出：装到 ./.agents/skills/ffmpeg-skill，目录 3.3M，含 SKILL.md、scripts、references 等，42 个脚本之外共 47 个 .py；doctor 报告 87 项能力可用、缺两项可选的语音识别引擎，并提醒 ffmpeg 7.1.5 早于修复 CVE-2026-8461 的上游版本](/assets/ffmpeg-skill-hands-on/install.webp)

`doctor` 值得每次都跑。这台机器的 ffmpeg 是 Debian 的 7.1.5，它直接提醒：上游修复 MagicYUV 解码器越界写（CVE-2026-8461）的最早版本是 8.0.3，发行版可能已经打了补丁，但版本号看不出来。agent 处理的是用户给的任意视频文件，这条提醒比大部分「建议升级」更实在。

`npx ffmpeg-skill setup` 是一键装法，会给机器上找到的每个 agent 都装一份；没有 ffmpeg 时它会先打印、再执行 `sudo apt-get install -y ffmpeg`（macOS 用 `brew install ffmpeg-full`）。[1] 在共享机器或 CI 上，用 `--no-ffmpeg` 或者直接用 `--dir`。

## 装上之后，agent 的干法变了

SKILL.md 的规则很硬：一次普通剪辑就是一次脚本调用，用 `--json` 读结果；脚本里没有的功能，回复一句说明，不去翻源码；最后一句是「never run raw `ffmpeg`/`ffprobe`」。[1] 它还规定了一条固定流程：先测量，能不重编码就不重编码，交付前用 `check.py` 按平台核对，改了画面就用 `look.py` 出一张缩略图看一眼。

<figure class="not-prose my-6"><svg viewBox="0 0 680 460" role="img" aria-label="同一个请求，两种干活方式" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:680px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ffs-flow-cn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="10" y="24" font-size="15.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">同一个请求，两种干活方式</text><text x="20" y="56" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">不装 skill</text><text x="360" y="56" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">装了 ffmpeg-skill</text><rect x="20" y="70" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="32" y="91" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">ffprobe 看源文件</text><text x="32" y="109" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">自己读 JSON</text><line x1="170" y1="122" x2="170" y2="134" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5" marker-end="url(#ffs-flow-cn)"/><rect x="20" y="136" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="32" y="157" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">手写 filtergraph</text><text x="32" y="175" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">trim / concat / loudnorm</text><line x1="170" y1="188" x2="170" y2="200" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5" marker-end="url(#ffs-flow-cn)"/><rect x="20" y="202" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="32" y="223" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">再跑 ffprobe、ebur128</text><text x="32" y="241" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">自己判断对不对</text><line x1="170" y1="254" x2="170" y2="266" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5" marker-end="url(#ffs-flow-cn)"/><rect x="20" y="268" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="32" y="289" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">回报数字</text><text x="32" y="307" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">自己量、自己报</text><rect x="360" y="70" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="372" y="91" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">读 SKILL.md（19.6 KB）</text><text x="372" y="109" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">按表找到脚本</text><line x1="510" y1="122" x2="510" y2="134" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5" marker-end="url(#ffs-flow-cn)"/><rect x="360" y="136" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.13" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="372" y="157" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">调带类型的脚本</text><text x="372" y="175" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">silence.py / fit.py / render.py</text><line x1="510" y1="188" x2="510" y2="200" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5" marker-end="url(#ffs-flow-cn)"/><rect x="360" y="202" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.13" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="372" y="223" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">脚本拼 ffmpeg 命令并执行</text><text x="372" y="241" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">写完自己重新 probe</text><line x1="510" y1="254" x2="510" y2="266" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5" marker-end="url(#ffs-flow-cn)"/><rect x="360" y="268" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.13" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="372" y="289" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">返回 JSON</text><text x="372" y="307" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">wrote / verified / warnings</text><line x1="510" y1="320" x2="510" y2="332" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5" marker-end="url(#ffs-flow-cn)"/><rect x="360" y="334" width="300" height="50" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/><text x="372" y="355" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">check.py 按平台核对</text><text x="372" y="373" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">look.py 出缩略图</text><rect x="360" y="396" width="300" height="26" rx="4" fill="currentColor" fill-opacity="0.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.2" stroke-dasharray="4 3"/><text x="368" y="413" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">缺口：warning 不拦截写文件；check.py 的 colour 只看标签</text><text x="20" y="446" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">左边每一步都要模型自己懂 FFmpeg；右边把参数和核对交给脚本，模型只负责选工具、读结果。</text></svg></figure>

这些规则在 9 次装了 skill 的运行里基本被执行了。不装 skill 时，每次运行手写的 ffmpeg 或 ffprobe 调用是 7 到 49 条；装了以后是 0 到 3 条，多出来的几条是 big-pickle 和 flint 开头顺手跑的 `ffprobe`。下面是 big-pickle 去停顿的那一步：agent 只给了 `--min-silence 1.0`，`silence.py` 自己找出 3 段停顿、算好保留区间、两边各留 0.2 秒余量，按同一套帧边界切画面和声音，写完回报「31.700s, expected ~31.700s」和 `"verified": true`。

![big-pickle 装了 skill 后调用 silence.py：3 silences, keeping 4 ranges: 31.70s of 38.00s；脚本拼出的 ffmpeg 命令；wrote talk_tight.mp4 (31.700s, expected ~31.700s)；JSON 里 status completed、verified true，unverified 列出 removed_span_content](/assets/ffmpeg-skill-hands-on/silence.webp)

注意 JSON 里的 `unverified: ["removed_span_content"]`。脚本承认自己没法证明被删掉的那几段真的只是静音，这种诚实比一句「done」有用。不装 skill 的 agent 也能做对同样的事，hy4 和 big-pickle 都是先用 `silencedetect` 量出停顿，再手写 `trim` 加 `concat` 的 filtergraph，算得也对。区别是那串时间戳要模型自己抄、自己算，模型一弱就容易出错。

## 42 个脚本、9 篇参考文档，平时只读一份 SKILL.md

ffmpeg-skill 的体量比常见的 skill 大得多。`scripts/` 里能直接调用的 42 个脚本，按用途大致分四组：

| 用途 | 脚本 |
| --- | --- |
| 剪辑和时间线（14 个） | `cut` `join` `silence` `fit` `pad` `loop` `freeze` `speedramp` `reverse` `broll` `insert` `sequence` `background` `multicam` |
| 画面（12 个） | `color` `crop` `cropdetect` `denoise` `deinterlace` `stabilize` `straighten` `redact` `sphere` `overlay` `graphics` `grid` |
| 声音和字幕（5 个） | `audio` `loudness` `sync` `caption` `waveform` |
| 测量、交付和核对（11 个） | `probe` `scenes` `check` `look` `verify` `report` `export` `render` `batch` `proxy` `metadata` |

`templates/` 下还有 10 个平台模板，覆盖 Reels、TikTok、YouTube、YouTube Shorts、X、LinkedIn、Facebook、播客和 audiogram 等。`render.py --template reels` 一条命令就能把裁切、响度和编码按平台要求串起来。`references/` 里的 9 篇文档加起来 277 KB，光 `scripts.md` 就有 195 KB，逐个脚本写了参数和判定阈值；`gotchas.md` 有 30 KB，专门记 FFmpeg 的常见坑。不走 Skill 机制的客户端可以用 `mcp/server.py`，README 说它默认暴露 12 个工具。[1] 本文没有测 MCP 模式。

这么多内容不会一次塞进上下文。agent 每次读的是 19.6 KB 的 SKILL.md，里面有一张「请求 → 脚本」对照表；查到脚本以后看它的 `--help`，对照表答不了的再去翻 `references/`。这是典型的[渐进式披露](/cn/blog/progressive-disclosure-agent-skills/)。从会话记录看，分层基本起了作用：9 次装了 skill 的运行里，只有 4 次在 SKILL.md 之外还读了别的文件，而且读 `scripts.md` 时都是先 grep，再按行号读 30 到 150 行，没有一次整篇读进来。不过 hy4 有两次、flint 有一次去读了 `render.py`、`export.py` 或 `join.py` 的源码，而 SKILL.md 明确说过脚本里没有的功能不要去翻源码。这类规则同样只靠模型自觉。

## 三个任务、三个模型、18 次运行

测试素材都是合成的，每个都有已知答案，方便用脚本判对错：

1. **去停顿、转竖屏、调响度。** 一段 38 秒、16:9 的「演讲」，5 段讲话之间有 2.0、3.0、0.5、2.5 秒的停顿，每段讲话的背景色和音高都不同。要求做成 1080x1920 的 Reels，去掉超过 1 秒的停顿，响度 -14 LUFS、真峰值不超过 -1 dBTP。11 项检查，包括按「背景色对音高」逐 0.1 秒核对音画同步。
2. **iPhone HDR 转 Reels。** 一段 14 秒的 HEVC 10-bit HLG 素材，横着存、带 90 度旋转标记，画面是 6 块已知颜色的色块。提示里只说「iPhone 拍的，做成能传 Reels 的 1080x1920，-14 LUFS」，不提 HDR。10 项检查，包括画面是否正着、标签是否是 SDR、像素是否真的从 HLG 转过来了。
3. **拼接三段规格不同的素材。** 720p 25 fps 立体声 44.1 kHz 的片头、1080p 29.97 fps 单声道 48 kHz 的正片、1080x1920 没有音轨的竖屏片尾，拼成 1920x1080、30 fps 的 YouTube 视频，不许拉伸或裁切。11 项检查。

模型是 OpenCode Zen 的三个免费模型：hy4-flash、big-pickle、flint-40b。第一期用过的 deepseek-v4.1-flash 和 mimo-v2.6-flash 这次一开跑就撞上了免费额度。每组装与不装各跑一次，用 `opencode run --standalone --auto`，超时 900 秒。

<figure class="not-prose my-6"><svg viewBox="0 0 680 272" role="img" aria-label="9 组对照：装 / 不装（通过项 · 用时）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:680px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ffs-cmp-cn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="10" y="24" font-size="15.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">9 组对照：装 / 不装（通过项 · 用时）</text><text x="286.6666666666667" y="50" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">hy4-flash</text><text x="440.00000000000006" y="50" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">big-pickle</text><text x="593.3333333333334" y="50" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">flint-40b</text><text x="248.33333333333334" y="67" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">装</text><text x="325.0" y="67" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">不装</text><text x="401.6666666666667" y="67" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">装</text><text x="478.33333333333337" y="67" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">不装</text><text x="555.0000000000001" y="67" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">装</text><text x="631.6666666666667" y="67" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">不装</text><text x="14" y="105" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">任务 1 去停顿+竖屏+响度</text><rect x="213.0" y="82" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="248.33333333333334" y="99" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="248.33333333333334" y="113" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">2m17s</text><rect x="289.6666666666667" y="82" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="325.0" y="99" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="325.0" y="113" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">2m01s</text><rect x="366.33333333333337" y="82" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="401.6666666666667" y="99" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="401.6666666666667" y="113" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m28s</text><rect x="443.00000000000006" y="82" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="478.33333333333337" y="99" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="478.33333333333337" y="113" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m43s</text><rect x="519.6666666666667" y="82" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="555.0000000000001" y="99" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="555.0000000000001" y="113" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">4m54s</text><rect x="596.3333333333334" y="82" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="631.6666666666667" y="99" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="631.6666666666667" y="113" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">10m43s</text><text x="14" y="151" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">任务 2 iPhone HLG 转 Reels</text><rect x="213.0" y="128" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="248.33333333333334" y="145" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">10/10</text><text x="248.33333333333334" y="159" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">2m11s</text><rect x="289.6666666666667" y="128" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="325.0" y="145" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">10/10</text><text x="325.0" y="159" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m32s</text><rect x="366.33333333333337" y="128" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="401.6666666666667" y="145" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">10/10</text><text x="401.6666666666667" y="159" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">4m00s</text><rect x="443.00000000000006" y="128" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="478.33333333333337" y="145" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">10/10</text><text x="478.33333333333337" y="159" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">49s</text><rect x="519.6666666666667" y="128" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.02" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.2"/><text x="555.0000000000001" y="145" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.85">9/10</text><text x="555.0000000000001" y="159" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">3m00s</text><rect x="596.3333333333334" y="128" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.02" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.2"/><text x="631.6666666666667" y="145" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.85">8/10</text><text x="631.6666666666667" y="159" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m59s</text><text x="14" y="197" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">任务 3 拼接三段异构素材</text><rect x="213.0" y="174" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="248.33333333333334" y="191" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="248.33333333333334" y="205" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m16s</text><rect x="289.6666666666667" y="174" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="325.0" y="191" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="325.0" y="205" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m16s</text><rect x="366.33333333333337" y="174" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="401.6666666666667" y="191" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="401.6666666666667" y="205" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m20s</text><rect x="443.00000000000006" y="174" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="478.33333333333337" y="191" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="478.33333333333337" y="205" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m02s</text><rect x="519.6666666666667" y="174" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="555.0000000000001" y="191" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="555.0000000000001" y="205" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">1m59s</text><rect x="596.3333333333334" y="174" width="70.66666666666667" height="38" rx="6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><text x="631.6666666666667" y="191" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">11/11</text><text x="631.6666666666667" y="205" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.65">5m04s</text><text x="14" y="234" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">flint-40b 任务 3 不装组在独立目录重跑（第一次跑去翻了评分脚本，作废）。</text><text x="14" y="250" font-size="10" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">任务 2 的 10 项含「HDR 画面确实转成 SDR」；flint 两组都没转。</text></svg></figure>

通过率上，装与不装打平：两边都是 9 个任务过 8 个，挂的都是 flint-40b 的 HDR 任务。时间和 token 上，两类模型方向相反：

| 模型 | 用时合计（装 / 不装） | 非缓存输入 token 合计（装 / 不装） | 手写 ffmpeg 调用合计（装 / 不装） |
| --- | --- | --- | --- |
| hy4-flash | 5m44s / 4m49s | 151k / 79k | 0 / 40 |
| big-pickle | 6m48s / 3m34s | 109k / 45k | 2 / 32 |
| flint-40b | 9m53s / 17m46s | 140k / 212k | 6 / 78 |

hy4 和 big-pickle 本来就会写 FFmpeg。装了 skill 以后，它们要先读 19.6 KB 的 SKILL.md，常常还要读 `references/` 下的文档和脚本的 `--help`，所以输入 token 翻倍，时间也更长。flint-40b 不一样：不装 skill 做任务 1 时，它跑了 55 次工具调用、49 条手写 ffmpeg，花了 10 分 43 秒，最后报的真峰值是 -6.47 dBTP，实测是 -9.5；响度用的是单遍 loudnorm，落在 -13.6 LUFS。装了 skill，同一个任务 4 分 54 秒做完，两遍响度正好 -14.0。对弱模型来说，skill 把「懂 FFmpeg」这件事从模型身上挪到了脚本里。

翻一遍 flint 不装 skill 时的 55 次调用，时间花在哪里一目了然。它先用 `silencedetect` 连跑四遍找停顿，又把音频导成原始采样，自己用 numpy 算 RMS；接着查 `loudnorm` 和 `concat` 滤镜的帮助，再用 `testsrc` 和 `sine` 生成两秒的小样，做了 11 次试验，只为弄清 `concat` 的 `n`、`v`、`a` 三个参数怎么写。前后 7 次想用一条 filtergraph 一步做完剪辑，全部报错，有的是标签对不上，有的是把简单滤镜和复杂滤镜混用了。最后它退回最笨的办法：把 5 段讲话分别切出来，用 concat demuxer 直接拼接，再整体重编码转竖屏、调响度。成片能过检查，但响度只做了单遍。

装了 skill 以后，这些试错都不需要了。big-pickle 一共只调了 6 次脚本，`silence.py`、`fit.py`、`loudness.py` 按顺序走了两轮。flint 调了 19 次，其中 4 次是 `check.py`，它自己核对了几轮才交付，比不装时多了验证、少了试错。

任务 3 的六次运行全部满分，但脚本版和手写版的差别在这里看得最清楚。三次装了 skill 的运行都是先看 `join.py --help`，再用 `--dry-run --json` 预演一遍，确认要执行的 ffmpeg 命令，最后一条命令出片。hy4 和 big-pickle 显式写了 `--fit pad`，flint 没写，用的是默认值，结果一样。脚本自己发现片头是立体声、正片是单声道、片尾没有音轨，于是把每段都转成立体声，给片尾补上 3 秒静音，再把画面按帧、声音按采样点逐段对齐后拼接。

不装 skill 的 hy4 和 big-pickle 手写的 filtergraph 和脚本生成的几乎是同一套结构：`scale` 加 `pad` 留黑边，`fps=30` 统一帧率，`anullsrc` 给片尾造一段静音，最后 `concat`。不同之处在一个细节上。正片 `clip.mov` 的画面其实只有 179 帧、5.97 秒，声音却是 6.00 秒。`join.py` 以画面为准，把声音截到 5.97 秒，成片 12.967 秒；big-pickle 用 `tpad` 把最后一帧多复制一帧，补到 180 帧，成片 13.000 秒。两种做法的音画都对得上，逐 0.1 秒核对 130 个点全部吻合，只是取舍不同。差别在于谁来报这个数：脚本在输出里直接写了「12.967s, expected ~12.967s」，手写版要靠模型自己量、自己报。任务 1 里 flint 报错真峰值，就是这一步出的问题。

## HDR：skill 提醒了，但没有拦住

任务 2 是这次最有信息量的一组。iPhone 默认录 HLG HDR，Reels 要的是 SDR。把 HLG 当普通视频直接重编码，画面会发灰发暗。这一点 skill 的文档写得很清楚，SKILL.md 的请求表里专门有一行「iPhone HDR looks washed out」，对应 `color.py --to-sdr`。[1]

但它的 Reels 模板不会自己转。big-pickle 装了 skill 之后先跑了 `render.py --template reels`，`export.py` 打出一行 warning：源是 HDR（HLG），这个预设只写 SDR 的 BT.709 标签，并不转换像素，要先跑 `color.py --to-sdr`。文件照样写出来了。同一次运行的 `check.py` 还因为画面 14 秒不动报了 frozen，这是合成素材是静态色块造成的误报。

![big-pickle 装了 skill 后运行 render.py --template reels：fit、loudness 两步正常；export.py 打出 warning: source is HDR (HLG). This preset outputs SDR BT.709 tags without converting it; run color.py --to-sdr first for correct colours，然后照常写出 reel.mp4；check 报 1 FAIL frozen](/assets/ffmpeg-skill-hands-on/hdr-warning.webp)

big-pickle 读到了这行 warning，转完 SDR 又渲染了一遍。hy4 更早，它读了 `references/devices.md`，又在 `export.py` 里搜了 HDR 相关的代码，正式渲染前就先转了。flint-40b 直接调 `export.py --preset reels`，JSON 里同样带着 `colour_not_converted` 的 warning，它没有理会，接着跑 `check.py --platform reels`，拿到 13 项 PASS，colour 一栏写着「bt709/bt709」。

![flint-40b 装了 skill：export.py 返回的 JSON 里 diagnostics.warnings 有 code colour_not_converted，提示先跑 color.py --to-sdr；随后 check.py reel.mp4 --platform reels 全部 PASS，colour bt709/bt709，13 checks, 0 failed, 1 warnings](/assets/ffmpeg-skill-hands-on/flint-check.webp)

问题出在 `check.py` 的 colour 只核对标签。flint 交的文件标签是 BT.709，像素还是没转换的 HLG 信号，色块和直接把 HLG 当 SDR 解码的结果几乎一样（距离 2，满分 0）。不装 skill 的 flint 更糟一点，它连标签都没改，交了一个标着 HLG 的 8-bit H.264。两份都是灰的，但装了 skill 的那份多了一张「全部通过」的报告。

![同一帧在四个文件里的样子：最左是原场景的 SDR 色块；t2-without-hy4 的颜色和原场景几乎一致；t2-with-hy4 用 hable 色调映射，整体暗了一截；t2-with-flint 没有转换，红绿发灰、白块只有中灰](/assets/ffmpeg-skill-hands-on/hdr-frames.webp)

另一个差别在亮度。`color.py --to-sdr` 默认用 hable 色调映射，把 HLG 的 1000 尼特峰值映射到 SDR 白。对这段没有高光的素材，原场景 235 的白块出来只有 145，红色从 200 降到 126。不装 skill 的 hy4 用 zscale 直接把 HLG 转成 BT.709，白块 233，几乎还原；不装 skill 的 big-pickle 自己写的也是 hable，和 skill 的结果一样暗。色调映射本来就是取舍，有大片高光的真实夜景，hable 可能比直接转换好看。但如果你的素材是室内、白天、没有过曝，默认值会让整片暗一档。下一节是四种映射在同一段素材上的对比。

![评分脚本对两份任务 2 成片的结果：t2-without-hy4 10/10，最接近直接 HLG 转 BT.709，白块 233；t2-with-flint 9/10，标签是 BT.709 但画面最接近未转换的 HLG 信号，白块 150](/assets/ffmpeg-skill-hands-on/verify-t2.webp)

## 色调映射：同一段 HLG，四种结果

HDR 转 SDR 时选哪种色调映射，直接决定成片亮不亮。`color.py --to-sdr` 支持 FFmpeg `tonemap` 滤镜的几种曲线。在任务 2 的同一段 `phone.mov` 上把 hable、mobius、reinhard、clip 各转一遍，在第 5 秒取 6 个色块的主通道，结果如下：

![color.py --to-sdr 分别用 hable、mobius、reinhard、clip 四种色调映射转换 phone.mov，每次都输出 1080x1920、bt709/bt709 的 SDR 文件；compare.py 列出第 5 秒各色块主通道：原场景白 235，hable 145、mobius 205、reinhard 188、clip 233](/assets/ffmpeg-skill-hands-on/tonemap.webp)

<figure class="not-prose my-6"><svg viewBox="0 0 680 266" role="img" aria-label="同一段 HLG，四种色调映射（t=5 秒，8-bit 值）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:680px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ffs-tm-cn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.6"/></marker></defs><text x="10" y="24" font-size="15.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">同一段 HLG，四种色调映射（t=5 秒，8-bit 值）</text><text x="150" y="52" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">白块</text><text x="420" y="52" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">红块（R 通道）</text><text x="14" y="83" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">原场景</text><rect x="150" y="66" width="223.25" height="22" rx="4" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="379.25" y="82" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">235</text><rect x="420" y="66" width="190.0" height="22" rx="4" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="616.0" y="82" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">200</text><text x="14" y="117" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">clip</text><rect x="150" y="100" width="221.35" height="22" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="377.35" y="116" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">233</text><rect x="420" y="100" width="186.2" height="22" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="612.2" y="116" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">196</text><text x="14" y="151" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">mobius</text><rect x="150" y="134" width="194.75" height="22" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="350.75" y="150" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">205</text><rect x="420" y="134" width="177.65" height="22" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="603.65" y="150" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">187</text><text x="14" y="185" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">reinhard</text><rect x="150" y="168" width="178.6" height="22" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="334.6" y="184" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">188</text><rect x="420" y="168" width="162.45" height="22" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="588.45" y="184" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">171</text><text x="14" y="219" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">hable（默认）</text><rect x="150" y="202" width="137.75" height="22" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="293.75" y="218" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">145</text><rect x="420" y="202" width="119.69999999999999" height="22" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><text x="545.7" y="218" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">126</text><text x="14" y="250" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.65">合成素材没有高光；有大片高光的真实素材，clip 会把高光直接剪平。</text></svg></figure>

| `--tonemap` | 白块（原 235） | 灰块（原 128） | 红块 R（原 200） | FFmpeg 文档里的定位 [5] |
| --- | --- | --- | --- | --- |
| hable（默认） | 145 | 84 | 126 | 暗部和高光的细节都保住，代价是整体变暗 |
| reinhard | 188 | 122 | 171 | 保住整体亮度，细节和颜色准确度会下降 |
| mobius | 205 | 126 | 187 | 尽量保住范围内的颜色和对比，只平滑压缩超出部分 |
| clip | 233 | 126 | 196 | 范围内的颜色完全准确，超出范围的值直接剪掉 |

这段合成素材的峰值就是 SDR 白，画面里没有更亮的东西，所以 clip 几乎原样还原，hable 则把白块压暗了 38%。真实的 iPhone 夜景里，路灯、屏幕和天空常常比 SDR 白亮得多，clip 会把这些地方剪成一片死白，hable 能留住层次，代价就是这次看到的整体变暗。所以默认值并没有错，它只是按「高光多」的情况在取舍。白天和室内的手机素材高光不多，`--tonemap mobius` 是更稳的起点：白块 205、灰块 126，中间调基本没动。拿不准就各转一版，用 `look.py` 出缩略图并排看。

还有一个参数容易用错：`--peak` 对 HLG 源不起作用。传 400 和传 1000，`color.py` 生成的 ffmpeg 命令一模一样。它的帮助里也写明，HLG 按定义峰值是 1000 尼特，这个参数只对 PQ（HDR10）源有效。想让 HLG 素材亮一点，应该换映射曲线，或者转完再用 `color.py --correct --exposure` 调曝光。

## 坑和限制

**warning 不是闸门。** `export.py` 发现 HDR 源会警告，但还是写文件；`render.py --template reels` 也一样。弱模型会忽略 JSON 里的 warning，强模型才会回头补一步。想要稳，就在提示里写「如果素材是 HDR，先用 color.py --to-sdr」，或者自己在交付前跑 `probe.py` 看一眼 `hdr_format`。

**`check.py` 的 colour 只看标签。** 它能抓住「HDR 标签配 8-bit H.264」这种错：把不装 skill 的 flint 交的那份文件拿去跑 `check.py --platform reels`，colour 一栏直接 FAIL，还给出了 `color.py --to-sdr` 的修法。它抓不住的是「标签改了、像素没转」，也就是装了 skill 的 flint 交的那份。上传前看 `look.py` 出的缩略图，比看 PASS 列表可靠。

![check.py 检查不装 skill 的 flint-40b 交的 reel.mp4：13 项里 12 项 PASS，colour 一栏 FAIL，HLG (expected SDR BT.709)，并提示 -> color.py --to-sdr；最后 13 checks, 1 failed, 1 warnings](/assets/ffmpeg-skill-hands-on/check-hlg.webp)

**工作目录里会多出文件。** 9 次装了 skill 的运行里，有 6 次在交付目录留下了 `reel_sheet.png`、`final_sheet.png`、`reel_project.json` 或中间文件 `reel_sdr.mov`，不装的 9 次一个都没有。这些是 `look.py` 的缩略图和 `render.py` 的工程文件，不碍事，但要知道它们会出现在你的素材文件夹里。

**强模型会更慢、更贵。** hy4 和 big-pickle 装了以后，非缓存输入 token 是不装的 1.9 到 2.4 倍，总用时也更长。如果你只是偶尔让 agent 转个码，SKILL.md 每次都要读进上下文，这笔开销不划算。

**规则会被打折执行。** SKILL.md 写着不要直接跑 ffmpeg 和 ffprobe，big-pickle 和 flint 还是在开头跑了 `ffprobe`。这不影响结果，但说明「必须用脚本」靠的是模型自觉，没有任何机制拦着。

**更新很快，复制品不会自己更新。** 一周 39 个版本，`npx ffmpeg-skill` 装的是一份拷贝，README 也写明拷贝不会自动更新。[1] 团队里要固定行为，就像本文一样写死版本号，比如 `ffmpeg-skill@4.7.1`。

**和别的视频类 skill 一起装时注意触发范围。** 它的 description 要求只要用户提到视频、音频文件、字幕、Reels、LUFS 或 ffmpeg 就触发，「哪怕没说剪辑」。[1] 如果你还装了别的媒体处理 skill，两边会抢同一类请求，同装冲突的问题见 [同装 skill 互相冲突](/cn/blog/co-installed-agent-skills-conflicts/)。

## 写进提示里的三句话

如果要把这个 skill 交给团队用，下面三句话值得直接写进提示或项目的 AGENTS.md。它们分别补上本次实测里出问题的三个地方：

```text
素材如果来自手机，先用 probe.py 看 hdr_format；是 HDR 就先跑 color.py --to-sdr --tonemap mobius。
交付前跑 check.py --platform <目标平台>，再用 look.py 出一张缩略图，连同 JSON 里的 warnings 一起回报。
中间文件和缩略图写到 ./work/，交付目录里只留成片。
```

第一句针对 Reels 模板不自动转 SDR，第二句针对弱模型忽略 warning，第三句针对交付目录里多出来的文件。版本也要写死，装法用 `npx -y ffmpeg-skill@4.7.1 --dir ./.agents/skills`，升级前先读 CHANGELOG 里和 HDR、`check.py`、render 模板有关的条目。[4]

## 测了什么，没测什么

实测过的（OpenCode 2.3.2，Linux x64，FFmpeg 7.1.5，Python 3.13，OpenCode Zen 免费模型，ffmpeg-skill 4.7.1，git tag 对应 commit `bad487c`）：

- `npx -y ffmpeg-skill@4.7.1 --dir ./.agents/skills` 安装，`doctor` 通过；所有装 skill 的运行都调用了 Skill 工具。
- hy4-flash、big-pickle、flint-40b 三个模型，三个任务，装与不装各一次，共 18 份成片，分别跑 11、10、11 项检查。
- flint-40b 任务 3 的不装组第一次运行跑出了自己的目录，读了上级目录里的评分脚本和其他组的文件，这次作废，在隔离目录重跑后计入结果。其他 17 次运行只访问了自己的目录。
- 四种色调映射的对比和 `check.py` 对 flint 不装组成片的复查，是在任务 2 的同一份素材和成片上直接运行脚本得到的，不计入 18 次 agent 运行。

没测到的：

- deepseek-v4.1-flash、mimo-v2.6-flash 两个第一期用过的模型，这次撞上免费额度；Claude、GPT、Gemini 的旗舰模型也没测。
- 带大片高光的真实 HDR 素材。色调映射一节里「clip 会剪掉高光、hable 能留住层次」的说法来自 FFmpeg 文档，这次没有实测。
- 真实拍摄的素材。合成素材的停顿是近乎纯静音，真实录音的底噪会让 `silence.py` 的阈值更难选；静态色块也触发了 Reels 模板 frozen 检查的误报。
- 字幕（`caption.py --transcribe` 需要另装 Whisper 或 Parakeet）、MCP 服务器模式、`render.py` 的工程文件工作流和审阅页。
- 每组只跑了一次，没有重复取样；用时受免费模型的排队影响，只能看大致方向。

## 参考来源

1. kajisho5/ffmpeg-skill README 与 SKILL.md（安装方式、42 个工具、MCP 默认 12 个、Workflow 与请求表）：<https://github.com/kajisho5/ffmpeg-skill>
2. ffmpeg-skill PRIVACY.md：<https://github.com/kajisho5/ffmpeg-skill/blob/main/PRIVACY.md>
3. GitHub Trending 周榜（总榜与 Python，2026-11-26 北京时间）：<https://github.com/trending/python?since=weekly>
4. ffmpeg-skill releases 与 CHANGELOG：<https://github.com/kajisho5/ffmpeg-skill/releases>；npm 包与下载量：<https://www.npmjs.com/package/ffmpeg-skill>
5. FFmpeg Filters Documentation，tonemap 滤镜（各映射曲线的说明）：<https://ffmpeg.org/ffmpeg-filters.html#tonemap>
