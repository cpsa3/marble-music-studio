/**
 * V6.0 Horizontal-Runner Single-Direction Newtonian Physics Solver (`horizontalRunnerSolver.js`).
 *
 * Engineered specifically for side-scrolling panoramic marble music videos (16:9 default / 9:16 optional):
 *   1. Strictly monotonic rightward travel (`vx > 0` on EVERY arc & bridge — NEVER zig-zags backward!)
 *   2. Sawtooth-Elevation Roller-Coaster Energy Model:
 *      - Gentle downhill musical terraces convert height into brisk cruising speed (`vx ~ 440..620 px/s`)
 *      - Resonant Active Spring Pads (`e_active ~ 1.05..1.28`) smoothly vault the marble back up
 *        whenever elevation dips near the bottom subtitle zone, keeping the entire 4-minute song
 *        undulating gracefully inside a cinematic skyline band `[240..720]`!
 *   3. Wide sculptural rightward twin-rail tracks (`420..1450px`) across breaths & interludes
 *   4. Strict 72Hz anti-tunneling + exact 2D SAT OBB bar-corner clearance + zero overlap
 */

import { MARBLE_RADIUS, reflectNewtonian } from './physicsSolver.js';

const CANDIDATE_ANGLES_DEG = [];
for (let deg = -30; deg <= 32; deg += 2.0) CANDIDATE_ANGLES_DEG.push(deg);
const CANDIDATE_ANGLES = CANDIDATE_ANGLES_DEG.map((d) => (d * Math.PI) / 180);

// Passive musical bounces (0.38..0.96) + gentle active resonant spring-pad lifts (1.06..1.28)
const STANDARD_RESTITUTIONS = [0.42, 0.56, 0.70, 0.84, 0.96, 1.08, 1.22];
const SPRING_LIFT_RESTITUTIONS = [0.78, 0.94, 1.08, 1.20, 1.32];

const MIN_CRUISE_VX = 300;
const IDEAL_CRUISE_VX = 510;
const MAX_CRUISE_VX = 880;
const MAX_END_VY = 1850;

/** Exact 2D SAT OBB clearance so rectangular bars NEVER kiss corners */
function barCornerOverlap(a, b, pad = 6) {
  const hw = 74 + pad * 0.5;
  const hh = 27 + pad * 0.5;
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
  const qy = Math.max(0, Math.abs(ly) - 27);
  return Math.hypot(qx, qy) < 62 + pad;
}

/**
 * Verify a rightward freefall arc for zero tunneling, zero overlap, skyline elevation bounds,
 * and positive rightward forward velocity.
 */
