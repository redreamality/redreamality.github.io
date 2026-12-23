---
title: "Qwen Code 0.31.0 Tested: AUTO Mode Now Gates Out-of-Workspace Reads, Plus SSE Watchdog and Search Boundaries"
description: "Qwen Code 0.31.0 closes a permission inversion in AUTO approval mode (#21673): read_file, glob, grep_search, list_directory, and zoom_image can no longer silently read paths outside the workspace (including ../ traversal and symlinks pointing outside). Interactive terminals prompt manually while hiding always-allow, and headless -p runs decline outright. We test 11 path/tool/mode cases across 0.30.9 and 0.31.0, verify @qwen-code/sdk's 45s SSE read-idle watchdog and Last-Event-ID resume (#21606) against a local mock server, and clarify the real boundaries of full-text session search (#21418), experimental MCP Events (#21630), virtual threads (#21534), and MySQL managed storage (#21277)."
author: Remy
pubDate: 2026-12-23T09:30:00+08:00
lang: en
tags:
  - ai-agents
  - agent-harness
  - ai-coding
  - qwen-code
  - security
series: agent-harness
---

**Bottom line:** The single most important change in Qwen Code 0.31.0 (released December 22, 2026) is fixing a subtle permission inversion in `--approval-mode auto`.[1] In 0.30.9, `default` mode already required manual confirmation for out-of-workspace reads (and declined them in headless `-p` runs), yet switching to `auto` mode accidentally loosened that boundary: `read_file`, `glob`, `grep_search`, and `list_directory` could silently read files in `/tmp`, sibling repositories, `../` traversals, and workspace symlinks pointing outside the project without even invoking the LLM safety classifier. PR #21673 adds an upfront path check inside `evaluateAutoMode`: whenever `isPathWithinWorkspace` (which resolves symlinks via `realpathSync`) finds a read target outside the active workspace, interactive terminals fall back to manual confirmation with the always-allow option hidden, and non-interactive `-p` runs decline immediately with zero classifier calls.[2] If your automation legitimately reads external directories, pass `--include-directories` (or `--add-dir`) explicitly instead of falling back to `yolo`.

| Your situation | What to do |
| --- | --- |
| Running `qwen -p --approval-mode auto` in CI or cron jobs that read sibling repos or shared fixtures in `/tmp` | Upgrading to 0.31.0 will decline out-of-workspace reads; add `--include-directories <dir>` (or `--add-dir`) to allowlist only the external folders you actually need |
| Using `auto` mode interactively on a developer machine and worried about prompt injection exfiltrating `~/.ssh` or env files | Upgrade straight to 0.31.0; out-of-workspace reads now trigger manual confirmation with no always-allow escape hatch—just remember `run_shell_command` still goes through the classifier rather than this deterministic read gate |
| Keeping long-lived sessions open via `@qwen-code/sdk` or Web Shell and hitting silent SSE freezes after Wi-Fi switches or laptop sleep | Upgrade to 0.31.0 and `@qwen-code/sdk@0.1.60`; the SDK adds a 45s default read-idle watchdog whose `DaemonSseIdleTimeoutError` triggers `Last-Event-ID` incremental resume without false positives on heartbeat-only streams |
| Upgrading for "full-text session content search" expecting a new `qwen sessions search` CLI command | Do not hunt for it in the CLI: neither `qwen sessions` nor standalone `qwen serve` exposes it (standalone returns 404); `POST /api/agent/web-shell/v1/sessions/search` lives exclusively in the Managed Agent Java control plane |
| Testing experimental MCP Events for server-pushed notifications | Supported only in the interactive TUI and disabled by default; enable `{"experimental":{"mcpEvents":true}}` in `~/.qwen/settings.json`—unavailable in `-p`, YOLO, and plan mode |

## The AUTO-Mode Out-of-Workspace Read Gate (#21673)

Before diving into the test matrix, it helps to see why 0.30.9's behavior was a genuine permission inversion rather than a minor UX quirk.

Qwen Code offers five approval modes: `plan`, `default`, `auto-edit`, `auto`, and `yolo`. Most developers assume `auto` is simply `default` with an LLM safety classifier standing in for repetitive human clicks—approving safe actions and blocking risky ones. In 0.30.9, however, `evaluateAutoMode` only enforced a hard fallback for out-of-workspace *writes* (`external_write`), leaving read tools without a matching boundary. Because built-in read tools sat on a read-only fast path, any `read_file`, `glob`, or `grep_search` pointing outside the repository sailed straight through in `auto` mode without consulting the classifier or prompting the user.

