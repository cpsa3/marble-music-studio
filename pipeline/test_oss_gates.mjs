#!/usr/bin/env node
/**
 * Automated Open-Source Regression & Release-Gate Suite (`npm test`).
 *
 * Verifies:
 *  1. All 3 built-in copyright-free demos across M1..M6 release gates (Pure OSS mode, no vault!)
 *  2. Zero-Python Studio HTTP server routes, dotfile/symlink security guards, malformed URI handling,
 *     and directory trailing-slash redirects
 *  3. Private Vault isolation (`vaultDir: false` & `MARBLE_VAULT_DIR=""`), slug validation,
 *     and malformed/empty `theme.json` cueRule regex safety
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { startStudioServer, MIME_MAP } from './studioServer.mjs';
import { buildStaticPages } from './build_pages.mjs';
import {
  slugifyTitle,
  inferMetaFromFileAndLrc,
  isPathInsideOrEqual,
  initVaultDirectory,
  stageSongPackage,
  buildChartFromLocalMedia,
  synthesizeWavFromMidi,
} from '../engine/audio/localMediaImporter.mjs';
import { parseMidiArrayBuffer } from '../engine/audio/midiParser.js';
import ffmpegStatic from 'ffmpeg-static';
import {
  loadLocalEnv,
  resolveVaultDir,
  resolveSongPackage,
  resolvePythonBin,
  hasPythonModules,
  resolveFfmpegBin,
} from '../engine/config/vaultConfig.mjs';
import {
  HANDWRITING_FONT_STACK,
  CALLIGRAPHY_FONT_STACK,
  SEAL_FONT_STACK,
  CLEAN_CJK_FONT_STACK,
  GLASS_MONO_FONT_STACK,
} from '../engine/config/fontStacks.js';
import { getTheme } from '../engine/planner/themes.js';
import { buildScenePlan } from '../engine/planner/trajectoryPlanner.js';
import { recommendStylesForSong, extractLyricMoodVector } from '../engine/planner/styleRecommender.js';
import {
  tokenizeLyricLine,
  countSingableTokens,
  isPlayableGlyphToken,
  splitPoeticLines,
  bindLineTimings,
  formatDisplayTitle,
  deriveArchPlaqueTexts,
  fitCanvasFontSize,
  LYRIC_CREDIT_RE,
} from '../engine/audio/lyricTokenizer.js';
import { solveOrbitalPolyrhythmTrajectory } from '../engine/physics/orbitalPolyrhythmSolver.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

/** Raw HTTP GET without WHATWG URL normalization (like `curl --path-as-is`). */
function rawHttpGet(host, port, rawPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host, port, path: rawPath, method: 'GET' }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks),
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

// Force Pure OSS mode (ignore any local MARBLE_VAULT_DIR or .env.local during public CI tests)
const cleanEnv = { ...process.env, MARBLE_VAULT_DIR: '' };

const matrix = [
  ['summer-breeze', '--mode', 'vertical-cascade'],
  ['summer-breeze', '--style', 'paper-diorama'],
  ['shuidiaogetou', '--mode', 'vertical-cascade'],
  ['shuidiaogetou', '--mode', 'horizontal-runner'],
  ['shuidiaogetou', '--style', 'rain-lotus-mirror'],
  ['nocturne-etude', '--mode', 'vertical-cascade'],
  ['nocturne-etude', '--style', 'orbital-astrolabe'],
  ['nocturne-etude', '--style', 'cyber-pulse-highway'],
];

console.log('=== 1. Running M1..M6 Physics & Layout Release Gates on Built-In OSS Demos ===');
for (const [song, flag, val] of matrix) {
  execFileSync(process.execPath, [path.join(ROOT, 'pipeline', 'audit_plan.mjs'), '--song', song, flag, val], {
    stdio: 'inherit',
    env: cleanEnv,
  });
}

console.log('\n=== 2. Verifying Zero-Python Dev Server, Demo Assets & HTTP Security Guards ===');
const srv = await startStudioServer({ rootDir: ROOT, vaultDir: false, port: 0 });
try {
  const base = `http://${srv.host}:${srv.port}`;
  for (const rel of [
    '/web/',
    '/api/catalog.json',
    '/demos/index.json',
    '/demos/summer-breeze/audio.mp3',
    '/demos/shuidiaogetou/audio.mp3',
    '/demos/nocturne-etude/audio.mp3',
  ]) {
    const resp = await fetch(`${base}${rel}`);
    assert(resp.ok, `HTTP ${resp.status} for ${rel}`);
    if (rel === '/api/catalog.json') {
      const cat = await resp.json();
      assert(cat.vaultActive === false, `Expected vaultActive=false in Pure OSS mode, got ${cat.vaultActive}`);
      assert(Array.isArray(cat.songs) && cat.songs.length === 3, `Expected 3 built-in demos, got ${cat.songs?.length}`);
      assert(cat.songs.every((s) => s.source === 'demo'), 'All Pure OSS catalog entries must be source="demo"');
      console.log(`  [PASS] /api/catalog.json -> ${cat.songs.length} built-in demos (default=${cat.defaultSong}, vaultActive=false)`);
    } else {
      const buf = await resp.arrayBuffer();
      assert(buf.byteLength >= 100, `Unexpected tiny response for ${rel}: ${buf.byteLength} bytes`);
      console.log(`  [PASS] GET ${rel} -> 200 OK (${buf.byteLength} bytes)`);
    }
  }

  // Dotfile / hidden-path / Windows-backslash / raw traversal blocking (must never serve .git, .env.local*, or ..)
  for (const forbiddenPath of [
    '/.git/config',
    '/.env.local.example',
    '/.gitignore',
    '/%2e%2e/package.json',
    '/songs/%2e%2e/package.json',
    '/../etc/passwd',
    '/demos%5c..%5c.env.local.example',
    '/web%5c..%5c.git%5cconfig',
    '/demos%5csummer-breeze',
  ]) {
    const resp = await rawHttpGet(srv.host, srv.port, forbiddenPath);
    assert(resp.status === 403, `Expected 403 for ${forbiddenPath}, got ${resp.status}`);
    console.log(`  [PASS] RAW GET ${forbiddenPath} -> 403 Forbidden`);
  }

  // Malformed URI must return 400 (never 500)
  const badUriResp = await rawHttpGet(srv.host, srv.port, '/%E0%A4%A');
  assert(badUriResp.status === 400, `Expected 400 for malformed URI, got ${badUriResp.status}`);
  console.log('  [PASS] RAW GET /%E0%A4%A -> 400 Bad Request');

  // Directory without trailing slash must redirect 302 preserving query string (and normalize //web)
  const dirResp = await rawHttpGet(srv.host, srv.port, '/web');
  assert(dirResp.status === 302 && dirResp.headers.location === '/web/',
    `Expected 302 -> /web/, got ${dirResp.status} -> ${dirResp.headers.location}`);
  const dirQueryResp = await rawHttpGet(srv.host, srv.port, '/web?song=summer-breeze');
  assert(dirQueryResp.status === 302 && dirQueryResp.headers.location === '/web/?song=summer-breeze',
    `Expected 302 -> /web/?song=summer-breeze, got ${dirQueryResp.status} -> ${dirQueryResp.headers.location}`);
  const dblSlashResp = await rawHttpGet(srv.host, srv.port, '//web?song=summer-breeze');
  assert(dblSlashResp.status === 302 && dblSlashResp.headers.location === '/web/?song=summer-breeze',
    `Expected 302 -> /web/?song=summer-breeze for //web, got ${dblSlashResp.status} -> ${dblSlashResp.headers.location}`);
  console.log('  [PASS] RAW GET /web, /web?song=... & //web -> 302 normalized trailing-slash redirect');
} finally {
  srv.server.close();
}

