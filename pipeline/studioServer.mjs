/**
 * Shared Zero-Dependency Static + Private Vault HTTP Server (`pipeline/studioServer.mjs`).
 *
 * Used uniformly by `npm run dev`, `pipeline/render_video.mjs`, and `pipeline/capture_shots.mjs`
 * so the browser Studio and headless Playwright renderer share identical routing for:
 *   - `/api/catalog.json` & `/songs/index.json` (dynamic merged Vault + Built-in Demos catalog)
 *   - `/songs/<slug>/*`                         (Vault-first, then built-in `demos/<slug>/*`)
 *   - `/demos/<slug>/*`                         (built-in copyright-free demos)
 *   - `/`, `/web/*`, `/engine/*`, `/assets/*`   (public OSS static files)
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { loadMergedCatalog, resolveVaultDir } from '../engine/config/vaultConfig.mjs';

export const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.lrc': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.opus': 'audio/opus',
  '.mid': 'audio/midi',
  '.midi': 'audio/midi',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
};

function isInsideDir(baseDir, targetPath) {
  const rel = path.relative(baseDir, targetPath);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function hasDotSegment(urlPath) {
  return urlPath.split(/[/\\]/).some((seg) => seg.startsWith('.'));
}

function resolveSafeFile(baseDir, targetPath) {
  if (!isInsideDir(baseDir, targetPath) || !fs.existsSync(targetPath)) {
    return null;
  }
  const realBase = fs.realpathSync(baseDir);
  const realTarget = fs.realpathSync(targetPath);
  if (!isInsideDir(realBase, realTarget)) {
    return null;
  }
  const stat = fs.statSync(realTarget);
  return stat.isFile() ? realTarget : null;
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': MIME_MAP[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-store',
  });
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
}

export function startStudioServer({ rootDir, vaultDir = undefined, port = 0, host = '127.0.0.1' }) {
  const activeVault = resolveVaultDir(rootDir, vaultDir);
  const resolvedRoot = path.resolve(rootDir);
  const demosRoot = path.join(resolvedRoot, 'demos');
  const vaultSongsRoot = activeVault ? path.join(activeVault, 'songs') : null;

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const rawUrl = req.url || '/';
        const qIdx = rawUrl.indexOf('?');
        const rawPath = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
        const queryStr = qIdx >= 0 ? rawUrl.slice(qIdx) : '';

        let cleanUrl;
        try {
          cleanUrl = decodeURIComponent(rawPath);
        } catch {
          res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Bad Request');
          return;
        }

        if (cleanUrl.includes('\0')) {
          res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Bad Request');
          return;
        }

        // Security guard: block backslashes (Windows path separator bypass), hidden files, and dot segments
        if (cleanUrl.includes('\\') || hasDotSegment(cleanUrl)) {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Forbidden');
          return;
        }

        // 1. Dynamic merged catalog endpoint (Vault songs + built-in OSS demos)
        if (cleanUrl === '/api/catalog.json' || cleanUrl === '/songs/index.json') {
          const catalog = loadMergedCatalog({ rootDir: resolvedRoot, vaultDir: activeVault ?? false });
          const body = JSON.stringify(catalog, null, 2);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(body);
          return;
        }

        // 2. Song package asset resolution: Vault first, then built-in demos/
        if (cleanUrl.startsWith('/songs/')) {
          const sub = cleanUrl.slice('/songs/'.length);
          if (vaultSongsRoot && fs.existsSync(vaultSongsRoot)) {
            const safeVaultFile = resolveSafeFile(vaultSongsRoot, path.resolve(vaultSongsRoot, sub));
            if (safeVaultFile) {
              sendFile(res, safeVaultFile);
              return;
            }
          }
          if (fs.existsSync(demosRoot)) {
            const safeDemoFile = resolveSafeFile(demosRoot, path.resolve(demosRoot, sub));
            if (safeDemoFile) {
              sendFile(res, safeDemoFile);
              return;
            }
          }
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Song asset not found');
          return;
        }

        // 3. Static OSS files
        const relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
        let filePath = path.resolve(resolvedRoot, relPath);
        if (filePath !== resolvedRoot && !isInsideDir(resolvedRoot, filePath)) {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Forbidden');
          return;
        }
        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
          if (!cleanUrl.endsWith('/')) {
            const normalizedDirPath = `/${relPath.split('/').filter(Boolean).map(encodeURIComponent).join('/')}/`;
            res.writeHead(302, { Location: `${normalizedDirPath}${queryStr}` });
            res.end();
            return;
          }
          filePath = path.join(filePath, 'index.html');
        }
        const safeStaticFile = resolveSafeFile(resolvedRoot, filePath);
        if (!safeStaticFile) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }
        sendFile(res, safeStaticFile);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(String(err));
      }
    });

    server.on('error', reject);
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({
        server,
        port: addr.port,
        host,
        vaultDir: activeVault,
      });
    });
  });
}
