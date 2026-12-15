---
title: "OpenClaw 2026.12.11 hands-on: compaction becomes a task-state checkpoint, upgrades are one-way, and denied cron runs finally count as failures"
description: "OpenClaw shipped seven stable releases between 2026.12.4 and 12.11 in a single week. Four changes matter for an always-on personal assistant, tested here: compaction moves from a five-heading summary to a nine-heading task-state checkpoint and refuses to compact when the model ignores the format; old config and databases cannot go back to 12.4 once upgraded; cron runs blocked by exec policy are recorded as failures instead of successes; and the fixed input of a new session's first request shrinks by more than half. Includes upgrade steps and pitfalls."
author: Remy
pubDate: 2026-12-15T09:00:00+08:00
lang: en
translatedFrom: openclaw-2026-12-11-compaction-checkpoint-cron-upgrade
tags:
  - ai-agents
  - open-source
  - security
  - memory
series: personal-agent
---

**Short answer:** upgrade, but in the right order. Compared with 12.4, OpenClaw 2026.12.11 changes three things that directly affect always-on use. Compaction now writes a nine-section "task-state checkpoint" that keeps your own messages verbatim, and if the model cannot produce a valid checkpoint, nothing is compacted at all. The 12.4 compaction settings are retired as a group and the database schema is migrated, so **once you upgrade, the old version can no longer open your data**. And when a command inside a cron job is blocked by policy, the run record finally says `error` instead of `ok`. On top of that, the first request of a new session drops from 78.6 KB to 37.5 KB.

The upgrade sequence I recommend:

```bash
openclaw backup create                 # back up first; this is your only way back
npm i -g openclaw@2026.12.11
openclaw doctor --fix --non-interactive  # remove retired settings, migrate databases
openclaw config validate               # restart the Gateway only after "Config valid"
```

| Change | 12.4 | 12.11 | What to do |
| --- | --- | --- | --- |
| Compaction format | A separate summary request with 5 headings, plus a deterministic record | A 9-heading checkpoint with `[m:n]` citations; OpenClaw pastes the quoted messages back | If you customized `compaction.mode`, `qualityGuard` or a compaction provider plugin, reread the docs |
| Model ignores the format | Retries, then writes a "degraded" summary; the session keeps going | One rewrite, a cold request with one more rewrite, then **nothing is written** | If a small local model is your main model, watch for `/compact` errors and use `/new` when needed |
| Old config | — | The CLI refuses to run; the Gateway deletes the keys on startup | Run `doctor --fix` |
| Rolling back | — | 12.4 refuses to open a schema-42 database | Run `backup create` before upgrading |
| Denied command in a cron job | `status: ok`, `succeeded` | `status: error`, `failed`, CLI exit code 1 | Monitoring scripts that read `cron runs` can now catch this failure |
| First request of a new session | 48,456-character system prompt, 17 tools | 16,811-character system prompt, 14 tools | Nothing |

This is the third installment of the "Open-source Personal Agents" series. The first two were comparisons: [the first covered memory and scheduled tasks](/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/), [the second covered WeChat and Feishu setup and running cost](/blog/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/). From here on, whenever one of the tracked projects ships a substantive release, it gets a dedicated deep test.

## Why only OpenClaw this week

Numbers come from the GitHub API a little after 9 a.m. on 2026-12-15 (Asia/Shanghai); release dates are UTC.

| Project | Stars | Latest stable | This week | This post |
| --- | --- | --- | --- | --- |
| OpenClaw | 396,186 | v2026.12.11 (12-14) | Seven stable releases, 12.5 to 12.11, touching compaction, cron and permissions | Deep test |
| Hermes Agent | 272,307 | v1.0.4 (12-14) | Patch release; full notes will ship with 1.1.0 | Skipped; for 1.0 itself see the [Hermes 1.0 hands-on](/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/) |
| nanobot | 50,767 | v0.5.1 (12-14) | Patch: reuses stable prompt content, better reconnect recovery | Skipped |
| ZeroClaw | 33,776 | v0.9.1 (12-13) | Fixes a shell path check vulnerability, adds Telegram group trust | Skipped until a major version |
| CowAgent | 48,344 | 2.3.0 (11-26) | No new release | — |
| QwenPaw | 38,786 | v2.3.0.post1 (11-18) | Still a v2.3.1 beta | — |
| NanoClaw | 31,281 | v2026.11.0 (11-20) | No new release | — |
| n8n-io/nod | 7,555 | nod-v0.10.16 (12-14) | Ships almost daily; desktop-first, Linux still a preview | Watching |
| CopilotKit/OpenBot | 15,772 | v1.2.22 (12-13) | Self-hosted Compose; destructive actions now ask first | Watching |
| andrewyng/openworker | 23,576 | v0.3.1 (10-05) | Commits, no new release | Watching |

