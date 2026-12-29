---
title: "Hermes Agent v1.1.2 Tested: Plugin SDK, Background Pre-Compaction, Fine-Grained Permissions, and Skill Revocation"
description: "Hands-on Debian 13 testing of NousResearch/hermes-agent v1.1.2 from git tag: hermes_sdk beta with TestHost, background pre-compaction cutting foreground stall to 4.4 ms, approvals.tools recipient rules, and the 350-entry revoked skill list."
author: Remy
pubDate: 2026-12-29T09:00:00+08:00
lang: en
translatedFrom: hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills
tags:
  - ai-agents
  - open-source
  - security
  - memory
  - automation
series: personal-agent
---

**Bottom line first:** If you already run Hermes Agent as an always-on assistant—or held off earlier because long sessions stalled during context compaction and unattended runs had coarse permissions—**v1.1.2 is worth upgrading to immediately**. Skip the headline marketing about directing AI videos unless you already pay for a Nous subscription or a `FAL_KEY`. The upgrades that actually change day-to-day self-hosted reliability sit deeper in the stack: the beta Python Plugin SDK (`hermes_sdk`), default-on background pre-compaction, recipient-level `approvals.tools` policies, and a hard supply-chain cut that removes `skills.sh` and `ClawHub` while shipping a 350-entry revoked skill list.

Three pitfalls to check before you upgrade:

1. **Do not install from PyPI.** The `hermes-agent` package on PyPI is still frozen at 0.19.0. Installing v1.1.2 (commit `d8778557d325`) requires `git clone` plus `uv sync --frozen`. Every core dependency in `pyproject.toml` is gated behind `python_version >= '3.14'` and exact-pinned (`==X.Y.Z`), so `uv` automatically provisions Python 3.14.10. One minor quirk: `pyproject.toml` on the `v1.1.2` tag still declares `version = "1.0.6"`; trust `hermes --version` instead.
2. **Several defaults quietly spend more tokens.** Starting in v1.1.0, `display.prompt_suggestions` is on by default (one extra model call per turn), `/goal` runs up to 250 turns unless you lower `goals.max_turns`, and `plugins.auto_apply` defaults to enabled. On metered API keys, tighten those knobs in `config.yaml` right after upgrading.
3. **Secret passthrough and legacy skill sources now fail hard.** Terminal commands no longer inherit Hermes, plugin, or MCP-header secrets unless listed in `terminal.env_passthrough`, and any automation referencing `skills-sh/...` or `clawhub/...` will exit with an error.

Here is how our [Episode 1 four-way baseline](/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/) (v0.23.5) and the v1.0.x transition compare with v1.1.2 measured on Debian 13:

| Dimension | v0.23.5 (Episode 1 Baseline) | v1.0.x (Transition) | v1.1.2 (Measured Here) |
| --- | --- | --- | --- |
| GitHub Stars / Release | 267,289 / 2026-11-28 | ~275k / early-mid Dec 2026 | 276,981 / 2026-12-28 (rolls up v1.1.0 + 1.1.1 + 1.1.2) |
| Python & Dependency Pins | Standard version ranges | Shifted toward Python 3.14 | Python 3.14.10 required; 78 packages exact-pinned (`==`); `.venv` is 178 MB |
| Plugin Authoring | Legacy `register(ctx)` coupled to internals | Split out `hermes-official-plugins` | `hermes_sdk` (`0.1.0-beta`) + offline `TestHost` + isolated per-profile storage |
| Context Compaction | Synchronous foreground stall at threshold | Refactored `agent/compaction/` | `compression.prepare_ahead` on by default; **4.4 ms** foreground splice on hit |
| Permission Controls | Dangerous-command denylist; `-z` unattended ran freely | Added gateway approval queue | `approvals.tools` (per-tool/arg/recipient `allow/ask/deny`) + fail-closed parser |
| Skill Supply Chain | Supported `skills.sh` and `ClawHub` | Added `skills_guard` static scanner | Removed `skills.sh` & `ClawHub`; 350-entry revoked list blocks even installed skills |

