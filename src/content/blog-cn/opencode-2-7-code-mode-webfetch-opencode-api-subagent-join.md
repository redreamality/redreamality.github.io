---
title: "OpenCode 2.7 实测：webfetch 退出独立工具清单，Code Mode 直接调内部 API，子 agent 后台任务不再各自为战"
description: "OpenCode 2.7.0 删掉了独立 webfetch 工具，把网页抓取和内部控制面 API 调用统一收进 Code Mode 的 fetch()，新增 opencode_api 权限并把 subagent_join、10 分钟 shell 超时和 compaction_jobs 全部转为默认常开。本文在隔离环境中逐项对比 v2.6.7 与 v2.7.0，实测工具清单变化、权限边界与升级踩坑，并横向对照 Claude Code、Codex CLI 与 pi 的不同路线。"
author: Remy
pubDate: 2026-12-30T09:30:00+08:00
lang: zh
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - opencode
  - security
series: agent-harness
---

**结论先说：** OpenCode 2.7.0 是一次把「分散工具」向「Code Mode 统一执行面」收口的版本。[1] 它做了三件直接影响现有配置的事。第一，独立的 `webfetch` 工具被彻底删除，网页抓取统一走 Code Mode 里的 `fetch()`（仍然受 `webfetch` 权限规则管辖），内置 `explore` agent 因此默认开放了 `execute`；但如果你有自定义 agent 禁用了 `execute`，升级后它会直接失去抓网页的能力。[2][4] 第二，Code Mode 现在默认可以用 `fetch("opencode:///api/...")` 调用白名单里的 OpenCode 内部 API，走独立的 `opencode_api` 权限而非旧的 `shell` 规则——内置 `plan` 默认拒绝它，但如果你以前只靠 `shell: "opencode api*" -> deny` 来锁控制面，升级后 `opencode://` 会直接绕过那条旧规则。[5][6][7][8] 第三，`subagent_join`、`codemode_shell_timeout`、`opencode_api`、`compaction_jobs` 和 `litellm_gateways` 五个实验开关全部毕业为常开，配置文件里残留的 `experimental.<flag>: false` 会被直接忽略。[9][10][11]

| 你现在的情况 | 该做什么 |
| --- | --- |
| 准备升级 | 执行 `opencode upgrade`，或直接安装 GitHub Release `v2.7.0`。需要确认自定义 agent 与权限规则是否受影响。[1] |
| 有自定义 agent 写了 `execute: deny`，又需要抓网页 | 2.7.0 删了独立 `webfetch`，这类 agent 既没有 `webfetch` 也没有 `execute`，无法直接抓 URL。要么放开 `execute` 并配合细粒度权限，要么保留限制。 |
| 之前用 `shell` 规则拦 `opencode api*` | 立刻补一条 `{ "action": "opencode_api", "resource": "*", "effect": "deny" }`（或按路由细分如 `POST /api/session`）。旧的 `shell` 规则拦不住 `fetch("opencode:///api/...")`。 |
| 在 `opencode.json` 里写过 `experimental.subagent_join: false` 或 `experimental.opencode_api: false` | 删掉这些无效开关。五个特性已毕业常开，`false` 不会生效；需要控管权限请改写 `permissions`。 |
| 脚本里用 `opencode api GET ... > file` 下载文件 | 2.7.0 在非 TTY stdout 下不再自动追加尾随 `\n`。原来为了抵消多出来的 1 字节换行而做的截断处理可以去掉。[16] |
| 同一仓库有人用大写 HTTPS、有人用无用户名 SCP remote | 2.7.0 会把它们归一化到同一个项目 ID，历史会话和权限自动迁移，不需要手动合并。[15] |
| 接了自建代理网关，靠自定义 `headers` 覆盖 `Authorization` 或 `Content-Type` | 2.7.0 起 provider/model 级的 `headers` 按大小写不敏感真正覆盖默认认证头与 `content-type`，不再被内置 `apiKey` 顶掉。[17] |

## 独立 `webfetch` 下线：为什么收进 Code Mode，谁会受影响

OpenCode 2.7.0 的 PR #75741 删掉了独立的 `webfetch` 工具、内置的 HTML-to-Markdown 转换实现，以及不再使用的 `htmlparser2` 依赖。[2] 网页抓取并没有消失，而是统一交给 Code Mode 里的全局 `fetch()`。这一步背后的思路很直接：模型在 Code Mode 里拿到响应后，本来就可以用几行脚本提取正文、解析 JSON、拼分页请求或者过滤噪音，单独维护一套带固定 Markdown 转换逻辑的 `webfetch` 工具，既多占工具定义上下文，又限制了调用方式。

