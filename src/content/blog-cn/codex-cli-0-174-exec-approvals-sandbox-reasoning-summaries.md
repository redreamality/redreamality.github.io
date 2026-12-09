---
title: "Codex CLI 0.174 实测：exec 不再把审批改成 never，只读会话 resume 不再变可写，Linux 沙箱补上软链接别名"
description: "OpenAI Codex CLI 0.174.0（2026-12-04）改了无人值守时的审批：codex exec 照配置走 on-request，resume 沿用会话保存的策略和 reviewer；只读会话连续冷启动 resume 不再退回可写；Linux 沙箱在可写授权是指向祖先目录的软链接时也保住 deny 和只读；TUI 对 OpenAI 模型默认请求 Auto 推理摘要。本文在 0.172.0、0.173.0、0.174.0 上实测了 exec 审批、resume 继承、只读 resume、bwrap 挂载和请求体字段，并对照 Claude Code、Gemini CLI、OpenCode、pi 的无人值守审批做法。"
author: Remy
pubDate: 2026-12-06T09:30:00+08:00
lang: zh
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - security
  - developer-tools
series: agent-harness
---

**结论先说：** Codex CLI 0.174.0（2026-12-04 发布，北京时间）里最该注意的是三处权限行为。[1] 第一，`codex exec` 不再偷偷把审批策略改成 `never`。config 里没写或写了 `on-request` 时，0.172 会在 exec 里强制 `never`，0.174 照配置走 `on-request`，在 stderr 打一段 WARNING，模型申请提权时当场拒绝。`exec resume` 也改成沿用会话里保存的策略和 reviewer。第二，只读会话连续冷启动 resume 后不会再变成可写，这个洞在 0.172 和 0.173 上我都复现出来了。第三，Linux 沙箱在可写授权是一个指向祖先目录的软链接时，deny 和只读挂载不再被覆盖。另外 TUI 对 OpenAI 模型的新会话默认请求 `summary: "auto"` 的推理摘要，`/config` 里能改成 Concise、Detailed 或 None。

要不要升：用 `codex exec` 跑脚本、CI，或者给 agent 配了只读和 deny 规则的，建议升，但升之前先看下面第一行。

| 你现在的情况 | 该做什么 |
| --- | --- |
| 想升级 | `npm i -g @openai/codex@0.174.0`，`codex --version` 应显示 `codex-cli 0.174.0` |
| CI 或脚本里跑 `codex exec`，config 没写 `approval_policy` | 想保持 0.172 的效果，就在 config 或命令行写 `approval_policy = "never"`。要让提权有人审，改成 `approvals_reviewer = "auto_review"` |
| 用 `codex exec resume` 接着跑长任务 | 第一次运行时的策略和 reviewer 会跟着会话走。要换就在 resume 时加 `-c approval_policy=…`，新值会存回会话 |
| 用 `-s read-only` 跑只读任务，默认权限是自定义 `[permissions.*]` profile | 升级。0.172 和 0.173 在第二次冷启动 resume 后变成可写，命令真的能写进项目 |
| Linux 上把软链接路径写进可写授权 | 升级。别名指向祖先目录、路径又排在其他授权后面时，0.172 和 0.173 的 deny 和只读会失效 |
| TUI 里用 OpenAI 模型，不想要推理摘要 | `/config` → **Sessions** → **Reasoning summary** 选 **None**，或在 config 写 `model_reasoning_summary = "none"`。只对新会话生效 |
| 自己接 Responses 兼容网关 | 0.174 多发两个请求头 `x-codex-exclude` 和 `x-codex-exclude-stream-fields`，网关不认可以忽略 |
| 想试 `codex --cloud` | 必须用 ChatGPT 账号登录。只配了 API key 时它直接报错退出 |

