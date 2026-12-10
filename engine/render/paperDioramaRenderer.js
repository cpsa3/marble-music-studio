/**
 * V10.0 Paradigm ② Style S4 — Japanese Walnut Shadow-Box Paper Diorama (`paper-diorama`).
 *
 * Upgraded to full Blender 5.0 Metal GPU Cycles 2K HDR Dual-Mood Baked GI + Modular Hero Kitbash:
 *  1. Built cleanly on `engine/render/cyclesBakedKit.js` (Native MSAA + `NoToneMapping` + `SRGBColorSpace`):
 *       - Loads `paper_diorama_v9_draco.glb` (141 KB / 16,447 sculpted faces) + 4 zero-seam 2K HDR WebP atlases
 *         (`atlas_box_{verse,climax}.webp` & `atlas_kitbash_{verse,climax}.webp`):
 *           • `verse`  : Sun-Drenched Japanese Afternoon Window (Venetian-blind diagonal light shafts, crisp
 *                        cream washi sky, sage/oat/terracotta/moss layered hills & perched sparrows on copper wires)
 *           • `climax` : Dramatic Golden-Hour Orange-Sea Backlit Sunset Lantern Shadow-Box (blazing 2700K
 *                        embedded walnut side coves, glowing amber sunset portal & twilight plum shadows!)
 *  2. Modular Cycles Hero Kitbash Mechanisms (`9` millimeter-beveled wooden/brass meshes cloned on demand):
 *       - `Hero_Letterpress_Tile` (`charTile`): honey-walnut stamp tray + brass corner pins + recessed dynamic
 *         hand-lettered washi kanji face (sepia raw print -> vivid coral-sage botanical watercolor stamp on strike!)
 *       - `Hero_Marimba_Box` + 4× animated `Hero_Marimba_Key` (`guzhengString` / `chimeBar`)
 *       - `Hero_Pinwheel_Hub` + spinning 4-blade beveled `Hero_Pinwheel_Blades`
 *       - `Hero_Sunburst_Medallion` (`splitPrism`) triggering the orange-sea backlit sunset wave!
 *       - `Hero_Cuboro_Tie` wooden-brass railway sleepers along Cubic-Bezier twin birch marble bridges
 *       - `Hero_Origami_Plane` & `Hero_Star_Chime` for chorus companion flights
 *  3. Real-Time Drop-Shadow Hybrid:
 *       - Transparent `THREE.ShadowMaterial` receiver floats right in front of the Cycles-baked paper hills,
 *         catching crisp moving shadows from the Ramune soda-glass marble, tiles, bridges, and origami plane
 *         with ZERO double-gamma washout!
 */

import * as THREE from 'three';
import { MARBLE_RADIUS } from '../planner/trajectoryPlanner.js';
import {
  STAGE_PROFILES,
  WORLD_SCALE,
  resolveStageProfile,
  pxToWorldX,
  pxToWorldY,
} from '../config/stageProfile.js';
import { getCameraRig, computeCameraPose } from './cameraRigs.js';
import { CALLIGRAPHY_FONT_STACK } from '../config/fontStacks.js';
import { hasCjkOrKanaOrHangul, formatDisplayTitle, fitCanvasFontSize } from '../audio/lyricTokenizer.js';
import { drawHudKaraokeRibbon } from './overlays3d.js';
import {
  createNativeMsaaRenderer,
  createStudioSoftboxScene,
  createDualAtlasSharedUniforms,
  createDualAtlasBakedMaterial,
  loadCyclesBakedBundle,
  createSoftGlowSpriteTex,
} from './cyclesBakedKit.js';

const SCALE = WORLD_SCALE;
const HAND_FONT = CALLIGRAPHY_FONT_STACK;
const ASSET_BASE = '../assets/baked/paper_diorama_v9';

const KITBASH_NAMES = [
  'Hero_Letterpress_Tile',
  'Hero_Marimba_Box',
  'Hero_Marimba_Key',
  'Hero_Pinwheel_Hub',
  'Hero_Pinwheel_Blades',
  'Hero_Sunburst_Medallion',
  'Hero_Cuboro_Tie',
  'Hero_Origami_Plane',
  'Hero_Star_Chime',
];