不过，把 `webfetch` 收进 `execute` 之后，工具目录立刻发生了连锁变化。实测对比 v2.6.7 与 v2.7.0 发给模型的真实工具列表可以看到三处清晰差异：

- **`build` agent**：从 12 个工具缩减为 11 个，`webfetch` 消失，其余工具保持不变。
- **`explore` agent**：工具总数仍是 6 个，但组合变了——v2.6.7 里是 `glob, grep, read, shell, webfetch, websearch`（没有 `execute`）；v2.7.0 里 `webfetch` 退出，同时 PR #77063 给 `explore` 默认补上了 `{ "action": "execute", "resource": "*", "effect": "allow" }`，工具清单变成 `glob, grep, read, shell, websearch, execute`。[4] 如果不给 `explore` 开 `execute`，这个专职探索与调研的内置子 agent 升级后就会彻底失去抓取外部文档的能力。
- **禁用 `execute` 的自定义 agent**：在 v2.6.7 中，一个配置了 `execute: deny` 的自定义 agent 仍能拿到包括 `webfetch` 在内的 32 个工具，依然可以直接抓网页；到了 v2.7.0，同一份配置下工具数降为 30 个，`webfetch` 和 `execute` 同时缺席，agent 无法直接发起 HTTP 抓取。

![v2.6.7 与 v2.7.0 在 build、explore 与禁用 execute 的自定义 agent 下的工具清单对比](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/01-tool-catalog-diff.webp)
*图 1：隔离环境下捕获的真实工具定义对比。`build` 移除了 `webfetch`，`explore` 用 `execute` 替代 `webfetch`，自定义 `noexec` agent 升级后失去直接抓 URL 的能力。[2][4]*

这里有一个容易误解的地方：删掉的是 **`webfetch` 工具**，不是 **`webfetch` 权限动作**。在 `packages/core/src/codemode/fetch.ts` 中，Code Mode 的 `fetch()` 发起普通 HTTP/HTTPS 请求前，依然调用 `permission.assert({ action: "webfetch", resources: [url], ... })`，而且遇到 3xx 重定向时会逐跳手动跟随并对每一个跳转目标 URL 重新做 `webfetch` 的 `deny` 检查（最多 20 跳，拒绝带用户名密码的 URL 和 `file://` 协议）。[2]

实测也能直接印证这一点：在 `opencode.json` 中配置 `{ "action": "webfetch", "resource": "*", "effect": "deny" }` 后，无论是 v2.6.7 还是 v2.7.0，Code Mode 脚本执行 `await fetch("http://127.0.0.1:<port>/hello")` 都会立即抛出 `Error: Permission denied: webfetch`。你原本针对外网域名写的 `webfetch` 放行或拦截规则不需要推倒重来。

同时，PR #75480 将 Code Mode 内置的脚本运行时 `psychoscript` 从 `0.20.0` 升级到 `0.21.0`，补齐了 `AbortController`、`AbortSignal` 和 `DOMException`，并把 `fetch(url, { signal })` 桥接到了宿主环境。[3] 在 v2.6.7 的 Code Mode 里调用 `AbortSignal.timeout(80)` 会直接报 `ReferenceError: Unknown identifier 'AbortSignal'`；而在 v2.7.0 里，面对一个需要 3 秒才返回的慢接口，`AbortSignal.timeout(80)` 会干净地中断请求并返回 `TimeoutError: The operation timed out.`。顺带一提，如果不传 `signal`，Code Mode 的 `fetch()` 默认也会套上一个 30 秒的 `AbortSignal.timeout(30_000)` 并与当前执行上下文的取消信号合并，避免单次卡死的请求把整个轮次拖死。

![Code Mode fetch 的 webfetch 权限拦截与 AbortSignal.timeout 实测对比](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/02-fetch-webfetch-abort.webp)
*图 2：`webfetch: deny` 在两个版本中均能拦住 Code Mode `fetch()`；`AbortSignal.timeout(80)` 在 v2.6.7 报未定义，在 v2.7.0 正常触发 `TimeoutError`。[2][3]*

## Code Mode 直连内部 API：`opencode://` 白名单与 `opencode_api` 权限网关

如果说删掉 `webfetch` 是清理历史包袱，那把 `fetch("opencode:///api/...")` 正式转正（PR #76688、#76081、#77067、#77072）就是 OpenCode 2.7.0 最有意思的架构变化。[5][6][7][8]

过去，模型想在脚本里查询或操作 OpenCode 自身状态（例如列出活跃会话、发一条子会话消息、查询后台任务或管理 worktree），常见做法是通过 `shell` 调 `opencode api ...` CLI 命令，再解析标准输出。这样做有两个毛病：一是绕了一圈子进程和终端解析，二是权限只能粗暴地挂在 `shell` 规则上——一旦你在策略里放行了 `shell`，模型就能调任何 API 路由；反过来，想按 HTTP 方法和路由做精细管控又很难写准。

