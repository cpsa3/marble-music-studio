/**
 * V9.0 S5 Masterpiece — Blender 5.0 Cycles 2K HDR Baked GI + Three.js 60fps Jiangnan Rain-Lotus Mirror Pond
 * (`engine/render/rainLotusRenderer.js`).
 *
 * Built directly on `engine/render/cyclesBakedKit.js` (Track A: Bounded Architectural Diorama 1:1 Reuse):
 *  1. Loads the 54.5K-face sculpted Suzhou Bluestone Courtyard Pond (`rain_lotus_v9_draco.glb`) +
 *     6 zero-seam 32-bit HDR ACES Filmic Cycles-baked atlases (`stage/floor/props × verse/climax`):
 *       - `verse`  : Misty Jiangnan Morning Rain Courtyard (cool silver-celadon overcast + damp bluestone sheen)
 *       - `climax` : Moonlit Obsidian Mirror Pond + BLAZING 2700K Stone Lanterns, Floating Lotus Lanterns & Underwater Glow!
 *  2. Custom Real-Time Dark-Emerald Obsidian Water-Mirror Shader (`createMirrorWaterMaterial`):
 *       - Translucent Schlick Fresnel surface floating over the Cycles-baked submerged riverstone bed & celadon rings
 *       - Up to 12 simultaneous GPU concentric expanding raindrop ripples (beat impacts + ambient Jiangnan rain)
 *       - Real-time shimmering vertical water reflections of all 8 floating lotus lanterns & 4 corner stone lanterns
 *       - Live underwater glowing light pools tracking the flying Aquamarine Raindrop & Firefly Companion!
 *  3. Cloned Blender-sculpted cupped botanical `Lotus_Pad_Node` beat pads with Song celadon dew-collars,
 *     whisper-fine diagonal Jiangnan silver rain threads, restrained silk water-arcs, & crisp native MSAA!
 */

import * as THREE from 'three';

import { STAGE_PROFILES, resolveStageProfile } from '../config/stageProfile.js';
import { ORBITAL_BALL_R } from '../physics/orbitalPolyrhythmSolver.js';
import { CALLIGRAPHY_FONT_STACK } from '../config/fontStacks.js';
import { hasCjkOrKanaOrHangul, isPlayableGlyphToken, formatDisplayTitle, fitCanvasFontSize } from '../audio/lyricTokenizer.js';
import { drawHudKaraokeRibbon } from './overlays3d.js';
import {
  createNativeMsaaRenderer,
  createStudioSoftboxScene,
  createDualAtlasSharedUniforms,
  createDualAtlasBakedMaterial,
  loadCyclesBakedBundle,
  createSoftGlowSpriteTex,
} from './cyclesBakedKit.js';

const CALLIGRAPHY_FONT = CALLIGRAPHY_FONT_STACK;
const ASSET_BASE = '../assets/baked/rain_lotus_v9';
const MAX_RIPPLES = 12;

/** Node-tuned physical Fresnel + damp rain sheen + live raindrop/firefly light response presets. */
const MAT_PRESETS = {
  Stone_Pond_Basin: {
    spec: 0.22, shiny: 48.0, fresnel: 0.13, ballResp: 1.15,
    isMetal: 1.0, metalPower: 1.18, metalTint: [0.90, 0.95, 0.97],
    specCol: [0.84, 0.94, 0.95], climaxRimCol: [1.0, 0.74, 0.34], coolRimCol: [0.54, 0.86, 0.90],
    ballLightCol: [0.36, 0.90, 0.94], compLightCol: [1.0, 0.72, 0.26],
  },
  Courtyard_Paving: {
    spec: 0.14, shiny: 34.0, fresnel: 0.08, ballResp: 0.12,
    isMetal: 1.0, metalPower: 1.16, metalTint: [0.88, 0.93, 0.96],
    specCol: [0.80, 0.90, 0.92], climaxRimCol: [1.0, 0.72, 0.30], coolRimCol: [0.50, 0.80, 0.86],
    ballLightCol: [0.36, 0.90, 0.94], compLightCol: [1.0, 0.72, 0.26],
    isFloor: true, vignetteOuter: 42.0, vignetteInner: 14.5, vignetteMin: 0.42,
  },
  Garden_Lanterns_And_Bamboo: {
    spec: 0.20, shiny: 42.0, fresnel: 0.11, ballResp: 0.42,
    isMetal: 1.0, metalPower: 1.10, metalTint: [0.95, 0.97, 0.95],
    specCol: [0.88, 0.94, 0.92], climaxRimCol: [1.0, 0.72, 0.30], coolRimCol: [0.60, 0.86, 0.88],
    ballLightCol: [0.36, 0.90, 0.94], compLightCol: [1.0, 0.72, 0.26],
  },
  Lotus_Pond_Ensemble: {
    spec: 0.26, shiny: 54.0, fresnel: 0.15, ballResp: 0.88,
    isMetal: 1.0, metalPower: 1.08, metalTint: [0.96, 0.98, 0.96],
    specCol: [0.90, 0.96, 0.94], climaxRimCol: [1.0, 0.74, 0.32], coolRimCol: [0.62, 0.90, 0.88],
    ballLightCol: [0.36, 0.90, 0.94], compLightCol: [1.0, 0.72, 0.26],
  },
  Lotus_Pad_Node: {
    spec: 0.28, shiny: 56.0, fresnel: 0.16, ballResp: 1.25,
    isMetal: 1.0, metalPower: 1.10, metalTint: [0.94, 0.98, 0.95],
    specCol: [0.86, 0.96, 0.93], climaxRimCol: [1.0, 0.78, 0.38], coolRimCol: [0.60, 0.90, 0.90],
    ballLightCol: [0.36, 0.90, 0.94], compLightCol: [1.0, 0.72, 0.26],
  },
};

/**
 * Real-Time Dark-Emerald Obsidian Mirror Pond Water Shader (`createMirrorWaterMaterial`).
 *
 * Renders semi-transparent Fresnel water directly over the Cycles-baked submerged pond bed,
 * with live multi-source concentric raindrop ripples, glistening caustic crests, shimmering
 * vertical reflections of the 8 floating lotus lanterns, and live marble/firefly glow pools!
 */
