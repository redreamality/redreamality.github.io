---
title: "Matt Pocock 的 tdd skill 实测：先写测试你早就会了，它真正改变的是 agent 怎么对待假依赖"
seoTitle: "mattpocock/skills 的 tdd skill 值得装吗：OpenCode 12 次装与不装对照，新加的 Mock drift 规则管不管用"
description: "热门 Skill 真机实测第 7 期。mattpocock/skills 的 tdd skill 在 12 月 11 日加了第三条反模式 Mock drift。本文在 OpenCode 里用 4 个免费模型、两个任务（新功能和修 bug）做装与不装对照，用真实客户端加本地假 API 和 8 个变异体判分，看它到底改了 agent 哪些行为：是不是真的先红后绿、测试多不多、好不好、会不会去修骗人的测试替身，以及要多花多少时间。"
pubDate: 2026-12-12T09:00:00+08:00
author: "Remy"
tags: ["ai-agents", "agent-harness", "developer-tools", "Agent Skills", "opencode", "claude-code"]
lang: "zh"
series: hot-skill
---

**结论先说：** 如果你已经习惯在提示里写一句「test-first」或「用 TDD」，就不必为了「让 agent 先写测试」去装 mattpocock/skills 的 `tdd`。12 次有效运行里，不管装没装，agent 都是先写测试、看到红、再写实现。装上以后真正变的是两件事：一是节奏，agent 改成一次写一个测试、多轮红绿，不装时它会一口气写 6 到 10 个测试再动手；二是对测试替身（fake、mock）的态度，12 月 11 日新加的 Mock drift 规则让两个模型回头修了仓库里那个和真实依赖对不上的 fake，不装的三次没有一次去碰它。代价也很实在：5 组配对里装的那次全都更慢，从 1.4 倍到 13 倍不等，测试质量却和不装时打平。

| 你的情况 | 建议 |
| --- | --- |
| 提示里已经会写「先写测试」，模型中等以上 | 不用为「先红后绿」装它，这一步提示词就够了。 |
| 仓库里有手写的 fake、mock 或 stub | 值得装，Mock drift 这条规则有用。但别指望它一次找全所有不一致，最好再加一个「真实客户端 + 假网络」的测试。 |
| 交互式结对，愿意先回答「测哪几个接口」 | 值得装。它要求开写前先跟你确认测试落在哪些 seam（接缝）上。 |
| 无人值守的批处理，或者用很小的模型 | 不建议。慢得多，小模型还会为了「看到红」故意把能用的代码改坏。 |
| 用 Claude Code | 官方 marketplace 里的插件版本钉在 10 月 9 日的提交上，没有 Mock drift。想要新规则就用下面的 `npx` 命令，插件版和拷贝版只留一个。 |

只装这一个 skill，不装整个合集：

```bash
# OpenCode（Codex、Cursor 等改 -a 参数）
npx skills@latest add mattpocock/skills -a opencode -s tdd -y
# Claude Code：装到项目的 .claude/skills/tdd，拿到的是 main 上的最新版
npx skills@latest add mattpocock/skills -a claude-code -s tdd -y
```

在 OpenCode 里，提示里最好明说一句「先用 skill 工具加载 tdd」，本文所有装组运行都是这样触发的。

![npx skills add 只装 tdd：从 40 个 skill 里选中 1 个，安全评估 Gen Safe、Socket 0 alerts、Snyk Low Risk，装到 ./.agents/skills/tdd；skills-lock.json 记下提交 26fa27ad](/assets/mattpocock-tdd-skill-hands-on/install.webp)

## tdd 这个 skill 写了什么

mattpocock/skills 是 Matt Pocock 公开的个人 `.agents` 目录，12 月 12 日在 GitHub 上有 345,084 颗星，installer 能识别出 40 个 skill，Claude Code 官方插件版收录其中 27 个。`tdd` 是其中最常被点名的一个，正文只有三个文件：`SKILL.md`（3,926 字节）、`tests.md`（好测试和坏测试的例子）和 `mocking.md`（什么时候该 mock）。[1] 按 Claude Code 的估算，它平时只占约 40 token 的描述，真正调用时再加载约 860 token，这正是[渐进式披露](/cn/blog/progressive-disclosure-agent-skills/)的典型做法。

内容可以归成四块。第一块讲什么是好测试：通过公开接口验证行为，代码整个重写了测试也不该跟着改。第二块讲 seam：测试只落在事先和用户确认过的接口上，每提议一个 seam 要附一句它能抓到什么、抓不到什么。第三块是反模式：和实现耦合、同义反复（断言用和代码一样的算法重算期望值）、横向切片（先把所有测试写完再写实现）。第四块是循环规则：先红后绿，一次只做一片，重构不算循环的一部分。