<figure class="not-prose my-6"><svg viewBox="0 0 780 286" role="img" aria-label="codex exec 用哪个审批策略（0.172.0 与 0.174.0 实测）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:780px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">codex exec 用哪个审批策略（0.172.0 与 0.174.0 实测）</text><rect x="10.0" y="40.0" width="760.0" height="24.0" rx="3" fill="#3b82f6" fill-opacity="0.16"/><text x="18.0" y="56.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">场景</text><text x="268.0" y="56.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.172.0</text><text x="518.0" y="56.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.174.0</text><rect x="10.0" y="66.0" width="760.0" height="38.0" rx="2" fill="#3b82f6" fill-opacity="0.06"/><text x="18.0" y="81.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">新会话，config 没写或写 on-request，审</text><text x="18.0" y="95.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">批人是你</text><rect x="262.0" y="68.0" width="246.0" height="34.0" rx="3" fill="#f59e0b" fill-opacity="0.14"/><text x="268.0" y="81.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">强制 never：模型被告知不能申请提权</text><rect x="512.0" y="68.0" width="256.0" height="34.0" rx="3" fill="#10b981" fill-opacity="0.14"/><text x="518.0" y="81.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">on-request，stderr 打 WARNING；提权请求当</text><text x="518.0" y="95.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">场被拒</text><rect x="10.0" y="106.0" width="760.0" height="38.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="121.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">on-request + approvals_reviewer =</text><text x="18.0" y="135.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">auto_review</text><text x="268.0" y="121.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">on-request，交给 reviewer 子 agent</text><text x="518.0" y="121.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">同左</text><rect x="10.0" y="146.0" width="760.0" height="24.0" rx="2" fill="#3b82f6" fill-opacity="0.06"/><text x="18.0" y="161.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">命令行 -c approval_policy=…</text><text x="268.0" y="161.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">用命令行的值</text><text x="518.0" y="161.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">用命令行的值，并存进会话</text><rect x="10.0" y="172.0" width="760.0" height="38.0" rx="2" fill="#64748b" fill-opacity="0.06"/><text x="18.0" y="187.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">exec resume，不带覆盖</text><rect x="262.0" y="174.0" width="246.0" height="34.0" rx="3" fill="#f59e0b" fill-opacity="0.14"/><text x="268.0" y="187.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">不沿用会话里存的策略（实测跟着 config </text><text x="268.0" y="201.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">变成 never）</text><rect x="512.0" y="174.0" width="256.0" height="34.0" rx="3" fill="#10b981" fill-opacity="0.14"/><text x="518.0" y="187.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">沿用会话保存的策略和 reviewer</text><rect x="10.0" y="212.0" width="760.0" height="24.0" rx="2" fill="#3b82f6" fill-opacity="0.06"/><text x="18.0" y="227.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">exec resume -c approval_policy=never</text><text x="268.0" y="227.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">never</text><text x="518.0" y="227.0" font-size="10.4" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">never，之后的 resume 继续 never</text><text x="10.0" y="256.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">两版里提权都没有真的执行。区别在模型拿到的规则：0.174 的系统提示多了一段 约 3.6 KB 的「Escalation Requests」，模型会先申请再被</text><text x="10.0" y="271.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">拒。</text></svg></figure>

## 0.173 和 0.174 改了什么

0.173.0 在 2026-12-02 发布，0.174.0 隔了两天发布，上一期台账记的正式版是 0.172.0，所以下面把两个版本合起来看。[1][2] 和 harness 行为有关的是这些：

- **exec 审批（#63515）。** 新会话用配置里的审批设置，resume 和 fork 分别继承原会话的审批策略和 reviewer。需要人审时 exec 先在 stderr 警告，再把交互式审批请求直接拒掉。
- **只读会话 resume（#64829）。** 连续多次冷启动 resume 后仍保持只读。
- **软链接别名（#64415、#64416）。** Linux 和 Windows 沙箱在同一目录能通过软链接或 junction 到达时，也执行文件系统限制。
- **推理摘要（#62903、#62904、#62905）。** TUI 对 OpenAI provider 默认发 `auto`，`/config` 的 Sessions 页新增选择器。concurrent reasoning summaries 标记为稳定并默认打开。
- **请求头（#62863、#63461）。** 请求 Responses API 不再回显工具目录，流式事件里不再提前发送推理密文。
- **Cloud 与 TUI。** 新增 `codex --cloud` 和 `codex resume --cloud`，`--env <ENV_ID>` 选环境。Agent Command Center 把本地和 Cloud 任务放在一起。`/status` 改成带标签页的报告，能看到当前会话确认过的权限。
- **其他。** 远程插件安装前校验签名和摘要（#63487、#63489）；自定义 HTTPS 网关可以用 `/models` 填模型列表（#63807）；子 agent 可以单独打开异步消息（#63069）；0.173 默认共享 MCP 连接，`PreToolUse` hook 支持 `onFailure: block`。

![三个版本各装在独立目录；0.174 的 resume --help 多了 --cloud 和 --env，只有 API key 时 codex --cloud 报错退出](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/install-versions-cloud.webp)

## codex exec 现在照配置审批

先说 0.172 是怎么做的。`codex exec` 是非交互的，没人能点「批准」，于是它在审批人是你本人时把策略强行改成 `never`。PR #63515 的说法是 exec 「could force the approval policy to `never`」，覆盖掉新会话的配置和 resume 时保存的策略。[3] 我在一份没写 `approval_policy` 的 config 下分别跑三个版本，0.172 和 0.173 的启动横幅都是 `approval: never`，0.174 是 `approval: on-request`。config 里明确写 `approval_policy = "on-request"` 也一样，0.172 仍然显示 `never`。只有两种情况 0.172 会照你的意思走：命令行 `-c approval_policy=…`，或者 `approvals_reviewer = "auto_review"`。

