#!/usr/bin/env bash
# check-login.sh — 探活视频号 cookie 登录态
# 跑 opencli doctor + whoami 验证。
# 退出码：0=已登录可用；1=doctor 不通过；2=未登录

set -e

echo "=== 1) opencli doctor ==="
if ! opencli doctor 2>&1 | tee /tmp/opencli_doctor.log; then
  echo "❌ doctor 失败，看 /tmp/opencli_doctor.log"
  exit 1
fi
if ! grep -q "\[OK\] Extension: connected" /tmp/opencli_doctor.log; then
  echo "❌ 扩展未连接，先修复（chrome://extensions → 重启扩展）"
  exit 1
fi
if ! grep -q "\[OK\] Connectivity" /tmp/opencli_doctor.log; then
  echo "❌ Connectivity 不通过"
  exit 1
fi
echo "✅ doctor 全绿"

echo ""
echo "=== 2) 视频号 whoami ==="
RESULT=$(opencli wechat-channels whoami --format json 2>&1) || true
echo "$RESULT"

if echo "$RESULT" | grep -q "AuthRequiredError\|未登录\|login"; then
  echo ""
  echo "❌ 未登录视频号。跑 opencli wechat-channels login 触发扫码。"
  exit 2
fi
if echo "$RESULT" | grep -q '"name"\|"user_id"'; then
  echo ""
  echo "✅ 视频号已登录"
  exit 0
fi

echo ""
echo "⚠️  whoami 结果未明"
exit 1
