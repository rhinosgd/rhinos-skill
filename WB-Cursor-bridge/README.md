# WB Cursor Bridge

把 WorkBuddy 账号的内置模型（`space-bunny`、`glm-5.3`、`deepseek-v4-pro`、`hy4flash-free` 等 19 个）
封装成 **OpenAI 兼容接口**，并通过 **Cloudflare 隧道**暴露公网 HTTPS，供 **Cursor**（以及豆包、
Grok bot 等任何可填 Base URL 的客户端）调用。积分扣在你登录 CLI 的那个 WorkBuddy 账号上。

Windows / macOS 通用，同一套文件。

## 文件清单

| 文件 | 用途 |
|---|---|
| `server.js` | 桥接服务本体（OpenAI 兼容 API，跨平台） |
| `tunnel.js` | Cloudflare 快速隧道启动器（自动提取公网地址） |
| `start-windows.bat` | Windows 一键启动（本窗口=桥接，新窗口=隧道） |
| `start-mac.command` | Mac 一键启动（桥接后台常驻 + 隧道前台） |
| `stop-mac.command` | Mac 停止后台桥接 |
| `verify.js` | 自检：`node verify.js <端口> <Key> [--call]` |

## 一、首次安装（约 10 分钟，两平台通用流程）

### Windows

1. 装 Node：https://nodejs.org 下载安装（或已有 WorkBuddy 自带 node 也可，脚本会自动回退到
   `%USERPROFILE%\.workbuddy\binaries\node\`）。
2. 装 cloudflared：`winget install --id Cloudflare.cloudflared`（装到 `C:\Program Files\cloudflared\`）。
3. 装 CLI + 登录（**必须本人操作**，agent 不能代登）：
   ```bat
   npm install -g @tencent-ai/codebuddy-code
   codebuddy
   ```
   选 **Log in via Chinese Site** → 浏览器授权 WorkBuddy 账号 → 成功后 Ctrl+C 退出。

### macOS

1. 装依赖：
   ```bash
   brew install node cloudflared
   npm install -g @tencent-ai/codebuddy-code
   ```
2. 登录（同上）：终端跑 `codebuddy` → Log in via Chinese Site → 浏览器授权。
   ⚠ 与 Windows 用**同一个 WorkBuddy 账号**时注意：新登录会顶掉旧机器的登录位，
   两台同账号轮流用没问题，同时高频用可能互相顶下线。

### 拷贝本文件夹到目标机器

整个 `wb-cursor-bridge` 文件夹拷过去（U盘/微信/AirDrop），放哪都行，如 `~/wb-cursor-bridge/`。

## 二、日常启动

### Windows：双击 `start-windows.bat`

- 本窗口跑桥接（关窗=停服），自动弹出新窗口跑隧道。
- 隧道窗口会打印：
  ```
  【填进 Cursor 的 Base URL】
  https://xxxx-xxxx.trycloudflare.com/v1
  ```
  同时写入 `tunnel-url.txt`。

### Mac：双击 `start-mac.command`（首次先 `chmod +x *.command`）

- 桥接在**后台常驻**（日志 `bridge.log`），隧道在窗口前台。
- 停桥接：双击 `stop-mac.command`；停隧道：关窗口即可。

### 自检

```bash
node verify.js 8788 wbk-你的Key --call
# 预期: health 200 + 模型调用返回 OK = 全链路可用
```

## 三、Cursor 配置（重点，两平台一样）

> ⚠ Cursor 的对话请求由 **Cursor 官方服务器转发**，访问不到 127.0.0.1 / 局域网 IP，
> 直接填会报 `HTTP 403: Access to private networks is forbidden`。
> **必须用隧道打印的公网地址。**

1. Cursor → Settings（Ctrl+Shift+J）→ **Models** 页 → 滚到底展开 **API Keys**。
2. 找到 **OpenAI API Key**：
   - 勾选 **Override OpenAI Base URL** → 填隧道地址 + `/v1`：
     `https://xxxx.trycloudflare.com/v1`（以 `tunnel-url.txt` 里的为准）
   - API Key 填 `wbk-c1d22706abba15b847f3672568cb50ce80caa1b4`（与启动脚本里一致）
   - 打开 **Use OpenAI API Key** 开关（新版无 Save 按钮，自动保存）。
3. 模型列表点 **+ Add Custom Model**，手动添加（ID 必须一字不差）：
   `glm-5.3` / `deepseek-v4-pro` / `space-bunny` / `hy4flash-free` / `kimi-k3.1-pro` 等。
   完整列表：`GET /v1/models`。
4. Chat（Ctrl+L）里选中自定义模型即可对话。**不要**打开列表里自带的 "GLM" 等官方同名模型，
   那走的是 Cursor 自己的通道。

### 限制（Cursor 官方规则，非桥接问题）

- Tab 补全、代码索引始终用 Cursor 自家模型，无法自定义；
- 自定义端点只对 Chat / Cmd+K / Agent 对话生效；
- Cursor 部分内部请求走 Responses API 格式（`/v1/responses`），桥接暂不支持——
  如果 Agent 模式某些子任务报错，普通 Chat 不受影响；
- 桥接单轮 5–15 秒（每请求起一个子进程），属正常速度。

## 四、可用模型（19 个）

`space-bunny`、`hy4flash-free`(免费档)、`hy4flash`、`hy4std`、
`glm-5.4`、`glm-5.3`、`glm-5.3-flash`、`glm-5.2`、
`deepseek-v4-pro`、`deepseek-v4.1-flash`、`kimi-k3.1-pro`、`kimi-k3-1`、`kimi-k2.8-preview`、
`minimax-m3.1-flash`、`step-5-preview`、`mimo-v2.6-pro`、
`fast-model`、`balanced-model`、`deep-model`

## 五、排错速查

| 现象 | 原因 / 处理 |
|---|---|
| Cursor 报 403 Access to private networks | Base URL 用了 127.0.0.1/局域网 IP，改用隧道公网地址 |
| 401 invalid api key | Key 填错，核对启动脚本里的 `wbk-...` |
| `Authentication required` | WB 登录态过期，重跑 `codebuddy` 登录 |
| 隧道域名变了 | 免费临时隧道重启必变域名，更新 Cursor Base URL |
| 想固定域名 | 需 Cloudflare 命名隧道（要账号+自有域名），`cloudflared tunnel create` |
| /health 不通 | 桥接没启动（看 bridge.log / 桥接窗口） |
| 其它设备连不上 | 桥接须绑 0.0.0.0（启动脚本已内置）+ 路由器别开 AP 隔离 |

## 六、安全须知

- 隧道开着 = 桥接暴露公网。**BRIDGE_KEY 必须保留**，没 Key 的请求一律 401。
- 不用 Cursor 时关掉隧道窗口即可（桥接可留作本机/局域网用）。
- 隧道流量经 Cloudflare 中转，敏感内容自行评估。
