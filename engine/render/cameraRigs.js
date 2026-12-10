/**
 * V6.0 Shared 3D Camera Rig & Exact Screen Projection Module (Single Source of Truth).
 *
 * Used identically by TrajectoryPlanner, ThreeMarbleRenderer, and `audit_plan.mjs`
 * so 3D framing, lyric bounds, and hit previews match pixel-for-pixel across all modes.
 */

import { STAGE_PROFILES, WORLD_SCALE } from '../config/stageProfile.js';

/**
 * Legacy V5.0 constant preserved for 100% backward compatibility with `vertical-cascade`
 * and existing audit tooling.
 */
export const CAMERA_V5 = Object.freeze({
  fovDeg: 28,
  zWall: 0.0,
  zSticker: 0.04,
  zLyric: 0.08,
  zPlay: 0.88,
  pitchBase: 0.418879, // 24.0 deg oblique studio perspective
  pitchSwayAmp: 0.024, // ±1.38 deg gentle studio breath
  pitchSwayFreq: 0.16,
  yawBase: 0.0,
  yawSwayAmp: 0.068,   // ±3.9 deg subtle 3D horizontal parallax breath
  yawSwayFreq: 0.22,
  rollSwayAmp: 0.014,  // ±0.8 deg subtle cinema float
  rollSwayFreq: 0.19,
  lookAheadX: 0.0,
  lookAheadY: 0.52,
});

export const CAMERA_RIGS = Object.freeze({
  'studio-oblique-24': CAMERA_V5,

  /**
   * 2.5D Side-Follow Studio Rig for `horizontal-runner`:
   *  - 16.5° gentle studio elevation reveals top impact faces, wall pegs & VSM shadows
   *  - Stable -9.5° forward-biased yaw looks subtly rightward down the oncoming corridor
   *    (revealing deep 3D block/rail thickness & queued upcoming instruments!)
   *  - Smooth minimal breath prevents seasickness during fast horizontal scrolling
   */
  'side-follow-3d': Object.freeze({
    fovDeg: 30,
    zWall: 0.0,
    zSticker: 0.04,
    zLyric: 0.08,
    zPlay: 0.96,
    pitchBase: 0.272,    // 15.6 deg studio elevation (crisp top faces + deep soft shadows)
    pitchSwayAmp: 0.015, // ±0.85 deg calm breath
    pitchSwayFreq: 0.14,
    yawBase: -0.112,     // -6.4 deg forward-biased 2.5D perspective (shows pegs without skewing grid)
    yawSwayAmp: 0.018,   // ±1.0 deg gentle float
    yawSwayFreq: 0.18,
    rollSwayAmp: 0.006,  // ±0.35 deg subtle glide tilt
    rollSwayFreq: 0.17,
    lookAheadX: 0.0,     // Horizontal lead is baked into camX left-anchor!
    lookAheadY: 0.22,
  }),

  /**
   * V7 Edition 1 (`ink-musicbox`): 28° Architectural Terraced Music-Box Camera.
   * Pulls back slightly (fov=32°) so upper played tier, active sweeping terrace,
   * AND upcoming lower tier are simultaneously visible with dramatic chiaroscuro depth!
   */
  'terraced-28': Object.freeze({
    fovDeg: 32,
    zWall: 0.0,
    zSticker: 0.04,
    zLyric: 0.08,
    zPlay: 1.12,
    pitchBase: 0.488,    // 28.0 deg sculptural oblique elevation
    pitchSwayAmp: 0.032, // ±1.8 deg cinema breath
    pitchSwayFreq: 0.20,
    yawBase: 0.0,
    yawSwayAmp: 0.115,   // ±6.6 deg graceful architectural parallax sweep
    yawSwayFreq: 0.26,
    rollSwayAmp: 0.018,
    rollSwayFreq: 0.21,
    lookAheadX: 0.0,
    lookAheadY: 0.72,
  }),

  /**
   * V7 Edition 2 (`luminous-glass`): 33° Dark Studio Hardware-Commercial Camera.
   * Deep perspective angle showcases glowing glass bevels, chrome mounting rods & bloom reflections!
   */
  'dark-oblique-33': Object.freeze({
    fovDeg: 33,
    zWall: 0.0,
    zSticker: 0.04,
    zLyric: 0.08,
    zPlay: 1.24,
    pitchBase: 0.576,    // 33.0 deg dramatic studio angle
    pitchSwayAmp: 0.042, // ±2.4 deg dynamic breath
    pitchSwayFreq: 0.22,
    yawBase: 0.0,
    yawSwayAmp: 0.165,   // ±9.5 deg sweeping dark-stage orbit
    yawSwayFreq: 0.30,
    rollSwayAmp: 0.022,
    rollSwayFreq: 0.24,
    lookAheadX: 0.0,
    lookAheadY: 0.85,
  }),
  /**
   * V7.5 Edition 2 (`luminous-glass` — Luxury Dark Acoustic Atelier):
   * Intimate low-pitch (`19.5°`) side-grazing macro studio camera (`fov=27°`, `zPlay=1.52`).
   * Showcases chamfered front smoked-crystal engraving, CNC titanium bezels, hanging brass
   * Helmholtz resonator pipes & deep VSM shadows across 3D fluted slate wall ribs!
   */
  'atelier-macro-36': Object.freeze({
    fovDeg: 27,
    zWall: 0.0,
    zSticker: 0.04,
    zLyric: 0.08,
    zPlay: 1.52,
    pitchBase: 0.340,    // 19.5 deg intimate Leica macro grazing pitch
    pitchSwayAmp: 0.026, // ±1.5 deg calm Steadicam breath
    pitchSwayFreq: 0.18,
    yawBase: -0.095,     // -5.4 deg grazing hero side perspective showing bevels & pipes
    yawSwayAmp: 0.135,   // ±7.7 deg smooth architectural showcase pan
    yawSwayFreq: 0.24,
    rollSwayAmp: 0.012,
    rollSwayFreq: 0.19,
    lookAheadX: 0.0,
    lookAheadY: 0.48,
  }),
});