No new open-source personal assistant with real traction surfaced on Hacker News or X this week. The most shared post on X was about a "personal agent RL environment", which is a training environment, not an assistant.

## Seven stable releases in a week: what changed

From December 8 to 14, OpenClaw shipped 12.5, 12.6, 12.7, 12.8, 12.9, 12.10 and 12.11, with betas in between. The two biggest were 12.6 (the release page lists 3,422 pull requests from 217 contributors) and 12.9 (2,752 commits in `v2026.12.8..v2026.12.9`). Most entries are fixes to the Control UI and mobile apps. The parts that matter for an always-on personal assistant fall into four groups:

- **Context compaction** (12.9): replaced by a structured checkpoint, with a batch of settings retired. This is the focus of this post.
- **Scheduled tasks** (12.6, 12.9): denied commands count as failures, ownership transfer, jobs no longer auto-disable after an account signs out, and an optional "convert a numeric check into a script".
- **Permissions follow the session** (rolling out since 12.5): direct Gateway requests, MCP Apps and ACP agents all follow the policy of the session and agent that uses them. In 12.11, `pairing approve` grants DM access only and no longer makes the sender a command owner as a side effect.
- **Untrusted memory writes** (12.6): if a turn used hosted web search, recalled a quarantined note, or relayed a subagent answer that came from the network, later writes to `MEMORY.md` / `USER.md` in that turn are marked untrusted and kept out of automatic context until you edit the file yourself.

The first two were tested; the last two are described from the docs and listed separately at the end.

## Compaction: from "summary" to "task-state checkpoint"

One of the biggest differences between a personal assistant and a coding agent is that a single session can run for weeks. The context always fills up, and when it does, it has to be compacted. How well that goes decides whether, three days later, the assistant still remembers that you only want window seats.

The test: the same mock model, the same five-turn conversation (a Tokyo team offsite: window seats only, a budget cap of 1800 per person, a flight shortlist, a hotel booking reference `QX7-4421-TYO`, a switch to ANA, two hotels still to compare), then `openclaw sessions compact`, then a look at what the model actually receives in the next request.

