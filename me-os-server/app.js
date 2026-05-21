import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { fileRouter } from './routes/files.js';
import { mcpRouter } from './routes/mcp.js';
import { terminalRouter } from './routes/terminal.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

const DASHBOARD_ROOT = path.join(__dirname, '..', 'context', 'projects', 'me-os-dashboard');
const XTERM_ROOT = path.join(DASHBOARD_ROOT, 'node_modules', 'xterm', 'lib');
const FIT_ROOT = path.join(DASHBOARD_ROOT, 'node_modules', 'xterm-addon-fit', 'lib');

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ noServer: true });

app.use(express.json());
app.use('/xterm', express.static(XTERM_ROOT));
app.use('/xterm-addon-fit', express.static(FIT_ROOT));
app.use(express.static(DASHBOARD_ROOT));

app.use('/api/files', fileRouter);
app.use('/api/mcp', mcpRouter);

wss.on('connection', (ws) => { terminalRouter(ws); });

server.on('upgrade', (req, socket, head) => {
  if (req.url === '/terminal') {
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  } else {
    socket.destroy();
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(DASHBOARD_ROOT, 'index.html'));
});

server.listen(PORT, () => {
  console.log(`me-os dashboard running at http://localhost:${PORT}`);
});