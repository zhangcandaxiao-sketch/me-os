/**
 * lib/conflict.js
 * Step 3: 冲突检测
 * - 从 LONG-TERM.md 抽取 active 主题段（按 type 匹配）
 * - 调 LLM 识别新主题与现有主题的冲突
 * - 输出 JSON 到 out/{date}/03-conflicts.json
 */

const fs = require('fs');
const path = require('path');
const { callLLMJson } = require('./call-llm');
const { conflictPrompt } = require('./prompts');
const { log, logErr } = require('./call-llm');

const ME_OS_ROOT = path.resolve(__dirname, '..', '..', '..');
const LONG_TERM = path.join(ME_OS_ROOT, 'memory', 'LONG-TERM.md');

function extractActiveThemes(longTermContent) {
  const themes = [];
  const lines = longTermContent.split('\n');
  let current = null;
  let buffer = [];
  let inFrozenSection = false;
  let pendingAnchor = null;

  for (const line of lines) {
    if (line.startsWith('## 冻结段')) {
      inFrozenSection = true;
      continue;
    }
    if (inFrozenSection) continue;

    const anchorMatch = line.match(/^<a id="([\w-]+)"><\/a>\s*$/);
    if (anchorMatch) {
      pendingAnchor = anchorMatch[1];
      continue;
    }

    const headerMatch = line.match(
      /^####\s+([\w-]+)\s+\(v(\d+)\s*·\s*(\w+)\s*·\s*([\d-]+)\)/
    );
    if (headerMatch && pendingAnchor) {
      if (current) {
        current.rawMarkdown = buffer.join('\n').trim();
        themes.push(current);
      }
      current = {
        id: pendingAnchor,
        title: headerMatch[1],
        version: parseInt(headerMatch[2], 10),
        status: headerMatch[3],
        updatedDate: headerMatch[4],
        type: null,
        headline: null,
        rawMarkdown: null,
      };
      buffer = [line];
      pendingAnchor = null;
      continue;
    }

    if (current) {
      buffer.push(line);
      if (!current.type) {
        const typeMatch = line.match(/\*\*类型\*\*:\s*(\w+)/);
        if (typeMatch) current.type = typeMatch[1];
      }
      if (!current.headline) {
        const headlineMatch = line.match(/\*\*主题\*\*:\s*(.+)/);
        if (headlineMatch) current.headline = headlineMatch[1].trim();
      }
    } else if (!pendingAnchor) {
      pendingAnchor = null;
    }
  }
  if (current) {
    current.rawMarkdown = buffer.join('\n').trim();
    themes.push(current);
  }

  return themes.filter((t) => t.status === 'active' && t.type);
}

function selectCandidates(newTopic, allThemes) {
  const sameType = allThemes.filter((t) => t.type === newTopic.type);
  const idMatch = allThemes.filter(
    (t) => t.id === newTopic.id || t.id.startsWith(newTopic.id + '-')
  );
  const merged = [...new Set([...idMatch, ...sameType])];
  return merged.slice(0, 3);
}

async function runStep3(dateStr, outDir, topicsJson) {
  fs.mkdirSync(outDir, { recursive: true });

  if (!fs.existsSync(LONG_TERM)) {
    const emptyResult = { candidates: [] };
    const outFile = path.join(outDir, '03-conflicts.json');
    fs.writeFileSync(outFile, JSON.stringify(emptyResult, null, 2), 'utf-8');
    return { conflictsJson: emptyResult, outFile };
  }

  const longTermContent = fs.readFileSync(LONG_TERM, 'utf-8');
  const allThemes = extractActiveThemes(longTermContent);

  const allCandidates = [];
  for (const topic of topicsJson.topics || []) {
    const candidates = selectCandidates(topic, allThemes);
    if (candidates.length === 0) continue;
    const newFragment = `${topic.headline}\n${topic.content}\n（type=${topic.type}）`;
    const prompt = conflictPrompt(dateStr, newFragment, candidates);
    try {
      const result = await callLLMJson(prompt, { maxTokens: 1500, retries: 1 });
      const cands = Array.isArray(result.candidates) ? result.candidates : [];
      allCandidates.push({
        new_topic_id: topic.id,
        candidates: cands,
      });
    } catch (e) {
      logErr(`[${dateStr}] step 3 主题 ${topic.id} 冲突检测失败: ${e.message}`);
    }
  }

  const conflictsJson = { results: allCandidates };
  const outFile = path.join(outDir, '03-conflicts.json');
  fs.writeFileSync(outFile, JSON.stringify(conflictsJson, null, 2), 'utf-8');

  return { conflictsJson, outFile, themesScanned: allThemes.length };
}

module.exports = { runStep3, extractActiveThemes, selectCandidates };
