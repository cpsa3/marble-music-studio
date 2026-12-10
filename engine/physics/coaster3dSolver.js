/**
 * V7.0 Edition 3 — True XYZ 3D Depth Spiral Roller-Coaster & FPV Drone Solver (`coaster3dSolver.js`).
 *
 * Completely breaks free of the 2.5D `Z = 0` wall:
 * - True Three.js 3D world meters: `+X` right canyon bank, `+Y` vertical altitude, `-Z` forward horizon!
 * - Exact 3D Newtonian parabolic projectile arcs (`G3D = -26.0 m/s²`) landing cleanly on top of
 *   floating Song Dynasty porcelain sky-islands, Guzheng decks, and celadon lotus terraces.
 * - Sculpted 3D banked Cubic-Bezier twin-rail sky-bridges across musical breaths (`dt > 0.88s`).
 * - Monumental Vermilion Song Archways (`archways[]`) straddling the flight path (with the primary
 *   world-transforming portal timed right to each detected acoustic chorus climax!).
 * - Dual-marble 3D Golden Spirit Companion track weaving beside the canyon after archway fly-through.
 * - Silky Gaussian-smoothed 3D FPV Drone-Chase Camera (`evaluateCamera3d`) with subtle banking roll
 *   and exact 3D-to-screen projection (`project3dPointToScreen`) shared with `audit_plan.mjs`!
 */

import { detectAcousticClimaxEvents } from '../planner/highlightDetector.js';
import { isPlayableGlyphToken } from '../audio/lyricTokenizer.js';

export const MARBLE_R3D = 0.34;
export const GRAVITY_3D = -26.0; // m/s^2 downward along Y

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function evalCubicBezier3(p0, p1, p2, p3, u) {
  const m = 1 - u;
  const m2 = m * m;
  const u2 = u * u;
  return {
    x: m2 * m * p0.x + 3 * m2 * u * p1.x + 3 * m * u2 * p2.x + u2 * u * p3.x,
    y: m2 * m * p0.y + 3 * m2 * u * p1.y + 3 * m * u2 * p2.y + u2 * u * p3.y,
    z: m2 * m * p0.z + 3 * m2 * u * p1.z + 3 * m * u2 * p2.z + u2 * u * p3.z,
  };
}

function evalCubicBezier3Tangent(p0, p1, p2, p3, u) {
  const m = 1 - u;
  return {
    x: 3 * m * m * (p1.x - p0.x) + 6 * m * u * (p2.x - p1.x) + 3 * u * u * (p3.x - p2.x),
    y: 3 * m * m * (p1.y - p0.y) + 6 * m * u * (p2.y - p1.y) + 3 * u * u * (p3.y - p2.y),
    z: 3 * m * m * (p1.z - p0.z) + 6 * m * u * (p2.z - p1.z) + 3 * u * u * (p3.z - p2.z),
  };
}

/**
 * Exact 3D Perspective Projection matching Three.js PerspectiveCamera.lookAt() + camera.up,
 * shared identically by `coaster3dRenderer.js` and `audit_plan.mjs`!
 */
export function project3dPointToScreen(wx, wy, wz, camPose, stage) {
  const sw = stage?.width || 1080;
  const sh = stage?.height || 1920;
  const aspect = sw / sh;
  const tanHalfFov = Math.tan(((camPose.fovDeg || 48) * 0.5 * Math.PI) / 180);

  const [ex, ey, ez] = camPose.eye;
  const [tx, ty, tz] = camPose.target;
  const [ux0, uy0, uz0] = camPose.up;

  let fx = tx - ex, fy = ty - ey, fz = tz - ez;
  const fLen = Math.hypot(fx, fy, fz) || 1;
  fx /= fLen; fy /= fLen; fz /= fLen;

  let rx = fy * uz0 - fz * uy0;
  let ry = fz * ux0 - fx * uz0;
  let rz = fx * uy0 - fy * ux0;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen; ry /= rLen; rz /= rLen;

  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  const dx = wx - ex, dy = wy - ey, dz = wz - ez;
  const cx = dx * rx + dy * ry + dz * rz;
  const cy = dx * ux + dy * uy + dz * uz;
  const cz = dx * fx + dy * fy + dz * fz;

  if (cz <= 0.2) return { x: -9999, y: -9999, cz };
  const ndcX = cx / (cz * tanHalfFov * aspect);
  const ndcY = cy / (cz * tanHalfFov);
  return {
    x: (ndcX * 0.5 + 0.5) * sw,
    y: (0.5 - ndcY * 0.5) * sh,
    cz,
  };
}