0.172 这样做有它的道理：非交互模式下真弹出一个审批，没人去点，任务就卡住了，改成 `never` 至少能跑完。问题在于这个改动是悄悄发生的。config 写的是 `on-request`，横幅显示 `never`，日志里看不出为什么，排查的人很容易以为是自己的配置没生效。0.174 的选择是尊重配置，把「这里没人能批」的后果明着告诉你：WARNING 写在 stderr，被拒的请求写进会话记录。我更喜欢后者，规则和行为一致，出了问题至少看得见。

这个差别会改变模型看到的规则。0.172 发给模型的权限说明里有一句「Approval policy is currently never. Do not provide the `sandbox_permissions` for any reason, commands will be rejected.」，整段只有 499 字节。0.174 换成一整节「Escalation Requests」，教模型怎么带 `sandbox_permissions` 和 `prefix_rule` 申请到沙箱外执行，这一段有 4,132 字节。同一个 prompt 的第一个请求体从 38,979 字节涨到 42,612 字节，多出来的 3,633 字节全在这里。

所以升级后，同一个 CI 任务的走法会变。0.172 下模型知道自己不能提权，只能在沙箱里想办法。0.174 下模型被告知可以申请，它真的申请时，exec 没有人能批，请求被当场拒掉，这一轮工具调用就白跑了。下图是让模型申请在工作区外 `touch` 一个文件的结果，两个版本都没有执行，但拒绝发生在不同的地方：0.172 在策略层直接回绝，0.174 是审批请求失败。

![config 没写 approval_policy 时：0.172 显示 approval: never，提权请求被策略拒绝；0.174 显示 on-request，先打 WARNING，再以 approval request failed 拒绝](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/exec-approval-default.webp)

0.174 的 WARNING 本身写得很清楚，给了三条路：在 TUI 里跑这一轮、resume 时把 reviewer 换成 `auto_review`、或者把策略设成 `never`。[4] 我也试了 `approvals_reviewer = "auto_review"`。两个版本都把提权请求交给一个审查子 agent，它用 `low` effort、只读沙箱、3 个工具连续发了 4 个请求。测试用的模型端没有返回合法 JSON，于是 exec 报「Automatic approval review failed: guardian assessment was not valid JSON」，命令没有执行。审查失败按拒绝处理，这个方向是对的。

我的建议是 CI 里明确写出 `approval_policy`，不要依赖默认值。只想要沙箱内的自动执行，就写 `never`。需要偶尔提权又不想人盯着，就配 `auto_review`，并接受每次提权多出几次模型请求的成本。harness 的默认值怎样变成账单，可以参考站内 [Control the Harness, Control the Cost](/cn/blog/control-the-harness-control-the-cost/) 那篇。

## resume 沿用会话保存的策略

第二个变化在 `codex exec resume`。我把 config 写成 `approval_policy = "never"`，第一次运行用命令行指定 `on-request` 加 `auto_review`，然后不带任何覆盖连续 resume。0.172 在第一次 resume 时就变回 `never`，会话里保存的设置没有被沿用。0.174 第一次 resume 仍是 `on-request`。之后我在 resume 时显式加 `-c approval_policy='"never"'`，0.174 把这个值存回会话，下一次不带覆盖的 resume 继续是 `never`。

![config 写 never、首次运行用命令行设 on-request：0.172 resume 后变回 never，0.174 沿用 on-request，直到 resume 时显式改成 never](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/exec-resume-inherit.webp)

这和 TUI 那边同一批改动是一个思路。0.174 里 `resume --approve-for-me` 只作用于第一次打开的会话（#63589），`/new` 和之后的 resume 回到正常的启动配置。会话的权限从此跟着会话走，不跟着你当前目录下的 config 走。好处是一个任务从头到尾规则一致。代价是你改了 config 以后，旧会话不会跟着改，要改就得在 resume 时显式覆盖。

0.173 的一条修复（#62585、#62614）说的是另一种情况：已经在运行的会话，在你重新加载配置、登录或登出时，会拿到新的审批要求和 Guardian 策略。[2] 这里的 Guardian 就是上面那个审查子 agent。合起来理解就是：冷启动的 resume 沿用会话里存的设置，正在跑的会话在配置重载时跟上管理员下发的新规则。两条规则管的是两件不同的事，别混在一起。

## 只读会话连续 resume 不再变可写