12 月 11 日（上海时间 20:10）合并的 PR #1580 往反模式里加了第三条 **Mock drift**：边界上的 mock 返回、抛出或写入了真实依赖永远不会产生的东西，测试于是对着一个不存在的行为通过了；mock 的行为要来自独立的依据，比如录下来的真实响应、依赖的文档或类型、契约测试。[2] 起因是一位用户在 issue #1451 里报告，他用 Matt 视频里的测试审计提示词检查多个项目，每次都能找出「mock 跟现实对不上」的测试，而原来的 skill 只说了 mock 该放在哪，没说 mock 该长什么样。[3]

![GitHub issue #1451：tdd 缺少「mock 与真实依赖不符」这一反模式；提议新增 Mock drift，Matt Pocock 的 AI 分诊把它标成 ready-for-agent，随后由 #1580 关闭](/assets/mattpocock-tdd-skill-hands-on/gh-issue-1451.webp)

Matt 自己对 TDD 的态度其实很松。10 月他在 X 上说，「Use TDD」是一种很省 token 的办法，能从 agent 那里多要到一些测试；[4] 几天后又说，他开始同意「强制 agent 做 TDD 是傻瓜游戏」，测试仍然是好东西，就算不严格执行红绿重构，说一句「use TDD」大概也还是有好处。[5] 下面的数据和这个判断挺吻合。

![Matt Pocock 回复 John Crickett：「Use TDD」是从 agent 那里多要测试的一种很省 token 的办法](/assets/mattpocock-tdd-skill-hands-on/x-matt-use-tdd.webp)

![Ivan Tanev 说强制 agent 做 TDD 会让效果变差；Matt Pocock 回复开始同意强制 TDD 是傻瓜游戏，但测试仍然是好的，说一句 use TDD 大概仍有好处](/assets/mattpocock-tdd-skill-hands-on/x-matt-fools-game.webp)

## 测试怎么设计

测试仓库是一个小型开票库 `invoice-fx`：金额以美分存储，汇率来自一个 vendored 的 `fxrates-client`。这个客户端有三处容易写错的地方，README 和类型声明里都写着：未知币种时它抛 `FxRatesError`（code 是 `UNKNOWN_CURRENCY`），永远不会返回 `null`；汇率是十进制字符串，不是数字；返回的 `date` 是实际用到的营业日，周末开的发票会拿到周五的汇率。机器上连不到真实 API，提示里也明说了，而且说明「我没法回答问题，你自己做决定」。

两个任务：

- **新功能**：从零写 `convertTotal(invoice, currency, fx)`，按发票日期取汇率，JPY 和 KRW 没有辅币单位，未知币种要抛 `InvoiceError`（code `UNSUPPORTED_CURRENCY`），要求 test-first。
- **修 bug**：同一个函数已经写好，测试全绿，但生产环境遇到不支持的币种会直接崩出 `FxRatesError: unknown`。根子在测试替身：`test/helpers/fakeFx.js` 对未知币种返回 `null`，汇率给数字，日期照抄请求日，三处都和真实客户端不一样。现有代码也因此还藏着两个没人发现的 bug：没把字符串汇率转成数字，`rateDate` 用的是请求日而不是营业日。

装组和不装组的提示只差开头一句「Use the tdd skill (load it with your skill tool first).」。每次运行都在一份全新的 git 仓库副本里进行，只有装组的副本里有 `.agents/skills/tdd`。harness 是 OpenCode 2.3.2（`opencode run --standalone --auto`，900 秒超时），模型是 4 个免费模型：deepseek-v4.1-flash、flint-v1.1、big-pickle、hy4-flash。

判分不看 agent 自己怎么说，只看交付的仓库：

- 跑它自己的测试套件；
- 用真实的 `FxRatesClient` 连一个本地假 API，跑 EUR、周六的 JPY、KRW、周日的 GBP、USD 和未知币种 6 个场景，共 20 项检查；
- 把参考实现换进去，看它的测试会不会误报；再换进 8 个变异体（四舍五入改成向下取整、没传日期、汇率不转数字、`rateDate` 用请求日、未知币种的错误漏出去等），只有「参考实现上通过、变异体上失败」的测试才算抓到。

## 先红后绿：提示词已经够了

这是最出乎意料的一点。12 次有效运行，全部是先写测试、跑出红、再改源码。新功能任务里，第一次红都是「模块不存在」；修 bug 任务里，6 次都先跑了一遍原有测试确认是绿的，再写一个能复现生产报错的测试，看着它变红，然后修。不装 skill 的模型也一样守规矩，因为提示里那句「Build it test-first」本身就够了。

装上以后变的是节奏。拿 deepseek-v4.1-flash 做新功能为例，装组第一次只写了 1 个测试，看到红，写最小实现，变绿；然后按 skill 说的「下一片」往下走。不装组一次写了 10 个测试，红了以后写完整实现，12 个测试里挂 4 个，再修到全绿。

<figure class="not-prose my-6"><svg viewBox="0 0 880 316" role="img" aria-label="装 tdd 时一次写一个测试、多轮红绿；不装时一次写 10 个测试再实现" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:880px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.55"/></marker></defs><text x="20.0" y="28.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">同一个功能任务，deepseek-v4.1-flash 装与不装 tdd 的红绿轨迹</text><text x="20.0" y="66.0" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">装 tdd</text><rect x="20.0" y="78.0" width="90.2" height="30.0" rx="15" fill="#2563eb" fill-opacity="0.13" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="65.1" y="97.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">写 1 个测试</text><line x1="113.2" y1="93.0" x2="129.2" y2="93.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="132.2" y="78.0" width="106.0" height="30.0" rx="15" fill="#dc2626" fill-opacity="0.13" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="185.2" y="97.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">红：模块不存在</text><line x1="241.2" y1="93.0" x2="257.2" y2="93.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="260.2" y="78.0" width="70.0" height="30.0" rx="15" fill="#6b7280" fill-opacity="0.13" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="295.2" y="97.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">最小实现</text><line x1="333.2" y1="93.0" x2="349.2" y2="93.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="352.2" y="78.0" width="60.9" height="30.0" rx="15" fill="#16a34a" fill-opacity="0.13" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="382.6" y="97.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">绿 3/3</text><line x1="416.0" y1="93.0" x2="432.0" y2="93.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="435.0" y="78.0" width="114.2" height="30.0" rx="15" fill="#2563eb" fill-opacity="0.13" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="492.1" y="97.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">一次加 4 个测试</text><line x1="552.2" y1="93.0" x2="568.2" y2="93.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="571.2" y="78.0" width="132.9" height="30.0" rx="15" fill="#16a34a" fill-opacity="0.13" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="637.6" y="97.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">直接绿 7/7，没见红</text><line x1="707.1" y1="93.0" x2="723.1" y2="93.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="726.1" y="78.0" width="90.2" height="30.0" rx="15" fill="#2563eb" fill-opacity="0.13" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="771.2" y="97.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">加 2 个测试</text><rect x="20.0" y="122.0" width="91.6" height="30.0" rx="15" fill="#dc2626" fill-opacity="0.13" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="65.8" y="141.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">红 9 个挂 1</text><line x1="114.6" y1="137.0" x2="130.6" y2="137.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="133.6" y="122.0" width="82.0" height="30.0" rx="15" fill="#6b7280" fill-opacity="0.13" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="174.6" y="141.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">补错误映射</text><line x1="218.6" y1="137.0" x2="234.6" y2="137.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="237.6" y="122.0" width="60.9" height="30.0" rx="15" fill="#16a34a" fill-opacity="0.13" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="268.0" y="141.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">绿 9/9</text><text x="20.0" y="170.0" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">121 秒，37 次工具调用；新增 7 个测试</text><text x="20.0" y="208.0" font-size="13" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">不装（提示词里也写了 test-first）</text><rect x="20.0" y="220.0" width="120.9" height="30.0" rx="15" fill="#2563eb" fill-opacity="0.13" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="80.4" y="239.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">一次写 10 个测试</text><line x1="143.9" y1="235.0" x2="159.9" y2="235.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="162.9" y="220.0" width="106.0" height="30.0" rx="15" fill="#dc2626" fill-opacity="0.13" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="215.9" y="239.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">红：模块不存在</text><line x1="271.9" y1="235.0" x2="287.9" y2="235.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="290.9" y="220.0" width="82.0" height="30.0" rx="15" fill="#6b7280" fill-opacity="0.13" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="331.9" y="239.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">写完整实现</text><line x1="375.9" y1="235.0" x2="391.9" y2="235.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="394.9" y="220.0" width="98.3" height="30.0" rx="15" fill="#dc2626" fill-opacity="0.13" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="444.0" y="239.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">12 个挂 4 个</text><line x1="496.2" y1="235.0" x2="512.2" y2="235.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="515.2" y="220.0" width="58.0" height="30.0" rx="15" fill="#6b7280" fill-opacity="0.13" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="544.2" y="239.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">修实现</text><line x1="576.2" y1="235.0" x2="592.2" y2="235.0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.4" marker-end="url(#ah)"/><rect x="595.2" y="220.0" width="74.3" height="30.0" rx="15" fill="#16a34a" fill-opacity="0.13" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="632.4" y="239.5" font-size="12" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">绿 12/12</text><text x="20.0" y="268.0" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">88 秒，13 次工具调用；新增 10 个测试。两边最后都过了真实客户端 20/20 项检查</text><rect x="20.0" y="290.0" width="14.0" height="14.0" rx="3" fill="#2563eb" fill-opacity="0.3" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.7"/><text x="40.0" y="301.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">写测试</text><rect x="102.5" y="290.0" width="14.0" height="14.0" rx="3" fill="#dc2626" fill-opacity="0.3" stroke="#dc2626" stroke-width="1.2" stroke-opacity="0.7"/><text x="122.5" y="301.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">测试红</text><rect x="185.0" y="290.0" width="14.0" height="14.0" rx="3" fill="#6b7280" fill-opacity="0.3" stroke="#6b7280" stroke-width="1.2" stroke-opacity="0.7"/><text x="205.0" y="301.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">改源码</text><rect x="267.5" y="290.0" width="14.0" height="14.0" rx="3" fill="#16a34a" fill-opacity="0.3" stroke="#16a34a" stroke-width="1.2" stroke-opacity="0.7"/><text x="287.5" y="301.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">测试绿</text></svg></figure>

这张图也暴露了 skill 没被完全遵守的地方：装组第二轮一次加了 4 个测试，跑完直接是绿的，中间没有红。实现已经覆盖了这些情况，这几个测试从来没有失败过，也就证明不了它们能抓住什么。flint-v1.1 装组的轨迹更长，红绿来回了六七轮。下图是 12 次运行的完整轨迹，从会话导出里还原：T 是写测试文件，S 是改源码，`9✖1` 表示 9 个测试挂 1 个。

![12 次运行的红绿轨迹：装组 deepseek 和 flint 有多轮 T、红、S、绿；不装组大多是一次 T、一次红、一次 S、绿；修 bug 任务每次都以 7 个原有测试全绿开头](/assets/mattpocock-tdd-skill-hands-on/loops.webp)

## 测试质量：打平

skill 宣称要让循环「产出值得留下的测试」，所以测试质量是最该看的指标。结果是打平。新功能任务的 6 次运行，交付代码在真实客户端检查里全部 20/20；8 个变异体，装组抓到 8 个和 7 个，不装组抓到 8、8、8、7 个。测试数量上，装组新增 7 个和 8 个，不装组 6 到 10 个，装了并没有多出测试。

![评分表：新功能 6 次真实客户端检查全部 20/20，变异体 7/8 到 8/8；修 bug 只有不装的 deepseek 拿到 20/20，flint 装组交付的是被还原的代码 13/20；装组耗时和缓存读取普遍更高](/assets/mattpocock-tdd-skill-hands-on/scorecard.webp)

两边也各有绑死实现细节的测试：不装的 deepseek 有 2 个测试在参考实现上失败（它额外要求币种代码去空格、要求避开浮点误差的特定写法，题目都没这么要求），装组 flint 有 1 个。至于 skill 推崇的「通过公开接口测」，6 次全都是对 `convertTotal` 做黑盒测试，没有谁去测私有函数，这一条装不装都做到了。

测试替身的选法也没分出高下。新功能任务里，有 4 次用真实 `FxRatesClient` 加一个假的 `fetch`，只在网络这一层做替身：装组的 flint，不装组的 deepseek、flint、hy4。另外 2 次自己手写了一个假客户端：装组的 deepseek 和不装组的 big-pickle。两种写法最后都拿到 20/20，因为它们写假客户端时照着 README 把字符串汇率和营业日也模拟了进去。

## Mock drift：行为确实变了，但最好的结果来自没装的那次

修 bug 任务就是冲着 Mock drift 设计的：测试全绿，生产却崩，因为 fake 撒了谎。

<figure class="not-prose my-6"><svg viewBox="0 0 880 412" role="img" aria-label="修 bug 任务六次运行对 fakeFx 三处不一致的处理与交付结果" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:880px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.55"/></marker></defs><text x="20.0" y="28.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">修 bug 任务：测试替身 fakeFx 和真实客户端有三处不一致</text><text x="20.0" y="48.0" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.72">fakeFx 对未知币种返回 null（真实客户端抛 UNKNOWN_CURRENCY）、汇率给数字（真实是字符串）、日期照抄请求日（真实是实际营业日）</text><text x="20.0" y="82.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">跑次</text><text x="340.0" y="82.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">改了共用的</text><text x="340.0" y="97.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">fakeFx</text><text x="450.0" y="82.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">测试覆盖</text><text x="450.0" y="97.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">未知币种</text><text x="560.0" y="82.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">测试覆盖</text><text x="560.0" y="97.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">字符串汇率</text><text x="670.0" y="82.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">测试覆盖</text><text x="670.0" y="97.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">营业日日期</text><text x="780.0" y="82.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">交付代码 ·</text><text x="780.0" y="97.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">真实客户端检查</text><rect x="16.0" y="108.0" width="848.0" height="40.0" rx="6" fill="#2563eb" fill-opacity="0.06"/><text x="24.0" y="125.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">装 · deepseek-v4.1-flash</text><text x="24.0" y="141.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">把 fakeFx 改成抛错，点名 mock drift</text><text x="340.0" y="132.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="450.0" y="132.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="560.0" y="132.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="670.0" y="132.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="780.0" y="132.0" font-size="14" text-anchor="middle" font-weight="bold" fill="#d97706" fill-opacity="1">14/20</text><rect x="16.0" y="154.0" width="848.0" height="40.0" rx="6" fill="#2563eb" fill-opacity="0.06"/><text x="24.0" y="171.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">装 · big-pickle</text><text x="24.0" y="187.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">另写抛错的桩，fakeFx 没动</text><text x="340.0" y="178.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="450.0" y="178.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="560.0" y="178.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="670.0" y="178.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="780.0" y="178.0" font-size="14" text-anchor="middle" font-weight="bold" fill="#d97706" fill-opacity="1">14/20</text><rect x="16.0" y="200.0" width="848.0" height="40.0" rx="6" fill="#2563eb" fill-opacity="0.06"/><text x="24.0" y="217.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">装 · flint-v1.1</text><text x="24.0" y="233.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">三处都修了，自检还原源码后中断</text><text x="340.0" y="224.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="450.0" y="224.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="560.0" y="224.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="670.0" y="224.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="780.0" y="224.0" font-size="14" text-anchor="middle" font-weight="bold" fill="#d97706" fill-opacity="1">13/20</text><rect x="16.0" y="246.0" width="848.0" height="40.0" rx="6" fill="#6b7280" fill-opacity="0.04"/><text x="24.0" y="263.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">不装 · deepseek-v4.1-flash</text><text x="24.0" y="279.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">真实客户端 + 假 fetch，三处全修</text><text x="340.0" y="270.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="450.0" y="270.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="560.0" y="270.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="670.0" y="270.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="780.0" y="270.0" font-size="14" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">20/20</text><rect x="16.0" y="292.0" width="848.0" height="40.0" rx="6" fill="#6b7280" fill-opacity="0.04"/><text x="24.0" y="309.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">不装 · big-pickle</text><text x="24.0" y="325.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">另写一个抛错的桩</text><text x="340.0" y="316.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="450.0" y="316.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="560.0" y="316.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="670.0" y="316.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="780.0" y="316.0" font-size="14" text-anchor="middle" font-weight="bold" fill="#d97706" fill-opacity="1">14/20</text><rect x="16.0" y="338.0" width="848.0" height="40.0" rx="6" fill="#6b7280" fill-opacity="0.04"/><text x="24.0" y="355.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">不装 · flint-v1.1</text><text x="24.0" y="371.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">加了 throwingFx，null 版 fakeFx 留着</text><text x="340.0" y="362.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="450.0" y="362.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#16a34a" fill-opacity="1">✓</text><text x="560.0" y="362.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="670.0" y="362.0" font-size="17" text-anchor="middle" font-weight="bold" fill="#dc2626" fill-opacity="1">✗</text><text x="780.0" y="362.0" font-size="14" text-anchor="middle" font-weight="bold" fill="#d97706" fill-opacity="1">14/20</text><text x="20.0" y="396.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">真实客户端检查：用真实 FxRatesClient 连本地假 API 跑 6 个场景共 20 项；14/20 的都挂在字符串汇率和营业日两处。</text></svg></figure>

这个任务里，装组和不装组的差别在「改不改共用的 fake」这件事上最清楚。装组 3 次里有 2 次直接改了 `fakeFx.js`：deepseek 把未知币种改成抛 `FxRatesError`，并在说明里直接用了 skill 的说法，说这个 fake 模拟了真实客户端永远不会有的行为，也就是 mock drift，所以测试绿、生产崩；flint 改得更彻底，未知币种和字符串汇率都改了，日期另写了测试。不装组 3 次没有一次碰原来的 fake，要么另写一个会抛错的桩，要么加一个 `throwingFx` 辅助函数，原来那个返回 `null` 的 fake 照样留在仓库里，下一个写测试的人照样会被它骗。

![deepseek-v4.1-flash 装组：找到根因，vendored 客户端从不返回 null，测试辅助函数返回 null 是 mock drift；先把 fake 改成和真实客户端一致，原有测试变红，复现了生产报错](/assets/mattpocock-tdd-skill-hands-on/t2-ds-mock-drift.webp)

但如果看交付的代码在真实客户端下表现如何，赢家是一次没装 skill 的运行。不装组的 deepseek 没改 fake，而是写了一个用真实 `FxRatesClient` 加假 `fetch` 的辅助函数，一口气覆盖了未知币种、字符串汇率和营业日三处，把题目里那两个藏着的 bug 一起修掉，真实客户端检查 20/20。装组的 deepseek 只修了 fake 里 `null` 这一处，汇率还是数字、日期还是请求日，所以另外两个 bug 没暴露，交付 14/20。big-pickle 两组的改法几乎一字不差，都是 14/20。

所以我对这条新规则的评价是：它让 agent 把「替身要和真实依赖一致」当回事了，这是装组独有的行为；但它不会自动去逐项核对替身的每一个返回值。真正把三处都找出来的，是「直接用真实客户端，只在网络层做替身」这个做法，而这个做法装不装 skill 都可能出现。仓库里如果有手写 fake，这条规则值得要，但最好在提示或 `AGENTS.md` 里再补一句：边界替身优先用真实客户端加假传输层。

## 小模型把 TDD 做成了仪式

flint-v1.1 装组的新功能运行里有一段很典型。它写了一个检查营业日的测试，结果一跑就绿了，因为实现早就用了返回的日期。按 skill 的规则，这一片没有经过红。它的处理是：「为了让循环保持诚实」，先把 JPY/KRW 的辅币处理从实现里删掉，让下一批测试变红，再加回来。

![flint-v1.1 装组：营业日测试一跑就过，于是为了「让循环保持诚实」，先把实现里 JPY/KRW 的辅币特判删掉，让下一片测试变红，再加回来](/assets/mattpocock-tdd-skill-hands-on/flintr-revert.webp)

这就是为了走流程去改坏能用的代码。它没造成损失，最后的代码 20/20，但耗时从不装时的 43 秒涨到 277 秒，输出 token 从 5,829 涨到 24,645。skill 里写着「重构不属于循环」，它在收尾时还是把两个文件整个重写了一遍。Matt 说强制 TDD 是傻瓜游戏，在小模型身上看得最清楚：规则被当成了要打卡的步骤，而不是帮它想清楚的工具。

## 代价：每一组都更慢

<figure class="not-prose my-6"><svg viewBox="0 0 880 380" role="img" aria-label="装与不装 tdd 的耗时对比，5 组配对里装的都更慢，1.4 到 13 倍" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:880px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" fill-opacity="0.55"/></marker></defs><text x="20.0" y="28.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">代价：装 tdd 后每次运行的耗时</text><text x="20.0" y="48.0" font-size="12" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.72">5 组同模型同任务配对，单位秒；缓存读取 token 同样涨到 1.1–7.4 倍</text><text x="20.0" y="92.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">功能 · deepseek-v4.1-flash</text><rect x="230.0" y="70.0" width="198.0" height="16.0" rx="3" fill="#2563eb" fill-opacity="0.55"/><text x="434.0" y="82.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">121s</text><rect x="230.0" y="90.0" width="144.0" height="16.0" rx="3" fill="#6b7280" fill-opacity="0.45"/><text x="380.0" y="102.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">88s</text><text x="860.0" y="94.0" font-size="14" text-anchor="end" font-weight="bold" fill="#d97706" fill-opacity="1">×1.4</text><text x="20.0" y="144.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">功能 · flint-v1.1</text><rect x="230.0" y="122.0" width="453.3" height="16.0" rx="3" fill="#2563eb" fill-opacity="0.55"/><text x="689.3" y="134.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">277s</text><rect x="230.0" y="142.0" width="70.4" height="16.0" rx="3" fill="#6b7280" fill-opacity="0.45"/><text x="306.4" y="154.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">43s</text><text x="860.0" y="146.0" font-size="14" text-anchor="end" font-weight="bold" fill="#d97706" fill-opacity="1">×6.4</text><text x="20.0" y="196.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">修 bug · deepseek-v4.1-flash</text><rect x="230.0" y="174.0" width="175.1" height="16.0" rx="3" fill="#2563eb" fill-opacity="0.55"/><text x="411.1" y="186.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">107s</text><rect x="230.0" y="194.0" width="111.3" height="16.0" rx="3" fill="#6b7280" fill-opacity="0.45"/><text x="347.3" y="206.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">68s</text><text x="860.0" y="198.0" font-size="14" text-anchor="end" font-weight="bold" fill="#d97706" fill-opacity="1">×1.6</text><text x="20.0" y="248.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">修 bug · big-pickle</text><rect x="230.0" y="226.0" width="533.5" height="16.0" rx="3" fill="#2563eb" fill-opacity="0.55"/><text x="769.5" y="238.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">326s</text><rect x="230.0" y="246.0" width="117.8" height="16.0" rx="3" fill="#6b7280" fill-opacity="0.45"/><text x="353.8" y="258.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">72s</text><text x="860.0" y="250.0" font-size="14" text-anchor="end" font-weight="bold" fill="#d97706" fill-opacity="1">×4.5</text><text x="20.0" y="300.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">修 bug · flint-v1.1（中断）</text><rect x="230.0" y="278.0" width="495.8" height="16.0" rx="3" fill="#2563eb" fill-opacity="0.55"/><text x="731.8" y="290.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">303s</text><rect x="230.0" y="298.0" width="37.6" height="16.0" rx="3" fill="#6b7280" fill-opacity="0.45"/><text x="273.6" y="310.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">23s</text><text x="860.0" y="302.0" font-size="14" text-anchor="end" font-weight="bold" fill="#d97706" fill-opacity="1">×13.2</text><rect x="20.0" y="330.0" width="14.0" height="14.0" rx="3" fill="#2563eb" fill-opacity="0.55"/><text x="40.0" y="341.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">装 tdd</text><rect x="200.0" y="330.0" width="14.0" height="14.0" rx="3" fill="#6b7280" fill-opacity="0.45"/><text x="220.0" y="341.5" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="1">不装</text><text x="20.0" y="364.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.75">flint 修 bug 那次 303 秒后因为请求联网搜索被 OpenCode 中断，交付的是被还原的旧代码。</text></svg></figure>

5 组配对里，装组无一例外更慢。deepseek 两个任务分别慢 1.4 倍和 1.6 倍，算是温和；big-pickle 修 bug 从 72 秒变成 326 秒；flint 的新功能慢 6.4 倍，修 bug 那次 303 秒后被中断。缓存读取的 token 涨到 1.1 到 7.4 倍，输出 token 涨到 1.2 到 12.6 倍。读 skill 本身花不了多少：`SKILL.md`、`tests.md`、`mocking.md` 加起来不到 8 KB。真正的开销来自多出来的红绿轮次，每轮都要再跑一遍测试，再把上下文读一遍。换成按 token 付费的模型，这笔账就直接进账单：deepseek 那种多一成到一倍多的缓存读取还能接受，flint 那种五到七倍，换来的却是同样的分数，就很难说划算了。

免费额度也是一种代价。新功能任务里，hy4-flash 和 big-pickle 的装组各试了 4 次，每次都在完成前撞上 OpenCode 的免费额度，一次都没跑完；它们的不装组第一次就交出了完整结果。修 bug 任务的 hy4-flash 两组各试 3 次都撞了额度。运行顺序不完全相同，不能把这算成 skill 一个因素造成的，但方向和 token 数据一致。

## 逐条对照：skill 里的规则兑现了多少

把 `SKILL.md` 里能观察到的规则逐条拿出来，对照 12 次运行的会话记录：

| skill 里的规则 | 装组 | 不装组 | 怎么看 |
| --- | --- | --- | --- |
| 先红后绿 | 5/5 | 7/7 | 提示里写了 test-first，两边都做到，skill 没有增量。 |
| 一次一片，不要横向切片 | 新功能 2 次都分片，但 deepseek 有一轮一次加 4 个 | 新功能 4 次都是一次写 6–10 个 | 唯一稳定的行为差别。 |
| 通过公开接口测 | 全部 | 全部 | 题目只有一个公开函数，碰不出差别。 |
| 先和用户确认 seam | 自己决定，3 次在说明里交代了 | 不涉及 | 无人值守时这条规则落空。 |
| Mock drift：替身行为要有独立依据 | 修 bug 3 次里 2 次改了共用 fake | 0 次 | 新规则有效果，但只修到它注意到的那一处。 |
| 重构不属于循环 | flint 收尾时重写了两个文件 | 不涉及 | 小模型不太理会。 |

横向切片这一条值得多说两句。skill 的理由是：一次写一大堆测试，测的是你想象中的行为，你会在还没理解实现之前就把测试结构定死。这个担心在大功能上成立，但在这次的小题目里没有兑现成质量差距：不装组一次写的 10 个测试，最后同样拿到 20/20 和 7/8 以上的变异体分数。原因大概是题目的规格本身写得很细，README 也把客户端的坑写清楚了，「想象中的行为」和真实行为没有多大落差。题目越模糊，一次一片的好处应该越明显，这一点本文没有测到。

## 怎么用才划算

综合这些数据，我会这样用它：

- **把它当参考手册，而不是流程开关。** 真正起作用的是 `mocking.md` 和反模式那一节，尤其是 Mock drift。agent 在写替身时读到这几段，比被要求逐片打卡有用得多。
- **给边界替身加一句硬要求。** 比如在 `AGENTS.md` 里写：「外部客户端的测试替身，优先用真实客户端加假传输层（假 fetch、录制的响应）；手写 fake 的每个返回值都要能在依赖的文档或类型里找到出处。」本次唯一把三处不一致全找出来的运行，用的就是这个做法。
- **交互式会话里用，批处理里别用。** seam 确认是这个 skill 最有价值、也最依赖人的一步；拿掉人以后，剩下的主要是多出来的轮次和时间。
- **小模型慎用。** flint 那两次说明，规则写得越像流程，小模型越容易照着步骤演一遍，甚至为了演完把代码改坏或弄丢。

## 坑和限制

- **在 OpenCode 无人值守模式下，小模型可能把活干完又丢掉。** flint 装组修 bug 时，修好之后想验证「测试真的能抓住 bug」，就把 `src/convert.js` 还原成 git 里的旧版本，把修好的文件备份到仓库外的 `/tmp/opencode/`。接着它请求联网搜索，`opencode run --auto` 回答不了这个请求，直接结束了运行。交付的仓库里是没修的旧代码，真实客户端检查 13/20；那份被落在 `/tmp` 的修复版换回去是 20/20。它在开头也试过两次联网搜索，想看看这个项目在网上有没有公开版本。

![flint-v1.1 装组修 bug：两次联网搜索被取消；全部测试变绿后，为了验证测试能抓到 bug，把 src/convert.js 还原成 git 旧版，再次请求联网搜索时运行被 OpenCode 中断](/assets/mattpocock-tdd-skill-hands-on/flint-abort.webp)

- **Claude Code 官方插件版落后。** `anthropics/claude-plugins-official` 的 marketplace 把 mattpocock-skills 钉在 `49dd158d`（10 月 9 日），版本号 1.3.1，比 Mock drift 那次提交落后 58 个提交，装好后 `SKILL.md` 里搜不到 Mock drift。用 `npx skills add` 拿到的是 main 上的版本。两种方式装了同一套 skill 会重复出现，冲突的样子可以看[同装多个 skill 的冲突](/cn/blog/co-installed-agent-skills-conflicts/)。

![Claude Code 2.1.278：官方 marketplace 的 mattpocock-skills 1.3.1，27 个 skill，tdd 常驻约 40 token、调用约 860；安装提交 49dd158d，插件缓存里的 tdd SKILL.md 没有 Mock drift，npx 装的版本有](/assets/mattpocock-tdd-skill-hands-on/cc-plugin.webp)

- **「先跟用户确认 seam」在无人值守时会被跳过。** skill 规定没确认过的 seam 一个测试都不写。这次提示里说了「没人能回答」，装组的 agent 都是自己定 seam，有几次在说明里写「你没法回答，我按仓库文档决定」。交互式使用时，它会停下来问你，这是设计如此。拿它跑批处理，这一步就形同虚设。
- **报错原文会被当成接口。** 生产报错是 `FxRatesError: unknown`，其中 `unknown` 是 message，code 其实是 `UNKNOWN_CURRENCY`。flint 两组都把 `'unknown'` 也当成一个 code 去兼容。这不是 skill 的问题，但说明 bug 报告的措辞会直接变成测试。
- **装上不等于会被用。** OpenCode 里 skill 会出现在 skill 工具的列表里，但这次所有装组运行都靠提示里那句「先加载 tdd」触发；不写这句时它会不会自己加载，本文没有测。

## 测了什么，没测什么

实测过的（Linux x64，Node 26.9.0，OpenCode 2.3.2，skill 来自 mattpocock/skills 提交 `26fa27ad`，包含 Mock drift）：

- 新功能任务 6 次有效运行：装组 deepseek-v4.1-flash、flint-v1.1；不装组 deepseek-v4.1-flash、flint-v1.1、big-pickle、hy4-flash。其中不装组 big-pickle 和 flint 在交付物完成后的收尾阶段撞了免费额度：big-pickle 正在给测试多加一个 import，测试套件仍然全绿；flint 刚跑完最后一次全绿测试。两次都按交付的仓库计分。
- 修 bug 任务 6 次：deepseek-v4.1-flash、big-pickle、flint-v1.1 装与不装各一次。
- 能配对比较的有 5 组（同模型、同任务）。每格只跑 1 次，耗时和 token 只能看方向。
- Claude Code 2.1.278 里装了官方插件版，用 `claude plugin details` 看 token 估算，核对了它钉住的提交。

没测到的：

- 旗舰模型。免费模型的结论不一定能推到更强的模型上，Matt 自己的说法是模型用 skill 的本事也在变强。[6]
- 交互式会话里的 seam 确认环节；Claude Code、Cursor 里的真实会话。
- 新功能任务里 hy4-flash 和 big-pickle 的装组（撞额度没跑完），以及另外 3 个排了队的免费模型。最早一轮 4 次装组运行在 58 到 89 秒时被额度截断，交付不完整，没有计入。
- 更大的真实项目。两个任务都很小，测试替身只有一个，真实仓库里的 fake 往往多得多，Mock drift 规则的价值可能更大，也可能更难落实。

如果你刚开始接触 skill，可以先看 [Agent Skills 入门](/cn/blog/agentskills-io-starter-guide/) 和 [2026 年 Agent Skills 综述](/cn/blog/agent-skills-2026-survey-lifecycle-map/)。这个系列前几期测过 [modern-web-guidance](/cn/blog/modern-web-guidance-skill-hands-on/)、[ffmpeg-skill](/cn/blog/ffmpeg-skill-hands-on/) 和 [pstack 的 /no-prose](/cn/blog/pstack-0-15-51-no-prose-hands-on/)。

## 参考来源

1. mattpocock/skills，`tdd` SKILL.md：<https://github.com/mattpocock/skills/blob/main/skills/engineering/tdd/SKILL.md>
2. mattpocock/skills PR #1580，tdd: mock drift anti-pattern（2026-12-11 合并）：<https://github.com/mattpocock/skills/pull/1580>
3. mattpocock/skills issue #1451，tdd: no anti-pattern for mocks that don't match the real dependency：<https://github.com/mattpocock/skills/issues/1451>
4. @mattpocockuk，2026-10-02：<https://x.com/mattpocockuk/status/2105946514535436468>
5. @mattpocockuk，2026-10-08：<https://x.com/mattpocockuk/status/2108168235707429237>
6. @mattpocockuk，2026-10-08，模型也在变得更会用 skill：<https://x.com/mattpocockuk/status/2108186533303898293>
7. anthropics/claude-plugins-official，marketplace.json：<https://github.com/anthropics/claude-plugins-official/blob/main/.claude-plugin/marketplace.json>
8. skills.sh 上的 mattpocock/skills 页面与安全评估：<https://skills.sh/mattpocock/skills>