export function solveCoaster3dTrajectory({
  hits,
  duration,
  lyrics = [],
  staggerLanes = false,
  plaqueTexts = null,
}) {
  const baseHits = hits && hits.length > 0 ? hits : [{ time: 2.5, strength: 0.8, pitchNorm: 0.5 }];
  // Fill any rare long atmospheric instrumental dead-gaps (> 3.1s, e.g. cinematic intros/interludes)
  // with rhythmic intermediate relay pads so the 3D roller-coaster never stalls without motion!
  const safeHits = [];
  for (let i = 0; i < baseHits.length; i++) {
    const cur = baseHits[i];
    if (i > 0) {
      const prev = baseHits[i - 1];
      const gap = cur.time - prev.time;
      if (gap > 3.1) {
        const subCount = Math.ceil(gap / 2.4) - 1;
        for (let k = 1; k <= subCount; k++) {
          const u = k / (subCount + 1);
          safeHits.push({
            time: prev.time + gap * u,
            strength: 0.52,
            pitchNorm: (prev.pitchNorm ?? 0.5) + ((cur.pitchNorm ?? 0.5) - (prev.pitchNorm ?? 0.5)) * u,
            midi: prev.midi ?? 66,
            isStrong: false,
            source: 'lead',
          });
        }
      }
    }
    safeHits.push(cur);
  }
  const n = safeHits.length;

  // V10.0 Universal Acoustic & Structural Chorus Climax Detection (ZERO hardcoded song regexes!)
  const climaxTimes = detectAcousticClimaxEvents({
    hits: safeHits,
    lyrics,
    duration,
    minGapSec: 40.0,
    maxEvents: 4,
  }).map((c) => c.time);
  const findClosestHitIdx = (targetT) => {
    let bestIdx = -1, bestD = 2.0;
    for (let k = 0; k < n; k++) {
      const d = Math.abs(safeHits[k].time - targetT);
      if (d < bestD) { bestD = d; bestIdx = k; }
    }
    return bestIdx;
  };
  const climaxHitIndices = new Set(climaxTimes.map(findClosestHitIdx).filter((idx) => idx >= 0));

  // 1. Place every beat's floating 3D sky-platform along a dramatic banking S-curve canyon plunging along -Z!
  const nodes = new Array(n);
  let curZ = 0;
  let curY = 24.0;
  let curvePhase = 0;

  for (let i = 0; i < n; i++) {
    const h = safeHits[i];
    const dtPrev = i > 0 ? Math.max(0.14, h.time - safeHits[i - 1].time) : 0.6;
    const isBridgeStep = i > 0 && dtPrev > 0.90;

    // Advance deep forward along -Z (guaranteed >= 2.55m clearance between consecutive islands!)
    const dz = i === 0
      ? 0
      : isBridgeStep
        ? -clamp(dtPrev * 7.8, 7.6, 22.0)
        : -clamp(dtPrev * 8.6, 2.55, 6.2);
    curZ += dz;

    // Smooth cinematic canyon S-curve banking left and right in X (sweeping enough for 12m+ canyon parallax,
    // gentle enough for high-speed 6-syllable/sec rap verses without flinging the marble off-frame!)
    curvePhase += Math.abs(dz) * 0.068;
    const targetX = Math.sin(curvePhase) * 4.8 + Math.cos(curvePhase * 0.47 + 0.6) * 1.65;
    const prevCorridorX = i > 0 ? (nodes[i - 1].corridorX ?? nodes[i - 1].x) : targetX;
    const maxDx = isBridgeStep ? 4.4 : 2.1;
    const corridorX = i === 0 ? targetX : prevCorridorX + clamp(targetX - prevCorridorX, -maxDx, maxDx);

    // Optional 3-lane rhythmic crystal choreography (Left -1.25m / Center 0 / Right +1.25m) for Smash-Hit Crystal Corridor!
    let lane = 0;
    let laneOffset = 0;
    const isClimax = climaxHitIndices.has(i);
    if (staggerLanes) {
      if (isClimax || isBridgeStep) {
        lane = 0; // Center grand alignment for monumental shattering climax gates & bridge transitions!
      } else {
        // Alternate rhythmic left / center / right lanes musically by pitch & phrasing (eliminates bumper-to-bumper domino stack!)
        const prevLane = i > 0 ? (nodes[i - 1].lane ?? 0) : 0;
        const pNorm = h.pitchNorm ?? 0.5;
        let desired = pNorm < 0.38 ? -1 : (pNorm > 0.62 ? 1 : (i % 3 === 0 ? -1 : (i % 3 === 1 ? 1 : 0)));
        // Force visual spatial alternation on consecutive rapid notes so prisms never sit directly behind each other!
        if (desired === prevLane) {
          desired = prevLane === -1 ? (i % 2 === 0 ? 1 : 0) : (prevLane === 1 ? (i % 2 === 0 ? -1 : 0) : (i % 2 === 0 ? -1 : 1));
        }
        // Keep super-fast consecutive leaps silky within <= 1 lane step when dt < 0.22s
        if (dtPrev < 0.22 && Math.abs(desired - prevLane) > 1) {
          desired = 0;
        }
        lane = desired;
      }
      laneOffset = lane * 1.28;
    }
    const curX = corridorX + laneOffset;

    // Sculptural undulating waterfall descent in Y (keeps dramatic elevation drop & graceful crests!)
    const pitchLift = ((h.pitchNorm ?? 0.5) - 0.5) * 0.85;
    const dy = i === 0
      ? 0
      : isBridgeStep
        ? -clamp(dtPrev * 1.55, 1.8, 4.4)
        : clamp(-0.34 + Math.sin(curvePhase * 0.85) * 0.36 + pitchLift * 0.32, -1.15, 0.55);
    curY += dy;

    const tokenGlyph = h.char ?? h.word ?? h.token ?? null;
    let mechKind = 'lotusPad';
    if (isClimax) mechKind = 'archTrigger';
    else if (isPlayableGlyphToken(tokenGlyph) && i % 5 !== 4) mechKind = 'charPlatform';
    else if (i % 5 === 4 || (h.strength ?? 0.7) > 0.88) mechKind = 'guzhengDeck';

    nodes[i] = {
      index: i,
      time: h.time,
      x: curX,
      corridorX,
      lane,
      y: curY, // Platform top surface elevation!
      z: curZ,
      char: tokenGlyph,
      strength: h.strength ?? 0.72,
      pitchNorm: h.pitchNorm ?? 0.5,
      midi: h.midi ?? 68,
      isStrong: Boolean(h.isStrong || isClimax),
      isClimaxTrigger: isClimax,
      mechKind,
      platformRadius: mechKind === 'archTrigger' ? 1.15 : (mechKind === 'guzhengDeck' ? 0.96 : 0.86),
    };
  }

  // Compute forward tangent yaw on each platform so calligraphy faces the oncoming drone cleanly!
  for (let i = 0; i < n; i++) {
    const prev = nodes[Math.max(0, i - 1)];
    const next = nodes[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    nodes[i].yaw = Math.atan2(dx, -dz);
  }

  // 2. Build exact 3D trajectory segments (intro glide -> exact 3D parabolas & banked sky-bridges -> outro glide)
  const segments = [];
  const bridges3d = [];

  // Intro sweeping 3D roller-coaster launch rail leading cleanly onto platform 0!
  const first = nodes[0];
  const introDropDur = Math.min(0.42, Math.max(0.24, first.time * 0.18));
  const introEndT = Math.max(0.2, first.time - introDropDur);
  const introExit = {
    x: first.x - Math.sin(first.yaw) * 3.4,
    y: first.y + MARBLE_R3D + 1.85,
    z: first.z + Math.cos(first.yaw) * 3.4,
  };
  const introStart = {
    x: introExit.x - Math.sin(first.yaw) * 14.0,
    y: introExit.y + 3.4,
    z: introExit.z + Math.cos(first.yaw) * 14.0,
  };
  const introBridge = {
    id: 'bridge3d-intro',
    t0: 0,
    t1: introEndT,
    p0: { x: introStart.x, y: introStart.y - MARBLE_R3D, z: introStart.z },
    p1: { x: introStart.x + (introExit.x - introStart.x) * 0.35, y: introStart.y - MARBLE_R3D - 1.2, z: introStart.z + (introExit.z - introStart.z) * 0.35 },
    p2: { x: introStart.x + (introExit.x - introStart.x) * 0.72, y: introExit.y - MARBLE_R3D + 0.55, z: introStart.z + (introExit.z - introStart.z) * 0.72 },
    p3: { x: introExit.x, y: introExit.y - MARBLE_R3D, z: introExit.z },
  };
  bridges3d.push(introBridge);
  segments.push({ type: 'bridge3d', t0: 0, t1: introEndT, bridge: introBridge });
  {
    const dt0 = Math.max(0.12, first.time - introEndT);
    const vx = (first.x - introExit.x) / dt0;
    const vz = (first.z - introExit.z) / dt0;
    const vy0 = (first.y + MARBLE_R3D - introExit.y - 0.5 * GRAVITY_3D * dt0 * dt0) / dt0;
    segments.push({
      type: 'arc3d',
      t0: introEndT,
      t1: first.time,
      x0: introExit.x,
      y0: introExit.y,
      z0: introExit.z,
      vx, vy0, vz,
      gravity: GRAVITY_3D,
    });
  }

  for (let i = 0; i < n - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dt = Math.max(0.12, b.time - a.time);
    const ay = a.y + MARBLE_R3D;
    const by = b.y + MARBLE_R3D;

    if (dt > 0.90) {
      // Banked 3D Twin-Rail Sky-Bridge across musical breath!
      const hopInDur = 0.24;
      const hopOutDur = 0.26;
      const bStartT = a.time + hopInDur;
      const bEndT = b.time - hopOutDur;

      const dirX = b.x - a.x;
      const dirZ = b.z - a.z;
      const bStart = {
        x: a.x + dirX * 0.19,
        y: ay - 0.14,
        z: a.z + dirZ * 0.19,
      };
      const bEnd = {
        x: a.x + dirX * 0.81,
        y: by + 0.92,
        z: a.z + dirZ * 0.81,
      };

      // Entry parabolic hop onto the sky-bridge
      segments.push({
        type: 'arc3d',
        t0: a.time,
        t1: bStartT,
        x0: a.x, y0: ay, z0: a.z,
        vx: (bStart.x - a.x) / hopInDur,
        vy0: (bStart.y - ay - 0.5 * GRAVITY_3D * hopInDur * hopInDur) / hopInDur,
        vz: (bStart.z - a.z) / hopInDur,
        gravity: GRAVITY_3D,
      });

      // Graceful banked 3D S-dip Cubic Bezier twin-rail bridge!
      const sideSign = (i % 2 === 0 ? 1 : -1) * 1.45;
      const bridgeObj = {
        id: `bridge3d-${i}`,
        t0: bStartT,
        t1: bEndT,
        p0: { x: bStart.x, y: bStart.y - MARBLE_R3D, z: bStart.z },
        p1: {
          x: bStart.x + (bEnd.x - bStart.x) * 0.32 + sideSign,
          y: bStart.y - MARBLE_R3D - 0.95,
          z: bStart.z + (bEnd.z - bStart.z) * 0.34,
        },
        p2: {
          x: bStart.x + (bEnd.x - bStart.x) * 0.68 - sideSign * 0.45,
          y: bEnd.y - MARBLE_R3D - 0.45,
          z: bStart.z + (bEnd.z - bStart.z) * 0.68,
        },
        p3: { x: bEnd.x, y: bEnd.y - MARBLE_R3D, z: bEnd.z },
      };
      bridges3d.push(bridgeObj);
      segments.push({ type: 'bridge3d', t0: bStartT, t1: bEndT, bridge: bridgeObj });

      // Clean launch drop from sky-bridge exit onto platform b!
      segments.push({
        type: 'arc3d',
        t0: bEndT,
        t1: b.time,
        x0: bEnd.x, y0: bEnd.y, z0: bEnd.z,
        vx: (b.x - bEnd.x) / hopOutDur,
        vy0: (by - bEnd.y - 0.5 * GRAVITY_3D * hopOutDur * hopOutDur) / hopOutDur,
        vz: (b.z - bEnd.z) / hopOutDur,
        gravity: GRAVITY_3D,
      });
    } else {
      // Exact 3D Newtonian Parabolic Arc between floating platforms!
      const vx = (b.x - a.x) / dt;
      const vz = (b.z - a.z) / dt;
      const vy0 = (by - ay - 0.5 * GRAVITY_3D * dt * dt) / dt;
      segments.push({
        type: 'arc3d',
        t0: a.time,
        t1: b.time,
        x0: a.x, y0: ay, z0: a.z,
        vx, vy0, vz,
        gravity: GRAVITY_3D,
      });
    }
  }

  // Graceful closing 3D sky-bridge gliding forward into the misty horizon after final beat
  const last = nodes[n - 1];
  const outroDur = Math.max(2.5, duration - last.time + 1.0);
  const outroBridge = {
    id: 'bridge3d-outro',
    t0: last.time,
    t1: last.time + outroDur,
    p0: { x: last.x, y: last.y, z: last.z },
    p1: { x: last.x + Math.sin(last.yaw) * 4.5, y: last.y - 0.6, z: last.z - Math.cos(last.yaw) * 4.5 },
    p2: { x: last.x + Math.sin(last.yaw) * 9.5, y: last.y - 1.2, z: last.z - Math.cos(last.yaw) * 9.5 },
    p3: { x: last.x + Math.sin(last.yaw) * 14.0, y: last.y - 1.5, z: last.z - Math.cos(last.yaw) * 14.0 },
  };
  bridges3d.push(outroBridge);
  segments.push({ type: 'bridge3d', t0: outroBridge.t0, t1: outroBridge.t1, bridge: outroBridge });

  function evaluateBallRaw3d(t) {
    const ct = Math.max(0, t);
    let lo = 0, hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (segments[mid].t1 < ct) lo = mid + 1;
      else hi = mid;
    }
    const seg = segments[lo];
    if (seg.type === 'bridge3d') {
      const span = Math.max(0.001, seg.t1 - seg.t0);
      const u = clamp((ct - seg.t0) / span, 0, 1);
      const pos = evalCubicBezier3(seg.bridge.p0, seg.bridge.p1, seg.bridge.p2, seg.bridge.p3, u);
      const tan = evalCubicBezier3Tangent(seg.bridge.p0, seg.bridge.p1, seg.bridge.p2, seg.bridge.p3, u);
      return {
        x: pos.x,
        y: pos.y + MARBLE_R3D + 0.04,
        z: pos.z,
        vx: tan.x / span,
        vy: tan.y / span,
        vz: tan.z / span,
        onBridge: true,
      };
    }
    const dt = Math.max(0, ct - seg.t0);
    return {
      x: seg.x0 + seg.vx * dt,
      y: seg.y0 + seg.vy0 * dt + 0.5 * seg.gravity * dt * dt,
      z: seg.z0 + seg.vz * dt,
      vx: seg.vx,
      vy: seg.vy0 + seg.gravity * dt,
      vz: seg.vz,
      onBridge: false,
    };
  }

  // 3. Place Monumental Vermilion Song Archways (朱红牌楼) straddling the 3D flight path!
  // Includes the primary world-shifting portal right at each detected acoustic chorus climax!
  // plus scenic mid-song decorative archways for epic 3D depth parallax!
  const archways = [];
  const climaxEvents = [];
  const placedArchTimes = [];

  const climaxPlaque = plaqueTexts?.climax || 'FINALE';
  const scenicPlaque = plaqueTexts?.scenic || 'PRELUDE';

  for (const cIdx of climaxHitIndices) {
    const nd = nodes[cIdx];
    if (!nd) continue;
    const bPos = evaluateBallRaw3d(nd.time);
    archways.push({
      id: `arch-climax-${cIdx}`,
      time: nd.time,
      x: bPos.x,
      y: nd.y - 0.15,
      z: bPos.z - 0.8,
      yaw: nd.yaw,
      isClimaxPortal: true,
      plaqueText: climaxPlaque,
    });
    climaxEvents.push({
      hitIndex: cIdx,
      time: nd.time,
      x: bPos.x,
      y: nd.y,
      z: bPos.z,
      kind: 'sky-archway-transform',
    });
    placedArchTimes.push(nd.time);
  }
  // Add one scenic twilight archway ~6s before each climax so the horizon is richly layered even before the drop!
  for (const ct of [...placedArchTimes]) {
    const preT = ct - 5.8;
    if (preT > 3) {
      const idx = findClosestHitIdx(preT);
      if (idx >= 0 && Math.abs(nodes[idx].time - ct) > 4.0) {
        const nd = nodes[idx];
        archways.push({
          id: `arch-scenic-${idx}`,
          time: nd.time,
          x: nd.x,
          y: nd.y - 0.15,
          z: nd.z - 0.8,
          yaw: nd.yaw,
          isClimaxPortal: false,
          plaqueText: scenicPlaque,
        });
      }
    }
  }
  archways.sort((a, b) => a.time - b.time);

  // 4. Build 3D Golden Spirit Companion Marble Tracks weaving alongside the canyon after climax archway!
  const companionTracks3d = [];
  for (const cIdx of climaxHitIndices) {
    const st = nodes[cIdx];
    if (!st) continue;
    const splitStartT = st.time;
    const splitEndTarget = Math.min(duration - 2.0, splitStartT + 7.2);
    let mergeIdx = cIdx + 1;
    while (mergeIdx < n - 1 && nodes[mergeIdx].time < splitEndTarget) mergeIdx++;

    if (mergeIdx > cIdx + 4) {
      const wps = [{ t: splitStartT, x: st.x, y: st.y + MARBLE_R3D, z: st.z, isAnchor: true }];
      for (let k = cIdx + 2; k < mergeIdx - 1; k += 2) {
        const mk = nodes[k];
        const side = (k % 4 === 0) ? 1 : -1;
        // Offset cleanly right/left perpendicular to forward flight, floating above canyon flanks
        const wx = mk.x + side * 2.55;
        const wy = mk.y + 1.35;
        const wz = mk.z;
        wps.push({ t: mk.time, x: wx, y: wy, z: wz, isAnchor: false });
      }
      const mEnd = nodes[mergeIdx];
      wps.push({ t: mEnd.time, x: mEnd.x, y: mEnd.y + MARBLE_R3D, z: mEnd.z, isAnchor: true });

      const compSegs = [];
      const compRings = [];
      for (let w = 0; w < wps.length - 1; w++) {
        const pA = wps[w];
        const pB = wps[w + 1];
        const segDt = Math.max(0.14, pB.t - pA.t);
        compSegs.push({
          t0: pA.t, t1: pB.t,
          x0: pA.x, y0: pA.y, z0: pA.z,
          vx: (pB.x - pA.x) / segDt,
          vy0: (pB.y - pA.y - 0.5 * GRAVITY_3D * segDt * segDt) / segDt,
          vz: (pB.z - pA.z) / segDt,
          gravity: GRAVITY_3D,
        });
        if (!pB.isAnchor) {
          compRings.push({
            id: `ring3d-${cIdx}-${w}`,
            time: pB.t,
            x: pB.x,
            y: pB.y,
            z: pB.z,
          });
        }
      }
      companionTracks3d.push({ t0: splitStartT, t1: mEnd.time, segments: compSegs, rings: compRings });
    }
  }

  // 5. Pre-compute Silky Gaussian-Smoothed 3D FPV Drone Guide Rail (`20Hz` LUT -> zero bounce jitter!)
  const sampleStep = 0.05;
  const totalSamples = Math.ceil((duration + 4) / sampleStep) + 1;
  const rawX = new Float64Array(totalSamples);
  const rawY = new Float64Array(totalSamples);
  const rawZ = new Float64Array(totalSamples);
  for (let s = 0; s < totalSamples; s++) {
    const p = evaluateBallRaw3d(s * sampleStep);
    rawX[s] = p.x;
    rawY[s] = p.y;
    rawZ[s] = p.z;
  }

  const smX = new Float64Array(totalSamples);
  const smY = new Float64Array(totalSamples);
  const smZ = new Float64Array(totalSamples);
  const sigmaSteps = 9; // 0.45s responsive yet silky drone smoothing (stays locked even on rapid rap verses!)
  const radius = sigmaSteps * 3;
  const weights = new Float64Array(radius * 2 + 1);
  for (let k = -radius; k <= radius; k++) {
    weights[k + radius] = Math.exp(-0.5 * (k / sigmaSteps) * (k / sigmaSteps));
  }
  for (let s = 0; s < totalSamples; s++) {
    let sx = 0, sy = 0, sz = 0, wSum = 0;
    const lo = Math.max(0, s - radius);
    const hi = Math.min(totalSamples - 1, s + radius);
    for (let j = lo; j <= hi; j++) {
      const w = weights[j - s + radius];
      sx += rawX[j] * w;
      sy += rawY[j] * w;
      sz += rawZ[j] * w;
      wSum += w;
    }
    smX[s] = sx / wSum;
    smY[s] = sy / wSum;
    smZ[s] = sz / wSum;
  }

  function sampleGuide(t) {
    const fIdx = clamp(t / sampleStep, 0, totalSamples - 1.0001);
    const i0 = Math.floor(fIdx);
    const frac = fIdx - i0;
    return {
      x: smX[i0] + (smX[i0 + 1] - smX[i0]) * frac,
      y: smY[i0] + (smY[i0 + 1] - smY[i0]) * frac,
      z: smZ[i0] + (smZ[i0 + 1] - smZ[i0]) * frac,
    };
  }

  function evaluateCamera3d(t) {
    const gNow = sampleGuide(t);
    const gAhead = sampleGuide(t + 0.48);
    const gPrev = sampleGuide(Math.max(0, t - 0.30));

    // Smooth forward direction along the 3D canyon spline (normalized horizontal-dominant vector)
    let fx = gAhead.x - gPrev.x;
    let fy = (gAhead.y - gPrev.y) * 0.45;
    let fz = gAhead.z - gPrev.z;
    const fLen = Math.hypot(fx, fy, fz) || 1;
    fx /= fLen; fy /= fLen; fz /= fLen;

    // Lateral banking roll proportional to horizontal steering curvature
    const gFar = sampleGuide(t + 1.15);
    const turnRate = (gFar.x - 2 * gAhead.x + gNow.x);
    const bankRoll = clamp(-turnRate * 0.042, -0.085, 0.085);

    // Cinema Drone Chase Position: trailing 8.5m behind & elevated 4.55m above the marble path!
    // Keeps ball rock-solid inside safe cinema zone across both melodic ballads AND rapid-fire rap verses!
    const trailDist = 8.5;
    const liftY = 4.55;
    const eye = [
      gNow.x - fx * trailDist,
      gNow.y - fy * trailDist + liftY,
      gNow.z - fz * trailDist,
    ];
    const target = [
      gAhead.x,
      gAhead.y - 0.52,
      gAhead.z - 1.4,
    ];
    const up = [Math.sin(bankRoll), Math.cos(bankRoll), 0];

    return {
      eye,
      target,
      up,
      fovDeg: 50,
      bankRoll,
      forward: [fx, fy, fz],
    };
  }

  function evaluateCompanion3d(t) {
    for (const ct of companionTracks3d) {
      if (t >= ct.t0 && t <= ct.t1) {
        for (const seg of ct.segments) {
          if (t >= seg.t0 && t <= seg.t1 + 0.001) {
            const dt = Math.max(0, t - seg.t0);
            return {
              x: seg.x0 + seg.vx * dt,
              y: seg.y0 + seg.vy0 * dt + 0.5 * seg.gravity * dt * dt,
              z: seg.z0 + seg.vz * dt,
              active: true,
            };
          }
        }
      }
    }
    return null;
  }

  return {
    gravity3d: GRAVITY_3D,
    nodes,
    bridges3d,
    archways,
    climaxEvents,
    companionTracks3d,
    evaluateBallRaw3d,
    evaluateCamera3d,
    evaluateCompanion3d,
    stats: {
      totalHits: n,
      exactHits: n, // 100% exact 3D ballistic parabolas + smooth 3D Cubic Bezier bridges!
      fallbackHits: 0,
      backtracks: 0,
      climaxCount: climaxEvents.length,
      archwayCount: archways.length,
      companionTrackCount: companionTracks3d.length,
      totalZDepth: Math.abs(nodes[n - 1].z - nodes[0].z),
      exactRate: 1.0,
    },
  };
}
