---
title: "Open-source personal agents on WeChat and Feishu: setup effort and running cost of CowAgent, QwenPaw, ZeroClaw and nanobot"
description: "Four open-source personal agents that support personal WeChat, installed on one Linux box: how far WeChat and Feishu QR-code login gets with each, which credentials they ask for, who can message the bot by default, plus install size, idle memory, response time and fixed input per turn. Also covers what changed in nanobot 0.5.0, Hermes 0.23.6 and OpenClaw 2026.12.4."
author: Remy
pubDate: 2026-12-08T09:00:00+08:00
lang: en
translatedFrom: cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost
tags:
  - ai-agents
  - open-source
  - mcp
  - security
series: personal-agent
---

**Short answer:** If you want to talk to an agent from your own WeChat, CowAgent is the easiest. It is one process at 76 MB idle, it prints a QR code as soon as `channel_type` is set, and Feishu can create the app for you by QR code too. But it answers anyone who messages it, and its agent permission mode is `full-access`, so you must tighten it before going live. nanobot 0.5.0 has the most conservative defaults of the four: strangers must pair first, and a fresh install confines files and commands to the workspace. The price is 166 MB resident. QwenPaw has the widest channel list and the most complete console, but the default install ships without channel dependencies, the virtual environment passes 1 GB once they are in, and every turn carries more than 50,000 characters of fixed input. ZeroClaw is the lightest (one binary, 53 MB, about 45 ms per turn), but the official prebuilt package does not include WeChat, DingTalk, WeCom or QQ, so you have to compile those yourself.

| Your situation | Pick | First thing to do after install |
| --- | --- | --- |
| Mostly personal WeChat, ordinary hardware | CowAgent | Set `agent_permission_mode` to `workspace-write`. Telegram and Feishu have no private-chat allowlist, so do not make the bot public |
| Several of Feishu, DingTalk, WeCom, QQ, and you want safe defaults | nanobot 0.5.0 | Scan in with `nanobot channels login weixin` or `feishu`. If you upgraded an old config, switch `restrictToWorkspace` on by hand |
| A web console to click channels together, and you accept the overhead | QwenPaw | Install `qwenpaw[channels]` and apply the `channels-full` preset. Set `QWENPAW_TELEMETRY_DISABLED=1`. Change `dm_policy` away from `open` |
| A small VPS or a dev board, Telegram and Feishu only | ZeroClaw | The prebuilt package is enough. For WeChat, run `./install.sh --source --preset full` and budget memory and time for the compile |

This post is one installment of the "Open-source Personal Agents" series and compares two things: **channel setup** (especially personal WeChat and Feishu) and **deployment cost**. The reasoning is practical. Once a personal assistant is installed, the first hurdle is getting it into the chat app you use every day, and the second is how much of the machine it eats while it sits there. For the internals of coding harnesses such as Claude Code, see the [Agent Harness series](/blog/inside-claude-code-agent-harness/).

## The candidate list and why these four

Numbers below come from the GitHub API on the morning of 2026-12-08 (Asia/Shanghai). Release dates are UTC.

| Project | Stars | Latest release (UTC) | This time |
| --- | --- | --- | --- |
| openclaw/openclaw | 395,817 | v2026.12.4 (12-07) | Tracked project, lean profile tested |
| NousResearch/hermes-agent | 269,027 | v0.23.6 (12-02) | Tracked project, channel plugins checked |
| HKUDS/nanobot | 50,621 | v0.5.0 (12-07) | Included as a reference, new version tested |
| zhayujie/CowAgent | 48,274 | 2.3.0 (11-26) | Included |
| agentscope-ai/QwenPaw | 38,569 | v2.3.0.post1 (11-18) | Included |
| zeroclaw-labs/zeroclaw | 33,706 | v0.9.0 (11-12) | Included |
| nanocoai/nanoclaw | 31,229 | v2026.11.0 (11-20) | No new release, not tested |

The four chosen projects share two things: each implements Tencent's official personal WeChat bot interface (iLink), and each can connect to Feishu. That gives a fair "same job, four ways" comparison. OpenClaw and Hermes also have WeChat channels, but here they appear only as version checks, not in the channel comparison.

A few new names to watch this week: `n8n-io/nod` from the n8n team (7,107 stars, created in September, nod-v0.10.9 on 12-06), `CopilotKit/OpenBot` (14,866 stars), `andrewyng/openworker` from Andrew Ng's team (21,925 stars) and `liliMozi/openhanako` (6,907 stars). They go on the watch list for now; whether they get tested depends on their positioning and release cadence.