This is Episode 5 of the Open-source Personal Agents series, following our [initial four-project comparison](/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/), [WeChat/Feishu deployment cost test](/blog/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/), [OpenClaw checkpoint compaction and cron deep dive](/blog/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/), and [CowAgent 2.3.1 sandbox and background-task test](/blog/cowagent-2-3-1-sandbox-background-tasks-sync-guests/). This week focuses on [NousResearch/hermes-agent](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent) across its marquee v1.1.0 release (9,880 commits, 2,250 PRs), the v1.1.1 mobile sign-in header hotfix, and [v1.1.2](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Freleases%2Ftag%2Fv1.1.2) (343 more PRs).

Every reproducible test script, the local mock OpenAI server, our custom `hermes_sdk` plugin, and sanitized logs are published in our [experiment sandbox repo (`2026-12-29/`)](/go/?to=https%3A%2F%2Fgithub.com%2Fi3u8%2Fpersonal-agent-series%2Ftree%2Fmain%2F2026-12-29).

## 1. Installation Baseline, Cold Start, and Upgrade Pitfalls

On an 8-core Debian 13 host (system Python 3.13.5), a shallow clone of tag `v1.1.2` followed by `uv sync --frozen` built a clean virtual environment in 3.72 seconds (warm uv cache), installing 78 packages in a **178 MB** `.venv`.

A comment at the top of `pyproject.toml` explains why every direct dependency is pinned to an exact version: after the May 2026 Mini Shai-Hulud worm hit `mistralai 2.4.6` on PyPI, the maintainers eliminated version ranges completely and pushed provider-specific packages (`anthropic`, `fal-client`, `firecrawl-py`) out into optional extras. That trims the supply-chain blast radius, at the cost of requiring `uv` to pull Python 3.14.10 on older Linux images.

Measuring five consecutive runs under an isolated `HERMES_HOME` gave these cold-start and peak-RSS baselines:

- `hermes --version`: 4,759.4 ms on first run, **1,708.0 ms** median thereafter, peak RSS **36.7 MB**. The 1.7-second floor comes from its inline update check (`Up to date`).
- `hermes --help`: 2,379.1 ms cold, **948.2 ms** median, peak RSS **88.9 MB**.
- Full `import hermes_cli.main, run_agent`: **4,203.5 ms**, peak RSS **168.1 MB** (for context, Episode 1 measured a live v0.23.5 gateway with model clients and plugins loaded at 357 MB).

Beyond the three headline pitfalls, the [v1.1.0 Upgrade notes](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Freleases%2Ftag%2Fv1.1.0) include four default shifts easy to overlook:

- **Language servers are reset to off once**: even if you previously saved `lsp.enabled: true`, upgrading turns it off until you re-run `hermes config set lsp.enabled true`.
- **Agent commands run at lower CPU priority** on Linux and macOS, keeping heavy builds from starving the host at the expense of slightly slower compiles on tight VPS boxes.
- **Voice transcription no longer auto-bills just because an API key is present**: you now have to set `stt.provider` explicitly to use a paid transcriber.
- **Legacy internal imports are on a clock**: old plugins importing internal modules such as `hermes_state` keep working through v1.2 and break in v1.3.0.

## 2. Hermes Plugin SDK (`hermes_sdk` Beta) and `TestHost`

Previously, writing a Hermes plugin meant wiring `register(ctx)` directly against internal modules and spinning up half the CLI to test a single tool. The new `hermes_sdk` (`API_VERSION = "0.1.0-beta"`) separates declarations from the host runtime.

