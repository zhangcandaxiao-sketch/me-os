/**
 * lib/state.js
 * 状态管理：.state.json 加载/保存、pipeline-state 跟踪。
 */

const fs = require('fs');
const path = require('path');

const STATE_FILE = path.join(__dirname, '..', '.state.json');

function loadState() {
  if (!fs.existsSync(STATE_FILE)) {
    return {
      lastSummarizedDate: null,
      history: [],
      lastRunAt: null,
      lastError: null,
      pipelineState: {},
    };
  }
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    if (!s.pipelineState) s.pipelineState = {};
    return s;
  } catch (e) {
    return {
      lastSummarizedDate: null,
      history: [],
      lastRunAt: null,
      lastError: null,
      pipelineState: {},
    };
  }
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf-8');
}

function getPipelineState(state, dateStr) {
  if (!state.pipelineState[dateStr]) {
    state.pipelineState[dateStr] = {
      startedAt: null,
      completedAt: null,
      steps: {},
      metrics: {
        topics: 0,
        conflicts: 0,
        autoFixed: 0,
        pendingVerify: 0,
        longTermWrites: 0,
      },
      lastError: null,
    };
  }
  return state.pipelineState[dateStr];
}

function markStep(pipelineState, stepName, status, extra = {}) {
  pipelineState.steps[stepName] = { status, ...extra };
}

function setMetric(pipelineState, key, value) {
  pipelineState.metrics[key] = value;
}

module.exports = {
  STATE_FILE,
  loadState,
  saveState,
  getPipelineState,
  markStep,
  setMetric,
};