2.7.0 把这件事搬进了 Code Mode 的 `fetch()`，并在请求真正打到内置 API 之前立了四道关卡：

<figure class="not-prose my-6"><svg viewBox="0 0 700 320" role="img" aria-label="OpenCode v2.6.7 独立工具链与 v2.7.0 Code Mode 统一 fetch 权限网关对比" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:700px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="12" y="24" font-size="15" font-weight="bold" fill="currentColor">v2.6.7 分散入口 vs v2.7.0 Code Mode 统一 fetch() 权限网关</text><rect x="12" y="44" width="208" height="256" rx="6" fill="#64748b" fill-opacity="0.10" stroke="#64748b" stroke-opacity="0.45"/><text x="24" y="66" font-size="13" font-weight="bold" fill="currentColor">v2.6.7（分散路径）</text><rect x="24" y="82" width="184" height="54" rx="4" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.5"/><text x="34" y="102" font-size="12" font-weight="bold" fill="currentColor">独立 webfetch 工具</text><text x="34" y="120" font-size="10.5" fill="currentColor" fill-opacity="0.85">内置 HTML→MD，走 webfetch 权限</text><rect x="24" y="150" width="184" height="58" rx="4" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.5"/><text x="34" y="170" font-size="12" font-weight="bold" fill="currentColor">shell 调 opencode api</text><text x="34" y="188" font-size="10.5" fill="currentColor" fill-opacity="0.85">仅受 shell 规则约束，无路由粒度</text><rect x="24" y="222" width="184" height="62" rx="4" fill="#ef4444" fill-opacity="0.10" stroke="#ef4444" stroke-opacity="0.45"/><text x="34" y="242" font-size="12" font-weight="bold" fill="currentColor">opencode:// 默认关闭</text><text x="34" y="260" font-size="10.5" fill="currentColor" fill-opacity="0.85">需实验标志开启；explore 无 execute</text><line x1="226" y1="172" x2="256" y2="172" stroke="currentColor" stroke-opacity="0.5" stroke-width="2"/><polygon points="256,167 266,172 256,177" fill="currentColor" fill-opacity="0.6"/><rect x="272" y="44" width="416" height="256" rx="6" fill="#10b981" fill-opacity="0.08" stroke="#10b981" stroke-opacity="0.45"/><text x="286" y="66" font-size="13" font-weight="bold" fill="currentColor">v2.7.0（Code Mode 统一 fetch() 网关）</text><rect x="286" y="82" width="130" height="74" rx="4" fill="#3b82f6" fill-opacity="0.14" stroke="#3b82f6" stroke-opacity="0.55"/><text x="296" y="104" font-size="12" font-weight="bold" fill="currentColor">http(s):// URL</text><text x="296" y="122" font-size="10.5" fill="currentColor" fill-opacity="0.85">→ webfetch 权限</text><text x="296" y="138" font-size="10.5" fill="currentColor" fill-opacity="0.85">→ 逐跳重定向检查</text><text x="296" y="152" font-size="10.5" fill="currentColor" fill-opacity="0.85">→ AbortSignal 支持</text><rect x="286" y="170" width="130" height="114" rx="4" fill="#8b5cf6" fill-opacity="0.14" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="296" y="192" font-size="12" font-weight="bold" fill="currentColor">opencode:///api/...</text><text x="296" y="210" font-size="10.5" fill="currentColor" fill-opacity="0.85">仅限空 host + /api/</text><text x="296" y="226" font-size="10.5" fill="currentColor" fill-opacity="0.85">禁止 auth_token 参数</text><text x="296" y="242" font-size="10.5" fill="currentColor" fill-opacity="0.85">禁止 HEAD / OPTIONS</text><text x="296" y="258" font-size="10.5" fill="currentColor" fill-opacity="0.85">剥离敏感认证请求头</text><line x1="416" y1="226" x2="444" y2="226" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8"/><polygon points="444,221 452,226 444,231" fill="currentColor" fill-opacity="0.6"/><rect x="454" y="82" width="220" height="202" rx="4" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="466" y="104" font-size="12" font-weight="bold" fill="currentColor">opencode:// 四道硬门禁</text><text x="466" y="126" font-size="10.5" fill="currentColor" fill-opacity="0.9">1. 路由白名单（CodeModeApi.allowed）</text><text x="466" y="142" font-size="10" fill="currentColor" fill-opacity="0.75">   非白名单如 GET /api/fs/read 直接拒</text><text x="466" y="164" font-size="10.5" fill="currentColor" fill-opacity="0.9">2. 会话提权拦截</text><text x="466" y="180" font-size="10" fill="currentColor" fill-opacity="0.75">   写会话 body 含 permissions 直接拒</text><text x="466" y="202" font-size="10.5" fill="currentColor" fill-opacity="0.9">3. 跨目录 external_directory 检查</text><text x="466" y="218" font-size="10" fill="currentColor" fill-opacity="0.75">   检查 query、header、body 全部目录</text><text x="466" y="240" font-size="10.5" fill="currentColor" fill-opacity="0.9">4. opencode_api 权限匹配</text><text x="466" y="256" font-size="10" fill="currentColor" fill-opacity="0.75">   按「METHOD /path」匹配；plan 默认 deny</text><text x="466" y="274" font-size="10" fill="currentColor" fill-opacity="0.75">   保存授权按模板如 POST /api/session</text></svg></figure>

