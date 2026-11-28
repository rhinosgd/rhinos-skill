#!/usr/bin/env bash
# WB 手机接入链路验证：域名通道 + 鉴权 + 模型实测
# 用法: bash verify.sh <ts.net域名> <BRIDGE_KEY> [模型名]
# 示例: bash verify.sh ylmf-2023ktttaq.taild150a3.ts.net wbk-xxxx hy4flash-free

DOMAIN="${1:?用法: verify.sh <ts.net域名> <BRIDGE_KEY> [模型名]}"
KEY="${2:?缺少 BRIDGE_KEY}"
MODEL="${3:-hy4flash-free}"
BASE="https://${DOMAIN}"

echo "== 1. 无 Key 请求（期望 401，证明通道通、鉴权生效）=="
code=$(curl -s -o /tmp/wb_verify_body -w "%{http_code}" -m 30 "$BASE/health")
body=$(cat /tmp/wb_verify_body)
echo "HTTP $code $body"
case "$code" in
  401) echo "✅ 通道可达且鉴权生效" ;;
  000) echo "❌ 连接失败：Funnel 未开启 / 电脑离线 / 域名拼错（TLS 握手失败同样归此类）"; exit 1 ;;
  200) echo "⚠️ 无 Key 竟然返回 200 —— 鉴权没生效，安全隐患！"; exit 1 ;;
  *) echo "⚠️ 非预期状态码，继续后续检查" ;;
esac

echo "== 2. 带 Key 健康检查（期望 status:ok）=="
code=$(curl -s -o /tmp/wb_verify_body -w "%{http_code}" -m 30 \
  -H "Authorization: Bearer $KEY" "$BASE/health")
body=$(cat /tmp/wb_verify_body)
echo "HTTP $code $body"
case "$code" in
  200) echo "✅ 带鉴权健康检查通过" ;;
  401) echo "❌ Key 不匹配，检查 BRIDGE_KEY"; exit 1 ;;
  *) echo "❌ 健康检查失败"; exit 1 ;;
esac

echo "== 3. 模型实测：$MODEL =="
code=$(curl -s -o /tmp/wb_verify_body -w "%{http_code}" -m 90 -X POST \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d "{\"model\":\"$MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"reply with OK\"}],\"max_tokens\":20}" \
  "$BASE/v1/chat/completions")
body=$(cat /tmp/wb_verify_body)
echo "HTTP $code ${body:0:200}"
case "$code" in
  200) echo "✅ 全链路可用（域名→隧道→桥接→模型）" ;;
  *) echo "❌ 模型调用失败：换模型重试（502/timeout=模型侧问题；401=Key）"; exit 1 ;;
esac

rm -f /tmp/wb_verify_body
