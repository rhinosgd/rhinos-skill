---
name: wb-bridge-setup
description: 部署/迁移/检修 WorkBuddy 模型桥接服务——把 WB 账号内置模型（space-bunny、hy4flash-free、glm-5.3 等）暴露为本机或局域网的 OpenAI 兼容接口，供 Grok bot、豆包等 agent 调用并消耗 WB 积分。当用户要求"安装/配置桥接"、"给 bot 配 WB 模型"、"新增 WB 账号接入"、"桥接服务报错/离线排查"、"迁移桥接到新电脑"时使用本 skill。
agent_created: true
---

# WB 桥接安装与运维

把 WorkBuddy/CodeBuddy 账号下的内置模型暴露为 OpenAI 兼容接口（`POST /v1/chat/completions`）。
核心组件为 `assets/server.js`（跨平台 Node 服务，已实测），配套交互式向导与验证脚本。

## 工作流

### 新装（新机器 / 新实例）

1. **前置检查**：确认 node 可用（`node -v`）。没有则按平台安装（macOS: `brew install node`；
   Windows: 指导用户从 nodejs.org 装，或使用 `~/.workbuddy/binaries/node/versions/*/node.exe`）。
2. **运行向导**（交互式，由用户在终端执行；agent 可代跑但用户需自己回答提示）：
   ```bash
   node "<skill目录>/scripts/setup.js"
   ```
   向导询问安装目录/账号标签/端口/Key/监听范围，自动生成 `server.js`、启动脚本、
   bot 规则文本（`bot-rule-<label>.txt`）与信息文件（`bridge-<label>-info.json`）。
3. **安装 CLI**：`npm install -g @tencent-ai/codebuddy-code`（已有可跳过）。
4. **登录**：必须由用户本人完成——终端运行 `codebuddy`，选 "Log in via Chinese Site"，
   浏览器授权。agent 不能代登（交互式界面 + 账号凭证）。
   ⚠️ 登录前先跑 `scripts/verify.js --call` 确认当前登录态；登录会占用本系统用户唯一的登录位。
5. **启动 + 验证**：
   ```bash
   node "<skill目录>/scripts/verify.js" <port> <key> --call
   ```
   预期：health 返回 `{"status":"ok","models":19,...}`，模型调用返回 OK。
6. **开机自启（Windows，可选）**：PowerShell `Register-ScheduledTask`（ONLOGON 触发，
   `cmd /c start /min` 拉起启动脚本）。不要用 Bash 调 schtasks（会被安全策略拦截）。
7. **交付 bot 规则**：向导已生成 `bot-rule-<label>.txt`，直接给用户复制进 bot。

### 排错（"离线"/调用失败）

按 `references/pitfalls.md` 第 2 条的顺序排查，勿跳步：
health 不通→服务没跑；401→Key 错；Authentication required→登录态过期；都正常才是账号问题。

### 多账号需求

**先读 `references/pitfalls.md` 第 1 条**：一个系统用户只能持有一个 CLI 登录（实测验证）。
同机第二账号需 WSL / Docker / 另建系统用户，且新登录会顶掉旧登录。默认方案为"同账号跨机容灾"。

## 关键资源

- `assets/server.js` — 桥接服务本体（跨平台，自动探测 node 与 CLI 位置）
- `scripts/setup.js` — 交互式安装向导
- `scripts/verify.js` — 健康检查与实测调用（`node verify.js <port> <key> [--call]`）
- `references/pitfalls.md` — 16 条实测踩坑记录（环境白名单、编码、网络、运维），改代码/排错前必读

## 硬约束（违反必翻车）

- 子进程环境必须白名单（`ENV_WHITELIST`），勿继承完整 process.env；
- prompt 走临时文件重定向 stdin，不进 argv（Windows GBK）；
- HTTP body 先 `Buffer.concat` 再 utf8 解码；
- 桥接绑 0.0.0.0 时必须设 `BRIDGE_KEY`；
- 登录授权只能由用户本人完成。
