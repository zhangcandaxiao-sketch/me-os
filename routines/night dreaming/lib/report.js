/**
 * lib/report.js
 * Step 6: 每日总结报告
 * - 从中间产物 (02-topics / 03-conflicts / 04-merged / 05-stored) 拼装 5 段报告
 * - 写到 memory/daily/{date}-summary.md
 * - 不调 LLM（节省时间，所有数据已在中间产物里）
 */

const fs = require('fs');
const path = require('path');
const { log } = require('./call-llm');

const ME_OS_ROOT = path.resolve(__dirname, '..', '..', '..');
const DAILY_DIR = path.join(ME_OS_ROOT, 'memory', 'daily');
const GOALS_FILE = path.join(ME_OS_ROOT, 'memory', 'preferences', 'goals.md');

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function readTextSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf-8');
}

function summarizeTopics(topicsJson) {
  if (!topicsJson || !topicsJson.topics || topicsJson.topics.length === 0) {
    return '今日无显著主题。';
  }
  const byType = {};
  for (const t of topicsJson.topics) {
    byType[t.type] = byType[t.type] || [];
    byType[t.type].push(t);
  }
  const lines = [];
  const typeLabels = {
    preference: '偏好',
    capability: '能力',
    project: '项目',
    methodology: '方法论',
    fact: '事实',
  };
  for (const [type, items] of Object.entries(byType)) {
    lines.push(`**${typeLabels[type] || type}** (${items.length})`);
    for (const t of items.slice(0, 5)) {
      lines.push(`- ${t.headline}`);
    }
  }
  return lines.join('\n');
}

function summarizeUpdates(mergeJson) {
  if (!mergeJson || !mergeJson.decisions || mergeJson.decisions.length === 0) {
    return '今日无主题变更。';
  }
  const counts = { create: 0, update: 0, supersede: 0, 'mark-pending-verify': 0, ignore: 0 };
  const actionLabels = {
    create: '新增',
    update: '修订',
    supersede: '替代旧版',
    'mark-pending-verify': '待确认',
    ignore: '忽略',
  };
  for (const d of mergeJson.decisions) counts[d.action] = (counts[d.action] || 0) + 1;
  const lines = [];
  for (const [action, n] of Object.entries(counts)) {
    if (n > 0) lines.push(`- ${actionLabels[action] || action}：${n} 条`);
  }
  lines.push('');
  for (const d of mergeJson.decisions) {
    if (d.action === 'ignore') continue;
    const label = actionLabels[d.action] || d.action;
    const ref =
      d.action === 'create'
        ? `#${d.candidate_id}`
        : `#${d.existing_id || d.candidate_id}`;
    lines.push(`- [${label}] ${d.headline} (${ref})`);
  }
  return lines.join('\n');
}

function summarizePending(mergeJson, conflictsJson, topicsJson) {
  const pendingItems = [];

  for (const d of (mergeJson && mergeJson.decisions) || []) {
    if (d.action === 'mark-pending-verify') {
      pendingItems.push({
        id: d.existing_id || d.candidate_id,
        question: d.headline,
        reason: d.change_reason,
      });
    }
  }

  for (const r of (conflictsJson && conflictsJson.results) || []) {
    for (const c of r.candidates || []) {
      if (c.suggested_action === 'mark-pending-verify' && c.severity !== 'none') {
        if (!pendingItems.find((p) => p.id === c.candidate_id)) {
          pendingItems.push({
            id: c.candidate_id,
            question: c.reason || `与 #${c.candidate_id} 冲突`,
            reason: c.reason,
          });
        }
      }
    }
  }

  for (const q of (topicsJson && topicsJson.open_questions) || []) {
    pendingItems.push({ id: q.id, question: q.question, reason: q.context });
  }

  if (pendingItems.length === 0) return '今日无待验证问题。';
  return pendingItems
    .map((p) => `- **${p.id}**：${p.question}${p.reason ? `（${p.reason}）` : ''}`)
    .join('\n');
}

function summarizeTomorrow(mergeJson, topicsJson) {
  const lines = [];
  const seen = new Set();

  for (const d of (mergeJson && mergeJson.decisions) || []) {
    if (d.action === 'mark-pending-verify') {
      const key = d.existing_id || d.candidate_id;
      if (!seen.has(key)) {
        seen.add(key);
        lines.push(`- 跟进 #${key} 的待确认问题`);
      }
    }
  }

  for (const r of (mergeJson && mergeJson.decisions) || []) {
    if (r.action === 'create' && r.candidate_id.startsWith('project-')) {
      lines.push(`- 推进 #${r.candidate_id} 项目`);
    }
  }

  if (lines.length === 0) return '（无明确明日重点）';
  return lines.join('\n');
}

function summarizeGoals() {
  if (!fs.existsSync(GOALS_FILE)) {
    return '_（未找到 preferences/goals.md，跳过目标进度段）_';
  }
  const content = fs.readFileSync(GOALS_FILE, 'utf-8');
  const lines = content.split('\n').filter((l) => l.trim());
  if (lines.length === 0) return '_（goals.md 为空）_';
  return lines.slice(0, 10).join('\n');
}

function runStep6(dateStr, outDir) {
  const topicsJson = readJsonSafe(path.join(outDir, '02-topics.json'));
  const conflictsJson = readJsonSafe(path.join(outDir, '03-conflicts.json'));
  const mergeJson = readJsonSafe(path.join(outDir, '04-merged.json'));

  const section1 = summarizeTopics(topicsJson);
  const section2 = summarizeUpdates(mergeJson);
  const section3 = summarizePending(mergeJson, conflictsJson, topicsJson);
  const section4 = summarizeTomorrow(mergeJson, topicsJson);
  const section5 = summarizeGoals();

  const dailyOriginal = readTextSafe(path.join(DAILY_DIR, `${dateStr}.md`));
  let tomorrowFromDaily = '';
  if (dailyOriginal) {
    const kengMatches = dailyOriginal.match(/坑\/未完成[：:]([\s\S]*?)(?=<!--|$)/g);
    if (kengMatches && kengMatches.length > 0) {
      tomorrowFromDaily = '\n\n**未完成坑位**（从当日 daily 提取）:\n' + kengMatches.join('\n');
    }
  }

  const report = `# ${dateStr} 每日记忆总结

> 自动生成于 ${new Date().toISOString()}

## 1. 核心收获

${section1}

## 2. 记忆更新记录

${section2}

## 3. 待验证问题

${section3}

## 4. 明日重点

${section4}${tomorrowFromDaily}

## 5. 目标进度

${section5}

---

_本报告由 night-dreaming 自动生成（7 步流程 Step 6）。中间产物: \`routines/night dreaming/out/${dateStr}/\`_
`;

  fs.mkdirSync(DAILY_DIR, { recursive: true });
  const outFile = path.join(DAILY_DIR, `${dateStr}-summary.md`);
  fs.writeFileSync(outFile, report, 'utf-8');

  log(`  [report] ${outFile}`);
  return { outFile, report };
}

module.exports = { runStep6 };