console.log('\n=== 3. Verifying Vault Isolation, Symlink Escape Guard, Slug Validation & CueRule Safety ===');
const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-oss-test-'));
const hadEnvVault = Object.hasOwn(process.env, 'MARBLE_VAULT_DIR');
const prevEnvVault = process.env.MARBLE_VAULT_DIR;
try {
  // 3a. Symlink (or directory junction on non-Admin Windows) pointing outside server root must never be served
  const outsideDir = path.join(tmpBase, 'outside');
  const outsideFile = path.join(outsideDir, 'secret.txt');
  const tmpSite = path.join(tmpBase, 'site');
  fs.mkdirSync(outsideDir, { recursive: true });
  fs.mkdirSync(tmpSite, { recursive: true });
  fs.writeFileSync(outsideFile, 'TOP_SECRET', 'utf8');
  let escapeProbePath = '/escape.txt';
  let symlinkCreated = false;
  try {
    fs.symlinkSync(outsideFile, path.join(tmpSite, 'escape.txt'));
    symlinkCreated = true;
  } catch (err) {
    if (process.platform === 'win32' && (err?.code === 'EPERM' || err?.code === 'EACCES')) {
      try {
        fs.symlinkSync(outsideDir, path.join(tmpSite, 'escape_dir'), 'junction');
        escapeProbePath = '/escape_dir/secret.txt';
        symlinkCreated = true;
      } catch {
        console.log('  [SKIP] Symlink/junction creation unavailable on non-elevated Windows host');
      }
    } else {
      throw err;
    }
  }
  if (symlinkCreated) {
    const tmpSrv = await startStudioServer({ rootDir: tmpSite, vaultDir: false, port: 0 });
    try {
      const escResp = await fetch(`http://${tmpSrv.host}:${tmpSrv.port}${escapeProbePath}`);
      assert(escResp.status === 404, `Expected 404 for symlink outside root (${escapeProbePath}), got ${escResp.status}`);
      console.log(`  [PASS] Symlink/junction pointing outside server root blocked (404 on ${escapeProbePath})`);
    } finally {
      tmpSrv.server.close();
    }
  }

  // 3b. Vault isolation: MARBLE_VAULT_DIR="" and vaultDir=false must NOT fall through to .env.local
  const tmpVault = path.join(tmpBase, 'vault');
  fs.mkdirSync(tmpVault, { recursive: true });
  fs.writeFileSync(path.join(tmpSite, '.env.local'), `MARBLE_VAULT_DIR=${tmpVault}\n`, 'utf8');

  delete process.env.MARBLE_VAULT_DIR;
  assert(resolveVaultDir(tmpSite) === tmpVault, 'Expected .env.local MARBLE_VAULT_DIR when env unset');
  assert(resolveVaultDir(tmpSite, false) === null, 'Expected null when cliVaultDir === false');
  process.env.MARBLE_VAULT_DIR = '';
  assert(resolveVaultDir(tmpSite) === null, 'Expected null when MARBLE_VAULT_DIR="" (no .env.local fallthrough)');
  console.log('  [PASS] Vault isolation (vaultDir=false & MARBLE_VAULT_DIR="" override .env.local)');

  // 3c. Strict slug validation rejects hidden / traversal / slash slugs
  for (const badSlug of ['.hidden', '../etc', 'foo/bar', 'a..b', 'bad\\slug']) {
    let threw = false;
    try {
      resolveSongPackage(badSlug, { rootDir: ROOT, vaultDir: false });
    } catch {
      threw = true;
    }
    assert(threw, `Expected resolveSongPackage to reject invalid slug "${badSlug}"`);
  }
  console.log('  [PASS] Strict song slug validation rejects dot-prefix & traversal inputs');

  // 3d. Empty or malformed regex in declarative theme.json cueRules must not crash or match everything
  const safeTheme = getTheme('botanical-summer', {
    cueRules: [
      { key: 'bad', matchPattern: '(unclosed' },
      { key: 'empty', matchPattern: '' },
      { key: 'ok', matchPattern: 'moonlight' },
    ],
  });
  assert(safeTheme.cueRules[0].match.test('anything') === false, 'Malformed cueRule regex must never match');
  assert(safeTheme.cueRules[1].match.test('anything') === false, 'Empty cueRule regex must never match');
  assert(safeTheme.cueRules[2].match.test('Silver Moonlight') === true, 'Valid cueRule regex must still match');
  console.log('  [PASS] Declarative theme.json cueRules safely guard empty & malformed RegExp');

  // 3e. Cross-platform typography stacks & stratified Python requirements pinning
  for (const [name, stack] of [
    ['HANDWRITING_FONT_STACK', HANDWRITING_FONT_STACK],
    ['CALLIGRAPHY_FONT_STACK', CALLIGRAPHY_FONT_STACK],
    ['SEAL_FONT_STACK', SEAL_FONT_STACK],
    ['CLEAN_CJK_FONT_STACK', CLEAN_CJK_FONT_STACK],
  ]) {
    assert(stack.includes('Noto'), `${name} should include Linux Noto CJK fallback`);
    assert(
      stack.includes('Microsoft YaHei') || stack.includes('SimSun') || stack.includes('KaiTi'),
      `${name} should include Windows CJK fallback`
    );
  }
  assert(GLASS_MONO_FONT_STACK.includes('Segoe UI'), 'GLASS_MONO_FONT_STACK should include Windows fallback');
  for (const reqFile of ['requirements-core.txt', 'requirements-ai.txt', 'requirements.txt']) {
    const reqPath = path.join(ROOT, 'pipeline', reqFile);
    assert(fs.existsSync(reqPath), `Missing ${reqFile}`);
    const lines = fs.readFileSync(reqPath, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && !l.startsWith('-r '));
    for (const dep of lines) {
      assert(dep.includes('>=') && dep.includes('<'), `Unpinned Python dependency in ${reqFile}: ${dep}`);
    }
    if (reqFile === 'requirements-core.txt') {
      const coreNames = lines.map((l) => l.split(/[>=<~!]/)[0].trim().toLowerCase());
      for (const forbidden of ['torch', 'torchaudio', 'demucs', 'lightning', 'librosa', 'soundfile']) {
        assert(!coreNames.includes(forbidden), `requirements-core.txt must exclude heavy/AI dep "${forbidden}"`);
      }
    }
  }
  console.log('  [PASS] Cross-platform font stacks & pinned requirements-{core,ai}.txt verified');

  // 3f. Cross-platform Python helper checks (pure stdlib; side-effect-free on workspace __pycache__)
  const pyBin = resolvePythonBin(ROOT, null, { fallbackPath: true });
  if (pyBin) {
    assert(hasPythonModules(pyBin, ['json', 'pathlib']) === true, 'hasPythonModules should detect stdlib modules');
    assert(hasPythonModules(pyBin, ['nonexistent_marble_pkg_xyz']) === false, 'hasPythonModules should reject missing modules');

    const pyScript = [
      'import ast, os, sys, tempfile, zipfile, py_compile',
      'from pathlib import Path',
      `root = Path(${JSON.stringify(ROOT)})`,
      'sys.dont_write_bytecode = True',
      'sys.path.insert(0, str(root / "pipeline"))',
      'with tempfile.TemporaryDirectory() as pyc_dir:',
      '    for pf in sorted((root / "pipeline").glob("*.py")):',
      '        py_compile.compile(str(pf), cfile=str(Path(pyc_dir) / (pf.stem + ".pyc")), doraise=True)',
      '# Verify all Core Python scripts only import stdlib + requirements-core.txt packages',
      'allowed_core = {"numpy", "scipy", "PIL", "mido"}',
      'stdlib_mods = set(getattr(sys, "stdlib_module_names", ())) | set(sys.builtin_module_names) | {"__future__", "argparse", "json", "math", "os", "pathlib", "re", "shutil", "subprocess", "sys", "tempfile", "typing", "urllib", "zipfile"}',
      'for core_name in ("synth_foley.py", "generate_covers.py", "generate_demos.py", "audit_video_frames.py", "setup_sofa.py"):',
      '    tree = ast.parse((root / "pipeline" / core_name).read_text(encoding="utf-8"))',
      '    for node in ast.walk(tree):',
      '        if isinstance(node, ast.Import):',
      '            for alias in node.names:',
      '                top = alias.name.split(".")[0]',
      '                assert top in stdlib_mods or top in allowed_core, f"{core_name} imports non-core dep: {top}"',
      '        elif isinstance(node, ast.ImportFrom) and node.module:',
      '            top = node.module.split(".")[0]',
      '            assert top in stdlib_mods or top in allowed_core, f"{core_name} imports non-core dep: {top}"',
      'import separate_stems as ss',
      'class FakeCuda: is_available = staticmethod(lambda: True)',
      'class FakeNoCuda: is_available = staticmethod(lambda: False)',
      'class FakeMps: is_available = staticmethod(lambda: True)',
      'class FakeNoMps: is_available = staticmethod(lambda: False)',
      'class FakeTorchCuda:',
      '    cuda = FakeCuda',
      '    class backends: mps = FakeMps',
      'class FakeTorchMps:',
      '    cuda = FakeNoCuda',
      '    class backends: mps = FakeMps',
      'class FakeTorchCpu:',
      '    cuda = FakeNoCuda',
      '    class backends: mps = FakeNoMps',
      'assert ss.resolve_torch_device("auto", FakeTorchCuda) == "cuda"',
      'assert ss.resolve_torch_device("auto", FakeTorchMps) == "mps"',
      'assert ss.resolve_torch_device("auto", FakeTorchCpu) == "cpu"',
      'assert ss.resolve_torch_device("cpu", FakeTorchCuda) == "cpu"',
      'with tempfile.TemporaryDirectory() as lrc_td:',
      '    lrc_p = Path(lrc_td) / "multi.lrc"',
      '    lrc_p.write_text("\\n".join([',
      '        "[00:02.00] Lyrics: Test Author",',
      '        "[00:02.50] Producer: Studio Bot",',
      '        "[00:02.80] Written by: Composer X",',
      '        "[00:03.00] 监制：测试团队",',
      '        "[00:03.20] OP：Demo Publishing",',
      '        "[00:04.00] Don\\x27t stop summer breeze",',
      '        "[00:08.00] きょうのスター光る",',
      '        "[00:12.00] 밤하늘 별빛",',
      '        "[00:16.00] ロック・ン・ロール",',
      '        "[00:20.00] Привіт, п\\x27ять зірок",',
      '        "[00:24.00] Hello × World ÷ 2",',
      '        "[00:28.00] c\\x27est l\\x27e\\u0301te\\u0301",',
      '    ]) + "\\n", encoding="utf-8")',
      '    rows = ss.parse_lrc_lines(lrc_p)',
      '    assert len(rows) == 7, f"Expected 7 non-credit lines, got {len(rows)}"',
      '    assert [r["syllables"] for r in rows] == [4, 7, 5, 6, 3, 3, 2], f"Unexpected syllables: {[r[\'syllables\'] for r in rows]}"',
      'import importlib.util',
      'if importlib.util.find_spec("PIL") and importlib.util.find_spec("numpy"):',
      '    import generate_covers as gc',
      '    from PIL import Image',
      '    pal_none = gc.get_palette({"title": None, "themeId": "moonlit-nocturne"})',
      '    assert not gc.WIDE_SCRIPT_RE.search(pal_none["tagline"]) and pal_none["seal_char"] == "♪"',
      '    pal_en = gc.get_palette({"title": "Summer Breeze", "themeId": "botanical-summer"})',
      '    assert not gc.WIDE_SCRIPT_RE.search(pal_en["tagline"]) and pal_en["seal_char"] == "S"',
      '    pal_zh = gc.get_palette({"title": "水调歌头", "themeId": "ink-porcelain"})',
      '    assert gc.WIDE_SCRIPT_RE.search(pal_zh["tagline"]) and pal_zh["seal_char"] == "青"',
      '    dummy_v = Image.new("RGB", (1080, 1920), (20, 24, 34))',
      '    dummy_3x4 = Image.new("RGB", (1080, 1440), (20, 24, 34))',
      '    assert gc.make_xhs_titled(dummy_3x4, {"title": None, "artist": None}, pal_none).size == (1080, 1440)',
      '    assert gc.make_bili_16x9(dummy_v, {"title": None, "artist": None}, pal_none).size == (1920, 1080)',
      'import cycles_bake_lib as cbl',
      'assert cbl.setup_cycles_metal_gpu is cbl.setup_cycles_gpu',
      'assert cbl.resolve_cycles_backend_order("AUTO") == ["OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"]',
      'assert cbl.resolve_cycles_backend_order("CUDA") == ["CUDA"]',
      'assert cbl.resolve_cycles_backend_order("CPU") == []',
      'bad_backend = False',
      'try: cbl.resolve_cycles_backend_order("INVALID_XYZ")',
      'except ValueError: bad_backend = True',
      'assert bad_backend, "Invalid CYCLES_BACKEND must raise ValueError"',
      'with tempfile.TemporaryDirectory() as env_td:',
      '    env_root = Path(env_td)',
      '    (env_root / ".env.local").write_text("CYCLES_BACKEND=HIP\\n", encoding="utf-8")',
      '    prev_cb = os.environ.pop("CYCLES_BACKEND", None)',
      '    try:',
      '        assert cbl.resolve_cycles_backend_order(None, root=env_root) == ["HIP"]',
      '        os.environ["CYCLES_BACKEND"] = "OPTIX"',
      '        assert cbl.resolve_cycles_backend_order(None, root=env_root) == ["OPTIX"]',
      '    finally:',
      '        if prev_cb is not None: os.environ["CYCLES_BACKEND"] = prev_cb',
      '        else: os.environ.pop("CYCLES_BACKEND", None)',
      'import setup_sofa as sofa',
      'with tempfile.TemporaryDirectory() as td:',
      '    td_p = Path(td)',
      '    bad_zip = td_p / "evil.zip"',
      '    with zipfile.ZipFile(bad_zip, "w") as zf: zf.writestr("../escape.txt", "nope")',
      '    threw = False',
      '    try: sofa.safe_extract_zip(bad_zip, td_p / "out")',
      '    except ValueError: threw = True',
      '    assert threw, "Zip-slip entry must be rejected"',
      '    good_zip = td_p / "good.zip"',
      '    with zipfile.ZipFile(good_zip, "w") as zf: zf.writestr("ok.ckpt", "weights")',
      '    sofa.safe_extract_zip(good_zip, td_p / "out")',
      '    assert (td_p / "out" / "ok.ckpt").read_text() == "weights"',
      '    fake_sofa = td_p / "SOFA"',
      '    (fake_sofa / "modules" / "rmvpe").mkdir(parents=True)',
      '    (fake_sofa / "modules" / "rmvpe" / "spec.py").write_text("mel_output = torch.matmul(self.mel_basis, magnitude)\\n")',
      '    res1 = sofa.apply_sofa_patches(fake_sofa)',
      '    assert res1["load_wav"] and res1["spec"]',
      '    assert "self.mel_basis.to(magnitude.device)" in (fake_sofa / "modules" / "rmvpe" / "spec.py").read_text()',
      '    res2 = sofa.apply_sofa_patches(fake_sofa)',
      '    assert res2["load_wav"] and not res2["spec"]',
    ].join('\n');
    execFileSync(pyBin, ['-c', pyScript], { stdio: 'inherit', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONUTF8: '1' } });
    console.log('  [PASS] Python AST Core-import audit, py_compile (no __pycache__), CUDA->MPS->CPU, Cycles .env.local & SOFA verified');
  }

  console.log('\n=== 4. Verifying Multilingual Tokenization, Style Recommender & EN/JA/KO/Instrumental Plans ===');
  // 4a. Exact round-trip tokenization across CJK, English contractions, Japanese morae, Korean Hangul, accented Latin & mixed
  const samples = [
    '明月几时有 把酒问青天',
    "Don't stop, summer's golden breeze!",
    'きょうのスター光る雨',
    'ロック・ン・ロール',
    '밤하늘 별빛 아래서',
    "L'étoile brille dans la nuit",
    "c'est l'e\u0301te\u0301",
    "Привіт, п'ять зірок",
    'φως 2026',
    '夏日 Summer breeze 2026',
  ];
  for (const s of samples) {
    const toks = tokenizeLyricLine(s);
    assert(toks.map((t) => t.text).join('') === s, `Round-trip mismatch for "${s}"`);
  }
  const jaSingable = tokenizeLyricLine('きょうのスター').filter((t) => t.singable).map((t) => t.text);
  assert(jaSingable.join('|') === 'きょ|う|の|ス|ター', `Unexpected Japanese mora split: ${jaSingable.join('|')}`);
  const jaDotToks = tokenizeLyricLine('ロック・ン・ロール');
  assert(
    jaDotToks.filter((t) => t.singable).map((t) => t.text).join('|') === 'ロ|ッ|ク|ン|ロー|ル',
    'Katakana middle dot ・ must be a non-singable separator'
  );
  const nfdToks = tokenizeLyricLine("c'est l'e\u0301te\u0301").filter((t) => t.singable);
  assert(nfdToks.length === 2 && nfdToks[1].text === "l'e\u0301te\u0301" && nfdToks[1].script === 'latin', 'NFD combining accent must stay attached');
  const ukToks = tokenizeLyricLine("Привіт, п'ять зірок").filter((t) => t.singable);
  assert(ukToks.length === 3 && ukToks[1].text === "п'ять" && ukToks[0].script === 'cyrillic', 'Ukrainian Cyrillic apostrophe word must stay intact');
  assert(tokenizeLyricLine('φως 2026').filter((t) => t.singable).map((t) => t.script).join('|') === 'greek|alnum');
  assert(countSingableTokens('Hello × World ÷ 2') === 3, 'Math symbols × and ÷ must not count as singable tokens');
  const enSingable = tokenizeLyricLine("Don't stop, summer's here!").filter((t) => t.singable).map((t) => t.text);
  assert(enSingable.join('|') === "Don't|stop|summer's|here", `Unexpected English word split: ${enSingable.join('|')}`);
  assert(isPlayableGlyphToken('夏') && isPlayableGlyphToken('きょ') && isPlayableGlyphToken('별') && isPlayableGlyphToken("don't"));
  assert(!isPlayableGlyphToken('') && !isPlayableGlyphToken('   ') && !isPlayableGlyphToken('，！...'));
  assert(LYRIC_CREDIT_RE.test('Lyrics: Jane Doe') && LYRIC_CREDIT_RE.test('Producer: Bot') && LYRIC_CREDIT_RE.test('作词：测试'));
  assert(splitPoeticLines('Golden sunlight').length === 1, 'Short English phrase should stay on 1 line');
  assert(splitPoeticLines('Hello, 世界!').length === 1, 'Short mixed EN+CJK phrase should stay on 1 line');
  assert(splitPoeticLines('밤하늘 별빛 아래서').length === 1, 'Short Korean line should stay on 1 line');
  assert(splitPoeticLines('明月几时有 把酒问青天').length === 2, 'Classic 2-clause CJK line should split into 2');
  const lopsidedSplit = splitPoeticLines('Hey, we are walking down the long road together tonight');
  assert(
    lopsidedSplit.length === 2 && lopsidedSplit[0].split(/\s+/).length >= 3,
    `Lopsided comma must not orphan first word: ${JSON.stringify(lopsidedSplit)}`
  );
  const enSplit = splitPoeticLines('Walking down the avenue under golden summer skies');
  assert(enSplit.length === 2 && !enSplit[0].endsWith(' ') && !enSplit[1].startsWith(' '), 'Long English line must split on word boundary');

  // bindLineTimings resilience: undefined nextLineTime, unsorted chord hits, leading punctuation monotonicity
  const safeBound = bindLineTimings({
    linesArr: ['“Hello world tonight”'],
    lineTime: 4.0,
    nextLineTime: undefined,
    allHits: [{ time: 5.2 }, { time: 4.1 }, { time: 4.11 }, { time: 4.12 }, { time: 4.6 }],
    hasLabeledVocalHits: false,
  });
  assert(safeBound && safeBound[0].every((item) => Number.isFinite(item.t0)), 'bindLineTimings must never emit NaN t0');
  assert(safeBound[0][0].t0 === safeBound[0][1].t0, 'Leading punctuation must share first singable token t0');
  for (let i = 1; i < safeBound[0].length; i++) {
    assert(safeBound[0][i].t0 >= safeBound[0][i - 1].t0, 'bindLineTimings must stay monotonic');
  }
  const fakeCtx = {
    _sz: 36,
    set font(v) { const m = /(\d+)px/.exec(v); if (m) this._sz = Number(m[1]); },
    measureText(s) { return { width: s.length * this._sz * 0.52 + 12 }; },
  };
  assert(fitCanvasFontSize(fakeCtx, 'Test', '700', 'sans-serif', 36, 0, 18) === 36, 'maxWidth<=0 must safely return baseSize');
  const fitSz = fitCanvasFontSize(fakeCtx, 'A very long English badge title', '700', 'sans-serif', 36, 300, 14);
  assert(fitSz >= 14 && fakeCtx.measureText('A very long English badge title').width <= 300, 'fitCanvasFontSize must step down to prevent hinting overshoot');
  assert(fitCanvasFontSize(fakeCtx, 'A very long English badge title', '700', 'sans-serif', 36, 120, 14) === 14, 'fitCanvasFontSize must clamp at minSize');

  // Verify zero duplicate keywords inside any MOOD_LEXICON axis
  const recSrc = fs.readFileSync(path.join(ROOT, 'engine', 'planner', 'styleRecommender.js'), 'utf8');
  for (const m of recSrc.matchAll(/(\w+):\s*\{[^}]*words:\s*\[([\s\S]*?)\]/g)) {
    const words = [...m[2].matchAll(/'([^']+)'/g)].map((w) => w[1].toLowerCase());
    const uniq = new Set(words);
    assert(uniq.size === words.length, `Duplicate keyword in MOOD_LEXICON.${m[1]}`);
  }

  assert(formatDisplayTitle('Summer Breeze') === 'Summer Breeze' && formatDisplayTitle('水调歌头') === '《水调歌头》');
  const enPlaque = deriveArchPlaqueTexts({ title: 'Neon Skyline' });
  assert(enPlaque.climax === 'NEON SKYLINE' && enPlaque.scenic === 'CRESCENDO', `Unexpected English plaque: ${JSON.stringify(enPlaque)}`);
  const customPlaque = deriveArchPlaqueTexts({ title: 'Any', themeOverride: { archPlaques: ['ACT I', 'ACT II'] } });
  assert(customPlaque.climax === 'ACT I' && customPlaque.scenic === 'ACT II');
  console.log('  [PASS] Multilingual tokenizer (ZH/EN/JA/KO/EU/Cyrillic/Greek/NFD), timing binder, line breaking & plaques');

  // 4b. Style recommender English lexicon, Unicode word-boundary guard, lexicon dedup & pure-instrumental DNA
  const nostalgiaMood = extractLyricMoodVector({
    title: 'Autumn Postcard Diary',
    lyrics: [{ text: 'Writing memories in my paper notebook with origami leaves' }],
  });
  assert(nostalgiaMood.moodVector.paper_nostalgia >= 0.8, `Expected paper_nostalgia >= 0.8, got ${nostalgiaMood.moodVector.paper_nostalgia}`);
  const falsePosMood = extractLyricMoodVector({
    title: 'Morning Commute',
    lyrics: [{ text: 'The train carries grain across the pink drink äzen özen üzen' }],
  });
  assert(falsePosMood.rawScores.rain_zen === 0, `Word boundary bug: "train/grain" matched rain_zen (${JSON.stringify(falsePosMood.matchedKeywords.rain_zen)})`);
  assert(falsePosMood.rawScores.guofeng_ink === 0, `Unicode boundary bug: "pink/drink/äzen" matched guofeng_ink (${JSON.stringify(falsePosMood.matchedKeywords.guofeng_ink)})`);
  const moonPoemMood = extractLyricMoodVector({ title: '水调歌头', lyrics: [{ text: '明月几时有 把酒问青天' }] });
  assert(moonPoemMood.rawScores.guofeng_ink > 0 && moonPoemMood.rawScores.nocturne_luxury === 0, 'Single-char 月 must not bleed into nocturne_luxury');
  const jaMood = extractLyricMoodVector({ title: '雨音の夜', lyrics: [{ text: '夜の雨と蛍の光' }] });
  assert(jaMood.rawScores.rain_zen > 0 && jaMood.rawScores.nocturne_luxury > 0, 'Japanese imagery should score rain_zen & nocturne_luxury');

  const instHits = Array.from({ length: 40 }, (_, k) => ({
    time: 2.0 + k * 0.45,
    midi: [57, 60, 64, 69, 67, 64, 60, 59][k % 8],
    strength: k % 4 === 0 ? 0.88 : 0.62,
    isStrong: k % 4 === 0,
    pitchNorm: 0.4 + (k % 5) * 0.1,
    source: 'lead',
  }));
  const instRec = recommendStylesForSong({ title: 'Piano Prelude in A Minor', hits: instHits, lyrics: [], duration: 24 });
  assert(
    instRec.isInstrumental === true &&
      instRec.best &&
      instRec.best.rationaleEn.includes('Pure-instrumental') &&
      instRec.best.rationaleEn.includes('title cue:') &&
      instRec.best.rationale.includes('曲名蕴含'),
    'Instrumental recommendation must cite both acoustic DNA and matched title cue'
  );
  console.log(`  [PASS] Multilingual Style Recommender (Unicode word-boundary + pure-instrumental -> ${instRec.best.styleId})`);

  // 4c. Full buildScenePlan across English word-labeled hits, whitespace-label fallback, JA/KO unlabeled & 0-lyric instrumental
  const enWords = ['Summer', 'breeze', 'over', 'golden', 'skies', 'Tonight', 'we', 'follow', 'starlight'];
  const enHits = Array.from({ length: 28 }, (_, k) => ({
    time: 3.6 + k * 0.45,
    midi: 62 + (k % 7),
    strength: k % 4 === 0 ? 0.86 : 0.66,
    isStrong: k % 4 === 0,
    pitchNorm: (k % 7) / 7,
    source: k < enWords.length ? 'vocal' : 'lead',
    word: k < enWords.length ? enWords[k] : undefined,
  }));
  const enLyrics = [
    { time: 3.6, text: 'Summer breeze over golden skies' },
    { time: 5.85, text: 'Tonight we follow starlight' },
  ];
  const enM1 = buildScenePlan({ duration: 20, hits: enHits, lyrics: enLyrics, title: 'Summer Skyline', artist: 'Studio', mode: 'vertical-cascade' });
  assert(enM1.lyrics.length === 2 && enM1.lyrics.every((l) => Array.isArray(l.charTimings) && l.charTimings.length > 0), 'English word-labeled M1 must bind charTimings');
  assert(enM1.endingCard && enM1.endingCard.title === '— Summer Skyline —' && !/[完手账]/.test(enM1.endingCard.subtitle), `English endingCard leaked Chinese: ${JSON.stringify(enM1.endingCard)}`);
  const zhM1 = buildScenePlan({ duration: 20, hits: instHits, lyrics: [], title: '水调歌头', mode: 'vertical-cascade' });
  assert(zhM1.endingCard && zhM1.endingCard.title === '— 水调歌头 · 完 —', 'Chinese endingCard format must remain preserved');

  // Whitespace-only vocal labels must fall back cleanly to Mode 2 unlabeled karaoke
  const wsVocalHits = instHits.map((h) => ({ ...h, source: 'vocal', char: '   ' }));
  const wsFallback = buildScenePlan({ duration: 20, hits: wsVocalHits, lyrics: enLyrics, title: 'Summer Skyline', mode: 'vertical-cascade' });
  assert(wsFallback.lyrics.every((l) => Array.isArray(l.charTimings) && l.charTimings.length > 0), 'Whitespace-only vocal labels must fall back to Mode 2 timings');

  const enM3 = buildScenePlan({ duration: 20, hits: enHits, lyrics: enLyrics, title: 'Summer Skyline', mode: 'paper-diorama' });
  assert(enM3.obstacles.some((o) => o.mechKind === 'charTile' && enWords.includes(o.char)), 'English word-labeled M3 must generate playable charTiles');
  const enM4 = buildScenePlan({ duration: 20, hits: enHits, lyrics: enLyrics, title: 'Summer Skyline', mode: 'orbital-astrolabe' });
  assert(enM4.obstacles.some((o) => o.mechKind === 'starGlyphNode' && enWords.includes(o.char)), 'English word-labeled M4 must generate starGlyphNodes');
  const emptyOrb = solveOrbitalPolyrhythmTrajectory({ hits: [], duration: 10 });
  assert(emptyOrb.nodes.every((nd) => nd.char !== '星'), 'Empty orbital solver fallback must not inject hardcoded Chinese 星');
  const enM5 = buildScenePlan({ duration: 20, hits: enHits, lyrics: enLyrics, title: 'Summer Skyline', mode: 'coaster-3d' });
  assert(enM5.obstacles.some((o) => o.mechKind === 'charPlatform' && enWords.includes(o.char)), 'English word-labeled M5 must generate charPlatforms');
  assert(enM5.archways.length > 0 && enM5.archways.every((a) => a.plaqueText !== '云海烟雨'), 'English M5 archway plaques must be dynamic (not hardcoded Chinese)');

  const jkUnlabeledLyrics = [
    { time: 3.6, text: 'きょうのスター光る雨' },
    { time: 7.4, text: '밤하늘 별빛 아래' },
  ];
  const jkPlan = buildScenePlan({ duration: 20, hits: instHits, lyrics: jkUnlabeledLyrics, title: 'Starlight Rain', mode: 'horizontal-runner' });
  assert(jkPlan.lyrics.length === 2 && jkPlan.lyrics.every((l) => Array.isArray(l.charTimings) && l.charTimings.length > 0), 'Unlabeled JA/KO LRC must auto-bind paced karaoke timings');

  const pureInstPlan = buildScenePlan({ duration: 24, hits: instHits, lyrics: [], title: 'Nocturne Op.1', mode: 'cyber-pulse-highway' });
  assert(pureInstPlan.lyrics.length === 0 && pureInstPlan.obstacles.length >= 20, 'Pure instrumental plan must build cleanly with 0 lyrics');

  // Static guard: no renderer hardcodes `《${title}》` or Chinese-only `|| '青'` / `|| '夏'` fallbacks
  for (const rFile of [
    'cyberVoxelCoasterRenderer.js',
    'luminousGlassRenderer.js',
    'coaster3dRenderer.js',
    'paperDioramaRenderer.js',
    'orbitalAstrolabeRenderer.js',
    'rainLotusRenderer.js',
    'inkMusicboxRenderer.js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, 'engine', 'render', rFile), 'utf8');
    assert(!src.includes('《${title}》'), `${rFile} must use formatDisplayTitle instead of hardcoded 《\${title}》`);
    assert(!/\|\|\s*['"][青夏]['"]/.test(src), `${rFile} must use '♪' instead of hardcoded Chinese glyph fallback`);
  }
  console.log('  [PASS] Full EN (M1/M3/M4/M5), whitespace fallback, JA/KO unlabeled (M2), 0-lyric Instrumental (M6) & renderer i18n guards verified');

  console.log('\n=== 5. Verifying Unified CLI (`bin/marble-studio.mjs`) & Zero-Python Local Media Importer ===');
  const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const cliBin = path.join(ROOT, pkgJson.bin?.['marble-studio'] || 'bin/marble-studio.mjs');
  assert(fs.existsSync(cliBin), 'package.json bin.marble-studio must point to an existing executable');

  // 5a. Importer unit tests (slugify, LRC/filename inference, Vault repo-boundary guard, .env.local preservation)
  assert(slugifyTitle('Summer Breeze (2026)') === 'summer-breeze-2026');
  const zhSlug = slugifyTitle('我的原创曲目');
  assert(/^track-[0-9a-f]{8}$/.test(zhSlug) && zhSlug === slugifyTitle('我的原创曲目'), `Unexpected non-ASCII slug: ${zhSlug}`);
  const liveSlugA = slugifyTitle('月色小调 (Live)');
  const liveSlugB = slugifyTitle('夏日微风 (Live)');
  assert(liveSlugA !== 'live' && liveSlugA !== liveSlugB && /^live-[0-9a-f]{6}$/.test(liveSlugA), `Non-ASCII tag collision: ${liveSlugA}`);
  const inf1 = inferMetaFromFileAndLrc({ inputPath: '/tmp/Jane_Doe - Neon_Rain.mp3', lrcText: '' });
  assert(inf1.artist === 'Jane Doe' && inf1.title === 'Neon Rain', `Bad filename inference: ${JSON.stringify(inf1)}`);
  const inf2 = inferMetaFromFileAndLrc({
    inputPath: '/tmp/raw_demo.mp3',
    lrcText: '[ti:Moonlight Sonata]\n[ar:Beethoven]\n[00:05.00] Hello',
  });
  assert(inf2.title === 'Moonlight Sonata' && inf2.artist === 'Beethoven', `Bad LRC meta inference: ${JSON.stringify(inf2)}`);
  assert(MIME_MAP['.aac'] === 'audio/aac' && MIME_MAP['.opus'] === 'audio/opus', 'MIME_MAP must include .aac and .opus');

  // Repo-boundary guard must catch normal subdirs, `..`-prefixed subdirs, AND dangling symlinks pointing inside ROOT
  assert(isPathInsideOrEqual(ROOT, path.join(ROOT, '..vault')) === true, '..-prefixed subdir inside ROOT must be blocked');
  const badVaultCandidates = [path.join(ROOT, 'illegal-vault'), path.join(ROOT, '..vault')];
  const danglingLink = path.join(tmpBase, 'dangling-into-root');
  try {
    fs.symlinkSync(path.join(ROOT, 'nonexistent-inside-root-target'), danglingLink);
    assert(isPathInsideOrEqual(ROOT, danglingLink) === true, 'Dangling symlink pointing into ROOT must be blocked');
    badVaultCandidates.push(danglingLink);
  } catch (err) {
    if (process.platform === 'win32' && (err?.code === 'EPERM' || err?.code === 'EACCES')) {
      console.log('  [SKIP] Dangling symlink test unavailable on non-elevated Windows host');
    } else {
      throw err;
    }
  }
  for (const badVault of badVaultCandidates) {
    let blocked = false;
    try {
      initVaultDirectory(badVault, { rootDir: ROOT });
    } catch {
      blocked = true;
    }
    assert(blocked, `initVaultDirectory must reject "${badVault}"`);
  }

  // Test --link preserves existing .env.local keys, quotes special chars (NTFS-safe on Windows), and updates in-place
  const fakeOssRoot = path.join(tmpBase, 'fake-oss-root');
  fs.mkdirSync(fakeOssRoot, { recursive: true });
  fs.writeFileSync(path.join(fakeOssRoot, '.env.local'), 'CHROME_BIN=/usr/bin/chrome\n', 'utf8');
  const linkedVaultDir = path.join(
    tmpBase,
    process.platform === 'win32' ? 'linked vault #1 (test)' : 'linked vault #1 "quoted"'
  );
  initVaultDirectory(linkedVaultDir, { rootDir: fakeOssRoot, linkEnv: true });
  const envAfter1 = fs.readFileSync(path.join(fakeOssRoot, '.env.local'), 'utf8');
  assert(envAfter1.includes('CHROME_BIN=/usr/bin/chrome') && envAfter1.includes('MARBLE_VAULT_DIR="'), 'init --link must preserve existing keys & quote special chars');
  assert(loadLocalEnv(fakeOssRoot).MARBLE_VAULT_DIR === path.resolve(linkedVaultDir), 'loadLocalEnv must round-trip quoted paths');
  const linkedVaultDir2 = path.join(tmpBase, 'linked-vault-2');
  initVaultDirectory(linkedVaultDir2, { rootDir: fakeOssRoot, linkEnv: true });
  const envAfter2 = fs.readFileSync(path.join(fakeOssRoot, '.env.local'), 'utf8');
  assert(
    loadLocalEnv(fakeOssRoot).MARBLE_VAULT_DIR === path.resolve(linkedVaultDir2) &&
      (envAfter2.match(/MARBLE_VAULT_DIR=/g) || []).length === 1,
    'init --link must update existing MARBLE_VAULT_DIR in-place'
  );
  // Explicitly verify escaped-quote parsing in loadLocalEnv on every OS (including Windows without illegal NTFS filenames)
  const quoteFixtureRoot = path.join(tmpBase, 'env-quote-fixture');
  fs.mkdirSync(quoteFixtureRoot, { recursive: true });
  fs.writeFileSync(path.join(quoteFixtureRoot, '.env.local'), 'MARBLE_VAULT_DIR="/tmp/my \\"quoted\\" #1 vault"\n', 'utf8');
  assert(loadLocalEnv(quoteFixtureRoot).MARBLE_VAULT_DIR === '/tmp/my "quoted" #1 vault', 'loadLocalEnv must unescape embedded quotes');

  // Test stageSongPackage overwrite guard, atomic no-orphan failure, short WAV clamping, self-reimport & MIDI WAV synth
  const ffmpegBin = resolveFfmpegBin(ffmpegStatic, ROOT);
  const unitVault = path.join(tmpBase, 'unit-vault');
  initVaultDirectory(unitVault, { rootDir: ROOT });

  // Corrupt / malformed MIDI fuzz guards (must throw clean Error, never hang or OOM!)
  const corruptMid = path.join(tmpBase, 'corrupt.mid');
  fs.writeFileSync(corruptMid, Buffer.from([0x4d, 0x54]));
  let corruptErr = null;
  try {
    stageSongPackage({ inputPath: corruptMid, targetVaultDir: unitVault, slug: 'corrupt-mid', ffmpegBin });
  } catch (e) {
    corruptErr = e;
  }
  assert(corruptErr && !(corruptErr instanceof RangeError), `Expected clean Error on truncated MIDI, got ${corruptErr}`);
  assert(!fs.existsSync(path.join(unitVault, 'songs', 'corrupt-mid')), 'Failed import must NOT leave orphan songDir');

  const malformedMidis = [
    // 5-byte overflowing VLQ (previously could shift negative and spin infinitely)
    Uint8Array.from([
      0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0,
      0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 9,
      0x00, 0xff, 0x03, 0x81, 0x80, 0x80, 0x80, 0x00, 0x00,
    ]),
    // Zero ticksPerBeat (division === 0)
    Uint8Array.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 0]),
    // Truncated Meta 0x03 length exceeding track bounds
    Uint8Array.from([
      0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0,
      0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 5,
      0x00, 0xff, 0x03, 0x40, 0x41,
    ]),
  ];
  for (const rawMid of malformedMidis) {
    let threwMid = false;
    try {
      parseMidiArrayBuffer(rawMid.buffer.slice(rawMid.byteOffset, rawMid.byteOffset + rawMid.byteLength));
    } catch (e) {
      threwMid = Boolean(e && !(e instanceof RangeError));
    }
    assert(threwMid, 'Malformed MIDI must throw clean Error without hanging or RangeError');
  }
  let blockedHugeWav = false;
  try {
    synthesizeWavFromMidi({ duration: 999999, melodyHits: [] }, path.join(tmpBase, 'huge.wav'));
  } catch {
    blockedHugeWav = true;
  }
  assert(blockedHugeWav, 'synthesizeWavFromMidi must reject unbounded duration to prevent OOM');

  // Ultra-short 0.5s silent WAV must clamp fallback hits and highlight strictly inside duration
  const tinyWav = path.join(tmpBase, 'tiny_05s.wav');
  const tinySamples = 11025; // 0.5s @ 22050Hz
  const tinyBuf = Buffer.alloc(44 + tinySamples * 2);
  tinyBuf.write('RIFF', 0); tinyBuf.writeUInt32LE(36 + tinySamples * 2, 4); tinyBuf.write('WAVE', 8);
  tinyBuf.write('fmt ', 12); tinyBuf.writeUInt32LE(16, 16); tinyBuf.writeUInt16LE(1, 20); tinyBuf.writeUInt16LE(1, 22);
  tinyBuf.writeUInt32LE(22050, 24); tinyBuf.writeUInt32LE(44100, 28); tinyBuf.writeUInt16LE(2, 32); tinyBuf.writeUInt16LE(16, 34);
  tinyBuf.write('data', 36); tinyBuf.writeUInt32LE(tinySamples * 2, 40);
  fs.writeFileSync(tinyWav, tinyBuf);
  const tinyBuilt = buildChartFromLocalMedia({ audioPath: tinyWav, ffmpegBin });
  assert(tinyBuilt.chart.tracks.vocal_melody.every((h) => h.time <= tinyBuilt.chart.duration), 'Short audio fallback hits must not exceed duration');
  assert(tinyBuilt.highlight.duration <= tinyBuilt.chart.duration, 'Short audio highlight duration must not exceed track duration');

  const midiStaged = stageSongPackage({
    inputPath: path.join(ROOT, 'demos', 'nocturne-etude', 'melody.mid'),
    targetVaultDir: unitVault,
    slug: 'unit-midi',
    title: 'Unit MIDI Track',
    ffmpegBin,
  });
  const wavHeader = fs.readFileSync(path.join(midiStaged.songDir, 'audio.wav')).subarray(0, 12);
  assert(wavHeader.subarray(0, 4).toString('ascii') === 'RIFF' && wavHeader.subarray(8, 12).toString('ascii') === 'WAVE', 'Standalone MIDI import must synthesize valid RIFF/WAVE audio');
  assert(midiStaged.meta.lyricsFile === null && midiStaged.meta.midiFile === 'melody.mid');
  let blockedOverwrite = false;
  try {
    stageSongPackage({
      inputPath: path.join(ROOT, 'demos', 'nocturne-etude', 'melody.mid'),
      targetVaultDir: unitVault,
      slug: 'unit-midi',
      ffmpegBin,
    });
  } catch {
    blockedOverwrite = true;
  }
  assert(blockedOverwrite, 'stageSongPackage must refuse overwriting existing slug without force');
  // Re-import in-place with force (copyIfDifferent guard)
  const reStaged = stageSongPackage({
    inputPath: path.join(midiStaged.songDir, 'audio.wav'),
    midiPath: path.join(midiStaged.songDir, 'melody.mid'),
    targetVaultDir: unitVault,
    slug: 'unit-midi',
    ffmpegBin,
    force: true,
  });
  assert(fs.statSync(path.join(reStaged.songDir, 'audio.wav')).size > 44, 'Re-importing in-place with --force must not truncate audio');
  console.log('  [PASS] Zero-Python importer unit checks (slugify, dangling-symlink/..vault guard, atomic rollback, .env.local round-trip, WAV synth)');

  // 5b. Full CLI subprocess checks executed from an external working directory (cwd != ROOT)
  const cliCwd = path.join(tmpBase, 'external-cwd');
  fs.mkdirSync(cliCwd, { recursive: true });
  const runCli = (args, extraEnv = {}) =>
    spawnSync(process.execPath, [cliBin, ...args], {
      cwd: cliCwd,
      encoding: 'utf8',
      env: { ...process.env, MARBLE_VAULT_DIR: '', ...extraEnv },
    });

  const verRes = runCli(['--version']);
  assert(verRes.status === 0 && verRes.stdout.trim() === pkgJson.version, `CLI --version mismatch: ${verRes.stdout}`);
  assert(runCli(['--help']).status === 0 && runCli(['help', 'render']).status === 0, 'CLI help commands must exit 0');

  const docRes = runCli(['doctor', '--json']);
  assert(docRes.status === 0, `doctor --json failed: ${docRes.stderr}`);
  const docJson = JSON.parse(docRes.stdout);
  assert(docJson.node.ok && docJson.ffmpeg.ok && docJson.demos.count >= 3, `Unexpected doctor report: ${docRes.stdout}`);

  const stylesRes = runCli(['styles', '--json']);
  assert(stylesRes.status === 0 && JSON.parse(stylesRes.stdout).length >= 7, 'styles --json must list implemented style packs');

  const vaultEmptyRes = runCli(['vault', '--json']);
  assert(vaultEmptyRes.status === 0 && JSON.parse(vaultEmptyRes.stdout).vaultActive === false, 'vault --json must honor isolated env');

  // External init + import MP3+LRC + import MIDI + vault list
  assert(runCli(['init', './cli-vault']).status === 0, 'CLI init ./cli-vault failed');
  const impMp3 = runCli([
    'import', path.join(ROOT, 'demos', 'summer-breeze', 'audio.mp3'),
    '--lrc', path.join(ROOT, 'demos', 'summer-breeze', 'lyrics.lrc'),
    '--vault', './cli-vault',
    '--slug', 'cli-summer',
  ]);
  assert(impMp3.status === 0, `CLI import MP3 failed: ${impMp3.stderr}`);
  const impMid = runCli([
    'import', path.join(ROOT, 'demos', 'nocturne-etude', 'melody.mid'),
    '--vault', './cli-vault',
    '--slug', 'cli-midi',
  ]);
  assert(impMid.status === 0, `CLI import MIDI failed: ${impMid.stderr}`);
  const vaultPopRes = runCli(['vault', '--vault', './cli-vault', '--json']);
  const vaultPop = JSON.parse(vaultPopRes.stdout);
  assert(
    vaultPop.vaultActive === true &&
      vaultPop.songs.some((s) => s.slug === 'cli-summer' && s.source === 'vault') &&
      vaultPop.songs.some((s) => s.slug === 'cli-midi' && s.source === 'vault'),
    'CLI vault --json must list newly imported songs'
  );

  // Direct File Mode (ephemeral staging): recommend --json (strict JSON stdout!), audit MP3+LRC, audit standalone MIDI
  const beforeTmpEntries = new Set(fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('marble-studio-')));
  const recDirect = runCli([
    'recommend', path.join(ROOT, 'demos', 'summer-breeze', 'audio.mp3'),
    '--lrc', path.join(ROOT, 'demos', 'summer-breeze', 'lyrics.lrc'),
    '--json',
  ]);
  assert(recDirect.status === 0, `CLI direct recommend failed: ${recDirect.stderr}`);
  const recDirectJson = JSON.parse(recDirect.stdout);
  assert(recDirectJson.best?.styleId === 'paper-diorama', `Unexpected direct recommend style: ${recDirectJson.best?.styleId}`);

  const auditMp3 = runCli([
    'audit', path.join(ROOT, 'demos', 'summer-breeze', 'audio.mp3'),
    '--lrc', path.join(ROOT, 'demos', 'summer-breeze', 'lyrics.lrc'),
    '--style', 'auto',
  ]);
  assert(auditMp3.status === 0, `CLI direct MP3+LRC audit failed:\n${auditMp3.stdout}\n${auditMp3.stderr}`);

  const auditMid = runCli([
    'audit', path.join(ROOT, 'demos', 'nocturne-etude', 'melody.mid'),
    '--style', 'obsidian-horology',
  ]);
  assert(auditMid.status === 0, `CLI direct standalone MIDI audit failed:\n${auditMid.stdout}\n${auditMid.stderr}`);

  const afterTmpEntries = fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('marble-studio-') && !beforeTmpEntries.has(f));
  assert(afterTmpEntries.length === 0, `Ephemeral CLI staging dirs leaked: ${afterTmpEntries.join(', ')}`);

  // Fail-fast & security rejection tests
  const cliSrc = fs.readFileSync(cliBin, 'utf8');
  assert(!cliSrc.includes("spawn('cmd'"), 'openInBrowser on Windows must not invoke cmd.exe (use rundll32.exe)');
  const phantomVault = path.join(cliCwd, 'phantom-vault-must-not-exist');
  const badImp = runCli(['import', './nonexistent-file.mp3', '--vault', phantomVault]);
  assert(badImp.status !== 0 && !fs.existsSync(phantomVault), 'Failed import must not create phantom vault dir');

  const negativeCases = [
    ['unknown-cmd'],
    ['render', 'summer-breeze', '--stlye', 'auto'],
    ['render', 'summer-breeze', '--style'],
    ['render', 'summer-breeze', '--style', '--'],
    ['render', 'summer-breeze', '--style', '-h'],
    ['render', 'summer-breeze', '--start='],
    ['render', 'summer-breeze', '--crf='],
    ['render', 'summer-breeze', '--sfx-db='],
    ['render', 'summer-breeze', '--fps', 'abc'],
    ['render', 'summer-breeze', '--clip=-5'],
    ['render', 'summer-breeze', '--clip', 'abc'],
    ['render', 'summer-breeze', '--clip', '45', '--duration', '20'],
    ['preview', 'summer-breeze', '--port', '0abc'],
    ['vault', '--vault', './nonexistent-vault'],
    ['doctor', '--vault', './nonexistent-vault'],
    ['vault', 'unexpected-extra-arg'],
    ['init', path.join(ROOT, 'should-reject')],
    ['init', path.join(ROOT, '..vault')],
    ['import', path.join(ROOT, 'demos', 'summer-breeze', 'audio.mp3'), '--vault', ROOT],
    ['align', './local-file.mp3'],
    ['audit', './does-not-exist.mp3'],
  ];
  for (const badArgs of negativeCases) {
    const r = runCli(badArgs);
    assert(r.status !== 0, `Expected non-zero exit for invalid CLI args: ${JSON.stringify(badArgs)}`);
  }
  console.log('  [PASS] Unified CLI subprocess suite (external cwd, doctor/styles/vault/init/import/direct-recommend/audit/cleanup/guards)');

  console.log('\n=== 6. Verifying GitHub Pages Packager, Release Parity, Workflows & Community Governance ===');
  // 6a. Version parity across package.json, package-lock.json & CLI --version
  const lockJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
  assert(
    pkgJson.version === '1.0.0' &&
      lockJson.version === pkgJson.version &&
      lockJson.packages?.['']?.version === pkgJson.version,
    `Version mismatch: package.json=${pkgJson.version}, lock=${lockJson.version}, lockRoot=${lockJson.packages?.['']?.version}`
  );
  assert(pkgJson.private === true, 'package.json must mark private: true until published to npm');
  assert(pkgJson.scripts?.['build:pages'], 'package.json must define scripts["build:pages"]');
  assert(pkgJson.scripts?.studio, 'package.json must define scripts.studio');

  // 6b. All engine/*.js files must use bare 'three' imports (no relative node_modules/three imports)
  const walkFiles = (dir) => {
    const res = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) res.push(...walkFiles(full));
      else if (entry.isFile()) res.push(full);
    }
    return res;
  };
  for (const jsFile of walkFiles(path.join(ROOT, 'engine')).filter((p) => p.endsWith('.js'))) {
    const src = fs.readFileSync(jsFile, 'utf8');
    assert(!/from\s+['"][^'"]*node_modules\/three/.test(src), `Relative node_modules/three import left in ${jsFile}`);
  }

  // 6c. Build static GitHub Pages bundle into temp dir and verify structure & safety guards
  const pagesOut = path.join(tmpBase, 'pages-dist');
  const pagesRes = buildStaticPages({ rootDir: ROOT, outDir: pagesOut });
  assert(pagesRes.demoCount === 3 && pagesRes.threeFileCount >= 10 && pagesRes.totalFiles >= 50, `Unexpected Pages build stats: ${JSON.stringify(pagesRes)}`);
  for (const mustExist of [
    '.nojekyll',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'index.html',
    'web/index.html',
    'api/catalog.json',
    'vendor/three/LICENSE',
    'vendor/three/build/three.module.js',
    'vendor/three/build/three.core.js',
    'vendor/three/examples/jsm/libs/draco/gltf/draco_decoder.wasm',
    'demos/summer-breeze/audio.mp3',
  ]) {
    assert(fs.existsSync(path.join(pagesOut, mustExist)), `Missing Pages output file: ${mustExist}`);
  }
  assert(!fs.existsSync(path.join(pagesOut, 'node_modules')), 'Pages dist must never contain node_modules/');
  const staticCat = JSON.parse(fs.readFileSync(path.join(pagesOut, 'api', 'catalog.json'), 'utf8'));
  assert(staticCat.vaultActive === false && staticCat.songs.length === 3 && staticCat.songs.every((s) => s.baseUrl.startsWith('../demos/')), 'Invalid static api/catalog.json');
  assert(walkFiles(path.join(pagesOut, 'engine')).every((p) => !p.endsWith('.mjs')), 'Pages dist/engine must exclude Node-only *.mjs');
  const bakedDistFiles = walkFiles(path.join(pagesOut, 'assets', 'baked'));
  assert(
    bakedDistFiles.length >= 19 &&
      bakedDistFiles.filter((p) => p.endsWith('.glb')).length >= 3 &&
      bakedDistFiles.every((p) => !p.toLowerCase().endsWith('.jpg')),
    `Pages dist/assets/baked must include >=19 files (3 .glb) and exclude *.jpg (got ${bakedDistFiles.length})`
  );

  // Refuse unsafe Pages output directories (repo root, ancestor, protected dirs, regular files, symlinks)
  const dummyExistingFile = path.join(tmpBase, 'do-not-delete.txt');
  fs.writeFileSync(dummyExistingFile, 'keep', 'utf8');
  const unsafePagesOuts = [
    ROOT,
    path.dirname(ROOT),
    path.join(ROOT, '.git'),
    path.join(ROOT, 'web'),
    path.join(ROOT, 'engine'),
    path.join(ROOT, 'package.json'),
    dummyExistingFile,
  ];
  if (fs.existsSync(danglingLink) || (() => { try { fs.lstatSync(danglingLink); return true; } catch { return false; } })()) {
    unsafePagesOuts.push(danglingLink);
  }
  for (const unsafeOut of unsafePagesOuts) {
    let blocked = false;
    try {
      buildStaticPages({ rootDir: ROOT, outDir: unsafeOut });
    } catch {
      blocked = true;
    }
    assert(blocked, `buildStaticPages must refuse unsafe outDir: ${unsafeOut}`);
  }
  assert(fs.readFileSync(dummyExistingFile, 'utf8') === 'keep', 'Refused file outDir must remain untouched');
  const pagesCli = path.join(ROOT, 'pipeline', 'build_pages.mjs');
  assert(spawnSync(process.execPath, [pagesCli, '--help'], { encoding: 'utf8' }).status === 0, 'build_pages --help must exit 0');
  assert(spawnSync(process.execPath, [pagesCli, '--unknown-flag'], { encoding: 'utf8' }).status !== 0, 'build_pages must reject unknown flag');
  assert(spawnSync(process.execPath, [pagesCli, '--out-dir'], { encoding: 'utf8' }).status !== 0, 'build_pages must reject missing --out-dir value');
  assert(spawnSync(process.execPath, [pagesCli, '--out-dir='], { encoding: 'utf8' }).status !== 0, 'build_pages must reject empty --out-dir=');
  assert(spawnSync(process.execPath, [pagesCli, '--out-dir', '   '], { encoding: 'utf8' }).status !== 0, 'build_pages must reject whitespace --out-dir');

  // 6d. Community governance, workflows, bilingual docs, markdown links & privacy/supply-chain hygiene
  const requiredFiles = [
    '.gitattributes',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'README.md',
    'README.en.md',
    'CONTRIBUTING.md',
    'CODE_OF_CONDUCT.md',
    'SECURITY.md',
    'CHANGELOG.md',
    'docs/PRIVATE_VAULT_GUIDE.md',
    'docs/ENGINE_ADAPTER.md',
    '.github/workflows/ci.yml',
    '.github/workflows/pages.yml',
    '.github/PULL_REQUEST_TEMPLATE.md',
    '.github/ISSUE_TEMPLATE/bug_report.yml',
    '.github/ISSUE_TEMPLATE/feature_request.yml',
    '.github/ISSUE_TEMPLATE/config.yml',
  ];
  const forbiddenDocPatterns = [
    /\/Users\/[a-zA-Z0-9._-]+/,
    /[A-Za-z]:\\Users\\[a-zA-Z0-9._-]+/,
    /\bnpx\s+marble-studio\b/,
  ];
  for (const rel of requiredFiles) {
    const abs = path.join(ROOT, rel);
    assert(fs.existsSync(abs), `Missing required release file: ${rel}`);
    const txt = fs.readFileSync(abs, 'utf8');
    assert(txt.trim().length > 20, `Release file unexpectedly empty: ${rel}`);
    for (const re of forbiddenDocPatterns) {
      assert(!re.test(txt), `Privacy or package-squatting leak (${re}) detected in ${rel}`);
    }
  }
  // Ensure CLI & core pipeline files never tell users to run unpublished `npx marble-studio`
  for (const rel of ['bin/marble-studio.mjs', 'engine/audio/localMediaImporter.mjs', 'pipeline/recommend_style.mjs']) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert(!/\bnpx\s+marble-studio\b/.test(txt), `Unpublished "npx marble-studio" reference found in ${rel}`);
  }
  // Allowlist guard: OSS demos/ contains only approved copyright-free demo entries and zero private songs/ dir
  const demoEntries = fs.readdirSync(path.join(ROOT, 'demos')).filter((n) => !n.startsWith('.')).sort();
  assert(
    JSON.stringify(demoEntries) === JSON.stringify(['index.json', 'nocturne-etude', 'shuidiaogetou', 'summer-breeze']),
    `Unexpected entries in demos/: ${JSON.stringify(demoEntries)}`
  );
  assert(!fs.existsSync(path.join(ROOT, 'songs')), 'Public OSS repository must not contain a root songs/ directory');
  // Verify relative local markdown links & <img src="./..."> inside README.md, README.en.md & CONTRIBUTING.md exist on disk
  for (const docRel of ['README.md', 'README.en.md', 'CONTRIBUTING.md']) {
    const docTxt = fs.readFileSync(path.join(ROOT, docRel), 'utf8');
    for (const m of docTxt.matchAll(/\]\((\.?\/?[^)#:\s]+)\)/g)) {
      const target = m[1];
      if (/^https?:\/\//i.test(target)) continue;
      const resolved = path.resolve(ROOT, target);
      assert(fs.existsSync(resolved), `Broken relative link "${target}" in ${docRel}`);
    }
    for (const m of docTxt.matchAll(/(?:src|srcset)="(\.\/[^"]+)"/g)) {
      const resolved = path.resolve(ROOT, m[1]);
      assert(fs.existsSync(resolved), `Broken asset src/srcset "${m[1]}" in ${docRel}`);
    }
  }
  const ciYml = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert(Object.hasOwn(docJson.python || {}, 'tier1Core'), 'doctor --json must expose python.tier1Core');
  for (const token of ['ubuntu-latest', 'macos-latest', 'windows-latest', 'python-core-pil', 'requirements-core.txt', 'build:pages', 'out.python?.tier1Core']) {
    assert(ciYml.includes(token), `ci.yml missing expected entry: ${token}`);
  }
  const pagesYml = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'pages.yml'), 'utf8');
  for (const token of ['build:pages', 'upload-pages-artifact', 'deploy-pages', 'path: dist']) {
    assert(pagesYml.includes(token), `pages.yml missing expected entry: ${token}`);
  }
  const issueCfg = fs.readFileSync(path.join(ROOT, '.github', 'ISSUE_TEMPLATE', 'config.yml'), 'utf8');
  for (const line of issueCfg.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const urlMatch = /^url:\s*(.+)$/.exec(trimmed);
    if (urlMatch) {
      assert(/^https?:\/\//i.test(urlMatch[1].trim()), `GitHub config.yml contact_links.url must be absolute http(s): ${trimmed}`);
    }
  }
  console.log(`  [PASS] Static Pages packager (${pagesRes.totalFiles} files, ${(pagesRes.totalBytes / 1048576).toFixed(2)} MB), v1.0.0 parity, workflows & governance verified`);
} finally {
  if (hadEnvVault) process.env.MARBLE_VAULT_DIR = prevEnvVault;
  else delete process.env.MARBLE_VAULT_DIR;
  fs.rmSync(tmpBase, { recursive: true, force: true });
}

console.log('\nALL MARBLE-MUSIC-STUDIO OSS TESTS PASSED!');
