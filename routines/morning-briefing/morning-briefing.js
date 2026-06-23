#!/usr/bin/env node
/**
 * morning-briefing.js
 * 每天 08:00 生成昨日 daily 总结 + 长期记忆分析 → 飞书早报。
 *
 * 触发：
 *   - node-cron: 每天本地 08:00:00
 *   - 启动时 catchUp(): 开机自动补齐 [lastSentDate+1, 昨天] 区间
 *
 * 设计：
 *   - 零新 npm 依赖（用 Node 18+ 内置 fetch + routines/node_modules/node-cron）
 *   - .state.json 跟踪状态，幂等
 *   - LLM / 飞书推送失败不抛崩 — 记 err log + 标 lastError，下次启动 catch-up 重试
 *   - 飞书推送失败时本地备份 failures/{date}.md
 *   - --dry-run / --test-now / --force-yesterday 用于调试
 */

const cron = require('node-cron');
const fs = require('fs');
const path = require('path');

const ME_OS_ROOT = path.resolve(__dirname, '..', '..');
const DAILY_DIR = path.join(ME_OS_ROOT, 'memory', 'daily');
const LONG_TERM = path.join(ME_OS_ROOT, 'memory', 'LONG-TERM.md');
const STATE_FILE = path.join(__dirname, '.state.json');
const ENV_FILE = path.join(ME_OS_ROOT, '.env');
const OUT_DIR = path.join(__dirname, 'out');
const FAILURES_DIR = path.join(__dirname, 'failures');
const CLIPPINGS_SUMMARY_DIR = path.join(ME_OS_ROOT, 'memory', 'clippings-summary');

const CRON_EXPR = '0 0 8 * * *';
const LLM_TIMEOUT_MS = 90_000;
const FEISHU_TIMEOUT_MS = 30_000;
const MIN_DAILY_BYTES = 200;
const MIN_LONG_TERM_BYTES = 500;
const DEFAULT_MODEL = 'MiniMax-M3-highspeed';
const METABOT_URL = 'http://localhost:9100/api/talk';
const METABOT_API_SECRET =
  process.env.METABOT_API_SECRET ||
  'ad1b652e10594a42476b8c8f36abfb439630e86527507f9c8046b8d81494b872';
const FEISHU_BOT_NAME = '飞书机器人';
const FEISHU_CHAT_ID =
  process.env.FEISHU_CHAT_ID || 'oc_453c7c60fa538be3239a6daaed6cd154';

function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}
function logErr(...args) {
  console.error(`[${new Date().toISOString()}]`, ...args);
}

// ============ .env 解析（手写，零依赖） ============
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

// ============ 状态管理 ============
function loadState() {
  if (!fs.existsSync(STATE_FILE)) {
    return { lastSentDate: null, history: [], lastRunAt: null, lastError: null };
  }
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
  } catch (e) {
    logErr('.state.json 解析失败，重置:', e.message);
    return { lastSentDate: null, history: [], lastRunAt: null, lastError: null };
  }
}
function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf-8');
}

function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function getYesterdayLocal() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toDateStr(d);
}

