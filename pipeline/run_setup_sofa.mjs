#!/usr/bin/env node
/**
 * Cross-platform wrapper for `pipeline/setup_sofa.py` (`npm run setup:sofa`).
 * Runs without requiring bash, curl, or unzip on Windows/macOS/Linux.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { resolvePythonBin, resolveVaultDir } from '../engine/config/vaultConfig.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const activeVault = resolveVaultDir(ROOT);
const pyBin = resolvePythonBin(ROOT, activeVault);
if (!pyBin || !fs.existsSync(pyBin)) {
  console.error(
    '[SOFA Setup ERROR] Python interpreter not found. Install Python >= 3.10 or set MARBLE_PYTHON.'
  );
  process.exit(1);
}

const res = spawnSync(
  pyBin,
  [path.join(ROOT, 'pipeline', 'setup_sofa.py'), ...process.argv.slice(2)],
  { stdio: 'inherit', env: { ...process.env, PYTHONUTF8: '1' } }
);
if (res.error) {
  console.error('[SOFA Setup ERROR]', res.error.message);
  process.exit(1);
}
process.exit(res.status ?? 1);
