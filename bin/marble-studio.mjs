#!/usr/bin/env node
/**
 * Marble Music Studio — Unified Cross-Platform Single-Command CLI (`npm run studio --`).
 *
 * Eliminates manual `songs/index.json` editing and lets creators go from ANY local
 * `.mp3 / .wav / .flac / .ogg / .m4a / .mid` (+ optional `.lrc`) to live Web preview,
 * style recommendation, physics release-gate audit, contact sheets, 60fps MP4, and
 * multi-platform covers with a single command — with ZERO Python required for core workflows.
 *
 * Quick Examples:
 *   npm run studio -- preview ./my-song.mp3 --lrc ./my-song.lrc
 *   npm run studio -- render ./my-song.mp3 --lrc ./my-song.lrc --style auto --aspect 9:16 --clip 45
 *   npm run studio -- init ../marble-private-vault --link
 *   npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc
 *   npm run studio -- doctor
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import ffmpegStatic from 'ffmpeg-static';
import {
  DEFAULT_DEMO_SLUG,
  resolveVaultDir,
  resolvePythonBin,
  hasPythonModules,
  resolveFfmpegBin,
  resolveChromeBin,
  loadMergedCatalog,
} from '../engine/config/vaultConfig.mjs';
import { listStylePacks } from '../engine/config/styleRegistry.js';
import {
  SUPPORTED_MEDIA_EXTS,
  isPathInsideOrEqual,
  initVaultDirectory,
  stageSongPackage,
} from '../engine/audio/localMediaImporter.mjs';
import { startStudioServer } from '../pipeline/studioServer.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PKG_VERSION = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')
).version;

const VALUE_FLAGS = new Set([
  'song', 'vault', 'lrc', 'midi', 'style', 'mode', 'carrier', 'aspect', 'backdrop',
  'port', 'host', 'start', 'duration', 'fps', 'crf', 'quality', 'sfx-db',
  'out', 'out-dir', 'covers-dir', 'mp4', 'time', 'prefix',
  'slug', 'title', 'artist', 'theme', 'device',
]);

const BOOL_FLAGS = new Set([
  'help', 'version', 'open', 'all', 'json', 'force', 'link', 'ai',
  'auto-clip', 'full', 'no-sfx', 'no-covers', 'skip-audit', 'skip-qa', 'force-stems',
]);

const COMMAND_ALLOWED_FLAGS = {
  preview: new Set(['song', 'vault', 'lrc', 'midi', 'style', 'mode', 'carrier', 'aspect', 'backdrop', 'port', 'host', 'open', 'slug', 'title', 'artist', 'theme', 'help']),
  render: new Set(['song', 'vault', 'lrc', 'midi', 'style', 'mode', 'carrier', 'aspect', 'backdrop', 'clip', 'auto-clip', 'full', 'start', 'duration', 'fps', 'crf', 'quality', 'sfx-db', 'out', 'covers-dir', 'no-sfx', 'no-covers', 'skip-audit', 'skip-qa', 'slug', 'title', 'artist', 'theme', 'help']),
  recommend: new Set(['song', 'vault', 'lrc', 'midi', 'all', 'json', 'slug', 'title', 'artist', 'theme', 'help']),
  audit: new Set(['song', 'vault', 'lrc', 'midi', 'style', 'mode', 'aspect', 'slug', 'title', 'artist', 'theme', 'help']),
  shots: new Set(['song', 'vault', 'lrc', 'midi', 'style', 'mode', 'carrier', 'aspect', 'clip', 'auto-clip', 'full', 'start', 'duration', 'out-dir', 'slug', 'title', 'artist', 'theme', 'help']),
  covers: new Set(['song', 'vault', 'lrc', 'midi', 'mp4', 'time', 'out-dir', 'prefix', 'slug', 'title', 'artist', 'theme', 'help']),
  import: new Set(['vault', 'lrc', 'midi', 'slug', 'title', 'artist', 'theme', 'ai', 'device', 'force-stems', 'force', 'help']),
  init: new Set(['link', 'help']),
  vault: new Set(['vault', 'json', 'help']),
  styles: new Set(['all', 'json', 'help']),
  align: new Set(['song', 'vault', 'device', 'force-stems', 'help']),
  doctor: new Set(['vault', 'json', 'help']),
};

function printMainHelp() {
  console.log(`
Marble Music Studio CLI v${PKG_VERSION}
Multi-style true-physics 2.5D & 3D marble music video studio (Zero-Python core workflows).

Usage:
  npm run studio -- <command> [target] [options]
  node bin/marble-studio.mjs <command> [target] [options]

Commands:
  preview [file|slug]     Start zero-Python Studio web server for a demo, vault song, or local audio/MIDI
  render  [file|slug]     Export 60fps 1080p BT.709 MP4 (supports --style auto --clip 45 --aspect 9:16)
  recommend [file|slug]   Analyze acoustic DNA + multilingual lyrics and recommend Top-3 styles & 45s clip
  audit   [file|slug]     Run strict M1-M6 physics, 3D framing & lyric-clearance release gates
  shots   [file|slug]     Capture fast 8-frame WebGL contact sheet (4x2 JPG) before full rendering
  covers  <mp4File>       Generate Xiaohongshu 3:4, Douyin 9:16 & Bilibili/YouTube 16:9 covers
  import  <file>          Import local audio/MIDI (+ optional --lrc) into your Private Creator Vault
  init    [vaultDir]      Scaffold a Private Creator Vault outside the OSS repo (optional --link)
  vault                   List mounted Private Vault songs and built-in copyright-free demos
  styles                  List all built-in Style Packs (S1-S8), modes, and Foley timbres
  align   <slug>          Run optional Demucs + SOFA singing forced alignment (requires requirements-ai)
  doctor                  Verify Node, FFmpeg, Chrome, optional Python Core/AI, SOFA, and Vault status

Direct File Examples (Zero manual config, zero repo pollution):
  npm run studio -- preview ./my-song.mp3 --lrc ./my-song.lrc --open
  npm run studio -- recommend ./my-song.mp3 --lrc ./my-song.lrc
  npm run studio -- render ./my-song.mp3 --lrc ./my-song.lrc --style auto --aspect 9:16 --clip 45 --out ./out.mp4

Private Vault Examples (Decoupled personal/copyrighted workflow):
  npm run studio -- init ../marble-private-vault --link
  npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc
  npm run studio -- render my-song --style auto --auto-clip

Run "npm run studio -- <command> --help" for command-specific options.
`);
}

function printCommandHelp(cmd) {
  const helps = {
    preview: `Usage: npm run studio -- preview [audio/midi file | slug] [options]
Options:
  --lrc <file>       Optional LRC lyrics file (for direct audio/MIDI preview)
  --midi <file>      Optional MIDI melody file (for direct audio preview)
  --style <id|auto>  Style pack ID or "auto"
  --mode <id>        Explicit spatial engine mode (vertical-cascade, paper-diorama, ...)
  --aspect <ratio>   9:16 or 16:9
  --port <num>       HTTP server port (default: 8765)
  --host <addr>      Bind host (default: 127.0.0.1)
  --open             Open Studio URL in your default browser
  --vault <dir>      Mount a specific Private Creator Vault directory`,
    render: `Usage: npm run studio -- render [audio/midi file | slug] [options]
Options:
  --lrc <file>       Optional LRC lyrics file (for direct file mode)
  --midi <file>      Optional MIDI melody file (for direct file mode)
  --style <id|auto>  Style pack ID (e.g. paper-diorama, obsidian-horology) or "auto"
  --mode <id>        Explicit physics/renderer mode
  --aspect <ratio>   9:16 (1080x1920) or 16:9 (1920x1080)
  --clip [sec]       Render highlight clip (optionally specify target seconds, e.g. --clip 45)
  --auto-clip        Automatically locate optimal 45s highlight window
  --full             Render full song duration
  --start <sec>      Explicit start timestamp (seconds)
  --duration <sec>   Explicit duration (seconds or "full")
  --fps <num>        Target framerate (default: 60)
  --out <file.mp4>   Output MP4 file path
  --covers-dir <dir> Output directory for multi-platform covers
  --no-sfx           Skip optional procedural Foley audio mix
  --no-covers        Skip optional multi-platform cover generation
  --skip-audit       Skip pre-flight physics release-gate audit
  --skip-qa          Skip post-render verification scripts
  --vault <dir>      Private Creator Vault directory`,
    recommend: `Usage: npm run studio -- recommend [audio/midi file | slug] [options]
Options:
  --lrc <file>       Optional LRC lyrics file (for direct file mode)
  --midi <file>      Optional MIDI melody file (for direct file mode)
  --all              Include planned/upcoming styles
  --json             Print machine-readable JSON output
  --vault <dir>      Private Creator Vault directory`,
    audit: `Usage: npm run studio -- audit [audio/midi file | slug] [options]
Options:
  --lrc <file>       Optional LRC lyrics file (for direct file mode)
  --midi <file>      Optional MIDI melody file (for direct file mode)
  --style <id|auto>  Style pack ID or "auto"
  --mode <id>        Explicit physics mode
  --aspect <ratio>   9:16 or 16:9
  --vault <dir>      Private Creator Vault directory`,
    shots: `Usage: npm run studio -- shots [audio/midi file | slug] [options]
Options:
  --lrc <file>       Optional LRC lyrics file (for direct file mode)
  --midi <file>      Optional MIDI melody file (for direct file mode)
  --style <id|auto>  Style pack ID or "auto"
  --mode <id>        Explicit physics mode
  --aspect <ratio>   9:16 or 16:9
  --clip [sec]       Sample highlight clip (or target seconds)
  --auto-clip        Sample auto-detected 45s highlight clip
  --full             Sample across full song
  --out-dir <dir>    Directory to save shot_00..07.jpg and sheet_4x2.jpg
  --vault <dir>      Private Creator Vault directory`,
    covers: `Usage: npm run studio -- covers <mp4File> --song <slug|audioFile> [options]
Options:
  --mp4 <file>       Rendered MP4 file (or pass as first positional argument)
  --song <slug|file> Song slug (or local audio file for metadata)
  --time <sec>       Explicit hero frame timestamp
  --out-dir <dir>    Output directory for generated covers
  --prefix <name>    Filename prefix (default: MP4 stem)
  --vault <dir>      Private Creator Vault directory`,
    import: `Usage: npm run studio -- import <audioOrMidiFile> [options]
Options:
  --lrc <file>       Optional LRC lyrics file
  --midi <file>      Optional MIDI melody file
  --slug <slug>      Custom ASCII song slug (auto-inferred if omitted)
  --title <text>     Override display title
  --artist <text>    Override display artist
  --theme <id>       Override themeId (botanical-summer, ink-porcelain, moonlit-nocturne)
  --vault <dir>      Target Private Creator Vault (falls back to MARBLE_VAULT_DIR / .env.local)
  --ai               Also run optional Demucs + SOFA alignment after import
  --device <dev>     Torch device for --ai (auto, cuda, mps, cpu)
  --force            Overwrite existing song directory if slug already exists`,
    init: `Usage: npm run studio -- init [vaultDir] [options]
Defaults to "../marble-private-vault" relative to current working directory.
Options:
  --link             Save MARBLE_VAULT_DIR=<absPath> into .env.local`,
    vault: `Usage: npm run studio -- vault [--vault <dir>] [--json]`,
    styles: `Usage: npm run studio -- styles [--all] [--json]`,
    align: `Usage: npm run studio -- align <slug> [--vault <dir>] [--device auto|cuda|mps|cpu] [--force-stems]`,
    doctor: `Usage: npm run studio -- doctor [--vault <dir>] [--json]`,
  };
  console.log('\n' + (helps[cmd] || 'Unknown command.') + '\n');
}

function parseCommandArgs(rawArgs, allowedFlags) {
  const positionals = [];
  const opts = {};
  let afterDoubleDash = false;

  for (let i = 0; i < rawArgs.length; i++) {
    const arg = rawArgs[i];
    if (!afterDoubleDash && arg === '--') {
      afterDoubleDash = true;
      continue;
    }
    if (afterDoubleDash || !arg.startsWith('-') || arg === '-') {
      positionals.push(arg);
      continue;
    }
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
      continue;
    }
    if (arg === '-v' || arg === '--version') {
      opts.version = true;
      continue;
    }

    let name;
    let inlineVal;
    const eqIdx = arg.indexOf('=');
    if (arg.startsWith('--')) {
      if (eqIdx > 2) {
        name = arg.slice(2, eqIdx);
        inlineVal = arg.slice(eqIdx + 1);
      } else {
        name = arg.slice(2);
      }
    } else {
      throw new Error(`Unknown flag "${arg}". Use long options (e.g. --help).`);
    }

    if (allowedFlags && !allowedFlags.has(name)) {
      throw new Error(`Unknown option "--${name}". Run "npm run studio -- help" for supported flags.`);
    }

    if (name === 'clip') {
      if (inlineVal !== undefined) {
        if (String(inlineVal).trim() === '') {
          throw new Error('Option "--clip=" requires a positive duration (e.g. --clip=45).');
        }
        const n = Number(inlineVal);
        if (!Number.isFinite(n) || n <= 0) {
          throw new Error(`Invalid --clip duration "${inlineVal}". Expected positive seconds (e.g. --clip 45).`);
        }
        opts.clip = n;
      } else {
        const next = rawArgs[i + 1];
        if (next !== undefined && !next.startsWith('-') && /^\d+(?:\.\d+)?$/.test(next)) {
          const n = Number(next);
          if (!Number.isFinite(n) || n <= 0) {
            throw new Error(`Invalid --clip duration "${next}".`);
          }
          opts.clip = n;
          i++;
        } else {
          opts.clip = true;
        }
      }
      continue;
    }

    if (BOOL_FLAGS.has(name)) {
      if (inlineVal !== undefined) {
        throw new Error(`Flag "--${name}" does not accept a value.`);
      }
      opts[name] = true;
      continue;
    }

    if (VALUE_FLAGS.has(name)) {
      let val = inlineVal;
      if (val !== undefined) {
        if (String(val).trim() === '') {
          throw new Error(`Option "--${name}" requires a non-empty value.`);
        }
      } else {
        const next = rawArgs[i + 1];
        if (
          next === undefined ||
          next === '--' ||
          next === '-h' ||
          next === '-v' ||
          next.startsWith('--') ||
          String(next).trim() === ''
        ) {
          throw new Error(`Option "--${name}" requires a value.`);
        }
        val = next;
        i++;
      }
      opts[name] = val;
      continue;
    }

    throw new Error(`Unknown option "--${name}".`);
  }

  return { positionals, opts };
}

function isLocalMediaTarget(targetArg) {
  if (!targetArg) return false;
  const abs = path.resolve(process.cwd(), targetArg);
  if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return true;
  const ext = path.extname(targetArg).toLowerCase();
  return (
    SUPPORTED_MEDIA_EXTS.has(ext) ||
    targetArg.includes('/') ||
    targetArg.includes('\\') ||
    targetArg.startsWith('.')
  );
}

function resolveUserPath(p) {
  if (!p) return null;
  return path.resolve(process.cwd(), p);
}

function openInBrowser(url) {
  if (!/^https?:\/\//i.test(String(url || ''))) return;
  try {
    let child;
    if (process.platform === 'darwin') {
      child = spawn('open', [url], { stdio: 'ignore', detached: true });
    } else if (process.platform === 'win32') {
      // Bypass cmd.exe completely so '&' query separators and '%' chars are never interpreted as shell syntax
      child = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { stdio: 'ignore', detached: true });
    } else {
      child = spawn('xdg-open', [url], { stdio: 'ignore', detached: true });
    }
    child.unref();
  } catch {
    // Non-fatal in headless environments
  }
}

function runNodePipeline(scriptRelPath, scriptArgs) {
  const scriptAbs = path.join(ROOT_DIR, scriptRelPath);
  const res = spawnSync(process.execPath, [scriptAbs, ...scriptArgs], {
    stdio: 'inherit',
    cwd: process.cwd(),
    env: process.env,
  });
  if (res.error) {
    throw res.error;
  }
  return res.status ?? 1;
}

function parseNumericOpt(name, raw, { min = -Infinity, max = Infinity, integer = false, allowFull = false } = {}) {
  if (raw === undefined) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) {
    throw new Error(`Invalid --${name} value "${raw}".`);
  }
  if (allowFull && trimmed.toLowerCase() === 'full') return 'full';
  const n = Number(trimmed);
  if (!Number.isFinite(n) || (integer && !Number.isInteger(n)) || n < min || n > max) {
    throw new Error(`Invalid --${name} value "${raw}".`);
  }
  return n;
}

/**
 * Resolve either a slug (demo/vault) OR a direct local audio/MIDI file into `{ slug, vaultDir, isEphemeral }`.
 * Guarantees cleanup of temporary staging directories even on errors.
 */