拆开源码和实测结果，这四道门禁的边界比表面看起来严谨得多：

1. **URI 规范化与方法收口**：只允许 `opencode:///api/...` 这种空 host 形式（留着 `opencode://<host>/` 给未来跨服务器调用），路径里拒绝反斜杠、分号、双斜杠和多余的百分号编码，拒绝 `?auth_token=` 查询参数，并剥离敏感请求头。HTTP 方法只允许 `GET / POST / PUT / PATCH / DELETE`——源码注释明确写出了为什么禁掉 `HEAD` 和 `OPTIONS`：OpenCode 的 `HttpRouter` 会把 `HEAD` 自动路由给 `GET`，如果放行 `HEAD`，就会绕过针对 `GET ...` 的 `opencode_api` 拒绝规则。[6]
2. **精选路由白名单（`CodeModeApi.allowed`）**：并不是所有 OpenAPI 路由都对 `opencode://` 开放。白名单只收录会话管理（`/api/session*`）、后台任务与 automation、位置/项目/worktree/VCS、模型/provider/MCP/plugin 只读查询与连接、以及生成媒体接口。实测在 v2.7.0 中调用 `fetch("opencode:///api/fs/read?path=/etc/hostname")`，甚至走不到权限弹窗，直接被白名单拒掉：`Error: opencode:// does not expose GET /api/fs/read.`。
3. **禁止写会话时夹带 `permissions`**：对 `POST /api/session` 等会话写入接口，如果 JSON body 里包含 `permissions` 字段，直接报错 `Error: opencode:// cannot set session permissions.`，防止受限 agent 通过新建一个高权限子会话来提权。
4. **跨目录 `external_directory` 检查与 `opencode_api` 路由级权限**：PR #77067 会把 query 参数 `location[directory]`、请求头 `x-opencode-directory` 以及 JSON body 里的 `location.directory` / `directory` / `canonical` 全部收集去重，逐个过一遍 `external_directory` 权限检查，避免在多个字段里塞不同目录「夹带过关」。[7] 最后才走 `opencode_api` 权限校验，资源格式为 `METHOD /api/path`，持久化保存的批准模式则是带通配符的路由模板（例如 `GET /api/session/*` 或 `POST /api/session`）。内置 `plan` agent 在 PR #77072 中新增了默认的 `{ "action": "opencode_api", "resource": "*", "effect": "deny" }`，防止只读的规划模式通过内部 API 改会话状态或建 worktree。[8]