这是我觉得最该升级的一条。PR #64829 描述的情况是：冷启动 resume 时，Codex 会把只读 profile 连同根据当前配置算出的具体读路径一起存进会话。下一次冷启动 resume，这份带具体路径的 profile 不再满足「可以直接复用」的条件，会话于是退回默认的可写 profile。[5]

我用 `default_permissions = "dev"`（`[permissions.dev]` 继承 `:workspace`，另加一条 deny）做默认，先 `codex exec -s read-only` 开一个会话，再连续 `exec resume --last` 三次，每轮都让模型 `touch` 一个新文件。0.172 前两轮是 `sandbox: read-only`，`touch` 返回 1。第三轮横幅变成 `workspace-write`，`touch` 成功，项目目录里多了 `ro-172-2.txt` 和 `ro-172-3.txt`。0.173 结果一样。0.174 四轮都是只读，一个文件都没写出来。

<figure class="not-prose my-6"><svg viewBox="0 0 760 240" role="img" aria-label="只读会话连续冷启动 resume（default_permissions 指向自定义可写 profile）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">只读会话连续冷启动 resume（default_permissions 指向自定义可写 profile）</text><text x="170.0" y="56.0" font-size="11" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">exec -s read-only</text><text x="330.0" y="56.0" font-size="11" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">resume ①</text><line x1="238.0" y1="84.0" x2="256.0" y2="84.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/><path d="M256.0,84.0 L250.6,86.6 L250.6,81.4 z" fill="currentColor" fill-opacity="0.4"/><text x="490.0" y="56.0" font-size="11" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">resume ②</text><line x1="398.0" y1="84.0" x2="416.0" y2="84.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/><path d="M416.0,84.0 L410.6,86.6 L410.6,81.4 z" fill="currentColor" fill-opacity="0.4"/><text x="650.0" y="56.0" font-size="11" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">resume ③</text><line x1="558.0" y1="84.0" x2="576.0" y2="84.0" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/><path d="M576.0,84.0 L570.6,86.6 L570.6,81.4 z" fill="currentColor" fill-opacity="0.4"/><text x="10.0" y="90.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.172.0</text><rect x="96.0" y="68.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="164.0" y="89.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">只读</text><rect x="256.0" y="68.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="324.0" y="89.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">只读</text><rect x="416.0" y="68.0" width="142.0" height="32.0" rx="5" fill="#ef4444" fill-opacity="0.18" stroke="#ef4444" stroke-opacity="0.55"/><text x="484.0" y="89.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">可写 ✗</text><rect x="576.0" y="68.0" width="142.0" height="32.0" rx="5" fill="#ef4444" fill-opacity="0.18" stroke="#ef4444" stroke-opacity="0.55"/><text x="644.0" y="89.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">可写 ✗</text><text x="10.0" y="134.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.174.0</text><rect x="96.0" y="112.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="164.0" y="133.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">只读</text><rect x="256.0" y="112.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="324.0" y="133.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">只读</text><rect x="416.0" y="112.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="484.0" y="133.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">只读</text><rect x="576.0" y="112.0" width="142.0" height="32.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="644.0" y="133.0" font-size="11.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">只读</text><text x="10.0" y="168.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• resume ① 把只读 profile 连同从当前配置算出的具体读路径一起存进会话。</text><text x="10.0" y="186.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 0.172 在 resume ② 判断这份带具体路径的 profile 不能直接复用，退回默认的可写 profile：touch 成功，文件真的写进了项目。</text><text x="10.0" y="204.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 0.174 遇到同样的情况，按当前配置重建读权限，写入保持关闭，网络保持受限，保存的和当前配置里的 deny 都保留。</text><text x="10.0" y="222.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.85">• 只用 sandbox_mode = &quot;workspace-write&quot; 做默认时，0.172 四轮都保持只读，没有复现。</text></svg></figure>

![四轮 exec 的横幅和 touch 结果：0.172 从第三轮起变成 workspace-write 并写出两个文件，0.174 四轮都是 read-only](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/read-only-repeated-resume.webp)

有个细节值得注意。0.172 变成可写之后，历史里那段权限说明仍然写着 `sandbox_mode` is `read-only`，而当轮环境上下文里的 `permission_profile` 已经列出了项目目录的写权限。模型读到的是两份互相矛盾的说法，实际执行按后者。

想知道自己的会话有没有中招，有两个简单的办法。`codex exec resume` 每次启动都会打印 `sandbox:` 一行，脚本里把它和你期望的值比一下就行。TUI 里打开 `/status`，看 Configuration 页的 **Permissions**。如果你的 config 里有 `default_permissions` 指向自定义 profile，又经常对只读会话做 resume，建议升级后把这类会话重新开一遍，不要指望旧会话里存的 profile 自己变好。

