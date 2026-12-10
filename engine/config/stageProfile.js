/**
 * V6.0 Stage & Aspect-Ratio Single Source of Truth (`StageProfile`).
 *
 * Eliminates hardcoded `1080×1920` constants across physics, planner, renderer,
 * CLI exporter, Playwright viewport, stereo Foley panning, and QA gates.
 */

export const WORLD_SCALE = 1 / 100; // 100px = 1.0 Three.js world unit

export const STAGE_PROFILES = Object.freeze({
  '9:16': Object.freeze({
    aspect: '9:16',
    orientation: 'portrait',
    width: 1080,
    height: 1920,
    scale: WORLD_SCALE,
    worldWidth: 10.8,
    worldHeight: 19.2,
    fovDeg: 28,
    ballAnchorX: 0.5,
    ballAnchorY: 0.44,
    hudScale: 1.0,
    safeZone: Object.freeze({
      left: 32,
      right: 1048,
      top: 235,
      bottom: 1495,
    }),
    shadowFrustum: Object.freeze({
      left: -15,
      right: 15,
      top: 16,
      bottom: -16,
    }),
  }),
  '16:9': Object.freeze({
    aspect: '16:9',
    orientation: 'landscape',
    width: 1920,
    height: 1080,
    scale: WORLD_SCALE,
    worldWidth: 19.2,
    worldHeight: 10.8,
    fovDeg: 30,
    ballAnchorX: 0.30,
    ballAnchorY: 0.48,
    hudScale: 0.92,
    safeZone: Object.freeze({
      left: 60,
      right: 1860,
      top: 90,
      bottom: 840,
    }),
    shadowFrustum: Object.freeze({
      left: -24,
      right: 24,
      top: 14,
      bottom: -14,
    }),
  }),
});

export function resolveStageProfile(aspect = '9:16') {
  if (aspect && typeof aspect === 'object' && aspect.width && aspect.height) {
    return aspect;
  }
  const key = String(aspect || '9:16').trim().toLowerCase();
  if (key === '16:9' || key === '16x9' || key === 'landscape') {
    return STAGE_PROFILES['16:9'];
  }
  return STAGE_PROFILES['9:16'];
}

export function pxToWorldX(px, stage = STAGE_PROFILES['9:16']) {
  return (px - stage.width * 0.5) * stage.scale;
}

export function pxToWorldY(py, stage = STAGE_PROFILES['9:16']) {
  return -py * stage.scale;
}
