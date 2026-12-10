#!/usr/bin/env node
/**
 * Zero-Dependency Static Web Studio Packager for GitHub Pages (`npm run build:pages`).
 *
 * Produces a self-contained static directory (`dist/` by default) that runs identically at
 * any root URL or GitHub Pages project subpath (`https://<user>.github.io/<repo>/`) with:
 *   - ZERO external bundler dependencies (keeps local `npm run dev` 100% zero-compile!)
 *   - ZERO `node_modules/` directory in output (copies ONLY the minimal Three.js runtime +
 *     transitively imported `three/addons/*` ESM files + Draco WASM/JS decoder into `vendor/three/`)
 *   - Pre-generated static `api/catalog.json` from `demos/index.json` (zero 404s on first load!)
 *   - `.nojekyll` marker so GitHub Pages serves every asset verbatim
 *
 * Usage:
 *   npm run build:pages
 *   node pipeline/build_pages.mjs --out-dir ./dist
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPathInsideOrEqual } from '../engine/audio/localMediaImporter.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PROTECTED_SUBDIRS = ['.git', '.github', 'web', 'engine', 'pipeline', 'demos', 'assets', 'bin', 'docs', 'node_modules'];

function copyDirFiltered(srcDir, dstDir, filterFn = () => true) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (!filterFn(srcPath, entry)) continue;
    if (entry.isDirectory()) {
      copyDirFiltered(srcPath, dstPath, filterFn);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function collectFilesRecursive(dir, extFilter = null) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFilesRecursive(full, extFilter));
    else if (entry.isFile() && (!extFilter || extFilter(full))) out.push(full);
  }
  return out;
}

/**
 * Scan browser JS files under `engine/` and `web/` for `three/addons/...` specifiers,
 * then BFS-trace every transitive relative ESM import inside `node_modules/three/` so
 * future Three.js upgrades never miss an internal helper file.
 */
