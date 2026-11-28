@echo off
chcp 65001 >nul
title WB Cursor Bridge (Windows 一键启动)
cd /d "%~dp0"
set "NODE_OPTIONS="
set "CODEBUDDY_SESSION_ID="

rem ====== 配置区（按需修改） ======
set "BRIDGE_HOST=0.0.0.0"
set "BRIDGE_PORT=8788"
set "BRIDGE_KEY=wbk-c1d22706abba15b847f3672568cb50ce80caa1b4"
rem ================================

rem 定位 node：PATH 里找，找不到用 WorkBuddy 自带
set "NODE_EXE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE_EXE=%USERPROFILE%\.workbuddy\binaries\node\versions\22.22.2-6\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

rem 新窗口启动公网隧道（给 Cursor 用），本窗口跑桥接
start "WB-Tunnel (给Cursor用,别关)" cmd /k chcp 65001 ^>nul ^& "%NODE_EXE%" "%~dp0tunnel.js" %BRIDGE_PORT%

echo ==============================================
echo  WB Cursor Bridge 启动中...
echo  桥接: http://127.0.0.1:%BRIDGE_PORT%/v1  (Key: enabled)
echo  公网隧道在另一个窗口，地址以那个窗口打印为准
echo  关闭本窗口 = 停止桥接
echo ==============================================
"%NODE_EXE%" "%~dp0server.js"

echo.
echo Bridge stopped. Press any key to close.
pause >nul
