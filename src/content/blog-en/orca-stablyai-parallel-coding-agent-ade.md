---
title: "Orca explained: the 200k-star open-source agent IDE puts parallel coding agents in git worktrees, so where does the bottleneck go?"
seoTitle: "What is Orca (stablyai/orca)? An ADE for parallel coding agents, how it differs from a harness, and its real limits"
description: "Stably AI's open-source Orca (stablyai/orca, MIT) reached 202,586 GitHub stars on December 22, 2026. This article explains its worktree isolation, terminal daemon, remote runtimes, mobile app, Bots and CLI orchestration, separates the ADE layer from the harness layer, compares it with Claude Code, Codex, Cursor, OpenCode and Herdr, and collects community complaints about default Yolo permissions, memory use, remote connections, review cost and the star surge."
author: Remy
pubDate: 2026-12-22T12:00:00+08:00
lang: en
translatedFrom: orca-stablyai-parallel-coding-agent-ade
tags:
  - ai-agents
  - ai-coding
  - agent-harness
  - developer-tools
  - open-source
---

**Short answer:** Orca ([stablyai/orca](https://github.com/stablyai/orca)) is not a new coding agent, and it is not a model. It is an open-source (MIT) desktop agent IDE, which the project calls an ADE (agentic development environment). It puts the command-line agents you already use, such as Claude Code, Codex, Grok and OpenCode, into one window, gives each task its own git worktree, and ties together status tracking, diff review, remote execution and a phone app. As of December 22, 2026 (UTC+8), the GitHub API reports 202,586 stars and 13,133 forks.

Three dividing lines help you decide whether to use it:

| How you work | Better fit | Why |
| --- | --- | --- |
| One agent at a time, tasks in sequence | Claude Code, Codex or Cursor directly | Orca does not make a single agent smarter, and an extra layer of UI adds overhead |
| You prefer the terminal and run two or three sessions | tmux + `git worktree`, or a terminal multiplexer such as Herdr | Light and transparent, no GUI needed |
| You run several tasks or repos at once, or race several agents on one task and keep the best result | An ADE such as Orca | It handles isolation, status, review and remote takeover, not code generation itself |

One caveat belongs up front. Parallelism can raise how fast code gets produced, but it does not reduce how much code you have to read. More agents means more diffs, and what runs out first is usually human review time and subscription quota.

![Orca desktop and mobile: Bots and projects on the left, an agent conversation in the middle, diffs and changed files on the right, with the phone app showing the same fix in front (image: stablyai/orca repository README, MIT)](/assets/orca-stablyai-parallel-coding-agent-ade/orca-desktop-mobile-hero.jpg)

## Where Orca came from, and how far it has climbed

The repository was created on March 17, 2026, and the earliest release still listed is v1.0.12 from March 21. On March 27, contributor nwparker posted [Show HN: Open Source 'Conductor + Ghostty'](https://news.ycombinator.com/item?id=47549197). The pitch was modest: the team used Claude Code, Codex and Gemini all day and liked Ghostty, but wanted something that could keep several worktrees open and run several agents at once, so they open-sourced the tool they used internally. The post got 21 points.

The growth curve since then is steep. According to [MostStarred](https://moststarred.com/stablyai/orca), Orca passed 100K stars in the week of October 18. Its biggest week was the week of December 6, with 19,698 new stars, and it ranked first on GitHub's weekly trending list for the weeks ending December 6 and December 13. The same page says it gained 58,847 stars in the last four weeks, compared with 32,675 in the four weeks before. It did not peak at launch; it is accelerating half a year later.

![GitHub star history of stablyai/orca: slow growth from April to June, steady acceleration from July, past 140K by late November (image: star-history.com chart in the stablyai/orca README, MIT)](/assets/orca-stablyai-parallel-coding-agent-ade/orca-star-history.png)

The release pace is fast too. As of December 22, the latest desktop version is v1.4.318, and the Releases list holds 1,083 entries, including mobile builds such as Android packages and iOS symbol files. The GitHub contributors API lists 473 contributors, and the repository has about 35,000 commits. The release history shows 56 stable releases in March alone, and 35 and 32 in November and December. The README admits as much: "we ship daily, so this list is perpetually behind. The changelog is the real feature list."

The company behind it is Stably AI (legal entity Lovecast Inc.). Its [Y Combinator page](https://www.ycombinator.com/companies/stably-ai-orca) lists it as Winter 2022. The company started with Stably, an AI testing platform, and later pivoted to Orca. The page names two founders: CEO Jinjing Liang, previously a senior engineer on Google Chrome, and Neil Parker, previously a Tech Lead at Uber. Headcount comes in two figures. The YC page gives a company team size of 25, while a Chinese writer on X introduced the project under the title "stories of the 4 people behind it." The first counts the whole company as registered with YC; the second refers to the core people behind the project, so the two should not be compared directly.

## An ADE is not a harness: which layer does what

A post in the Chinese community puts it well. [0xlangeai wrote on X](https://x.com/0xlangeai/status/2128673446897017025) that Orca builds an ADE, sitting on top of a group of harnesses, to solve how a person collaborates with, schedules and accepts work from dozens or hundreds of agents, without being tied to any one model.

Split into three layers:

- **The model layer** generates. Models such as Opus, GPT and Grok decide what kind of code a single agent can write.
- **The harness layer** is the loop of one agent: how it calls tools, manages context and asks for permission. Claude Code, Codex, OpenCode and Pi belong here; we took that loop apart in [The Agent Harness Pattern: Lessons from Claude Code's Core Loop](/blog/inside-claude-code-agent-harness/).
- **The ADE layer** sits above several harnesses. It does not change an agent's loop. It decides who runs in which directory, who has finished, who is waiting for you, how to compare results, and where a person steps in.

This split has a direct engineering consequence: Orca's ceiling is set by the agents it hosts. If an agent picks the wrong approach or writes code that is hard to maintain, Orca will not catch it for you. What it can do is make it easier to see several attempts side by side and to mark problems on the diff. The [official docs](https://orca.dev/docs) say plainly that Orca is "not a model" and uses your own Claude, Codex or OpenCode subscription.

<svg viewBox="0 0 920 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The three layers of model, harness and ADE, and how Orca schedules parallel coding agents with one git worktree per task" style="width:100%;max-width:920px;height:auto;margin:1.25rem auto;display:block;border-radius:10px;background:#0f172a;border:1px solid #334155;font-family:system-ui,-apple-system,sans-serif;">
  <defs><marker id="orca-en-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L8,5 L0,9 z" fill="#94a3b8"/></marker></defs>
  <text x="24" y="32" fill="#e2e8f0" font-size="18" font-weight="700">Three layers: model, harness loop, and the ADE above a fleet of agents</text>
  <rect x="24" y="50" width="270" height="96" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="40" y="76" fill="#93c5fd" font-size="15" font-weight="700">Model layer</text>
  <text x="40" y="100" fill="#cbd5e1" font-size="13">Opus 5.5 · GPT-6 Astra · Grok 4.7 …</text>
  <text x="40" y="122" fill="#94a3b8" font-size="12">Your existing subscriptions; Orca sells no model</text>
  <rect x="324" y="50" width="270" height="96" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="340" y="76" fill="#86efac" font-size="15" font-weight="700">Harness layer (coding agent CLIs)</text>
  <text x="340" y="100" fill="#cbd5e1" font-size="13">Claude Code · Codex · OpenCode · Pi …</text>
  <text x="340" y="122" fill="#94a3b8" font-size="12">Tool calls, context, permissions, one session loop</text>
  <rect x="624" y="50" width="272" height="96" rx="8" fill="#1e3a5f" stroke="#38bdf8" stroke-width="2"/>
  <text x="640" y="76" fill="#7dd3fc" font-size="15" font-weight="700">ADE layer: Orca</text>
  <text x="640" y="100" fill="#cbd5e1" font-size="13">Worktrees · status · diff review</text>
  <text x="640" y="122" fill="#94a3b8" font-size="12">Remote · mobile · Bots · CLI</text>
  <line x1="294" y1="98" x2="320" y2="98" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <line x1="594" y1="98" x2="620" y2="98" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <text x="24" y="180" fill="#e2e8f0" font-size="16" font-weight="700">Orca's unit of parallelism: one task = one git worktree = one set of agent terminals</text>
  <rect x="24" y="196" width="190" height="240" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="40" y="222" fill="#fbbf24" font-size="14" font-weight="700">Entry points</text>
  <text x="40" y="250" fill="#cbd5e1" font-size="13">Desktop GUI</text>
  <text x="40" y="274" fill="#cbd5e1" font-size="13">orca CLI (agents can call it too)</text>
  <text x="40" y="298" fill="#cbd5e1" font-size="13">Mobile app (iOS / Android)</text>
  <text x="40" y="322" fill="#cbd5e1" font-size="13">Slack / Linear / GitHub</text>
  <text x="40" y="346" fill="#cbd5e1" font-size="13">→ Orca Bots</text>
  <text x="40" y="382" fill="#94a3b8" font-size="12">GitHub / Linear / Jira</text>
  <text x="40" y="400" fill="#94a3b8" font-size="12">Tasks can spawn a worktree directly</text>
  <rect x="250" y="196" width="170" height="240" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="266" y="222" fill="#fbbf24" font-size="14" font-weight="700">Repo base ref</text>
  <text x="266" y="246" fill="#94a3b8" font-size="12">Usually origin/main</text>
  <rect x="266" y="262" width="138" height="44" rx="6" fill="#0f172a" stroke="#334155"/>
  <text x="276" y="282" fill="#cbd5e1" font-size="12">Terminal daemon</text>
  <text x="276" y="298" fill="#94a3b8" font-size="11">Agents survive a closed window</text>
  <rect x="266" y="316" width="138" height="44" rx="6" fill="#0f172a" stroke="#334155"/>
  <text x="276" y="336" fill="#cbd5e1" font-size="12">Status detection</text>
  <text x="276" y="352" fill="#94a3b8" font-size="11">OSC titles + agent hooks</text>
  <rect x="266" y="370" width="138" height="52" rx="6" fill="#0f172a" stroke="#334155"/>
  <text x="276" y="390" fill="#cbd5e1" font-size="12">Where it runs</text>
  <text x="276" y="406" fill="#94a3b8" font-size="11">Local / SSH / remote server</text>
  <text x="276" y="418" fill="#94a3b8" font-size="11">/ one cloud VM per worktree</text>
  <rect x="460" y="196" width="250" height="70" rx="8" fill="#172554" stroke="#3b82f6"/>
  <text x="476" y="220" fill="#bfdbfe" font-size="13" font-weight="700">worktree A · fix/login-race</text>
  <text x="476" y="242" fill="#cbd5e1" font-size="12">Claude Code · own branch and files</text>
  <rect x="460" y="280" width="250" height="70" rx="8" fill="#172554" stroke="#3b82f6"/>
  <text x="476" y="304" fill="#bfdbfe" font-size="13" font-weight="700">worktree B · fix/login-race-2</text>
  <text x="476" y="326" fill="#cbd5e1" font-size="12">Codex · same task, second attempt</text>
  <rect x="460" y="364" width="250" height="70" rx="8" fill="#172554" stroke="#3b82f6"/>
  <text x="476" y="388" fill="#bfdbfe" font-size="13" font-weight="700">worktree C · billing-audit</text>
  <text x="476" y="410" fill="#cbd5e1" font-size="12">Grok / OpenCode · a different task</text>
  <rect x="730" y="236" width="166" height="160" rx="8" fill="#3f1d1d" stroke="#f87171" stroke-width="2"/>
  <text x="744" y="262" fill="#fca5a5" font-size="14" font-weight="700">Human review</text>
  <text x="744" y="288" fill="#fecaca" font-size="12">Diff against the start ref</text>
  <text x="744" y="310" fill="#fecaca" font-size="12">Comment on changed lines</text>
  <text x="744" y="332" fill="#fecaca" font-size="12">Batch comments back</text>
  <text x="744" y="354" fill="#fecaca" font-size="12">Commit, push, open PR</text>
  <text x="744" y="378" fill="#fca5a5" font-size="11">This is the real bottleneck</text>
  <line x1="214" y1="316" x2="246" y2="316" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <line x1="420" y1="300" x2="456" y2="231" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <line x1="420" y1="316" x2="456" y2="316" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <line x1="420" y1="332" x2="456" y2="399" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <line x1="710" y1="231" x2="742" y2="290" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <line x1="710" y1="316" x2="742" y2="316" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <line x1="710" y1="399" x2="742" y2="342" stroke="#94a3b8" stroke-width="2" marker-end="url(#orca-en-a)"/>
  <text x="24" y="458" fill="#64748b" font-size="11">A worktree isolates a checkout, not a security sandbox; agents still reach any file or network their process can.</text>
</svg>

## The core mechanism: one task, one worktree

The [Worktrees docs](https://orca.dev/docs/model/worktrees) call Orca "worktree-native." Instead of switching branches and stashing in one checkout, every task gets its own copy of the repository on disk. Each repo has a base ref (usually `origin/main`), and each worktree has its own start-from ref, branch, files and agent terminals. That is why several agents can edit code at the same time without overwriting each other.

A few details are easy to miss:

1. **Creation runs in the background.** After you submit the dialog, `git fetch` and `git worktree add` continue in the background, and you can switch to another worktree meanwhile.
2. **A new worktree is a clean checkout.** Gitignored files such as `node_modules` and `.env` do not appear automatically. Orca fills the gap in three ways: Shared Paths in repo settings (an APFS clone on macOS when possible, otherwise a symlink), `worktree.sharedDirectories` in `orca.yaml` at the repo root, and `.worktreeinclude` (literal paths only for now). `scripts.setup` in `orca.yaml` can install dependencies in the new worktree.
3. **Deleting a worktree also deletes its branch.** If the branch may still hold unmerged commits, Orca can offer a review step that preserves it.
4. **It is still a real git worktree.** You can `cd` in and use `git rebase` or `git cherry-pick` directly, and worktrees you created yourself with `git worktree add` can appear in the sidebar.

A background terminal daemon keeps sessions alive. If you close the window or the app crashes, agent processes keep running and Orca reattaches to them on the next launch. If the whole machine restarts, the processes are gone, and only the layout and last terminal output are restored.

Whether an agent is working or waiting for input is detected from the terminal's OSC title sequences and agent hooks. When an agent goes from working to idle, Orca sends a desktop notification and pushes the same signal to your phone.

## Beyond one window: orchestration, remote runtimes, mobile and Bots

**Orchestration.** The `orca` CLI ships with the desktop app, and agents can call it themselves to create worktrees and start other agents. On top of it sits an experimental orchestration layer. The [Orchestration docs](https://orca.dev/docs/cli/orchestration) break it into a Run (a namespace and the coordinator's inbox), Tasks (with dependencies and status), Dispatches (one attempt of a task on a terminal), Messages, and Decision gates (questions that block a task until the coordinator answers). It must be enabled under Settings → Experimental, and older commands such as `orca orchestration run` no longer do anything, a sign that the interface is still moving.

**Remote.** [Ways to run Orca](https://orca.dev/docs/ways-to-run) lists four locations: your own machine, an SSH host, a Remote Orca Server (beta), and a cloud VM per worktree (experimental, on your own cloud account). In SSH mode, files and agents live on the remote host while the UI stays on your laptop; a relay on that host holds the remote terminal sessions, so they keep running when you close the laptop. A Remote Orca Server keeps the full session state on the server, and laptops, the web and phones connect as clients. Two things to watch: agent logins on the server must be set up separately, because your laptop's logins do not carry over, and the pairing link works like a password.

**Mobile.** Once the iOS or Android app is paired with the desktop, you can check status, reply and handle source control. There are two connection paths: directly over LAN or Tailscale to the desktop port (6768 by default), or through Orca Relay (`relay.onorca.dev`), operated by Orca.

**Bots.** Orca Bots, launched in late November, let you hand a bug to a bot in Slack, Linear or GitHub. The bot fixes it with your own Claude Code or Codex and comes back with a pull request. A bot's personality and memory are plain Markdown files (`SOUL.md`, `MEMORY.md`). Bots can run on a schedule or be triggered when a PR opens, a check fails or a webhook fires. On December 19 the team added [bot folders](https://x.com/orca_build/status/2134307352211779634) for organizing dozens of bots by project.

![Orca Bots: Scout, CI Watch and other bots on the left; Scout handling a Safari pay-button bug and starting two workers in the middle; a task board and a question that needs a person on the right (image: stablyai/orca repository README, MIT)](/assets/orca-stablyai-parallel-coding-agent-ade/orca-bots-slack-linear.jpg)

There is more: a built-in browser per worktree with Design Mode (click an element and hand its HTML, styles and selector to the agent), Annotate AI Diff for commenting on diff lines and sending the comments back to the agent in one batch, subscription usage and multi-account switching, Computer Use, a mobile emulator, and community plugins. The README lists more than 30 preconfigured CLI agents.

## How it compares with Claude Code, Codex, Cursor, OpenCode and Herdr

These tools do not sit on the same layer, so asking which is "stronger" misses the point. Ask instead which part of the work each one owns.

| Tool | Layer | Good at | Weak at |
| --- | --- | --- | --- |
| Claude Code / Codex | Harness | Reasoning, tool calls and context management for one agent | An overview of many sessions across many repos |
| Cursor | Editor + agent | Writing and editing code inside the editor | Managing a fleet of CLI agents in parallel, task by task |
| OpenCode | Harness (open source) | Model choice and terminal experience | Scheduling across agents and machines |
| Herdr | Terminal multiplexer | Keeping terminal sessions alive, close to the command line | Graphical diff review, built-in browser |
| T3 Code | Lightweight control plane | Chat threads, approvals across devices | Full IDE-style editing and review panels |
| Orca | ADE | Worktree isolation, status, diff comments, remote, mobile, Bots | The editor itself; one HN commenter called it a good agent manager with a terrible editor |

The contrast between Herdr and Orca is the clearest. An HN user who runs both said Herdr is quite minimal, offering spaces and agents, while Orca includes bots, automations, GitHub integration, voice dictation and a lot of other extras. Another user who moved from Herdr to Orca cited browser CLI integration and how diffs are displayed. Someone else made the opposite point: the advantage of an ADE is also its disadvantage, because it takes cognitive load off you but also takes many decisions out of your hands.

## After going parallel, where does the bottleneck go?

This is the central judgment of this article: **Orca largely solves the problem of several agents overwriting each other's files, but it does not solve who reads all that code.**

Parallel development has a known difficulty: each agent passes on its own, but the combined result fails. When several agents change different files and each passes its own tests, the merge can still break because interfaces or conventions no longer match. For Orca, worktree isolation handles overwrites at the file level; semantic conflicts still need a person to judge them at merge time.

<svg viewBox="0 0 920 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How output, human review and subscription quota relate as parallel agents increase, plus tool choice by working style" style="width:100%;max-width:920px;height:auto;margin:1.25rem auto;display:block;border-radius:10px;background:#0f172a;border:1px solid #334155;font-family:system-ui,-apple-system,sans-serif;">
  <text x="24" y="32" fill="#e2e8f0" font-size="18" font-weight="700">More agents in parallel, sooner human review becomes the limit (schematic)</text>
  <line x1="70" y1="300" x2="520" y2="300" stroke="#64748b" stroke-width="1.5"/>
  <line x1="70" y1="60" x2="70" y2="300" stroke="#64748b" stroke-width="1.5"/>
  <text x="300" y="326" fill="#94a3b8" font-size="12" text-anchor="middle">Agents running at once →</text>
  <text x="30" y="180" fill="#94a3b8" font-size="12" transform="rotate(-90 30 180)" text-anchor="middle">Output per unit time →</text>
  <path d="M70,290 C160,200 250,140 330,115 C400,95 460,88 520,84" fill="none" stroke="#38bdf8" stroke-width="3"/>
  <path d="M70,285 C180,250 320,235 520,228" fill="none" stroke="#f87171" stroke-width="3" stroke-dasharray="7 5"/>
  <line x1="70" y1="190" x2="520" y2="190" stroke="#fbbf24" stroke-width="2" stroke-dasharray="3 5"/>
  <text x="360" y="78" fill="#7dd3fc" font-size="13">Diffs produced by agents</text>
  <text x="330" y="222" fill="#fca5a5" font-size="13">Diffs a person can review carefully</text>
  <text x="76" y="182" fill="#fcd34d" font-size="12">Subscription quota ceiling (depends on account and plan)</text>
  <rect x="300" y="232" width="220" height="62" rx="6" fill="#1e293b" stroke="#475569"/>
  <text x="310" y="252" fill="#cbd5e1" font-size="12">Gap between the two curves</text>
  <text x="310" y="270" fill="#cbd5e1" font-size="12">= changes merged without review</text>
  <text x="310" y="286" fill="#94a3b8" font-size="11">or PRs waiting in the review queue</text>
  <rect x="556" y="60" width="340" height="330" rx="8" fill="#1e293b" stroke="#475569"/>
  <text x="572" y="86" fill="#e2e8f0" font-size="15" font-weight="700">Choose by how you work</text>
  <text x="572" y="116" fill="#93c5fd" font-size="13" font-weight="700">One agent at a time</text>
  <text x="572" y="136" fill="#cbd5e1" font-size="12">Claude Code / Codex / Cursor alone is enough</text>
  <text x="572" y="168" fill="#93c5fd" font-size="13" font-weight="700">Terminal-first, 2–3 sessions</text>
  <text x="572" y="188" fill="#cbd5e1" font-size="12">tmux + git worktree, or a multiplexer like Herdr</text>
  <text x="572" y="220" fill="#7dd3fc" font-size="13" font-weight="700">Many tasks, agents and repos in parallel</text>
  <text x="572" y="240" fill="#cbd5e1" font-size="12">An ADE like Orca / T3 Code: status, diffs, remote, mobile</text>
  <text x="572" y="272" fill="#fca5a5" font-size="13" font-weight="700">Hoping parallelism removes review</text>
  <text x="572" y="292" fill="#cbd5e1" font-size="12">No: it moves the bottleneck from writing to reading</text>
  <text x="572" y="324" fill="#fcd34d" font-size="13" font-weight="700">Three things to do first</text>
  <text x="572" y="344" fill="#cbd5e1" font-size="12">1. Switch permission mode from Yolo to Manual</text>
  <text x="572" y="362" fill="#cbd5e1" font-size="12">2. Cap how many worktrees you keep open</text>
  <text x="572" y="380" fill="#cbd5e1" font-size="12">3. Give every PR an independent review</text>
  <text x="24" y="420" fill="#64748b" font-size="11">Direction only: output grows more slowly as agents are added, while review capacity stays flat; values vary by team and task.</text>
</svg>

Some people already add an extra review stage to cover this. [aanton_usov shared a setup on X](https://x.com/aanton_usov/status/2130384992094077158) where agents write the code and two AI reviewers check it before he does, using Orca worktrees and CodeRabbit. Another comparison post on X [put it bluntly](https://x.com/HuguClubs/status/2130860208507572514): when coding agents run in parallel, the scarce resources are subscription quota and human review time, and Orca's release notes read like a project built around those two limits.

This matches the argument in our post on [Lauren Tan's talk](/blog/lauren-tan-poteto-trust-before-parallel/): throughput comes from trust, and trust comes from verification. Parallelism only pushes more output in front of the verification step. Multi-agent PR review is itself becoming infrastructure; see [Anthropic Claude Code Review](/blog/anthropic-claude-code-review-multi-agent/).

## What the community actually says: praise and complaints

**Praise.** A user on r/ClaudeCode [wrote](https://www.reddit.com/r/ClaudeCode/comments/1vwjgyv/orca_ade_is_incredible/) that they had used cmux, herdr and iTerm before, found Orca's display of each session's status very useful, and especially liked the remote server, which puts sessions from two computers in one place. On HN, one user described moving from VS Code to Zed to ghostty/herdr and finally Orca, saying it feels like having all the needed tools in one place. Another said they moved from herdr because Orca has a phone app and a GUI avoids many problems with copying or selecting text.

**Complaints.** The problems are specific:

- **Resource use.** Someone on r/OrcaADE reported [1.4 GB of RAM on a fresh install with no agents connected](https://www.reddit.com/r/OrcaADE/comments/1xelv66/14gb_ram_fresh_install_using_brew_no_harnesses/), a UI that felt a little laggy, and the app staying active in the background after quitting with Cmd+Q. A daily user on LINUX DO [complained](https://linux.do/t/topic/3116676?tl=en) that each worktree takes two or three hundred megabytes. Replies pointed out that each worktree starts a new agent terminal, and that much of this is Claude Code's own overhead of roughly 300 MB per session.
- **Too many features.** The same LINUX DO user felt there were too many add-ons, saw no use for multi-agent collaboration, and said the mobile connection was not stable. They also noted that when one task must change several repositories, Orca lacks a higher-level concept that links those worktrees.
- **Remote connections.** In September, an HN user said that in remote mode tabs disappeared and reappeared, the screen hung, and projects disappeared, and that a fix they submitted as a PR had not been accepted after more than two weeks.
- **The editor.** The HN line "Orca is a good agent manager with a terrible editor bolted on" captures how some people coming from editors feel.
- **Pace of change.** A long-time user said the issue tracker and release frequency look frightening, but the app is rather polished and fast in practice.

## Security and defaults: change the permission mode first

For anyone using Orca on company repositories, the most important default is permissions. The [Supported agents docs](https://orca.dev/docs/agents/supported) state that newly launched agents get their permission-bypass flag by default: `--dangerously-skip-permissions` for Claude, `--dangerously-bypass-approvals-and-sandbox` for Codex, and `--yolo` for Gemini, Cursor and others. The docs warn that a worktree is an isolated checkout, not a security sandbox, and the agent can still access files and network resources available to its process. They recommend switching to Manual under Settings → Agents → Agent Permissions.

Bots are similar. The [Bot security docs](https://orca.dev/docs/bots/security) explain that new bots start with your chat permission setting, and Orca's default chat permission is Full access. If other people can ask the bot, or it reads outside mail, issues or messages, switch it to Ask for approval. Slack, GitHub and Linear requests pass through Orca Cloud, and some request text can stay there for a while after delivery; webhook bodies are kept for up to 7 days. Some rules are only instructions given to the bot, such as treating mail and messages as information rather than instructions. A model usually follows them, but they cannot be enforced.

Anonymous usage data goes to PostHog by default and can be turned off in settings. Pairing a phone is effectively close to remote shell access, so if a phone is lost, revoke it from the desktop. There is also a risk outside the software itself. Bots and automations keep agents running while you are away, and with Full access the cost of a mistake grows from "one session broke some files" to "changes kept happening for a while." The less supervised the work, the more you should tighten permissions and send every bot's output through PR review.

One more question you have to check yourself: whether rotating several subscription accounts, or running unattended bots on a personal subscription, complies with each provider's terms and your company policy. Orca will not decide that for you.

## How to read the star surge

When stars climb this fast, suspicion is natural. There is no public, reliable evidence that Orca's stars were faked, but it does sit in an environment full of impersonation. [alexrashkov warned on X](https://x.com/alexrashkov/status/2128774048285130818) that 13 fake repositories appeared within 22 seconds on the morning of December 4, posing as forks of claude-mem, Orca, T3 Code and others, with no code and only installers, each showing around 210 stars. So install only from `stablyai/orca` and orca.dev, and on Homebrew use the full name `brew install --cask stablyai/orca/orca`, because bare `orca` is an unrelated Plotly cask.

Stars show attention, not fit. To decide whether it is worth using, go back to the three dividing lines at the top.

## Getting started

1. Download the desktop app from [orca.dev/download](https://orca.dev/download); on macOS you can also install it with the full Homebrew name.
2. After the first launch, switch the permission mode to Manual, and turn off telemetry if you prefer.
3. Follow "Your first 3-agent session" in the official docs: give the same bug to three worktrees and three agents, compare the diffs, and keep only the best one.
4. Set a cap on how many worktrees you keep open at once, matched to how many PRs you can carefully review in a day.
5. If the repo depends on `.env` or local dependency folders, set up sharing and copying in `orca.yaml` or `.worktreeinclude` first; otherwise agents in a new worktree fail on missing dependencies.
6. On Linux, the GNOME screen reader is also called Orca, so the command-line entry point is `orca-ide`. Bare `orca` points to Orca's CLI only inside terminals that Orca manages.
7. Once you need to step away from your desk, look at SSH, Remote Orca Server and phone pairing; read the security notes before using Bots.

Back to the opening question: if you already run agents in several terminals at once and often lose track of which one is waiting for you or which files each one changed, Orca is worth a week of trying. If you mostly work alone, with one agent and one repo, the benefit is limited, and you take on one more Electron app that updates every day.

The direction Orca represents is clear. As writing code gets cheaper, the center of developer tools shifts from helping one person write to helping one person manage and accept the output of a fleet of agents. Orca does that job thoroughly, and it moves fast. But it does not review code for you. That step still depends on you, or on a review process you set up yourself.

## References

1. Orca repository (MIT): [stablyai/orca](https://github.com/stablyai/orca)
2. Orca site and docs: [orca.dev](https://orca.dev) / [What is Orca?](https://orca.dev/docs) / [Worktrees](https://orca.dev/docs/model/worktrees) / [Orchestration](https://orca.dev/docs/cli/orchestration) / [Ways to run](https://orca.dev/docs/ways-to-run) / [Supported agents](https://orca.dev/docs/agents/supported) / [Bot security](https://orca.dev/docs/bots/security)
3. Y Combinator company page: [Stably AI (Orca)](https://www.ycombinator.com/companies/stably-ai-orca)
4. Show HN (March 27, 2026): [Open Source 'Conductor + Ghostty'](https://news.ycombinator.com/item?id=47549197)
5. Hacker News discussion (December 16, 2026): [Orca is pretty much at this stage…](https://news.ycombinator.com/item?id=50922018)
6. Star statistics: [MostStarred: stablyai/orca](https://moststarred.com/stablyai/orca)
7. Third-party architecture and security analysis: [Inside Orca — Data Dynamics](https://www.data-dynamics.io/en/blog/orca-ai-agent-orchestrator)
8. Community threads: [r/ClaudeCode](https://www.reddit.com/r/ClaudeCode/comments/1vwjgyv/orca_ade_is_incredible/) / [r/OrcaADE memory use](https://www.reddit.com/r/OrcaADE/comments/1xelv66/14gb_ram_fresh_install_using_brew_no_harnesses/) / [LINUX DO workflow complaints](https://linux.do/t/topic/3116676?tl=en)
9. X posts: [0xlangeai on ADE vs harness](https://x.com/0xlangeai/status/2128673446897017025) / [aanton_usov's review setup](https://x.com/aanton_usov/status/2130384992094077158) / [orca_build launches bot folders](https://x.com/orca_build/status/2134307352211779634) / [fake repository warning](https://x.com/alexrashkov/status/2128774048285130818) / [HuguClubs on scarce resources](https://x.com/HuguClubs/status/2130860208507572514)