## How personal WeChat gets connected

<figure class="not-prose my-6"><svg viewBox="0 0 800 450" role="img" aria-label="Round trip of a personal WeChat channel (iLink)" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Round trip of a personal WeChat channel (iLink)</text><rect x="20.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="130.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Your WeChat (phone)</text><line x1="130.0" y1="80.0" x2="130.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><rect x="290.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.18" stroke="#3b82f6" stroke-opacity="0.55"/><text x="400.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Tencent iLink service</text><line x1="400.0" y1="80.0" x2="400.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><rect x="560.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.18" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="670.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Agent process</text><line x1="670.0" y1="80.0" x2="670.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><text x="400.0" y="94.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">ilinkai.weixin.qq.com</text><line x1="670.0" y1="116.0" x2="400.0" y2="116.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,116.0 L405.4,113.4 L405.4,118.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="110.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">1. Ask for a login QR code (get_bot_qrcode)</text><line x1="130.0" y1="146.0" x2="400.0" y2="146.0" stroke="#10b981" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,146.0 L394.6,148.6 L394.6,143.4 z" fill="#10b981" fill-opacity="0.85"/><text x="265.0" y="140.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">2. Scan with the phone and confirm</text><line x1="400.0" y1="176.0" x2="670.0" y2="176.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M670.0,176.0 L664.6,178.6 L664.6,173.4 z" fill="#3b82f6" fill-opacity="0.85"/><text x="535.0" y="170.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">3. bot_token comes back, stored locally</text><line x1="670.0" y1="206.0" x2="400.0" y2="206.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,206.0 L405.4,203.4 L405.4,208.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="200.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">4. getupdates long poll, ~35 s per round</text><line x1="400.0" y1="236.0" x2="670.0" y2="236.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M670.0,236.0 L664.6,238.6 L664.6,233.4 z" fill="#3b82f6" fill-opacity="0.85"/><text x="535.0" y="230.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">5. Your message arrives with a context_token</text><rect x="575.0" y="254.0" width="190.0" height="22.0" rx="5" fill="#f59e0b" fill-opacity="0.2" stroke="#f59e0b" stroke-opacity="0.55"/><text x="670.0" y="269.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">6. Call the model, run tools</text><line x1="670.0" y1="296.0" x2="400.0" y2="296.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,296.0 L405.4,293.4 L405.4,298.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="290.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">7. sendmessage must echo the context_token</text><line x1="400.0" y1="326.0" x2="130.0" y2="326.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M130.0,326.0 L135.4,323.4 L135.4,328.6 z" fill="#3b82f6" fill-opacity="0.85"/><text x="265.0" y="320.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">8. The reply shows up in your WeChat</text><rect x="20.0" y="362.0" width="760.0" height="70.0" rx="5" fill="#f59e0b" fill-opacity="0.1" stroke="#f59e0b" stroke-opacity="0.95" stroke-width="1.5" stroke-dasharray="4 3"/><text x="32.0" y="384.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">Scheduled push reuses the context_token of the latest message</text><text x="32.0" y="403.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="#ef4444" fill-opacity="1">User silent for 24 h -&gt; push fails until they send any message</text><text x="32.0" y="422.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">Outbound connections only: no public IP or callback URL</text></svg></figure>

All four projects reach personal WeChat the same way: through the iLink bot interface that WeChat opened for personal accounts, served at `ilinkai.weixin.qq.com`. There are three steps. First, the agent asks iLink for a login QR code, you confirm it by scanning with your phone, and the agent stores a `bot_token` locally. Second, the agent long-polls `getupdates` with that token, about 35 seconds per round, and the call returns when a new message arrives. Third, replies go out through `sendmessage`, and the `context_token` from the incoming message has to be sent back unchanged.

Two consequences follow. The good one: every connection is outbound, so you need no public IP and no callback address. An old laptop at home or a VPS without a registered domain works. The limit shows up in scheduled jobs, because a proactive push also needs a `context_token` taken from some user message. CowAgent's documentation says it plainly: the bot can only send proactive messages within 24 hours of the user's last message, and after that scheduled pushes fail until the user sends anything. If you plan to have it post a daily briefing and then ignore it for several days, the briefing will stop.

