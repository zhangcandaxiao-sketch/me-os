#!/usr/bin/env node
/**
 * summarize-worker.js
 * 监听 routines/save session/queue/ 目录，逐个消费任务：
 *   1. 读 transcript .jsonl 提取 Q&A
 *   2. 调 LLM 生成真摘要
 *   3. 写入 memory/daily/{date}.md（同日多次按 session 追加段，不互相覆盖）
 *   4. 删除队列文件
 *
 * LLM 失败兜底：写入 Q&A 原文，绝不丢数据。
 * PM2 守护。
 *
 * 测试：node summarize-worker.js --test <transcript.jsonl> [session_id] [cwd]
 */

const fs = require('fs');
const path = require('path');

const SCRIPT_DIR = __dirname;
const ME_OS_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const DAILY_DIR = path.join(ME_OS_ROOT, 'memory', 'daily');
const QUEUE_DIR = path.join(SCRIPT_DIR, 'queue');
const STATE_FILE = path.join(SCRIPT_DIR, '.state.json');
const ENV_FILE = path.join(ME_OS_ROOT, '.env');

// Clippings 自动摘要：扫描 E:\Desktop\大灿的知识库\Clippings 下新增文件，
// 调 LLM 生成 1 段话或 1 句金句，写到 memory/clippings-summary/{date}.md
const CLIPPINGS_DIR = 'E:\\Desktop\\大灿的知识库\\Clippings';
const CLIPPINGS_SUMMARY_DIR = path.join(ME_OS_ROOT, 'memory', 'clippings-summary');
const CLIPPINGS_MAX_CONTENT_CHARS = 4000;
const CLIPPINGS_SUMMARY_MAX_CHARS = 100;
const CLIPPINGS_FRESH_SKIP_MS = 60_000;
const CLIPPINGS_LOOKBACK_MS = 6 * 3600 * 1000;

const LLM_TIMEOUT_MS = 90_000;
const DEFAULT_MODEL = 'MiniMax-M3-highspeed';

// 沿用 save_session_summary.py 里的常量
const USER_MAX_LEN = 300;
const ASSISTANT_MAX_LEN = 400;
const ASSISTANT_DEDUP_KEY_LEN = 80;
const USER_DEDUP_KEY_LEN = 150;
const USER_SKIP_PATTERNS = [
  'This session is being continued from a previous conversation',
  '<task-notification>',
  '<local-command-caveat>',
  '## Dreaming',
  '<command-message>',
  'Unknown skill:',
  '<system-reminder>',
  'synthetic_tool_result',
  'tool_use_id',
];

// ============ 日志 ============
function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}
function logErr(...args) {
  console.error(`[${new Date().toISOString()}]`, ...args);
}

// ============ .env 解析（手写，零依赖） ============
function loadDotEnv() {
  if (!fs.existsSync(ENV_FILE)) {
    logErr(`.env 不存在: ${ENV_FILE}（不影响 LLM 调用，前提是 env 已由 shell 注入）`);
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
    return { lastProcessedAt: null, history: [], lastError: null };
  }
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
  } catch (e) {
    logErr('.state.json 解析失败，重置:', e.message);
    return { lastProcessedAt: null, history: [], lastError: null };
  }
}
function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf-8');
}

function toDateStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function toTimeStr(d = new Date()) {
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

// ============ Transcript 解析（移植自 save_session_summary.py） ============
function isValidUserMessage(text) {
  if (!text || text.length < 3) return { ok: false, cleaned: null };
  for (const p of USER_SKIP_PATTERNS) {
    if (text.includes(p)) return { ok: false, cleaned: null };
  }
  const stripped = text.trim();
  if (stripped.length < 3) return { ok: false, cleaned: null };
  return { ok: true, cleaned: stripped };
}

function truncate(text, maxLen) {
  if (text.length > maxLen) return text.slice(0, maxLen - 3) + '...';
  return text;
}

function extractAssistantText(record) {
  const content = record?.message?.content;
  if (typeof content === 'string') {
    return { text: content.trim(), hasToolCall: false };
  }
  if (!Array.isArray(content)) return { text: '', hasToolCall: false };

  const textParts = [];
  let hasToolCall = false;
  for (const part of content) {
    if (!part || typeof part !== 'object') continue;
    const t = part.type;
    if (t === 'text') {
      const v = (part.text || '').trim();
      if (v) textParts.push(v);
    } else if (t === 'tool_use') {
      hasToolCall = true;
    }
  }
  let text = textParts.join('\n').trim();
  if (!text && hasToolCall) text = '[调用工具]';
  return { text, hasToolCall };
}

function extractConversation(jsonlPath) {
  const pairs = [];
  const seenQ = new Set();
  const seenA = new Set();

  let currentQ = null;
  let currentAParts = [];
  let currentHadTool = false;

  const flush = () => {
    if (currentQ === null) return;
    const answer = currentAParts.join('\n').trim();
    pairs.push({ question: currentQ, answer, hadTool: currentHadTool });
    currentQ = null;
    currentAParts = [];
    currentHadTool = false;
  };

  let content;
  try {
    content = fs.readFileSync(jsonlPath, 'utf-8');
  } catch (e) {
    logErr('读 transcript 失败:', e.message);
    return [];
  }

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    let rec;
    try {
      rec = JSON.parse(line);
    } catch {
      continue;
    }
    const type = rec?.type;
    if (type === 'user') {
      const c = rec?.message?.content;
      if (typeof c !== 'string') continue; // tool_result 等 list 类型
      const v = isValidUserMessage(c);
      if (!v.ok) continue;
      const key = v.cleaned.slice(0, USER_DEDUP_KEY_LEN).toLowerCase();
      if (seenQ.has(key)) continue;
      seenQ.add(key);
      flush();
      currentQ = truncate(v.cleaned, USER_MAX_LEN);
    } else if (type === 'assistant') {
      const { text, hasTool } = extractAssistantText(rec);
      if (hasTool) currentHadTool = true;
      if (text) {
        const key = text.slice(0, ASSISTANT_DEDUP_KEY_LEN).toLowerCase();
        if (seenA.has(key)) continue;
        seenA.add(key);
        currentAParts.push(truncate(text, ASSISTANT_MAX_LEN));
      }
    }
  }
  flush();
  return pairs;
}

// ============ LLM 调用（复用 night-dreaming 模式） ============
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
        max_tokens: 2000,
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
    // MiniMax-M3 默认带 extended thinking，content[0] 可能是 thinking 块
    const textParts = [];
    for (const block of blocks) {
      if (!block) continue;
      if (typeof block === 'string') { textParts.push(block); continue; }
      if (block.type === 'text' && typeof block.text === 'string' && block.text) {
        textParts.push(block.text);
      }
    }
    if (textParts.length === 0) {
      throw new Error(`LLM 无 text 块: ${JSON.stringify(data).slice(0, 300)}`);
    }
    return textParts.join('\n').trim();
  } finally {
    clearTimeout(timer);
  }
}

