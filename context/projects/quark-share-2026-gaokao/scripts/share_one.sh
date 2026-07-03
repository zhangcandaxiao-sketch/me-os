#!/usr/bin/env bash
# 通用串行 share 脚本: bash share_one.sh <日期> <list文件>
date="$1"
list="$2"
cd "E:/Desktop/me-os"
log="share_${date}.log"
rm -f "$log"
echo "=== ${date} share ===" > "$log"

share_one() {
  local p="$1"
  local out pwd url
  out=$(opencli quark share "$p" -f json 2>&1 | grep -v "^(node:" | grep -v "Use .node --trace")
  pwd=$(echo "$out" | grep -oE '"pwd_id"[[:space:]]*:[[:space:]]*"[a-f0-9]+"' | head -1 | grep -oE '[a-f0-9]{12}')
  url=$(echo "$out" | grep -oE '"share_url"[[:space:]]*:[[:space:]]*"https://[^"]+"' | grep -oE 'https://[^"]+')
  if [ -n "$pwd" ] && [ -n "$url" ]; then
    echo "OK|${pwd}|${url}|${p}" | tee -a "$log"
  else
    echo "FAIL|${p}|${out}" | tee -a "$log"
  fi
  sleep 0.5
}

i=0
total=$(wc -l < "$list")
while IFS= read -r p; do
  i=$((i+1))
  printf "[%2d/%d] " "$i" "$total"
  share_one "$p"
done < "$list"

echo "=== 完成 ===" >> "$log"
echo "---"
echo "OK: $(grep -c '^OK' "$log"), FAIL: $(grep -c '^FAIL' "$log")"
