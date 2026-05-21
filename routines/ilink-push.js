#!/usr/bin/env node
// 直接通过 ilink API 推送文本到微信（无需 AI 会话）
// 用法: node ilink-push.js <message>

const https = require('https');

const TOKEN = 'de5f9c176f15@im.bot:0600001d6f9e1b7719285050639e8cf8d1ec7a';
const USER_ID = 'o9cq80_CXQErTvxR1X2lkE46t7z0@im.wechat';

function post(path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const url = new URL(path, 'https://ilinkai.weixin.qq.com');
    const options = {
      hostname: url.hostname,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${TOKEN}`,
        'Content-Length': Buffer.byteLength(data),
      },
    };
    const req = https.request(options, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function getRid() {
  const r = await post('/cgi-bin/webpush/get_rid', {
    msg: process.argv.slice(2).join(' ') || '测试消息',
    to_username: USER_ID,
  });
  console.log('get_rid:', r.status, r.body);
  return JSON.parse(r.body);
}

async function send() {
  const { rid } = await getRid();
  if (!rid) { console.error('无法获取 rid'); process.exit(1); }
  const r = await post('/cgi-bin/webpush/send', {
    rid,
    to_username: USER_ID,
    opcode: 9,
  });
  console.log('send:', r.status, r.body);
}

getRid().then(r => {
  console.log('Result:', JSON.stringify(r, null, 2));
}).catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});