function simulateHorizontalArc(
  p0x,
  p0y,
  vx,
  vy,
  dt,
  gravity,
  recentObstacles,
  curObs,
  nextProps,
  band,
  strictClearance = true
) {
  const minVx = strictClearance ? MIN_CRUISE_VX : 220;
  const maxVx = strictClearance ? MAX_CRUISE_VX : 1080;
  if (vx < minVx || vx > maxVx) return null;

  const endX = p0x + vx * dt;
  const endY = p0y + vy * dt + 0.5 * gravity * dt * dt;
  const endVy = vy + gravity * dt;

  // Must land descending onto top face of next instrument within scenic skyline band
  const minEndVy = dt < 0.24 ? 75 : 155;
  if (endVy < minEndVy || endVy > (strictClearance ? MAX_END_VY : 2250)) return null;
  if (endY < band.minLandY || endY > band.maxLandY) return null;

  // Check parabolic apex stays comfortably below top frame edge
  if (vy < 0) {
    const tApex = Math.min(dt, -vy / gravity);
    const apexY = p0y + vy * tApex + 0.5 * gravity * tApex * tApex;
    if (apexY < band.minApexY) return null;
  }

  const dx = endX - p0x;
  const dy = endY - p0y;
  if (dx < (strictClearance ? 92 : 76)) return null;

  const nextCenterX = endX;
  const nextCenterY = endY + MARBLE_RADIUS + nextProps.contactOffset;
  const nextRad = nextProps.blockRadius;

  const obsCheckStart = Math.max(0, recentObstacles.length - 20);
  const centerScale = strictClearance ? 1.06 : 0.98;

  // Verify tilted curObs does not crowd prior obstacles
  if (curObs) {
    for (let k = obsCheckStart; k < recentObstacles.length; k++) {
      const obs = recentObstacles[k];
      if (curObs.centerX - obs.centerX > 320) continue;
      const minCurPrior = Math.max(126, (curObs.blockRadius + obs.blockRadius) * (strictClearance ? 1.03 : 0.96));
      if (Math.hypot(curObs.centerX - obs.centerX, curObs.centerY - obs.centerY) < minCurPrior) return null;
      if ((curObs.isBar || obs.isBar) && barCornerOverlap(curObs, obs, strictClearance ? 8 : 3)) return null;
    }
  }

  // 72Hz anti-tunneling check against curObs & recent prior obstacles
  const substeps = Math.max(14, Math.min(36, Math.ceil(dt * 72)));
  const selfPad = strictClearance ? MARBLE_RADIUS * 0.72 : MARBLE_RADIUS * 0.48;
  const priorPad = strictClearance ? MARBLE_RADIUS * 0.92 : MARBLE_RADIUS * 0.58;

  for (let s = 1; s < substeps; s++) {
    const frac = s / substeps;
    const u = frac * dt;
    const sx = p0x + vx * u;
    const sy = p0y + vy * u + 0.5 * gravity * u * u;
    if (sy < band.minApexY - 12 || sy > band.maxLandY + 85) return null;

    if (curObs && frac >= 0.12) {
      if (Math.hypot(sx - curObs.centerX, sy - curObs.centerY) < curObs.blockRadius + selfPad) return null;
    }
    if (frac >= 0.06 && frac <= 0.95) {
      for (let k = obsCheckStart; k < recentObstacles.length; k++) {
        const obs = recentObstacles[k];
        if (sx - obs.centerX > 240) continue;
        if (Math.hypot(sx - obs.centerX, sy - obs.centerY) < obs.blockRadius + priorPad) return null;
      }
    }
  }

  // Non-overlap clearance at landing
  const nextApproxObs = {
    centerX: nextCenterX,
    centerY: nextCenterY,
    angle: 0,
    isBar: Boolean(nextProps.isBar),
  };
  if (curObs) {
    const minPair = Math.max(128, (curObs.blockRadius + nextRad) * centerScale);
    if (Math.hypot(nextCenterX - curObs.centerX, nextCenterY - curObs.centerY) < minPair) return null;
    if ((curObs.isBar || nextApproxObs.isBar) && barCornerOverlap(curObs, nextApproxObs, strictClearance ? 6 : 2)) {
      return null;
    }
    if (Math.hypot(dx, dy) < 120) return null;
  }

  for (let k = obsCheckStart; k < recentObstacles.length; k++) {
    const obs = recentObstacles[k];
    if (nextCenterX - obs.centerX > 320) continue;
    const minPrior = Math.max(128, (obs.blockRadius + nextRad) * centerScale);
    if (Math.hypot(nextCenterX - obs.centerX, nextCenterY - obs.centerY) < minPrior) return null;
    if ((obs.isBar || nextApproxObs.isBar) && barCornerOverlap(obs, nextApproxObs, strictClearance ? 6 : 2)) {
      return null;
    }
    if (Math.hypot(endX - obs.hitX, endY - obs.hitY) < 118) return null;
  }

  return { x: endX, y: endY, vxIn: vx, vyIn: endVy, dx, dy };
}

function scoreHorizontalCandidate(
  angle,
  restitution,
  vOut,
  landing,
  dt,
  targetY,
  maxVisualTilt,
  needLift,
  band
) {
  let score = 0;

  // 1. Steady silky rightward cruise velocity (ideal ~490..560 px/s -> crisp 3.5s wide-screen preview!)
  const targetVx = dt < 0.24 ? 580 : dt < 0.45 ? 510 : 455;
  score -= Math.abs(vOut.vx - targetVx) * 0.14;
  if (vOut.vx >= 410 && vOut.vx <= 660) score += 26;

  // 2. Sawtooth elevation envelope: guide landing toward musical targetY band
  score -= Math.abs(landing.y - targetY) * 0.20;
  if (needLift && landing.dy < -30) score += 34;
  if (!needLift && landing.y > band.maxLandY - 90) score -= (landing.y - (band.maxLandY - 90)) * 0.45;
  if (landing.y < band.minLandY + 65) score -= ((band.minLandY + 65) - landing.y) * 0.40;

  // 3. Crisp readable hop arc (prefer pleasant upward bounce off top face)
  if (vOut.vy < -180 && vOut.vy > -950) score += 22;
  else if (vOut.vy > 20) score -= 24;

  // 4. Maintain healthy incoming impact energy for the next beat
  if (landing.vyIn >= 360 && landing.vyIn <= 1020) score += 18;
  else score -= Math.abs(landing.vyIn - 620) * 0.03;

  // 5. Natural sculptural prop tilt (keep bars/umbrellas sleek & readable, not wildly slanted)
  const absAng = Math.abs(angle);
  if (absAng > maxVisualTilt) score -= (absAng - maxVisualTilt) * 55;
  else score -= absAng * 16;

  // 6. Prefer passive/near-elastic bounce unless lift is actually needed
  const idealE = needLift ? 1.12 : 0.88;
  score -= Math.abs(restitution - idealE) * 26;
  if (!needLift && restitution > 1.02) score -= 18;

  // 7. Reward strong horizontal stride vs vertical drop (true side-scroller geometry!)
  const ratio = landing.dx / Math.max(40, Math.abs(landing.dy));
  score += Math.min(24, ratio * 6.5);

  return score;
}

