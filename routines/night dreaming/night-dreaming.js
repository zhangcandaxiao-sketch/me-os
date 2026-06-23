#!/usr/bin/env node
/**
 * night-dreaming.js (v2 — 7 步流水线版)
 *
 * 每天 00:00 把昨天的 memory/daily/{yesterday}.md 提炼为结构化长期记忆，
 * 维护 memory/LONG-TERM.md 主题知识库。
 *
 * 触发：
 *   - node-cron: 每天本地 00:00:00
 *   - 启动时 catchUp(): 开机自动补齐 [lastSummarizedDate+1, 昨天] 区间
 *
 * 流水线（6 步）：
 *   1. clean   - 清洗过滤（AUTO_SECTION 切段、去重、过滤<20 字段）
 *   2. topify  - 主题分类（LLM #1，5 类 JSON 输出）
 *   3. conflict- 冲突检测（LLM #2，新片段 vs 候选主题段）
 *   4. merge   - 关联进化（LLM #3，决定 create/update/supersede/pending/ignore）
 *   5. store   - 结构化存储（原子重写 LONG-TERM.md 主题段 + 维护每日变更流）
 *   6. report  - 每日总结报告（写到 memory/daily/{date}-summary.md）
 *
 * 兜底：如果 step 2 或 step 3 全部 LLM 失败，fallback 到原 4 段 prompt。
 */

const cron = require('node-cron');
const fs = require('fs');
const path = require('path');

const { loadDotEnv, log, logErr, LLM_TIMEOUT_MS, DEFAULT_MODEL, ME_OS_ROOT } = require('./lib/call-llm');
const { loadState, saveState, getPipelineState, markStep, setMetric } = require('./lib/state');
const { runStep1 } = require('./lib/clean');
const { runStep2 } = require('./lib/topify');
const { runStep3 } = require('./lib/conflict');
const { runStep4 } = require('./lib/merge');
const { runStep5 } = require('./lib/store');
const { runStep6 } = require('./lib/report');

const CRON_EXPR = '0 0 0 * * *';
const MIN_DAILY_BYTES = 200;
const OUT_DIR_BASE = path.join(__dirname, 'out');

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

function isAlreadySummarized(dateStr) {
  const state = loadState();
  return state.history.includes(dateStr);
}