async function withResolvedTarget(targetArg, opts, fn) {
  const rawTarget = targetArg || opts.song || DEFAULT_DEMO_SLUG;
  const explicitVault = resolveUserPath(opts.vault);

  if (!isLocalMediaTarget(rawTarget)) {
    return await fn({
      slug: rawTarget,
      vaultDir: explicitVault,
      isEphemeral: false,
      staged: null,
      cleanup: () => {},
    });
  }

  const inputAbs = resolveUserPath(rawTarget);
  if (!fs.existsSync(inputAbs) || !fs.statSync(inputAbs).isFile()) {
    throw new Error(`Input file not found: ${inputAbs}`);
  }

  const ffmpegBin = resolveFfmpegBin(ffmpegStatic, ROOT_DIR);
  const tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-studio-'));
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    try {
      fs.rmSync(tmpVault, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup errors on exit
    }
  };

  try {
    const staged = stageSongPackage({
      inputPath: inputAbs,
      lrcPath: resolveUserPath(opts.lrc),
      midiPath: resolveUserPath(opts.midi),
      targetVaultDir: tmpVault,
      slug: opts.slug || '',
      title: opts.title || '',
      artist: opts.artist || '',
      themeId: opts.theme || '',
      ffmpegBin,
      force: true,
      updateIndex: true,
    });
    const logFn = opts.json ? console.error : console.log;
    logFn(
      `[Studio CLI] Analyzed "${path.basename(inputAbs)}" -> slug="${staged.slug}" | ` +
      `BPM=${staged.chart.bpm} | hits=${staged.chart.tracks.vocal_melody.length} | ` +
      `duration=${staged.chart.duration.toFixed(1)}s`
    );
    return await fn({
      slug: staged.slug,
      vaultDir: tmpVault,
      isEphemeral: true,
      staged,
      cleanup,
    });
  } catch (err) {
    cleanup();
    throw err;
  } finally {
    // Only auto-cleanup here for non-daemon commands; `preview` manages cleanup on SIGINT/SIGTERM
    if (!opts._keepAlive) {
      cleanup();
    }
  }
}

