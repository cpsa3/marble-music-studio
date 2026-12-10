#!/usr/bin/env node
/**
 * Cross-platform wrapper for `pipeline/generate_covers.py` (`npm run covers`).
 *
 * Resolves the active Python interpreter (`.venv`, Vault `.venv`, `MARBLE_PYTHON`, or PATH)
 * and FFmpeg binary (`FFMPEG_BIN`, `.env.local`, `ffmpeg-static`, or PATH) uniformly across
 * macOS, Linux, and Windows.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import ffmpegStatic from 'ffmpeg-static';
import {
  resolveVaultDir,
  resolvePythonBin,
  hasPythonModules,
  resolveFfmpegBin,
} from '../engine/config/vaultConfig.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const passArgs = process.argv.slice(2);
let cliVault = null;
for (let i = 0; i < passArgs.length; i++) {
  if (passArgs[i] === '--vault' && passArgs[i + 1]) {
    cliVault = passArgs[++i];
  }
}

const activeVault = resolveVaultDir(ROOT, cliVault);
const pyBin = resolvePythonBin(ROOT, activeVault);
if (!pyBin || !fs.existsSync(pyBin)) {
  console.error(
    '[Covers ERROR] Python interpreter not found. Set MARBLE_PYTHON or install core deps:\n' +
    '  macOS/Linux: python3 -m venv .venv && .venv/bin/pip install -r pipeline/requirements-core.txt\n' +
    '  Windows:     python -m venv .venv && .venv\\Scripts\\pip install -r pipeline/requirements-core.txt'
  );
  process.exit(1);
}

if (!hasPythonModules(pyBin, ['numpy', 'PIL'])) {
  console.error(
    `[Covers ERROR] Python at "${pyBin}" is missing required packages (numpy, Pillow).\n` +
    'Install lightweight core deps (zero PyTorch):\n' +
    '  macOS/Linux: python3 -m venv .venv && .venv/bin/pip install -r pipeline/requirements-core.txt\n' +
    '  Windows:     python -m venv .venv && .venv\\Scripts\\pip install -r pipeline/requirements-core.txt'
  );
  process.exit(1);
}

const ffmpegPath = resolveFfmpegBin(ffmpegStatic, ROOT);
const env = { ...process.env, PYTHONUTF8: '1' };
if (ffmpegPath) env.FFMPEG_BIN = ffmpegPath;

const res = spawnSync(
  pyBin,
  [path.join(ROOT, 'pipeline', 'generate_covers.py'), ...passArgs],
  { stdio: 'inherit', env }
);
if (res.error) {
  console.error('[Covers ERROR]', res.error.message);
  process.exit(1);
}
process.exit(res.status ?? 1);
