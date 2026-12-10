/**
 * V8.0 S8 Orbital Polyrhythm Celestial Astrolabe Physics Engine (`orbitalPolyrhythmSolver.js`).
 *
 * A brand-new 6th spatial physics paradigm — 3D Sacred-Geometry Celestial Astrolabe:
 *  - Concentric precision-engraved satin-brass harmonic orbits in the XZ plane (R = 2.65m, 4.30m, 5.95m).
 *  - Each musical beat strikes a faceted Cut-Sapphire & Gold Star-Node on its harmonic ring, advancing
 *    by golden/pentagram star-polygon intervals (108°..156°) so every flight traces a bold geometric chord
 *    (>= 3.2m) across the astrolabe without recent node collisions.
 *  - Musical breaths (> 1.25s) glide smoothly along the circular brass Outer Orbital Rail (Keplerian orbit!).
 *  - Every chord leaves a persistent luminous Constellation Beam (fading over 14s) weaving an ever-evolving
 *    Sacred-Geometry Star Mandala across the dark obsidian celestial dial!
 *  - At chorus climax (acoustic peak vocal/melody drop), a 180° Point-Symmetric 18K Gold Companion Star
 *    splits off and mirrors every chord antipodally for 10.5s, completing a hypnotic symmetrical Mandala!
 */

import { detectAcousticClimaxEvents } from '../planner/highlightDetector.js';
import { isPlayableGlyphToken } from '../audio/lyricTokenizer.js';

export const ASTROLABE_RINGS = [2.65, 4.30, 5.95]; // Inner (treble), Mid (melody), Outer (bass/accent)
export const ASTROLABE_OUTER_GIMBAL_R = 6.42;
export const ORBITAL_BALL_R = 0.28;

const GOLDEN_ANGLE = 2.399963229728653; // ~137.508°

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function normalizeAngle(a) {
  let x = a % (Math.PI * 2);
  if (x < 0) x += Math.PI * 2;
  return x;
}

function shortestAngleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Solve full-song 3D Orbital Polyrhythm Astrolabe choreography.
 */
