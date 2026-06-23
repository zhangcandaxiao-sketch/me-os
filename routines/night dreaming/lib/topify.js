/**
 * lib/topify.js
 * Step 2: 主题分类
 * - 调 LLM 把清洗后的 daily 内容分类到 5 类主题
 * - 输出 JSON 到 out/{date}/02-topics.json
 */

const fs = require('fs');
const path = require('path');
const { callLLMJson, callLLM } = require('./call-llm');
const { toPifyPrompt, fallbackSummarizePrompt } = require('./prompts');
const { log, logErr } = require('./call-llm');

const VALID_TYPES = new Set([
  'preference',
  'capability',
  'project',
  'methodology',
  'fact',
]);

async function runStep2(dateStr, outDir, cleanedText, existingThemes = []) {
  fs.mkdirSync(outDir, { recursive: true });

  const existingText = existingThemes.length > 0
    ? '\n\n已有主题列表（**优先复用 id**，避免创建新 id）：\n' +
      existingThemes.map((t) => `- ${t.id} (v${t.version}, type=${t.type}): ${t.headline}`).join('\n')
    : '';

  const prompt = toPifyPrompt(dateStr, cleanedText) + existingText;

  let topicsJson = null;
  let usedFallback = false;
  try {
    topicsJson = await callLLMJson(prompt, { maxTokens: 3000, retries: 1 });
  } catch (e) {
    logErr(`[${dateStr}] step 2 LLM 失败: ${e.message}，尝试 fallback`);
  }

  if (
    !topicsJson ||
    !Array.isArray(topicsJson.topics)
  ) {
    logErr(`[${dateStr}] step 2 输出格式不符，使用 fallback prompt`);
    usedFallback = true;
    try {
      const text = await callLLM(fallbackSummarizePrompt(dateStr, cleanedText), {
        maxTokens: 2000,
      });
      topicsJson = parseFallbackToTopics(text, dateStr);
    } catch (e) {
      logErr(`[${dateStr}] fallback LLM 也失败: ${e.message}`);
      topicsJson = { topics: [], open_questions: [] };
    }
  }

  topicsJson.topics = (topicsJson.topics || []).filter(
    (t) => t && t.id && VALID_TYPES.has(t.type) && t.headline
  );
  topicsJson.open_questions = (topicsJson.open_questions || []).filter(
    (q) => q && q.id && q.question
  );

  const outFile = path.join(outDir, '02-topics.json');
  fs.writeFileSync(outFile, JSON.stringify(topicsJson, null, 2), 'utf-8');

  return { topicsJson, outFile, usedFallback };
}

function parseFallbackToTopics(text, dateStr) {
  const lines = text.split('\n');
  const topics = [];
  let currentType = 'fact';
  let idCounter = 1;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('### 今日完成')) currentType = 'fact';
    else if (trimmed.startsWith('### 新增能力')) currentType = 'capability';
    else if (trimmed.startsWith('### 持续跟进')) currentType = 'fact';
    else if (trimmed.startsWith('### 用户偏好')) currentType = 'preference';
    else if (trimmed.startsWith('-')) {
      const headline = trimmed.replace(/^-\s*/, '').slice(0, 80);
      if (headline && headline !== '无') {
        topics.push({
          id: `fb-${dateStr}-${idCounter++}`,
          type: currentType,
          headline,
          content: headline,
          confidence: 'medium',
          evidence: '',
        });
      }
    }
  }

  return { topics, open_questions: [] };
}

module.exports = { runStep2, parseFallbackToTopics };
