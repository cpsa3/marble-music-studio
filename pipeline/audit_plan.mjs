#!/usr/bin/env node
/**
 * V6.0 Strict Release-Gate Full-Song Physics, 3D Projection, Horizontal-Glide & Clip-Safety Audit
 * (`npm run audit -- --song summer-breeze` or `--vault ../marble-private-vault --song <slug>`).
 *
 * Verifies 15 strict mathematical invariants across 00:00..END BEFORE spending GPU time on 60fps rendering:
 *  1. 0 visual-center obstacle overlaps (< 118px)
 *  2. 0 rotated bar-corner intersections (exact 2D SAT OBB)
 *  3. 0 severe mid-flight tunneling clips
 *  4. 0 bridge-to-obstacle overlaps (< 85px)
 *  5. 0 lyric-to-bridge overlaps (world + 24° oblique projection)
 *  6. 0 lyric-to-obstacle overlaps (world + 24° oblique projection)
 *  7. 0 lyric-to-sticker overlaps + 7b. 0 lyric-to-lyric card overlaps
 *  8. 0 offscreen 3D-projected ball frames @ 20Hz under 24° oblique pitch + yaw sway
 *  9. 0 left/right clipped 3D-projected lyric edges across each line's entire sung window
 * 10. 0 sung lyrics outside mobile UI safe-zone [240..1490]
 * 11. V5 Horizontal-Glide & Staircase Diversity (camXSpan >= 700px, maxRun >= 3, smooth maxCamVx <= 560 px/s)
 * 12. V5 Clip Opening Frame & Badge Safety (0 stale half-cut top lyrics, 0 badge-to-lyric pixel collisions)
 * 13. Exact Newtonian elastic-reflection rate >= 88.0%
 * 14. 0 long dead gaps (> 3.5s)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildScenePlan,
  CAMERA_V5,
  computeCameraPose,
  projectWorldPxToScreen,
  project3dPointToScreen,
} from '../engine/planner/trajectoryPlanner.js';
import { parseLrc } from '../engine/audio/audioAnalyzer.js';
import { isPlayableGlyphToken } from '../engine/audio/lyricTokenizer.js';
import { recommendStylesForSong } from '../engine/planner/styleRecommender.js';
import { resolveGenerationProfile } from '../engine/config/modeRegistry.js';
import { DEFAULT_DEMO_SLUG, resolveSongPackage } from '../engine/config/vaultConfig.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  let song = DEFAULT_DEMO_SLUG;
  let mode = null;
  let style = null;
  let aspect = null;
  let vaultDir = null;
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--song' && argv[i + 1]) song = argv[++i];
    else if (argv[i] === '--mode' && argv[i + 1]) mode = argv[++i];
    else if (argv[i] === '--style' && argv[i + 1]) style = argv[++i];
    else if (argv[i] === '--aspect' && argv[i + 1]) aspect = argv[++i];
    else if (argv[i] === '--vault' && argv[i + 1]) vaultDir = argv[++i];
  }
  return { song, mode, style, aspect, vaultDir };
}

function filterMelodyTrack(rawNotes, sensitivity, minGap) {
  const strengthFloor = Math.max(0, 0.62 - sensitivity * 0.72);
  const kept = [];
  for (const n of rawNotes) {
    if (!n.isStrong && (n.strength ?? 0.6) < strengthFloor) continue;
    if (kept.length > 0 && n.time - kept[kept.length - 1].time < minGap) continue;
    kept.push(n);
  }
  return kept;
}

const { song, mode: rawMode, style: rawStyle, aspect, vaultDir } = parseArgs(process.argv);
const pkg = resolveSongPackage(song, { rootDir: ROOT, vaultDir });
const songDir = pkg.dir;
const meta = pkg.meta;
const chart = JSON.parse(fs.readFileSync(path.join(songDir, meta.chartFile || 'chart.json'), 'utf8'));
const lrcPath = meta.lyricsFile ? path.join(songDir, meta.lyricsFile) : null;
const lrc = lrcPath && fs.existsSync(lrcPath) ? fs.readFileSync(lrcPath, 'utf8') : '';

const hits = filterMelodyTrack(
  chart.tracks.vocal_melody,
  meta.sensitivity ?? 0.88,
  meta.minGap ?? 0.14
);
const lyrics = lrc ? parseLrc(lrc, chart.duration) : [];

let resolvedStyle = rawStyle;
if (resolvedStyle === 'auto') {
  const rec = recommendStylesForSong({
    title: meta.title || song,
    artist: meta.artist || '',
    chart,
    lyrics,
    duration: chart.duration,
  });
  if (rec.best) resolvedStyle = rec.best.styleId;
}
const resolvedProfile = resolveGenerationProfile({ mode: rawMode || undefined, style: resolvedStyle || undefined, aspect });
const mode = resolvedProfile.mode;

const t0 = performance.now();
const plan = buildScenePlan({
  duration: chart.duration,
  hits,
  lyrics,
  themeId: meta.themeId || 'botanical-summer',
  themeOverride: pkg.themeOverride,
  lineBreaks: Array.isArray(meta.lineBreaks) ? meta.lineBreaks : null,
  gravity: meta.gravity ?? 2600,
  seed: meta.seed ?? 202607,
  title: meta.title || song,
  artist: meta.artist || '',
  mode,
  aspect,
  chartTracks: chart.tracks || null,
});
const solveMs = performance.now() - t0;

// Dedicated V8.0 S8 (`orbital-astrolabe`) 3D Orbital Polyrhythm Celestial Astrolabe Release Gate!
if (plan.isOrbitalAstrolabe) {
  const stageOrb = plan.stage;
  let nearbyCrowding = 0;
  let minWindowDist = 999;
  for (let i = 0; i < plan.obstacles.length; i++) {
    const a = plan.obstacles[i];
    for (let j = i + 1; j < plan.obstacles.length; j++) {
      const b = plan.obstacles[j];
      if (b.time - a.time > 3.2) break;
      const d = Math.hypot(a.wx - b.wx, a.wz - b.wz);
      if (d < minWindowDist) minWindowDist = d;
      if (d < 0.92) nearbyCrowding++;
    }
  }

  let offXOrb = 0, offYOrb = 0;
  let minSX = 9999, maxSX = -9999, minSY = 9999, maxSY = -9999;
  const endCheckOrb = Math.max(0.5, plan.duration - 1.5);
  for (let t = 0.5; t <= endCheckOrb; t += 0.05) {
    const b = plan.evaluateBall(t);
    const pt = project3dPointToScreen(b.x, b.y, b.z, b.cameraPose3d, stageOrb);
    if (pt.x < minSX) minSX = pt.x;
    if (pt.x > maxSX) maxSX = pt.x;
    if (pt.y < minSY) minSY = pt.y;
    if (pt.y > maxSY) maxSY = pt.y;
    if (pt.x < stageOrb.width * 0.04 || pt.x > stageOrb.width * 0.96) offXOrb++;
    if (pt.y < stageOrb.height * 0.12 || pt.y > stageOrb.height * 0.88) offYOrb++;
  }

  const ringCoverage = new Set(plan.obstacles.map((o) => o.ringIdx)).size;
  const minChord = plan.physicsStats?.minChordLen ?? 0;
  const avgChord = plan.physicsStats?.avgChordLen ?? 0;
  const nonCredit = plan.lyrics.filter((l) => !l.isCredit);
  const syncedLyrics = nonCredit.filter((l) => Array.isArray(l.charTimings) && l.charTimings.length > 0).length;
  let longGapsOrb = 0;
  for (let i = 1; i < plan.obstacles.length; i++) {
    if (plan.obstacles[i].time - plan.obstacles[i - 1].time > 3.5) longGapsOrb++;
  }

  const checksOrb = [
    ['1. Active Star-Node spacing (<0.92m)', nearbyCrowding === 0, `${nearbyCrowding} (minDist=${minWindowDist.toFixed(2)}m)`],
    ['2. Sacred-Geometry Chord Span', minChord >= 3.0 && avgChord >= 5.0, `min=${minChord.toFixed(2)}m, avg=${avgChord.toFixed(2)}m, chords=${plan.chords?.length || 0}`],
    ['3. Concentric 3-Ring Utilization', ringCoverage === 3, `${ringCoverage}/3 harmonic orbits active`],
    ['4. Climax 180° Mirror Mandala', (plan.climaxEvents?.length || 0) >= 1 && (plan.companionWindows?.length || 0) >= 1, `climaxEvents=${plan.climaxEvents?.length || 0}, mandalaWindows=${plan.companionWindows?.length || 0}`],
    ['5. 3D Astrolabe Framing (20Hz)', offXOrb === 0 && offYOrb === 0, `off=(${offXOrb},${offYOrb}), X=${minSX.toFixed(0)}..${maxSX.toFixed(0)}, Y=${minSY.toFixed(0)}..${maxSY.toFixed(0)}`],
    ['6. HUD Karaoke Subtitle Sync', syncedLyrics >= Math.floor(nonCredit.length * 0.9), `${syncedLyrics}/${nonCredit.length} SOFA synced`],
    ['7. Exact Orbital Synchronization', (plan.physicsStats?.exactRate ?? 0) >= 0.99, `${((plan.physicsStats?.exactRate ?? 0) * 100).toFixed(1)}%`],
    ['8. Long Dead Gaps (>3.5s)', longGapsOrb === 0, `${longGapsOrb}`],
  ];

  console.log(`\n=== MARBLE MUSIC STUDIO V8.0 · ORBITAL ASTROLABE AUDIT [${song} | ${plan.mode} @ ${stageOrb.aspect}] ===`);
  console.log(
    `Title: ${plan.title} (${plan.artist}) | Duration: ${plan.duration.toFixed(2)}s | ` +
    `Solved in ${solveMs.toFixed(1)}ms | Avg Chord: ${avgChord.toFixed(2)}m`
  );
  console.log(
    `Scene: ${plan.obstacles.length} star-nodes, ${plan.chords?.length || 0} star-chords, ` +
    `${plan.climaxEvents?.length || 0} mandala drops, ${plan.lyrics.length} lyrics\n`
  );

  let failedOrb = 0;
  for (const [label, ok, detail] of checksOrb) {
    console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${label.padEnd(36)} -> ${detail}`);
    if (!ok) failedOrb++;
  }
  if (failedOrb > 0) {
    console.error(`\nRELEASE GATE FAILED (${failedOrb} check(s) failed). Fix before rendering MP4!`);
    process.exit(1);
  }
  console.log(`\nALL ${checksOrb.length} V8.0 ORBITAL ASTROLABE CHECKS PASSED!`);
  process.exit(0);
}

// Dedicated V7 Edition 3 (`coaster-3d`) True XYZ 3D Coaster & FPV Drone Release Gate!
if (plan.is3dCoaster) {
  const stage3d = plan.stage;
  let overlaps3d = 0;
  let minPairDist3d = 999;
  let minX3d = Infinity, maxX3d = -Infinity;
  for (let i = 0; i < plan.obstacles.length; i++) {
    const a = plan.obstacles[i];
    if (a.wx < minX3d) minX3d = a.wx;
    if (a.wx > maxX3d) maxX3d = a.wx;
    for (let j = i + 1; j < Math.min(plan.obstacles.length, i + 16); j++) {
      const b = plan.obstacles[j];
      const d = Math.hypot(a.wx - b.wx, a.wy - b.wy, a.wz - b.wz);
      if (d < minPairDist3d) minPairDist3d = d;
      if (d < 2.05) overlaps3d++;
    }
  }

  let offX3d = 0, offY3d = 0;
  let minSX = 9999, maxSX = -9999, minSY = 9999, maxSY = -9999;
  const endCheck3d = Math.max(0.5, plan.duration - 1.5);
  for (let t = 0.5; t <= endCheck3d; t += 0.05) {
    const b = plan.evaluateBall(t);
    const pt = project3dPointToScreen(b.x, b.y, b.z, b.cameraPose3d, stage3d);
    if (pt.x < minSX) minSX = pt.x;
    if (pt.x > maxSX) maxSX = pt.x;
    if (pt.y < minSY) minSY = pt.y;
    if (pt.y > maxSY) maxSY = pt.y;
    if (pt.x < stage3d.width * 0.08 || pt.x > stage3d.width * 0.92) offX3d++;
    if (pt.y < stage3d.height * 0.14 || pt.y > stage3d.height * 0.88) offY3d++;
  }

  // Verify 19s highlight Z-depth progression (`136.8s .. 155.8s`)
  const bWinStart = plan.evaluateBall(Math.min(136.8, plan.duration * 0.5));
  const bWinEnd = plan.evaluateBall(Math.min(155.8, plan.duration - 1.0));
  const zRun19s = Math.abs(bWinEnd.z - bWinStart.z);

  const nonCredit = plan.lyrics.filter((l) => !l.isCredit);
  const syncedLyrics = nonCredit.filter((l) => Array.isArray(l.charTimings) && l.charTimings.length > 0).length;
  let longGaps3d = 0;
  for (let i = 1; i < plan.obstacles.length; i++) {
    if (plan.obstacles[i].time - plan.obstacles[i - 1].time > 3.5) longGaps3d++;
  }

  const minZDepth = Math.min(800, Math.round(plan.duration * 6.5));
  const checks3d = [
    ['1. 3D Platform overlaps (<2.05m)', overlaps3d === 0, `${overlaps3d} (minDist=${minPairDist3d.toFixed(2)}m)`],
    ['2. True -Z Depth Progression', zRun19s >= 90 && (plan.physicsStats?.totalZDepth || 0) >= minZDepth, `19s=${zRun19s.toFixed(1)}m, full=${(plan.physicsStats?.totalZDepth || 0).toFixed(0)}m (floor >= ${minZDepth}m)`],
    ['3. 3D Canyon Banking S-Curve', (maxX3d - minX3d) >= 7.5, `xSpan=${(maxX3d - minX3d).toFixed(2)}m (${minX3d.toFixed(1)}..${maxX3d.toFixed(1)}m)`],
    ['4. Vermilion Archways & Climax', (plan.archways?.length || 0) >= 2 && (plan.climaxEvents?.length || 0) >= 1, `archways=${plan.archways?.length || 0}, climaxEvents=${plan.climaxEvents?.length || 0}`],
    ['5. 3D Dual-Marble Spirit Tracks', (plan.companionTracks3d?.length || 0) >= 1, `tracks=${plan.companionTracks3d?.length || 0}, 3dBridges=${plan.bridges3d?.length || 0}`],
    ['6. 3D FPV Drone Framing (20Hz)', offX3d === 0 && offY3d === 0, `off=(${offX3d},${offY3d}), X=${minSX.toFixed(0)}..${maxSX.toFixed(0)}, Y=${minSY.toFixed(0)}..${maxSY.toFixed(0)}`],
    ['7. HUD Karaoke Subtitle Sync', syncedLyrics >= Math.floor(nonCredit.length * 0.9), `${syncedLyrics}/${nonCredit.length} SOFA synced`],
    ['8. Exact 3D Ballistic Physics', (plan.physicsStats?.exactRate ?? 0) >= 0.99, `${((plan.physicsStats?.exactRate ?? 0) * 100).toFixed(1)}%`],
    ['9. Long Dead Gaps (>3.5s)', longGaps3d === 0, `${longGaps3d}`],
  ];

  console.log(`\n=== MARBLE MUSIC STUDIO V7.0 · TRUE 3D COASTER AUDIT [${song} | ${plan.mode} @ ${stage3d.aspect}] ===`);
  console.log(
    `Title: ${plan.title} (${plan.artist}) | Duration: ${plan.duration.toFixed(2)}s | ` +
    `Solved in ${solveMs.toFixed(1)}ms | Total -Z depth: ${(plan.physicsStats?.totalZDepth || 0).toFixed(0)}m`
  );
  console.log(
    `Scene: ${plan.obstacles.length} 3D islands, ${plan.bridges3d?.length || 0} 3D sky-bridges, ` +
    `${plan.archways?.length || 0} Song archways, ${plan.lyrics.length} lyrics\n`
  );

  let failed3d = 0;
  for (const [label, ok, detail] of checks3d) {
    console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${label.padEnd(32)} -> ${detail}`);
    if (!ok) failed3d++;
  }
  if (failed3d > 0) {
    console.error(`\nRELEASE GATE FAILED (${failed3d} check(s) failed). Fix before rendering MP4!`);
    process.exit(1);
  }
  console.log(`\nALL ${checks3d.length} V7.0 TRUE 3D COASTER CHECKS PASSED!`);
  process.exit(0);
}

// 1 & 2. Visual-center obstacle overlap + exact 2D SAT OBB bar-corner intersection
let overlaps = 0;
let barCornerClips = 0;
let minPairDist = 9999;
let minBarGap = 9999;
const isBarType = (t) => t === 'xylophone' || t === 'porcelainBar' || t === 'chopinKey';

function obbCorners(o, hw, hh) {
  const c = Math.cos(o.angle);
  const s = Math.sin(o.angle);
  return [
    { x: o.x + (-hw * c + hh * s), y: o.y + (-hw * s - hh * c) },
    { x: o.x + (hw * c + hh * s), y: o.y + (hw * s - hh * c) },
    { x: o.x + (hw * c - hh * s), y: o.y + (hw * s + hh * c) },
    { x: o.x + (-hw * c - hh * s), y: o.y + (-hw * s + hh * c) },
  ];
}

function obbVsObbGap(a, b) {
  const hw = 74;
  const hh = 27;
  const ca = obbCorners(a, hw, hh);
  const cb = obbCorners(b, hw, hh);
  const axes = [
    { x: Math.cos(a.angle), y: Math.sin(a.angle) },
    { x: -Math.sin(a.angle), y: Math.cos(a.angle) },
    { x: Math.cos(b.angle), y: Math.sin(b.angle) },
    { x: -Math.sin(b.angle), y: Math.cos(b.angle) },
  ];
  let maxSep = -Infinity;
  for (const ax of axes) {
    let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
    for (const p of ca) { const v = p.x * ax.x + p.y * ax.y; if (v < minA) minA = v; if (v > maxA) maxA = v; }
    for (const p of cb) { const v = p.x * ax.x + p.y * ax.y; if (v < minB) minB = v; if (v > maxB) maxB = v; }
    const sep = Math.max(minB - maxA, minA - maxB);
    if (sep > maxSep) maxSep = sep;
  }
  return maxSep;
}

function obbVsCircleGap(bar, circ) {
  const dx = circ.x - bar.x;
  const dy = circ.y - bar.y;
  const c = Math.cos(-bar.angle);
  const s = Math.sin(-bar.angle);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const qx = Math.max(0, Math.abs(lx) - 74);
  const qy = Math.max(0, Math.abs(ly) - 27);
  return Math.hypot(qx, qy) - 62;
}

for (let i = 0; i < plan.obstacles.length; i++) {
  for (let j = i + 1; j < Math.min(plan.obstacles.length, i + 20); j++) {
    const a = plan.obstacles[i];
    const b = plan.obstacles[j];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d < minPairDist) minPairDist = d;
    if (d < 118) overlaps++;
    const aBar = isBarType(a.type);
    const bBar = isBarType(b.type);
    if (aBar || bBar) {
      const gap = aBar && bBar ? obbVsObbGap(a, b) : aBar ? obbVsCircleGap(a, b) : obbVsCircleGap(b, a);
      if (gap < minBarGap) minBarGap = gap;
      if (gap < 0) barCornerClips++;
    }
  }
}

// 3. Severe mid-flight tunneling check
let severeClips = 0;
let minorGrazes = 0;
for (const seg of plan.segments) {
  if (seg.type !== 'arc') continue;
  const dt = seg.t1 - seg.t0;
  for (let f = 0.08; f <= 0.92; f += 0.03) {
    const t = seg.t0 + f * dt;
    const p = plan.evaluateBall(t);
    for (const obs of plan.obstacles) {
      if (Math.abs(obs.time - t) > 2.5) continue;
      if ((Math.abs(obs.time - seg.t0) < 0.005 && f < 0.16) || (Math.abs(obs.time - seg.t1) < 0.005 && f > 0.86)) {
        continue;
      }
      const bodyRad = obs.type === 'xylophone' || obs.type === 'porcelainBar' || obs.type === 'chopinKey' || obs.type === 'drum' ? 50 : 68;
      const d = Math.hypot(p.x - obs.x, p.y - obs.y);
      if (d < bodyRad - 12) {
        severeClips++;
        break;
      } else if (d < bodyRad) {
        minorGrazes++;
        break;
      }
    }
  }
}

// 4. Bridge-to-obstacle clearance
let bridgeObsHits = 0;
let minBridgeWidth = 9999;
let maxBridgeWidth = 0;
for (const br of plan.bridges) {
  const bw = Math.abs(br.p3.x - br.p0.x);
  minBridgeWidth = Math.min(minBridgeWidth, bw);
  maxBridgeWidth = Math.max(maxBridgeWidth, bw);
  for (let u = 0; u <= 1.001; u += 0.1) {
    const m = 1 - u;
    const bx = m * m * m * br.p0.x + 3 * m * m * u * br.p1.x + 3 * m * u * u * br.p2.x + u * u * u * br.p3.x;
    const by = m * m * m * br.p0.y + 3 * m * m * u * br.p1.y + 3 * m * u * u * br.p2.y + u * u * u * br.p3.y;
    for (const o of plan.obstacles) {
      if (Math.abs(o.y - by) > 120) continue;
      if (Math.hypot(o.x - bx, o.y - by) < 85) bridgeObsHits++;
    }
  }
}

// 5..14. Mode-Aware 3D Framing, Lyrics, Horizontal Glide & Clip-Safety Gates
const stage = plan.stage;
const rigId = plan.profile?.cameraRig || 'studio-oblique-24';
const isHorizontalRunner = plan.mode === 'horizontal-runner';
const isTerracedV7 = plan.profile?.gateProfile === 'terraced-v7';
const isAtelierV7 = plan.profile?.gateProfile === 'atelier-v7';
const isHudLyrics = plan.profile?.lyricLayout === 'hud-karaoke';
const zPlay = rigId === 'side-follow-3d' ? 0.96 : rigId === 'terraced-28' ? 1.12 : rigId === 'atelier-macro-36' ? 1.52 : rigId === 'dark-oblique-33' ? 1.24 : CAMERA_V5.zPlay;

const checks = [
  ['1. Obstacle overlaps (<118px)', overlaps === 0, `${overlaps} (min=${minPairDist.toFixed(1)}px)`],
  ['2. Bar-corner clearance (OBB)', barCornerClips === 0, `${barCornerClips} (minGap=${minBarGap < 9000 ? minBarGap.toFixed(1) + 'px' : 'N/A'})`],
  ['3. Severe mid-flight clips', severeClips === 0, `${severeClips} (minor grazes=${minorGrazes})`],
  ['4. Bridge-obstacle overlaps', bridgeObsHits === 0, `${bridgeObsHits} (span=${minBridgeWidth.toFixed(0)}..${maxBridgeWidth.toFixed(0)}px)`],
];

const exactRate = plan.physicsStats.exactRate;
let longGaps = 0;
for (let i = 1; i < plan.obstacles.length; i++) {
  if (plan.obstacles[i].time - plan.obstacles[i - 1].time > 3.5) longGaps++;
}

if (isHorizontalRunner) {
  // 5 & 6. 3D-Projected Obstacle Clearance from Bottom HUD Subtitle Ribbon & Top Edge
  const hudTopY = stage.orientation === 'landscape' ? stage.height - 175 : stage.height - 320;
  let hudObsIntrusions = 0;
  let topObsClips = 0;
  let maxObsScreenY = -9999;
  let minObsScreenY = 9999;
  for (const o of plan.obstacles) {
    const b = plan.evaluateBall(o.time);
    const pose = computeCameraPose(o.time, b.cameraX, b.cameraY, { stage, rigId });
    const spBot = projectWorldPxToScreen(o.x, o.y + 62, zPlay, pose);
    const spTop = projectWorldPxToScreen(o.x, o.y - 62, zPlay, pose);
    if (spBot.y > maxObsScreenY) maxObsScreenY = spBot.y;
    if (spTop.y < minObsScreenY) minObsScreenY = spTop.y;
    if (spBot.y > hudTopY) hudObsIntrusions++;
    if (spTop.y < 36) topObsClips++;
  }

  // 7. Sticker-to-obstacle clearance
  let stickerObsHits = 0;
  for (const s of plan.stickers) {
    for (const o of plan.obstacles) {
      if (Math.abs(o.x - s.x) > 220 || Math.abs(o.y - s.y) > 220) continue;
      if (Math.hypot(o.x - s.x, o.y - s.y) < 110) {
        stickerObsHits++;
        break;
      }
    }
  }

  // 8, 9, 10. 3D-Projected Ball Framing, Left-Anchor Preview Zone, 10s Sliding Window & Horizontal Velocity Share
  let offscreenBallX = 0;
  let offscreenBallY = 0;
  let previewZoneViolations = 0;
  let minBallPctX = 999, maxBallPctX = -999;
  let minBallY = 9999, maxBallY = -9999;
  let backSteps = 0;
  let sumCamDx = 0;
  let sumCamDy = 0;
  let prevCx = null;
  let prevCy = null;

  for (let t = 0; t <= plan.duration; t += 0.05) {
    const b = plan.evaluateBall(t);
    if (prevCx != null) {
      const dx = b.cameraX - prevCx;
      const dy = b.cameraY - prevCy;
      if (dx < -0.5) backSteps++;
      sumCamDx += Math.abs(dx);
      sumCamDy += Math.abs(dy);
    }
    prevCx = b.cameraX;
    prevCy = b.cameraY;

    const pose = computeCameraPose(t, b.cameraX, b.cameraY, { stage, rigId });
    const sp = projectWorldPxToScreen(b.x, b.y, zPlay, pose);
    const pctX = (sp.x / stage.width) * 100;
    if (t >= 2.0 && t <= plan.duration - 2.0) {
      if (pctX < minBallPctX) minBallPctX = pctX;
      if (pctX > maxBallPctX) maxBallPctX = pctX;
      if (pctX < 14 || pctX > 48) previewZoneViolations++;
    }
    if (sp.y < minBallY) minBallY = sp.y;
    if (sp.y > maxBallY) maxBallY = sp.y;
    if (sp.x < 55 || sp.x > stage.width - 55) offscreenBallX++;
    if (sp.y < 60 || sp.y > hudTopY - 10) offscreenBallY++;
  }

  let min10sDx = Infinity;
  let max10sDx = 0;
  for (let t = 5; t <= plan.duration - 15; t += 1.0) {
    const dx10 = plan.sampleCamXAtTime(t + 10) - plan.sampleCamXAtTime(t);
    if (dx10 < min10sDx) min10sDx = dx10;
    if (dx10 > max10sDx) max10sDx = dx10;
  }
  const horizShare = (sumCamDx / Math.max(1, sumCamDx + sumCamDy)) * 100;

  // 11. Highlight Clip-Window Horizontal Glide Proof
  const clipWindows = [];
  if (meta.highlight?.start != null) clipWindows.push({ name: 'default', ...meta.highlight });
  if (meta.highlights) {
    for (const [k, v] of Object.entries(meta.highlights)) {
      if (!clipWindows.some((c) => Math.abs(c.start - v.start) < 0.1)) clipWindows.push({ name: k, ...v });
    }
  }
  let clipGlideOk = true;
  const clipSummaries = [];
  for (const cw of clipWindows) {
    const cEnd = Math.min(plan.duration - 0.5, cw.start + cw.duration);
    const cDur = Math.max(1, cEnd - cw.start);
    let cDx = 0, cDy = 0;
    for (let t = cw.start + 0.05; t <= cEnd; t += 0.05) {
      cDx += Math.abs(plan.sampleCamXAtTime(t) - plan.sampleCamXAtTime(t - 0.05));
      cDy += Math.abs(plan.sampleCamYAtTime(t) - plan.sampleCamYAtTime(t - 0.05));
    }
    const netDx = plan.sampleCamXAtTime(cEnd) - plan.sampleCamXAtTime(cw.start);
    const avgVx = netDx / cDur;
    const share = (cDx / Math.max(1, cDx + cDy)) * 100;
    if (avgVx < 240 || share < 80) clipGlideOk = false;
    clipSummaries.push(`${cw.name}:+${netDx.toFixed(0)}px(${avgVx.toFixed(0)}px/s,${share.toFixed(0)}%)`);
  }

  // 12. HUD Subtitle Timing & SOFA Karaoke Integrity
  const sungLyrics = plan.lyrics.filter((l) => !l.isCredit);
  const validLyrics = sungLyrics.filter((l) => l.endTime > l.time + 0.2).length;
  const sofaCount = sungLyrics.filter((l) => Array.isArray(l.charTimings) && l.charTimings.length > 0).length;

  checks.push(
    ['5. HUD subtitle band clearance', hudObsIntrusions === 0, `${hudObsIntrusions} intrusions (maxObsY=${maxObsScreenY.toFixed(0)}px <= ${hudTopY}px)`],
    ['6. Top-edge 3D prop clearance', topObsClips === 0, `${topObsClips} clips (minObsY=${minObsScreenY.toFixed(0)}px >= 36px)`],
    ['7. Sticker-obstacle clearance', stickerObsHits === 0, `${stickerObsHits} (${plan.stickers.length} stickers)`],
    ['8. 3D Ball frame & left-anchor', offscreenBallX === 0 && offscreenBallY === 0 && previewZoneViolations === 0, `off=(${offscreenBallX},${offscreenBallY}), X=${minBallPctX.toFixed(1)}..${maxBallPctX.toFixed(1)}%, Y=${minBallY.toFixed(0)}..${maxBallY.toFixed(0)}px`],
    ['9. 10s sliding horizontal glide', min10sDx >= 1800 && backSteps === 0, `min10s=+${min10sDx.toFixed(0)}px, max10s=+${max10sDx.toFixed(0)}px, backSteps=${backSteps}`],
    ['10. Horizontal velocity share', horizShare >= 75, `${horizShare.toFixed(1)}% (floor >= 75%)`],
    ['11. Clip horizontal proof', clipGlideOk, clipSummaries.join(' | ') || 'N/A'],
    ['12. HUD karaoke subtitle sync', validLyrics === sungLyrics.length, `${validLyrics}/${sungLyrics.length} valid (SOFA karaoke=${sofaCount})`],
    ['13. Exact Newtonian physics', exactRate >= 0.88, `${(exactRate * 100).toFixed(1)}% (springPads=${plan.physicsStats.springPads || 0}, floor >= 88.0%)`],
    ['14. Long dead gaps (>3.5s)', longGaps === 0, `${longGaps}`]
  );
} else if (isTerracedV7) {
  // V7 Terraced Architectural Gate (`ink-musicbox` & `luminous-glass`):
  // Verifies wide multi-tier horizontal balcony sweeps, compound mechanism diversity,
  // climax world-shift & dual-marble split presence, 3D ball framing, and HUD subtitle sync!
  let offscreenBallX = 0, offscreenBallY = 0;
  let minBallX = 9999, maxBallX = -9999, minBallY = 9999, maxBallY = -9999;
  let minCamX = Infinity, maxCamX = -Infinity, maxCamVx = 0;
  let sumCamDx = 0, sumCamDy = 0;
  let prevCx = null, prevCy = null;
  for (let t = 0; t <= plan.duration; t += 0.05) {
    const b = plan.evaluateBall(t);
    minCamX = Math.min(minCamX, b.cameraX);
    maxCamX = Math.max(maxCamX, b.cameraX);
    if (prevCx != null) {
      const vx = Math.abs(b.cameraX - prevCx) / 0.05;
      if (vx > maxCamVx) maxCamVx = vx;
      sumCamDx += Math.abs(b.cameraX - prevCx);
      sumCamDy += Math.abs(b.cameraY - prevCy);
    }
    prevCx = b.cameraX; prevCy = b.cameraY;
    const pose = computeCameraPose(t, b.cameraX, b.cameraY, { stage, rigId });
    const sp = projectWorldPxToScreen(b.x, b.y, zPlay, pose);
    minBallX = Math.min(minBallX, sp.x); maxBallX = Math.max(maxBallX, sp.x);
    minBallY = Math.min(minBallY, sp.y); maxBallY = Math.max(maxBallY, sp.y);
    if (sp.x < 65 || sp.x > stage.width - 65) offscreenBallX++;
    if (sp.y < 85 || sp.y > stage.height - 280) offscreenBallY++;
  }

  let maxRun = 1, curRun = 1, prevD = 0;
  for (let i = 1; i < plan.obstacles.length; i++) {
    if (plan.obstacles[i].time - plan.obstacles[i - 1].time > 1.2) { curRun = 1; prevD = 0; continue; }
    const d = plan.obstacles[i].x >= plan.obstacles[i - 1].x ? 1 : -1;
    if (d === prevD) { curRun++; if (curRun > maxRun) maxRun = curRun; } else { curRun = 1; prevD = d; }
  }
  const mechKinds = new Set(plan.obstacles.map((o) => o.mechKind || o.type));
  const labeledVocalCount = hits.filter(
    (h) => h.source === 'vocal' && isPlayableGlyphToken(h.char ?? h.word ?? h.token)
  ).length;
  const charTileCount = plan.obstacles.filter((o) => o.mechKind === 'charTile').length;
  const harpCount = plan.obstacles.filter((o) => o.mechKind === 'guzhengString').length;
  const minCharTiles = labeledVocalCount > 0 ? Math.min(20, Math.max(4, Math.floor(labeledVocalCount * 0.25))) : 0;
  const minHarpCount = Math.min(10, Math.max(3, Math.floor(plan.obstacles.length * 0.08)));
  const climaxCount = (plan.climaxEvents || []).length;
  const compTracks = (plan.companionTracks || []).length;
  const sungLyrics = plan.lyrics.filter((l) => !l.isCredit);
  const sofaCount = sungLyrics.filter((l) => Array.isArray(l.charTimings) && l.charTimings.length > 0).length;
  const camXSpan = maxCamX - minCamX;
  const horizPanRatio = (sumCamDx / Math.max(1, sumCamDx + sumCamDy)) * 100;

  const minCamXSpan = plan.obstacles.length >= 110 ? 850 : 680;
  checks.push(
    ['5. Compound mechanism variety', mechKinds.size >= (labeledVocalCount > 0 ? 4 : 3) && charTileCount >= minCharTiles && harpCount >= minHarpCount, `${mechKinds.size} kinds (charTiles=${charTileCount}, guzhengStrings=${harpCount})`],
    ['6. Climax drop & split tracks', climaxCount >= 1 && compTracks >= 1, `climaxEvents=${climaxCount}, dualMarbleTracks=${compTracks}`],
    ['7. 3D Ball frame bounds (20Hz)', offscreenBallX === 0 && offscreenBallY === 0, `off=(${offscreenBallX},${offscreenBallY}), X=${minBallX.toFixed(0)}..${maxBallX.toFixed(0)}, Y=${minBallY.toFixed(0)}..${maxBallY.toFixed(0)}`],
    ['8. Wide terraced balcony sweep', camXSpan >= minCamXSpan && maxRun >= 5 && maxCamVx <= 760, `camXSpan=${camXSpan.toFixed(0)}px, maxRun=${maxRun}, maxCamVx=${maxCamVx.toFixed(0)}px/s, horizShare=${horizPanRatio.toFixed(1)}%`],
    ['9. HUD karaoke subtitle sync', sofaCount >= Math.floor(sungLyrics.length * 0.8), `${sofaCount}/${sungLyrics.length} SOFA karaoke synced`],
    ['10. Exact Newtonian physics', exactRate >= 0.88, `${(exactRate * 100).toFixed(1)}% (floor >= 88.0%)`],
    ['11. Long dead gaps (>3.5s)', longGaps === 0, `${longGaps}`]
  );
} else if (isAtelierV7) {
  // V7.5 Edition 2 (`atelier-pendulum`): Swiss Horology / Pipe-Organ Pendulum Chamber Gate!
  let offscreenBallX = 0, offscreenBallY = 0;
  let minBallX = 9999, maxBallX = -9999, minBallY = 9999, maxBallY = -9999;
  for (let t = 0; t <= plan.duration; t += 0.05) {
    const b = plan.evaluateBall(t);
    const pose = computeCameraPose(t, b.cameraX, b.cameraY, { stage, rigId });
    const sp = projectWorldPxToScreen(b.x, b.y, zPlay, pose);
    minBallX = Math.min(minBallX, sp.x); maxBallX = Math.max(maxBallX, sp.x);
    minBallY = Math.min(minBallY, sp.y); maxBallY = Math.max(maxBallY, sp.y);
    if (sp.x < 55 || sp.x > stage.width - 55) offscreenBallX++;
    if (sp.y < 85 || sp.y > stage.height - 275) offscreenBallY++;
  }
  let spineCrossings = 0;
  for (let i = 1; i < plan.obstacles.length; i++) {
    if ((plan.obstacles[i - 1].x - 540) * (plan.obstacles[i].x - 540) < 0) spineCrossings++;
  }
  const mechKinds = new Set(plan.obstacles.map((o) => o.mechKind || o.type));
  const labeledVocalCount = hits.filter(
    (h) => h.source === 'vocal' && isPlayableGlyphToken(h.char ?? h.word ?? h.token)
  ).length;
  const crystalCount = plan.obstacles.filter((o) => o.mechKind === 'crystalKey').length;
  const pipeCount = plan.obstacles.filter((o) => o.mechKind === 'brassPipeBar').length;
  const wheelCount = plan.obstacles.filter((o) => o.mechKind === 'escapementWheel').length;
  const minCrystals = labeledVocalCount > 0 ? Math.min(40, Math.max(6, Math.floor(labeledVocalCount * 0.25))) : 0;
  const minPipes = Math.min(20, Math.max(5, Math.floor(plan.obstacles.length * 0.12)));
  const minWheels = Math.min(20, Math.max(5, Math.floor(plan.obstacles.length * 0.12)));
  const minCrossings = Math.min(60, Math.max(12, Math.floor(plan.obstacles.length * 0.24)));
  const climaxCount = (plan.climaxEvents || []).length;
  const compTracks = (plan.companionTracks || []).length;
  const sungLyrics = plan.lyrics.filter((l) => !l.isCredit);
  const sofaCount = sungLyrics.filter((l) => Array.isArray(l.charTimings) && l.charTimings.length > 0).length;

  checks.push(
    ['5. Atelier machined mechanisms', mechKinds.size >= (labeledVocalCount > 0 ? 4 : 3) && crystalCount >= minCrystals && pipeCount >= minPipes && wheelCount >= minWheels, `${mechKinds.size} kinds (crystalKeys=${crystalCount}, pipeBars=${pipeCount}, wheels=${wheelCount})`],
    ['6. Tourbillon climax & bells', climaxCount >= 1 && compTracks >= 1, `climaxEvents=${climaxCount}, bellTracks=${compTracks}`],
    ['7. Macro 3D Ball bounds (20Hz)', offscreenBallX === 0 && offscreenBallY === 0, `off=(${offscreenBallX},${offscreenBallY}), X=${minBallX.toFixed(0)}..${maxBallX.toFixed(0)}, Y=${minBallY.toFixed(0)}..${maxBallY.toFixed(0)}`],
    ['8. Pendulum spine crossings', spineCrossings >= minCrossings, `crossings=${spineCrossings} across central brass spine`],
    ['9. HUD karaoke subtitle sync', sofaCount >= Math.floor(sungLyrics.length * 0.8), `${sofaCount}/${sungLyrics.length} SOFA karaoke synced`],
    ['10. Exact Newtonian physics', exactRate >= 0.88, `${(exactRate * 100).toFixed(1)}% (floor >= 88.0%)`],
    ['11. Long dead gaps (>3.5s)', longGaps === 0, `${longGaps}`]
  );
} else {
  // Exact V5.0 vertical-cascade checks 5..14 (zero regression!)
  const parallaxYShift = (CAMERA_V5.zPlay - CAMERA_V5.zLyric) * Math.tan(CAMERA_V5.pitchBase) * 100;
  let lyricBridgeHits = 0;
  let lyricObsHits = 0;
  let lyricStickerHits = 0;
  let lyricLyricHits = 0;
  for (let li = 0; li < plan.lyrics.length; li++) {
    const ly = plan.lyrics[li];
    if (isHudLyrics) continue;
    const sc = ly.scale || 1.0;
    const hw = Math.max(ly.visualHalfW || 220 * sc, (ly.lines.length > 1 ? 275 : 220) * sc);
    const hh = (ly.lines.length > 1 ? 75 : 45) * sc;
    for (let lj = li + 1; lj < plan.lyrics.length; lj++) {
      const other = plan.lyrics[lj];
      const oSc = other.scale || 1.0;
      const oHw = Math.max(other.visualHalfW || 220 * oSc, (other.lines.length > 1 ? 275 : 220) * oSc);
      const oHh = (other.lines.length > 1 ? 75 : 45) * oSc;
      if (Math.abs(other.x - ly.x) < hw + oHw && Math.abs(other.y - ly.y) < hh + oHh + 16) {
        lyricLyricHits++;
      }
    }
    for (const br of plan.bridges) {
      let hit = false;
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const m = 1 - u;
        const bx = m * m * m * br.p0.x + 3 * m * m * u * br.p1.x + 3 * m * u * u * br.p2.x + u * u * u * br.p3.x;
        const by = m * m * m * br.p0.y + 3 * m * m * u * br.p1.y + 3 * m * u * u * br.p2.y + u * u * u * br.p3.y;
        if (Math.abs(bx - ly.x) < hw && (Math.abs(by - ly.y) < hh || Math.abs(by + parallaxYShift - ly.y) < hh)) {
          hit = true;
          break;
        }
      }
      if (hit) { lyricBridgeHits++; break; }
    }
    for (const o of plan.obstacles) {
      const ox = Math.abs(o.x - ly.x);
      const minOy = Math.min(Math.abs(o.y - ly.y), Math.abs(o.y + parallaxYShift - ly.y));
      if (ox < hw + 26 && minOy < hh + 66) { lyricObsHits++; break; }
    }
    for (const s of plan.stickers) {
      if (Math.abs(s.x - ly.x) < hw + 75 && Math.abs(s.y - ly.y) < hh + 65) { lyricStickerHits++; break; }
    }
  }

  let offscreenBallX = 0;
  let offscreenBallY = 0;
  let minBallScreenX = 9999, maxBallScreenX = -9999;
  let minBallScreenY = 9999, maxBallScreenY = -9999;
  let minCamX = Infinity, maxCamX = -Infinity;
  let maxCamVx = 0;
  let prevCamX = null;

  for (let t = 0; t <= plan.duration; t += 0.05) {
    const b = plan.evaluateBall(t);
    minCamX = Math.min(minCamX, b.cameraX);
    maxCamX = Math.max(maxCamX, b.cameraX);
    if (prevCamX != null) {
      const vx = Math.abs(b.cameraX - prevCamX) / 0.05;
      if (vx > maxCamVx) maxCamVx = vx;
    }
    prevCamX = b.cameraX;

    const pose = computeCameraPose(t, b.cameraX, b.cameraY);
    const sp = projectWorldPxToScreen(b.x, b.y, CAMERA_V5.zPlay, pose);
    if (sp.x < minBallScreenX) minBallScreenX = sp.x;
    if (sp.x > maxBallScreenX) maxBallScreenX = sp.x;
    if (sp.y < minBallScreenY) minBallScreenY = sp.y;
    if (sp.y > maxBallScreenY) maxBallScreenY = sp.y;
    if (sp.x < 80 || sp.x > 1000) offscreenBallX++;
    if (sp.y < 100 || sp.y > 1820) offscreenBallY++;
  }
  const camXSpan = maxCamX - minCamX;

  let lyricClippedEdges = 0;
  let worstEdgeMargin = 999;
  let lyricUnsafeZone = 0;
  const clippedDetails = [];
  for (const ly of plan.lyrics) {
    if (ly.isCredit) continue;
    const vhw = ly.visualHalfW || 240;
    const endT = Math.min(plan.duration, Math.max(ly.time + 0.3, Math.min(ly.endTime || ly.time + 4, ly.time + 4.2)));
    let clippedThisLine = false;
    for (let ts = ly.time; ts <= endT + 0.001; ts += 0.25) {
      const b = plan.evaluateBall(ts);
      const pose = computeCameraPose(ts, b.cameraX, b.cameraY);
      const pL = projectWorldPxToScreen(ly.x - vhw, ly.y, CAMERA_V5.zLyric, pose);
      const pR = projectWorldPxToScreen(ly.x + vhw, ly.y, CAMERA_V5.zLyric, pose);
      const margin = Math.min(pL.x, 1080 - pR.x);
      if (margin < worstEdgeMargin) worstEdgeMargin = margin;
      if (pL.x < 32 || pR.x > 1048) clippedThisLine = true;
    }
    if (clippedThisLine) {
      lyricClippedEdges++;
      clippedDetails.push(`"${ly.text.slice(0, 10)}"@${ly.time.toFixed(1)}s`);
    }
    const b0 = plan.evaluateBall(ly.time);
    const pose0 = computeCameraPose(ly.time, b0.cameraX, b0.cameraY);
    const pC = projectWorldPxToScreen(ly.x, ly.y, CAMERA_V5.zLyric, pose0);
    if (pC.y < 235 || pC.y > 1495) lyricUnsafeZone++;
  }

  let maxConsecutiveRun = 1;
  let curRun = 1;
  let prevStepDir = 0;
  for (let i = 1; i < plan.obstacles.length; i++) {
    const dt = plan.obstacles[i].time - plan.obstacles[i - 1].time;
    if (dt > 1.28) { curRun = 1; prevStepDir = 0; continue; }
    const dx = plan.obstacles[i].x - plan.obstacles[i - 1].x;
    const dir = dx >= 0 ? 1 : -1;
    if (dir === prevStepDir) {
      curRun++;
      if (curRun > maxConsecutiveRun) maxConsecutiveRun = curRun;
    } else {
      curRun = 1;
      prevStepDir = dir;
    }
  }

  const clipWindows = [];
  if (meta.highlight?.start != null) clipWindows.push({ name: 'default', ...meta.highlight });
  if (meta.highlights) {
    for (const [k, v] of Object.entries(meta.highlights)) {
      if (!clipWindows.some((c) => Math.abs(c.start - v.start) < 0.1)) clipWindows.push({ name: k, ...v });
    }
  }
  let clipTopCuts = 0;
  let clipBadgeCollisions = 0;
  for (const cw of clipWindows) {
    const cStart = cw.start;
    for (let rel = 0; rel <= 2.7; rel += 0.15) {
      const t = cStart + rel;
      const b = plan.evaluateBall(t);
      const pose = computeCameraPose(t, b.cameraX, b.cameraY);
      let highestTop = 9999;
      for (const ly of plan.lyrics) {
        if ((ly.endTime || ly.time + 4) < cStart + 0.25) continue;
        const halfH = ly.lines.length > 1 ? 82 : 52;
        const pTop = projectWorldPxToScreen(ly.x, ly.y - halfH, CAMERA_V5.zLyric, pose);
        const pBot = projectWorldPxToScreen(ly.x, ly.y + halfH, CAMERA_V5.zLyric, pose);
        if (pBot.y < 0 || pTop.y > 1920) continue;
        if (rel <= 0.15 && pTop.y < 30 && pBot.y > 30) clipTopCuts++;
        if (pBot.y > 40 && pTop.y < highestTop) highestTop = pTop.y;
      }
      const yieldOp = highestTop < 228 ? Math.max(0, Math.min(1, (highestTop - 182) / 46)) : 1;
      if (yieldOp > 0.08 && highestTop < 176) clipBadgeCollisions++;
    }
  }

  checks.push(
    ['5. Lyric-bridge overlaps (24°)', lyricBridgeHits === 0, `${lyricBridgeHits}`],
    ['6. Lyric-obstacle overlaps (24°)', lyricObsHits === 0, `${lyricObsHits}`],
    ['7. Lyric-sticker overlaps', lyricStickerHits === 0, `${lyricStickerHits}`],
    ['7b. Lyric-lyric overlaps', lyricLyricHits === 0, `${lyricLyricHits}`],
    ['8. 3D Ball in-frame (20Hz, 24°)', offscreenBallX === 0 && offscreenBallY === 0, `offX=${offscreenBallX}, offY=${offscreenBallY} (X=${minBallScreenX.toFixed(0)}..${maxBallScreenX.toFixed(0)}, Y=${minBallScreenY.toFixed(0)}..${maxBallScreenY.toFixed(0)})`],
    ['9. 3D Lyric L/R no-clip', lyricClippedEdges === 0, `${lyricClippedEdges} clipped (minMargin=${worstEdgeMargin.toFixed(0)}px)${clippedDetails.length ? ' [' + clippedDetails.slice(0, 3).join(', ') + ']' : ''}`],
    ['10. 3D Lyric mobile safe-zone', lyricUnsafeZone === 0, `${lyricUnsafeZone} out of [235..1495]`],
    ['11. V5 Horizontal glide & runs', camXSpan >= 700 && maxConsecutiveRun >= 3 && maxCamVx <= 560, `camXSpan=${camXSpan.toFixed(0)}px, maxRun=${maxConsecutiveRun}, maxCamVx=${maxCamVx.toFixed(0)}px/s`],
    ['12. V5 Clip badge & top safety', clipBadgeCollisions === 0 && clipTopCuts === 0, `badgeHits=${clipBadgeCollisions}, topCuts=${clipTopCuts} (${clipWindows.length} clips)`],
    ['13. Exact Newtonian physics', exactRate >= 0.88, `${(exactRate * 100).toFixed(1)}% (floor >= 88.0%)`],
    ['14. Long dead gaps (>3.5s)', longGaps === 0, `${longGaps}`]
  );
}

console.log(`\n=== MARBLE MUSIC STUDIO V6.0 · RELEASE GATE AUDIT [${song} | ${plan.mode} @ ${stage.aspect}] ===`);
console.log(
  `Title: ${plan.title} (${plan.artist}) | Duration: ${plan.duration.toFixed(2)}s | ` +
  `Solved in ${solveMs.toFixed(1)}ms | Exact physics: ${(exactRate * 100).toFixed(1)}%`
);
console.log(
  `Scene: ${plan.obstacles.length} obstacles, ${plan.bridges.length} bridges, ` +
  `${plan.lyrics.length} lyrics, ${plan.stickers.length} stickers, ${plan.cues.length} cues\n`
);

let failed = 0;
for (const [label, ok, detail] of checks) {
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${label.padEnd(32)} -> ${detail}`);
  if (!ok) failed++;
}

if (failed > 0) {
  console.error(`\nRELEASE GATE FAILED (${failed} check(s) failed). Fix before rendering MP4!`);
  process.exit(1);
}
console.log(`\nALL ${checks.length} V6.0 RELEASE-GATE CHECKS PASSED!`);
