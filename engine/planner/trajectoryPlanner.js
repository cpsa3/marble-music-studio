/**
 * V3 True-Physics & Lyric-Directed Scene Layout Planner.
 *
 * Replaces fake velocity-warping analytical parabolas with `solveNewtonianTrajectory`
 * (strict gravity + real vector elastic reflection + 120Hz tunneling check + rewind_back),
 * combined with exact-second lyric cues, mid-song curved staff bridges, 2-line editorial
 * lyric cards (with optional per-character SOFA highlight!), and edge-bleed hero stickers.
 */

import { getTheme, buildStoryboardCues, sampleStoryboardAtTime } from './themes.js';
import {
  LYRIC_CREDIT_RE,
  hasCjkOrKanaOrHangul,
  isPlayableGlyphToken,
  splitPoeticLines,
  measureVisualCharUnits,
  bindLineTimings,
  deriveArchPlaqueTexts,
} from '../audio/lyricTokenizer.js';
import { solveNewtonianTrajectory, WORLD_WIDTH, MARBLE_RADIUS } from '../physics/physicsSolver.js';
import { solveHorizontalRunnerTrajectory } from '../physics/horizontalRunnerSolver.js';
import { solveTerracedCascadeTrajectory } from '../physics/terracedCascadeSolver.js';
import { solveAtelierPendulumTrajectory } from '../physics/atelierPendulumSolver.js';
import { solveCoaster3dTrajectory, project3dPointToScreen, MARBLE_R3D } from '../physics/coaster3dSolver.js';
import {
  solveOrbitalPolyrhythmTrajectory,
  ASTROLABE_RINGS,
  ASTROLABE_OUTER_GIMBAL_R,
  ORBITAL_BALL_R,
} from '../physics/orbitalPolyrhythmSolver.js';
import { resolveGenerationProfile } from '../config/modeRegistry.js';
import {
  CAMERA_V5,
  CAMERA_RIGS,
  getCameraRig,
  computeCameraPose,
  projectWorldPxToScreen,
} from '../render/cameraRigs.js';

export {
  WORLD_WIDTH,
  MARBLE_RADIUS,
  CAMERA_V5,
  CAMERA_RIGS,
  getCameraRig,
  computeCameraPose,
  projectWorldPxToScreen,
  project3dPointToScreen,
  MARBLE_R3D,
};
export const VIEW_HEIGHT = 1920;

function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getObstacleMetrics(type) {
  switch (type) {
    case 'xylophone':        return { contactOffset: 27, blockRadius: 72, clearance: 92, maxVisualTilt: 0.44, isBar: true };
    case 'chopinKey':        return { contactOffset: 27, blockRadius: 72, clearance: 92, maxVisualTilt: 0.44, isBar: true };
    case 'porcelainBar':     return { contactOffset: 27, blockRadius: 76, clearance: 96, maxVisualTilt: 0.42, isBar: true };
    case 'drum':             return { contactOffset: 22, blockRadius: 64, clearance: 80, maxVisualTilt: 0.34 };
    case 'porcelain':        return { contactOffset: 54, blockRadius: 64, clearance: 84, maxVisualTilt: 0.26 };
    case 'koiBowl':          return { contactOffset: 56, blockRadius: 66, clearance: 86, maxVisualTilt: 0.24 };
    case 'fan':              return { contactOffset: 44, blockRadius: 66, clearance: 86, maxVisualTilt: 0.28 };
    case 'peony':            return { contactOffset: 48, blockRadius: 64, clearance: 82, maxVisualTilt: 0.24 };
    case 'lotus':            return { contactOffset: 48, blockRadius: 64, clearance: 82, maxVisualTilt: 0.26 };
    case 'moon':             return { contactOffset: 48, blockRadius: 64, clearance: 82, maxVisualTilt: 0.24 };
    case 'oilUmbrella':      return { contactOffset: 46, blockRadius: 68, clearance: 86, maxVisualTilt: 0.26 };
    case 'nocturneUmbrella': return { contactOffset: 48, blockRadius: 68, clearance: 86, maxVisualTilt: 0.26 };
    case 'flower':       return { contactOffset: 48, blockRadius: 62, clearance: 78, maxVisualTilt: 0.24 };
    case 'cloud':        return { contactOffset: 50, blockRadius: 68, clearance: 86, maxVisualTilt: 0.22 };
    case 'umbrella':     return { contactOffset: 54, blockRadius: 68, clearance: 84, maxVisualTilt: 0.26 };
    case 'heart':        return { contactOffset: 40, blockRadius: 62, clearance: 76, maxVisualTilt: 0.24 };
    case 'strawberry':   return { contactOffset: 46, blockRadius: 60, clearance: 76, maxVisualTilt: 0.24 };
    case 'butterfly':    return { contactOffset: 44, blockRadius: 64, clearance: 84, maxVisualTilt: 0.24 };
    case 'tomato':       return { contactOffset: 48, blockRadius: 62, clearance: 78, maxVisualTilt: 0.24 };
    default:             return { contactOffset: 34, blockRadius: 64, clearance: 80, maxVisualTilt: 0.36 };
  }
}

function evalCubicBezier(p0, p1, p2, p3, u) {
  const m = 1 - u;
  const m2 = m * m;
  const u2 = u * u;
  return {
    x: m2 * m * p0.x + 3 * m2 * u * p1.x + 3 * m * u2 * p2.x + u2 * u * p3.x,
    y: m2 * m * p0.y + 3 * m2 * u * p1.y + 3 * m * u2 * p2.y + u2 * u * p3.y,
  };
}

function evalCubicBezierTangent(p0, p1, p2, p3, u) {
  const m = 1 - u;
  return {
    x: 3 * m * m * (p1.x - p0.x) + 6 * m * u * (p2.x - p1.x) + 3 * u * u * (p3.x - p2.x),
    y: 3 * m * m * (p1.y - p0.y) + 6 * m * u * (p2.y - p1.y) + 3 * u * u * (p3.y - p2.y),
  };
}

