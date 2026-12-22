---
title: "Jinjing Liang and Orca: from wedding livestreams and AI testing to a 200k-star ADE, and the judgments behind three turns"
seoTitle: "Orca founder Jinjing Liang: Lovecast, Stably, a 200k-star ADE, and the engineering of delegation"
description: "Orca founder Jinjing Liang (co-founder and CEO of Stably AI) and co-founder Neil Parker, traced from Chrome release infrastructure through Lovecast and Stably to the open-source ADE Orca: the bottleneck behind each turn, how release-infrastructure habits became multi-agent delegation, and where a no-model, no-lock-in strategy is strong or fragile."
author: Remy
pubDate: 2026-12-22T12:00:00+08:00
lang: en
translatedFrom: jinjing-liang-orca-stablyai-founder-story
tags:
  - ai-agents
  - ai-coding
  - agent-harness
  - developer-tools
  - open-source
---

**The short answer:** Jinjing Liang is co-founder and CEO of Stably AI, and Orca is built by the team she leads with co-founder Neil Parker. Orca is an MIT-licensed, open-source agent development environment (ADE) that lets one developer coordinate several coding agents, such as Claude Code and Codex, at the same time.[1][2] Its GitHub repository was created on March 17, 2026, and by December 22 it had 202,579 stars.[3] A small team got there in nine months not by training a model, but by reassembling what two earlier businesses had left behind. The wedding-livestream company Lovecast left behind a method for interviewing users. About two years of work on the AI testing product Stably left behind agent session management, task scheduling, and result verification. Her years building testing and release infrastructure on Chrome shaped the engineering priorities of the product.[4][5][6]

Three judgments from this path are worth reusing. First, when a direction stops working, figure out which original assumption was wrong, then take stock of which accumulated capabilities can still be used; changing direction does not mean starting from zero. Second, when general coding agents start absorbing the work of vertical tools, it can be better to extract the general layer underneath and open it to every agent than to defend a shrinking niche. Third, the bottleneck with many agents is not how many tasks you can start, but whether a person can find the work again, understand it, and review it. So decide in advance when a task may continue, when it must stop, and what artifact the person gets to review.

