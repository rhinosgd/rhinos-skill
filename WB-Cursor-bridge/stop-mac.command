#!/bin/bash
# 停止后台运行的桥接（Mac）
cd "$(dirname "$0")"
if [ -f bridge.pid ]; then
  PID=$(cat bridge.pid)
  if kill -0 "$PID" 2>/dev/null; then
    kill "$PID"
    echo "桥接已停止 (PID $PID)"
  else
    echo "桥接已经不在运行了"
  fi
  rm -f bridge.pid
else
  echo "未找到 bridge.pid，可能桥接没在后台运行"
fi