// ============ Clippings 自动摘要 ============
async function summarizeNewClippings(enqueuedAtIso) {
  if (!fs.existsSync(CLIPPINGS_DIR)) {
    logErr(`  ⚠️ Clippings 目录不存在: ${CLIPPINGS_DIR}`);
    return;
  }

  // cutoff = Stop 时间往前 6 小时，覆盖大多数 session 时长
  const cutoff = enqueuedAtIso
    ? new Date(enqueuedAtIso).getTime() - CLIPPINGS_LOOKBACK_MS
    : Date.now() - CLIPPINGS_LOOKBACK_MS;
  const now = Date.now();

  // 按文件 mtime 日期分组（跨午夜 session 时，文章归到它真正写入的那天）
  const byDate = new Map();
  for (const name of fs.readdirSync(CLIPPINGS_DIR)) {
    if (!name.endsWith('.md')) continue;
    const full = path.join(CLIPPINGS_DIR, name);
    let stat;
    try { stat = fs.statSync(full); } catch { continue; }
    if (stat.mtimeMs < cutoff) continue;
    if (now - stat.mtimeMs < CLIPPINGS_FRESH_SKIP_MS) continue;

    const fileDate = toDateStr(new Date(stat.mtimeMs));
    if (!byDate.has(fileDate)) byDate.set(fileDate, []);
    byDate.get(fileDate).push({ name, path: full });
  }

  if (byDate.size === 0) return;

  for (const [fileDate, items] of byDate) {
    const summaryFile = path.join(CLIPPINGS_SUMMARY_DIR, `${fileDate}.md`);
    let existing = '';
    if (fs.existsSync(summaryFile)) {
      existing = fs.readFileSync(summaryFile, 'utf-8');
    }
    const summarized = new Set();
    for (const line of existing.split('\n')) {
      const m = line.match(/^-\s+(.+?):/);
      if (m) summarized.add(m[1].trim());
    }

    let appended = '';
    for (const c of items) {
      if (summarized.has(c.name)) continue;

      let content;
      try {
        content = fs.readFileSync(c.path, 'utf-8');
      } catch (e) {
        logErr(`  ⚠️ 读 Clippings 失败 ${c.name}: ${e.message}`);
        continue;
      }
      if (content.length < 30) continue;

      const truncated = content.length > CLIPPINGS_MAX_CONTENT_CHARS
        ? content.slice(0, CLIPPINGS_MAX_CONTENT_CHARS) + '\n\n...(截断，原文更长)'
        : content;

      const prompt = `把下面这篇文章总结为"一段话"或"一句金句"，≤${CLIPPINGS_SUMMARY_MAX_CHARS} 字中文。直接给结果，不要前言、不要"原文讲..."、不要 markdown 标记、不要换行：\n\n---\n${truncated}\n---`;

      try {
        const raw = await callLLM(prompt);
        const cleaned = raw.replace(/[\r\n]+/g, ' ').trim().slice(0, 250);
        appended += `- ${c.name}: ${cleaned}\n`;
        log(`  📚 Clippings 摘要: ${c.name} → ${fileDate} (${cleaned.length} chars)`);
      } catch (e) {
        logErr(`  ⚠️ Clippings 摘要失败 ${c.name}: ${e.message}`);
      }
    }

    if (appended) {
      fs.mkdirSync(CLIPPINGS_SUMMARY_DIR, { recursive: true });
      let newContent;
      if (existing) {
        newContent = existing.endsWith('\n') ? existing + appended : existing + '\n' + appended;
      } else {
        newContent = `# ${fileDate} Clippings 摘要\n\n${appended}`;
      }
      fs.writeFileSync(summaryFile, newContent, 'utf-8');
      log(`  ✅ Clippings 摘要已更新: ${path.basename(summaryFile)} (+${appended.split('\n').filter(Boolean).length} 条)`);
    }
  }
}

