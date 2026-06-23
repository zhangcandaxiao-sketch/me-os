#!/usr/bin/env node
/**
 * time-ping.js - 每5分钟通过 lark-cli 发送当前时间
 * 使用 node-cron 定时调度，pm2 管理进程
 */

const cron = require('node-cron');
const { exec } = require('child_process');

const CHAT_ID = 'oc_ba8fb2e276badb229fb399ed6e24fd25';

function getCurrentTime() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
}

function sendTime() {
  const timeStr = getCurrentTime();
  console.log(`[${timeStr}] 发送时间戳...`);

  const cmd = `lark-cli im +messages-send --chat-id "${CHAT_ID}" --text "🕐 ${timeStr}" --as bot`;
  exec(cmd, { env: { ...process.env, LARK_CLI_NO_PROXY: '1' } }, (err, stdout, stderr) => {
    if (err) {
      console.error(`[${timeStr}] 发送失败:`, err.message);
      return;
    }
    console.log(`[${timeStr}] 发送成功`);
  });
}

// 测试模式：直接运行 --test 立即执行一次并退出
if (process.argv.includes('--test')) {
  console.log('🧪 测试模式');
  sendTime();
  process.exit(0);
}

// 定时：每10秒钟
cron.schedule('*/10 * * * * *', sendTime);

// 启动
console.log('⏰ 时间戳机器人已启动，每5分钟发送一次');
console.log(`🕐 首次发送: ${getCurrentTime()}`);
console.log('按 Ctrl+C 停止');
console.log('='.repeat(50));

// 立即发送一次
sendTime();