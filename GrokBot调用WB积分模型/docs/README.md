# WorkBuddy Model Bridge

把 WorkBuddy / CodeBuddy 账号下的内置模型（`space-bunny`、`Hy4 flash`、`GLM-5.3`、`DeepSeek-V4`、`Kimi-K3.1` …）
暴露成本机的 **OpenAI 兼容接口**，供豆包、Grok bot、Cursor、任何能填 Base URL 的客户端调用。
**积分扣在你登录的那个 WorkBuddy 账号上**，不需要去各家模型厂商开户订阅。

## 快速开始（Windows）

1. 双击 `start-bridge.bat`（窗口不要关，关了就停服）。已内置 `BRIDGE_HOST=0.0.0.0` 和 `BRIDGE_KEY`。
2. 看到下面这段就是成功了：

```
WorkBuddy Model Bridge
  Endpoint  http://0.0.0.0:8788/v1
  Models    19 (default: space-bunny)
  Key       enabled
```

3. 自检（带 Key）：`curl -H "Authorization: Bearer <KEY>" http://127.0.0.1:8788/health`。

首次使用或提示 `Authentication required` 时，双击桌面的 `login-codebuddy.bat` 重新登录一次。

Mac 侧安装见 `MAC-SETUP.md`，同一份 `server.js` 两台通用。

## 给豆包 / Grok bot 填的配置

| 配置项 | 值 |
|---|---|
| 接口类型 | OpenAI 兼容 / Chat Completions |
| Base URL | 本机程序填 `http://127.0.0.1:8788/v1`；同一 WiFi 下其它设备填 `http://192.168.3.232:8788/v1` |
| API Key | `wbk-c1d22706abba15b847f3672568cb50ce80caa1b4`（Win 与 Mac 两台统一用这个） |
| 模型名 | 见下表，按需填 |

### 可用模型（与 WB 右下角模型表一致）

`space-bunny`、`hy4flash-free`、`hy4flash`、`hy4std`、
`glm-5.3`、`glm-5.3-flash`、`glm-5.2`、
`deepseek-v4-pro`、`deepseek-v4.1-flash`、
`kimi-k3.1-pro`、`kimi-k3-1`、`kimi-k2.8-preview`、
`minimax-m3.1-flash`、`step-5-preview`、`mimo-v2.6-pro`、
`fast-model`、`balanced-model`、`deep-model`

`GET /v1/models` 可随时拉取最新列表。
`hy4flash-free` 对应截图里倍率 0.00x 的限时免费档，日常先用它，效果不够再换 `glm-5.3` / `deepseek-v4-pro`。

## 接口

- `POST /v1/chat/completions` — 支持 `stream: true/false`、`messages`（system/user/assistant 均可）
- `GET /v1/models` — 模型列表
- `GET /health` — 存活检查

命令行测试（**中文请求体务必走文件**，见下方坑位）：

```bash
printf '{"model":"space-bunny","messages":[{"role":"user","content":"你好"}]}' > req.json
curl -s -X POST http://127.0.0.1:8788/v1/chat/completions \
  -H "Content-Type: application/json" --data-binary @req.json
```

## 可选配置（环境变量，写在 start-bridge.bat 里 set 即可）

| 变量 | 默认 | 说明 |
|---|---|---|
| `BRIDGE_HOST` | 127.0.0.1 | 监听地址；局域网共享设 `0.0.0.0` |
| `BRIDGE_PORT` | 8788 | 监听端口 |
| `BRIDGE_KEY` | 空 | 设置后要求 `Authorization: Bearer <key>` |
| `BRIDGE_DEFAULT_MODEL` | space-bunny | 请求未指定 model 时使用 |
| `BRIDGE_TIMEOUT_MS` | 300000 | 单次请求超时 |
| `BRIDGE_CONCURRENCY` | 3 | 并发上限，超出的排队 |
| `CBC_ENTRY` | 自动探测 | codebuddy CLI 入口路径，两台机器都不用填 |

## 原理与限制

- 每个请求起一个 `codebuddy -p` 子进程，prompt 通过临时文件喂给 stdin，工具调用全部关闭（`--tools ""`），
  等价于「纯文本模型」，不会碰你的文件。
- 冷启动 + 模型推理，单轮通常 5–15 秒；不适合高频短请求，适合文章、分析、问答这类任务。
- 走的是 agent 内核，带 system prompt，同样一句话比直连官方 API 略费积分。
- 已通过 `start-bridge.bat` 绑定 `0.0.0.0` 供局域网使用，**必须配合 `BRIDGE_KEY`**（已内置）。同 WiFi 下任何设备可访问，没 Key 的请求一律 401。
- 路由器若开启了「AP 隔离」，局域网设备会互相 ping 不通，需要在路由器设置里关闭。
- 登录态过期时返回 `Authentication required`，重跑 `login-codebuddy.bat` 即可。

## 已踩过的坑（改代码前先看）

1. **子进程必须是干净环境**：WorkBuddy 会给 node 进程注入 `CODEBUDDY_*` / `NODE_OPTIONS`，带上就会鉴权失败。
   代码里用白名单 `ENV_WHITELIST` 组环境，别偷懒直接继承 `process.env`。
2. **prompt 走临时文件 + fd 重定向**，不要拼到 argv，Windows 下中文会烂。
3. **HTTP body 必须先拼 Buffer 再 `toString('utf8')`**，按 chunk 转字符串会切断多字节字符。
4. **用 Windows 原生 curl 测中文别用 `-d '中文'`**：argv 会被转成 GBK，用 `--data-binary @file`。
5. `Git Bash not detected` 的提示无害；需要 shell 工具时指向 `~/.workbuddy/binaries/PortableGit/bin/bash.exe`。
