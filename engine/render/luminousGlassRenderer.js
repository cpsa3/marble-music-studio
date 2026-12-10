/**
 * V7.5 Edition 2 Reborn — Luxury Dark Acoustic Glass & Machined Titanium Atelier (`luminous-glass`).
 *
 * Completely rebuilt from first principles around B&O / Leica / Swiss Horology physical materiality:
 * 1. Dedicated Swiss-Watch Softbox PMREM Studio IBL (`createAtelierSoftboxIBL`) casting crisp
 *    sweeping specular light-strips across real chamfered smoked crystal & satin titanium/brass.
 * 2. Real 3D Corrugated Fluted Dark-Slate Acoustic Wall (`44` sculpted vertical beveled ribs +
 *    recessed shadow grooves + satin-brass vertical architectural inlays + central brass spine)
 *    catching real 2048px VSM shadows and grazing directional chiaroscuro light — ZERO black void!
 * 3. Four Bespoke CNC-Machined Luxury Mechanisms (ZERO flat bright neon slabs!):
 *    - `crystalKey`      : Real `ExtrudeGeometry` chamfered smoked-crystal optical block seated in a
 *                          dark anodized-titanium CNC cradle with delicate hairline-engraved glyph
 *    - `brassPipeBar`    : Brushed gunmetal marimba bar suspended above 3 tiered satin-brass Helmholtz pipes
 *    - `escapementWheel` : Precision 12-tooth brass horological gear + faceted crystal lens + ruby bearing
 *    - `tourbillonCore`  : Monumental counter-rotating double-gimbal gold Tourbillon reactor (`146.25s`)
 * 4. Jewel-Grade Mirror-Sapphire Optical Glass Marble + 18K Satin-Gold Companion Sphere (ZERO white blob!).
 * 5. Whisper-thin hairline acoustic wave rings + ultra-restrained cinema micro-bloom (`0.18 -> 0.25`,
 *    `threshold: 0.90`) + isolated non-bloomed orthographic HUD typography!
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { MARBLE_RADIUS } from '../planner/trajectoryPlanner.js';
import { STAGE_PROFILES, WORLD_SCALE, pxToWorldX, pxToWorldY, resolveStageProfile } from '../config/stageProfile.js';
import { computeCameraPose, getCameraRig } from './cameraRigs.js';
import { CALLIGRAPHY_FONT_STACK } from '../config/fontStacks.js';
import { hasCjkOrKanaOrHangul, formatDisplayTitle, fitCanvasFontSize } from '../audio/lyricTokenizer.js';
import { drawHudKaraokeRibbon } from './overlays3d.js';

const SCALE = WORLD_SCALE;
const CALLIGRAPHY_FONT = CALLIGRAPHY_FONT_STACK;

/**
 * High-contrast dark luxury watchmaker studio light-tent for PMREM reflections:
 * Pitch-dark enclosure with 5 crisp long softbox strips so every chamfered glass bevel,
 * brushed titanium frame, satin brass pipe, and mirror-sapphire marble catches razor-sharp
 * sweeping Apple/Leica specular reflection bands!
 */
function createAtelierSoftboxIBL() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x05070c);

  const addStrip = (w, h, pos, rot, colorHex, intensity) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex).multiplyScalar(intensity) });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Overhead warm champagne softbox bar (creates clean top bevel highlights!)
  addStrip(16, 2.2, [0, 9.5, 3.0], [Math.PI / 2, 0, 0], '#fff3df', 3.4);
  // Left cool silver-blue tall architectural light blade (sculpts left metallic edges!)
  addStrip(2.6, 15, [-10.5, 1.5, 4.5], [0, Math.PI / 2.2, 0], '#b8dcff', 2.8);
  // Right warm tungsten-gold tall rim blade (creates signature black-and-gold contrast!)
  addStrip(2.2, 14, [10.5, -0.5, 4.0], [0, -Math.PI / 2.2, 0], '#ffd294', 2.6);
  // Front-high soft specular catchlight strip (gives mirror-sapphire marble a crisp Leica crescent!)
  addStrip(9.0, 1.4, [-1.5, 5.5, 11.0], [0.22, Math.PI, 0], '#e6f2ff', 2.4);
  // Subtle lower warm bounce fill
  addStrip(12, 2.4, [0, -9.5, 4.0], [-Math.PI / 2, 0, 0], '#5a4634', 0.9);

  return envScene;
}

