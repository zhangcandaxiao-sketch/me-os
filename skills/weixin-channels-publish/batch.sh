#!/usr/bin/env bash
# batch.sh — 批量发布视频到微信视频号
#
# 输入格式（每行一组，竖线分隔）：
#   <video_path>|<series_name>|<title>|<caption>
#
# 例子：
#   E:\video\01.mp4|她的底线|第一集|精彩片段 #测试
#   E:\video\02.mp4|带孩子逆袭|第二集|剧情高能 #测试
#
# 行为：
#   - 串行执行（opencli browser 单 session 共享，不能并发）
#   - 每组失败重试 1 次
#   - 每完成一组打印一行 JSON
#   - 全跑完打印汇总
#   - 任一组失败最后退出码 1
#
# 环境变量：
#   WAIT_USER_UPLOAD=1 — 启用半自动模式（每个视频你先在浏览器手动上传+转码完成，
#              脚本只接管填表+关联剧集+点发表）。这是当前最稳的批量模式，
#              因为 opencli 自动化上传无法触发 wujie shadow 内 Ant Design Upload 的真 XHR。
#
# 用法：
#   ./batch.sh input.txt
#   WAIT_USER_UPLOAD=1 ./batch.sh input.txt
#   cat input.txt | ./batch.sh

set -u

INPUT="${1:-/dev/stdin}"
if [ ! -f "$INPUT" ] && [ "$INPUT" != "/dev/stdin" ]; then
  echo "❌ 输入文件不存在: $INPUT"
  echo "用法: $0 <input.txt>"
  echo "  每行: <video>|<series>|<title>|<caption>"
  exit 1
fi

TOTAL=0
SUCCESS=0
FAILED=0
LINENO=0
declare -a FAILED_ITEMS=()

echo "=== 视频号批量发布开始 ==="
echo "输入: $INPUT"
echo ""

while IFS= read -r LINE || [ -n "$LINE" ]; do
  LINENO=$((LINENO + 1))
  # 跳过空行和注释
  [[ -z "$LINE" || "$LINE" =~ ^[[:space:]]*# ]] && continue

  IFS='|' read -r VIDEO SERIES TITLE CAPTION <<< "$LINE"
  # 修剪
  VIDEO="${VIDEO%$'\r'}"; VIDEO="$(echo "$VIDEO" | xargs)"
  SERIES="${SERIES%$'\r'}"; SERIES="$(echo "$SERIES" | xargs)"
  TITLE="${TITLE%$'\r'}"; TITLE="$(echo "$TITLE" | xargs)"
  CAPTION="${CAPTION%$'\r'}"; CAPTION="$(echo "$CAPTION" | xargs)"

  if [ -z "$VIDEO" ] || [ -z "$SERIES" ] || [ -z "$TITLE" ]; then
    echo "❌ 第 $LINENO 行格式错（video/series/title 不能为空），跳过"
    FAILED=$((FAILED + 1))
    FAILED_ITEMS+=("line $LINENO: $LINE")
    continue
  fi

  if [ ! -f "$VIDEO" ]; then
    echo "❌ 第 $LINENO 行视频不存在: $VIDEO，跳过"
    FAILED=$((FAILED + 1))
    FAILED_ITEMS+=("line $LINENO: $VIDEO 不存在")
    continue
  fi

  TOTAL=$((TOTAL + 1))
  echo "─── [$TOTAL] $VIDEO → $SERIES ───"

  SUCCESS_THIS=0
  WAIT_FLAG=""
  if [ "${WAIT_USER_UPLOAD:-0}" = "1" ]; then
    WAIT_FLAG="--wait-existing-upload"
    echo "  ⏭  半自动模式：等用户手动上传完成后再接管"
  fi
  for ATTEMPT in 1 2; do
    echo "  尝试 $ATTEMPT/2..."
    OUT=$(opencli wechat-channels publish "$VIDEO" \
      --title "$TITLE" \
      --caption "$CAPTION" \
      --series "$SERIES" \
      $WAIT_FLAG \
      --site-session persistent \
      --window foreground \
      --timeout 600 \
      --format json \
      --trace retain-on-failure 2>&1) || true

    if echo "$OUT" | grep -q "✅ 发布成功\|发布成功"; then
      echo "  ✅ 成功"
      SUCCESS_THIS=1
      break
    fi
    if echo "$OUT" | grep -q "AuthRequiredError\|未登录"; then
      echo "  ❌ 未登录，停止批量（先跑 check-login.sh）"
      echo "{\"status\":\"failed\",\"reason\":\"auth\",\"line\":$LINENO,\"video\":\"$VIDEO\",\"series\":\"$SERIES\"}"
      FAILED=$((FAILED + 1))
      FAILED_ITEMS+=("line $LINENO: 未登录")
      echo ""
      echo "=== 批量中断：未登录 ==="
      echo "汇总: 成功 0, 失败 $FAILED, 共尝试 $TOTAL"
      exit 1
    fi
    echo "  ⚠️  失败，$([ $ATTEMPT -lt 2 ] && echo "重试" || echo "放弃")"
    sleep 3
  done

  if [ $SUCCESS_THIS -eq 1 ]; then
    SUCCESS=$((SUCCESS + 1))
    echo "{\"status\":\"ok\",\"line\":$LINENO,\"video\":\"$VIDEO\",\"series\":\"$SERIES\",\"title\":\"$TITLE\"}"
  else
    FAILED=$((FAILED + 1))
    FAILED_ITEMS+=("line $LINENO: $VIDEO → $SERIES")
    echo "{\"status\":\"failed\",\"line\":$LINENO,\"video\":\"$VIDEO\",\"series\":\"$SERIES\"}"
  fi
  echo ""
done < "$INPUT"

echo "=== 批量完成 ==="
echo "汇总: 成功 $SUCCESS, 失败 $FAILED, 共 $TOTAL"

if [ $FAILED -gt 0 ]; then
  echo ""
  echo "失败项："
  for ITEM in "${FAILED_ITEMS[@]}"; do
    echo "  - $ITEM"
  done
  exit 1
fi

exit 0