// ============ Prompt 构建 ============
function buildSummaryPrompt(pairs, meta) {
  const sessionShort = (meta.sessionId || '').slice(0, 8);
  const cwd = meta.cwd || '未知';
  const enqueuedAt = meta.enqueuedAt || new Date().toISOString();
  const qaBlock = pairs.length === 0
    ? '（本次会话无可提取 Q&A）'
    : pairs.map((p, i) => {
        const q = p.question.replace(/\n/g, ' ');
        const a = p.answer ? p.answer.replace(/\n/g, ' ').slice(0, 400) : '（无回答）';
        return `Q${i + 1}: ${q}\nA${i + 1}: ${a}`;
      }).join('\n\n');

  return `你是 Clawdia 的"会话摘要"阶段：把一次 Claude Code 会话提炼成几行紧凑的当日记忆条目。

**硬性约束**：
- 用户直接看纯文本，不渲染 markdown — 不要写 "##" / "###" / "**" 等标记
- 不写工具调用（不提 Bash/Read/Edit 等工具名）
- 不写 Q&A 流水账（不抄 user/assistant 对话原文）
- 字段名用 "用户问：" / "做了什么：" / "关键产物：" / "坑/未完成：" 这种纯文本标签，不加粗
- 段间用空行分隔，不写分割线 "---"
- 同一会话多件事按时间顺序用 "；" 合并，1-3 句
- 关键产物只列文件路径、命令、决策、数字

**去重 / 压缩规则（避免 daily 陷入循环）**：

1. **已稳定规则不重述**：当本会话执行的是已稳定的规则（路径 / 流程已在 LONG-TERM.md / SKILL.md / MEMORY.md / 之前 daily 里登记过），不要再写"建立规则 + 路径 + 批量落盘"完整流程。只写"做了什么"和"保存了哪些内容"，不再提规则本身和路径细节。

2. **运维动作不算新事实**：早报补推、定时任务维护、PM2 进程拉起、env 文件修改这类系统运维操作，不算 session 的新进展。如果 session 主线就是这类，daily 不写或只写"无"；如果 session 主线有别的事，运维只在"坑/未完成"提一句，不写进"做了什么"。

3. **路径 / 规则类只在变更日详写**：本次只是按既有路径归档素材时，只写"保存了 X / Y / Z 几篇到 Clippings"，不要再写"统一路径为 X" / "建立规则" / "三处记忆同步"这些。只有本次真正修改了路径或规则才详写。

4. **禁止"完成态"开头**："做了什么"段落禁止用"已修复 / 已建立 / 已登记 / 已解决 / 已补推 / 已统一 / 已同步 / 已归档 / 已批量"等"已 X"开头的句子。直接用动词短语（修复 X / 建 Y 规则 / 补推 Z 天 / 同步 N 处）。

5. **路径只在变更日详写**：本次只是按既有路径操作时（如向 Clippings 落盘图片），只写"保存了 X / Y / Z 几篇"或列举文件名，不写路径、不写"路径已统一为 X"。

6. **bug 修复只写"修了什么"**：禁止"修复完成 X bug / 已解决 Y 问题"这种汇报式句式。改成"定位 X 根因为 Y，改 Z 文件 N 处"。

7. **避免"补推 / 三处记忆同步 / 批量入库"等套话**：如果 session 主线是触发某个已登记流程（早报补推、cron 维护、PM2 重启、env 修改），把这类内容压缩到"坑/未完成"或直接不写。

会话元信息：
- session_id: ${meta.sessionId}（短: ${sessionShort}）
- 项目目录: ${cwd}
- 触发事件: ${meta.hookEvent || 'Stop'}
- 入队时间: ${enqueuedAt}
- 共 ${pairs.length} 轮对话

会话 Q&A 摘录（**仅作参考，不要直接抄写**）：
\`\`\`
${qaBlock}
\`\`\`

**严格按以下纯文本格式输出**（不要前言、不要解释、不要 code fence、不要 markdown 标记）：

Session ${sessionShort} @ ${toTimeStr(new Date(enqueuedAt))} — ${cwd} · 共 ${pairs.length} 轮

用户问：（1-2 句，直接陈述本会话核心问题，不加元描述）

做了什么：（简洁动词短语，1-3 句，按时间合并多件事，不写工具）

关键产物：（文件 / 命令 / 决策 / 数字，没有则"无"）

坑/未完成：（遗留项，没有则"无"）`;
}

