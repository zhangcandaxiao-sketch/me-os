const path = require('path');

module.exports = {
  apps: [{
    name: 'time-ping',
    script: path.join(__dirname, 'time-ping.js'),
    cwd: __dirname,
    instances: 1,
    autorestart: true,
    watch: false,
    out_file: path.join(__dirname, 'time-ping-out.log'),
    err_file: path.join(__dirname, 'time-ping-err.log'),
    env: {
      NODE_ENV: 'production',
      LARK_CLI_NO_PROXY: '1'
    }
  }]
};