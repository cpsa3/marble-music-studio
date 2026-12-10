/**
 * V9.0 Benchmark — Blender 5.0 Cycles 2K HDR Baked GI + Three.js 60fps Luxury Mechanical Astrolabe
 * (`orbitalAstrolabeRenderer.js`).
 *
 * Applies our dual-state Cycles studio baking & real-time WebGL2 playback pipeline:
 *  1. Loads the Blender-sculpted beveled 47K-face horology diorama (`astrolabe_v9_draco.glb`) +
 *     6 zero-seam 32-bit HDR ACES Filmic Cycles-baked atlases (`stage/floor/mech × verse/climax`):
 *       - `verse`  : Boutique Patek-Philippe Daylight Salon (warm honey walnut + honed Pietra-Grey marble)
 *       - `climax` : Quiet Moonlight Salon + Blazing 3000K Hidden Golden LED Cove & Central Tourbillon Well!
 *  2. Custom Dual-Atlas Cycles-GI + Real-Time View-Dependent Anisotropic Specular / Fresnel + Dynamic
 *     Flying-Marble Point-Light Shader (`createHorologyBakedMat`) — zero double-gamma washout, crisp
 *     native hardware MSAA on all 47K beveled chamfers!
 *  3. Real Blender-sculpted rotating toothed brass rings (`Harmonic_Ring_Inner/Mid/Outer`), cloned
 *     4-prong rose-gold `Star_Node_Chaton` jewel sockets, and optical `Sapphire_Crystal_Rim` Fresnel glass.
 *  4. Disciplined 60-30-10 luxury aesthetics: ONLY 6..8 razor-fine champagne-gold & ice-sapphire silk
 *     star-filaments (zero neon spiderweb!), minimalist 2..3 floating porcelain-gold lyric seals,
 *     adaptive Day↔Night editorial HUD karaoke ribbon, and zero screen-smearing bloom!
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
  applyOpticalRimGlass,
  loadCyclesBakedBundle,
  createSoftGlowSpriteTex,
} from './cyclesBakedKit.js';

const CALLIGRAPHY_FONT = CALLIGRAPHY_FONT_STACK;
const ASSET_BASE = '../assets/baked/astrolabe_v9';

/** Node-tuned physical Fresnel + specular + dynamic-marble-light response presets. */
const MAT_PRESETS = {
  Walnut_Bench:            { spec: 0.14, shiny: 34.0, fresnel: 0.07, ballResp: 0.30, isMetal: 0.0, specCol: [1.0, 0.90, 0.76] },
  Marble_Plinth:           { spec: 0.12, shiny: 28.0, fresnel: 0.07, ballResp: 0.50, isMetal: 0.0, specCol: [1.0, 0.95, 0.86] },
  Dial_Star_Well:          { spec: 0.22, shiny: 46.0, fresnel: 0.12, ballResp: 1.25, isMetal: 0.0, specCol: [0.85, 0.93, 1.0] },
  Salon_Floor:             { spec: 0.05, shiny: 16.0, fresnel: 0.03, ballResp: 0.08, isMetal: 0.0, specCol: [0.95, 0.92, 0.86], isFloor: true },
  Brass_Bezel_And_Bridges: { spec: 0.42, shiny: 68.0, fresnel: 0.22, ballResp: 0.90, isMetal: 1.0, specCol: [1.0, 0.84, 0.48] },
  Harmonic_Ring_Inner:     { spec: 0.48, shiny: 76.0, fresnel: 0.24, ballResp: 1.15, isMetal: 1.0, specCol: [1.0, 0.82, 0.45] },
  Harmonic_Ring_Mid:       { spec: 0.46, shiny: 72.0, fresnel: 0.23, ballResp: 1.15, isMetal: 1.0, specCol: [1.0, 0.84, 0.48] },
  Harmonic_Ring_Outer:     { spec: 0.44, shiny: 70.0, fresnel: 0.22, ballResp: 1.10, isMetal: 1.0, specCol: [1.0, 0.84, 0.48] },
  Star_Node_Chaton:        { spec: 0.48, shiny: 76.0, fresnel: 0.24, ballResp: 1.30, isMetal: 1.0, specCol: [1.0, 0.85, 0.50] },
};

