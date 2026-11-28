---
name: wb-mobile-access
description: 把电脑上的 WB 模型桥接服务通过 Tailscale 组网暴露给手机端（iPhone ChatBox 个人聊天 + Grok bot 云端调用）。覆盖 Tailscale 安装授权、HTTPS/Funnel 暴露、防火墙放行、开机自启、客户端规则配置与全链路验证。触发词：手机调用WB、手机接入、Tailscale、Funnel、ChatBox 配置、Grok bot 手机、ts.net 地址。
---

# WB 手机端接入（Tailscale 组网）

把已运行的 WB 模型桥接服务（OpenAI 兼容接口，默认 `127.0.0.1:8788`）通过 Tailscale
暴露给手机端。两种通道，按调用方位置选：

| 调用方 | 执行位置 | 通道 | 地址形态 |
|---|---|---|---|
| 手机本地 App（ChatBox 等） | 手机本地（开 Tailscale VPN） | tailnet 内网 | `https://<主机名>.tailXXXX.ts.net/v1` |
| 云端 agent（Grok bot 等） | 服务商云沙箱 | Funnel 公网 | 同一个 ts.net 域名（Funnel 开启后自动生效） |

核心思路：**一个域名两条路**。`tailscale serve` 先建立 HTTPS（内网可达），
`tailscale funnel` 再把同一域名开放到公网（仍强制 API Key）。

## 前置条件

- 桥接服务已在电脑上运行并验证可用（见 `GrokBot调用WB积分模型` skill 的安装向导）
- 知道桥接端口（默认 8788）和 BRIDGE_KEY
- 管理员权限可执行安装命令；登录授权必须由用户本人完成

## 工作流

### 1. 安装 Tailscale

- **Windows**：不要用官方引导安装器（提权后下载 MSI 常因代理失败 0x80072efd）。
  直接下载完整 MSI 后静默安装：
  ```powershell
  curl.exe -L -o "$env:USERPROFILE\Downloads\tailscale-setup.msi" `
    https://pkgs.tailscale.com/stable/tailscale-setup-latest-amd64.msi
  Start-Process msiexec -ArgumentList "/i","<msi路径>","/qn","/norestart" -Verb RunAs -Wait
  ```
- **macOS**：`brew install tailscale`（命令行版）或 App Store 装 GUI 版（推荐，
  自带菜单栏开关）。CLI 位于 `/Applications/Tailscale.app/Contents/MacOS/Tailscale`。

### 2. 登录授权（用户本人操作）

```bash
tailscale login        # 打印授权链接，用户浏览器打开并登录
tailscale status       # 验证：应列出本机与已加入的设备
tailscale ip -4        # 记下本机 100.x.x.x 地址
```

⚠️ Windows 上若命令报错，确认服务 `Tailscale` 已 Running（MSI 装完即启动）。

### 3. 启用 HTTPS 与 Funnel（管理后台一次性操作）

`tailscale serve` 会提示类似 `https://login.tailscale.com/f/serve?node=xxxx` 的
启用链接；`tailscale funnel` 同理。**由用户在浏览器打开并启用**：

- 启用 Serve：只需勾 HTTPS certificates
- 启用 Funnel：HTTPS + Funnel 两项都勾

### 4. 建立代理通道（PC 端执行，端口按实际改）

```bash
tailscale serve --bg --https=443 http://127.0.0.1:8788    # 内网 HTTPS
tailscale funnel --bg --https=443 http://127.0.0.1:8788   # 公网可达（可选）
tailscale serve status                                     # 查看域名与状态
```

得到的 `https://<主机名>.tailXXXX.ts.net` 就是统一入口域名。

### 5. Windows 防火墙放行（Windows 必做，Mac 无需）

```powershell
New-NetFirewallRule -DisplayName "WB Model Bridge 8788" -Direction Inbound `
  -Protocol TCP -LocalPort 8788 -Action Allow -Profile Any
```

### 6. 开机自启（可选，推荐）

- **Windows**：计划任务登录触发 + 防重复保护（检测 8788 已监听则跳过），脚本模板见
  `references/autostart-windows.md`。电源策略建议：`powercfg /change standby-timeout-ac 0`
  （永不睡眠）+ `monitor-timeout-ac 15`（屏幕可睡）。
- **macOS**：LaunchAgent 方式见 `docs/MAC-SETUP.md`。

### 7. 客户端配置

- **ChatBox（iOS）**：模型提供方选 OpenAI/API，API 域名填 ts.net 地址（必须 https，
  iOS ATS 禁止 App 内请求纯 http），Key 填 BRIDGE_KEY，模型用「自定义模型」逐个添加
  （Model ID 填英文 ID 如 `hy4flash-free`，Nickname 可中文）。
- **Grok bot（手机）**：给 bot 发规则文本，模板见 `docs/BOT-RULE-PHONE.md`。
  bot 在云端沙箱执行，必须走 Funnel 通道。
- **Tailscale VPN 开关**：iOS 一次只能激活一个 VPN。用 ChatBox 时开 Tailscale
  （Grok bot 不依赖手机 VPN）；用 Clash 等翻墙时切走即可，互不冲突。

### 8. 全链路验证

```bash
# 不带 Key → 应返回 401 invalid api key（证明通道通、鉴权生效）
curl -s https://<域名>/health
# 带 Key → 应返回 {"status":"ok","models":N,...}
curl -s -H "Authorization: Bearer <KEY>" https://<域名>/health
# 实测模型调用
curl -s -X POST -H "Authorization: Bearer <KEY>" -H "Content-Type: application/json" \
  -d '{"model":"hy4flash-free","messages":[{"role":"user","content":"reply OK"}]}' \
  https://<域名>/v1/chat/completions
```

或直接跑 `node scripts/verify.js <端口> <Key> --call`（本地）/
`bash scripts/verify.sh <域名> <Key>`（远程域名）。

成功判定：Grok bot 回复末尾标注所用模型名；ChatBox 正常对话。

## 排错顺序（勿跳步）

1. `tailscale status` 看对端是否在线
2. `tailscale ping <对端IP>` 测隧道（本地路径）
3. 不带 Key curl 公网域名：401=通；超时/TLS 错=Funnel 未生效
4. iOS App 报 network error 但 Safari 能开 → ATS 问题，确认用的是 https 域名
5. Windows 连不上 → 查防火墙入站规则（第 5 步）
6. 401 → Key 不匹配；模型报错 → 换模型（倍率对照见 GrokBot skill）

## 硬约束（违反必翻车）

- 桥接绑 0.0.0.0 / 走 Funnel 时**必须保留强随机 BRIDGE_KEY**（40 位级），泄露立即换
- serve/funnel 的 ts.net 证书只对 tailnet 内成员签发，云沙箱必须走 Funnel
- 登录授权、Tailscale/Funnel 后台启用只能由用户本人完成
- Windows 引导安装器不可用，必须直装 MSI
- iOS ATS：App 内接口必须 https（ts.net 域名天然满足）
- 详细踩坑记录见 `references/pitfalls.md`，改脚本/排错前必读
