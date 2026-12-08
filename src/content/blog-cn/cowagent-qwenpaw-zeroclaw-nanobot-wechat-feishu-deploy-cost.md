---
title: "开源 Personal Agent 实测：CowAgent、QwenPaw、ZeroClaw、nanobot 接微信飞书要多少功夫，常驻要多少资源"
description: "四个支持个人微信的开源个人助理 agent 装在同一台 Linux 机器上，实测微信、飞书扫码接入，各家要什么凭证、默认谁能跟 bot 说话，再量安装体积、空闲内存、单轮响应和每轮固定输入。顺带测 nanobot 0.5.0、Hermes 0.23.6、OpenClaw 2026.12.4 的新变化。"
author: Remy
pubDate: 2026-12-08T09:00:00+08:00
lang: zh
tags:
  - ai-agents
  - open-source
  - mcp
  - security
series: personal-agent
---

**结论先说：** 想用自己的微信跟 agent 聊，CowAgent 最省事：一个进程、空闲 76 MB，配好 `channel_type` 启动就出二维码，飞书也能扫码自动建应用。但它默认谁发消息都回，agent 权限是 `full-access`，上线前要自己收紧。nanobot 0.5.0 是这四个里默认最保守的，陌生人要先配对，新装默认把文件和命令限制在工作区，代价是常驻 166 MB。QwenPaw 渠道和控制台最全，但默认安装不带通道依赖，装齐后虚拟环境超过 1 GB，单轮固定输入 5 万多字符。ZeroClaw 最轻（单个二进制、53 MB、单轮约 45 毫秒），可官方预编译包没有编进微信、钉钉、企业微信和 QQ，要用得自己从源码编。

| 你的情况 | 选哪个 | 装完第一件事 |
| --- | --- | --- |
| 主要在个人微信里用，机器配置一般 | CowAgent | 把 `agent_permission_mode` 改成 `workspace-write`；Telegram、飞书这类通道没有私聊白名单，别把 bot 公开 |
| 要接飞书、钉钉、企业微信、QQ 好几个，想要默认安全 | nanobot 0.5.0 | 用 `nanobot channels login weixin` 或 `feishu` 扫码；老配置升级上来的，手动打开 `restrictToWorkspace` |
| 想要网页控制台点点就能配通道，接受资源开销 | QwenPaw | 装 `qwenpaw[channels]` 并应用 `channels-full` 预设；设 `QWENPAW_TELEMETRY_DISABLED=1`；把 `dm_policy` 从 `open` 改掉 |
| 小内存 VPS 或开发板，只用 Telegram、飞书 | ZeroClaw | 用预编译包即可；要微信就 `./install.sh --source --preset full`，并留出编译的内存和时间 |

这是「Personal Agent 开源项目」系列的一期，比较两个维度：**通道接入**（尤其是个人微信和飞书）和**部署成本**。理由很实际：个人助理装好之后，第一道坎是怎么让它出现在你每天用的聊天软件里，第二道坎是它常驻要吃掉多少机器。Claude Code 这类 coding harness 的内部结构，见 [Agent Harness 系列](/cn/blog/inside-claude-code-agent-harness/)。

## 候选清单和入选理由

下表数字来自 2026-12-08 上午 9 点多（Asia/Shanghai）的 GitHub API，release 日期是 UTC。

| 项目 | 星数 | 最近 release（UTC） | 本期 |
| --- | --- | --- | --- |
| openclaw/openclaw | 395,817 | v2026.12.4（12-07） | 跟踪项目，顺带测 lean 档 |
| NousResearch/hermes-agent | 269,027 | v0.23.6（12-02） | 跟踪项目，顺带测通道插件化 |
| HKUDS/nanobot | 50,621 | v0.5.0（12-07） | 入选，作参照，同时测新版 |
| zhayujie/CowAgent | 48,274 | 2.3.0（11-26） | 入选 |
| agentscope-ai/QwenPaw | 38,569 | v2.3.0.post1（11-18） | 入选 |
| zeroclaw-labs/zeroclaw | 33,706 | v0.9.0（11-12） | 入选 |
| nanocoai/nanoclaw | 31,229 | v2026.11.0（11-20） | 无新版，本期不测 |