[![Cover image of the Yuzheng Sun interview: Yuzheng Sun on the left, Jinjing Liang on the right, with the title "What is an ADE? Managing 400 AI tasks at once"](/assets/jinjing-liang-orca-stablyai-founder-story/interview-thumbnail.webp)](https://www.superlinear.academy/c/recording/orca)

*Figure: Title card of Yuzheng Sun's August 2026 conversation with Jinjing Liang. This interview is the most complete first-hand source on her startup path and engineering approach.[5]*

## Who she is: two Cornell alumni, two companies together

YC's founder page says Jinjing Liang was previously a senior engineer on Google Chrome, is a Cornell alum, and is a two-time founder; it also lists Goldman Sachs and Fiberspark among her previous employers.[1] The YC company page adds that at Chrome she built the testing and release infrastructure that ships Google Chrome to billions of users.[2] InfoQ reports that she spent about five years there.[6] In a self-introduction on X she wrote that she is "originally from China," previously worked on Google Chrome, and is a YC founder.[7] Chinese-language interview programs and InfoQ write her name as 梁津晶, but her own English-language profiles do not show a Chinese name, so this article uses Jinjing Liang throughout.

On YC's page Neil Parker is described as "Prev TL @Uber," and the company page calls him one of Uber's youngest Tech Leads, who led multiple large-scale ML projects on Uber's Safety team.[2][8] His GitHub bio says he is CTO of Stably.ai.[9] Lovecast's own founder story says Neil and Jinjing came from different parts of the world and met at the same college; while planning their wedding they found that friends and family were scattered, and many guests, including their grandparents, could not attend in person. Existing streaming options were too complex for them and for their guests, so they built a product that made weddings easy to livestream.[10] A Cornell startup directory lists Jinjing Liang as Cornell '16 and Neil Parker as '15.[11]

On team size: the YC company page currently lists 25.[2] Vercel's customer story from February 2026 described Stably as a six-person team.[4] At the time of the August interview, the core team building Orca was four people.[5][6] "Four people built a 180k-star project" refers to the Orca core team, not to the whole company.

## First turn: wedding livestreams ran into frequency

Lovecast arrived near the end of the pandemic, quickly found users and revenue, and got into YC W22.[5][6] The problem was how often people needed it. A wedding is not a frequent purchase; a couple who has held one will probably never open the app again. Corporate events were not frequent enough either to sustain ongoing use. The result was that the company had to acquire a new batch of users every month. Revenue was possible, but scale was hard to keep growing.[5][6]

What survived was not code but a way of judging demand. Jinjing Liang says that whenever the team starts a new direction, they talk in depth with roughly 100 users, one phone call at a time, and ask what those people actually did in the past: why they started looking for this kind of product, which alternatives they had tried and where those fell short, and how much they had already spent on the problem. She stresses the last question, because she does not ask "would you pay for my product." People readily support an idea; the time and money they have already spent say more about where the problem ranks for them.[5] The team kept using this method at Stably and at Orca.

## Second turn: AI testing, built on what she learned at Chrome

After moving to enterprise software, the team built Stably, an AI testing product. It positioned itself as an AI QA engineer that understands code changes and automatically generates and runs end-to-end tests, so engineers, product managers, and QA staff do not have to hand-write Playwright or Cypress scripts.[2] The choice connects to her Chrome experience, where the core job was making sure every change could be reliably verified, passed, or stopped; Stably handed that job to agents.

Stably was not a failure. In 2025 it was selected for Vercel's AI Accelerator and received investment from Vercel Ventures.[4][6] Vercel's customer story of February 17, 2026 said Stably already had revenue, was converting enterprise pilots into contracts, and could launch new product lines in hours with six people.[4] In that story she recalled how the team's motto changed: "We used to say, if you see something, say something," and later it became "if you see something, just do it."[4] As late as May 2026, a Kernel customer story still described Stably as a company building both an AI end-to-end testing platform and Orca, and said browser cold starts for the testing platform had dropped from 10 to 20 seconds to 30 milliseconds.[12] The testing business did not vanish when the team turned to Orca.

What pushed the second turn was the progress of general coding agents. Tools like Claude Code and Codex could do more and more, and some of the testing and internal work that once required a separate developer tool could now be handed straight to them. The clear product boundary that AI testing once had began to shift.[5] For a team with revenue and enterprise customers, admitting that a vertical tool's space was shrinking and changing direction on purpose is much harder than moving after growth stalls.

## Third turn: pulling the testing agent's foundation out to build Orca

They took the session management from about two years of testing agents and made it a more general product.[5] A testing agent spends its day managing many parallel sessions: starting browsers, tracking progress, saving state, and judging whether results are trustworthy. The Kernel story notes that Stably's users often needed bursts of 200 or more parallel browser sessions.[12] Those capabilities overlap heavily with what "one person managing dozens of coding agents" requires.

<svg viewBox="0 0 900 470" width="100%" role="img" aria-label="Three turns of the Stably AI team from 2022 to 2026: Chrome infrastructure experience, Lovecast wedding livestreaming, Stably AI testing, and Orca" style="display:block;margin:1.5rem auto;max-width:900px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="pv-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker>
    <marker id="pv2-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/></marker>
  </defs>
  <text x="20" y="30" font-size="16" font-weight="700" fill="currentColor">From Chrome to Orca: three turns, and what each one carried forward</text>
  <rect x="16" y="52" width="196" height="150" rx="12" fill="#64748b" fill-opacity="0.10" stroke="#64748b" stroke-width="1.6"/>
  <text x="30" y="78" font-size="14" font-weight="700" fill="currentColor">Google Chrome</text>
  <text x="30" y="102" font-size="12" fill="currentColor" opacity="0.85">Testing and release</text>
  <text x="30" y="122" font-size="12" fill="currentColor" opacity="0.85">infrastructure for billions</text>
  <text x="30" y="142" font-size="12" fill="currentColor" opacity="0.85">Reliability as baseline</text>
  <text x="30" y="184" font-size="11.5" fill="#64748b">Before founding · about 5 years</text>
  <line x1="214" y1="127" x2="240" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-en)"/>
  <rect x="242" y="52" width="196" height="150" rx="12" fill="#ec4899" fill-opacity="0.10" stroke="#db2777" stroke-width="1.6"/>
  <text x="256" y="78" font-size="14" font-weight="700" fill="#db2777">Lovecast · 2022</text>
  <text x="256" y="102" font-size="12" fill="currentColor" opacity="0.85">Wedding / event livestreams</text>
  <text x="256" y="122" font-size="12" fill="currentColor" opacity="0.85">YC W22</text>
  <text x="256" y="142" font-size="12" fill="currentColor" opacity="0.85">Paying users and revenue</text>
  <text x="256" y="184" font-size="11.5" fill="#64748b">Legal entity Lovecast Inc.</text>
  <line x1="440" y1="127" x2="466" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-en)"/>
  <rect x="468" y="52" width="196" height="150" rx="12" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.6"/>
  <text x="482" y="78" font-size="14" font-weight="700" fill="#2563eb">Stably · AI testing</text>
  <text x="482" y="102" font-size="12" fill="currentColor" opacity="0.85">AI end-to-end testing agents</text>
  <text x="482" y="122" font-size="12" fill="currentColor" opacity="0.85">Vercel AI Accelerator 2025</text>
  <text x="482" y="142" font-size="12" fill="currentColor" opacity="0.85">Enterprise customers, revenue</text>
  <text x="482" y="184" font-size="11.5" fill="#64748b">~2 years · 6 people (Feb 2026)</text>
  <line x1="666" y1="127" x2="692" y2="127" stroke="#64748b" stroke-width="2" marker-end="url(#pv-en)"/>
  <rect x="694" y="52" width="190" height="150" rx="12" fill="#10b981" fill-opacity="0.11" stroke="#059669" stroke-width="1.6"/>
  <text x="708" y="78" font-size="14" font-weight="700" fill="#059669">Orca · from Mar 2026</text>
  <text x="708" y="102" font-size="12" fill="currentColor" opacity="0.85">Open-source ADE, MIT</text>
  <text x="708" y="122" font-size="12" fill="currentColor" opacity="0.85">Neutral layer, your subscriptions</text>
  <text x="708" y="142" font-size="12" fill="currentColor" opacity="0.85">Core team of 4 (Aug 2026)</text>
  <text x="708" y="184" font-size="11.5" fill="#64748b">Over 200k stars by Dec 2026</text>
  <rect x="242" y="222" width="196" height="92" rx="10" fill="#dc2626" fill-opacity="0.07" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="256" y="246" font-size="12.5" font-weight="700" fill="#dc2626">Structural bottleneck</text>
  <text x="256" y="268" font-size="12" fill="currentColor" opacity="0.85">Weddings are one-off events</text>
  <text x="256" y="288" font-size="12" fill="currentColor" opacity="0.85">Corporate events not frequent</text>
  <text x="256" y="306" font-size="12" fill="currentColor" opacity="0.85">Re-acquire users every month</text>
  <rect x="468" y="222" width="196" height="92" rx="10" fill="#dc2626" fill-opacity="0.07" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="482" y="246" font-size="12.5" font-weight="700" fill="#dc2626">Structural bottleneck</text>
  <text x="482" y="268" font-size="12" fill="currentColor" opacity="0.85">General coding agents improve</text>
  <text x="482" y="288" font-size="12" fill="currentColor" opacity="0.85">and absorb standalone test tools</text>
  <text x="482" y="306" font-size="12" fill="currentColor" opacity="0.85">Vertical boundary rewritten</text>
  <rect x="694" y="222" width="190" height="92" rx="10" fill="#d97706" fill-opacity="0.08" stroke="#d97706" stroke-width="1.2" stroke-dasharray="5 4"/>
  <text x="708" y="246" font-size="12.5" font-weight="700" fill="#b45309">Where this path is fragile</text>
  <text x="708" y="268" font-size="12" fill="currentColor" opacity="0.85">Needs many models and tools</text>
  <text x="708" y="288" font-size="12" fill="currentColor" opacity="0.85">Heavy overlap with upstream</text>
  <text x="708" y="306" font-size="12" fill="currentColor" opacity="0.85">A feature lead is not a moat</text>
  <line x1="340" y1="202" x2="340" y2="220" stroke="#dc2626" stroke-width="1.5" marker-end="url(#pv-en)"/>
  <line x1="566" y1="202" x2="566" y2="220" stroke="#dc2626" stroke-width="1.5" marker-end="url(#pv-en)"/>
  <line x1="789" y1="202" x2="789" y2="220" stroke="#d97706" stroke-width="1.5" marker-end="url(#pv-en)"/>
  <rect x="16" y="336" width="868" height="116" rx="12" fill="#059669" fill-opacity="0.06" stroke="#059669" stroke-width="1.4"/>
  <text x="30" y="360" font-size="13" font-weight="700" fill="#047857">What each turn carried forward</text>
  <text x="30" y="384" font-size="12" fill="currentColor" opacity="0.88">Chrome → all stages: release and test infrastructure habits, reliability first, treating restore, isolation and review as product features</text>
  <text x="30" y="406" font-size="12" fill="currentColor" opacity="0.88">Lovecast → Stably / Orca: user-interview method (about 100 deep conversations, ask what they already spent), growth and retention lessons</text>
  <text x="30" y="428" font-size="12" fill="currentColor" opacity="0.88">Stably → Orca: about two years of session management, task scheduling, state preservation and result verification from testing agents</text>
  <text x="30" y="446" font-size="11.5" fill="#64748b">Sources: Lovecast site, YC company page, Vercel customer story (2026-02-17), Yuzheng Sun interview (2026-08), InfoQ (2026-12-21)</text>
