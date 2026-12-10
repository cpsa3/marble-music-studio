#!/usr/bin/env node
/**
 * Deterministic 60fps 1080×1920 Offline MP4 Exporter for Marble Music Studio.
 *
 * Usage:
 *   npm run render:clip -- --song summer-breeze
 *   npm run render:full -- --song summer-breeze
 *   node pipeline/render_video.mjs --vault ../marble-private-vault --song <slug> --clip --fps 60
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import ffmpegStatic from 'ffmpeg-static';
import { resolveGenerationProfile } from '../engine/config/modeRegistry.js';
import { parseLrc } from '../engine/audio/audioAnalyzer.js';
import { recommendStylesForSong } from '../engine/planner/styleRecommender.js';
import { findGoldenHighlightClip } from '../engine/planner/highlightDetector.js';
import {
  DEFAULT_DEMO_SLUG,
  resolveSongPackage,
  resolvePythonBin,
  hasPythonModules,
  resolveFfmpegBin,
  resolveChromeBin,
  resolveVaultDir,
} from '../engine/config/vaultConfig.mjs';
import { startStudioServer } from './studioServer.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = {
    song: DEFAULT_DEMO_SLUG,
    vault: null,
    mode: null,
    style: null,
    aspect: null,
    backdrop: null,
    preset: null, // 'clip' | 'full'
    start: null,
    duration: null,
    fps: 60,
    outFile: null,
    coversDir: null,
    crf: 17,
    jpegQuality: 93,
    noSfx: false,
    sfxDb: -19.5,
    noCovers: false,
    skipAudit: false,
    skipQa: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--song' && v !== undefined) { out.song = v; i++; }
    else if (k === '--vault' && v !== undefined) { out.vault = v; i++; }
    else if (k === '--mode' && v !== undefined) { out.mode = v; i++; }
    else if (k === '--style' && v !== undefined) { out.style = v; i++; }
    else if (k === '--carrier' && v !== undefined) { out.carrier = v; i++; }
    else if (k === '--aspect' && v !== undefined) { out.aspect = v; i++; }
    else if (k === '--backdrop' && v !== undefined) { out.backdrop = v; i++; }
    else if (k === '--clip') {
      if (v !== undefined && !v.startsWith('-') && Number.isFinite(Number(v)) && Number(v) > 0) {
        out.preset = 'auto-clip';
        out.duration = parseFloat(v);
        i++;
      } else {
        out.preset = 'clip';
      }
    }
    else if (k === '--auto-clip') { out.preset = 'auto-clip'; }
    else if (k === '--full') { out.preset = 'full'; }
    else if (k === '--start' && v !== undefined) { out.start = parseFloat(v); i++; }
    else if (k === '--duration' && v !== undefined) { out.duration = v === 'full' ? 'full' : parseFloat(v); i++; }
    else if (k === '--fps' && v !== undefined) { out.fps = parseInt(v, 10); i++; }
    else if (k === '--out' && v !== undefined) { out.outFile = path.resolve(process.cwd(), v); i++; }
    else if (k === '--covers-dir' && v !== undefined) { out.coversDir = path.resolve(process.cwd(), v); i++; }
    else if (k === '--crf' && v !== undefined) { out.crf = parseInt(v, 10); i++; }
    else if (k === '--quality' && v !== undefined) { out.jpegQuality = parseInt(v, 10); i++; }
    else if (k === '--no-sfx') { out.noSfx = true; }
    else if (k === '--sfx-db' && v !== undefined) { out.sfxDb = parseFloat(v); i++; }
    else if (k === '--no-covers') { out.noCovers = true; }
    else if (k === '--skip-audit') { out.skipAudit = true; }
    else if (k === '--skip-qa') { out.skipQa = true; }
  }
  return out;
}

async function writeChunk(stream, buf) {
  if (!stream.write(buf)) {
    await new Promise((resolve) => stream.once('drain', resolve));
  }
}

async function main() {
  const args = parseArgs(process.argv);
  const activeVault = resolveVaultDir(ROOT_DIR, args.vault);
  const pkg = resolveSongPackage(args.song, { rootDir: ROOT_DIR, vaultDir: activeVault ?? false });
  const songDir = pkg.dir;
  const songMeta = pkg.meta;
  const audioPath = path.join(songDir, songMeta.audioFile || 'audio.mp3');
  const ffmpegPath = resolveFfmpegBin(ffmpegStatic, ROOT_DIR);

  if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
    throw new Error('FFmpeg binary not found (install ffmpeg or set FFMPEG_BIN)');
  }
  if (!fs.existsSync(audioPath)) {
    throw new Error(`Audio file not found: ${audioPath}`);
  }

  let resolvedStyleId = args.style;
  if (resolvedStyleId === 'auto') {
    const chartObj = JSON.parse(fs.readFileSync(path.join(songDir, songMeta.chartFile || 'chart.json'), 'utf8'));
    const lrcFile = songMeta.lyricsFile ? path.join(songDir, songMeta.lyricsFile) : null;
    const lrcTxt = lrcFile && fs.existsSync(lrcFile) ? fs.readFileSync(lrcFile, 'utf8') : '';
    const rec = recommendStylesForSong({
      title: songMeta.title || args.song,
      artist: songMeta.artist || '',
      chart: chartObj,
      lyrics: lrcTxt ? parseLrc(lrcTxt, chartObj.duration) : [],
      duration: chartObj.duration,
    });
    if (rec.best) {
      resolvedStyleId = rec.best.styleId;
      console.log(
        `[Style Auto-Recommender] "${songMeta.title || args.song}" -> ★ [${rec.best.code}] ${rec.best.name} ` +
        `(${rec.best.styleId}, score=${rec.best.matchScore}/100, timbre=${rec.best.foleyTimbre})`
      );
      console.log(`[Style Auto-Recommender] 推荐理由: ${rec.best.rationale}`);
    }
  }

  const profile = resolveGenerationProfile({
    mode: args.mode || undefined,
    style: resolvedStyleId || undefined,
    carrier: args.carrier || undefined,
    aspect: args.aspect,
    backdropStyle: args.backdrop,
  });
  const { width: stageW, height: stageH, aspect: stageAspect } = profile.stage;

  // V6.0 Mandatory Pre-Flight Mode-Aware Physics & 3D Framing Release Gate!
  if (!args.skipAudit) {
    console.log(`[Gate] Running V6.0 pre-flight Release Gate for "${args.song}" (${profile.mode} @ ${stageAspect})...`);
    const auditArgs = [
      path.join(ROOT_DIR, 'pipeline', 'audit_plan.mjs'),
      '--song', args.song,
      '--mode', profile.mode,
      '--aspect', stageAspect,
    ];
    if (activeVault) auditArgs.push('--vault', activeVault);
    execFileSync(process.execPath, auditArgs, {
      stdio: 'inherit',
    });
  }

  let startSec = args.start;
  let reqDuration = args.duration;
  let outFile = args.outFile;
  const outputRoot = pkg.outputRoot;
  const modeTag = profile.mode === 'vertical-cascade' ? '' : `_${profile.mode.replace(/[^a-z0-9]+/g, '_')}`;

  if (args.preset === 'auto-clip') {
    const chartObj = JSON.parse(fs.readFileSync(path.join(songDir, songMeta.chartFile || 'chart.json'), 'utf8'));
    const lrcFile = songMeta.lyricsFile ? path.join(songDir, songMeta.lyricsFile) : null;
    const lrcTxt = lrcFile && fs.existsSync(lrcFile) ? fs.readFileSync(lrcFile, 'utf8') : '';
    const targetDur = Number.isFinite(reqDuration) ? reqDuration : 45.0;
    const autoWin = findGoldenHighlightClip({
      chart: chartObj,
      lyrics: lrcTxt ? parseLrc(lrcTxt, chartObj.duration) : [],
      duration: chartObj.duration,
      targetDuration: targetDur,
    });
    startSec = startSec ?? autoWin.start;
    reqDuration = autoWin.duration;
    console.log(
      `[Auto-Clip V10] "${songMeta.title || args.song}" -> ${startSec.toFixed(2)}s..${(startSec + reqDuration).toFixed(2)}s ` +
      `(${reqDuration.toFixed(1)}s, climax @ +${autoWin.climaxOffsetSec.toFixed(1)}s, score=${autoWin.score}/100)`
    );
    console.log(`[Auto-Clip V10] ${autoWin.rationale}`);
    outFile = outFile ?? path.join(outputRoot, `${args.song}_autoclip${modeTag}_${stageW}x${stageH}_${args.fps}fps.mp4`);
  } else if (args.preset === 'clip') {
    startSec = startSec ?? songMeta.highlight?.start ?? 0;
    reqDuration = reqDuration ?? songMeta.highlight?.duration ?? 30;
    outFile = outFile ?? path.join(outputRoot, `${args.song}_clip${modeTag}_${stageW}x${stageH}_${args.fps}fps.mp4`);
  } else {
    startSec = startSec ?? 0;
    reqDuration = reqDuration ?? 'full';
    outFile = outFile ?? path.join(outputRoot, `${args.song}_full${modeTag}_${stageW}x${stageH}_${args.fps}fps.mp4`);
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });

  const { server, port } = await startStudioServer({ rootDir: ROOT_DIR, vaultDir: activeVault ?? false });
  const chromeExe = resolveChromeBin(ROOT_DIR);
  console.log(`[Render] Song="${args.song}" (${pkg.source}) | Mode="${profile.mode}" (${stageW}x${stageH}) | Server http://127.0.0.1:${port}`);

  const chromeArgs = [
    '--headless=new',
    '--use-gl=angle',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--autoplay-policy=no-user-gesture-required',
  ];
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
    const context = await browser.newContext({
      viewport: { width: stageW, height: stageH },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') pageErrors.push(msg.text());
    });

    const query = new URLSearchParams({
      render: '1',
      song: args.song,
      mode: profile.mode,
      aspect: stageAspect,
      carrier: profile.carrierType,
    });
    if (args.backdrop) query.set('backdrop', args.backdrop);
    await page.goto(
      `http://127.0.0.1:${port}/web/?${query.toString()}`,
      { waitUntil: 'domcontentloaded' }
    );
    const meta = await page.evaluate(async () => await window.__studioReady);

    if (pageErrors.length > 0) {
      throw new Error(`Console/Page errors during render load: ${pageErrors.join(' | ')}`);
    }
    console.log('[Render] Studio Ready:', JSON.stringify(meta));
    if (meta.renderer !== '3d') {
      throw new Error(`Expected Three.js 3D WebGL renderer, got: ${meta.renderer}`);
    }

    const clampedStart = Math.max(0, startSec);
    const maxAvail = Math.max(0.5, meta.duration - clampedStart);
    const durSec = reqDuration === 'full' ? maxAvail : Math.min(maxAvail, reqDuration);
    const fps = args.fps;
    const totalFrames = Math.round(durSec * fps);
    const isMidClip = clampedStart > 1.5 && durSec < meta.duration - 4 && durSec >= 5;
    const clipRenderOpts = isMidClip ? { clipStart: clampedStart, clipDur: durSec } : null;

    const pyBin = resolvePythonBin(ROOT_DIR, activeVault);
    const hasCoreFoley = hasPythonModules(pyBin, ['numpy', 'scipy']);
    const hasCorePil = hasPythonModules(pyBin, ['numpy', 'PIL']);
    const hasAiVerify = hasPythonModules(pyBin, ['numpy', 'librosa']);
    const foleyScript = path.join(ROOT_DIR, 'pipeline', 'synth_foley.py');
    const coversScript = path.join(ROOT_DIR, 'pipeline', 'generate_covers.py');
    const cacheDir = path.join(ROOT_DIR, '.cache');
    fs.mkdirSync(cacheDir, { recursive: true });

    let foleyWav = null;
    let hitsJsonPath = null;
    if (!args.noSfx && hasCoreFoley && fs.existsSync(foleyScript)) {
      const planHits = await page.evaluate(() => (window.__getPlanHits ? window.__getPlanHits() : []));
      if (planHits.length > 0) {
        const stamp = `${args.song}_${Date.now()}`;
        hitsJsonPath = path.join(cacheDir, `foley_hits_${stamp}.json`);
        foleyWav = path.join(cacheDir, `foley_${stamp}.wav`);
        fs.writeFileSync(hitsJsonPath, JSON.stringify(planHits), 'utf8');
        execFileSync(
          pyBin,
          [
            foleyScript,
            '--hits-json', hitsJsonPath,
            '--start', clampedStart.toFixed(4),
            '--duration', durSec.toFixed(4),
            '--out', foleyWav,
            '--sr', '48000',
            '--timbre', songMeta.foleyTimbre || profile.foleyTimbre || 'auto',
          ],
          { stdio: 'inherit', env: { ...process.env, PYTHONUTF8: '1' } }
        );
      }
    } else if (!args.noSfx) {
      console.log('[Render] Skipping optional ASMR Foley (install pipeline/requirements-core.txt to enable).');
    }

    console.log(
      `[Render] Exporting ${durSec.toFixed(2)}s (${totalFrames} frames @ ${fps}fps, ${stageW}x${stageH}` +
      `${isMidClip ? ', clip badge + fade' : ''}${foleyWav ? `, ASMR Foley ${args.sfxDb}dB` : ''}) from t=${clampedStart.toFixed(2)}s -> ${outFile}`
    );

    const coarseSeek = Math.max(0, clampedStart - 1.0);
    const fineSeek = clampedStart - coarseSeek;
    const audioFadeChain = isMidClip
      ? `,afade=t=in:st=0:d=0.18,afade=t=out:st=${Math.max(0.5, durSec - 1.25).toFixed(4)}:d=1.25`
      : '';
    const audioInputs = foleyWav
      ? ['-ss', coarseSeek.toFixed(4), '-i', audioPath, '-i', foleyWav]
      : ['-ss', coarseSeek.toFixed(4), '-i', audioPath];
    const audioFilter = foleyWav
      ? `[1:a]atrim=start=${fineSeek.toFixed(4)}:duration=${durSec.toFixed(4)},asetpts=PTS-STARTPTS${audioFadeChain},aresample=48000[main];` +
        `[2:a]volume=${args.sfxDb}dB${audioFadeChain}[foley];` +
        `[main][foley]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.92:attack=0.5:release=35:level=false[aout]`
      : `[1:a]atrim=start=${fineSeek.toFixed(4)}:duration=${durSec.toFixed(4)},asetpts=PTS-STARTPTS${audioFadeChain},aresample=48000[aout]`;

    const ffArgs = [
      '-y',
      '-loglevel', 'warning',
      '-thread_queue_size', '64',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(fps),
      '-i', 'pipe:0',
      ...audioInputs,
      '-filter_complex', audioFilter,
      '-map', '0:v:0',
      '-map', '[aout]',
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-level:v', '4.2',
      '-preset', 'medium',
      '-crf', String(args.crf),
      '-maxrate', '8000k',
      '-bufsize', '16000k',
      '-g', String(fps),
      '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-colorspace', 'bt709',
      '-color_primaries', 'bt709',
      '-color_trc', 'bt709',
      '-color_range', 'tv',
      '-fps_mode', 'cfr',
      '-r', String(fps),
      '-c:a', 'aac',
      '-ar', '48000',
      '-ac', '2',
      '-b:a', '192k',
      '-t', durSec.toFixed(4),
      '-movflags', '+faststart',
      outFile,
    ];

    const ff = spawn(ffmpegPath, ffArgs, { stdio: ['pipe', 'inherit', 'pipe'] });
    let ffStderr = '';
    ff.stderr.on('data', (d) => { ffStderr += d.toString(); });
    const ffDone = new Promise((resolve, reject) => {
      ff.on('error', reject);
      ff.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg exited with code ${code}: ${ffStderr}`));
      });
    });

    const tStart = performance.now();
    const quality = args.jpegQuality;
    const logEvery = Math.max(60, Math.floor(totalFrames / 12));

    for (let f = 0; f < totalFrames; f++) {
      const t = clampedStart + f / fps;
      const b64 = await page.evaluate(({ time, q, opts }) => {
        window.__renderFrameAt(time, opts);
        return document.getElementById('marble-canvas').toDataURL('image/jpeg', q).slice(23);
      }, { time: t, q: quality / 100, opts: clipRenderOpts });

      await writeChunk(ff.stdin, Buffer.from(b64, 'base64'));

      if ((f + 1) % logEvery === 0 || f === totalFrames - 1) {
        const elapsed = (performance.now() - tStart) / 1000;
        const speed = (f + 1) / Math.max(0.01, elapsed);
        const eta = (totalFrames - f - 1) / Math.max(0.01, speed);
        console.log(
          `[Render] Frame ${f + 1}/${totalFrames} (${(((f + 1) / totalFrames) * 100).toFixed(1)}%) ` +
          `| ${speed.toFixed(1)} fps | ETA ${eta.toFixed(1)}s`
        );
      }
    }

    ff.stdin.end();
    await ffDone;

    if (foleyWav && fs.existsSync(foleyWav)) fs.unlinkSync(foleyWav);
    if (hitsJsonPath && fs.existsSync(hitsJsonPath)) fs.unlinkSync(hitsJsonPath);

    const totalSec = (performance.now() - tStart) / 1000;
    const sizeMB = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2);
    console.log(`[Render] DONE in ${totalSec.toFixed(1)}s -> ${outFile} (${sizeMB} MB)`);

    // V5.0 Post-Render Audio-Sync (requirements-ai) + Visual Pixel Quality Gates (requirements-core)
    const verifyScript = path.join(ROOT_DIR, 'pipeline', 'verify_mp4.py');
    const pixelQaScript = path.join(ROOT_DIR, 'pipeline', 'audit_video_frames.py');
    if (!args.skipQa) {
      const qaEnv = { ...process.env, FFMPEG_BIN: ffmpegPath, PYTHONUTF8: '1' };
      if (hasAiVerify && fs.existsSync(verifyScript)) {
        execFileSync(
          pyBin,
          [verifyScript, '--mp4', outFile, '--audio', audioPath, '--offset', clampedStart.toFixed(4)],
          { stdio: 'inherit', env: qaEnv }
        );
      } else if (fs.existsSync(verifyScript)) {
        console.log('[Render] Skipping optional audio-sync lag QA (install pipeline/requirements-ai.txt to enable).');
      }
      if (hasCorePil && fs.existsSync(pixelQaScript)) {
        const qaOut = path.join(cacheDir, `qa_${path.basename(outFile, '.mp4')}`);
        execFileSync(
          pyBin,
          [
            pixelQaScript,
            '--mp4', outFile,
            '--out-dir', qaOut,
            '--width', String(stageW),
            '--height', String(stageH),
            '--expected-fps', String(fps),
            '--luma-profile', profile.lumaProfile || 'bright',
          ],
          { stdio: 'inherit', env: qaEnv }
        );
      } else if (fs.existsSync(pixelQaScript)) {
        console.log('[Render] Skipping optional visual pixel QA (install pipeline/requirements-core.txt to enable).');
      }
    }

    if (!args.noCovers && hasCorePil && fs.existsSync(coversScript)) {
      const coverArgs = [
        coversScript,
        '--song', args.song,
        '--song-dir', songDir,
        '--mp4', outFile,
        '--out-dir', args.coversDir || path.join(outputRoot, 'covers', args.song),
      ];
      execFileSync(
        pyBin,
        coverArgs,
        { stdio: 'inherit', env: { ...process.env, FFMPEG_BIN: ffmpegPath, PYTHONUTF8: '1' } }
      );
    } else if (!args.noCovers) {
      console.log('[Render] Skipping optional multi-platform covers (install pipeline/requirements-core.txt to enable).');
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('[Render ERROR]', err);
  process.exit(1);
});