入选的四个有个共同点：都实现了腾讯官方的个人微信 bot 接口（iLink），都能接飞书。这让「同一件事各家怎么做」有得比。OpenClaw 和 Hermes 也有微信通道，不过它们在这期只作版本对比，不参与通道横评。

这周值得留意的新面孔：n8n 团队的 `n8n-io/nod`（7,107 星，9 月创建，12-06 发了 nod-v0.10.9），`CopilotKit/OpenBot`（14,866 星），吴恩达团队的 `andrewyng/openworker`（21,925 星），还有 `liliMozi/openhanako`（6,907 星）。它们暂时进观察名单，后面看定位和版本节奏再决定测不测。

## 个人微信是怎么接进来的

<figure class="not-prose my-6"><svg viewBox="0 0 800 450" role="img" aria-label="个人微信通道（iLink）的消息往返" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">个人微信通道（iLink）的消息往返</text><rect x="20.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#10b981" fill-opacity="0.18" stroke="#10b981" stroke-opacity="0.55"/><text x="130.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">你的微信（手机）</text><line x1="130.0" y1="80.0" x2="130.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><rect x="290.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#3b82f6" fill-opacity="0.18" stroke="#3b82f6" stroke-opacity="0.55"/><text x="400.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">腾讯 iLink 服务</text><line x1="400.0" y1="80.0" x2="400.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><rect x="560.0" y="40.0" width="220.0" height="40.0" rx="5" fill="#8b5cf6" fill-opacity="0.18" stroke="#8b5cf6" stroke-opacity="0.55"/><text x="670.0" y="64.0" font-size="12.5" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">agent 进程</text><line x1="670.0" y1="80.0" x2="670.0" y2="340.0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 3"/><text x="400.0" y="94.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">ilinkai.weixin.qq.com</text><line x1="670.0" y1="116.0" x2="400.0" y2="116.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,116.0 L405.4,113.4 L405.4,118.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="110.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">① 要登录二维码（get_bot_qrcode）</text><line x1="130.0" y1="146.0" x2="400.0" y2="146.0" stroke="#10b981" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,146.0 L394.6,148.6 L394.6,143.4 z" fill="#10b981" fill-opacity="0.85"/><text x="265.0" y="140.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">② 手机扫码、确认登录</text><line x1="400.0" y1="176.0" x2="670.0" y2="176.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M670.0,176.0 L664.6,178.6 L664.6,173.4 z" fill="#3b82f6" fill-opacity="0.85"/><text x="535.0" y="170.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">③ 返回 bot_token，agent 存在本机</text><line x1="670.0" y1="206.0" x2="400.0" y2="206.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,206.0 L405.4,203.4 L405.4,208.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="200.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">④ getupdates 长轮询，约 35 秒一轮</text><line x1="400.0" y1="236.0" x2="670.0" y2="236.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M670.0,236.0 L664.6,238.6 L664.6,233.4 z" fill="#3b82f6" fill-opacity="0.85"/><text x="535.0" y="230.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">⑤ 你发的消息到达，带 context_token</text><rect x="575.0" y="254.0" width="190.0" height="22.0" rx="5" fill="#f59e0b" fill-opacity="0.2" stroke="#f59e0b" stroke-opacity="0.55"/><text x="670.0" y="269.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">⑥ 调模型、跑工具</text><line x1="670.0" y1="296.0" x2="400.0" y2="296.0" stroke="#8b5cf6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M400.0,296.0 L405.4,293.4 L405.4,298.6 z" fill="#8b5cf6" fill-opacity="0.85"/><text x="535.0" y="290.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">⑦ sendmessage，必须带回 context_token</text><line x1="400.0" y1="326.0" x2="130.0" y2="326.0" stroke="#3b82f6" stroke-opacity="0.85" stroke-width="1.5"/><path d="M130.0,326.0 L135.4,323.4 L135.4,328.6 z" fill="#3b82f6" fill-opacity="0.85"/><text x="265.0" y="320.0" font-size="10.5" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.95">⑧ 回复出现在你的微信里</text><rect x="20.0" y="362.0" width="760.0" height="70.0" rx="5" fill="#f59e0b" fill-opacity="0.1" stroke="#f59e0b" stroke-opacity="0.95" stroke-width="1.5" stroke-dasharray="4 3"/><text x="32.0" y="384.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="0.95">定时任务主动推送：沿用最近一条消息的 context_token</text><text x="32.0" y="403.0" font-size="11.5" text-anchor="start" font-weight="normal" fill="#ef4444" fill-opacity="1">用户 24 小时没说话 → 推送失败，对方再发一条才恢复</text><text x="32.0" y="422.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.8">只有出站连接，不需要公网 IP 或回调地址</text></svg></figure>