</svg>

*Figure: The path of three turns. Each turn was forced by a structural bottleneck, but the methods and foundations from the previous stage carried into the next.*

Orca calls itself an ADE, and Jinjing Liang has drawn a specific line between it and a harness. Harnesses such as Claude Code, Codex, and OpenCode do the execution: they read files, run commands, and edit code, working through a task step by step. Orca did not build another harness of its own. It works on the layer above: how many tasks move forward at once, which one is stuck, how context is handed to another model, when the person should come back, and where the result gets reviewed.[5] For the loop structure of a harness itself, see [Agent Harness patterns distilled from the Claude Code core loop](/blog/inside-claude-code-agent-harness/).

Every time a task starts, Orca creates a separate Git worktree, branch, and agent terminal for it; the developer then reviews the diffs together, leaves feedback, and commits or opens a PR.[6] Users keep the Claude Code, Codex, and other tools they already subscribe to; the YC page puts it as "Bring your own subscription."[2]

## From Chrome release infrastructure to 400+ worktrees: how the skills carried over

At the time of the August interview, Jinjing Liang's own Orca environment held more than 400 Git worktrees, and more than 200 of them had become scheduled, recurring procedures.[5] The interviewer notes that these are persistent workspaces and workflows, not a claim that she personally watches 400 agents running at once.[13] She spends her time on something else: writing down where a procedure starts, what counts as done, which errors it may retry on its own, and what must come back to a person.[5]

