# Windows 开机自启（计划任务 + 防重复保护）

## 1. 自启脚本 `autostart-bridge.bat`

放在桥接目录（与 server.js 同级），**纯 ASCII 内容**避免编码问题：

```bat
@echo off
rem Auto-start WB Model Bridge (port 8788) with duplicate-start guard
title WB Bridge Autostart
netstat -ano | findstr /C:":8788" | findstr /C:"LISTENING" >nul 2>&1
if %errorlevel%==0 (
    rem Bridge already running, do nothing
    exit /b 0
)
cd /d "C:\path\to\wb-model-bridge"
set "NODE_OPTIONS="
set "CODEBUDDY_SESSION_ID="
set "BRIDGE_HOST=0.0.0.0"
set "BRIDGE_KEY=<你的BRIDGE_KEY>"
"C:\path\to\node.exe" "%~dp0server.js" >> "%~dp0bridge.log" 2>&1
```

要点：
- 先探测 8788 是否已监听，已运行则退出（防重复）
- 输出重定向到 bridge.log，方便事后排查
- node 路径可用 WorkBuddy 自带的
  `%USERPROFILE%\.workbuddy\binaries\node\versions\<版本>\node.exe`

## 2. 注册计划任务（PowerShell，管理员）

```powershell
$action = New-ScheduledTaskAction -Execute "cmd.exe" `
  -Argument '/c start "" /min "C:\path\to\wb-model-bridge\autostart-bridge.bat"' `
  -WorkingDirectory "C:\path\to\wb-model-bridge"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "Administrator"
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName "WB-Model-Bridge-AutoStart" `
  -Action $action -Trigger $trigger -Settings $settings
```

## 3. 电源策略（服务机不睡眠）

```powershell
powercfg /change standby-timeout-ac 0    # 接电时永不睡眠
powercfg /change hibernate-timeout-ac 0  # 永不休眠
powercfg /change monitor-timeout-ac 15   # 屏幕 15 分钟熄灭（省电，不影响服务）
```

## 4. 验证

```powershell
Get-ScheduledTask -TaskName "WB-Model-Bridge-AutoStart"   # State: Ready
Start-ScheduledTask -TaskName "WB-Model-Bridge-AutoStart" # 触发测试
Get-NetTCPConnection -LocalPort 8788 -State Listen        # 服务在监听且无重复
```

## 注意

- Tailscale 服务与 serve/funnel 配置随系统自恢复，无需加入计划任务
- ExecutionTimeLimit 必须设为零（无限），否则任务跑 72 小时会被系统强杀
- 登录位占用：同机多账号方案见 GrokBot skill 的 MULTI-ACCOUNT.md
