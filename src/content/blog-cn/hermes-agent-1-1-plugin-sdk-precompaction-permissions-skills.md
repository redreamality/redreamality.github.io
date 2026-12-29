---
title: "Hermes Agent v1.1.2 实测：Plugin SDK、后台预压缩、细粒度权限与 Skill 吊销机制"
description: "在 Debian 13 上从 git tag v1.1.2 真装真跑 Hermes Agent：实测 hermes_sdk 插件与 TestHost、后台预压缩把前台阻塞压到 4.4 ms、approvals.tools 细粒度拦截与 350 条 Skill 吊销清单。"
author: Remy
pubDate: 2026-12-29T09:00:00+08:00
lang: zh
tags:
  - ai-agents
  - open-source
  - security
  - memory
  - automation
series: personal-agent
---

**结论先说：** 如果你已经在常驻跑 Hermes Agent，或者此前因为「长对话压缩卡顿」「无人值守权限太粗」而犹豫要不要把它当主力个人助理，**v1.1.2 值得直接升级**。但如果你打算尝鲜官方宣传排第一的「导演级视频生成」，别急着冲——那是接付费订阅或 `FAL_KEY` 的重型能力，这次真正让常驻体验上台阶的，是四个扎实得多的底层改动：官方 Python 插件 SDK（`hermes_sdk` beta）、默认开启的后台预压缩、能写到具体收件人维度的 `approvals.tools` 硬策略，以及把 `skills.sh` / `ClawHub` 彻底下架并上线 350 条恶意库吊销清单。

升级前有三个坑必须先看一眼：

1. **别用 PyPI 安装**：PyPI 上的 `hermes-agent` 还停在 0.19.0。v1.1.2（commit `d8778557d325`）必须走 `git clone` + `uv sync --frozen`，而且 `pyproject.toml` 里把所有核心依赖都限定在 `python_version >= '3.14'` 且全量精确锁版本（`==X.Y.Z`），`uv` 会自动拉起 Python 3.14.10。顺带一提，`v1.1.2` tag 里的 `pyproject.toml` 版本号还写着 `1.0.6`，看 `hermes --version` 才准。
2. **默认行为悄悄变多了「主动消耗」**：v1.1.0 起，`display.prompt_suggestions` 默认打开（每轮多发一次模型请求生成下一句建议），`/goal` 默认预算放宽到 250 轮，插件自动更新 `plugins.auto_apply` 也默认开启。按量付费的 API 用户，升完第一件事是去 `config.yaml` 里把不需要的开关关掉或压低 `goals.max_turns`。
3. **环境变量与旧 Skill 来源会直接断**：终端工具默认不再透传 Hermes、插件和 MCP header 里的密钥（需要的变量得显式写进 `terminal.env_passthrough`）；脚本里如果还写着 `skills-sh/...` 或 `clawhub/...`，`hermes skills install` 会直接报错退出。

下表把我们在[第 1 期四强横评](/cn/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)里测过的 v0.23.5 基线、1.0.x 过渡期，和今天在 Debian 13 箱子上真装真跑的 v1.1.2 放在一起对照：

| 维度 | v0.23.5（#1 期基线） | v1.0.x（过渡期） | v1.1.2（本期实测） |
| --- | --- | --- | --- |
| GitHub 星数 / 发布时间 | 267,289 / 2026-11-28 | ~275k / 2026-12 上中旬 | 276,981 / 2026-12-28（打包 v1.1.0+1.1.1+1.1.2） |
| Python 与依赖锁 | 常规范围依赖 | 切向 Python 3.14 | 强制 Python 3.14.10，78 个包全量 `==` 精确锁，`.venv` 178 MB |
| 插件开发接口 | 旧式 `register(ctx)`，紧耦合内部模块 | 拆出 `hermes-official-plugins` | 新增 `hermes_sdk`（`0.1.0-beta`）+ `TestHost` 离线单测 + 每 profile 独立存储 |
| 上下文压缩 | 触及阈值时前台同步阻塞 | 重构 `agent/compaction/` | 默认开启 `compression.prepare_ahead`，命中时前台仅阻塞 **4.4 ms** |
| 权限控制 | 危险命令黑名单；`-z` 无人值守放行 | 增加网关审批队列 | 新增 `approvals.tools`（按工具/参数/收件人 `allow/ask/deny`）+ 故障闭锁 |
| Skill 供应链 | 支持 `skills.sh` 与 `ClawHub` | 引入 `skills_guard` 静态扫描 | 彻底移除 `skills.sh`/`ClawHub`；内置 350 条吊销清单，已装也拒载 |

