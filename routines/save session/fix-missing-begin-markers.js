#!/usr/bin/env node
/**
 * 一次性脚本：补 daily 文件里缺失的 AUTO_SECTION_BEGIN_xxx marker。
 * 跑完即可删，不入 npm/PM2。
 *
 * 用法：node fix-missing-begin-markers.js
 */
const fs = require('fs');
const path = require('path');

const SCRIPT_DIR = __dirname;
const ME_OS_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const DAILY_DIR = path.join(ME_OS_ROOT, 'memory', 'daily');

const END_RE = /<!-- AUTO_SECTION_END_([a-zA-Z0-9-]+) -->/g;
const BEGIN_RE = /<!-- AUTO_SECTION_BEGIN_([a-zA-Z0-9-]+) -->/g;
const SESSION_HEADER_RE = /### Session ([a-z0-9-]+) @/g;

function collectAll(regex, content) {
  const set = new Set();
  let m;
  regex.lastIndex = 0;
  while ((m = regex.exec(content)) !== null) {
    if (m[1]) set.add(m[1]);
  }
  return set;
}

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');

  // 收集所有 session_id 的 BEGIN marker
  const begins = collectAll(BEGIN_RE, content);

  // 收集所有 session_id 的 END marker + 位置
  const ends = [];
  END_RE.lastIndex = 0;
  let m;
  while ((m = END_RE.exec(content)) !== null) {
    if (m[1]) ends.push({ sid: m[1], idx: m.index });
  }

  // 找出有 END 但没有 BEGIN 的 sid
  const missing = ends.filter((e) => !begins.has(e.sid));
  if (missing.length === 0) {
    console.log(`  ✓ ${path.basename(filePath)}: 无缺失`);
    return 0;
  }

  // 收集所有 ### Session 行的位置（sid 的短 8 位）
  const sessionLines = [];
  SESSION_HEADER_RE.lastIndex = 0;
  let sh;
  while ((sh = SESSION_HEADER_RE.exec(content)) !== null) {
    sessionLines.push({ short: sh[1], idx: sh.index });
  }

  // 反向处理缺失项，避免索引错乱
  let insertions = 0;
  for (const { sid, idx: endIdx } of missing.reverse()) {
    const short = sid.slice(0, 8);
    // 找该 sid 的 `### Session <short>` 行
    // 多个 sid 可能共用同一个 short 8 位（虽然概率低），所以用 END marker 前的最近一个
    const candidate = sessionLines
      .filter((s) => s.short === short && s.idx < endIdx)
      .pop();
    if (!candidate) {
      console.log(`  ⚠️ ${path.basename(filePath)}: ${sid} 找不到对应 ### Session 行，跳过`);
      continue;
    }
    const beginMarker = `<!-- AUTO_SECTION_BEGIN_${sid} -->`;
    content = content.slice(0, candidate.idx) + beginMarker + '\n' + content.slice(candidate.idx);
    console.log(`  ✅ ${path.basename(filePath)}: ${sid} (短 ${short}) → 已在 line 附近补 BEGIN marker`);
    insertions++;
  }

  if (insertions > 0) {
    fs.writeFileSync(filePath, content, 'utf-8');
  }
  return insertions;
}

function main() {
  if (!fs.existsSync(DAILY_DIR)) {
    console.error(`daily 目录不存在: ${DAILY_DIR}`);
    process.exit(1);
  }
  const files = fs.readdirSync(DAILY_DIR).filter((f) => f.endsWith('.md'));
  let total = 0;
  for (const f of files) {
    total += processFile(path.join(DAILY_DIR, f));
  }
  console.log(`\n共补 ${total} 个 BEGIN marker`);
}

if (require.main === module) {
  main();
}