function createMirrorWaterMaterial(sharedUniforms, rippleUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: rippleUniforms.uTime,
      uClimaxMix: sharedUniforms.uClimaxMix,
      uBallPos: sharedUniforms.uBallPos,
      uCompPos: sharedUniforms.uCompPos,
      uCompAlpha: sharedUniforms.uCompAlpha,
      uRipples: rippleUniforms.uRipples,
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uClimaxMix;
      uniform vec3 uBallPos;
      uniform vec3 uCompPos;
      uniform float uCompAlpha;
      uniform vec4 uRipples[${MAX_RIPPLES}]; // (wx, wz, ageSec, strength)
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;

        // 1. Gentle continuous Jiangnan rain micro-undulation + up to 12 live expanding concentric ripples!
        vec2 grad = vec2(
          sin(p.x * 1.35 + uTime * 1.15) * cos(p.y * 1.10 - uTime * 0.85),
          cos(p.x * 1.15 - uTime * 0.95) * sin(p.y * 1.40 + uTime * 1.05)
        ) * 0.014;

        float causticCrest = 0.0;
        for (int i = 0; i < ${MAX_RIPPLES}; i++) {
          vec4 rp = uRipples[i];
          float age = rp.z;
          float amp = rp.w;
          if (amp > 0.005 && age >= 0.0 && age < 2.2) {
            vec2 d = p - rp.xy;
            float dist = length(d);
            float waveR = 0.25 + age * 2.35;
            float ringDist = dist - waveR;
            // Tight physical multi-crest ripple wave packet
            float env = exp(-ringDist * ringDist * 3.8) * exp(-age * 1.35) * amp;
            if (env > 0.002) {
              float phase = ringDist * 15.5;
              float slope = cos(phase) * env * 0.42;
              vec2 dir = d / max(dist, 0.001);
              grad += dir * slope;
              causticCrest += max(0.0, sin(phase)) * env * 0.85;
            }
          }
        }

        vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = max(dot(N, V), 0.0);

        // 2. Schlick Fresnel: authentic deep celadon-obsidian dark mirror with crisp sky & lantern reflections!
        float fresnel = 0.08 + 0.92 * pow(1.0 - ndv, 3.6);

        vec3 verseTint = vec3(0.022, 0.088, 0.095);
        vec3 climaxTint = vec3(0.015, 0.062, 0.078);
        vec3 baseWater = mix(verseTint, climaxTint, uClimaxMix);

        vec3 verseSky = vec3(0.24, 0.37, 0.40);
        vec3 climaxSky = vec3(0.06, 0.15, 0.24);
        vec3 skyRefl = mix(verseSky, climaxSky, uClimaxMix);

        vec3 col = mix(baseWater, skyRefl, fresnel * 0.74);

        // 3. Soft dual-direction rain-sky & moon specular glints along perturbed ripple slopes!
        vec3 L1 = normalize(vec3(-0.46, 0.76, 0.44));
        vec3 L2 = normalize(vec3(0.52, 0.68, -0.52));
        float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 88.0);
        float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 64.0);
        vec3 specTint1 = mix(vec3(0.84, 0.96, 0.98), vec3(1.0, 0.80, 0.42), uClimaxMix * 0.75);
        vec3 specTint2 = mix(vec3(0.72, 0.92, 0.94), vec3(0.52, 0.86, 0.96), uClimaxMix);
        col += specTint1 * spec1 * 0.62 + specTint2 * spec2 * 0.36;

        // Crisp glowing caustic highlight tracing every active raindrop ripple ring!
        vec3 crestCol = mix(vec3(0.72, 0.98, 0.96), vec3(1.0, 0.84, 0.46), uClimaxMix * 0.60);
        col += crestCol * causticCrest * 0.54;

        // 4. Shimmering golden vertical reflections of the 8 floating lotus lanterns & 4 corner lanterns in Climax!
        float lanternGlow = 0.0;
        vec2 lPos0 = vec2(-5.92, -5.92); vec2 lPos1 = vec2( 5.92, -5.92);
        vec2 lPos2 = vec2(-5.92,  5.92); vec2 lPos3 = vec2( 5.92,  5.92);
        vec2 lPos4 = vec2( 0.00, -6.50); vec2 lPos5 = vec2( 0.00,  6.50);
        vec2 lPos6 = vec2(-6.50,  0.00); vec2 lPos7 = vec2( 6.50,  0.00);
        vec2 pDist = p + grad * 1.9;
        lanternGlow += exp(-dot(pDist - lPos0, pDist - lPos0) * 0.38);
        lanternGlow += exp(-dot(pDist - lPos1, pDist - lPos1) * 0.38);
        lanternGlow += exp(-dot(pDist - lPos2, pDist - lPos2) * 0.38);
        lanternGlow += exp(-dot(pDist - lPos3, pDist - lPos3) * 0.38);
        lanternGlow += exp(-dot(pDist - lPos4, pDist - lPos4) * 0.44);
        lanternGlow += exp(-dot(pDist - lPos5, pDist - lPos5) * 0.44);
        lanternGlow += exp(-dot(pDist - lPos6, pDist - lPos6) * 0.44);
        lanternGlow += exp(-dot(pDist - lPos7, pDist - lPos7) * 0.44);
        col += vec3(1.0, 0.68, 0.24) * lanternGlow * mix(0.06, 0.60, uClimaxMix);

        // 5. Real-time luminous shimmer directly beneath the flying Raindrop & Firefly Companion!
        vec2 dB = pDist - uBallPos.xz;
        float bPool = exp(-dot(dB, dB) * 0.72);
        col += vec3(0.45, 0.96, 0.98) * bPool * 0.46;
        if (uCompAlpha > 0.01) {
          vec2 dC = pDist - uCompPos.xz;
          float cPool = exp(-dot(dC, dC) * 0.72);
          col += vec3(1.0, 0.76, 0.30) * cPool * 0.50 * uCompAlpha;
        }

        // Translucent deep dark-mirror alpha: lush dark emerald mirror while letting riverstones & celadon rings glow through!
        float alpha = clamp(0.48 + fresnel * 0.34 + causticCrest * 0.22 + bPool * 0.14 + lanternGlow * uClimaxMix * 0.16, 0.42, 0.86);
        gl_FragColor = vec4(min(col, vec3(0.975)), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

/** Refined Song Celadon & Deep Ink-Jade Calligraphy Medallion Seal floating over struck vocal lotus pads! */
function createCeladonGlyphSealTexture(ch, ignited = false) {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 192, 192);

  const cx = 96;
  const cy = 96;
  const r = 72;

  ctx.save();
  ctx.shadowColor = 'rgba(6, 18, 18, 0.48)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = ignited ? 'rgba(12, 34, 34, 0.92)' : 'rgba(238, 246, 242, 0.86)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = ignited ? 'rgba(242, 200, 118, 0.95)' : 'rgba(112, 162, 152, 0.70)';
  ctx.lineWidth = ignited ? 3.2 : 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitCanvasFontSize(ctx, ch, '600', CALLIGRAPHY_FONT, 72, 118, 22);
  ctx.fillStyle = ignited ? '#f9e8be' : '#1b3533';
  ctx.fillText(ch, cx, cy + 3, 122);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Editorial Jiangnan Opening Title Badge (`江南雨荷暗镜版` / `Rain Lotus Mirror`). */
function createJiangnanBadgeTexture({ title = 'Marble Music Studio', subtitle = null }) {
  const c = document.createElement('canvas');
  c.width = 780;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 780, 128);

  const resolvedSub = subtitle || (hasCjkOrKanaOrHangul(title) ? '江南雨荷暗镜版' : 'Rain Lotus Mirror');
  const label = `${formatDisplayTitle(title)} · ${resolvedSub}`;
  fitCanvasFontSize(ctx, label, '600', CALLIGRAPHY_FONT, 35, 620, 20);
  const tw = ctx.measureText(label).width;
  const pillW = Math.min(740, Math.max(460, tw + 114));
  const pillH = 76;
  const cx = 390;
  const cy = 64;

  ctx.save();
  ctx.shadowColor = 'rgba(6, 16, 18, 0.45)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = 'rgba(12, 28, 30, 0.84)';
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 38);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(164, 214, 200, 0.58)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 38);
  ctx.stroke();

  // Minimalist lotus ripple emblem on left of badge
  const ex = cx - pillW * 0.5 + 42;
  ctx.strokeStyle = '#92d8cc';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(ex, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#f2c872';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ex, cy, 7.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#d4faf4';
  ctx.beginPath();
  ctx.arc(ex, cy, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f0f5f2';
  ctx.fillText(label, ex + 28, cy + 1, 624);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Subtle feathered lantern-gold ripple wave texture for Chorus Drop! */
function createLanternWaveTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 185, 256, 256, 250);
  g.addColorStop(0.0, 'rgba(255, 214, 132, 0)');
  g.addColorStop(0.72, 'rgba(136, 226, 212, 0.14)');
  g.addColorStop(0.87, 'rgba(255, 218, 136, 0.72)');
  g.addColorStop(0.95, 'rgba(156, 238, 228, 0.50)');
  g.addColorStop(1.0, 'rgba(156, 238, 228, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RainLotusRenderer {
  constructor(canvas, initialStage = STAGE_PROFILES['9:16']) {
    this.canvas = canvas;
    this.stage = resolveStageProfile(initialStage);

    this.renderer = createNativeMsaaRenderer(canvas, this.stage);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#10191c');

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(
      createStudioSoftboxScene({
        backgroundHex: 0x081316,
        strips: [
          { size: [18, 3.8], pos: [-4, 12, 4], rot: [Math.PI / 2.1, 0, 0.2], color: '#dff4f6', intensity: 3.1 },
          { size: [3.8, 16], pos: [-12, 4, 3], rot: [0, Math.PI / 2.2, 0], color: '#8ad8d6', intensity: 2.4 },
          { size: [3.4, 16], pos: [12, 3, -2], rot: [0, -Math.PI / 2.2, 0], color: '#ffca78', intensity: 2.6 },
          { size: [10, 2.2], pos: [-1, 7, 12], rot: [0.45, Math.PI, 0], color: '#d8f4f2', intensity: 2.2 },
          { size: [14, 3.0], pos: [0, -8, 2], rot: [-Math.PI / 2, 0, 0], color: '#1b3d3a', intensity: 0.9 },
        ],
      }),
      0.032
    );
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 1.45;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, this.stage.width / this.stage.height, 0.5, 180);
    this.scene.add(this.camera);

    // Subtle real-time studio lights ONLY for dynamic kinetic Raindrop, Firefly & Water-Moon pearl
    this.hemiLight = new THREE.HemisphereLight(0xdff2f4, 0x162828, 0.78);
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight(0xeef8fa, 1.85);
    this.keyLight.position.set(-10, 18, 12);
    this.scene.add(this.keyLight);
    this.rimLight = new THREE.DirectionalLight(0x88dfd8, 1.05);
    this.rimLight.position.set(12, 10, -12);
    this.scene.add(this.rimLight);

    // Crisp Non-Bloomed Orthographic HUD Scene
    this.hudScene = new THREE.Scene();
    this.hudCamera = new THREE.OrthographicCamera(
      -this.stage.width * 0.5, this.stage.width * 0.5,
      this.stage.height * 0.5, -this.stage.height * 0.5,
      -10, 10
    );

    this.sharedUniforms = createDualAtlasSharedUniforms();
    this.rippleUniforms = {
      uTime: { value: 0.0 },
      uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -1, 0)) },
    };

    // Shared PBR Materials for dynamic water-moon pearl, raindrop & firefly
    this.bronzeGoldMat = new THREE.MeshStandardMaterial({
      color: 0xe2be74, metalness: 0.90, roughness: 0.18, envMapIntensity: 1.8,
    });
    this.celadonPearlMat = new THREE.MeshPhysicalMaterial({
      color: 0x7adcd4, metalness: 0.12, roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.02,
      emissive: new THREE.Color('#38bdb4'), emissiveIntensity: 0.34, envMapIntensity: 2.6,
    });

    this.bakedRoot = null;
    this.bakedMats = [];
    this.bakedTextures = [];
    this.lotusPadTemplateMesh = null;
    this.lotusPadBakedMat = null;
    this.glyphTexCache = new Map();

    // Dynamic Jiangnan Mirror Water, Water-Moon Core, Raindrop & Firefly Marbles, Rain Threads & Pools
    this.buildMirrorWaterSurface();
    this.buildCentralWaterMoon();
    this.buildRaindropAndFirefly();
    this.buildRestrainedWaterArcs();
    this.buildWindowedLotusNodePools();
    this.buildImpactVfx();
    this.buildGentleRainThreads();

    this.plan = null;
    this.hudSubtitle = null;
    this.clipBadgeMesh = null;

    // Async load Blender Cycles 2K HDR baked atlases + Draco GLB (awaited by window.__studioReady!)
    this.readyPromise = this.loadCyclesBakedAssets();
  }

  async loadCyclesBakedAssets() {
    try {
      const { gltf, atlases, textures } = await loadCyclesBakedBundle({
        assetBase: ASSET_BASE,
        glbName: 'rain_lotus_v9_draco.glb',
        atlasFiles: {
          stageVerse: 'atlas_stage_verse.webp',
          stageClimax: 'atlas_stage_climax.webp',
          floorVerse: 'atlas_floor_verse.webp',
          floorClimax: 'atlas_floor_climax.webp',
          propsVerse: 'atlas_props_verse.webp',
          propsClimax: 'atlas_props_climax.webp',
        },
      });

      this.bakedTextures.push(...textures);
      this.bakedRoot = gltf.scene;

      const stageNames = new Set(['Stone_Pond_Basin']);
      const floorNames = new Set(['Courtyard_Paving']);

      this.bakedRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = obj.name;
        const preset = MAT_PRESETS[name] || {};

        if (stageNames.has(name)) {
          const mat = createDualAtlasBakedMaterial(atlases.stageVerse, atlases.stageClimax, this.sharedUniforms, preset);
          obj.material = mat;
          this.bakedMats.push(mat);
        } else if (floorNames.has(name)) {
          const mat = createDualAtlasBakedMaterial(atlases.floorVerse, atlases.floorClimax, this.sharedUniforms, preset);
          obj.material = mat;
          this.bakedMats.push(mat);
        } else {
          const mat = createDualAtlasBakedMaterial(atlases.propsVerse, atlases.propsClimax, this.sharedUniforms, preset);
          obj.material = mat;
          this.bakedMats.push(mat);
          if (name === 'Lotus_Pad_Node') {
            this.lotusPadTemplateMesh = obj;
            this.lotusPadBakedMat = mat;
            obj.visible = false; // Master template cloned into active beat-pad pool!
          }
        }
      });

      this.scene.add(this.bakedRoot);
      this.attachSculptedLotusPadsToPools();
      return true;
    } catch (err) {
      console.error('[V9 S5 Rain-Lotus] Failed loading Cycles-baked GLB/Atlases:', err);
      return false;
    }
  }

  attachSculptedLotusPadsToPools() {
    if (!this.lotusPadTemplateMesh) return;
    const attach = (pool) => {
      for (const slot of pool) {
        if (slot.fallbackPad) slot.fallbackPad.visible = false;
        const pad = new THREE.Mesh(this.lotusPadTemplateMesh.geometry, this.lotusPadBakedMat);
        pad.scale.setScalar(0.96);
        slot.grp.add(pad);
        slot.lotusPad = pad;
      }
    };
    attach(this.mainNodePool);
    attach(this.mirrorNodePool);
  }

  buildMirrorWaterSurface() {
    this.waterMat = createMirrorWaterMaterial(this.sharedUniforms, this.rippleUniforms);
    const waterGeo = new THREE.PlaneGeometry(14.34, 14.34, 1, 1);
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, -0.055, 0);
    this.waterMesh.renderOrder = 6;
    this.scene.add(this.waterMesh);
  }

  buildCentralWaterMoon() {
    this.coreGroup = new THREE.Group();
    this.coreGroup.position.set(0, 0.24, 0);

    // Translucent jade-emerald moon-mirror pool nestled inside the central Song celadon lotus bowl!
    this.bowlMirrorMat = new THREE.MeshPhysicalMaterial({
      color: 0x164a46,
      roughness: 0.05,
      metalness: 0.12,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.76,
      emissive: new THREE.Color('#206b66'),
      emissiveIntensity: 0.24,
      envMapIntensity: 2.2,
    });
    const bowlMirror = new THREE.Mesh(new THREE.CircleGeometry(0.76, 48), this.bowlMirrorMat);
    bowlMirror.rotation.x = -Math.PI / 2;
    bowlMirror.position.y = -0.25;
    this.coreGroup.add(bowlMirror);

    this.moonHaloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.022, 14, 56), this.bronzeGoldMat);
    this.coreGroup.add(this.moonHaloOuter);

    this.moonHaloInner = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 12, 48), this.celadonPearlMat);
    this.moonHaloInner.rotation.y = Math.PI / 2;
    this.coreGroup.add(this.moonHaloInner);

    this.moonPearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xaef6ef,
      metalness: 0.08,
      roughness: 0.04,
      clearcoat: 1.0,
      emissive: new THREE.Color('#4ad2c8'),
      emissiveIntensity: 0.42,
      envMapIntensity: 2.6,
    });
    this.moonPearl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 24), this.moonPearlMat);
    this.coreGroup.add(this.moonPearl);
    this.scene.add(this.coreGroup);
  }

  buildRaindropAndFirefly() {
    // 1. Primary Crystal Aquamarine-Jade Raindrop Pearl (`雨露明珠`)
    this.marbleGroup = new THREE.Group();
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0x8ef2ec,
      metalness: 0.08,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      emissive: new THREE.Color('#42dcd2'),
      emissiveIntensity: 0.42,
      envMapIntensity: 3.1,
    });
    this.marbleCore = new THREE.Mesh(new THREE.SphereGeometry(ORBITAL_BALL_R * 1.12, 40, 30), this.marbleMat);
    this.marbleGroup.add(this.marbleCore);

    this.marbleRing = new THREE.Mesh(new THREE.TorusGeometry(ORBITAL_BALL_R * 1.38, 0.018, 12, 36), this.bronzeGoldMat);
    this.marbleGroup.add(this.marbleRing);

    this.rainGlowTex = createSoftGlowSpriteTex('rgba(182, 252, 246, 0.62)', 'rgba(66, 214, 206, 0.18)');
    const ballHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.rainGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    ballHalo.scale.setScalar(1.42);
    this.marbleGroup.add(ballHalo);
    this.scene.add(this.marbleGroup);

    // Delicate 10-bead crystalline dewdrop comet trail
    this.trailMeshes = [];
    const trailGeo = new THREE.SphereGeometry(ORBITAL_BALL_R * 0.42, 12, 10);
    for (let i = 0; i < 10; i++) {
      const frac = 1 - i / 10;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 3 ? 0xe0fffb : 0x72e2d8,
        transparent: true,
        opacity: frac * frac * 0.48,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.24 + frac * 0.64);
      this.scene.add(m);
      this.trailMeshes.push(m);
    }

    // 2. Climax 180° Mirror Golden Firefly Lantern Companion (`流萤金珠`)
    this.compGroup = new THREE.Group();
    this.compMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd272,
      metalness: 0.55,
      roughness: 0.10,
      clearcoat: 1.0,
      emissive: new THREE.Color('#f6a82e'),
      emissiveIntensity: 0.52,
      envMapIntensity: 2.8,
    });
    this.compCore = new THREE.Mesh(new THREE.SphereGeometry(ORBITAL_BALL_R * 1.05, 36, 26), this.compMat);
    this.compGroup.add(this.compCore);

    this.compRing = new THREE.Mesh(new THREE.TorusGeometry(ORBITAL_BALL_R * 1.32, 0.016, 12, 32), this.celadonPearlMat);
    this.compGroup.add(this.compRing);

    this.fireflyGlowTex = createSoftGlowSpriteTex('rgba(255, 236, 168, 0.68)', 'rgba(250, 174, 52, 0.22)');
    const compHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.fireflyGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    compHalo.scale.setScalar(1.48);
    this.compGroup.add(compHalo);
    this.compGroup.visible = false;
    this.scene.add(this.compGroup);

    this.compTrailMeshes = [];
    for (let i = 0; i < 9; i++) {
      const frac = 1 - i / 9;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 3 ? 0xfff3c4 : 0xf4b64c,
        transparent: true,
        opacity: frac * frac * 0.48,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.22 + frac * 0.62);
      m.visible = false;
      this.scene.add(m);
      this.compTrailMeshes.push(m);
    }
  }

  buildRestrainedWaterArcs() {
    // DISCIPLINED 60-30-10 LUXURY: Max 7 main + 5 firefly ultra-fine optical water-silk threads!
    this.chordGeo = new THREE.CylinderGeometry(0.013, 0.013, 1.0, 8);
    const makeSlot = (hex) => {
      const mat = new THREE.MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.chordGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 14;
      this.scene.add(mesh);
      return { mesh, mat };
    };
    this.mainChordPool = Array.from({ length: 7 }, () => makeSlot(0x88ece2));
    this.mirrorChordPool = Array.from({ length: 5 }, () => makeSlot(0xf6c86a));
  }

  buildWindowedLotusNodePools() {
    const fallbackPadGeo = new THREE.CylinderGeometry(0.42, 0.38, 0.04, 24);
    const fallbackPadMat = new THREE.MeshStandardMaterial({ color: 0x246244, roughness: 0.4 });
    const dewGemGeo = new THREE.SphereGeometry(0.14, 20, 14);
    const sealGeo = new THREE.PlaneGeometry(0.90, 0.90);

    const makeSlot = (isFireflyMirror) => {
      const grp = new THREE.Group();

      const fallbackPad = new THREE.Mesh(fallbackPadGeo, fallbackPadMat);
      fallbackPad.position.y = -0.02;
      grp.add(fallbackPad);

      // Luminous dewdrop pearl resting right inside the lotus leaf's celadon dew-collar!
      const gemMat = new THREE.MeshPhysicalMaterial({
        color: isFireflyMirror ? 0xffd06e : 0x8ef4ec,
        metalness: isFireflyMirror ? 0.45 : 0.10,
        roughness: 0.05,
        clearcoat: 1.0,
        emissive: new THREE.Color(isFireflyMirror ? '#f2ae3c' : '#4adcd0'),
        emissiveIntensity: 0.28,
        envMapIntensity: 2.5,
      });
      const gem = new THREE.Mesh(dewGemGeo, gemMat);
      gem.position.y = 0.14;
      grp.add(gem);

      let glyphMesh = null;
      let glyphMat = null;
      if (!isFireflyMirror) {
        glyphMat = new THREE.MeshBasicMaterial({
          transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
        });
        glyphMesh = new THREE.Mesh(sealGeo, glyphMat);
        glyphMesh.position.set(0, 0.94, 0);
        glyphMesh.renderOrder = 40;
        grp.add(glyphMesh);
      }

      grp.visible = false;
      this.scene.add(grp);
      return { grp, fallbackPad, lotusPad: null, gem, gemMat, glyphMesh, glyphMat, lastGlyphKey: '' };
    };

    this.mainNodePool = Array.from({ length: 14 }, () => makeSlot(false));
    this.mirrorNodePool = Array.from({ length: 8 }, () => makeSlot(true));
  }

  buildImpactVfx() {
    // Crisp hairline water-ripple caustic ring supplementing the real GPU water normal waves
    const ringGeo = new THREE.RingGeometry(0.26, 0.30, 40);
    this.vfxSlots = [];
    for (let s = 0; s < 6; s++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xa2f4ec, transparent: true, opacity: 0, depthWrite: false,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 16;
      ring.visible = false;
      this.scene.add(ring);
      this.vfxSlots.push({ ring, ringMat });
    }

    this.lanternWaveTex = createLanternWaveTex();
    this.lanternWaveMat = new THREE.MeshBasicMaterial({
      map: this.lanternWaveTex, transparent: true, opacity: 0, depthWrite: false,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    this.lanternWaveMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.lanternWaveMat);
    this.lanternWaveMesh.rotation.x = -Math.PI / 2;
    this.lanternWaveMesh.renderOrder = 18;
    this.lanternWaveMesh.visible = false;
    this.scene.add(this.lanternWaveMesh);
  }

  buildGentleRainThreads() {
    // 38 whisper-fine tapered Jiangnan drizzle droplets (soft, poetic, zero stiff wire lines!)
    const rainGeo = new THREE.CylinderGeometry(0.0015, 0.0075, 0.72, 5);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xc8eef2, transparent: true, opacity: 0.14, depthWrite: false,
    });
    this.rainThreads = [];
    for (let i = 0; i < 38; i++) {
      const m = new THREE.Mesh(rainGeo, this.rainMat);
      const seedA = Math.sin(i * 12.9898) * 43758.5453;
      const seedB = Math.sin(i * 78.233 + 1.7) * 43758.5453;
      const seedC = Math.sin(i * 39.425 + 4.1) * 43758.5453;
      const fx = seedA - Math.floor(seedA);
      const fz = seedB - Math.floor(seedB);
      const fp = seedC - Math.floor(seedC);
      m.userData = {
        bx: (fx - 0.5) * 18.0,
        bz: (fz - 0.5) * 18.0,
        phase: fp,
        speed: 0.78 + (i % 5) * 0.14,
      };
      m.rotation.z = 0.15;
      m.renderOrder = 22;
      this.scene.add(m);
      this.rainThreads.push(m);
    }
  }

  getGlyphTexture(ch, ignited) {
    const key = `${ch}:${ignited ? 1 : 0}`;
    if (!this.glyphTexCache.has(key)) {
      this.glyphTexCache.set(key, createCeladonGlyphSealTexture(ch, ignited));
    }
    return this.glyphTexCache.get(key);
  }

  positionChordBeam(slot, x0, z0, x1, z1, yHeight, colorHex, alpha) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.08 || alpha <= 0.01) {
      slot.mesh.visible = false;
      return;
    }
    slot.mesh.visible = true;
    slot.mesh.position.set((x0 + x1) * 0.5, yHeight, (z0 + z1) * 0.5);
    const dir = new THREE.Vector3(dx, 0, dz).normalize();
    slot.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    slot.mesh.scale.set(1, len, 1);
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = alpha;
  }

  setPlan(plan) {
    if (this.clipBadgeMesh) {
      this.hudScene.remove(this.clipBadgeMesh);
      this.clipBadgeMesh.material?.map?.dispose();
      this.clipBadgeMesh.geometry?.dispose();
      this.clipBadgeMesh.material?.dispose();
      this.clipBadgeMesh = null;
    }
    if (this.hudSubtitle?.mesh) {
      this.hudScene.remove(this.hudSubtitle.mesh);
      this.hudSubtitle.tex?.dispose();
      this.hudSubtitle.mesh.geometry?.dispose();
      this.hudSubtitle.mesh.material?.dispose();
      this.hudSubtitle = null;
    }

    this.plan = plan;
    const stage = resolveStageProfile(plan.stage || STAGE_PROFILES['9:16']);
    this.stage = stage;

    this.renderer.setSize(stage.width, stage.height, false);
    this.camera.aspect = stage.width / stage.height;
    this.camera.updateProjectionMatrix();

    this.hudCamera.left = -stage.width * 0.5;
    this.hudCamera.right = stage.width * 0.5;
    this.hudCamera.top = stage.height * 0.5;
    this.hudCamera.bottom = -stage.height * 0.5;
    this.hudCamera.updateProjectionMatrix();

    const subCanvas = document.createElement('canvas');
    subCanvas.width = 1280;
    subCanvas.height = 152;
    const subCtx = subCanvas.getContext('2d');
    const subTex = new THREE.CanvasTexture(subCanvas);
    subTex.colorSpace = THREE.SRGBColorSpace;
    const subWpx = Math.round(stage.width * 0.92);
    const subHpx = Math.round(subWpx * (152 / 1280));
    const subMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(subWpx, subHpx),
      new THREE.MeshBasicMaterial({ map: subTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false })
    );
    subMesh.position.set(0, -(stage.height * 0.5 - 230), 2);
    subMesh.visible = false;
    this.hudScene.add(subMesh);
    this.hudSubtitle = { mesh: subMesh, canvas: subCanvas, ctx: subCtx, tex: subTex, lastKey: '' };

    const badgeTex = createJiangnanBadgeTexture({
      title: `${plan.title || 'Marble Music Studio'}`,
    });
    const badgeBaseY = stage.height * 0.5 - 88;
    const bMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(540, 88),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false })
    );
    bMesh.position.set(0, badgeBaseY, 3);
    bMesh.visible = false;
    bMesh.userData = { baseY: badgeBaseY };
    this.hudScene.add(bMesh);
    this.clipBadgeMesh = bMesh;
  }

  render(time, options = {}) {
    if (!this.plan) return null;
    const showLyrics = options.showLyrics ?? true;
    const clipStart = options.clipStart;
    const clipDur = options.clipDur;

    const ball = this.plan.evaluateBall(time);
    const camPose = this.plan.evaluateCamera3d(time);
    const climaxMix = camPose.climaxMix ?? 0;

    // 1. Update 3/4 Suzhou Garden Diorama Camera & Dual-Mood Cycles Shader Uniforms!
    this.camera.fov = camPose.fovDeg || 46;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(camPose.eye[0], camPose.eye[1], camPose.eye[2]);
    this.camera.up.set(camPose.up[0], camPose.up[1], camPose.up[2]);
    this.camera.lookAt(camPose.target[0], camPose.target[1], camPose.target[2]);

    this.sharedUniforms.uClimaxMix.value = climaxMix;
    this.sharedUniforms.uBallPos.value.set(ball.x, ball.y + 0.16, ball.z);
    this.rippleUniforms.uTime.value = time;

    // Smooth background & dynamic jewel light temperature shift matching Cycles Verse↔Climax!
    this.scene.background.set('#142024').lerp(new THREE.Color('#050b10'), climaxMix);
    this.keyLight.color.set('#eef8fa').lerp(new THREE.Color('#ffcf84'), climaxMix);
    this.keyLight.intensity = 1.85 - climaxMix * 0.25;

    // 2. Central Floating Celadon Water-Moon Sculpture
    const spin = 0.72 + climaxMix * 0.85;
    this.moonHaloOuter.rotation.set(time * 0.32 * spin, time * 0.48 * spin, 0);
    this.moonHaloInner.rotation.set(-time * 0.40 * spin, 0, time * 0.54 * spin);
    this.moonPearl.position.y = Math.sin(time * 2.2) * 0.04;
    this.moonPearlMat.emissive.set('#4ad2c8').lerp(new THREE.Color('#f4ae3c'), climaxMix);
    this.moonPearlMat.emissiveIntensity = 0.38 + climaxMix * 0.78;
    if (this.bowlMirrorMat) {
      this.bowlMirrorMat.emissive.set('#206b66').lerp(new THREE.Color('#c88226'), climaxMix);
      this.bowlMirrorMat.emissiveIntensity = 0.24 + climaxMix * 0.42;
    }

    // 3. Position Aquamarine Raindrop Pearl & Climax Firefly Companion
    this.marbleGroup.position.set(ball.x, ball.y + 0.05, ball.z);
    this.marbleCore.rotation.set(ball.roll * 0.35, ball.roll * 0.7, 0);
    this.marbleRing.rotation.set(time * 2.2, time * 1.5, 0.35);
    for (let k = 0; k < this.trailMeshes.length; k++) {
      const past = this.plan.evaluateBall(Math.max(0, time - (k + 1) * 0.013));
      this.trailMeshes[k].position.set(past.x, past.y + 0.05, past.z);
    }

    const comp = this.plan.evaluateCompanion ? this.plan.evaluateCompanion(time) : null;
    if (comp && comp.active) {
      this.compGroup.visible = true;
      this.compGroup.position.set(comp.x, comp.y + 0.05, comp.z);
      this.compGroup.scale.setScalar(0.65 + comp.alpha * 0.35);
      this.compRing.rotation.set(-time * 2.4, time * 1.8, 0.3);
      this.sharedUniforms.uCompPos.value.set(comp.x, comp.y + 0.16, comp.z);
      this.sharedUniforms.uCompAlpha.value = comp.alpha;
      for (let k = 0; k < this.compTrailMeshes.length; k++) {
        const past = this.plan.evaluateCompanion(Math.max(0, time - (k + 1) * 0.013));
        const showT = Boolean(past && past.active);
        this.compTrailMeshes[k].visible = showT;
        if (showT) this.compTrailMeshes[k].position.set(past.x, past.y + 0.05, past.z);
      }
    } else {
      this.compGroup.visible = false;
      this.sharedUniforms.uCompAlpha.value = 0.0;
      this.compTrailMeshes.forEach((m) => { m.visible = false; });
    }

    // 4. Gentle Atmospheric Jiangnan Diagonal Rain Threads
    this.rainMat.color.set('#cceef2').lerp(new THREE.Color('#ffe0a8'), climaxMix * 0.42);
    this.rainMat.opacity = 0.14 - climaxMix * 0.03;
    for (let i = 0; i < this.rainThreads.length; i++) {
      const m = this.rainThreads[i];
      const u = (time * m.userData.speed + m.userData.phase) % 1.0;
      const y = 11.5 * (1.0 - u) - 0.2;
      m.position.set(m.userData.bx - u * 1.85, y, m.userData.bz);
    }

    // 5. Restrained Luminous Water-Silk Arcs (MAX 7 main + 5 firefly — crisp, poetic!)
    const CHORD_LIFE = 4.2;
    let mainSlotIdx = 0;
    let mirSlotIdx = 0;
    const chords = this.plan.chords || [];
    const compWindows = this.plan.companionWindows || [];
    const inMirrorWindow = (ct) => {
      for (const cw of compWindows) {
        if (ct >= cw.t0 - 0.02 && ct <= cw.t1 + 0.02) return true;
      }
      return false;
    };

    for (let i = chords.length - 1; i >= 0; i--) {
      const ch = chords[i];
      if (ch.t0 > time) continue;
      if (time - ch.t1 > CHORD_LIFE) break;

      const isDrawing = time < ch.t1;
      const u = isDrawing ? Math.max(0, Math.min(1, (time - ch.t0) / Math.max(0.001, ch.t1 - ch.t0))) : 1;
      const ex = ch.x0 + (ch.x1 - ch.x0) * u;
      const ez = ch.z0 + (ch.z1 - ch.z0) * u;

      const age = isDrawing ? 0 : time - ch.t1;
      const fade = Math.pow(Math.max(0, 1 - age / CHORD_LIFE), 1.65);
      const alpha = Math.min(0.80, fade * (isDrawing ? 0.80 : 0.48));
      const colHex = ch.isClimax || climaxMix > 0.55 ? (i % 2 === 0 ? 0xf8d88a : 0x7eeae0) : (i % 2 === 0 ? 0x9cf2ea : 0xd8f4ec);

      if (mainSlotIdx < this.mainChordPool.length) {
        this.positionChordBeam(this.mainChordPool[mainSlotIdx++], ch.x0, ch.z0, ex, ez, 0.05, colHex, alpha);
      }
      if (inMirrorWindow(ch.t0) && mirSlotIdx < this.mirrorChordPool.length) {
        this.positionChordBeam(this.mirrorChordPool[mirSlotIdx++], -ch.x0, -ch.z0, -ex, -ez, 0.06, 0xf6c462, alpha * 0.78);
      }
    }
    for (let s = mainSlotIdx; s < this.mainChordPool.length; s++) this.mainChordPool[s].mesh.visible = false;
    for (let s = mirSlotIdx; s < this.mirrorChordPool.length; s++) this.mirrorChordPool[s].mesh.visible = false;

    // 6. Windowed Sculpted Botanical Lotus-Leaf Beat Pads + GPU Concentric Water Ripples!
    const activeVfx = [];
    const gpuRipples = [];
    let nodeSlotIdx = 0;
    let mirNodeIdx = 0;
    const obsList = this.plan.obstacles || [];

    for (let i = 0; i < obsList.length; i++) {
      const obs = obsList[i];
      const dt = time - obs.time;
      if (dt < -1.8) break;
      if (dt > 2.2) continue;

      // Feed live physical beat strikes directly into the GPU Mirror Water Ripple Shader!
      if (dt >= 0 && dt < 2.1 && gpuRipples.length < MAX_RIPPLES - 3) {
        gpuRipples.push([obs.wx, obs.wz, dt, obs.isStrong ? 1.15 : 0.82]);
        if (inMirrorWindow(obs.time) && gpuRipples.length < MAX_RIPPLES - 3) {
          gpuRipples.push([-obs.wx, -obs.wz, dt, 0.78]);
        }
      }

      if (dt <= 2.0 && nodeSlotIdx < this.mainNodePool.length) {
        const slot = this.mainNodePool[nodeSlotIdx++];
        const appear = dt < 0 ? Math.max(0, 1 + dt / 1.8) : 1;
        const disappear = dt > 0 ? Math.max(0, 1 - dt / 2.0) : 1;
        const visScale = Math.pow(appear, 0.7) * Math.pow(disappear, 0.8);
        const struck = dt >= -0.015;
        const burst = dt >= 0 && dt < 0.65 ? Math.exp(-dt * 4.8) : 0;
        // Authentic soft water-surface bobbing & elastic dip when raindrop lands on the floating lotus pad!
        const waterBob = Math.sin(time * 2.4 + i * 1.1) * 0.018;
        const dipRecoil = dt >= 0 && dt < 0.65 ? Math.sin(dt * 26) * Math.exp(-dt * 6.5) * 0.14 : 0;

        slot.grp.visible = visScale > 0.04;
        slot.grp.position.set(obs.wx, waterBob - dipRecoil, obs.wz);
        // Rotate ONLY the sculpted lotus pad mesh (NEVER slot.grp!) so billboard glyph seals stay 100% camera-facing!
        if (slot.lotusPad) slot.lotusPad.rotation.y = (i * 1.37) % (Math.PI * 2);
        slot.grp.scale.setScalar(0.35 + visScale * 0.65);

        slot.gem.scale.setScalar(1.0 + burst * 0.45);
        slot.gemMat.emissive.set(obs.isClimaxTrigger || climaxMix > 0.6 ? '#ffca60' : struck ? '#76f6ec' : '#32a8a0');
        slot.gemMat.emissiveIntensity = (struck ? 0.62 : 0.18) + burst * 1.7;

        // Minimalist Song-Celadon / Ink-Jade Seal ONLY on imminent/freshly struck syllable (`[-0.35s .. +1.35s]`)
        const hasGlyph = isPlayableGlyphToken(obs.char);
        if (hasGlyph && slot.glyphMesh && dt >= -0.35 && dt <= 1.35) {
          const gAlpha = dt < 0 ? (0.35 + dt) / 0.35 * 0.55 : Math.max(0, 1 - dt / 1.35);
          slot.glyphMesh.visible = gAlpha > 0.04;
          if (slot.glyphMesh.visible) {
            const gKey = `${obs.char}:${struck ? 1 : 0}`;
            if (slot.lastGlyphKey !== gKey) {
              slot.glyphMat.map = this.getGlyphTexture(obs.char, struck);
              slot.glyphMat.needsUpdate = true;
              slot.lastGlyphKey = gKey;
            }
            slot.glyphMat.opacity = gAlpha * (struck ? 0.96 : 0.65);
            slot.glyphMesh.position.y = 0.94 + burst * 0.18;
            slot.glyphMesh.quaternion.copy(this.camera.quaternion);
          }
        } else if (slot.glyphMesh) {
          slot.glyphMesh.visible = false;
        }

        if (dt >= 0 && dt < 0.72 && activeVfx.length < this.vfxSlots.length) {
          activeVfx.push({ wx: obs.wx, wz: obs.wz, dt, isGold: Boolean(obs.isClimaxTrigger || climaxMix > 0.6) });
        }
      }

      if (dt <= 1.8 && inMirrorWindow(obs.time) && mirNodeIdx < this.mirrorNodePool.length) {
        const mSlot = this.mirrorNodePool[mirNodeIdx++];
        const appear = dt < 0 ? Math.max(0, 1 + dt / 1.6) : 1;
        const disappear = dt > 0 ? Math.max(0, 1 - dt / 1.8) : 1;
        const visScale = Math.pow(appear, 0.7) * Math.pow(disappear, 0.8);
        const burst = dt >= 0 && dt < 0.65 ? Math.exp(-dt * 4.8) : 0;
        const dipRecoil = dt >= 0 && dt < 0.6 ? Math.sin(dt * 26) * Math.exp(-dt * 6.5) * 0.12 : 0;
        mSlot.grp.visible = visScale > 0.05;
        mSlot.grp.position.set(-obs.wx, -dipRecoil, -obs.wz);
        if (mSlot.lotusPad) mSlot.lotusPad.rotation.y = -(i * 1.15) % (Math.PI * 2);
        mSlot.grp.scale.setScalar(0.35 + visScale * 0.62);
        mSlot.gem.scale.setScalar(1.0 + burst * 0.42);
        mSlot.gemMat.emissiveIntensity = 0.42 + burst * 1.55;
      }
    }
    for (let s = nodeSlotIdx; s < this.mainNodePool.length; s++) this.mainNodePool[s].grp.visible = false;
    for (let s = mirNodeIdx; s < this.mirrorNodePool.length; s++) this.mirrorNodePool[s].grp.visible = false;

    // Add 3 gentle deterministic ambient raindrop ripples across calm water spots so the pond is ALWAYS alive!
    const ambSpots = [[-3.8, 3.2, 0.0], [3.6, -2.9, 0.72], [-2.2, -4.6, 1.44]];
    for (let a = 0; a < ambSpots.length && gpuRipples.length < MAX_RIPPLES; a++) {
      const [ax, az, off] = ambSpots[a];
      const age = (time * 0.85 + off) % 2.15;
      gpuRipples.push([ax, az, age, 0.36]);
    }
    const rArr = this.rippleUniforms.uRipples.value;
    for (let k = 0; k < MAX_RIPPLES; k++) {
      if (k < gpuRipples.length) {
        const [rx, rz, rage, ramp] = gpuRipples[k];
        rArr[k].set(rx, rz, rage, ramp);
      } else {
        rArr[k].set(0, 0, -1, 0);
      }
    }

    // 7. Crisp Caustic Water Ripple Rings & Chorus Lantern-Gold Pond Wave
    for (let s = 0; s < this.vfxSlots.length; s++) {
      const slot = this.vfxSlots[s];
      if (s < activeVfx.length) {
        const v = activeVfx[s];
        const p = v.dt / 0.72;
        slot.ring.visible = true;
        slot.ring.position.set(v.wx, 0.01, v.wz);
        slot.ring.scale.setScalar(0.75 + Math.pow(p, 0.65) * 4.4);
        slot.ringMat.color.setHex(v.isGold ? 0xf8d278 : 0x9ef6ee);
        slot.ringMat.opacity = (1 - p) * (1 - p) * 0.68;
      } else {
        slot.ring.visible = false;
      }
    }

    let waveShown = false;
    for (const ev of this.plan.climaxEvents || []) {
      const dtEv = time - ev.time;
      if (dtEv >= 0 && dtEv < 1.55) {
        const p = dtEv / 1.55;
        const ease = 1 - Math.pow(1 - p, 2.2);
        this.lanternWaveMesh.visible = true;
        this.lanternWaveMesh.position.set(0, 0.06, 0);
        this.lanternWaveMesh.scale.setScalar(1.4 + ease * 15.8);
        this.lanternWaveMat.opacity = (1 - p) * 0.80;
        waveShown = true;
        break;
      }
    }
    if (!waveShown) this.lanternWaveMesh.visible = false;

    // 8. Adaptive Editorial HUD Karaoke Subtitle (Non-Bloomed Crisp Typography!)
    if (this.hudSubtitle) {
      let activeLy = null;
      if (showLyrics) {
        for (const ly of this.plan.lyrics || []) {
          if (time >= ly.time - 0.16 && time <= (ly.endTime || ly.time + 4.0) + 0.22) {
            activeLy = ly;
            break;
          }
        }
      }
      if (activeLy) {
        const dtS = time - activeLy.time;
        const dtE = (activeLy.endTime || activeLy.time + 4.0) - time;
        const alpha = Math.min(1, Math.max(0, (dtS + 0.16) / 0.24)) * Math.min(1, Math.max(0, (dtE + 0.22) / 0.28));
        const key = `${activeLy.id}@${Math.round(time * 30)}`;
        if (this.hudSubtitle.lastKey !== key) {
          drawHudKaraokeRibbon(this.hudSubtitle.ctx, this.hudSubtitle.canvas, activeLy, time, true, 1.0);
          this.hudSubtitle.tex.needsUpdate = true;
          this.hudSubtitle.lastKey = key;
        }
        this.hudSubtitle.mesh.visible = alpha > 0.02;
        this.hudSubtitle.mesh.material.opacity = alpha * 0.96;
      } else {
        this.hudSubtitle.mesh.visible = false;
      }
    }

    if (this.clipBadgeMesh && Number.isFinite(clipStart) && Number.isFinite(clipDur) && clipDur > 0 && clipDur < this.plan.duration - 2) {
      const relT = time - clipStart;
      if (relT >= 0 && relT < 3.2) {
        const fadeIn = Math.min(1, relT / 0.35);
        const fadeOut = relT > 2.45 ? Math.max(0, 1 - (relT - 2.45) / 0.75) : 1;
        const alpha = fadeIn * fadeOut;
        const easeSlide = 1 - Math.pow(1 - fadeIn, 3);
        this.clipBadgeMesh.visible = alpha > 0.01;
        this.clipBadgeMesh.material.opacity = alpha * 0.95;
        this.clipBadgeMesh.position.y = this.clipBadgeMesh.userData.baseY + (1 - easeSlide) * 24;
      } else {
        this.clipBadgeMesh.visible = false;
      }
    } else if (this.clipBadgeMesh) {
      this.clipBadgeMesh.visible = false;
    }

    // Direct Native MSAA Render + Isolated Non-Bloomed Orthographic HUD Overlay!
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.hudScene, this.hudCamera);
    this.renderer.autoClear = true;

    return ball;
  }

  dispose() {
    this.glyphTexCache.forEach((tex) => tex.dispose());
    this.glyphTexCache.clear();
    this.bakedTextures.forEach((tex) => tex.dispose());
    this.bakedTextures = [];
    this.bakedMats.forEach((m) => m.dispose());
    this.bakedMats = [];
    this.waterMat?.dispose();
    this.rainGlowTex?.dispose();
    this.fireflyGlowTex?.dispose();
    this.lanternWaveTex?.dispose();
    this.envRT?.dispose();
    this.renderer?.dispose();
  }
}