四个项目接个人微信，走的都是同一条路：微信官方给个人号开放的 iLink bot 接口，服务地址是 `ilinkai.weixin.qq.com`。流程分三步。第一步，agent 向 iLink 要一张登录二维码，你用手机微信扫码确认，agent 拿到一个 `bot_token` 存在本机。第二步，agent 拿这个 token 对 `getupdates` 做长轮询，一轮大约 35 秒，有新消息就返回。第三步，回复调用 `sendmessage`，而且必须把收到的那条消息里的 `context_token` 原样带回去。

这套设计有两个直接后果。好的一面是整条链路都是 agent 主动往外连，不需要公网 IP、不需要回调地址，家里的旧电脑、没有备案域名的 VPS 都能跑。限制在定时任务上：主动推送也得用某条用户消息的 `context_token`。CowAgent 的文档写得很明确，机器人只能在用户最近一次发消息后的 24 小时内主动发消息，超时后定时推送会失败，用户随便发一句就恢复。如果你打算让它每天早上推日报，又好几天不跟它说话，这个推送就会断。

对比一下飞书：飞书自建应用在可用范围内可以随时给用户发消息，没有这种「对方得先说话」的窗口。所以如果定时提醒、日报是你用个人助理的主要场景，飞书或 Telegram 比个人微信稳；如果主要是随手问、随手让它干活，个人微信的入口优势更大。两个都接上也不冲突，四个项目都支持同时开多个通道，CowAgent 的 `channel_type` 用逗号分隔就行。

另外两点也要心里有数。CowAgent 文档要求微信客户端更新到 8.0.69 或以上；QwenPaw 文档则写着这个接口目前是有限内测，需要先申请。登录二维码在箱子上四家都拿得到，但扫码之后能不能用，取决于你的微信号有没有这个能力。

## 维度一：通道接入实测

### 微信：三家启动就出码，ZeroClaw 预编译包没编进去

![CowAgent、nanobot、QwenPaw 的个人微信扫码登录输出，二维码已省略](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/wechat-qr.webp)

CowAgent 最直接。`config.json` 里写 `"channel_type": "weixin"`，启动 `app.py`，日志里就打出二维码链接和字符画二维码，扫码后凭证存在 `~/.weixin_cow_credentials.json`。网页控制台和微信通道在同一个进程里跑。

nanobot 有专门的登录命令 `nanobot channels login weixin`，gateway 启动时如果还没登录，也会把二维码打出来。通道 SDK 按需装，`nanobot plugins enable <通道名>` 会把对应依赖装进环境。

QwenPaw 是在这一步卡住的。`pip install qwenpaw` 默认不带通道依赖，在 `agent.json` 里打开微信后，主进程起来了，微信 worker 却报 `DEPENDENCY_UNSATISFIED`，缺的是 `pycryptodome`。装 `qwenpaw[channels]`（多 30 个包）、再执行 `qwenpaw plugins preset apply channels-full --offline`，重启后日志才出现扫码链接。网页控制台也有扫码入口，但在插件没装齐时调用它，接口先返回 404 `PLUGIN_NOT_INSTALLED`，装齐后又碰到过一次 500 `RUNTIME_SOURCE_MUTATING`，用日志里的链接更稳。

![QwenPaw 默认安装缺通道依赖，补装 channels 额外依赖并应用预设后才出扫码链接](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/qwenpaw-deps.webp)

ZeroClaw 的问题出在编译期。它的每个通道是一个 Cargo feature，源码里有 35 个 `channel-*` feature，官方发布的 x86_64 Linux 二进制只编进了其中一部分。在配置里写好微信、钉钉、企业微信、QQ 之后跑 `zeroclaw channel list`，这四个都显示「configured, not compiled」，Telegram 和 Lark 可以用。

![ZeroClaw 0.9.0 预编译包的通道列表：微信、钉钉、企业微信、QQ 都没有编进去](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/zeroclaw-channels.webp)

