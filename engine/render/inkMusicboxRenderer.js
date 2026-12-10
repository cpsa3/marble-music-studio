/**
 * V7 Edition 1 Renderer: 《立体机关音乐盒 × 活态水墨画卷》 (`inkMusicboxRenderer.js`).
 *
 * Signature Creative Breakthroughs:
 *   1. Compound Mechanical Instruments:
 *      - Playable 3D Carved Song Porcelain Character Tiles (`charTile`): start as matte raw bisque clay
 *        ("素胚"), then flip & transform into gleaming cobalt-glazed Song porcelain ("青花釉变") on strike!
 *      - Vibrating 3D Guzheng Harp Frames (`guzhengString`): 3 taut golden silk strings physically
 *        oscillate at 65Hz with glowing resonance waves when plucked!
 *      - Monumental Vermilion Split Prism (`splitPrism`): triggers the full-screen Ink-Bloom World Shift!
 *      - Sculpted Hero Accents (`oilUmbrella`, `koiBowl`, `porcelain`, `fan`) + twin metallic balconies.
 *   2. Full-Screen Ink-Bloom World Transformation ("素胚窑火 → 天青夜雨"):
 *      - Before chorus drop: warm atmospheric Song kiln chiaroscuro spotlight + ink-wash scroll wall.
 *      - At chorus climax strike: expanding translucent cobalt-ink shockwave sweeps across the entire
 *        1080×1920 frame, transforming the world into deep poetic Midnight-Celadon Jiangnan Rain with
 *        silver slanted rain, water ripples, moonlight rim light & luminous glowing glazed tiles!
 *   3. Multi-Marble Split Harmony:
 *      - Spawns a second Liquid-Gold & Jade Companion Marble at the Split Prism, dancing across
 *        luminous golden counter-chime nodes with dual glowing silk-ribbon trails before re-merging!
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
import { SEAL_FONT_STACK } from '../config/fontStacks.js';
import { hasCjkOrKanaOrHangul, fitCanvasFontSize } from '../audio/lyricTokenizer.js';
import {
  createStudioRoomEnvironment,
  createRadialGlowTexture,
  createMarbleTexture,
  createPorcelainPlateTexture,
  createKoiPlateTexture,
  createPorcelainBarTexture,
  createInkFanTexture,
  createOilUmbrellaTexture,
  createCinnabarSealTexture,
  createLotusLeafTexture,
} from './textures3d.js';
import {
  drawHudKaraokeRibbon,
  createClipBadgeTexture,
} from './overlays3d.js';
import { createSharedGeometries, buildObstacleMesh, buildBridgeMesh } from './props3d.js';

const SCALE = WORLD_SCALE;

/** Create crisp high-DPI texture for Playable 3D Porcelain Character Tile (raw bisque vs cobalt glaze!) */
function createPlayableTileTexture(charStr, glazed = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 200;
  const ctx = c.getContext('2d');

  if (glazed) {
    const g = ctx.createRadialGradient(128, 100, 12, 128, 100, 145);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.68, '#eef6fd');
    g.addColorStop(1, '#c8dff5');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 200);

    // Classic Song cobalt double fretwork frame + corner clouds
    ctx.strokeStyle = '#1b50a0';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 180);
    ctx.strokeStyle = '#4e89cf';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 216, 160);

    // Corner decorative cobalt dots
    ctx.fillStyle = '#245aa8';
    for (const [cx, cy] of [[30, 30], [226, 30], [30, 170], [226, 170]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill();
    }

    // Glowing Song cobalt calligraphy character / word!
    const tileLabel = charStr || '♪';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitCanvasFontSize(ctx, tileLabel, '700', SEAL_FONT_STACK, 108, 194, 28);
    ctx.shadowColor = 'rgba(38, 114, 214, 0.45)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#12428c';
    ctx.fillText(tileLabel, 128, 104, 200);
  } else {
    // Raw unglazed kiln bisque clay ("素胚")
    const g = ctx.createLinearGradient(0, 0, 256, 200);
    g.addColorStop(0, '#f0e7d6');
    g.addColorStop(1, '#dfd2bc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 200);

    ctx.strokeStyle = 'rgba(114, 96, 74, 0.34)';
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 14, 228, 172);
    ctx.lineWidth = 2;
    ctx.strokeRect(23, 23, 210, 154);

    const tileLabel = charStr || '♪';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitCanvasFontSize(ctx, tileLabel, '700', SEAL_FONT_STACK, 104, 194, 28);
    ctx.fillStyle = 'rgba(84, 72, 58, 0.72)';
    ctx.fillText(tileLabel, 128, 104, 200);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Rich Song ink-wash architectural scroll backdrop texture (dramatic vertical mountain wash + lattice) */
function createSongScrollWallTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle Xuan-paper fiber noise
  const img = ctx.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 250 + Math.floor((Math.random() - 0.5) * 9);
    img.data[i] = Math.min(255, n);
    img.data[i + 1] = Math.min(255, n);
    img.data[i + 2] = Math.min(255, n - 2);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Classical Chinese Song window-lattice hairline geometry (gives unmistakable 2D parallax!)
  ctx.strokeStyle = 'rgba(42, 62, 92, 0.08)';
  ctx.lineWidth = 1.6;
  for (let p = 0; p < 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p + 0.5, 0); ctx.lineTo(p + 0.5, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p + 0.5); ctx.lineTo(512, p + 0.5); ctx.stroke();
  }
  // Delicate Song corner-fret inlays inside lattice
  ctx.strokeStyle = 'rgba(42, 62, 92, 0.055)';
  ctx.lineWidth = 1.4;
  for (let x = 0; x < 512; x += 256) {
    for (let y = 0; y < 512; y += 256) {
      ctx.strokeRect(x + 18, y + 18, 220, 220);
    }
  }

  // Soft ink-wash mountain mist bands woven subtly into the scroll
  const mg = ctx.createLinearGradient(0, 140, 0, 480);
  mg.addColorStop(0, 'rgba(60, 88, 128, 0.00)');
  mg.addColorStop(0.5, 'rgba(60, 88, 128, 0.065)');
  mg.addColorStop(1, 'rgba(60, 88, 128, 0.00)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.moveTo(0, 340);
  for (let x = 0; x <= 512; x += 16) {
    const a = (x / 512) * Math.PI * 2;
    ctx.lineTo(x, 290 - Math.sin(a) * 52 - Math.cos(a * 2) * 28);
  }
  ctx.lineTo(512, 480); ctx.lineTo(0, 480); ctx.closePath(); ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Expanding cobalt-ink ring shockwave texture for the full-screen world transformation! */
function createInkWaveTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 110, 256, 256, 252);
  g.addColorStop(0.0, 'rgba(20, 56, 108, 0.0)');
  g.addColorStop(0.55, 'rgba(22, 62, 118, 0.22)');
  g.addColorStop(0.80, 'rgba(54, 132, 220, 0.78)');
  g.addColorStop(0.90, 'rgba(170, 224, 255, 0.92)');
  g.addColorStop(1.0, 'rgba(170, 224, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class InkMusicboxRenderer {
  constructor(canvas, initialStage = STAGE_PROFILES['9:16']) {
    this.canvas = canvas;
    this.stage = resolveStageProfile(initialStage);
    this.rigId = 'terraced-28';
    this.zPlay = getCameraRig(this.rigId).zPlay;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.stage.width, this.stage.height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e2d4bc');

    // Studio IBL
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(createStudioRoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.36;
    pmrem.dispose();

    const rig = getCameraRig(this.rigId);
    this.camera = new THREE.PerspectiveCamera(rig.fovDeg, this.stage.width / this.stage.height, 1, 180);
    this.scene.add(this.camera);

    // Dramatic Kiln-to-Moonlight Chiaroscuro Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xfff5e6, 0x7d6d5c, 0.72);
    this.scene.add(this.hemiLight);

    this.lightDir = new THREE.Vector3(-0.52, 0.78, 0.88).normalize();
    this.keyLight = new THREE.DirectionalLight(0xffe9c8, 1.95);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.camera.left = -18;
    this.keyLight.shadow.camera.right = 18;
    this.keyLight.shadow.camera.top = 18;
    this.keyLight.shadow.camera.bottom = -18;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.radius = 5.5;
    this.keyLight.shadow.blurSamples = 14;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88c8ff, 0.35);
    this.rimLight.position.set(10, -4, 12);
    this.scene.add(this.rimLight);

    // Expansive Song ink-wash scroll wall (morphs smoothly from Warm Kiln Parchment -> Deep Midnight Celadon Rain!)
    this.wallTex = createSongScrollWallTexture();
    this.backdropMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2d4bc'),
      map: this.wallTex,
      roughness: 0.90,
      metalness: 0.04,
      envMapIntensity: 0.18,
    });
    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), this.backdropMat);
    this.backdropMesh.receiveShadow = true;
    this.scene.add(this.backdropMesh);

    // Shared sculptural materials & geometries
    this.chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.90, roughness: 0.18 });
    this.brassMat = new THREE.MeshStandardMaterial({ color: 0xd8b062, metalness: 0.85, roughness: 0.22 });
    this.bronzeTrackMat = new THREE.MeshStandardMaterial({ color: 0x2f4868, metalness: 0.78, roughness: 0.24 });
    this.rosewoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2e22, roughness: 0.42, metalness: 0.06 });
    this.ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.34, metalness: 0.02 });
    this.cinnabarMat = new THREE.MeshPhysicalMaterial({
      color: 0xc8372d, roughness: 0.24, metalness: 0.06, clearcoat: 0.85, clearcoatRoughness: 0.12,
    });

    this.geos = createSharedGeometries(this.zPlay);
    this.tileBodyGeo = new THREE.BoxGeometry(1.38, 1.08, 0.42);
    this.tileFaceGeo = new THREE.PlaneGeometry(1.30, 1.00);
    this.harpBoxGeo = new THREE.BoxGeometry(1.72, 0.56, 0.46);
    this.harpStringGeo = new THREE.CylinderGeometry(0.017, 0.017, 1.56, 8);
    this.harpBridgeGeo = new THREE.ConeGeometry(0.058, 0.13, 4);
    this.prismGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.48, 8);
    this.companionNodeGeo = new THREE.OctahedronGeometry(0.34, 0);
    this.companionHaloGeo = new THREE.TorusGeometry(0.48, 0.024, 8, 28);

    this.porcelainPlateTextures = [createPorcelainPlateTexture(0), createPorcelainPlateTexture(1), createPorcelainPlateTexture(2)];
    this.koiPlateTex = createKoiPlateTexture();
    this.porcelainBarTextures = [createPorcelainBarTexture(0), createPorcelainBarTexture(1)];
    this.inkFanTex = createInkFanTexture();
    this.oilUmbrellaTex = createOilUmbrellaTexture();
    this.cinnabarSealTex = createCinnabarSealTexture('青花');
    this.lotusLeafTex = createLotusLeafTexture();
    this.radialGlowTex = createRadialGlowTexture();
    this.inkWaveTex = createInkWaveTexture();
    this.materialCache = new Map();
    this.charTexCache = new Map();

    // Primary Cobalt Porcelain Glass Marble + dynamic dramatic spotlight
    this.marbleGroup = new THREE.Group();
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.09,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: new THREE.Color('#2060c8'),
      emissiveIntensity: 0.22,
      envMapIntensity: 2.5,
    });
    this.marbleMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_RADIUS * SCALE, 40, 28), this.marbleMat);
    this.marbleMesh.castShadow = true;
    this.marbleGroup.add(this.marbleMesh);
    this.ballLight = new THREE.PointLight(0x88ccff, 1.4, 7.5, 1.6);
    this.ballLight.position.set(0, 0.15, 0.55);
    this.marbleGroup.add(this.ballLight);
    this.scene.add(this.marbleGroup);

    // Golden-Jade Companion Harmony Marble (spawns at chorus split prism!)
    this.compGroup = new THREE.Group();
    this.compMat = new THREE.MeshPhysicalMaterial({
      color: 0xffdf88,
      roughness: 0.12,
      metalness: 0.22,
      clearcoat: 1.0,
      emissive: new THREE.Color('#f4a62a'),
      emissiveIntensity: 0.55,
      envMapIntensity: 2.6,
    });
    this.compMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_RADIUS * SCALE * 0.86, 32, 24), this.compMat);
    this.compMesh.castShadow = true;
    this.compGroup.add(this.compMesh);
    this.compLight = new THREE.PointLight(0xffcb66, 2.2, 6.8, 1.6);
    this.compLight.position.set(0, 0.1, 0.45);
    this.compGroup.add(this.compLight);
    this.compGroup.visible = false;
    this.scene.add(this.compGroup);

    // Tapered silk trails for Primary & Companion Marbles
    this.trailMeshes = [];
    for (let k = 0; k < 12; k++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(MARBLE_RADIUS * SCALE * (0.28 + (1 - k / 12) * 0.56), 12, 10),
        new THREE.MeshBasicMaterial({ color: 0x6cb8ff, transparent: true, opacity: (1 - k / 12) * 0.36, depthWrite: false })
      );
      this.scene.add(m);
      this.trailMeshes.push(m);
    }
    this.compTrailMeshes = [];
    for (let k = 0; k < 10; k++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(MARBLE_RADIUS * SCALE * (0.24 + (1 - k / 10) * 0.48), 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd26e, transparent: true, opacity: (1 - k / 10) * 0.44, depthWrite: false })
      );
      m.visible = false;
      this.scene.add(m);
      this.compTrailMeshes.push(m);
    }

    // Full-screen 3D Ink-Bloom Shockwave Disc (erupts at chorus climax!)
    this.inkWaveMat = new THREE.MeshBasicMaterial({
      map: this.inkWaveTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.inkWaveMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.inkWaveMat);
    this.inkWaveMesh.visible = false;
    this.inkWaveMesh.renderOrder = 20;
    this.scene.add(this.inkWaveMesh);

    // VFX pools (wall glows + rings + particles + rain + ink petals)
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.vfxGroup);
    const glowPlane = new THREE.PlaneGeometry(1, 1);
    this.wallGlowPool = Array.from({ length: 12 }, () => {
      const m = new THREE.Mesh(glowPlane, new THREE.MeshBasicMaterial({ map: this.radialGlowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; m.renderOrder = 3; this.vfxGroup.add(m); return m;
    });
    this.ringPool = Array.from({ length: 18 }, () => {
      const m = new THREE.Mesh(this.geos.rippleRing, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      m.visible = false; this.vfxGroup.add(m); return m;
    });
    this.particlePool = Array.from({ length: 84 }, () => {
      const m = new THREE.Mesh(this.geos.sparkSphere, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; this.vfxGroup.add(m); return m;
    });
    this.rainPool = Array.from({ length: 72 }, () => {
      const m = new THREE.Mesh(this.geos.rainStreak, new THREE.MeshBasicMaterial({ color: 0x9ad4ff, transparent: true, opacity: 0.42, depthWrite: false }));
      m.rotation.z = -0.24; m.visible = false; this.vfxGroup.add(m); return m;
    });
    this.floatPool = Array.from({ length: 28 }, () => {
      const m = new THREE.Mesh(this.geos.petalGeo, new THREE.MeshBasicMaterial({ color: 0xf4cc7a, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }));
      m.visible = false; this.vfxGroup.add(m); return m;
    });

    // Camera-attached closing fade veil
    this.fadeVeilMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#132438'), transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    this.fadeVeilMesh = new THREE.Mesh(new THREE.PlaneGeometry(32, 24), this.fadeVeilMat);
    this.fadeVeilMesh.position.set(0, 0, -5);
    this.fadeVeilMesh.renderOrder = 999;
    this.fadeVeilMesh.visible = false;
    this.camera.add(this.fadeVeilMesh);

    this.planGroup = null;
    this.obstacleEntries = [];
    this.companionNodeEntries = [];
    this.clipBadgeMesh = null;
    this.hudSubtitle = null;
    this.plan = null;
  }

  getClayMaterial(colorHex, roughness = 0.46, flatShading = false) {
    const key = `${colorHex}_${roughness}_${flatShading}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), roughness, metalness: 0.05, flatShading });
    this.materialCache.set(key, mat);
    return mat;
  }

  getTileTextures(ch) {
    const key = ch || '♪';
    if (!this.charTexCache.has(key)) {
      this.charTexCache.set(key, {
        raw: createPlayableTileTexture(key, false),
        glazed: createPlayableTileTexture(key, true),
      });
    }
    return this.charTexCache.get(key);
  }

  buildCompoundMechanism(obs, propCtx) {
    const kind = obs.mechKind || obs.type;
    const zPlay = this.zPlay;

    // 1. Playable 3D Song Porcelain Calligraphy Tile ("素胚 -> 青花釉变"!)
    if (kind === 'charTile' && obs.char) {
      const group = new THREE.Group();
      const wallPin = new THREE.Mesh(this.geos.pinRod, this.brassMat);
      wallPin.rotation.x = Math.PI / 2;
      wallPin.position.set(0, -0.26, -zPlay * 0.5);
      wallPin.castShadow = true;
      group.add(wallPin);

      const collar = new THREE.Mesh(this.geos.pinCollar, this.brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, -0.26, -zPlay + 0.022);
      group.add(collar);

      const tileMats = this.getTileTextures(obs.char);
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e6dcc9'),
        roughness: 0.52,
        metalness: 0.03,
        clearcoat: 0.20,
        emissive: new THREE.Color('#1d66d0'),
        emissiveIntensity: 0,
      });
      const body = new THREE.Mesh(this.tileBodyGeo, bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // Front face swaps cleanly from raw clay to gleaming glazed cobalt calligraphy upon strike!
      const faceMat = new THREE.MeshStandardMaterial({
        map: tileMats.raw,
        roughness: 0.44,
        metalness: 0.02,
        emissive: new THREE.Color('#4aa6ff'),
        emissiveIntensity: 0,
      });
      const face = new THREE.Mesh(this.tileFaceGeo, faceMat);
      face.position.set(0, 0, 0.214);
      group.add(face);

      // Top cobalt porcelain strike strip
      const topTrim = new THREE.Mesh(this.geos.barTopFrame, this.getClayMaterial('#255aa3', 0.22));
      topTrim.scale.set(1.12, 1.0, 1.05);
      topTrim.position.set(0, 0.55, 0);
      group.add(topTrim);

      group.userData = {
        flashMat: bodyMat,
        tileFaceMat: faceMat,
        tileRawTex: tileMats.raw,
        tileGlazedTex: tileMats.glazed,
        isGlazed: false,
        extraMats: [faceMat],
      };
      return group;
    }

    // 2. Vibrating 3D Guzheng Silk-String Harp Frame (`guzhengString`)
    if (kind === 'guzhengString') {
      const group = new THREE.Group();
      // Twin recessed lower-corner bronze wall brackets (never protrude above strings!)
      for (const px of [-0.58, 0.58]) {
        const wallPin = new THREE.Mesh(this.geos.pinRod, this.bronzeTrackMat);
        wallPin.rotation.x = Math.PI / 2;
        wallPin.scale.set(0.75, 1.0, 0.75);
        wallPin.position.set(px, -0.22, -zPlay * 0.5);
        wallPin.castShadow = true;
        group.add(wallPin);
      }

      const boxMat = new THREE.MeshStandardMaterial({
        color: 0x523122,
        roughness: 0.34,
        metalness: 0.10,
        emissive: new THREE.Color('#d8a642'),
        emissiveIntensity: 0,
      });
      const box = new THREE.Mesh(this.harpBoxGeo, boxMat);
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);

      // Carved brass trim rails at both ends of the Guzheng soundboard
      for (const ex of [-0.82, 0.82]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.48), this.brassMat);
        cap.position.set(ex, 0, 0);
        cap.userData = { disposeGeo: true };
        group.add(cap);
      }

      // 4 carved ivory guzheng bridges ("雁柱") arranged in graceful diagonal sweep
      for (let b = 0; b < 4; b++) {
        const bx = -0.52 + b * 0.34;
        const bz = -0.11 + b * 0.075;
        const br = new THREE.Mesh(this.harpBridgeGeo, this.ivoryMat);
        br.position.set(bx, 0.33, bz);
        br.castShadow = true;
        group.add(br);
      }

      // 5 Taut Golden Silk Strings that visibly oscillate & glow when struck!
      const strings = [];
      const strMat = new THREE.MeshStandardMaterial({
        color: 0xffe08a,
        metalness: 0.78,
        roughness: 0.18,
        emissive: new THREE.Color('#ffda75'),
        emissiveIntensity: 0.24,
      });
      for (let s = 0; s < 5; s++) {
        const stMesh = new THREE.Mesh(this.harpStringGeo, strMat);
        stMesh.rotation.z = Math.PI / 2;
        const sz = -0.14 + s * 0.07;
        stMesh.position.set(0, 0.38, sz);
        group.add(stMesh);
        strings.push({ mesh: stMesh, baseY: 0.38, baseZ: sz });
      }
      group.userData = {
        flashMat: boxMat,
        harpStrings: strings,
        harpStringMat: strMat,
        extraMats: [strMat],
      };
      return group;
    }

    // 3. Monumental Vermilion Cinnabar Split Prism (`splitPrism` — triggers Ink-Bloom & Dual-Marble Split!)
    if (kind === 'splitPrism') {
      const group = new THREE.Group();
      const wallPin = new THREE.Mesh(this.geos.pinRod, this.brassMat);
      wallPin.rotation.x = Math.PI / 2;
      wallPin.position.set(0, -0.24, -zPlay * 0.5);
      group.add(wallPin);

      const prismMat = new THREE.MeshPhysicalMaterial({
        color: 0xc9352c,
        roughness: 0.22,
        metalness: 0.12,
        clearcoat: 0.92,
        emissive: new THREE.Color('#ff6a42'),
        emissiveIntensity: 0.22,
      });
      const sealFace = new THREE.MeshStandardMaterial({
        map: this.cinnabarSealTex,
        roughness: 0.28,
        emissive: new THREE.Color('#ffaa66'),
        emissiveIntensity: 0.12,
      });
      const prism = new THREE.Mesh(this.prismGeo, [prismMat, sealFace, prismMat]);
      prism.rotation.x = Math.PI / 2;
      prism.castShadow = true;
      group.add(prism);

      const halo = new THREE.Mesh(this.geos.porcelainRim, this.brassMat);
      halo.scale.setScalar(1.25);
      halo.position.set(0, 0, 0.24);
      group.add(halo);

      group.userData = { flashMat: prismMat, extraMats: [sealFace], isSplitPrism: true };
      return group;
    }

    // 4. Fallback to sculpted Song porcelain/umbrella/koiBowl/fan/porcelainBar from shared `props3d.js`
    const mappedObs = kind === 'chimeBar' ? { ...obs, type: 'porcelainBar' } : { ...obs, type: kind };
    return buildObstacleMesh(mappedObs, propCtx);
  }

  setPlan(plan) {
    if (this.planGroup) {
      this.planGroup.traverse((obj) => {
        if (obj.userData?.disposeTex && obj.material?.map) obj.material.map.dispose();
        if (obj.userData?.disposeGeo && obj.geometry) obj.geometry.dispose();
        if (obj.userData?.disposeMat && obj.material) obj.material.dispose();
        if (obj.userData?.flashMat) obj.userData.flashMat.dispose();
        if (Array.isArray(obj.userData?.extraMats)) obj.userData.extraMats.forEach((m) => m.dispose());
      });
      this.scene.remove(this.planGroup);
    }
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

    if (this.marbleMat.map) this.marbleMat.map.dispose();
    this.marbleMat.map = createMarbleTexture(plan.theme.marbleColors);
    this.marbleMat.needsUpdate = true;

    this.planGroup = new THREE.Group();
    this.obstacleEntries = [];
    this.companionNodeEntries = [];

    const propCtx = {
      geos: this.geos,
      isPorcelainTheme: true,
      brassMat: this.brassMat,
      chromeMat: this.chromeMat,
      bronzeTrackMat: this.bronzeTrackMat,
      getClayMaterial: this.getClayMaterial.bind(this),
      porcelainBarTextures: this.porcelainBarTextures,
      porcelainPlateTextures: this.porcelainPlateTextures,
      koiPlateTex: this.koiPlateTex,
      inkFanTex: this.inkFanTex,
      lotusLeafTex: this.lotusLeafTex,
      oilUmbrellaTex: this.oilUmbrellaTex,
      railColor: '#254266',
      stage,
      zPlay: this.zPlay,
      pinOffsetY: -0.28,
    };

    for (const bridge of plan.bridges) {
      this.planGroup.add(buildBridgeMesh(bridge, propCtx));
    }

    for (const obs of plan.obstacles) {
      const mesh = this.buildCompoundMechanism(obs, propCtx);
      const baseX = pxToWorldX(obs.x, stage);
      const baseY = pxToWorldY(obs.y, stage);
      mesh.position.set(baseX, baseY, this.zPlay);
      mesh.rotation.z = -obs.angle;
      mesh.scale.setScalar(obs.scaleSeed || 1.0);
      this.planGroup.add(mesh);
      this.obstacleEntries.push({ obs, mesh, baseX, baseY });
    }

    // Build floating celestial Golden-Jade Companion Harmony Chimes (no awkward wall stick!)
    for (const ct of plan.companionTracks || []) {
      for (const node of ct.nodes || []) {
        const grp = new THREE.Group();
        const mat = new THREE.MeshPhysicalMaterial({
          color: 0xf7d67e,
          roughness: 0.14,
          metalness: 0.38,
          clearcoat: 0.95,
          emissive: new THREE.Color('#ffbd3d'),
          emissiveIntensity: 0.42,
        });
        const gem = new THREE.Mesh(this.companionNodeGeo, mat);
        gem.castShadow = true;
        grp.add(gem);

        const haloMat = new THREE.MeshStandardMaterial({
          color: 0xffe49c,
          metalness: 0.85,
          roughness: 0.18,
          emissive: new THREE.Color('#ffbe3b'),
          emissiveIntensity: 0.38,
        });
        const halo = new THREE.Mesh(this.companionHaloGeo, haloMat);
        halo.rotation.x = 0.45;
        grp.add(halo);
        grp.userData = { flashMat: mat, gemMesh: gem, haloMesh: halo, extraMats: [haloMat] };

        const wx = pxToWorldX(node.x, stage);
        const wy = pxToWorldY(node.y, stage);
        grp.position.set(wx, wy, this.zPlay);
        this.planGroup.add(grp);
        this.companionNodeEntries.push({ node, mesh: grp, baseX: wx, baseY: wy, t0: ct.t0, t1: ct.t1 });
      }
    }

    // Camera-attached HUD Karaoke Subtitle & Opening Badge
    const badgeZ = -8.0;
    const hudHalfH = Math.abs(badgeZ) * Math.tan(THREE.MathUtils.degToRad(rig.fovDeg * 0.5));
    const pxToHud = hudHalfH / (stage.height * 0.5);

    const subCanvas = document.createElement('canvas');
    subCanvas.width = 1280;
    subCanvas.height = 152;
    const subCtx = subCanvas.getContext('2d');
    const subTex = new THREE.CanvasTexture(subCanvas);
    subTex.colorSpace = THREE.SRGBColorSpace;
    const subWpx = Math.round(stage.width * 0.92);
    const subHpx = Math.round(subWpx * (152 / 1280));
    const subY = -(stage.height * 0.5 - 245) * pxToHud;
    const subMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(subWpx * pxToHud, subHpx * pxToHud),
      new THREE.MeshBasicMaterial({ map: subTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })
    );
    subMesh.position.set(0, subY, badgeZ);
    subMesh.renderOrder = 940;
    subMesh.visible = false;
    this.camera.add(subMesh);
    this.hudSubtitle = { mesh: subMesh, canvas: subCanvas, ctx: subCtx, tex: subTex, lastKey: '' };

    const badgeTitle = `${plan.title || 'Marble Music Studio'}`;
    const badge = createClipBadgeTexture({
      title: badgeTitle,
      artist: hasCjkOrKanaOrHangul(badgeTitle) ? '立体机关水墨版' : 'Ink Musicbox',
      highlightColor: '#8cb7df',
      isPorcelain: true,
    });
    const bMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(510 * pxToHud, 88 * pxToHud),
      new THREE.MeshBasicMaterial({ map: badge.tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })
    );
    const badgeBaseY = (stage.height * 0.5 - 86) * pxToHud;
    bMesh.position.set(0, badgeBaseY, badgeZ);
    bMesh.renderOrder = 950;
    bMesh.visible = false;
    bMesh.userData = { baseY: badgeBaseY, pxToHud };
    this.camera.add(bMesh);
    this.clipBadgeMesh = bMesh;

    this.scene.add(this.planGroup);
  }

  /** Compute smooth 0..1 "Midnight Celadon Rain" transformation factor from climaxEvents! */
  computeNightTransform(time) {
    const events = this.plan?.climaxEvents || [];
    let best = 0;
    for (const ev of events) {
      if (time >= ev.time - 0.04) {
        const dt = time - ev.time;
        // Rapid dramatic 0.85s ink transformation, stays rich dark celadon rain for 14s, gently eases back
        if (dt < 14.5) {
          const rise = Math.min(1, Math.max(0, dt / 0.85));
          const ease = rise * rise * (3 - 2 * rise);
          if (ease > best) best = ease;
        } else if (dt < 17.0) {
          const fall = 1 - (dt - 14.5) / 2.5;
          if (fall > best) best = fall * fall * (3 - 2 * fall);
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
    const chapterState = this.plan.getChapterInfo(time);

    // 1. DRAMATIC KILN-PARCHMENT -> MIDNIGHT-CELADON INK WORLD TRANSFORMATION!
    const nightMix = this.computeNightTransform(time);
    const kilnBg = new THREE.Color('#e2d4bc');
    const nightRainBg = new THREE.Color('#172f4a');
    const curBg = kilnBg.clone().lerp(nightRainBg, nightMix);
    this.scene.background.copy(curBg);
    this.backdropMesh.position.set(camWorldX, camCenterY, 0);
    this.backdropMat.color.copy(curBg);
    this.wallTex.offset.set(camWorldX * 0.20, camCenterY * 0.20);

    // Morph lighting from warm kiln amber -> dramatic silver-cobalt moonlight!
    this.hemiLight.color.set('#fff4e2').lerp(new THREE.Color('#8ec8ff'), nightMix);
    this.hemiLight.groundColor.set('#7a6854').lerp(new THREE.Color('#13253a'), nightMix);
    this.hemiLight.intensity = 0.72 * (1 - nightMix) + 0.55 * nightMix;
    this.keyLight.color.set('#ffe7c2').lerp(new THREE.Color('#b6deff'), nightMix);
    this.keyLight.intensity = 1.95 * (1 - nightMix) + 1.55 * nightMix;
    this.keyLight.position.set(camWorldX, camCenterY, 0).addScaledVector(this.lightDir, 38);
    this.keyLight.target.position.set(camWorldX, camCenterY, 0);
    this.keyLight.target.updateMatrixWorld();
    this.rimLight.intensity = 0.35 + nightMix * 0.85;
    this.ballLight.intensity = 1.15 + nightMix * 2.15;
    this.marbleMat.emissiveIntensity = 0.18 + nightMix * 0.55;

    // Expanding 3D Cobalt-Ink Shockwave Disc right on climax strike!
    let waveShown = false;
    for (const ev of this.plan.climaxEvents || []) {
      const dtEv = time - ev.time;
      if (dtEv >= 0 && dtEv < 1.35) {
        const p = dtEv / 1.35;
        const ease = 1 - Math.pow(1 - p, 2.4);
        this.inkWaveMesh.visible = true;
        this.inkWaveMesh.position.set(pxToWorldX(ev.x, stage), pxToWorldY(ev.y, stage), zPlay + 0.55);
        this.inkWaveMesh.scale.setScalar(1.2 + ease * 36.0);
        this.inkWaveMat.opacity = (1 - p) * 0.92;
        waveShown = true;
        break;
      }
    }
    if (!waveShown) this.inkWaveMesh.visible = false;

    const visHalfX = stage.worldWidth * 0.5 + 9.5;
    const visHalfY = stage.worldHeight * 0.5 + 8.0;
    const visMinX = camWorldX - visHalfX;
    const visMaxX = camWorldX + visHalfX;
    const visMinY = camCenterY - visHalfY;
    const visMaxY = camCenterY + visHalfY;

    const activeVfx = [];
    const activeGlows = [];
    let camShakeX = 0, camShakeY = 0, camPunch = 0;

    // 2. Update Compound Mechanisms (Playable Tile Glaze Flip + Vibrating Guzheng Strings + Split Prism!)
    for (let i = 0; i < this.obstacleEntries.length; i++) {
      const { obs, mesh, baseX, baseY } = this.obstacleEntries[i];
      const inView = baseX >= visMinX && baseX <= visMaxX && baseY >= visMinY && baseY <= visMaxY;
      mesh.visible = inView;
      if (!inView) continue;

      const dt = time - obs.time;

      // Playable 3D Song Porcelain Character Tile: raw bisque before hit -> gleaming glowing cobalt glaze AFTER hit!
      if (mesh.userData.tileFaceMat) {
        const shouldGlaze = dt >= -0.01;
        if (mesh.userData.isGlazed !== shouldGlaze) {
          mesh.userData.tileFaceMat.map = shouldGlaze ? mesh.userData.tileGlazedTex : mesh.userData.tileRawTex;
          mesh.userData.tileFaceMat.needsUpdate = true;
          mesh.userData.isGlazed = shouldGlaze;
        }
        if (shouldGlaze) {
          mesh.userData.flashMat.color.set('#eef6fd');
          mesh.userData.flashMat.clearcoat = 0.95;
          mesh.userData.flashMat.roughness = 0.14;
          const postGlow = dt < 0.58 ? 0.72 * Math.pow(1 - dt / 0.58, 1.5) : 0;
          mesh.userData.tileFaceMat.emissiveIntensity = nightMix * 0.44 + postGlow;
          mesh.userData.flashMat.emissiveIntensity = nightMix * 0.24 + postGlow * 0.65;
        } else {
          mesh.userData.flashMat.color.set(nightMix > 0.4 ? '#2b4462' : '#e6dcc9');
          mesh.userData.flashMat.clearcoat = 0.20;
          mesh.userData.flashMat.roughness = 0.52;
          mesh.userData.tileFaceMat.emissiveIntensity = nightMix * 0.08;
          mesh.userData.flashMat.emissiveIntensity = 0;
        }
      }

      // Vibrating 3D Guzheng Silk Strings!
      if (mesh.userData.harpStrings) {
        if (dt >= 0 && dt < 0.85) {
          const vib = Math.sin(dt * 85) * Math.exp(-dt * 6.5) * 0.085;
          mesh.userData.harpStrings.forEach((s, idx) => {
            s.mesh.position.y = s.baseY + vib * (idx === 1 ? 1.2 : -0.9);
          });
          mesh.userData.harpStringMat.emissiveIntensity = 0.25 + Math.exp(-dt * 4.5) * 1.4;
        } else {
          mesh.userData.harpStrings.forEach((s) => { s.mesh.position.y = s.baseY; });
          mesh.userData.harpStringMat.emissiveIntensity = 0.18 + nightMix * 0.35;
        }
      }

      if (dt >= 0 && dt < 1.05) activeGlows.push({ obs, dt, baseX, baseY, isGold: false });

      if (dt >= 0 && dt < 0.62) {
        const decay = Math.exp(-dt * 9.5);
        const amp = (obs.isStrong ? 0.23 : 0.14) * (0.78 + obs.strength * 0.35);
        const recoil = Math.sin(dt * 34) * decay * amp;
        const wobble = Math.sin(dt * 26) * decay * (obs.isStrong ? 0.18 : 0.11);
        const flash = Math.max(0, 1 - dt / 0.24);

        mesh.position.set(baseX - obs.nx * recoil, baseY + obs.ny * recoil, zPlay);
        mesh.rotation.z = -(obs.angle + wobble);
        // Playable tile does a crisp celebratory 3D X-tilt flip on strike!
        mesh.rotation.x = mesh.userData.tileFaceMat ? Math.sin(dt * 24) * decay * 0.42 : 0;

        if (!mesh.userData.tileFaceMat && mesh.userData.flashMat) {
          mesh.userData.flashMat.emissive.set(mesh.userData.isSplitPrism ? '#ff8855' : '#6ec2ff');
          mesh.userData.flashMat.emissiveIntensity = flash * (mesh.userData.isSplitPrism ? 1.2 : 0.65);
        }
        if (mesh.userData.canopyMesh) {
          mesh.userData.canopyMesh.rotation.y = Math.sin(dt * 22) * Math.exp(-dt * 6.5) * 0.72;
        }
        if (dt < 0.16) {
          const imp = Math.sin(dt * 48) * Math.exp(-dt * 24) * (obs.isClimaxTrigger ? 0.055 : obs.isStrong ? 0.022 : 0.008);
          camShakeX -= obs.nx * imp;
          camShakeY += obs.ny * imp;
        }
        if ((obs.isStrong || obs.isClimaxTrigger) && dt < 0.45) {
          const p = (obs.isClimaxTrigger ? 0.042 : 0.015) * Math.exp(-dt / 0.15);
          if (p > camPunch) camPunch = p;
        }
        if (dt < 0.72 && activeVfx.length < 8) activeVfx.push({ obs, dt, isGold: Boolean(obs.isClimaxTrigger) });
      } else {
        mesh.position.set(baseX, baseY, zPlay);
        mesh.rotation.set(0, 0, -obs.angle);
        if (!mesh.userData.tileFaceMat && mesh.userData.flashMat && !mesh.userData.isSplitPrism) {
          mesh.userData.flashMat.emissiveIntensity = nightMix * 0.14;
        }
      }
    }

    // 2b. Companion Golden-Jade Harmony Marble & Counter-Chimes!
    const comp = this.plan.evaluateCompanion ? this.plan.evaluateCompanion(time) : null;
    for (const entry of this.companionNodeEntries) {
      const activeWin = time >= entry.t0 - 1.2 && time <= entry.t1 + 1.5;
      const inView = activeWin && entry.baseX >= visMinX && entry.baseX <= visMaxX && entry.baseY >= visMinY && entry.baseY <= visMaxY;
      entry.mesh.visible = inView;
      if (!inView) continue;
      const dt = time - entry.node.time;
      if (entry.mesh.userData.gemMesh) {
        entry.mesh.userData.gemMesh.rotation.y = time * 1.9 + entry.baseX;
        entry.mesh.userData.gemMesh.rotation.x = Math.sin(time * 1.3 + entry.baseY) * 0.25;
      }
      if (entry.mesh.userData.haloMesh) {
        entry.mesh.userData.haloMesh.rotation.z = -time * 1.4;
        entry.mesh.userData.haloMesh.rotation.y = time * 0.9;
      }
      if (dt >= 0 && dt < 0.65) {
        const sc = 1 + Math.sin(dt * 32) * Math.exp(-dt * 8) * 0.35;
        entry.mesh.scale.setScalar(sc);
        entry.mesh.userData.flashMat.emissiveIntensity = 0.45 + Math.exp(-dt * 4.5) * 1.4;
        if (activeVfx.length < 10) {
          activeVfx.push({
            obs: { id: 900 + Math.round(entry.node.time * 10), hitX: entry.node.hitX, hitY: entry.node.hitY, color: '#ffcf66', isStrong: true, splashType: 'sparkles' },
            dt,
            isGold: true,
          });
        }
        activeGlows.push({ obs: { color: '#ffcf66', strength: 1.0, type: 'drum' }, dt, baseX: entry.baseX, baseY: entry.baseY, isGold: true });
      } else {
        entry.mesh.scale.setScalar(1.0);
        entry.mesh.userData.flashMat.emissiveIntensity = 0.35;
      }
    }

    if (comp) {
      this.compGroup.visible = true;
      this.compGroup.position.set(pxToWorldX(comp.x, stage), pxToWorldY(comp.y, stage), zPlay + 0.08);
      this.compMesh.rotation.set(time * 6, time * 8, -time * 5);
      for (let k = 0; k < this.compTrailMeshes.length; k++) {
        const past = this.plan.evaluateCompanion(Math.max(0, time - (k + 1) * 0.016));
        this.compTrailMeshes[k].visible = Boolean(past);
        if (past) {
          this.compTrailMeshes[k].position.set(pxToWorldX(past.x, stage), pxToWorldY(past.y, stage), zPlay + 0.02);
        }
      }
    } else {
      this.compGroup.visible = false;
      this.compTrailMeshes.forEach((m) => { m.visible = false; });
    }

    // 3. Apply Terraced 28° Camera Pose
    camShakeX = Math.max(-0.055, Math.min(0.055, camShakeX));
    camShakeY = Math.max(-0.055, Math.min(0.055, camShakeY));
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

    // 4. Primary Marble & Tapered Silk Ribbon Trail
    this.marbleGroup.position.set(pxToWorldX(ball.x, stage), pxToWorldY(ball.y, stage), zPlay);
    this.marbleMesh.rotation.set(ball.roll * 0.45, ball.roll * 0.85, -ball.roll * 0.6);
    for (let k = 0; k < this.trailMeshes.length; k++) {
      const past = this.plan.evaluateBall(Math.max(0, time - (k + 1) * 0.015));
      this.trailMeshes[k].position.set(pxToWorldX(past.x, stage), pxToWorldY(past.y, stage), zPlay - 0.04);
      this.trailMeshes[k].material.color.set(nightMix > 0.45 ? '#6ad4ff' : '#3a78d0');
    }

    // 5. Wall Glows, Concentric Impact Rings & Particles
    activeGlows.sort((a, b) => a.dt - b.dt);
    for (let i = 0; i < this.wallGlowPool.length; i++) {
      const gm = this.wallGlowPool[i];
      const e = activeGlows[i];
      if (!e) { gm.visible = false; continue; }
      const env = Math.exp(-e.dt / 0.34);
      gm.visible = env > 0.02;
      gm.position.set(e.baseX + 0.15, e.baseY - 0.20, 0.03 + i * 0.001);
      gm.scale.setScalar(3.4 + e.dt * 2.2);
      gm.material.color.set(e.isGold ? '#ffcf66' : (nightMix > 0.4 ? '#4eb8ff' : '#3d7ad0'));
      gm.material.opacity = (nightMix > 0.4 ? 0.62 : 0.42) * env;
    }

    let rCursor = 0, pCursor = 0;
    for (let i = 0; i < activeVfx.length && rCursor < this.ringPool.length; i++) {
      const { obs, dt, isGold } = activeVfx[i];
      const prog = dt / 0.72;
      const alpha = (1 - prog) * (1 - prog);
      const hx = pxToWorldX(obs.hitX, stage);
      const hy = pxToWorldY(obs.hitY, stage);
      const ringCol = isGold ? '#ffcf66' : (nightMix > 0.4 ? '#78dcff' : '#2c68b8');

      const r1 = this.ringPool[rCursor++];
      r1.visible = true;
      r1.position.set(hx, hy, zPlay + 0.20);
      r1.scale.setScalar(0.8 + prog * (obs.isStrong ? 4.4 : 3.2));
      r1.material.color.set(ringCol);
      r1.material.opacity = alpha * 0.88;

      const count = Math.min(obs.isStrong ? 8 : 5, this.particlePool.length - pCursor);
      for (let p = 0; p < count; p++) {
        const pm = this.particlePool[pCursor++];
        const seed = (obs.id || 1) * 31 + p * 17;
        const spread = ((seed % 100) / 100 - 0.5) * 2.4;
        const spd = 1.6 + ((seed * 7) % 150) * 0.013;
        pm.visible = true;
        pm.position.set(hx + Math.sin(spread) * spd * dt, hy + (Math.abs(Math.cos(spread)) * spd + 0.9) * dt - 2.8 * dt * dt, zPlay + 0.25);
        pm.scale.setScalar(1.08 - prog * 0.6);
        pm.material.color.set(isGold ? '#ffd672' : (p % 2 === 0 ? '#7ad8ff' : '#ffffff'));
        pm.material.opacity = alpha * 0.95;
      }
    }
    for (let k = rCursor; k < this.ringPool.length; k++) this.ringPool[k].visible = false;
    for (let k = pCursor; k < this.particlePool.length; k++) this.particlePool[k].visible = false;

    // 6. Silver Midnight Rain (intensifies dramatically after chorus climax!) + Kiln Petals
    const modPos = (a, n) => ((a % n) + n) % n;
    const spanX = stage.worldWidth + 8.0;
    const spanY = stage.worldHeight + 6.0;
    const rainActive = nightMix > 0.05 || chapterState.chapter.ambient === 'mistRain';
    for (let i = 0; i < this.rainPool.length; i++) {
      const m = this.rainPool[i];
      m.visible = rainActive;
      if (!rainActive) continue;
      m.material.color.set(nightMix > 0.35 ? '#a4dcff' : '#4a76a3');
      m.material.opacity = 0.16 + nightMix * 0.36;
      const rx = (camWorldX - spanX * 0.5) + modPos(i * 2.17 - time * 3.1 - (camWorldX - spanX * 0.5), spanX);
      const ry = (camCenterY - spanY * 0.5) + modPos(i * 1.83 - time * 14.5 - (camCenterY - spanY * 0.5), spanY);
      m.position.set(rx, ry, zPlay + 0.55 + (i % 5) * 0.25);
    }
    for (let i = 0; i < this.floatPool.length; i++) {
      const m = this.floatPool[i];
      m.visible = true;
      const fx = (camWorldX - spanX * 0.5) + modPos(i * 1.91 + Math.sin(time * 0.9 + i) * 0.8 - (camWorldX - spanX * 0.5), spanX);
      const fy = (camCenterY - spanY * 0.5) + modPos(i * 2.13 - time * 0.85 - (camCenterY - spanY * 0.5), spanY);
      m.position.set(fx, fy, zPlay + 0.45 + (i % 4) * 0.22);
      m.rotation.set(time * 1.2 + i, time * 1.6 + i, time * 0.9);
      m.material.color.set(nightMix > 0.45 ? (i % 2 === 0 ? '#7ad4ff' : '#ffda78') : (i % 2 === 0 ? '#3a6eb0' : '#d6a45c'));
      m.scale.set(1.25, 0.72, 1);
    }

    // 7. Adaptive Bottom HUD Karaoke Subtitle (warm parchment -> frosted midnight glass!) + Opening Badge + Fade
    if (this.hudSubtitle) {
      let curLy = null;
      if (showLyrics && this.plan.lyrics?.length) {
        for (const ly of this.plan.lyrics) {
          if (ly.isCredit) continue;
          const endT = ly.endTime || ly.time + 4.5;
          if (time >= ly.time - 0.25 && time <= endT + 0.35) { curLy = ly; break; }
        }
      }
      if (curLy) {
        const endT = curLy.endTime || curLy.time + 4.5;
        let op = 1.0;
        if (time < curLy.time) op = Math.max(0, Math.min(1, (time - (curLy.time - 0.25)) / 0.25));
        else if (time > endT) op = Math.max(0, Math.min(1, 1 - (time - endT) / 0.35));
        const key = `${curLy.id}_${Math.round(time * 60)}_${nightMix >= 0.45 ? 1 : 0}`;
        if (this.hudSubtitle.lastKey !== key) {
          drawHudKaraokeRibbon(this.hudSubtitle.ctx, this.hudSubtitle.canvas, curLy, time, true, nightMix);
          this.hudSubtitle.tex.needsUpdate = true;
          this.hudSubtitle.lastKey = key;
        }
        this.hudSubtitle.mesh.visible = op > 0.01;
        this.hudSubtitle.mesh.material.opacity = op;
      } else {
        this.hudSubtitle.mesh.visible = false;
      }
    }

    const isMidClipMode = clipStart != null && clipDur != null && clipStart > 1.5;
    if (this.clipBadgeMesh) {
      if (isMidClipMode) {
        const relT = time - clipStart;
        if (relT >= -0.05 && relT <= 2.75) {
          let op = 1;
          if (relT < 0.35) op = Math.max(0, relT / 0.35);
          else if (relT > 2.05) op = Math.max(0, 1 - (relT - 2.05) / 0.70);
          this.clipBadgeMesh.visible = op > 0.01;
          this.clipBadgeMesh.material.opacity = op;
        } else {
          this.clipBadgeMesh.visible = false;
        }
      } else {
        this.clipBadgeMesh.visible = false;
      }
    }

    const clipRemain = isMidClipMode ? (clipStart + clipDur - time) : Infinity;
    if (clipRemain < 1.15 && clipRemain > -0.2) {
      const f = Math.min(1, Math.max(0, (1.15 - clipRemain) / 1.15));
      this.fadeVeilMesh.visible = true;
      this.fadeVeilMat.color.copy(curBg).multiplyScalar(0.75);
      this.fadeVeilMat.opacity = f * f * 0.85;
    } else {
      this.fadeVeilMesh.visible = false;
    }

    this.renderer.render(this.scene, this.camera);
    return chapterState;
  }
}