Set beside Chrome release infrastructure, these designs answer the same kinds of questions.

<svg viewBox="0 0 900 440" width="100%" role="img" aria-label="Capability transfer from Chrome release infrastructure thinking to delegation engineering in Orca: reproducibility, isolation, state restore, review gates" style="display:block;margin:1.5rem auto;max-width:900px;font-family:system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="tf-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker>
  </defs>
  <text x="20" y="30" font-size="16" font-weight="700" fill="currentColor">The same infrastructure habits, a different worker: from release pipelines to 400+ worktrees</text>
  <rect x="16" y="50" width="270" height="36" rx="8" fill="#64748b" fill-opacity="0.14"/>
  <text x="151" y="73" font-size="14" font-weight="700" fill="currentColor" text-anchor="middle">Chrome testing and release infra</text>
  <rect x="614" y="50" width="270" height="36" rx="8" fill="#059669" fill-opacity="0.14"/>
  <text x="749" y="73" font-size="14" font-weight="700" fill="#047857" text-anchor="middle">Multi-agent delegation in Orca</text>
  
  <rect x="16" y="100" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="126" font-size="13" font-weight="700" fill="currentColor">Every release reproducible, traceable</text>
  <text x="30" y="148" font-size="11.5" fill="currentColor" opacity="0.82">Build, test and release trail recorded</text>
  <line x1="290" y1="133" x2="340" y2="133" stroke="#64748b" stroke-width="2" marker-end="url(#tf-en)"/>
  <rect x="344" y="108" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="129" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">A task needs a fixed home</text>
  <text x="450" y="147" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">worktree + branch + ticket</text>
  <line x1="560" y1="133" x2="610" y2="133" stroke="#64748b" stroke-width="2" marker-end="url(#tf-en)"/>
  <rect x="614" y="100" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="126" font-size="13" font-weight="700" fill="currentColor">400+ worktrees searchable later</text>
  <text x="628" y="148" font-size="11.5" fill="currentColor" opacity="0.82">Search task names, worktrees, Linear</text>
  <rect x="16" y="180" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="206" font-size="13" font-weight="700" fill="currentColor">Isolated environments</text>
  <text x="30" y="228" font-size="11.5" fill="currentColor" opacity="0.82">Test and release channels kept apart</text>
  <line x1="290" y1="213" x2="340" y2="213" stroke="#64748b" stroke-width="2" marker-end="url(#tf-en)"/>
  <rect x="344" y="188" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="209" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">One workspace per agent</text>
  <text x="450" y="227" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">Git worktree isolates changes</text>
  <line x1="560" y1="213" x2="610" y2="213" stroke="#64748b" stroke-width="2" marker-end="url(#tf-en)"/>
  <rect x="614" y="180" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="206" font-size="13" font-weight="700" fill="currentColor">Agents run in parallel without clobbering</text>
  <text x="628" y="228" font-size="11.5" fill="currentColor" opacity="0.82">Claude Code and Codex each take a task</text>
  <rect x="16" y="260" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="286" font-size="13" font-weight="700" fill="currentColor">Return to the last good state</text>
  <text x="30" y="308" font-size="11.5" fill="currentColor" opacity="0.82">Failed releases can roll back</text>
  <line x1="290" y1="293" x2="340" y2="293" stroke="#64748b" stroke-width="2" marker-end="url(#tf-en)"/>
  <rect x="344" y="268" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="289" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">Restore state after updates</text>
  <text x="450" y="307" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">Sessions, processes, dev servers kept</text>
  <line x1="560" y1="293" x2="610" y2="293" stroke="#64748b" stroke-width="2" marker-end="url(#tf-en)"/>
  <rect x="614" y="260" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="286" font-size="13" font-weight="700" fill="currentColor">App updates don't kill dozens of sessions</text>
  <text x="628" y="308" font-size="11.5" fill="currentColor" opacity="0.82">Users update daily, the team ships daily</text>
  <rect x="16" y="340" width="270" height="66" rx="10" fill="#64748b" fill-opacity="0.08" stroke="#64748b" stroke-width="1.3"/>
  <text x="30" y="366" font-size="13" font-weight="700" fill="currentColor">Gates and sign-off before release</text>
  <text x="30" y="388" font-size="11.5" fill="currentColor" opacity="0.82">Ship only after tests pass</text>
  <line x1="290" y1="373" x2="340" y2="373" stroke="#64748b" stroke-width="2" marker-end="url(#tf-en)"/>
  <rect x="344" y="348" width="212" height="50" rx="25" fill="#3b82f6" fill-opacity="0.10" stroke="#2563eb" stroke-width="1.3"/>
  <text x="450" y="369" font-size="12.5" font-weight="700" fill="#2563eb" text-anchor="middle">Humans step in at key points</text>
  <text x="450" y="387" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle">Done criteria + reviewable artifact</text>
  <line x1="560" y1="373" x2="610" y2="373" stroke="#64748b" stroke-width="2" marker-end="url(#tf-en)"/>
  <rect x="614" y="340" width="270" height="66" rx="10" fill="#10b981" fill-opacity="0.09" stroke="#059669" stroke-width="1.3"/>
  <text x="628" y="366" font-size="13" font-weight="700" fill="currentColor">Routine flows run; ambiguity calls a human</text>
  <text x="628" y="388" font-size="11.5" fill="currentColor" opacity="0.82">Hourly release agent, Slack when needed</text>
