# ChatBox（iOS）配置指南

## 一、装 App

App Store 搜索 **ChatBox**（开发者 alphathreex）安装。

## 二、填提供方

设置 → 模型 → AI 模型提供方 → **OpenAI / API**：

| 字段 | 值 |
|---|---|
| API 密钥 (API Key) | `<你的BRIDGE_KEY>` |
| API 域名 (API Host) | `https://<你的ts域名>/v1` |

⚠️ 必须是 **https** 的 ts.net 域名。填 `http://100.x.x.x:8788` 会被 iOS ATS 拦截，
报 "Load failed"（Safari 却能打开——这就是 ATS 的典型特征）。

## 三、加模型

模型列表点 **+ New**，每个模型一条：

- **Model ID**（必填，照抄英文 ID，全小写）：
  - `hy4flash-free`（免费，限时）
  - `space-bunny`（默认主力）
  - `deepseek-v4.1-flash`（0.11x 便宜档）
  - `mimo-v2.6-pro`（推理模型，难题用，响应慢 30s+）
- **Nickname** 可填中文显示名（如「免费版」「小米旗舰」）
- **Model Type** 保持 Chat，其余留空

API Key 填一次全局生效，加模型不需要重复填。

## 四、测试

1. iPhone 顶部确保 **Tailscale VPN 开着**（有 VPN 标识）
2. 回聊天页，点顶部模型名选 `hy4flash-free`
3. 发「你好」→ 数秒内回复即通

## 五、排错

| 现象 | 原因 | 处理 |
|---|---|---|
| Load failed（Safari 能开） | 用了 http 或未走 ts.net 域名 | 改 https ts.net 域名 |
| 连接超时 | 手机 Tailscale 没开，或电脑离线 | 开 VPN / 查电脑 |
| 401 | Key 抄错 | 检查 API 密钥 |
| 模型不存在 | Model ID 拼错 | 照抄英文 ID |

## 与翻墙 App 共存

iOS 一次只能开一个 VPN。用 ChatBox → 勾 Tailscale；刷外网 → 勾 Clash 等（此时
ChatBox 暂时断连）。Grok bot 不依赖手机 VPN（走 Funnel 公网），不受影响。