<figure class="not-prose my-6"><svg viewBox="0 0 800 510" role="img" aria-label="OpenClaw compaction: the 12.4 summary vs the 12.11 task-state checkpoint" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="26.0" font-size="15" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">OpenClaw compaction: the 12.4 summary vs the 12.11 task-state checkpoint</text><rect x="20.0" y="44.0" width="370.0" height="360.0" rx="5" fill="#64748b" fill-opacity="0.06" stroke="#64748b" stroke-opacity="0.55"/><text x="205.0" y="66.0" font-size="13" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">2026.12.4 (safeguard summary)</text><rect x="410.0" y="44.0" width="370.0" height="360.0" rx="5" fill="#3b82f6" fill-opacity="0.06" stroke="#3b82f6" stroke-opacity="0.55"/><text x="595.0" y="66.0" font-size="13" text-anchor="middle" font-weight="bold" fill="#3b82f6" fill-opacity="1">2026.12.11 (task-state checkpoint)</text><rect x="32.0" y="80.0" width="346.0" height="82.0" rx="5" fill="#64748b" fill-opacity="0.13" stroke="#64748b" stroke-opacity="0.55"/><text x="42.0" y="99.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">A separate request: no tools, its own summarizer system prompt</text><text x="42.0" y="115.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">5 headings: Decisions / Open TODOs /</text><text x="42.0" y="131.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Constraints/Rules / Pending user asks /</text><text x="42.0" y="147.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Exact identifiers</text><line x1="205.0" y1="162.0" x2="205.0" y2="178.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M205.0,178.0 L202.4,172.6 L207.6,172.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="32.0" y="180.0" width="346.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.13" stroke="#f59e0b" stroke-opacity="0.55"/><text x="42.0" y="199.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Plus: a prefix summary for split turns</text><text x="42.0" y="215.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Plus: a deterministic record (user</text><text x="42.0" y="231.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">messages, frequent identifiers), no model</text><line x1="205.0" y1="246.0" x2="205.0" y2="262.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M205.0,262.0 L202.4,256.6 L207.6,256.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="32.0" y="264.0" width="346.0" height="66.0" rx="5" fill="#ef4444" fill-opacity="0.13" stroke="#ef4444" stroke-opacity="0.55"/><text x="42.0" y="283.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Quality audit fails -&gt; retry (maxRetries)</text><text x="42.0" y="299.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Still failing -&gt; a &#x27;degraded&#x27; summary is</text><text x="42.0" y="315.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">written; session works, details may be lost</text><rect x="422.0" y="80.0" width="346.0" height="66.0" rx="5" fill="#3b82f6" fill-opacity="0.13" stroke="#3b82f6" stroke-opacity="0.55"/><text x="432.0" y="99.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Warm: the checkpoint instruction is appended to</text><text x="432.0" y="115.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">the next request; same prefix and tools, so the</text><text x="432.0" y="131.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">prompt cache applies. Cold request only if it won&#x27;t fit</text><line x1="595.0" y1="146.0" x2="595.0" y2="156.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,156.0 L592.4,150.6 L597.6,150.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="158.0" width="346.0" height="66.0" rx="5" fill="#3b82f6" fill-opacity="0.13" stroke="#3b82f6" stroke-opacity="0.55"/><text x="432.0" y="177.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">9 headings: Goal / Pending asks / In progress /</text><text x="432.0" y="193.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Next / Done / Decisions / Constraints /</text><text x="432.0" y="209.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Exact identifiers / Unverified; budget 6,000 tokens</text><line x1="595.0" y1="224.0" x2="595.0" y2="234.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,234.0 L592.4,228.6 L597.6,228.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="236.0" width="346.0" height="66.0" rx="5" fill="#10b981" fill-opacity="0.13" stroke="#10b981" stroke-opacity="0.55"/><text x="432.0" y="255.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">The model writes [m:n] citations; OpenClaw</text><text x="432.0" y="271.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">pastes the cited user messages back verbatim</text><text x="432.0" y="287.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Later compactions update the checkpoint in place</text><line x1="595.0" y1="302.0" x2="595.0" y2="312.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M595.0,312.0 L592.4,306.6 L597.6,306.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="422.0" y="314.0" width="346.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.13" stroke="#f59e0b" stroke-opacity="0.55"/><text x="432.0" y="333.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">Missing heading / unknown citation / over budget</text><text x="432.0" y="349.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">-&gt; one rewrite -&gt; cold request, one more rewrite</text><text x="432.0" y="365.0" font-size="11" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">-&gt; still failing: nothing written, history kept</text><rect x="20.0" y="418.0" width="760.0" height="76.0" rx="5" fill="#8b5cf6" fill-opacity="0.1" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="36.0" y="440.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Measured (same mock model, same 5-turn conversation)</text><text x="36.0" y="462.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">• Compliant model: 12.4 makes 2 model calls; 12.11 makes 1</text><text x="36.0" y="482.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">• Non-compliant: 12.4 makes 6 calls and writes a degraded summary; 12.11 makes 4 and refuses</text></svg></figure>

**12.4** sends a separate summary request: a dedicated summarizer system prompt, no tools, the conversation flattened into plain text, and an instruction to write under five headings: Decisions, Open TODOs, Constraints/Rules, Pending user asks and Exact identifiers. When a turn is split, it also writes a prefix summary. Finally, OpenClaw appends a "deterministic record" built without the model: the user messages that were compacted away and the most frequent identifiers. With a compliant model this takes two model calls, the injected summary block is 2,400 characters, and each user message appears twice, once under "recent turns preserved verbatim" and once in the deterministic record.

**12.11** uses a warm request: the checkpoint instruction is appended to the end of the next normal request, with the system prompt and all 14 tools unchanged, so the prefix hits the prompt cache. Only if that doesn't fit does it fall back to a cold request. The instruction asks for nine headings in a fixed order: Goal, Pending asks, In progress, Next, Done, Decisions, Constraints, Exact identifiers and Unverified, with a budget of 6,000 tokens. The key rule: every item under Pending asks and Constraints cites its source message as `[m:n]`, the model does not paraphrase, and OpenClaw pastes the exact text of each cited message right after the citation.

