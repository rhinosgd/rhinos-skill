# 踩坑记录（全部为 2026-11-28 实测）

## 1. Windows Tailscale 引导安装器在代理环境下必败

`tailscale-setup-latest.exe` 只有 1.4MB，是引导器，安装时提权进程再去下载真正的
MSI。提权后的 SYSTEM 进程不走用户代理 → `Error 0x80072efd` 循环重试直至失败。

**正确做法**：直接下载完整 MSI（约 38MB）用 `msiexec /i xxx.msi /qn /norestart` 静默安装。
MSI 安装后服务名是 `Tailscale`（不是 `tailscale-ipn`），装完即启动。

## 2. Start-Process -Verb RunAs 配合 -Wait 拿不到子进程退出码

`Start-Process ... -Verb RunAs -Wait` 后 `$LASTEXITCODE` 为空、`$?` 不可靠，
判断成功与否应检查产物（如 `Test-Path "C:\Program Files\Tailscale\tailscale.exe"`）。

## 3. PowerShell 安全策略会拦截 COM / Add-Type / 嵌套 PowerShell

- `New-Object -ComObject Shell.Application`（回收站操作）被拦截
- `Add-Type`（编译 .NET 代码）被拦截
- Bash 里调 `powershell -Command` 被拦截（绕过安全检查）
- `wmic.exe` 在程序黑名单里

**替代**：回收站删除用 Python `send2trash`（注意用 `os.path.normpath` 修 Windows
路径，`/` 混用会让 `get_short_path_name` 报 FileNotFoundError）。

## 4. 交互式向导在管道喂 stdin 下提前退出

Windows 下 `printf "答案\n" | node setup.js` 会在 EOF 后终止，第二次提问即断。
用 `{ printf "..."; sleep 3; } |` 也可能失败。**结论**：确定性向导直接读源码手工
生成等价文件更可靠。

## 5. iOS ATS 禁止 App 内请求纯 http（Safari 不受限）

同一地址，Safari 能打开、App 内 fetch 报 `Load failed`，就是这个原因。
**解法**：`tailscale serve --bg --https=443` 给服务套 ts.net 域名 + 自动签发证书，
客户端改用 `https://<主机名>.tailXXXX.ts.net/v1`。首条请求会触发签发证书，
等待可达 40 秒，不要误判为超时故障。

## 6. ts.net 证书只服务 tailnet 成员 → 云端 bot 必须开 Funnel

`tailscale serve` 的 HTTPS 对内网成员可用，但 Grok bot 这类**云端沙箱执行的
agent** 不在 tailnet 里，报 `TLS 握手失败`。开启 Funnel（管理后台启用 +
`tailscale funnel --bg --https=443 ...`）后同一域名公网可达，云端直接可调。

**判断依据**：TLS 握手失败/超时 ≈ 执行环境不在内网；401 invalid api key ≈ 已通。

## 7. Windows 防火墙默认拦入站

桥接服务第一次被外部设备访问时，8788 没有入站规则会被静默丢弃（客户端表现为
network error / timeout，服务端无感知）。必须显式加放行规则（Profile Any）。
自查命令：`Get-NetFirewallRule -Direction Inbound -Action Block -Enabled True` 应为空。

## 8. iOS 一次只能激活一个 VPN

Tailscale 与 Clash 等翻墙 VPN 互斥，切换在 设置→VPN 里点选即可（2 秒）。
影响：ChatBox 需 Tailscale 在线；Grok bot 不依赖手机 VPN（走 Funnel 公网）；
刷外网时切 Clash 会导致 ChatBox 暂时断连。Wi-Fi HTTP 代理（系统代理不走 VPN
通道）可在家里实现两者共存，出门仍需切换。

## 9. tailscale CLI 输出捕获

`tailscale login --timeout=N` 等待授权超时会报 `timeout waiting for Tailscale
service`，这是预期行为，授权链接早已打印，从中提取 URL 即可。
PowerShell 下 native 命令 stderr 会触发 NativeCommandError 噪音，用 Bash 跑更干净。

## 10. 安全注意

- Funnel 开启 = 接口公网可达。**所有接口（含 /health）必须强制鉴权**，无 Key 一律 401。
- 仓库若为公开，文档中不要提交真实 Key（本仓库旧文档已含真实 Key，建议尽快轮换）。
- 泄露响应预案：重跑向导换 Key → 重启服务 → 同步更新所有客户端。

## 11. 登录触发一次不够 → 看门狗重复触发

只注册 AtLogOn 触发的计划任务，进程中途死掉（关窗口/被杀）不会自动拉起，
Funnel 健在时表现为公网 502、本机连接拒绝。**解法**：给同一任务加
`-Once -At (Get-Date) -RepetitionInterval 5min -RepetitionDuration 10年` 的第二个
触发器，配合防重复保护当看门狗用；`-MultipleInstances IgnoreNew` 防并发。
诊断顺序：本机 `curl 127.0.0.1:8788/health` 失败 + Funnel 状态正常 → 后端死了，
用 `Start-ScheduledTask` 拉起即可，不必手敲环境变量。