export function getCameraRig(rigId = 'studio-oblique-24') {
  return CAMERA_RIGS[rigId] || CAMERA_V5;
}

/**
 * Compute exact Three.js-compatible orthonormal camera pose.
 *
 * Supports BOTH:
 *  - Legacy V5 call: `computeCameraPose(t, camCenterXPx, camTopYPx, punch, shakeX, shakeY)`
 *  - V6 multi-aspect/rig call: `computeCameraPose(t, camCenterXPx, camTopYPx, { stage, rigId, punch, shakeX, shakeY })`
 */
export function computeCameraPose(
  time,
  camCenterXPx,
  camTopYPx,
  punchOrOpts = 0,
  shakeXArg = 0,
  shakeYArg = 0
) {
  let stage = STAGE_PROFILES['9:16'];
  let rigId = 'studio-oblique-24';
  let punch = 0;
  let shakeX = shakeXArg;
  let shakeY = shakeYArg;

  if (punchOrOpts && typeof punchOrOpts === 'object') {
    stage = punchOrOpts.stage || STAGE_PROFILES['9:16'];
    rigId = punchOrOpts.rigId || 'studio-oblique-24';
    punch = punchOrOpts.punch || 0;
    shakeX = punchOrOpts.shakeX || 0;
    shakeY = punchOrOpts.shakeY || 0;
  } else {
    punch = punchOrOpts || 0;
  }

  const rig = getCameraRig(rigId);
  const fovDeg = rig.fovDeg ?? stage.fovDeg;
  const halfH = stage.height * WORLD_SCALE * 0.5;
  const aspect = stage.width / stage.height;
  const tanHalfFov = Math.tan((fovDeg * 0.5 * Math.PI) / 180);
  const baseDist = halfH / tanHalfFov;

  const tx = (camCenterXPx - stage.width * 0.5) * WORLD_SCALE + (rig.lookAheadX || 0) + shakeX;
  const ty = -(camTopYPx + stage.height * 0.5) * WORLD_SCALE - (rig.lookAheadY || 0) + shakeY;
  const tz = rig.zPlay * 0.55;

  const yaw = (rig.yawBase || 0) + rig.yawSwayAmp * Math.sin(rig.yawSwayFreq * time + 0.4);
  const pitch = rig.pitchBase + rig.pitchSwayAmp * Math.sin(rig.pitchSwayFreq * time + 1.3);
  const roll = rig.rollSwayAmp * Math.sin(rig.rollSwayFreq * time + 2.2);
  const dist = baseDist * (1 - punch);

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  const ex = tx + dist * sinY * cosP;
  const ey = ty + dist * sinP;
  const ez = tz + dist * cosY * cosP;

  // Orthonormal camera basis matching Three.js PerspectiveCamera.lookAt()
  let fx = tx - ex, fy = ty - ey, fz = tz - ez;
  const fLen = Math.hypot(fx, fy, fz) || 1;
  fx /= fLen; fy /= fLen; fz /= fLen;

  const ux0 = Math.sin(roll), uy0 = Math.cos(roll), uz0 = 0;
  let rx = fy * uz0 - fz * uy0;
  let ry = fz * ux0 - fx * uz0;
  let rz = fx * uy0 - fy * ux0;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen; ry /= rLen; rz /= rLen;

  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  return {
    eye: [ex, ey, ez],
    target: [tx, ty, tz],
    upHint: [ux0, uy0, uz0],
    f: [fx, fy, fz],
    r: [rx, ry, rz],
    u: [ux, uy, uz],
    tanHalfFov,
    aspect,
    fovDeg,
    yaw,
    pitch,
    roll,
    dist,
    rigId,
    zPlay: rig.zPlay,
    stageWidth: stage.width,
    stageHeight: stage.height,
  };
}

/**
 * Project a world pixel point `(xPx, yPx)` at depth `zWorld` into exact screen pixels
 * `[0..pose.stageWidth] × [0..pose.stageHeight]`.
 */
export function projectWorldPxToScreen(xPx, yPx, zWorld, pose) {
  const sw = pose.stageWidth || STAGE_PROFILES['9:16'].width;
  const sh = pose.stageHeight || STAGE_PROFILES['9:16'].height;
  const wx = (xPx - sw * 0.5) * WORLD_SCALE;
  const wy = -yPx * WORLD_SCALE;
  const dx = wx - pose.eye[0];
  const dy = wy - pose.eye[1];
  const dz = zWorld - pose.eye[2];

  const cx = dx * pose.r[0] + dy * pose.r[1] + dz * pose.r[2];
  const cy = dx * pose.u[0] + dy * pose.u[1] + dz * pose.u[2];
  const cz = dx * pose.f[0] + dy * pose.f[1] + dz * pose.f[2];
  if (cz <= 0.1) return { x: -9999, y: -9999, cz };

  const ndcX = cx / (cz * pose.tanHalfFov * pose.aspect);
  const ndcY = cy / (cz * pose.tanHalfFov);
  return {
    x: (ndcX * 0.5 + 0.5) * sw,
    y: (0.5 - ndcY * 0.5) * sh,
    cz,
  };
}
