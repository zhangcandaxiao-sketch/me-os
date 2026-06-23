// PM2 配置 — night-dreaming
// 启动: pm2 start night-dreaming-ecosystem.config.cjs
// 开机自启: pm2 save && pm2-startup install

const path = require('path');

module.exports = {
  apps: [
    {
      name: 'night-dreaming',
      script: path.join(__dirname, 'night-dreaming.js'),
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      out_file: path.join(__dirname, 'night-dreaming-out.log'),
      err_file: path.join(__dirname, 'night-dreaming-err.log'),
      merge_logs: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
