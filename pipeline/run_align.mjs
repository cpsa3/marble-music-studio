#!/usr/bin/env node
/**
 * One-command Demucs Stem Separation + SOFA Mandarin Singing Forced Alignment Runner.
 *
 * Usage:
 *   npm run align -- --song summer-breeze
 *   npm run align -- --vault ../marble-private-vault --song <slug> --force-stems
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import ffmpegStatic from 'ffmpeg-static';
import {
  DEFAULT_DEMO_SLUG,
  resolveSongPackage,
  resolvePythonBin,
  resolveFfmpegBin,
  resolveVaultDir,
} from '../engine/config/vaultConfig.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let song = DEFAULT_DEMO_SLUG;
let vaultDir = null;
let forceStems = false;
let device = 'auto';
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--song' && process.argv[i + 1]) song = process.argv[++i];
  else if (process.argv[i] === '--vault' && process.argv[i + 1]) vaultDir = process.argv[++i];
  else if (process.argv[i] === '--device' && process.argv[i + 1]) device = process.argv[++i];
  else if (process.argv[i] === '--force-stems') forceStems = true;
}

const activeVault = resolveVaultDir(ROOT, vaultDir);
const pyBin = resolvePythonBin(ROOT, activeVault);
if (!pyBin || !fs.existsSync(pyBin)) {
  console.error(
    '[Align ERROR] Python interpreter not found. Set MARBLE_PYTHON or install AI deps:\n' +
    '  uv venv .venv --python 3.11 && uv pip install -r pipeline/requirements-ai.txt'
  );
  process.exit(1);
}

const pkg = resolveSongPackage(song, { rootDir: ROOT, vaultDir: activeVault ?? false });
const songDir = pkg.dir;
const meta = pkg.meta;
const audioPath = path.join(songDir, meta.audioFile || 'audio.mp3');
const lrcPath = path.join(songDir, meta.lyricsFile || 'lyrics.lrc');
const chartPath = path.join(songDir, meta.chartFile || 'chart.json');
const midiPath = path.join(songDir, meta.midiFile || 'melody.mid');

const stemCacheDir = path.join(ROOT, '.cache', 'stems', song);
const vocalsWav = path.join(stemCacheDir, 'stems', 'vocals.wav');
const otherWav = path.join(stemCacheDir, 'stems', 'other.wav');
const pyinCache = path.join(stemCacheDir, 'pyin_cache.npz');
const sofaDir = path.join(ROOT, 'models', 'SOFA');
const ckptDir = path.join(sofaDir, 'ckpt');
const ckptFile = fs.existsSync(ckptDir)
  ? fs.readdirSync(ckptDir).find((f) => f.endsWith('.ckpt'))
  : null;

if (!ckptFile) {
  console.error(`[Align ERROR] SOFA checkpoint missing in ${ckptDir}. Run: npm run setup:sofa`);
  process.exit(1);
}

const ffmpegPath = resolveFfmpegBin(ffmpegStatic, ROOT);
const env = {
  ...process.env,
  PYTHONUTF8: '1',
  TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD: '1',
  ...(ffmpegPath ? { FFMPEG_BIN: ffmpegPath } : {}),
};

// Step 1: Demucs stem separation + pYIN contour cache (skipped automatically if cached!)
if (forceStems || !fs.existsSync(vocalsWav) || !fs.existsSync(pyinCache) || !fs.existsSync(chartPath)) {
  console.log(`[Align] Step 1/2: Running Demucs stem separation & pYIN extraction for "${song}" (device=${device})...`);
  fs.mkdirSync(stemCacheDir, { recursive: true });
  const r1 = spawnSync(
    pyBin,
    [
      path.join(ROOT, 'pipeline', 'separate_stems.py'),
      audioPath,
      '--lrc', lrcPath,
      '--out-chart', chartPath,
      '--out-midi', midiPath,
      '--cache-dir', stemCacheDir,
      '--device', device,
    ],
    { stdio: 'inherit', env }
  );
  if (r1.error) {
    console.error('[Align ERROR]', r1.error.message);
    process.exit(1);
  }
  if (r1.status !== 0) process.exit(r1.status ?? 1);
} else {
  console.log(`[Align] Step 1/2: Reusing cached Demucs stems & pYIN at ${stemCacheDir}`);
}

// Step 2: SOFA Mandarin singing character-level forced alignment + accompaniment lead enrichment
console.log(`[Align] Step 2/2: Running SOFA forced alignment for "${song}"...`);
const sofaWorkDir = path.join(ROOT, '.cache', 'sofa_work', song);
fs.mkdirSync(sofaWorkDir, { recursive: true });
const r2 = spawnSync(
  pyBin,
  [
    path.join(ROOT, 'pipeline', 'align_sofa.py'),
    '--sofa-dir', sofaDir,
    '--ckpt', path.join(ckptDir, ckptFile),
    '--vocals', vocalsWav,
    '--other', otherWav,
    '--lrc', lrcPath,
    '--chart', chartPath,
    '--midi', midiPath,
    '--pyin-cache', pyinCache,
    '--work-dir', sofaWorkDir,
  ],
  { stdio: 'inherit', env }
);
if (r2.error) {
  console.error('[Align ERROR]', r2.error.message);
  process.exit(1);
}
process.exit(r2.status ?? 1);