这是「Personal Agent 开源项目」系列的第 5 期。前 4 期我们分别做了[四强首轮横评](/cn/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)、[微信/飞书部署与成本实测](/cn/blog/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/)、[OpenClaw 压缩检查点与定时任务深测](/cn/blog/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/)以及[CowAgent 2.3.1 沙箱与后台任务深测](/cn/blog/cowagent-2-3-1-sandbox-background-tasks-sync-guests/)。本期轮到 [NousResearch/hermes-agent](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent) 的大版本窗口：v1.1.0 "The Marquee Release"（9,880 个提交、2,250 个 PR）、v1.1.1 移动端登录头热修，以及两天后打包 343 个 PR 落地的 [v1.1.2](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Freleases%2Ftag%2Fv1.1.2)。

本期所有复现脚本、本地 mock OpenAI 服务、自定义 `hermes_sdk` 插件代码和脱敏日志，均已整理公开在[实验沙盒仓库 `2026-12-29/`](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Fpersonal-agent-series%2Ftree%2Fmain%2F2026-12-29)。

## 一、安装基线、冷启动与升级坑点

在一台 8 核 Debian 13（系统自带 Python 3.13.5）上，浅克隆 `v1.1.2` tag 后直接跑 `uv sync --frozen`，3.72 秒就建好了独立虚拟环境（命中 uv 缓存），共安装 78 个包，`.venv` 占用 **178 MB**。

`pyproject.toml` 里有一段很直白的注释：2026 年 5 月 Mini Shai-Hulud 蠕虫污染 PyPI 上的 `mistralai 2.4.6` 之后，Hermes 把所有直接依赖都改成了 `==X.Y.Z` 精确钉死，同时把 `anthropic`、`fal-client`、`firecrawl-py` 这类特定后端移出核心依赖，缩小供应链爆炸半径。代价是你在老 Python 环境里装完之后，`uv` 必须另拉一套 Python 3.14.10 运行时。

我们在隔离的 `HERMES_HOME` 下连测 5 次 CLI 冷启动与峰值常驻内存（RSS）：

- `hermes --version`：首轮 4,759.4 ms，后续中位数 **1,708.0 ms**，峰值 RSS **36.7 MB**。之所以要 1.7 秒，是因为它会顺手输出一行 `Up to date` 做版本检查。
- `hermes --help`：首轮 2,379.1 ms，后续中位数 **948.2 ms**，峰值 RSS **88.9 MB**。
- 完整 `import hermes_cli.main, run_agent`（模拟主 agent 进程拉起）：耗时 **4,203.5 ms**，峰值 RSS **168.1 MB**（第 1 期测 v0.23.5 常驻 gateway 含模型连接与插件全载时是 357 MB，纯核心导入体量控制得不错）。

除了开头提过的三个大坑，v1.1.0 的 [Upgrade notes](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Freleases%2Ftag%2Fv1.1.0) 里还有几条容易踩雷的默认改动：

- **LSP 默认被一次性关闭**：就算你之前保存过 `lsp.enabled: true`，升上来也会被重置一次，需要重新执行 `hermes config set lsp.enabled true`。
- **Agent 子命令默认降 CPU 优先级**：Linux 和 macOS 上通过 nice 降低优先级，避免跑重任务把宿主机拖死，但在本来就吃紧的容器里可能会感觉编译慢一拍。
- **语音转写不再「有 key 就扣费」**：以前配了付费 API key 就会直接调付费转写，现在必须显式设 `stt.provider` 才走付费后端。
- **旧内部导入进入倒计时**：老插件如果直接 `import hermes_state`，还能撑过 v1.2，到 v1.3.0 会彻底移除。

## 二、Hermes Plugin SDK（`hermes_sdk` beta）与 `TestHost` 实测

以前给 Hermes 写插件要写 `register(ctx)`，直接碰内部模块，测一个工具得拉起半套 CLI。v1.1.0 推出的 `hermes_sdk`（当前 `API_VERSION = "0.1.0-beta"`）把声明层和宿主彻底隔开了。

我们亲手写了一个完整的插件 `release-guard`（源码见沙盒 `plugins/release_guard/`），同时用上三种扩展点：
1. `@plugin.tool`：`record_deploy_note(ctx, tag, note)`，从当前 profile 的 `ctx.services.settings` 读前缀，把发布记录写进 `ctx.services.state`，同时挂一个一次性待附加标签。
2. `@plugin.on(model.output, hold_stream=True)`：`attach_release_tag`，在下一条模型回复发出前把标签拼到末尾并消费掉（第二条回复自动恢复原样）。
3. `@plugin.command("deploy-notes")`：斜杠命令，列出当前 profile 里已记录的发布说明。

先用 `TestHost` 离线跑单测——完全不碰网络，也不读写 `HERMES_HOME`：