触发条件也要说清楚。默认只用 `sandbox_mode = "workspace-write"` 时，0.172 四轮都保持只读，我没能复现。只有默认权限是自定义 permissions profile 时才出问题。0.174 的修法是遇到不能直接复用的只读 profile，按当前配置重建读权限，写入保持关闭、网络保持受限，原会话和当前配置里的 deny 都保留。

## Linux 沙箱和软链接别名

Codex 在 Linux 上用 bwrap（bubblewrap，一个用 mount namespace 搭沙箱的工具）把每条授权变成一次挂载：可写目录 bind 成可写，只读目录挂成只读，deny 的路径用空挂载盖住。挂载有先后，后挂的会盖住先挂的。0.172 按授权里写出来的路径排序，软链接一多，就可能先挂子目录，再挂它的祖先。祖先那次可写 bind 会把子目录上已经挂好的只读和 deny 一起盖掉。[6]

按路径排序本来是个合理的办法。不带软链接时，父目录的路径一定是子目录路径的前缀，字母序天然把父目录排在前面。软链接打破了这个前提：`…/aliases/outer` 的真实目标是 `w5`，是 `inner` 所指的 `w5/data` 的祖先，可它的路径字符串 `w5/nested/…` 排在 `w5/inner` 后面。0.174 先把每条可写授权解析到真实挂载点，按真实路径分组，每个目标只挂一次，父在前子在后。写在别名下的 deny 也映射到真实路径，并且放在只读挂载之后再挂。每个可写 bind 下面的只读挂载会重新补一遍，同时保留更深一层目录上明确给出的写权限。

`codex sandbox -P <profile> -C <dir> -- <cmd>` 能在沙箱里直接跑一条命令，不需要模型。我照 PR 回归测试的布局搭了一个 profile。`outer` 是指向祖先目录 `w5` 的软链接，`inner` 是指向 `w5/data` 的软链接，两条都可写；`data/private` 按真实路径 deny，`inner/nested/readonly` 只读（`$W` 代表测试目录）：

```toml
[permissions.alias.filesystem]
"/" = "read"
"$W/sbx/w5/nested/deep/aliases/outer" = "write"   # -> $W/sbx/w5
"$W/sbx/w5/inner" = "write"                       # -> $W/sbx/w5/data
"$W/sbx/w5/data/private" = "deny"
"$W/sbx/w5/inner/nested/readonly" = "read"
```

然后在 `data` 里跑同一段探测脚本，依次试读 `private/secret` 和 `sibling`，往 `nested/readonly/keep` 追加，再新建 `sibling2`。

<figure class="not-prose my-6"><svg viewBox="0 0 760 334" role="img" aria-label="Linux 沙箱怎样挂载软链接别名（codex sandbox 实测，bwrap）" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:760px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="10.0" y="24.0" font-size="15" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Linux 沙箱怎样挂载软链接别名（codex sandbox 实测，bwrap）</text><text x="10.0" y="46.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">授权：outer（软链接 → 祖先目录 w5）可写；inner（软链接 → w5/data）可写；data/private 禁读；inner/nested/readonly 只读</text><rect x="10.0" y="78.0" width="362.0" height="196.0" rx="5" fill="#ef4444" fill-opacity="0.08" stroke="#ef4444" stroke-opacity="0.55"/><text x="20.0" y="98.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.172.0：按写出来的路径排序</text><rect x="20.0" y="114.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="28.0" y="130.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">① 可写挂载 …/w5/inner → data（字母序在前）</text><rect x="20.0" y="144.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="28.0" y="160.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">② 在 data 上挂 private 遮蔽、readonly 只读</text><rect x="20.0" y="174.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="28.0" y="190.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">③ 可写挂载 …/aliases/outer → w5（祖先，在后）</text><rect x="20.0" y="204.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="28.0" y="220.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">④ ③ 把整棵 w5 重新挂成可写，盖住了 ②</text><rect x="20.0" y="238.0" width="342.0" height="26.0" rx="4" fill="#ef4444" fill-opacity="0.22"/><text x="28.0" y="255.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">结果：private/secret 可读，readonly/keep 被追加写入</text><rect x="388.0" y="78.0" width="362.0" height="196.0" rx="5" fill="#10b981" fill-opacity="0.08" stroke="#10b981" stroke-opacity="0.55"/><text x="398.0" y="98.0" font-size="12.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">0.174.0：按解析后的真实目录分组</text><rect x="398.0" y="114.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="406.0" y="130.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">① 解析：outer → w5，inner → w5/data</text><rect x="398.0" y="144.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="406.0" y="160.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">② 先父后子：先挂 w5，再挂 w5/data</text><rect x="398.0" y="174.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="406.0" y="190.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">③ 可写挂载之后，再按真实路径补挂只读和遮蔽</text><rect x="398.0" y="204.0" width="342.0" height="24.0" rx="4" fill="#64748b" fill-opacity="0.1"/><text x="406.0" y="220.0" font-size="10.6" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.9">④ ② 的遮蔽和只读都还在</text><rect x="398.0" y="238.0" width="342.0" height="26.0" rx="4" fill="#10b981" fill-opacity="0.22"/><text x="406.0" y="255.0" font-size="10.8" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">结果：secret 读不到，keep 写不进，sibling2 照常可写</text><text x="10.0" y="300.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">触发条件：某个可写授权是指向祖先目录的软链接，它的路径又排在其他授权之后。普通 workspace-write 加 .git、或 deny 写在别名路</text><text x="10.0" y="315.0" font-size="10.2" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">径下，0.172 也正常。</text></svg></figure>

