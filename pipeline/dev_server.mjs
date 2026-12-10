#!/usr/bin/env node
/**
 * Cross-platform zero-Python local Studio dev server (`npm run dev`).
 *
 * Usage:
 *   npm run dev
 *   npm run dev -- --port 8765 --vault ../marble-private-vault
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStudioServer } from './studioServer.mjs';
import { loadMergedCatalog } from '../engine/config/vaultConfig.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

let port = 8765;
let host = '127.0.0.1';
let vaultDir = null;
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--port' && process.argv[i + 1]) port = parseInt(process.argv[++i], 10);
  else if (process.argv[i] === '--host' && process.argv[i + 1]) host = process.argv[++i];
  else if (process.argv[i] === '--vault' && process.argv[i + 1]) vaultDir = process.argv[++i];
}

const srv = await startStudioServer({ rootDir: ROOT_DIR, vaultDir: vaultDir ?? undefined, port, host });
const catalog = loadMergedCatalog({ rootDir: ROOT_DIR, vaultDir: srv.vaultDir ?? false });
const vaultCount = catalog.songs.filter((s) => s.source === 'vault').length;
const demoCount = catalog.songs.filter((s) => s.source === 'demo').length;

console.log(`\nMarble Music Studio Dev Server running at http://${srv.host}:${srv.port}/web/`);
console.log(`  Built-in copyright-free demos: ${demoCount}`);
console.log(`  Mounted Private Vault:         ${srv.vaultDir ? `${srv.vaultDir} (${vaultCount} song(s))` : 'none (set MARBLE_VAULT_DIR or pass --vault <dir>)'}\n`);
