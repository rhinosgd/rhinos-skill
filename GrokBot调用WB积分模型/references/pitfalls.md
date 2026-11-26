# 踩坑手册与运维要点（全部经 2026-11 实测验证）

## 🔴 最高优先级：账号与登录态

1. **一个系统用户会话 = 只能持有一个 CLI 登录**。凭证不存于 `~/.codebuddy`（实测：
   `CODEBUDDY_CONFIG_DIR` / `CODEBUDDY_HOME` 指向全新空目录后调用依然成功，回落到全局凭证）。
   同一机器接入第二个 WB 账号 = 新登录直接顶掉旧登录。多账号并行需 WSL / Docker / 另建系统用户。
2. **"账号离线"排查顺序**（按序，勿跳）：
   ① `curl health` 不通 → 桥接进程没跑；
   ② 401 → Key 不匹配；
   ③ CLI 直连报 Authentication required → 登录态过期，重新授权；
   ④ 全正常 → 才是账号/积分侧问题。

## 🟠 环境与子进程（改 server.js 前必读）

3. WorkBuddy 给 node 进程注入 `CODEBUDDY_*` / `NODE_OPTIONS`，子进程带这些会鉴权失败——
   必须用白名单组环境（server.js 里的 `ENV_WHITELIST`），勿直接继承 process.env。
4. prompt 不能拼进 argv（Windows 会转 GBK 中文乱码），必须走临时文件重定向 stdin。
5. HTTP body 必须先 `Buffer.concat` 再 `toString('utf8')`，按 chunk 转字符串会切断多字节字符。
6. 用 Windows 原生 curl 测中文时勿用 `-d '中文'`（argv 会被转 GBK），用 `--data-binary @file`。
7. codebuddy CLI 入口按顺序探测：`CBC_ENTRY` 环境变量 → WB 自带 node 目录 →
   `/opt/homebrew/lib/node_modules` → `/usr/local/lib/node_modules` → `npm root -g`。
8. `CODEBUDDY_CONFIG_DIR` 已在 server.js 白名单中透传（为将来 WSL/多用户方案预留），单用户场景无用。

## 🟡 部署与网络

9. 局域网访问需：`BRIDGE_HOST=0.0.0.0` + `BRIDGE_KEY`（缺一不可）+ 防火墙放行专用网络 + 路由器关闭 AP 隔离。
10. 局域网 IP 会随 DHCP 变动：路由器做 DHCP 静态绑定，或改设备固定 IP。IP 变了 bot 规则同步失效。
11. `127.0.0.1` 主链路不受换网络影响；跨机容灾仅同一 WiFi 有效，属优雅降级非故障。
12. 开机自启：Windows 用计划任务（ONLOGON，`cmd /c start /min`）；已验证 PowerShell `Register-ScheduledTask` 可用，
    Bash 里调 schtasks 会被安全策略拦截。
13. `codebuddy --serve` 可起本机 Web UI（默认 127.0.0.1，密码鉴权），用于图形化调试。

## 🟢 运维

14. 桥接每请求起一个 `codebuddy -p` 子进程（约 5-15 秒冷启动），单请求内存 200-400MB，并发上限默认 3。
15. 登录需弹浏览器授权，自动化 agent 无法代替用户完成（交互式终端也常被安全策略拦截），
    安装流程中"登录"一步必须由用户本人执行。
16. 安全提醒：不设 BRIDGE_KEY 的桥接绝不能绑 0.0.0.0；隧道/公网暴露需额外鉴权与限流措施。