Feishu is different. A self-built Feishu app can message users inside its availability scope at any time, with no "they must speak first" window. So if scheduled reminders and daily reports are your main use, Feishu or Telegram is more dependable than personal WeChat. If you mostly ask things on the fly and hand it tasks, WeChat's convenience wins. Connecting both is fine: all four support several channels at once, and CowAgent takes a comma-separated `channel_type`.

Two more things to know. CowAgent's documentation requires WeChat 8.0.69 or later. QwenPaw's documentation says the interface is still in limited beta and needs an access application. On the test box all four projects produced a login QR code, but whether scanning it works depends on whether your WeChat account has the capability.

## Dimension one: channel setup

### WeChat: three print a code at startup, ZeroClaw's prebuilt package does not have the channel

![Personal WeChat QR login output from CowAgent, nanobot and QwenPaw; the QR code itself is omitted](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/wechat-qr.webp)

CowAgent is the most direct. Put `"channel_type": "weixin"` in `config.json`, start `app.py`, and the log shows a QR link and an ASCII QR code; after you scan, the credentials land in `~/.weixin_cow_credentials.json`. The web console and the WeChat channel run in the same process.

nanobot has a dedicated command, `nanobot channels login weixin`, and if the gateway starts without a login it prints the QR code as well. Channel SDKs are installed on demand: `nanobot plugins enable <channel>` pulls the dependencies into the environment.

QwenPaw is where I got stuck. `pip install qwenpaw` ships without channel dependencies. After enabling WeChat in `agent.json`, the main process came up but the WeChat worker failed with `DEPENDENCY_UNSATISFIED`, missing `pycryptodome`. Only after installing `qwenpaw[channels]` (about 30 more packages) and running `qwenpaw plugins preset apply channels-full --offline` did the log show a scan link after a restart. The web console has a scan entry too, but while the plugin was incomplete the API returned 404 `PLUGIN_NOT_INSTALLED`, and once everything was installed I hit one 500 `RUNTIME_SOURCE_MUTATING`. The link in the log is the steadier route.

