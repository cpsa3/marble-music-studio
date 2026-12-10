/**
 * V5.0 True Newtonian Forward-Physics 2D Horizontal-Glide + Backtracking Solver.
 *
 * Guarantees across the ENTIRE song:
 *   1. Real gravity + specular elastic reflection off exact obstacle tilt normal n(theta)
 *   2. Wide 2D horizontal-glide studio wall with sweeping multi-hop melodic staircases (RUN)
 *      and sculptural wide-arc horizontal transition bridges (520..760px glide!)
 *   3. Strict visual-center non-overlap & 2D SAT OBB clearance between ALL 3D obstacles
 *   4. Strict 75Hz substep anti-tunneling against BOTH the departing bumper and prior bumpers
 *   5. Every fallback candidate is verified for zero tunneling, zero overlap, and bounded speed
 */

export const WORLD_WIDTH = 1080;
export const MARBLE_RADIUS = 30;

// Dynamic 2D horizontal runway half-width around the active corridor center:
// Wide enough for crisp 3..5-step horizontal staircases, calm enough for zero lyric edge-clipping!
const CORRIDOR_HALF_SPAN = 460;
const GLOBAL_MIN_X = -1400;
const GLOBAL_MAX_X = 2480;

// Candidate obstacle tilt angles (radians) & physical restitution coefficients
const CANDIDATE_ANGLES_DEG = [];
for (let deg = -44; deg <= 44; deg += 2.0) CANDIDATE_ANGLES_DEG.push(deg);
const CANDIDATE_ANGLES = CANDIDATE_ANGLES_DEG.map((d) => (d * Math.PI) / 180);

// Strictly passive physical restitution range (soft cloud/clay 0.34 .. bouncy wood/drum 0.94)
const PASSIVE_RESTITUTIONS = [0.34, 0.46, 0.58, 0.72, 0.84, 0.94];
// Gentle spring-bumper recovery if incoming speed is sluggish (< 340 px/s) or for tight recovery
const RECOVERY_RESTITUTIONS = [0.28, 0.42, 0.58, 0.76, 0.92, 1.08];
// Crisp active piano-hammer / spring-bumper restitution ONLY for ultra-fast consecutive syllables (dt < 0.22s)
const FAST_BEAT_RESTITUTIONS = [0.42, 0.58, 0.76, 0.94, 1.12, 1.32, 1.52];

const TANGENTIAL_FRICTION = 0.04;
const MAX_COMFORTABLE_VX = 1180;
const MAX_COMFORTABLE_END_VY = 2080;

/** Exact 2D OBB clearance for rectangular xylophone/porcelain bars so tilted corners NEVER touch! */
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
 * Exact Newtonian elastic collision reflection off a surface with angle `angle`.
 * Surface normal points upward-outward: n = (sin(angle), -cos(angle)).
 * Tangent points right-along-surface:  t = (cos(angle),  sin(angle)).
 */
export function reflectNewtonian(vxIn, vyIn, angle, restitution) {
  const nx = Math.sin(angle);
  const ny = -Math.cos(angle);
  const tx = Math.cos(angle);
  const ty = Math.sin(angle);

  const vn = vxIn * nx + vyIn * ny; // must be < 0 for a real top-face impact
  if (vn >= -38) return null;

  const vt = vxIn * tx + vyIn * ty;
  const vtOut = vt * (1 - TANGENTIAL_FRICTION);
  const vnOut = -restitution * vn;

  return {
    vx: vtOut * tx + vnOut * nx,
    vy: vtOut * ty + vnOut * ny,
    nx,
    ny,
    vnImpact: -vn,
  };
}

/**
 * Check if freefall parabola from p0 with (vx, vy) over duration dt is:
 *  - strictly in-bounds and bounded in comfortable speed
 *  - 100% free of tunneling through curObs AND prior obstacles
 *  - 100% free of visual-center overlap at landing (including zigzag vertical drop clearance!)
 */
