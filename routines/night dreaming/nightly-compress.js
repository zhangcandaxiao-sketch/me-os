#!/usr/bin/env node
/**
 * nightly-compress.js
 *
 * 转发脚本：把对 routines/nightly-compress.js 的调用转发到 routines/night dreaming/night-dreaming.js
 * 解决 .claude/scheduled_tasks.json 中 cron 任务引用的脚本名与实际不符的问题。
 *
 * 行为：与 night-dreaming.js 完全等价。
 */

const { spawn } = require('child_process');
const path = require('path');

const TARGET = path.join(__dirname, 'night-dreaming.js');

const args = process.argv.slice(2);
const child = spawn(process.execPath, [TARGET, ...args], {
  stdio: 'inherit',
  cwd: path.dirname(TARGET),
});

child.on('exit', (code) => process.exit(code || 0));
child.on('error', (e) => {
  console.error('nightly-compress.js 转发失败:', e);
  process.exit(1);
});