We built a complete plugin, `release-guard` (in `plugins/release_guard/`), exercising three extension surfaces at once:
1. `@plugin.tool` (`record_deploy_note`): reads a per-profile prefix from `ctx.services.settings`, appends an entry to `ctx.services.state`, and queues a one-shot reply tag.
2. `@plugin.on(model.output, hold_stream=True)` (`attach_release_tag`): appends the queued tag to the next model reply and clears it so subsequent turns stay clean.
3. `@plugin.command("deploy-notes")`: slash command listing recorded notes for the active profile.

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

Two design details stand out in practice. First, `hold_stream=True` buffers delivery until every SDK output transform finishes in sequence, letting each hook inspect the previous rewrite; if a held SDK transform raises, Hermes withholds the reply rather than leaking partial text. Second, `hermes_sdk/testing.py` is refreshingly honest about what `TestHost` does *not* simulate: cross-plugin hook reducer ordering, async delivery queues, `plugin_host` subprocess RPC, and manifest admission checks. Use `TestHost` for fast unit loops, then run the CLI validator before shipping.

Our offline `TestHost` run (zero network, zero filesystem touch) passed cleanly:
- `host.call_tool("record_deploy_note", ...)` returned `{"saved": "[PROD:v1.1.2] precompaction enabled", "count": 1}`.
- `host.fire_hook(model.output, ...)` rewrote turn 1 to `"Deployment ready. [release-guard:PROD:v1.1.2]"` and returned `None` on turn 2.
- `host.run_command("deploy-notes", "")` returned `"- [PROD:v1.1.2] precompaction enabled"`.

Next we ran the new CLI authoring pipeline:

```bash
hermes plugins manifest ./plugins/release_guard
hermes plugins manifest ./plugins/release_guard --check
hermes plugins validate ./plugins/release_guard --require-sdk
```

`manifest` populated `provides_tools` and `provides_hooks` in `plugin.yaml`, and `validate --require-sdk` passed all 17 checks—including isolated capability probing, built-in tool collision checks, security scanning, and confirming `Isolation — runs in the plugin host (plugins.isolation: host)`.

![Hermes Agent v1.1.2 Plugin SDK TestHost offline test, manifest validation, and dual-profile isolation](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/plugin-sdk-testhost-and-validate.png)

Loading the plugin into two real Hermes profiles (`alpha` and `beta`) surfaced one real CLI pitfall and two solid security invariants:

- **Pitfall: `hermes plugins install` mis-parses local absolute paths.** Passing `/workspace/personal-agent-series/2026-12-29/plugins/release_guard` caused the installer to treat the first two path segments as a GitHub shorthand and attempt to clone `https://github.com/workspace/personal-agent-series.git`. For local development, copy or link the package into `<HERMES_HOME>/plugins/<name>/`.
- **Boundary 1: Dropped plugins stay disabled by default.** Even after copying `release-guard` into `plugins/`, `PluginManager.discover_and_load()` kept `enabled=False` with `not enabled in config (run hermes plugins enable release-guard to activate)`. Only after an explicit `hermes plugins enable release-guard` did the tool, hook, and command register.
- **Boundary 2: Per-profile storage is isolated and locked to mode `0600`.** Dispatching `record_deploy_note` in `alpha` and `beta` wrote separate files under `<HERMES_HOME>/plugin-data/agent-plugin-release-guard-a1cb51cb/state.json` with permissions `-rw-------` and a sibling `.state.json.lock`.

We also verified automatic plugin updates in `hermes_cli/plugins_auto_update.py`. `auto_update_state()` defaults to `auto_apply: True` with a 24-hour cadence and cross-process file locks. Crucially, `_apply_one()` refuses to auto-accept any update that widens plugin permissions or triggers a caution scan on a Git update; those rows halt in `needs_review` until a human approves them.

## 3. Background Pre-Compaction Measured

Long conversations freezing for ten seconds while an agent summarizes its own history has been an industry-wide annoyance. In v1.1.0, Hermes deleted the old `compression.micro_compact` path and replaced it with default-on `compression.prepare_ahead` (`agent/compaction/prepared_compaction.py`).