解决办法是它自己提示的 `./install.sh --source --preset full`，或者只加需要的 feature。代价是 Rust 全量编译。在一台 8 核 16 GB、同时跑着别的服务的机器上，带上微信等几个 feature 的编译把负载拉到 40 以上、可用内存压到 1.3 GB 左右，最后只能中止。小内存机器上更难编，比较现实的做法是在别的机器上编好再拷过去。

### 飞书：两家能扫码自动建应用

![CowAgent 和 nanobot 在没有飞书凭证时都能扫码创建飞书应用，二维码已省略](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/feishu-scan.webp)

飞书传统的接法是去开放平台建一个自建应用，开机器人能力，拿 `app_id` 和 `app_secret`，再配权限和事件订阅。四家都用飞书的长连接（WebSocket）模式，不需要公网回调。

CowAgent 和 nanobot 都把建应用这一步省掉了。CowAgent 在没配 `feishu_app_id` 时启动，会向飞书申请一键创建应用，终端打出二维码和一个 `open.feishu.cn/page/launcher?user_code=...` 链接，用飞书 App 扫码就完成建应用和连接。nanobot 对应的命令是 `nanobot channels login feishu`，扫码后把新 bot 的凭证写进配置。QwenPaw 的飞书、钉钉、企业微信插件声明了二维码管理能力，入口在网页控制台。ZeroClaw 的 Lark 通道还是要手填 `app_id` 和 `app_secret`。

### 各家要什么凭证

| 通道 | CowAgent 2.3.0 | nanobot 0.5.0 | QwenPaw 2.3.0.post1 | ZeroClaw 0.9.0 预编译 |
| --- | --- | --- | --- | --- |
| 个人微信（iLink） | 扫码，启动即出 | 扫码，`channels login weixin` | 扫码，需 `[channels]` 和预设 | 未编译，需源码构建 |
| 飞书 | 扫码建应用，或 app_id + secret | 扫码建应用，或 app_id + secret | app_id + secret，控制台有扫码入口 | app_id + secret（Lark 通道） |
| 钉钉 | client_id + secret | client_id + secret | client_id + secret | 未编译 |
| 企业微信智能机器人 | bot_id + secret | bot_id + secret | bot_id + secret | 未编译 |
| Telegram | BotFather token | BotFather token | BotFather token | BotFather token |
| 通道总数 | 11 个聊天通道，另有 web 和终端 | 19 | 17 个通道插件 | 源码 35 个 feature，预编译包里能用的聊天通道主要是 Telegram 和 Lark |

国内常用的几个通道里，钉钉和企业微信都是去各自后台建应用或机器人，拿一对 ID 和密钥，四家差别不大。拉开差距的是微信和飞书：能扫码的，十分钟内就能在手机上跟 agent 说上话；要手填的，得先在开放平台走一遍流程。

### 谁能跟你的 bot 说话

通道接上之后，下一个问题是陌生人发消息怎么办。四家的默认值差得很远：

| 项目 | 私聊默认 | 怎么放行 |
| --- | --- | --- |
| nanobot | `allowFrom` 为空即拒绝 | 对方发消息后拿到配对码，你执行 `/pairing approve <code>` |
| ZeroClaw | 需要一次性配对码 | 用 `/bind` 绑定；网关请求要带 `X-Pairing-Code`；企业微信长连接通道白名单为空时拒绝所有人 |
| QwenPaw | `dm_policy` 和 `group_policy` 默认 `open` | 改成白名单并填 `allow_from` |
| CowAgent | 只有群名白名单，没有私聊白名单 | Telegram、飞书 bot 谁找到都能聊；个人微信因为是扫码绑定自己的号，范围天然小一些 |

把这张表和权限放在一起看更清楚。CowAgent 用源码或 Docker 安装时，`agent_permission_mode` 默认是 `full-access`，只有全新的桌面版和移动端安装才默认 `workspace-write`。它的网页控制台没有密码，靠的是只监听 127.0.0.1。也就是说，一个公开的 Telegram bot 加上 full-access，等于把一台能执行命令的机器开放给任何搜到 bot 用户名的人。QwenPaw 的默认值也是开放的，只是控制台里改起来方便。

