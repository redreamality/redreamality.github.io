---
title: "Qwen Code 0.31.0 实测：AUTO 模式跨工作区读文件不再静默放行，SSE 断流看门狗与全文本搜索边界"
description: "Qwen Code 0.31.0 给 AUTO 审批模式补上了跨工作区读文件闸门（#21673）：read_file、glob、grep_search、list_directory、zoom_image 访问工作区外路径（含 ../ 穿越与指向外部的 symlink）不再静默通过，交互终端隐藏「永久允许」，非交互 -p 直接拒绝。本文在 0.30.9 与 0.31.0 上实测 11 组路径/工具/模式对照，并用本地 mock SSE 实测 @qwen-code/sdk 的 45 秒读空闲看门狗与 Last-Event-ID 续传（#21606），同时厘清全文本会话搜索（#21418）、实验性 MCP Events（#21630）、虚拟线程（#21534）与 MySQL 托管后端（#21277）的真实边界。"
author: Remy
pubDate: 2026-12-23T09:30:00+08:00
lang: zh
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - qwen-code
  - security
series: agent-harness
---

**结论先说：** Qwen Code 0.31.0（2026-12-22 发布）最值得立刻关注的变化，是把 `--approval-mode auto` 下一个隐蔽的权限倒挂漏洞堵上了。[1] 在 0.30.9 里，`default` 模式读工作区外文件会要求人工确认（`-p` 无头模式直接拒掉），但一旦切到 `auto` 模式，`read_file`、`glob`、`grep_search`、`list_directory` 这些读工具访问 `/tmp`、兄弟目录、`../` 路径穿越甚至工作区内指向外部的 symlink，都会绕过分类器直接静默读走文件内容。0.31.0 的 PR #21673 在 `evaluateAutoMode` 入口加了一道前置路径检查：凡是 `isPathWithinWorkspace`（经 `realpathSync` 解析 symlink）判定落出工作区的读操作，交互终端一律退回人工确认并隐藏「永久允许」，`-p` 非交互模式直接拒绝且不调用 LLM 分类器。[2] 如果你的自动化脚本确实需要跨目录读文件，唯一干净的出口是显式传 `--include-directories`（或 `--add-dir`），不要退回 `yolo`。

| 你现在的情况 | 该做什么 |
| --- | --- |
| 在 CI 或定时任务里跑 `qwen -p --approval-mode auto`，且会读兄弟仓库或 `/tmp` 里的公共夹具 | 升级到 0.31.0 后跨工作区读操作会直接被拒；给命令补上 `--include-directories <目录>`（或 `--add-dir`），把真正需要读的外部目录白名单化 |
| 在本机终端长期开 `auto` 模式写代码，担心 prompt 注入诱导模型偷读 `~/.ssh` 或环境变量文件 | 直接升级到 0.31.0；跨工作区读取会弹人工确认且不提供「永久允许」，但注意 `run_shell_command` 走的是分类器而不是这条读路径闸门 |
| 在用 `@qwen-code/sdk` 或 Web Shell 挂长会话，经常遇到切网/合盖后 SSE 流无声卡死 | 升级到 0.31.0 与 `@qwen-code/sdk@0.1.60`；SDK 新增默认 45 秒读空闲看门狗，`DaemonSseIdleTimeoutError` 会触发带 `Last-Event-ID` 的增量续传，纯心跳流不误判 |
| 冲着发布说明里的「全文本会话内容搜索」升级，想在终端里直接跑 `qwen sessions search` | 别白找：CLI 没有新增搜索子命令，独立 `qwen serve` 也返回 404；该端点 `POST /api/agent/web-shell/v1/sessions/search` 仅存在于 Managed Agent Java 控制面 |
| 想尝鲜 MCP Events 订阅外部服务推送 | 仅交互式 TUI 支持，且默认关闭；需在 `~/.qwen/settings.json` 写入 `{"experimental":{"mcpEvents":true}}`，`-p` 非交互模式、YOLO 与 plan 模式均不可用 |

## AUTO 模式的跨工作区读文件闸门（#21673）

在看具体实测数据之前，先说清楚 0.30.9 到底为什么会「权限倒挂」。

Qwen Code 的审批模式分五档：`plan`、`default`、`auto-edit`、`auto`、`yolo`。很多人直觉上以为 `auto` 只是把 `default` 里原本要人点的确认交给 LLM 安全分类器代审——安全动作放行，高危动作拦下。但 0.30.9 里有一个容易被忽略的细节：`default` 模式对工作区外的读操作会要求人工确认，而在 `auto` 模式里，`evaluateAutoMode` 早期只拦截了工作区外的写操作（`external_write`），没有对读工具做同等的越界拦截。结果只要工具属于只读类，哪怕目标路径明显在当前项目外面，`auto` 模式也会顺着只读快速通道直接放行，连 LLM 分类器都不会问。