async function cmdPreview(positionals, opts) {
  const port = parseNumericOpt('port', opts.port, { min: 0, max: 65535, integer: true }) ?? 8765;
  const host = opts.host || '127.0.0.1';
  const target = positionals[0] || opts.song || null;

  opts._keepAlive = true;
  await withResolvedTarget(target || DEFAULT_DEMO_SLUG, opts, async ({ slug, vaultDir, isEphemeral, cleanup }) => {
    const srv = await startStudioServer({
      rootDir: ROOT_DIR,
      vaultDir: vaultDir ?? undefined,
      port,
      host,
    });

    const query = new URLSearchParams();
    if (target || isEphemeral) query.set('song', slug);
    if (opts.style) query.set('style', opts.style);
    if (opts.mode) query.set('mode', opts.mode);
    if (opts.carrier) query.set('carrier', opts.carrier);
    if (opts.aspect) query.set('aspect', opts.aspect);
    if (opts.backdrop) query.set('backdrop', opts.backdrop);
    const qs = query.toString();
    const displayHost = srv.host.includes(':') && !srv.host.startsWith('[') ? `[${srv.host}]` : srv.host;
    const studioUrl = `http://${displayHost}:${srv.port}/web/${qs ? `?${qs}` : ''}`;

    const catalog = loadMergedCatalog({ rootDir: ROOT_DIR, vaultDir: srv.vaultDir ?? false });
    const vaultCount = catalog.songs.filter((s) => s.source === 'vault').length;
    const demoCount = catalog.songs.filter((s) => s.source === 'demo').length;

    console.log(`\nMarble Music Studio Preview Server running at:\n  ${studioUrl}`);
    console.log(`  Built-in copyright-free demos: ${demoCount}`);
    console.log(
      `  Active workspace source:       ${
        isEphemeral
          ? `Direct file staging ("${slug}", auto-cleaned on exit)`
          : srv.vaultDir
            ? `Private Vault ${srv.vaultDir} (${vaultCount} song(s))`
            : 'OSS demos only'
      }`
    );
    console.log('  Press Ctrl+C to stop.\n');

    if (opts.open) openInBrowser(studioUrl);

    process.once('exit', cleanup);
    await new Promise((resolve) => {
      let closing = false;
      const shutdown = () => {
        if (closing) {
          cleanup();
          process.exit(0);
        }
        closing = true;
        srv.server.closeAllConnections?.();
        srv.server.close(() => {
          cleanup();
          resolve();
        });
      };
      process.once('SIGINT', shutdown);
      process.once('SIGTERM', shutdown);
    });
  });
}

