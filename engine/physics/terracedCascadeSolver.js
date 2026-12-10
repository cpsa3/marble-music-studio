/**
 * V7.0 Architectural Terraced Cascade Solver (`terracedCascadeSolver.js`).
 *
 * Shared by V7 Edition 1 (`ink-musicbox`) and V7 Edition 2 (`luminous-glass`):
 *   1. True wide multi-tier architectural choreography ("开场横向扫入 -> 宽幅左右梯度下降盘山阶梯"):
 *      - Each phrase sweeps cleanly 5..8 consecutive hops in ONE horizontal direction across ~950..1250px
 *        with shallow musical steps so the camera visibly pans horizontally while keeping upper played
 *        tiers AND lower upcoming tiers simultaneously framed in 9:16 vertical space!
 *      - Bold wide-arc twin-rail balconies connect tiers cleanly on breaths & interludes.
 *   2. Compound Mechanism Variety (`mechKind`): mixes `guzhengString` (vibrating harp frame),
 *      `charTile` (playable 3D calligraphy block!), `chimeBar`, and hero sculptural props (`oilUmbrella`,
 *      `koiBowl`, `porcelain`, `fan`) so the viewer NEVER sees monotonous repeating circles!
 *   3. Multi-Marble Split Harmony (`companionTracks`): detects the iconic chorus climax drop
 *      (at each detected acoustic chorus climax) and synthesizes a deterministic 100%-Newtonian second harmony
 *      marble dancing on dedicated luminous counter-chime nodes before smoothly re-merging!
 */

import { MARBLE_RADIUS, reflectNewtonian } from './physicsSolver.js';
import { detectAcousticClimaxEvents } from '../planner/highlightDetector.js';
import { isPlayableGlyphToken } from '../audio/lyricTokenizer.js';

let CORRIDOR_MIN_X = -220;
let CORRIDOR_MAX_X = 1300; // 1520px wide architectural wall (1.41x full 1080px screen -> bold horizontal sweeps!)

const CANDIDATE_ANGLES_DEG = [];
for (let deg = -42; deg <= 42; deg += 2.0) CANDIDATE_ANGLES_DEG.push(deg);
const CANDIDATE_ANGLES = CANDIDATE_ANGLES_DEG.map((d) => (d * Math.PI) / 180);

const RESTITUTIONS = [0.36, 0.48, 0.62, 0.76, 0.88, 0.98];

function barCornerOverlap(a, b, pad = 6) {
  const hw = 74 + pad * 0.5;
  const hh = 29 + pad * 0.5;
  if (a.isBar && b.isBar) {
    const cA = Math.cos(a.angle || 0), sA = Math.sin(a.angle || 0);
    const cB = Math.cos(b.angle || 0), sB = Math.sin(b.angle || 0);
    const pts = (o, c, s) => [
      { x: o.centerX + (-hw * c + hh * s), y: o.centerY + (-hw * s - hh * c) },
      { x: o.centerX + (hw * c + hh * s), y: o.centerY + (hw * s - hh * c) },
      { x: o.centerX + (hw * c - hh * s), y: o.centerY + (hw * s + hh * c) },
      { x: o.centerX + (-hw * c - hh * s), y: o.centerY + (-hw * s + hh * c) },
    ];
    const pa = pts(a, cA, sA);
    const pb = pts(b, cB, sB);
    const axes = [
      { x: cA, y: sA }, { x: -sA, y: cA },
      { x: cB, y: sB }, { x: -sB, y: cB },
    ];
    for (const ax of axes) {
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const p of pa) { const v = p.x * ax.x + p.y * ax.y; if (v < minA) minA = v; if (v > maxA) maxA = v; }
      for (const p of pb) { const v = p.x * ax.x + p.y * ax.y; if (v < minB) minB = v; if (v > maxB) maxB = v; }
      if (maxA < minB || maxB < minA) return false;
    }
    return true;
  }
  const bar = a.isBar ? a : b;
  const circ = a.isBar ? b : a;
  const dx = circ.centerX - bar.centerX;
  const dy = circ.centerY - bar.centerY;
  const c = Math.cos(-(bar.angle || 0)), s = Math.sin(-(bar.angle || 0));
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const qx = Math.max(0, Math.abs(lx) - 74);
  const qy = Math.max(0, Math.abs(ly) - 29);
  return Math.hypot(qx, qy) < 62 + pad;
}

