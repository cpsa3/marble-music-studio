/**
 * V9.0 Reusable Three.js Cycles-Baked Film-Grade Runtime Kit (`engine/render/cyclesBakedKit.js`).
 *
 * Encapsulates every hard-won V9.0 engineering invariant proven in `orbitalAstrolabeRenderer.js`
 * and our dual-state Cycles studio baking workflow so any future Cycles-baked style (S4 / S5 / S6 / S7 / ...) plugs in cleanly:
 *   1. Native hardware MSAA WebGLRenderer + `NoToneMapping` + `SRGBColorSpace` (zero double-gamma, zero bloom smear!)
 *   2. Zero-seam ACES baked texture setup (`flipY = false`, `NoColorSpace`, `LinearFilter`, `generateMipmaps = false`)
 *   3. Customizable multi-strip Studio Softbox PMREM IBL for live moving PBR marbles, water, & glass
 *   4. Dual-Atlas Cycles-GI Shader (`createDualAtlasBakedMaterial`):
 *        - Smooth `uClimaxMix` Verse ↔ Climax GI cross-fade (Daylight ↔ Night/Golden Cove)
 *        - View-dependent dual-softbox Fresnel + anisotropic specular modulated by local baked AO
 *        - Optional metallic contrast curve (`isMetal`) for rich 18K brass/titanium
 *        - Real-time dynamic primary & companion marble point-light reflections across baked surfaces
 *        - Optional radial studio vignette falloff on large seamless floor meshes
 *   5. Parallel Draco `.glb` + WebP atlas async loader (`loadCyclesBakedBundle`) returning clean `dispose()`
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export const DEFAULT_DRACO_PATH = '../node_modules/three/examples/jsm/libs/draco/gltf/';

/** Create a crisp native hardware MSAA WebGLRenderer configured for already-ACES-baked Cycles scenes. */
export function createNativeMsaaRenderer(canvas, stage) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(stage.width, stage.height, false);
  renderer.setPixelRatio(1);
  // CRITICAL V9 INVARIANT: Baked atlases are ALREADY ACES Filmic sRGB; never re-tonemap!
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

/** Configure an already-ACES-tonemapped Cycles baked atlas texture (zero double-gamma, zero mip bleed). */
export function configBakedTexture(tex) {
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

/** Build a high-contrast multi-strip studio softbox scene for `PMREMGenerator.fromScene`. */
export function createStudioSoftboxScene({
  backgroundHex = 0x0a0d14,
  strips = [
    { size: [18, 3.4], pos: [-4, 12, 4], rot: [Math.PI / 2.1, 0, 0.2], color: '#fff3df', intensity: 3.4 },
    { size: [3.6, 16], pos: [-12, 4, 3], rot: [0, Math.PI / 2.2, 0], color: '#a8d6ff', intensity: 2.4 },
    { size: [3.2, 16], pos: [12, 3, -2], rot: [0, -Math.PI / 2.2, 0], color: '#ffd28e', intensity: 2.8 },
    { size: [10, 2.0], pos: [-1, 7, 12], rot: [0.45, Math.PI, 0], color: '#e8f3ff', intensity: 2.4 },
    { size: [14, 3.0], pos: [0, -8, 2], rot: [-Math.PI / 2, 0, 0], color: '#5a4430', intensity: 0.9 },
  ],
} = {}) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(backgroundHex);

  for (const s of strips) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(s.color).multiplyScalar(s.intensity),
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.size[0], s.size[1]), mat);
    mesh.position.set(...s.pos);
    mesh.rotation.set(...s.rot);
    envScene.add(mesh);
  }
  return envScene;
}

/** Create shared uniforms updated once per frame across every Cycles-baked mesh in the scene. */
export function createDualAtlasSharedUniforms() {
  return {
    uClimaxMix: { value: 0.0 },
    uBallPos: { value: new THREE.Vector3(0, 0.4, 0) },
    uCompPos: { value: new THREE.Vector3(0, 0.4, 0) },
    uCompAlpha: { value: 0.0 },
  };
}

/**
 * Dual-Atlas Cycles Baked-GI + View-Dependent Fresnel/Specular + Dynamic Flying-Marble Point-Light Shader.
 *
 * Works identically for wood, marble, ceramic, brass, slate, stone courtyards, and seamless floor surrounds!
 */