async function cmdRender(positionals, opts) {
  if (typeof opts.clip === 'number' && opts.duration !== undefined) {
    throw new Error('Cannot combine "--clip <seconds>" with "--duration". Use either "--clip 45" or "--auto-clip --duration 45".');
  }
  const startVal = parseNumericOpt('start', opts.start, { min: 0 });
  const durVal = parseNumericOpt('duration', opts.duration, { min: 0.1, allowFull: true });
  const fpsVal = parseNumericOpt('fps', opts.fps, { min: 1, max: 240, integer: true });
  const crfVal = parseNumericOpt('crf', opts.crf, { min: 0, max: 51, integer: true });
  const qualityVal = parseNumericOpt('quality', opts.quality, { min: 10, max: 100, integer: true });
  const sfxDbVal = parseNumericOpt('sfx-db', opts['sfx-db'], { min: -60, max: 6 });

  const exitCode = await withResolvedTarget(positionals[0], opts, async ({ slug, vaultDir, isEphemeral }) => {
    const childArgs = ['--song', slug];
    if (vaultDir) childArgs.push('--vault', vaultDir);
    if (opts.style) childArgs.push('--style', opts.style);
    if (opts.mode) childArgs.push('--mode', opts.mode);
    if (opts.carrier) childArgs.push('--carrier', opts.carrier);
    if (opts.aspect) childArgs.push('--aspect', opts.aspect);
    if (opts.backdrop) childArgs.push('--backdrop', opts.backdrop);

    if (typeof opts.clip === 'number') {
      childArgs.push('--auto-clip', '--duration', String(opts.clip));
    } else if (opts.clip === true) {
      childArgs.push('--clip');
    } else if (opts['auto-clip']) {
      childArgs.push('--auto-clip');
    } else if (opts.full) {
      childArgs.push('--full');
    }

    if (startVal !== undefined) childArgs.push('--start', String(startVal));
    if (durVal !== undefined) childArgs.push('--duration', String(durVal));
    if (fpsVal !== undefined) childArgs.push('--fps', String(fpsVal));
    if (crfVal !== undefined) childArgs.push('--crf', String(crfVal));
    if (qualityVal !== undefined) childArgs.push('--quality', String(qualityVal));
    if (sfxDbVal !== undefined) childArgs.push('--sfx-db', String(sfxDbVal));
    if (opts['no-sfx']) childArgs.push('--no-sfx');
    if (opts['no-covers']) childArgs.push('--no-covers');
    if (opts['skip-audit']) childArgs.push('--skip-audit');
    if (opts['skip-qa']) childArgs.push('--skip-qa');

    let outFile = resolveUserPath(opts.out);
    if (!outFile && isEphemeral) {
      const styleTag = (opts.style || opts.mode || 'marble').replace(/[^a-z0-9]+/gi, '_').toLowerCase();
      const fpsTag = fpsVal || '60';
      outFile = path.resolve(process.cwd(), `${slug}_${styleTag}_${fpsTag}fps.mp4`);
    }
    if (outFile) childArgs.push('--out', outFile);

    let coversDir = resolveUserPath(opts['covers-dir']);
    if (!coversDir && isEphemeral && !opts['no-covers']) {
      coversDir = path.join(path.dirname(outFile), 'covers', slug);
    }
    if (coversDir) childArgs.push('--covers-dir', coversDir);

    return runNodePipeline('pipeline/render_video.mjs', childArgs);
  });
  process.exit(exitCode);
}

