#!/usr/bin/env node
/**
 * theo-feedback.js — 理论创新学习 agent 的反馈解析脚本
 *
 * 输入：用户消息（自由文本，例如"那篇 LV 鸵鸟皮包的不要了，都是消费八卦"）
 * 输出：更新 .state.json 的 feedback 字段
 *
 * 工作原理：
 *   1. 读 state.json + 最近 Output/digest/ 下的日报（用来 disambiguate"那篇"指的是哪篇）
 *   2. 调 LLM 解析意图（👍/👎/混合）+ 提取关键词 + 关联标题
 *   3. 把 diff merge 到 state.feedback
 *
 * 用法：
 *   node theo-feedback.js "<用户原话>"
 *   echo "<用户原话>" | node theo-feedback.js
 *
 * 设计原则：
 *   - 关键词必须具体（"未来产业" "瞪羚企业" "人工智能+"，不要"会议""工作""推进"）
 *   - examples 保留原标题 + mp_id，方便后续 LLM 参考
 *   - 混合反馈（同一句话里既赞又踩）也能解析
 *   - 不确定的反馈返回 warn，agent 提示用户澄清而不是乱改 state
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT = __dirname;
const STATE_FILE = path.join(ROOT, '.state.json');
const DIGEST_DIR = path.join(ROOT, 'Output', 'digest');
const ENV_FILE = path.join(ROOT, '..', '..', '.env');

const LLM_TIMEOUT_MS = 60_000;
const DEFAULT_MODEL = 'MiniMax-M3-highspeed';

function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}
function logErr(...args) {
  console.error(`[${new Date().toISOString()}]`, ...args);
}

// ============ .env 解析（与 theo-digest.js 复用） ============
function loadDotEnv() {
  if (!fs.existsSync(ENV_FILE)) return;
  const content = fs.readFileSync(ENV_FILE, 'utf-8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

// ============ state ============
function emptyState() {
  return {
    lastProcessedAt: null,
    lastSentDate: null,
    lastError: null,
    lastRunAt: null,
    mpNames: {},
    processedFiles: [],
    history: [],
    feedback: {
      liked: { mp_ids: [], keywords: [], patterns: [], examples: [] },
      disliked: { mp_ids: [], keywords: [], patterns: [], examples: [] },
      lastUpdated: null,
    },
  };
}
function loadState() {
  if (!fs.existsSync(STATE_FILE)) return emptyState();
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    const base = emptyState();
    for (const k of Object.keys(base)) s[k] = s[k] ?? base[k];
    if (!s.feedback.liked) s.feedback = base.feedback;
    return s;
  } catch (e) {
    logErr('warn: state.json 解析失败，重置:', e.message);
    return emptyState();
  }
}
function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf-8');
}

// ============ 最近的 digest 内容（用来 disambiguate "那篇"） ============
function recentDigestTitles(days = 3) {
  if (!fs.existsSync(DIGEST_DIR)) return [];
  const out = [];
  const now = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const fname = d.toISOString().slice(0, 10) + '.md';
    const p = path.join(DIGEST_DIR, fname);
    if (!fs.existsSync(p)) continue;
    const content = fs.readFileSync(p, 'utf-8');
    // 抓 ### xxx 标题
    const titles = [...content.matchAll(/^### (.+)$/gm)].map((m) => m[1].trim());
    out.push(...titles);
  }
  return out;
}

// ============ LLM ============
async function callLLM(prompt) {
  const baseUrl = process.env.ANTHROPIC_BASE_URL_2;
  const apiKey = process.env.MINIMAX_API_KEY_49;
  if (!baseUrl) throw new Error('ANTHROPIC_BASE_URL_2 未配置');
  if (!apiKey) throw new Error('MINIMAX_API_KEY_49 未配置');
  const url = `${baseUrl.replace(/\/+$/, '')}/v1/messages`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), LLM_TIMEOUT_MS);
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
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: ctrl.signal,
    });
    if (!resp.ok) throw new Error(`LLM HTTP ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
    const data = await resp.json();
    const blocks = data?.content;
    if (!Array.isArray(blocks)) throw new Error('LLM 返回无 content');
    const text = blocks
      .filter((b) => b && b.type === 'text' && b.text)
      .map((b) => b.text)
      .join('\n');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function extractBalancedJson(s) {
  let start = -1, depth = 0, inString = false, escape = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (escape) { escape = false; continue; }
    if (c === '\\' && inString) { escape = true; continue; }
    if (c === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (c === '{') { if (depth === 0) start = i; depth++; }
    else if (c === '}') { depth--; if (depth === 0 && start >= 0) return s.slice(start, i + 1); }
  }
  return null;
}

function parseJsonLoose(raw) {
  let s = raw.trim();
  const fence = s.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (fence) s = fence[1].trim();
  try { return JSON.parse(s); } catch (_) {}
  const balanced = extractBalancedJson(s);
  if (balanced) { try { return JSON.parse(balanced); } catch (_) {} }
  return null;
}

// ============ Prompt ============
function buildPrompt(userMsg, recentTitles, currentFb) {
  return `你是黄石市创新发展中心科技招商科科员的反馈解析助手。

你的任务是把用户的自然语言反馈解析成结构化数据，用于更新 state.feedback。

下方是用户原话 + 最近 3 天日报的标题列表（用来消歧"那篇""这篇"指哪篇）+ 当前已有的 feedback 状态。

请输出严格 JSON（不要包 markdown 代码块）：
{
  "intents": [
    {
      "polarity": "liked" 或 "disliked" 或 "neutral",
      "title": "关联到的标题（如果用户没指明具体文章，留空字符串）",
      "keywords": ["具体业务术语 1", "具体业务术语 2"],
      "patterns": ["模式描述 1"],
      "mp_id": "如果能识别到公众号，留 mp_id（MP_WXS_<biz>）否则空字符串",
      "reason": "这条反馈的语义解释（20 字内）"
    }
  ],
  "summary": "对用户的 1 句话中文回应"
}

重要规则：
- polarity 必须从 "liked" / "disliked" / "neutral" 三选一
- keywords 必须具体到业务术语（"未来产业""瞪羚企业""人工智能+""首台套""核爆点""词元"），不要提取通用词（"会议""工作""推进""相关""大家"）
- 如果用户说"这类都不要"——给 keywords 提炼出可命中的具体词，给 patterns 描述模式（如"通篇无具体数据"）
- 如果用户说"X 公众号都别看了"——把 mp_id 填上，keywords 给空
- 如果用户没表达明显偏好（中性问题），intents 至少一条 polarity="neutral"，summary 回答问题
- summary 简洁（20 字内）

用户原话：
${userMsg}

最近日报标题（用于消歧）：
${recentTitles.length ? recentTitles.map((t, i) => `  ${i + 1}. ${t}`).join('\n') : '  (无)'}

当前 state.feedback（不要重复添加已有项）：
${JSON.stringify(currentFb, null, 2)}
`;
}

// ============ merge ============
function mergeListUnique(target, additions) {
  if (!Array.isArray(target)) target = [];
  if (!Array.isArray(additions)) return target;
  for (const a of additions) {
    if (typeof a === 'string' && a.trim() && !target.includes(a)) {
      target.push(a);
    }
  }
  return target;
}

function mergeFeedback(state, parsed) {
  if (!parsed || !Array.isArray(parsed.intents)) return { added: 0, skipped: 0 };

  const fb = state.feedback;
  let added = 0, skipped = 0;
  // examples 上限 30 条
  const MAX_EXAMPLES = 30;

  for (const intent of parsed.intents) {
    if (intent.polarity !== 'liked' && intent.polarity !== 'disliked') {
      skipped++;
      continue;
    }
    const target = fb[intent.polarity];
    const beforeMp = target.mp_ids.length;
    const beforeKw = target.keywords.length;
    const beforePt = target.patterns.length;
    const beforeEx = target.examples.length;

    mergeListUnique(target.mp_ids, intent.mp_id ? [intent.mp_id] : []);
    mergeListUnique(target.keywords, intent.keywords || []);
    mergeListUnique(target.patterns, intent.patterns || []);

    // examples：每个 intent 最多加 1 条（用整段 reason 作为 reference）
    if (intent.title && intent.title.trim()) {
      const ex = {
        title: intent.title,
        mp_id: intent.mp_id || '',
        reason: intent.reason || '',
      };
      // 去重（按 title）
      const exists = target.examples.find((e) => e.title === ex.title);
      if (!exists && target.examples.length < MAX_EXAMPLES) {
        target.examples.push(ex);
      }
    }

    const delta =
      target.mp_ids.length - beforeMp +
      target.keywords.length - beforeKw +
      target.patterns.length - beforePt +
      target.examples.length - beforeEx;
    if (delta > 0) added += delta;
    else skipped++;
  }
  fb.lastUpdated = new Date().toISOString();
  return { added, skipped };
}

// ============ stdin / argv 输入 ============
async function readUserInput() {
  // 优先 argv[2]
  if (process.argv.length >= 3) {
    return process.argv.slice(2).join(' ').trim();
  }
  // 否则从 stdin
  return new Promise((resolve) => {
    let buf = '';
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
    rl.on('line', (line) => { buf += line + '\n'; });
    rl.on('close', () => resolve(buf.trim()));
    setTimeout(() => rl.close(), 500); // 没输入就超时退出
  });
}

// ============ main ============
async function main() {
  loadDotEnv();
  const userMsg = await readUserInput();
  if (!userMsg) {
    log('用法: node theo-feedback.js "<用户原话>"');
    log('      echo "<用户原话>" | node theo-feedback.js');
    process.exit(1);
  }

  log(`解析反馈: ${userMsg.slice(0, 80)}${userMsg.length > 80 ? '…' : ''}`);
  const state = loadState();
  const recentTitles = recentDigestTitles(3);
  log(`参考最近 ${recentTitles.length} 个标题做消歧`);

  let raw;
  try {
    raw = await callLLM(buildPrompt(userMsg, recentTitles, state.feedback));
  } catch (e) {
    logErr('LLM 调用失败:', e.message);
    process.exit(1);
  }

  const parsed = parseJsonLoose(raw);
  if (!parsed) {
    logErr('LLM 返回无法解析为 JSON:');
    logErr(raw.slice(0, 500));
    logErr('已放弃，不修改 state');
    process.exit(1);
  }

  // 摘要输出
  log('LLM 解析结果:');
  if (Array.isArray(parsed.intents)) {
    for (const it of parsed.intents) {
      log(`  ${it.polarity} | ${(it.title || '').slice(0, 40)} | keywords=${(it.keywords || []).join('/')} | mp_id=${it.mp_id || ''}`);
    }
  }
  if (parsed.summary) log(`summary: ${parsed.summary}`);

  const { added, skipped } = mergeFeedback(state, parsed);
  state.lastRunAt = new Date().toISOString();
  state.lastError = null;
  saveState(state);

  log(`state.feedback 已更新: +${added} 项, ${skipped} 项跳过/无变化`);
  log(`liked: ${state.feedback.liked.keywords.length} keywords / ${state.feedback.liked.examples.length} examples`);
  log(`disliked: ${state.feedback.disliked.keywords.length} keywords / ${state.feedback.disliked.examples.length} examples`);
}

if (require.main === module) {
  main().catch((e) => {
    logErr('FATAL:', e);
    process.exit(1);
  });
}