/** Letterpress Stamped Cardstock Tile Texture (Muted Sepia Raw -> Vivid Coral-Sage Summer Stamp!). */
function createPaperStampTileTexture(ch, stamped = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d');

  ctx.fillStyle = stamped ? '#fbf3e4' : '#e6dcc8';
  ctx.fillRect(0, 0, 256, 192);

  // Subtle handmade washi fibers
  for (let i = 0; i < 60; i++) {
    const px = ((i * 73) % 244) + 6;
    const py = ((i * 41) % 180) + 6;
    ctx.fillStyle = 'rgba(136, 114, 86, 0.14)';
    ctx.fillRect(px, py, 3, 1.3);
  }

  if (stamped) {
    const g = ctx.createRadialGradient(128, 98, 8, 128, 98, 90);
    g.addColorStop(0, 'rgba(232, 134, 92, 0.36)');
    g.addColorStop(0.58, 'rgba(130, 186, 156, 0.20)');
    g.addColorStop(1, 'rgba(251, 243, 228, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 98, 90, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inset letterpress double ruling
  ctx.strokeStyle = stamped ? '#c85b3f' : '#a8987e';
  ctx.lineWidth = stamped ? 4.2 : 2.5;
  ctx.strokeRect(10, 10, 236, 172);

  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = stamped ? '#5f9478' : '#bcae96';
  ctx.lineWidth = 2.0;
  ctx.strokeRect(19, 19, 218, 154);
  ctx.restore();

  // Hand-lettered glyph / word (auto-fitted for Latin/Kana/CJK)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitCanvasFontSize(ctx, ch, '700', HAND_FONT, 104, 198, 28);
  ctx.fillStyle = stamped ? '#b83c28' : '#6f5f4e';
  ctx.fillText(ch, 128, 100, 204);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Glossy Ramune Soda-Glass Marble Swirl Texture (`波子汽水玻璃珠`). */
function createRamuneMarbleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 128);
  g.addColorStop(0, '#44b4aa');
  g.addColorStop(0.5, '#76dad0');
  g.addColorStop(1, '#3ca2a6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  // Nostalgic white & coral inner glass cat's-eye ribbons
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.84)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  for (let x = 0; x <= 256; x += 8) {
    const y = 64 + Math.sin((x / 256) * Math.PI * 4) * 32;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(235, 122, 84, 0.56)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let x = 0; x <= 256; x += 8) {
    const y = 64 + Math.cos((x / 256) * Math.PI * 4) * 24;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.arc(((i * 47) % 240) + 8, ((i * 29) % 108) + 10, 2.2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Expanding warm sunset-peach paper-lantern backlit shockwave ring for chorus climax! */
function createSunsetWaveTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 130, 256, 256, 252);
  g.addColorStop(0.0, 'rgba(255, 210, 145, 0)');
  g.addColorStop(0.62, 'rgba(240, 136, 82, 0.16)');
  g.addColorStop(0.84, 'rgba(244, 146, 86, 0.74)');
  g.addColorStop(0.92, 'rgba(255, 218, 146, 0.90)');
  g.addColorStop(1.0, 'rgba(255, 218, 146, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Handcrafted Walnut & Washi Opening Clip Title Badge for V10 Shadow-Box! */
function createDioramaBadgeTexture({ title = 'Marble Music Studio', subtitle = null }) {
  const c = document.createElement('canvas');
  c.width = 780;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 780, 128);

  const resolvedSub = subtitle || (hasCjkOrKanaOrHangul(title) ? '午后胡桃木影箱版' : 'Paper Diorama');
  const label = `${formatDisplayTitle(title)} · ${resolvedSub}`;
  fitCanvasFontSize(ctx, label, '700', HAND_FONT, 36, 624, 20);
  const tw = ctx.measureText(label).width;
  const pillW = Math.min(744, Math.max(460, tw + 114));
  const pillH = 82;
  const cx = 390;
  const cy = 64;

  ctx.save();
  ctx.shadowColor = 'rgba(54, 34, 18, 0.32)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = 'rgba(250, 243, 230, 0.94)';
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 41);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(164, 98, 58, 0.62)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 41);
  ctx.stroke();

  // Miniature pastel origami pinwheel seal on left
  const ex = cx - pillW * 0.5 + 42;
  const cols = ['#d86e4e', '#7ca892', '#e8b96a', '#649cb8'];
  for (let b = 0; b < 4; b++) {
    ctx.save();
    ctx.translate(ex, cy);
    ctx.rotate((b * Math.PI) / 2);
    ctx.fillStyle = cols[b];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(13, -4);
    ctx.lineTo(10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#3f2e20';
  ctx.fillText(label, ex + 26, cy + 1, 630);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PaperDioramaRenderer {
  constructor(canvas, initialStage = STAGE_PROFILES['9:16']) {
    this.canvas = canvas;
    this.stage = resolveStageProfile(initialStage);
    this.rigId = 'terraced-28';
    this.zPlay = getCameraRig(this.rigId).zPlay;

    // 1. Native hardware MSAA WebGLRenderer (`NoToneMapping` -> ZERO double-gamma washout!)
    this.renderer = createNativeMsaaRenderer(canvas, this.stage);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#2c1e14');

    // Warm Japanese Afternoon Walnut Studio PMREM (ONLY for live Ramune glass marble & twin birch rails)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = createStudioSoftboxScene({
      backgroundHex: 0x261a12,
      strips: [
        { size: [18, 4.0], pos: [-6, 12, 6], rot: [Math.PI / 2.2, 0, 0.2], color: '#fff2d8', intensity: 2.2 },
        { size: [4.0, 16], pos: [-12, 4, 4], rot: [0, Math.PI / 2.2, 0], color: '#d8f0ec', intensity: 1.5 },
        { size: [3.6, 16], pos: [12, 3, 2], rot: [0, -Math.PI / 2.2, 0], color: '#ffbf74', intensity: 1.8 },
        { size: [10, 2.5], pos: [0, 7, 12], rot: [0.45, Math.PI, 0], color: '#fff6e4', intensity: 1.6 },
        { size: [14, 3.0], pos: [0, -8, 2], rot: [-Math.PI / 2, 0, 0], color: '#6b4a30', intensity: 0.7 },
      ],
    });
    this.envRenderTarget = pmrem.fromScene(envScene, 0.05);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    const rig = getCameraRig(this.rigId);
    this.camera = new THREE.PerspectiveCamera(rig.fovDeg, this.stage.width / this.stage.height, 1, 180);
    this.scene.add(this.camera);

    // 2. Real-Time Drop-Shadow Directional Rig (casts gentle moving shadows ONLY onto transparent ShadowMaterial
    //    plane & lights live birch rails + Ramune marble — Cycles-baked meshes use unlit Dual-Atlas GI!)
    this.hemiLight = new THREE.HemisphereLight(0xfff1dc, 0x6b503b, 0.68);
    this.scene.add(this.hemiLight);

    this.lightDir = new THREE.Vector3(-0.52, 0.68, 0.86).normalize();
    this.keyLight = new THREE.DirectionalLight(0xffe6c2, 1.15);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 72;
    this.keyLight.shadow.camera.left = -14;
    this.keyLight.shadow.camera.right = 14;
    this.keyLight.shadow.camera.top = 16;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.radius = 4.2;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // 3. Cycles-Baked Paradigm ② Shared Uniforms + ShadowBox Stage Containers
    this.sharedUniforms = createDualAtlasSharedUniforms();
    this.assetsReady = false;
    this.bakedTextures = [];
    this.bakedMaterials = [];
    this.kitMeshes = new Map();
    this.shadowBoxCabinet = null;
    this.shadowBoxLandscape = null;
    this.shadowBoxGroup = new THREE.Group();
    this.scene.add(this.shadowBoxGroup);

    // Transparent real-time drop-shadow receiver hovering 5cm in front of baked foreground paper hill!
    this.shadowReceiverMat = new THREE.ShadowMaterial({
      color: 0x3b2312,
      opacity: 0.20,
      transparent: true,
      depthWrite: false,
    });
    this.shadowReceiver = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 36.0), this.shadowReceiverMat);
    this.shadowReceiver.position.set(0, 0, -0.50);
    this.shadowReceiver.receiveShadow = true;
    this.shadowReceiver.renderOrder = 2;
    this.scene.add(this.shadowReceiver);

    // 4. Shared Live Materials (tuned cleanly for NoToneMapping sRGB harmony with Cycles-baked walnut/hinoki!)
    this.birchMat = new THREE.MeshStandardMaterial({
      color: 0xa67c52,
      roughness: 0.54,
      metalness: 0.05,
      envMapIntensity: 0.45,
    });
    this.brassPinMat = new THREE.MeshStandardMaterial({
      color: 0xc99c4a,
      metalness: 0.82,
      roughness: 0.24,
      envMapIntensity: 0.85,
    });

    this.tileFaceGeo = new THREE.PlaneGeometry(1.13, 0.83);
    this.rippleGeo = new THREE.RingGeometry(0.28, 0.34, 32);
    this.petalGeo = new THREE.CircleGeometry(0.088, 6);

    this.ramuneTex = createRamuneMarbleTexture();
    this.sunsetWaveTex = createSunsetWaveTexture();
    this.aquaGlowTex = createSoftGlowSpriteTex('rgba(148, 242, 232, 0.62)', 'rgba(72, 198, 190, 0.22)');
    this.goldGlowTex = createSoftGlowSpriteTex('rgba(255, 224, 152, 0.72)', 'rgba(244, 148, 72, 0.24)');
    this.charTexCache = new Map();

    // 5. Signature Translucent Ramune Soda-Glass Marble (`波子汽水玻璃珠`) + Subtle Catchlight Sprite
    this.marbleGroup = new THREE.Group();
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      map: this.ramuneTex,
      color: 0xffffff,
      roughness: 0.05,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      emissive: new THREE.Color('#2c948c'),
      emissiveIntensity: 0.16,
      envMapIntensity: 1.45,
    });
    this.marbleMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_RADIUS * SCALE, 36, 26), this.marbleMat);
    this.marbleMesh.castShadow = true;
    this.marbleGroup.add(this.marbleMesh);

    this.marbleHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.aquaGlowTex,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.marbleHalo.scale.setScalar(MARBLE_RADIUS * SCALE * 3.8);
    this.marbleGroup.add(this.marbleHalo);
    this.scene.add(this.marbleGroup);

    // 6. Cloned Cycles-Baked Golden Origami Paper-Plane Companion Container (`Hero_Origami_Plane` mounted on load!)
    this.compGroup = new THREE.Group();
    this.planePivot = new THREE.Group();
    this.compGroup.add(this.planePivot);
    this.compHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.goldGlowTex,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.compHalo.scale.setScalar(1.35);
    this.compGroup.add(this.compHalo);
    this.compGroup.visible = false;
    this.scene.add(this.compGroup);

    // 7. Delicate Mint-Aqua Soda-Bubble Trail + Golden Origami Trail
    this.trailMeshes = [];
    const trailGeo = new THREE.SphereGeometry(MARBLE_RADIUS * SCALE * 0.58, 12, 10);
    for (let i = 0; i < 12; i++) {
      const frac = 1 - i / 12;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 4 ? 0x9aece4 : 0x52b8b0,
        transparent: true,
        opacity: frac * frac * 0.44,
        depthWrite: false,
        toneMapped: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.28 + frac * 0.66);
      this.scene.add(m);
      this.trailMeshes.push(m);
    }
    this.compTrailMeshes = [];
    for (let i = 0; i < 10; i++) {
      const frac = 1 - i / 10;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf4bc64,
        transparent: true,
        opacity: frac * frac * 0.46,
        depthWrite: false,
        toneMapped: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.22 + frac * 0.48);
      m.visible = false;
      this.scene.add(m);
      this.compTrailMeshes.push(m);
    }

    // 8. Expanding Warm Orange-Sea Sunset Wave Disc on Climax Sunburst Strike!
    this.sunsetWaveMat = new THREE.MeshBasicMaterial({
      map: this.sunsetWaveTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    this.sunsetWaveMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.sunsetWaveMat);
    this.sunsetWaveMesh.visible = false;
    this.scene.add(this.sunsetWaveMesh);

    // 9. Drifting Summer Paper Confetti & Golden Sunset Autumn Leaves (`院子落叶`)
    this.leafPool = [];
    const leafCols = [0xdf7e58, 0xedb864, 0x7cb096, 0xf7e7cc];
    for (let i = 0; i < 32; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: leafCols[i % leafCols.length],
        transparent: true,
        opacity: 0.64,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const lm = new THREE.Mesh(this.petalGeo, mat);
      lm.scale.set(1.32, 0.72, 1);
      this.scene.add(lm);
      this.leafPool.push({
        mesh: lm,
        mat,
        sx: ((i * 67) % 100) / 100,
        sy: ((i * 43) % 100) / 100,
        spd: 0.40 + (i % 5) * 0.14,
        phase: i * 1.31,
      });
    }

    // 10. Impact VFX Pool (Warm Pastel Ripple Rings + Paper Confetti Bursts)
    this.vfxSlots = [];
    for (let s = 0; s < 8; s++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xde7452,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const ring = new THREE.Mesh(this.rippleGeo, ringMat);
      ring.visible = false;
      this.scene.add(ring);

      const sparks = [];
      for (let p = 0; p < 8; p++) {
        const sm = new THREE.MeshBasicMaterial({
          color: leafCols[p % leafCols.length],
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        const sp = new THREE.Mesh(this.petalGeo, sm);
        sp.visible = false;
        this.scene.add(sp);
        sparks.push({ mesh: sp, mat: sm });
      }
      this.vfxSlots.push({ ring, ringMat, sparks });
    }

    this.plan = null;
    this.planGroup = null;
    this.obstacleEntries = [];
    this.companionNodeEntries = [];
    this.hudSubtitle = null;
    this.clipBadgeMesh = null;

    // Kick off async Cycles Paradigm ② Draco GLB + 4× 2K HDR WebP atlas loading immediately
    this.readyPromise = this.loadCyclesBakedAssets();
  }

  async loadCyclesBakedAssets() {
    const { gltf, atlases, textures } = await loadCyclesBakedBundle({
      assetBase: ASSET_BASE,
      glbName: 'paper_diorama_v9_draco.glb',
      atlasFiles: {
        boxVerse: 'atlas_box_verse.webp',
        boxClimax: 'atlas_box_climax.webp',
        kitVerse: 'atlas_kitbash_verse.webp',
        kitClimax: 'atlas_kitbash_climax.webp',
      },
    });
    this.bakedTextures = textures;

    // Dedicated Dual-Atlas Cycles GI Shaders tuned per physical material class
    this.boxCabinetMat = createDualAtlasBakedMaterial(atlases.boxVerse, atlases.boxClimax, this.sharedUniforms, {
      spec: 0.14,
      shiny: 38.0,
      fresnel: 0.08,
      ballResp: 0.25,
      specCol: [1.0, 0.94, 0.84],
      climaxRimCol: [1.0, 0.68, 0.28],
      coolRimCol: [0.84, 0.92, 0.96],
      ballLightCol: [0.38, 0.88, 0.84],
      compLightCol: [1.0, 0.78, 0.36],
    });
    this.boxLandscapeMat = createDualAtlasBakedMaterial(atlases.boxVerse, atlases.boxClimax, this.sharedUniforms, {
      spec: 0.04,
      shiny: 18.0,
      fresnel: 0.03,
      ballResp: 0.46,
      specCol: [1.0, 0.96, 0.88],
      climaxRimCol: [1.0, 0.66, 0.26],
      coolRimCol: [0.88, 0.93, 0.94],
      ballLightCol: [0.36, 0.88, 0.84],
      compLightCol: [1.0, 0.78, 0.36],
    });
    this.kitWoodMat = createDualAtlasBakedMaterial(atlases.kitVerse, atlases.kitClimax, this.sharedUniforms, {
      spec: 0.18,
      shiny: 44.0,
      fresnel: 0.10,
      ballResp: 0.78,
      specCol: [1.0, 0.94, 0.84],
      climaxRimCol: [1.0, 0.72, 0.32],
      coolRimCol: [0.84, 0.92, 0.95],
      ballLightCol: [0.38, 0.90, 0.86],
      compLightCol: [1.0, 0.78, 0.38],
    });
    this.kitBrassHeroMat = createDualAtlasBakedMaterial(atlases.kitVerse, atlases.kitClimax, this.sharedUniforms, {
      spec: 0.30,
      shiny: 58.0,
      fresnel: 0.15,
      ballResp: 1.05,
      specCol: [1.0, 0.93, 0.78],
      climaxRimCol: [1.0, 0.72, 0.28],
      coolRimCol: [0.86, 0.93, 0.96],
      ballLightCol: [0.40, 0.90, 0.86],
      compLightCol: [1.0, 0.80, 0.40],
    });
    this.bakedMaterials.push(this.boxCabinetMat, this.boxLandscapeMat, this.kitWoodMat, this.kitBrassHeroMat);

    // Extract architectural ShadowBox meshes + cache all 9 modular Hero Kitbash meshes cleanly
    const byName = new Map();
    gltf.scene.traverse((obj) => {
      if (obj.isMesh && obj.name) {
        byName.set(obj.name, obj);
      }
    });

    const cab = byName.get('ShadowBox_Cabinet');
    if (cab) {
      cab.material = this.boxCabinetMat;
      cab.frustumCulled = false;
      this.shadowBoxCabinet = cab;
      this.shadowBoxGroup.add(cab);
    }

    const land = byName.get('ShadowBox_Landscape');
    if (land) {
      land.material = this.boxLandscapeMat;
      land.frustumCulled = false;
      this.shadowBoxLandscape = land;
      this.shadowBoxGroup.add(land);
    }

    for (const kName of KITBASH_NAMES) {
      const m = byName.get(kName);
      if (m) {
        m.material = (kName === 'Hero_Sunburst_Medallion' || kName === 'Hero_Star_Chime')
          ? this.kitBrassHeroMat
          : this.kitWoodMat;
        m.castShadow = true;
        m.receiveShadow = false;
        this.kitMeshes.set(kName, m);
      }
    }

    // Mount sculpted Cycles-baked `Hero_Origami_Plane` inside companion pivot!
    const planeProto = this.kitMeshes.get('Hero_Origami_Plane');
    if (planeProto) {
      const planeClone = planeProto.clone();
      planeClone.scale.setScalar(1.22);
      planeClone.castShadow = true;
      this.planePivot.add(planeClone);
    }

    this.assetsReady = true;
    // If `setPlan()` already ran before async GLB finished, immediately populate sculpted Kitbash scene!
    if (this.plan) {
      this.rebuildPlanMeshes();
    }
    return true;
  }

  cloneKitMesh(name, scale = 1.0) {
    const proto = this.kitMeshes.get(name);
    if (!proto) return null;
    const m = proto.clone();
    if (scale !== 1.0) m.scale.setScalar(scale);
    m.castShadow = true;
    return m;
  }

  getTileTextures(ch) {
    const key = ch || '♪';
    if (!this.charTexCache.has(key)) {
      this.charTexCache.set(key, {
        raw: createPaperStampTileTexture(key, false),
        stamped: createPaperStampTileTexture(key, true),
      });
    }
    return this.charTexCache.get(key);
  }

  /** Build Handcrafted Natural Birch *Cuboro*-Style Twin-Rail Marble Track + Cloned Cycles `Hero_Cuboro_Tie` Sleepers! */
  buildWoodenTrackBridge(bridge, stage) {
    const group = new THREE.Group();
    const { p0, p1, p2, p3 } = bridge;
    if (!p0 || !p3) return group;
    const zPlay = this.zPlay;

    const makeCurve = (dyPx, zOff = 0) =>
      new THREE.CubicBezierCurve3(
        new THREE.Vector3(pxToWorldX(p0.x, stage), pxToWorldY(p0.y + dyPx, stage), zPlay + zOff),
        new THREE.Vector3(pxToWorldX(p1.x, stage), pxToWorldY(p1.y + dyPx, stage), zPlay + zOff),
        new THREE.Vector3(pxToWorldX(p2.x, stage), pxToWorldY(p2.y + dyPx, stage), zPlay + zOff),
        new THREE.Vector3(pxToWorldX(p3.x, stage), pxToWorldY(p3.y + dyPx, stage), zPlay + zOff)
      );

    const beadGeo = new THREE.SphereGeometry(0.058, 10, 8);
    for (const zOff of [-0.18, 0.18]) {
      const curve = makeCurve(2, zOff);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.042, 10, false), this.birchMat);
      rail.castShadow = true;
      rail.userData = { disposeGeo: true };
      group.add(rail);

      for (const endPt of [curve.getPoint(0), curve.getPoint(1)]) {
        const cap = new THREE.Mesh(beadGeo, this.brassPinMat);
        cap.position.copy(endPt);
        cap.castShadow = true;
        cap.userData = { disposeGeo: false };
        group.add(cap);
      }
    }
    // Mark first cap's shared bead geometry for disposal cleanly via a dummy flag on group
    group.userData = { extraGeos: [beadGeo] };

    // Cloned Cycles-baked `Hero_Cuboro_Tie` walnut+brass inlaid railway sleepers along the curve!
    const centerCurve = makeCurve(6, 0);
    const spanLen = centerCurve.getLength();
    const tieCount = Math.max(6, Math.min(20, Math.round(spanLen / 0.54)));
    for (let k = 0; k <= tieCount; k++) {
      const u = (k + 0.25) / (tieCount + 0.5);
      const clampU = Math.min(0.97, Math.max(0.03, u));
      const pt = centerCurve.getPoint(clampU);
      const tan = centerCurve.getTangent(clampU);
      const tie = this.cloneKitMesh('Hero_Cuboro_Tie');
      if (tie) {
        tie.position.set(pt.x, pt.y - 0.025, zPlay);
        tie.rotation.z = Math.atan2(tan.y, tan.x);
        group.add(tie);
      }
    }
    return group;
  }

  buildDioramaMechanism(obs) {
    const kind = obs.mechKind || obs.type;

    // 1. Cycles-Baked Sculpted Honey-Walnut Letterpress Stamp Block (`Hero_Letterpress_Tile`) + Recessed Dynamic Kanji Face
    if (kind === 'charTile' && obs.char) {
      const group = new THREE.Group();
      const tray = this.cloneKitMesh('Hero_Letterpress_Tile');
      if (tray) group.add(tray);

      const texSet = this.getTileTextures(obs.char);
      const faceMat = new THREE.MeshBasicMaterial({
        map: texSet.raw,
        color: 0xffffff,
        toneMapped: false,
      });
      // Mount cleanly recessed inside the beveled dark-walnut rim (`Tile_Walnut_Back` front = +0.10, Rim front = +0.19)
      const face = new THREE.Mesh(this.tileFaceGeo, faceMat);
      face.position.set(0, 0, 0.118);
      group.add(face);

      // Subtle warm burst catchlight sprite on strike
      const hitGlowMat = new THREE.SpriteMaterial({
        map: this.goldGlowTex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const hitGlow = new THREE.Sprite(hitGlowMat);
      hitGlow.position.set(0, 0, 0.22);
      hitGlow.scale.set(2.2, 1.8, 1);
      group.add(hitGlow);

      group.userData = {
        tileFaceMat: faceMat,
        tileRawTex: texSet.raw,
        tileStampedTex: texSet.stamped,
        isStamped: false,
        hitGlowMat,
        extraMats: [faceMat, hitGlowMat],
      };
      return group;
    }

    // 2. Cycles-Baked Sculpted Walnut Soundbox (`Hero_Marimba_Box`) + 4× Individually Animated `Hero_Marimba_Key` Bars!
    if (kind === 'guzhengString' || kind === 'chimeBar') {
      const group = new THREE.Group();
      const box = this.cloneKitMesh('Hero_Marimba_Box');
      if (box) group.add(box);

      const keys = [];
      for (let k = 0; k < 4; k++) {
        const km = this.cloneKitMesh('Hero_Marimba_Key');
        if (km) {
          const kx = -0.57 + k * 0.38;
          km.position.set(kx, 0.285, 0.0);
          group.add(km);
          keys.push({ mesh: km, baseY: 0.285 });
        }
      }

      const hitGlowMat = new THREE.SpriteMaterial({
        map: this.goldGlowTex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const hitGlow = new THREE.Sprite(hitGlowMat);
      hitGlow.position.set(0, 0.30, 0.28);
      hitGlow.scale.set(2.4, 1.2, 1);
      group.add(hitGlow);

      group.userData = { marimbaKeys: keys, hitGlowMat, extraMats: [hitGlowMat] };
      return group;
    }

    // 3. Cycles-Baked Sculpted 12-Ray Walnut & Brass Sunburst Medallion (`Hero_Sunburst_Medallion` @ climax!)
    if (kind === 'splitPrism') {
      const group = new THREE.Group();
      const spinPivot = new THREE.Group();
      const sunMesh = this.cloneKitMesh('Hero_Sunburst_Medallion');
      if (sunMesh) spinPivot.add(sunMesh);
      group.add(spinPivot);

      const hitGlowMat = new THREE.SpriteMaterial({
        map: this.goldGlowTex,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const hitGlow = new THREE.Sprite(hitGlowMat);
      hitGlow.position.set(0, 0, 0.26);
      hitGlow.scale.set(2.9, 2.9, 1);
      group.add(hitGlow);

      group.userData = { spinner: spinPivot, isSplitPrism: true, hitGlowMat, extraMats: [hitGlowMat] };
      return group;
    }

    // 4. Cycles-Baked Sculpted 4-Blade Pastel Origami Pinwheel (`Hero_Pinwheel_Hub` + rotating `Hero_Pinwheel_Blades`)
    const group = new THREE.Group();
    const hub = this.cloneKitMesh('Hero_Pinwheel_Hub');
    if (hub) group.add(hub);

    const blades = this.cloneKitMesh('Hero_Pinwheel_Blades');
    const wheelPivot = new THREE.Group();
    if (blades) wheelPivot.add(blades);
    // Give each pinwheel a slightly varied initial blade angle
    wheelPivot.rotation.z = ((obs.id || 0) * 0.65) % (Math.PI * 2);
    group.add(wheelPivot);

    group.userData = { pinwheel: wheelPivot, basePhase: ((obs.id || 0) * 0.65) % (Math.PI * 2) };
    return group;
  }

  clearPlanMeshes() {
    if (this.planGroup) {
      this.planGroup.traverse((obj) => {
        if (obj.userData?.disposeGeo && obj.geometry) obj.geometry.dispose();
        if (Array.isArray(obj.userData?.extraGeos)) obj.userData.extraGeos.forEach((g) => g.dispose());
        if (Array.isArray(obj.userData?.extraMats)) obj.userData.extraMats.forEach((m) => m.dispose());
      });
      this.scene.remove(this.planGroup);
      this.planGroup = null;
    }
    this.obstacleEntries = [];
    this.companionNodeEntries = [];
  }

  rebuildPlanMeshes() {
    this.clearPlanMeshes();
    if (!this.plan || !this.assetsReady) return;

    const stage = this.stage;
    this.planGroup = new THREE.Group();

    for (const bridge of this.plan.bridges || []) {
      this.planGroup.add(this.buildWoodenTrackBridge(bridge, stage));
    }

    for (const obs of this.plan.obstacles || []) {
      const mesh = this.buildDioramaMechanism(obs);
      const baseX = pxToWorldX(obs.x, stage);
      const baseY = pxToWorldY(obs.y, stage);
      mesh.position.set(baseX, baseY, this.zPlay);
      mesh.rotation.z = -obs.angle;
      mesh.scale.setScalar(obs.scaleSeed || 1.0);
      this.planGroup.add(mesh);
      this.obstacleEntries.push({ obs, mesh, baseX, baseY });
    }

    // Cloned Cycles-baked `Hero_Star_Chime` origami chimes for the Golden Origami Paper-Plane Companion!
    for (const ct of this.plan.companionTracks || []) {
      for (const node of ct.nodes || []) {
        const grp = new THREE.Group();
        const chimePivot = new THREE.Group();
        const chime = this.cloneKitMesh('Hero_Star_Chime', 1.05);
        if (chime) chimePivot.add(chime);
        grp.add(chimePivot);

        const glowMat = new THREE.SpriteMaterial({
          map: this.goldGlowTex,
          transparent: true,
          opacity: 0.25,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const glow = new THREE.Sprite(glowMat);
        glow.scale.setScalar(1.3);
        grp.add(glow);

        grp.userData = { chimePivot, glowMat, extraMats: [glowMat] };
        const wx = pxToWorldX(node.x, stage);
        const wy = pxToWorldY(node.y, stage);
        grp.position.set(wx, wy, this.zPlay);
        this.planGroup.add(grp);
        this.companionNodeEntries.push({ node, mesh: grp, baseX: wx, baseY: wy, t0: ct.t0, t1: ct.t1 });
      }
    }

    this.scene.add(this.planGroup);
  }

  setPlan(plan) {
    if (this.clipBadgeMesh) {
      this.camera.remove(this.clipBadgeMesh);
      this.clipBadgeMesh.material?.map?.dispose();
      this.clipBadgeMesh.geometry?.dispose();
      this.clipBadgeMesh.material?.dispose();
      this.clipBadgeMesh = null;
    }
    if (this.hudSubtitle?.mesh) {
      this.camera.remove(this.hudSubtitle.mesh);
      this.hudSubtitle.tex?.dispose();
      this.hudSubtitle.mesh.geometry?.dispose();
      this.hudSubtitle.mesh.material?.dispose();
      this.hudSubtitle = null;
    }

    this.plan = plan;
    const stage = resolveStageProfile(plan.stage || STAGE_PROFILES['9:16']);
    this.stage = stage;
    const rig = getCameraRig(this.rigId);
    this.zPlay = rig.zPlay;

    this.renderer.setSize(stage.width, stage.height, false);
    this.camera.fov = rig.fovDeg;
    this.camera.aspect = stage.width / stage.height;
    this.camera.updateProjectionMatrix();

    // Build sculpted Kitbash scene immediately if GLB is ready (otherwise `loadCyclesBakedAssets()` calls it!)
    if (this.assetsReady) {
      this.rebuildPlanMeshes();
    }

    // Camera-attached crisp un-bloomed HUD Karaoke Subtitle & Walnut-Washi Opening Clip Title Badge
    const badgeZ = -8.0;
    const hudHalfH = Math.abs(badgeZ) * Math.tan(THREE.MathUtils.degToRad(rig.fovDeg * 0.5));
    const pxToHud = hudHalfH / (stage.height * 0.5);

    const subCanvas = document.createElement('canvas');
    subCanvas.width = 1280;
    subCanvas.height = 152;
    const subCtx = subCanvas.getContext('2d');
    const subTex = new THREE.CanvasTexture(subCanvas);
    subTex.colorSpace = THREE.SRGBColorSpace;
    const subWpx = Math.round(stage.width * 0.90);
    const subHpx = Math.round(subWpx * (152 / 1280));
    const subY = -(stage.height * 0.5 - 240) * pxToHud;
    const subMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(subWpx * pxToHud, subHpx * pxToHud),
      new THREE.MeshBasicMaterial({
        map: subTex,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
    subMesh.position.set(0, subY, badgeZ);
    subMesh.renderOrder = 940;
    subMesh.visible = false;
    this.camera.add(subMesh);
    this.hudSubtitle = { mesh: subMesh, canvas: subCanvas, ctx: subCtx, tex: subTex, lastKey: '' };

    const badgeTex = createDioramaBadgeTexture({
      title: `${plan.title || 'Marble Music Studio'}`,
    });
    const bMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(540 * pxToHud, 88 * pxToHud),
      new THREE.MeshBasicMaterial({
        map: badgeTex,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
    const badgeBaseY = (stage.height * 0.5 - 70) * pxToHud;
    bMesh.position.set(0, badgeBaseY, badgeZ);
    bMesh.renderOrder = 950;
    bMesh.visible = false;
    bMesh.userData = { baseY: badgeBaseY, pxToHud };
    this.camera.add(bMesh);
    this.clipBadgeMesh = bMesh;
  }

  /**
   * Smooth chorus orange-sea backlit sunset lantern arc:
   *  - When rendering a highlight clip (`clipStart`), ignores stale prior-chorus tails (`ev.time < clipStart - 0.5`)
   *    so every clip opens cleanly in serene Japanese Afternoon Sunlight (`verse`) before erupting at the chorus!
   *  - Holds full glowing sunset across the entire chorus (~26.2s plateau, capped 8.5s before the next chorus drop),
   *    then glides back to serene afternoon sunlight over 3.5s on the resolving instrumental coda!
   */
  computeSunsetMix(time, clipStart = null) {
    const events = this.plan?.climaxEvents || [];
    const hasClipStart = Number.isFinite(clipStart);
    let best = 0;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (hasClipStart && ev.time < clipStart - 0.5) continue;
      if (time >= ev.time - 0.04) {
        const dt = time - ev.time;
        const nextEv = events[i + 1];
        const maxPlateau = nextEv ? Math.min(26.2, Math.max(12.0, nextEv.time - ev.time - 8.5)) : 26.2;
        const fadeDur = 3.5;
        if (dt < maxPlateau) {
          const rise = Math.min(1, Math.max(0, dt / 0.95));
          const ease = rise * rise * (3 - 2 * rise);
          if (ease > best) best = ease;
        } else if (dt < maxPlateau + fadeDur) {
          const fall = 1 - (dt - maxPlateau) / fadeDur;
          const ease = fall * fall * (3 - 2 * fall);
          if (ease > best) best = ease;
        }
      }
    }
    return best;
  }

  render(time, options = {}) {
    if (!this.plan) return null;
    const showLyrics = options.showLyrics ?? true;
    const clipStart = options.clipStart;
    const clipDur = options.clipDur;

    const stage = this.stage;
    const zPlay = this.zPlay;
    const ball = this.plan.evaluateBall(time);
    const camCenterXPx = ball.cameraX ?? stage.width * 0.5;
    const camTopY = ball.cameraY;
    const camWorldX = pxToWorldX(camCenterXPx, stage);
    const camCenterY = pxToWorldY(camTopY + stage.height * 0.5, stage);

    const ballWorldX = pxToWorldX(ball.x, stage);
    const ballWorldY = pxToWorldY(ball.y, stage);

    // 1. Update Cycles-Baked Dual-Atlas Shared Uniforms (`Afternoon Blind Sunbeams <-> Sunset Lantern Coves`)
    const sunsetMix = this.computeSunsetMix(time, clipStart);
    this.sharedUniforms.uClimaxMix.value = sunsetMix;
    this.sharedUniforms.uBallPos.value.set(ballWorldX, ballWorldY, zPlay + 0.15);

    const comp = this.plan.evaluateCompanion ? this.plan.evaluateCompanion(time) : null;
    if (comp) {
      this.sharedUniforms.uCompPos.value.set(pxToWorldX(comp.x, stage), pxToWorldY(comp.y, stage), zPlay + 0.18);
      this.sharedUniforms.uCompAlpha.value = 1.0;
    } else {
      this.sharedUniforms.uCompAlpha.value = 0.0;
    }

    // 2. Frame Sculpted Walnut Cabinet + Gentle Poetic Layered Paper-Hill Parallax inside the Shadow-Box!
    // Scale cabinet X gently to frame left/right viewport margins cleanly on both 9:16 and 16:9!
    const cabScaleX = Math.max(0.955, (stage.worldWidth / 10.8) * 0.955);
    if (this.shadowBoxCabinet) {
      this.shadowBoxCabinet.scale.set(cabScaleX, 1.0, 1.0);
      this.shadowBoxCabinet.position.set(camWorldX, camCenterY, 0.35);
    }
    if (this.shadowBoxLandscape) {
      // Keep the sun medallion, clouds, sparrow utility poles & 4 cardstock hills perpetually composed
      // inside the shadow-box with gentle organic depth breathing (never drifting off to empty edge!)
      const landParX = Math.sin(camWorldX * 0.09) * 0.24;
      const landParY = 0.85 + Math.sin(camCenterY * 0.045) * 1.15;
      this.shadowBoxLandscape.scale.set(Math.max(1.0, cabScaleX), 1.0, 1.0);
      this.shadowBoxLandscape.position.set(camWorldX + landParX, camCenterY + landParY, 0.35);
    }

    // Real-time drop-shadow receiver hovers just in front of foreground hill; softens smoothly in backlit sunset!
    this.shadowReceiver.position.set(camWorldX, camCenterY, -0.50);
    this.shadowReceiver.scale.set(Math.max(1.0, stage.worldWidth / 10.8), 1.0, 1.0);
    this.shadowReceiverMat.opacity = 0.22 - sunsetMix * 0.09;

    // Live directional shadow-caster & birch rail lighting follows camera smoothly
    this.hemiLight.color.set('#fff1dc').lerp(new THREE.Color('#ffbe78'), sunsetMix);
    this.hemiLight.groundColor.set('#6b503b').lerp(new THREE.Color('#4a2926'), sunsetMix);
    this.keyLight.color.set('#ffe6c2').lerp(new THREE.Color('#ffaa5a'), sunsetMix);
    this.keyLight.intensity = 1.15 - sunsetMix * 0.15;
    this.keyLight.position.set(camWorldX, camCenterY, 0).addScaledVector(this.lightDir, 30);
    this.keyLight.target.position.set(camWorldX, camCenterY, 0);
    this.keyLight.target.updateMatrixWorld();

    // Expanding Warm Sunset-Peach Glow Ring on Climax Sunburst Strike!
    let waveShown = false;
    for (const ev of this.plan.climaxEvents || []) {
      const dtEv = time - ev.time;
      if (dtEv >= 0 && dtEv < 1.35) {
        const p = dtEv / 1.35;
        const ease = 1 - Math.pow(1 - p, 2.3);
        this.sunsetWaveMesh.visible = true;
        this.sunsetWaveMesh.position.set(pxToWorldX(ev.x, stage), pxToWorldY(ev.y, stage), zPlay + 0.55);
        this.sunsetWaveMesh.scale.setScalar(1.4 + ease * 34.0);
        this.sunsetWaveMat.opacity = (1 - p) * 0.86;
        waveShown = true;
        break;
      }
    }
    if (!waveShown) this.sunsetWaveMesh.visible = false;

    const visHalfX = stage.worldWidth * 0.5 + 9.5;
    const visHalfY = stage.worldHeight * 0.5 + 8.0;
    const visMinX = camWorldX - visHalfX;
    const visMaxX = camWorldX + visHalfX;
    const visMinY = camCenterY - visHalfY;
    const visMaxY = camCenterY + visHalfY;

    const activeVfx = [];
    let camShakeX = 0;
    let camShakeY = 0;
    let camPunch = 0;

    // Warm harmony tint for recessed unlit paper kanji faces during orange-sea sunset
    const faceR = 1.0;
    const faceG = 1.0 - sunsetMix * 0.11;
    const faceB = 1.0 - sunsetMix * 0.24;

    // 3. Animate Modular Cycles-Baked Hero Mechanisms (Letterpress Stamp + 4-Key Marimba + Spinning Pinwheel + Sunburst!)
    for (let i = 0; i < this.obstacleEntries.length; i++) {
      const { obs, mesh, baseX, baseY } = this.obstacleEntries[i];
      const inView = baseX >= visMinX && baseX <= visMaxX && baseY >= visMinY && baseY <= visMaxY;
      mesh.visible = inView;
      if (!inView) continue;

      const dt = time - obs.time;
      const hitBurst = dt >= 0 && dt < 0.65 ? Math.exp(-dt * 4.5) : 0;

      if (mesh.userData.tileFaceMat) {
        const shouldStamp = dt >= -0.01;
        if (mesh.userData.isStamped !== shouldStamp) {
          mesh.userData.tileFaceMat.map = shouldStamp ? mesh.userData.tileStampedTex : mesh.userData.tileRawTex;
          mesh.userData.tileFaceMat.needsUpdate = true;
          mesh.userData.isStamped = shouldStamp;
        }
        mesh.userData.tileFaceMat.color.setRGB(faceR, faceG, faceB);
      }

      if (mesh.userData.hitGlowMat) {
        const baseGlow = mesh.userData.isSplitPrism ? (0.28 + sunsetMix * 0.42) : 0.0;
        mesh.userData.hitGlowMat.opacity = Math.min(0.88, baseGlow + hitBurst * 0.62);
      }

      if (mesh.userData.spinner) {
        const spinBurst = dt >= 0 ? Math.min(4.0, dt * 3.8 * Math.exp(-dt * 0.7)) : 0;
        mesh.userData.spinner.rotation.z = time * 0.32 + spinBurst;
      }

      if (mesh.userData.pinwheel) {
        const spinBoost = dt >= 0 ? Math.min(8.5, dt * 7.2 * Math.exp(-dt * 0.65)) : 0;
        mesh.userData.pinwheel.rotation.z = (mesh.userData.basePhase || 0) + time * 0.48 + spinBoost;
      }

      if (mesh.userData.marimbaKeys) {
        mesh.userData.marimbaKeys.forEach((k, idx) => {
          const bounce = dt >= 0 && dt < 0.55 ? Math.sin(dt * 38 + idx * 0.9) * Math.exp(-dt * 7.5) * 0.065 : 0;
          k.mesh.position.y = k.baseY + bounce;
        });
      }

      if (dt >= 0 && dt < 0.60) {
        const decay = Math.exp(-dt * 9.5);
        const amp = (obs.isStrong ? 0.21 : 0.13) * (0.78 + obs.strength * 0.34);
        const recoil = Math.sin(dt * 34) * decay * amp;
        const wobble = Math.sin(dt * 26) * decay * (obs.isStrong ? 0.15 : 0.09);
        mesh.position.set(baseX - obs.nx * recoil, baseY + obs.ny * recoil, zPlay);
        mesh.rotation.z = -(obs.angle + wobble);
        mesh.rotation.x = mesh.userData.tileFaceMat ? Math.sin(dt * 24) * decay * 0.34 : 0;

        if (dt < 0.16) {
          const imp = Math.sin(dt * 48) * Math.exp(-dt * 24) * (obs.isClimaxTrigger ? 0.045 : obs.isStrong ? 0.018 : 0.007);
          camShakeX -= obs.nx * imp;
          camShakeY += obs.ny * imp;
        }
        if ((obs.isStrong || obs.isClimaxTrigger) && dt < 0.42) {
          const p = (obs.isClimaxTrigger ? 0.036 : 0.012) * Math.exp(-dt / 0.15);
          if (p > camPunch) camPunch = p;
        }
        if (dt < 0.65 && activeVfx.length < 8) {
          activeVfx.push({ id: obs.id, hitX: obs.hitX, hitY: obs.hitY, dt, isGold: Boolean(obs.isClimaxTrigger) });
        }
      } else {
        mesh.position.set(baseX, baseY, zPlay);
        mesh.rotation.set(0, 0, -obs.angle);
      }
    }

    // 4. Sculpted Cycles Origami Paper-Plane Companion & Brass Star Chimes!
    for (const entry of this.companionNodeEntries) {
      const activeWin = time >= entry.t0 - 1.2 && time <= entry.t1 + 1.5;
      const inView = activeWin && entry.baseX >= visMinX && entry.baseX <= visMaxX && entry.baseY >= visMinY && entry.baseY <= visMaxY;
      entry.mesh.visible = inView;
      if (!inView) continue;
      const dt = time - entry.node.time;
      entry.mesh.userData.chimePivot.rotation.y = time * 1.4 + entry.baseX;
      entry.mesh.userData.chimePivot.rotation.z = Math.sin(time * 1.2 + entry.baseY) * 0.22;
      if (dt >= 0 && dt < 0.62) {
        entry.mesh.scale.setScalar(1 + Math.sin(dt * 30) * Math.exp(-dt * 8) * 0.30);
        entry.mesh.userData.glowMat.opacity = 0.30 + Math.exp(-dt * 4.5) * 0.58;
      } else {
        entry.mesh.scale.setScalar(1.0);
        entry.mesh.userData.glowMat.opacity = 0.22;
      }
    }

    if (comp) {
      this.compGroup.visible = true;
      this.compGroup.position.set(pxToWorldX(comp.x, stage), pxToWorldY(comp.y, stage), zPlay + 0.14);
      const heading = Math.atan2(-(comp.vy || 0), comp.vx || 1);
      // Slight +0.30 rad X-bank displays sculpted origami wings & golden brass keel crisply in 3/4 view!
      this.planePivot.rotation.set(0.30, 0, heading);
      for (let k = 0; k < this.compTrailMeshes.length; k++) {
        const past = this.plan.evaluateCompanion(Math.max(0, time - (k + 1) * 0.015));
        this.compTrailMeshes[k].visible = Boolean(past);
        if (past) {
          this.compTrailMeshes[k].position.set(pxToWorldX(past.x, stage), pxToWorldY(past.y, stage), zPlay + 0.04);
        }
      }
    } else {
      this.compGroup.visible = false;
      this.compTrailMeshes.forEach((m) => { m.visible = false; });
    }

    // 5. Apply Terraced 28° Camera Pose
    camShakeX = Math.max(-0.05, Math.min(0.05, camShakeX));
    camShakeY = Math.max(-0.05, Math.min(0.05, camShakeY));
    const camPose = computeCameraPose(time, camCenterXPx, camTopY, {
      stage,
      rigId: this.rigId,
      punch: camPunch,
      shakeX: camShakeX,
      shakeY: camShakeY,
    });
    this.camera.position.set(camPose.eye[0], camPose.eye[1], camPose.eye[2]);
    this.camera.up.set(camPose.upHint[0], camPose.upHint[1], camPose.upHint[2]);
    this.camera.lookAt(camPose.target[0], camPose.target[1], camPose.target[2]);

    // 6. Ramune Soda-Glass Marble + Aqua Bubble Trail
    this.marbleGroup.position.set(ballWorldX, ballWorldY, zPlay);
    this.marbleMesh.rotation.set(ball.roll * 0.45, ball.roll * 0.85, -ball.roll * 0.6);
    for (let k = 0; k < this.trailMeshes.length; k++) {
      const past = this.plan.evaluateBall(Math.max(0, time - (k + 1) * 0.015));
      this.trailMeshes[k].position.set(pxToWorldX(past.x, stage), pxToWorldY(past.y, stage), zPlay - 0.04);
    }

    // 7. Pastel Confetti Bursts & Soft Impact Rings
    for (let s = 0; s < this.vfxSlots.length; s++) {
      const slot = this.vfxSlots[s];
      if (s < activeVfx.length) {
        const v = activeVfx[s];
        const p = v.dt / 0.65;
        const hx = pxToWorldX(v.hitX, stage);
        const hy = pxToWorldY(v.hitY, stage);

        slot.ring.visible = true;
        slot.ring.position.set(hx, hy, zPlay + 0.14);
        slot.ring.scale.setScalar(0.55 + Math.pow(p, 0.65) * 3.2);
        slot.ringMat.color.set(v.isGold ? '#f2a65a' : '#de7452');
        slot.ringMat.opacity = (1 - p) * (1 - p) * 0.72;

        for (let k = 0; k < slot.sparks.length; k++) {
          const sp = slot.sparks[k];
          const ang = (k / slot.sparks.length) * Math.PI * 2 + (v.id % 11) * 0.35;
          const spd = 1.9 + (k % 3) * 0.9;
          sp.mesh.visible = true;
          sp.mesh.position.set(
            hx + Math.cos(ang) * spd * v.dt,
            hy + Math.sin(ang) * spd * v.dt - 2.6 * v.dt * v.dt,
            zPlay + 0.20
          );
          sp.mesh.rotation.z = time * 4 + k;
          sp.mesh.scale.setScalar(Math.max(0.15, (1 - p) * 1.05));
          sp.mat.opacity = Math.max(0, (1 - p) * 0.85);
        }
      } else {
        slot.ring.visible = false;
        slot.sparks.forEach((sp) => { sp.mesh.visible = false; });
      }
    }

    // 8. Drifting Origami Confetti & Sunset Autumn Leaves (`院子落叶`)
    for (const lf of this.leafPool) {
      const lx = camWorldX + (lf.sx - 0.5) * (stage.worldWidth + 3.6) + Math.sin(time * 0.8 + lf.phase) * 0.85;
      const ly = camCenterY + (((lf.sy - time * 0.055 * lf.spd) % 1 + 1) % 1 - 0.5) * (stage.worldHeight + 4);
      lf.mesh.position.set(lx, ly, zPlay + 0.35 + (lf.phase % 0.7));
      lf.mesh.rotation.set(time * 1.2 + lf.phase, time * 0.9, time * 1.5);
      lf.mat.opacity = 0.42 + sunsetMix * 0.38;
    }

    // 9. Warm Cardstock Bottom HUD Karaoke Subtitle (un-bloomed, crisp typography)
    if (this.hudSubtitle) {
      let activeLy = null;
      if (showLyrics) {
        for (const ly of this.plan.lyrics) {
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
          drawHudKaraokeRibbon(this.hudSubtitle.ctx, this.hudSubtitle.canvas, activeLy, time, false, 0.0);
          this.hudSubtitle.tex.needsUpdate = true;
          this.hudSubtitle.lastKey = key;
        }
        this.hudSubtitle.mesh.visible = alpha > 0.02;
        this.hudSubtitle.mesh.material.opacity = alpha * 0.96;
      } else {
        this.hudSubtitle.mesh.visible = false;
      }
    }

    // Opening Clip Title Badge (`午后胡桃木影箱版`)
    if (this.clipBadgeMesh && Number.isFinite(clipStart) && Number.isFinite(clipDur) && clipDur > 0 && clipDur < this.plan.duration - 2) {
      const relT = time - clipStart;
      if (relT >= 0 && relT < 3.0) {
        const fadeIn = Math.min(1, relT / 0.35);
        const fadeOut = relT > 2.25 ? Math.max(0, 1 - (relT - 2.25) / 0.75) : 1;
        const alpha = fadeIn * fadeOut;
        const easeSlide = 1 - Math.pow(1 - fadeIn, 3);
        this.clipBadgeMesh.visible = alpha > 0.01;
        this.clipBadgeMesh.material.opacity = alpha * 0.95;
        this.clipBadgeMesh.position.y = this.clipBadgeMesh.userData.baseY + (1 - easeSlide) * 28 * this.clipBadgeMesh.userData.pxToHud;
      } else {
        this.clipBadgeMesh.visible = false;
      }
    } else if (this.clipBadgeMesh) {
      this.clipBadgeMesh.visible = false;
    }

    this.renderer.render(this.scene, this.camera);
    return ball;
  }

  dispose() {
    this.clearPlanMeshes();
    this.bakedTextures.forEach((t) => t.dispose());
    this.bakedMaterials.forEach((m) => m.dispose());
    this.charTexCache.forEach(({ raw, stamped }) => {
      raw.dispose();
      stamped.dispose();
    });
    this.charTexCache.clear();
    this.ramuneTex?.dispose();
    this.sunsetWaveTex?.dispose();
    this.aquaGlowTex?.dispose();
    this.goldGlowTex?.dispose();
    this.envRenderTarget?.dispose();
    this.renderer?.dispose();
  }
}
