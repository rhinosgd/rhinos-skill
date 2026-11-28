#!/bin/bash
# WB Cursor Bridge — Mac 一键启动（双击运行，或终端 bash start-mac.command）
# 行为：桥接在后台常驻（日志 bridge.log），公网隧道在本窗口前台运行
#       关闭窗口/Ctrl+C = 停隧道；桥接用 stop-mac.command 停，或直接不管它
cd "$(dirname "$0")"

# ====== 配置区（按需修改） ======
export BRIDGE_HOST=0.0.0.0
export BRIDGE_PORT=8788
export BRIDGE_KEY=wbk-c1d22706abba15b847f3672568cb50ce80caa1b4
# ================================

# 启动桥接（后台）
nohup node server.js > bridge.log 2>&1 &
BRIDGE_PID=$!
echo "$BRIDGE_PID" > bridge.pid
sleep 1
if ! kill -0 "$BRIDGE_PID" 2>/dev/null; then
  echo "[X] 桥接启动失败，日志如下："
  cat bridge.log
  exit 1
fi
echo "=============================================="
echo " 桥接已在后台运行 (PID $BRIDGE_PID, 端口 $BRIDGE_PORT)"
echo " 本机地址: http://127.0.0.1:$BRIDGE_PORT/v1"
echo " 日志: $(pwd)/bridge.log"
echo " 接下来在下面启动公网隧道（给 Cursor 用）..."
echo "=============================================="

# 前台运行隧道（窗口关了隧道就停，桥接还在）
node tunnel.js "$BRIDGE_PORT"

echo
echo "隧道已停止。桥接仍在后台运行，停止请双击 stop-mac.command。"
echo "Press Enter to close."
read