The trigger is disciplined: `PREPARE_BAND_RATIO = 0.12`. Once the provider-reported `prompt_tokens` enters the band starting at **88% of `threshold_tokens`**, the turn loop starts a single background pass on a copy of the compressor and message window. The live transcript and prompt cache remain untouched. Process-wide concurrency is capped at 2 passes via `threading.BoundedSemaphore(2)`, with a 60-second minimum backoff after failures.

To measure exact foreground stalls, race handling, and fallback behavior, we ran a local OpenAI-compatible mock server (`scripts/mock_openai_server.py`) with a fixed **1,200 ms** summary delay, `threshold_tokens = 5000` (band floor `4400`), and a 14-turn (29-message) conversation carrying durable `message_uid`s across four scenarios:

| Scenario | Setup & Trigger | Foreground Block | Total LLM Calls | Messages (Before -> After) | Observed Outcome |
| --- | --- | --- | --- | --- | --- |
| A. Inline Baseline | `prepare_ahead=False`, direct `compress()` | **2,373.4 ms** | 1 | 29 -> 5 | Cold aux model resolve + 1,200 ms synchronous summary |
| B. Prepared HIT | Background pass finished (1,245.3 ms); 2 new turns arrived before threshold | **4.4 ms** | 1 | 31 -> 7 | Clean prefix splice; newly arrived `u-new`/`a-new` preserved verbatim in tail |
| C. In-Flight RACE | Threshold hit 400 ms into a 1,200 ms background pass | **818.5 ms** | 1 | 29 -> 5 | Joined running worker via `_await()`; **no duplicate LLM call** |
| D. Splice MISS | Prefix message `message_uid` mutated after background pass finished | **1,227.2 ms** | 2 | 29 -> 5 | Detected prefix mismatch, discarded stale pass, fell back inline |

![Hermes Agent v1.1.2 background pre-compaction measured latency across four scenarios](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/background-precompaction-latency.png)

Release notes cite ~0.1 seconds for a prepared cut; our pure in-memory splice measured **4.4 ms**, which leaves plenty of headroom for SQLite persistence and UI redraw in a live gateway.

What impressed us most was **Scenario C**. Naively implemented background workers often race with incoming turns and end up billing two identical summaries. Here, `PreparedCompaction.take()` checks whether the running pass still covers the same window; when it does, it waits on `_await(pending)`—forwarding streamed progress to the host watchdog—and finishes in just the remaining 818.5 ms with a single API call.

Two subtle invariants in `prepared_compaction.py` also show real production battle scars. First, prefix validation deliberately compares durable `message_uid`, role, and tool call/result IDs rather than persisted message text, so plugins that rewrite text in place (redaction, annotations) do not constantly invalidate prepared summaries. Second, `_no_shrink` refuses to splice any summary that is not smaller than the messages it replaces, preventing transcript growth from tripping the anti-thrash breaker.

