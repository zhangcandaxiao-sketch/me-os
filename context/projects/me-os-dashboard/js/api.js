// API client for me-os-server
const BASE = 'http://localhost:3000/api';

async function apiFetch(path, options = {}) {
  const res = await fetch(BASE + path, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

const fileApi = {
  list: (category) => apiFetch(`/files/list/${category}`),
  read: (category, filename) => apiFetch(`/files/read/${category}/${filename}`),
  write: (category, filename, content) =>
    apiFetch(`/files/write/${category}/${filename}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    }),
  readCloud: () => apiFetch('/files/read/cloud'),
  writeCloud: (content) =>
    apiFetch('/files/write/cloud', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    }),
};

const mcpApi = {
  list: () => apiFetch('/mcp/list'),
  add: (name, command) =>
    apiFetch('/mcp/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, command }),
    }),
  remove: (name) =>
    apiFetch('/mcp/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),
};

function createTerminalWs() {
  return new WebSocket('ws://localhost:3000/terminal');
}