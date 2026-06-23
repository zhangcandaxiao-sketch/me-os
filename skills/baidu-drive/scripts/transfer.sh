#!/bin/bash
# baidu-drive/transfer.sh — 批量转存百度网盘分享到当日日期文件夹
#
# 用法:
#   transfer.sh "https://pan.baidu.com/s/xxx?pwd=abcd"          # pwd 在 URL 里
#   transfer.sh "https://pan.baidu.com/s/xxx" "92ff"            # url + pwd 分开
#   transfer.sh "url1|pwd1" "url2|pwd2"                          # 批量
#   cat links.txt | transfer.sh                                   # 从 stdin(每行 URL)
#
# 行为:
#   1. 检查 bdpan 登录态
#   2. 转存到 /apps/bdpan/2026-06-07/(默认根是 /apps/bdpan/,不是 /)
#   3. 失败时输出手动转存指引
#
# 依赖: bdpan.exe (C:/Users/16008/AppData/Local/bdpan/bdpan.exe)

set -uo pipefail

BDPAN="C:/Users/16008/AppData/Local/bdpan/bdpan.exe"
TODAY=$(date +%Y-%m-%d)
# bdpan 的默认根目录是 /apps/bdpan/,不是 /。所以用相对路径。
DEST="$TODAY"

# ---------- 前置检查 ----------
if [ ! -f "$BDPAN" ]; then
  echo "✖ 缺依赖: $BDPAN 不存在" >&2
  exit 1
fi

# 检查登录态
status_out=$("$BDPAN" whoami 2>&1 || true)
if ! echo "$status_out" | grep -q "已登录"; then
  echo "✖ bdpan 未登录" >&2
  echo "  跑: echo yes | \"$BDPAN\" login --qrcode" >&2
  exit 1
fi
if echo "$status_out" | grep -q "已过期\|即将过期"; then
  echo "⚠ bdpan token 即将过期,自动续期" >&2
  echo "yes" | "$BDPAN" login --qrcode >/dev/null 2>&1 || {
    echo "✖ token 续期失败" >&2
    exit 1
  }
fi

# ---------- 收集输入 ----------
declare -a entries
if [ $# -gt 0 ]; then
  for arg in "$@"; do entries+=("$arg"); done
else
  while IFS= read -r line; do
    line=$(echo "$line" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
    [ -n "$line" ] && entries+=("$line")
  done
fi

if [ ${#entries[@]} -eq 0 ]; then
  cat <<EOF >&2
用法: $0 <url> [pwd]
      $0 <url1|pwd1> <url2|pwd2> ...
示例: $0 "https://pan.baidu.com/s/1xxx?pwd=abcd"
      $0 "https://pan.baidu.com/s/1xxx" "abcd"
EOF
  exit 1
fi

echo "目标目录: /apps/bdpan/$DEST/"

# ---------- 转存循环 ----------
ok=0; fail=0
declare -a failed_list

i=0
while [ $i -lt ${#entries[@]} ]; do
  e="${entries[$i]}"

  # 解析 url + 可选 pwd
  if [[ "$e" == *"|"* ]]; then
    url="${e%%|*}"
    pwd="${e##*|}"
    i=$((i+1))
  elif [[ "$e" =~ pan\.baidu\.com/s/ ]]; then
    url="$e"
    pwd=""
    next=$((i+1))
    if [ $next -lt ${#entries[@]} ]; then
      next_e="${entries[$next]}"
      if ! [[ "$next_e" =~ pan\.baidu\.com/s/ ]] && [[ "$next_e" =~ ^[A-Za-z0-9]{2,8}$ ]]; then
        pwd="$next_e"
        i=$((i+2))
      else
        i=$((i+1))
      fi
    else
      i=$((i+1))
    fi
    if [ -z "$pwd" ]; then
      pwd=$(echo "$url" | grep -oE '[?&]pwd=[^&]+' | head -1 | sed 's/^[^=]*=//' || true)
    fi
  else
    echo "  ✖ 跳过: $e (不是 URL)"
    i=$((i+1))
    continue
  fi

  echo ""
  echo "→ 转存: $url (pwd=${pwd:-无})"

  # 调 bdpan transfer(重试 3 次)
  pwd_args=()
  [ -n "$pwd" ] && pwd_args=(-p "$pwd")

  ret=1
  out=""
  for attempt in 1 2 3; do
    out=$("$BDPAN" transfer "$url" "${pwd_args[@]}" -d "$DEST" 2>&1)
    if [ $? -eq 0 ] && echo "$out" | grep -q "成功转存"; then
      ret=0
      break
    fi
    if [ $attempt -lt 3 ]; then
      sleep 3
    fi
  done

  if [ $ret -eq 0 ]; then
    ok=$((ok+1))
    echo "  ✓ 成功"
    echo "$out" | grep -E "📁|成功转存" | sed 's/^/    /'
  else
    fail=$((fail+1))
    failed_list+=("$url")
    echo "  ✖ 转存失败"
    echo ""
    echo "  ── 手动转存指引 ──"
    echo "  1. 浏览器打开: $url"
    if [ -n "$pwd" ]; then
      echo "  2. 输入提取码: $pwd"
    else
      echo "  2. 无提取码,直接点保存"
    fi
    echo "  3. 保存到网盘路径: $DEST"
    echo ""
  fi

  sleep 1
done

# ---------- 报告 ----------
echo ""
echo "========== 转存汇总 =========="
echo "成功: $ok"
echo "失败: $fail"
echo "目标: /apps/bdpan/$DEST/"
# failed_list 在全成功时可能未赋值,用 -z 兜底
if [ -n "${failed_list+x}" ] && [ ${#failed_list[@]} -gt 0 ]; then
  echo ""
  echo "失败项:"
  for f in "${failed_list[@]}"; do echo "  - $f"; done
fi
echo "==============================="

exit $(( fail > 0 ? 1 : 0 ))