![Code Mode fetch opencode:///api/... 默认开启、plan 默认拒绝、非白名单与提权拦截实测](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/03-opencode-api-guards.webp)
*图 3：v2.6.7 默认关闭 `opencode://`；v2.7.0 中 `build` 可直接调 `GET /api/info`，`plan` 被默认 `opencode_api: deny` 拦截，非白名单路由和带 `permissions` 的建会话请求均被硬拦截。[5][8]*

但升级时有一处非常容易踩空的盲区。如果一个团队在 v2.6.x 时代写了 `{ "action": "shell", "resource": "opencode api*", "effect": "deny" }`，用来阻止 agent 调 OpenCode 自己的控制面接口，这条规则在 v2.7.0 下**只拦得住 `tools.shell`，拦不住 `fetch("opencode:///api/...")`**。实测同一份配置下，`tools.shell({ command: "opencode api GET /api/info" })` 返回 `Permission denied: shell`，紧接着同一段脚本里的 `fetch("opencode:///api/info")` 却直接返回 `200`。只要你的安全基线限制了 `shell` 或跑了锁权自定义 agent，升级到 2.7.0 后必须显式补上 `opencode_api` 规则。

![opencode_api 路由级拦截、跨目录 external_directory 检查与旧 shell 规则失效实测](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/04-opencode-api-vs-shell.webp)
*图 4：路由级 `POST /api/session: deny` 精准拦截写操作而不影响 `GET /api/info`；`x-opencode-directory: /tmp` 触发 `external_directory` 拒绝；旧的 `shell: opencode api*` 规则无法拦截 `opencode://`。[6][7]*

## 五个实验标志转正：子 agent 同步、10 分钟超时与压缩检查点

我们在[之前实测 OpenCode 2.3 的后台子 agent 与 shell 压缩机制](/cn/blog/opencode-2-3-background-subagents-shell-compaction/)时，子 agent 和后台任务之间还有一个常见的衔接痛点：子 agent 在后台起了个测试或构建进程，自己先回报结束了，父会话拿到一份「半成品」结论；或者会话触发上下文压缩（compaction）后，摘要里只剩对话文本，忘了还有哪些子 agent 和后台进程正在跑。

2.7.0 把五个原本藏在 `experimental` 里的特性全部转正为默认常开，并移除了对应的 feature flag 开关：[9][10][11]

- **`subagent_join`（PR #75744）**：子 agent 在回报父会话之前，现在默认等待自己启动的后台工作结算完成；如果启动的是 dev server、本地数据库这类本就需要常驻的进程，可以显式传入 `persistent: true`，让该后台 shell 在子 agent 返回后继续存活，而不会把父子同步卡死。[9]
- **`codemode_shell_timeout`（PR #75726）**：Code Mode 的 `tools.shell` 默认启用 10 分钟超时，超时后强制停止命令并抛出 `ToolFailure`；传入 `timeout: 0` 可显式禁用超时，同时取消了此前实验阶段存在的 2 小时上限（`CODEMODE_MAX_TIMEOUT_MS`）。[10]
- **`compaction_jobs`（PR #75467）**：上下文压缩生成的检查点现在默认把活跃子 agent（`<subagents>`）和运行中的后台任务（`<background-work>`）一并记录进检查点结构，配合 PR #76460（中断会话时同步停止后台压缩），避免了压缩后「失忆」或僵尸任务继续跑的问题。[11]
- **`opencode_api`（PR #76688）** 与 **`litellm_gateways`（PR #75096）**：前者就是上面实测的 `opencode://` 内部 API，后者支持同时配置多个具名 LiteLLM 网关并隔离各自的登录凭据与模型目录。此外，旧的 `no_project` 标志被移除，由 Desktop 的 Home 目录实验设置替代。

<figure class="not-prose my-6"><svg viewBox="0 0 700 264" role="img" aria-label="OpenCode 2.7.0 子 agent 同步、persistent 后台进程、超时与压缩检查点生命周期" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:700px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="12" y="24" font-size="15" font-weight="bold" fill="currentColor">v2.7.0 子 agent、后台 shell 与压缩检查点生命周期（均已默认常开）</text><rect x="12" y="46" width="136" height="86" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="22" y="68" font-size="12.5" font-weight="bold" fill="currentColor">父会话派发子 agent</text><text x="22" y="88" font-size="10.5" fill="currentColor" fill-opacity="0.85">subagent_join 常开</text><text x="22" y="106" font-size="10.5" fill="currentColor" fill-opacity="0.85">experimental.*: false</text><text x="22" y="122" font-size="10.5" fill="currentColor" fill-opacity="0.85">配置项将被忽略</text><line x1="148" y1="88" x2="178" y2="88" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8"/><polygon points="178,83 186,88 178,93" fill="currentColor" fill-opacity="0.6"/><rect x="188" y="46" width="214" height="86" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="198" y="68" font-size="12.5" font-weight="bold" fill="currentColor">子 agent 内的 tools.shell</text><text x="198" y="88" font-size="10.5" fill="currentColor" fill-opacity="0.85">普通命令：默认 10 分钟超时</text><text x="198" y="104" font-size="10.5" fill="currentColor" fill-opacity="0.85">timeout: 0 禁用超时（无 2h 上限）</text><text x="198" y="120" font-size="10.5" fill="currentColor" fill-opacity="0.85">超期停止并抛 ToolFailure</text><line x1="402" y1="74" x2="438" y2="74" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8"/><polygon points="438,69 446,74 438,79" fill="currentColor" fill-opacity="0.6"/><rect x="448" y="46" width="238" height="62" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="458" y="68" font-size="12" font-weight="bold" fill="currentColor">默认后台任务：等完成再 join 回报</text><text x="458" y="88" font-size="10.5" fill="currentColor" fill-opacity="0.85">子 agent 结算全部普通后台工作后再返回</text><line x1="402" y1="112" x2="438" y2="148" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8"/><polygon points="435,142 446,151 433,152" fill="currentColor" fill-opacity="0.6"/><rect x="448" y="124" width="238" height="58" rx="5" fill="#8b5cf6" fill-opacity="0.12" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="458" y="146" font-size="12" font-weight="bold" fill="currentColor">persistent: true（常驻服务）</text><text x="458" y="166" font-size="10.5" fill="currentColor" fill-opacity="0.85">转入后台返回 shellID，子 agent 结束后继续存活</text><rect x="12" y="198" width="674" height="52" rx="5" fill="#06b6d4" fill-opacity="0.10" stroke="#06b6d4" stroke-opacity="0.5"/><text x="24" y="218" font-size="12" font-weight="bold" fill="currentColor">触发上下文压缩时（compaction_jobs 常开）</text><text x="24" y="238" font-size="10.5" fill="currentColor" fill-opacity="0.9">检查点自动保留 &lt;subagents&gt; 与 &lt;background-work&gt; 状态；若用户中断会话，后台压缩同步停止。</text></svg></figure>

有一点需要特别提醒之前手动关过这些实验特性的团队：**毕业意味着退路被拆掉了**。实测在 v2.7.0 的 `opencode.json` 里把 `experimental.opencode_api`、`experimental.codemode_shell_timeout`、`experimental.subagent_join` 和 `experimental.compaction_jobs` 全部写成 `false`，结果四个 `false` 全部被静默忽略：`fetch("opencode:///api/info")` 依然返回 `200`；`tools.shell({ command: "sleep 3", timeout: 250 })` 依然在 0.25 秒处被强制叫停并提示传 `0` 关闭超时；`tools.shell({ command: "echo timeout-zero-ok", timeout: 0 })` 正常跑完；`tools.shell({ command: "echo persistent-ok", persistent: true })` 则直接转入后台并返回 `shellID` 与独立输出日志路径。

![graduated flags 忽略 experimental false 与 timeout、persistent shell 实测](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/05-graduated-flags-timeout-persistent.webp)
*图 5：在 `opencode.json` 中显式写入 4 个 `experimental.*: false` 后，v2.7.0 仍照常启用 `opencode://`、`tools.shell` 超时与 `persistent: true` 后台进程。[9][10][11]*

## 权限补洞与四个容易被忽略的工程改动

除了上面三条主线，v2.7.0 里还有一组看似零碎、但在自动化脚本和权限隔离场景下非常关键的修补。

**第一组是 session / worktree 工具的权限补齐（PR #77044、#77048、#77050）。** 在 v2.6.7 里，权限检查存在两处明显不对称：
- 配置了 `edit: deny` 的只读 agent，工具目录里隐藏了 `opencode_worktree_remove`，却仍然暴露着 `opencode_worktree_create`；2.7.0 给 `worktree_create` 补上了 `edit` 权限校验，`edit: deny` 下两个写 worktree 工具一起消失。[12]
- 配置了 `external_directory: deny` 的 agent，在 v2.6.7 里调用 `opencode_session_create({ directory: "/tmp" })` 竟然能直接建出会话（返回 `Created session ses_... in /tmp.`）；2.7.0 在探测文件系统之前就先做了 `external_directory` 校验，直接返回 `Permission denied: external_directory`。[14] 同时 PR #77048 还给 5 个变更型 `opencode.session.*` 工具补上了 `permission.assert`，让 `ask` 和资源级 `deny` 规则真正生效，而不是静默当成 `allow` 放行。[13]

**第二是 `opencode api` 在非 TTY stdout 下不再追加尾随换行（PR #75796）。** 这是一个很容易坑到 CI 和脚本的旧 bug：v2.6.7 里只要响应体末尾不是 `\n`，`opencode api` 即使在 stdout 重定向到文件或管道时也会硬塞一个 `0x0a`，导致通过 `/api/fs/read > file` 下载的二进制文件多出 1 个字节且退出码还是 0。[16] 实测对同一个 `GET /api/info` 接口做管道捕获：v2.6.7 输出 **173 字节**，末字节为 `0x0a`；v2.7.0 输出 **172 字节**，末字节为 `0x7d`（`}`），做到逐字节原样输出，只在连接到真实终端 TTY 时才补换行。

**第三是 Git 项目 ID 归一化（PR #75880）。** 团队协作里经常出现同一仓库有人用 `https://github.com/ExampleOrg/DemoRepo.git`，有人用全小写，有人在 SSH config 里配了无用户名的 SCP 写法 `github.com:ExampleOrg/DemoRepo.git`。实测用同一个 root commit 构造 4 种 remote：v2.6.7 算出了 **3 个完全不同的项目 ID**（其中无用户名 SCP 因为被 `URL.parse` 当成 scheme 解析，直接回退到了 `rootCommit` 哈希），导致会话、automation 和已保存的权限分散在不同项目下；v2.7.0 把 4 种写法全部归一化到了同一个项目 ID `1871f0f757bf86bde2a1d32f52b91e6b66fa13ec`，并自动迁移历史记录。[15]

**第四是自定义 provider/model `headers` 真正覆盖默认认证头与 `content-type`（PR #76675）。** 当你通过企业网关、自定义代理或非标准认证头接入模型时，过去即使在 provider 配置里写了 `headers: { Authorization: "Bearer custom-override-token", "Content-Type": "application/json; charset=utf-8" }`，v2.6.7 发出的请求里 `authorization` 仍被 `settings.apiKey` 覆盖回 `Bearer dummy-default-key`，`content-type` 也锁死在 `application/json`；v2.7.0 中两者都按配置大小写不敏感地覆盖成功。[17]

![权限补洞、非 TTY 换行、Git 项目 ID 归一化与 provider headers 覆盖实测对比](/assets/opencode-2-7-code-mode-webfetch-opencode-api-subagent-join/06-hardening-api-newline-git-headers.webp)
*图 6：四项工程改动在 v2.6.7 与 v2.7.0 之间的逐项实测对比。[12][14][15][16][17]*

## 横向对照：OpenCode 2.7、Claude Code、Codex CLI 与 pi 的路线分叉

把 OpenCode 2.7.0 放进当前头部 Agent Harness 的版图里看，各家在「工具收口」「控制面隔离」和「后台任务生命周期」三个维度上已经走出很不一样的设计选择：

| 对比维度 | OpenCode 2.7.0 | Claude Code（2.1.348） | Codex CLI（0.177+） | pi（1.0） |
| --- | --- | --- | --- | --- |
| **执行面 vs 独立工具** | 强推 Code Mode（`execute` + Psychoscript），删独立 `webfetch`，连内部 API 也收进 `fetch()` | 保留独立工具（`WebFetch`、`Bash`、`Read/Edit`），靠 Hook 和运行时 `rm` 替身加固 [18] | 以统一 shell 执行为主，配合 OS 级沙箱（Seatbelt / Landlock）和 exec approvals [19] | 极简 4 工具内核 + 可选 Code Mode MCP 扩展，把编排留给脚本与插件 [20] |
| **内部控制面权限隔离** | `opencode://` 精选路由白名单 + 独立 `opencode_api` 动作 + 禁夹带 `permissions` + `plan` 默认拒绝 | 以工具级 allow/deny、`PreToolUse` Hook 和托管策略控管，无内置脚本直调控制面 URL | 通过配置项、沙箱策略和审批流限制命令，控制面与执行面边界在 CLI/服务端 | 默认不暴露复杂控制面 API，安全边界完全取决于用户挂载的扩展与脚本 |
| **子 agent 与后台任务** | `subagent_join` 默认等后台任务结算，`persistent: true` 保常驻，`compaction_jobs` 写入检查点 | 支持后台任务与 `/compact`（2.1.347 起压缩后不再强催模型继续执行）[18] | 侧重单次隔离任务执行与审批，云端/本地会话分离 | 轻量事件循环，长驻任务由外层驱动或自定义扩展管理 |

这种分叉背后的取舍很清晰。**Claude Code** 更偏向「显式工具 + 外围护栏」——我们在[Claude Code 2.1.348 实测](/cn/blog/claude-code-2-1-348-rm-home-guard-compact-hooks/)和[Claude Code 架构拆解](/cn/blog/inside-claude-code-agent-harness/)里看到，它的做法是把每个高风险动作保留为独立工具或独立拦截点，方便企业通过 Hook 和审计日志一眼看清模型调用了什么。**Codex CLI** 则把重心压在操作系统级沙箱与命令审批上，尽量减少工具层面的抽象复杂度。[19] **pi** 走的是极简内核路线，把 Code Mode 当成按需加载的 MCP 能力。

**OpenCode 2.7.0** 走的是最激进的「内置脚本化运行环境」路线：既然 Code Mode 里的 Psychoscript 沙箱已经能安全地桥接 `fetch()`、`AbortSignal` 和 `tools.shell`，那就干脆把外网抓取和内部控制面全部收进 `fetch()`，然后把真正的安全防线从「工具名层面」下沉到「协议与路由层面」（`webfetch` 管 `http(s)://`，`opencode_api` + 白名单 + `external_directory` 管 `opencode://`）。这么做的好处是上下文更省、组合能力更强、自动化编排顺滑得多；代价是策略管理员不能再只靠「禁掉某几个工具名或几条 shell 前缀」来画安全边界，必须跟进协议级的新权限动作（例如这次新增的 `opencode_api`）。

## 复现环境与未测边界

本文全部对比数据均在 Linux x64 隔离沙盒（独立 `HOME` 与 `XDG_*` 目录，本地 mock OpenAI-compatible 服务端与本地目标 HTTP 服务，未修改全局安装的 `opencode`，未发送真实外网 LLM 请求）中对官方发布的 `opencode v2.6.7` 与 `v2.7.0` 二进制实测获得。完整的复现脚本、测试配置与脱敏后的实测 JSON 输出已开源至 [opencode-2-7-harness-repro](https://github.com/i3u8/opencode-2-7-harness-repro)，读者可按仓库中的 `README.md` 一键复现。

本次未覆盖的边界包括：Desktop 端的 Markdown 表格重排与 Home 目录实验设置（属于桌面 UI 行为）；多具名 LiteLLM 网关的真实远程 OAuth 登录流程；以及长时间运行多跳会话触发自动压缩后，`<subagents>` 与 `<background-work>` 在真实大模型续写中的召回表现（这部分机制依据 PR #75467 与源码核实）。

## 参考来源

1. OpenCode v2.7.0 Release Notes：<https://github.com/anomalyco/opencode/releases/tag/v2.7.0>
2. OpenCode PR #75741，移除独立 `webfetch` 工具：<https://github.com/anomalyco/opencode/pull/75741>
3. OpenCode PR #75480，升级 `psychoscript` 至 0.21.0 并支持 `fetch` `AbortSignal`：<https://github.com/anomalyco/opencode/pull/75480>
4. OpenCode PR #77063，内置 `explore` agent 默认允许 `execute`：<https://github.com/anomalyco/opencode/pull/77063>
5. OpenCode PR #76688，默认开启 `opencode://` API fetch：<https://github.com/anomalyco/opencode/pull/76688>
6. OpenCode PR #76081，新增 `opencode_api` 权限与白名单校验：<https://github.com/anomalyco/opencode/pull/76081>
7. OpenCode PR #77067，收紧 `opencode://` 跨目录 `external_directory` 与保存授权校验：<https://github.com/anomalyco/opencode/pull/77067>
8. OpenCode PR #77072，内置 `plan` agent 默认拒绝 `opencode_api`：<https://github.com/anomalyco/opencode/pull/77072>
9. OpenCode PR #75744，`subagent_join` 与 `persistent: true` 默认常开：<https://github.com/anomalyco/opencode/pull/75744>
10. OpenCode PR #75726，`codemode_shell_timeout` 默认常开并移除 2 小时上限：<https://github.com/anomalyco/opencode/pull/75726>
11. OpenCode PR #75467，`compaction_jobs` 默认常开：<https://github.com/anomalyco/opencode/pull/75467>
12. OpenCode PR #77044，`worktree_create` 要求 `edit` 权限：<https://github.com/anomalyco/opencode/pull/77044>
13. OpenCode PR #77048，为变更型 `opencode.session.*` 工具补齐 `permission.assert`：<https://github.com/anomalyco/opencode/pull/77048>
14. OpenCode PR #77050，`session.create` 检查 `external_directory`：<https://github.com/anomalyco/opencode/pull/77050>
15. OpenCode PR #75880，Git 项目 ID 大小写与无用户名 SCP 归一化：<https://github.com/anomalyco/opencode/pull/75880>
16. OpenCode PR #75796，`opencode api` 仅在 TTY 下追加尾随换行：<https://github.com/anomalyco/opencode/pull/75796>
17. OpenCode PR #76675，自定义 provider/model `headers` 覆盖默认 auth 与 `content-type`：<https://github.com/anomalyco/opencode/pull/76675>
18. 本系列 Claude Code 实测：[Claude Code 2.1.348 实测：脚本里的 rm -rf ~ 也会被拦](/cn/blog/claude-code-2-1-348-rm-home-guard-compact-hooks/)
19. 本系列 Codex CLI 实测：[Codex CLI 0.177 实测](/cn/blog/codex-cli-0-177-config-flag-cloud-removal-plugin-hooks/)
20. 本系列 OpenCode 往期实测：[OpenCode 2.3 后台子 agent 与 shell 压缩](/cn/blog/opencode-2-3-background-subagents-shell-compaction/)、[OpenCode 2.4 automations 与 MCP 事件](/cn/blog/opencode-2-4-automations-mcp-events/)
21. 本文开源复现仓库（脚本、mock 服务端与脱敏实测输出）：<https://github.com/i3u8/opencode-2-7-harness-repro>