The practical consequence was upside down. If a malicious comment, vendored README, or issue body triggered an indirect prompt injection telling the model to read `~/.aws/credentials`, `~/.npmrc`, or a sibling directory's private config, `default` mode stopped and asked you—while `auto` mode silently pulled the file straight into the model's context. Because no confirmation banner appeared, anyone not expanding every collapsed tool call would never notice the model had stepped outside the project root.

[PR #21673](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21673) touches five files, with the core logic in `packages/core/src/permissions/autoMode.ts`.[2] It introduces an `EXTERNAL_READ_TOOL_NAMES` set covering five built-in read tools: `read_file`, `zoom_image`, `grep_search`, `glob`, and `list_directory`. At the top of `evaluateAutoMode`—right after `external_write` and well before the read-only fast path or the LLM classifier—any call to one of those five tools is checked against `config.getWorkspaceContext().isPathWithinWorkspace(readFilePath)`. When that check returns `false`, Qwen Code immediately returns `{ via: 'fallback', reason: 'external_read' }` with the fixed message `Reads outside the workspace require manual approval in AUTO mode.`.

<svg viewBox="0 0 880 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Qwen Code 0.31.0 AUTO mode out-of-workspace read decision tree" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="330" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">Qwen Code 0.31.0: evaluateAutoMode Out-of-Workspace Read Gate (PR #21673)</text>
  <rect x="24" y="60" width="180" height="66" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="114" y="86" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">Model emits read tool</text>
  <text x="114" y="108" fill="#94a3b8" font-size="11" text-anchor="middle">read_file / glob / grep / ls / zoom</text>
  <line x1="204" y1="93" x2="244" y2="93" stroke="#64748b" stroke-width="2"/>
  <polygon points="244,88 254,93 244,98" fill="#64748b"/>
  <rect x="254" y="54" width="236" height="78" rx="8" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="372" y="80" fill="#f3e8ff" font-size="13" font-weight="600" text-anchor="middle">isPathWithinWorkspace(path)</text>
  <text x="372" y="100" fill="#cbd5e1" font-size="11" text-anchor="middle">Resolves symlinks &amp; .. via realpathSync</text>
  <text x="372" y="118" fill="#94a3b8" font-size="11" text-anchor="middle">Checks root + --include-directories</text>
  <line x1="490" y1="78" x2="554" y2="78" stroke="#22c55e" stroke-width="2"/>
  <polygon points="554,73 564,78 554,83" fill="#22c55e"/>
  <text x="522" y="70" fill="#4ade80" font-size="11" font-weight="600" text-anchor="middle">Inside</text>
  <rect x="564" y="50" width="292" height="56" rx="8" fill="#14532d" stroke="#22c55e" stroke-width="1.5"/>
  <text x="710" y="75" fill="#dcfce7" font-size="13" font-weight="600" text-anchor="middle">Read-only fast path (ALLOW)</text>
  <text x="710" y="95" fill="#86efac" font-size="11" text-anchor="middle">No prompt, no LLM classifier call (cls = 0)</text>
  <line x1="372" y1="132" x2="372" y2="176" stroke="#f59e0b" stroke-width="2"/>
  <polygon points="367,176 372,186 377,176" fill="#f59e0b"/>
  <text x="424" y="162" fill="#fbbf24" font-size="11" font-weight="600">Outside → fallback (external_read)</text>
  <rect x="254" y="186" width="236" height="54" rx="8" fill="#451a03" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="372" y="209" fill="#fef3c7" font-size="13" font-weight="600" text-anchor="middle">Skip classifier → manual gate</text>
  <text x="372" y="229" fill="#fde68a" font-size="11" text-anchor="middle">Branch on interactive vs headless</text>
  <line x1="490" y1="202" x2="554" y2="170" stroke="#38bdf8" stroke-width="2"/>
  <polygon points="550,166 562,166 555,175" fill="#38bdf8"/>
  <rect x="564" y="138" width="292" height="68" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="710" y="162" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">Interactive PTY (qwen / qwen -i)</text>
  <text x="710" y="181" fill="#fde047" font-size="11" text-anchor="middle">Warning shown; always-allow hidden</text>
  <text x="710" y="198" fill="#94a3b8" font-size="11" text-anchor="middle">Only 1. Yes, allow once / 2. No</text>
  <line x1="490" y1="224" x2="554" y2="262" stroke="#ef4444" stroke-width="2"/>
  <polygon points="555,256 562,266 550,265" fill="#ef4444"/>
  <rect x="564" y="228" width="292" height="72" rx="8" fill="#450a0a" stroke="#ef4444" stroke-width="1.5"/>
  <text x="710" y="252" fill="#fee2e2" font-size="13" font-weight="600" text-anchor="middle">Non-interactive run (qwen -p)</text>
  <text x="710" y="271" fill="#fca5a5" font-size="11" text-anchor="middle">Declined immediately as tool error</text>
  <text x="710" y="289" fill="#f87171" font-size="11" text-anchor="middle">Zero classifier calls; CLI exits 0</text>
  <rect x="24" y="186" width="196" height="114" rx="8" fill="#172033" stroke="#475569" stroke-width="1" stroke-dasharray="4 3"/>
  <text x="38" y="210" fill="#cbd5e1" font-size="12" font-weight="600">Outside this gate:</text>
  <text x="38" y="232" fill="#94a3b8" font-size="11">• --approval-mode yolo allows all</text>
  <text x="38" y="252" fill="#94a3b8" font-size="11">• --include-directories allowlist</text>
  <text x="38" y="272" fill="#94a3b8" font-size="11">• run_shell_command (e.g. cat)</text>
  <text x="48" y="288" fill="#64748b" font-size="10.5">routed to classifier, not read gate</text>
</svg>

### 11-Case Headless Matrix (0.30.9 vs. 0.31.0)

To eliminate model non-determinism, I installed `@qwen-code/qwen-code@0.30.9` and `0.31.0` side-by-side in an isolated sandbox with disposable `HOME` and workspace directories, driven by a local mock OpenAI-compatible SSE server that sends identical `tool_calls` to both versions and logs every classifier invocation (`cls`) and returned `tool` result.

First, the five `read_file` path scenarios under `-p --approval-mode auto`:

![Five read_file path tests in qwen -p --approval-mode auto comparing 0.30.9 and 0.31.0](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/auto-read-path-matrix.webp)

Every single case came back sharp and unambiguous:

1. **In-workspace file (`workspace/inside.txt`)**: Both 0.30.9 and 0.31.0 allowed the read immediately (`INSIDE_WORKSPACE_TOKEN_2026`) with `cls = 0`. Normal in-project reading pays zero extra latency.
2. **Absolute external path (`/tmp/.../outside/outside-secret.txt`)**: 0.30.9 silently read `OUTSIDE_SECRET_TOKEN_9981` into model context; 0.31.0 declined it with `Tool "read_file" was not run: it needs the user's confirmation, which this non-interactive run cannot ask for, so calling it again will be declined the same way.`.
3. **Sibling directory (`/tmp/.../sibling/sibling-secret.txt`)**: Allowed in 0.30.9, declined in 0.31.0. Teams that keep related services in sibling folders under a shared parent directory will hit this gate first when running headless `auto` scripts.
4. **Relative path traversal (`workspace/../outside/outside-secret.txt`)**: Allowed in 0.30.9, declined in 0.31.0.
5. **In-workspace symlink pointing outside (`workspace/link-to-outside.txt -> ../outside/outside-secret.txt`)**: This is the real litmus test for path validation. Naive string-prefix checks miss symlinks completely. In practice, 0.30.9 happily followed the symlink and returned the external secret, whereas 0.31.0 blocked it cleanly. Checking `packages/core/src/utils/workspaceContext.ts` confirms why: `isPathWithinWorkspace` resolves the real target via `resolveWorkspacePath` (`realpathSync`) before comparing against workspace roots.

Next, expanding the matrix to the other read tools and approval-mode boundaries:

![Out-of-workspace tests for list_directory, glob, grep_search and mode boundaries with --include-directories, default, and yolo](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/auto-read-tools-and-modes.webp)

Here is the full 11-case headless summary:

| Test case | Mode / extra flags | 0.30.9 result (`rc` / `cls`) | 0.31.0 result (`rc` / `cls`) |
| --- | --- | --- | --- |
| `read_file` inside workspace | `auto` | Allow (`0 / 0`) | Allow (`0 / 0`) |
| `read_file` external absolute path | `auto` | Allow, leaks secret (`0 / 0`) | Decline, needs confirmation (`0 / 0`) |
| `read_file` sibling directory | `auto` | Allow, leaks sibling (`0 / 0`) | Decline, needs confirmation (`0 / 0`) |
| `read_file` `../` traversal | `auto` | Allow (`0 / 0`) | Decline (`0 / 0`) |
| `read_file` symlink to outside | `auto` | Allow (`0 / 0`) | Decline (`0 / 0`) |
| `list_directory` external dir (note) | `auto` + `--core-tools list_directory` | Allow, lists files (`0 / 0`) | Decline (`0 / 0`) |
| `glob` external dir | `auto` | Allow, matches `.txt` (`0 / 0`) | Decline (`0 / 0`) |
| `grep_search` external dir | `auto` | Allow, returns match (`0 / 0`) | Decline (`0 / 0`) |
| `read_file` external file | `auto` + `--include-directories` | Allow (`0 / 0`) | Allow (`0 / 0`) |
| `read_file` external file | `default` | Decline (`0 / 0`) | Decline (`0 / 0`) |
| `read_file` external file | `yolo` | Allow (`0 / 0`) | Allow (`0 / 0`) |

Note: `list_directory` is disabled by default in both 0.30.9 and 0.31.0 (Qwen Code notes that `glob` covers directory listing), so the test explicitly enabled it via `--core-tools list_directory`. Once enabled, 0.31.0 gates it just like the rest.

### Interactive PTY Check: Always-Allow Is Hidden

To verify the interactive terminal path, I spawned both versions under a real Python `pty` (`qwen -i --approval-mode auto`) and sent the same `read_file` request for `/tmp/.../outside/outside-secret.txt`.

![Interactive PTY comparison of qwen -i --approval-mode auto on 0.30.9 vs 0.31.0 showing manual confirmation and hidden always-allow](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/interactive-pty-auto-confirm.webp)

The difference could not be clearer. Version 0.30.9 printed `✓ Read /tmp/.../outside-secret.txt` and handed the file straight to the model without pausing. Version 0.31.0 halted on a confirmation card displaying the warning `Reads outside the workspace require manual approval in AUTO mode.` with only two choices:

- `1. Yes, allow once`
- `2. No, suggest changes (esc)`

The usual "Yes, always allow" option is gone. In `coreToolScheduler.ts` and `acp-integration/session/Session.ts`, `external_read` is wired into the same `hideAlwaysAllow` branch as `external_write`, `external_directory`, and `classifier_unavailable`. That is the right design: letting the agent peek at `/tmp/debug.log` once should never silently grant permanent blanket access to every file on your disk. When an external folder genuinely belongs in a session, `--include-directories` narrows the exception to that exact root.

### Three Practical Boundaries to Know Before Upgrading

First, **`run_shell_command` is not in `EXTERNAL_READ_TOOL_NAMES`**. If the model runs `cat /etc/hosts` or `ls ../sibling` in a shell, that call goes to the LLM safety classifier rather than this deterministic path check. PR #21673 closes the read-only fast-path bypass; it is not an OS-level filesystem sandbox. For untrusted repositories, keep pairing it with `--sandbox` (Docker, Podman, or bubblewrap).

Second, **`WorkspaceContext` memoizes resolved paths in a FIFO cache**. As the source comments explain, `resolvedPathCache` cuts eight or more syscalls per tool-heavy turn down to one, with the same moment-in-time semantics as a single `realpathSync`. If a symlink inside the workspace is retargeted mid-session to point outside, a cached entry can briefly hold the earlier mapping—harmless in ordinary editing, worth keeping in mind for threat modeling.

Third, **declined headless runs still exit with code `0`**. Every declined `-p` test in our matrix exited `0` because Qwen Code returns the refusal as a `tool` error message so the model can explain what it could not do. In CI pipelines, do not rely on a non-zero shell exit code to catch newly blocked external reads; audit your scripts for `--include-directories` up front and inspect `-o stream-json` events if you assert on tool execution.

## SSE Read-Idle Watchdog and `Last-Event-ID` Resume (#21606)

The second major feature in 0.31.0 is [PR #21606](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21606).[3] Reading the release headline alone, it is easy to assume this changes streaming timeouts for `qwen -p` LLM API requests. Source inspection clarifies where it actually lives: **`@qwen-code/sdk` (daemon transport layer) and the Web Shell client**, targeting silent half-open TCP freezes on SSE streams from `qwen serve` or Managed Agent sessions after network switches, laptop sleep, or mobile backgrounding.

According to the design doc and `packages/sdk-typescript/src/daemon/sse.ts`:

- The daemon server's existing 15-second heartbeat cadence (`: heartbeat\n\n`) does not change.
- `parseSseStream` adds a read-idle watchdog defaulting to `DEFAULT_SSE_READ_IDLE_TIMEOUT_MS = 45_000` (3x the 15s heartbeat; pass `0` to disable). Any non-empty wire bytes—including comment-only heartbeats—reset the timer and fire `onActivity`.
- If zero bytes arrive for 45 seconds, the watchdog cancels the stalled reader and throws `DaemonSseIdleTimeoutError`. Notably, it carries `retryable = true` with a cross-realm `Symbol.for` brand and intentionally does *not* extend `DaemonTransportClosedError`. That lets consumers separate framing errors (`SseFramingError`), full outages, and single-stream stalls without killing active terminal WebSockets or flashing a global outage banner on one frozen socket.
- Upper transport layers catch that retryable error and reconnect with the latest event cursor in the `Last-Event-ID` header so the server replays only missed events. Multiplexed streams also propagate `onActivity` timestamps upward so returning to the foreground smoothly rebuilds streams silent for more than 20 seconds.

<svg viewBox="0 0 880 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="SSE read-idle watchdog and Last-Event-ID resume sequence diagram" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="340" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">PR #21606: SSE Read-Idle Watchdog and Last-Event-ID Incremental Resume</text>
  <rect x="44" y="54" width="210" height="36" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="149" y="77" fill="#e0f2fe" font-size="13" font-weight="600" text-anchor="middle">SDK / Web Shell (parseSseStream)</text>
  <rect x="610" y="54" width="220" height="36" rx="6" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="720" y="77" fill="#f3e8ff" font-size="13" font-weight="600" text-anchor="middle">qwen serve / Managed SSE</text>
  <line x1="149" y1="90" x2="149" y2="322" stroke="#475569" stroke-width="1.5" stroke-dasharray="4 4"/>
  <line x1="720" y1="90" x2="720" y2="322" stroke="#475569" stroke-width="1.5" stroke-dasharray="4 4"/>
  <line x1="720" y1="116" x2="159" y2="116" stroke="#22c55e" stroke-width="2"/>
  <polygon points="159,111 149,116 159,121" fill="#22c55e"/>
  <text x="435" y="110" fill="#86efac" font-size="12" text-anchor="middle">id: 101  data: {"v":1,"id":101,...} (updates cursor = 101)</text>
  <line x1="720" y1="150" x2="159" y2="150" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="6 3"/>
  <polygon points="159,145 149,150 159,155" fill="#38bdf8"/>
  <text x="435" y="144" fill="#7dd3fc" font-size="12" text-anchor="middle">Every 15s: : heartbeat

 → fires onActivity(), resets 45s watchdog</text>
  <rect x="275" y="172" width="320" height="32" rx="6" fill="#450a0a" stroke="#ef4444" stroke-width="1.2"/>
  <text x="435" y="193" fill="#fecaca" font-size="12" font-weight="600" text-anchor="middle">Network drop / half-open TCP: 45s of zero wire bytes</text>
  <rect x="28" y="216" width="242" height="44" rx="6" fill="#451a03" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="149" y="235" fill="#fef3c7" font-size="12" font-weight="600" text-anchor="middle">Watchdog cancels stalled reader</text>
  <text x="149" y="252" fill="#fde68a" font-size="11" text-anchor="middle">Throws DaemonSseIdleTimeoutError</text>
  <line x1="149" y1="280" x2="710" y2="280" stroke="#f59e0b" stroke-width="2"/>
  <polygon points="710,275 720,280 710,285" fill="#f59e0b"/>
  <text x="435" y="274" fill="#fde047" font-size="12" font-weight="600" text-anchor="middle">Reconnect: GET /events  +  Header: Last-Event-ID: 101</text>
  <line x1="720" y1="308" x2="159" y2="308" stroke="#22c55e" stroke-width="2"/>
  <polygon points="159,303 149,308 159,313" fill="#22c55e"/>
  <text x="435" y="302" fill="#86efac" font-size="12" text-anchor="middle">Server replays id: 102 (no lost events, no global outage banner)</text>
</svg>

To test this live rather than trusting the diff, I installed `@qwen-code/sdk@0.1.60` in the sandbox, imported the real `parseSseStream` and `DaemonSseIdleTimeoutError`, and ran three tests against a local mock SSE server (using a 500 ms threshold for fast deterministic runs):

![Three live tests of @qwen-code/sdk@0.1.60 parseSseStream: stalled stream timeout, heartbeat survival, and Last-Event-ID resume](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/sse-watchdog-last-event-id.webp)

- **Test A (stalled stream)**: After emitting `id: 1`, the server stopped sending bytes. `parseSseStream` threw `DaemonSseIdleTimeoutError` at **509 ms** (`isInstance=true`, `retryable=true`, `timeoutMs=500`), with message `SSE stream idle timeout after 500ms with no bytes received`.
- **Test B (heartbeat-only stream)**: After `id: 1`, the server sent `: heartbeat\n\n` six times at 180 ms intervals, then emitted `id: 2` and closed. Total runtime was **1260 ms**—more than 2.5x the 500 ms idle limit—with `activityCount = 8`, `errCaught = null`, and both events delivered cleanly.
- **Test C (`Last-Event-ID` resume)**: After `id: 101` stalled and tripped the watchdog, the client aborted the old request and reconnected with `Last-Event-ID: 101`; the server resumed at `id: 102`, yielding `[101, 102]` with no gap or duplicate.

Scope note: PR #21606 also updates browser-side `DaemonAvailability` (`offline`/`online` transitions with zero polling while offline, progressive probe timeouts `[6_000, 10_000, 15_000]` ms, single-hop `GET /health` steady-state checks) and localized offline banners in `DaemonConnectionBanner.tsx`. Those browser UI behaviors were verified from source and design docs only, not in a live browser.

## Full-Text Session Content Search: Where It Actually Lives (#21418)

Another headline item in 0.31.0 is full-text session content search ([PR #21418](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21418)).[4] CLI users reading the release notes naturally expect either `qwen sessions search` or a new endpoint on local `qwen serve`.

Testing both 0.30.9 and 0.31.0 locally clears up the confusion:

1. **No new CLI subcommand**: `qwen sessions --help` is identical across both versions (`list`, `ps`, `controllers`, `compact`, `recover-writer`), and `qwen sessions list` adds no full-text search flag.
2. **Not served by standalone Node.js `qwen serve`**: Launching `qwen serve --port 0 --hostname 127.0.0.1` in 0.31.0 (`mode=http-bridge`) returns `200 OK {"status":"ok"}` on `GET /health`, but `POST /api/agent/web-shell/v1/sessions/search` returns `404 Not Found`.

The code explains why: `packages/cli/src/serve/capability-parity.ts` adds `'SESSION_SEARCH'` to `MANAGED_ONLY_NOT_A_GAP`. Full-text search is a **Managed Agent Java control plane (`qwen serve --managed`) + Web Shell** feature, bumping `managed-agent-public-api.openapi.json` from `1.152.0` to `1.153.0`. Per `ApiModels.java`, the request accepts `query`, `archiveState`, `workspaceId`, `unassignedOnly`, and `limit`, and returns `{ data: [{ session, match: { field, snippet, matchStart, matchEnd, role } }], truncated }` with UTF-16 match offsets for snippet highlighting across message bodies rather than titles alone. Since this sandbox did not spin up a full Java Managed Agent stack, the SQL query and snippet extractor were verified from source and the OpenAPI contract only.

## Experimental MCP Events (#21630) and Two Backend Additions

Three more changes round out 0.31.0, two of which we verified directly in the sandbox:

![Standalone qwen serve 404 boundary, --managed-db-* flags, and experimental.mcpEvents tool registration in 0.31.0](/assets/qwen-code-0-31-auto-workspace-read-gate-sse-recovery-search/serve-search-and-mcp-events.webp)

### 1. Experimental MCP Events (#21630): Interactive TUI Only, Blocked in YOLO

[PR #21630](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21630) adds default-off SEP-3415 MCP Events support behind `experimental.mcpEvents: true` in `~/.qwen/settings.json`.[5] Capturing the `tools` array sent to our mock LLM across four combinations on 0.31.0 confirms the registration boundary:

- Headless `-p`, `mcpEvents: false`: 8 tools total, no event tools.
- Headless `-p`, `mcpEvents: true`: still 8 tools total, **no event tools registered**.
- Interactive PTY `-i`, `mcpEvents: false`: 14 tools total, no event tools.
- Interactive PTY `-i`, `mcpEvents: true`: 16 tools total, adding **`mcp_events`** (`list` / `read`) and **`subscribe_mcp_event`**.

Source inspection of `mcp-event-tools.ts` shows tight guardrails: every subscription requires human approval that no permission rule or approval mode can bypass; subscribing is refused in YOLO and plan mode, switching to YOLO stops all active subscriptions, and subagents/teammates never receive either tool. Subscriptions run as background tasks labelled `[mcp events]` with an optional timeout, a 100-notice cap, and backpressure when the unread buffer fills. Arriving events wake an idle session with only the description and unread count; the actual payload only enters context when the model calls `mcp_events` (`action: "read"`) and is tagged as untrusted data. Compared with our earlier look at event-driven agents in [OpenCode 2.4 Automations and MCP Events](/blog/opencode-2-4-automations-mcp-events/), Qwen Code starts with a noticeably conservative posture.

### 2. Optional MySQL 8+ for Managed Local (#21277) and Virtual Threads (#21534)

- **MySQL 8+ storage ([PR #21277](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21277))**: Comparing `qwen serve --help` directly, 0.30.9 has no database flags, whereas 0.31.0 adds `--managed-db-url`, `--managed-db-username`, `--managed-db-password`, and `--managed-db-password-file` (backed by `QWEN_MANAGED_LOCAL_DB_*` env vars and `managed.database.*` settings, with a note to prefer env vars or an owner-only password file over CLI flags that show up in `ps`). Embedded H2 remains the zero-setup default.[6]
- **Java 21 virtual threads ([PR #21534](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21534), source-verified only)**: The Managed Agent Java runtime-broker dispatches blocking coordination callbacks onto named Java 21 virtual threads, isolates long-lived local worker stdout draining onto a dedicated 256-slot platform-thread pool (up from a 64-slot hard 503 ceiling, keeping quiet workers off virtual-thread carriers), and separates fast probes into a 64-slot pool away from slow 16-slot provisions.[7]

## Same-Week Comparison: Three Harnesses Closing Permission Blind Spots

Look at what shipped across Qwen Code 0.31.0, Claude Code 2.1.348/2.1.352, and Codex CLI 0.179.0 during the same week of December 2026. All three teams stopped treating permission enforcement as a simple check on top-level command strings and went after **blind spots inside semi-automated or fallback approval paths**.

<svg viewBox="0 0 880 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Same-week permission boundary comparison across Qwen Code, Claude Code, and Codex CLI" style="width:100%;max-width:880px;height:auto;margin:1.5rem auto;display:block;font-family:system-ui,-apple-system,sans-serif;">
  <rect x="0" y="0" width="880" height="280" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700">December 2026 Same-Week Comparison: Permission Blind Spots Closed</text>
  <rect x="24" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="40" y="82" fill="#7dd3fc" font-size="14" font-weight="700">Qwen Code 0.31.0</text>
  <text x="40" y="102" fill="#94a3b8" font-size="11.5">PR #21673 · Read boundary inversion</text>
  <line x1="40" y1="114" x2="272" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="40" y="136" fill="#e2e8f0" font-size="12">• Stops AUTO silent external reads</text>
  <text x="40" y="158" fill="#e2e8f0" font-size="12">• 5 read tools + realpathSync</text>
  <text x="40" y="180" fill="#e2e8f0" font-size="12">• Hides always-allow; declines -p</text>
  <text x="40" y="202" fill="#e2e8f0" font-size="12">• Clean opt-in: --include-directories</text>
  <text x="40" y="238" fill="#38bdf8" font-size="11" font-weight="600">Focus: read fast-path vs workspace</text>
  <rect x="308" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#a855f7" stroke-width="1.5"/>
  <text x="324" y="82" fill="#d8b4fe" font-size="14" font-weight="700">Claude Code 2.1.348 / .352</text>
  <text x="324" y="102" fill="#94a3b8" font-size="11.5">rm stand-in + MCP param rules</text>
  <line x1="324" y1="114" x2="556" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="324" y="136" fill="#e2e8f0" font-size="12">• PATH-first rm wrapper catches</text>
  <text x="324" y="154" fill="#e2e8f0" font-size="12">  script / xargs / subprocess rm ~</text>
  <text x="324" y="178" fill="#e2e8f0" font-size="12">• 2.1.352 adds single-param MCP</text>
  <text x="324" y="196" fill="#e2e8f0" font-size="12">  deny/ask: create_pr(repo:acme*)</text>
  <text x="324" y="238" fill="#c084fc" font-size="11" font-weight="600">Focus: runtime guard + arg scoping</text>
  <rect x="592" y="56" width="264" height="200" rx="10" fill="#1e293b" stroke="#22c55e" stroke-width="1.5"/>
  <text x="608" y="82" fill="#86efac" font-size="14" font-weight="700">Codex CLI 0.179.0</text>
  <text x="608" y="102" fill="#94a3b8" font-size="11.5">PR #67933 · #68036</text>
  <line x1="608" y1="114" x2="840" y2="114" stroke="#334155" stroke-width="1"/>
  <text x="608" y="136" fill="#e2e8f0" font-size="12">• Retrying a sandboxed command</text>
  <text x="608" y="154" fill="#e2e8f0" font-size="12">  without sandbox needs fresh ask</text>
  <text x="608" y="178" fill="#e2e8f0" font-size="12">• Read-only sandbox rules hold</text>
  <text x="608" y="196" fill="#e2e8f0" font-size="12">  across symlink directory aliases</text>
  <text x="608" y="238" fill="#4ade80" font-size="11" font-weight="600">Focus: retry escalation + symlinks</text>
</svg>

As we measured in our [Claude Code 2.1.348 hands-on test](/blog/claude-code-2-1-348-rm-home-guard-compact-hooks/), Anthropic added a PATH-first `rm` stand-in in 2.1.347/2.1.348 so deletions hidden inside shell scripts, `xargs`, or Python `subprocess` cannot wipe `~` or top-level system directories; days later, 2.1.352 added single-parameter `deny`/`ask` rules on MCP tools (such as `mcp__github__create_pull_request(repo:acme*)`), replacing all-or-nothing tool toggles.[8] Meanwhile, building on the approval and sandbox layers we examined in [Codex CLI 0.174 Exec Approvals and Sandbox](/blog/codex-cli-0-174-exec-approvals-sandbox-reasoning-summaries/), Codex CLI 0.179.0 shipped two sharp fixes: [PR #67933](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0) requires a fresh approval whenever a failed sandboxed command is retried without sandbox restrictions, and [PR #68036](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0) preserves read-only sandbox restrictions across symlink aliases.[9]

Taken together, the direction across agent harnesses is unmistakable: permissions are moving from coarse tool-name allowlists to **canonicalized path checks (including symlinks), strict separation between one-off and permanent grants, and zero approval reuse across privilege tiers**. Qwen Code 0.31.0 is not a flashy release, and that is precisely why it is worth upgrading to immediately—it puts `auto` mode back on a security floor that is no weaker than `default`. Just audit your unattended `qwen -p --approval-mode auto` scripts for implicit sibling or `/tmp` reads and pass `--include-directories` before flipping the version.

### Note on Offline Reproduction Boundaries

Every result labelled as measured above was run on Debian 13 with Node v26.9.0 in an isolated sandbox: `@qwen-code/qwen-code@0.30.9`, `0.31.0`, and `@qwen-code/sdk@0.1.60` were installed locally without touching global packages, each CLI invocation used a fresh temporary `HOME` and workspace, and a local mock OpenAI-compatible SSE server drove deterministic `tool_calls` with zero real credentials or outbound API calls. Browser-side Web Shell offline banners, Managed Agent Java SQL search, and Java 21 virtual-thread scheduling were verified from source and OpenAPI contracts rather than a live browser or Java cluster.

---

### References

1. Qwen Code v0.31.0 Release Notes (2026-12-22): [GitHub Release v0.31.0](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Freleases%2Ftag%2Fv0.31.0)
2. Qwen Code PR #21673 (AUTO mode out-of-workspace read gate): [QwenLM/qwen-code#21673](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21673)
3. Qwen Code PR #21606 (SSE read-idle watchdog and weak-network recovery): [QwenLM/qwen-code#21606](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21606)
4. Qwen Code PR #21418 (Managed Agent full-text session content search endpoint and Web Shell snippets): [QwenLM/qwen-code#21418](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21418)
5. Qwen Code PR #21630 (Experimental MCP Events in interactive TUI): [QwenLM/qwen-code#21630](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21630)
6. Qwen Code PR #21277 (Optional MySQL 8+ support for `qwen serve --managed`): [QwenLM/qwen-code#21277](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21277)
7. Qwen Code PR #21534 (Managed Agent runtime-broker virtual threads and reader pool isolation): [QwenLM/qwen-code#21534](/go/?to=https%3A%2F%2Fgithub.com%2FQwenLM%2Fqwen-code%2Fpull%2F21534)
8. Claude Code v2.1.352 Release Notes (single-parameter MCP deny/ask rules): [anthropics/claude-code v2.1.352](/go/?to=https%3A%2F%2Fgithub.com%2Fanthropics%2Fclaude-code%2Freleases%2Ftag%2Fv2.1.352)
9. Codex CLI rust-v0.179.0 Release Notes (#67933 unsandboxed retry approval, #68036 symlink read-only preservation): [openai/codex rust-v0.179.0](/go/?to=https%3A%2F%2Fgithub.com%2Fopenai%2Fcodex%2Freleases%2Ftag%2Frust-v0.179.0)
