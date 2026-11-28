# Mac 端安装与配置（macOS）

目标：在 Mac 上跑桥接服务，并作为 Tailscale 节点对手机提供服务。
若桥接已在 Mac 跑通（参考 WB-Cursor-bridge / GrokBot skill），跳到第二节。

## 一、桥接服务（已跑通可跳过）

```bash
brew install node
npm install -g @tencent-ai/codebuddy-code
codebuddy   # 本人操作：Log in via Chinese Site → 浏览器授权
```

启动（仓库 WB-Cursor-bridge 目录下）：

```bash
./start-mac.command     # 桥接后台常驻 + 隧道前台；./stop-mac.command 停止
```

或纯 Tailscale 方案：把 `server.js` 用环境变量跑起来：

```bash
cd <bridge目录>
BRIDGE_HOST=127.0.0.1 BRIDGE_PORT=8788 BRIDGE_KEY=<你的BRIDGE_KEY> \
  node server.js >> bridge.log 2>&1 &
```

## 二、安装 Tailscale 并登录

```bash
brew install tailscale          # 或 App Store 装 GUI 版（推荐，菜单栏开关）
sudo brew services start tailscale
tailscale login                 # 本人操作：打开授权链接登录
tailscale status && tailscale ip -4
```

GUI 版 CLI 路径：`/Applications/Tailscale.app/Contents/MacOS/Tailscale`。

## 三、启用 Serve/Funnel 并建通道

```bash
tailscale serve --bg --https=443 http://127.0.0.1:8788
tailscale funnel --bg --https=443 http://127.0.0.1:8788   # 供 Grok 云端调用
tailscale serve status                                     # 记下 ts.net 域名
```

首次 `serve`/`funnel` 会打印管理后台启用链接（`login.tailscale.com/f/serve?...`
和 `/f/funnel?...`），**由本人浏览器打开启用**，然后重跑上面的命令。

## 四、开机自启（LaunchAgent）

GUI 版（App Store）装完即随系统启动，serve/funnel 配置持久化，无需额外操作。
命令行版（brew services）同理 `sudo brew services start tailscale` 已含自启。

桥接自启（如未用 start-mac.command 的常驻逻辑），新建
`~/Library/LaunchAgents/com.rhinos.wb-bridge.plist`：

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.rhinos.wb-bridge</string>
  <key>ProgramArguments</key><array>
    <string>/opt/homebrew/bin/node</string>
    <string><bridge目录>/server.js</string>
  </array>
  <key>EnvironmentVariables</key><dict>
    <key>BRIDGE_HOST</key><string>127.0.0.1</string>
    <key>BRIDGE_PORT</key><string>8788</string>
    <key>BRIDGE_KEY</key><string><你的BRIDGE_KEY></string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/wb-bridge.log</string>
  <key>StandardErrorPath</key><string>/tmp/wb-bridge.log</string>
</dict></plist>
```

```bash
launchctl load ~/Library/LaunchAgents/com.rhinos.wb-bridge.plist
launchctl list | grep wb-bridge    # 验证
```

## 五、验证

```bash
curl -s https://<你的ts域名>/health                            # 应 401
curl -s -H "Authorization: Bearer <你的BRIDGE_KEY>" \
  https://<你的ts域名>/health                                  # 应 {"status":"ok",...}
```

然后按 `CHATBOX-IPHONE.md` / `BOT-RULE-PHONE.md` 配手机客户端。

## Mac 特别注意

- Homebrew node 路径：Intel 为 `/usr/local/bin/node`，Apple Silicon 为
  `/opt/homebrew/bin/node`，plist 里写实际路径（`which node` 查询）
- Mac 无需防火墙放行命令（serve/funnel 走 tailscaled 出站连接）；若开了第三方
  防火墙（Little Snitch 等）放行 node
- 合盖睡眠会断服务：系统设置 → 电池/节能 → 勾「防止自动进入睡眠」（接电源时）
- 同一 WB 账号在 Windows/Mac 各登录一台时，新登录会顶掉旧机器登录位（详见
  GrokBot skill 的 MULTI-ACCOUNT.md）