不管选哪家，上线前花五分钟做三件事就能挡住大部分麻烦。第一，确认私聊策略是白名单或配对，而不是开放；CowAgent 没有私聊白名单，就别把 Telegram 和飞书 bot 公开分享，飞书应用的可用范围只勾自己。第二，把 agent 的文件和命令限制在工作区：nanobot 的 `restrictToWorkspace`，CowAgent 的 `workspace-write`。第三，网页控制台只监听本机，要远程访问就走 SSH 隧道，不要直接绑 0.0.0.0。各家默认放开的 shell 权限，在接上公开通道之后会被放大，因为发指令的人不再只有你自己。

## 维度二：部署成本

<figure class="not-prose my-6"><svg viewBox="0 0 800 480" role="img" aria-label="部署成本：常驻内存 vs 每轮固定输入" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-width:800px;display:block;margin:0 auto;font-family:inherit;color:inherit" fill="currentColor"><text x="400.0" y="24.0" font-size="14" text-anchor="middle" font-weight="bold" fill="currentColor" fill-opacity="1">部署成本：常驻内存 vs 每轮固定输入</text><text x="20.0" y="54.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">空闲 RSS（MB，微信通道等待扫码）</text><text x="165.0" y="75.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="64.0" width="98.8" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="276.8" y="75.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">76</text><text x="165.0" y="95.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="84.0" width="215.8" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="393.8" y="95.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">166</text><text x="165.0" y="115.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="104.0" width="352.3" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="530.3" y="115.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">271</text><text x="572.3" y="115.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">+每个通道 worker 约 49</text><text x="165.0" y="135.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="124.0" width="68.9" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="246.9" y="135.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">53</text><text x="20.0" y="198.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">每轮固定输入（千字符 = system prompt + 工具 schema）</text><text x="165.0" y="219.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="208.0" width="227.3" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="405.3" y="219.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">30.6k</text><text x="165.0" y="239.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="228.0" width="176.1" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="354.1" y="239.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">23.7k</text><text x="165.0" y="259.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="248.0" width="390.0" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="568.0" y="259.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">52.5k</text><text x="165.0" y="279.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="268.0" width="473.2" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="651.2" y="279.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">63.7k</text><text x="20.0" y="342.0" font-size="11.5" text-anchor="start" font-weight="bold" fill="currentColor" fill-opacity="1">安装体积（MB）</text><text x="165.0" y="363.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">CowAgent 2.3.0</text><rect x="172.0" y="352.0" width="150.3" height="14.0" rx="3" fill="#10b981" fill-opacity="0.55"/><text x="328.3" y="363.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">318</text><text x="165.0" y="383.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">nanobot 0.5.0</text><rect x="172.0" y="372.0" width="186.7" height="14.0" rx="3" fill="#3b82f6" fill-opacity="0.55"/><text x="364.7" y="383.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">395</text><text x="165.0" y="403.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">QwenPaw 2.3.0.post1</text><rect x="172.0" y="392.0" width="477.0" height="14.0" rx="3" fill="#8b5cf6" fill-opacity="0.55"/><text x="655.0" y="403.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">1009</text><text x="165.0" y="423.0" font-size="10.5" text-anchor="end" font-weight="normal" fill="currentColor" fill-opacity="0.95">ZeroClaw 0.9.0</text><rect x="172.0" y="412.0" width="35.5" height="14.0" rx="3" fill="#f59e0b" fill-opacity="0.55"/><text x="213.5" y="423.0" font-size="10.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.95" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">75</text><text x="255.5" y="423.0" font-size="9.5" text-anchor="start" font-weight="normal" fill="currentColor" fill-opacity="0.7">ZeroClaw 为单个二进制</text><text x="172.0" y="158.0" font-size="10" text-anchor="start" font-weight="normal" fill="#ef4444" fill-opacity="0.9">参照：OpenClaw 2026.12.4 网关 1,383–1,749 MB</text><text x="400.0" y="470.0" font-size="10" text-anchor="middle" font-weight="normal" fill="currentColor" fill-opacity="0.7">同一台 16 GB Linux 机器、同一个本地 mock 模型；数字越小越省</text></svg></figure>

下面的数字都在同一台 16 GB 内存的 Linux 机器上量，四个项目接同一个本地 OpenAI 兼容的 mock 模型，它按固定规则回复并记下每个请求体。