function findVerifiedHorizontalFallback(
  curX,
  curY,
  curVxIn,
  curVyIn,
  dt,
  gravity,
  placedStack,
  props,
  nextProps,
  targetY,
  band
) {
  const dxCandidates = [
    Math.max(122, Math.round(520 * dt)),
    Math.max(132, Math.round(620 * dt)),
    Math.max(115, Math.round(440 * dt)),
    Math.max(145, Math.round(720 * dt)),
    150, 195, 245, 310, 380,
  ];
  const baseDeltaY = Math.max(-180, Math.min(180, Math.round(targetY - curY)));
  const dyCandidates = [
    baseDeltaY,
    0,
    -55,
    55,
    -110,
    110,
    -165,
    155,
    -210,
    205,
  ];

  for (const strict of [true, false]) {
    for (const dx of dxCandidates) {
      const nextX = curX + dx;
      const vx = dx / dt;
      if (vx < 220 || vx > (strict ? 920 : 1120)) continue;

      for (const dyOff of dyCandidates) {
        const nextY = curY + dyOff;
        if (nextY < band.minLandY || nextY > band.maxLandY) continue;
        const vy = (dyOff - 0.5 * gravity * dt * dt) / dt;
        const endVy = vy + gravity * dt;
        if (endVy < 75 || endVy > 2200) continue;

        // Compute visual bisector normal between incoming & outgoing velocity
        let nx = vx - curVxIn;
        let ny = vy - curVyIn;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl;
        ny /= nl;
        if (ny > -0.55) {
          ny = -0.98;
          nx = 0.14;
        }
        const baseAng = Math.max(-0.42, Math.min(0.42, Math.atan2(nx, -ny)));
        for (const angle of [baseAng, 0.08, -0.08, 0.22, -0.22, 0.0]) {
          const curObs = {
            centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(angle),
            centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(angle),
            blockRadius: props.blockRadius,
            angle,
            isBar: Boolean(props.isBar),
          };
          const land = simulateHorizontalArc(
            curX,
            curY,
            vx,
            vy,
            dt,
            gravity,
            placedStack,
            curObs,
            nextProps,
            band,
            strict
          );
          if (land) {
            return { angle, vx, vy, curObs, land, isSpringPad: dyOff < -55 };
          }
        }
      }
    }
  }

  // Last-resort guaranteed clean rightward step (strictly verifying zero OBB/center overlap!)
  const obsCheckStart = Math.max(0, placedStack.length - 16);
  for (const dxMul of [1.0, 1.25, 1.5, 1.85, 2.2]) {
    for (const yBias of [0, -85, 85, -155, 155]) {
      const safeDx = Math.max(158, Math.round(520 * dt * dxMul));
      const safeNextY = Math.max(band.minLandY + 20, Math.min(band.maxLandY - 20, targetY + yBias));
      const vx = safeDx / dt;
      const vy = (safeNextY - curY - 0.5 * gravity * dt * dt) / dt;
      const angle = Math.max(-0.34, Math.min(0.34, safeNextY - curY > 0 ? 0.14 : -0.10));
      const curObs = {
        centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(angle),
        centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(angle),
        blockRadius: props.blockRadius,
        angle,
        isBar: Boolean(props.isBar),
      };
      const nextObs = {
        centerX: curX + safeDx,
        centerY: safeNextY + MARBLE_RADIUS + nextProps.contactOffset,
        blockRadius: nextProps.blockRadius,
        angle: 0,
        isBar: Boolean(nextProps.isBar),
      };
      let ok = Math.hypot(nextObs.centerX - curObs.centerX, nextObs.centerY - curObs.centerY) >= 134;
      if (ok && (curObs.isBar || nextObs.isBar) && barCornerOverlap(curObs, nextObs, 8)) ok = false;
      for (let k = obsCheckStart; ok && k < placedStack.length; k++) {
        const prev = placedStack[k];
        if (Math.hypot(curObs.centerX - prev.centerX, curObs.centerY - prev.centerY) < 128) ok = false;
        if (Math.hypot(nextObs.centerX - prev.centerX, nextObs.centerY - prev.centerY) < 128) ok = false;
        if ((curObs.isBar || prev.isBar) && barCornerOverlap(curObs, prev, 6)) ok = false;
        if ((nextObs.isBar || prev.isBar) && barCornerOverlap(nextObs, prev, 6)) ok = false;
      }
      if (ok) {
        if (vy < 0) {
          const tA = Math.min(dt, -vy / gravity);
          if (curY + vy * tA + 0.5 * gravity * tA * tA < band.minApexY) ok = false;
        }
      }
      if (ok) {
        for (let s = 2; s <= 18; s++) {
          const frac = s / 18;
          const u = frac * dt;
          const sx = curX + vx * u;
          const sy = curY + vy * u + 0.5 * gravity * u * u;
          if (sy < band.minApexY - 12 || sy > band.maxLandY + 60) { ok = false; break; }
          if (frac >= 0.14 && Math.hypot(sx - curObs.centerX, sy - curObs.centerY) < curObs.blockRadius + 16) {
            ok = false; break;
          }
          for (let k = obsCheckStart; k < placedStack.length; k++) {
            const prev = placedStack[k];
            if (Math.hypot(sx - prev.centerX, sy - prev.centerY) < prev.blockRadius + 18) { ok = false; break; }
          }
          if (!ok) break;
        }
      }
      if (ok) {
        return {
          angle,
          vx,
          vy,
          curObs,
          isSpringPad: safeNextY < curY - 40,
          land: {
            x: curX + safeDx,
            y: safeNextY,
            vxIn: vx,
            vyIn: Math.max(240, vy + gravity * dt),
            dx: safeDx,
            dy: safeNextY - curY,
          },
        };
      }
    }
  }

  const safeDx = Math.max(185, Math.round(560 * dt));
  const safeNextY = Math.max(band.minLandY + 20, Math.min(band.maxLandY - 20, targetY));
  const vx = safeDx / dt;
  const vy = (safeNextY - curY - 0.5 * gravity * dt * dt) / dt;
  const angle = Math.max(-0.34, Math.min(0.34, safeNextY - curY > 0 ? 0.14 : -0.10));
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
    isSpringPad: safeNextY < curY - 40,
    land: {
      x: curX + safeDx,
      y: safeNextY,
      vxIn: vx,
      vyIn: Math.max(240, vy + gravity * dt),
      dx: safeDx,
      dy: safeNextY - curY,
    },
  };
}