function createHorologyBakedMat(verseTex, climaxTex, sharedUniforms, nodeName) {
  return createDualAtlasBakedMaterial(verseTex, climaxTex, sharedUniforms, MAT_PRESETS[nodeName] || {});
}

/** Refined Porcelain-Obsidian Calligraphy Medallion Seal floating softly over struck vocal star-nodes! */
function createLuxuryGlyphSealTexture(ch, ignited = false) {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 192, 192);

  const cx = 96;
  const cy = 96;
  const r = 72;

  ctx.save();
  ctx.shadowColor = 'rgba(8, 12, 22, 0.45)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = ignited ? 'rgba(14, 24, 42, 0.92)' : 'rgba(248, 243, 234, 0.88)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thin 18K watchmaking bezel ring
  ctx.strokeStyle = ignited ? 'rgba(232, 194, 118, 0.95)' : 'rgba(176, 146, 92, 0.65)';
  ctx.lineWidth = ignited ? 3.2 : 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitCanvasFontSize(ctx, ch, '600', CALLIGRAPHY_FONT, 72, 118, 22);
  ctx.fillStyle = ignited ? '#f8e6bd' : '#262b36';
  ctx.fillText(ch, cx, cy + 3, 122);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Editorial Luxury Opening Title Badge adapting cleanly to Daylight Salon! */