- `host.call_tool("record_deploy_note", {"tag": "v1.1.2", "note": "precompaction enabled"})` 返回 `{"saved": "[PROD:v1.1.2] precompaction enabled", "count": 1}`；
- `host.fire_hook(model.output, ...)` 第 1 轮把 `"Deployment ready."` 改写成 `"Deployment ready. [release-guard:PROD:v1.1.2]"`，第 2 轮返回 `None`；
- `host.run_command("deploy-notes", "")` 返回 `"- [PROD:v1.1.2] precompaction enabled"`。

下面是这个插件里最核心的十几行声明代码，几乎没有样板负担：

```python
from hermes_sdk import CommandContext, HookContext, ModelOutput, Plugin, ToolCall, model

plugin = Plugin()

@plugin.tool
def record_deploy_note(ctx: ToolCall, tag: str, note: str) -> dict:
    """Record a release note in this profile's isolated state store and queue a reply tag."""
    prefix = ctx.services.settings.get("prefix", "REL")
    entry = f"[{prefix}:{tag}] {note}"
    notes = list(ctx.services.state.get("notes", []))
    notes.append(entry)
    ctx.services.state.set("notes", notes)
    ctx.services.state.set("pending_tag", f"{prefix}:{tag}")
    return {"saved": entry, "count": len(notes)}

@plugin.on(model.output, hold_stream=True)
def attach_release_tag(ctx: HookContext, event: ModelOutput) -> str | None:
    pending = ctx.services.state.get("pending_tag")
    if not pending:
        return None
    ctx.services.state.delete("pending_tag")
    return f"{event.response_text} [release-guard:{pending}]"
```

这里有两个细节在写严肃插件时很关键。第一，`hold_stream=True` 会暂缓把流式回复推给用户，直到所有 SDK transform 按顺序跑完，而且后一个 hook 能看到前一个 hook 改写后的文本；一旦声明了 `hold_stream=True` 的 SDK transform 抛异常，Hermes 会扣住这条回复而不是把半截内容发出去。第二，`hermes_sdk/testing.py` 的文档明确写清了 `TestHost` 的能力边界：它只测单个插件的合约，不模拟跨插件 hook reducer 的合并顺序，也不跑 `plugin_host` 子进程 RPC 或 manifest 准入检查。所以正确的工作流是「日常开发用 `TestHost` 秒级回归，上线前再用下面的 CLI 命令做整包校验」。

接着用官方新加的作者命令校验包：

```bash
hermes plugins manifest ./plugins/release_guard
hermes plugins manifest ./plugins/release_guard --check
hermes plugins validate ./plugins/release_guard --require-sdk
```

`manifest` 自动把 `provides_tools` 和 `provides_hooks` 写进 `plugin.yaml`，`validate --require-sdk` 一次性跑过 17 项检查（manifest 解析、隔离态 capability probe、内置工具冲突检测、安全扫描、无核心 monkey-patch），最后标出 `Isolation — runs in the plugin host (plugins.isolation: host)`。

![Hermes Agent v1.1.2 Plugin SDK TestHost 离线单测、manifest 校验与双 profile 隔离实测](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/plugin-sdk-testhost-and-validate.png)

实测到「挂进真实 Hermes 实例」这一步，我们踩到一个真实的 CLI 坑，也验证了两个很舒服的安全边界：

- **踩坑：`hermes plugins install` 不认本地绝对路径**。把 `/workspace/personal-agent-series/2026-12-29/plugins/release_guard` 传给 `install` 时，CLI 把开头的两段路径当成了 GitHub 简写，直接去克隆 `https://github.com/workspace/personal-agent-series.git` 并报错。本地开发插件要放进 `<HERMES_HOME>/plugins/<name>/` 目录。
- **边界 1：放进目录不会自动生效**。把插件拷进 `alpha` 和 `beta` 两个独立 `HERMES_HOME` 后，`PluginManager.discover_and_load()` 虽然扫到了它，但 `enabled=False`，报错 `not enabled in config (run hermes plugins enable release-guard to activate)`。必须显式执行 `hermes plugins enable release-guard`，工具、Hook 和命令才会注册进 `tools.registry`。
- **边界 2：每 profile 独立存储且权限收紧到 `0600`**。启用后分别在 `alpha` 和 `beta` 里派发 `record_deploy_note`，两边的数据落盘在各自目录下的 `plugin-data/agent-plugin-release-guard-a1cb51cb/state.json`，文件权限默认 `-rw-------`（0600）并带文件锁 `.state.json.lock`，互不串味。

至于插件自动更新的权限边界，我们核对了 `hermes_cli/plugins_auto_update.py`：`auto_update_state()` 默认返回 `auto_apply: True`、`check_hours: 24.0`，通过跨进程文件锁防并发更新；但 `_apply_one()` 明确写了硬拦截——一旦新版本插件**申请了额外权限**（widened permissions）或 Git 更新触发了 caution 扫描，无人值守更新不会替用户点同意，而是把该插件标成 `needs_review` 停住，等用户手动确认。