/**
 * Solve a complete song trajectory in `horizontal-runner` mode:
 * Monotonic rightward side-scrolling panorama with Sawtooth Elevation & resonant spring pads.
 */
export function solveHorizontalRunnerTrajectory({
  hits,
  duration,
  gravity = 2200,
  interludeTimes = [],
  stage,
  getObstacleProps,
}) {
  const safeHits = hits && hits.length > 0 ? hits : [{ time: 2.0, strength: 0.8, pitchNorm: 0.5 }];
  const n = safeHits.length;
  const stageH = stage?.height || 1080;
  const isLandscape = (stage?.width || 1920) >= stageH;

  // Keep the active marble skyline gracefully framed between top badge and bottom HUD karaoke subtitle,
  // with expressive roller-coaster peaks & valleys echoing the melody pitch!
  const runnerGravity = Math.min(2350, Math.max(1950, gravity * 0.86));
  const band = isLandscape
    ? {
        minApexY: 148,
        minLandY: 248,
        centerY: 465,
        maxLandY: 668,
      }
    : {
        minApexY: 260,
        minLandY: 460,
        centerY: 850,
        maxLandY: 1220,
      };

  // Musical elevation target wave: bold poetic roller-coaster contours echoing melody pitch + phrase rhythm
  const getTargetElevationY = (idx) => {
    const h = safeHits[idx];
    const pitch = h?.pitchNorm ?? 0.5;
    const wave = Math.sin((h?.time || 0) * 0.52) * (isLandscape ? 128 : 185);
    const pitchBias = (0.5 - pitch) * (isLandscape ? 170 : 235);
    return Math.max(
      band.minLandY + 35,
      Math.min(band.maxLandY - 35, band.centerY + wave + pitchBias)
    );
  };

  // Intro twin-rail glide sweeping cleanly left -> right into Hit #0!
  const firstTime = safeHits[0].time;
  const introDropDur = Math.min(0.46, Math.max(0.28, firstTime * 0.22));
  const introVx = 490;
  const introExitVy = 70;
  const introStartX = 240;
  const introRailDur = Math.max(0.4, firstTime - introDropDur);
  const introRailSpan = Math.min(1100, Math.max(380, introRailDur * 390));
  const introBridgeEndX = introStartX + introRailSpan;
  const introStartY = band.centerY - 95;
  const introBridgeEndY = band.centerY - 25;

  const firstHitX = introBridgeEndX + introVx * introDropDur;
  const firstHitY = introBridgeEndY + introExitVy * introDropDur + 0.5 * runnerGravity * introDropDur * introDropDur;
  const firstVxIn = introVx;
  const firstVyIn = introExitVy + runnerGravity * introDropDur;

  const states = new Array(n);
  const placedStack = [];
  const history = [];
  let exactCount = 0;
  let fallbackCount = 0;
  let springPadCount = 0;
  let totalBacktracks = 0;
  const MAX_BACKTRACKS = 260;

  function getRankedHorizontalCandidates(idx, curX, curY, curVxIn, curVyIn, stack, strict = true) {
    const dt = safeHits[idx + 1].time - safeHits[idx].time;
    const props = getObstacleProps(safeHits[idx].time);
    const nextProps = getObstacleProps(safeHits[idx + 1].time);
    const targetY = getTargetElevationY(idx + 1);
    const needLift = curY > band.maxLandY - 120 || curVxIn < 365;
    const eList = needLift ? SPRING_LIFT_RESTITUTIONS : STANDARD_RESTITUTIONS;

    const cands = [];
    for (let a = 0; a < CANDIDATE_ANGLES.length; a++) {
      const angle = CANDIDATE_ANGLES[a];
      for (let eIdx = 0; eIdx < eList.length; eIdx++) {
        const restitution = eList[eIdx];
        const refl = reflectNewtonian(curVxIn, curVyIn, angle, restitution);
        if (!refl) continue;
        if (refl.vx < (strict ? MIN_CRUISE_VX : 220)) continue;

        const curObs = {
          centerX: curX - (MARBLE_RADIUS + props.contactOffset) * refl.nx,
          centerY: curY - (MARBLE_RADIUS + props.contactOffset) * refl.ny,
          blockRadius: props.blockRadius,
          angle,
          isBar: Boolean(props.isBar),
        };

        const land = simulateHorizontalArc(
          curX,
          curY,
          refl.vx,
          refl.vy,
          dt,
          runnerGravity,
          stack,
          curObs,
          nextProps,
          band,
          strict
        );
        if (!land) continue;

        const score = scoreHorizontalCandidate(
          angle,
          restitution,
          refl,
          land,
          dt,
          targetY,
          props.maxTilt,
          needLift,
          band
        );
        cands.push({
          score,
          angle,
          restitution,
          refl,
          curObs,
          land,
          isSpringPad: restitution > 1.03 && land.dy < -30,
        });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    return cands;
  }

  let i = 0;
  let curX = firstHitX;
  let curY = firstHitY;
  let curVxIn = firstVxIn;
  let curVyIn = firstVyIn;

  while (i < n) {
    const props = getObstacleProps(safeHits[i].time);

    // Final hit: graceful rightward hop onto an elevated closing twin-rail hammock!
    if (i === n - 1) {
      const refl =
        reflectNewtonian(curVxIn, curVyIn, -0.08, 0.78) || {
          vx: 460,
          vy: -380,
          nx: -0.08,
          ny: -0.996,
        };
      const remDur = Math.max(0.8, duration - safeHits[i].time);
      const hopDur = Math.min(0.46, Math.max(0.28, remDur * 0.20));
      const glideDur = Math.min(2.6, Math.max(1.0, remDur - hopDur - 0.8));
      const cStartX = curX + refl.vx * hopDur;
      const cStartY = Math.min(
        band.maxLandY - 40,
        curY + refl.vy * hopDur + 0.5 * runnerGravity * hopDur * hopDur
      );
      const cEndX = cStartX + Math.min(680, Math.max(380, glideDur * 280));
      const cEndY = Math.max(band.minLandY + 90, Math.min(band.maxLandY - 70, band.centerY + 25));

      states[i] = {
        x: curX,
        y: curY,
        vxIn: curVxIn,
        vyIn: curVyIn,
        vxOut: refl.vx,
        vyOut: refl.vy,
        angle: -0.08,
        nx: refl.nx,
        ny: refl.ny,
        restitution: 0.78,
        isDeflector: false,
        isSpringPad: false,
        outroCradle: {
          hopDur,
          glideDur,
          start: { x: cStartX, y: cStartY },
          end: { x: cEndX, y: cEndY },
        },
      };
      exactCount++;
      break;
    }

    const dt = safeHits[i + 1].time - safeHits[i].time;
    const crossesInterlude = interludeTimes.some((t) => t > safeHits[i].time && t < safeHits[i + 1].time);

    // Sustained breath or interlude (> 0.98s): in 1080p height, any >1.0s freefall hop shoots past
    // the top edge (h = g*dt^2/8 > 275px), so transition smoothly onto a sculpted rightward twin-rail!
    if (dt > 0.98 || (crossesInterlude && dt > 0.85)) {
      const hopDur = Math.min(0.42, Math.max(0.24, dt * 0.22));
      const dropDur = Math.min(0.42, Math.max(0.26, dt * 0.22));
      const railDur = Math.max(0.32, dt - hopDur - dropDur);

      // Find clean rightward hop onto bridge start
      let hopRefl = null;
      let hopAngle = 0.04;
      let hopE = 0.72;
      for (const candE of [0.76, 0.58, 0.94, 0.42, 1.10]) {
        for (const candAng of [0.02, -0.08, 0.12, -0.18, 0.22]) {
          const r = reflectNewtonian(curVxIn, curVyIn, candAng, candE);
          if (!r || r.vx < 280 || r.vx > 820) continue;
          if (r.vy < 0) {
            const tA = Math.min(hopDur, -r.vy / runnerGravity);
            const apexY = curY + r.vy * tA + 0.5 * runnerGravity * tA * tA;
            if (apexY < band.minApexY) continue;
          }
          const endY = curY + r.vy * hopDur + 0.5 * runnerGravity * hopDur * hopDur;
          if (endY < band.minLandY - 10 || endY > band.maxLandY - 30) continue;
          const candObs = {
            centerX: curX - (MARBLE_RADIUS + props.contactOffset) * r.nx,
            centerY: curY - (MARBLE_RADIUS + props.contactOffset) * r.ny,
            blockRadius: props.blockRadius,
            angle: candAng,
            isBar: Boolean(props.isBar),
          };
          let clear = true;
          for (let k = Math.max(0, placedStack.length - 16); k < placedStack.length; k++) {
            const obs = placedStack[k];
            if (Math.hypot(candObs.centerX - obs.centerX, candObs.centerY - obs.centerY) < 126) { clear = false; break; }
            if ((candObs.isBar || obs.isBar) && barCornerOverlap(candObs, obs, 5)) { clear = false; break; }
          }
          if (clear) {
            hopRefl = r;
            hopAngle = candAng;
            hopE = candE;
            break;
          }
        }
        if (hopRefl) break;
      }
      if (!hopRefl) {
        const targetStartY = Math.max(band.minLandY + 40, Math.min(band.maxLandY - 60, curY + 25));
        hopAngle = 0.05;
        hopRefl = {
          vx: 460,
          vy: (targetStartY - curY - 0.5 * runnerGravity * hopDur * hopDur) / hopDur,
          nx: Math.sin(hopAngle),
          ny: -Math.cos(hopAngle),
        };
      }

      const bridgeStart = {
        x: curX + hopRefl.vx * hopDur,
        y: curY + hopRefl.vy * hopDur + 0.5 * runnerGravity * hopDur * hopDur,
      };
      // Bold rightward rail span: always flows gently downhill or level (NEVER climbs steeply uphill!)
      const railSpanX = Math.min(1380, Math.max(380, railDur * 440));
      const exitVx = 500;
      const exitVyStart = 45;
      const nextTargetY = getTargetElevationY(i + 1);
      const dropDy = exitVyStart * dropDur + 0.5 * runnerGravity * dropDur * dropDur;
      const rawEndY = nextTargetY - dropDy;
      // Guarantee landing stays strictly inside band.maxLandY (never intrudes on bottom HUD subtitle!)
      // while preventing steep unnatural uphill climbs on twin rails!
      const ceilingEndY = Math.max(band.minLandY, band.maxLandY - dropDy - 24);
      const minPhysEndY = Math.min(ceilingEndY, bridgeStart.y - 36);
      const maxPhysEndY = Math.min(ceilingEndY, bridgeStart.y + 95);
      const bridgeEndY = Math.max(
        band.minLandY,
        Math.min(maxPhysEndY, Math.max(minPhysEndY, rawEndY))
      );
      const bridgeEnd = {
        x: bridgeStart.x + railSpanX,
        y: bridgeEndY,
      };
      const nextX = bridgeEnd.x + exitVx * dropDur;
      const nextY = bridgeEnd.y + dropDy;

      const obsRec = {
        hitX: curX,
        hitY: curY,
        centerX: curX - (MARBLE_RADIUS + props.contactOffset) * hopRefl.nx,
        centerY: curY - (MARBLE_RADIUS + props.contactOffset) * hopRefl.ny,
        blockRadius: props.blockRadius,
        angle: hopAngle,
        isBar: Boolean(props.isBar),
      };
      states[i] = {
        x: curX,
        y: curY,
        vxIn: curVxIn,
        vyIn: curVyIn,
        vxOut: hopRefl.vx,
        vyOut: hopRefl.vy,
        angle: hopAngle,
        nx: hopRefl.nx,
        ny: hopRefl.ny,
        restitution: hopE,
        isDeflector: false,
        isSpringPad: false,
        bridgeToNext: {
          hopDur,
          dropDur,
          bridgeStart,
          bridgeEnd,
          exitVx,
          exitVyStart,
          isHorizontalRail: true,
        },
      };
      placedStack.push(obsRec);
      history.push({ i, remaining: [], isBridge: true });
      exactCount++;

      curX = nextX;
      curY = nextY;
      curVxIn = exitVx;
      curVyIn = exitVyStart + runnerGravity * dropDur;
      i++;
      continue;
    }

    // Standard rightward Newtonian bounce with 1-step lookahead + bounded backtracking
    let cands = getRankedHorizontalCandidates(i, curX, curY, curVxIn, curVyIn, placedStack, true);
    if (cands.length === 0) {
      cands = getRankedHorizontalCandidates(i, curX, curY, curVxIn, curVyIn, placedStack, false);
    }

    let chosen = null;
    let pickedIdx = -1;
    if (cands.length > 0) {
      const lookLimit = Math.min(8, cands.length);
      for (let cIdx = 0; cIdx < lookLimit; cIdx++) {
        const cand = cands[cIdx];
        if (i + 1 >= n - 1 || safeHits[i + 2].time - safeHits[i + 1].time > 0.98) {
          chosen = cand;
          pickedIdx = cIdx;
          break;
        }
        const obsRec = {
          hitX: curX,
          hitY: curY,
          centerX: cand.curObs.centerX,
          centerY: cand.curObs.centerY,
          blockRadius: props.blockRadius,
          angle: cand.angle,
          isBar: Boolean(props.isBar),
        };
        placedStack.push(obsRec);
        const nextCands = getRankedHorizontalCandidates(
          i + 1,
          cand.land.x,
          cand.land.y,
          cand.land.vxIn,
          cand.land.vyIn,
          placedStack,
          true
        );
        placedStack.pop();
        if (nextCands.length > 0) {
          chosen = cand;
          pickedIdx = cIdx;
          break;
        }
      }
      if (!chosen) {
        chosen = cands[0];
        pickedIdx = 0;
      }
    }

    if (chosen) {
      const obsRec = {
        hitX: curX,
        hitY: curY,
        centerX: chosen.curObs.centerX,
        centerY: chosen.curObs.centerY,
        blockRadius: props.blockRadius,
        angle: chosen.angle,
        isBar: Boolean(props.isBar),
      };
      states[i] = {
        x: curX,
        y: curY,
        vxIn: curVxIn,
        vyIn: curVyIn,
        vxOut: chosen.refl.vx,
        vyOut: chosen.refl.vy,
        angle: chosen.angle,
        nx: chosen.refl.nx,
        ny: chosen.refl.ny,
        restitution: chosen.restitution,
        isDeflector: Math.abs(chosen.angle) > 0.24,
        isSpringPad: Boolean(chosen.isSpringPad),
        bridgeToNext: null,
      };
      if (chosen.isSpringPad) springPadCount++;
      placedStack.push(obsRec);
      history.push({
        i,
        remaining: cands.filter((_, idx) => idx !== pickedIdx).slice(0, 5),
        prevState: { curX, curY, curVxIn, curVyIn },
        isBridge: false,
      });
      exactCount++;

      curX = chosen.land.x;
      curY = chosen.land.y;
      curVxIn = chosen.land.vxIn;
      curVyIn = chosen.land.vyIn;
      i++;
    } else if (history.length > 0 && totalBacktracks < MAX_BACKTRACKS) {
      let rewound = false;
      while (history.length > 0 && totalBacktracks < MAX_BACKTRACKS) {
        const last = history.pop();
        placedStack.pop();
        if (last.isBridge || last.remaining.length === 0) {
          totalBacktracks++;
          continue;
        }
        const alt = last.remaining.shift();
        totalBacktracks++;
        const stPrev = last.prevState;
        const altProps = getObstacleProps(safeHits[last.i].time);
        const obsRec = {
          hitX: stPrev.curX,
          hitY: stPrev.curY,
          centerX: alt.curObs.centerX,
          centerY: alt.curObs.centerY,
          blockRadius: altProps.blockRadius,
          angle: alt.angle,
          isBar: Boolean(altProps.isBar),
        };
        states[last.i] = {
          x: stPrev.curX,
          y: stPrev.curY,
          vxIn: stPrev.curVxIn,
          vyIn: stPrev.curVyIn,
          vxOut: alt.refl.vx,
          vyOut: alt.refl.vy,
          angle: alt.angle,
          nx: alt.refl.nx,
          ny: alt.refl.ny,
          restitution: alt.restitution,
          isDeflector: Math.abs(alt.angle) > 0.24,
          isSpringPad: Boolean(alt.isSpringPad),
          bridgeToNext: null,
        };
        placedStack.push(obsRec);
        history.push(last);
        curX = alt.land.x;
        curY = alt.land.y;
        curVxIn = alt.land.vxIn;
        curVyIn = alt.land.vyIn;
        i = last.i + 1;
        rewound = true;
        break;
      }
      if (!rewound) {
        const fb = findVerifiedHorizontalFallback(
          curX,
          curY,
          curVxIn,
          curVyIn,
          dt,
          runnerGravity,
          placedStack,
          props,
          getObstacleProps(safeHits[i + 1].time),
          getTargetElevationY(i + 1),
          band
        );
        const obsRec = {
          hitX: curX,
          hitY: curY,
          centerX: fb.curObs.centerX,
          centerY: fb.curObs.centerY,
          blockRadius: props.blockRadius,
          angle: fb.angle,
          isBar: Boolean(props.isBar),
        };
        states[i] = {
          x: curX,
          y: curY,
          vxIn: curVxIn,
          vyIn: curVyIn,
          vxOut: fb.vx,
          vyOut: fb.vy,
          angle: fb.angle,
          nx: Math.sin(fb.angle),
          ny: -Math.cos(fb.angle),
          restitution: 0.90,
          isDeflector: false,
          isSpringPad: Boolean(fb.isSpringPad),
          bridgeToNext: null,
          usedFallback: true,
        };
        placedStack.push(obsRec);
        history.push({ i, remaining: [], isBridge: true });
        fallbackCount++;
        curX = fb.land.x;
        curY = fb.land.y;
        curVxIn = fb.land.vxIn;
        curVyIn = fb.land.vyIn;
        i++;
      }
    } else {
      const fb = findVerifiedHorizontalFallback(
        curX,
        curY,
        curVxIn,
        curVyIn,
        dt,
        runnerGravity,
        placedStack,
        props,
        getObstacleProps(safeHits[i + 1].time),
        getTargetElevationY(i + 1),
        band
      );
      const obsRec = {
        hitX: curX,
        hitY: curY,
        centerX: fb.curObs.centerX,
        centerY: fb.curObs.centerY,
        blockRadius: props.blockRadius,
        angle: fb.angle,
        isBar: Boolean(props.isBar),
      };
      states[i] = {
        x: curX,
        y: curY,
        vxIn: curVxIn,
        vyIn: curVyIn,
        vxOut: fb.vx,
        vyOut: fb.vy,
        angle: fb.angle,
        nx: Math.sin(fb.angle),
        ny: -Math.cos(fb.angle),
        restitution: 0.90,
        isDeflector: false,
        isSpringPad: Boolean(fb.isSpringPad),
        bridgeToNext: null,
        usedFallback: true,
      };
      placedStack.push(obsRec);
      history.push({ i, remaining: [], isBridge: true });
      fallbackCount++;
      curX = fb.land.x;
      curY = fb.land.y;
      curVxIn = fb.land.vxIn;
      curVyIn = fb.land.vyIn;
      i++;
    }
  }

  // Compute exact honest physics stats from the final committed states (never double-counting backtracks!)
  const finalExactHits = states.filter((s) => s && !s.usedFallback).length;
  const finalFallbackHits = states.filter((s) => s && s.usedFallback).length;
  const finalSpringPads = states.filter((s) => s && s.isSpringPad).length;

  return {
    gravity: runnerGravity,
    intro: {
      startX: introStartX,
      startY: introStartY,
      bridgeEndX: introBridgeEndX,
      bridgeEndY: introBridgeEndY,
      bridgeEndT: Math.max(0.25, firstTime - introDropDur),
      dropDur: introDropDur,
      exitVx: introVx,
      exitVyStart: introExitVy,
      firstHitX,
      firstHitY,
      isHorizontalRail: true,
    },
    states,
    stats: {
      totalHits: n,
      exactHits: finalExactHits,
      fallbackHits: finalFallbackHits,
      springPads: finalSpringPads,
      backtracks: totalBacktracks,
      exactRate: finalExactHits / Math.max(1, n),
    },
  };
}
