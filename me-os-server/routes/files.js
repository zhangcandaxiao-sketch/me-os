import express from 'express';
import fs from 'fs';
import path from 'path';
import { CONTEXT_DIR, INSTRUCTIONS_DIR, MEMORY_DIR, ROUTINES_DIR, MEOS_ROOT } from '../config.js';

const router = express.Router();

// Supported file categories
const CATEGORIES = {
  context: CONTEXT_DIR,
  instructions: INSTRUCTIONS_DIR,
  memory: MEMORY_DIR,
  routines: ROUTINES_DIR,
};

// List files in a category
router.get('/list/:category', (req, res) => {
  const { category } = req.params;
  const dir = CATEGORIES[category];
  if (!dir) return res.status(400).json({ error: 'Unknown category' });

  try {
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'));
    const items = files.map(f => {
      const fp = path.join(dir, f);
      const stat = fs.statSync(fp);
      return { name: f, size: stat.size, mtime: stat.mtime.toISOString() };
    });
    res.json({ files: items });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Read a file
router.get('/read/:category/:filename', (req, res) => {
  const { category, filename } = req.params;
  const dir = CATEGORIES[category];
  if (!dir) return res.status(400).json({ error: 'Unknown category' });

  const fp = path.join(dir, filename);
  try {
    const content = fs.readFileSync(fp, 'utf8');
    res.json({ content });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Write a file
router.post('/write/:category/:filename', (req, res) => {
  const { category, filename } = req.params;
  const dir = CATEGORIES[category];
  if (!dir) return res.status(400).json({ error: 'Unknown category' });

  const fp = path.join(dir, filename);
  try {
    fs.writeFileSync(fp, req.body.content, 'utf8');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Special: cloud.md
router.get('/read/cloud', (req, res) => {
  const fp = path.join(MEOS_ROOT, 'cloud.md');
  try {
    const content = fs.readFileSync(fp, 'utf8');
    res.json({ content });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/write/cloud', (req, res) => {
  const fp = path.join(MEOS_ROOT, 'cloud.md');
  try {
    fs.writeFileSync(fp, req.body.content, 'utf8');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export { router as fileRouter };
