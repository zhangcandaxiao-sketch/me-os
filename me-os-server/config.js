import path from 'path';
import { fileURLToPath } from 'url';

export const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const MEOS_ROOT = process.env.MEOS_ROOT || 'E:/Desktop/me-os';
export const CONTEXT_DIR  = path.join(MEOS_ROOT, 'context');
export const INSTRUCTIONS_DIR = path.join(MEOS_ROOT, 'instructions');
export const MEMORY_DIR   = path.join(MEOS_ROOT, 'memory');
export const ROUTINES_DIR = path.join(MEOS_ROOT, 'routines');
export const SKILLS_DIR  = path.join(MEOS_ROOT, 'skills');