| 项目 | 安装体积 | 依赖 | 空闲常驻内存（微信通道等扫码） | 单轮回复耗时 |
| --- | --- | --- | --- | --- |
| CowAgent 2.3.0 | 虚拟环境 279 MB + 仓库 39 MB | Python 3.12，约 70 个包 | 76 MB，网页和微信在一个进程 | 首条回复约 0.8 到 1 秒 |
| nanobot 0.5.0 | 395 MB（含微信、飞书插件依赖） | Python，108 个包起 | 166 MB | `agent -m` 1.6 秒 |
| QwenPaw 2.3.0.post1 | 1,009 MB（含 `[channels]`） | Python，194 + 30 个包 | 主进程 271 到 302 MB，每个通道 worker 另约 49 MB | `task` 4.5 到 8.6 秒，命令行启动就要 4 到 8 秒 |
| ZeroClaw 0.9.0 | 二进制 75 MB（压缩包 39 MB） | 只依赖 glibc | 53 MB | 约 45 毫秒（冷启动首次约 0.3 秒） |

安装体积里，QwenPaw 的大头是它依赖的 AgentScope 生态和各通道 SDK；nanobot 的 395 MB 包括这期打开的微信、飞书插件依赖，不开通道会小一些；CowAgent 的依赖最克制。ZeroClaw 的二进制只链接 glibc、libgcc 和 libm，拷到同架构的 Linux 上就能跑，同一个压缩包里还附带了 zerocode 和 zerorelay 两个小工具。

常驻内存决定能不能放上小机器。四家都能塞进 1 GB 的 VPS，但 QwenPaw 每开一个通道就多一个 worker 进程，开四五个通道就逼近 500 MB。这是 QwenPaw 有意的设计：每个通道插件跑在单独的子进程里，主进程通过协议跟它通信，前面那个缺依赖的报错就是子进程启动时的协议校验失败。好处是某个通道崩了不会拖垮主进程和别的通道，坏处就是内存按通道数线性涨。CowAgent 和 nanobot 都是所有通道跑在一个进程里，省内存，但一个通道的 SDK 出问题会影响整个 bot。作为参照，OpenClaw 2026.12.4 的网关在这台机器上空闲时总计 1.4 到 1.7 GB。

更容易被忽略的是每轮固定输入：每次调用模型，system prompt 和工具定义都要整段发过去，这部分按 token 计费，也挤占上下文。从 mock 记下的请求体看：

| 项目 | system prompt 字符数 | 工具数 | 工具 schema 字符数 |
| --- | --- | --- | --- |
| CowAgent 2.3.0 | 9,584 | 17 | 21,020 |
| nanobot 0.5.0 | 约 3,531 | 20 | 20,142 |
| QwenPaw（网页对话） | 17,837 | 27 | 34,707 |
| ZeroClaw（`native_tools = true`） | 3,404 | 50 | 60,333 |

ZeroClaw 是反差最大的一个：进程最轻，每轮请求却最重。它默认带 50 个工具。接自定义 OpenAI 兼容服务时，默认还不用原生工具调用，而是把 50 个工具的说明全部写进 system prompt，单这一段就有 59,567 字符，请求里的 `tools` 字段是空的。在 provider 配置里加 `native_tools = true` 以后，工具回到 `tools` 字段，总量却没变。换算一下更直观：英文和 JSON 大约 4 个字符一个 token，6 万多字符就是 1.5 万 token 上下。一天跟它聊 100 轮，光固定部分就是 150 万输入 token，还没算对话历史和工具返回。有提示词缓存的模型能把这部分打折，但缓存要求前缀不变，工具列表一变就失效。机器省下的钱，可能在模型账单上加倍花掉。想压下来，就在配置里按需裁掉不用的工具。

QwenPaw 的命令行 `task` 模式只暴露一个 Skill 工具，system prompt 17,313 字符，比网页对话轻，但它不是日常聊天的入口。nanobot 的 system prompt 最短，只有 3.5 千字符上下。

## 顺带测：跟踪项目的新版本

### nanobot 0.5.0：新装默认收紧，MCP 按需发现

![nanobot 0.5.0：新装默认 restrictToWorkspace 为 true，越界命令被拦；MCP 工具通过 tool_search 和 call_tool 按需调用](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/nanobot-050.webp)

