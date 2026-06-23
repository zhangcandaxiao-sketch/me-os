const path = require('path');

/**
 * theo-digest 的 PM2 配置（v3：双进程）
 *
 * 两个 app 共用 theo-digest.js，靠 process.argv 区分：
 *   - theo-digest-runner：每天 0:30 跑 → 抓 RSS + LLM 整理 + 写 Output/digest/<date>.md
 *   - theo-digest-pusher：每天 7:30 跑 → 读当日 digest → POST 飞书 webhook
 *
 * 启动:
 *   pm2 start ecosystem.config.cjs
 *   pm2 save
 * 状态:
 *   pm2 list
 *   pm2 logs theo-digest-runner
 *   pm2 logs theo-digest-pusher
 * 手动触发:
 *   pm2 trigger theo-digest-runner
 *   pm2 trigger theo-digest-pusher
 */
const LOGS_DIR = path.join(__dirname, 'logs');

module.exports = {
  apps: [
    {
      name: 'theo-digest-runner',
      script: 'theo-digest.js',
      // 完整流程：抓取 + 整理 + 写 digest（不主动推，靠 pusher 7:30 推）
      cron_restart: '30 0 * * *',
      autorestart: false, // cron 触发模式，跑完即停
      max_memory_restart: '500M',
      env: { TZ: 'Asia/Shanghai' },
      out_file: path.join(LOGS_DIR, 'theo-digest-runner-out.log'),
      error_file: path.join(LOGS_DIR, 'theo-digest-runner-err.log'),
      merge_logs: true,
    },
    {
      name: 'theo-digest-pusher',
      script: 'theo-digest.js',
      args: '--push-only', // 只推送，不抓不整理
      cron_restart: '30 7 * * *',
      autorestart: false,
      max_memory_restart: '500M',
      env: { TZ: 'Asia/Shanghai' },
      out_file: path.join(LOGS_DIR, 'theo-digest-pusher-out.log'),
      error_file: path.join(LOGS_DIR, 'theo-digest-pusher-err.log'),
      merge_logs: true,
    },
  ],
};