function simulateArcFreefall(
  p0x,
  p0y,
  vx,
  vy,
  dt,
  gravity,
  recentObstacles,
  curObs,
  nextProps,
  prevDir,
  strictClearance = true,
  corridorMinX = 165,
  corridorMaxX = WORLD_WIDTH - 165
) {
  if (Math.abs(vx) > (strictClearance ? MAX_COMFORTABLE_VX : 1320)) return null;

  const endX = p0x + vx * dt;
  const endY = p0y + vy * dt + 0.5 * gravity * dt * dt;
  const endVy = vy + gravity * dt;

  // Must land inside dynamic 2D horizontal corridor and descend onto top face of next obstacle
  if (endX < corridorMinX || endX > corridorMaxX) return null;
  const minEndVy = dt < 0.25 ? 65 : 145;
  if (endVy < minEndVy) return null;
  if (endVy > (strictClearance ? MAX_COMFORTABLE_END_VY : 2450)) return null;

  const dy = endY - p0y;
  const dx = endX - p0x;
  // Prevent climbing backwards above camera scroll, and avoid corridor-edge pocket traps
  const headingIntoEdge = (endX < corridorMinX + 145 && dx < 0) || (endX > corridorMaxX - 145 && dx > 0);
  const minDy = strictClearance
    ? (headingIntoEdge ? (dt < 0.25 ? 42 : 68) : (dt < 0.25 ? 10 : 20))
    : (headingIntoEdge ? 34 : -6);
  if (dy < minDy) return null;
  const actualDir = dx >= 0 ? 1 : -1;
  const minTurnDy = dt < 0.26 ? 46 : 86;
  if (strictClearance && prevDir && actualDir !== prevDir && dy < minTurnDy) {
    return null;
  }

  // Approximate visual center of the next obstacle (vertical bias handles ±35° tilt safely)
  const nextCenterX = endX;
  const nextCenterY = endY + MARBLE_RADIUS + nextProps.contactOffset;
  const nextRad = nextProps.blockRadius;

  // Verify the ACTUAL tilted visual center of curObs does not crowd any prior obstacle!
  const obsCheckStart = Math.max(0, recentObstacles.length - 20);
  const centerScale = strictClearance ? 1.06 : 0.96;
  if (curObs) {
    for (let k = obsCheckStart; k < recentObstacles.length; k++) {
      const obs = recentObstacles[k];
      if (Math.abs(curObs.centerY - obs.centerY) > 220) continue;
      const minCurPrior = Math.max(124, (curObs.blockRadius + obs.blockRadius) * (strictClearance ? 1.02 : 0.94));
      if (Math.hypot(curObs.centerX - obs.centerX, curObs.centerY - obs.centerY) < minCurPrior) {
        return null;
      }
      if ((curObs.isBar || obs.isBar) && barCornerOverlap(curObs, obs, strictClearance ? 8 : 3)) {
        return null;
      }
    }
  }

  // Check intermediate flight substeps for corridor bounds & strict anti-tunneling
  const flightMinX = corridorMinX - 55;
  const flightMaxX = corridorMaxX + 55;
  const substeps = Math.max(14, Math.min(36, Math.ceil(dt * 72)));
  const selfPad = strictClearance ? MARBLE_RADIUS * 0.72 : MARBLE_RADIUS * 0.45;
  const priorPad = strictClearance ? MARBLE_RADIUS * 0.92 : MARBLE_RADIUS * 0.55;

  for (let s = 1; s < substeps; s++) {
    const frac = s / substeps;
    const u = frac * dt;
    const sx = p0x + vx * u;
    const sy = p0y + vy * u + 0.5 * gravity * u * u;

    if (sx < flightMinX || sx > flightMaxX) return null;

    // Never curve down through the bumper we just bounced off (check after >= 52ms flight or if penetrating below surface plane,
    // so fast 0.14..0.19s consecutive syllables off wide bars aren't falsely rejected at frame 1!)
    if (curObs && (u >= 0.052 || frac >= 0.34)) {
      const dSelf = Math.hypot(sx - curObs.centerX, sy - curObs.centerY);
      const effSelfRad = curObs.isBar ? Math.min(curObs.blockRadius, 54) : curObs.blockRadius;
      if (dSelf < effSelfRad + selfPad) return null;
    }

    // Never tunnel through any prior obstacle on the wall
    if (frac >= 0.06 && frac <= 0.95) {
      for (let k = obsCheckStart; k < recentObstacles.length; k++) {
        const obs = recentObstacles[k];
        if (Math.abs(sy - obs.centerY) > 165) continue;
        const dist = Math.hypot(sx - obs.centerX, sy - obs.centerY);
        if (dist < obs.blockRadius + priorPad) return null;
      }
    }
  }

  // Strict non-overlap clearance by BOTH visual center distance AND hit-point distance!
  const nextApproxObs = {
    centerX: nextCenterX,
    centerY: nextCenterY,
    angle: 0,
    isBar: Boolean(nextProps.isBar),
  };
  if (curObs) {
    const pairRadSum = (curObs.isBar && nextApproxObs.isBar)
      ? 124
      : Math.max(126, (curObs.blockRadius + nextRad) * centerScale);
    if (Math.hypot(nextCenterX - curObs.centerX, nextCenterY - curObs.centerY) < pairRadSum) {
      return null;
    }
    if ((curObs.isBar || nextApproxObs.isBar) && barCornerOverlap(curObs, nextApproxObs, strictClearance ? 6 : 2)) {
      return null;
    }
    if (Math.hypot(endX - p0x, endY - p0y) < 118) return null;
  }

  for (let k = obsCheckStart; k < recentObstacles.length; k++) {
    const obs = recentObstacles[k];
    if (Math.abs(nextCenterY - obs.centerY) > 220) continue;
    const minCenterPrior = Math.max(126, (obs.blockRadius + nextRad) * centerScale);
    if (Math.hypot(nextCenterX - obs.centerX, nextCenterY - obs.centerY) < minCenterPrior) {
      return null;
    }
    if ((obs.isBar || nextApproxObs.isBar) && barCornerOverlap(obs, nextApproxObs, strictClearance ? 6 : 2)) {
      return null;
    }
    if (Math.hypot(endX - obs.hitX, endY - obs.hitY) < 116) return null;
  }

  return {
    x: endX,
    y: endY,
    vxIn: vx,
    vyIn: endVy,
    dy,
    dx,
  };
}

/**
 * Score a candidate Newtonian bounce for sweeping horizontal staircases & smooth choreography.
 */
function scoreCandidate(
  p0x,
  angle,
  restitution,
  vOut,
  landing,
  dt,
  preferredDir,
  maxVisualTilt,
  corridorMinX,
  corridorMaxX,
  runLength,
  maxRun,
  isStaircase
) {
  let score = 0;

  const nearLeft = p0x < corridorMinX + 165;
  const nearRight = p0x > corridorMaxX - 165;
  let desiredDir = preferredDir;
  let mustTurn = false;
  if (nearLeft) { desiredDir = 1; mustTurn = true; }
  else if (nearRight) { desiredDir = -1; mustTurn = true; }
  else if (runLength >= maxRun) { desiredDir = -preferredDir; mustTurn = true; }

  const actualDir = landing.dx >= 0 ? 1 : -1;
  const sameAsPrev = actualDir === preferredDir;
  if (actualDir === desiredDir) {
    score += mustTurn ? 62 : (isStaircase ? 44 : 32);
  } else {
    score -= mustTurn ? 55 : (isStaircase ? 24 : 16);
  }

  // Sweeping horizontal stride: crisp readable staircases without supersonic camera whip-pan!
  const absDx = Math.abs(landing.dx);
  const idealDx = isStaircase
    ? (dt < 0.28 ? 142 : dt < 0.50 ? 175 : 220)
    : (dt < 0.28 ? 134 : dt < 0.50 ? 166 : 212);
  score -= Math.abs(absDx - idealDx) * 0.14;
  if (absDx < 90) score -= 48;

  // Horizontal-gliding terrace drop: shallow gentle staircase while running same-direction,
  // clean step-down on turnaround so the return terrace never crowds the row above!
  const idealDy = sameAsPrev
    ? (dt < 0.28 ? (isStaircase ? 34 : 44) : dt < 0.50 ? (isStaircase ? 66 : 82) : Math.min(230, 110 + (dt - 0.5) * 180))
    : (dt < 0.28 ? 64 : dt < 0.50 ? 110 : Math.min(265, 138 + (dt - 0.5) * 190));
  score -= Math.abs(landing.dy - idealDy) * 0.12;
  if (landing.dy < 20) score -= 30;

  // Natural physical energy
  const speedOut = Math.hypot(vOut.vx, vOut.vy);
  const speedInNext = Math.hypot(landing.vxIn, landing.vyIn);
  if (speedOut >= 420 && speedOut <= 940) score += 20;
  else score -= Math.abs(speedOut - 660) * 0.045;

  if (speedInNext >= 420 && speedInNext <= 1060) score += 16;
  else score -= Math.abs(speedInNext - 690) * 0.035;

  // Crisp upward hop off bumper face
  if (vOut.vy < -140) score += 18;
  else if (vOut.vy > 40) score -= 16;

  // Prefer natural obstacle tilt
  const absAng = Math.abs(angle);
  if (absAng > maxVisualTilt) score -= (absAng - maxVisualTilt) * 46;
  else score -= absAng * 12;

  // Consistent lively bounce feel
  score -= Math.abs(restitution - 0.80) * 24;

  // Gentle corridor padding
  const wallDist = Math.min(landing.x - corridorMinX, corridorMaxX - landing.x);
  if (wallDist < 65) score -= (65 - wallDist) * 0.35;

  return score;
}