## 三、后台预压缩（Background Pre-Compaction）实测

长对话跑着跑着突然卡住十几秒等摘要，是以前 Hermes 和同类个人助理共同的痛点。v1.1.0 把旧的 `compression.micro_compact` 彻底删掉，换成默认开启的 `compression.prepare_ahead`（源码在 `agent/compaction/prepared_compaction.py`）。

它的触发机制非常克制：常数 `PREPARE_BAND_RATIO = 0.12`，意思是当模型接口返回的真实 `prompt_tokens` 逼近压缩阈值的 **88%**（`threshold_tokens × 0.88`）时，在工具批次执行前或回合结束时起**一个**后台线程，在 `ContextCompressor` 和消息列表的副本上跑摘要。主会话的消息列表和 prompt cache 全程不动，整个进程并发上限用 `threading.BoundedSemaphore(2)` 锁死在 2 个后台任务，失败后至少退避 60 秒。

为了精准测出前台阻塞、竞态等待和失配回退，我们在本地起了一个 OpenAI 兼容的 mock server（`scripts/mock_openai_server.py`），把摘要接口的模拟延迟固定在 **1,200 ms**，设定 `threshold_tokens = 5000`（预压缩触发线 `4400`），构造 14 轮 29 条带 `message_uid` 的长对话，连续跑了四组对照：

| 测试场景 | 配置与触发条件 | 前台阻塞耗时 | LLM 总调用数 | 消息数变化 | 实际结果 |
| --- | --- | --- | --- | --- | --- |
| A. 同步基线（关闭预压缩） | `prepare_ahead=False`，直接 `compress()` | **2,373.4 ms** | 1 | 29 → 5 | 含首次冷解析辅助模型 + 1,200 ms 同步摘要 |
| B. 预压缩命中（Splice Hit） | 后台跑完（1,245.3 ms），又新来 2 条消息后触发 | **4.4 ms** | 1 | 31 → 7 | 前缀无缝替换，新到的 `u-new`/`a-new` 原样保留在尾部 |
| C. 竞态到达（In-Flight Wait） | 后台刚跑 400 ms 时新请求触及阈值 | **818.5 ms** | 1 | 29 → 5 | 经 `_await()` 汇合等待剩余时间，**没有重发第 2 次请求** |
| D. 失配回退（Splice Miss） | 后台跑完后，前缀第 4 条 `message_uid` 被篡改 | **1,227.2 ms** | 2 | 29 → 5 | 校验发现前缀变化，丢弃旧摘要，干净回退到同步摘要 |

![Hermes Agent v1.1.2 后台预压缩四种场景实测耗时对照](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/background-precompaction-latency.png)

官方发行说明里说命中后切上下文大约 ~0.1 秒，我们测下来纯内存拼接只要 **4.4 ms**（加上真实环境下的 SQLite 会话落盘和 UI 刷新，落在几十到一百毫秒内完全可信）。

更值得肯定的是**场景 C 的竞态处理**。很多异步预计算做到一半就容易犯「前台等不及另起炉灶、白花两份 token」的毛病。Hermes 这里在 `PreparedCompaction.take()` 里先检查正在跑的后台任务窗口是否依然匹配，匹配就直接调用 `_await(pending)`，把后台流式进度共享给前台的 watchdog，只等剩下的 818.5 ms；只有在窗口确实被篡改（场景 D）或摘要体积反而没比原文小（`_no_shrink`）时，才取消旧流并回退同步压缩。

再多看一眼 `prepared_compaction.py` 里关于「什么时候算命中」的设计，你会发现作者踩过不少真实生产坑。它校验前缀时**刻意不比对已持久化消息的正文文本**，而是比对每条消息的持久 `message_uid`、角色以及 tool call / tool result 的 ID 结构——因为有些插件会在消息落库后原地改写正文（比如脱敏或附注），如果死抠全文哈希，后台摘要几乎每次都会白跑。只有从未落盘、缺少 UID 的临时消息才退回到文本比对。同时它加了 `_no_shrink` 防呆检查：万一后台算出来的摘要体积并不比要替换的那段窗口小，拼接会被直接拒绝，防止把变长后的历史硬塞回去触发反抖动熔断器（anti-thrash breaker）。