![The checkpoint injected into the next request after compaction in OpenClaw 2026.12.11: nine headings, each citation followed by the user's original message](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/compact-1211.webp)

I think this is the right design. Summaries go wrong most often when the model rewrites "a budget cap of 1800" as "a moderate budget", or copies a reference number with one character off. 12.11 takes the copying out of the model's hands: the model only decides which message is a constraint and which is a to-do, and the program pastes the original text. The checkpoint also ends with a note: to recover older details, use `sessions_search` and `sessions_history`, and do not guess. With a compliant model this takes one model call, and the checkpoint block is 1,319 characters, almost half the size of 12.4's.

A small detail shows that 12.4's safety net was not reliable either: in its deterministic record, "most referenced identifiers" caught only the file path `/home/me/trips/tokyo-2027.md`. The booking reference `QX7-4421-TYO` was missing and survived only in the quoted user messages.

### When the model ignores the format, the two versions make opposite choices

Switch the mock to replies that ignore the headings and the difference shows:

![When the model does not use the required headings: 12.4 writes a degraded summary with a warning, 12.11 refuses to compact and keeps the history as is](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/compact-fail.webp)

12.4 made six model calls (retrying both the main summary and the prefix summary) and still wrote a summary marked degraded, printed a warning and exited with 0. 12.11 made four calls (one warm rewrite, then a cold round with its own rewrite), reported `nothing was compacted`, exited with 1, and left the history untouched.

12.11's choice suits a personal assistant better. A bad summary that dropped a constraint silently replaces the original history, and every later turn builds on the wrong memory. Refusing to compact at least keeps the problem where it is, and you can still `/new` or switch to a larger model. The cost deserves a clear look, though: if your main model is a small local model that often fails to produce nine headings, automatic compaction will keep failing, and when the context really no longer fits, that turn ends with an error. If you run OpenClaw on a small model, the first thing to do after upgrading is a manual `/compact` to see whether it passes.

Two new compaction switches are worth knowing. `agents.defaults.compaction.idle` (off by default) compacts sessions above 150,000 tokens ahead of the first request after the cache expires. `notifyUser` posts a chat notice when compaction starts and finishes. The degraded warning ignores that switch and always appears.

## Upgrading is one-way

The 12.9 notes contain a sentence that is easy to miss: config edits made by Doctor are not undone automatically by reverting the code. In practice it is stricter than that.

I took a state directory used by 12.4, with three keys that were later retired (`compaction.mode: safeguard`, `qualityGuard.maxRetries` and `contextLimits.postCompactionMaxChars`), and ran 12.11 on it directly:

![12.4 config under 12.11: config validate reports unrecognized keys, agent --local refuses to run; gateway run deletes the keys and migrates the database on its own](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/upgrade.webp)

The two paths behave differently. On the command line, `openclaw agent --local` refuses to run, says the config is invalid and tells you to run `doctor --fix`. `openclaw gateway run` doesn't ask: on startup it deletes the three keys, migrates the state database from schema 41 to 42 and comes up normally. In other words, if your Gateway runs as a system service, a single restart after upgrading completes the migration, and you may never notice that your config was changed.

Migrating a second, identical copy with Doctor took 26 seconds and left `.pre-startup-migration-*.bak` files next to the databases. The Gateway's automatic migration left no such files.

![doctor --fix: saves pre-migration SQLite backups, upgrades the agent database from v43 to v47, removes the three retired keys; config validate passes afterwards](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/doctor-fix.webp)

Then I tried going back to 12.4:

![Rolling back to 2026.12.4: the state database is schema 42, the old build supports 41, refuses to open it and points to restoring a pre-upgrade backup made with backup create](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/rollback.webp)

12.4 refuses to open it and says exactly why: the database is schema 42 and it only supports 41; to use the older build, restore a backup made with `openclaw backup create` before the upgrade. On the test machine, `backup create` took 6 seconds and produced a 2.1 MB archive containing online copies of five SQLite databases plus checksums. An instance with dozens of sessions and months of history will be much larger, but this is not a step to skip.

<figure class="not-prose my-6"><svg viewBox="0 0 800 350" role="img" aria-label="Upgrading 12.4 -&gt; 12.11: which step is one-way" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="26.0" font-size="15" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Upgrading 12.4 -&gt; 12.11: which step is one-way</text><rect x="20.0" y="50.0" width="230.0" height="104.0" rx="5" fill="#64748b" fill-opacity="0.12" stroke="#64748b" stroke-opacity="0.55"/><text x="30.0" y="70.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">2026.12.4 state</text><text x="30.0" y="90.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">openclaw.json has</text><text x="30.0" y="105.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">compaction.mode / qualityGuard</text><text x="30.0" y="120.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">contextLimits.postCompactionMaxChars</text><text x="30.0" y="135.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">state DB at schema 41</text><line x1="250.0" y1="102.0" x2="280.0" y2="102.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M280.0,102.0 L274.6,104.6 L274.6,99.4 z" fill="currentColor" fill-opacity="0.6"/><rect x="282.0" y="62.0" width="210.0" height="80.0" rx="5" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55"/><text x="292.0" y="82.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">First: openclaw backup create</text><text x="292.0" y="102.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">About 6 s on the test box,</text><text x="292.0" y="117.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">2.1 MB archive (5 SQLite DBs)</text><line x1="492.0" y1="90.0" x2="540.0" y2="70.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,70.0 L536.0,74.5 L534.0,69.7 z" fill="currentColor" fill-opacity="0.6"/><line x1="492.0" y1="114.0" x2="540.0" y2="170.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,170.0 L534.5,167.6 L538.5,164.2 z" fill="currentColor" fill-opacity="0.6"/><rect x="542.0" y="40.0" width="238.0" height="66.0" rx="5" fill="#ef4444" fill-opacity="0.12" stroke="#ef4444" stroke-opacity="0.55"/><text x="552.0" y="60.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">12.11 CLI (agent --local)</text><text x="552.0" y="80.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">&#x27;config is invalid&#x27;, refuses to run</text><text x="552.0" y="95.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">points to openclaw doctor --fix</text><rect x="542.0" y="130.0" width="238.0" height="82.0" rx="5" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-opacity="0.55"/><text x="552.0" y="150.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">12.11 gateway run</text><text x="552.0" y="170.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">removes the retired keys itself</text><text x="552.0" y="185.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">migrates state DB to schema 42</text><text x="552.0" y="200.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">starts normally</text><line x1="660.0" y1="212.0" x2="660.0" y2="238.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5"/><path d="M660.0,238.0 L657.4,232.6 L662.6,232.6 z" fill="currentColor" fill-opacity="0.6"/><rect x="542.0" y="240.0" width="238.0" height="66.0" rx="5" fill="#f59e0b" fill-opacity="0.12" stroke="#f59e0b" stroke-opacity="0.55"/><text x="552.0" y="260.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Roll back to 12.4</text><text x="552.0" y="280.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">refuses: schema 42 &gt; 41</text><text x="552.0" y="295.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95">only a pre-upgrade backup helps</text><line x1="387.0" y1="142.0" x2="387.0" y2="272.0" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.5" stroke-dasharray="3 3"/><line x1="387.0" y1="272.0" x2="540.0" y2="272.0" stroke="#10b981" stroke-opacity="0.6" stroke-width="1.5"/><path d="M540.0,272.0 L534.6,274.6 L534.6,269.4 z" fill="#10b981" fill-opacity="0.6"/><text x="20.0" y="336.0" font-size="12" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.9">Migrations only remove: reverting the code does not restore deleted settings</text></svg></figure>

If you have a custom compaction provider plugin, or maintain a plugin that calls `registerCompactionProvider()`, those interfaces are gone as of 12.9, and the official plugin migration docs have matching entries. The 12.4 behavior where "setting a provider forces safeguard mode" went with them; custom summary logic now belongs to a context engine.

## Scheduled tasks: denied commands finally count as failures

[The first installment](/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/) tested how OpenClaw delivers scheduled-task results, and the second noted that 12.4 runs scheduled tasks with the caller's permissions. This time the question is different: when permissions block something, what does the run record say?

The test: `openclaw exec-policy preset deny-all` turns off command execution entirely; then an isolated cron job asks the agent to call `exec` and create a file under `/tmp`; then `openclaw cron run <id> --wait`.

![Same cron job, same deny-all policy: 12.4 records ok / succeeded, 12.11 records error / failed with the denial reason](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/cron-deny.webp)

Neither version ran the command, and neither created the file, so security is the same. The record is not. 12.4 writes `status: ok` and `succeeded`, with the tool's `exec denied` buried in the summary. 12.11 writes `status: error` and `failed`, the error field reads `execution_denied failure from exec (SYSTEM_RUN_DENIED)`, and the CLI exit code becomes 1.

This matters more for an always-on assistant than it seems. Nobody reads the run log of a "summarize my email at 8 a.m." job every day; you only notice when an alert arrives. Under 12.4, one permission change and the job quietly "succeeds" every day while doing nothing. Under 12.11 it lands in the failure list, and the Automations icon in the sidebar shows a red dot.

Other scheduled-task changes in the same window worth knowing (per the release notes):

- Jobs are no longer auto-disabled when an account signs out or signs in again. If the recorded account is removed, the next run uses another account on the same provider, which may change identity and billing. Jobs that were already disabled this way need one `openclaw automations enable <id>`.
- Job ownership can be transferred; until the recipient accepts, the job keeps running under the original owner and schedule.
- `cron.skipMissedJobs: true` makes recurring jobs missed while the Gateway was offline skip ahead to the next occurrence instead of catching up.
- 12.9 adds an optional "convert to script" for single-command numeric checks. It is only offered when the newest 20 runs include both quiet and alert outcomes followed by four agreeing runs, conversion needs your explicit consent, and the converted script still checks the current requester's permissions on every start.

## The fixed input of a new session shrinks by more than half

Same default install, same mock model, first request of a new session:

![First request of a new session in 2026.12.4 and 12.11: system prompt characters, tool count, tool schema bytes and total request bytes](/assets/openclaw-2026-12-11-compaction-checkpoint-cron-upgrade/prompt-size.webp)

| | 12.4 | 12.11 |
| --- | --- | --- |
| System prompt | 48,456 characters | 16,811 characters |
| Tools | 17 | 14 |
| Tool schema | 27,621 bytes | 18,607 bytes |
| Request body | 78,641 bytes | 37,497 bytes |

The 12.6 notes explain why: the deferred tool directory lists names only, skills are listed by name when both skill tools are available, and sessions without a messaging route no longer get the `message` tool. Long guidance about memory, delegation, sessions and the UI moved out of the system prompt into each tool's description. In the measured tool list, `subagents`, `agents_wait`, `message` and `github_publish` are no longer expanded by default and are found through `tool_search` when needed. The notes also say this applies to new sessions only; existing sessions keep their current prompt. The first installment measured a 47,318-character system prompt for everyday chat, and 12.4 here is in the same range; 12.11 is about a third of that.

On memory, with both versions on the lean profile, the resident memory the Gateway reported at the moment startup finished was 1,716 MB for 12.4 and 1,280 MB for 12.11. That is one sample each, with plenty of noise, so don't treat it as a stable saving. OpenClaw remains the heaviest project in this series and will not fit on a 1 GB VPS.

## Not tested, but worth knowing before you upgrade

- **Untrusted memory writes** (12.6): if a turn used hosted web search, recalled a quarantined note, or relayed a subagent answer that came from the network, later writes to `MEMORY.md` and `USER.md` are marked untrusted and kept out of automatic context. They come back once you change the file in the Control UI or an editor (the content has to actually change). Daily memory files are always excluded. This is a direct defense against prompt injection reaching long-term memory via the web; if you use OpenClaw to "get to know you over time", be aware that it can make some memories look as if they never took effect.
- **Pairing grants DM access only** (12.11): `openclaw pairing approve <channel> <code>` no longer makes the sender a command owner; add `--owner` if you want that.
- **Background services survive restarts** (12.9): eligible background commands keep running under the system service manager after a Gateway restart; Linux user services and macOS login sessions only.
- **Steering during long waits** (12.9): you can send a new instruction while the agent waits on a local command, child task or computer action, without killing the running command.

## Pitfalls

- While the Gateway is running, commands such as `openclaw agent --local` and `openclaw exec-policy preset` are refused because they need exclusive offline state. Drop `--local` to go through the Gateway for the first; for the second, stop the Gateway first.
- `openclaw gateway stop` now refuses to stop a Gateway started in the foreground, warning that this would stop "the operator's running gateway service" and asking for `--force`. In the second installment it failed to stop; now it declines to. Either way, you end your own test Gateway's process yourself.
- Slash commands cannot be sent with `openclaw agent -m "/compact"`; the CLI points you to `openclaw sessions compact <key>`, which goes through the Gateway.
- Deleting files under `agents/main/sessions/` does not clear a session: sessions live in the SQLite database, old messages for the same session key are still there, and duplicates show up in the checkpoint's message index. Use a fresh session key for controlled comparisons.
- After startup, the 12.11 Gateway on the lean profile runs 16 workers and its resident memory passes 1.2 GB during startup. When comparing two versions on a shared machine, run them one at a time.

## What this means compared with the others

In [the first installment](/blog/openclaw-hermes-nanobot-nanoclaw-personal-agents-compared/), Hermes Agent kept memory in check with hard size limits, while nanobot and NanoClaw relied on files. With this release, OpenClaw goes furthest on continuity within a session: the checkpoint has a fixed structure, original messages are preserved by the program, and a bad checkpoint is not written at all. What it does not solve is memory across sessions, which still relies on `MEMORY.md`, `USER.md` and memory search; 12.6 only adds an untrusted flag to writes.

Set against the unattended safeguards in [Hermes 1.0](/blog/hermes-agent-1-0-unattended-guard-subagents-mcp/), the two projects are converging on scheduled tasks: both treat "something went wrong while nobody was watching" as a failure that must be reported explicitly, not handled silently. If you care about the cost of compaction, read it alongside [the post on Claude Haiku 5.5 as a compaction engine](/blog/claude-haiku-5-5-subagent-compaction-cost-model/): the 12.11 warm request reuses the whole prefix, so with a prompt cache the compaction itself is cheap, while on a provider without caching it is one full-size request.

## What's next

The next installment again picks from OpenClaw, Hermes Agent, nanobot, NanoClaw and CowAgent, whichever ships a substantive release. Hermes 1.1.0, which will carry full notes since 1.0, is the next candidate; QwenPaw waits for a stable v2.3.1, ZeroClaw for a major version; nod and OpenBot get a first test once their self-hosted builds settle.

## What was tested and what wasn't

Tested:

- OpenClaw 2026.12.4 and 2026.12.11 installed with npm on the same Linux machine, each with its own HOME, set up with `onboard --non-interactive` against a local OpenAI-compatible mock model, Gateway on the lean profile.
- The mock returns fixed replies or tool calls based on instructions in the message and records every request body. Compaction requests, injected checkpoints, system prompt sizes and tool lists all come from those request bodies. "Compliant" and "non-compliant" are two fixed reply modes of the mock.
- Compaction: the same five-turn conversation, `openclaw sessions compact`, comparing call counts, request shape, injected content and failure behavior.
- Upgrading: two copies of a 12.4 state directory, one migrated by `gateway run` and one by `doctor --fix --non-interactive`; then opening the migrated directory with 12.4; time and size of `backup create`.
- Scheduled tasks: an isolated job under `exec-policy preset deny-all`, with the records from `cron run --wait` and `cron runs`.

Not tested:

- Checkpoint quality with a real model. The mock only shows how the pipeline works; whether a real model reliably writes nine headings with correct citations depends on the model.
- Automatic compaction (triggered near the context limit) and idle compaction; only manual compaction was tested.
- Untrusted memory writes, pairing permissions, background services across restarts and steering during waits; all described from the release notes.
- Actually restoring a `backup create` archive back to 12.4.
- Scheduled-task delivery over a real chat channel.

## References

1. OpenClaw releases: <https://github.com/openclaw/openclaw/releases>; v2026.12.11: <https://github.com/openclaw/openclaw/releases/tag/v2026.12.11>
2. 2026.12.6 release notes (untrusted memory writes, scheduled tasks, smaller prompts): <https://docs.openclaw.ai/releases/2026.12.6>
3. 2026.12.9 release notes (checkpoint compaction and migration, scheduled tasks): <https://docs.openclaw.ai/releases/2026.12.9>
4. 2026.12.11 release notes (pairing permissions and more): <https://docs.openclaw.ai/releases/2026.12.11>
5. Compaction concepts: <https://docs.openclaw.ai/concepts/compaction>
6. Database schemas and rollback: <https://docs.openclaw.ai/reference/database-schemas>
7. Releases skipped this week: Hermes Agent v1.0.4 <https://github.com/NousResearch/hermes-agent/releases/tag/v1.0.4>, nanobot v0.5.1 <https://github.com/HKUDS/nanobot/releases/tag/v0.5.1>, ZeroClaw v0.9.1 <https://github.com/zeroclaw-labs/zeroclaw/releases/tag/v0.9.1>
8. New projects on the watch list: <https://github.com/n8n-io/nod>, <https://github.com/CopilotKit/OpenBot>, <https://github.com/andrewyng/openworker>