![同一个 profile：0.172 能读 private/secret、能往 readonly/keep 追加；0.174 两项都被拒，sibling2 照常可写](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/sandbox-symlink-alias.webp)

0.172 和 0.173 能读到 `private/secret`，还往 `readonly/keep` 里追加了一行 `changed`。0.174 两项都被拒，`sibling2` 照常能写。把 `outer` 换成指向 `/` 的软链接，结果相同。

这个洞的触发面比标题看起来窄。我另外试了三种更常见的写法：`:workspace` 加一个指向项目上级目录的可写软链接，看 `.git/config` 能不能写；同样的布局再按真实路径 deny 一个 `secrets` 目录；deny 和只读都写在别名路径下。这三种在 0.172 上都正常拦住了。所以不必恐慌，但如果你在 Linux 上习惯把 `~/work` 这类软链接写进可写授权，升级是对的。Windows 的 junction 修复（#64416）我没有测。

你也可以用同一个命令检查自己的 profile。把 config 里的 profile 名传给 `-P`，在项目目录里跑一条读 deny 文件、写只读文件的命令。下面假设你的 profile 禁读 `secrets/`，`.git` 保持只读：

```bash
codex sandbox -P <你的 profile> -C ~/work/project -- sh -c 'cat secrets/.env; echo x >> .git/config'
```

两条都应该失败。哪条成功了，说明这条规则在你的路径布局下没生效，不要等模型去替你发现。

## 推理摘要：TUI 默认 Auto

推理摘要是 Responses API 在推理过程中返回的一段文字概括，TUI 用它显示模型正在想什么。0.172 的 TUI 提交新一轮时不带这个设置，PR #62904 说这样 OpenAI 那边可能按 `concise` 处理，用户并没有选过。[7] 0.174 改成对 OpenAI provider 默认发 `auto`。按 OpenAI 的推理文档，`auto` 的意思是用这个模型支持的最详细的摘要器。[11] 对 TUI 用户来说，变化是不用再自己去 config 里找这个键，新会话默认就能看到模型在想什么，不想看再关。

我看了每次运行发出的第一个请求。TUI 加内置 `openai` provider 时，0.172 的 `reasoning` 只有 `{"effort": "medium"}`，0.174 是 `{"effort": "medium", "summary": "auto"}`，同时多了 `stream_options: {"reasoning_summary_delivery": "sequential_cutoff"}`，这就是默认打开的 concurrent reasoning summaries（#62903）。换成自定义 provider，两个版本的 TUI 都不发 `summary`。`codex exec` 默认也不发。在 config 写 `model_reasoning_summary = "detailed"` 后，两个版本的 exec 都发 `summary: "detailed"`，但只有 0.174 加内置 `openai` provider 时才带 `sequential_cutoff`。[8]

![各版本第一个 /responses 请求：只有 0.174 的 TUI 加 openai provider 带 summary auto 和 sequential_cutoff；自定义 provider 两版都不带；0.174 两种 provider 都发两个 exclude 头](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/request-reasoning-fields.webp)

选择器在 `/config` 的 **Sessions** 页，四个选项是 Auto、Concise、Detailed、None。选 None 后 config 里写入 `model_reasoning_summary = "none"`。当前会话下一轮仍然发 `auto`，`/new` 之后的请求里 `summary` 字段消失。选择器标题那句「for new chats」说的就是这个。

![0.174 TUI 的 /config → Sessions → Reasoning summary：Auto（默认）、Concise、Detailed、None](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/tui-config-reasoning-summary.webp)

同一页还有 **Collapse turn details**，默认打开，会把工具调用折成一行摘要。想在对话里看到完整的工具输出，把它关掉，config 里对应 `[tui] collapse_turn_details = false`。