// ============ 单日完整流水线 ============
async function runPipelineForDate(dateStr) {
  const state = loadState();
  const pipelineState = getPipelineState(state, dateStr);
  pipelineState.startedAt = new Date().toISOString();
  saveState(state);

  const outDir = path.join(OUT_DIR_BASE, dateStr);
  fs.mkdirSync(outDir, { recursive: true });

  // ===== Step 1: clean =====
  try {
    const r1 = runStep1(dateStr, outDir);
    markStep(pipelineState, '1-clean', 'done', {
      kept: r1.stats.kept,
      outFile: r1.outFile,
    });
    setMetric(pipelineState, 'cleanedKept', r1.stats.kept);
    saveState(state);
    log(`[${dateStr}] step 1 ✓ (${r1.stats.kept} 段)`);
  } catch (e) {
    logErr(`[${dateStr}] step 1 ✗ ${e.message}`);
    markStep(pipelineState, '1-clean', 'failed', { error: e.message });
    pipelineState.lastError = `1-clean: ${e.message}`;
    saveState(state);
    return;
  }

  // 读清洗后文本
  const cleanedText = fs.readFileSync(path.join(outDir, '01-cleaned.md'), 'utf-8');

  // 读现有主题列表（仅 active）给 step 2 / 4 用
  const { extractActiveThemes } = require('./lib/conflict');
  const longTermPath = path.join(ME_OS_ROOT, 'memory', 'LONG-TERM.md');
  let existingThemes = [];
  if (fs.existsSync(longTermPath)) {
    const longTermContent = fs.readFileSync(longTermPath, 'utf-8');
    existingThemes = extractActiveThemes(longTermContent).map((t) => ({
      id: t.id,
      version: t.version,
      status: t.status,
      type: t.type,
      headline: t.headline,
    }));
  }

  // ===== Step 2: topify =====
  let topicsJson = { topics: [], open_questions: [] };
  try {
    const r2 = await runStep2(dateStr, outDir, cleanedText, existingThemes);
    topicsJson = r2.topicsJson;
    markStep(pipelineState, '2-topics', 'done', {
      count: topicsJson.topics.length,
      outFile: r2.outFile,
      usedFallback: r2.usedFallback,
    });
    setMetric(pipelineState, 'topics', topicsJson.topics.length);
    saveState(state);
    log(`[${dateStr}] step 2 ✓ (${topicsJson.topics.length} 主题)`);
  } catch (e) {
    logErr(`[${dateStr}] step 2 ✗ ${e.message}`);
    markStep(pipelineState, '2-topics', 'failed', { error: e.message });
    pipelineState.lastError = `2-topics: ${e.message}`;
    saveState(state);
    return;
  }

  if (topicsJson.topics.length === 0) {
    log(`[${dateStr}] 无主题可处理，跳到 step 6`);
    markStep(pipelineState, '3-conflicts', 'skipped', { reason: 'no topics' });
    markStep(pipelineState, '4-merge', 'skipped', { reason: 'no topics' });
    markStep(pipelineState, '5-store', 'done', { writes: 0 });
    markStep(pipelineState, '6-report', 'done');
    pipelineState.completedAt = new Date().toISOString();
    pipelineState.lastError = null;
    state.history.push(dateStr);
    state.lastSummarizedDate = dateStr;
    state.lastRunAt = new Date().toISOString();
    saveState(state);
    runStep6(dateStr, outDir);
    return;
  }

  // ===== Step 3: conflict =====
  let conflictsJson = { results: [] };
  try {
    const r3 = await runStep3(dateStr, outDir, topicsJson);
    conflictsJson = r3.conflictsJson;
    const conflictCount = (conflictsJson.results || []).reduce(
      (sum, r) => sum + (r.candidates || []).filter((c) => c.severity !== 'none').length,
      0
    );
    markStep(pipelineState, '3-conflicts', 'done', {
      count: conflictCount,
      outFile: r3.outFile,
      themesScanned: r3.themesScanned,
    });
    setMetric(pipelineState, 'conflicts', conflictCount);
    saveState(state);
    log(`[${dateStr}] step 3 ✓ (${conflictCount} 冲突)`);
  } catch (e) {
    logErr(`[${dateStr}] step 3 ✗ ${e.message}`);
    markStep(pipelineState, '3-conflicts', 'failed', { error: e.message });
    pipelineState.lastError = `3-conflicts: ${e.message}`;
    saveState(state);
    return;
  }

  // 读现有主题列表（仅 active）给 step 4 用
  // (已在 step 2 之前加载，复用 existingThemes)

  // ===== Step 4: merge =====
  let mergeJson = { decisions: [] };
  let mergeMetrics = { created: 0, updated: 0, superseded: 0, pending: 0, ignored: 0 };
  try {
    const r4 = await runStep4(dateStr, outDir, topicsJson, conflictsJson, existingThemes);
    mergeJson = r4.mergeJson;
    mergeMetrics = r4.metrics;
    markStep(pipelineState, '4-merge', 'done', {
      ...mergeMetrics,
      outFile: r4.outFile,
    });
    setMetric(pipelineState, 'created', mergeMetrics.created);
    setMetric(pipelineState, 'updated', mergeMetrics.updated);
    setMetric(pipelineState, 'superseded', mergeMetrics.superseded);
    setMetric(pipelineState, 'pending', mergeMetrics.pending);
    saveState(state);
    log(`[${dateStr}] step 4 ✓ (create=${mergeMetrics.created} update=${mergeMetrics.updated} supersede=${mergeMetrics.superseded})`);
  } catch (e) {
    logErr(`[${dateStr}] step 4 ✗ ${e.message}`);
    markStep(pipelineState, '4-merge', 'failed', { error: e.message });
    pipelineState.lastError = `4-merge: ${e.message}`;
    saveState(state);
    return;
  }

  // ===== Step 5: store =====
  try {
    const r5 = runStep5(dateStr, outDir, mergeJson, conflictsJson);
    markStep(pipelineState, '5-store', 'done', {
      longTermWrites: r5.metrics.longTermWrites,
      outFile: r5.outFile,
    });
    setMetric(pipelineState, 'longTermWrites', r5.metrics.longTermWrites);
    saveState(state);
    log(`[${dateStr}] step 5 ✓ (${r5.metrics.longTermWrites} 写入)`);
  } catch (e) {
    logErr(`[${dateStr}] step 5 ✗ ${e.message}`);
    markStep(pipelineState, '5-store', 'failed', { error: e.message });
    pipelineState.lastError = `5-store: ${e.message}`;
    saveState(state);
    return;
  }

  // ===== Step 6: report =====
  try {
    const r6 = runStep6(dateStr, outDir);
    markStep(pipelineState, '6-report', 'done', { outFile: r6.outFile });
    saveState(state);
    log(`[${dateStr}] step 6 ✓ (${r6.outFile})`);
  } catch (e) {
    logErr(`[${dateStr}] step 6 ✗ ${e.message}`);
    markStep(pipelineState, '6-report', 'failed', { error: e.message });
    pipelineState.lastError = `6-report: ${e.message}`;
    saveState(state);
  }

  pipelineState.completedAt = new Date().toISOString();
  pipelineState.lastError = null;
  state.history.push(dateStr);
  state.lastSummarizedDate = dateStr;
  state.lastRunAt = new Date().toISOString();
  state.lastError = null;
  saveState(state);

  log(`[${dateStr}] 流水线完成`);
}