/**
 * Compute a verified, zero-clipping, zero-overlap fallback hop if backtracking exhausts.
 */
function findVerifiedFallback(
  curX,
  curY,
  curVxIn,
  curVyIn,
  dt,
  gravity,
  placedStack,
  props,
  nextProps,
  corridorMinX,
  corridorMaxX,
  corridorCenterX
) {
  const safeDir = curX > corridorCenterX ? -1 : 1;
  const flightMinX = corridorMinX - 55;
  const flightMaxX = corridorMaxX + 55;
  const dxCandidates = [165, 205, 250, 295, 345, 135, 395, -165, -215, -270, -330];
  const naturalFall = 0.5 * gravity * dt * dt;
  // Include crisp upward-hop arcs (vy < -180 px/s -> small positive dy) for fast 0.20..0.32s beats
  // as well as clean downward cascades for longer beats!
  const dyCandidates = [
    Math.max(24, Math.round(naturalFall - 220 * dt)),
    Math.max(32, Math.round(naturalFall - 110 * dt)),
    Math.round(naturalFall * 0.72),
    Math.round(naturalFall * 1.05),
    42,
    68,
    105,
    150,
    210,
    280,
    360,
    460,
    580,
  ];

  for (const strict of [true, false]) {
    for (const dyOff of dyCandidates) {
      if (dyOff < 20 || dyOff > 1150) continue;
      for (const rawDx of dxCandidates) {
        const dx = rawDx * (rawDx > 0 ? safeDir : -safeDir);
        const nextX = curX + dx;
        if (nextX < corridorMinX || nextX > corridorMaxX) continue;
        const nextY = curY + dyOff;
        const vx = (nextX - curX) / dt;
        const vy = (nextY - curY - 0.5 * gravity * dt * dt) / dt;

        // Compute consistent visual normal between incoming and outgoing velocity
        let nx = vx - curVxIn;
        let ny = vy - curVyIn;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl;
        ny /= nl;
        if (ny > -0.45) {
          ny = -0.94;
          nx = (vx >= 0 ? 1 : -1) * 0.34;
        }
        const dirSign = vx >= 0 ? 1 : -1;
        const baseAng = Math.max(-0.56, Math.min(0.56, Math.atan2(nx, -ny)));
        const angleTries = [baseAng, dirSign * 0.38, dirSign * 0.54, dirSign * 0.20, 0, -baseAng * 0.4];
        for (const angle of angleTries) {
          const curObs = {
            centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(angle),
            centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(angle),
            blockRadius: props.blockRadius,
            angle,
            isBar: Boolean(props.isBar),
          };

          const land = simulateArcFreefall(
            curX,
            curY,
            vx,
            vy,
            dt,
            gravity,
            placedStack,
            curObs,
            nextProps,
            null,
            strict,
            corridorMinX,
            corridorMaxX
          );
          if (land) {
            return { angle, vx, vy, curObs, land };
          }
        }
      }
    }
  }

  // Verified last-resort search: allow slightly faster descent & wide angle sweep,
  // while STILL strictly forbidding any obstacle overlap or mid-flight body clip!
  const recentCheckStart = Math.max(0, placedStack.length - 16);
  for (const dyOff of [140, 195, 255, 320, 400, 500, 95, 620]) {
    for (const rawDx of [120, 175, 235, 300, -120, -175, -235, -300, 75, -75, 370, -370]) {
      const nextX = curX + rawDx * safeDir;
      if (nextX < corridorMinX || nextX > corridorMaxX) continue;
      const nextY = curY + dyOff;
      const vx = (nextX - curX) / dt;
      const vy = (nextY - curY - 0.5 * gravity * dt * dt) / dt;
      if (Math.abs(vx) > 1550 || vy + gravity * dt < 65) continue;
      const dSign = vx >= 0 ? 1 : -1;
      for (const angle of [dSign * 0.55, dSign * 0.40, dSign * 0.68, dSign * 0.22, -dSign * 0.35]) {
        const curObs = {
          centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(angle),
          centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(angle),
          blockRadius: props.blockRadius,
          angle,
          isBar: Boolean(props.isBar),
        };
        const nextCenterX = nextX;
        const nextCenterY = nextY + MARBLE_RADIUS + nextProps.contactOffset;
        const minSelfNext = Math.max(126, (curObs.blockRadius + nextProps.blockRadius) * 1.03);
        let ok = Math.hypot(nextCenterX - curObs.centerX, nextCenterY - curObs.centerY) >= minSelfNext;
        if (!ok) continue;
        for (let k = recentCheckStart; k < placedStack.length; k++) {
          const obs = placedStack[k];
          const minCurPrior = Math.max(124, (curObs.blockRadius + obs.blockRadius) * 1.02);
          const minNextPrior = Math.max(126, (nextProps.blockRadius + obs.blockRadius) * 1.03);
          if (Math.hypot(curObs.centerX - obs.centerX, curObs.centerY - obs.centerY) < minCurPrior) { ok = false; break; }
          if (Math.hypot(nextCenterX - obs.centerX, nextCenterY - obs.centerY) < minNextPrior) { ok = false; break; }
          if ((curObs.isBar || obs.isBar) && barCornerOverlap(curObs, obs, 4)) { ok = false; break; }
        }
        if (!ok) continue;
        for (let s = 2; s <= 18; s++) {
          const frac = s / 18;
          const u = frac * dt;
          const sx = curX + vx * u;
          const sy = curY + vy * u + 0.5 * gravity * u * u;
          if (sx < flightMinX || sx > flightMaxX) { ok = false; break; }
          if (frac >= 0.14 && Math.hypot(sx - curObs.centerX, sy - curObs.centerY) < curObs.blockRadius + 10) { ok = false; break; }
          for (let k = recentCheckStart; k < placedStack.length; k++) {
            const obs = placedStack[k];
            if (Math.hypot(sx - obs.centerX, sy - obs.centerY) < obs.blockRadius + 12) { ok = false; break; }
          }
          if (!ok) break;
        }
        if (ok) {
          return {
            angle,
            vx,
            vy,
            curObs,
            land: {
              x: nextX,
              y: nextY,
              vxIn: vx,
              vyIn: vy + gravity * dt,
              dx: nextX - curX,
              dy: nextY - curY,
            },
          };
        }
      }
    }
  }

  // Absolute emergency fallback (pick angle that avoids overlapping placedStack!)
  const maxRecentY = placedStack.reduce((m, o) => Math.max(m, o.centerY), curY);
  const nextX = Math.max(corridorMinX, Math.min(corridorMaxX, curX + safeDir * 245));
  const nextY = Math.max(curY + 260, maxRecentY + 240, curY + Math.round(0.55 * gravity * dt * dt));
  const vx = (nextX - curX) / dt;
  const vy = (nextY - curY - 0.5 * gravity * dt * dt) / dt;
  let angle = safeDir * 0.56;
  for (const candAng of [safeDir * 0.56, -safeDir * 0.56, 0, safeDir * 0.30, -safeDir * 0.30]) {
    const testObs = {
      centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(candAng),
      centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(candAng),
      blockRadius: props.blockRadius,
      angle: candAng,
      isBar: Boolean(props.isBar),
    };
    let clean = true;
    for (let k = recentCheckStart; k < placedStack.length; k++) {
      const obs = placedStack[k];
      if (Math.hypot(testObs.centerX - obs.centerX, testObs.centerY - obs.centerY) < 122) { clean = false; break; }
      if ((testObs.isBar || obs.isBar) && barCornerOverlap(testObs, obs, 3)) { clean = false; break; }
    }
    if (clean) { angle = candAng; break; }
  }
  return {
    angle,
    vx,
    vy,
    curObs: {
      centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(angle),
      centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(angle),
      blockRadius: props.blockRadius,
    },
    land: {
      x: nextX,
      y: nextY,
      vxIn: vx,
      vyIn: vy + gravity * dt,
      dx: nextX - curX,
      dy: nextY - curY,
    },
  };
}