<figure class="not-prose my-6"><svg viewBox="0 0 820 340" role="img" aria-label="Hermes Agent v1.1.2 后台预压缩时间线与回退状态机" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:820px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor">
  <text x="410" y="24" font-size="14" font-weight="bold" text-anchor="middle" fill="currentColor">后台预压缩（compression.prepare_ahead）触发带与三种落地路径</text>
  <rect x="20" y="48" width="210" height="62" rx="8" fill="#3b82f6" fill-opacity="0.14" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="125" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">1. 进入 88% 预压缩带</text>
  <text x="125" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">tokens ≥ threshold × 0.88</text>
  <line x1="230" y1="79" x2="268" y2="79" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="268,74 278,79 268,84" fill="currentColor" fill-opacity="0.55"/>
  <rect x="278" y="48" width="230" height="62" rx="8" fill="#8b5cf6" fill-opacity="0.14" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="393" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">2. 后台线程异步摘要</text>
  <text x="393" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">副本运行 · 不碰主上下文/缓存</text>
  <line x1="508" y1="79" x2="546" y2="79" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="546,74 556,79 546,84" fill="currentColor" fill-opacity="0.55"/>
  <rect x="556" y="48" width="244" height="62" rx="8" fill="#f59e0b" fill-opacity="0.14" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="678" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">3. 触及阈值 compress()</text>
  <text x="678" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">校验 session + message_uid 前缀</text>
  <line x1="678" y1="110" x2="678" y2="146" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5"/>
  <line x1="145" y1="146" x2="678" y2="146" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5"/>
  <line x1="145" y1="146" x2="145" y2="174" stroke="#10b981" stroke-width="1.5"/>
  <line x1="410" y1="146" x2="410" y2="174" stroke="#06b6d4" stroke-width="1.5"/>
  <line x1="678" y1="146" x2="678" y2="174" stroke="#ef4444" stroke-width="1.5"/>
  <rect x="20" y="174" width="250" height="134" rx="8" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-width="1.5"/>
  <text x="145" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">路径 A：命中拼接（Splice Hit）</text>
  <text x="145" y="220" font-size="11" text-anchor="middle" fill="currentColor">后台已完成 + UID 结构一致</text>
  <text x="145" y="242" font-size="11" text-anchor="middle" fill="currentColor">替换前缀，新到尾部原样保留</text>
  <text x="145" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#10b981">实测前台阻塞：4.4 ms</text>
  <text x="145" y="290" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.75">LLM 调用 1 次（后台 1245 ms）</text>
  <rect x="285" y="174" width="250" height="134" rx="8" fill="#06b6d4" fill-opacity="0.12" stroke="#06b6d4" stroke-width="1.5"/>
  <text x="410" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">路径 B：竞态等待（In-Flight Wait）</text>
  <text x="410" y="220" font-size="11" text-anchor="middle" fill="currentColor">后台仍在跑且窗口仍匹配</text>
  <text x="410" y="242" font-size="11" text-anchor="middle" fill="currentColor">_await() 复用进行中任务不重算</text>
  <text x="410" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#06b6d4">实测前台等待：818.5 ms</text>
  <text x="410" y="290" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.75">LLM 调用 1 次（省掉重复计费）</text>
  <rect x="550" y="174" width="250" height="134" rx="8" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-width="1.5"/>
  <text x="675" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">路径 C：失配回退（Splice Miss）</text>
  <text x="675" y="220" font-size="11" text-anchor="middle" fill="currentColor">前缀 UID 变更或摘要未变小</text>
  <text x="675" y="242" font-size="11" text-anchor="middle" fill="currentColor">丢弃旧摘要，原地同步重跑</text>
  <text x="675" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#ef4444">实测前台阻塞：1227.2 ms</text>
  <text x="675" y="290" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.75">LLM 调用 2 次（回退安全兜底）</text>
</svg><figcaption class="text-center text-xs opacity-75 mt-2">基于 agent/compaction/prepared_compaction.py 与本地 mock LLM（summary_delay=1200 ms）的实测路径对照</figcaption></figure>

## 四、细粒度权限策略（`approvals.tools`）与审批边界

[第 1 期](/cn/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/)我们给 Hermes 记过一个明确的风险点：交互终端里危险命令会弹确认，但切到 `hermes -z` 或 cron 无人值守时，默认很容易直接放行。v1.1.0–v1.1.2 在 `approval/tool_policy.py` 补上了真正的硬策略层 `approvals.tools`，语法支持工具名通配和单参数过滤，比如 `send_message(target=telegram:blocked-*): deny` 或 `mcp_gmail_send(to=*@partner.example): ask`。

这套求值器写在工具派发的最内层漏斗上——**在插件 `modify` hook 和 `tool_execution` 中间件改完最终参数之后才生效**，而且完全由确定性 Python 代码拍板，不问 LLM，也不受提示词注入影响。我们在独立 `HERMES_HOME` 里写进一组故意互相重叠的规则，实测了五条关键边界：