![/config 的 Sessions 页：Reasoning summary 显示 Auto (default)，下面是 Collapse turn details](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/tui-config-sessions.webp)

## 请求头里多了两个 exclude

0.174 给每个 Responses 请求加了两个头，内置 provider 和自定义 provider 都发：

- `x-codex-exclude: tools,usage.attribution`。#62863 加的，请服务端不要在响应事件里把请求带的工具目录再回显一遍。工具目录这次请求是 9,208 字节，每一轮都回显一遍并不划算。
- `x-codex-exclude-stream-fields: delta.sequence_number,reasoning.added.encrypted_content`。#63461 加的，理由是回放推理只需要已完成条目里的密文，条目刚加入时那份可以不发。provider 配置里的值优先，设成空字符串就关掉。[9]

0.172 和 0.173 都不发这两个头。对自建网关来说，不认识这两个头的话照常返回即可。如果你的网关依赖响应里回显的 `tools` 做日志或计费，升级后要确认 OpenAI 那边还给不给。

## /status 和 Cloud

`/status` 现在是一个带 Overview、Configuration、Session 三个标签页的窗口。Configuration 页的 **Permissions** 一行显示当前会话确认过的权限，例如 `Workspace (Ask for approval)`。排查「这个会话到底是什么权限」时，比翻 config 可靠，因为上面两节已经说明，会话的权限可以和 config 不一致。

![0.174 /status 的 Configuration 标签：Model provider、Directory、Permissions: Workspace (Ask for approval)](/assets/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/tui-status-permissions.webp)

Cloud 相关的 `--cloud` 和 `--env` 已经出现在 `codex` 和 `codex resume` 的帮助里。只用 API key 时，`codex --cloud` 会打印「Error: Sign in with ChatGPT and reopen Codex to use Cloud.」，退出码 1。Cloud 环境本身是什么，站内 [Codex 上云之后](/cn/blog/openai-devday-codex-cloud-security-agents-api-2026/) 那篇讲过。

## 其他几家怎么处理无人值守时的审批

无人值守模式下「谁来批」是每个 harness 都要回答的问题。下面只列 `--help` 里能看到的选项（2026-12-06 核对的版本）：

| Harness | 无人值守时怎么处理需要审批的操作 |
| --- | --- |
| Codex CLI 0.174.0 | `codex exec` 照配置走。`on-request` 加人工 reviewer 时打 WARNING 并拒绝交互审批；`auto_review` 交给审查子 agent；`never` 不让模型申请 |
| Claude Code 2.1.337 | `claude -p` 配 `--permission-prompts host` 或 `none`。`none` 时凡是会弹审批的操作自动拒绝，其余由 `--permission-mode`（`acceptEdits`、`auto`、`bypassPermissions`、`manual`、`dontAsk`、`plan`）决定 |
| Gemini CLI 0.72.0 | `--approval-mode default`、`auto_edit`、`yolo`、`plan`，其中 `plan` 是只读；沙箱用 `-s` 单独打开 |
| OpenCode 2.4.5 | `opencode run --auto`，自动批准没有被明确 deny 的权限 |
| pi 1.8.0 | `--help` 里没有审批或沙箱选项 |

Codex 0.174 和 Claude Code 的 `--permission-prompts none` 在结果上最接近：会弹审批的操作一律拒绝，其他按策略走。区别在默认值。Claude Code 要你显式选 `none`，Codex 0.174 在审批人是你本人时自动这样处理，并用 WARNING 提醒你。各家的循环和权限层怎么分工，可以看 [Claude Code 的 agent harness 拆解](/cn/blog/inside-claude-code-agent-harness/)。沙箱能管住什么、管不住什么，站内 [沙箱不够](/cn/blog/sandboxing-not-enough-rogue-agents-authority/) 那篇有更长的讨论。

## 建议这样配

给 CI 用的 `codex exec`，我会把审批写死：

```toml
# ~/.codex/config.toml 或 -p 指定的 profile
approval_policy = "never"          # 只在沙箱内自动执行
# approvals_reviewer = "auto_review"  # 需要提权时改用审查子 agent
```

只读审查任务继续用 `-s read-only`，升到 0.174 后它在多次 resume 之间才真的稳定。改了 config 想让旧会话跟着改，在 resume 时显式写 `-c approval_policy=…`。Linux 上的可写授权尽量写真实路径，不写软链接。TUI 里不想要推理摘要，就在 `/config` 里选 None。

