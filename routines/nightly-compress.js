#!/usr/bin/env node
/**
 * 夜间记忆压缩脚本
 * 将每日记忆压缩为长期记忆摘要
 */

const fs = require('fs');
const path = require('path');

// 默认今天
const today = process.argv[2] || new Date().toISOString().split('T')[0];

const DAILY_DIR = path.join(__dirname, '..', 'memory', 'daily');
const LONG_TERM_FILE = path.join(__dirname, '..', 'memory', 'LONG-TERM.md');

const dailyFile = path.join(DAILY_DIR, `${today}.md`);

// 检查目标文件是否存在
if (!fs.existsSync(dailyFile)) {
  console.error(`[${today}] 每日记忆文件不存在: ${dailyFile}`);
  process.exit(1);
}

// 读取每日记忆
const dailyContent = fs.readFileSync(dailyFile, 'utf-8');

// 读取长期记忆
let longTermContent = '';
if (fs.existsSync(LONG_TERM_FILE)) {
  longTermContent = fs.readFileSync(LONG_TERM_FILE, 'utf-8');
}

// 检查今日是否已存在记录
if (longTermContent.includes(`## ${today}\n`) || longTermContent.includes(`## ${today} `)) {
  console.log(`[${today}] 今日记忆已存在于长期记忆，跳过`);
  process.exit(0);
}

// 解析每日记忆，提取关键信息
const lines = dailyContent.split('\n');
const summaryLines = [];
let currentSection = '';
let inImportant = false;
let projectLines = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];

  // 追踪当前章节
  if (line.startsWith('## ')) {
    currentSection = line.substring(3).trim();
    if (currentSection === '今日重要事项' || currentSection === '重要事项') {
      inImportant = true;
    } else if (currentSection === '项目信息') {
      inImportant = false;
    }
    continue;
  }

  // 跳过标题行
  if (line.startsWith('# ') || line.startsWith('## ')) {
    continue;
  }

  // 提取重要事项
  if (inImportant) {
    const trimmed = line.trim();
    if (trimmed) {
      // 去掉列表标记
      const content = trimmed.replace(/^[-*]\s*/, '').trim();
      if (content) {
        summaryLines.push(content);
      }
    }
  }

  // 提取项目信息（前5行）
  if (currentSection === '项目信息' && projectLines.length < 5) {
    const trimmed = line.trim();
    if (trimmed) {
      const content = trimmed.replace(/^[-*]\s*/, '').trim();
      if (content && !content.startsWith('#')) {
        projectLines.push(content);
      }
    }
  }
}

// 合并摘要
const summaryParts = [];
if (summaryLines.length > 0) {
  summaryParts.push(summaryLines.join('；'));
}
if (projectLines.length > 0) {
  summaryParts.push('项目：' + projectLines.join('、'));
}

const summary = summaryParts.join('。');

// 截断至200字
const truncatedSummary = summary.length > 200
  ? summary.substring(0, 197) + '...'
  : summary;

// 构建新记录
const newRecord = `## ${today}\n\n${truncatedSummary}\n\n`;

// 追加到长期记忆头部
const newLongTermContent = longTermContent
  ? newRecord + longTermContent
  : '# 记忆系统\n\n' + newRecord + longTermContent;

fs.writeFileSync(LONG_TERM_FILE, newLongTermContent, 'utf-8');

console.log(`[${today}] 记忆压缩完成`);
console.log(`摘要: ${truncatedSummary}`);
