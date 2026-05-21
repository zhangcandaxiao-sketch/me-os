import express from 'express';
import { spawn } from 'child_process';
import os from 'os';

const router = express.Router();

// Get installed MCP servers list via claude mcp
router.get('/list', (req, res) => {
  const proc = spawn('claude', ['mcp', 'list'], {
    shell: true,
    env: { ...process.env, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' }
  });

  let stdout = '';
  let stderr = '';

  proc.stdout.on('data', (d) => { stdout += d; });
  proc.stderr.on('data', (d) => { stderr += d; });

  proc.on('close', (code) => {
    if (code === 0) {
      res.json({ ok: true, output: stdout.trim() });
    } else {
      res.status(500).json({ error: stderr || `Exit code ${code}` });
    }
  });
});

// Add MCP server: claude mcp add <name> <command>
router.post('/add', (req, res) => {
  const { name, command } = req.body;
  if (!name || !command) {
    return res.status(400).json({ error: 'name and command required' });
  }

  const args = ['mcp', 'add', name, ...command.split(' ')];
  const proc = spawn('claude', args, {
    shell: true,
    env: { ...process.env, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' }
  });

  let stdout = '';
  let stderr = '';

  proc.stdout.on('data', (d) => { stdout += d; });
  proc.stderr.on('data', (d) => { stderr += d; });

  proc.on('close', (code) => {
    if (code === 0) {
      res.json({ ok: true, output: stdout.trim() });
    } else {
      res.status(500).json({ error: stderr || `Exit code ${code}` });
    }
  });
});

// Remove MCP server
router.post('/remove', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });

  const proc = spawn('claude', ['mcp', 'remove', name], {
    shell: true,
    env: { ...process.env, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' }
  });

  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d; });
  proc.on('close', (code) => {
    if (code === 0) {
      res.json({ ok: true });
    } else {
      res.status(500).json({ error: stderr || `Exit code ${code}` });
    }
  });
});

export { router as mcpRouter };
