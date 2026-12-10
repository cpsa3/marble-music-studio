#!/usr/bin/env node
/**
 * Fast V6 Visual Contact-Sheet Pre-Flight Sampler (`npm run shots -- --song summer-breeze`).
 *
 * Captures 8 crisp frames across a song's highlight clip (plus opening badge frame) in ~6 seconds
 * via headless Chrome WebGL so you can inspect lighting, 24° perspective, pegs, VSM shadows,
 * and badge framing BEFORE committing GPU time to full 60fps MP4 rendering!
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import ffmpegStatic from 'ffmpeg-static';
import { resolveGenerationProfile } from '../engine/config/modeRegistry.js';
import { parseLrc } from '../engine/audio/audioAnalyzer.js';
import { recommendStylesForSong } from '../engine/planner/styleRecommender.js';
import { findGoldenHighlightClip } from '../engine/planner/highlightDetector.js';
import {
  DEFAULT_DEMO_SLUG,
  resolveSongPackage,
  resolveFfmpegBin,
  resolveChromeBin,
  resolveVaultDir,
} from '../engine/config/vaultConfig.mjs';
import { startStudioServer } from './studioServer.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
let song = DEFAULT_DEMO_SLUG;
let vaultDir = null;
let spanMode = 'clip'; // clip | full
let directorMode = null;
let styleArg = null;
let carrierArg = null;
let aspect = null;
let explicitStart = null;
let explicitDur = null;
let explicitOutDir = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--song' && args[i + 1]) song = args[++i];
  if (args[i] === '--vault' && args[i + 1]) vaultDir = args[++i];
  if (args[i] === '--mode' && args[i + 1]) directorMode = args[++i];
  if (args[i] === '--style' && args[i + 1]) styleArg = args[++i];
  if (args[i] === '--carrier' && args[i + 1]) carrierArg = args[++i];
  if (args[i] === '--aspect' && args[i + 1]) aspect = args[++i];
  if (args[i] === '--start' && args[i + 1]) explicitStart = parseFloat(args[++i]);
  if (args[i] === '--duration' && args[i + 1]) explicitDur = parseFloat(args[++i]);
  if (args[i] === '--out-dir' && args[i + 1]) explicitOutDir = path.resolve(process.cwd(), args[++i]);
  if (args[i] === '--clip') {
    const next = args[i + 1];
    if (next && !next.startsWith('-') && Number.isFinite(Number(next)) && Number(next) > 0) {
      spanMode = 'auto-clip';
      explicitDur = parseFloat(args[++i]);
    } else {
      spanMode = 'clip';
    }
  }
  if (args[i] === '--auto-clip') spanMode = 'auto-clip';
  if (args[i] === '--full') spanMode = 'full';
}

const activeVault = resolveVaultDir(ROOT_DIR, vaultDir);
const pkg = resolveSongPackage(song, { rootDir: ROOT_DIR, vaultDir: activeVault ?? false });
const songDir = pkg.dir;
const songMeta = pkg.meta;
const ffmpegPath = resolveFfmpegBin(ffmpegStatic, ROOT_DIR);
if (styleArg === 'auto') {
  const chartObj = JSON.parse(fs.readFileSync(path.join(songDir, songMeta.chartFile || 'chart.json'), 'utf8'));
  const lrcPath = songMeta.lyricsFile ? path.join(songDir, songMeta.lyricsFile) : null;
  const lrcTxt = lrcPath && fs.existsSync(lrcPath) ? fs.readFileSync(lrcPath, 'utf8') : '';
  const rec = recommendStylesForSong({
    title: songMeta.title || song,
    artist: songMeta.artist || '',
    chart: chartObj,
    lyrics: lrcTxt ? parseLrc(lrcTxt, chartObj.duration) : [],
    duration: chartObj.duration,
  });
  if (rec.best) {
    styleArg = rec.best.styleId;
    console.log(`[Shots Auto-Style] "${song}" -> [${rec.best.code}] ${rec.best.name} (${styleArg}, ${rec.best.matchScore}/100)`);
  }
}

const profile = resolveGenerationProfile({ mode: directorMode || undefined, style: styleArg || undefined, carrier: carrierArg || undefined, aspect });
const { width: stageW, height: stageH, aspect: stageAspect } = profile.stage;
const modeSlug = profile.mode.replace(/[^a-z0-9]+/g, '_');
const outDir = explicitOutDir || path.join(ROOT_DIR, '.cache', `shots_v6_${song}_${modeSlug}_${stageW}x${stageH}_${spanMode}`);
fs.mkdirSync(outDir, { recursive: true });

const { server, port } = await startStudioServer({ rootDir: ROOT_DIR, vaultDir: activeVault ?? false });
const chromeArgs = [
  '--headless=new',
  '--use-gl=angle',
  ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--no-sandbox',
];
const chromeExe = resolveChromeBin(ROOT_DIR);
let browser;
try {
  browser = await chromium.launch({
    executablePath: chromeExe,
    headless: true,
    args: chromeArgs,
  });
} catch (err) {
  server.close();
  throw new Error(
    `Failed to launch headless Chrome/Chromium (${err?.message || err}). ` +
    'Install Chrome/Chromium, set CHROME_BIN=/path/to/chrome in .env.local, or run "npx playwright-core install chromium".'
  );
}

try {
  const ctx = await browser.newContext({ viewport: { width: stageW, height: stageH }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

  const q = new URLSearchParams({ render: '1', song, mode: profile.mode, aspect: stageAspect, carrier: profile.carrierType });
  await page.goto(`http://127.0.0.1:${port}/web/?${q.toString()}`, { waitUntil: 'domcontentloaded' });
  const meta = await page.evaluate(async () => await window.__studioReady);
  if (errs.length) throw new Error(`Page errors: ${errs.join(' | ')}`);

  let startSec = explicitStart;
  let durSec = explicitDur;
  if (spanMode === 'auto-clip') {
    const chartObj = JSON.parse(fs.readFileSync(path.join(songDir, songMeta.chartFile || 'chart.json'), 'utf8'));
    const lrcPath = songMeta.lyricsFile ? path.join(songDir, songMeta.lyricsFile) : null;
    const lrcTxt = lrcPath && fs.existsSync(lrcPath) ? fs.readFileSync(lrcPath, 'utf8') : '';
    const autoWin = findGoldenHighlightClip({
      chart: chartObj,
      lyrics: lrcTxt ? parseLrc(lrcTxt, chartObj.duration) : [],
      duration: chartObj.duration,
      targetDuration: durSec ?? 45.0,
    });
    startSec = startSec ?? autoWin.start;
    durSec = autoWin.duration;
    console.log(`[Shots Auto-Clip] ${startSec.toFixed(2)}s..${(startSec + durSec).toFixed(2)}s (${autoWin.rationale})`);
  } else {
    startSec = startSec ?? (spanMode === 'clip' ? (songMeta.highlight?.start ?? 60) : 0);
    durSec = durSec ?? (spanMode === 'clip' ? (songMeta.highlight?.duration ?? 40) : meta.duration);
  }
  startSec = Math.max(0, Math.min(startSec, Math.max(0, meta.duration - 0.5)));
  durSec = Math.min(durSec, Math.max(0.5, meta.duration - startSec));
  const clipOpts = spanMode !== 'full' ? { clipStart: startSec, clipDur: durSec } : null;

  // 8 timestamps: frame 0 (+0.5s with badge visible!) + 7 evenly spaced moments across the span
  const openOffset = Math.min(0.5, durSec * 0.12);
  const tailMargin = Math.min(2.0, durSec * 0.15);
  const sampleSpan = Math.max(0.1, durSec - tailMargin);
  const times = [startSec + openOffset];
  for (let k = 1; k < 8; k++) {
    times.push(startSec + sampleSpan * (k / 7));
  }

  for (let i = 0; i < times.length; i++) {
    const b64 = await page.evaluate(({ t, opts }) => {
      window.__renderFrameAt(t, opts);
      return document.getElementById('marble-canvas').toDataURL('image/jpeg', 0.93).slice(23);
    }, { t: times[i], opts: clipOpts });
    fs.writeFileSync(path.join(outDir, `shot_${String(i).padStart(2, '0')}.jpg`), Buffer.from(b64, 'base64'));
  }

  const tileW = stageW > stageH ? 480 : 360;
  const sheetPath = path.join(outDir, 'sheet_4x2.jpg');
  execFileSync(ffmpegPath, [
    '-y', '-loglevel', 'error',
    '-framerate', '1', '-i', path.join(outDir, 'shot_%02d.jpg'),
    '-vf', `scale=${tileW}:-1,tile=4x2`, '-frames:v', '1', '-q:v', '2', sheetPath,
  ]);
  console.log(`[Shots] Captured 8 frames (${song}, ${profile.mode} @ ${stageW}x${stageH}, ${spanMode}) -> ${sheetPath}`);
  console.log(`[Shots] Opening frame (+0.5s) -> ${path.join(outDir, 'shot_00.jpg')}`);
} finally {
  await browser.close();
  server.close();
}
