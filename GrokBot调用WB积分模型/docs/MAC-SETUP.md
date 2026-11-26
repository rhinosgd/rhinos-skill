# Mac 侧安装指南（照抄即可，约 10 分钟）

同一份 `server.js` 在两台机器通用，代码已改为跨平台（自动探测 node 和 codebuddy CLI 位置）。
装好后 **两台机器各有一套独立的桥接，各用各的 127.0.0.1**，扣的都是同一个 WB 账号的积分。

## 1. 装 Node 和 CLI（终端里执行）

```bash
# 装 node（已有可跳过）
brew install node

# 装 codebuddy CLI
npm install -g @tencent-ai/codebuddy-code
```

没有 brew 的话先装 brew（官网 https://brew.sh 一行命令），或者去 nodejs.org 下 pkg 安装包再 `npm i -g`。

## 2. 登录（弹浏览器授权一次）

```bash
codebuddy
```

出现欢迎界面后选 **「Log in via Chinese Site」** → 浏览器打开腾讯云授权页 →
用 **和 Windows 上同一个 WorkBuddy 账号** 登录授权。看到登录成功提示即可，`Ctrl+C` 退出。

## 3. 拷贝桥接文件夹

把 Windows 上整个 `wb-model-bridge` 文件夹拷到 Mac（微信/AirDrop/U盘都行，只需要这三个文件）：

- `server.js`（跨平台版，直接能用）
- `start-bridge-mac.command`
- `MAC-SETUP.md`（本文件）

放到比如 `~/wb-model-bridge/`。

## 4. 启动

```bash
chmod +x ~/wb-model-bridge/start-bridge-mac.command   # 只需第一次
# 方式一：双击 start-bridge-mac.command
# 方式二：终端执行
bash ~/wb-model-bridge/start-bridge-mac.command
```

看到 `Endpoint http://0.0.0.0:8788/v1`、`Key enabled` 即成功。

## 5. 验证

```bash
K=wbk-c1d22706abba15b847f3672568cb50ce80caa1b4
curl -s -H "Authorization: Bearer $K" http://127.0.0.1:8788/health
printf '{"model":"space-bunny","messages":[{"role":"user","content":"只回复OK"}]}' > /tmp/req.json
curl -s -X POST http://127.0.0.1:8788/v1/chat/completions \
  -H "Content-Type: application/json" -H "Authorization: Bearer $K" \
  --data-binary @/tmp/req.json
```

## 6. 给 bot 填的配置（Mac 上）

| 配置项 | 值 |
|---|---|
| Base URL | `http://127.0.0.1:8788/v1`（Mac 本机程序） |
| API Key | `wbk-c1d22706abba15b847f3672568cb50ce80caa1b4`（和 Win 一样） |
| 模型名 | `space-bunny` / `hy4flash-free` / `glm-5.3` 等，同 Win 侧 |

## 备注

- **Mac 带出门照样能用**：桥接跑在 Mac 本机，只需 Mac 能上网（热点/酒店 WiFi 都行），与家里网络无关。
- **同一 WiFi 下互为备份**：Mac 开着桥接时，其它设备也可以填 Mac 的局域网地址 `http://<Mac的IP>:8788/v1`（`系统设置 → Wi-Fi → 详细信息` 里看 IP）。
- **登录态过期**：提示 `Authentication required` 时重跑一次 `codebuddy` 登录即可。
- **codebuddy 装在非标准位置**（比如 nvm 管理的 node）：启动前设 `export CBC_ENTRY=<codebuddy入口路径>`，脚本会自动探测常见位置，一般不用管。
