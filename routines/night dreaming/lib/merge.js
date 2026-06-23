/**
 * lib/merge.js
 * Step 4: 关联与进化
 * - 调 LLM 决定每个主题的动作（create/update/supersede/mark-pending-verify/ignore）
 * - 输出 JSON 到 out/{date}/04-merged.json
 */

const fs = require('fs');
const path = require('path');
const { callLLMJson } = require('./call-llm');
const { mergePrompt } = require('./prompts');
const { log, logErr } = require('./call-llm');

const VALID_ACTIONS = new Set([
  'create',
  'update',
  'supersede',
  'mark-pending-verify',
  'ignore',
]);

async function runStep4(dateStr, outDir, topicsJson, conflictsJson, existingThemes) {
  fs.mkdirSync(outDir, { recursive: true });

  if (!topicsJson.topics || topicsJson.topics.length === 0) {
    const empty = { decisions: [] };
    const outFile = path.join(outDir, '04-merged.json');
    fs.writeFileSync(outFile, JSON.stringify(empty, null, 2), 'utf-8');
    return { mergeJson: empty, outFile, metrics: { created: 0, updated: 0, superseded: 0, pending: 0, ignored: 0 } };
  }

  const prompt = mergePrompt(dateStr, topicsJson, conflictsJson, existingThemes);

  let mergeJson = { decisions: [] };
  try {
    mergeJson = await callLLMJson(prompt, { maxTokens: 4000, retries: 1 });
  } catch (e) {
    logErr(`[${dateStr}] step 4 LLM 失败: ${e.message}，fallback 为全部 create`);
    mergeJson = {
      decisions: topicsJson.topics.map((t) => ({
        candidate_id: t.id,
        action: 'create',
        existing_id: null,
        new_version: 1,
        headline: t.headline,
        content: t.content,
        change_reason: 'step 4 fallback 决策',
        confidence: t.confidence || 'medium',
      })),
    };
  }

  mergeJson.decisions = (mergeJson.decisions || []).filter(
    (d) => d && d.candidate_id && VALID_ACTIONS.has(d.action)
  );

  const metrics = { created: 0, updated: 0, superseded: 0, pending: 0, ignored: 0 };
  for (const d of mergeJson.decisions) {
    if (d.action === 'create') metrics.created++;
    else if (d.action === 'update') metrics.updated++;
    else if (d.action === 'supersede') metrics.superseded++;
    else if (d.action === 'mark-pending-verify') metrics.pending++;
    else if (d.action === 'ignore') metrics.ignored++;
  }

  const outFile = path.join(outDir, '04-merged.json');
  fs.writeFileSync(outFile, JSON.stringify(mergeJson, null, 2), 'utf-8');

  return { mergeJson, outFile, metrics };
}

module.exports = { runStep4 };
