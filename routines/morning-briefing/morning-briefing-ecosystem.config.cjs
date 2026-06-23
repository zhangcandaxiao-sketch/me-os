// PM2 配置 — morning-briefing
// 启动: pm2 start morning-briefing-ecosystem.config.cjs
// 开机自启: pm2 save && pm2-startup install

const path = require('path');

module.exports = {
  apps: [
    {
      name: 'morning-briefing',
      script: path.join(__dirname, 'morning-briefing.js'),
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      out_file: path.join(__dirname, 'morning-briefing-out.log'),
      err_file: path.join(__dirname, 'morning-briefing-err.log'),
      merge_logs: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