function simulateTerraceArc(p0x, p0y, vx, vy, dt, gravity, recentObstacles, curObs, nextProps, prevDir, strict = true) {
  if (Math.abs(vx) > (strict ? 1160 : 1340)) return null;
  const endX = p0x + vx * dt;
  const endY = p0y + vy * dt + 0.5 * gravity * dt * dt;
  const endVy = vy + gravity * dt;

  if (endX < CORRIDOR_MIN_X || endX > CORRIDOR_MAX_X) return null;
  if (endVy < (dt < 0.25 ? 70 : 150) || endVy > (strict ? 2050 : 2450)) return null;

  const dx = endX - p0x;
  const dy = endY - p0y;
  const headingEdge = (endX < CORRIDOR_MIN_X + 150 && dx < 0) || (endX > CORRIDOR_MAX_X - 150 && dx > 0);
  const minDy = strict ? (headingEdge ? 58 : dt < 0.26 ? 12 : 22) : (headingEdge ? 35 : -5);
  if (dy < minDy) return null;

  const actualDir = dx >= 0 ? 1 : -1;
  // Clean terrace vertical drop on turnaround so lower balcony sits clearly underneath upper balcony!
  if (strict && prevDir && actualDir !== prevDir && dy < (dt < 0.28 ? 65 : 118)) return null;

  const nextCenterX = endX;
  const nextCenterY = endY + MARBLE_RADIUS + nextProps.contactOffset;
  const nextRad = nextProps.blockRadius;
  const obsCheckStart = Math.max(0, recentObstacles.length - 22);
  const centerScale = strict ? 1.06 : 0.97;

  if (curObs) {
    for (let k = obsCheckStart; k < recentObstacles.length; k++) {
      const obs = recentObstacles[k];
      if (Math.abs(curObs.centerY - obs.centerY) > 230) continue;
      if (Math.hypot(curObs.centerX - obs.centerX, curObs.centerY - obs.centerY) < Math.max(126, (curObs.blockRadius + obs.blockRadius) * 1.02)) {
        return null;
      }
      if ((curObs.isBar || obs.isBar) && barCornerOverlap(curObs, obs, strict ? 8 : 3)) return null;
    }
  }

  // 72Hz anti-tunneling
  const substeps = Math.max(14, Math.min(34, Math.ceil(dt * 72)));
  const selfPad = strict ? MARBLE_RADIUS * 0.72 : MARBLE_RADIUS * 0.45;
  const priorPad = strict ? MARBLE_RADIUS * 0.92 : MARBLE_RADIUS * 0.56;
  for (let s = 1; s < substeps; s++) {
    const frac = s / substeps;
    const u = frac * dt;
    const sx = p0x + vx * u;
    const sy = p0y + vy * u + 0.5 * gravity * u * u;
    if (sx < CORRIDOR_MIN_X - 60 || sx > CORRIDOR_MAX_X + 60) return null;
    if (curObs && frac >= 0.12 && Math.hypot(sx - curObs.centerX, sy - curObs.centerY) < curObs.blockRadius + selfPad) {
      return null;
    }
    if (frac >= 0.06 && frac <= 0.95) {
      for (let k = obsCheckStart; k < recentObstacles.length; k++) {
        const obs = recentObstacles[k];
        if (Math.abs(sy - obs.centerY) > 170) continue;
        if (Math.hypot(sx - obs.centerX, sy - obs.centerY) < obs.blockRadius + priorPad) return null;
      }
    }
  }

  const nextApprox = { centerX: nextCenterX, centerY: nextCenterY, angle: 0, isBar: Boolean(nextProps.isBar) };
  if (curObs) {
    if (Math.hypot(nextCenterX - curObs.centerX, nextCenterY - curObs.centerY) < Math.max(128, (curObs.blockRadius + nextRad) * centerScale)) {
      return null;
    }
    if ((curObs.isBar || nextApprox.isBar) && barCornerOverlap(curObs, nextApprox, strict ? 6 : 2)) return null;
    if (Math.hypot(dx, dy) < 120) return null;
  }

  for (let k = obsCheckStart; k < recentObstacles.length; k++) {
    const obs = recentObstacles[k];
    if (Math.abs(nextCenterY - obs.centerY) > 230) continue;
    if (Math.hypot(nextCenterX - obs.centerX, nextCenterY - obs.centerY) < Math.max(128, (obs.blockRadius + nextRad) * centerScale)) {
      return null;
    }
    if ((obs.isBar || nextApprox.isBar) && barCornerOverlap(obs, nextApprox, strict ? 6 : 2)) return null;
    if (Math.hypot(endX - obs.hitX, endY - obs.hitY) < 118) return null;
  }

  return { x: endX, y: endY, vxIn: vx, vyIn: endVy, dx, dy };
}

function scoreTerraceCandidate(p0x, angle, restitution, vOut, landing, dt, preferredDir, runLen, maxRun, preferCenterSpine = false) {
  let score = 0;
  const nearLeft = p0x < CORRIDOR_MIN_X + 200;
  const nearRight = p0x > CORRIDOR_MAX_X - 200;

  let desiredDir = preferredDir;
  let mustTurn = false;
  if (nearLeft) { desiredDir = 1; mustTurn = true; }
  else if (nearRight) { desiredDir = -1; mustTurn = true; }
  else if (runLen >= maxRun) { desiredDir = -preferredDir; mustTurn = true; }

  const actualDir = landing.dx >= 0 ? 1 : -1;
  const sameAsPrev = actualDir === preferredDir;
  if (actualDir === desiredDir) score += mustTurn ? 78 : 56;
  else score -= mustTurn ? 70 : 38;

  if (preferCenterSpine) {
    // Reward hypnotic metronomic crossings across the central brass spine `x = 540`!
    if ((p0x - 540) * (landing.x - 540) < 0) score += 62;
    score -= Math.abs(landing.x - 540) * 0.055;
  }

  // Bold horizontal sweep stride (~175..265px per beat -> sweeping 6-step terraces span >1100px!)
  const absDx = Math.abs(landing.dx);
  const idealDx = dt < 0.28 ? 160 : dt < 0.50 ? 205 : 265;
  score -= Math.abs(absDx - idealDx) * 0.14;
  if (absDx < 110) score -= 45;

  // Shallow architectural gradient while sweeping across a terrace; bold drop on tier turnaround!
  const idealDy = sameAsPrev
    ? (dt < 0.28 ? 34 : dt < 0.50 ? 64 : Math.min(205, 105 + (dt - 0.5) * 165))
    : (dt < 0.28 ? 82 : dt < 0.50 ? 140 : Math.min(280, 175 + (dt - 0.5) * 185));
  score -= Math.abs(landing.dy - idealDy) * 0.12;

  const spdOut = Math.hypot(vOut.vx, vOut.vy);
  if (spdOut >= 460 && spdOut <= 1020) score += 20;
  else score -= Math.abs(spdOut - 720) * 0.04;

  if (vOut.vy < -150) score += 18;
  else if (vOut.vy > 40) score -= 18;

  score -= Math.abs(angle) * 14;
  score -= Math.abs(restitution - 0.80) * 20;
  return score;
}