<figure class="not-prose my-6"><svg viewBox="0 0 820 340" role="img" aria-label="Hermes Agent v1.1.2 background pre-compaction timeline and fallback state machine" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:820px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor">
  <text x="410" y="24" font-size="14" font-weight="bold" text-anchor="middle" fill="currentColor">Background Pre-Compaction (compression.prepare_ahead): Trigger Band &amp; Three Outcomes</text>
  <rect x="20" y="48" width="210" height="62" rx="8" fill="#3b82f6" fill-opacity="0.14" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="125" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">1. Enter 88% Prepare Band</text>
  <text x="125" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">tokens &gt;= threshold x 0.88</text>
  <line x1="230" y1="79" x2="268" y2="79" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="268,74 278,79 268,84" fill="currentColor" fill-opacity="0.55"/>
  <rect x="278" y="48" width="230" height="62" rx="8" fill="#8b5cf6" fill-opacity="0.14" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="393" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">2. Async Worker Summary</text>
  <text x="393" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">Runs on copy; prompt cache untouched</text>
  <line x1="508" y1="79" x2="546" y2="79" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="546,74 556,79 546,84" fill="currentColor" fill-opacity="0.55"/>
  <rect x="556" y="48" width="244" height="62" rx="8" fill="#f59e0b" fill-opacity="0.14" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="678" y="72" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">3. Threshold Hit: compress()</text>
  <text x="678" y="92" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity="0.8">Verify session + message_uid prefix</text>
  <line x1="678" y1="110" x2="678" y2="146" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5"/>
  <line x1="145" y1="146" x2="678" y2="146" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5"/>
  <line x1="145" y1="146" x2="145" y2="174" stroke="#10b981" stroke-width="1.5"/>
  <line x1="410" y1="146" x2="410" y2="174" stroke="#06b6d4" stroke-width="1.5"/>
  <line x1="678" y1="146" x2="678" y2="174" stroke="#ef4444" stroke-width="1.5"/>
  <rect x="20" y="174" width="250" height="134" rx="8" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-width="1.5"/>
  <text x="145" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">Path A: Splice Hit</text>
  <text x="145" y="220" font-size="10.5" text-anchor="middle" fill="currentColor">Pass done + UID structure matches</text>
  <text x="145" y="242" font-size="10.5" text-anchor="middle" fill="currentColor">Swap prefix; keep new tail verbatim</text>
  <text x="145" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#10b981">Measured block: 4.4 ms</text>
  <text x="145" y="290" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.75">1 LLM call (bg pass 1245 ms)</text>
  <rect x="285" y="174" width="250" height="134" rx="8" fill="#06b6d4" fill-opacity="0.12" stroke="#06b6d4" stroke-width="1.5"/>
  <text x="410" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">Path B: In-Flight Wait</text>
  <text x="410" y="220" font-size="10.5" text-anchor="middle" fill="currentColor">Pass still running &amp; window fits</text>
  <text x="410" y="242" font-size="10.5" text-anchor="middle" fill="currentColor">_await() joins worker; no duplicate</text>
  <text x="410" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#06b6d4">Measured wait: 818.5 ms</text>
  <text x="410" y="290" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.75">1 LLM call (avoids double billing)</text>
  <rect x="550" y="174" width="250" height="134" rx="8" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-width="1.5"/>
  <text x="675" y="198" font-size="12" font-weight="bold" text-anchor="middle" fill="currentColor">Path C: Splice Miss</text>
  <text x="675" y="220" font-size="10.5" text-anchor="middle" fill="currentColor">Prefix UID changed or no shrink</text>
  <text x="675" y="242" font-size="10.5" text-anchor="middle" fill="currentColor">Discard stale pass; run inline</text>
  <text x="675" y="268" font-size="12" font-weight="bold" text-anchor="middle" fill="#ef4444">Measured block: 1227.2 ms</text>
  <text x="675" y="290" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.75">2 LLM calls (safe fallback)</text>
</svg><figcaption class="text-center text-xs opacity-75 mt-2">Measured paths against agent/compaction/prepared_compaction.py with a local mock LLM (summary_delay = 1200 ms)</figcaption></figure>

## 4. Fine-Grained Permission Policies (`approvals.tools`) and Review Gates

Back in [Episode 1](/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/), our main operational concern with Hermes was unattended execution: interactive terminals prompted on dangerous commands, whereas `hermes -z` and cron jobs could blow right past. Releases v1.1.0–v1.1.2 close that gap with `approvals.tools` in `approval/tool_policy.py`.

Rules support tool globs and single-argument matching—for example `send_message(target=telegram:blocked-*): deny` or `mcp_gmail_send(to=*@partner.example): ask`. Crucially, the gate runs at the innermost tool dispatch funnels **on the final arguments after plugin `modify` hooks and `tool_execution` middleware**, entirely in deterministic Python without consulting any LLM.

Testing an intentionally overlapping rule set inside an isolated `HERMES_HOME` verified five hard boundaries:

