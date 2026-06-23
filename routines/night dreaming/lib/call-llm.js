/**
 * lib/call-llm.js
 * 封装 LLM 调用 + .env 解析。从原 night-dreaming.js 抽出。
 */

const fs = require('fs');
const path = require('path');

const ME_OS_ROOT = path.resolve(__dirname, '..', '..', '..');
const ENV_FILE = path.join(ME_OS_ROOT, '.env');

const LLM_TIMEOUT_MS = 90_000;
const DEFAULT_MODEL = 'MiniMax-M3-highspeed';

function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}
function logErr(...args) {
  console.error(`[${new Date().toISOString()}]`, ...args);
}

function loadDotEnv() {
  if (!fs.existsSync(ENV_FILE)) {
    logErr(`.env 不存在: ${ENV_FILE}`);
    return;
  }
  const content = fs.readFileSync(ENV_FILE, 'utf-8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

async function callLLM(prompt, opts = {}) {
  const baseUrl = process.env.ANTHROPIC_BASE_URL_2;
  const apiKey = process.env.MINIMAX_API_KEY_49;
  if (!baseUrl) throw new Error('ANTHROPIC_BASE_URL_2 未配置（检查 .env）');
  if (!apiKey) throw new Error('MINIMAX_API_KEY_49 未配置（检查 .env）');

  const url = `${baseUrl.replace(/\/+$/, '')}/v1/messages`;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    opts.timeoutMs || LLM_TIMEOUT_MS
  );

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
        max_tokens: opts.maxTokens || 2000,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`LLM HTTP ${resp.status}: ${body.slice(0, 300)}`);
    }

    const data = await resp.json();
    const blocks = data?.content;
    if (!Array.isArray(blocks) || blocks.length === 0) {
      throw new Error(`LLM 返回空 content: ${JSON.stringify(data).slice(0, 300)}`);
    }
    const textParts = [];
    for (const block of blocks) {
      if (!block) continue;
      if (typeof block === 'string') {
        textParts.push(block);
        continue;
      }
      if (block.type === 'text' && typeof block.text === 'string' && block.text) {
        textParts.push(block.text);
      }
    }
    if (textParts.length === 0) {
      throw new Error(`LLM 无 text 块: ${JSON.stringify(data).slice(0, 300)}`);
    }
    return textParts.join('\n');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 调用 LLM 并尝试解析 JSON。失败时根据 retry 策略重试。
 * @param {string} prompt
 * @param {object} opts - { timeoutMs, maxTokens, retries }
 * @returns {object|null} 解析后的 JSON 对象，失败返回 null
 */
async function callLLMJson(prompt, opts = {}) {
  const retries = opts.retries ?? 1;
  let lastErr = null;
  for (let i = 0; i <= retries; i++) {
    try {
      const text = await callLLM(prompt, opts);
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        lastErr = new Error('LLM 输出无 JSON 对象');
        continue;
      }
      return JSON.parse(jsonMatch[0]);
    } catch (e) {
      lastErr = e;
      logErr(`callLLMJson 第 ${i + 1} 次失败: ${e.message}`);
    }
  }
  throw lastErr || new Error('callLLMJson 全部重试失败');
}

module.exports = {
  loadDotEnv,
  callLLM,
  callLLMJson,
  log,
  logErr,
  LLM_TIMEOUT_MS,
  DEFAULT_MODEL,
  ENV_FILE,
  ME_OS_ROOT,
};