export function solveOrbitalPolyrhythmTrajectory({
  hits = [],
  duration = 60,
  lyrics = [],
  climaxGapSec = 18,
  climaxHoldSec = 12.5,
  companionDurSec = 10.5,
}) {
  const safeHits = hits.length > 0
    ? hits
    : [{ time: 3.0, strength: 0.8, pitchNorm: 0.5, midi: 64, isStrong: true, char: null }];

  const n = safeHits.length;

  // 1. V10.0 Universal Acoustic & Structural Chorus Climax Detection (ZERO hardcoded song regexes!)
  const climaxHitIndices = new Set();
  const lyricClimaxTimes = detectAcousticClimaxEvents({
    hits: safeHits,
    lyrics,
    duration,
    minGapSec: climaxGapSec,
    maxEvents: 8,
  }).map((c) => c.time);
  for (const ct of lyricClimaxTimes) {
    let bestIdx = -1;
    let bestDiff = 2.4;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(safeHits[i].time - ct);
      if (d < bestDiff) { bestDiff = d; bestIdx = i; }
    }
    if (bestIdx >= 0) climaxHitIndices.add(bestIdx);
  }
  if (climaxHitIndices.size === 0 && n > 12) {
    // Fallback: densest strong beat in 38%..72% of song
    let bestIdx = Math.floor(n * 0.45);
    let bestScore = -1;
    for (let i = Math.floor(n * 0.35); i < Math.floor(n * 0.75); i++) {
      const s = (safeHits[i].strength ?? 0.6) + (safeHits[i].isStrong ? 0.5 : 0);
      if (s > bestScore) { bestScore = s; bestIdx = i; }
    }
    climaxHitIndices.add(bestIdx);
  }

  // 2. Place Star-Nodes along the 3 concentric harmonic orbits with zero nearby crowding & bold chord spans!
  const nodes = [];
  let prevTheta = -Math.PI * 0.35;
  let prevRingIdx = 2;
  let prevMidi = safeHits[0].midi ?? 64;

  // Candidate sacred-geometry step angles (pentagram 144°, golden 137.5°, 126°, 154°, 114°, 164°, -137.5°...)
  const STEP_CANDIDATES = [
    GOLDEN_ANGLE,
    (144 * Math.PI) / 180,
    (128 * Math.PI) / 180,
    (155 * Math.PI) / 180,
    (114 * Math.PI) / 180,
    (166 * Math.PI) / 180,
    -GOLDEN_ANGLE,
    -(144 * Math.PI) / 180,
    -(124 * Math.PI) / 180,
    (96 * Math.PI) / 180,
    -(96 * Math.PI) / 180,
  ];

  for (let i = 0; i < n; i++) {
    const h = safeHits[i];
    const pitchNorm = h.pitchNorm ?? 0.5;
    const midi = h.midi ?? 64;
    const dtPrev = i > 0 ? h.time - safeHits[i - 1].time : 1.0;
    const isClimax = climaxHitIndices.has(i);
    const isOrbitalArrival = i > 0 && dtPrev > 1.25;

    // Preferred harmonic ring by musical register & structural accent
    let prefRing = 1;
    if (isClimax || isOrbitalArrival) prefRing = 2;
    else if (pitchNorm >= 0.66) prefRing = 0;
    else if (pitchNorm <= 0.30 || (h.isStrong && i % 2 === 0)) prefRing = 2;
    else prefRing = (i % 3 === 0 && prevRingIdx === 1) ? 2 : 1;

    const ringOrder = [prefRing, (prefRing + 1) % 3, (prefRing + 2) % 3];
    const pitchJitter = clamp((midi - prevMidi) * 0.065, -0.32, 0.32);

    let chosen = null;
    if (i === 0) {
      const r = ASTROLABE_RINGS[2];
      chosen = { ringIdx: 2, radius: r, theta: prevTheta, x: r * Math.cos(prevTheta), z: r * Math.sin(prevTheta) };
    } else {
      const prevNode = nodes[i - 1];
      let bestCand = null;
      let bestScore = -1e9;

      for (let rRank = 0; rRank < ringOrder.length; rRank++) {
        const ringIdx = ringOrder[rRank];
        const radius = ASTROLABE_RINGS[ringIdx];
        for (let sIdx = 0; sIdx < STEP_CANDIDATES.length; sIdx++) {
          const step = STEP_CANDIDATES[sIdx] + (sIdx === 0 ? pitchJitter : 0);
          const theta = normalizeAngle(prevTheta + step);
          const x = radius * Math.cos(theta);
          const z = radius * Math.sin(theta);

          const chordLen = Math.hypot(x - prevNode.x, z - prevNode.z);
          if (chordLen < 3.15) continue;

          // Check minimum distance to all active nodes within the previous 6.0s window
          let minRecentDist = 999;
          for (let k = i - 1; k >= 0; k--) {
            if (h.time - nodes[k].time > 6.2) break;
            const d = Math.hypot(x - nodes[k].x, z - nodes[k].z);
            if (d < minRecentDist) minRecentDist = d;
          }

          let score = 0;
          score -= rRank * 18;
          score -= sIdx * 4.5;
          if (minRecentDist < 1.08) score -= 500 + (1.08 - minRecentDist) * 400;
          else if (minRecentDist < 1.55) score -= (1.55 - minRecentDist) * 45;
          else score += 28;

          // Favor sweeping dramatic cross-astrolabe chords (5.0..9.8m)
          score -= Math.abs(chordLen - 7.4) * 3.0;
          // Mild reward for alternating across different rings for concentric depth
          if (ringIdx !== prevRingIdx) score += 14;

          if (score > bestScore) {
            bestScore = score;
            bestCand = { ringIdx, radius, theta, x, z, chordLen };
          }
        }
      }

      if (!bestCand) {
        const radius = ASTROLABE_RINGS[2];
        const theta = normalizeAngle(prevTheta + GOLDEN_ANGLE);
        bestCand = { ringIdx: 2, radius, theta, x: radius * Math.cos(theta), z: radius * Math.sin(theta) };
      }
      chosen = bestCand;
    }

    const tokenGlyph = h.char ?? h.word ?? h.token ?? null;
    const hasGlyph = isPlayableGlyphToken(tokenGlyph);
    const mechKind = isClimax
      ? 'astrolabeNexus'
      : hasGlyph
        ? 'starGlyphNode'
        : chosen.ringIdx === 0
          ? 'prismPin'
          : 'brassBellNode';

    nodes.push({
      id: i,
      time: h.time,
      ringIdx: chosen.ringIdx,
      radius: chosen.radius,
      theta: chosen.theta,
      x: chosen.x,
      y: 0.0,
      z: chosen.z,
      strength: h.strength ?? 0.65,
      pitchNorm,
      midi,
      isStrong: Boolean(h.isStrong),
      isClimaxTrigger: isClimax,
      char: tokenGlyph,
      mechKind,
    });

    prevTheta = chosen.theta;
    prevRingIdx = chosen.ringIdx;
    prevMidi = midi;
  }

  // 3. Build exact continuous 3D Segments (Intro Orbital Entry -> Star-Chords & Breath Orbits -> Outro Orbit)
  const segments = [];
  const chords = [];

  // Intro orbital sweep into hit[0]
  const firstNode = nodes[0];
  const introStartT = 0;
  const introEndT = firstNode.time;
  const introSweepRad = clamp(introEndT * 0.55, 0.85, 2.4);
  segments.push({
    type: 'orbit',
    t0: introStartT,
    t1: introEndT,
    r0: ASTROLABE_RINGS[2],
    r1: firstNode.radius,
    theta0: firstNode.theta - introSweepRad,
    theta1: firstNode.theta,
    lift: 0.22,
  });

  // Main musical segments
  for (let i = 0; i < n - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dt = Math.max(0.05, b.time - a.time);

    if (dt > 1.25) {
      // Smooth Keplerian circular orbital glide along the concentric brass ring during breaths/interludes!
      let dTheta = shortestAngleDiff(a.theta, b.theta);
      // Ensure graceful visible sweep (>= 80°) along the ring
      if (Math.abs(dTheta) < 1.35) {
        dTheta += (dTheta >= 0 ? 1 : -1) * Math.PI * 2;
      }
      // Cap total angular velocity to dignified celestial tempo
      const maxSweep = clamp(dt * 1.15, 1.5, Math.PI * 1.85);
      if (Math.abs(dTheta) > maxSweep) {
        dTheta = Math.sign(dTheta) * maxSweep;
      }
      // Adjust exact ending theta so endpoint matches b.theta mod 2pi cleanly
      const exactDiff = shortestAngleDiff(a.theta, b.theta);
      const turns = Math.round((dTheta - exactDiff) / (Math.PI * 2));
      const finalDTheta = exactDiff + turns * Math.PI * 2;
      const effDTheta = Math.abs(finalDTheta) < 0.85 ? finalDTheta + Math.PI * 2 : finalDTheta;

      segments.push({
        type: 'orbit',
        t0: a.time,
        t1: b.time,
        r0: a.radius,
        r1: b.radius,
        theta0: a.theta,
        theta1: a.theta + effDTheta,
        lift: 0.16,
      });
    } else {
      // Crisp Zero-Gravity Celestial Star-Chord flight with graceful parabolic +Y hover arc!
      const chordLen = Math.hypot(b.x - a.x, b.z - a.z);
      const arcLift = clamp(0.38 + dt * 0.95 + chordLen * 0.04, 0.48, 1.45);
      segments.push({
        type: 'chord',
        t0: a.time,
        t1: b.time,
        x0: a.x,
        z0: a.z,
        x1: b.x,
        z1: b.z,
        arcLift,
        fromIdx: i,
        toIdx: i + 1,
      });
      chords.push({
        id: chords.length,
        t0: a.time,
        t1: b.time,
        x0: a.x,
        z0: a.z,
        x1: b.x,
        z1: b.z,
        arcLift,
        pitchNorm: b.pitchNorm,
        isStrong: b.isStrong || a.isStrong,
        isClimax: a.isClimaxTrigger || b.isClimaxTrigger,
        chordLen,
      });
    }
  }

  // Outro graceful orbital decay
  const lastNode = nodes[n - 1];
  const outroDur = Math.max(0.8, duration - lastNode.time);
  segments.push({
    type: 'orbit',
    t0: lastNode.time,
    t1: duration + 0.5,
    r0: lastNode.radius,
    r1: ASTROLABE_RINGS[2],
    theta0: lastNode.theta,
    theta1: lastNode.theta + clamp(outroDur * 0.45, 0.7, 2.2),
    lift: 0.18,
  });

  // 4. Build Climax Events & 180° Point-Symmetric Twin Mandala Companion Windows!
  const climaxEvents = [];
  const companionWindows = [];
  for (const cIdx of climaxHitIndices) {
    const nd = nodes[cIdx];
    if (!nd) continue;
    const t0 = nd.time;
    const t1 = Math.min(duration - 1.0, t0 + companionDurSec);
    climaxEvents.push({
      hitIndex: cIdx,
      time: t0,
      wx: nd.x,
      wy: nd.y,
      wz: nd.z,
      kind: 'mandala-eclipse',
    });

    // Collect antipodal mirror nodes for all beats during the climax Mandala window
    const mirrorNodes = [];
    for (let k = cIdx; k < n; k++) {
      if (nodes[k].time > t1) break;
      mirrorNodes.push({
        id: `mirror-${cIdx}-${k}`,
        time: nodes[k].time,
        x: -nodes[k].x,
        y: 0,
        z: -nodes[k].z,
        ringIdx: nodes[k].ringIdx,
        radius: nodes[k].radius,
        strength: nodes[k].strength,
      });
    }
    companionWindows.push({
      t0,
      t1,
      nodes: mirrorNodes,
    });
  }

  // 5. Continuous Ball Evaluator (binary-searched segment lookup)
  function evaluateBall(t) {
    const time = clamp(t, 0, duration);
    let lo = 0;
    let hi = segments.length - 1;
    let seg = segments[0];
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const s = segments[mid];
      if (time < s.t0) hi = mid - 1;
      else if (time > s.t1) lo = mid + 1;
      else { seg = s; break; }
    }

    const dt = Math.max(0.001, seg.t1 - seg.t0);
    const u = clamp((time - seg.t0) / dt, 0, 1);

    if (seg.type === 'chord') {
      const x = seg.x0 + (seg.x1 - seg.x0) * u;
      const z = seg.z0 + (seg.z1 - seg.z0) * u;
      const y = Math.sin(Math.PI * u) * seg.arcLift + ORBITAL_BALL_R;
      const vx = (seg.x1 - seg.x0) / dt;
      const vz = (seg.z1 - seg.z0) / dt;
      const vy = (Math.cos(Math.PI * u) * Math.PI * seg.arcLift) / dt;
      return {
        x, y, z, vx, vy, vz,
        mode: 'chord',
        u,
        roll: time * 7.5,
      };
    }

    // Smooth circular/spiral orbital rail glide (smoothstep radius interpolation)
    const easeR = u * u * (3 - 2 * u);
    const r = seg.r0 + (seg.r1 - seg.r0) * easeR;
    const theta = seg.theta0 + (seg.theta1 - seg.theta0) * u;
    const x = r * Math.cos(theta);
    const z = r * Math.sin(theta);
    const y = ORBITAL_BALL_R + Math.sin(Math.PI * u) * (seg.lift ?? 0.16);
    const omega = (seg.theta1 - seg.theta0) / dt;
    const vx = -r * Math.sin(theta) * omega;
    const vz = r * Math.cos(theta) * omega;
    return {
      x, y, z, vx, vy: 0, vz,
      mode: 'orbit',
      u,
      roll: time * 5.2,
    };
  }

  // 6. 180° Point-Symmetric Gold Mirror Companion Evaluator (Active during Chorus Mandala!)
  function evaluateCompanion(t) {
    for (const cw of companionWindows) {
      if (t >= cw.t0 && t <= cw.t1) {
        const b = evaluateBall(t);
        const dtStart = t - cw.t0;
        const dtEnd = cw.t1 - t;
        // Smooth emerge from main star at t0 and re-merge at t1
        const spread = clamp(dtStart / 0.45, 0, 1) * clamp(dtEnd / 0.65, 0, 1);
        const sEase = spread * spread * (3 - 2 * spread);
        // Lerp from +pos -> -pos (180° point-symmetric Mandala mirror!)
        const mix = 1 - 2 * sEase; // +1 at start -> -1 full antipodal mirror -> +1 at end
        return {
          x: b.x * mix,
          y: b.y,
          z: b.z * mix,
          vx: b.vx * mix,
          vy: b.vy,
          vz: b.vz * mix,
          alpha: clamp(dtStart / 0.25, 0, 1) * clamp(dtEnd / 0.45, 0, 1),
          active: true,
        };
      }
    }
    return null;
  }

  // 7. Majestic Elevated 3D Astrolabe Orbital Camera Evaluator
  function evaluateCamera3d(t, stage = { aspect: '9:16' }) {
    const ball = evaluateBall(t);

    // Smooth climax intensity envelope (gentle dramatic zoom-in + steeper Mandala overhead view!)
    let climaxMix = 0;
    const holdPlateau = Math.max(4.0, climaxHoldSec - 3.0);
    for (const ev of climaxEvents) {
      const dt = t - ev.time;
      if (dt >= -0.2 && dt < climaxHoldSec) {
        const rise = clamp((dt + 0.2) / 1.4, 0, 1);
        const fall = dt > holdPlateau ? clamp(1 - (dt - holdPlateau) / 3.0, 0, 1) : 1;
        const v = rise * rise * (3 - 2 * rise) * fall * fall * (3 - 2 * fall);
        if (v > climaxMix) climaxMix = v;
      }
    }

    const isPortrait = stage?.aspect !== '16:9';
    // V9.0 Luxury Watchmaking 3/4 Oblique Macro Camera (~43°..48° elevation -> reveals full 3D brass & marble bevel thickness!)
    const baseDist = isPortrait ? 31.8 : 19.6;
    const dist = baseDist - climaxMix * (isPortrait ? 2.2 : 1.4);
    const elevRad = (isPortrait ? 0.76 : 0.70) + climaxMix * 0.08;
    const azimRad = -0.38 + t * 0.055;

    // Gentle 7% gaze lean toward active star-marble while keeping sculpted horology bench dead-centered
    const targetX = ball.x * 0.07;
    const targetY = -0.32;
    const targetZ = ball.z * 0.07;

    const horizR = dist * Math.cos(elevRad);
    const eyeX = targetX + horizR * Math.sin(azimRad);
    const eyeY = targetY + dist * Math.sin(elevRad);
    const eyeZ = targetZ + horizR * Math.cos(azimRad);

    return {
      eye: [eyeX, eyeY, eyeZ],
      target: [targetX, targetY, targetZ],
      up: [0, 1, 0],
      fovDeg: isPortrait ? 46 : 40,
      climaxMix,
    };
  }

  const avgChordLen = chords.length > 0
    ? chords.reduce((acc, c) => acc + c.chordLen, 0) / chords.length
    : 0;
  const minChordLen = chords.length > 0
    ? Math.min(...chords.map((c) => c.chordLen))
    : 0;

  return {
    nodes,
    segments,
    chords,
    climaxEvents,
    companionWindows,
    evaluateBall,
    evaluateCompanion,
    evaluateCamera3d,
    physicsStats: {
      totalHits: n,
      exactHits: n,
      fallbackHits: 0,
      exactRate: 1.0,
      chordCount: chords.length,
      avgChordLen,
      minChordLen,
      climaxCount: climaxEvents.length,
      companionTrackCount: companionWindows.length,
    },
  };
}