1. **Specificity never loosens a stricter rule.** Pairing `"send_*": ask` with `"send_message": allow` and `"send_message(target=telegram:ops-alert)": allow` still evaluated to **`ask`**. Precedence is fixed at `deny > ask > allow`.
2. **RFC 5322 co-recipient extraction stops hiding behind display names.** Passing `to: "ok@a.example, Bob <evil@blocked.example>"` against `mcp_gmail_send(to=*@blocked.example): deny` extracted each comma-separated item and bare address, returning **`deny`**.
3. **`deny` overrides even `--yolo`.** `tool_policy_block()` returned an explicit refusal stating the call cannot run even under `--yolo` or `approvals.mode: off`.
4. **Unattended `ask` blocks when no TTY is present.** Calling `mcp_gmail_send(to="alice@partner.example")` without an interactive user returned `BLOCKED` (`no user is present to approve it`) instead of silently proceeding.
5. **Malformed policy files fail closed.** Changing one verb to an invalid `read_file: permit_all` logged `approvals.tools unusable` and blocked `read_file` rather than falling back to allow-all.

Every approved `ask` grant also hashes the canonical invocation arguments, so approving `send_message(to=alice)` in a session never silently authorizes `send_message(to=bob)`. Here is a tested minimal baseline for `<HERMES_HOME>/config.yaml`:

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

![Hermes Agent v1.1.2 approvals.tools fine-grained policy, fail-closed check, and pending memory staging](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/tool-policy-and-pending-memory.png)

Two companion review mechanisms landed alongside it:
- **Pending memory review (`memory.write_approval`)**: with `memory.write_approval: true`, we called `approval.write_approval.stage_write()` from a simulated `background_review` origin and verified atomic staging to `<HERMES_HOME>/pending/memory/a7164f58.json`, waiting for explicit `/memory pending` or Desktop dialog approval before touching `MEMORY.md`.
- **Guarded file write diffs (source-verified)**: in `tui_gateway/contracts/common.py`, v1.1.2 attaches `file_diff: ApprovalFileDiff` (full target path, secret-masked unified diff, and `partial` truncation flag) onto `PendingApproval` cards.

<figure class="not-prose my-6"><svg viewBox="0 0 820 300" role="img" aria-label="Hermes Agent v1.1.2 Plugin SDK, fine-grained approvals.tools policy, and Skill revocation pipeline" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:820px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor">
  <text x="410" y="24" font-size="14" font-weight="bold" text-anchor="middle" fill="currentColor">Defense-in-Depth Enforcement Pipeline for Tool Calls &amp; Extensions (v1.1.2)</text>
  <rect x="20" y="54" width="165" height="84" rx="8" fill="#6366f1" fill-opacity="0.14" stroke="#6366f1" stroke-width="1.5"/>
  <text x="102" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">Model Tool Request</text>
  <text x="102" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">Built-in / MCP /</text>
  <text x="102" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">hermes_sdk plugin</text>
  <line x1="185" y1="96" x2="218" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="218,91 228,96 218,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="228" y="54" width="170" height="84" rx="8" fill="#8b5cf6" fill-opacity="0.14" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="313" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">Hooks &amp; Middleware</text>
  <text x="313" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">modify / tool_execution</text>
  <text x="313" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">May rewrite final args</text>
  <line x1="398" y1="96" x2="431" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="431,91 441,96 431,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="441" y="44" width="190" height="104" rx="8" fill="#ef4444" fill-opacity="0.14" stroke="#ef4444" stroke-width="1.8"/>
  <text x="536" y="70" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">approvals.tools Gate</text>
  <text x="536" y="90" font-size="10" text-anchor="middle" fill="currentColor">Evaluates FINAL args (no LLM)</text>
  <text x="536" y="106" font-size="10" text-anchor="middle" fill="currentColor">Strictest wins: deny &gt; ask &gt; allow</text>
  <text x="536" y="122" font-size="10" text-anchor="middle" fill="currentColor">RFC 5322 parse + fail-closed</text>
  <line x1="631" y1="96" x2="664" y2="96" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.5"/>
  <polygon points="664,91 674,96 664,101" fill="currentColor" fill-opacity="0.55"/>
  <rect x="674" y="54" width="126" height="84" rx="8" fill="#10b981" fill-opacity="0.14" stroke="#10b981" stroke-width="1.5"/>
  <text x="737" y="80" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">Exec / Approval</text>
  <text x="737" y="100" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">File write diff card</text>
  <text x="737" y="116" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity="0.8">No-TTY ask blocks</text>
  <rect x="20" y="182" width="378" height="92" rx="8" fill="#f59e0b" fill-opacity="0.11" stroke="#f59e0b" stroke-width="1.4"/>
  <text x="209" y="206" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">Skill Loading: Revoked Skill List (revoked-skills.json)</text>
  <text x="209" y="226" font-size="10.2" text-anchor="middle" fill="currentColor">350 shipped entries + local cache (repo or sha256 content_hash)</text>
  <text x="209" y="246" font-size="10.2" text-anchor="middle" fill="currentColor">Blocks install, update, and already-installed load (--force ignored)</text>
  <rect x="422" y="182" width="378" height="92" rx="8" fill="#06b6d4" fill-opacity="0.11" stroke="#06b6d4" stroke-width="1.4"/>
  <text x="611" y="206" font-size="11.5" font-weight="bold" text-anchor="middle" fill="currentColor">Memory &amp; Plugins: Explicit Enable + Staged Review</text>
  <text x="611" y="226" font-size="10.2" text-anchor="middle" fill="currentColor">User plugins stay disabled until enabled; widened updates -&gt; needs_review</text>
  <text x="611" y="246" font-size="10.2" text-anchor="middle" fill="currentColor">memory.write_approval: true stages edits under pending/memory/</text>