function traceRequiredThreeFiles(rootDir) {
  const threeRoot = path.join(rootDir, 'node_modules', 'three');
  if (!fs.existsSync(threeRoot)) {
    throw new Error(`Three.js package not found at ${threeRoot}. Run "npm install" first.`);
  }

  const queue = [];
  const visited = new Set();

  const enqueueRel = (relFromThreeRoot, { required = false, importedFrom = '' } = {}) => {
    const norm = relFromThreeRoot.replace(/\\/g, '/');
    const abs = path.join(threeRoot, norm);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      if (required) {
        throw new Error(`Missing required Three.js runtime file "${norm}" (referenced by ${importedFrom || 'build_pages'}).`);
      }
      return;
    }
    if (visited.has(norm)) return;
    visited.add(norm);
    queue.push(norm);
  };

  // Core ESM runtime (`three.module.js` imports `./three.core.js` in Three r170+)
  enqueueRel('build/three.module.js', { required: true });
  enqueueRel('build/three.core.js');

  // Discover all `three/addons/...` entry points referenced by our browser codebase
  const addonSpecRe = /(?:from\s+|import\s*\(\s*)['"]three\/addons\/([^'"]+)['"]/g;
  for (const dir of [path.join(rootDir, 'engine'), path.join(rootDir, 'web')]) {
    for (const filePath of collectFilesRecursive(dir, (p) => p.endsWith('.js'))) {
      const src = fs.readFileSync(filePath, 'utf8');
      let m;
      while ((m = addonSpecRe.exec(src)) !== null) {
        enqueueRel(path.posix.join('examples/jsm', m[1]), { required: true, importedFrom: path.relative(rootDir, filePath) });
      }
    }
  }

  // BFS transitive relative imports (`from './...'`, `import './...'`, `import('./...')`)
  // and any `three/addons/...` cross-references inside Three.js addons
  const relImportRe = /(?:from\s+|import\s*\(?\s*)['"](\.\.?\/[^'"]+)['"]/g;
  while (queue.length > 0) {
    const curRel = queue.shift();
    const curAbs = path.join(threeRoot, curRel);
    if (!curAbs.endsWith('.js') && !curAbs.endsWith('.mjs')) continue;
    const src = fs.readFileSync(curAbs, 'utf8');
    let m;
    while ((m = relImportRe.exec(src)) !== null) {
      const targetRel = path.posix.normalize(path.posix.join(path.posix.dirname(curRel), m[1]));
      if (!targetRel.startsWith('..')) {
        enqueueRel(targetRel);
      }
    }
    addonSpecRe.lastIndex = 0;
    while ((m = addonSpecRe.exec(src)) !== null) {
      enqueueRel(path.posix.join('examples/jsm', m[1]), { required: false, importedFrom: curRel });
    }
  }

  // Include Draco glTF WASM + JS decoder bundle used by Cycles-baked `.glb` stages
  const dracoDir = path.join(threeRoot, 'examples', 'jsm', 'libs', 'draco', 'gltf');
  if (fs.existsSync(dracoDir)) {
    for (const filePath of collectFilesRecursive(dracoDir)) {
      const rel = path.relative(threeRoot, filePath).replace(/\\/g, '/');
      visited.add(rel);
    }
  }

  return [...visited].sort();
}

function measureDirStats(dir) {
  let files = 0;
  let bytes = 0;
  for (const f of collectFilesRecursive(dir)) {
    files += 1;
    bytes += fs.statSync(f).size;
  }
  return { files, bytes };
}

function resolvePathForRootCheck(p) {
  let cur = path.resolve(p);
  const trailing = [];
  while (!fs.existsSync(cur)) {
    const parent = path.dirname(cur);
    if (parent === cur) break;
    trailing.unshift(path.basename(cur));
    cur = parent;
  }
  let realBase = cur;
  try {
    realBase = fs.realpathSync(cur);
  } catch {
    // ignore
  }
  return trailing.length ? path.join(realBase, ...trailing) : realBase;
}

function assertSafeOutputDir(absRoot, absOut) {
  const resolvedOut = resolvePathForRootCheck(absOut);
  if (absOut === path.parse(absOut).root || resolvedOut === path.parse(resolvedOut).root) {
    throw new Error(`Refusing to use filesystem root as Pages output directory: ${absOut}`);
  }
  if (isPathInsideOrEqual(absOut, absRoot)) {
    throw new Error(`Refusing to overwrite repository root or ancestor directory as Pages output: ${absOut}`);
  }
  for (const sub of PROTECTED_SUBDIRS) {
    const protectedPath = path.join(absRoot, sub);
    if (isPathInsideOrEqual(protectedPath, absOut)) {
      throw new Error(`Refusing to write Pages output inside protected repository directory "${sub}/": ${absOut}`);
    }
  }
  try {
    const st = fs.lstatSync(absOut);
    if (!st.isDirectory()) {
      throw new Error(`Refusing to overwrite existing non-directory path as Pages output: ${absOut}`);
    }
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }
}

export function buildStaticPages({ rootDir = ROOT_DIR, outDir = path.join(ROOT_DIR, 'dist') } = {}) {
  const absRoot = path.resolve(rootDir);
  const absOut = path.resolve(outDir);

  assertSafeOutputDir(absRoot, absOut);

  fs.rmSync(absOut, { recursive: true, force: true });
  fs.mkdirSync(absOut, { recursive: true });

  // 1. Root redirect index.html + .nojekyll + repository license & third-party notices
  fs.copyFileSync(path.join(absRoot, 'index.html'), path.join(absOut, 'index.html'));
  fs.writeFileSync(path.join(absOut, '.nojekyll'), '', 'utf8');
  for (const noticeFile of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
    const srcNotice = path.join(absRoot, noticeFile);
    if (fs.existsSync(srcNotice)) {
      fs.copyFileSync(srcNotice, path.join(absOut, noticeFile));
    }
  }

  // 2. Copy web/ UI and rewrite importmap to self-contained `../vendor/three/`
  copyDirFiltered(path.join(absRoot, 'web'), path.join(absOut, 'web'), (_p, entry) => !entry.name.startsWith('.'));
  const webIndexPath = path.join(absOut, 'web', 'index.html');
  const rawHtml = fs.readFileSync(webIndexPath, 'utf8');
  const patchedHtml = rawHtml
    .replace('"../node_modules/three/build/three.module.js"', '"../vendor/three/build/three.module.js"')
    .replace('"../node_modules/three/examples/jsm/"', '"../vendor/three/examples/jsm/"');
  if (!patchedHtml.includes('../vendor/three/build/three.module.js') || patchedHtml.includes('node_modules')) {
    throw new Error('Failed to rewrite web/index.html importmap cleanly for static Pages bundle.');
  }
  fs.writeFileSync(webIndexPath, patchedHtml, 'utf8');

  // 3. Copy browser ESM engine/ (strictly skip Node-only *.mjs files & dotfiles)
  copyDirFiltered(
    path.join(absRoot, 'engine'),
    path.join(absOut, 'engine'),
    (_p, entry) => !entry.name.startsWith('.') && !entry.name.endsWith('.mjs')
  );
  const bakedKitPath = path.join(absOut, 'engine', 'render', 'cyclesBakedKit.js');
  const rawKit = fs.readFileSync(bakedKitPath, 'utf8');
  const patchedKit = rawKit.replace(
    "'../node_modules/three/examples/jsm/libs/draco/gltf/'",
    "'../vendor/three/examples/jsm/libs/draco/gltf/'"
  );
  if (!patchedKit.includes('../vendor/three/examples/jsm/libs/draco/gltf/') || patchedKit.includes('node_modules')) {
    throw new Error('Failed to rewrite cyclesBakedKit.js DEFAULT_DRACO_PATH for static Pages bundle.');
  }
  fs.writeFileSync(bakedKitPath, patchedKit, 'utf8');

  // 4. Copy minimal traced Three.js runtime + addons + Draco decoder (+ upstream LICENSE) into vendor/three/
  const threeRoot = path.join(absRoot, 'node_modules', 'three');
  const threeFiles = traceRequiredThreeFiles(absRoot);
  for (const rel of threeFiles) {
    const src = path.join(threeRoot, rel);
    const dst = path.join(absOut, 'vendor', 'three', rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  const threeLicenseSrc = path.join(threeRoot, 'LICENSE');
  if (fs.existsSync(threeLicenseSrc)) {
    fs.copyFileSync(threeLicenseSrc, path.join(absOut, 'vendor', 'three', 'LICENSE'));
  }

  // 5. Copy Cycles-baked 3D assets (`assets/baked/` — skip dotfiles & debug JPGs)
  copyDirFiltered(
    path.join(absRoot, 'assets', 'baked'),
    path.join(absOut, 'assets', 'baked'),
    (_p, entry) => !entry.name.startsWith('.') && !entry.name.toLowerCase().endsWith('.jpg')
  );

  // 6. Copy built-in 100% copyright-free demos/ & pre-generate static `api/catalog.json` (zero 404s!)
  copyDirFiltered(
    path.join(absRoot, 'demos'),
    path.join(absOut, 'demos'),
    (_p, entry) => !entry.name.startsWith('.')
  );
  const demoIdx = JSON.parse(fs.readFileSync(path.join(absRoot, 'demos', 'index.json'), 'utf8'));
  const staticCatalog = {
    defaultSong: demoIdx.defaultSong || 'summer-breeze',
    vaultActive: false,
    songs: (demoIdx.songs || []).map((item) => ({
      ...item,
      source: 'demo',
      baseUrl: `../demos/${encodeURIComponent(item.slug)}`,
    })),
  };
  fs.mkdirSync(path.join(absOut, 'api'), { recursive: true });
  fs.writeFileSync(
    path.join(absOut, 'api', 'catalog.json'),
    JSON.stringify(staticCatalog, null, 2) + '\n',
    'utf8'
  );

  // Verify zero stray `node_modules` references remain in dist/web or dist/engine
  for (const filePath of [
    ...collectFilesRecursive(path.join(absOut, 'web'), (p) => /\.(html|js)$/.test(p)),
    ...collectFilesRecursive(path.join(absOut, 'engine'), (p) => p.endsWith('.js')),
  ]) {
    const content = fs.readFileSync(filePath, 'utf8');
    if (content.includes('node_modules')) {
      throw new Error(`Unexpected "node_modules" reference remaining in static bundle: ${filePath}`);
    }
  }

  const stats = measureDirStats(absOut);
  return {
    outDir: absOut,
    threeFileCount: threeFiles.length,
    totalFiles: stats.files,
    totalBytes: stats.bytes,
    demoCount: staticCatalog.songs.length,
  };
}

function parseCliArgs(argv) {
  let outDir = path.join(ROOT_DIR, 'dist');
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      return { help: true };
    }
    if (arg === '--out-dir' || arg === '--out') {
      const next = argv[i + 1];
      const trimmed = typeof next === 'string' ? next.trim() : '';
      if (!trimmed || trimmed.startsWith('-')) {
        throw new Error(`Option "${arg}" requires a non-empty output directory path.`);
      }
      outDir = path.resolve(process.cwd(), trimmed);
      i += 1;
      continue;
    }
    if (arg.startsWith('--out-dir=') || arg.startsWith('--out=')) {
      const val = arg.slice(arg.indexOf('=') + 1).trim();
      if (!val) throw new Error(`Option "${arg.slice(0, arg.indexOf('='))}" requires a non-empty path.`);
      outDir = path.resolve(process.cwd(), val);
      continue;
    }
    throw new Error(`Unknown argument: "${arg}". Use --out-dir <path> or --help.`);
  }
  return { help: false, outDir };
}

function isDirectCliRun() {
  if (!process.argv[1]) return false;
  let invoked = path.resolve(process.argv[1]);
  let self = __filename;
  try { invoked = fs.realpathSync(invoked); } catch { /* ignore */ }
  try { self = fs.realpathSync(self); } catch { /* ignore */ }
  return process.platform === 'win32'
    ? invoked.toLowerCase() === self.toLowerCase()
    : invoked === self;
}

// Direct CLI execution
if (isDirectCliRun()) {
  try {
    const parsed = parseCliArgs(process.argv.slice(2));
    if (parsed.help) {
      console.log(
        'Usage: node pipeline/build_pages.mjs [--out-dir <dir>]\n\n' +
        'Build a self-contained static Web Studio bundle for GitHub Pages (default: ./dist).'
      );
      process.exit(0);
    }
    const res = buildStaticPages({ rootDir: ROOT_DIR, outDir: parsed.outDir });
    console.log(
      `[Pages Build] Built static Web Studio -> ${res.outDir}\n` +
      `  Files: ${res.totalFiles} (Three.js runtime subset: ${res.threeFileCount} files, Demos: ${res.demoCount})\n` +
      `  Size:  ${(res.totalBytes / (1024 * 1024)).toFixed(2)} MB (zero node_modules, subpath-safe, ready for GitHub Pages)`
    );
  } catch (err) {
    console.error(`[Pages Build Error] ${err?.message || err}`);
    process.exit(1);
  }
}
