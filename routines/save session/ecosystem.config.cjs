const path = require('path');

module.exports = {
  apps: [{
    name: 'summarize-worker',
    script: path.join(__dirname, 'summarize-worker.js'),
    cwd: __dirname,
    instances: 1,
    autorestart: true,
    watch: false,
    out_file: path.join(__dirname, 'summarize-worker-out.log'),
    err_file: path.join(__dirname, 'summarize-worker-err.log'),
    env: { NODE_ENV: 'production' }
  }]
};