// ============ Q&A 兜底渲染（LLM 失败时用） ============
function buildFallbackSection(pairs, meta) {
  const sessionShort = (meta.sessionId || '').slice(0, 8);
  const ts = toTimeStr(new Date(meta.enqueuedAt || new Date().toISOString()));
  const lines = [];
  lines.push(`### Session ${sessionShort} @ ${ts} — ${meta.cwd || '未知'}`);
  lines.push('');
  lines.push('> ⚠️ LLM 摘要失败，以下为 Q&A 原文（兜底）');
  lines.push('');
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i];
    const q = p.question.replace(/\n/g, ' ');
    lines.push(`**Q${i + 1}**: ${q}`);
    lines.push('');
    if (p.answer) {
      const a = p.answer;
      const mark = p.hadTool ? ' 🔧' : '';
      lines.push(`**A${i + 1}**:${mark} ${a}`);
      lines.push('');
    } else {
      lines.push(`**A${i + 1}**: _（无回答）_`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

// ============ daily.md 写入（按 session 追加/替换段） ============
function writeAutoSection(dailyFile, sectionContent, sessionId) {
  const marker = `<!-- AUTO_SECTION_END_${sessionId} -->`;
  // 段头标记：本段起始 marker
  const headerMarker = `<!-- AUTO_SECTION_BEGIN_${sessionId} -->`;

  if (!fs.existsSync(dailyFile)) {
    // 新文件：H1 + 时间戳 + 第一段（不写 ## 对话回顾 段，不写 --- 分割线）
    const today = toDateStr();
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const content = [
      '',
      `# ${today} 每日记忆`,
      `> 自动生成于 ${now}`,
      '',
      headerMarker,
      sectionContent,
      marker,
      '',
    ].join('\n');
    fs.writeFileSync(dailyFile, content, 'utf-8');
    return;
  }

  let existing = fs.readFileSync(dailyFile, 'utf-8');
  // 替换已存在段
  const beginIdx = existing.indexOf(headerMarker);
  if (beginIdx !== -1) {
    const endIdx = existing.indexOf(marker, beginIdx);
    if (endIdx !== -1) {
      const endOfMarker = endIdx + marker.length;
      const nl = existing.indexOf('\n', endOfMarker);
      const cut = nl === -1 ? endOfMarker : nl + 1;
      const newContent = existing.slice(0, beginIdx) + headerMarker + '\n' + sectionContent + marker + (nl === -1 ? '\n' : existing.slice(cut));
      fs.writeFileSync(dailyFile, newContent, 'utf-8');
      return;
    }
  }

  // 追加新段（在文件末尾，marker 之前）
  const newSegment = [headerMarker, sectionContent, marker, ''].join('\n');
  // 找最后一个 AUTO_SECTION_END_*_marker
  const tail = existing.endsWith('\n') ? existing : existing + '\n';
  fs.writeFileSync(dailyFile, tail + newSegment, 'utf-8');
}

// ============ 主任务处理 ============
async function processTask(taskFile) {
  let task;
  try {
    task = JSON.parse(fs.readFileSync(taskFile, 'utf-8'));
  } catch (e) {
    logErr(`任务文件解析失败: ${taskFile} → ${e.message}，删除`);
    try { fs.unlinkSync(taskFile); } catch {}
    return { ok: false, reason: 'bad-task-file' };
  }

  const { session_id: sessionId, transcript_path: transcriptPath, cwd, hook_event: hookEvent, enqueued_at: enqueuedAt } = task;
  log(`▶ 处理 session=${sessionId.slice(0, 8)} hook=${hookEvent} transcript=${transcriptPath}`);

  if (!transcriptPath || !fs.existsSync(transcriptPath)) {
    logErr(`transcript 不存在: ${transcriptPath}，跳过`);
    try { fs.unlinkSync(taskFile); } catch {}
    return { ok: false, reason: 'no-transcript' };
  }

  const pairs = extractConversation(transcriptPath);
  log(`  提取 Q&A: ${pairs.length} 轮`);

  // 决定写哪天的文件：以 enqueuedAt 为准（用户停的那一刻是 6-06，即使过零点也是 6-06）
  const enqDate = enqueuedAt ? new Date(enqueuedAt) : new Date();
  const dateStr = toDateStr(enqDate);
  const dailyFile = path.join(DAILY_DIR, `${dateStr}.md`);

  if (!fs.existsSync(DAILY_DIR)) fs.mkdirSync(DAILY_DIR, { recursive: true });

  let sectionContent = '';
  let usedFallback = false;

  if (pairs.length === 0) {
    sectionContent = `Session ${sessionId.slice(0, 8)} @ ${toTimeStr(enqDate)} — ${cwd || '未知'} · 共 0 轮\n\n用户问：_（无 Q&A）_\n\n做了什么：_（无）_\n\n关键产物：无\n\n坑/未完成：无`;
  } else {
    const prompt = buildSummaryPrompt(pairs, {
      sessionId,
      cwd,
      hookEvent,
      enqueuedAt: enqueuedAt || new Date().toISOString(),
    });
    try {
      const summary = await callLLM(prompt);
      sectionContent = summary;
      log(`  ✅ LLM 摘要完成（${summary.length} 字符）`);
    } catch (e) {
      logErr(`  ❌ LLM 失败: ${e.message}，降级到 Q&A 原文`);
      sectionContent = buildFallbackSection(pairs, {
        sessionId, cwd, enqueuedAt: enqueuedAt || new Date().toISOString(),
      });
      usedFallback = true;
    }
  }

  try {
    writeAutoSection(dailyFile, sectionContent, sessionId);
    log(`  ✅ 已写入 ${path.basename(dailyFile)}${usedFallback ? ' (fallback)' : ''}`);
  } catch (e) {
    logErr(`  ❌ 写 daily 失败: ${e.message}`);
    // 写失败不删任务，下次重试
    return { ok: false, reason: 'write-failed', error: e.message };
  }

  // Clippings 自动摘要：扫描新增文件，逐条 LLM 总结写到 memory/clippings-summary/{fileMtimeDate}.md
  try {
    await summarizeNewClippings(enqueuedAt);
  } catch (e) {
    logErr(`  ⚠️ Clippings 摘要流程异常: ${e.message}`);
  }

  // 写成功才删任务
  try { fs.unlinkSync(taskFile); } catch {}
  return { ok: true, fallback: usedFallback, pairs: pairs.length };
}

// ============ 队列消费 ============
function listQueueFiles() {
  if (!fs.existsSync(QUEUE_DIR)) return [];
  return fs
    .readdirSync(QUEUE_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ file: path.join(QUEUE_DIR, f), mtime: fs.statSync(path.join(QUEUE_DIR, f)).mtimeMs }))
    .sort((a, b) => a.mtime - b.mtime);
}