![QwenPaw's default install lacks channel dependencies; the scan link appears only after adding the channels extra and applying the preset](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/qwenpaw-deps.webp)

ZeroClaw's problem is at compile time. Each channel is a Cargo feature, the source has 35 `channel-*` features, and the official x86_64 Linux binary includes only some of them. With WeChat, DingTalk, WeCom and QQ configured, `zeroclaw channel list` shows all four as "configured, not compiled", while Telegram and Lark work.

![Channel list of the ZeroClaw 0.9.0 prebuilt package: WeChat, DingTalk, WeCom and QQ are not compiled in](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/zeroclaw-channels.webp)

The fix is the one it prints itself, `./install.sh --source --preset full`, or adding only the features you need. The cost is a full Rust build. On an 8-core, 16 GB machine that was running other services, a build with WeChat and a few other features pushed the load average above 40, left about 1.3 GB of available memory, and had to be aborted. On a small machine it is harder still; the realistic approach is to build elsewhere and copy the binary over.

### Feishu: two can create the app by QR code

![CowAgent and nanobot both create a Feishu app by QR code when no Feishu credentials are set; the QR code is omitted](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/feishu-scan.webp)

The traditional Feishu route is to create a self-built app on the open platform, turn on the bot capability, take the `app_id` and `app_secret`, and then set permissions and event subscriptions. All four use Feishu's long-connection (WebSocket) mode, so no public callback is needed.

CowAgent and nanobot skip the app-creation step. If `feishu_app_id` is not set, CowAgent asks Feishu for one-click app creation at startup and prints a QR code plus an `open.feishu.cn/page/launcher?user_code=...` link; scanning with the Feishu app creates the app and connects it. nanobot's equivalent is `nanobot channels login feishu`, which writes the new bot's credentials into the config after the scan. QwenPaw's Feishu, DingTalk and WeCom plugins declare a QR management capability, entered from the web console. ZeroClaw's Lark channel still needs `app_id` and `app_secret` typed in by hand.

### What each one asks for

| Channel | CowAgent 2.3.0 | nanobot 0.5.0 | QwenPaw 2.3.0.post1 | ZeroClaw 0.9.0 prebuilt |
| --- | --- | --- | --- | --- |
| Personal WeChat (iLink) | QR code, printed at startup | QR code, `channels login weixin` | QR code, needs `[channels]` and the preset | Not compiled, source build needed |
| Feishu | QR-created app, or app_id + secret | QR-created app, or app_id + secret | app_id + secret, scan entry in console | app_id + secret (Lark channel) |
| DingTalk | client_id + secret | client_id + secret | client_id + secret | Not compiled |
| WeCom smart bot | bot_id + secret | bot_id + secret | bot_id + secret | Not compiled |
| Telegram | BotFather token | BotFather token | BotFather token | BotFather token |
| Channel count | 11 chat channels, plus web and terminal | 19 | 17 channel plugins | 35 features in source; usable chat channels in the prebuilt package are mainly Telegram and Lark |

For the channels popular in China, DingTalk and WeCom both mean creating an app or bot in the vendor's console and copying a pair of ID and secret, and the four projects barely differ. The gap opens at WeChat and Feishu: where you can scan, you are talking to the agent from your phone within ten minutes, and where you have to type credentials, you first walk through the open-platform process.

### Who can talk to your bot

Once a channel is connected, the next question is what happens when a stranger messages it. The four defaults are far apart:

| Project | Private-chat default | How to let someone in |
| --- | --- | --- |
| nanobot | Empty `allowFrom` means deny | The sender gets a pairing code, you run `/pairing approve <code>` |
| ZeroClaw | A one-time pairing code is required | Bind with `/bind`; gateway requests carry `X-Pairing-Code`; the WeCom long-connection channel rejects everyone when its allowlist is empty |
| QwenPaw | `dm_policy` and `group_policy` default to `open` | Change to an allowlist and fill `allow_from` |
| CowAgent | Only a group-name allowlist, no private-chat allowlist | Anyone who finds a Telegram or Feishu bot can chat; personal WeChat is scan-bound to your own account, so its reach is naturally smaller |

Read that table next to permissions. When installed from source or Docker, CowAgent's `agent_permission_mode` defaults to `full-access`; only a fresh desktop or mobile install defaults to `workspace-write`. Its web console has no password and relies on listening only on 127.0.0.1. So a public Telegram bot plus full-access amounts to opening a machine that can run commands to anyone who searches for the bot's username. QwenPaw's defaults are open as well, though they are easy to change in the console.

Whichever you choose, five minutes of work before going live blocks most of the trouble. First, make sure private chats use an allowlist or pairing, not open access; CowAgent has no private allowlist, so do not share the Telegram or Feishu bot publicly, and limit the Feishu app's availability scope to yourself. Second, confine files and commands to the workspace: `restrictToWorkspace` in nanobot, `workspace-write` in CowAgent. Third, keep the web console on localhost, and use an SSH tunnel for remote access instead of binding to 0.0.0.0. The default shell permissions each project grants get amplified once a public channel is attached, because the person sending instructions is no longer only you.

## Dimension two: deployment cost

<figure class="not-prose my-6"><svg viewBox="0 0 800 480" role="img" aria-label="Deployment cost: resident memory vs fixed input per turn" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">Deployment cost: resident memory vs fixed input per turn</text><text x="20.0" y="54.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Idle RSS (MB, WeChat channel waiting for scan)</text><text x="165.0" y="75.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="64.0" width="98.8" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="276.8" y="75.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">76</text><text x="165.0" y="95.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="84.0" width="215.8" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="393.8" y="95.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">166</text><text x="165.0" y="115.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="104.0" width="352.3" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="530.3" y="115.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">271</text><text x="572.3" y="115.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">+~49 per channel worker</text><text x="165.0" y="135.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="124.0" width="68.9" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="246.9" y="135.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">53</text><text x="20.0" y="198.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Fixed input per turn (k chars = system prompt + tool schema)</text><text x="165.0" y="219.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="208.0" width="227.3" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="405.3" y="219.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">30.6k</text><text x="165.0" y="239.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="228.0" width="176.1" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="354.1" y="239.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">23.7k</text><text x="165.0" y="259.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="248.0" width="390.0" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="568.0" y="259.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">52.5k</text><text x="165.0" y="279.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="268.0" width="473.2" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="651.2" y="279.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">63.7k</text><text x="20.0" y="342.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">Install size (MB)</text><text x="165.0" y="363.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="352.0" width="150.3" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="328.3" y="363.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">318</text><text x="165.0" y="383.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="372.0" width="186.7" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="364.7" y="383.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">395</text><text x="165.0" y="403.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="392.0" width="477.0" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="655.0" y="403.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1009</text><text x="165.0" y="423.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="412.0" width="35.5" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="213.5" y="423.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">75</text><text x="255.5" y="423.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">ZeroClaw is a single binary</text><text x="172.0" y="158.0" font-size="10" text-anchor="start" font-weight="normal" fill="#ef4444" fill-opacity="0.9">Reference: OpenClaw 2026.12.4 gateway 1,383-1,749 MB</text><text x="400.0" y="470.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">Same 16 GB Linux host, same local mock model; smaller is cheaper</text></svg></figure>

All numbers below were measured on the same 16 GB Linux machine, with the four projects pointed at the same local OpenAI-compatible mock model that replies by fixed rules and logs each request body.

| Project | Install size | Dependencies | Idle resident memory (WeChat channel waiting for scan) | Single-turn response time |
| --- | --- | --- | --- | --- |
| CowAgent 2.3.0 | 279 MB venv + 39 MB repo | Python 3.12, about 70 packages | 76 MB, web and WeChat in one process | First reply in roughly 0.8 to 1 s |
| nanobot 0.5.0 | 395 MB (including WeChat and Feishu plugin dependencies) | Python, 108 packages and up | 166 MB | `agent -m` in 1.6 s |
| QwenPaw 2.3.0.post1 | 1,009 MB (with `[channels]`) | Python, 194 + 30 packages | Main process 271 to 302 MB, plus about 49 MB per channel worker | `task` in 4.5 to 8.6 s; the CLI alone takes 4 to 8 s to start |
| ZeroClaw 0.9.0 | 75 MB binary (39 MB archive) | Only glibc | 53 MB | About 45 ms (first cold start about 0.3 s) |

Most of QwenPaw's install size comes from the AgentScope ecosystem and the channel SDKs. nanobot's 395 MB includes the WeChat and Feishu plugin dependencies enabled for this test, so it would be smaller without channels. CowAgent's dependencies are the most restrained. ZeroClaw's binary links only glibc, libgcc and libm, so it runs once copied to a Linux machine of the same architecture; the same archive also holds two small tools, zerocode and zerorelay.

Resident memory decides whether it fits on a small machine. All four fit on a 1 GB VPS, but QwenPaw adds a worker process per channel, so four or five channels approach 500 MB. That is deliberate: each channel plugin runs in its own child process and talks to the main process over a protocol, and the missing-dependency error above is that child failing the protocol validation at startup. The benefit is that one crashed channel does not take down the main process or the other channels; the cost is memory growing linearly with channel count. CowAgent and nanobot run all channels in one process, which saves memory but means a broken SDK in one channel can affect the whole bot. For reference, the OpenClaw 2026.12.4 gateway on this machine totals 1.4 to 1.7 GB when idle.

The part people tend to overlook is fixed input per turn. Every model call sends the whole system prompt and tool definitions, which are billed as tokens and also eat context. From the request bodies the mock logged:

| Project | System prompt chars | Tools | Tool schema chars |
| --- | --- | --- | --- |
| CowAgent 2.3.0 | 9,584 | 17 | 21,020 |
| nanobot 0.5.0 | about 3,531 | 20 | 20,142 |
| QwenPaw (web chat) | 17,837 | 27 | 34,707 |
| ZeroClaw (`native_tools = true`) | 3,404 | 50 | 60,333 |

ZeroClaw is the biggest contrast: the lightest process, the heaviest request. It ships with 50 tools. With a custom OpenAI-compatible service it does not use native tool calling by default; it writes all 50 tool descriptions into the system prompt instead, 59,567 characters for that part alone, and the `tools` field in the request is empty. Adding `native_tools = true` to the provider config moves the tools into the `tools` field, but the total stays the same. In tokens: English and JSON run at roughly 4 characters per token, so 60,000-plus characters is around 15,000 tokens. A hundred turns a day means 1.5 million input tokens for the fixed part alone, before conversation history and tool results. Models with prompt caching can discount this, but caching needs a stable prefix and any change to the tool list invalidates it. What the machine saves can be spent twice over on the model bill. To bring it down, trim the tools you do not use in the config.

QwenPaw's CLI `task` mode exposes a single Skill tool and a 17,313-character system prompt, lighter than web chat, but it is not the entry point for everyday conversation. nanobot has the shortest system prompt, around 3.5 thousand characters.

## Also tested: new versions of tracked projects

### nanobot 0.5.0: tighter defaults on new installs, MCP discovered on demand

![nanobot 0.5.0: a fresh install defaults restrictToWorkspace to true and blocks an out-of-bounds command; MCP tools are reached through tool_search and call_tool](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/nanobot-050.webp)

This is a substantive release for nanobot. In 0.4.x the default was off and you had to turn on `restrictToWorkspace` by hand after install; a config generated by a fresh `nanobot onboard` in 0.5.0 already has it as `true`. In the test, `exec cat /etc/hostname` was blocked with a message calling it a hard policy boundary and telling the model not to retry with tricks, and `read_file` on the same file was blocked too. Note that this applies only to newly generated configs; a config carried over from 0.4.x is not changed automatically.

The other change is that MCP tools are now discovered on demand. After attaching a demo MCP server with three tools, the model saw 22 tools instead of 20, the extra two being `tool_search` and `call_tool`. The MCP server's own tools are no longer all expanded into the schema, and the system prompt lists only the server name and description. The model first calls `tool_search("shelf")` to find the tool, then `call_tool` on `mcp_demo_shelf_lookup`, and got the correct result. The more MCP servers you attach, the more context this saves; the reasoning is covered in [MCP server sprawl and tool selection at scale](/blog/mcp-server-sprawl-tool-selection-at-scale/). The release also replaces `edit_file` with `apply_patch` and reads the `.agents/skills` directory.

### Hermes 0.23.6: China-facing channels become plugins

![Hermes 0.23.6: the WeChat channel is now an official plugin, installed but disabled by default, and needs WEIXIN_ACCOUNT_ID and WEIXIN_TOKEN from a QR scan](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/hermes-weixin.webp)

It is a patch version by number, but it rolls up 586 PRs, and one of them hits users in China directly: Feishu, QQ, DingTalk, WeChat and WeCom are moved out of the core into plugins in `NousResearch/hermes-official-plugins`. A fresh install now has about twenty built-in platforms, including Telegram, Discord, Slack, WhatsApp, Signal, Matrix and Email. For WeChat you run `hermes plugins install weixin`, then `hermes plugins enable weixin`, and scan in `hermes gateway setup` to obtain `WEIXIN_ACCOUNT_ID` and `WEIXIN_TOKEN`. The plugin notes say existing users are migrated automatically and that from 0.24.0 the plugin is installed by default. The same release also removes the ByteRover and RetainDB memory backends, so anyone using them has to migrate first.

### OpenClaw 2026.12.1 to 12.4: how much the lean profile saves

12.1 adds `gateway.resources.profile` with lean, standard and auto, along with templates and a Swarms sub-agent view. 12.4 makes scheduled jobs run with the caller's permissions and tightens the workspace boundary. Sampled 90 to 120 seconds after the gateway became ready on this 16 GB machine, standard totals 1,579 to 1,749 MB, auto 1,678 MB, and lean 1,355 to 1,538 MB: one worker fewer, with the main process still above 1.1 GB. Lean targets machines under 8 GiB. I could not simulate a small-memory machine here, so all I can say is that on a large machine it saves little.

## Pitfalls during setup

- QwenPaw's `qwenpaw init --defaults` sends one anonymous install statistic by default; set `QWENPAW_TELEMETRY_DISABLED=1` to turn it off. The default model points at Kilo Code's free gateway (`kilo-auto/free`), so it chats even without an API key. If you care where data goes, change it first.
- For channels in QwenPaw, remember three steps: `pip install "qwenpaw[channels]"`, `qwenpaw plugins preset apply channels-full`, restart. With only the first, the worker still reports missing dependencies.
- ZeroClaw's `quickstart` and secret setup need an interactive terminal; for unattended deployment you have to write `~/.zeroclaw/config.toml` directly.
- Building ZeroClaw from source requires Rust 1.96.0 or later (`rust-version` in `Cargo.toml`), and the build directory had already reached about 900 MB when I aborted. Check disk and memory before you start.
- Many CowAgent log lines exist only in Chinese, such as the QR prompt, and setting `cow_lang` to `en` does not change that. English-speaking users will find troubleshooting a bit harder.
- CowAgent's Godcmd plugin prints a temporary admin password in the log at startup. Redact it if you ship logs elsewhere.
- A gateway started in the foreground by OpenClaw was not stopped by `openclaw gateway stop`; I had to find the process and end it myself.

## Strengths and weaknesses

**CowAgent.** Strengths: the most convenient for users in China. Personal WeChat and Feishu both scan in, the WeChat-family channels are the fullest (personal account, official account, customer service, WeCom app and smart bot), and it is the smallest resident Python implementation. Sub-agents are on by default (up to 3 concurrent), and on-demand MCP tool retrieval can be switched on (off by default; it retrieves only when MCP tools exceed 20, injecting at most 10 per turn). Weakness: defaults lean toward trust. Full-access on a source install, no private-chat allowlist, no console password.

**nanobot 0.5.0.** Strengths: the most careful safe defaults, with pairing, workspace restriction and on-demand MCP discovery, and both Feishu and WeChat scan in. Weakness: resident memory is more than twice CowAgent's, and upgraded installs do not tighten themselves.

**QwenPaw.** Strengths: many channels and a complete console, down to Xiaoyi, Yuanbao and SIP voice. Weakness: install size, startup time and fixed input per turn are the heaviest of the four; the default `open` policy and default telemetry need manual changes; channel dependencies are installed separately.

**ZeroClaw.** Strengths: deployment cost close to zero: one binary, 53 MB, about 45 ms per turn, pairing required by default. Weakness: the official package lacks the China-facing channels, a source build is hard on the machine, and fixed input per turn is the largest.

## What comes next

The next installment will again pick from OpenClaw, Hermes Agent, nanobot, NanoClaw and CowAgent whichever has a substantive new release. QwenPaw and ZeroClaw come back on a major version, and nod, OpenBot and openworker may be added as time allows. If you want to see how context and tools are managed once an agent runs continuously, read [Grow the harness, not the context](/blog/grow-the-harness-not-the-context/); for waking and auditing an always-on agent, see [OpenAI dots, taken apart](/blog/openai-dots-always-on-agent-engineering/).

## What was tested and what was not

Tested:

- CowAgent 2.3.0, QwenPaw 2.3.0.post1, ZeroClaw 0.9.0 and nanobot 0.5.0 installed on one Linux machine, each with its own HOME directory. Hermes 0.23.6 and OpenClaw 2026.12.4 were used for version comparison.
- All models were a local OpenAI-compatible mock that returns a fixed reply or tool call following instructions in the message and logs every request body. System prompt sizes and tool counts come from those request bodies.
- WeChat channels up to the point a QR code appears; Feishu scan-to-create up to the QR code; the compile status of channels in ZeroClaw's prebuilt package; default access policy and permissions confirmed from default config values and source.
- Install size, idle resident memory and single-turn response time.

Not tested:

- Real QR login and real message exchange. No real WeChat or Feishu account was used, so iLink beta eligibility, the 24-hour push limit and message delivery follow each project's documentation.
- Answer quality with a real model. The mock only shows how the pipeline runs.
- WeChat on a source-built ZeroClaw: the compile was aborted on the shared machine.
- The OpenClaw lean profile on machines under 8 GiB.
- Reddit discussion: the test box could not reach Reddit.

## Sources

1. CowAgent repository and 2.3.0: <https://github.com/zhayujie/CowAgent>; WeChat channel docs: <https://github.com/zhayujie/CowAgent/blob/master/docs/channels/weixin.mdx>; Feishu channel docs: <https://github.com/zhayujie/CowAgent/blob/master/docs/channels/feishu.mdx>
2. QwenPaw repository and v2.3.0.post1: <https://github.com/agentscope-ai/QwenPaw/releases/tag/v2.3.0.post1>
3. ZeroClaw repository and v0.9.0: <https://github.com/zeroclaw-labs/zeroclaw/releases/tag/v0.9.0>
4. nanobot v0.5.0 release: <https://github.com/HKUDS/nanobot/releases/tag/v0.5.0>
5. Hermes Agent v0.23.6 release: <https://github.com/NousResearch/hermes-agent/releases/tag/v0.23.6>; official plugin repository: <https://github.com/NousResearch/hermes-official-plugins>
6. OpenClaw v2026.12.4 release: <https://github.com/openclaw/openclaw/releases/tag/v2026.12.4>
7. New candidates: <https://github.com/n8n-io/nod>, <https://github.com/CopilotKit/OpenBot>, <https://github.com/andrewyng/openworker>, <https://github.com/liliMozi/openhanako>