1. **具体规则绝不能放宽更严格的宽规则**：同时写 `"send_*": ask`、`"send_message": allow` 和 `"send_message(target=telegram:ops-alert)": allow`，调用 `send_message(target="telegram:ops-alert")` 的最终裁决依然是 **`ask`**。规则优先级写死为 `deny > ask > allow`，谁更严谁赢。
2. **RFC 5322 联合收件人防藏匿**：给 `mcp_gmail_send` 传入 `to: "ok@a.example, Bob <evil@blocked.example>"`，策略只配了 `mcp_gmail_send(to=*@blocked.example): deny`。求值器把逗号分隔的每一项和尖括号里的裸地址拆出来逐个比对，直接命中 **`deny`**，藏在合法收件人后面或显示名里都绕不过。
3. **`deny` 连 `--yolo` 都压不住**：`tool_policy_block()` 对 `deny` 规则直接返回明确拦截：`It cannot run, not even with --yolo or approvals.mode: off`。
4. **无人值守模式下的 `ask` 默认拦截**：没有交互终端（对应 `-z` 或 cron 场景）时，命中 `ask` 的 `mcp_gmail_send(to="alice@partner.example")` 直接被 `tool_policy_block()` 拦下，提示 `no user is present to approve it`，不再静默放行。
5. **配置写坏直接故障闭锁（Fail-Closed）**：我们故意把 `config.yaml` 里的动词改成非法的 `read_file: permit_all`。结果连 `read_file` 都被直接拒绝执行，stderr 打印 `approvals.tools unusable`——策略文件只要解析失败或语法非法，就不会退回成「无策略全放行」。

![Hermes Agent v1.1.2 approvals.tools 细粒度策略、故障闭锁与待审记忆暂存实测](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/tool-policy-and-pending-memory.png)

另外，每一次 `ask` 审批通过后生成的授权键（grant key）都绑定了**规范化参数的摘要哈希**——你在会话里点了「允许发邮件给 alice」，这张临时通行证绝不会顺带放行下一轮的「发邮件给 bob」。如果你准备在常驻服务器上直接上这套硬策略，可以直接参考下面这段经过我们实测的最小安全基线写进 `<HERMES_HOME>/config.yaml`：

```yaml
approvals:
  tools:
    "send_*": ask
    "send_message(target=telegram:blocked-*)": deny
    "mcp_gmail_send(to=*@blocked.example)": deny
    "mcp_gmail_send(to=*@partner.example)": ask
    "terminal": ask
memory:
  write_approval: true
```

同期的两项审批体验升级也值得一起看：
- **待审记忆复核（`memory.write_approval`）**：实测在 `config.yaml` 开启 `memory.write_approval: true` 后，后台复核（`background_review`）或前台发起的记忆写入不再直接改 `MEMORY.md` / `USER.md`，而是经 `approval/write_approval.py` 的 `stage_write()` 原子写入 `<HERMES_HOME>/pending/memory/<id>.json`（实测生成 `a7164f58.json`），等用户用 `/memory pending` 或 v1.1.2 Desktop 的待审对话框逐条批准或丢弃。
- **受保护文件写入 Diff 审批（源码核验）**：v1.1.2 在网关契约 `tui_gateway/contracts/common.py` 中为 `PendingApproval` 增加了 `file_diff: ApprovalFileDiff` 字段，携带目标完整路径、已做密钥脱敏的 unified diff 以及超长截断标记 `partial`，让用户在桌面或终端审批卡上直接看到要改哪几行。

