// Terminal component for me-os dashboard

let term = null;
let fitAddon = null;
let ws = null;
const history = [];
let historyIdx = -1;

function initTerminal() {
  const container = document.getElementById('terminal-container');

  // Wait for both xterm and FitAddon to be available
  if (typeof window.Terminal === 'undefined' || typeof window.FitAddon === 'undefined') {
    setTimeout(initTerminal, 300);
    return;
  }

  try {
    term = new window.Terminal({
      theme: {
        background: '#0f1117',
        foreground: '#e2e4ef',
        cursor: '#7c6aff',
        selectionBackground: '#7c6aff44',
        black: '#1a1d27',
        brightBlack: '#2a2f45',
        red: '#f87171',
        brightRed: '#fbbf24',
        green: '#4ade80',
        brightGreen: '#4ade80',
        yellow: '#fbbf24',
        brightYellow: '#fde68a',
        blue: '#60a5fa',
        brightBlue: '#93c5fd',
        magenta: '#c4a1ff',
        brightMagenta: '#d8b4fe',
        cyan: '#7ec8e3',
        brightCyan: '#a5f3fc',
        white: '#e2e4ef',
        brightWhite: '#ffffff',
      },
      fontFamily: 'Cascadia Code, Consolas, monospace',
      fontSize: 13,
      lineHeight: 1.4,
      scrollback: 2000,
      cursorBlink: true,
    });

    fitAddon = new window.FitAddon();
    fitAddon.activate(term);
    term.loadAddon(fitAddon);

    term.open(container);
    fitAddon.fit();
  } catch (e) {
    console.error('Terminal init error:', e);
    const label = document.getElementById('connection-label');
    if (label) label.textContent = '终端加载失败';
    return;
  }

  updateStatus(false);
  connectWS();

  window.addEventListener('resize', () => { if (fitAddon) fitAddon.fit(); });

  const input = document.getElementById('terminal-input');
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const cmd = input.value.trim();
      if (!cmd) return;
      history.push(cmd);
      historyIdx = history.length;
      input.value = '';
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(cmd + '\n');
      } else {
        term.writeln('\r\n\x1b[31m未连接到服务器\x1b[0m');
      }
    } else if (e.key === 'ArrowUp') {
      if (historyIdx > 0) { historyIdx--; input.value = history[historyIdx]; }
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      if (historyIdx < history.length - 1) { historyIdx++; input.value = history[historyIdx]; }
      else { historyIdx = history.length; input.value = ''; }
    }
  });

  term.writeln('\x1b[36m⬡ me-os Terminal\x1b[0m');
  term.writeln('\x1b[2m输入命令后按 Enter。\x1b[0m');
  term.writeln('');

  const header = document.getElementById('terminal-panel');
  if (header) {
    header.querySelector('.terminal-header').addEventListener('click', () => {
      header.classList.toggle('collapsed');
      setTimeout(() => { if (fitAddon) fitAddon.fit(); }, 260);
    });
  }
}

function connectWS() {
  try {
    ws = new WebSocket('ws://localhost:3000/terminal');
  } catch (e) {
    if (term) term.writeln('\x1b[31mWebSocket 创建失败\x1b[0m');
    return;
  }

  ws.onopen = () => updateStatus(true);
  ws.onmessage = (e) => { if (term) term.write(e.data); };
  ws.onerror = () => {
    if (term) term.writeln('\x1b[31mWebSocket 错误\x1b[0m');
    updateStatus(false);
  };
  ws.onclose = () => {
    updateStatus(false);
    setTimeout(connectWS, 4000);
  };
}

function updateStatus(online) {
  const dot = document.getElementById('connection-status');
  const label = document.getElementById('connection-label');
  if (!dot || !label) return;
  dot.className = online ? 'status-dot online' : 'status-dot offline';
  label.textContent = online ? '在线' : '离线';
}

window.initTerminal = initTerminal;