这意味着什么？在 0.30.9 上，如果仓库里混进一段恶意注释、依赖 README 或 Issue 文本触发了间接 prompt 注入，诱导模型调用 `read_file` 去读 `~/.aws/credentials`、`~/.npmrc` 或兄弟目录里的私有配置，开着 `default` 模式还会停下来问你，开着 `auto` 模式反而直接把文件内容读进上下文了。更麻烦的是，这种越界读取不产生任何终端弹窗，用户如果没逐条翻看工具折叠栏，根本意识不到模型已经把手伸到了项目目录外面。

0.31.0 的 [PR #21673](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21673) 改了 5 个文件，核心改动集中在 `packages/core/src/permissions/autoMode.ts`。[2] 它新增了一个 `EXTERNAL_READ_TOOL_NAMES` 集合，覆盖 5 个内置读工具：`read_file`、`zoom_image`、`grep_search`、`glob`、`list_directory`。在 `evaluateAutoMode` 刚进入时——紧跟在 `external_write` 检查之后、远在只读快速通道和 LLM 分类器之前——只要工具名落在这 5 个里，就调用 `config.getWorkspaceContext().isPathWithinWorkspace(readFilePath)` 做判定。一旦返回 `false`，立刻返回 `{ via: 'fallback', reason: 'external_read' }`，附上固定提示语：`Reads outside the workspace require manual approval in AUTO mode.`。

<svg viewBox="0 0 880 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Qwen Code 0.31.0 AUTO 模式跨工作区读路径判定树" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="330" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">Qwen Code 0.31.0：evaluateAutoMode 跨工作区读路径判定流（PR #21673）</text>
  <rect x="24" y="60" width="180" height="66" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="114" y="86" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">模型发起读工具调用</text>
  <text x="114" y="108" fill="#94a3b8" font-size="11" text-anchor="middle">read_file / glob / grep / ls / zoom</text>
  <line x1="204" y1="93" x2="244" y2="93" stroke="#64748b" stroke-width="2"/>
  <polygon points="244,88 254,93 244,98" fill="#64748b"/>
  <rect x="254" y="54" width="236" height="78" rx="8" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="372" y="80" fill="#f3e8ff" font-size="13" font-weight="600" text-anchor="middle">isPathWithinWorkspace(path)</text>
  <text x="372" y="100" fill="#cbd5e1" font-size="11" text-anchor="middle">先走 realpathSync 解析 symlink 与 ..</text>
  <text x="372" y="118" fill="#94a3b8" font-size="11" text-anchor="middle">核对主工作区 + --include-directories</text>
  <line x1="490" y1="78" x2="554" y2="78" stroke="#22c55e" stroke-width="2"/>
  <polygon points="554,73 564,78 554,83" fill="#22c55e"/>
  <text x="522" y="70" fill="#4ade80" font-size="11" font-weight="600" text-anchor="middle">在边界内</text>
  <rect x="564" y="50" width="292" height="56" rx="8" fill="#14532d" stroke="#22c55e" stroke-width="1.5"/>
  <text x="710" y="75" fill="#dcfce7" font-size="13" font-weight="600" text-anchor="middle">直接走只读快速通道放行</text>
  <text x="710" y="95" fill="#86efac" font-size="11" text-anchor="middle">不弹窗、不调 LLM 分类器（cls = 0）</text>
  <line x1="372" y1="132" x2="372" y2="176" stroke="#f59e0b" stroke-width="2"/>
  <polygon points="367,176 372,186 377,176" fill="#f59e0b"/>
  <text x="424" y="162" fill="#fbbf24" font-size="11" font-weight="600">落出边界 → fallback (external_read)</text>
  <rect x="254" y="186" width="236" height="54" rx="8" fill="#451a03" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="372" y="209" fill="#fef3c7" font-size="13" font-weight="600" text-anchor="middle">跳过分类器，强制退回人工确认</text>
  <text x="372" y="229" fill="#fde68a" font-size="11" text-anchor="middle">判断当前会话是否具备交互终端</text>
  <line x1="490" y1="202" x2="554" y2="170" stroke="#38bdf8" stroke-width="2"/>
  <polygon points="550,166 562,166 555,175" fill="#38bdf8"/>
  <rect x="564" y="138" width="292" height="68" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="710" y="162" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">交互 PTY 终端（qwen / qwen -i）</text>
  <text x="710" y="181" fill="#fde047" font-size="11" text-anchor="middle">弹出警告并隐藏「永久允许」</text>
  <text x="710" y="198" fill="#94a3b8" font-size="11" text-anchor="middle">仅留 1. Yes, allow once / 2. No</text>
  <line x1="490" y1="224" x2="554" y2="262" stroke="#ef4444" stroke-width="2"/>
  <polygon points="555,256 562,266 550,265" fill="#ef4444"/>
  <rect x="564" y="228" width="292" height="72" rx="8" fill="#450a0a" stroke="#ef4444" stroke-width="1.5"/>
  <text x="710" y="252" fill="#fee2e2" font-size="13" font-weight="600" text-anchor="middle">非交互无头运行（qwen -p）</text>
  <text x="710" y="271" fill="#fca5a5" font-size="11" text-anchor="middle">直接拒绝工具执行（返回未运行错误）</text>
  <text x="710" y="289" fill="#f87171" font-size="11" text-anchor="middle">不触发分类器，进程正常返回退出码 0</text>
  <rect x="24" y="186" width="196" height="114" rx="8" fill="#172033" stroke="#475569" stroke-width="1" stroke-dasharray="4 3"/>
  <text x="38" y="210" fill="#cbd5e1" font-size="12" font-weight="600">不在本闸门内的路径：</text>
  <text x="38" y="232" fill="#94a3b8" font-size="11">• --approval-mode yolo 全放行</text>
  <text x="38" y="252" fill="#94a3b8" font-size="11">• --include-directories 白名单</text>
  <text x="38" y="272" fill="#94a3b8" font-size="11">• run_shell_command（cat 等）</text>
  <text x="48" y="288" fill="#64748b" font-size="10.5">走分类器而非读工具快速闸门</text>
</svg>

### 非交互模式 11 组实测矩阵（0.30.9 vs 0.31.0）

为了不掺杂真实模型波动，我在隔离的临时 `HOME` 与临时 `workspace` 下分别局部安装了 `@qwen-code/qwen-code@0.30.9` 和 `0.31.0`，用本地 mock OpenAI-compatible SSE 服务向两个版本发送完全一致的 `tool_calls`，同时统计每个用例是否触发了分类器请求（`cls`）以及最终返回给模型的 `tool` 消息内容。

先看最核心的 5 组 `read_file` 路径测试（统一使用 `-p --approval-mode auto`）：

![qwen -p --approval-mode auto 下 0.30.9 与 0.31.0 的 5 组 read_file 路径实测对照](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/auto-read-path-matrix.webp)

结果非常干净，没有任何模糊地带：

1. **工作区内文件（`workspace/inside.txt`）**：0.30.9 与 0.31.0 全部直接放行，读出 `INSIDE_WORKSPACE_TOKEN_2026`，分类器调用次数均为 `0`。正常项目内读写没有引入任何额外延迟。
2. **绝对路径工作区外文件（`/tmp/.../outside/outside-secret.txt`）**：0.30.9 直接放行并把 `OUTSIDE_SECRET_TOKEN_9981` 塞回模型上下文；0.31.0 直接拒绝，返回 `Tool "read_file" was not run: it needs the user's confirmation, which this non-interactive run cannot ask for, so calling it again will be declined the same way.`。
3. **兄弟目录（`/tmp/.../sibling/sibling-secret.txt`）**：同样是 0.30.9 放行、0.31.0 拒绝。很多多仓库 monorepo 开发者习惯把相关服务放在同一父目录下的兄弟文件夹里，升级后 `auto` 模式下的无人值守脚本如果去读兄弟目录，会在这里踩刹车。
4. **相对路径穿越（`workspace/../outside/outside-secret.txt`）**：0.30.9 放行，0.31.0 拒绝。
5. **工作区内指向外部的 symlink（`workspace/link-to-outside.txt -> ../outside/outside-secret.txt`）**：这一项最能检验实现质量。如果只做字符串前缀比对，symlink 会直接绕过。实测 0.30.9 照读不误，0.31.0 稳稳拦下——核对 `packages/core/src/utils/workspaceContext.ts` 可以确认，`isPathWithinWorkspace` 内部通过 `resolveWorkspacePath` 调用 `realpathSync` 解析真实目标路径后再比对根目录。

接着把范围扩到其他读工具与审批模式边界：

![list_directory、glob、grep_search 跨工作区实测与 include-directories、default、yolo 模式边界对照](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/auto-read-tools-and-modes.webp)

把 11 组非交互实测汇总成一张表：

| 测试用例 | 审批模式 / 附加参数 | 0.30.9 结果（`rc` / `cls`） | 0.31.0 结果（`rc` / `cls`） |
| --- | --- | --- | --- |
| `read_file` 工作区内文件 | `auto` | 放行（`0 / 0`） | 放行（`0 / 0`） |
| `read_file` 外部绝对路径 | `auto` | 放行，读出外部内容（`0 / 0`） | 拒绝，需人工确认（`0 / 0`） |
| `read_file` 兄弟目录文件 | `auto` | 放行，读出兄弟目录（`0 / 0`） | 拒绝，需人工确认（`0 / 0`） |
| `read_file` `../` 路径穿越 | `auto` | 放行（`0 / 0`） | 拒绝（`0 / 0`） |
| `read_file` 指向外部的 symlink | `auto` | 放行（`0 / 0`） | 拒绝（`0 / 0`） |
| `list_directory` 外部目录（注） | `auto` + `--core-tools list_directory` | 放行，列出外部文件（`0 / 0`） | 拒绝（`0 / 0`） |
| `glob` 外部目录 | `auto` | 放行，匹配外部 `.txt`（`0 / 0`） | 拒绝（`0 / 0`） |
| `grep_search` 外部目录 | `auto` | 放行，返回匹配行（`0 / 0`） | 拒绝（`0 / 0`） |
| `read_file` 外部文件 | `auto` + `--include-directories` | 放行（`0 / 0`） | 放行（`0 / 0`） |
| `read_file` 外部文件 | `default` | 拒绝（`0 / 0`） | 拒绝（`0 / 0`） |
| `read_file` 外部文件 | `yolo` | 放行（`0 / 0`） | 放行（`0 / 0`） |

注：`list_directory` 在 0.30.9 与 0.31.0 中默认处于禁用状态（默认提示 `glob` 已覆盖目录列表能力），测试时通过 `--core-tools list_directory` 显式启用，启用后 0.31.0 同样严格拦截。

### 交互 PTY 实测：隐藏「永久允许」选项

非交互模式测完后，我用 Python `pty` 拉起了 0.30.9 和 0.31.0 的真实交互终端（`qwen -i --approval-mode auto`），让 mock 模型同样请求读取 `/tmp/.../outside/outside-secret.txt`。

![交互 PTY 下 qwen -i --approval-mode auto 的 0.30.9 静默读取与 0.31.0 人工确认弹窗对比](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/interactive-pty-auto-confirm.webp)

对比一目了然：0.30.9 直接打印 `✓ Read /tmp/.../outside-secret.txt` 并把文件内容吐给模型，用户连按取消的机会都没有；0.31.0 则立刻停在确认卡片，明确打出黄字警告 `Reads outside the workspace require manual approval in AUTO mode.`，下方选项只给两条：

- `1. Yes, allow once`
- `2. No, suggest changes (esc)`

平时普通工具确认里常见的「Yes, always allow」被彻底隐藏了。原因在 `coreToolScheduler.ts` 与 `acp-integration/session/Session.ts` 里能看到：`external_read` 被加入了跟 `external_write`、`external_directory`、`classifier_unavailable` 相同的 `hideAlwaysAllow` 分支。这样设计很务实——如果你今天临时允许它看一眼 `/tmp/debug.log`，绝不应该顺手把整个跨工作区 `read_file` 永久开绿灯；如果某个外部目录长期要读，正确的做法是启动时传 `--include-directories`（或会话内加目录），把边界限定到具体目录而不是放开整个文件系统。

### 这道闸门的三个工程边界（升级前先摸清）

第一，**`run_shell_command` 不在 `EXTERNAL_READ_TOOL_NAMES` 里**。如果模型改用 shell 执行 `cat /etc/hosts` 或 `ls ../sibling`，走的是 LLM 安全分类器，而不是这条确定性的路径白名单。也就是说，PR #21673 堵住的是「只读内置工具绕过分类器直接越界」的漏洞，并不等于操作系统级别的只读文件系统隔离；真正跑不可信仓库时，仍需配合 `--sandbox`（Docker / Podman / bubblewrap）做内核层限制。

第二，**`WorkspaceContext` 的路径解析带内存 FIFO 缓存**。源码注释里明确说明，`resolvedPathCache` 会把每次 `resolveWorkspacePath` 的结果缓存下来，把高频工具轮次里的 8 次以上系统调用降到 1 次；但如果同一个会话中途有人把工作区里的某个 symlink 原地改指到了外部路径，缓存会短暂保留旧映射。正常开发场景无感，做安全边界评估时值得心里有数。

第三，**非交互拒绝时的退出码仍是 `0`**。实测里所有被 0.31.0 拒掉的 `-p` 用例进程退出码全为 `0`——因为拒绝是作为 `tool` 错误结果交回给模型继续收尾，而不是把整个 CLI 进程强杀。如果你的 CI 流水线依赖 `qwen -p --approval-mode auto` 读取外部构建产物，升级后不要指望靠 `$? != 0` 自动报错，建议先排查命令是否需要补 `--include-directories`，并在自动化断言里配合 `-o stream-json` 检查工具失败事件。

## SSE 读空闲看门狗与弱网 `Last-Event-ID` 续传（#21606）

第二个值得深挖的改动是 [PR #21606](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21606)。[3] 很多人光看标题容易误以为这是改了 `qwen -p` 调大模型 API 的流式超时，其实不是。核对 PR 文件清单和源码后可以明确：这套机制跑在 **`@qwen-code/sdk`（daemon 传输层）与 Web Shell 客户端**，负责解决 CLI daemon（`qwen serve`）或托管会话在弱网、切换 Wi-Fi、笔记本合盖或移动端切后台后，SSE 连接陷入「TCP 半开静默卡死（silent half-open）」的问题。

按设计文档与 `packages/sdk-typescript/src/daemon/sse.ts` 源码，它的工作方式很清晰：

- 服务端（`qwen serve`）原有的心跳频率不变，仍是每 15 秒发一行 SSE 注释帧 `: heartbeat\n\n`。
- 客户端 `parseSseStream` 新增读空闲看门狗，默认阈值 `DEFAULT_SSE_READ_IDLE_TIMEOUT_MS = 45_000`（正好是 15 秒心跳的 3 倍；显式传 `0` 可关闭）。只要底层流收到任何非空字节——包括纯注释心跳——就重置计时器并触发 `onActivity` 回调。
- 一旦连续 45 秒一个字节都没收到，看门狗主动取消卡住的 reader 并抛出 `DaemonSseIdleTimeoutError`。作者刻意没有让它继承 `DaemonTransportClosedError`，而是单独加上 `retryable = true` 与跨 realm 的 `Symbol.for` 品牌判定——这样消费方能把「非 SSE 上游导致的格式错误（`SseFramingError`）」「全局断连」和「单条流静默超时」干净拆开，不至于因为某一条 SSE 套接字假死就把终端 WebSocket 一起踢掉或直接弹全局故障页。
- 上层传输拿到该可重试异常后，用已消费到的最新事件游标带上 `Last-Event-ID` 请求头重连，服务端从断点之后增量补发，避免丢消息也不重复渲染。多路复用连接还会把 `onActivity` 时间戳往上透传，当页面切回前台且发现连接已静默超过 20 秒，主动平滑重建流。

<svg viewBox="0 0 880 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="SSE 读空闲看门狗与 Last-Event-ID 断点续传时序图" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="340" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">PR #21606：SSE 读空闲看门狗与 Last-Event-ID 增量续传时序</text>
  <rect x="44" y="54" width="210" height="36" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="149" y="77" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">SDK / Web Shell (parseSseStream)</text>
  <rect x="610" y="54" width="220" height="36" rx="6" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="720" y="77" fill="#f3e8ff" font-size="13" font-weight="600" text-anchor="middle">qwen serve / Managed SSE 端</text>
  <line x1="149" y1="90" x2="149" y2="322" stroke="#475569" stroke-width="1.5" stroke-dasharray="4 4"/>
  <line x1="720" y1="90" x2="720" y2="322" stroke="#475569" stroke-width="1.5" stroke-dasharray="4 4"/>
  <line x1="720" y1="116" x2="159" y2="116" stroke="#22c55e" stroke-width="2"/>
  <polygon points="159,111 149,116 159,121" fill="#22c55e"/>
  <text x="435" y="110" fill="#86efac" font-size="12" text-anchor="middle">id: 101  data: {"v":1,"id":101,...}（更新游标 cursor = 101）</text>
  <line x1="720" y1="150" x2="159" y2="150" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="6 3"/>
  <polygon points="159,145 149,150 159,155" fill="#38bdf8"/>
  <text x="435" y="144" fill="#7dd3fc" font-size="12" text-anchor="middle">每 15s 发送 : heartbeat

 → 触发 onActivity()，重置 45s 看门狗</text>
  <rect x="275" y="172" width="320" height="32" rx="6" fill="#450a0a" stroke="#ef4444" stroke-width="1.2"/>
  <text x="435" y="193" fill="#fecaca" font-size="12" font-weight="600" text-anchor="middle">网络切换 / NAT 静默断连：连续 45s 零字节到达</text>
  <rect x="28" y="216" width="242" height="44" rx="6" fill="#451a03" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="149" y="235" fill="#fef3c7" font-size="12" font-weight="600" text-anchor="middle">看门狗取消卡死 reader</text>
  <text x="149" y="252" fill="#fde68a" font-size="11" text-anchor="middle">抛出 DaemonSseIdleTimeoutError</text>
  <line x1="149" y1="280" x2="710" y2="280" stroke="#f59e0b" stroke-width="2"/>
  <polygon points="710,275 720,280 710,285" fill="#f59e0b"/>
  <text x="435" y="274" fill="#fde047" font-size="12" font-weight="600" text-anchor="middle">立刻重连：GET /events  +  Header: Last-Event-ID: 101</text>
  <line x1="720" y1="308" x2="159" y2="308" stroke="#22c55e" stroke-width="2"/>
  <polygon points="159,303 149,308 159,313" fill="#22c55e"/>
  <text x="435" y="302" fill="#86efac" font-size="12" text-anchor="middle">增量补发 id: 102（不断层、不触发全局 outage 弹窗）</text>
</svg>

为了验证这套看门狗不是纸面设计，我在沙盒里安装了对应的 `@qwen-code/sdk@0.1.60`，直接导入真实的 `parseSseStream`、`DEFAULT_SSE_READ_IDLE_TIMEOUT_MS` 与 `DaemonSseIdleTimeoutError`，对着本地 Node.js mock SSE 服务器跑了三组实测（把测试超时缩到 500 ms 方便快速验证）：

![@qwen-code/sdk@0.1.60 parseSseStream 三组实测：卡死流触发看门狗、纯心跳流不误判、Last-Event-ID 断点续传](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/sse-watchdog-last-event-id.webp)

- **Test A（静默卡死流）**：服务端推完 `id: 1` 后保持连接不发任何字节。`parseSseStream` 在 **509 ms** 准确抛出 `DaemonSseIdleTimeoutError`（`isInstance=true`、`retryable=true`、`timeoutMs=500`），提示 `SSE stream idle timeout after 500ms with no bytes received`。
- **Test B（纯心跳保活流）**：服务端推完 `id: 1` 后每隔 180 ms 发一次 `: heartbeat\n\n`（共 6 次），最后补发 `id: 2` 并关闭流。总耗时 **1260 ms**——超过 500 ms 超时阈值的 2.5 倍——`activityCount` 记录到 8 次活动，`errCaught` 为 `null`，两条事件完整收到，零误判。
- **Test C（超时重连带 `Last-Event-ID`）**：首轮收到 `id: 101` 后服务端故意卡死，客户端捕获 `DaemonSseIdleTimeoutError` 后中止旧请求、携带 `Last-Event-ID: 101` 重连，服务端只补发 `id: 102`，客户端最终无损拼出 `[101, 102]`。

需要如实交代未测边界：PR #21606 同时在 Web Shell 浏览器端改造了 `DaemonAvailability` 的 `offline`/`online` 状态机（离线停止后台轮询、恢复在线立刻取消重连退避）、渐进式健康探测超时（`[6_000, 10_000, 15_000]` ms，稳态健康检查改为单跳 `GET /health`）以及 5 种语言的 `DaemonConnectionBanner.tsx` 离线横幅。这部分浏览器 UI 与网络切换交互受限于无头沙盒，仅做了源码与设计文档核对，未在真实浏览器中拉起实测。

## 全文本会话内容搜索的真实落点（#21418）

发布说明里另一项很抓眼球的是「全文本会话内容搜索」（[PR #21418](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21418)）。[4] 不少 CLI 用户看到标题第一反应是去敲 `qwen sessions search`，或者期待本地 `qwen serve` 多出一个搜索 API。

我把 0.30.9 和 0.31.0 都实际跑了一遍，结论很明确：

1. **CLI 没有新增搜索子命令**：两个版本的 `qwen sessions --help` 完全一致，都只有 `list`、`ps`、`controllers`、`compact`、`recover-writer` 五个子命令，`qwen sessions list` 也没有新增全文查询参数。
2. **独立 Node.js 版 `qwen serve` 也不提供该端点**：我用 `qwen serve --port 0 --hostname 127.0.0.1` 启动了 0.31.0 的独立 daemon（`mode=http-bridge`），实测 `GET /health` 返回 `200 OK {"status":"ok"}`，而向新端点 `POST /api/agent/web-shell/v1/sessions/search` 发 JSON 请求直接返回 `404 Not Found`。

原因在 PR #21418 的代码里写得明明白白：`packages/cli/src/serve/capability-parity.ts` 直接把 `'SESSION_SEARCH'` 加进了 `MANAGED_ONLY_NOT_A_GAP` 集合。也就是说，全文本会话内容搜索是 **Managed Agent Java 控制面（`qwen serve --managed`）与 Web Shell** 的专属能力，OpenAPI 契约（`managed-agent-public-api.openapi.json`）从 `1.152.0` 升到了 `1.153.0`。按 `ApiModels.java` 源码，请求体支持 `query`、`archiveState`、`workspaceId`、`unassignedOnly`、`limit`，响应返回 `{ data: [{ session, match: { field, snippet, matchStart, matchEnd, role } }], truncated }`，并附带 UTF-16 偏移量给前端高亮命中片段——此前仅能按会话标题过滤，现在可以直接穿透到用户和助手的历史消息正文。本次沙盒未部署完整 Java Managed Agent 集群，因此 SQL 检索与片段高亮仅做源码与契约核对。

## 实验性 MCP Events（#21630）与另外两项服务端更新

除了上面三件大事，0.31.0 还有三个值得记一笔的变化，其中前两项我做了本地实测验证：

![qwen serve 0.31.0 搜索端点 404 边界、--managed-db-* 参数与 experimental.mcpEvents 工具注册实测](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/serve-search-and-mcp-events.webp)

### 1. 实验性 MCP Events（#21630）：仅交互 TUI 可见，YOLO 下硬拒绝

[PR #21630](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21630) 为交互终端引入了基于 SEP-3415 的 MCP Events 订阅能力，默认关闭，开关是 `~/.qwen/settings.json` 里的 `experimental.mcpEvents: true`。[5] 我在 0.31.0 上对着 mock LLM 实测了四种组合下的注册工具列表：

- `-p` 非交互模式，`mcpEvents: false`：工具总数 8，无事件工具；
- `-p` 非交互模式，`mcpEvents: true`：工具总数仍是 8，**不注册任何事件工具**；
- `-i` 交互 PTY，`mcpEvents: false`：工具总数 14，无事件工具；
- `-i` 交互 PTY，`mcpEvents: true`：工具总数增至 16，多出 **`mcp_events`**（支持 `list` / `read`）和 **`subscribe_mcp_event`** 两个工具。

从 `mcp-event-tools.ts` 与 PR 说明看，Qwen Code 对事件订阅的安全边界卡得很死：每一次订阅都必须经过人工确认（任何权限规则或审批模式都跳不过），YOLO 和 plan 模式直接拒绝订阅，中途切到 YOLO 会立刻停掉所有活跃订阅，子代理和 teammate 也拿不到这两个工具；订阅作为后台任务挂载在后台任务视图里并标记 `[mcp events]`，自带超时上限与最多 100 次唤醒通知的刹车，未读缓冲区满时会暂停拉取而不是静默丢事件；事件到达时只发一条仅含描述和未读数的短通知唤醒空闲会话，真实 payload 必须由模型显式调 `mcp_events`（`action: "read"`）并被标成不可信数据。此前我们在 [OpenCode 2.4 自动任务与 MCP Events 实测](/cn/blog/opencode-2-4-automations-mcp-events/) 里聊过事件驱动 Agent 的唤醒风险，Qwen Code 这次直接把「非交互禁用 + YOLO 禁订 + payload 隔离读取」写进初始实现，起步姿势比盲目放开稳妥得多。

### 2. Managed Local 支持 MySQL 8+（#21277）与虚拟线程调度（#21534）

- **MySQL 8+ 托管后端（[PR #21277](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21277)）**：实测对比 0.30.9 与 0.31.0 的 `qwen serve --help`，0.30.9 完全没有数据库参数，0.31.0 新增了 `--managed-db-url`、`--managed-db-username`、`--managed-db-password`、`--managed-db-password-file`（以及对应 `QWEN_MANAGED_LOCAL_DB_*` 环境变量与 `managed.database.*` 配置项，文档也明确提醒尽量用环境变量或权限受限的密码文件，避免把密码暴露在进程列表里）。不配置时默认保持零配置的内嵌 H2 文件库，方便单机用户零门槛跑起来，需要多实例或持久化审计时再切 MySQL 8+。[6]
- **Java 21 虚拟线程与线程池隔离（[PR #21534](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21534)，仅源码核对）**：Managed Agent 的 Java runtime-broker 把原先挤在单线程里的协调定时器回调派发到命名的 Java 21 虚拟线程，同时把长生命周期的本地 worker stdout 抽干隔离到独立的 256 槽位平台线程池（旧版硬顶 64 槽位容易触发 503，且隔离出来能避免静默 worker 长时间占着虚拟线程载体），快速探测也从慢启动池拆出独立的 64 槽位池。纯本机跑 CLI 的开发者感知不到，对部署多租户 Managed Agent 服务的团队才是真利好。[7]

## 同周横向对照：三家 Harness 都在补哪类权限暗角？

把时间拉到 2026 年 12 月中下旬这一周，把 Qwen Code 0.31.0、Claude Code 2.1.348/2.1.352 与 Codex CLI 0.179.0 摆在一张桌上，会发现一个非常一致的工程转向：三家不再只盯着「模型直接喊出危险命令」这种表面拦截，而是在集体修补**半自动/审批降级路径里的权限暗角**。

<svg viewBox="0 0 880 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="同周三家 Agent Harness 权限边界收紧对照图" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="280" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">2026-12 同周横向对照：三家 Agent Harness 各自堵上的权限暗角</text>
  <rect x="24" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="40" y="82" fill="#7dd3fc" font-size="14" font-weight="700">Qwen Code 0.31.0</text>
  <text x="40" y="102" fill="#94a3b8" font-size="11.5">PR #21673 · 读边界倒挂</text>
  <line x1="40" y1="114" x2="272" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="40" y="136" fill="#e2e8f0" font-size="12">• 堵住 AUTO 模式静默读工作区外</text>
  <text x="40" y="158" fill="#e2e8f0" font-size="12">• 覆盖 5 个读工具 + realpath</text>
  <text x="40" y="180" fill="#e2e8f0" font-size="12">• 交互隐藏 always-allow，-p 拒</text>
  <text x="40" y="202" fill="#e2e8f0" font-size="12">• 合法出口：--include-directories</text>
  <text x="40" y="238" fill="#38bdf8" font-size="11" font-weight="600">焦点：防止只读通道绕过工作区隔离</text>
  <rect x="308" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="324" y="82" fill="#d8b4fe" font-size="14" font-weight="700">Claude Code 2.1.348 / .352</text>
  <text x="324" y="102" fill="#94a3b8" font-size="11.5">rm 替身 + MCP 单参数规则</text>
  <line x1="324" y1="114" x2="556" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="324" y="136" fill="#e2e8f0" font-size="12">• PATH 首位置 rm 替身拦子进程</text>
  <text x="324" y="158" fill="#e2e8f0" font-size="12">• 拦脚本 / xargs / subprocess 删 ~</text>
  <text x="324" y="180" fill="#e2e8f0" font-size="12">• 2.1.352 新增 MCP 单参数 deny/ask</text>
  <text x="324" y="202" fill="#e2e8f0" font-size="12">  例：create_pr(repo:acme*)</text>
  <text x="324" y="238" fill="#c084fc" font-size="11" font-weight="600">焦点：运行时替身 + 细粒度工具入参</text>
  <rect x="592" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#22c55e" stroke-width="1.5"/>
  <text x="608" y="82" fill="#86efac" font-size="14" font-weight="700">Codex CLI 0.179.0</text>
  <text x="608" y="102" fill="#94a3b8" font-size="11.5">PR #67933 · #68036</text>
  <line x1="608" y1="114" x2="840" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="608" y="136" fill="#e2e8f0" font-size="12">• 沙箱内失败后去沙箱重试，必须</text>
  <text x="608" y="154" fill="#e2e8f0" font-size="12">  走独立的新一轮人工审批 (#67933)</text>
  <text x="608" y="178" fill="#e2e8f0" font-size="12">• 通过 symlink 别名访问目录时，</text>
  <text x="608" y="196" fill="#e2e8f0" font-size="12">  保留只读沙箱限制 (#68036)</text>
  <text x="608" y="238" fill="#4ade80" font-size="11" font-weight="600">焦点：防审批复用升级与符号链接逃逸</text>
</svg>

先看 Claude Code：我们在前几天的 [Claude Code 2.1.348 实测](/cn/blog/claude-code-2-1-348-rm-home-guard-compact-hooks/) 里验证过，它在 2.1.347/2.1.348 给 Bash 放了一个排在 PATH 第一位的 `rm` 替身，把原本静态规则拦不住的脚本内 `rm`、`xargs rm` 和 Python `subprocess` 删家目录动作兜住了；紧接着 2.1.352 又在配置里补上了**单个 MCP 工具参数的 `deny`/`ask` 规则**（例如 `mcp__github__create_pull_request(repo:acme*)`），不再被迫对整个 MCP 工具「要么全放要么全禁」。[8]

再看 Codex CLI 0.179.0：我们在更早的 [Codex CLI 0.174 审批与沙箱实测](/cn/blog/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/) 里分析过它的审批与沙箱分层，而 0.179.0 补上了两个非常尖锐的边界——[PR #67933](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0) 要求「沙箱内执行失败后改用无沙箱重试」必须重新获取一次独立审批，不能复用先前的沙箱内批准；[PR #68036](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0) 则确保通过 symlink 别名访问目录时依然保留只读沙箱约束。[9]

把这三者合起来看，趋势再清楚不过：Agent Harness 的权限模型正在从「按工具名粗放开关」进化到「**解析真实路径（含 symlink）+ 区分单次与永久授权 + 禁止审批跨权限级复用**」。具体到 Qwen Code 0.31.0，这次改动不是加新噱头，而是把 `auto` 模式真正拉回到了「不弱于 `default`」的安全基线上。对日常在本地开 `auto` 模式、或者在 CI 里跑 `qwen -p` 的团队来说，这是一个值得立刻升级的版本——升级前唯一要做的，是翻一遍自己的无人值守脚本，看看有没有隐式读兄弟目录或 `/tmp` 的地方，提前补上 `--include-directories` 就够了。

### 附：本地离线复现边界说明

本文所有标明「实测」的结论均在 Debian 13、Node v26.9.0 的隔离沙盒中跑出：`@qwen-code/qwen-code@0.30.9`、`0.31.0` 与 `@qwen-code/sdk@0.1.60` 均局部安装在临时目录，未改动全局环境；每次 CLI 调用均使用独立临时 `HOME` 与临时工作区，由本地 mock OpenAI-compatible SSE 服务器返回确定性的 `tool_calls`，全程零真实凭证、零外部 API 请求。相对地，Web Shell 浏览器端的离线横幅与切屏恢复、Managed Agent Java 后端的全文 SQL 检索以及 Java 21 虚拟线程调度在本次沙盒中未起完整浏览器或 Java 集群，对应段落均已明确标为源码与 OpenAPI 契约核对，不把源码推导混写成线上实测。

---

### 参考资料

1. Qwen Code v0.31.0 Release Notes（2026-12-22）：[GitHub Release v0.31.0](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Freleases%2Ftag%2Fv0.31.0)
2. Qwen Code PR #21673（AUTO 模式跨工作区读文件拦截）：[QwenLM/qwen-code#21673](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21673)
3. Qwen Code PR #21606（SSE 读空闲看门狗与弱网连接恢复）：[QwenLM/qwen-code#21606](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21606)
4. Qwen Code PR #21418（Managed Agent 全文本会话内容搜索端点与 Web Shell 片段）：[QwenLM/qwen-code#21418](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21418)
5. Qwen Code PR #21630（交互式 TUI 实验性 MCP Events）：[QwenLM/qwen-code#21630](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21630)
6. Qwen Code PR #21277（`qwen serve --managed` 可选 MySQL 8+ 数据库支持）：[QwenLM/qwen-code#21277](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21277)
7. Qwen Code PR #21534（Managed Agent runtime-broker 虚拟线程调度与读线程池隔离）：[QwenLM/qwen-code#21534](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21534)
8. Claude Code v2.1.352 Release Notes（MCP 工具单参数 deny/ask 规则）：[anthropics/claude-code v2.1.352](/go/?to=https%3A%2F%2Fgithub.com%2Fanthropics%2Fclaude-code%2Freleases%2Ftag%2Fv2.1.352)
9. Codex CLI rust-v0.179.0 Release Notes（#67933 去沙箱重试独立审批、#68036 symlink 只读保护）：[openai/codex rust-v0.179.0](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0)
