#!/usr/bin/env node
// 日报发送脚本：通过 cc-connect AI 会话发到微信
// 用法: node send-daily-log.js [YYYY-MM-DD]

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const MEOS_ROOT = 'E:/Desktop/me-os';
const memoryDir = path.join(MEOS_ROOT, 'memory', 'daily');

function getYesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

const date = process.argv[2] || getYesterday();
const filePath = path.join(memoryDir, `${date}.md`);

if (!fs.existsSync(filePath)) {
  console.error(`[${date}] 每日记忆文件不存在: ${filePath}`);
  process.exit(1);
}

const content = fs.readFileSync(filePath, 'utf8');
const lines = content.split('\n').map(l => l.trim()).filter(l => l);

const sections = [];
let currentSection = null;

for (const line of lines) {
  if (line.startsWith('## ')) {
    currentSection = line.replace('## ', '');
    sections.push({ title: currentSection, items: [] });
  } else if (currentSection && (line.startsWith('- ') || line.startsWith('* '))) {
    sections[sections.length - 1].items.push(line.slice(2));
  }
}

async function sendMsg(text) {
  return new Promise((resolve) => {
    const proc = spawn('cc-connect', ['send', '-m', text, '-p', 'my-project'], {
      shell: true,
      stdio: 'inherit',
    });
    proc.on('close', (code) => {
      console.log(code === 0 ? `发送成功` : `发送失败 exit ${code}`);
      setTimeout(resolve, 1500);
    });
  });
}

async function main() {
  const nonEmptySections = sections.filter(s => s.items.length > 0);
  console.log(`[${date}] 开始发送日报，共 ${nonEmptySections.length} 个板块...`);

  await sendMsg(`【${date} 日报】`);

  let itemCount = 0;
  for (const sec of nonEmptySections) {
    for (const item of sec.items) {
      await sendMsg(`• ${item}`);
      itemCount++;
    }
  }

  await sendMsg('—— Clawdia 日报完毕');
  console.log(`发送完成，共 ${itemCount} 条`);
}

main();