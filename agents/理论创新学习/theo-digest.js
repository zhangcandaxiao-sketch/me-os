#!/usr/bin/env node
/**
 * theo-digest.js — 理论创新学习 agent 的整理脚本
 *
 * 流程：
 *   1. execSync 触发 python theo-rss-fetcher.py（抓取原始 .md）
 *   2. 扫 Output/raw/ 下所有 .md（排除 state.processedFiles）
 *   3. 每篇送 LLM（注入 state.feedback），输出 {useful, reason, digest}
 *   4. 过滤 useful=false，汇总写 Output/digest/<date>.md（末尾加反馈区）
 *   5. 成功 → 把对应 raw .md 移到 Output/processed/，更新 state.processedFiles
 *
 * 阶段 1 不推送飞书。阶段 3 加 WebHook 推送。
 *
 * 用法：
 *   node theo-digest.js                  # 正常跑
 *   node theo-digest.js --dry-run        # 干跑，不写 Output/processed/，不更新 state
 *   node theo-digest.js --fetch-only     # 只跑 fetcher，不整理不写
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = __dirname;
const RAW_DIR = path.join(ROOT, 'Output', 'raw');
const PROCESSED_DIR = path.join(ROOT, 'Output', 'processed');
const DIGEST_DIR = path.join(ROOT, 'Output', 'digest');
const FAILURES_DIR = path.join(ROOT, 'Output', 'failures');
const LOGS_DIR = path.join(ROOT, 'logs');
const STATE_FILE = path.join(ROOT, '.state.json');
const ENV_FILE = path.join(ROOT, '..', '..', '.env'); // me-os/.env
const ME_OS_ROOT = path.resolve(ROOT, '..', '..');

const LLM_TIMEOUT_MS = 90_000;
const DEFAULT_MODEL = 'MiniMax-M3-highspeed';

function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}
function logErr(...args) {
  console.error(`[${new Date().toISOString()}]`, ...args);
}

// ============ .env 解析 ============
function loadDotEnv() {
  if (!fs.existsSync(ENV_FILE)) {
    logErr(`warn: .env 不存在: ${ENV_FILE}`);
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

// ============ 本地日期（北京时间，避开 toISOString 的 UTC 跨日问题）============
function localDateStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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

// ============ LLM ============
async function callLLM(prompt) {
  const baseUrl = process.env.ANTHROPIC_BASE_URL_2;
  const apiKey = process.env.MINIMAX_API_KEY_49;
  if (!baseUrl) throw new Error('ANTHROPIC_BASE_URL_2 未配置（检查 .env）');
  if (!apiKey) throw new Error('MINIMAX_API_KEY_49 未配置（检查 .env）');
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
        max_tokens: 4000,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: ctrl.signal,
    });
    if (!resp.ok) throw new Error(`LLM HTTP ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
    const data = await resp.json();
    const blocks = data?.content;
    if (!Array.isArray(blocks) || blocks.length === 0) {
      throw new Error(`LLM 返回空 content: ${JSON.stringify(data).slice(0, 300)}`);
    }
    const text = blocks
      .filter((b) => b && b.type === 'text' && b.text)
      .map((b) => b.text)
      .join('\n');
    if (!text) throw new Error(`LLM 无 text 块: ${JSON.stringify(data).slice(0, 300)}`);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

// ============ Prompt ============
function buildPrompt(article, feedback) {
  const fbLikedKws = (feedback?.liked?.keywords || []).join(' / ');
  const fbDislikedKws = (feedback?.disliked?.keywords || []).join(' / ');
  const fbLikedEx = (feedback?.liked?.examples || [])
    .map((e) => `  - ${e.title || ''} (${e.mp_id || ''}) → ${e.reason || ''}`)
    .join('\n');
  const fbDislikedEx = (feedback?.disliked?.examples || [])
    .map((e) => `  - ${e.title || ''} (${e.mp_id || ''}) → ${e.reason || ''}`)
    .join('\n');

  const feedbackBlock = `## 用户历史反馈（决定 useful 的重要参考）
${
  fbLikedKws || fbLikedEx
    ? `👍 喜欢：${fbLikedKws}\n${fbLikedEx}`
    : '👍 喜欢：（暂无）'
}
${
  fbDislikedKws || fbDislikedEx
    ? `👎 不喜欢：${fbDislikedKws}\n${fbDislikedEx}`
    : '👎 不喜欢：（暂无）'
}
`;

  return `你是黄石市创新发展中心科技招商科科员的助手。
用户职责：写材料、对齐上级单位（国家、湖北省、武汉市）。
工作领域：科技创新（政策、表述、产业、数据、试点、改革、未来产业等）。

${feedbackBlock}

下方是某篇微信公众号文章的标题、来源、发布时间、链接、纯文本内容。

请输出严格 JSON（不要包 markdown 代码块）：
{
  "key_quotes": [
    "原文段落 1（从正文逐字复制，保留原标点，50-200 字）",
    "原文段落 2（50-200 字）",
    "原文段落 3（可选，50-200 字）"
  ],
  "theme_hint": "这篇文章最相关的主题（10 字内，如：成果转化/硬科技国产化/AI 算力/政策播报）",
  "skip_reason": "如果文章与科技创新完全无关（领导慰问/社会新闻/消费八卦/文体活动/纯天气/出行提醒），填 non-tech；否则空字符串"
}

抽取标准：包含最新政策表述（提出/强调/指出/明确）+ 关键数据（资金/增长率/试点数量）+ 机制/模式名称（《先投后股》《核爆点》《拨转股》）。

注意：
- key_quotes 必须是原文一字不差的复制（保留原标点、不能改字），不要添加或删减
- 不要在 key_quotes 字段内使用英文双引号 "（改用《》或破折号 —），否则 JSON 不合法

判断 useful 的标准：
- 黄石本地科技创新领域最新动态、数据、表述 → useful
- 国家/湖北省/武汉市对科技创新的最新理论、政策表述 → useful
- 跨省份科技创新可借鉴案例 → useful
- 领导调研简讯、出席活动、人事任免等无新表述 → useful=false
- 与科技创新无关 → useful=false
- 通篇空话、无具体新信息 → useful=false
- 匹配 👎 不喜欢关键词或例子的 → useful=false（除非确实有突破性内容）

输入：
标题：${article.title}
来源：${article.account}
时间：${article.pubDate}
链接：${article.link}
mp_id：${article.mp_id}
正文：
${article.body}
`;
}

function parseLLMJson(raw) {
  // 容错解析：1) 整体 JSON.parse 2) balanced {..} 提取 3) 正则兜底
  let s = raw.trim();
  const fence = s.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (fence) s = fence[1].trim();

  // 1) 整体 parse
  try {
    return JSON.parse(s);
  } catch (_) {}

  // 2) balanced {..} 提取（处理嵌套 + 字符串内的 { })
  const balanced = extractBalancedJson(s);
  if (balanced) {
    try {
      return JSON.parse(balanced);
    } catch (_) {}
  }

  // 3) 正则兜底：提取 key_quotes 数组（v2 主字段）
  const quotesRaw = extractField(s, 'key_quotes');
  const themeHint = extractField(s, 'theme_hint');
  const skipReason = extractField(s, 'skip_reason');
  if (!quotesRaw && !skipReason && !themeHint) return null;

  // 尝试解析 key_quotes 数组
  let keyQuotes = [];
  if (quotesRaw) {
    // 优先尝试 [..] 形式
    const arrMatch = quotesRaw.match(/^\[(.*)\]$/s);
    if (arrMatch) {
      const inner = arrMatch[1];
      keyQuotes = [...inner.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) =>
        m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\').replace(/\\n/g, '\n')
      );
    } else {
      // 单字符串（旧 fallback 模式）
      keyQuotes = [quotesRaw];
    }
  }
  return { key_quotes: keyQuotes, theme_hint: themeHint, skip_reason: skipReason };
}

function extractBalancedJson(s) {
  let start = -1;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (escape) { escape = false; continue; }
    if (c === '\\' && inString) { escape = true; continue; }
    if (c === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (c === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0 && start >= 0) {
        return s.slice(start, i + 1);
      }
    }
  }
  return null;
}

function extractField(s, key) {
  // 匹配 "key": "..." 允许转义字符；带最大长度截断防爆
  const re = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\[\\s\\S])*)"`, 'm');
  const m = s.match(re);
  if (!m) return '';
  return m[1]
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .replace(/\\n/g, '\n')
    .slice(0, 2000);
}

// ============ 飞书捷径推送 ============
function buildFeishuPayload({ dateStr, useful, selectedRefs, selectionReason }) {
  // 按精选顺序组装 articles 数组（每个元素严格按用户字段顺序）
  const articles = [];
  const refs = (selectedRefs && selectedRefs.length > 0)
    ? selectedRefs
    : useful.map((_, i) => i + 1);
  for (const idx of refs) {
    const r = useful[idx - 1];
    if (!r) continue;
    const a = r.article;
    const quotes = r.key_quotes || [];
    // summary：第一段引用的前 80 字
    const summary = quotes[0] ? quotes[0].slice(0, 80).replace(/\n/g, ' ') : '';
    // content：所有引用段落，编号拼接
    const content = quotes.length > 0
      ? quotes.map((q, i) => `【片段 ${i + 1}】\n${q}`).join('\n\n')
      : '(无片段)';
    articles.push({
      id: a.account || '',
      title: a.title || '',
      summary,
      content,
      url: a.link || '',
      date: formatDateCN(a.pubDate) || dateStr,
    });
  }
  // 硬上限 3 篇：防止上游 selectedRefs 异常时 payload 超长被飞书截断
  if (articles.length > 3) {
    log(`warn: buildFeishuPayload articles=${articles.length} > 3，硬截断到 3 篇`);
    articles.length = 3;
  }
  return { articles, selectionReason };
}

async function sendToFeishuFlow(payload) {
  const url = process.env.THEO_FEISHU_FLOW_URL;
  if (!url) {
    logErr('warn: THEO_FEISHU_FLOW_URL 未配置，跳过推送');
    return { ok: false, reason: 'no-url' };
  }
  if (!payload.articles || payload.articles.length === 0) {
    log('(no articles to push, 跳过)');
    return { ok: false, reason: 'empty' };
  }
  // 飞书捷径期望每篇独立 webhook 触发：循环 POST，每个 article 作为完整 payload 单独发送
  // 这样飞书侧会生成 N 条独立消息，而不是把整个数组当成一条消息截断显示
  log(`push → ${url} (${payload.articles.length} 篇独立 POST)`);
  const results = [];
  for (let i = 0; i < payload.articles.length; i++) {
    const article = payload.articles[i];
    const singleBody = JSON.stringify({
      articles: [article],
      selectionReason: payload.selectionReason,
    });
    const tag = `[${i + 1}/${payload.articles.length}]`;
    log(`  ${tag} title=${(article.title || '').slice(0, 40)}`);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30_000);
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: singleBody,
        signal: ctrl.signal,
      });
      const text = await resp.text();
      if (!resp.ok) {
        logErr(`  ${tag} HTTP ${resp.status}: ${text.slice(0, 300)}`);
        results.push({ ok: false, status: resp.status, body: text.slice(0, 300) });
      } else {
        log(`  ${tag} OK: HTTP ${resp.status}`);
        results.push({ ok: true, status: resp.status });
      }
    } catch (e) {
      logErr(`  ${tag} fail: ${e.message}`);
      results.push({ ok: false, reason: 'exception', error: e.message });
    } finally {
      clearTimeout(timer);
    }
  }
  const okCount = results.filter((r) => r.ok).length;
  return {
    ok: okCount === results.length,
    pushed: okCount,
    total: results.length,
    results,
  };
}

// 心跳推送：复用 THEO_FEISHU_FLOW_URL，走正常日报 articles 流程
// 不加任何外层标记，飞书侧无需新加分支。心跳作为一条特殊的"文章"出现在日报流里：
//   - id = 'theo-heartbeat'（便于未来飞书侧识别走不同模板）
//   - title 前缀 ⚠️ 让用户在消息列表里一眼分辨
//   - content 第一段即核心告警，正文带操作建议
async function sendHeartbeat({ title, content }) {
  const today = localDateStr();
  const nowISO = new Date().toISOString();
  const payload = buildFeishuPayload({
    dateStr: today,
    useful: [{
      article: {
        account: '心跳预警',
        title: `⚠️ ${title}`,
        link: '',
        pubDate: nowISO,
      },
      key_quotes: [content],
    }],
    selectedRefs: [1],
    selectionReason: '系统心跳：RSS 异常',
  });
  log(`心跳推送 → ${process.env.THEO_FEISHU_FLOW_URL || '(no-url)'}`);
  return await sendToFeishuFlow(payload);
}


function buildSelectionPrompt(useful) {
  const items = useful.map((r, i) => ({
    idx: i + 1,
    title: r.article.title,
    account: r.article.account,
    pubDate: formatDateCN(r.article.pubDate),
    theme_hint: r.theme_hint || '',
    key_quotes: r.key_quotes || [],
  }));

  const itemsBlock = items
    .map((i) => {
      const quotes = (i.key_quotes || []).map((q, n) => `  [${n + 1}] ${q}`).join('\n');
      return `[${i.idx}] ${i.title}（${i.account} · ${i.pubDate}）theme_hint=${i.theme_hint}\n${quotes}`;
    })
    .join('\n\n');

  return `你是黄石市创新发展中心科技招商科科员的助手。

用户每天需要从过去一天 N 篇文章里挑选"对科技创新理论学习最有价值"的若干篇（**宁精勿滥**——从保护用户注意力的角度出发，降低阅读负担）。

数量规则：
- 默认 3 篇（基准，硬上限 3）
- 最多 3 篇（用户偏好宁精勿滥，不要超 3）
- 如果今天只有 1-2 篇真正有价值的，宁可只选 1-2 篇，也不要凑数

筛选标准（按重要性排序）：
1. **最新政策表述、最新数据点、最新提法**（用户写材料最需要的"与时俱进"）
2. **国家/湖北省/武汉市对科技创新的最新理论/政策表述**（用户需要对齐上级单位）
3. **黄石本地可对标的具体做法**（其他地区机制/数据/案例）
4. **跨文章的趋势信号**（多个文章都提到的共同方向）
5. **重要领导讲话、专项方案、试点改革**

不选：
- 与科技创新无关的内容
- 通篇空话、无新信息的文章
- 已经被其他精选文章覆盖的（不要重复主题）
- 流量体、纯通知、领导调研简讯无新表述

请输出严格 JSON（不要包 markdown 代码块）：
{
  "selected": [1, 3, 5],
  "reason": "简短说明为什么选这几篇（30 字内）"
}

注意：所有字段内不要使用英文双引号 "（改用《》或破折号 —），否则 JSON 不合法。

输入（${useful.length} 篇文章）：
${itemsBlock}
`;
}

// ============ Digest 渲染 ============
function renderDigest({ dateStr, useful, selectedRefs, selectionReason, todoCount, failures, filterStats }) {
  let out = `# 理论日报 · ${dateStr}\n\n`;
  let statsLine = `拉取 ${todoCount} 篇，预筛后 ${useful.length} 篇`;
  if (filterStats) {
    statsLine += `（白名单 ${filterStats.whitelist} + 灰名单 ${filterStats.gray}）`;
  }
  statsLine += `，失败 ${failures.length} 篇。\n\n`;
  out += statsLine;

  if (useful.length === 0) {
    out += `（今日无 useful 文章）\n\n`;
  } else if (selectedRefs && selectedRefs.length > 0) {
    // 每日精选：按 LLM 选出的顺序陈列
    out += `## 每日精选（${selectedRefs.length} 篇）\n\n`;
    if (selectionReason) {
      out += `> 选取理由：${selectionReason}\n\n`;
    }
    for (let n = 0; n < selectedRefs.length; n++) {
      const idx = selectedRefs[n];
      const r = useful[idx - 1];
      if (!r) continue;
      const date = formatDateCN(r.article.pubDate);
      out += `### ${n + 1}. ${r.article.account} · ${date} ·《${r.article.title}》\n\n`;
      for (const quote of r.key_quotes || []) {
        out += `> ${quote.replace(/\n/g, '\n> ')}\n\n`;
      }
      out += `[原文](${r.article.link})\n\n`;
    }
  } else {
    // fallback：精选失败时按全部 useful 顺序陈列
    out += `## 今日 useful 文章（${useful.length} 篇）\n\n`;
    for (let n = 0; n < useful.length; n++) {
      const r = useful[n];
      const date = formatDateCN(r.article.pubDate);
      out += `### ${n + 1}. ${r.article.account} · ${date} ·《${r.article.title}》\n\n`;
      for (const quote of r.key_quotes || []) {
        out += `> ${quote.replace(/\n/g, '\n> ')}\n\n`;
      }
      out += `[原文](${r.article.link})\n\n`;
    }
  }

  out += `---\n\n## 反馈\n\n`;
  out += `本日报由 agent 自动生成。如需反馈：\n`;
  out += `- 👍 有用：直接说"这篇有用" / "X 记下来"\n`;
  out += `- 👎 不要：直接说"这篇不要" / "类似 X 的别再提"\n`;
  out += `agent 会调 theo-feedback.js 更新 state.feedback，影响后续过滤。\n`;
  if (failures.length > 0) {
    out += `\n## ⚠️ 处理失败\n\n`;
    for (const f of failures) {
      out += `- ${f.relPath}（${f.reason}）\n`;
    }
  }
  return out;
}

// ============ 时间格式化 ============
function formatDateCN(rfc822) {
  // RFC 822 ("Mon, 15 Jun 2026 22:06:31 +0800") / ISO / "YYYY-MM-DD HH:MM:SS" → "2026.06.15"
  if (!rfc822) return '';
  const d = new Date(rfc822);
  if (!isNaN(d.getTime())) {
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }
  // fallback：直接抓前 10 位的 YYYY-MM-DD
  const m = String(rfc822).match(/(\d{4})[-/](\d{2})[-/](\d{2})/);
  if (m) return `${m[1]}.${m[2]}.${m[3]}`;
  return String(rfc822);
}

// ============ Article 解析 ============
function parseArticleMd(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const out = { title: '', account: '', mp_id: '', pubDate: '', link: '', body: '' };
  const lines = content.split(/\r?\n/);
  let inBody = false;
  const bodyLines = [];
  for (const ln of lines) {
    if (inBody) {
      bodyLines.push(ln);
      continue;
    }
    if (ln.startsWith('---')) {
      inBody = true;
      continue;
    }
    const m = ln.match(/^([^:]+):\s*(.*)$/);
    if (m) {
      const key = m[1].trim();
      const val = m[2];
      if (key === '标题') out.title = val;
      else if (key === '公众号') out.account = val;
      else if (key === 'mp_id') out.mp_id = val;
      else if (key === '发布时间') out.pubDate = val;
      else if (key === '原文链接') out.link = val;
    }
  }
  out.body = bodyLines.join('\n').trim();
  return out;
}

function walkRawDir(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const date of fs.readdirSync(dir)) {
    const datePath = path.join(dir, date);
    if (!fs.statSync(datePath).isDirectory()) continue;
    for (const f of fs.readdirSync(datePath)) {
      if (!f.endsWith('.md')) continue;
      results.push({
        absPath: path.join(datePath, f),
        relPath: path.join(date, f),
      });
    }
  }
  return results;
}

// ============ 主流程 ============
async function runFetcher() {
  const cmd = process.platform === 'win32' ? 'python' : 'python3';
  log(`触发 fetcher: ${cmd} theo-rss-fetcher.py`);
  try {
    const out = execSync(`${cmd} "${path.join(ROOT, 'theo-rss-fetcher.py')}"`, {
      cwd: ROOT,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });
    process.stdout.write(out);
  } catch (e) {
    logErr('fetcher 失败:', e.message);
    if (e.stdout) process.stdout.write(e.stdout);
    if (e.stderr) process.stderr.write(e.stderr);
    throw e;
  }
}

async function processOne(absPath, relPath, state) {
  const article = parseArticleMd(absPath);
  if (!article.title) {
    logErr(`  skip: 解析不出标题: ${relPath}`);
    return { ok: false, reason: 'parse-fail' };
  }
  let raw;
  try {
    raw = await callLLM(buildPrompt(article, state.feedback));
  } catch (e) {
    logErr(`  LLM fail (${article.title.slice(0, 30)}): ${e.message}`);
    return { ok: false, reason: 'llm', error: e.message };
  }
  let parsed = parseLLMJson(raw);
  if (!parsed) {
    logErr(`  LLM JSON parse fail: ${raw.slice(0, 200)}`);
    return { ok: false, reason: 'json', raw };
  }
  const skipReason = (parsed.skip_reason || '').trim();
  const keyQuotes = Array.isArray(parsed.key_quotes) ? parsed.key_quotes : [];
  return {
    ok: true,
    useful: skipReason !== 'non-tech' && keyQuotes.length > 0,
    skip_reason: skipReason,
    theme_hint: parsed.theme_hint || '',
    key_quotes: keyQuotes,
    relPath,
    article,
  };
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const fetchOnly = process.argv.includes('--fetch-only');
  const pushOnly = process.argv.includes('--push-only');

  loadDotEnv();
  log(`start (dry_run=${dryRun}, fetch_only=${fetchOnly}, push_only=${pushOnly})`);
  log(`model: ${process.env.ANTHROPIC_MODEL || DEFAULT_MODEL}`);

  if (pushOnly) {
    await runPushOnly({ dryRun });
    return;
  }

  fs.mkdirSync(PROCESSED_DIR, { recursive: true });
  fs.mkdirSync(FAILURES_DIR, { recursive: true });
  fs.mkdirSync(DIGEST_DIR, { recursive: true });
  fs.mkdirSync(LOGS_DIR, { recursive: true });

  // 1) 抓取
  try {
    await runFetcher();
  } catch (e) {
    const s = loadState();
    s.lastError = `fetcher: ${e.message}`;
    saveState(s);
    process.exit(1);
  }
  if (fetchOnly) {
    log('fetch-only 模式，退出');
    return;
  }

  // 2) 整理
  const state = loadState();
  const processed = new Set(state.processedFiles || []);

  // 决定处理哪一天的 raw（runner 0:30 跑 = 只处理"昨天"的 raw）
  // 优先级：CLI --date YYYY-MM-DD > 默认 = 昨天（按本地时区）
  const dateArgIdx = process.argv.indexOf('--date');
  let targetDate;
  if (dateArgIdx > -1 && process.argv[dateArgIdx + 1]) {
    targetDate = process.argv[dateArgIdx + 1];
  } else {
    targetDate = localDateStr(new Date(Date.now() - 86400_000));
  }
  log(`处理日期目录: Output/raw/${targetDate}/`);

  const allRaw = walkRawDir(RAW_DIR);
  // relPath 在 Windows 上是 '2026-06-15\\xxx.md'，用 includes 而非 startsWith
  const todo = allRaw.filter((r) => !processed.has(r.relPath) && r.relPath.includes(targetDate));
  log(`raw 总数: ${allRaw.length}, 未处理 (${targetDate}): ${todo.length}`);

  if (todo.length === 0) {
    log('没有新文章需要整理');
    const lastRun = state.filterStats?.lastRun;
    const totals = lastRun?.totals;
    const byMp = lastRun?.byMp || {};
    const mpCount = Object.keys(byMp).length;

    // Case A: RSS 服务挂了（多数 mp fetch 失败 → we-rss Docker 可能停了 / 电脑关机）
    const errorCount = Object.values(byMp).filter((s) => s.error).length;
    if (mpCount > 0 && errorCount >= mpCount * 0.8) {
      const errorLines = Object.entries(byMp)
        .filter(([_, s]) => s.error)
        .map(([mp, s]) => `${state.mpNames?.[mp] || mp}（${mp}）: ${s.error}`)
        .join('\n');
      const window = lastRun.window?.join(' ~ ') || 'unknown';
      await sendHeartbeat({
        title: 'RSS 服务不可达（we-rss Docker 可能停了）',
        content: [
          `时间：${new Date().toISOString()}`,
          `窗口：${window}`,
          `${mpCount} 个公众号中 ${errorCount} 个 fetch 失败。`,
          `可能原因：电脑关机 / 休眠 / Docker Desktop 停止 / we-rss 容器异常 / localhost:8001 端口不通。`,
          `建议：检查电脑是否开机、Docker Desktop 是否运行、we-rss 容器状态。`,
          ``,
          `错误详情：`,
          errorLines,
        ].join('\n'),
      });
      return;
    }

    // Case B: RSS 服务正常但窗口内全是旧文章 → 公众号停更 / RSS 内容时间戳未更新
    if (totals && totals.saved === 0 && (totals.skipped_old || 0) >= 45) {
      const mpLines = Object.entries(byMp)
        .map(([mp, s]) => {
          const acct = state.mpNames?.[mp] || mp;
          return `${acct}（${mp}）: got ${s.total} / saved 0 / old ${s.skipped_old}`;
        })
        .join('\n');
      const window = lastRun.window?.join(' ~ ') || 'unknown';
      await sendHeartbeat({
        title: 'RSS 异常预警：9 个公众号全部返回旧文章',
        content: [
          `时间：${new Date().toISOString()}`,
          `窗口：${window}`,
          `状态：saved=${totals.saved} / skipped_old=${totals.skipped_old} / blacklist=${totals.blacklist || 0}`,
          `9 个公众号每个都返回了旧文章，说明 RSS 服务正常响应但内容时间戳未更新。`,
          `可能原因：RSS 服务挂了 / 公众号停更 / 服务端配置异常。`,
          ``,
          `详情：`,
          mpLines,
          ``,
          `建议人工检查 localhost:8001 RSS 服务，或确认公众号是否有新发文。`,
        ].join('\n'),
      });
    }
    return;
  }

  const successes = [];
  const failures = [];
  for (const item of todo) {
    log(`processing: ${item.relPath}`);
    const result = await processOne(item.absPath, item.relPath, state);
    if (!result.ok) {
      failures.push({ relPath: item.relPath, reason: result.reason, error: result.error });
      continue;
    }
    successes.push(result);
    if (!dryRun) {
      // 标记为 processed：移到 Output/processed/
      const target = path.join(PROCESSED_DIR, item.relPath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.renameSync(item.absPath, target);
      state.processedFiles.push(item.relPath);
    }
  }

  // 3) 写 digest（0:30 跑 = 整理昨天全天，digest 文件名 = 上面算的 targetDate）
  const dateStr = targetDate;
  const useful = successes.filter((s) => s.useful);
  log(`useful: ${useful.length} / successes: ${successes.length} / failures: ${failures.length}`);

  // 第二阶段：每日精选（宁精勿滥，2-4 篇浮动，默认 3）
  let selectedRefs = null;
  let selectionReason = '';
  if (useful.length > 0) {
    try {
      log(`每日精选: 从 ${useful.length} 篇文章里选 1-3 篇最有价值的（默认 3 篇，硬上限 3，宁精勿滥）`);
      const raw = await callLLM(buildSelectionPrompt(useful));
      const parsed = parseLLMJson(raw);
      if (parsed && Array.isArray(parsed.selected) && parsed.selected.length > 0) {
        selectedRefs = parsed.selected.filter((idx) => idx >= 1 && idx <= useful.length);
        // 限制在 1-3 篇（用户偏好默认 3 篇，硬上限 3，宁精勿滥）
        if (selectedRefs.length > 3) selectedRefs = selectedRefs.slice(0, 3);
        if (selectedRefs.length < 1) selectedRefs = null;
        selectionReason = parsed.reason || '';
        log(`精选 ${selectedRefs ? selectedRefs.length : 0} 篇: [${(selectedRefs || []).join(', ')}] ${selectionReason}`);
      } else {
        logErr('每日精选 LLM 返回格式异常，回退：取 useful 前 3 篇');
        selectedRefs = [1, 2, 3].filter((i) => i <= useful.length);
        selectionReason = 'LLM 返回异常，按时间顺序取前 3 篇';
      }
    } catch (e) {
      logErr(`每日精选失败 (${e.message})，回退：取 useful 前 3 篇`);
      selectedRefs = [1, 2, 3].filter((i) => i <= useful.length);
      selectionReason = 'LLM 调用失败，按时间顺序取前 3 篇';
    }
  }

  const filterStats = state?.filterStats?.lastRun?.totals || null;
  const digestBody = renderDigest({
    dateStr,
    useful,
    selectedRefs,
    selectionReason,
    todoCount: todo.length,
    failures,
    filterStats,
  });

  if (!dryRun) {
    const digestPath = path.join(DIGEST_DIR, `${dateStr}.md`);
    fs.writeFileSync(digestPath, digestBody, 'utf-8');
    log(`digest saved: ${path.relative(ROOT, digestPath)}`);

    // 4) 飞书推送：把精选文章按用户定义的结构 POST 到飞书捷径
    const pushPayload = buildFeishuPayload({
      dateStr,
      useful,
      selectedRefs,
      selectionReason,
    });
    if (pushPayload.articles.length > 0) {
      const pushResult = await sendToFeishuFlow(pushPayload);
      if (pushResult.ok) {
        state.lastSentDate = dateStr;
      } else {
        logErr(`飞书推送失败（digest 已写本地，飞书侧未收到）: ${JSON.stringify(pushResult)}`);
        state.lastError = `feishu-push: ${pushResult.reason || pushResult.status || pushResult.error || 'unknown'}`;
      }
    }

    state.lastRunAt = new Date().toISOString();
    state.lastError = state.lastError || null;
    saveState(state);
  } else {
    log('(dry-run: digest 不写入，state 不更新)');
    log('--- digest preview ---');
    console.log(digestBody.slice(0, 2000));
    if (digestBody.length > 2000) console.log('...(truncated)');
    log('--- 飞书 payload preview ---');
    const preview = buildFeishuPayload({ dateStr, useful, selectedRefs, selectionReason });
    console.log(JSON.stringify(preview, null, 2).slice(0, 1500));
  }
}

// ============ Push-only 模式（PM2 7:30 进程） ============
function parseDigestFile(filePath) {
  // 反向解析 Output/digest/<date>.md → useful 数组 + selectedRefs + selectionReason
  // digest 实际格式：
  //   ### N. {account} · {date} ·《{title}》
  //   > {quote 1}
  //   > {quote 2}
  //   [原文]({url})
  // 注：标题里可能有内嵌 《》 + 收尾 》—— 不能用单层 regex 抓，改按行号定位
  const text = fs.readFileSync(filePath, 'utf-8');
  const lines = text.split(/\r?\n/);
  const useful = [];
  let current = null; // {account, date, title, quotes:[], link:'', idx}
  for (const ln of lines) {
    const head = ln.match(/^### (\d+)\. (.+?)$/);
    if (head) {
      if (current) useful.push(current);
      const idx = parseInt(head[1], 10);
      // 标题行格式："### N. {account} · {date} ·《{title}》"
      // digest 实际分隔符：account 后是 " · "（带尾空格），date 后是 " ·"（不带尾空格紧跟《）
      // 用 split ' ·' 简化：["{account} ", " {date}", "《{title}》"]
      const rest = head[2];
      const parts = rest.split(' ·');
      let account = '', date = '', title = '';
      if (parts.length >= 3) {
        account = parts[0].trim();
        date = parts[1].trim();
        title = parts.slice(2).join(' ·').trim();
      } else {
        title = rest.trim();
      }
      current = { idx, article: { account, title, link: '', pubDate: date.replace(/\./g, '-') }, key_quotes: [] };
      continue;
    }
    if (!current) continue;
    const quoteMatch = ln.match(/^> (.+)$/);
    if (quoteMatch) {
      current.key_quotes.push(quoteMatch[1].trim());
      continue;
    }
    const linkMatch = ln.match(/^\[原文\]\((.+)\)$/);
    if (linkMatch) {
      current.article.link = linkMatch[1].trim();
      continue;
    }
  }
  if (current) useful.push(current);
  // 按 idx 排序
  useful.sort((a, b) => a.idx - b.idx);
  const selectedRefs = useful.map((_, i) => i + 1);
  const reasonMatch = text.match(/^> 选取理由：(.+?)$/m);
  const selectionReason = reasonMatch ? reasonMatch[1].trim() : '';
  return { useful, selectedRefs, selectionReason };
}

async function runPushOnly({ dryRun }) {
  // 1. 找今天的 digest 文件，回退到昨天（按本地时区）
  const today = localDateStr();
  let targetDate = today;
  let digestPath = path.join(DIGEST_DIR, `${today}.md`);
  if (!fs.existsSync(digestPath)) {
    const yesterday = localDateStr(new Date(Date.now() - 86400_000));
    const yPath = path.join(DIGEST_DIR, `${yesterday}.md`);
    if (fs.existsSync(yPath)) {
      targetDate = yesterday;
      digestPath = yPath;
    } else {
      logErr(`没找到今天的 digest: ${digestPath}`);
      logErr(`也没找到昨天的: ${yPath}`);
      const state = loadState();
      state.lastError = `push-only: no digest for ${today} or ${yesterday}`;
      state.lastRunAt = new Date().toISOString();
      saveState(state);
      return;
    }
  }
  log(`推送目标: ${path.relative(ROOT, digestPath)} (date=${targetDate})`);

  // 2. 反向解析
  const parsed = parseDigestFile(digestPath);
  if (!parsed || !parsed.useful || parsed.useful.length === 0) {
    logErr('digest 文件无 useful 文章，跳过推送');
    const state = loadState();
    state.lastError = `push-only: empty useful in ${path.basename(digestPath)}`;
    state.lastRunAt = new Date().toISOString();
    saveState(state);
    return;
  }
  log(`解析到 ${parsed.useful.length} 篇文章, selected=${JSON.stringify(parsed.selectedRefs)}`);

  // 3. 组装 payload
  const pushPayload = buildFeishuPayload({
    dateStr: targetDate,
    useful: parsed.useful,
    selectedRefs: parsed.selectedRefs,
    selectionReason: parsed.selectionReason,
  });

  if (dryRun) {
    log('(dry-run: 不 POST)');
    log('--- 飞书 payload preview ---');
    console.log(JSON.stringify(pushPayload, null, 2).slice(0, 2000));
    return;
  }

  // 4. POST
  const result = await sendToFeishuFlow(pushPayload);

  // 5. 更新 state
  const state = loadState();
  state.lastRunAt = new Date().toISOString();
  if (result.ok) {
    state.lastSentDate = targetDate;
    state.lastError = null;
  } else {
    state.lastError = `feishu-push: ${result.reason || result.status || result.error || 'unknown'}`;
  }
  saveState(state);
}

if (require.main === module) {
  main().catch((e) => {
    logErr('FATAL:', e);
    process.exit(1);
  });
}