async function summarizeDate(dateStr) {
  const state = loadState();
  if (state.history.includes(dateStr)) {
    log(`[${dateStr}] 已在 history 中，跳过`);
    return 'skipped';
  }
  await runPipelineForDate(dateStr);
  return 'ok';
}

async function catchUp() {
  const state = loadState();
  const yesterday = getYesterdayLocal();
  log(`Catch-up: lastSummarizedDate=${state.lastSummarizedDate || '(null)'} → 目标 ${yesterday}`);

  if (!state.lastSummarizedDate) {
    await summarizeDate(yesterday);
    return;
  }

  let cursor = new Date(`${state.lastSummarizedDate}T00:00:00`);
  cursor.setDate(cursor.getDate() + 1);
  const end = new Date(`${yesterday}T00:00:00`);

  while (cursor <= end) {
    const dateStr = toDateStr(cursor);
    await summarizeDate(dateStr);
    cursor.setDate(cursor.getDate() + 1);
  }
}

async function scheduledRun() {
  log('定时任务触发 (00:00)');
  const yesterday = getYesterdayLocal();
  await summarizeDate(yesterday);
}

(async function main() {
  loadDotEnv();
  log('night-dreaming 启动 (v2 — 6 步流水线)');
  log(`模型: ${process.env.ANTHROPIC_MODEL || DEFAULT_MODEL}`);
  log(`端点: ${process.env.ANTHROPIC_BASE_URL_2 || '(未配置)'}`);

  if (process.argv.includes('--test')) {
    log('=== TEST 模式：立即跑 catch-up 后退出 ===');
    try {
      await catchUp();
      log('TEST 完成');
      process.exit(0);
    } catch (e) {
      logErr('TEST 失败:', e);
      process.exit(1);
    }
  }

  if (process.argv.includes('--force-yesterday')) {
    const y = getYesterdayLocal();
    log(`=== FORCE 模式：强制重跑 ${y} ===`);
    try {
      const state = loadState();
      state.history = state.history.filter((d) => d !== y);
      state.lastSummarizedDate = null;
      if (state.pipelineState && state.pipelineState[y]) {
        delete state.pipelineState[y];
      }
      saveState(state);
      await summarizeDate(y);
      log('FORCE 完成');
      process.exit(0);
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

  log(`已调度: 每天本地 00:00:00 触发 (cron: ${CRON_EXPR})`);
  log('按 Ctrl+C 停止；PM2 会自动拉起');
})();