function createHorologyBadgeTexture({ title = 'Marble Music Studio', subtitle = null }) {
  const c = document.createElement('canvas');
  c.width = 780;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 780, 128);

  const resolvedSub = subtitle || (hasCjkOrKanaOrHangul(title) ? '机械浑天仪实景版' : 'Orbital Astrolabe');
  const label = `${formatDisplayTitle(title)} · ${resolvedSub}`;
  fitCanvasFontSize(ctx, label, '600', CALLIGRAPHY_FONT, 35, 620, 20);
  const tw = ctx.measureText(label).width;
  const pillW = Math.min(740, Math.max(460, tw + 114));
  const pillH = 76;
  const cx = 390;
  const cy = 64;

  ctx.save();
  ctx.shadowColor = 'rgba(10, 14, 22, 0.42)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = 'rgba(18, 22, 30, 0.82)';
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 38);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(218, 184, 118, 0.62)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 38);
  ctx.stroke();

  const ex = cx - pillW * 0.5 + 42;
  ctx.strokeStyle = '#e4be74';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(ex, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#80c8ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ex, cy, 7.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff0c8';
  ctx.beginPath();
  ctx.arc(ex + 8, cy - 5, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5f0e6';
  ctx.fillText(label, ex + 28, cy + 1, 624);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Subtle feathered golden-cove eclipse ripple ring for Chorus Climax drop! */
function createEclipseRingTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 190, 256, 256, 250);
  g.addColorStop(0.0, 'rgba(255, 212, 138, 0)');
  g.addColorStop(0.74, 'rgba(232, 188, 108, 0.14)');
  g.addColorStop(0.88, 'rgba(255, 224, 156, 0.72)');
  g.addColorStop(0.95, 'rgba(164, 224, 255, 0.50)');
  g.addColorStop(1.0, 'rgba(164, 224, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class OrbitalAstrolabeRenderer {
  constructor(canvas, initialStage = STAGE_PROFILES['9:16']) {
    this.canvas = canvas;
    this.stage = resolveStageProfile(initialStage);

    // Native MSAA antialiasing + NoToneMapping (exact V9 photography clarity via cyclesBakedKit!)
    this.renderer = createNativeMsaaRenderer(canvas, this.stage);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#13161d');

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(createStudioSoftboxScene(), 0.032);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 1.45;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, this.stage.width / this.stage.height, 0.5, 180);
    this.scene.add(this.camera);

    // Subtle real-time studio lights ONLY for live moving PBR jewel marbles, Tourbillon & crystal rim
    this.hemiLight = new THREE.HemisphereLight(0xf6ede0, 0x262c38, 0.72);
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight(0xfff2dc, 1.85);
    this.keyLight.position.set(-10, 18, 12);
    this.scene.add(this.keyLight);
    this.rimLight = new THREE.DirectionalLight(0x88c4ff, 1.05);
    this.rimLight.position.set(12, 10, -12);
    this.scene.add(this.rimLight);

    // Crisp Orthographic HUD Scene (adaptive Day↔Night editorial typography!)
    this.hudScene = new THREE.Scene();
    this.hudCamera = new THREE.OrthographicCamera(
      -this.stage.width * 0.5, this.stage.width * 0.5,
      this.stage.height * 0.5, -this.stage.height * 0.5,
      -10, 10
    );

    this.sharedUniforms = createDualAtlasSharedUniforms();

    // Shared Horology PBR Materials for dynamic kinetic Tourbillon & jewel marbles
    this.goldAccentMat = new THREE.MeshStandardMaterial({
      color: 0xe6c175, metalness: 0.94, roughness: 0.16, envMapIntensity: 1.9,
    });
    this.satinBrassMat = new THREE.MeshStandardMaterial({
      color: 0xcfa55c, metalness: 0.90, roughness: 0.24, envMapIntensity: 1.6,
    });
    this.sapphireMetalMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e5ab4, metalness: 0.28, roughness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.03,
      emissive: new THREE.Color('#2268c8'), emissiveIntensity: 0.26, envMapIntensity: 2.5,
    });

    this.bakedRoot = null;
    this.bakedMats = [];
    this.bakedTextures = [];
    this.harmonicRingNodes = [null, null, null];
    this.chatonTemplateMesh = null;
    this.chatonBakedMat = null;
    this.glyphTexCache = new Map();

    // Dynamic kinetic layers mounted cleanly over the Cycles-baked museum horology diorama
    this.buildCentralTourbillon();
    this.buildStarMarbles();
    this.buildRestrainedSilkChords();
    this.buildWindowedNodePools();
    this.buildImpactVfx();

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
        glbName: 'astrolabe_v9_draco.glb',
        atlasFiles: {
          stageVerse: 'atlas_stage_verse.webp',
          stageClimax: 'atlas_stage_climax.webp',
          floorVerse: 'atlas_floor_verse.webp',
          floorClimax: 'atlas_floor_climax.webp',
          mechVerse: 'atlas_mech_verse.webp',
          mechClimax: 'atlas_mech_climax.webp',
        },
      });

      this.bakedTextures.push(...textures);
      this.bakedRoot = gltf.scene;

      const stageNames = new Set(['Walnut_Bench', 'Marble_Plinth', 'Dial_Star_Well']);
      const floorNames = new Set(['Salon_Floor']);

      this.bakedRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = obj.name;

        if (name === 'Sapphire_Crystal_Rim') {
          applyOpticalRimGlass(obj);
          return;
        }

        if (stageNames.has(name)) {
          const mat = createHorologyBakedMat(atlases.stageVerse, atlases.stageClimax, this.sharedUniforms, name);
          obj.material = mat;
          this.bakedMats.push(mat);
        } else if (floorNames.has(name)) {
          const mat = createHorologyBakedMat(atlases.floorVerse, atlases.floorClimax, this.sharedUniforms, name);
          obj.material = mat;
          this.bakedMats.push(mat);
        } else {
          const mat = createHorologyBakedMat(atlases.mechVerse, atlases.mechClimax, this.sharedUniforms, name);
          obj.material = mat;
          this.bakedMats.push(mat);
          if (name === 'Harmonic_Ring_Inner') this.harmonicRingNodes[0] = obj;
          else if (name === 'Harmonic_Ring_Mid') this.harmonicRingNodes[1] = obj;
          else if (name === 'Harmonic_Ring_Outer') this.harmonicRingNodes[2] = obj;
          else if (name === 'Star_Node_Chaton') {
            this.chatonTemplateMesh = obj;
            this.chatonBakedMat = mat;
            obj.visible = false; // Master template hidden; cloned into node pools!
          }
        }
      });

      this.scene.add(this.bakedRoot);
      this.attachSculptedChatonsToNodePools();
      return true;
    } catch (err) {
      console.error('[V9 Astrolabe] Failed loading Cycles-baked GLB/Atlases:', err);
      return false;
    }
  }

  attachSculptedChatonsToNodePools() {
    if (!this.chatonTemplateMesh) return;
    const attach = (pool) => {
      for (const slot of pool) {
        if (slot.fallbackSocket) slot.fallbackSocket.visible = false;
        const chaton = new THREE.Mesh(this.chatonTemplateMesh.geometry, this.chatonBakedMat);
        chaton.scale.setScalar(0.95);
        slot.grp.add(chaton);
        slot.chaton = chaton;
      }
    };
    attach(this.mainNodePool);
    attach(this.mirrorNodePool);
  }

  buildCentralTourbillon() {
    this.coreGroup = new THREE.Group();
    this.coreGroup.position.set(0, 0.22, 0);

    this.armillaryOuter = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.028, 14, 56), this.goldAccentMat);
    this.coreGroup.add(this.armillaryOuter);

    this.armillaryInner = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.022, 12, 48), this.satinBrassMat);
    this.armillaryInner.rotation.y = Math.PI / 2;
    this.coreGroup.add(this.armillaryInner);

    this.coreGemMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b52a4,
      metalness: 0.24,
      roughness: 0.05,
      clearcoat: 1.0,
      emissive: new THREE.Color('#2874d8'),
      emissiveIntensity: 0.35,
      envMapIntensity: 2.6,
    });
    this.coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), this.coreGemMat);
    this.coreGroup.add(this.coreGem);
    this.scene.add(this.coreGroup);
  }

  buildStarMarbles() {
    // 1. Primary Mirror Cobalt-Sapphire Optical Jewel Marble + Fine 18K Gold Equatorial Gimbal
    this.marbleGroup = new THREE.Group();
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c54ac,
      metalness: 0.26,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      emissive: new THREE.Color('#2a7ef0'),
      emissiveIntensity: 0.28,
      envMapIntensity: 3.0,
    });
    this.marbleCore = new THREE.Mesh(new THREE.SphereGeometry(ORBITAL_BALL_R * 1.12, 40, 30), this.marbleMat);
    this.marbleGroup.add(this.marbleCore);

    this.marbleRing = new THREE.Mesh(new THREE.TorusGeometry(ORBITAL_BALL_R * 1.38, 0.022, 12, 36), this.goldAccentMat);
    this.marbleGroup.add(this.marbleRing);

    this.sapphireGlowTex = createSoftGlowSpriteTex('rgba(165, 224, 255, 0.55)', 'rgba(68, 162, 255, 0.16)');
    const ballHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.sapphireGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    ballHalo.scale.setScalar(1.35);
    this.marbleGroup.add(ballHalo);
    this.scene.add(this.marbleGroup);

    // Subtle short tapering jewel comet trail (10 fine pearls — clean, never noisy!)
    this.trailMeshes = [];
    const trailGeo = new THREE.SphereGeometry(ORBITAL_BALL_R * 0.44, 12, 10);
    for (let i = 0; i < 10; i++) {
      const frac = 1 - i / 10;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 3 ? 0xd2f0ff : 0x5eb8ff,
        transparent: true,
        opacity: frac * frac * 0.48,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.24 + frac * 0.65);
      this.scene.add(m);
      this.trailMeshes.push(m);
    }

    // 2. Climax 180° Mirror 18K Champagne Rose-Gold Jewel Companion
    this.compGroup = new THREE.Group();
    this.compMat = new THREE.MeshPhysicalMaterial({
      color: 0xebc068,
      metalness: 0.88,
      roughness: 0.12,
      clearcoat: 0.9,
      emissive: new THREE.Color('#e8a642'),
      emissiveIntensity: 0.26,
      envMapIntensity: 2.8,
    });
    this.compCore = new THREE.Mesh(new THREE.SphereGeometry(ORBITAL_BALL_R * 1.06, 36, 26), this.compMat);
    this.compGroup.add(this.compCore);

    this.compRing = new THREE.Mesh(new THREE.TorusGeometry(ORBITAL_BALL_R * 1.32, 0.020, 12, 32), this.sapphireMetalMat);
    this.compGroup.add(this.compRing);

    this.goldGlowTex = createSoftGlowSpriteTex('rgba(255, 232, 174, 0.58)', 'rgba(244, 178, 72, 0.18)');
    const compHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.goldGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    compHalo.scale.setScalar(1.30);
    this.compGroup.add(compHalo);
    this.compGroup.visible = false;
    this.scene.add(this.compGroup);

    this.compTrailMeshes = [];
    for (let i = 0; i < 9; i++) {
      const frac = 1 - i / 9;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 3 ? 0xfff0c8 : 0xf0b858,
        transparent: true,
        opacity: frac * frac * 0.45,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.22 + frac * 0.62);
      m.visible = false;
      this.scene.add(m);
      this.compTrailMeshes.push(m);
    }
  }

  buildRestrainedSilkChords() {
    // DISCIPLINED LUXURY: Max 8 primary + 6 mirror razor-fine optical silk filaments (ZERO messy neon cobweb!)
    this.chordGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.0, 8);
    const makeSlot = (hex) => {
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.chordGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, mat };
    };
    this.mainChordPool = Array.from({ length: 8 }, () => makeSlot(0x88d4ff));
    this.mirrorChordPool = Array.from({ length: 6 }, () => makeSlot(0xf6ca72));
  }

  buildWindowedNodePools() {
    const fallbackSocketGeo = new THREE.TorusGeometry(0.28, 0.04, 10, 24);
    const gemGeo = new THREE.OctahedronGeometry(0.18, 0);
    const sealGeo = new THREE.PlaneGeometry(0.90, 0.90);

    const makeSlot = (isGoldMirror) => {
      const grp = new THREE.Group();

      const fallbackSocket = new THREE.Mesh(fallbackSocketGeo, this.goldAccentMat);
      fallbackSocket.rotation.x = Math.PI / 2;
      fallbackSocket.position.y = 0.04;
      grp.add(fallbackSocket);

      const gemMat = new THREE.MeshPhysicalMaterial({
        color: isGoldMirror ? 0xf2c86e : 0x246ec8,
        metalness: isGoldMirror ? 0.62 : 0.16,
        roughness: 0.06,
        clearcoat: 1.0,
        emissive: new THREE.Color(isGoldMirror ? '#f2b84c' : '#4aa6ff'),
        emissiveIntensity: 0.24,
        envMapIntensity: 2.5,
      });
      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.y = 0.22;
      grp.add(gem);

      let glyphMesh = null;
      let glyphMat = null;
      if (!isGoldMirror) {
        glyphMat = new THREE.MeshBasicMaterial({
          transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
        });
        glyphMesh = new THREE.Mesh(sealGeo, glyphMat);
        glyphMesh.position.set(0, 0.95, 0);
        glyphMesh.renderOrder = 40;
        grp.add(glyphMesh);
      }

      grp.visible = false;
      this.scene.add(grp);
      return { grp, fallbackSocket, chaton: null, gem, gemMat, glyphMesh, glyphMat, lastGlyphKey: '' };
    };

    // Clean tight pools (max 14 main + 8 mirror -> zero dial crowding!)
    this.mainNodePool = Array.from({ length: 14 }, () => makeSlot(false));
    this.mirrorNodePool = Array.from({ length: 8 }, () => makeSlot(true));
  }

  buildImpactVfx() {
    const ringGeo = new THREE.RingGeometry(0.24, 0.29, 36);
    this.vfxSlots = [];
    for (let s = 0; s < 6; s++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x9ad8ff, transparent: true, opacity: 0, depthWrite: false,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.scene.add(ring);
      this.vfxSlots.push({ ring, ringMat });
    }

    this.eclipseWaveTex = createEclipseRingTex();
    this.eclipseWaveMat = new THREE.MeshBasicMaterial({
      map: this.eclipseWaveTex, transparent: true, opacity: 0, depthWrite: false,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    this.eclipseWaveMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.eclipseWaveMat);
    this.eclipseWaveMesh.rotation.x = -Math.PI / 2;
    this.eclipseWaveMesh.visible = false;
    this.scene.add(this.eclipseWaveMesh);
  }

  getGlyphTexture(ch, ignited) {
    const key = `${ch}:${ignited ? 1 : 0}`;
    if (!this.glyphTexCache.has(key)) {
      this.glyphTexCache.set(key, createLuxuryGlyphSealTexture(ch, ignited));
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

    const badgeTex = createHorologyBadgeTexture({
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

    // 1. Update 3/4 Cinema Macro Camera & Dual-Mood Cycles Shader Uniforms!
    this.camera.fov = camPose.fovDeg || 46;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(camPose.eye[0], camPose.eye[1], camPose.eye[2]);
    this.camera.up.set(camPose.up[0], camPose.up[1], camPose.up[2]);
    this.camera.lookAt(camPose.target[0], camPose.target[1], camPose.target[2]);

    this.sharedUniforms.uClimaxMix.value = climaxMix;
    this.sharedUniforms.uBallPos.value.set(ball.x, ball.y + 0.18, ball.z);

    // Smooth background & dynamic jewel light temperature shift matching Cycles Verse↔Climax!
    this.scene.background.set('#14171e').lerp(new THREE.Color('#070a12'), climaxMix);
    this.keyLight.color.set('#fff3df').lerp(new THREE.Color('#ffcf86'), climaxMix);
    this.keyLight.intensity = 1.95 - climaxMix * 0.35;

    // 2. Counter-Rotate Blender-Sculpted Toothed Brass Gear Rings + Central Armillary Tourbillon!
    if (this.harmonicRingNodes[0]) this.harmonicRingNodes[0].rotation.y = time * 0.14;
    if (this.harmonicRingNodes[1]) this.harmonicRingNodes[1].rotation.y = -time * 0.085;
    if (this.harmonicRingNodes[2]) this.harmonicRingNodes[2].rotation.y = time * 0.052;

    const armSpeed = 1.0 + climaxMix * 1.25;
    this.armillaryOuter.rotation.set(time * 0.42 * armSpeed, time * 0.65 * armSpeed, 0);
    this.armillaryInner.rotation.set(-time * 0.56 * armSpeed, 0, time * 0.72 * armSpeed);
    this.coreGem.rotation.y = time * 1.1;
    this.coreGemMat.emissive.set('#2874d8').lerp(new THREE.Color('#f0ae44'), climaxMix);
    this.coreGemMat.emissiveIntensity = 0.35 + climaxMix * 0.75;

    // 3. Position Twin Jewel Star-Marbles & Subtle Comet Trails
    this.marbleGroup.position.set(ball.x, ball.y + 0.04, ball.z);
    this.marbleCore.rotation.set(ball.roll * 0.4, ball.roll * 0.8, 0);
    this.marbleRing.rotation.set(time * 2.6, time * 1.8, 0.35);
    for (let k = 0; k < this.trailMeshes.length; k++) {
      const past = this.plan.evaluateBall(Math.max(0, time - (k + 1) * 0.013));
      this.trailMeshes[k].position.set(past.x, past.y + 0.04, past.z);
    }

    const comp = this.plan.evaluateCompanion ? this.plan.evaluateCompanion(time) : null;
    if (comp && comp.active) {
      this.compGroup.visible = true;
      this.compGroup.position.set(comp.x, comp.y + 0.04, comp.z);
      this.compGroup.scale.setScalar(0.65 + comp.alpha * 0.35);
      this.compRing.rotation.set(-time * 2.8, time * 2.1, 0.3);
      this.sharedUniforms.uCompPos.value.set(comp.x, comp.y + 0.18, comp.z);
      this.sharedUniforms.uCompAlpha.value = comp.alpha;
      for (let k = 0; k < this.compTrailMeshes.length; k++) {
        const past = this.plan.evaluateCompanion(Math.max(0, time - (k + 1) * 0.013));
        const showT = Boolean(past && past.active);
        this.compTrailMeshes[k].visible = showT;
        if (showT) this.compTrailMeshes[k].position.set(past.x, past.y + 0.04, past.z);
      }
    } else {
      this.compGroup.visible = false;
      this.sharedUniforms.uCompAlpha.value = 0.0;
      this.compTrailMeshes.forEach((m) => { m.visible = false; });
    }

    // 4. Restrained Silk Optical Star-Filaments (MAX 6..8 fine watchmaker threads — ZERO messy web!)
    const CHORD_LIFE = 4.6;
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
      const alpha = Math.min(0.86, fade * (isDrawing ? 0.86 : 0.56));
      const colHex = ch.isClimax ? 0xffe4a0 : (i % 2 === 0 ? 0xf2cf84 : 0x76cfff);

      if (mainSlotIdx < this.mainChordPool.length) {
        this.positionChordBeam(this.mainChordPool[mainSlotIdx++], ch.x0, ch.z0, ex, ez, 0.07, colHex, alpha);
      }
      if (inMirrorWindow(ch.t0) && mirSlotIdx < this.mirrorChordPool.length) {
        this.positionChordBeam(this.mirrorChordPool[mirSlotIdx++], -ch.x0, -ch.z0, -ex, -ez, 0.08, 0xf2c268, alpha * 0.82);
      }
    }
    for (let s = mainSlotIdx; s < this.mainChordPool.length; s++) this.mainChordPool[s].mesh.visible = false;
    for (let s = mirSlotIdx; s < this.mirrorChordPool.length; s++) this.mirrorChordPool[s].mesh.visible = false;

    // 5. Windowed Sculpted Chaton Star-Nodes ([-1.8s .. +2.0s]) & Minimalist Lyric Seals (max 2..3!)
    const activeVfx = [];
    let nodeSlotIdx = 0;
    let mirNodeIdx = 0;
    const obsList = this.plan.obstacles || [];

    for (let i = 0; i < obsList.length; i++) {
      const obs = obsList[i];
      const dt = time - obs.time;
      if (dt < -1.8) break;
      if (dt > 2.0) continue;

      if (nodeSlotIdx < this.mainNodePool.length) {
        const slot = this.mainNodePool[nodeSlotIdx++];
        const appear = dt < 0 ? Math.max(0, 1 + dt / 1.8) : 1;
        const disappear = dt > 0 ? Math.max(0, 1 - dt / 2.0) : 1;
        const visScale = Math.pow(appear, 0.7) * Math.pow(disappear, 0.8);
        const struck = dt >= -0.015;
        const burst = dt >= 0 && dt < 0.62 ? Math.exp(-dt * 5.0) : 0;
        const recoil = dt >= 0 && dt < 0.45 ? Math.sin(dt * 34) * Math.exp(-dt * 9) * 0.12 : 0;

        slot.grp.visible = visScale > 0.04;
        slot.grp.position.set(obs.wx, -recoil, obs.wz);
        slot.grp.scale.setScalar(0.35 + visScale * 0.65);

        slot.gem.rotation.y = time * 1.4 + i * 0.7;
        slot.gem.scale.setScalar(1.0 + burst * 0.42);
        slot.gemMat.emissive.set(obs.isClimaxTrigger ? '#ffca64' : struck ? '#76d4ff' : '#2a64b4');
        slot.gemMat.emissiveIntensity = (struck ? 0.52 : 0.16) + burst * 1.6;

        // Minimalist Porcelain-Gold Seal ONLY on imminent/freshly struck syllable (`[-0.35s .. +1.35s]`)!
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
            slot.glyphMesh.position.y = 0.96 + burst * 0.18;
            slot.glyphMesh.quaternion.copy(this.camera.quaternion);
          }
        } else if (slot.glyphMesh) {
          slot.glyphMesh.visible = false;
        }

        if (dt >= 0 && dt < 0.60 && activeVfx.length < this.vfxSlots.length) {
          activeVfx.push({ wx: obs.wx, wz: obs.wz, dt, isGold: Boolean(obs.isClimaxTrigger || obs.isStrong) });
        }
      }

      if (inMirrorWindow(obs.time) && mirNodeIdx < this.mirrorNodePool.length) {
        const mSlot = this.mirrorNodePool[mirNodeIdx++];
        const appear = dt < 0 ? Math.max(0, 1 + dt / 1.6) : 1;
        const disappear = dt > 0 ? Math.max(0, 1 - dt / 1.8) : 1;
        const visScale = Math.pow(appear, 0.7) * Math.pow(disappear, 0.8);
        const burst = dt >= 0 && dt < 0.6 ? Math.exp(-dt * 5.0) : 0;
        mSlot.grp.visible = visScale > 0.05;
        mSlot.grp.position.set(-obs.wx, 0, -obs.wz);
        mSlot.grp.scale.setScalar(0.35 + visScale * 0.62);
        mSlot.gem.rotation.y = -time * 1.5 + i;
        mSlot.gem.scale.setScalar(1.0 + burst * 0.38);
        mSlot.gemMat.emissiveIntensity = 0.32 + burst * 1.45;
      }
    }
    for (let s = nodeSlotIdx; s < this.mainNodePool.length; s++) this.mainNodePool[s].grp.visible = false;
    for (let s = mirNodeIdx; s < this.mirrorNodePool.length; s++) this.mirrorNodePool[s].grp.visible = false;

    // 6. Subtle Hairline Acoustic Ripple Rings & Grand Chorus Golden Cove Eclipse Ring
    for (let s = 0; s < this.vfxSlots.length; s++) {
      const slot = this.vfxSlots[s];
      if (s < activeVfx.length) {
        const v = activeVfx[s];
        const p = v.dt / 0.60;
        slot.ring.visible = true;
        slot.ring.position.set(v.wx, 0.08, v.wz);
        slot.ring.scale.setScalar(0.65 + Math.pow(p, 0.6) * 3.8);
        slot.ringMat.color.setHex(v.isGold ? 0xf6cf7c : 0x8ce0ff);
        slot.ringMat.opacity = (1 - p) * (1 - p) * 0.72;
      } else {
        slot.ring.visible = false;
      }
    }

    let waveShown = false;
    for (const ev of this.plan.climaxEvents || []) {
      const dtEv = time - ev.time;
      if (dtEv >= 0 && dtEv < 1.45) {
        const p = dtEv / 1.45;
        const ease = 1 - Math.pow(1 - p, 2.2);
        this.eclipseWaveMesh.visible = true;
        this.eclipseWaveMesh.position.set(0, 0.18, 0);
        this.eclipseWaveMesh.scale.setScalar(1.4 + ease * 15.5);
        this.eclipseWaveMat.opacity = (1 - p) * 0.82;
        waveShown = true;
        break;
      }
    }
    if (!waveShown) this.eclipseWaveMesh.visible = false;

    // 7. Adaptive Editorial HUD Karaoke Subtitle (Always crisp dark horology glass pill!)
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
      if (relT >= 0 && relT < 3.0) {
        const fadeIn = Math.min(1, relT / 0.35);
        const fadeOut = relT > 2.25 ? Math.max(0, 1 - (relT - 2.25) / 0.75) : 1;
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
    this.sapphireGlowTex?.dispose();
    this.goldGlowTex?.dispose();
    this.eclipseWaveTex?.dispose();
    this.envRT?.dispose();
    this.renderer?.dispose();
  }
}