async function drainQueue() {
  const items = listQueueFiles();
  if (items.length === 0) return;
  log(`队列: ${items.length} 个待处理`);
  for (const it of items) {
    const state = loadState();
    try {
      const r = await processTask(it.file);
      state.lastProcessedAt = new Date().toISOString();
      if (r.ok) {
        state.history.push({
          sessionId: path.basename(it.file, '.json'),
          processedAt: state.lastProcessedAt,
          ok: true,
          fallback: !!r.fallback,
          pairs: r.pairs || 0,
        });
        if (state.lastError) state.lastError = null;
      } else {
        state.lastError = { at: state.lastProcessedAt, file: it.file, reason: r.reason, error: r.error };
      }
      // history 最多保留 100 条
      if (state.history.length > 100) state.history = state.history.slice(-100);
      saveState(state);
    } catch (e) {
      logErr('处理任务抛错:', e.message, e.stack);
    }
  }
}

// ============ 入口 ============
async function main() {
  loadDotEnv();
  // 测试模式
  const args = process.argv.slice(2);
  if (args[0] === '--test') {
    const transcriptPath = args[1];
    if (!transcriptPath || !fs.existsSync(transcriptPath)) {
      logErr('--test 模式需提供 transcript.jsonl 路径');
      process.exit(1);
    }
    const sessionId = args[2] || `test-${Date.now()}`;
    const cwd = args[3] || process.cwd();
    const task = {
      session_id: sessionId,
      transcript_path: transcriptPath,
      cwd,
      hook_event: 'Test',
      enqueued_at: new Date().toISOString(),
    };
    const tmp = path.join(QUEUE_DIR, `${sessionId}.json`);
    fs.mkdirSync(QUEUE_DIR, { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(task, null, 2), 'utf-8');
    log(`🧪 测试模式: 写入任务 ${tmp}`);
    await drainQueue();
    log('🧪 测试完成');
    process.exit(0);
  }

  log('🚀 summarize-worker 启动');
  log(`  ME_OS_ROOT: ${ME_OS_ROOT}`);
  log(`  DAILY_DIR:  ${DAILY_DIR}`);
  log(`  QUEUE_DIR:  ${QUEUE_DIR}`);
  log(`  模型:       ${process.env.ANTHROPIC_MODEL || DEFAULT_MODEL}`);
  log(`  端点:       ${process.env.ANTHROPIC_BASE_URL_2 || '(未配置)'}`);

  // 启动时先排空一次（处理 worker 离线期间堆积的任务）
  await drainQueue();

  // 监听 queue 目录
  if (!fs.existsSync(QUEUE_DIR)) fs.mkdirSync(QUEUE_DIR, { recursive: true });
  let draining = false;
  fs.watch(QUEUE_DIR, async (event, filename) => {
    if (draining) return;
    if (!filename || !filename.endsWith('.json')) return;
    // 等 300ms 防止写文件过程中触发
    draining = true;
    setTimeout(async () => {
      try { await drainQueue(); } catch (e) { logErr('drain 异常:', e.message); }
      draining = false;
    }, 300);
  });

  // 兜底轮询：每 60s 扫一次（防止 fs.watch 漏事件）
  setInterval(async () => {
    if (draining) return;
    try { await drainQueue(); } catch (e) { logErr('轮询 drain 异常:', e.message); }
  }, 60_000);

  log('👀 监听 queue/ 中...');
}

if (require.main === module) {
  main().catch((e) => {
    logErr('致命错误:', e.message, e.stack);
    process.exit(1);
  });
}

module.exports = { processTask, extractConversation, callLLM, buildSummaryPrompt, buildFallbackSection, writeAutoSection };