</svg><figcaption class="text-center text-xs opacity-75 mt-2">Three deterministic boundaries in Hermes Agent v1.1.2 across tool dispatch, skill loading, and memory/plugin updates</figcaption></figure>

## 5. Skill Supply-Chain Cut and Revoked Skill List

Following the December 2026 wave of malicious agent skills, Hermes v1.1.0 made two decisive breaks:

First, **`skills.sh` and `ClawHub` are completely removed as skill sources** (PRs [#175162](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175162), [#175226](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175226)). In our CLI tests, `hermes skills install skills-sh/demo/evil-skill --yes` and `hermes skills install clawhub/demo/evil-skill --yes` both exited with code `1` and clear refusal messages. One subtle CLI detail: `hermes skills search deploy --source skills-sh` prints the same removal notice but exits with code `0`, which matters if CI scripts check exit status.

Second, **a shipped + live-cached Revoked Skill List (`tools/skill_revocation.py`) blocks malicious skills at install, update, and load time**. Counting `hermes_cli/data/revoked-skills.json` in v1.1.2 shows **exactly 350 entries** tied to the December 2026 malicious skills campaign. Matching uses only GitHub `repo` or `sha256:` `content_hash`—never skill names, which can be reused or renamed.

We tested post-install revocation end to end:
1. Installed a clean local skill (`demo-local-skill`) under `HERMES_HOME/skills/` with content hash `sha256:5ff96c89f5ee3b64`.
2. Verified `skill_view("demo-local-skill")` loaded normally.
3. Added that hash to `<HERMES_HOME>/cache/revoked-skills.json` and called `skill_view("demo-local-skill")` again. Hermes immediately blocked loading with `revoked: true`, printing the reason, listing date, and cleanup path without silently deleting files—and `--force` does not bypass it.

Every entry in the 350-item shipped list also carries a blunt `action` advisory: if a revoked malicious skill ever ran, uninstalling it is not enough—assume the host may be compromised, and rotate passwords and API keys from a clean device. Baking that warning directly into the runtime refusal is far more effective than a blog post nobody reads in time.

![Hermes Agent v1.1.2 removed skill sources, revoked skill load refusal, and hermes machines SSH registry](/assets/hermes-agent-1-1-plugin-sdk-precompaction-permissions-skills/skills-revocation-and-machines.png)

## 6. Cross-Machine SSH (`hermes machines`) and Remaining Release Boundaries

For multi-machine setups (laptop + NAS + GPU server), v1.1.0 unifies remote host definitions under `hermes machines`, writing a shared v2 registry at `<HERMES_HOME>/gateway-connections.json` consumed by CLI, Desktop, Webapp, and tool calls via `device="<id>"`.

Hands-on CLI checks verified the full lifecycle:
- `hermes machines add gpu-box ssh://ops@192.0.2.10:2222 --description "4090 training node" --no-test --json` persisted the host with `agentExec: true`.
- `hermes machines add homelab admin@192.0.2.20 --description "NAS backup" --no-agent --no-test` saved it with `[agent:off]`.
- `hermes machines deny gpu-box` and `hermes machines allow homelab` flipped execution grants cleanly and bumped `revision`.
- Validation rejected port `99999` (`rc=1`, `Port out of range 0-65535`) and blocked SSH option-injection style targets like `-oProxyCommand=id` at argument parsing (`rc=2`).

Each saved machine stores no plaintext password and lets you attach a hardware/purpose `--description` so the agent knows which host holds the GPU versus backups.

Four remaining items involve mobile apps, multi-hour disconnects, or Desktop UI trials; we verified them strictly from source code and release notes rather than fabricating GUI tests:

- **Disconnect recovery (6-hour window)**: `tui_gateway/methods_session.py` and `session_reaper.py` detach dropped transports without killing active turns, replaying ring-buffered events after `last_seen` on reconnect while scanning idle sessions every 300 seconds.
- **`/goal` 250-turn default**: confirmed in `apps/docs/.../goals.md` (`goals.max_turns: 250`), pausing cleanly at the cap until `/goal resume` or `/goal clear`. Metered API users should lower this to 30–50.
- **v1.1.1 mobile sign-in header fix (PR [#175946](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F175946))**: v1.1.0 placed `login_id` inside sign-in/refresh response bodies, breaking released Android sign-in and stalling iOS after token expiry. Moving it to an HTTP response header restored existing mobile apps without an app update, with one documented edge case if a gateway-to-gateway proxy rewrites `User-Agent`.
- **v1.1.2 repeat-task card trial (PR [#176049](/go/?to=https%3A%2F%2Fgithub.com%2FNousResearch%2Fhermes-agent%2Fpull%2F176049))**: offering a one-click schedule card after a repeatable task is currently a 50% trial limited strictly to *new installs that opt into usage metrics*; existing installs and messaging channels do not see it.

## 7. Verdict: Where Hermes v1.1.2 Fits Today

Across five episodes of this series, the leading open-source personal agents have settled into distinct lanes:

- [OpenClaw](/blog/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/) remains the broadest all-in-one gateway, at the highest RAM and configuration footprint.
- [CowAgent 2.3.1](/blog/cowagent-2-3-1-sandbox-background-tasks-sync-guests/) shines in the WeChat ecosystem with `bwrap` sandboxing and guest sharing.
- **Hermes Agent v1.1.2** just closed its biggest production gaps: background pre-compaction turns context cuts into a 4.4 ms blip, `approvals.tools` puts recipient-level unattended safety into deterministic Python, the 350-entry revocation list plus exact dependency pins directly address recent supply-chain attacks, and `hermes_sdk` beta makes custom workflows testable without booting the entire agent.

A sensible rollout takes four steps: install from git with `uv sync --frozen` on Python 3.14; cap `display.prompt_suggestions` and `goals.max_turns` to fit your API budget; lock down outbound messaging, mail, and terminal calls in `approvals.tools`; and move your first recurring personal workflow into a `TestHost`-verified `hermes_sdk` plugin.
