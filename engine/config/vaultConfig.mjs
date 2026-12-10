/**
 * Node-side Workspace / Private Vault Resolver (`engine/config/vaultConfig.mjs`).
 *
 * Cleanly separates the public, copyright-free Open-Source Engine (`demos/`)
 * from any local Private Creator Vault (`MARBLE_VAULT_DIR/songs/`), so users
 * can produce personal copyrighted music videos without ever modifying or
 * polluting the public repository.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const DEFAULT_DEMO_SLUG = 'summer-breeze';

/** Parse minimal KEY=VALUE pairs from `.env.local` without third-party deps. */
export function loadLocalEnv(rootDir) {
  const envPath = path.join(rootDir, '.env.local');
  const out = {};
  if (!fs.existsSync(envPath)) return out;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) {
      val = val.slice(1, -1).replace(/\\"/g, '"');
    } else if (val.startsWith("'") && val.endsWith("'") && val.length >= 2) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

/**
 * Resolve optional Private Vault directory from CLI `--vault`, env var, or `.env.local`.
 *
 * Isolation guarantees:
 *  - Passing `cliVaultDir === false` explicitly disables Vault mounting (Pure OSS mode).
 *  - Setting `MARBLE_VAULT_DIR=""` in `process.env` disables `.env.local` fallback.
 */
export function resolveVaultDir(rootDir, cliVaultDir = undefined) {
  if (cliVaultDir === false) return null;

  let raw = '';
  if (typeof cliVaultDir === 'string' && cliVaultDir.trim() !== '') {
    raw = cliVaultDir.trim();
  } else if (Object.hasOwn(process.env, 'MARBLE_VAULT_DIR')) {
    raw = String(process.env.MARBLE_VAULT_DIR || '').trim();
  } else {
    const localEnv = loadLocalEnv(rootDir);
    raw = String(localEnv.MARBLE_VAULT_DIR || '').trim();
  }
  if (!raw) return null;
  const resolved = path.isAbsolute(raw) ? raw : path.resolve(rootDir, raw);
  return fs.existsSync(resolved) ? resolved : null;
}

function isRegularFile(p) {
  try {
    return Boolean(p) && fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

/** Resolve Python interpreter across macOS / Linux / Windows, optional Vault, and system PATH. */
export function resolvePythonBin(rootDir, vaultDir = null, { fallbackPath = true } = {}) {
  const localEnv = loadLocalEnv(rootDir);
  const explicit = Object.hasOwn(process.env, 'MARBLE_PYTHON')
    ? process.env.MARBLE_PYTHON
    : localEnv.MARBLE_PYTHON;
  const candidates = [
    explicit,
    path.join(rootDir, '.venv', 'bin', 'python'),
    path.join(rootDir, '.venv', 'Scripts', 'python.exe'),
    vaultDir ? path.join(vaultDir, '.venv', 'bin', 'python') : null,
    vaultDir ? path.join(vaultDir, '.venv', 'Scripts', 'python.exe') : null,
  ].filter(Boolean);
  for (const c of candidates) {
    if (isRegularFile(c)) return c;
  }
  if (fallbackPath) {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    const names = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
    for (const name of names) {
      try {
        const lines = execFileSync(cmd, [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
          .trim()
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        for (const found of lines) {
          // Skip Microsoft Store AppExecutionAlias stubs on Windows
          if (process.platform === 'win32' && found.toLowerCase().includes('windowsapps')) continue;
          if (isRegularFile(found)) return found;
        }
      } catch {
        // ignore and try next executable name
      }
    }
  }
  return null;
}

/** Check whether a Python interpreter has all requested modules installed via fast find_spec (non-throwing). */
export function hasPythonModules(pyBin, modules = []) {
  if (!isRegularFile(pyBin)) return false;
  if (!Array.isArray(modules) || modules.length === 0) return true;
  const safeMods = modules.filter((m) => /^[a-zA-Z0-9_]+$/.test(m));
  if (safeMods.length !== modules.length) return false;
  try {
    const probe = `import importlib.util, sys; mods = ${JSON.stringify(safeMods)}; sys.exit(0 if all(importlib.util.find_spec(m) is not None for m in mods) else 1)`;
    execFileSync(pyBin, ['-c', probe], {
      stdio: ['ignore', 'ignore', 'ignore'],
      timeout: 10000,
    });
    return true;
  } catch {
    return false;
  }
}

/** Resolve FFmpeg binary (env/.env.local FFMPEG_BIN -> bundled ffmpeg-static -> PATH ffmpeg). */
export function resolveFfmpegBin(ffmpegStaticPath = null, rootDir = null) {
  const localEnv = rootDir ? loadLocalEnv(rootDir) : {};
  const explicit = Object.hasOwn(process.env, 'FFMPEG_BIN')
    ? process.env.FFMPEG_BIN
    : localEnv.FFMPEG_BIN;
  const candidates = [
    explicit,
    ffmpegStaticPath,
  ].filter(Boolean);
  for (const c of candidates) {
    if (isRegularFile(c)) return c;
  }
  try {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    const found = execFileSync(cmd, ['ffmpeg'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .trim()
      .split(/\r?\n/)[0];
    if (isRegularFile(found)) return found;
  } catch {
    // ignore
  }
  return null;
}

/** Resolve Chrome / Chromium binary (env/.env.local CHROME_PATH / CHROME_BIN -> standard OS paths). */
export function resolveChromeBin(rootDir = null) {
  const localEnv = rootDir ? loadLocalEnv(rootDir) : {};
  const candidates = [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    localEnv.CHROME_PATH,
    localEnv.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : null,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  for (const c of candidates) {
    if (isRegularFile(c)) return c;
  }
  // Fallback: probe system PATH (covers Linux Snap/Flatpak/Nix, Homebrew, custom installs)
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  const names = process.platform === 'win32'
    ? ['chrome', 'msedge', 'chromium']
    : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  for (const name of names) {
    try {
      const lines = execFileSync(cmd, [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
        .trim()
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const found of lines) {
        if (isRegularFile(found)) return found;
      }
    } catch {
      // ignore and try next executable name
    }
  }
  return undefined;
}

const VALID_SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

/** Read a song directory's metadata (`song.json`) and optional single-song `theme.json` override. */
function readSongDir(dir, slug, source, outputRoot) {
  const metaPath = path.join(dir, 'song.json');
  if (!fs.existsSync(metaPath)) return null;
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const themePath = path.join(dir, meta.themeFile || 'theme.json');
  let themeOverride = null;
  if (fs.existsSync(themePath)) {
    themeOverride = JSON.parse(fs.readFileSync(themePath, 'utf8'));
  }
  return {
    slug: meta.slug || slug,
    source,
    dir,
    meta,
    themeOverride,
    outputRoot,
  };
}

/**
 * Resolve a song by slug:
 *   1. Mounted Private Vault (`<vaultDir>/songs/<slug>`) — highest priority
 *   2. Built-in OSS Copyright-Free Demos (`<rootDir>/demos/<slug>`)
 */
export function resolveSongPackage(slug, { rootDir, vaultDir = undefined } = {}) {
  const safeSlug = String(slug || DEFAULT_DEMO_SLUG).trim();
  if (!safeSlug || !VALID_SLUG_RE.test(safeSlug) || safeSlug.includes('..')) {
    throw new Error(`Invalid song slug: "${slug}"`);
  }
  const activeVault = resolveVaultDir(rootDir, vaultDir);
  if (activeVault) {
    const vaultSongDir = path.join(activeVault, 'songs', safeSlug);
    const pkg = readSongDir(vaultSongDir, safeSlug, 'vault', path.join(activeVault, 'output'));
    if (pkg) return pkg;
  }
  const demoDir = path.join(rootDir, 'demos', safeSlug);
  const demoPkg = readSongDir(demoDir, safeSlug, 'demo', path.join(rootDir, 'output'));
  if (demoPkg) return demoPkg;

  const searched = [
    activeVault ? path.join(activeVault, 'songs', safeSlug) : null,
    demoDir,
  ].filter(Boolean);
  throw new Error(`Song "${safeSlug}" not found. Searched: ${searched.join(', ')}`);
}

/** Load a merged catalog of mounted Private Vault songs (if any) + built-in OSS demos. */
export function loadMergedCatalog({ rootDir, vaultDir = undefined } = {}) {
  const activeVault = resolveVaultDir(rootDir, vaultDir);
  const songs = [];
  const seen = new Set();

  if (activeVault) {
    const vaultSongsRoot = path.join(activeVault, 'songs');
    const vaultIdxPath = path.join(vaultSongsRoot, 'index.json');
    if (fs.existsSync(vaultIdxPath)) {
      const idx = JSON.parse(fs.readFileSync(vaultIdxPath, 'utf8'));
      for (const item of idx.songs || []) {
        if (!item?.slug || seen.has(item.slug)) continue;
        const pkg = readSongDir(path.join(vaultSongsRoot, item.slug), item.slug, 'vault', path.join(activeVault, 'output'));
        if (!pkg) continue;
        seen.add(item.slug);
        songs.push({
          ...item,
          source: 'vault',
          hasThemeOverride: Boolean(pkg.themeOverride),
          baseUrl: `../songs/${encodeURIComponent(item.slug)}`,
        });
      }
    } else if (fs.existsSync(vaultSongsRoot)) {
      for (const entry of fs.readdirSync(vaultSongsRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || seen.has(entry.name)) continue;
        const pkg = readSongDir(path.join(vaultSongsRoot, entry.name), entry.name, 'vault', path.join(activeVault, 'output'));
        if (!pkg) continue;
        seen.add(pkg.slug);
        songs.push({
          slug: pkg.slug,
          title: pkg.meta.title || pkg.slug,
          artist: pkg.meta.artist || '',
          themeId: pkg.meta.themeId || 'botanical-summer',
          source: 'vault',
          hasThemeOverride: Boolean(pkg.themeOverride),
          baseUrl: `../songs/${encodeURIComponent(pkg.slug)}`,
        });
      }
    }
  }

  let defaultSong = DEFAULT_DEMO_SLUG;
  const demoIdxPath = path.join(rootDir, 'demos', 'index.json');
  if (fs.existsSync(demoIdxPath)) {
    const demoIdx = JSON.parse(fs.readFileSync(demoIdxPath, 'utf8'));
    if (demoIdx.defaultSong) defaultSong = demoIdx.defaultSong;
    for (const item of demoIdx.songs || []) {
      if (!item?.slug || seen.has(item.slug)) continue;
      seen.add(item.slug);
      songs.push({
        ...item,
        source: 'demo',
        baseUrl: `../demos/${encodeURIComponent(item.slug)}`,
      });
    }
  }

  return {
    defaultSong: songs.some((s) => s.slug === defaultSong) ? defaultSong : (songs[0]?.slug || DEFAULT_DEMO_SLUG),
    vaultActive: Boolean(activeVault),
    songs,
  };
}
