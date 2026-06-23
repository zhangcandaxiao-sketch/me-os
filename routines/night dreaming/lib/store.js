/**
 * lib/store.js
 * Step 5: 结构化存储
 * - 解析 04-merged.json 决策
 * - 更新 LONG-TERM.md 主题段（create / update / supersede / mark-pending-verify）
 * - 维护"每日变更流"段 + 元信息 banner
 * - 原子写（先写临时文件再 rename）
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { log, logErr } = require('./call-llm');

const ME_OS_ROOT = path.resolve(__dirname, '..', '..', '..');
const LONG_TERM = path.join(ME_OS_ROOT, 'memory', 'LONG-TERM.md');

// ===== 元信息 banner =====

function countThemes(content) {
  const matches = content.match(/<a id="([\w-]+)"><\/a>/g) || [];
  const ids = matches.map((m) => m.match(/id="([\w-]+)"/)[1]);

  let active = 0;
  let pending = 0;
  let superseded = 0;
  for (const id of ids) {
    const re = new RegExp(
      `<a id="${id}"><\\/a>\\s*####\\s+[\\w-]+\\s+\\(v\\d+\\s*·\\s*(\\w+)\\s*·\\s*[\\d-]+\\)`
    );
    const m = content.match(re);
    if (!m) continue;
    const status = m[1];
    if (status === 'active') active++;
    else if (status === 'pending-verify') pending++;
    else if (status === 'superseded') superseded++;
  }
  return { total: ids.length, active, pending, superseded };
}

function updateBanner(content, dateStr) {
  const counts = countThemes(content);
  const newBanner = `> 最近更新：${dateStr}
> 主题数：${counts.total} | 活跃：${counts.active} | 待确认：${counts.pending} | 已过时：${counts.superseded}`;

  const bannerRe = /^> 最近更新：[\d-]+[\s\S]*?已过时：\d+\n/m;
  if (bannerRe.test(content)) {
    return content.replace(bannerRe, newBanner + '\n');
  }
  return content.replace(/^# 长期记忆\n\n/, `# 长期记忆\n\n${newBanner}\n`);
}

// ===== 每日变更流 =====

function formatChangeEntries(dateStr, decisions, conflictsJson) {
  const lines = [`### ${dateStr} 更新`];
  let hasContent = false;

  for (const d of decisions || []) {
    hasContent = true;
    const tag =
      d.action === 'create'
        ? '[new]'
        : d.action === 'update'
        ? '[updated]'
        : d.action === 'supersede'
        ? '[superseded]'
        : d.action === 'mark-pending-verify'
        ? '[pending]'
        : '[info]';
    const ref =
      d.existing_id && d.action !== 'create'
        ? `（#${d.existing_id} v${d.new_version}）`
        : d.action === 'create'
        ? `（#${d.candidate_id} v1）`
        : '';
    lines.push(`- ${tag} ${d.headline}${ref}`);
  }

  for (const r of (conflictsJson && conflictsJson.results) || []) {
    for (const c of r.candidates || []) {
      if (c.suggested_action === 'mark-pending-verify' && c.severity !== 'none') {
        hasContent = true;
        lines.push(
          `- [pending] 待确认：${c.reason || c.candidate_id}（#${c.candidate_id}）`
        );
      }
    }
  }

  if (!hasContent) lines.push('- [info] 无显著变更');
  return lines.join('\n');
}

function prependDailyChange(content, dateStr, decisions, conflictsJson) {
  const block = formatChangeEntries(dateStr, decisions, conflictsJson);
  const dayHeaderRe = new RegExp(`^### ${dateStr} 更新\\n`, 'm');
  if (dayHeaderRe.test(content)) {
    return content;
  }
  const dailyStreamRe = /(## 每日变更流（按时间倒序）\n\n)/;
  if (dailyStreamRe.test(content)) {
    return content.replace(dailyStreamRe, `$1${block}\n\n`);
  }
  return `## 每日变更流（按时间倒序）\n\n${block}\n\n---\n\n${content}`;
}

// ===== 主题段 =====

function buildThemeSegment(theme) {
  return `<a id="${theme.id}"></a>
#### ${theme.title} (v${theme.version} · ${theme.status} · ${theme.updatedDate})

**类型**: ${theme.type}
**置信度**: ${theme.confidence || 'medium'}
**主题**: ${theme.headline}
**当前内容**: ${theme.content}
**最近证据**: ${theme.updatedDate}

**变更日志**:
| 日期 | 版本 | 旧 | 新 | 原因 |
|---|---|---|---|---|
${theme.changeLog}

**待确认**: 空

---`;
}

function buildSupersededSegment(prev, newId) {
  return `<a id="${prev.id}"></a>
#### ${prev.title} (v${prev.version} · superseded · ${prev.updatedDate})

（旧版本，保留作历史）
${prev.content}
superseded_by: #${newId}

---`;
}

function findThemeSegment(content, themeId) {
  const startRe = new RegExp(`<a id="${themeId}"><\\/a>\\s*####\\s+`);
  const match = startRe.exec(content);
  if (!match) return null;
  const startIdx = match.index;
  const nextAnchorRe = /<a id="[\w-]+"><\/a>\s*####\s+/g;
  nextAnchorRe.lastIndex = startIdx + 1;
  const nextMatch = nextAnchorRe.exec(content);
  const endIdx = nextMatch ? nextMatch.index : content.length;
  return { start: startIdx, end: endIdx, text: content.slice(startIdx, endIdx) };
}

function replaceOrAppendTheme(content, theme, decision) {
  const existing = findThemeSegment(content, theme.id);
  if (existing) {
    const newSegment = buildThemeSegment(theme);
    return content.slice(0, existing.start) + newSegment + content.slice(existing.end);
  }
  const appendIdx = content.indexOf('## 冻结段');
  if (appendIdx === -1) {
    return content + '\n\n' + buildThemeSegment(theme) + '\n';
  }
  return content.slice(0, appendIdx) + buildThemeSegment(theme) + '\n\n' + content.slice(appendIdx);
}

function applyDecisions(content, dateStr, decisions, themeIndex) {
  let out = content;

  for (const d of decisions || []) {
    if (d.action === 'ignore') continue;

    if (d.action === 'create') {
      const existingSeg = findThemeSegment(out, d.candidate_id);
      if (existingSeg) {
        logErr(`  [create] #${d.candidate_id} 已存在（id 冲突），强制降级为 update`);
        d.action = 'update';
        d.existing_id = d.candidate_id;
        d.change_reason = (d.change_reason || 'create') + '（自动降级 create→update，id 已存在）';
      }
    }
    if (d.action === 'create') {
      const theme = {
        id: d.candidate_id,
        title: d.candidate_id,
        version: d.new_version || 1,
        status: 'active',
        updatedDate: dateStr,
        type: themeIndex[d.candidate_id]?.type || 'fact',
        confidence: d.confidence || 'medium',
        headline: d.headline,
        content: d.content,
        changeLog: `| ${dateStr} | v${d.new_version || 1} | (新建) | ${d.headline} | ${d.change_reason || '新建主题'} |`,
      };
      out = replaceOrAppendTheme(out, theme, d);
      log(`  [create] #${theme.id}`);
    } else if (d.action === 'update' || d.action === 'supersede') {
      const existingId = d.existing_id;
      if (!existingId) {
        logErr(`  [${d.action}] 缺少 existing_id, 跳过 #${d.candidate_id}`);
        continue;
      }
      const existingSeg = findThemeSegment(out, existingId);
      if (!existingSeg) {
        logErr(`  [${d.action}] 未找到现有主题 #${existingId}，降级为 create`);
        d.action = 'create';
        d.new_version = 1;
        const theme = {
          id: existingId,
          title: existingId,
          version: 1,
          status: 'active',
          updatedDate: dateStr,
          type: 'fact',
          confidence: d.confidence || 'medium',
          headline: d.headline,
          content: d.content,
          changeLog: `| ${dateStr} | v1 | (新建) | ${d.headline} | ${d.change_reason || '降级为 create'} |`,
        };
        out = replaceOrAppendTheme(out, theme, d);
        continue;
      }
      const oldContent = existingSeg.text;
      const oldTitle = (oldContent.match(/####\s+([\w-]+)/) || [, ''])[1];
      const oldStatus = (oldContent.match(/\(v\d+\s*·\s*(\w+)\s*·/) || [, ''])[1];
      const oldVersion = parseInt(
        (oldContent.match(/\(v(\d+)/) || [, '1'])[1],
        10
      );
      const oldHeadline = (oldContent.match(/\*\*主题\*\*:\s*([^\n]+)/) || [, ''])[1];
      const requestedVersion = d.new_version || oldVersion + 1;
      const newVersion = Math.max(requestedVersion, oldVersion + 1);
      if (newVersion > requestedVersion) {
        logErr(`  [${d.action}] 决策版本 v${requestedVersion} 倒退，强制 v${newVersion}`);
      }
      const newStatus = d.action === 'supersede' ? 'active' : (oldStatus || 'active');

      if (d.action === 'supersede' && oldStatus === 'active') {
        const supersededSeg = buildSupersededSegment(
          {
            id: existingId,
            title: oldTitle || existingId,
            version: oldVersion,
            updatedDate: dateStr,
            content: oldHeadline,
          },
          existingId
        );
        out =
          out.slice(0, existingSeg.start) +
          supersededSeg +
          '\n\n' +
          out.slice(existingSeg.end);
        const newExisting = findThemeSegment(out, existingId);
        if (newExisting) {
          out = out.slice(0, newExisting.start) + out.slice(newExisting.end);
        }
      }

      const newLogLine = `| ${dateStr} | v${newVersion} | ${oldHeadline} | ${d.headline} | ${d.change_reason || '更新'} |`;
      const existingLogMatch = out.match(
        new RegExp(
          `<a id="${existingId}"><\\/a>[\\s\\S]*?\\*\\*变更日志\\*\\*:\\s*\\n\\| 日期 \\| 版本 \\| 旧 \\| 新 \\| 原因 \\|\\n([\\s\\S]*?)\\n\\*\\*待确认`
        )
      );
      let newChangeLog;
      if (existingLogMatch) {
        const oldLogs = existingLogMatch[1].trim();
        newChangeLog = `${oldLogs}\n${newLogLine}`;
      } else {
        newChangeLog = newLogLine;
      }

      const theme = {
        id: existingId,
        title: oldTitle || existingId,
        version: newVersion,
        status: newStatus,
        updatedDate: dateStr,
        type: themeIndex[existingId]?.type || 'fact',
        confidence: d.confidence || 'medium',
        headline: d.headline,
        content: d.content,
        changeLog: newChangeLog,
      };
      out = replaceOrAppendTheme(out, theme, d);
      log(`  [${d.action}] #${theme.id} → v${newVersion}`);
    } else if (d.action === 'mark-pending-verify') {
      const existingId = d.existing_id || d.candidate_id;
      const existingSeg = findThemeSegment(out, existingId);
      if (!existingSeg) {
        logErr(`  [pending] 未找到 #${existingId}，跳过`);
        continue;
      }
      const oldContent = existingSeg.text;
      const oldTitle = (oldContent.match(/####\s+([\w-]+)/) || [, ''])[1];
      const oldVersion = parseInt(
        (oldContent.match(/\(v(\d+)/) || [, '1'])[1],
        10
      );
      const oldHeadline = (oldContent.match(/\*\*主题\*\*:\s*([^\n]+)/) || [, ''])[1];
      const oldStatus = (oldContent.match(/\(v\d+\s*·\s*(\w+)\s*·/) || [, ''])[1];

      const newLogLine = `| ${dateStr} | v${oldVersion} | ${oldHeadline} | ${d.headline} | 待确认：${d.change_reason || ''} |`;
      const existingLogMatch = out.match(
        new RegExp(
          `<a id="${existingId}"><\\/a>[\\s\\S]*?\\*\\*变更日志\\*\\*:\\s*\\n\\| 日期 \\| 版本 \\| 旧 \\| 新 \\| 原因 \\|\\n([\\s\\S]*?)\\n\\*\\*待确认`
        )
      );
      let newChangeLog;
      if (existingLogMatch) {
        const oldLogs = existingLogMatch[1].trim();
        newChangeLog = `${oldLogs}\n${newLogLine}`;
      } else {
        newChangeLog = newLogLine;
      }

      const theme = {
        id: existingId,
        title: oldTitle || existingId,
        version: oldVersion,
        status: 'pending-verify',
        updatedDate: dateStr,
        type: themeIndex[existingId]?.type || 'fact',
        confidence: d.confidence || 'medium',
        headline: d.headline,
        content: d.content,
        changeLog: newChangeLog,
      };
      out = replaceOrAppendTheme(out, theme, d);
      log(`  [pending] #${theme.id}`);
    }
  }

  return out;
}

// ===== 主流程 =====

function buildThemeIndex(mergeJson, conflictsJson) {
  const idx = {};
  for (const d of mergeJson.decisions || []) {
    if (d.action !== 'create' && d.existing_id) {
      idx[d.existing_id] = { ...(idx[d.existing_id] || {}), id: d.existing_id };
    }
  }
  return idx;
}

function getThemeTypeMap(longTermContent) {
  const map = {};
  const re = /<a id="([\w-]+)"><\/a>[\s\S]*?\*\*类型\*\*:\s*(\w+)/g;
  let m;
  while ((m = re.exec(longTermContent)) !== null) {
    map[m[1]] = { id: m[1], type: m[2] };
  }
  return map;
}

function runStep5(dateStr, outDir, mergeJson, conflictsJson) {
  if (!fs.existsSync(LONG_TERM)) {
    throw new Error(`LONG-TERM.md 不存在: ${LONG_TERM}`);
  }

  const content = fs.readFileSync(LONG_TERM, 'utf-8');
  const themeTypeMap = getThemeTypeMap(content);
  const themeIndex = { ...themeTypeMap, ...buildThemeIndex(mergeJson, conflictsJson) };

  let updated = content;
  updated = applyDecisions(updated, dateStr, mergeJson.decisions, themeIndex);
  updated = prependDailyChange(updated, dateStr, mergeJson.decisions, conflictsJson);
  updated = updateBanner(updated, dateStr);

  const tmpFile = LONG_TERM + '.tmp';
  fs.writeFileSync(tmpFile, updated, 'utf-8');
  fs.renameSync(tmpFile, LONG_TERM);

  const metrics = {
    longTermWrites:
      (mergeJson.decisions || []).filter(
        (d) => d.action !== 'ignore'
      ).length,
  };

  const outFile = path.join(outDir, '05-stored.txt');
  fs.writeFileSync(
    outFile,
    `step 5 完成\nlongTermWrites: ${metrics.longTermWrites}\nLONG-TERM.md 大小: ${updated.length} bytes\n`,
    'utf-8'
  );

  return { outFile, metrics, longTermLength: updated.length };
}

module.exports = {
  runStep5,
  countThemes,
  updateBanner,
  prependDailyChange,
  applyDecisions,
  buildThemeSegment,
  findThemeSegment,
  LONG_TERM,
};
