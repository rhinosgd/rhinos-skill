# 手机端 / 公网 Bot 调用规则模板

> 用前替换：`<你的ts域名>` 为实际 ts.net 域名，`<你的BRIDGE_KEY>` 为实际 Key。
> **公开仓库/文档中不要出现真实 Key。**

## 完整版（每个新会话发一次，接口+Key 齐全）

```text
WB调用规则：做任务先调WB模型接口（https://<你的ts域名>/v1，Key <你的BRIDGE_KEY>），先免费hy4flash-free，1分钟未成功立即换其它模型，倍率由低到高、不超0.3x；答末标注所用模型名。
```

## 极简版（bot 已记住接口和 Key 时）

```text
WB调用规则：任务先调WB模型（https://<你的ts域名>/v1），先免费的hy4flash-free，1分钟未成功马上换其它模型，倍率由低到高不超0.3x；答末标注模型名。
```

## 使用要点

- **新会话必须重发**：bot 的"记住规则"只在本对话有效
- 成功标志：回复末尾标注所用模型名（如「所用模型：hy4flash-free」）
- TLS 握手失败 / 连接超时 → Funnel 未开启或电脑离线
- 401 → Key 不匹配
- 模型名报错 → 核对英文 ID（全小写、连字符/点号照抄）

## 模型倍率对照（2026-11 实测）

| 模型 ID | 倍率 |
|---|---|
| hy4flash-free | 0.00x（限时免费，到期后用下面的替代） |
| space-bunny / glm-5.3-flash / minimax-m3.1-flash | 0.08x |
| deepseek-v4.1-flash | 0.11x（夜间折扣） |
| mimo-v2.6-pro | 0.13x（推理模型，耗 token 多、响应慢，适合难题） |
| hy4std | 0.29x |
| step-5-preview 0.33x 及以上 | 禁止 |

## Windows 手动命令（PowerShell 管理员）

```powershell
# 开 Funnel（电脑端执行一次即可，重启后随 Tailscale 服务自动恢复）
tailscale funnel --bg --https=443 http://127.0.0.1:8788
# 关闭公网暴露（保留内网 serve）
tailscale funnel --https=443 off
```