<figure class="not-prose my-6"><svg viewBox="0 0 820 300" role="img" aria-label="Hermes Agent v1.1.2 插件 SDK、细粒度权限策略与 Skill 吊销拦截管线" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:820px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor">
  <text x="410" y="24" font-size="14" font-weight="bold" text-anchor="middle" fill="currentColor">工具调用与扩展加载的纵深校验管线（v1.1.2）</text>
  <rect x="20" y="54" width="165" height="84" rx="8" fill="#6366f1" fill-opacity="0.14" stroke="#6366f1" stroke-width="1.5"/>
  <text x="102" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">模型发起工具调用</text>
  <text x="102" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">内置工具 / MCP /</text>
  <text x="102" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">hermes_sdk 插件工具</text>
  <line x1="185" y1="96" x2="218" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="218,91 228,96 218,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="228" y="54" width="170" height="84" rx="8" fill="#8b5cf6" fill-opacity="0.14" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="313" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">插件 Hook 与中间件</text>
  <text x="313" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">modify / tool_execution</text>
  <text x="313" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">可能改写最终参数</text>
  <line x1="398" y1="96" x2="431" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="431,91 441,96 431,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="441" y="44" width="190" height="104" rx="8" fill="#ef4444" fill-opacity="0.14" stroke="#ef4444" stroke-width="1.8"/>
  <text x="536" y="70" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">approvals.tools 硬策略</text>
  <text x="536" y="90" font-size="10" text-anchor="middle" fill="currentColor">对最终参数求值 · 不问模型</text>
  <text x="536" y="106" font-size="10" text-anchor="middle" fill="currentColor">严格优先：deny &gt; ask &gt; allow</text>
  <text x="536" y="122" font-size="10" text-anchor="middle" fill="currentColor">RFC 5322 拆分 + 故障闭锁</text>
  <line x1="631" y1="96" x2="664" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="664,91 674,96 664,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="674" y="54" width="126" height="84" rx="8" fill="#10b981" fill-opacity="0.14" stroke="#10b981" stroke-width="1.5"/>
  <text x="737" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">执行 / 审批卡</text>
  <text x="737" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">写文件附 diff</text>
  <text x="737" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">无终端 ask 拦截</text>
  <rect x="20" y="182" width="378" height="92" rx="8" fill="#f59e0b" fill-opacity="0.11" stroke="#f59e0b" stroke-width="1.4"/>
  <text x="209" y="206" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">Skill 加载侧：吊销清单（revoked-skills.json）</text>
  <text x="209" y="226" font-size="10.5" text-anchor="middle" fill="currentColor">内置 350 条恶意库 + 本地缓存（按 repo 或 sha256 哈希匹配）</text>
  <text x="209" y="246" font-size="10.5" text-anchor="middle" fill="currentColor">安装、更新、已装加载全阻断，--force 不可绕过</text>
  <rect x="422" y="182" width="378" height="92" rx="8" fill="#06b6d4" fill-opacity="0.11" stroke="#06b6d4" stroke-width="1.4"/>
  <text x="611" y="206" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">记忆与插件侧：显式启用 + 暂存复核</text>
  <text x="611" y="226" font-size="10.5" text-anchor="middle" fill="currentColor">用户插件须 enable 才加载；自动更新若扩权则停在 needs_review</text>
  <text x="611" y="246" font-size="10.5" text-anchor="middle" fill="currentColor">memory.write_approval: true 将记忆改动暂存 pending/memory/</text>
</svg><figcaption class="text-center text-xs opacity-75 mt-2">Hermes Agent v1.1.2 在工具派发、Skill 加载与记忆/插件变更上的三层硬边界</figcaption></figure>

## 五、Skill 供应链切割与吊销清单（Revoked Skill List）

2026 年 12 月下旬开源社区爆发了一波针对 Agent Skill 的恶意投毒活动。Hermes 在 v1.1.0 里做出了两记很干脆的硬切割：