export function createDualAtlasBakedMaterial(verseTex, climaxTex, sharedUniforms, options = {}) {
  const {
    spec = 0.16,
    shiny = 34.0,
    fresnel = 0.10,
    ballResp = 0.5,
    isMetal = 0.0,
    specCol = [1.0, 0.95, 0.86],
    climaxRimCol = [1.0, 0.78, 0.38],
    coolRimCol = [0.68, 0.86, 1.0],
    ballLightCol = [0.32, 0.72, 1.0],
    compLightCol = [1.0, 0.76, 0.34],
    metalPower = 1.18,
    metalTint = [1.03, 0.97, 0.86],
    isFloor = false,
    vignetteInner = 13.0,
    vignetteOuter = 38.0,
    vignetteMin = 0.38,
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uVerseMap: { value: verseTex },
      uClimaxMap: { value: climaxTex },
      uClimaxMix: sharedUniforms.uClimaxMix,
      uBallPos: sharedUniforms.uBallPos,
      uCompPos: sharedUniforms.uCompPos,
      uCompAlpha: sharedUniforms.uCompAlpha,
      uSpecStrength: { value: spec },
      uShininess: { value: shiny },
      uFresnel: { value: fresnel },
      uBallResp: { value: ballResp },
      uIsMetal: { value: isMetal },
      uSpecColor: { value: new THREE.Vector3(...specCol) },
      uClimaxRimColor: { value: new THREE.Vector3(...climaxRimCol) },
      uCoolRimColor: { value: new THREE.Vector3(...coolRimCol) },
      uBallLightColor: { value: new THREE.Vector3(...ballLightCol) },
      uCompLightColor: { value: new THREE.Vector3(...compLightCol) },
      uMetalPower: { value: metalPower },
      uMetalTint: { value: new THREE.Vector3(...metalTint) },
      uIsFloor: { value: isFloor ? 1.0 : 0.0 },
      uVignetteParams: { value: new THREE.Vector3(vignetteOuter, vignetteInner, vignetteMin) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uVerseMap;
      uniform sampler2D uClimaxMap;
      uniform float uClimaxMix;
      uniform vec3 uBallPos;
      uniform vec3 uCompPos;
      uniform float uCompAlpha;
      uniform float uSpecStrength;
      uniform float uShininess;
      uniform float uFresnel;
      uniform float uBallResp;
      uniform float uIsMetal;
      uniform vec3 uSpecColor;
      uniform vec3 uClimaxRimColor;
      uniform vec3 uCoolRimColor;
      uniform vec3 uBallLightColor;
      uniform vec3 uCompLightColor;
      uniform float uMetalPower;
      uniform vec3 uMetalTint;
      uniform float uIsFloor;
      uniform vec3 uVignetteParams;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 cVerse = texture2D(uVerseMap, vUv).rgb;
        vec3 cClimax = texture2D(uClimaxMap, vUv).rgb;
        vec3 col = mix(cVerse, cClimax, uClimaxMix);

        if (uIsMetal > 0.5) {
          col = pow(max(col, vec3(0.0001)), vec3(uMetalPower)) * uMetalTint;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        vec3 L1 = normalize(mix(vec3(-0.54, 0.72, 0.44), vec3(-0.35, 0.62, 0.50), uClimaxMix));
        vec3 L2 = normalize(vec3(0.62, 0.56, -0.54));
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);

        float spec1 = pow(max(dot(N, H1), 0.0), uShininess) * uSpecStrength * mix(0.85, 0.52, uClimaxMix);
        float spec2 = pow(max(dot(N, H2), 0.0), uShininess * 0.78) * uSpecStrength * 0.42;
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.6) * uFresnel;

        // Preserve velvety Cycles AO shadows inside crevices while lifting exposed chamfers
        float aoMask = smoothstep(0.03, 0.24, dot(col, vec3(0.299, 0.587, 0.114)));
        vec3 warmRim = mix(uSpecColor, uClimaxRimColor, uClimaxMix * 0.65);
        col += (warmRim * spec1 + uCoolRimColor * spec2 + mix(warmRim, uCoolRimColor, 0.30) * fres) * (0.24 + 0.76 * aoMask);

        // Live dynamic illumination from moving primary & companion marbles
        if (uBallResp > 0.01) {
          vec3 toB = uBallPos - vWorldPos;
          float dB = length(toB);
          float attB = 1.0 / (1.0 + 0.48 * dB * dB);
          vec3 LB = toB / max(dB, 0.001);
          float diffB = max(dot(N, LB), 0.0);
          float specB = pow(max(dot(N, normalize(LB + V)), 0.0), 46.0);
          col += uBallLightColor * (diffB * 0.24 + specB * 0.55) * attB * uBallResp;

          if (uCompAlpha > 0.01) {
            vec3 toC = uCompPos - vWorldPos;
            float dC = length(toC);
            float attC = 1.0 / (1.0 + 0.48 * dC * dC);
            vec3 LC = toC / max(dC, 0.001);
            float diffC = max(dot(N, LC), 0.0);
            float specC = pow(max(dot(N, normalize(LC + V)), 0.0), 46.0);
            col += uCompLightColor * (diffC * 0.26 + specC * 0.58) * attC * uBallResp * uCompAlpha;
          }
        }

        if (uIsFloor > 0.5) {
          float radial = length(vWorldPos.xz);
          float vig = smoothstep(uVignetteParams.x, uVignetteParams.y, radial);
          col *= mix(uVignetteParams.z, 1.0, vig);
        }

        gl_FragColor = vec4(min(col, vec3(0.975)), 1.0);
      }
    `,
    transparent: false,
    depthWrite: true,
    toneMapped: false,
  });
}

/** Attach optical Fresnel glass material + crisp beveled rim edge line to a glass/crystal mesh. */
export function applyOpticalRimGlass(mesh, {
  color = 0xe6f2fc,
  opacity = 0.16,
  edgeColor = 0xe8f3ff,
  edgeOpacity = 0.28,
  edgeAngleDeg = 28,
} = {}) {
  mesh.material = new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.04,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const edges = new THREE.EdgesGeometry(mesh.geometry, edgeAngleDeg);
  const rimLine = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: edgeColor, transparent: true, opacity: edgeOpacity })
  );
  mesh.add(rimLine);
  return rimLine;
}

/**
 * Load a Cycles-baked Draco `.glb` + named WebP atlases in parallel.
 *
 * Example:
 *   const { gltf, atlases } = await loadCyclesBakedBundle({
 *     assetBase: '../assets/baked/astrolabe_v9',
 *     glbName: 'astrolabe_v9_draco.glb',
 *     atlasFiles: {
 *       stageVerse: 'atlas_stage_verse.webp',
 *       stageClimax: 'atlas_stage_climax.webp',
 *     },
 *   });
 */
export async function loadCyclesBakedBundle({
  assetBase,
  glbName,
  atlasFiles = {},
  dracoPath = DEFAULT_DRACO_PATH,
}) {
  const texLoader = new THREE.TextureLoader();
  const textures = [];

  const entries = Object.entries(atlasFiles);
  const texPromises = entries.map(
    ([key, filename]) =>
      new Promise((resolve, reject) => {
        texLoader.load(
          `${assetBase}/${filename}`,
          (t) => {
            configBakedTexture(t);
            textures.push(t);
            resolve([key, t]);
          },
          undefined,
          reject
        );
      })
  );

  const gltfLoader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(dracoPath);
  gltfLoader.setDRACOLoader(dracoLoader);

  const glbPromise = new Promise((resolve, reject) => {
    gltfLoader.load(`${assetBase}/${glbName}`, resolve, undefined, reject);
  });

  try {
    const [gltf, ...loadedPairs] = await Promise.all([glbPromise, ...texPromises]);
    const atlases = Object.fromEntries(loadedPairs);
    return { gltf, atlases, textures };
  } finally {
    dracoLoader.dispose();
  }
}

/** Soft radial catchlight sprite texture for moving hero objects (replaces screen-smearing Bloom!). */
export function createSoftGlowSpriteTex(innerRgba, outerRgba, size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, size * 0.03, half, half, half - 2);
  g.addColorStop(0.0, innerRgba);
  g.addColorStop(0.35, outerRgba);
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