</svg>

*Figure: Four concerns of release infrastructure, and the corresponding designs in Orca once agents are the ones doing the work.*

**Reproducibility and retrievability.** A release system has to be able to say how a given version was built and tested. Orca's version of the problem is "I worked on a login bug three days ago, but I don't remember which window it was in." It indexes task names, worktree names, and Linear tickets together, so a user can get from a vague keyword back to the original working state.[5]

**Isolation.** Each task gets its own worktree, so agents do not directly overwrite each other's changes.[6] But a worktree isolates code workspaces, not permissions. InfoQ points out that in Orca's official documentation, the default launch configuration for some agents includes permission-bypass flags, so separate directories do not mean security and permission questions are solved.[6] Keeping directories apart and limiting permissions are two different things: the first stops agents from overwriting each other's code, and only the second decides which files and network resources an agent can touch.

**State restoration.** This shows the infrastructure mindset most clearly. The team were heavy Ghostty and iTerm users, and kept hitting a small annoyance: app updates wiped running sessions. With one or two terminals, reopening them is tolerable. With fifty agents running, you have to work out again which were still working, which had finished, and which dev servers had been up, and many users simply stopped updating.[5] Orca therefore saves the running state behind each terminal; after an update, chat history comes back, and processes and dev servers that were running keep going. Saving and restoring are not mysterious in themselves; with hundreds of terminals open at once, memory, caching, code storage, and state tracking become the hard parts.[5] This affects iteration speed: users update daily only if they trust updates not to lose their work, and when most are on the latest version, feedback is faster and more consistent.[5] At the time of the August interview, the four-person core team shipped one stable release a day, each containing more than a hundred PRs.[14]