async function cmdRecommend(positionals, opts) {
  const exitCode = await withResolvedTarget(positionals[0], opts, async ({ slug, vaultDir, isEphemeral }) => {
    const childArgs = ['--song', slug];
    if (vaultDir) childArgs.push('--vault', vaultDir);
    if (opts.all) childArgs.push('--all');
    if (opts.json) childArgs.push('--json');
    if (isEphemeral && positionals[0]) {
      childArgs.push('--source-label', positionals[0]);
      if (opts.lrc) childArgs.push('--lrc-label', opts.lrc);
    }
    return runNodePipeline('pipeline/recommend_style.mjs', childArgs);
  });
  process.exit(exitCode);
}

async function cmdAudit(positionals, opts) {
  const exitCode = await withResolvedTarget(positionals[0], opts, async ({ slug, vaultDir }) => {
    const childArgs = ['--song', slug];
    if (vaultDir) childArgs.push('--vault', vaultDir);
    if (opts.style) childArgs.push('--style', opts.style);
    if (opts.mode) childArgs.push('--mode', opts.mode);
    if (opts.aspect) childArgs.push('--aspect', opts.aspect);
    return runNodePipeline('pipeline/audit_plan.mjs', childArgs);
  });
  process.exit(exitCode);
}

async function cmdShots(positionals, opts) {
  if (typeof opts.clip === 'number' && opts.duration !== undefined) {
    throw new Error('Cannot combine "--clip <seconds>" with "--duration". Use either "--clip 45" or "--auto-clip --duration 45".');
  }
  const startVal = parseNumericOpt('start', opts.start, { min: 0 });
  const durVal = parseNumericOpt('duration', opts.duration, { min: 0.1 });

  const exitCode = await withResolvedTarget(positionals[0], opts, async ({ slug, vaultDir, isEphemeral }) => {
    const childArgs = ['--song', slug];
    if (vaultDir) childArgs.push('--vault', vaultDir);
    if (opts.style) childArgs.push('--style', opts.style);
    if (opts.mode) childArgs.push('--mode', opts.mode);
    if (opts.carrier) childArgs.push('--carrier', opts.carrier);
    if (opts.aspect) childArgs.push('--aspect', opts.aspect);
    if (typeof opts.clip === 'number') {
      childArgs.push('--auto-clip', '--duration', String(opts.clip));
    } else if (opts.clip === true) {
      childArgs.push('--clip');
    } else if (opts['auto-clip']) {
      childArgs.push('--auto-clip');
    } else if (opts.full) {
      childArgs.push('--full');
    }
    if (startVal !== undefined) childArgs.push('--start', String(startVal));
    if (durVal !== undefined) childArgs.push('--duration', String(durVal));
    const outDir = resolveUserPath(opts['out-dir']) || (isEphemeral ? path.resolve(process.cwd(), `shots_${slug}`) : null);
    if (outDir) childArgs.push('--out-dir', outDir);
    return runNodePipeline('pipeline/capture_shots.mjs', childArgs);
  });
  process.exit(exitCode);
}