export function buildScenePlan({
  duration,
  hits,
  lyrics = [],
  themeId = 'botanical-summer',
  themeOverride = null,
  lineBreaks = null,
  gravity = 2400,
  seed = 202607,
  title = 'Untitled Track',
  artist = '',
  mode = 'vertical-cascade',
  aspect = null,
  backdropStyle = null,
  carrierType = null,
  chartTracks = null,
}) {
  const profile = resolveGenerationProfile({ mode, aspect, backdropStyle, carrierType });
  const theme = getTheme(themeId, themeOverride);
  const effectiveLineBreaks = lineBreaks || themeOverride?.lineBreaks || null;
  const cues = buildStoryboardCues(theme, lyrics, duration);
  const rng = createRng(seed);

  const rawHits = hits && hits.length > 0
    ? hits
    : [{ time: 3.6, strength: 0.8, pitchNorm: 0.5, isStrong: true }];

  const bridgeMinTime = duration > 18 ? 3.45 : 0.9;
  const afterBridge = rawHits.filter((h) => h.time >= bridgeMinTime);
  const safeHits = afterBridge.length >= 3 ? afterBridge : rawHits;

  const interludeTimes = cues.filter((c) => c.isInterlude).map((c) => c.startTime);

  const isHorizontalRunner = profile.physicsStrategy === 'horizontal-runner';
  const isTerracedV7 = profile.physicsStrategy === 'terraced-cascade';
  const isAtelierV7 = profile.physicsStrategy === 'atelier-pendulum';
  const isCoaster3d = profile.physicsStrategy === 'coaster-3d';
  const isOrbitalAstrolabe = profile.physicsStrategy === 'orbital-polyrhythm';
  const stage = profile.stage;

  // V8.0/V9.0: Dedicated 3D Orbital Polyrhythm Branch (S8 Mechanical Astrolabe + S5 Rain-Lotus Mirror Pond!)
  if (isOrbitalAstrolabe) {
    const isRainLotus = profile.rendererKind === 'rain-lotus-mirror';
    const solvedOrb = solveOrbitalPolyrhythmTrajectory({
      hits: safeHits,
      duration,
      lyrics,
      ...(isRainLotus ? { climaxGapSec: 15.0, climaxHoldSec: 18.2, companionDurSec: 11.5 } : {}),
    });

    const obstaclesOrb = solvedOrb.nodes.map((nd, idx) => {
      const cueState = sampleStoryboardAtTime(cues, nd.time);
      const palette = cueState.chapter.palette;
      const color = palette[Math.abs(nd.midi ?? idx) % palette.length];
      return {
        id: idx,
        time: nd.time,
        type: nd.ringIdx === 0 ? 'porcelainBar' : 'porcelain',
        mechKind: nd.mechKind,
        char: nd.char,
        wx: nd.x,
        wy: nd.y,
        wz: nd.z,
        ringIdx: nd.ringIdx,
        radius: nd.radius,
        theta: nd.theta,
        // Projected stereo-pan proxy for ASMR Foley synthesizer (`0..1080` width)
        x: Math.max(80, Math.min(1000, 540 + nd.x * 74)),
        y: Math.max(80, Math.min(1840, 960 + nd.z * 74)),
        strength: nd.strength,
        pitchNorm: nd.pitchNorm,
        midi: nd.midi,
        isStrong: nd.isStrong,
        isClimaxTrigger: nd.isClimaxTrigger,
        color,
      };
    });

    // Build multilingual aligned HUD Karaoke Lyrics
    const vocalHitsOrb = safeHits.filter(
      (h) => h.source === 'vocal' && isPlayableGlyphToken(h.char ?? h.word ?? h.token)
    );
    const hasLabeledOrb = vocalHitsOrb.length > 0;
    const vocalCursorOrb = { index: 0 };
    const placedLyricsOrb = [];

    for (let i = 0; i < lyrics.length; i++) {
      const line = lyrics[i];
      if (line.time > duration + 0.5) continue;
      if (line.time < 1.5 && title && line.text.includes(title)) continue;
      const isCredit = LYRIC_CREDIT_RE.test(line.text.trim());
      const cueState = sampleStoryboardAtTime(cues, line.time);
      const linesArr = isCredit ? [line.text.trim()] : splitPoeticLines(line.text, effectiveLineBreaks);
      const nextLineTime = i + 1 < lyrics.length ? lyrics[i + 1].time : duration;

      const charTimings = isCredit
        ? null
        : bindLineTimings({
            linesArr,
            lineTime: line.time,
            nextLineTime,
            vocalHits: vocalHitsOrb,
            allHits: safeHits,
            cursorRef: vocalCursorOrb,
            hasLabeledVocalHits: hasLabeledOrb,
          });

      const firstCharT = charTimings?.[0]?.[0]?.t0 ?? line.time;
      const lastRow = charTimings?.[charTimings.length - 1];
      const lastCharT = lastRow?.[lastRow.length - 1]?.t0 ?? Math.min(nextLineTime, line.time + 4.8);
      const lyricStartT = Math.min(line.time, firstCharT);
      const lyricEndT = charTimings
        ? Math.max(lyricStartT + 0.5, Math.min(nextLineTime, lastCharT + 0.55))
        : Math.max(lyricStartT + 0.5, Math.min(nextLineTime, line.time + 4.8));

      placedLyricsOrb.push({
        id: `lyric-${i}`,
        time: lyricStartT,
        endTime: lyricEndT,
        text: line.text,
        lines: linesArr,
        highlightColor: cueState.chapter.highlightColor,
        karaokeColor: '#76d8ff',
        charTimings,
        isCredit,
        hudMode: true,
      });
    }

    return {
      profile,
      mode: profile.mode,
      stage,
      isOrbitalAstrolabe: true,
      title,
      artist,
      duration,
      themeId,
      theme,
      cues,
      gravity: 0,
      physicsStats: solvedOrb.physicsStats,
      astrolabeRings: ASTROLABE_RINGS,
      astrolabeOuterGimbalR: ASTROLABE_OUTER_GIMBAL_R,
      orbitalBallR: ORBITAL_BALL_R,
      obstacles: obstaclesOrb,
      bridges: [],
      segments: solvedOrb.segments,
      chords: solvedOrb.chords,
      climaxEvents: solvedOrb.climaxEvents,
      companionWindows: solvedOrb.companionWindows,
      lyrics: placedLyricsOrb,
      stickers: [],
      evaluateBall(t) {
        const b = solvedOrb.evaluateBall(t);
        const camPose = solvedOrb.evaluateCamera3d(t, stage);
        return { ...b, cameraPose3d: camPose };
      },
      evaluateCamera3d(t) {
        return solvedOrb.evaluateCamera3d(t, stage);
      },
      evaluateCompanion: solvedOrb.evaluateCompanion,
      getChapterInfo(t) {
        return sampleStoryboardAtTime(cues, t);
      },
    };
  }

  // V7 Edition 3: Dedicated True XYZ 3D Depth Spiral Roller-Coaster + FPV Drone Branch!
  if (isCoaster3d) {
    const plaqueTexts = deriveArchPlaqueTexts({ title, theme, themeOverride });
    const solved3d = solveCoaster3dTrajectory({
      hits: safeHits,
      duration,
      lyrics,
      staggerLanes: profile.rendererKind === 'cyber-voxel-coaster',
      plaqueTexts,
    });

    // Build obstacle records compatible with both `coaster3dRenderer.js` (wx, wy, wz) AND `synth_foley.py` (x, type, strength)!
    const obstacles3d = solved3d.nodes.map((nd, idx) => {
      const cueState = sampleStoryboardAtTime(cues, nd.time);
      const palette = cueState.chapter.palette;
      const color = palette[Math.abs(nd.midi ?? idx) % palette.length];
      return {
        id: idx,
        time: nd.time,
        type: nd.mechKind === 'guzhengDeck' ? 'porcelainBar' : 'porcelain',
        mechKind: nd.mechKind,
        char: nd.char,
        wx: nd.x,
        corridorX: nd.corridorX ?? nd.x,
        lane: nd.lane ?? 0,
        wy: nd.y,
        wz: nd.z,
        yaw: nd.yaw,
        platformRadius: nd.platformRadius,
        // Projected stereo-pan proxy for ASMR Foley synthesizer (`0..1080` width)
        x: Math.max(80, Math.min(1000, 540 + nd.x * 58)),
        y: -nd.y * 65,
        strength: nd.strength,
        midi: nd.midi,
        isStrong: nd.isStrong,
        isClimaxTrigger: nd.isClimaxTrigger,
        color,
      };
    });

    // Build multilingual aligned HUD Karaoke Lyrics (exact same precision as Edition 1 & 2!)
    const vocalHits3d = safeHits.filter(
      (h) => h.source === 'vocal' && isPlayableGlyphToken(h.char ?? h.word ?? h.token)
    );
    const hasLabeled3d = vocalHits3d.length > 0;
    const vocalCursor3d = { index: 0 };
    const placedLyrics3d = [];

    for (let i = 0; i < lyrics.length; i++) {
      const line = lyrics[i];
      if (line.time > duration + 0.5) continue;
      if (line.time < 1.5 && title && line.text.includes(title)) continue;
      const isCredit = LYRIC_CREDIT_RE.test(line.text.trim());
      const cueState = sampleStoryboardAtTime(cues, line.time);
      const linesArr = isCredit ? [line.text.trim()] : splitPoeticLines(line.text, effectiveLineBreaks);
      const nextLineTime = i + 1 < lyrics.length ? lyrics[i + 1].time : duration;

      const charTimings = isCredit
        ? null
        : bindLineTimings({
            linesArr,
            lineTime: line.time,
            nextLineTime,
            vocalHits: vocalHits3d,
            allHits: safeHits,
            cursorRef: vocalCursor3d,
            hasLabeledVocalHits: hasLabeled3d,
          });

      const firstCharT = charTimings?.[0]?.[0]?.t0 ?? line.time;
      const lastRow = charTimings?.[charTimings.length - 1];
      const lastCharT = lastRow?.[lastRow.length - 1]?.t0 ?? Math.min(nextLineTime, line.time + 4.8);
      const lyricStartT = Math.min(line.time, firstCharT);
      const lyricEndT = charTimings
        ? Math.max(lyricStartT + 0.5, Math.min(nextLineTime, lastCharT + 0.55))
        : Math.max(lyricStartT + 0.5, Math.min(nextLineTime, line.time + 4.8));

      placedLyrics3d.push({
        id: `lyric-${i}`,
        time: lyricStartT,
        endTime: lyricEndT,
        text: line.text,
        lines: linesArr,
        highlightColor: cueState.chapter.highlightColor,
        karaokeColor: theme.karaokeColor || '#1d529e',
        charTimings,
        isCredit,
        hudMode: true,
      });
    }

    return {
      profile,
      mode: profile.mode,
      stage,
      is3dCoaster: true,
      title,
      artist,
      duration,
      themeId,
      theme,
      cues,
      gravity: solved3d.gravity3d,
      physicsStats: solved3d.stats,
      obstacles: obstacles3d,
      bridges: solved3d.bridges3d,
      bridges3d: solved3d.bridges3d,
      archways: solved3d.archways,
      climaxEvents: solved3d.climaxEvents,
      companionTracks3d: solved3d.companionTracks3d,
      lyrics: placedLyrics3d,
      stickers: [],
      evaluateBall(t) {
        const b = solved3d.evaluateBallRaw3d(t);
        const camPose = solved3d.evaluateCamera3d(t);
        return { ...b, cameraPose3d: camPose };
      },
      evaluateCamera3d: solved3d.evaluateCamera3d,
      evaluateCompanion: solved3d.evaluateCompanion3d,
      getChapterInfo(t) {
        return sampleStoryboardAtTime(cues, t);
      },
    };
  }

  // 1. Dispatch Newtonian Physics Solver by Director Mode!
  const getObstacleProps = (t) => {
    const cueState = sampleStoryboardAtTime(cues, t);
    return {
      type: cueState.obstacleType,
      ...getObstacleMetrics(cueState.obstacleType),
    };
  };
  const solved = isHorizontalRunner
    ? solveHorizontalRunnerTrajectory({
        hits: safeHits,
        duration,
        gravity,
        interludeTimes,
        stage,
        getObstacleProps,
      })
    : isTerracedV7
      ? solveTerracedCascadeTrajectory({
          hits: safeHits,
          duration,
          gravity: Math.min(2450, gravity),
          interludeTimes,
          lyrics,
          getObstacleProps,
        })
      : isAtelierV7
        ? solveAtelierPendulumTrajectory({
            hits: safeHits,
            duration,
            gravity: Math.min(2520, gravity),
            lyrics,
            getObstacleProps,
          })
        : solveNewtonianTrajectory({
          hits: safeHits,
          duration,
          gravity,
          interludeTimes,
          getObstacleProps,
        });
  const activeGravity = solved.gravity || gravity;

  const segments = [];
  const bridges = [];
  const obstacles = [];

  // 2. Build opening curved musical-staff bridge + initial freefall drop onto hit[0]
  const firstHitTime = safeHits[0].time;
  const { intro, states } = solved;

  if (firstHitTime > 0.85) {
    const p0 = { x: intro.startX, y: intro.startY };
    const p3 = { x: intro.bridgeEndX, y: intro.bridgeEndY };
    const p1 = intro.isHorizontalRail
      ? { x: p0.x + (p3.x - p0.x) * 0.34, y: p0.y + 42 }
      : { x: p0.x + 190, y: p0.y + 155 };
    const p2 = intro.isHorizontalRail
      ? { x: p0.x + (p3.x - p0.x) * 0.68, y: p3.y + 38 }
      : { x: p3.x - 155, y: p3.y + 56 };
    const bridge = { id: 'bridge-intro', t0: 0, t1: intro.bridgeEndT, p0, p1, p2, p3 };
    bridges.push(bridge);
    segments.push({ type: 'bridge', t0: 0, t1: intro.bridgeEndT, bridge });

    segments.push({
      type: 'arc',
      t0: intro.bridgeEndT,
      t1: firstHitTime,
      x0: intro.bridgeEndX,
      y0: intro.bridgeEndY,
      vx: intro.exitVx,
      vy: intro.exitVyStart,
      gravity: activeGravity,
      hitIndex: 0,
    });
  } else {
    const dt = Math.max(0.15, firstHitTime);
    segments.push({
      type: 'arc',
      t0: 0,
      t1: firstHitTime,
      x0: states[0].x - intro.exitVx * dt,
      y0: states[0].y - 0.5 * activeGravity * dt * dt,
      vx: intro.exitVx,
      vy: 0,
      gravity: activeGravity,
      hitIndex: 0,
    });
  }

  // 3. Assemble exact Newtonian flight segments, mid-song staff bridges, and 3D obstacles
  for (let i = 0; i < safeHits.length; i++) {
    const h = safeHits[i];
    const st = states[i];
    const cueState = sampleStoryboardAtTime(cues, h.time);
    const obsType = cueState.obstacleType;
    const metrics = getObstacleMetrics(obsType);
    const palette = cueState.chapter.palette;

    const pitchBucket = h.midi != null
      ? Math.abs(h.midi) % palette.length
      : (i + Math.floor((h.pitchNorm || 0.5) * palette.length)) % palette.length;

    const centerX = st.x - (MARBLE_RADIUS + metrics.contactOffset) * st.nx;
    const centerY = st.y - (MARBLE_RADIUS + metrics.contactOffset) * st.ny;

    obstacles.push({
      id: i,
      time: h.time,
      midi: h.midi ?? null,
      char: h.char ?? h.word ?? h.token ?? null,
      source: h.source ?? 'vocal',
      type: obsType,
      x: centerX,
      y: centerY,
      hitX: st.x - MARBLE_RADIUS * st.nx,
      hitY: st.y - MARBLE_RADIUS * st.ny,
      nx: st.nx,
      ny: st.ny,
      angle: st.angle,
      restitution: st.restitution,
      color: palette[pitchBucket],
      strength: h.strength ?? 0.78,
      isStrong: Boolean(h.isStrong || st.isDeflector || st.isSpringPad || st.isClimaxTrigger),
      isDeflector: Boolean(st.isDeflector),
      isSpringPad: Boolean(st.isSpringPad),
      mechKind: st.mechKind || obsType,
      isClimaxTrigger: Boolean(st.isClimaxTrigger),
      splashType: cueState.chapter.splash,
      clearance: metrics.clearance,
      // Musical-accent visual breathing: accented syllables pop slightly larger, soft passing notes sit delicately smaller
      scaleSeed: (h.isStrong ? 1.02 : 0.90) + rng() * 0.08,
    });

    if (i < safeHits.length - 1) {
      const nextTime = safeHits[i + 1].time;
      if (st.bridgeToNext) {
        const bInfo = st.bridgeToNext;
        segments.push({
          type: 'arc',
          t0: h.time,
          t1: h.time + bInfo.hopDur,
          x0: st.x,
          y0: st.y,
          vx: st.vxOut,
          vy: st.vyOut,
          gravity: activeGravity,
        });

        const bp0 = bInfo.bridgeStart;
        const bp3 = bInfo.bridgeEnd;
        const dip = bInfo.isHorizontalRail
          ? Math.min(88, Math.max(30, Math.abs(bp3.x - bp0.x) * 0.085))
          : 125;
        const bp1 = { x: bp0.x + (bp3.x - bp0.x) * 0.35, y: bp0.y + dip };
        const bp2 = {
          x: bp0.x + (bp3.x - bp0.x) * 0.68,
          y: bp3.y + (bInfo.isHorizontalRail ? dip * 0.55 : 44),
        };
        const bObj = {
          id: `bridge-${i}`,
          t0: h.time + bInfo.hopDur,
          t1: nextTime - bInfo.dropDur,
          p0: bp0, p1: bp1, p2: bp2, p3: bp3,
        };
        bridges.push(bObj);
        segments.push({ type: 'bridge', t0: bObj.t0, t1: bObj.t1, bridge: bObj });

        segments.push({
          type: 'arc',
          t0: nextTime - bInfo.dropDur,
          t1: nextTime,
          x0: bp3.x,
          y0: bp3.y,
          vx: bInfo.exitVx,
          vy: bInfo.exitVyStart,
          gravity: activeGravity,
          hitIndex: i + 1,
        });
      } else {
        segments.push({
          type: 'arc',
          t0: h.time,
          t1: nextTime,
          x0: st.x,
          y0: st.y,
          vx: st.vxOut,
          vy: st.vyOut,
          gravity: activeGravity,
          hitIndex: i + 1,
        });
      }
    } else if (st.outroCradle) {
      // Graceful closing hop -> curved 3D musical-staff cradle -> peaceful rest!
      const cr = st.outroCradle;
      const hopEndT = h.time + cr.hopDur;
      const glideEndT = Math.min(duration - 1.2, hopEndT + cr.glideDur);
      segments.push({
        type: 'arc',
        t0: h.time,
        t1: hopEndT,
        x0: st.x,
        y0: st.y,
        vx: st.vxOut,
        vy: st.vyOut,
        gravity: activeGravity,
      });

      const cp0 = cr.start;
      const cp3 = cr.end;
      // Graceful wide smiling U-shaped hammock dipping smoothly across the center!
      const cp1 = { x: cp0.x + (cp3.x - cp0.x) * 0.30, y: Math.max(cp0.y, cp3.y) + 125 };
      const cp2 = { x: cp0.x + (cp3.x - cp0.x) * 0.70, y: Math.max(cp0.y, cp3.y) + 115 };
      const bOutro = {
        id: 'bridge-outro',
        t0: hopEndT,
        t1: Math.max(hopEndT + 0.8, glideEndT),
        p0: cp0, p1: cp1, p2: cp2, p3: cp3,
        isClosingCradle: true,
      };
      bridges.push(bOutro);
      segments.push({
        type: 'bridge',
        t0: bOutro.t0,
        t1: bOutro.t1,
        bridge: bOutro,
        easeOut: true,
        stopU: 0.62, // Roll softly into the bottom-center dip of the smiling staff hammock!
      });

      // Compute exact resting marble coordinates in the center dip of the hammock (u = 0.62)
      const restU = 0.62;
      const endPos = evalCubicBezier(cp0, cp1, cp2, cp3, restU);
      const endTan = evalCubicBezierTangent(cp0, cp1, cp2, cp3, restU);
      const tLen = Math.hypot(endTan.x, endTan.y) || 1;
      const nX = endTan.y / tLen;
      const nY = -endTan.x / tLen;
      const sgn = nY < 0 ? 1 : -1;
      segments.push({
        type: 'rest',
        t0: bOutro.t1,
        t1: Math.max(duration + 2.0, bOutro.t1 + 4.0),
        x: endPos.x + sgn * nX * (MARBLE_RADIUS + 7),
        y: endPos.y + sgn * nY * (MARBLE_RADIUS + 7),
      });
    } else {
      // Final exit arc fallback
      segments.push({
        type: 'arc',
        t0: h.time,
        t1: Math.max(duration + 1.5, h.time + 2.2),
        x0: st.x,
        y0: st.y,
        vx: st.vxOut,
        vy: st.vyOut,
        gravity: activeGravity,
      });
    }
  }

  function evaluateBallRaw(t) {
    const clampedT = Math.max(0, t);
    let lo = 0;
    let hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (segments[mid].t1 < clampedT) lo = mid + 1;
      else hi = mid;
    }
    const seg = segments[lo];
    if (seg.type === 'rest') {
      return {
        x: seg.x,
        y: seg.y,
        vx: 0,
        vy: 0,
        onBridge: true,
        isResting: true,
      };
    }
    if (seg.type === 'bridge') {
      const span = Math.max(0.001, seg.t1 - seg.t0);
      const uLinear = Math.max(0, Math.min(1, (clampedT - seg.t0) / span));
      const maxU = seg.stopU ?? 1;
      const u = (seg.easeOut
        ? 1 - Math.pow(1 - uLinear, 3)
        : uLinear * uLinear * 0.35 + uLinear * 0.65) * maxU;
      const pos = evalCubicBezier(seg.bridge.p0, seg.bridge.p1, seg.bridge.p2, seg.bridge.p3, u);
      const tan = evalCubicBezierTangent(seg.bridge.p0, seg.bridge.p1, seg.bridge.p2, seg.bridge.p3, u);
      const len = Math.hypot(tan.x, tan.y) || 1;
      const normalX = tan.y / len;
      const normalY = -tan.x / len;
      const sign = normalY < 0 ? 1 : -1;
      const du = seg.easeOut ? 3 * Math.pow(1 - uLinear, 2) : (0.7 * uLinear + 0.65);
      return {
        x: pos.x + sign * normalX * (MARBLE_RADIUS + 7),
        y: pos.y + sign * normalY * (MARBLE_RADIUS + 7),
        vx: (tan.x / span) * du,
        vy: (tan.y / span) * du,
        onBridge: true,
      };
    }

    const dt = Math.max(0, clampedT - seg.t0);
    return {
      x: seg.x0 + seg.vx * dt,
      y: seg.y0 + seg.vy * dt + 0.5 * seg.gravity * dt * dt,
      vx: seg.vx,
      vy: seg.vy + seg.gravity * dt,
      onBridge: false,
    };
  }

  // 4. Silky-smooth 2D Camera (monotonic camY + dual-filtered horizontal-glide camX) & 3D spin angle
  const sampleStep = 0.05;
  const sampleCount = Math.ceil((duration + 2) / sampleStep) + 1;
  const rawX = new Float32Array(sampleCount);
  const rawY = new Float32Array(sampleCount);
  const rollAngles = new Float32Array(sampleCount);
  let accAngle = 0;

  for (let s = 0; s < sampleCount; s++) {
    const t = s * sampleStep;
    const b = evaluateBallRaw(t);
    rawX[s] = b.x;
    rawY[s] = b.y;
    if (s > 0) {
      const dx = b.x - rawX[s - 1];
      const dy = b.y - rawY[s - 1];
      accAngle += ((dx >= 0 ? 1 : -1) * Math.hypot(dx, dy)) / (MARBLE_RADIUS * 1.05);
    }
    rollAngles[s] = accAngle;
  }

  // Camera trajectories: dispatch between `horizontal-runner` (left-anchored monotonic camX + buoyant camY)
  // and `vertical-cascade` (monotonic camY + dual-filtered horizontal glide camX)
  const camY = new Float32Array(sampleCount);
  const camX = new Float32Array(sampleCount);

  if (isHorizontalRunner) {
    // 1. Buoyant NON-MONOTONIC vertical camera Y (keeps undulating skyline framed above bottom HUD subtitles!)
    const rawCamY = new Float32Array(sampleCount);
    const sigmaYSec = 1.15;
    const winY = Math.round((sigmaYSec * 2.4) / sampleStep);
    const anchorY = stage.height * (stage.ballAnchorY ?? 0.48);
    const yMin = stage.orientation === 'landscape' ? -70 : -110;
    const yMax = stage.orientation === 'landscape' ? 140 : 210;
    for (let s = 0; s < sampleCount; s++) {
      let wSum = 0;
      let ySum = 0;
      const a = Math.max(0, s - winY);
      const b = Math.min(sampleCount - 1, s + winY);
      for (let k = a; k <= b; k++) {
        const dtSec = (k - s) * sampleStep;
        const w = Math.exp(-(dtSec * dtSec) / (2 * sigmaYSec * sigmaYSec));
        wSum += w;
        ySum += rawY[k] * w;
      }
      const targetTop = Math.max(yMin, Math.min(yMax, ySum / wSum - anchorY));
      rawCamY[s] = targetTop;
    }
    const triY = Math.round(0.35 / sampleStep);
    for (let s = 0; s < sampleCount; s++) {
      let wSum = 0, ySum = 0;
      for (let j = -triY; j <= triY; j++) {
        const q = Math.max(0, Math.min(sampleCount - 1, s + j));
        const w = triY + 1 - Math.abs(j);
        wSum += w; ySum += rawCamY[q] * w;
      }
      camY[s] = ySum / wSum;
    }

    // 2. Relentless silky rightward camera X anchoring marble at left third (ballAnchorX = 0.30 -> 70% right preview!)
    const leadX = (0.5 - (stage.ballAnchorX ?? 0.30)) * stage.width;
    const maxLeadTether = stage.width * 0.11;
    const rawCamX = new Float32Array(sampleCount);
    const sigmaXSec = 0.65;
    const winX = Math.round((sigmaXSec * 2.4) / sampleStep);
    for (let s = 0; s < sampleCount; s++) {
      let wSum = 0;
      let xSum = 0;
      const a = Math.max(0, s - winX);
      const b = Math.min(sampleCount - 1, s + winX);
      for (let k = a; k <= b; k++) {
        const dtSec = (k - s) * sampleStep;
        const w = Math.exp(-(dtSec * dtSec) / (2 * sigmaXSec * sigmaXSec));
        wSum += w;
        xSum += (rawX[k] + leadX) * w;
      }
      const ideal = rawX[s] + leadX;
      const avgX = xSum / wSum;
      let clamped = Math.max(ideal - maxLeadTether, Math.min(ideal + maxLeadTether, avgX));
      if (s > 0) clamped = Math.max(rawCamX[s - 1], clamped);
      rawCamX[s] = clamped;
    }
    const triX = Math.round(0.25 / sampleStep);
    for (let s = 0; s < sampleCount; s++) {
      let wSum = 0, xSum = 0;
      for (let j = -triX; j <= triX; j++) {
        const q = Math.max(0, Math.min(sampleCount - 1, s + j));
        const w = triX + 1 - Math.abs(j);
        wSum += w; xSum += rawCamX[q] * w;
      }
      let val = xSum / wSum;
      if (s > 0) val = Math.max(camX[s - 1], val);
      camX[s] = val;
    }
  } else {
    // Vertical monotonic smooth camera Y (exact V5.0 baseline!)
    const winY = Math.round(0.48 / sampleStep);
    for (let s = 0; s < sampleCount; s++) {
      let wSum = 0;
      let ySum = 0;
      const a = Math.max(0, s - winY);
      const b = Math.min(sampleCount - 1, s + winY);
      for (let k = a; k <= b; k++) {
        const d = (k - s) / winY;
        const w = Math.exp(-2.2 * d * d);
        wSum += w;
        ySum += rawY[k] * w;
      }
      let targetTop = ySum / wSum - VIEW_HEIGHT * 0.44;
      if (s === 0) targetTop = Math.max(0, targetTop);
      else targetTop = Math.max(camY[s - 1], targetTop);

      if (s * sampleStep < 1.8) {
        const blend = Math.max(0, (s * sampleStep - 0.5) / 1.3);
        targetTop *= blend * blend * (3 - 2 * blend);
      }
      camY[s] = Math.max(0, targetTop);
    }

    // Horizontal gliding camera X:
    // For V7 terraced-cascade, use a snappier sigma (0.95s) so camera genuinely pans horizontally
    // along each wide 5..7-hop balcony terrace rather than averaging sweeps away!
    const rawCamX = new Float32Array(sampleCount);
    const sigmaXSec = isTerracedV7 ? 1.18 : isAtelierV7 ? 1.45 : 2.15;
    const winX = Math.round((sigmaXSec * 2.4) / sampleStep);
    const ballTetherX = isTerracedV7 ? 255 : isAtelierV7 ? 220 : 275;
    for (let s = 0; s < sampleCount; s++) {
      let wSum = 0;
      let xSum = 0;
      const a = Math.max(0, s - winX);
      const b = Math.min(sampleCount - 1, s + winX);
      for (let k = a; k <= b; k++) {
        const dtSec = (k - s) * sampleStep;
        const w = Math.exp(-(dtSec * dtSec) / (2 * sigmaXSec * sigmaXSec));
        wSum += w;
        xSum += rawX[k] * w;
      }
      const avgX = xSum / wSum;
      let cx = Math.max(rawX[s] - ballTetherX, Math.min(rawX[s] + ballTetherX, avgX));
      if (isAtelierV7) {
        // Track pendulum swings gracefully with silky macro camera framing around the brass organ spine!
        cx = Math.max(150, Math.min(930, cx));
      }
      rawCamX[s] = cx;
    }

    const triK = Math.round((isTerracedV7 ? 0.45 : 0.55) / sampleStep);
    const introCenterX = (intro.startX + intro.bridgeEndX) * 0.5;
    for (let s = 0; s < sampleCount; s++) {
      let wSum = 0;
      let xSum = 0;
      for (let j = -triK; j <= triK; j++) {
        const q = Math.max(0, Math.min(sampleCount - 1, s + j));
        const w = triK + 1 - Math.abs(j);
        wSum += w;
        xSum += rawCamX[q] * w;
      }
      let val = xSum / wSum;
      if (s * sampleStep < 1.6) {
        const u = Math.max(0, (s * sampleStep - 0.2) / 1.4);
        const blend = u * u * (3 - 2 * u);
        val = introCenterX * (1 - blend) + val * blend;
      }
      camX[s] = val;
    }
  }

  const worldHeight = Math.max(VIEW_HEIGHT + 400, (camY[sampleCount - 1] || 0) + VIEW_HEIGHT + 400);

  // 5. Place 3D-Projected Horizontal-Aware Editorial Lyric Cards + Edge-Bleed Hero Stickers
  const placedLyrics = [];
  const stickers = [];
  const creditRe = LYRIC_CREDIT_RE;

  function isStickerSlotClear(sx, sy, minObsPad = 100, minStDist = 250) {
    if (!isHorizontalRunner && sy < 680) return false;
    const parallaxY = isHorizontalRunner ? 0 : (CAMERA_V5.zPlay - CAMERA_V5.zSticker) * Math.tan(CAMERA_V5.pitchBase) * 100;
    const effObsPad = isHorizontalRunner ? minObsPad : Math.max(minObsPad, 128);
    for (const obs of obstacles) {
      if (Math.abs(obs.y - sy) > 290 || Math.abs(obs.x - sx) > 290) continue;
      if (Math.hypot(obs.x - sx, obs.y - sy) < obs.clearance + effObsPad) return false;
      if (parallaxY > 0 && Math.hypot(obs.x - sx, (obs.y + parallaxY) - sy) < obs.clearance + effObsPad) return false;
    }
    for (const br of bridges) {
      for (let u = 0; u <= 1; u += 0.2) {
        const bp = evalCubicBezier(br.p0, br.p1, br.p2, br.p3, u);
        if (Math.hypot(bp.x - sx, bp.y - sy) < 155) return false;
      }
    }
    for (const st of stickers) {
      if (Math.abs(st.y - sy) > 360 && Math.abs(st.x - sx) > 360) continue;
      if (Math.hypot(st.x - sx, st.y - sy) < minStDist) return false;
    }
    return true;
  }

  // Build sequential cursor of aligned vocal token hits for per-token ink-bloom karaoke!
  const vocalHits = safeHits.filter(
    (h) => h.source === 'vocal' && isPlayableGlyphToken(h.char ?? h.word ?? h.token)
  );
  const hasLabeledVocalHits = vocalHits.length > 0;
  const vocalCursor = { index: 0 };

  function sampleCamYAtTime(t) {
    const idxF = Math.max(0, Math.min(camY.length - 1.001, t / sampleStep));
    const i0 = Math.floor(idxF);
    const frac = idxF - i0;
    return camY[i0] * (1 - frac) + camY[i0 + 1] * frac;
  }

  function sampleCamXAtTime(t) {
    const idxF = Math.max(0, Math.min(camX.length - 1.001, t / sampleStep));
    const i0 = Math.floor(idxF);
    const frac = idxF - i0;
    return camX[i0] * (1 - frac) + camX[i0 + 1] * frac;
  }

  for (let i = 0; i < lyrics.length; i++) {
    const line = lyrics[i];
    if (line.time > duration + 0.5) continue;
    if (line.time < 1.5 && title && line.text.includes(title)) continue;

    const isCredit = creditRe.test(line.text.trim());
    const cueState = sampleStoryboardAtTime(cues, line.time);
    const ballPos = evaluateBallRaw(line.time);
    const linesArr = isCredit ? [line.text.trim()] : splitPoeticLines(line.text, effectiveLineBreaks);
    const nextLineTime = i + 1 < lyrics.length ? lyrics[i + 1].time : duration;

    // Bind multilingual token timestamps to each token in linesArr
    const charTimings = isCredit
      ? null
      : bindLineTimings({
          linesArr,
          lineTime: line.time,
          nextLineTime,
          vocalHits,
          allHits: safeHits,
          cursorRef: vocalCursor,
          hasLabeledVocalHits,
        });

    const firstCharT = charTimings?.[0]?.[0]?.t0 ?? line.time;
    const lastRow = charTimings?.[charTimings.length - 1];
    const lastCharT = lastRow?.[lastRow.length - 1]?.t0 ?? Math.min(nextLineTime, line.time + 4.8);
    const lyricStartT = Math.min(line.time, firstCharT);
    const lyricEndT = charTimings
      ? Math.max(lyricStartT + 0.5, Math.min(nextLineTime, lastCharT + 0.55))
      : Math.max(lyricStartT + 0.5, Math.min(nextLineTime, line.time + 4.8));

    // In `hud-karaoke` mode (`horizontal-runner`), lyrics render on the camera-locked cinema ribbon!
    if (profile.lyricLayout === 'hud-karaoke') {
      placedLyrics.push({
        id: `lyric-${i}`,
        time: lyricStartT,
        endTime: lyricEndT,
        text: line.text,
        lines: linesArr,
        x: sampleCamXAtTime(lyricStartT),
        y: sampleCamYAtTime(lyricStartT) + stage.height - 100,
        scale: 1.0,
        visualHalfW: 480,
        tilt: 0,
        highlightColor: cueState.chapter.highlightColor,
        karaokeColor: theme.karaokeColor || '#1d529e',
        charTimings,
        isCredit,
        hudMode: true,
      });
      continue;
    }

    // Sample camera poses across the entire sung lifetime so the lyric NEVER clips left/right edges!
    const poseSamples = [];
    let minCamX = Infinity;
    let maxCamX = -Infinity;
    const checkEndT = Math.min(duration, Math.max(lyricStartT + 0.35, Math.min(lyricEndT, lyricStartT + 4.2)));
    for (let ts = lyricStartT; ts <= checkEndT + 0.001; ts += 0.25) {
      const cxT = sampleCamXAtTime(ts);
      const cyT = sampleCamYAtTime(ts);
      minCamX = Math.min(minCamX, cxT);
      maxCamX = Math.max(maxCamX, cxT);
      poseSamples.push({ t: ts, pose: computeCameraPose(ts, cxT, cyT) });
    }
    const midCamX = 0.5 * (minCamX + maxCamX);
    const startPose = poseSamples[0].pose;

    // Estimate true text visual half-width matching overlays3d.js (visual em-units for CJK + Latin/Kana/Hangul!)
    const maxLineUnits = Math.max(...linesArr.map((s) => measureVisualCharUnits(s)));
    const isCompactSingle = !isCredit && linesArr.length === 1 && maxLineUnits <= 10.2;
    const baseVisualHalfW = isCompactSingle
      ? Math.min(390, Math.max(170, maxLineUnits * 37 + 44))
      : Math.min(340, Math.max(150, maxLineUnits * 32 + 34));
    const camSweepW = maxCamX - minCamX;
    // Gently scale down slightly ONLY if camera sweeps wide during a phrase or if crowded by a dense staircase
    const availHalfW = Math.max(175, 470 - camSweepW * 0.52);
    const initScale = baseVisualHalfW > availHalfW ? Math.max(0.80, availHalfW / baseVisualHalfW) : 1.0;

    // Dense 2D search grid around the phrase's sweeping horizontal corridor & vertical mobile safe zone
    const candidatesY = [];
    for (let off = -640; off <= 720; off += 14) candidatesY.push(ballPos.y + off);

    const xOffsets = isCredit
      ? [0, -140, 140, -240, 240]
      : [0, -28, 28, -56, 56, -88, 88, -120, 120, -155, 155, -190, 190, -225, 225, -265, 265, -305, 305, -350, 350, -395, 395];
    const candidatesX = xOffsets.map((dx) => midCamX + dx);

    // Pre-filter nearby obstacles & bridges ONCE per lyric line (10x faster search!)
    const nearObs = obstacles.filter((o) => Math.abs(o.y - ballPos.y) < 1150);
    const nearBridges = bridges
      .filter((br) => {
        const minBy = Math.min(br.p0.y, br.p1.y, br.p2.y, br.p3.y) - 900;
        const maxBy = Math.max(br.p0.y, br.p1.y, br.p2.y, br.p3.y) + 900;
        return ballPos.y >= minBy && ballPos.y <= maxBy;
      })
      .map((br) => {
        const pts = [];
        for (let k = 0; k <= 10; k++) pts.push(evalCubicBezier(br.p0, br.p1, br.p2, br.p3, k / 10));
        return {
          minY: Math.min(br.p0.y, br.p1.y, br.p2.y, br.p3.y) - 160,
          maxY: Math.max(br.p0.y, br.p1.y, br.p2.y, br.p3.y) + 160,
          pts,
        };
      });

    let bestX = midCamX;
    let bestY = ballPos.y - 200;
    let bestScale = initScale;
    let bestHits = 99;
    let bestLyricHits = 99;
    let bestEdgePen = 999999;
    let bestSafeOk = false;
    let bestScore = -Infinity;

    // Pre-sample marble bounce path across lyric lifetime so the ball NEVER flies across lyric glyphs!
    const ballArcSamples = [];
    const arcT0 = Math.max(0, lyricStartT - 0.65);
    const arcT1 = Math.min(duration, lyricEndT + 0.35);
    for (let ts = arcT0; ts <= arcT1 + 0.001; ts += 0.14) {
      ballArcSamples.push(evaluateBallRaw(ts));
    }

    // Oblique 24° parallax shift: obstacles at zPlay=0.88 project ~36px LOWER on screen than wall lyrics at zLyric=0.08!
    const parallaxYShift = (CAMERA_V5.zPlay - CAMERA_V5.zLyric) * Math.tan(CAMERA_V5.pitchBase) * 100;

    const scalePasses = initScale > 0.86
      ? [initScale, Math.max(0.84, initScale * 0.88), 0.78, 0.72]
      : [initScale, Math.max(0.76, initScale * 0.90), 0.72];
    for (let passIdx = 0; passIdx < scalePasses.length; passIdx++) {
      if (passIdx > 0 && bestHits === 0 && bestLyricHits === 0 && bestEdgePen === 0 && bestSafeOk) break;
      const tryScale = scalePasses[passIdx];
      const visualHalfW = baseVisualHalfW * tryScale;
      const lyricHalfW = Math.max(visualHalfW, (linesArr.length > 1 ? 275 : 220) * tryScale);
      const lyricHalfH = (linesArr.length > 1 ? 80 : 50) * tryScale;

      for (const cy of candidatesY) {
        if (cy < 660) continue;
        for (const cx of candidatesX) {
          let minClear = 999;
          let hitCount = 0;

          // 1. Repel from ALL nearby 3D obstacles (strict true visual radius + 24° oblique screen projection!)
          for (let oi = 0; oi < nearObs.length; oi++) {
            const obs = nearObs[oi];
            if (Math.abs(obs.y - cy) > 360) continue;
            const ox = Math.abs(obs.x - cx);
            const oy = Math.abs(obs.y - cy);
            const oyProj = Math.abs((obs.y + parallaxYShift) - cy);
            const minOy = Math.min(oy, oyProj);
            if (ox < lyricHalfW + 32 && minOy < lyricHalfH + 70) hitCount++;
            const dx = Math.max(0, ox - lyricHalfW);
            const dy = Math.max(0, minOy - lyricHalfH);
            const d = Math.hypot(dx, dy) - 72;
            if (d < 0) hitCount++;
            if (d < minClear) minClear = d;
          }

          // 2. Strictly repel from ALL nearby 3D curved twin-rail bridges (both world & projected!)
          for (let bi = 0; bi < nearBridges.length; bi++) {
            const br = nearBridges[bi];
            if (cy < br.minY || cy > br.maxY) continue;
            for (let k = 0; k < br.pts.length; k++) {
              const pt = br.pts[k];
              const dx = Math.max(0, Math.abs(pt.x - cx) - lyricHalfW);
              const dy = Math.max(0, Math.min(Math.abs(pt.y - cy), Math.abs(pt.y + parallaxYShift - cy)) - lyricHalfH);
              const d = Math.hypot(dx, dy) - 62;
              if (d < 0) hitCount += 2;
              if (d < minClear) minClear = d;
            }
          }

          // 3. Exact 3D projected screen bounds across the ENTIRE sung window!
          let edgeClipPenalty = 0;
          for (let pIdx = 0; pIdx < poseSamples.length; pIdx++) {
            const pose = poseSamples[pIdx].pose;
            const pLeft = projectWorldPxToScreen(cx - visualHalfW, cy, CAMERA_V5.zLyric, pose);
            const pRight = projectWorldPxToScreen(cx + visualHalfW, cy, CAMERA_V5.zLyric, pose);
            if (pLeft.x < 48) edgeClipPenalty += (48 - pLeft.x) * 60 + 5000;
            if (pRight.x > WORLD_WIDTH - 64) edgeClipPenalty += (pRight.x - (WORLD_WIDTH - 64)) * 60 + 5000;
          }

          const pCenterStart = projectWorldPxToScreen(cx, cy, CAMERA_V5.zLyric, startPose);
          const screenY = pCenterStart.y;
          const safeOk = isCredit || (screenY >= 260 && screenY <= 1455);

          // 4. Keep bouncing marble parabola clear of lyric text box without ever stacking two lyrics on top of each other!
          let ballCrossPen = 0;
          if (!isCredit) {
            for (let bi = 0; bi < ballArcSamples.length; bi++) {
              const bp = ballArcSamples[bi];
              const bx = Math.abs(bp.x - cx);
              const by = Math.min(Math.abs(bp.y - cy), Math.abs((bp.y + parallaxYShift) - cy));
              if (bx < visualHalfW + 34 && by < lyricHalfH + 34) {
                ballCrossPen += 320;
              }
            }
          }

          // 5. HARD lyric-to-lyric non-overlap guard (ABSOLUTELY FORBID stacking two lyric cards on top of each other!)
          let lyricOverlapCount = 0;
          for (let li = Math.max(0, placedLyrics.length - 8); li < placedLyrics.length; li++) {
            const prevL = placedLyrics[li];
            const prevHW = prevL.visualHalfW || 240;
            const prevHH = (prevL.lines.length > 1 ? 82 : 52) * (prevL.scale || 1);
            if (Math.abs(cy - prevL.y) < lyricHalfH + prevHH + 64 && Math.abs(cx - prevL.x) < visualHalfW + prevHW + 36) {
              lyricOverlapCount++;
            }
          }

          // Strongly prioritize ZERO lyric overlaps + ZERO obstacle hits + ZERO edge clips + strict mobile safe-zone [260..1455]!
          let score = (lyricOverlapCount === 0 ? 12000 : -lyricOverlapCount * 140000)
            + (hitCount === 0 ? 7500 : -hitCount * 4200)
            + (edgeClipPenalty === 0 ? 5500 : -edgeClipPenalty)
            + (safeOk ? 5000 : -9000 - Math.abs(screenY < 260 ? 260 - screenY : screenY - 1455) * 24)
            - ballCrossPen
            + Math.min(160, minClear)
            - passIdx * 220
            - Math.abs(cy - (ballPos.y - 195)) * 0.28
            - Math.abs(cx - midCamX) * 0.11;
          if (placedLyrics.length > 0) {
            const prevL = placedLyrics[placedLyrics.length - 1];
            if (Math.abs(cy - prevL.y) < 225 && Math.abs(cx - prevL.x) < 520) score -= 950;
          }
          if (score > bestScore) {
            bestScore = score;
            bestX = cx;
            bestY = cy;
            bestScale = tryScale;
            bestHits = hitCount;
            bestLyricHits = lyricOverlapCount;
            bestEdgePen = edgeClipPenalty;
            bestSafeOk = safeOk;
          }
        }
      }
    }

    const lyricScale = bestScale;
    const visualHalfW = baseVisualHalfW * lyricScale;
    const lyricHalfW = Math.max(visualHalfW, (linesArr.length > 1 ? 275 : 220) * lyricScale);
    const lyricHalfH = (linesArr.length > 1 ? 80 : 50) * lyricScale;

    placedLyrics.push({
      time: lyricStartT,
      endTime: lyricEndT,
      text: line.text,
      lines: linesArr,
      charTimings,
      karaokeColor: theme.karaokeColor || '#1d529e',
      isCredit,
      x: bestX,
      y: bestY,
      visualHalfW,
      scale: lyricScale,
      highlightColor: cueState.chapter.highlightColor,
      tilt: (rng() - 0.5) * 0.022,
    });

    const heroes = cueState.chapter.heroStickers;
    if (!isCredit && heroes && heroes.length > 0) {
      const heroKind = heroes[i % heroes.length];
      // Place hero sticker safely inside horizontal viewport margin (>= 40px edge breathing room, zero frame clipping!)
      const preferLeft = bestX > midCamX + 20 ? true : bestX < midCamX - 20 ? false : (i % 2 === 0);
      const edgeCandidates = preferLeft
        ? [
            { x: midCamX - 388 + rng() * 34, y: bestY + 55 },
            { x: midCamX + 388 - rng() * 34, y: bestY + 75 },
          ]
        : [
            { x: midCamX + 388 - rng() * 34, y: bestY + 55 },
            { x: midCamX - 388 + rng() * 34, y: bestY + 75 },
          ];

      for (const ec of edgeCandidates) {
        if (Math.abs(ec.x - bestX) < lyricHalfW + 88 && Math.abs(ec.y - bestY) < lyricHalfH + 78) continue;
        if (isStickerSlotClear(ec.x, ec.y, 132, 240)) {
          stickers.push({
            kind: heroKind,
            x: ec.x,
            y: ec.y,
            scale: 0.94 + rng() * 0.14,
            rotation: (rng() - 0.5) * 0.28,
          });
          break;
        }
      }
    }
  }

  // Dense-lyric safety pass: remove any hero sticker that encroaches on a neighbouring lyric card
  for (let si = stickers.length - 1; si >= 0; si--) {
    const st = stickers[si];
    let overlapsLyric = false;
    for (const ly of placedLyrics) {
      const sc = ly.scale || 1.0;
      const hw = Math.max(ly.visualHalfW || 220 * sc, (ly.lines.length > 1 ? 275 : 220) * sc);
      const hh = (ly.lines.length > 1 ? 75 : 45) * sc;
      if (Math.abs(st.x - ly.x) < hw + 85 && Math.abs(st.y - ly.y) < hh + 75) {
        overlapsLyric = true;
        break;
      }
    }
    if (overlapsLyric) stickers.splice(si, 1);
  }

  // Build closing ceremony card anchored cleanly to the outro cradle
  const lastState = states[states.length - 1];
  const lastHitT = safeHits[safeHits.length - 1].time;
  const endingTime = lastState?.outroCradle
    ? lastHitT + lastState.outroCradle.hopDur + 0.65
    : duration - 2;
  const endingCamX = sampleCamXAtTime(Math.min(duration, endingTime + 1.2));
  const hasWideTitle = hasCjkOrKanaOrHangul(title || '');
  const endingSubtitleFallback = hasWideTitle ? '弹珠乐谱手账' : 'Marble Music Studio';
  const endingCard = lastState?.outroCradle
    ? {
        time: endingTime,
        x: isHorizontalRunner
          ? (lastState.outroCradle.start.x + lastState.outroCradle.end.x) * 0.5
          : endingCamX,
        y: isHorizontalRunner
          ? Math.max(170, lastState.outroCradle.end.y - 255)
          : lastState.outroCradle.end.y + 275,
        title: hasWideTitle ? `— ${title} · 完 —` : `— ${title || 'FIN'} —`,
        subtitle:
          (hasWideTitle ? theme.endingSubtitle : theme.endingSubtitleEn) ||
          (artist ? `${artist} · ${endingSubtitleFallback}` : endingSubtitleFallback),
        highlightColor: theme.endingHighlight || '#f4adc1',
        accentType: theme.endingAccentType || 'heart',
      }
    : null;

  // 6. Fill secondary die-cut magazine stickers!
  const recentKinds = [];
  if (isHorizontalRunner) {
    // Time-axis horizontal panorama placement: sprinkle scenic stickers along upper sky & lower scenic pockets
    // strictly avoiding the track, top clip badge band, and bottom HUD subtitle ribbon!
    const stepT = 2.15;
    let slotIdx = 0;
    for (let t = 2.2; t < Math.max(2.5, endingTime - 1.5); t += stepT, slotIdx++) {
      const cueState = sampleStoryboardAtTime(cues, t);
      const heroPool = cueState.chapter.heroStickers || [];
      const pool = cueState.chapter.stickers || [];
      const rowCamX = sampleCamXAtTime(t);
      const rowCamY = sampleCamYAtTime(t);
      const isUpper = slotIdx % 2 === 0;
      const candSlots = isUpper
        ? [
            { x: rowCamX + (rng() - 0.35) * 420, y: rowCamY + 195 + rng() * 75 },
            { x: rowCamX + 340 + rng() * 280, y: rowCamY + 195 + rng() * 80 },
            { x: rowCamX - 240 + rng() * 220, y: rowCamY + 700 + rng() * 80 },
          ]
        : [
            { x: rowCamX + (rng() - 0.30) * 420, y: rowCamY + 705 + rng() * 80 },
            { x: rowCamX + 320 + rng() * 280, y: rowCamY + 695 + rng() * 80 },
            { x: rowCamX - 220 + rng() * 220, y: rowCamY + 195 + rng() * 75 },
          ];

      for (const slot of candSlots) {
        if (!isStickerSlotClear(slot.x, slot.y, 108, 340)) continue;
        const pickSource = slotIdx % 3 === 0 && heroPool.length > 0 ? heroPool : pool;
        const fresh = pickSource.filter((k) => !recentKinds.includes(k));
        const finalPool = fresh.length > 0 ? fresh : pool;
        const kind = finalPool[Math.floor(rng() * finalPool.length)];
        recentKinds.push(kind);
        if (recentKinds.length > 4) recentKinds.shift();

        stickers.push({
          kind,
          x: slot.x,
          y: slot.y,
          scale: 0.94 + rng() * 0.22,
          rotation: (rng() - 0.5) * 0.28,
        });
        break;
      }
    }
  } else {
    const rowStep = 385;
    const maxStickerY = endingCard ? endingCard.y - 260 : worldHeight - 260;

    let rowIdx = 0;
    for (let sy = 700; sy < maxStickerY; sy += rowStep, rowIdx++) {
      const approxTime = estimateTimeAtY(camY, sampleStep, sy - VIEW_HEIGHT * 0.44);
      const cueState = sampleStoryboardAtTime(cues, approxTime);
      const pool = cueState.chapter.stickers;
      const rowCamX = sampleCamXAtTime(approxTime);

      const leftSlot = { x: rowCamX - 392 + rng() * 38, y: sy + (rng() - 0.5) * 70 };
      const rightSlot = { x: rowCamX + 392 - rng() * 38, y: sy + (rng() - 0.5) * 70 };
      const candidateSlots = rowIdx % 2 === 0 ? [leftSlot, rightSlot] : [rightSlot, leftSlot];

      let placedThisRow = 0;
      for (const slot of candidateSlots) {
        if (placedThisRow >= 1) break;
        if (!isStickerSlotClear(slot.x, slot.y, 134, 310)) continue;

        let hitsLyric = false;
        for (const ly of placedLyrics) {
          const hw = Math.max(ly.visualHalfW || 240, ly.lines.length > 1 ? 285 : 225);
          const hh = ly.lines.length > 1 ? 84 : 52;
          if (Math.abs(ly.y - slot.y) < hh + 95 && Math.abs(ly.x - slot.x) < hw + 115) {
            hitsLyric = true;
            break;
          }
        }
        if (hitsLyric) continue;

        const farUniquePool = pool.filter(
          (k) =>
            !recentKinds.includes(k) &&
            stickers.every((s) => s.kind !== k || Math.abs(s.y - slot.y) > 950)
        );
        const freshPool = farUniquePool.length > 0
          ? farUniquePool
          : pool.filter((k) => stickers.every((s) => s.kind !== k || Math.abs(s.y - slot.y) > 700));
        const pickPool = freshPool.length > 0 ? freshPool : pool;
        const kind = pickPool[Math.floor(rng() * pickPool.length)];
        recentKinds.push(kind);
        if (recentKinds.length > 4) recentKinds.shift();

        stickers.push({
          kind,
          x: slot.x,
          y: slot.y,
          scale: 0.92 + rng() * 0.16,
          rotation: (rng() - 0.5) * 0.28,
        });
        placedThisRow++;
      }
    }
  }

  const companionTracks = solved.companionTracks || [];
  const climaxEvents = solved.climaxEvents || [];
  const primaryClimaxTime = solved.primaryClimaxTime ?? null;

  function evaluateCompanion(t) {
    for (let c = 0; c < companionTracks.length; c++) {
      const ct = companionTracks[c];
      if (t < ct.t0 || t > ct.t1) continue;
      for (let s = 0; s < ct.segments.length; s++) {
        const seg = ct.segments[s];
        if (t >= seg.t0 && t <= seg.t1) {
          const dt = Math.max(0, t - seg.t0);
          return {
            active: true,
            x: seg.x0 + seg.vx * dt,
            y: seg.y0 + seg.vy * dt + 0.5 * seg.gravity * dt * dt,
            vx: seg.vx,
            vy: seg.vy + seg.gravity * dt,
            progress: (t - ct.t0) / Math.max(0.01, ct.t1 - ct.t0),
            trackIndex: c,
          };
        }
      }
    }
    return null;
  }

  return {
    profile,
    mode: profile.mode,
    stage: profile.stage,
    title,
    artist,
    duration,
    themeId,
    theme,
    cues,
    gravity: activeGravity,
    worldHeight,
    coverX: isHorizontalRunner ? camX[0] + 150 : camX[0],
    coverY: isHorizontalRunner ? camY[0] + 220 : 360,
    physicsStats: solved.stats,
    climaxEvents,
    primaryClimaxTime,
    companionTracks,
    evaluateCompanion,
    segments,
    bridges,
    obstacles,
    lyrics: placedLyrics,
    endingCard,
    stickers,
    sampleStep,
    camX,
    camY,
    rollAngles,
    sampleCamXAtTime,
    sampleCamYAtTime,
    evaluateBall(t) {
      const pos = evaluateBallRaw(t);
      const idxF = Math.max(0, Math.min(rollAngles.length - 1.001, t / sampleStep));
      const i0 = Math.floor(idxF);
      const frac = idxF - i0;
      return {
        ...pos,
        roll: rollAngles[i0] * (1 - frac) + rollAngles[i0 + 1] * frac,
        cameraX: camX[i0] * (1 - frac) + camX[i0 + 1] * frac,
        cameraY: camY[i0] * (1 - frac) + camY[i0 + 1] * frac,
      };
    },
    getChapterInfo(t) {
      return sampleStoryboardAtTime(cues, t);
    },
  };
}

function estimateTimeAtY(camY, step, targetCamY) {
  let lo = 0;
  let hi = camY.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (camY[mid] < targetCamY) lo = mid + 1;
    else hi = mid;
  }
  return lo * step;
}