**Review gates.** A release needs passing tests before it ships. In delegation, the equivalent is that the person defines the completion criteria in advance and asks the agent to return an artifact that can be judged directly. She mentioned users who tell an agent: if something needs my decision, first make an HTML page showing the options, what the interface looks like, and the open questions; the person glances at it, annotates or chooses, and the agent continues. Code needs a diff and tests, a product change may need a browser or mobile emulator, and slides or video need a viewer where quality is visible.[5][13]

In a reply to a user on December 21, she listed the automations the team runs internally: updating documentation after a release is published, hourly GitHub issue and PR triage, scheduled X digests (invoking Grok inside Orca to pull context from X), reacting to Slack messages, and one-off tasks scheduled for a specific time.[15] In August, the release agent checked release progress every hour, gathered beta bugs from Linear and Slack, handled what it could, and messaged her on Slack when a decision needed her.[6]

[![User-shared screenshot of the Orca desktop: worktrees grouped by repository on the left, a Claude Code session in the middle, and a status column for several agents on the right](/assets/jinjing-liang-orca-stablyai-founder-story/orca-desktop-screenshot.webp)](https://x.com/sammysanchan)

*Figure: The Orca desktop as shared by a user on X. Worktrees are listed by repository on the left, and the column on the right shows the status of each agent session.*

One detail shows how she sees human involvement. A month before the interview, she still gave serious coding work to the strongest model available; after that she began using models that were capable enough but much faster. The reason was that she had seen the strongest model spend two days and nights following a wrong path on a key design. As long as a person still has to check in midway, the time a project takes is not just model runtime; it also includes waiting, inspecting, correcting, and trying again. In her words: "既然人需要这么重要的参与，人的参与体验也是非常重要的" (since people need to be involved in such an important way, the experience of that involvement matters a great deal too).[5] For tasks needing frequent human input, latency is itself part of capability.

## No model training, no vendor lock-in: where the moat is, and where it is fragile

Asked why four people were not afraid of being absorbed by OpenAI or Anthropic, Jinjing Liang first admitted that Orca overlaps heavily with Claude and Codex, and that being a few features ahead today is not a permanent moat.[5] She gave three reasons.

The first is who feels the problem. Many people inside model companies work with plentiful tokens and do not necessarily hit usage limits every day or need to switch providers mid-task. Orca's four people run into these problems daily, and they are among the most aggressive users of their own product.[5] The second is a short feedback path. She is user, product manager, and builder at once, so a problem she hits can be fixed the same day.[5] The third is opposite business goals. Anthropic wants more work to stay inside Claude, and OpenAI wants users to keep using Codex; Orca, by contrast, takes in improvements from Claude and from Codex alike.[5] At the time of the interview she bought one or two plans of about \$200 each from several providers and assigned tasks by speed, capability, and remaining quota.[5]

Neutrality also became a distribution channel. The team puts about 95% of its energy into the product and 5% into content.[6] Because users do not have to give up their existing tools, recommending Orca to a colleague does not require persuading them to drop what the company already pays for. And each time an upstream vendor ships a new capability, Orca can explain how to use it in a multi-agent workflow.[5] The team also coined the term ADE on purpose.[5]

She put this plainly on X. On December 19 she denied acquisition rumors: "For all those rumors out there, no. Orca is not getting acquired." She went on to say that Orca is open enough that it aligns with virtually no one, because almost everyone wants to lock users into some ecosystem, which is against the DNA of Orca; she described its vision as being the place where users best multiply themselves.[16] Later the same day she wrote that she was glad products like Orca exist so users are not locked into one company: "Concentration of power is scary."[17]

[![star-history chart: the star curve of stablyai/orca rises steeply in 2026 and crosses the curve of microsoft/vscode near 180k stars](/assets/jinjing-liang-orca-stablyai-founder-story/orca-vs-vscode-star-history.webp)](https://x.com/JinjingLiang/status/2134114078742491151)

*Figure: The star-history comparison Jinjing Liang posted on X on December 19, captioned "Orca just bypassed VS Code on GitHub." The post drew about 290k views.[18] A few minutes later she added a post expressing respect for the VS Code team.[19]*

On December 3 she posted that Orca was the number one trending repository, yet it was not showing up in any of GitHub's trending lists, and that the team was working with GitHub to resolve it.[20] On December 8 she denied claims that the team paid people to promote Orca, and said much of the team's effort goes into merging and reviewing hundreds of PRs and shipping multiple releases a day.[21] On December 14 she announced that Orca had entered the top 50 GitHub repositories of all time by stars, reaching 180k.[22]

The fragile points are here too. The interviewer summarized the risk: if one vendor eventually wins models, coding agents, and team collaboration all at once, and users no longer need to work across tools, the space for an independent ADE shrinks.[5] Worktrees solve parallel-edit conflicts, not review. InfoQ cites developer discussions pointing out that five PRs can each look fine on their own yet make contradictory assumptions about the same interface, and that the real bottleneck is reviewing results, not starting tasks.[6] Orca makes review more convenient, but the person still has to understand the changes and take responsibility for them. Star counts show attention; they do not directly show retention.

## Who to listen to when user opinions pile up

A passage on product judgment helps explain why Orca changes so often. Jinjing Liang says that once a problem is confirmed, the team does not wait to find the single correct solution; it builds several versions quickly and watches real usage. Agent status, which is central to Orca today, started as a piece of information in a corner of the interface that almost nobody looked at. The team moved and redesigned it several times before placing it at the center of the management interface.[5]

She also says frankly that this feedback method is "not very scientific." PRs, issues, community discussions, and data are all just information; in the end these few people still decide what to build. The team dares to treat itself as the reference user because it has enterprise customer experience and happens to be a small team that uses AI intensively every day. She acknowledges that this condition does not automatically apply to every founder.[5] When the founder is a heavy user, the team sees friction earlier, but may also mistake its own preferences for everyone's.

Neil Parker says little in public interviews, but traces of the division of labor show where he sits. Replying to a user on X on December 21, Jinjing Liang said Neil "lives in the terminal" and makes sure the terminal gets lots of love.[23] Terminal session restoration, split views, and the command-line experience are exactly where the infrastructure problems described above are most concentrated. In GitHub's contributor statistics, nwparker ranks first with 11,337 commits, and her own account, AmethystLiang, ranks third.[3] Commit counts don't show who decided what, but they show this co-founder still writes code on the front line.

The small team's leverage comes from the same trade-offs. In the interview she said that talent in Silicon Valley is expensive and a four-person team cannot compete with big companies by adding people, so they have to make one person's effort do the work of ten; releases, community sorting, and many internal processes were turned into automation.[5] Her attitude toward her own turns is plain: "机会总是有的" (there are always opportunities); you certainly have to execute very well, "但这个不行，我就再试下一个" (but if this one doesn't work, I'll try the next).[5]

## Three judgments to take away

In practice:

If you are working on a product whose growth has stalled, first separate insufficient frequency of the underlying demand from poor execution. Lovecast was the former; no amount of polish changes the fact that people rarely hold more than one wedding. Then list what the team has learned to do that others cannot easily copy, and start the next turn from there if you can.

If you build an agent tool for one vertical step, regularly check whether general coding agents can already do that job in passing. If they can, consider extracting the session management, scheduling, and verification underneath it to serve more situations, rather than adding features inside a narrowing niche.

If you are starting to run several agents at once, pick one piece of work that repeats every week. Write down when it may continue on its own, what must come back to you, and what it should hand you for review.[5] Getting that one piece of work running is more useful than opening ten more chat windows.

## References

1. Y Combinator founder page: [Jinjing Liang - Founder of Stably AI (Orca)](https://www.ycombinator.com/founders/jinjing-liang)
2. Y Combinator company page: [Stably AI (Orca)](https://www.ycombinator.com/companies/stably-ai-orca)
3. Orca open-source repository (MIT, created 2026-03-17; star count from the GitHub API on 2026-12-22): [stablyai/orca](https://github.com/stablyai/orca); website: [orca.dev](https://orca.dev/)
4. Vercel customer story (2026-02-17): [How Stably ships AI testing agents in hours, not weeks](https://vercel.com/customers/how-stably-ships-ai-testing-agents-in-hours-not-weeks)
5. Written account of the Yuzheng Sun interview: [Orca CEO：当 AI 同时做二十件事，人该在哪里出手？](https://www.superlinear.academy/c/recording/orca); English editorial summary (2026-09-15): [When 400 AI Agents Need One Human](https://yuzheng.substack.com/p/when-twenty-ai-agents-need-one-human)
6. InfoQ (2026-12-21): [前谷歌华人女工程师带队、4人9个月干出18万星开源爆款Orca](https://www.infoq.cn/article/gEssMDuvMIQ48YmtMrPk)
7. Jinjing Liang's self-introduction on X (2026-12-03): [Hi everyone, I'm Jinjing, working on @orca_build](https://x.com/JinjingLiang/status/2128413980385566866)
8. Y Combinator founder page: [Neil Parker - Founder of Stably AI (Orca)](https://www.ycombinator.com/founders/neil-parker)
9. Neil Parker's GitHub profile: [nwparker](https://github.com/nwparker)
10. Lovecast founder story: [Our Story - Lovecast](https://www.lovecastapp.com/our-story)
11. Cornell startup directory: [Lovecast — Cornell Startup](https://bigredai.org/startup/lovecast)
12. Kernel customer story (2026-05-26): [How Stably builds an AI testing platform with Kernel](https://www.kernel.sh/customers/stably)
13. Yuzheng Sun on Substack (2026-09-15): [When 400 AI Agents Need One Human](https://yuzheng.substack.com/p/when-twenty-ai-agents-need-one-human)
14. Yuzheng Sun guest page, episode description: [梁津晶 Jinjing Liang：Stably AI (Orca)](https://www.lizheng.ai/guests/jinjing-liang)
15. Jinjing Liang on internal automations on X (2026-12-21): [we run Automations internally for a few high-leverage loops](https://x.com/JinjingLiang/status/2135124248293515358)
16. Jinjing Liang denying acquisition rumors (2026-12-19): [Orca is not getting acquired](https://x.com/JinjingLiang/status/2134110849501712542)
17. Jinjing Liang on not being locked in (2026-12-19): [I'm glad products like Orca and @reatools exist](https://x.com/JinjingLiang/status/2134386568265887835)
18. Jinjing Liang posting the star comparison (2026-12-19): [Orca just bypassed VS Code on GitHub](https://x.com/JinjingLiang/status/2134114078742491151)
19. Jinjing Liang on the VS Code team (2026-12-19): [And mad respect to VS Code and their team](https://x.com/JinjingLiang/status/2134114895440609637)
20. Jinjing Liang on GitHub Trending not listing Orca (2026-12-03): [Orca is #1 trending repo now](https://x.com/JinjingLiang/status/2128585873965166811)
21. Jinjing Liang denying paid promotion (2026-12-08): [Can't believe some X posts think we pay influencers](https://x.com/JinjingLiang/status/2130156720483946551)
22. Jinjing Liang announcing the top 50 (2026-12-14): [Orca has become the top #50 GitHub repo of all time](https://x.com/JinjingLiang/status/2132539366249562227)
23. Jinjing Liang on Neil Parker and the terminal (2026-12-21): [@nwparker_ lives in the terminal](https://x.com/JinjingLiang/status/2134930657885495764)