function findTerraceFallback(curX, curY, curVxIn, curVyIn, dt, gravity, placedStack, props, nextProps, preferredDir) {
  const safeDir = curX > (CORRIDOR_MIN_X + CORRIDOR_MAX_X) * 0.5 ? -1 : 1;
  const pref = (curX < CORRIDOR_MIN_X + 220) ? 1 : (curX > CORRIDOR_MAX_X - 220) ? -1 : preferredDir;
  const dxList = [195 * pref, 245 * pref, 155 * pref, 295 * pref, 195 * safeDir, 250 * safeDir, -195 * pref, -260 * pref];
  const natFall = 0.5 * gravity * dt * dt;
  const dyList = [
    Math.max(28, Math.round(natFall - 210 * dt)),
    Math.max(42, Math.round(natFall - 100 * dt)),
    Math.round(natFall * 0.80),
    55, 95, 145, 205, 285, 380,
  ];
  for (const strict of [true, false]) {
    for (const dyOff of dyList) {
      if (dyOff < 20 || dyOff > 1050) continue;
      for (const dx of dxList) {
        const nextX = curX + dx;
        if (nextX < CORRIDOR_MIN_X || nextX > CORRIDOR_MAX_X) continue;
        const nextY = curY + dyOff;
        const vx = dx / dt;
        const vy = (dyOff - 0.5 * gravity * dt * dt) / dt;
        const dirSign = vx >= 0 ? 1 : -1;
        for (const angle of [dirSign * 0.34, dirSign * 0.22, dirSign * 0.48, 0, -dirSign * 0.25]) {
          const curObs = {
            centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(angle),
            centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(angle),
            blockRadius: props.blockRadius,
            angle,
            isBar: Boolean(props.isBar),
          };
          const land = simulateTerraceArc(curX, curY, vx, vy, dt, gravity, placedStack, curObs, nextProps, null, strict);
          if (land) return { angle, vx, vy, curObs, land };
        }
      }
    }
  }
  // Verified wider fallback before last resort (zero tunneling + zero overlap!)
  const recentStart = Math.max(0, placedStack.length - 16);
  for (const dyOff of [145, 210, 285, 365, 450, 540, 100]) {
    for (const rawDx of [180, 240, 310, 130, -180, -240, -310, -130, 380, -380]) {
      const nextX = curX + rawDx * pref;
      if (nextX < CORRIDOR_MIN_X || nextX > CORRIDOR_MAX_X) continue;
      const vx = (nextX - curX) / dt;
      const vy = (dyOff - 0.5 * gravity * dt * dt) / dt;
      if (Math.abs(vx) > 1450 || vy + gravity * dt < 70) continue;
      const dSign = vx >= 0 ? 1 : -1;
      for (const angle of [dSign * 0.42, dSign * 0.28, dSign * 0.55, 0, -dSign * 0.30]) {
        const curObs = {
          centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(angle),
          centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(angle),
          blockRadius: props.blockRadius,
          angle,
          isBar: Boolean(props.isBar),
        };
        const nextCenterX = nextX;
        const nextCenterY = curY + dyOff + MARBLE_RADIUS + nextProps.contactOffset;
        let ok = Math.hypot(nextCenterX - curObs.centerX, nextCenterY - curObs.centerY) >= 132;
        for (let k = recentStart; ok && k < placedStack.length; k++) {
          const o = placedStack[k];
          if (Math.hypot(curObs.centerX - o.centerX, curObs.centerY - o.centerY) < 126) ok = false;
          if (Math.hypot(nextCenterX - o.centerX, nextCenterY - o.centerY) < 126) ok = false;
          if ((curObs.isBar || o.isBar) && barCornerOverlap(curObs, o, 4)) ok = false;
        }
        for (let s = 2; ok && s <= 18; s++) {
          const frac = s / 18;
          const u = frac * dt;
          const sx = curX + vx * u;
          const sy = curY + vy * u + 0.5 * gravity * u * u;
          if (frac >= 0.14 && Math.hypot(sx - curObs.centerX, sy - curObs.centerY) < curObs.blockRadius + 14) ok = false;
          for (let k = recentStart; ok && k < placedStack.length; k++) {
            const o = placedStack[k];
            if (Math.hypot(sx - o.centerX, sy - o.centerY) < o.blockRadius + 16) ok = false;
          }
        }
        if (ok) {
          return {
            angle, vx, vy, curObs,
            land: { x: nextX, y: curY + dyOff, vxIn: vx, vyIn: vy + gravity * dt, dx: nextX - curX, dy: dyOff },
          };
        }
      }
    }
  }
  const dx = safeDir * 210;
  const dy = Math.max(150, Math.round(natFall * 0.85));
  const vx = dx / dt;
  const vy = (dy - 0.5 * gravity * dt * dt) / dt;
  const angle = safeDir * 0.30;
  const curObs = {
    centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(angle),
    centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(angle),
    blockRadius: props.blockRadius,
    angle,
    isBar: Boolean(props.isBar),
  };
  return {
    angle,
    vx,
    vy,
    curObs,
    land: { x: curX + dx, y: curY + dy, vxIn: vx, vyIn: Math.max(180, vy + gravity * dt), dx, dy },
  };
}

/** Assign rich compound musical mechanism kinds so no long stretch repeats monotonous identical discs! */
function assignCompoundMechanism(idx, hit, baseType, isTurnaround, isClimaxHit, isSplitWindow) {
  // Exact chorus drop trigger becomes a sculpted Vermilion Split Prism / Grand Drum!
  if (isClimaxHit) return 'splitPrism';

  // Playable 3D Carved Character/Word Tile on vocal syllables across CJK, Kana, Hangul, and Latin!
  const hasVocalGlyph = isPlayableGlyphToken(hit.char ?? hit.word ?? hit.token);
  if (hasVocalGlyph) {
    // Rhythmic architectural mix:
    // - Turnarounds & every 5th strong peak showcase hero 3D sculptural props (umbrella/koiBowl/porcelain/fan)
    // - Instrumental sweeps / first 3 notes of a phrase showcase vibrating Guzheng Silk Strings!
    // - Core lyrical melody syllables become tactile Playable 3D Calligraphy Tiles!
    if (isTurnaround) return baseType === 'porcelainBar' ? 'koiBowl' : baseType;
    if (isSplitWindow) {
      // During chorus climax windows: alternate luminous playable tiles & hero oil-paper umbrellas!
      return idx % 4 === 3 ? (baseType === 'porcelainBar' ? 'oilUmbrella' : baseType) : 'charTile';
    }
    if (idx % 7 === 0) return 'guzhengString';
    if (idx % 7 === 4) return baseType === 'porcelainBar' ? 'porcelain' : baseType;
    return 'charTile';
  }

  // Non-vocal instrumental leads (guzheng intro/interlude): mix vibrating Guzheng Strings & Chime Bars!
  if (idx % 3 === 0) return 'guzhengString';
  if (idx % 3 === 2 && baseType !== 'porcelainBar') return baseType;
  return 'chimeBar';
}