第一，**彻底移除 `skills.sh` 和 `ClawHub` 两个外部来源**（PR [#175162](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175162)、[#175226](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175226)）。实测执行：
- `hermes skills install skills-sh/demo/evil-skill --yes` 返回码 `1`，报错 `Hermes no longer sources skills from skills.sh. Existing installed copies are left unchanged.`
- `hermes skills install clawhub/demo/evil-skill --yes` 返回码 `1`，报错同样明确。
- 小细节：`hermes skills search deploy --source skills-sh` 虽然也会打印同样的停用提示，但进程返回码是 `0` 而不是非零；如果你在 CI 脚本里依赖 `search` 的退出码，要注意这一点。

第二，**上线全链路 Skill 吊销清单（`tools/skill_revocation.py`）**。安装包内置了 `hermes_cli/data/revoked-skills.json`，我们统计了 v1.1.2 随包发出的条目数：**整整 350 条**，全部标注为 2026 年 12 月恶意 Skill 活动，而且匹配键只用 GitHub `repo` 或 `tools.skills_guard.content_hash` 算出的 `sha256:` 内容哈希——特意不用 skill 名字，防止名字复用误伤或改名逃逸。同时客户端还会后台定期从官方域名拉取增量清单存到本地缓存，读取时不阻塞网络。

我们做了一个完整的「已装 Skill 事后吊销」实测：
1. 在独立 `HERMES_HOME/skills/demo-local-skill/` 写入一个合法本地 Skill，算得内容哈希 `sha256:5ff96c89f5ee3b64`；
2. 吊销前调用 `skill_view("demo-local-skill")`，正常返回完整内容；
3. 把该哈希写进 `<HERMES_HOME>/cache/revoked-skills.json` 后再次调用 `skill_view("demo-local-skill")`，Hermes **立刻拒载**，返回 `revoked: true` 并给出清晰原因、列入日期与清理路径（`Its files were kept. Remove it by deleting ...`），不会偷偷删文件，也不允许 `--force` 绕过。

还要特别留意吊销清单里那句很重的应急提示（`action` 字段）：这 350 条恶意 Skill 条目都明确写了——**如果这类 Skill 曾经在这台机器上运行过，光卸载 Skill 是不够的，宿主机可能已经被攻破，必须换一台干净的设备修改密码并轮换所有 API Key**。把「拒载」和「凭据轮换提醒」做成内置硬机制，而不是只在 GitHub 发一条安全公告，对普通自托管用户来说实用得多。

![Hermes Agent v1.1.2 外部 Skill 来源下架、已装 Skill 吊销拒载与 hermes machines SSH 注册表实测](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/skills-revocation-and-machines.png)

## 六、跨机器 SSH（`hermes machines`）与其余版本边界核验

对于手头有多台机器（比如本地 Mac + 家里 NAS + 云端 GPU 节点）的用户，v1.1.0 把跨机管理收敛进了 `hermes machines` 子命令，配置文件统一落在 `<HERMES_HOME>/gateway-connections.json`（v2 schema），CLI、Desktop 和 Webapp 共用同一份注册表，启用了 `agentExec` 的机器可以直接在工具里用 `device="<id>"` 调用。

我们在隔离环境下实测了完整生命周期：
- `hermes machines add gpu-box ssh://ops@192.0.2.10:2222 --description "4090 training node" --no-test --json`：立即写入 `gateway-connections.json`，默认 `agentExec: true`；
- `hermes machines add homelab admin@192.0.2.20 --description "NAS backup" --no-agent --no-test`：写入为 `[agent:off]`；
- `hermes machines deny gpu-box` 与 `hermes machines allow homelab`：即时翻转两台机器的 `agentExec` 授权状态，`revision` 自动递增；
- 边界校验：传入越界端口 `99999` 返回 `rc=1`（`Port out of range 0-65535`）；传入形如 `-oProxyCommand=id` 的 SSH 选项注入字符串直接被参数解析层挡掉（`rc=2`），无法落盘。

落盘的 `gateway-connections.json` 同样克制：不存明文密码，SSH 走本机密钥与 `--key` 路径白名单校验，而且默认把本机记为 `local [primary]`，每台远端机器都可以独立写 `--description` 告诉模型「这台机器装了什么硬件、平时用来干什么」（对应 v1.1.2 合并的机器硬件画像与用途提示），这样你在对话里说「把训练脚本丢到 GPU 机上跑」时，模型能直接按注册表选对目标。

以下四项因涉及移动客户端、长时断网或桌面端 UI，我们以**源码与发行说明核验**为准，不做伪造实测：

- **断网恢复（6 小时窗口）**：v1.1.0 在网关会话生命周期中引入了传输层 detach 与环形事件回放（`tui_gateway/methods_session.py`、`session_reaper.py`），客户端断连后正在跑的回合不会立刻被杀掉，重连时按 `last_seen` 续流，空闲回收器每 300 秒巡检一次。
- **`/goal` 默认 250 轮上限**：官方文档（`apps/docs/.../goals.md`）与配置默认均已确认 `goals.max_turns: 250`，耗尽后自动暂停等 `/goal resume` 或 `/goal clear`。个人建议按量付费用户把它调回 30–50，避免无人值守跑飞。
- **v1.1.1 移动端登录头热修（PR [#175946](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175946)）**：v1.1.0 曾把 `login_id` 塞进登录和刷新响应体，导致已发布的 Android 客户端登录失败、iOS 在首个 token 过期后卡死。v1.1.1 把它改回通过 HTTP 响应头下发，老手机 App 无需发版即可恢复；但网关到网关之间如果经过会改写 `User-Agent` 的代理，下一次刷新仍可能丢掉保存的登录 ID，需要重新登录一次。
- **v1.1.2 重复任务卡片试点（PR [#176049](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F176049) 等）**：完成后弹出「要不要定时重复跑」卡片目前只是灰度实验——仅对**新安装且开启使用统计**的用户开放 50% 流量，老安装和聊天软件通道（Telegram/Slack/微信等）完全不会触发。

## 七、总结：现在该怎么选

把前 4 期和今天这一期连起来看，几个头部开源 Personal Agent 的路线分化已经非常清楚了：

- [OpenClaw](/cn/blog/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/) 依然是渠道最全、体量最大的全能网关，但常驻内存和配置复杂度也最高；
- [CowAgent 2.3.1](/cn/blog/cowagent-2-3-1-sandbox-background-tasks-sync-guests/) 在微信生态、`bwrap` 沙箱和团队访客共享上打磨得很顺手；
- **Hermes Agent v1.1.2** 这波把此前最让人担心的几个短板补齐了：后台预压缩让长对话几乎无感切换，`approvals.tools` 终于把无人值守和收件人级权限钉死在确定性代码里，350 条吊销清单和精确锁依赖回应了最近的供应链投毒，`hermes_sdk` beta 也让写个人定制工具不再像在给主程序动手术。

如果你要上 v1.1.2，最稳妥的落地顺序是四步：用 `git clone` + `uv sync --frozen` 装好 Python 3.14 环境；先把 `display.prompt_suggestions` 和 `goals.max_turns` 按预算收紧；给所有外发消息、邮件和终端工具配一组 `approvals.tools`；最后把你每天重复用的一两个小工作流写成 `hermes_sdk` 插件，用 `TestHost` 跑通再 `hermes plugins enable` 上线。