// ============ LLM 调用 ============
async function callLLM(prompt) {
  const baseUrl = process.env.ANTHROPIC_BASE_URL_2;
  const apiKey = process.env.MINIMAX_API_KEY_49;
  if (!baseUrl) throw new Error('ANTHROPIC_BASE_URL_2 未配置（检查 .env）');
  if (!apiKey) throw new Error('MINIMAX_API_KEY_49 未配置（检查 .env）');

  const url = `${baseUrl.replace(/\/+$/, '')}/v1/messages`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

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
        max_tokens: 4000,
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

// ============ LONG-TERM 过滤：移除 superseded 主题段 ============
function filterActiveLongTerm(raw) {
  // 在 H1 + banner 之后，主题知识库段中，移除 status=superseded 的主题段
  // 兼容两种格式：(vN · superseded · date) 和 (superseded · date)
  let out = raw;
  const blockRe = /<a id="([\w-]+)"><\/a>\s*####\s+[\w-]+\s+\((?:v\d+\s*·\s*)?superseded\s*·\s*[\d-]+\)[\s\S]*?(?=(?:<a id="|<hr|## 冻结段|$))/g;
  out = out.replace(blockRe, '');
  // 清理可能的连续空行
  out = out.replace(/\n{3,}/g, '\n\n');
  return out;
}

// ============ Session 解析（确定性数据，JS 算好塞进 prompt） ============
function parseSessionsFromDaily(dailyContent) {
  // 匹配 session 行: "Session <8位hex> @ <HH:MM> — <cwd> · 共 <N> 轮"
  const sessionHeadRe = /Session\s+([\da-f]{8})\s+@\s+(\d{2}:\d{2})\s+—\s+.+?\s+·\s+共\s+(\d+)\s+轮/g;
  // 匹配 AUTO_SECTION 段，提取完整 uuid 和 narrative
  const sectionRe = /<!--\s*AUTO_SECTION_BEGIN_([\da-f-]+)\s*-->([\s\S]*?)<!--\s*AUTO_SECTION_END_\1\s*-->/g;

  const narratives = new Map();
  for (const m of dailyContent.matchAll(sectionRe)) {
    const uuid = m[1];
    const shortId = uuid.slice(0, 8);
    narratives.set(shortId, m[2].trim());
  }

  const sessions = [];
  let droppedEmpty = 0;
  for (const m of dailyContent.matchAll(sessionHeadRe)) {
    const rounds = parseInt(m[3], 10);
    if (rounds === 0) {
      droppedEmpty += 1;
      continue;
    }
    sessions.push({
      id: m[1],
      time: m[2],
      rounds,
      narrative: narratives.get(m[1]) || '',
    });
  }
  return { sessions, droppedEmpty };
}

function buildMetricBar(sessions, droppedEmpty = 0) {
  if (!sessions || sessions.length === 0) return '0 sessions · 0 轮 · 无活动';
  const totalRounds = sessions.reduce((s, x) => s + x.rounds, 0);
  const first = sessions[0].time;
  const last = sessions[sessions.length - 1].time;
  const base = `${sessions.length} sessions · ${totalRounds} 轮对话 · 时段 ${first}–${last}`;
  return droppedEmpty > 0 ? `${base}（过滤 ${droppedEmpty} 个空 session）` : base;
}

// ============ Prompt 构建 ============
function buildPrompt(dateStr, dailyContent, longTermContent, sessions, clippingsSummary) {
  const safeSessions = sessions || [];
  const sessionList = safeSessions.length
    ? safeSessions.map((s) => `- Session ${s.id} (${s.time}, ${s.rounds} 轮)`).join('\n')
    : '- (无 session)';

  const narratives = safeSessions.length
    ? safeSessions
        .map(
          (s) =>
            `### Session ${s.id} (${s.time}, ${s.rounds} 轮)\n${s.narrative || '(无叙述)'}`
        )
        .join('\n\n')
    : '(无 session 叙述)';

  const longTermSnippet = longTermContent ? longTermContent.slice(0, 2000) : '(空)';
  const clippingsBlock = clippingsSummary && clippingsSummary.trim() ? clippingsSummary.trim() : '(昨日无 Clippings 新增)';

  return `你是 Clawdia（张业灿的个人 AI 助理），性格直接、简洁、不废话。
你的任务是基于下方 session 列表和叙述，为 ${dateStr} 的早报生成每个 session 的 1 句中文摘要。

生成结构（严格遵守）：

**☀️ 早报 · ${dateStr}**

**📋 昨日总结**
{METRIC_BAR}

- <HH:MM> [主题标签] Session <短 id>（<N> 轮）：<25-35 字中文摘要>
  （每个 session 一条 bullet，保留上方 session 列表里给定的 id / time / 轮数）
  （主题标签：4-8 字中文，如"图片归档"/"闲鱼润色"/"bug 修复"/"skill 改稿"，从 narrative 提炼）
  （摘要 25-35 字，必须包含"做了什么 + 产出/结果"两个要素）

**📚 昨日 Clippings**
- {filename}: {summary}
  （仅当输入 5 非空时输出；每条 bullet 直接照抄输入 5 里 "filename: summary" 一行；行数 ≤ 输入 5 条数；没有就整段不输出）

硬规则：
- 总字数 ≤ 800 字
- sessions 数和总轮数**不要重新数**，使用下方"输入 1"里提供的数字
- 用 emoji 标题，正文不用 emoji
- 不要前言、不要"以下是..."、不要复述具体 Q&A 内容
- 不要包在 \`\`\`markdown 代码块里，直接输出纯 markdown
- 一定要在 📋 昨日总结 标题下一行原样保留 \`{METRIC_BAR}\` 占位符，JS 会替换
- 📚 昨日 Clippings 标题只在输入 5 非空时才输出；不要改写、不要编号、不要"今日无新增"

---

# 输入 1：昨日 session 列表（JS 已统计，照抄即可）

${sessionList}

# 输入 2：每个 session 的原始叙述（来自 memory/daily/${dateStr}.md）

${narratives}

# 输入 3：memory/daily/${dateStr}.md 全文

\`\`\`
${dailyContent || '(无 daily 文件)'}
\`\`\`

# 输入 4：memory/LONG-TERM.md 摘要（仅作上下文，不直接引用）
\`\`\`
${longTermSnippet}
\`\`\`

# 输入 5：昨日 Clippings 摘要（来自 memory/clippings-summary/${dateStr}.md，Stop hook 自动生成）

\`\`\`
${clippingsBlock}
\`\`\`
`;
}

// ============ 飞书推送 ============
async function postToMetaBot(prompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FEISHU_TIMEOUT_MS);
  try {
    const resp = await fetch(METABOT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${METABOT_API_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        botName: FEISHU_BOT_NAME,
        chatId: FEISHU_CHAT_ID,
        prompt,
        sendCards: false,
      }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`MetaBot HTTP ${resp.status}: ${body.slice(0, 300)}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

async function sendToFeishu(text, { isResend = false } = {}) {
  const prefix = isResend ? '【补发】' : '';
  const instruction = isResend
    ? '请把以下早报原样发送给用户（开头已有"【补发】"标记，不要修改、不要总结、不要解释）：'
    : '请把以下早报原样发送给用户（不要修改、不要总结、不要解释）：';
  const prompt = `${instruction}\n\n${prefix}${text}`;

  // 1 次重试 — 应对 Node-Windows localhost fetch 偶发 abort
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await postToMetaBot(prompt);
      if (attempt > 1) log(`飞书推送第 ${attempt} 次重试成功`);
      return;
    } catch (e) {
      lastErr = e;
      logErr(`飞书推送第 ${attempt} 次失败: ${e.message}`);
      if (attempt < 2) await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw lastErr;
}

// ============ 失败备份 ============
function writeFailureBackup(dateStr, brief) {
  fs.mkdirSync(FAILURES_DIR, { recursive: true });
  const file = path.join(FAILURES_DIR, `${dateStr}.md`);
  fs.writeFileSync(file, brief, 'utf-8');
  return file;
}
function writeDryRunOutput(brief) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, 'last-dry-run.md');
  fs.writeFileSync(file, brief, 'utf-8');
  return file;
}

// ============ 单日早报 ============
async function briefingForDate(dateStr, { dryRun = false, isResend = false } = {}) {
  const state = loadState();
  if (!dryRun && state.history.includes(dateStr)) {
    log(`[${dateStr}] 已在 history 中，跳过`);
    return 'skipped';
  }

  const dailyFile = path.join(DAILY_DIR, `${dateStr}.md`);
  let dailyContent = '';
  if (fs.existsSync(dailyFile)) {
    dailyContent = fs.readFileSync(dailyFile, 'utf-8');
  }

  const { sessions, droppedEmpty } = dailyContent ? parseSessionsFromDaily(dailyContent) : { sessions: [], droppedEmpty: 0 };
  log(`[${dateStr}] 解析到 ${sessions.length} sessions（${buildMetricBar(sessions, droppedEmpty)}）`);

  let longTermContent = '';
  if (fs.existsSync(LONG_TERM)) {
    const raw = fs.readFileSync(LONG_TERM, 'utf-8');
    longTermContent = filterActiveLongTerm(raw);
  }

  let clippingsSummary = '';
  const clippingsSummaryFile = path.join(CLIPPINGS_SUMMARY_DIR, `${dateStr}.md`);
  if (fs.existsSync(clippingsSummaryFile)) {
    clippingsSummary = fs.readFileSync(clippingsSummaryFile, 'utf-8');
  }
  if (clippingsSummary) log(`[${dateStr}] 读到 Clippings 摘要 (${clippingsSummary.length}B)`);

  if (!dailyContent && longTermContent.length < MIN_LONG_TERM_BYTES) {
    log(`[${dateStr}] 无 daily 且 LONG-TERM 过短，跳过`);
    if (!dryRun) {
      state.history.push(dateStr);
      state.lastSentDate = dateStr;
      state.lastRunAt = new Date().toISOString();
      state.lastError = null;
      saveState(state);
    }
    return 'no-content';
  }

  if (
    dailyContent &&
    dailyContent.length < MIN_DAILY_BYTES &&
    longTermContent.length < MIN_LONG_TERM_BYTES
  ) {
    log(`[${dateStr}] daily 和 LONG-TERM 都太小，跳过`);
    if (!dryRun) {
      state.history.push(dateStr);
      state.lastSentDate = dateStr;
      state.lastRunAt = new Date().toISOString();
      state.lastError = null;
      saveState(state);
    }
    return 'too-small';
  }

  log(
    `[${dateStr}] 生成早报 (daily=${dailyContent.length}B, longTerm=${longTermContent.length}B, clippings=${clippingsSummary.length}B)...`
  );

  let brief;
  try {
    brief = await callLLM(buildPrompt(dateStr, dailyContent, longTermContent, sessions, clippingsSummary));
  } catch (e) {
    logErr(`[${dateStr}] LLM 调用失败: ${e.message}`);
    if (!dryRun) {
      state.lastError = `${dateStr}: LLM ${e.message}`;
      state.lastRunAt = new Date().toISOString();
      saveState(state);
    }
    return 'error-llm';
  }

  if (!brief || brief.trim().length < 20) {
    log(`[${dateStr}] LLM 返回过短`);
    if (!dryRun) {
      state.lastError = `${dateStr}: LLM returned empty/short`;
      state.lastRunAt = new Date().toISOString();
      saveState(state);
    }
    return 'empty';
  }

  // 替换 {METRIC_BAR} 占位符；若 LLM 没用占位符（fallback），则在 📋 昨日总结 标题后插入
  const metricBar = buildMetricBar(sessions, droppedEmpty);
  if (brief.includes('{METRIC_BAR}')) {
    brief = brief.replace('{METRIC_BAR}', metricBar);
  } else if (/\*\*📋 昨日总结\*\*/.test(brief)) {
    brief = brief.replace(
      /(\*\*📋 昨日总结\*\*\s*\n)/,
      `$1${metricBar}\n\n`
    );
  }

  if (dryRun) {
    const outFile = writeDryRunOutput(brief);
    log(`[${dateStr}] DRY-RUN 写入 ${outFile} (${brief.length} chars)`);
    console.log('--- BEGIN BRIEF ---');
    console.log(brief);
    console.log('--- END BRIEF ---');
    return 'dry-run';
  }

  try {
    await sendToFeishu(brief, { isResend });
    log(`[${dateStr}] 飞书推送完成 (${brief.length} chars)`);
  } catch (e) {
    logErr(`[${dateStr}] 飞书推送失败: ${e.message}`);
    const backupFile = writeFailureBackup(dateStr, brief);
    logErr(`[${dateStr}] 已备份到 ${backupFile}`);
    state.lastError = `${dateStr}: FEISHU ${e.message}`;
    state.lastRunAt = new Date().toISOString();
    saveState(state);
    return 'error-feishu';
  }

  state.history.push(dateStr);
  state.lastSentDate = dateStr;
  state.lastRunAt = new Date().toISOString();
  state.lastError = null;
  saveState(state);

  return 'ok';
}

// ============ Catch-up ============
async function catchUp() {
  const state = loadState();
  const yesterday = getYesterdayLocal();
  log(
    `Catch-up: lastSentDate=${state.lastSentDate || '(null)'} → 目标 ${yesterday}`
  );

  if (!state.lastSentDate) {
    await briefingForDate(yesterday);
    return;
  }

  let cursor = new Date(`${state.lastSentDate}T00:00:00`);
  cursor.setDate(cursor.getDate() + 1);
  const end = new Date(`${yesterday}T00:00:00`);

  let processed = 0;
  while (cursor <= end) {
    const dateStr = toDateStr(cursor);
    const result = await briefingForDate(dateStr);
    if (result === 'ok') processed++;
    cursor.setDate(cursor.getDate() + 1);
  }
  log(`Catch-up 完成，处理 ${processed} 天`);
}

// ============ 调度运行 ============
async function scheduledRun() {
  log('定时任务触发 (08:00)');
  const yesterday = getYesterdayLocal();
  await briefingForDate(yesterday);
}

// ============ 启动 ============
(async function main() {
  loadDotEnv();
  log('morning-briefing 启动');
  log(`模型: ${process.env.ANTHROPIC_MODEL || DEFAULT_MODEL}`);
  log(`端点: ${process.env.ANTHROPIC_BASE_URL_2 || '(未配置)'}`);
  log(`MetaBot: ${METABOT_URL}`);
  log(`Feishu bot: ${FEISHU_BOT_NAME} | chat: ${FEISHU_CHAT_ID}`);
  log(`daily 目录: ${DAILY_DIR}`);
  log(`LONG-TERM: ${LONG_TERM}`);

  if (process.argv.includes('--dry-run')) {
    log('=== DRY-RUN 模式：生成昨日早报到 out/last-dry-run.md，不推送飞书 ===');
    try {
      const y = getYesterdayLocal();
      await briefingForDate(y, { dryRun: true });
      log('DRY-RUN 完成');
      process.exit(0);
    } catch (e) {
      logErr('DRY-RUN 失败:', e);
      process.exit(1);
    }
  }

  if (process.argv.includes('--test-now')) {
    log('=== TEST-NOW 模式：立即生成昨日早报并推送飞书 ===');
    try {
      const y = getYesterdayLocal();
      const result = await briefingForDate(y);
      log(`TEST-NOW 完成: ${result}`);
      process.exit(result === 'ok' ? 0 : 1);
    } catch (e) {
      logErr('TEST-NOW 失败:', e);
      process.exit(1);
    }
  }

  if (process.argv.includes('--force-yesterday')) {
    const y = getYesterdayLocal();
    log(`=== FORCE 模式：强制重跑 ${y}（推送为【补发】） ===`);
    try {
      const state = loadState();
      state.history = state.history.filter((d) => d !== y);
      state.lastSentDate = null;
      saveState(state);
      const result = await briefingForDate(y, { isResend: true });
      log(`FORCE 完成: ${result}`);
      process.exit(result === 'ok' ? 0 : 1);
    } catch (e) {
      logErr('FORCE 失败:', e);
      process.exit(1);
    }
  }

  try {
    await catchUp();
  } catch (e) {
    logErr('启动时 catch-up 失败:', e);
  }

  cron.schedule(CRON_EXPR, () => {
    scheduledRun().catch((e) => logErr('定时任务失败:', e));
  });

  log(`已调度: 每天本地 08:00:00 触发 (cron: ${CRON_EXPR})`);
  log('按 Ctrl+C 停止；PM2 会自动拉起');
})();
