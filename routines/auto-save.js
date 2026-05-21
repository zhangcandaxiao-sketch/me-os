#!/usr/bin/env node
/**
 * auto-save.js - 会话自动保存脚本
 * 用法: node auto-save.js "会话文本" 或 pipe 输入: cat session.txt | node auto-save.js
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// 获取今日日期
function getToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 获取当前时间 HH:MM
function getCurrentTime() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

// 获取 memory/daily 目录路径
function getDailyMemoryPath() {
  return path.join(__dirname, '..', 'memory', 'daily');
}

// 确保目录存在
function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

// 解析会话文本，提取关键信息
function parseSession(sessionText) {
  const result = {
    importantMatters: [],
    projectUpdates: [],
    todos: [],
    decisions: []
  };

  if (!sessionText || sessionText.trim().length === 0) {
    return result;
  }

  const lines = sessionText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

  // 简单模式匹配 - 提取以特定关键词开头的行
  const importantPatterns = [
    /^重要[：:]/, /^关键[：:]/, /^紧急[：:]/, /^必须[：:]/, /^今日.*?[:：]/,
    /^[●○◐◉▪▫]\s*/, /^[-*]\s*/, /^[\d][\.、]\s*/
  ];

  const todoPatterns = [
    /^待办/, /^TODO/, /^任务/, /^计划/, /^\[ \]/, /^\[x\]/, /^\[X\]/, /将.*/
  ];

  const projectPatterns = [
    /项目/, /开发/, /实现/, /代码/, /功能/, /模块/, /修复/, /更新/
  ];

  const decisionPatterns = [
    /^决定/, /^决策/, /决定：/, /决策：/, /^结论/, /最终方案/, /采用/
  ];

  const content = sessionText;

  // 提取待办项 [ ] 或 [x]
  const todoMatches = content.match(/\[.?]\s*[^[\n]*/g);
  if (todoMatches) {
    todoMatches.forEach(t => {
      const cleaned = t.replace(/\[.?]\s*/, '').trim();
      if (cleaned.length > 0 && cleaned.length < 200) {
        result.todos.push(cleaned);
      }
    });
  }

  // 提取以 - 或 * 开头的列表项
  const listMatches = content.match(/^[-*]\s*.+/gm);
  if (listMatches) {
    listMatches.forEach(item => {
      const text = item.replace(/^[-*]\s*/, '').trim();
      if (text.length > 0 && text.length < 300) {
        if (text.includes('[') && text.includes(']')) {
          // 可能是待办
          if (!result.todos.includes(text)) {
            result.todos.push(text);
          }
        } else if (text.match(/进行中|完成|进行|开发|实现|修复|更新/)) {
          if (!result.projectUpdates.includes(text)) {
            result.projectUpdates.push(text);
          }
        } else if (!result.importantMatters.includes(text)) {
          result.importantMatters.push(text);
        }
      }
    });
  }

  // 提取包含项目关键词的句子
  const sentences = content.split(/[。！？\n]/);
  sentences.forEach(s => {
    s = s.trim();
    if (s.length > 5 && s.length < 200) {
      projectPatterns.forEach(p => {
        if (p.test(s) && !result.projectUpdates.includes(s)) {
          result.projectUpdates.push(s);
        }
      });
    }
  });

  // 限制每个类别最多5条
  result.importantMatters = result.importantMatters.slice(0, 5);
  result.projectUpdates = result.projectUpdates.slice(0, 5);
  result.todos = result.todos.slice(0, 5);

  return result;
}

// 格式化摘要为 markdown
function formatSummary(data) {
  const time = getCurrentTime();
  let md = `## ${time} 对话摘要\n\n`;

  if (data.importantMatters.length > 0) {
    md += `### 今日重要事项\n`;
    data.importantMatters.forEach(item => {
      md += `- ${item}\n`;
    });
    md += '\n';
  }

  if (data.projectUpdates.length > 0) {
    md += `### 项目动态\n`;
    data.projectUpdates.forEach(item => {
      md += `- ${item}\n`;
    });
    md += '\n';
  }

  if (data.todos.length > 0) {
    md += `### 待办\n`;
    data.todos.forEach(item => {
      md += `- ${item}\n`;
    });
    md += '\n';
  }

  return md;
}

// 保存到每日记忆文件
function saveToDailyMemory(summary) {
  const today = getToday();
  const dailyDir = getDailyMemoryPath();
  const filePath = path.join(dailyDir, `${today}.md`);

  ensureDir(dailyDir);

  if (fs.existsSync(filePath)) {
    // 文件存在，在头部插入新记录
    let existingContent = fs.readFileSync(filePath, 'utf-8');

    // 检查是否已有今天的记录（通过时间戳判断）
    const timeMarker = `## ${getCurrentTime().split(':')[0]}:`;

    // 在第一个 ## 标题后插入新内容
    const firstHeaderMatch = existingContent.match(/^## .+$/m);
    if (firstHeaderMatch) {
      const insertPos = existingContent.indexOf(firstHeaderMatch[0]);
      const newContent = existingContent.slice(0, insertPos) +
                        summary + '\n' +
                        existingContent.slice(insertPos);
      fs.writeFileSync(filePath, newContent, 'utf-8');
    } else {
      // 没有找到 ## 标题，就在开头插入
      fs.writeFileSync(filePath, summary + '\n' + existingContent, 'utf-8');
    }
  } else {
    // 新建文件
    const header = `# ${today} 每日记忆\n\n`;
    fs.writeFileSync(filePath, header + summary, 'utf-8');
  }
}

// 主函数
function main() {
  let sessionText = '';

  // 优先从命令行参数读取
  const args = process.argv.slice(2);
  if (args.length > 0) {
    sessionText = args.join(' ');
  } else {
    // 从 stdin 读取
    const stdin = process.stdin;
    if (stdin.isTTY) {
      console.error('用法: node auto-save.js "会话文本"');
      console.error('   或: cat session.txt | node auto-save.js');
      process.exit(1);
    }

    // 非阻塞读取 stdin
    process.stdin.setEncoding('utf-8');
    let chunk = '';
    stdin.on('data', (data) => {
      chunk += data;
    });
    stdin.on('end', () => {
      sessionText = chunk;
      execute();
    });
    return;
  }

  execute();

  function execute() {
    if (!sessionText || sessionText.trim().length === 0) {
      console.error('错误: 没有提供会话文本');
      process.exit(1);
    }

    // 限制输入长度（防止过大输入）
    if (sessionText.length > 100000) {
      sessionText = sessionText.slice(0, 100000);
    }

    const parsed = parseSession(sessionText);
    const summary = formatSummary(parsed);

    // 计算字数
    const charCount = summary.replace(/[#\n\s]/g, '').length;
    if (charCount > 300) {
      console.warn('警告: 摘要超过300字限制，将进行截断');
    }

    saveToDailyMemory(summary);

    console.log('已保存到:', path.join(getDailyMemoryPath(), `${getToday()}.md`));
    console.log('\n--- 摘要内容 ---');
    console.log(summary);
  }
}

// 运行
main();