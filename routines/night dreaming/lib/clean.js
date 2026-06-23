/**
 * lib/clean.js
 * Step 1: 清洗过滤
 * - 按 AUTO_SECTION 切段
 * - 去除相邻重复段
 * - 过滤 < 20 字的段
 * - 输出清洗后的文本
 */

const fs = require('fs');
const path = require('path');

const MIN_SECTION_CHARS = 20;

function parseAutoSections(content) {
  const sections = [];
  const beginPattern = /<!-- AUTO_SECTION_BEGIN_([\w-]+) -->/g;
  const endPattern = /<!-- AUTO_SECTION_END_([\w-]+) -->/g;

  const begins = [];
  const ends = [];
  let m;
  while ((m = beginPattern.exec(content)) !== null) {
    begins.push({ id: m[1], start: m.index, end: m.index + m[0].length });
  }
  beginPattern.lastIndex = 0;
  while ((m = endPattern.exec(content)) !== null) {
    ends.push({ id: m[1], start: m.index, end: m.index + m[0].length });
  }
  endPattern.lastIndex = 0;

  for (const b of begins) {
    const e = ends.find((x) => x.id === b.id);
    if (!e) continue;
    const inner = content.slice(b.end, e.start).trim();
    if (inner.length >= MIN_SECTION_CHARS) {
      sections.push({ id: b.id, content: inner });
    }
  }
  return sections;
}

function dedupeAdjacent(sections) {
  if (sections.length <= 1) return sections;
  const out = [sections[0]];
  for (let i = 1; i < sections.length; i++) {
    const prev = out[out.length - 1];
    const cur = sections[i];
    if (prev.content !== cur.content) {
      out.push(cur);
    }
  }
  return out;
}

function clean(dailyContent) {
  if (!dailyContent || dailyContent.trim().length === 0) {
    return { sections: [], text: '', stats: { raw: 0, kept: 0, dropped: 0 } };
  }

  const rawLen = dailyContent.length;
  const sections = dedupeAdjacent(parseAutoSections(dailyContent));

  if (sections.length === 0) {
    const trimmed = dailyContent.trim();
    if (trimmed.length >= MIN_SECTION_CHARS) {
      sections.push({ id: 'fallback', content: trimmed });
    }
  }

  const keptText = sections
    .map(
      (s, i) =>
        `--- Session ${i + 1} (id=${s.id}) ---\n${s.content}`
    )
    .join('\n\n');

  return {
    sections,
    text: keptText,
    stats: {
      raw: rawLen,
      kept: sections.length,
      dropped:
        parseAutoSections(dailyContent).length +
        (dailyContent.trim().length < MIN_SECTION_CHARS ? 0 : sections.length === 0 ? 1 : 0) -
        sections.length,
    },
  };
}

function runStep1(dateStr, outDir) {
  const dailyFile = path.join(__dirname, '..', '..', '..', 'memory', 'daily', `${dateStr}.md`);
  if (!fs.existsSync(dailyFile)) {
    throw new Error(`daily 文件不存在: ${dailyFile}`);
  }
  const content = fs.readFileSync(dailyFile, 'utf-8');
  const result = clean(content);

  const outFile = path.join(outDir, '01-cleaned.md');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    outFile,
    `# 01-cleaned: ${dateStr}\n\n保留 ${result.stats.kept} 段，原 ${result.stats.raw} 字符\n\n${result.text}\n`,
    'utf-8'
  );

  return { ...result, outFile };
}

module.exports = { clean, runStep1, parseAutoSections, dedupeAdjacent };