export function solveTerracedCascadeTrajectory({
  hits,
  duration,
  gravity = 2350,
  interludeTimes = [],
  lyrics = [],
  getObstacleProps,
  corridorMinX = -220,
  corridorMaxX = 1300,
  maxRun = 6,
  preferCenterSpine = false,
  mechAssigner = null,
}) {
  CORRIDOR_MIN_X = corridorMinX;
  CORRIDOR_MAX_X = corridorMaxX;
  const safeHits = hits && hits.length > 0 ? hits : [{ time: 2.5, strength: 0.8, pitchNorm: 0.5 }];
  const n = safeHits.length;

  // V10.0 Universal Acoustic & Structural Chorus Climax Detection (ZERO hardcoded song regexes!)
  const detectedClimaxes = detectAcousticClimaxEvents({
    hits: safeHits,
    lyrics,
    duration,
    minGapSec: 26.0,
    maxEvents: 6,
  });
  const climaxTimes = detectedClimaxes.map((c) => c.time);
  const primaryClimaxT = climaxTimes.length > 0 ? climaxTimes[climaxTimes.length - 1] : duration * 0.6;
  // Find exact hit index closest to primaryClimaxT (and secondary early climax if present)
  const findClosestHitIdx = (targetT) => {
    let bestIdx = -1, bestD = 2.0;
    for (let k = 0; k < n; k++) {
      const d = Math.abs(safeHits[k].time - targetT);
      if (d < bestD) { bestD = d; bestIdx = k; }
    }
    return bestIdx;
  };
  const climaxHitIndices = new Set(climaxTimes.map(findClosestHitIdx).filter((idx) => idx >= 0));

  // Sweeping left -> right opening twin-rail balcony!
  const firstTime = safeHits[0].time;
  const introDropDur = Math.min(0.45, Math.max(0.28, firstTime * 0.16));
  const introVx = preferCenterSpine ? 300 : 420;
  const introExitVy = 75;
  const introStartX = preferCenterSpine ? Math.max(corridorMinX + 60, 140) : -40;
  const introStartY = 580;
  const introBridgeEndX = preferCenterSpine ? 440 : 460;
  const introBridgeEndY = 720;

  const firstHitX = introBridgeEndX + introVx * introDropDur;
  const firstHitY = introBridgeEndY + introExitVy * introDropDur + 0.5 * gravity * introDropDur * introDropDur;

  const states = new Array(n);
  const placedStack = [];
  const history = [];
  let totalBacktracks = 0;
  const MAX_BACKTRACKS = 240;

  function getRanked(idx, curX, curY, curVxIn, curVyIn, curDir, runLen, stack, strict = true) {
    const dt = safeHits[idx + 1].time - safeHits[idx].time;
    const props = getObstacleProps(safeHits[idx].time);
    const nextProps = getObstacleProps(safeHits[idx + 1].time);

    const cands = [];
    for (let a = 0; a < CANDIDATE_ANGLES.length; a++) {
      const angle = CANDIDATE_ANGLES[a];
      for (let eIdx = 0; eIdx < RESTITUTIONS.length; eIdx++) {
        const restitution = RESTITUTIONS[eIdx];
        const refl = reflectNewtonian(curVxIn, curVyIn, angle, restitution);
        if (!refl) continue;
        const curObs = {
          centerX: curX - (MARBLE_RADIUS + props.contactOffset) * refl.nx,
          centerY: curY - (MARBLE_RADIUS + props.contactOffset) * refl.ny,
          blockRadius: props.blockRadius,
          angle,
          isBar: Boolean(props.isBar),
        };
        const land = simulateTerraceArc(curX, curY, refl.vx, refl.vy, dt, gravity, stack, curObs, nextProps, curDir, strict);
        if (!land) continue;
        const score = scoreTerraceCandidate(curX, angle, restitution, refl, land, dt, curDir, runLen, maxRun, preferCenterSpine);
        cands.push({ score, angle, restitution, refl, curObs, land });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    return cands;
  }

  let i = 0;
  let curX = firstHitX;
  let curY = firstHitY;
  let curVxIn = introVx;
  let curVyIn = introExitVy + gravity * introDropDur;
  let curDir = 1; // Start sweeping rightward!
  let runLen = 1;

  while (i < n) {
    const props = getObstacleProps(safeHits[i].time);

    if (i === n - 1) {
      const refl = reflectNewtonian(curVxIn, curVyIn, curDir * 0.16, 0.72) || {
        vx: curDir * 320, vy: -320, nx: curDir * 0.16, ny: -0.987,
      };
      const remDur = Math.max(0.8, duration - safeHits[i].time);
      const minSafeCradleY = curY + MARBLE_RADIUS + props.contactOffset + 110;
      let hopDur = Math.min(0.46, Math.max(0.28, remDur * 0.22));
      let rawStartY = curY + refl.vy * hopDur + 0.5 * gravity * hopDur * hopDur;
      if (rawStartY < minSafeCradleY) {
        // Prefer extending natural parabolic hop time so marble keeps its upward physical rebound
        const disc = refl.vy * refl.vy + 2 * gravity * (minSafeCradleY - curY);
        if (disc > 0) {
          const naturalT = (-refl.vy + Math.sqrt(disc)) / gravity;
          const maxNaturalHop = Math.min(0.85, Math.max(hopDur, remDur * 0.48));
          if (naturalT > hopDur && naturalT <= maxNaturalHop) {
            hopDur = naturalT;
            rawStartY = curY + refl.vy * hopDur + 0.5 * gravity * hopDur * hopDur;
          }
        }
      }
      const glideDur = Math.min(2.6, Math.max(1.0, remDur - hopDur - 0.8));
      const cStartX = Math.max(CORRIDOR_MIN_X + 60, Math.min(CORRIDOR_MAX_X - 60, curX + refl.vx * hopDur));
      const cStartY = Math.max(minSafeCradleY, rawStartY);
      const outVx = (cStartX - curX) / hopDur;
      const outVy = cStartY > rawStartY + 0.5 ? (cStartY - curY - 0.5 * gravity * hopDur * hopDur) / hopDur : refl.vy;
      const toDir = cStartX > 540 ? -1 : 1;
      states[i] = {
        x: curX, y: curY, vxIn: curVxIn, vyIn: curVyIn,
        vxOut: outVx, vyOut: outVy, angle: curDir * 0.16,
        nx: refl.nx, ny: refl.ny, restitution: 0.72,
        isDeflector: false, isTurnaround: false,
        outroCradle: {
          hopDur, glideDur,
          start: { x: cStartX, y: cStartY },
          end: { x: cStartX + toDir * 440, y: cStartY + 120 },
        },
      };
      break;
    }

    const dt = safeHits[i + 1].time - safeHits[i].time;
    const crossesInterlude = interludeTimes.some((t) => t > safeHits[i].time && t < safeHits[i + 1].time);

    // Wide sweeping balcony twin-rail bridge on phrase breaks / interludes (> 1.18s)!
    if (dt > 1.18 || (crossesInterlude && dt > 0.90)) {
      const hopDur = Math.min(0.42, Math.max(0.26, dt * 0.20));
      const dropDur = Math.min(0.42, Math.max(0.26, dt * 0.20));
      const sweepDir = curX > (CORRIDOR_MIN_X + CORRIDOR_MAX_X) * 0.5 ? -1 : 1;
      let maxRecentY = curY;
      for (let k = Math.max(0, placedStack.length - 16); k < placedStack.length; k++) {
        if (placedStack[k].centerY > maxRecentY) maxRecentY = placedStack[k].centerY;
      }

      let hopRefl = null;
      let hopAngle = sweepDir * 0.24;
      let hopE = 0.42;
      let effHopDur = hopDur;
      for (const e of [0.34, 0.52, 0.20, 0.72]) {
        for (const ang of [sweepDir * 0.24, sweepDir * 0.36, sweepDir * 0.12, -sweepDir * 0.22, -sweepDir * 0.36]) {
          const r = reflectNewtonian(curVxIn, curVyIn, ang, e);
          if (!r) continue;
          let testDur = hopDur;
          let testY = curY + r.vy * testDur + 0.5 * gravity * testDur * testDur;
          while (testY < maxRecentY + 135 && testDur < dt - dropDur - 0.28) {
            testDur += 0.04;
            testY = curY + r.vy * testDur + 0.5 * gravity * testDur * testDur;
          }
          const endX = curX + r.vx * testDur;
          if (endX < CORRIDOR_MIN_X + 40 || endX > CORRIDOR_MAX_X - 40) continue;
          if (testY < maxRecentY + 125) continue;
          const candObs = {
            centerX: curX - (MARBLE_RADIUS + props.contactOffset) * r.nx,
            centerY: curY - (MARBLE_RADIUS + props.contactOffset) * r.ny,
            blockRadius: props.blockRadius,
            angle: ang,
            isBar: Boolean(props.isBar),
          };
          let ok = true;
          for (let k = Math.max(0, placedStack.length - 16); k < placedStack.length; k++) {
            const o = placedStack[k];
            if (Math.hypot(candObs.centerX - o.centerX, candObs.centerY - o.centerY) < 126) { ok = false; break; }
            if ((candObs.isBar || o.isBar) && barCornerOverlap(candObs, o, 5)) { ok = false; break; }
          }
          if (!ok) continue;
          for (let s = 2; s <= 16; s++) {
            const u = (s / 16) * testDur;
            const sx = curX + r.vx * u;
            const sy = curY + r.vy * u + 0.5 * gravity * u * u;
            if (s >= 3 && Math.hypot(sx - candObs.centerX, sy - candObs.centerY) < candObs.blockRadius + 16) { ok = false; break; }
            for (let k = Math.max(0, placedStack.length - 16); k < placedStack.length; k++) {
              const o = placedStack[k];
              if (Math.hypot(sx - o.centerX, sy - o.centerY) < o.blockRadius + MARBLE_RADIUS * 0.85) { ok = false; break; }
            }
            if (!ok) break;
          }
          if (ok) { hopRefl = r; hopAngle = ang; hopE = e; effHopDur = testDur; break; }
        }
        if (hopRefl) break;
      }
      if (!hopRefl) {
        // Collision-verified bridge-hop fallback before last resort!
        let foundSafe = false;
        const recentStart = Math.max(0, placedStack.length - 16);
        for (const dyExtra of [0, 70, 150, 240]) {
          if (foundSafe) break;
          const ty = Math.max(curY + 190 + dyExtra, maxRecentY + 150 + dyExtra * 0.6);
          for (const rawDx of [220, 290, 160, -220, -290, -160, 360, -360]) {
            const tx = Math.max(CORRIDOR_MIN_X + 60, Math.min(CORRIDOR_MAX_X - 60, curX + sweepDir * rawDx));
            const testVx = (tx - curX) / hopDur;
            const testVy = (ty - curY - 0.5 * gravity * hopDur * hopDur) / hopDur;
            const testAng = (testVx >= 0 ? 1 : -1) * 0.28;
            const nx = Math.sin(testAng);
            const ny = -Math.cos(testAng);
            const candObs = {
              centerX: curX - (MARBLE_RADIUS + props.contactOffset) * nx,
              centerY: curY - (MARBLE_RADIUS + props.contactOffset) * ny,
              blockRadius: props.blockRadius,
              angle: testAng,
              isBar: Boolean(props.isBar),
            };
            let ok = true;
            for (let k = recentStart; k < placedStack.length; k++) {
              const o = placedStack[k];
              if (Math.hypot(candObs.centerX - o.centerX, candObs.centerY - o.centerY) < 124) { ok = false; break; }
              if ((candObs.isBar || o.isBar) && barCornerOverlap(candObs, o, 4)) { ok = false; break; }
            }
            for (let s = 2; ok && s <= 16; s++) {
              const u = (s / 16) * hopDur;
              const sx = curX + testVx * u;
              const sy = curY + testVy * u + 0.5 * gravity * u * u;
              if (s >= 3 && Math.hypot(sx - candObs.centerX, sy - candObs.centerY) < candObs.blockRadius + 14) { ok = false; break; }
              for (let k = recentStart; k < placedStack.length; k++) {
                const o = placedStack[k];
                if (Math.hypot(sx - o.centerX, sy - o.centerY) < o.blockRadius + MARBLE_RADIUS * 0.72) { ok = false; break; }
              }
            }
            if (ok) {
              hopAngle = testAng;
              effHopDur = hopDur;
              hopRefl = { vx: testVx, vy: testVy, nx, ny };
              foundSafe = true;
              break;
            }
          }
        }
        if (!hopRefl) {
          const ty = Math.max(curY + 190, maxRecentY + 150);
          const tx = Math.max(CORRIDOR_MIN_X + 60, Math.min(CORRIDOR_MAX_X - 60, curX + sweepDir * 210));
          hopAngle = sweepDir * 0.28;
          effHopDur = hopDur;
          hopRefl = {
            vx: (tx - curX) / effHopDur,
            vy: (ty - curY - 0.5 * gravity * effHopDur * effHopDur) / effHopDur,
            nx: Math.sin(hopAngle),
            ny: -Math.cos(hopAngle),
          };
        }
      }

      const bridgeStart = {
        x: curX + hopRefl.vx * effHopDur,
        y: Math.max(maxRecentY + 135, curY + hopRefl.vy * effHopDur + 0.5 * gravity * effHopDur * effHopDur),
      };
      // Wide dramatic balcony glide across the studio wall (~540..840px!)
      const railSpan = Math.min(820, Math.max(500, (dt - effHopDur - dropDur) * 330));
      const bridgeEndX = Math.max(CORRIDOR_MIN_X + 140, Math.min(CORRIDOR_MAX_X - 140, bridgeStart.x + sweepDir * railSpan));
      const bridgeEnd = {
        x: bridgeEndX,
        y: bridgeStart.y + Math.min(220, Math.max(135, (dt - effHopDur - dropDur) * 140)),
      };
      const exitVx = sweepDir * 340;
      const exitVyStart = 95;
      const nextX = bridgeEnd.x + exitVx * dropDur;
      const nextY = bridgeEnd.y + exitVyStart * dropDur + 0.5 * gravity * dropDur * dropDur;

      const obsRec = {
        hitX: curX, hitY: curY,
        centerX: curX - (MARBLE_RADIUS + props.contactOffset) * hopRefl.nx,
        centerY: curY - (MARBLE_RADIUS + props.contactOffset) * hopRefl.ny,
        blockRadius: props.blockRadius, angle: hopAngle, isBar: Boolean(props.isBar),
      };
      states[i] = {
        x: curX, y: curY, vxIn: curVxIn, vyIn: curVyIn,
        vxOut: hopRefl.vx, vyOut: hopRefl.vy, angle: hopAngle,
        nx: hopRefl.nx, ny: hopRefl.ny, restitution: hopE,
        isDeflector: true, isTurnaround: true,
        bridgeToNext: { hopDur: effHopDur, dropDur, bridgeStart, bridgeEnd, exitVx, exitVyStart },
      };
      placedStack.push(obsRec);
      history.push({ i, remaining: [], isBridge: true });

      curX = nextX; curY = nextY;
      curVxIn = exitVx; curVyIn = exitVyStart + gravity * dropDur;
      // Launch into sweeping terrace across the fresh side of the wall!
      curDir = bridgeEndX > 540 ? -1 : 1;
      runLen = 1;
      i++;
      continue;
    }

    let cands = getRanked(i, curX, curY, curVxIn, curVyIn, curDir, runLen, placedStack, true);
    if (cands.length === 0) cands = getRanked(i, curX, curY, curVxIn, curVyIn, curDir, runLen, placedStack, false);

    let chosen = null;
    let pickedIdx = -1;
    if (cands.length > 0) {
      for (let cIdx = 0; cIdx < Math.min(8, cands.length); cIdx++) {
        const cand = cands[cIdx];
        if (i + 1 >= n - 1 || safeHits[i + 2].time - safeHits[i + 1].time > 1.18) {
          chosen = cand; pickedIdx = cIdx; break;
        }
        const obsRec = {
          hitX: curX, hitY: curY,
          centerX: cand.curObs.centerX, centerY: cand.curObs.centerY,
          blockRadius: props.blockRadius, angle: cand.angle, isBar: Boolean(props.isBar),
        };
        placedStack.push(obsRec);
        const nd = cand.land.dx >= 0 ? 1 : -1;
        const nr = nd === curDir ? runLen + 1 : 1;
        const nextCands = getRanked(i + 1, cand.land.x, cand.land.y, cand.land.vxIn, cand.land.vyIn, nd, nr, placedStack, true);
        placedStack.pop();
        if (nextCands.length > 0) { chosen = cand; pickedIdx = cIdx; break; }
      }
      if (!chosen) { chosen = cands[0]; pickedIdx = 0; }
    }

    if (chosen) {
      const nextDir = chosen.land.dx >= 0 ? 1 : -1;
      const isTurn = nextDir !== curDir;
      const obsRec = {
        hitX: curX, hitY: curY,
        centerX: chosen.curObs.centerX, centerY: chosen.curObs.centerY,
        blockRadius: props.blockRadius, angle: chosen.angle, isBar: Boolean(props.isBar),
      };
      states[i] = {
        x: curX, y: curY, vxIn: curVxIn, vyIn: curVyIn,
        vxOut: chosen.refl.vx, vyOut: chosen.refl.vy,
        angle: chosen.angle, nx: chosen.refl.nx, ny: chosen.refl.ny,
        restitution: chosen.restitution,
        isDeflector: isTurn || Math.abs(chosen.angle) > 0.34,
        isTurnaround: isTurn,
        bridgeToNext: null,
      };
      placedStack.push(obsRec);
      history.push({
        i,
        remaining: cands.filter((_, idx) => idx !== pickedIdx).slice(0, 5),
        prevState: { curX, curY, curVxIn, curVyIn, curDir, runLen },
        isBridge: false,
      });
      curX = chosen.land.x; curY = chosen.land.y;
      curVxIn = chosen.land.vxIn; curVyIn = chosen.land.vyIn;
      runLen = nextDir === curDir ? runLen + 1 : 1;
      curDir = nextDir;
      i++;
    } else if (history.length > 0 && totalBacktracks < MAX_BACKTRACKS) {
      let rewound = false;
      const poppedHistory = [];
      const poppedPlaced = [];
      while (history.length > 0 && totalBacktracks < MAX_BACKTRACKS) {
        const last = history.pop();
        const poppedObs = placedStack.pop();
        poppedHistory.push(last);
        poppedPlaced.push(poppedObs);
        if (last.isBridge || last.remaining.length === 0) { totalBacktracks++; continue; }
        const alt = last.remaining.shift();
        totalBacktracks++;
        const ps = last.prevState;
        const altProps = getObstacleProps(safeHits[last.i].time);
        const nd = alt.land.dx >= 0 ? 1 : -1;
        const obsRec = {
          hitX: ps.curX, hitY: ps.curY,
          centerX: alt.curObs.centerX, centerY: alt.curObs.centerY,
          blockRadius: altProps.blockRadius, angle: alt.angle, isBar: Boolean(altProps.isBar),
        };
        states[last.i] = {
          x: ps.curX, y: ps.curY, vxIn: ps.curVxIn, vyIn: ps.curVyIn,
          vxOut: alt.refl.vx, vyOut: alt.refl.vy,
          angle: alt.angle, nx: alt.refl.nx, ny: alt.refl.ny,
          restitution: alt.restitution,
          isDeflector: nd !== ps.curDir, isTurnaround: nd !== ps.curDir,
          bridgeToNext: null,
        };
        placedStack.push(obsRec);
        history.push(last);
        curX = alt.land.x; curY = alt.land.y;
        curVxIn = alt.land.vxIn; curVyIn = alt.land.vyIn;
        runLen = nd === ps.curDir ? ps.runLen + 1 : 1;
        curDir = nd;
        i = last.i + 1;
        rewound = true;
        break;
      }
      if (!rewound) {
        // Restore popped stacks intact so fallback sees ALL previously placed obstacles!
        for (let r = poppedHistory.length - 1; r >= 0; r--) {
          history.push(poppedHistory[r]);
          placedStack.push(poppedPlaced[r]);
        }
        const fb = findTerraceFallback(curX, curY, curVxIn, curVyIn, dt, gravity, placedStack, props, getObstacleProps(safeHits[i + 1].time), curDir);
        const nd = fb.land.dx >= 0 ? 1 : -1;
        const obsRec = {
          hitX: curX, hitY: curY, centerX: fb.curObs.centerX, centerY: fb.curObs.centerY,
          blockRadius: props.blockRadius, angle: fb.angle, isBar: Boolean(props.isBar),
        };
        states[i] = {
          x: curX, y: curY, vxIn: curVxIn, vyIn: curVyIn,
          vxOut: fb.vx, vyOut: fb.vy, angle: fb.angle,
          nx: Math.sin(fb.angle), ny: -Math.cos(fb.angle), restitution: 0.80,
          isDeflector: nd !== curDir, isTurnaround: nd !== curDir,
          bridgeToNext: null, usedFallback: true,
        };
        placedStack.push(obsRec);
        history.push({ i, remaining: [], isBridge: true });
        curX = fb.land.x; curY = fb.land.y; curVxIn = fb.land.vxIn; curVyIn = fb.land.vyIn;
        runLen = nd === curDir ? runLen + 1 : 1; curDir = nd; i++;
      }
    } else {
      const fb = findTerraceFallback(curX, curY, curVxIn, curVyIn, dt, gravity, placedStack, props, getObstacleProps(safeHits[i + 1].time), curDir);
      const nd = fb.land.dx >= 0 ? 1 : -1;
      const obsRec = {
        hitX: curX, hitY: curY, centerX: fb.curObs.centerX, centerY: fb.curObs.centerY,
        blockRadius: props.blockRadius, angle: fb.angle, isBar: Boolean(props.isBar),
      };
      states[i] = {
        x: curX, y: curY, vxIn: curVxIn, vyIn: curVyIn,
        vxOut: fb.vx, vyOut: fb.vy, angle: fb.angle,
        nx: Math.sin(fb.angle), ny: -Math.cos(fb.angle), restitution: 0.80,
        isDeflector: nd !== curDir, isTurnaround: nd !== curDir,
        bridgeToNext: null, usedFallback: true,
      };
      placedStack.push(obsRec);
      history.push({ i, remaining: [], isBridge: true });
      curX = fb.land.x; curY = fb.land.y; curVxIn = fb.land.vxIn; curVyIn = fb.land.vyIn;
      runLen = nd === curDir ? runLen + 1 : 1; curDir = nd; i++;
    }
  }

  // Tag compound mechanisms + climax split windows on each committed state
  const climaxEvents = [];
  const companionTracks = [];

  for (const cIdx of climaxHitIndices) {
    const st = states[cIdx];
    const h = safeHits[cIdx];
    if (!st || !h) continue;
    climaxEvents.push({
      hitIndex: cIdx,
      time: h.time,
      x: st.x,
      y: st.y,
      kind: 'ink-transform',
    });

    // Build deterministic 6.8s Golden-Jade Companion Harmony Marble Track!
    // Spawns from exact split impact point, hits 6..9 dedicated luminous harmony chimes along
    // an independent mirrored counter-path cleanly offset from main obstacles, then re-merges!
    const splitStartT = h.time;
    const splitTargetEndT = Math.min(duration - 2.0, splitStartT + 6.8);
    let mergeIdx = cIdx + 1;
    while (mergeIdx < n - 1 && safeHits[mergeIdx].time < splitTargetEndT) mergeIdx++;

    if (mergeIdx > cIdx + 4) {
      const waypoints = [{ t: splitStartT, x: st.x, y: st.y, isAnchor: true }];
      // Pick every 2nd strong beat inside the chorus burst for harmonious polyrhythmic strikes!
      // Test 18 smart candidate offsets against ALL placed obstacles (both waypoint & chime center)
      // so zero golden harmony chimes can ever overlap a porcelain calligraphy tile or mechanism!
      const candidateOffsets = [
        [290, -145], [-290, -145], [290, 155], [-290, 155],
        [370, -110], [-370, -110], [370, 120], [-370, 120],
        [210, -205], [-210, -205], [210, 215], [-210, 215],
        [0, -225], [0, 235], [430, 0], [-430, 0], [320, 0], [-320, 0],
      ];
      const usedCompCoords = [];
      for (let k = cIdx + 2; k < mergeIdx - 1; k += 2) {
        const ms = states[k];
        const mh = safeHits[k];
        if (!ms || !mh) continue;
        const prefDir = ms.x > 540 ? -1 : 1;
        let best = null;
        let bestScore = -Infinity;
        for (const [odx, ody] of candidateOffsets) {
          const wx = ms.x + odx * prefDir;
          const wy = ms.y + ody;
          if (wx < CORRIDOR_MIN_X + 95 || wx > CORRIDOR_MAX_X - 95) continue;
          const chimeX = wx;
          const chimeY = wy + MARBLE_RADIUS + 20;
          let minClear = Infinity;
          for (let j = 0; j < placedStack.length; j++) {
            const p = placedStack[j];
            if (Math.abs(p.centerY - chimeY) > 320) continue;
            const dHit = Math.hypot(p.centerX - wx, p.centerY - wy) - (p.blockRadius + 44);
            const dChime = Math.hypot(p.centerX - chimeX, p.centerY - chimeY) - (p.blockRadius + 56);
            const d = Math.min(dHit, dChime);
            if (d < minClear) minClear = d;
          }
          for (const prev of usedCompCoords) {
            const dPrev = Math.hypot(prev.x - chimeX, prev.y - chimeY) - 110;
            if (dPrev < minClear) minClear = dPrev;
          }
          if (minClear < 28) continue; // Strict non-overlap clearance!
          // Prefer clean visual framing near the terrace (180..380px away) with maximum obstacle separation
          const distFromMain = Math.hypot(wx - ms.x, wy - ms.y);
          const sc = Math.min(minClear, 180) * 2.4 - Math.abs(distFromMain - 290) * 0.25;
          if (sc > bestScore) {
            bestScore = sc;
            best = { wx, wy, chimeX, chimeY };
          }
        }
        if (best) {
          usedCompCoords.push({ x: best.chimeX, y: best.chimeY });
          waypoints.push({ t: mh.time, x: best.wx, y: best.wy, midi: mh.midi ?? 72, isAnchor: false });
        }
      }
      const mEnd = states[mergeIdx];
      waypoints.push({ t: safeHits[mergeIdx].time, x: mEnd.x, y: mEnd.y, isAnchor: true });

      const compSegs = [];
      const compNodes = [];
      for (let w = 0; w < waypoints.length - 1; w++) {
        const a = waypoints[w];
        const b = waypoints[w + 1];
        const segDt = Math.max(0.12, b.t - a.t);
        const svx = (b.x - a.x) / segDt;
        const svy = (b.y - a.y - 0.5 * gravity * segDt * segDt) / segDt;
        compSegs.push({ t0: a.t, t1: b.t, x0: a.x, y0: a.y, vx: svx, vy: svy, gravity });
        if (!b.isAnchor) {
          compNodes.push({
            id: `comp-${cIdx}-${w}`,
            time: b.t,
            x: b.x,
            y: b.y + MARBLE_RADIUS + 20,
            hitX: b.x,
            hitY: b.y + MARBLE_RADIUS,
            midi: b.midi,
          });
        }
      }
      companionTracks.push({
        t0: splitStartT,
        t1: safeHits[mergeIdx].time,
        segments: compSegs,
        nodes: compNodes,
      });
    }
  }

  for (let k = 0; k < n; k++) {
    const h = safeHits[k];
    const baseType = getObstacleProps(h.time).type;
    const isClimaxHit = climaxHitIndices.has(k);
    const inSplit = companionTracks.some((ct) => h.time >= ct.t0 && h.time <= ct.t1);
    states[k].mechKind = mechAssigner
      ? mechAssigner(k, h, baseType, Boolean(states[k].isTurnaround), isClimaxHit, inSplit)
      : assignCompoundMechanism(k, h, baseType, Boolean(states[k].isTurnaround), isClimaxHit, inSplit);
    states[k].isClimaxTrigger = isClimaxHit;
  }

  const finalExact = states.filter((s) => s && !s.usedFallback).length;
  const finalFallback = states.filter((s) => s && s.usedFallback).length;

  return {
    gravity,
    intro: {
      startX: introStartX,
      startY: introStartY,
      bridgeEndX: introBridgeEndX,
      bridgeEndY: introBridgeEndY,
      bridgeEndT: Math.max(0.25, firstTime - introDropDur),
      exitVx: introVx,
      exitVyStart: introExitVy,
      firstHitX,
      firstHitY,
    },
    states,
    climaxEvents,
    companionTracks,
    primaryClimaxTime: primaryClimaxT,
    stats: {
      totalHits: n,
      exactHits: finalExact,
      fallbackHits: finalFallback,
      backtracks: totalBacktracks,
      climaxCount: climaxEvents.length,
      companionTrackCount: companionTracks.length,
      exactRate: finalExact / Math.max(1, n),
    },
  };
}