这是 nanobot 的一个实质版本。0.4.x 的默认值是关闭，装完得手动打开 `restrictToWorkspace`；0.5.0 新执行 `nanobot onboard` 生成的配置已经默认是 `true`。实测 `exec cat /etc/hostname` 被拦，提示是硬性策略边界、不要换花样重试；`read_file` 读同一个文件也被拦。注意这只对新生成的配置生效，从 0.4.x 升级上来的配置不会自动改。

另一个变化是 MCP 工具改成按需发现。接一个带三个工具的演示 MCP server 后，模型看到的工具从 20 个变成 22 个，多出来的是 `tool_search` 和 `call_tool`，MCP 自己的工具不再全部展开进 schema，system prompt 里只列 server 名和说明。模型先 `tool_search("shelf")` 找到工具，再用 `call_tool` 调 `mcp_demo_shelf_lookup`，拿到了正确结果。MCP 接得越多，这个改法越省上下文，背后的道理在 [MCP server 接多了，agent 反而选不准工具](/cn/blog/mcp-server-sprawl-tool-selection-at-scale/) 里讲过。这个版本还把 `edit_file` 换成了 `apply_patch`，并支持读取 `.agents/skills` 目录。

### Hermes 0.23.6：国内通道拆成插件

![Hermes 0.23.6：微信通道改为官方插件，安装后默认不启用，需要扫码拿到 WEIXIN_ACCOUNT_ID 和 WEIXIN_TOKEN](/assets/cowagent-qwenpaw-zeroclaw-nanobot-wechat-feishu-deploy-cost/hermes-weixin.webp)

版本号上是补丁版，但汇总了 586 个 PR，其中一项直接影响国内用户：飞书、QQ、钉钉、微信、企业微信从核心里移出，变成 `NousResearch/hermes-official-plugins` 里的插件。全新安装后内置的平台只剩 Telegram、Discord、Slack、WhatsApp、Signal、Matrix、Email 等二十来个。要接微信，得 `hermes plugins install weixin`，再 `hermes plugins enable weixin`，然后在 `hermes gateway setup` 里扫码拿 `WEIXIN_ACCOUNT_ID` 和 `WEIXIN_TOKEN`。插件说明里写着老用户会自动迁移，0.24.0 起会默认装上。同一版本还移除了 ByteRover 和 RetainDB 两个记忆后端，用到它们的要先迁走。

### OpenClaw 2026.12.1 到 12.4：lean 档能省多少

12.1 加了 `gateway.resources.profile`，可选 lean、standard、auto，另外有模板和 Swarms 子 agent 界面；12.4 让定时任务按调用者的权限执行，并收紧了工作区边界。lean 档在这台 16 GB 机器上就绪后约 90 到 120 秒采样：standard 总计 1,579 到 1,749 MB，auto 1,678 MB，lean 1,355 到 1,538 MB，少了一个 worker，主进程仍在 1.1 GB 以上。lean 主要面向 8 GiB 以下的机器，这里没法模拟小内存环境，所以只能说在大机器上它省得有限。

## 装的时候踩的坑

- QwenPaw 的 `qwenpaw init --defaults` 默认上报一次匿名安装统计，设 `QWENPAW_TELEMETRY_DISABLED=1` 可以关掉。默认模型指向 Kilo Code 的免费网关（`kilo-auto/free`），不填 API key 也能聊，介意数据去向的要先换掉。
- QwenPaw 想用通道，记住三步：`pip install "qwenpaw[channels]"`，`qwenpaw plugins preset apply channels-full`，重启。只做第一步，worker 照样报缺依赖。
- ZeroClaw 的 `quickstart` 和设置密钥需要交互式终端，无人值守部署只能直接写 `~/.zeroclaw/config.toml`。
- ZeroClaw 源码构建要求 Rust 1.96.0 以上（`Cargo.toml` 里的 `rust-version`），中止时构建目录已经占了约 900 MB，动手前先看磁盘和内存。
- CowAgent 的日志不少地方只有中文，比如二维码提示，`cow_lang` 设成 `en` 也不变，排障时英文用户会有点吃力。
- CowAgent 的 Godcmd 插件启动时会在日志里打印一个临时管理口令，日志收集到别处时注意脱敏。
- OpenClaw 前台起的网关，`openclaw gateway stop` 没能停掉，只能自己找进程结束。

## 亮点与不足