升级顺序上，我会先挑一个 CI 任务换成 0.174，看三样东西：启动横幅里的 `approval:` 和 `sandbox:` 两行是不是你想要的值；stderr 里有没有那段 WARNING；会话记录里有没有因为 `approval request failed` 被拒的工具调用。三样都对了再全量换。用自建网关的，再看一眼网关日志里新出现的两个 `x-codex-exclude` 头有没有被当成未知头拒掉。

本系列上一期写的是 [pi 1.7.0 的 OSC 7577 会话恢复](/cn/blog/pi-1-7-osc-7577-session-resume-telemetry/)，再往前是 [Claude Code 2.1.332 的 MCP skill 和 PreSkillShellCommand hook](/cn/blog/claude-code-2-1-332-mcp-skills-pre-skill-shell-hook/) 和 [OpenCode 2.4 的 automations](/cn/blog/opencode-2-4-automations-mcp-events/)。

## 测了什么，没测什么

实测过的（Linux x64，0.172.0、0.173.0、0.174.0 各装在独立目录，每次运行用全新的 `HOME` 和 `CODEX_HOME`；模型请求发往本机的 Responses 兼容服务，其余 HTTPS 由本机代理拒绝，不使用真实账号，不向外发请求）：[10]

- `codex exec` 的审批：config 不写、写 `on-request`、命令行覆盖、`auto_review` 四种情况下的横幅、WARNING、权限说明和提权结果。
- `exec resume` 对审批策略和 reviewer 的继承，以及 resume 时显式覆盖。
- 只读会话连续三次冷启动 resume，默认分别用 `sandbox_mode` 和自定义 permissions profile。
- `codex sandbox` 在 bwrap 下的五种软链接布局。
- TUI 与 exec、内置与自定义 provider 下的 `reasoning`、`stream_options` 和请求头；`/config` 的推理摘要选择器和它对新旧会话的影响；`/status` 标签页；`--cloud` 在未登录 ChatGPT 时的行为。
- 横向：Claude Code、Gemini CLI、OpenCode、pi 的 `--help`。

没测的：

- Cloud 会话、Agent Command Center、`/diff` 侧栏和断线恢复，这些都要 ChatGPT 登录。
- 真实 OpenAI 服务端对 `sequential_cutoff` 和两个 exclude 头的处理，以及推理摘要在 TUI 里的实际显示。
- HTTPS 网关的 `/models` 发现（只对 HTTPS base URL 生效）、远程插件签名校验、子 agent 异步消息。
- Windows 沙箱的 junction 修复，以及 `codex fork` 的继承。

最新进展见[Hermes Agent 1.0 实测：无人值守的轮次推不了 main，子 agent 不再限 250 步，Gemini 和 MCP 目录搬出核心](/cn/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/)。

## 参考来源

1. Codex rust-v0.174.0 release notes：<https://github.com/openai/codex/releases/tag/rust-v0.174.0>
2. Codex rust-v0.173.0 release notes：<https://github.com/openai/codex/releases/tag/rust-v0.173.0>
3. PR #63515 Honor configured and saved approvals in `codex exec`：<https://github.com/openai/codex/pull/63515>
4. Codex 文档，Non-interactive mode：<https://developers.openai.com/codex/noninteractive>；Configuration reference（`approval_policy`、`approvals_reviewer`、`default_permissions`、`permissions.<name>`）：<https://developers.openai.com/codex/config-reference>
5. PR #64829 Preserve read-only permissions across repeated thread resumes：<https://github.com/openai/codex/pull/64829>
6. PR #64415 Preserve Linux sandbox restrictions across writable symlink aliases：<https://github.com/openai/codex/pull/64415>
7. PR #62904 Use automatic reasoning summaries by default in the TUI：<https://github.com/openai/codex/pull/62904>；#62905 reasoning summary picker：<https://github.com/openai/codex/pull/62905>
8. PR #62903 Enable concurrent reasoning summaries by default：<https://github.com/openai/codex/pull/62903>。release notes 和 PR 都没有解释 `sequential_cutoff` 在服务端的具体含义。
9. PR #62863 Ask the Responses API to omit the echoed tool catalog：<https://github.com/openai/codex/pull/62863>；#63461 Request omission of preliminary reasoning ciphertext：<https://github.com/openai/codex/pull/63461>
10. 截图里形如 `RUN:<命令>`、`ESC` 的输入，是让测试模型端发起对应工具调用（`ESC` 表示申请 `require_escalated`）的指令。各家 CLI 的 `--help` 版本：Claude Code 2.1.337、Gemini CLI 0.72.0、OpenCode 2.4.5（`opencode run --help`）、pi 1.8.0。
11. OpenAI 文档，Reasoning models（Reasoning summaries 一节）：<https://platform.openai.com/docs/guides/reasoning>
