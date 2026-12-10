/**
 * V7.0 Pluggable Stage Renderer Factory (`rendererFactory.js`).
 *
 * Cleanly dispatches dedicated specialized 3D renderers per Director Mode so each visual
 * universe (Ink Music Box, Dark Luminous Bloom Glass, True XYZ 3D Coaster, Classic 2.5D Wall)
 * stays self-contained with zero cross-mode regression risk!
 */

import { ThreeMarbleRenderer } from './renderer3d.js';
import { InkMusicboxRenderer } from './inkMusicboxRenderer.js';
import { LuminousGlassRenderer } from './luminousGlassRenderer.js';
import { Coaster3dRenderer } from './coaster3dRenderer.js';
import { PaperDioramaRenderer } from './paperDioramaRenderer.js';
import { OrbitalAstrolabeRenderer } from './orbitalAstrolabeRenderer.js';
import { RainLotusRenderer } from './rainLotusRenderer.js';
import { CyberVoxelCoasterRenderer } from './cyberVoxelCoasterRenderer.js';

const RENDERER_REGISTRY = new Map([
  ['wall-25d', ThreeMarbleRenderer],
  ['ink-musicbox', InkMusicboxRenderer],
  ['luminous-glass', LuminousGlassRenderer],
  ['coaster-3d', Coaster3dRenderer],
  ['paper-diorama', PaperDioramaRenderer],
  ['orbital-astrolabe', OrbitalAstrolabeRenderer],
  ['rain-lotus-mirror', RainLotusRenderer],
  ['cyber-voxel-coaster', CyberVoxelCoasterRenderer],
]);

export function registerStageRenderer(kind, RendererClass) {
  RENDERER_REGISTRY.set(kind, RendererClass);
}

export function createStageRenderer(rendererKind, canvas, stage) {
  const Cls = RENDERER_REGISTRY.get(rendererKind) || ThreeMarbleRenderer;
  return new Cls(canvas, stage);
}