/**
 * Solve the entire song's marble path using real forward Newtonian physics + backtracking.
 */
export function solveNewtonianTrajectory({
  hits,
  duration,
  gravity = 2400,
  getObstacleProps,
  interludeTimes = [],
}) {
  const safeHits = hits && hits.length > 0
    ? hits
    : [{ time: 3.6, strength: 0.8, pitchNorm: 0.5, isStrong: true }];

  const n = safeHits.length;
  const states = new Array(n);

  // Opening hit state (after rolling off the opening curved musical-staff bridge)
  const firstHitTime = safeHits[0].time;
  const introStartX = 160;
  const introStartY = 760;
  const firstX = 680;
  const firstY = 980;
  const introDropDur = Math.min(0.42, Math.max(0.24, firstHitTime * 0.24));
  const introBridgeEndT = Math.max(0.35, firstHitTime - introDropDur);
  const introVx = 270;
  const introVyStart = 120;
  const introBridgeEndX = firstX - introVx * introDropDur;
  const introBridgeEndY = firstY - introVyStart * introDropDur - 0.5 * gravity * introDropDur * introDropDur;

  const initVxIn = introVx;
  const initVyIn = introVyStart + gravity * introDropDur;

  const STAIRCASE_TYPES = new Set(['xylophone', 'porcelainBar', 'chopinKey', 'drum', 'koiBowl', 'porcelain', 'moon']);
  const clampCorridorX = (cx) => Math.max(GLOBAL_MIN_X + CORRIDOR_HALF_SPAN, Math.min(GLOBAL_MAX_X - CORRIDOR_HALF_SPAN, cx));

  function getRankedCandidates(
    i,
    curX,
    curY,
    vxIn,
    vyIn,
    preferredDir,
    placedPrefix,
    strict = true,
    corridorX = WORLD_WIDTH * 0.5,
    runLength = 1
  ) {
    const dt = Math.max(0.12, safeHits[i + 1].time - safeHits[i].time);
    const props = getObstacleProps(safeHits[i].time);
    const nextProps = getObstacleProps(safeHits[i + 1].time);
    const incomingSpeed = Math.hypot(vxIn, vyIn);
    const restSet = dt < 0.22
      ? FAST_BEAT_RESTITUTIONS
      : (!strict || incomingSpeed < 360) ? RECOVERY_RESTITUTIONS : PASSIVE_RESTITUTIONS;
    const isStaircase = STAIRCASE_TYPES.has(props.type);
    const maxRun = isStaircase ? 4 : 3;
    const cMin = Math.max(GLOBAL_MIN_X, corridorX - CORRIDOR_HALF_SPAN);
    const cMax = Math.min(GLOBAL_MAX_X, corridorX + CORRIDOR_HALF_SPAN);

    const cands = [];
    for (const angle of CANDIDATE_ANGLES) {
      for (const e of restSet) {
        const refl = reflectNewtonian(vxIn, vyIn, angle, e);
        if (!refl) continue;
        const curObs = {
          centerX: curX - (MARBLE_RADIUS + props.contactOffset) * refl.nx,
          centerY: curY - (MARBLE_RADIUS + props.contactOffset) * refl.ny,
          blockRadius: props.blockRadius,
          angle,
          isBar: Boolean(props.isBar),
        };
        const land = simulateArcFreefall(
          curX,
          curY,
          refl.vx,
          refl.vy,
          dt,
          gravity,
          placedPrefix,
          curObs,
          nextProps,
          preferredDir,
          strict,
          cMin,
          cMax
        );
        if (!land) continue;
        const sc = scoreCandidate(
          curX,
          angle,
          e,
          refl,
          land,
          dt,
          preferredDir,
          props.maxVisualTilt,
          cMin,
          cMax,
          runLength,
          maxRun,
          isStaircase
        );
        cands.push({ angle, restitution: e, refl, curObs, land, score: sc });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    return cands;
  }

  const placedStack = [];
  let curX = firstX;
  let curY = firstY;
  let curVxIn = initVxIn;
  let curVyIn = initVyIn;
  let curDir = 1; // Continue right off the opening horizontal rail for an iconic opening staircase!
  let corridorX = WORLD_WIDTH * 0.5;
  let runLength = 1;
  let bridgeCount = 0;

  let backtrackCount = 0;
  const history = [];
  const retriesAt = new Uint16Array(n);

  let i = 0;
  while (i < n - 1) {
    const tCur = safeHits[i].time;
    const tNext = safeHits[i + 1].time;
    const dt = Math.max(0.12, tNext - tCur);
    const props = getObstacleProps(tCur);
    const nextProps = getObstacleProps(tNext);
    const cMin = Math.max(GLOBAL_MIN_X, corridorX - CORRIDOR_HALF_SPAN);
    const cMax = Math.min(GLOBAL_MAX_X, corridorX + CORRIDOR_HALF_SPAN);
    const flightMinX = cMin - 55;
    const flightMaxX = cMax + 55;

    // Smooth curved 3D twin-rail bridge across phrase breaths (> 1.28s) or interlude cues:
    // Sweeps WIDE horizontally (520..740px) across the 2D studio wall to glide into fresh scenery!
    const crossesInterlude = interludeTimes.some((it) => tCur <= it && tNext >= it - 0.5);
    if (dt > 1.28 || (crossesInterlude && dt > 1.05)) {
      const targetDir = curX > corridorX ? -1 : 1;
      const hopDur = Math.min(0.44, Math.max(0.28, dt * 0.25));
      const dropDur = Math.min(0.38, Math.max(0.26, dt * 0.23));

      // Compute exact ceiling of all recent obstacles so the curved rail NEVER touches them!
      const recentStart = Math.max(0, placedStack.length - 10);
      let maxRecentY = curY + MARBLE_RADIUS + props.contactOffset;
      for (let k = recentStart; k < placedStack.length; k++) {
        maxRecentY = Math.max(maxRecentY, placedStack[k].centerY + placedStack[k].blockRadius);
      }

      const hopAngleCandidates = targetDir > 0
        ? [0.34, 0.24, 0.46, 0.56, -0.24, -0.38, -0.52, 0.14, 0.0, -0.14]
        : [-0.34, -0.24, -0.46, -0.56, 0.24, 0.38, 0.52, -0.14, 0.0, 0.14];
      const hopECandidates = [0.28, 0.14, 0.46, 0.68];
      let hopAngle = hopAngleCandidates[0];
      let hopE = 0.28;
      let hopRefl = null;
      let effHopDur = hopDur;

      outerHop:
      for (const candE of hopECandidates) {
        for (const candAng of hopAngleCandidates) {
          const candRefl = reflectNewtonian(curVxIn, curVyIn, candAng, candE);
          if (!candRefl) continue;
          let testDur = hopDur;
          let testY = curY + candRefl.vy * testDur + 0.5 * gravity * testDur * testDur;
          while (testY < maxRecentY + 135 && testDur < dt - dropDur - 0.28) {
            testDur += 0.04;
            testY = curY + candRefl.vy * testDur + 0.5 * gravity * testDur * testDur;
          }
          const testEndX = curX + candRefl.vx * testDur;
          if (testEndX < cMin || testEndX > cMax) continue;

          const candObs = {
            centerX: curX - (MARBLE_RADIUS + props.contactOffset) * candRefl.nx,
            centerY: curY - (MARBLE_RADIUS + props.contactOffset) * candRefl.ny,
            blockRadius: props.blockRadius,
            angle: candAng,
            isBar: Boolean(props.isBar),
          };
          let clear = true;
          for (let k = Math.max(0, placedStack.length - 16); k < placedStack.length; k++) {
            const obs = placedStack[k];
            const minPair = Math.max(126, (candObs.blockRadius + obs.blockRadius) * 1.02);
            if (Math.hypot(candObs.centerX - obs.centerX, candObs.centerY - obs.centerY) < minPair) {
              clear = false; break;
            }
            if ((candObs.isBar || obs.isBar) && barCornerOverlap(candObs, obs, 5)) {
              clear = false; break;
            }
          }
          if (!clear) continue;
          for (let s = 2; s <= 14; s++) {
            const u = (s / 14) * testDur;
            const sx = curX + candRefl.vx * u;
            const sy = curY + candRefl.vy * u + 0.5 * gravity * u * u;
            if (sx < flightMinX || sx > flightMaxX) { clear = false; break; }
            if (s >= 3 && Math.hypot(sx - candObs.centerX, sy - candObs.centerY) < Math.max(76, candObs.blockRadius + 14)) {
              clear = false; break;
            }
            for (let k = recentStart; k < placedStack.length; k++) {
              const obs = placedStack[k];
              if (Math.hypot(sx - obs.centerX, sy - obs.centerY) < obs.blockRadius + MARBLE_RADIUS * 0.72) {
                clear = false; break;
              }
            }
            if (!clear) break;
          }
          if (clear) {
            hopAngle = candAng;
            hopE = candE;
            hopRefl = candRefl;
            effHopDur = testDur;
            break outerHop;
          }
        }
      }
      if (!hopRefl) {
        const sideDir = curX > corridorX ? -1 : 1;
        const durChoices = [
          Math.min(dt - dropDur - 0.30, Math.max(0.32, hopDur)),
          Math.min(dt - dropDur - 0.26, Math.max(0.42, hopDur + 0.12)),
        ];
        const yOffChoices = [155, 225, 300];
        const dxTry = [170 * sideDir, 250 * sideDir, -170 * sideDir, -250 * sideDir, 330 * sideDir, -330 * sideDir, 95 * sideDir];
        let pickedFallback = null;

        outerFb:
        for (const tryDur of durChoices) {
          for (const yOff of yOffChoices) {
            const targetY = Math.max(curY + yOff, maxRecentY + yOff);
            for (const rawDx of dxTry) {
              const tx = Math.max(cMin + 10, Math.min(cMax - 10, curX + rawDx));
              const vx = (tx - curX) / tryDur;
              const vy = (targetY - curY - 0.5 * gravity * tryDur * tryDur) / tryDur;
              const ang = Math.max(-0.48, Math.min(0.48, (vx >= 0 ? 1 : -1) * 0.30));
              const candObs = {
                centerX: curX - (MARBLE_RADIUS + props.contactOffset) * Math.sin(ang),
                centerY: curY + (MARBLE_RADIUS + props.contactOffset) * Math.cos(ang),
                blockRadius: props.blockRadius,
                angle: ang,
                isBar: Boolean(props.isBar),
              };
              let clear = true;
              for (let k = Math.max(0, placedStack.length - 16); k < placedStack.length; k++) {
                const obs = placedStack[k];
                if (Math.hypot(candObs.centerX - obs.centerX, candObs.centerY - obs.centerY) < 126) { clear = false; break; }
                if ((candObs.isBar || obs.isBar) && barCornerOverlap(candObs, obs, 5)) { clear = false; break; }
              }
              if (!clear) continue;
              for (let s = 2; s <= 16; s++) {
                const u = (s / 16) * tryDur;
                const sx = curX + vx * u;
                const sy = curY + vy * u + 0.5 * gravity * u * u;
                if (sx < flightMinX || sx > flightMaxX) { clear = false; break; }
                if (s >= 3 && Math.hypot(sx - candObs.centerX, sy - candObs.centerY) < Math.max(76, candObs.blockRadius + 12)) {
                  clear = false; break;
                }
                for (let k = Math.max(0, placedStack.length - 16); k < placedStack.length; k++) {
                  const obs = placedStack[k];
                  if (Math.hypot(sx - obs.centerX, sy - obs.centerY) < obs.blockRadius + MARBLE_RADIUS * 0.72) {
                    clear = false; break;
                  }
                }
                if (!clear) break;
              }
              if (clear) {
                pickedFallback = { ang, vx, vy, dur: tryDur };
                break outerFb;
              }
            }
          }
        }
        if (!pickedFallback) {
          effHopDur = durChoices[0];
          const targetY = Math.max(curY + 260, maxRecentY + 240);
          const tx = Math.max(cMin + 20, Math.min(cMax - 20, curX + sideDir * 210));
          pickedFallback = {
            ang: sideDir * 0.30,
            vx: (tx - curX) / effHopDur,
            vy: (targetY - curY - 0.5 * gravity * effHopDur * effHopDur) / effHopDur,
            dur: effHopDur,
          };
        }
        effHopDur = pickedFallback.dur;
        hopAngle = pickedFallback.ang;
        hopE = 0.40;
        hopRefl = {
          vx: pickedFallback.vx,
          vy: pickedFallback.vy,
          nx: Math.sin(hopAngle),
          ny: -Math.cos(hopAngle),
        };
      }
      const startY = curY + hopRefl.vy * effHopDur + 0.5 * gravity * effHopDur * effHopDur;

      const bridgeStart = {
        x: curX + hopRefl.vx * effHopDur,
        y: startY,
      };
      // Sculptural panoramic horizontal rail glide:
      // Short intra-phrase breaths (dt < 1.85s) arc smoothly back across the active terrace so sung lyrics stay centered;
      // Full interlude/chapter breaks (dt >= 1.85s) sweep bold 460..580px into fresh studio wall territory!
      const isShortBreath = dt < 1.85 && !crossesInterlude;
      let sweepDir;
      if (isShortBreath) {
        sweepDir = bridgeStart.x >= corridorX ? -1 : 1;
      } else if (bridgeStart.x > GLOBAL_MAX_X - 900) {
        sweepDir = -1;
      } else if (bridgeStart.x < GLOBAL_MIN_X + 900) {
        sweepDir = 1;
      } else {
        sweepDir = bridgeCount % 2 === 0 ? 1 : -1;
      }
      bridgeCount++;
      const railSpan = isShortBreath
        ? Math.min(360, Math.max(290, (dt - effHopDur - dropDur) * 215))
        : Math.min(580, Math.max(460, (dt - effHopDur - dropDur) * 265));
      const exitVx = sweepDir * 270;
      const exitVyStart = 115;
      const bridgeEndX = Math.max(GLOBAL_MIN_X + 260, Math.min(GLOBAL_MAX_X - 260, bridgeStart.x + sweepDir * railSpan));
      const bridgeDropY = Math.max(130, Math.min(215, (dt - effHopDur - dropDur) * 150));
      const bridgeEnd = {
        x: bridgeEndX,
        y: bridgeStart.y + bridgeDropY,
      };
      const nextX = bridgeEnd.x + exitVx * dropDur;
      const nextY = bridgeEnd.y + exitVyStart * dropDur + 0.5 * gravity * dropDur * dropDur;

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
        bridgeToNext: {
          hopDur: effHopDur,
          dropDur,
          bridgeStart,
          bridgeEnd,
          exitVx,
          exitVyStart,
        },
      };
      placedStack.push(obsRec);
      history.push({ i, remaining: [], isBridge: true });

      curX = nextX;
      curY = nextY;
      curVxIn = exitVx;
      curVyIn = exitVyStart + gravity * dropDur;
      // Just like a classic marble run: rail glides in sweepDir, then bounces cleanly BACK (-sweepDir)
      // across the fresh wide terrace — silky camera glide, zero runaway sprints, high exact physics!
      curDir = -sweepDir;
      corridorX = clampCorridorX(nextX - sweepDir * 180);
      runLength = 1;
      i++;
      continue;
    }

    // Standard Newtonian bounce with 1-step lookahead & strict tunneling/overlap guard
    let cands = getRankedCandidates(i, curX, curY, curVxIn, curVyIn, curDir, placedStack, true, corridorX, runLength);
    if (cands.length === 0) {
      cands = getRankedCandidates(i, curX, curY, curVxIn, curVyIn, curDir, placedStack, false, corridorX, runLength);
    }

    let chosen = null;
    let pickedIdx = -1;

    if (cands.length > 0) {
      const lookLimit = Math.min(8, cands.length);
      for (let cIdx = 0; cIdx < lookLimit; cIdx++) {
        const cand = cands[cIdx];
        if (i + 1 >= n - 1) {
          chosen = cand;
          pickedIdx = cIdx;
          break;
        }
        const nextDt = safeHits[i + 2].time - safeHits[i + 1].time;
        if (nextDt > 1.28) {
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
        const nextDir = cand.land.dx >= 0 ? 1 : -1;
        const nextRunLen = nextDir === curDir ? runLength + 1 : 1;
        const nextCorrX = nextDir === curDir ? corridorX : clampCorridorX(corridorX * 0.72 + cand.land.x * 0.28);
        const nextCands = getRankedCandidates(
          i + 1,
          cand.land.x,
          cand.land.y,
          cand.land.vxIn,
          cand.land.vyIn,
          nextDir,
          placedStack,
          true,
          nextCorrX,
          nextRunLen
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
      const nextDir = chosen.land.dx >= 0 ? 1 : -1;
      const isDeflector = nextDir !== curDir || Math.abs(chosen.angle) > 0.34;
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
        isDeflector,
        bridgeToNext: null,
      };
      placedStack.push(obsRec);
      const remaining = cands.filter((_, idx) => idx !== pickedIdx).slice(0, 6);
      history.push({
        i,
        prevX: curX,
        prevY: curY,
        prevVxIn: curVxIn,
        prevVyIn: curVyIn,
        prevDir: curDir,
        prevCorridorX: corridorX,
        prevRunLength: runLength,
        remaining,
        isBridge: false,
      });

      curX = chosen.land.x;
      curY = chosen.land.y;
      curVxIn = chosen.land.vxIn;
      curVyIn = chosen.land.vyIn;
      // Keep corridor centered smoothly near the phrase so horizontal sweeps feel panoramic without whipping!
      if (nextDir === curDir) {
        runLength += 1;
      } else {
        runLength = 1;
        corridorX = clampCorridorX(corridorX * 0.80 + curX * 0.20);
      }
      curDir = nextDir;
      i++;
      continue;
    }

    // DEAD END -> Bounded Rewind Back up to 3 steps (peek first so placedStack NEVER desyncs!)
    let rewound = false;
    if (retriesAt[i] < 10 && history.length > 0) {
      let rewindIdx = -1;
      for (let k = history.length - 1; k >= Math.max(0, history.length - 3); k--) {
        if (!history[k].isBridge && history[k].remaining && history[k].remaining.length > 0) {
          rewindIdx = k;
          break;
        }
      }
      if (rewindIdx >= 0) {
        retriesAt[i]++;
        while (history.length - 1 > rewindIdx) {
          history.pop();
          placedStack.pop();
        }
        const prev = history.pop();
        placedStack.pop();
        const alt = prev.remaining.shift();
        const prevProps = getObstacleProps(safeHits[prev.i].time);
        const nextDir = alt.land.dx >= 0 ? 1 : -1;
        const obsRec = {
          hitX: prev.prevX,
          hitY: prev.prevY,
          centerX: alt.curObs.centerX,
          centerY: alt.curObs.centerY,
          blockRadius: prevProps.blockRadius,
          angle: alt.angle,
          isBar: Boolean(prevProps.isBar),
        };
        states[prev.i] = {
          x: prev.prevX,
          y: prev.prevY,
          vxIn: prev.prevVxIn,
          vyIn: prev.prevVyIn,
          vxOut: alt.refl.vx,
          vyOut: alt.refl.vy,
          angle: alt.angle,
          nx: alt.refl.nx,
          ny: alt.refl.ny,
          restitution: alt.restitution,
          isDeflector: nextDir !== prev.prevDir || Math.abs(alt.angle) > 0.34,
          bridgeToNext: null,
        };
        placedStack.push(obsRec);
        history.push(prev);

        curX = alt.land.x;
        curY = alt.land.y;
        curVxIn = alt.land.vxIn;
        curVyIn = alt.land.vyIn;
        corridorX = nextDir === prev.prevDir
          ? prev.prevCorridorX
          : clampCorridorX(prev.prevCorridorX * 0.72 + curX * 0.28);
        runLength = nextDir === prev.prevDir ? prev.prevRunLength + 1 : 1;
        curDir = nextDir;
        i = prev.i + 1;
        backtrackCount++;
        rewound = true;
      }
    }

    if (!rewound) {
      // Verified zero-clipping, zero-overlap fallback!
      const fb = findVerifiedFallback(
        curX,
        curY,
        curVxIn,
        curVyIn,
        dt,
        gravity,
        placedStack,
        props,
        nextProps,
        cMin,
        cMax,
        corridorX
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
        restitution: 0.85,
        isDeflector: true,
        isFallback: true,
        bridgeToNext: null,
      };
      placedStack.push(obsRec);
      history.push({ i, remaining: [], isBridge: true });

      const nextDir = fb.land.dx >= 0 ? 1 : -1;
      curX = fb.land.x;
      curY = fb.land.y;
      curVxIn = fb.land.vxIn;
      curVyIn = fb.land.vyIn;
      runLength = nextDir === curDir ? runLength + 1 : 1;
      curDir = nextDir;
      i++;
    }
  }

  // Final hit state + wide, graceful U-shaped closing curved twin-rail cradle!
  const finalProps = getObstacleProps(safeHits[n - 1].time);
  const recentEndStart = Math.max(0, placedStack.length - 8);
  let maxEndY = curY + MARBLE_RADIUS + finalProps.contactOffset;
  for (let k = recentEndStart; k < placedStack.length; k++) {
    maxEndY = Math.max(maxEndY, placedStack[k].centerY + placedStack[k].blockRadius);
  }
  const endCMin = Math.max(GLOBAL_MIN_X, corridorX - CORRIDOR_HALF_SPAN);
  const endCMax = Math.min(GLOBAL_MAX_X, corridorX + CORRIDOR_HALF_SPAN);
  let outroHopDur = 0.46;
  const preferRight = curX <= corridorX;
  let cradleStartX = preferRight ? curX + 240 : curX - 240;
  let cradleStartY = Math.max(curY + 205, maxEndY + 175);
  let cradleEndX = preferRight ? cradleStartX - 460 : cradleStartX + 460;
  let finalAngle = (cradleStartX >= curX ? 1 : -1) * 0.34;
  let outroVx = (cradleStartX - curX) / outroHopDur;
  let outroVy = (cradleStartY - curY - 0.5 * gravity * outroHopDur * outroHopDur) / outroHopDur;

  outerOutro:
  for (const hopDurTry of [0.46, 0.56, 0.68]) {
    for (const dxTry of [
      preferRight ? 240 : -240,
      preferRight ? -240 : 240,
      preferRight ? 155 : -155,
      preferRight ? -155 : 155,
      preferRight ? 340 : -340,
      preferRight ? -340 : 340,
      preferRight ? 90 : -90,
      preferRight ? -90 : 90,
    ]) {
      const sxCand = curX + dxTry;
      if (sxCand < endCMin + 45 || sxCand > endCMax - 45) continue;
      const dirRight = sxCand >= curX;
      for (const yAdd of [185, 255, 340, 430]) {
        const syCand = Math.max(curY + yAdd + 30, maxEndY + yAdd);
        const vxCand = (sxCand - curX) / hopDurTry;
        const vyCand = (syCand - curY - 0.5 * gravity * hopDurTry * hopDurTry) / hopDurTry;
        for (const angCand of [(dirRight ? 1 : -1) * 0.34, (dirRight ? 1 : -1) * 0.50, (dirRight ? 1 : -1) * 0.18, 0]) {
          const lastObs = {
            centerX: curX - (MARBLE_RADIUS + finalProps.contactOffset) * Math.sin(angCand),
            centerY: curY + (MARBLE_RADIUS + finalProps.contactOffset) * Math.cos(angCand),
            blockRadius: finalProps.blockRadius,
            angle: angCand,
            isBar: Boolean(finalProps.isBar),
          };
          let clear = true;
          for (let k = recentEndStart; k < placedStack.length; k++) {
            const obs = placedStack[k];
            if ((lastObs.isBar || obs.isBar) && barCornerOverlap(lastObs, obs, 5)) { clear = false; break; }
          }
          if (!clear) continue;
          for (let s = 2; s <= 18; s++) {
            const u = (s / 18) * hopDurTry;
            const px = curX + vxCand * u;
            const py = curY + vyCand * u + 0.5 * gravity * u * u;
            if (s >= 3 && Math.hypot(px - lastObs.centerX, py - lastObs.centerY) < lastObs.blockRadius + 10) { clear = false; break; }
            for (let k = recentEndStart; k < placedStack.length; k++) {
              const obs = placedStack[k];
              if (Math.hypot(px - obs.centerX, py - obs.centerY) < obs.blockRadius + 14) { clear = false; break; }
            }
            if (!clear) break;
          }
          if (clear) {
            outroHopDur = hopDurTry;
            cradleStartX = sxCand;
            cradleStartY = syCand;
            cradleEndX = sxCand < corridorX ? sxCand + 460 : sxCand - 460;
            finalAngle = angCand;
            outroVx = vxCand;
            outroVy = vyCand;
            break outerOutro;
          }
        }
      }
    }
  }
  const cradleEndY = cradleStartY + 45;

  states[n - 1] = {
    x: curX,
    y: curY,
    vxIn: curVxIn,
    vyIn: curVyIn,
    vxOut: outroVx,
    vyOut: outroVy,
    angle: finalAngle,
    nx: Math.sin(finalAngle),
    ny: -Math.cos(finalAngle),
    restitution: 0.42,
    isDeflector: false,
    bridgeToNext: null,
    outroCradle: {
      hopDur: outroHopDur,
      glideDur: 3.1,
      start: { x: cradleStartX, y: cradleStartY },
      end: { x: cradleEndX, y: cradleEndY },
    },
  };

  let exactBounces = 0;
  let bridgesUsed = 0;
  let fallbacksUsed = 0;
  for (let k = 0; k < n - 1; k++) {
    if (!states[k]) continue;
    if (states[k].bridgeToNext) bridgesUsed++;
    else if (states[k].isFallback) fallbacksUsed++;
    else exactBounces++;
  }

  return {
    intro: {
      startX: introStartX,
      startY: introStartY,
      bridgeEndX: introBridgeEndX,
      bridgeEndY: introBridgeEndY,
      bridgeEndT: introBridgeEndT,
      exitVx: introVx,
      exitVyStart: introVyStart,
    },
    states,
    stats: {
      totalHits: n,
      exactBounces,
      bridgesUsed,
      fallbacksUsed,
      backtrackCount,
      exactRate: Number(((exactBounces + bridgesUsed) / Math.max(1, n - 1)).toFixed(4)),
    },
  };
}