async function cmdCovers(positionals, opts) {
  const mp4Path = resolveUserPath(opts.mp4 || positionals[0]);
  if (!mp4Path) {
    throw new Error('Missing MP4 input. Usage: npm run studio -- covers <video.mp4> --song <slug|audioFile>');
  }
  if (!fs.existsSync(mp4Path) || !fs.statSync(mp4Path).isFile()) {
    throw new Error(`MP4 file not found: ${mp4Path}`);
  }
  const songTarget = opts.song || DEFAULT_DEMO_SLUG;
  const exitCode = await withResolvedTarget(songTarget, opts, async ({ slug, vaultDir, isEphemeral }) => {
    const childArgs = ['--song', slug, '--mp4', mp4Path];
    if (vaultDir) childArgs.push('--vault', vaultDir);
    const timeVal = parseNumericOpt('time', opts.time, { min: 0 });
    if (timeVal !== undefined) childArgs.push('--time', String(timeVal));
    const outDir = resolveUserPath(opts['out-dir']) || (isEphemeral ? path.join(path.dirname(mp4Path), 'covers', slug) : null);
    if (outDir) childArgs.push('--out-dir', outDir);
    if (opts.prefix) childArgs.push('--prefix', opts.prefix);
    return runNodePipeline('pipeline/run_covers.mjs', childArgs);
  });
  process.exit(exitCode);
}

function cmdInit(positionals, opts) {
  const targetDir = positionals[0]
    ? path.resolve(process.cwd(), positionals[0])
    : isPathInsideOrEqual(ROOT_DIR, process.cwd())
      ? path.resolve(ROOT_DIR, '..', 'marble-private-vault')
      : path.resolve(process.cwd(), 'marble-private-vault');
  const res = initVaultDirectory(targetDir, { rootDir: ROOT_DIR, linkEnv: Boolean(opts.link) });
  console.log(`\n[Init] Private Creator Vault ready at: ${res.vaultDir}`);
  console.log(`  Songs directory:  ${res.songsDir}`);
  console.log(`  Output directory: ${res.outputDir}`);
  if (res.envUpdated) {
    console.log(`  Linked .env.local -> MARBLE_VAULT_DIR=${res.vaultDir}`);
  } else {
    console.log(`  Tip: Pass --link (or set MARBLE_VAULT_DIR=${res.vaultDir} in .env.local) to mount automatically.`);
  }
  console.log('\nNext step:\n  npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc\n');
}

function cmdImport(positionals, opts) {
  const inputFile = resolveUserPath(positionals[0]);
  if (!inputFile) {
    throw new Error('Missing audio/MIDI input. Usage: npm run studio -- import <audioOrMidiFile> [--lrc <file>] [--vault <dir>]');
  }
  // Validate input media & sidecar paths BEFORE touching/initializing any target Vault directory!
  if (!fs.existsSync(inputFile) || !fs.statSync(inputFile).isFile()) {
    throw new Error(`Input media file not found: ${inputFile}`);
  }
  const inputExt = path.extname(inputFile).toLowerCase();
  if (!SUPPORTED_MEDIA_EXTS.has(inputExt)) {
    throw new Error(
      `Unsupported file format "${inputExt || '(none)'}". Supported: ${[...SUPPORTED_MEDIA_EXTS].join(', ')}`
    );
  }
  const lrcFile = resolveUserPath(opts.lrc);
  if (lrcFile && (!fs.existsSync(lrcFile) || !fs.statSync(lrcFile).isFile())) {
    throw new Error(`Lyrics file not found: ${lrcFile}`);
  }
  const midiFile = resolveUserPath(opts.midi);
  if (midiFile && (!fs.existsSync(midiFile) || !fs.statSync(midiFile).isFile())) {
    throw new Error(`MIDI file not found: ${midiFile}`);
  }

  let targetVault = null;
  if (opts.vault) {
    const explicitVault = resolveUserPath(opts.vault);
    if (isPathInsideOrEqual(ROOT_DIR, explicitVault)) {
      throw new Error(
        `Refusing to import user media inside the public OSS repository (${ROOT_DIR}). ` +
        'Point --vault or MARBLE_VAULT_DIR to an external Private Creator Vault directory.'
      );
    }
    if (fs.existsSync(explicitVault)) {
      if (!fs.statSync(explicitVault).isDirectory()) {
        throw new Error(`Vault path is not a directory: ${explicitVault}`);
      }
      targetVault = explicitVault;
    } else {
      const initRes = initVaultDirectory(explicitVault, { rootDir: ROOT_DIR, linkEnv: false });
      targetVault = initRes.vaultDir;
      console.log(`[Import] Initialized new Private Vault at ${targetVault}`);
    }
  } else {
    targetVault = resolveVaultDir(ROOT_DIR);
  }

  if (!targetVault) {
    throw new Error(
      'No Private Creator Vault configured.\n' +
      'Create & link one outside the OSS repo first:\n' +
      '  npm run studio -- init ../marble-private-vault --link\n' +
      'Or pass an explicit vault path:\n' +
      '  npm run studio -- import <file> --vault ../marble-private-vault'
    );
  }
  if (isPathInsideOrEqual(ROOT_DIR, targetVault)) {
    throw new Error(
      `Refusing to import user media inside the public OSS repository (${ROOT_DIR}). ` +
      'Point --vault or MARBLE_VAULT_DIR to an external Private Creator Vault directory.'
    );
  }

  const ffmpegBin = resolveFfmpegBin(ffmpegStatic, ROOT_DIR);
  const staged = stageSongPackage({
    inputPath: inputFile,
    lrcPath: lrcFile,
    midiPath: midiFile,
    targetVaultDir: targetVault,
    slug: opts.slug || '',
    title: opts.title || '',
    artist: opts.artist || '',
    themeId: opts.theme || '',
    ffmpegBin,
    force: Boolean(opts.force),
    updateIndex: true,
  });

  console.log(`\n[Import] Imported "${staged.meta.title}" (${staged.meta.artist}) into Private Vault!`);
  console.log(`  Slug:       ${staged.slug}`);
  console.log(`  Location:   ${staged.songDir}`);
  console.log(`  Audio/Chart: ${staged.meta.audioFile} | BPM=${staged.chart.bpm} | ${staged.chart.tracks.vocal_melody.length} hits | ${staged.chart.duration.toFixed(1)}s`);
  console.log(`  Lyrics:     ${staged.meta.lyricsFile || 'none (instrumental / beat-synced)'}`);
  if (staged.recommendation?.best) {
    console.log(
      `  Top Style:  [${staged.recommendation.best.code}] ${staged.recommendation.best.styleId} ` +
      `(score ${staged.recommendation.best.matchScore}/100, theme=${staged.meta.themeId})`
    );
  }
  console.log(`  Highlight:  ${staged.meta.highlight.start}s + ${staged.meta.highlight.duration}s`);

  if (opts.ai) {
    console.log('\n[Import --ai] Running optional Demucs + SOFA alignment...');
    const alignArgs = ['--vault', targetVault, '--song', staged.slug];
    if (opts.device) alignArgs.push('--device', opts.device);
    if (opts['force-stems']) alignArgs.push('--force-stems');
    const code = runNodePipeline('pipeline/run_align.mjs', alignArgs);
    if (code !== 0) process.exit(code);
  }

  console.log('\nReady to preview, audit, or render:');
  console.log(`  npm run studio -- preview ${staged.slug} --vault "${targetVault}"`);
  console.log(`  npm run studio -- audit   ${staged.slug} --vault "${targetVault}" --style auto`);
  console.log(`  npm run studio -- render  ${staged.slug} --vault "${targetVault}" --style auto --auto-clip\n`);
}