/** Fine anisotropic brushed-slate / gunmetal micro-grain bump/albedo texture for 3D fluted ribs. */
function createBrushedSlateTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1c222e';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 900; i++) {
    const x = (Math.sin(i * 17.3) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 41.9) * 0.5 + 0.5) * 512;
    const h = 14 + (i % 64);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(210, 228, 255, 0.032)' : 'rgba(4, 6, 11, 0.14)';
    ctx.fillRect(x, y, 1.4, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Laser-Micro-Engraved Smoked Optical Crystal Face Texture.
 * Unlit: refined frosted dark-silver hairline etching on smoked obsidian glass.
 * Ignited: crisp internal celadon-sapphire / champagne light catching ONLY the thin engraved border & stroke!
 */
function createEngravedCrystalTextures(ch) {
  const makeFace = (ignited) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 196;
    const ctx = c.getContext('2d');

    // Deep smoked dark crystal glass base with diagonal optical tint
    const bg = ctx.createLinearGradient(0, 0, 256, 196);
    if (ignited) {
      bg.addColorStop(0, '#12263c');
      bg.addColorStop(0.5, '#0c1b2c');
      bg.addColorStop(1, '#102235');
    } else {
      bg.addColorStop(0, '#131924');
      bg.addColorStop(0.5, '#0d121b');
      bg.addColorStop(1, '#101620');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 196);

    // Subtle internal optical crystal diagonal sheen
    const sheen = ctx.createLinearGradient(0, 0, 220, 140);
    sheen.addColorStop(0, ignited ? 'rgba(130, 218, 255, 0.14)' : 'rgba(220, 232, 250, 0.06)');
    sheen.addColorStop(0.36, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(215, 180, 115, 0.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 196);

    // Ultra-fine hairline chamfer frame (satin champagne gold when idle -> luminous frost-cyan when struck)
    ctx.strokeStyle = ignited ? 'rgba(132, 224, 255, 0.85)' : 'rgba(196, 166, 112, 0.36)';
    ctx.lineWidth = ignited ? 3.2 : 1.8;
    ctx.strokeRect(14, 14, 228, 168);

    // Tiny watchmaker corner registration ticks
    ctx.fillStyle = ignited ? '#9be8ff' : 'rgba(210, 178, 120, 0.55)';
    for (const [cx, cy] of [[22, 22], [234, 22], [22, 174], [234, 174]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
    }

    // Refined thin calligraphy / word engraving (auto-fitted across scripts)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitCanvasFontSize(ctx, ch, '600', CALLIGRAPHY_FONT, 98, 200, 26);
    if (ignited) {
      ctx.shadowColor = 'rgba(72, 192, 255, 0.72)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#dff6ff';
      ctx.fillText(ch, 128, 102, 206);
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = 'rgba(198, 210, 226, 0.70)';
      ctx.fillText(ch, 128, 102, 206);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };

  // Pure emissive mask: ONLY the delicate thin stroke & hairline frame emit light — zero muddy box glow!
  const emC = document.createElement('canvas');
  emC.width = 256;
  emC.height = 196;
  const ectx = emC.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 196);
  ectx.strokeStyle = '#38a8e8';
  ectx.lineWidth = 2.6;
  ectx.strokeRect(14, 14, 228, 168);
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  fitCanvasFontSize(ectx, ch, '600', CALLIGRAPHY_FONT, 98, 200, 26);
  ectx.fillStyle = '#9ce6ff';
  ectx.fillText(ch, 128, 102, 206);
  const emTex = new THREE.CanvasTexture(emC);
  emTex.colorSpace = THREE.SRGBColorSpace;

  return { idle: makeFace(false), struck: makeFace(true), emissive: emTex };
}

/** Build a real chamfered beveled rectangular 3D block using `THREE.ExtrudeGeometry`! */
function createChamferedBlockGeo(w, h, d, radius = 0.08, bevel = 0.055) {
  const hw = w * 0.5 - bevel;
  const hh = h * 0.5 - bevel;
  const r = Math.min(radius, hw * 0.4, hh * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

/** Build a precision 12-tooth Swiss Horology Escapement Gear geometry! */
function createHorologyGearGeo(innerR = 0.44, outerR = 0.62, teeth = 12, depth = 0.14) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.36;
    const a3 = a0 + step * 0.64;
    const a4 = a0 + step * 0.78;
    if (i === 0) shape.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else shape.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    shape.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR * 0.68, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/** Sleek Brushed Charcoal-Titanium & Satin Champagne-Gold Opening Title Badge! */
function createAtelierBadgeTexture({ title = 'Marble Music Studio', subtitle = null }) {
  const c = document.createElement('canvas');
  c.width = 780;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 780, 128);

  const resolvedSub = subtitle || (hasCjkOrKanaOrHangul(title) ? '暗曜琉璃机械匣' : 'Obsidian Horology');
  const label = `${formatDisplayTitle(title)} · ${resolvedSub}`;
  fitCanvasFontSize(ctx, label, '600', CALLIGRAPHY_FONT, 36, 616, 20);
  const tw = ctx.measureText(label).width;
  const pillW = Math.min(730, Math.max(450, tw + 112));
  const pillH = 80;
  const cx = 390;
  const cy = 64;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = 'rgba(14, 18, 26, 0.90)';
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 40);
  ctx.fill();
  ctx.restore();

  // Champagne-gold hairline architectural bezel
  ctx.strokeStyle = 'rgba(216, 178, 108, 0.56)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 40);
  ctx.stroke();

  // Minimalist watchmaker gold ring-and-dot emblem on left
  const ex = cx - pillW * 0.5 + 42;
  ctx.strokeStyle = '#dfb86d';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(ex, cy, 12, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#7ad4ff';
  ctx.beginPath(); ctx.arc(ex, cy, 4.2, 0, Math.PI * 2); ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ebe6da';
  ctx.fillText(label, ex + 26, cy + 1, 620);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Delicate feathered sapphire-gold anamorphic optical shockwave texture for the Tourbillon drop! */
function createOpticalClimaxWaveTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 150, 256, 256, 252);
  g.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(0.76, 'rgba(38, 126, 218, 0.0)');
  g.addColorStop(0.89, 'rgba(78, 178, 255, 0.34)');
  g.addColorStop(0.94, 'rgba(235, 202, 132, 0.52)');
  g.addColorStop(0.97, 'rgba(160, 226, 255, 0.24)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LuminousGlassRenderer {
  constructor(canvas, initialStage = STAGE_PROFILES['9:16']) {
    this.canvas = canvas;
    this.stage = resolveStageProfile(initialStage);
    this.rigId = 'atelier-macro-36';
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
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1018');

    // Dedicated High-Contrast Softbox Watchmaker Studio IBL!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(createAtelierSoftboxIBL(), 0.025).texture;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();

    const rig = getCameraRig(this.rigId);
    this.camera = new THREE.PerspectiveCamera(rig.fovDeg, this.stage.width / this.stage.height, 1, 180);
    this.scene.add(this.camera);

    // Official Three.js Post-Processing Pipeline: Ultra-Restrained Leica Micro-Bloom (`threshold: 0.90`)!
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(1);
    this.composer.setSize(this.stage.width, this.stage.height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.stage.width, this.stage.height),
      0.18, // whisper-soft optical halation ONLY on brightest specular peaks & sparks — ZERO neon fog!
      0.32,
      0.90
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Isolated Orthographic HUD Scene (ZERO bloom haze on subtitles!)
    this.hudScene = new THREE.Scene();
    this.hudCamera = new THREE.OrthographicCamera(
      -this.stage.width * 0.5, this.stage.width * 0.5,
      this.stage.height * 0.5, -this.stage.height * 0.5,
      -10, 10
    );

    // Sculptural Leica Chiaroscuro Lighting Rig (Warm Tungsten Key + Cool Architectural Grazing Rim!)
    this.hemiLight = new THREE.HemisphereLight(0x88a4c8, 0x161210, 0.45);
    this.scene.add(this.hemiLight);

    this.lightDir = new THREE.Vector3(-0.68, 0.58, 0.72).normalize();
    this.keyLight = new THREE.DirectionalLight(0xffe6c4, 1.95);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 85;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 16;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.radius = 3.8;
    this.keyLight.shadow.blurSamples = 12;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Cool steel-blue grazing opposite rim light carves the 3D fluted slate ribs & glass bevels!
    this.rimLight = new THREE.DirectionalLight(0x6ab4f0, 1.05);
    this.rimLight.position.set(14, -4, 6);
    this.scene.add(this.rimLight);

    // REAL 3D Corrugated Fluted Architectural Obsidian-Slate Wall (ZERO flat black void!)
    this.slateTex = createBrushedSlateTexture();
    this.wallGroup = new THREE.Group();
    const backSlabMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f16, roughness: 0.85, metalness: 0.15,
    });
    const backSlab = new THREE.Mesh(new THREE.PlaneGeometry(46, 56), backSlabMat);
    backSlab.position.set(0, 0, -0.18);
    backSlab.receiveShadow = true;
    this.wallGroup.add(backSlab);

    this.flutedSlateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#303a4a'),
      map: this.slateTex,
      roughness: 0.40,
      metalness: 0.34,
      envMapIntensity: 1.15,
    });
    this.brassInlayMat = new THREE.MeshStandardMaterial({
      color: 0xcfa45a, metalness: 0.92, roughness: 0.24, envMapIntensity: 1.5,
    });

    // 44 real 3D vertical fluted beveled stone slats (catch crisp grazing light & cast shadows!)
    const ribGeo = new THREE.CylinderGeometry(0.24, 0.28, 56, 6);
    const inlayGeo = new THREE.BoxGeometry(0.036, 56, 0.30);
    for (let r = -22; r <= 22; r++) {
      const rx = r * 0.62;
      const rib = new THREE.Mesh(ribGeo, this.flutedSlateMat);
      rib.position.set(rx, 0, -0.02);
      rib.rotation.y = Math.PI / 6;
      rib.scale.set(1.0, 1.0, 0.62);
      rib.receiveShadow = true;
      rib.castShadow = true;
      this.wallGroup.add(rib);

      if (r !== 0 && r % 6 === 0) {
        const inlay = new THREE.Mesh(inlayGeo, this.brassInlayMat);
        inlay.position.set(rx - 0.31, 0, 0.02);
        this.wallGroup.add(inlay);
      }
    }

    // Sculpted Twin Satin-Brass Vertical Organ Spine framing `x = 540` (world X = 0)!
    this.spineGroup = new THREE.Group();
    const spineRailGeo = new THREE.CylinderGeometry(0.032, 0.032, 56, 10);
    for (const sx of [-0.18, 0.18]) {
      const sp = new THREE.Mesh(spineRailGeo, this.brassInlayMat);
      sp.position.set(sx, 0, 0.14);
      sp.receiveShadow = true;
      this.spineGroup.add(sp);
    }
    this.wallGroup.add(this.spineGroup);
    this.scene.add(this.wallGroup);

    // Shared CNC-Machined Luxury Hardware Materials (Titanium, Satin Brass, Smoked Optical Crystal, Ruby)
    this.titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x2c3442, metalness: 0.90, roughness: 0.25, envMapIntensity: 1.35,
    });
    this.darkAnodizedMat = new THREE.MeshStandardMaterial({
      color: 0x1b202a, metalness: 0.84, roughness: 0.32, envMapIntensity: 1.1,
    });
    this.satinBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd4aa60, metalness: 0.92, roughness: 0.21, envMapIntensity: 1.6,
    });
    this.rubyJewelMat = new THREE.MeshPhysicalMaterial({
      color: 0x9e1828, roughness: 0.08, metalness: 0.12, clearcoat: 1.0,
      emissive: new THREE.Color('#6a0c18'), emissiveIntensity: 0.28,
    });

    // Shared Real Chamfered & Horological Geometries
    this.crystalKeyGeo = createChamferedBlockGeo(1.42, 1.06, 0.44, 0.08, 0.058);
    this.crystalCradleGeo = createChamferedBlockGeo(1.50, 0.34, 0.50, 0.05, 0.03);
    this.crystalFaceGeo = new THREE.PlaneGeometry(1.26, 0.92);
    this.topBezelLipGeo = new THREE.BoxGeometry(1.26, 0.024, 0.045);

    this.pipeBarGeo = createChamferedBlockGeo(1.64, 0.36, 0.46, 0.06, 0.048);
    this.pipeTubeGeo = new THREE.CylinderGeometry(0.115, 0.115, 1.0, 18);
    this.pipeCollarGeo = new THREE.CylinderGeometry(0.132, 0.132, 0.06, 18);

    this.gearGeo = createHorologyGearGeo(0.46, 0.64, 12, 0.14);
    this.crystalOctGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.34, 8);
    this.wheelHubGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.40, 16);

    this.tourbillonOuterGeo = new THREE.TorusGeometry(0.76, 0.046, 12, 40);
    this.tourbillonInnerGeo = new THREE.TorusGeometry(0.56, 0.038, 12, 36);
    this.tourbillonCoreGeo = new THREE.OctahedronGeometry(0.38, 0);

    this.mountArmGeo = new THREE.CylinderGeometry(0.038, 0.046, this.zPlay, 10);
    this.mountFlangeGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.07, 14);
    this.bellRingGeo = new THREE.TorusGeometry(0.42, 0.042, 12, 32);
    this.bellCoreGeo = new THREE.OctahedronGeometry(0.18, 0);

    // Razor-thin hairline acoustic shockwave ring (`0.022` thickness — ZERO thick cartoon donut!)
    this.hairlineRingGeo = new THREE.RingGeometry(0.47, 0.492, 48);
    this.microSparkGeo = new THREE.OctahedronGeometry(0.032, 0);

    this.charTexCache = new Map();

    // Jewel-Grade Solid Mirror-Sapphire Optical Crystal Marble (ZERO white cotton-ball overexposure!)
    this.marbleGroup = new THREE.Group();
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a4672,
      roughness: 0.03,
      metalness: 0.36,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 4.0,
      emissive: new THREE.Color('#2084d8'),
      emissiveIntensity: 0.22,
    });
    this.marbleMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_RADIUS * SCALE, 40, 28), this.marbleMat);
    this.marbleMesh.castShadow = true;
    this.marbleGroup.add(this.marbleMesh);

    // Precision satin-silver equatorial meridian inlay ring around marble so spin is crisply visible!
    const meridian = new THREE.Mesh(
      new THREE.TorusGeometry(MARBLE_RADIUS * SCALE * 1.005, 0.011, 8, 32),
      this.satinBrassMat
    );
    this.marbleMesh.add(meridian);

    // Subtle localized jewel light illuminating flutes & bevels right beneath the marble
    this.ballLight = new THREE.PointLight(0x66c4ff, 2.8, 7.8, 1.8);
    this.ballLight.position.set(0, 0.15, 0.72);
    this.marbleGroup.add(this.ballLight);
    this.scene.add(this.marbleGroup);

    // Mirror-Polished 18K Champagne-Gold Companion Harmony Sphere!
    this.compGroup = new THREE.Group();
    this.compMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8be6a,
      roughness: 0.08,
      metalness: 0.92,
      clearcoat: 1.0,
      envMapIntensity: 3.4,
      emissive: new THREE.Color('#c88622'),
      emissiveIntensity: 0.20,
    });
    this.compMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_RADIUS * SCALE * 0.86, 32, 24), this.compMat);
    this.compMesh.castShadow = true;
    this.compGroup.add(this.compMesh);

    this.compLight = new THREE.PointLight(0xffbe54, 2.6, 7.2, 1.8);
    this.compLight.position.set(0, 0.12, 0.65);
    this.compGroup.add(this.compLight);
    this.compGroup.visible = false;
    this.scene.add(this.compGroup);

    // Pool of 4 Surgical Dynamic Impact PointLights (rich localized reflection on 3D fluted ribs!)
    this.impactLights = [];
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0x46b8ff, 0, 7.4, 1.9);
      pl.visible = false;
      this.scene.add(pl);
      this.impactLights.push(pl);
    }

    // Whisper-Fine Metallic-Cyan & Gold Tapered Motion Trails (ZERO blinding white smudge!)
    this.trailMeshes = [];
    const trailGeo = new THREE.SphereGeometry(MARBLE_RADIUS * SCALE * 0.42, 10, 8);
    for (let i = 0; i < 14; i++) {
      const frac = 1 - i / 14;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 4 ? 0x8cd8ff : 0x2674b8,
        transparent: true,
        opacity: frac * frac * 0.28,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.24 + frac * 0.65);
      this.scene.add(m);
      this.trailMeshes.push(m);
    }
    this.compTrailMeshes = [];
    for (let i = 0; i < 10; i++) {
      const frac = 1 - i / 10;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 4 ? 0xf5d482 : 0xb8842e,
        transparent: true,
        opacity: frac * frac * 0.30,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.22 + frac * 0.56);
      m.visible = false;
      this.scene.add(m);
      this.compTrailMeshes.push(m);
    }

    // Feathered Optical Sapphire-Gold Climax Acoustic Lens Wave on Tourbillon Strike (ZERO cartoon hula-hoop!)
    this.climaxWaveTex = createOpticalClimaxWaveTexture();
    this.climaxRingMat = new THREE.MeshBasicMaterial({
      map: this.climaxWaveTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.climaxRingMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.climaxRingMat);
    this.climaxRingMesh.visible = false;
    this.scene.add(this.climaxRingMesh);

    // Subtle Floating Champagne & Sapphire Dust Glints (very restrained!)
    this.motePool = [];
    const moteGeo = new THREE.OctahedronGeometry(0.022, 0);
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xdfb86e : 0x7ac8f5,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const m = new THREE.Mesh(moteGeo, mat);
      this.scene.add(m);
      this.motePool.push({
        mesh: m, mat,
        seedX: ((i * 73) % 100) / 100,
        seedY: ((i * 41) % 100) / 100,
        speed: 0.28 + (i % 5) * 0.10,
        phase: i * 1.13,
      });
    }

    // Impact VFX Pool: Ultra-Thin Hairline Acoustic Rings + Microscopic Watch-Jewel Glint Sparks!
    this.vfxSlots = [];
    for (let s = 0; s < 8; s++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x8cd8ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(this.hairlineRingGeo, ringMat);
      ring.visible = false;
      this.scene.add(ring);

      const sparks = [];
      for (let p = 0; p < 8; p++) {
        const sm = new THREE.MeshBasicMaterial({
          color: 0xf4d488, transparent: true, opacity: 0, depthWrite: false,
        });
        const sp = new THREE.Mesh(this.microSparkGeo, sm);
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
  }

  getCrystalTextures(ch) {
    const key = ch || '♪';
    if (!this.charTexCache.has(key)) {
      this.charTexCache.set(key, createEngravedCrystalTextures(key));
    }
    return this.charTexCache.get(key);
  }

  /** Build Machined Brushed-Titanium & Satin-Brass Parabolic Slide-Bridge (ZERO glaring neon tubes!) */
  buildAtelierBridge(bridge, stage) {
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

    // Twin precision-machined satin titanium guide rails + champagne-brass end finials
    const capGeo = new THREE.SphereGeometry(0.062, 12, 10);
    for (const zOff of [-0.18, 0.18]) {
      const curve = makeCurve(2, zOff);
      const railGeo = new THREE.TubeGeometry(curve, 44, 0.040, 12, false);
      const rail = new THREE.Mesh(railGeo, this.titaniumMat);
      rail.castShadow = true;
      rail.receiveShadow = true;
      rail.userData = { disposeGeo: true };
      group.add(rail);

      for (const endPt of [curve.getPoint(0), curve.getPoint(1)]) {
        const cap = new THREE.Mesh(capGeo, this.satinBrassMat);
        cap.position.copy(endPt);
        cap.castShadow = true;
        group.add(cap);
      }
    }

    // Subtle satin-brass underside spine wire + machined cantilevered wall struts
    const centerCurve = makeCurve(10, 0);
    const spineGeo = new THREE.TubeGeometry(centerCurve, 36, 0.018, 8, false);
    const spine = new THREE.Mesh(spineGeo, this.satinBrassMat);
    spine.castShadow = true;
    spine.userData = { disposeGeo: true };
    group.add(spine);

    const spanLen = centerCurve.getLength();
    const strutCount = Math.max(5, Math.min(18, Math.round(spanLen / 0.72)));
    const strutGeo = new THREE.CylinderGeometry(0.026, 0.032, zPlay, 8);
    const collarGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.05, 10);
    for (let k = 0; k <= strutCount; k++) {
      const u = (k + 0.25) / (strutCount + 0.5);
      const pt = centerCurve.getPoint(Math.min(0.98, Math.max(0.02, u)));
      const strut = new THREE.Mesh(strutGeo, this.darkAnodizedMat);
      strut.rotation.x = Math.PI / 2;
      strut.position.set(pt.x, pt.y - 0.10, zPlay * 0.5);
      strut.castShadow = true;
      strut.userData = { disposeGeo: k === 0 };
      group.add(strut);

      const collar = new THREE.Mesh(collarGeo, this.satinBrassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(pt.x, pt.y - 0.10, zPlay - 0.05);
      collar.userData = { disposeGeo: k === 0 };
      group.add(collar);
    }
    return group;
  }

  /** Build one of the 4 Bespoke CNC-Machined Luxury Mechanisms! */
  buildAtelierMechanism(obs) {
    const kind = obs.mechKind || 'crystalKey';
    const zPlay = this.zPlay;

    const addWallArm = (group, ox = 0, oy = -0.26) => {
      const arm = new THREE.Mesh(this.mountArmGeo, this.darkAnodizedMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(ox, oy, -zPlay * 0.5);
      arm.castShadow = true;
      group.add(arm);

      const flange = new THREE.Mesh(this.mountFlangeGeo, this.satinBrassMat);
      flange.rotation.x = Math.PI / 2;
      flange.position.set(ox, oy, -zPlay + 0.035);
      group.add(flange);
    };

    // 1. Chamfered Smoked Optical Crystal Key in Anodized Titanium Cradle (`crystalKey`)
    if (kind === 'crystalKey' && obs.char) {
      const group = new THREE.Group();
      addWallArm(group, 0, -0.28);

      // Precision chamfered smoked optical crystal body (catches crisp studio softbox bevel highlights!)
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#141c28'),
        roughness: 0.06,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 2.6,
        emissive: new THREE.Color('#1a78cc'),
        emissiveIntensity: 0.0,
      });
      const crystal = new THREE.Mesh(this.crystalKeyGeo, crystalMat);
      crystal.castShadow = true;
      crystal.receiveShadow = true;
      group.add(crystal);

      // Machined lower dark-titanium CNC cradle gripping the crystal base
      const cradle = new THREE.Mesh(this.crystalCradleGeo, this.titaniumMat);
      cradle.position.set(0, -0.44, -0.02);
      cradle.castShadow = true;
      group.add(cradle);

      // Razor-thin satin champagne-brass front-top hairline accent lip (NOT a solid glowing top slab!)
      const lipMat = new THREE.MeshStandardMaterial({
        color: 0xd8b26c,
        metalness: 0.90,
        roughness: 0.20,
        emissive: new THREE.Color('#4ab8ff'),
        emissiveIntensity: 0.0,
      });
      const lip = new THREE.Mesh(this.topBezelLipGeo, lipMat);
      lip.position.set(0, 0.525, 0.17);
      group.add(lip);

      // Laser-micro-engraved front glass face
      const texSet = this.getCrystalTextures(obs.char);
      const faceMat = new THREE.MeshStandardMaterial({
        map: texSet.idle,
        emissiveMap: texSet.emissive,
        emissive: new THREE.Color('#42b8ff'),
        emissiveIntensity: 0.0,
        roughness: 0.10,
        metalness: 0.14,
      });
      const face = new THREE.Mesh(this.crystalFaceGeo, faceMat);
      face.position.set(0, 0, 0.224);
      group.add(face);

      group.userData = {
        flashMat: crystalMat,
        tileFaceMat: faceMat,
        tileIdleTex: texSet.idle,
        tileStruckTex: texSet.struck,
        lipMat,
        isStruck: false,
        glowColor: '#48b8ff',
        extraMats: [faceMat, lipMat],
      };
      return group;
    }

    // 2. B&O Brushed Gunmetal Strike Bar + 3 Tiered Satin-Brass Helmholtz Resonator Pipes (`brassPipeBar`)
    if (kind === 'brassPipeBar') {
      const group = new THREE.Group();
      addWallArm(group, -0.52, -0.22);
      addWallArm(group, 0.52, -0.22);

      const barMat = new THREE.MeshPhysicalMaterial({
        color: 0x262e3c,
        roughness: 0.22,
        metalness: 0.88,
        clearcoat: 0.45,
        envMapIntensity: 1.8,
        emissive: new THREE.Color('#d89a38'),
        emissiveIntensity: 0.0,
      });
      const bar = new THREE.Mesh(this.pipeBarGeo, barMat);
      bar.castShadow = true;
      bar.receiveShadow = true;
      group.add(bar);

      // Satin champagne-brass machined end-caps
      for (const ex of [-0.79, 0.79]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.46), this.satinBrassMat);
        cap.position.set(ex, 0, 0);
        cap.userData = { disposeGeo: true };
        group.add(cap);
      }

      // Thin warm hairline chamfer groove along front face
      const grooveMat = new THREE.MeshStandardMaterial({
        color: 0xe0ba70, metalness: 0.85, roughness: 0.20,
        emissive: new THREE.Color('#ffbd4a'), emissiveIntensity: 0.08,
      });
      const groove = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.028, 0.02), grooveMat);
      groove.position.set(0, 0, 0.232);
      groove.userData = { disposeGeo: true };
      group.add(groove);

      // 3 Tiered Vertical Satin-Brass Helmholtz Acoustic Resonator Pipes suspended cleanly underneath!
      const pipeHeights = [0.68, 0.92, 0.56];
      const pipeXs = [-0.42, 0.0, 0.42];
      const pipes = [];
      for (let p = 0; p < 3; p++) {
        const h = pipeHeights[p];
        const tube = new THREE.Mesh(this.pipeTubeGeo, this.satinBrassMat);
        tube.scale.set(1, h, 1);
        tube.position.set(pipeXs[p], -0.18 - h * 0.5, -0.04);
        tube.castShadow = true;
        group.add(tube);

        const col = new THREE.Mesh(this.pipeCollarGeo, this.titaniumMat);
        col.position.set(pipeXs[p], -0.22, -0.04);
        group.add(col);
        pipes.push({ mesh: tube, baseY: -0.18 - h * 0.5 });
      }

      group.userData = {
        flashMat: barMat,
        lipMat: grooveMat,
        pipes,
        glowColor: '#ebb452',
        extraMats: [grooveMat],
      };
      return group;
    }

    // 3. Precision Swiss Watch Escapement Gear & Faceted Smoked-Crystal Wheel (`escapementWheel`)
    if (kind === 'escapementWheel') {
      const group = new THREE.Group();
      addWallArm(group, 0, -0.22);

      const rotor = new THREE.Group();
      const gearMat = new THREE.MeshStandardMaterial({
        color: 0xd4aa60, metalness: 0.92, roughness: 0.20, envMapIntensity: 1.8,
        emissive: new THREE.Color('#e0a63a'), emissiveIntensity: 0.0,
      });
      const gear = new THREE.Mesh(this.gearGeo, gearMat);
      gear.castShadow = true;
      gear.receiveShadow = true;
      rotor.add(gear);

      const lensMat = new THREE.MeshPhysicalMaterial({
        color: 0x162233, roughness: 0.05, metalness: 0.18, clearcoat: 1.0,
        envMapIntensity: 3.0, emissive: new THREE.Color('#288ce0'), emissiveIntensity: 0.0,
      });
      const lens = new THREE.Mesh(this.crystalOctGeo, lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.castShadow = true;
      rotor.add(lens);

      const hub = new THREE.Mesh(this.wheelHubGeo, this.titaniumMat);
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);

      // Synthetic watchmaker ruby pivot jewel at center!
      const ruby = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 10), this.rubyJewelMat);
      ruby.position.set(0, 0, 0.21);
      ruby.userData = { disposeGeo: true };
      rotor.add(ruby);

      group.add(rotor);
      group.userData = {
        flashMat: lensMat,
        gearMat,
        rotor,
        glowColor: '#62b8f5',
        extraMats: [gearMat],
      };
      return group;
    }

    // 4. Monumental Double-Gimbal Champagne-Gold Swiss Tourbillon Reactor (`tourbillonCore` @ 146.25s!)
    const group = new THREE.Group();
    addWallArm(group, 0, -0.24);

    const outerGimbal = new THREE.Mesh(this.tourbillonOuterGeo, this.satinBrassMat);
    outerGimbal.castShadow = true;
    group.add(outerGimbal);

    const innerGimbal = new THREE.Mesh(this.tourbillonInnerGeo, this.titaniumMat);
    innerGimbal.castShadow = true;
    group.add(innerGimbal);

    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c5ea8, roughness: 0.04, metalness: 0.20, clearcoat: 1.0,
      envMapIntensity: 3.5, emissive: new THREE.Color('#38a8ff'), emissiveIntensity: 0.45,
    });
    const core = new THREE.Mesh(this.tourbillonCoreGeo, coreMat);
    core.castShadow = true;
    group.add(core);

    group.userData = {
      flashMat: coreMat,
      outerGimbal,
      innerGimbal,
      coreMesh: core,
      isTourbillon: true,
      glowColor: '#4cc4ff',
    };
    return group;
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
    const rig = getCameraRig(this.rigId);
    this.zPlay = rig.zPlay;

    this.renderer.setSize(stage.width, stage.height, false);
    this.composer.setSize(stage.width, stage.height);
    this.bloomPass.setSize(stage.width, stage.height);
    this.camera.fov = rig.fovDeg;
    this.camera.aspect = stage.width / stage.height;
    this.camera.updateProjectionMatrix();

    this.hudCamera.left = -stage.width * 0.5;
    this.hudCamera.right = stage.width * 0.5;
    this.hudCamera.top = stage.height * 0.5;
    this.hudCamera.bottom = -stage.height * 0.5;
    this.hudCamera.updateProjectionMatrix();

    this.planGroup = new THREE.Group();
    this.obstacleEntries = [];
    this.companionNodeEntries = [];

    for (const bridge of plan.bridges) {
      this.planGroup.add(this.buildAtelierBridge(bridge, stage));
    }

    for (const obs of plan.obstacles) {
      const mesh = this.buildAtelierMechanism(obs);
      const baseX = pxToWorldX(obs.x, stage);
      const baseY = pxToWorldY(obs.y, stage);
      mesh.position.set(baseX, baseY, this.zPlay);
      mesh.rotation.z = -obs.angle;
      mesh.scale.setScalar(obs.scaleSeed || 1.0);
      this.planGroup.add(mesh);
      this.obstacleEntries.push({ obs, mesh, baseX, baseY });
    }

    // Suspended Machined Satin-Brass Acoustic Tuning-Bell Rings for Companion Gold Sphere!
    for (const ct of plan.companionTracks || []) {
      for (const node of ct.nodes || []) {
        const grp = new THREE.Group();
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0xdcb468, metalness: 0.92, roughness: 0.18, envMapIntensity: 1.9,
          emissive: new THREE.Color('#d89830'), emissiveIntensity: 0.14,
        });
        const ring = new THREE.Mesh(this.bellRingGeo, ringMat);
        ring.castShadow = true;
        grp.add(ring);

        const coreMat = new THREE.MeshPhysicalMaterial({
          color: 0x225a94, roughness: 0.05, metalness: 0.25, clearcoat: 1.0,
          emissive: new THREE.Color('#e0a63a'), emissiveIntensity: 0.18,
        });
        const core = new THREE.Mesh(this.bellCoreGeo, coreMat);
        grp.add(core);

        grp.userData = { flashMat: ringMat, ringMesh: ring, coreMesh: core, extraMats: [coreMat] };
        const wx = pxToWorldX(node.x, stage);
        const wy = pxToWorldY(node.y, stage);
        grp.position.set(wx, wy, this.zPlay);
        this.planGroup.add(grp);
        this.companionNodeEntries.push({ node, mesh: grp, baseX: wx, baseY: wy, t0: ct.t0, t1: ct.t1 });
      }
    }

    // Razor-sharp Orthographic HUD Karaoke Subtitle (ZERO bloom bleed!)
    const subCanvas = document.createElement('canvas');
    subCanvas.width = 1280;
    subCanvas.height = 152;
    const subCtx = subCanvas.getContext('2d');
    const subTex = new THREE.CanvasTexture(subCanvas);
    subTex.colorSpace = THREE.SRGBColorSpace;
    const subW = Math.round(stage.width * 0.92);
    const subH = Math.round(subW * (152 / 1280));
    const subMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(subW, subH),
      new THREE.MeshBasicMaterial({ map: subTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })
    );
    subMesh.position.set(0, -(stage.height * 0.5 - 235), 0);
    subMesh.visible = false;
    this.hudScene.add(subMesh);
    this.hudSubtitle = { mesh: subMesh, canvas: subCanvas, ctx: subCtx, tex: subTex, lastKey: '' };

    // Sleek Brushed-Titanium & Satin-Brass Opening Clip Badge
    const badgeTex = createAtelierBadgeTexture({
      title: `${plan.title || 'Marble Music Studio'}`,
    });
    const bMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(540, 88),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })
    );
    const badgeBaseY = stage.height * 0.5 - 86;
    bMesh.position.set(0, badgeBaseY, 0);
    bMesh.visible = false;
    bMesh.userData = { baseY: badgeBaseY };
    this.hudScene.add(bMesh);
    this.clipBadgeMesh = bMesh;

    this.scene.add(this.planGroup);
  }

  computeGalleryShift(time) {
    const events = this.plan?.climaxEvents || [];
    let best = 0;
    for (const ev of events) {
      if (time >= ev.time - 0.04) {
        const dt = time - ev.time;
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

    const galleryMix = this.computeGalleryShift(time);

    // Subtle Atelier Mood Shift: Warm Tungsten-Charcoal -> Deep Sapphire-Gold Gallery!
    this.scene.background.set('#0e131c').lerp(new THREE.Color('#0a1526'), galleryMix);
    this.flutedSlateMat.color.set('#313c4d').lerp(new THREE.Color('#233856'), galleryMix);

    // Keep 3D fluted acoustic wall anchored cleanly to world X=0 (so ribs & central brass spine stay physically fixed as camera pans!)
    this.wallGroup.position.set(0, camCenterY, 0);
    this.slateTex.offset.set(0, -camCenterY * 0.14);

    // Chiaroscuro Studio Spotlight & Grazing Rim Light
    this.keyLight.color.set('#ffe4be').lerp(new THREE.Color('#a6d4ff'), galleryMix);
    this.keyLight.intensity = 1.95 * (1 - galleryMix) + 1.75 * galleryMix;
    this.keyLight.position.set(camWorldX, camCenterY, 0).addScaledVector(this.lightDir, 36);
    this.keyLight.target.position.set(camWorldX, camCenterY, 0);
    this.keyLight.target.updateMatrixWorld();

    this.rimLight.color.set('#6cb4ee').lerp(new THREE.Color('#f0c26e'), galleryMix);
    this.rimLight.intensity = 1.05 + galleryMix * 0.45;
    this.bloomPass.strength = 0.18 + galleryMix * 0.08; // Strictly restrained Leica micro-bloom!

    // Hairline acoustic pulse ring expanding cleanly from Tourbillon Reactor on chorus drop
    let waveShown = false;
    for (const ev of this.plan.climaxEvents || []) {
      const dtEv = time - ev.time;
      if (dtEv >= 0 && dtEv < 1.3) {
        const p = dtEv / 1.3;
        const ease = 1 - Math.pow(1 - p, 2.4);
        this.climaxRingMesh.visible = true;
        this.climaxRingMesh.position.set(pxToWorldX(ev.x, stage), pxToWorldY(ev.y, stage), zPlay + 0.45);
        this.climaxRingMesh.scale.setScalar(1.2 + ease * 26.0);
        this.climaxRingMat.opacity = (1 - p) * 0.65;
        waveShown = true;
        break;
      }
    }
    if (!waveShown) this.climaxRingMesh.visible = false;

    const visHalfX = stage.worldWidth * 0.5 + 8.5;
    const visHalfY = stage.worldHeight * 0.5 + 7.5;
    const visMinX = camWorldX - visHalfX;
    const visMaxX = camWorldX + visHalfX;
    const visMinY = camCenterY - visHalfY;
    const visMaxY = camCenterY + visHalfY;

    const activeVfx = [];
    const recentHitsForLight = [];
    let camShakeX = 0, camShakeY = 0, camPunch = 0;

    // Update All 4 Machined Luxury Atelier Mechanisms!
    for (let i = 0; i < this.obstacleEntries.length; i++) {
      const { obs, mesh, baseX, baseY } = this.obstacleEntries[i];
      const inView = baseX >= visMinX && baseX <= visMaxX && baseY >= visMinY && baseY <= visMaxY;
      mesh.visible = inView;
      if (!inView) continue;

      const dt = time - obs.time;
      const hitBurst = dt >= 0 && dt < 0.72 ? Math.exp(-dt * 4.8) : 0;

      // 1. Chamfered Smoked Crystal Key (`crystalKey`): understated internal refraction pulse!
      if (mesh.userData.tileFaceMat) {
        const struck = dt >= -0.01;
        if (mesh.userData.isStruck !== struck) {
          mesh.userData.tileFaceMat.map = struck ? mesh.userData.tileStruckTex : mesh.userData.tileIdleTex;
          mesh.userData.tileFaceMat.needsUpdate = true;
          mesh.userData.isStruck = struck;
        }
        if (struck) {
          mesh.userData.tileFaceMat.emissiveIntensity = 0.24 + hitBurst * 0.62;
          mesh.userData.flashMat.emissiveIntensity = 0.04 + hitBurst * 0.22;
          if (mesh.userData.lipMat) mesh.userData.lipMat.emissiveIntensity = 0.14 + hitBurst * 0.55;
        } else {
          mesh.userData.tileFaceMat.emissiveIntensity = 0.0;
          mesh.userData.flashMat.emissiveIntensity = 0.0;
          if (mesh.userData.lipMat) mesh.userData.lipMat.emissiveIntensity = 0.0;
        }
      }

      // 2. B&O Brass Pipe Bar (`brassPipeBar`): crisp golden resonance along pipes!
      if (mesh.userData.pipes) {
        mesh.userData.flashMat.emissiveIntensity = hitBurst * 0.24;
        if (mesh.userData.lipMat) mesh.userData.lipMat.emissiveIntensity = (dt >= 0 ? 0.24 : 0.06) + hitBurst * 0.68;
        mesh.userData.pipes.forEach((p, idx) => {
          const vib = dt >= 0 && dt < 0.6 ? Math.sin(dt * 52 + idx * 1.2) * Math.exp(-dt * 7.5) * 0.032 : 0;
          p.mesh.position.y = p.baseY + vib;
        });
      }

      // 3. Swiss Watch Escapement Wheel (`escapementWheel`): mechanical 45° horological tick on strike!
      if (mesh.userData.rotor) {
        const tickProg = dt >= 0 ? Math.min(1, dt / 0.22) : 0;
        const tickEase = 1 - Math.pow(1 - tickProg, 3);
        const tickOvershoot = dt >= 0 && dt < 0.5 ? Math.sin(dt * 34) * Math.exp(-dt * 11) * 0.12 : 0;
        mesh.userData.rotor.rotation.z = -(tickEase * (Math.PI / 4) + tickOvershoot);
        mesh.userData.flashMat.emissiveIntensity = (dt >= 0 ? 0.14 : 0.0) + hitBurst * 0.42;
        mesh.userData.gearMat.emissiveIntensity = hitBurst * 0.35;
      }

      // 4. Double-Gimbal Swiss Tourbillon Reactor (`tourbillonCore`)
      if (mesh.userData.isTourbillon) {
        const spinBoost = dt >= 0 && dt < 3.0 ? 3.5 * Math.exp(-dt * 1.1) : 0;
        mesh.userData.outerGimbal.rotation.y = time * (0.9 + spinBoost);
        mesh.userData.outerGimbal.rotation.x = Math.sin(time * 0.7) * 0.35;
        mesh.userData.innerGimbal.rotation.x = -time * (1.4 + spinBoost * 1.4);
        mesh.userData.coreMesh.rotation.y = -time * 1.8;
        mesh.userData.flashMat.emissiveIntensity = 0.36 + hitBurst * 1.15;
      }

      if (dt >= 0 && dt < 1.05) {
        recentHitsForLight.push({
          dt,
          x: baseX,
          y: baseY,
          color: mesh.userData.glowColor || '#54b8ff',
          strength: obs.isClimaxTrigger ? 1.45 : (obs.isStrong ? 1.1 : 0.85),
        });
      }

      // Mechanical Recoil + Subtle Key Depression
      if (dt >= 0 && dt < 0.58) {
        const decay = Math.exp(-dt * 10.0);
        const amp = (obs.isStrong ? 0.19 : 0.12) * (0.78 + obs.strength * 0.32);
        const recoil = Math.sin(dt * 34) * decay * amp;
        const wobble = Math.sin(dt * 26) * decay * (obs.isStrong ? 0.13 : 0.08);
        mesh.position.set(baseX - obs.nx * recoil, baseY + obs.ny * recoil, zPlay);
        mesh.rotation.z = -(obs.angle + wobble);
        mesh.rotation.x = mesh.userData.tileFaceMat ? Math.sin(dt * 22) * decay * 0.24 : 0;

        if (dt < 0.15) {
          const imp = Math.sin(dt * 48) * Math.exp(-dt * 24) * (obs.isClimaxTrigger ? 0.042 : obs.isStrong ? 0.016 : 0.006);
          camShakeX -= obs.nx * imp;
          camShakeY += obs.ny * imp;
        }
        if ((obs.isStrong || obs.isClimaxTrigger) && dt < 0.42) {
          const p = (obs.isClimaxTrigger ? 0.032 : 0.011) * Math.exp(-dt / 0.15);
          if (p > camPunch) camPunch = p;
        }
        if (dt < 0.56 && activeVfx.length < 8) {
          activeVfx.push({
            id: obs.id,
            hitX: obs.hitX,
            hitY: obs.hitY,
            dt,
            color: mesh.userData.glowColor || '#70c8ff',
            isGold: obs.isClimaxTrigger || mesh.userData.glowColor === '#ebb452',
          });
        }
      } else {
        mesh.position.set(baseX, baseY, zPlay);
        mesh.rotation.set(0, 0, -obs.angle);
      }
    }

    // Companion 18K Satin-Gold Sphere & Suspended Brass Tuning-Bell Rings!
    const comp = this.plan.evaluateCompanion ? this.plan.evaluateCompanion(time) : null;
    for (const entry of this.companionNodeEntries) {
      const activeWin = time >= entry.t0 - 1.2 && time <= entry.t1 + 1.5;
      const inView = activeWin && entry.baseX >= visMinX && entry.baseX <= visMaxX && entry.baseY >= visMinY && entry.baseY <= visMaxY;
      entry.mesh.visible = inView;
      if (!inView) continue;

      const dt = time - entry.node.time;
      entry.mesh.userData.ringMesh.rotation.y = time * 1.4 + entry.baseX;
      entry.mesh.userData.coreMesh.rotation.y = -time * 2.2;
      if (dt >= 0 && dt < 0.6) {
        const sc = 1 + Math.sin(dt * 32) * Math.exp(-dt * 8) * 0.24;
        entry.mesh.scale.setScalar(sc);
        entry.mesh.userData.flashMat.emissiveIntensity = 0.16 + Math.exp(-dt * 5.0) * 0.72;
        recentHitsForLight.push({ dt, x: entry.baseX, y: entry.baseY, color: '#f2bc5a', strength: 1.05 });
        if (activeVfx.length < 8) {
          activeVfx.push({
            id: 900 + Math.round(entry.node.time * 10),
            hitX: entry.node.hitX,
            hitY: entry.node.hitY,
            dt,
            color: '#f2c872',
            isGold: true,
          });
        }
      } else {
        entry.mesh.scale.setScalar(1.0);
        entry.mesh.userData.flashMat.emissiveIntensity = 0.12;
      }
    }

    if (comp) {
      this.compGroup.visible = true;
      this.compGroup.position.set(pxToWorldX(comp.x, stage), pxToWorldY(comp.y, stage), zPlay + 0.08);
      this.compMesh.rotation.set(time * 5, time * 7, -time * 4);
      for (let k = 0; k < this.compTrailMeshes.length; k++) {
        const past = this.plan.evaluateCompanion(Math.max(0, time - (k + 1) * 0.014));
        this.compTrailMeshes[k].visible = Boolean(past);
        if (past) {
          this.compTrailMeshes[k].position.set(pxToWorldX(past.x, stage), pxToWorldY(past.y, stage), zPlay + 0.02);
        }
      }
    } else {
      this.compGroup.visible = false;
      this.compTrailMeshes.forEach((m) => { m.visible = false; });
    }

    // Bind 4 Calibrated Dynamic Impact PointLights to paint localized colored reflections across the 3D fluted slate wall!
    recentHitsForLight.sort((a, b) => a.dt - b.dt);
    for (let i = 0; i < this.impactLights.length; i++) {
      const pl = this.impactLights[i];
      if (i < recentHitsForLight.length) {
        const h = recentHitsForLight[i];
        const fade = Math.exp(-h.dt * 3.4);
        pl.visible = true;
        pl.position.set(h.x, h.y + 0.12, zPlay + 0.65);
        pl.color.set(h.color);
        pl.intensity = 3.4 * h.strength * fade;
      } else {
        pl.visible = false;
        pl.intensity = 0;
      }
    }

    // Apply Intimate Low-Pitch Side-Grazing Macro Studio Camera (`atelier-macro-36`)
    camShakeX = Math.max(-0.045, Math.min(0.045, camShakeX));
    camShakeY = Math.max(-0.045, Math.min(0.045, camShakeY));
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

    // Main Jewel Mirror-Sapphire Glass Marble + Whisper-Fine Trail
    const ballWX = pxToWorldX(ball.x, stage);
    const ballWY = pxToWorldY(ball.y, stage);
    this.marbleGroup.position.set(ballWX, ballWY, zPlay);
    this.marbleMesh.rotation.set(ball.roll * 0.48, ball.roll * 0.82, -ball.roll * 0.55);

    for (let i = 0; i < this.trailMeshes.length; i++) {
      const past = this.plan.evaluateBall(Math.max(0, time - (i + 1) * 0.013));
      this.trailMeshes[i].position.set(pxToWorldX(past.x, stage), pxToWorldY(past.y, stage), zPlay - 0.05);
    }

    // Razor-Thin Hairline Acoustic Rings + Microscopic Watch-Jewel Sparks!
    for (let s = 0; s < this.vfxSlots.length; s++) {
      const slot = this.vfxSlots[s];
      if (s < activeVfx.length) {
        const v = activeVfx[s];
        const p = v.dt / 0.56;
        const hx = pxToWorldX(v.hitX, stage);
        const hy = pxToWorldY(v.hitY, stage);

        slot.ring.visible = true;
        slot.ring.position.set(hx, hy, zPlay + 0.14);
        slot.ring.scale.setScalar(0.50 + Math.pow(p, 0.62) * 3.1);
        slot.ringMat.color.set(v.color);
        slot.ringMat.opacity = (1 - p) * (1 - p) * 0.68;

        for (let k = 0; k < slot.sparks.length; k++) {
          const sp = slot.sparks[k];
          const ang = (k / slot.sparks.length) * Math.PI * 2 + (v.id % 13) * 0.31;
          const spd = 1.8 + (k % 3) * 0.9;
          sp.mesh.visible = true;
          sp.mesh.position.set(
            hx + Math.cos(ang) * spd * v.dt,
            hy + Math.sin(ang) * spd * v.dt - 2.8 * v.dt * v.dt,
            zPlay + 0.22
          );
          sp.mesh.scale.setScalar(Math.max(0.15, (1 - p) * 1.0));
          sp.mat.color.set(v.isGold ? '#f5d27e' : '#a8e8ff');
          sp.mat.opacity = Math.max(0, (1 - p) * 0.82);
        }
      } else {
        slot.ring.visible = false;
        slot.sparks.forEach((sp) => { sp.mesh.visible = false; });
      }
    }

    // Subtle Atelier Dust Glints
    for (const m of this.motePool) {
      const mx = camWorldX + (m.seedX - 0.5) * (stage.worldWidth + 4) + Math.sin(time * m.speed + m.phase) * 0.65;
      const my = camCenterY + ((m.seedY + time * 0.032 * m.speed) % 1 - 0.5) * (stage.worldHeight + 4);
      m.mesh.position.set(mx, my, zPlay + 0.55 + (m.phase % 1.2));
      m.mat.opacity = (0.14 + 0.18 * Math.sin(time * 2.0 + m.phase)) * (0.85 + galleryMix * 0.35);
    }

    // Crisp Non-Bloomed Orthographic HUD Karaoke Subtitle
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

    // Sleek Titanium & Brass Opening Clip Badge
    if (this.clipBadgeMesh && Number.isFinite(clipStart) && Number.isFinite(clipDur) && clipDur > 0 && clipDur < this.plan.duration - 2) {
      const relT = time - clipStart;
      if (relT >= 0 && relT < 3.0) {
        const fadeIn = Math.min(1, relT / 0.35);
        const fadeOut = relT > 2.25 ? Math.max(0, 1 - (relT - 2.25) / 0.75) : 1;
        const alpha = fadeIn * fadeOut;
        const easeSlide = 1 - Math.pow(1 - fadeIn, 3);
        this.clipBadgeMesh.visible = alpha > 0.01;
        this.clipBadgeMesh.material.opacity = alpha * 0.94;
        this.clipBadgeMesh.position.y = this.clipBadgeMesh.userData.baseY + (1 - easeSlide) * 28;
      } else {
        this.clipBadgeMesh.visible = false;
      }
    } else if (this.clipBadgeMesh) {
      this.clipBadgeMesh.visible = false;
    }

    // Pass 1: Luxury PBR Atelier + Restrained Optical Micro-Bloom + ACES OutputPass
    this.composer.render();

    // Pass 2: Crisp Non-Bloomed Orthographic HUD Typography
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.hudScene, this.hudCamera);
    this.renderer.autoClear = true;

    return ball;
  }

  dispose() {
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