**CowAgent。** 亮点是对国内用户最顺手：个人微信、飞书都能扫码，微信系通道最全（个人号、公众号、客服、企业微信应用和智能机器人），常驻内存最小的 Python 实现，默认开着子 agent（最多 3 个并发），还能打开 MCP 工具按需检索（默认关，MCP 工具超过 20 个才检索，每轮注入最多 10 个）。不足是默认值偏信任：源码安装 full-access，没有私聊白名单，控制台不设密码。

**nanobot 0.5.0。** 亮点是默认安全做得最认真：配对、工作区限制、MCP 按需发现，飞书和微信都能扫码。不足是常驻内存是 CowAgent 的两倍多，老用户升级不会自动收紧。

**QwenPaw。** 亮点是渠道多、控制台完整，连小艺、元宝、SIP 语音这样的通道都有。不足是安装体积、启动时间、每轮输入都是这四个里最重的；默认 `open` 加默认上报统计，需要动手关；通道依赖要分开装。

**ZeroClaw。** 亮点是部署成本几乎为零：一个二进制、53 MB、单轮约 45 毫秒，默认要配对。不足是官方包没有国内通道，源码编译吃机器；每轮固定输入最大。

## 后续怎么跟

下一期继续从 OpenClaw、Hermes Agent、nanobot、NanoClaw、CowAgent 里挑有实质新版本的写，QwenPaw 和 ZeroClaw 有大版本再回来看，nod、OpenBot、openworker 视情况加测。想看 agent 常驻之后上下文和工具怎么管，可以读 [扩张 Harness，而不是堆上下文](/cn/blog/grow-the-harness-not-the-context/)；常驻 agent 的唤醒和审计，见 [OpenAI dots 拆解](/cn/blog/openai-dots-always-on-agent-engineering/)。

## 测了什么，没测什么

测了：

- CowAgent 2.3.0、QwenPaw 2.3.0.post1、ZeroClaw 0.9.0、nanobot 0.5.0 装在同一台 Linux 机器上，各用独立的 HOME 目录；Hermes 0.23.6 和 OpenClaw 2026.12.4 用于版本对比。
- 模型一律用本地 OpenAI 兼容 mock，它按消息里的指令返回固定回复或工具调用，并记下每个请求体；system prompt 大小、工具数都来自这些请求体。
- 微信通道启动到出二维码为止；飞书扫码建应用到出二维码为止；ZeroClaw 预编译包的通道编译状态；默认访问策略和权限按配置默认值和源码确认。
- 安装体积、空闲常驻内存、单轮回复耗时。

没测：

- 真实扫码登录和真实收发消息。没有用真实微信号和飞书账号，所以 iLink 内测资格、24 小时推送限制、消息送达都按各家文档描述。
- 真实模型的回答质量，mock 只说明管线怎么走。
- ZeroClaw 源码构建版的微信通道：编译在共享机器上中止了。
- OpenClaw lean 档在 8 GiB 以下机器上的表现。
- Reddit 数据：箱子访问 Reddit 被拦。

## 参考来源

1. CowAgent 仓库与 2.3.0：<https://github.com/zhayujie/CowAgent>；微信通道文档：<https://github.com/zhayujie/CowAgent/blob/master/docs/channels/weixin.mdx>；飞书通道文档：<https://github.com/zhayujie/CowAgent/blob/master/docs/channels/feishu.mdx>
2. QwenPaw 仓库与 v2.3.0.post1：<https://github.com/agentscope-ai/QwenPaw/releases/tag/v2.3.0.post1>
3. ZeroClaw 仓库与 v0.9.0：<https://github.com/zeroclaw-labs/zeroclaw/releases/tag/v0.9.0>
4. nanobot v0.5.0 release：<https://github.com/HKUDS/nanobot/releases/tag/v0.5.0>
5. Hermes Agent v0.23.6 release：<https://github.com/NousResearch/hermes-agent/releases/tag/v0.23.6>；官方插件仓库：<https://github.com/NousResearch/hermes-official-plugins>
6. OpenClaw v2026.12.4 release：<https://github.com/openclaw/openclaw/releases/tag/v2026.12.4>
7. 新候选：<https://github.com/n8n-io/nod>、<https://github.com/CopilotKit/OpenBot>、<https://github.com/andrewyng/openworker>、<https://github.com/liliMozi/openhanako>