function cmdVault(opts) {
  const explicitVault = resolveUserPath(opts.vault);
  if (explicitVault && (!fs.existsSync(explicitVault) || !fs.statSync(explicitVault).isDirectory())) {
    throw new Error(`Private Vault directory not found: ${explicitVault}`);
  }
  const activeVault = resolveVaultDir(ROOT_DIR, explicitVault ?? undefined);
  const catalog = loadMergedCatalog({ rootDir: ROOT_DIR, vaultDir: activeVault ?? false });
  if (opts.json) {
    console.log(JSON.stringify({ vaultDir: activeVault, ...catalog }, null, 2));
    return;
  }
  console.log(`\nMarble Music Studio Workspace Catalog`);
  console.log(`  Private Vault: ${activeVault || 'none (run "npm run studio -- init ../marble-private-vault --link")'}`);
  console.log(`  Default Song:  ${catalog.defaultSong}\n`);
  for (const s of catalog.songs) {
    const tag = s.source === 'vault' ? '[VAULT]' : '[DEMO ]';
    const override = s.hasThemeOverride ? ' + theme.json' : '';
    console.log(`  ${tag} ${s.slug.padEnd(20)} ${s.title || s.slug} (${s.artist || 'Unknown'}) · ${s.themeId || 'default'}${override}`);
  }
  console.log('');
}

function cmdStyles(opts) {
  const packs = listStylePacks({ includePlanned: Boolean(opts.all) });
  if (opts.json) {
    console.log(JSON.stringify(packs, null, 2));
    return;
  }
  console.log(`\nMarble Music Studio Style Packs (${packs.length}):\n`);
  for (const p of packs) {
    const status = p.implemented ? '' : ' [PLANNED]';
    console.log(`  [${p.code}] ${p.id.padEnd(22)} ${p.templateId} · ${p.craftTier.padEnd(14)} mode=${p.defaultMode}${status}`);
    console.log(`       ${p.name} | Foley: ${p.foleyTimbre}`);
  }
  console.log('');
}

function cmdAlign(positionals, opts) {
  const slug = positionals[0] || opts.song;
  if (!slug) {
    throw new Error('Missing song slug. Usage: npm run studio -- align <slug> [--vault <dir>] [--device auto]');
  }
  if (isLocalMediaTarget(slug)) {
    throw new Error(
      `"${slug}" looks like a local file path. Import it into your Private Vault first:\n` +
      `  npm run studio -- import "${slug}" --ai`
    );
  }
  const childArgs = ['--song', slug];
  const explicitVault = resolveUserPath(opts.vault);
  if (explicitVault) childArgs.push('--vault', explicitVault);
  if (opts.device) childArgs.push('--device', opts.device);
  if (opts['force-stems']) childArgs.push('--force-stems');
  process.exit(runNodePipeline('pipeline/run_align.mjs', childArgs));
}

function cmdDoctor(opts) {
  const explicitVault = resolveUserPath(opts.vault);
  if (explicitVault && (!fs.existsSync(explicitVault) || !fs.statSync(explicitVault).isDirectory())) {
    throw new Error(`Private Vault directory not found: ${explicitVault}`);
  }
  const activeVault = resolveVaultDir(ROOT_DIR, explicitVault ?? undefined);
  const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
  const ffmpegBin = resolveFfmpegBin(ffmpegStatic, ROOT_DIR);
  const chromeBin = resolveChromeBin(ROOT_DIR);
  const pyBin = resolvePythonBin(ROOT_DIR, activeVault);
  const hasCore = pyBin ? hasPythonModules(pyBin, ['numpy', 'scipy', 'PIL']) : false;
  const hasAi = pyBin ? hasPythonModules(pyBin, ['torch', 'demucs', 'librosa']) : false;
  const sofaCkptDir = path.join(ROOT_DIR, 'models', 'SOFA', 'ckpt');
  const sofaWeights = fs.existsSync(sofaCkptDir)
    ? fs.readdirSync(sofaCkptDir).filter((f) => f.endsWith('.ckpt'))
    : [];
  const catalog = loadMergedCatalog({ rootDir: ROOT_DIR, vaultDir: activeVault ?? false });
  const demoCount = catalog.songs.filter((s) => s.source === 'demo').length;
  const vaultCount = catalog.songs.filter((s) => s.source === 'vault').length;

  const report = {
    version: PKG_VERSION,
    platform: `${process.platform}/${process.arch}`,
    node: { version: process.version, ok: nodeMajor >= 20 },
    ffmpeg: { path: ffmpegBin, ok: Boolean(ffmpegBin && fs.existsSync(ffmpegBin)) },
    chrome: { path: chromeBin || null, ok: Boolean(chromeBin) },
    python: {
      path: pyBin || null,
      tier1Core: hasCore,
      tier2Ai: hasAi,
      sofaCheckpoints: sofaWeights.length,
    },
    demos: { count: demoCount, ok: demoCount >= 3 },
    vault: { active: Boolean(activeVault), path: activeVault || null, songCount: vaultCount },
    readyForWebPreview: nodeMajor >= 20 && demoCount >= 3,
    readyForDirectFileImport: nodeMajor >= 20 && Boolean(ffmpegBin && fs.existsSync(ffmpegBin)),
    readyForOfflineRender: nodeMajor >= 20 && Boolean(ffmpegBin && fs.existsSync(ffmpegBin)) && Boolean(chromeBin),
  };

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const mark = (ok, warn = false) => (ok ? '[OK]  ' : warn ? '[OPT] ' : '[MISS]');
  console.log(`\nMarble Music Studio Doctor (v${report.version} · ${report.platform})\n`);
  console.log(`  ${mark(report.node.ok)} Node.js:           ${report.node.version} (requires >=20)`);
  console.log(`  ${mark(report.ffmpeg.ok)} FFmpeg:            ${report.ffmpeg.path || 'not found (install ffmpeg or npm install)'}`);
  console.log(`  ${mark(report.chrome.ok, true)} Chrome/Chromium:   ${report.chrome.path || 'not found on standard OS path (set CHROME_BIN for render)'}`);
  console.log(`  ${mark(report.demos.ok)} Built-in Demos:    ${demoCount} copyright-free tracks ready`);
  console.log(`  ${mark(report.vault.active, true)} Private Vault:     ${report.vault.path ? `${report.vault.path} (${vaultCount} song(s))` : 'not mounted (optional)'}`);
  console.log(`  ${mark(Boolean(report.python.path), true)} Python (optional): ${report.python.path || 'not found (Zero-Python mode works!)'}`);
  console.log(`  ${mark(report.python.tier1Core, true)}   Tier 1 Core:     ${report.python.tier1Core ? 'numpy/scipy/Pillow ready (Foley + Covers + Pixel QA)' : 'not installed (pip install -r pipeline/requirements-core.txt)'}`);
  console.log(`  ${mark(report.python.tier2Ai, true)}   Tier 2 AI:       ${report.python.tier2Ai ? 'torch/demucs/librosa ready (Stem Separation + Sync QA)' : 'not installed (pip install -r pipeline/requirements-ai.txt)'}`);
  console.log(`  ${mark(report.python.sofaCheckpoints > 0, true)}   SOFA Weights:    ${report.python.sofaCheckpoints > 0 ? `${report.python.sofaCheckpoints} checkpoint(s) found` : 'not installed (optional: npm run setup:sofa)'}`);
  console.log(`\nSummary: Web Preview=${report.readyForWebPreview ? 'READY' : 'BLOCKED'} | Local File Import=${report.readyForDirectFileImport ? 'READY' : 'BLOCKED'} | 60fps Offline Render=${report.readyForOfflineRender ? 'READY' : 'NEEDS CHROME_BIN'}\n`);
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv[0] === '-h' || argv[0] === '--help' || argv[0] === 'help') {
    if (argv[0] === 'help' && argv[1] && COMMAND_ALLOWED_FLAGS[argv[1]]) {
      printCommandHelp(argv[1]);
    } else {
      printMainHelp();
    }
    return;
  }
  if (argv[0] === '-v' || argv[0] === '--version') {
    console.log(PKG_VERSION);
    return;
  }

  const cmd = argv[0];
  const allowed = COMMAND_ALLOWED_FLAGS[cmd];
  if (!allowed) {
    throw new Error(`Unknown command "${cmd}". Run "npm run studio -- --help" to list commands.`);
  }

  const { positionals, opts } = parseCommandArgs(argv.slice(1), allowed);
  if (opts.help) {
    printCommandHelp(cmd);
    return;
  }
  const maxPositionals = cmd === 'vault' || cmd === 'styles' || cmd === 'doctor' ? 0 : 1;
  if (positionals.length > maxPositionals) {
    throw new Error(
      `Unexpected extra argument "${positionals[maxPositionals]}" for "${cmd}". Run "npm run studio -- help ${cmd}" for usage.`
    );
  }

  switch (cmd) {
    case 'preview':   await cmdPreview(positionals, opts); break;
    case 'render':    await cmdRender(positionals, opts); break;
    case 'recommend': await cmdRecommend(positionals, opts); break;
    case 'audit':     await cmdAudit(positionals, opts); break;
    case 'shots':     await cmdShots(positionals, opts); break;
    case 'covers':    await cmdCovers(positionals, opts); break;
    case 'import':    cmdImport(positionals, opts); break;
    case 'init':      cmdInit(positionals, opts); break;
    case 'vault':     cmdVault(opts); break;
    case 'styles':    cmdStyles(opts); break;
    case 'align':     cmdAlign(positionals, opts); break;
    case 'doctor':    cmdDoctor(opts); break;
    default:          throw new Error(`Unhandled command "${cmd}"`);
  }
}

main().catch((err) => {
  console.error(`\n[marble-studio ERROR] ${err?.message || err}\n`);
  process.exit(1);
});
