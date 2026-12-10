/**
 * V7.0 Edition 3 — True XYZ 3D Floating Song Sky-Garden & FPV Drone Chase Renderer (`coaster3dRenderer.js`).
 *
 * Signature Creative Breakthroughs:
 * 1. Breaks 100% off the Z=0 plane into true 3D XYZ spatial depth (-Z canyon spiral, banking S-curves,
 *    undulating waterfall elevation drops, soaring stone pillars over a 3D cloud sea!).
 * 2. Smooth 3D FPV Drone-Chase Camera following behind & above the porcelain marble with subtle
 *    banking roll, framing 7..10 upcoming floating islands, curved sky-bridges, and arches ahead!
 * 3. Monumental Vermilion Song Archway Fly-Through (`朱红飞檐牌楼`) at each chorus climax:
 *    - Pre-archway: Warm Golden-Peach Song Sunset Sky Dome + misty sunlit cloud sea.
 *    - Fly-through transformation: Smoothly morphs sky shader, fog, lighting, and clouds into
 *      Mystical Midnight-Celadon Jiangnan Sky-Rain filled with rising warm golden Sky Lanterns (`孔明灯`)
 *      AND launches a Dual-Marble Golden Spirit Companion weaving along canyon-flank golden rings!
 * 4. Official Three.js `EffectComposer` + `UnrealBloomPass` + `OutputPass` paired with a crisp
 *    isolated orthographic HUD pass so SOFA karaoke typography stays 100% razor-sharp!
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { MARBLE_R3D } from '../physics/coaster3dSolver.js';
import { STAGE_PROFILES, resolveStageProfile } from '../config/stageProfile.js';
import { createMarbleTexture, createRadialGlowTexture, createStudioRoomEnvironment } from './textures3d.js';
import { CALLIGRAPHY_FONT_STACK } from '../config/fontStacks.js';
import { hasCjkOrKanaOrHangul, formatDisplayTitle, fitCanvasFontSize } from '../audio/lyricTokenizer.js';
import { drawHudKaraokeRibbon } from './overlays3d.js';

const CALLIGRAPHY_FONT = CALLIGRAPHY_FONT_STACK;

/** Playable 3D Platform Top Calligraphy Texture (Warm Ivory Bisque -> Gleaming Cobalt Porcelain!). */
function createPlatformCharTexture(ch, glazed = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = glazed ? '#f2f8ff' : '#ede4d3';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle Song porcelain glaze sheen
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 140);
  g.addColorStop(0, glazed ? 'rgba(130, 212, 255, 0.28)' : 'rgba(255, 250, 240, 0.25)');
  g.addColorStop(1, glazed ? 'rgba(24, 82, 168, 0.14)' : 'rgba(165, 145, 118, 0.14)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Outer & inner decorative porcelain border
  ctx.strokeStyle = glazed ? '#1d5eb8' : '#b2a188';
  ctx.lineWidth = glazed ? 10 : 6;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.strokeStyle = glazed ? '#60b8ff' : '#cbbca4';
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, 204, 204);

  // Calligraphy glyph
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitCanvasFontSize(ctx, ch, '700', CALLIGRAPHY_FONT, 128, 194, 30);
  if (glazed) {
    ctx.shadowColor = 'rgba(56, 168, 255, 0.65)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#124698';
    ctx.fillText(ch, 128, 134, 200);
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = '#7c6e5b';
    ctx.fillText(ch, 128, 134, 200);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Gilded Vermilion Archway Plaque Texture (dynamic song/theme title, auto-fitted). */
function createArchPlaqueTexture(text = 'FINALE') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');

  // Deep imperial indigo-lacquer board with gilded trim
  ctx.fillStyle = '#162542';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f2c866';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.strokeStyle = '#d94b3b';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 468, 116);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitCanvasFontSize(ctx, text, '700', CALLIGRAPHY_FONT, 72, 430, 28);
  ctx.shadowColor = 'rgba(255, 204, 88, 0.55)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffdf88';
  ctx.fillText(text, 256, 84, 436);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp Adaptive Opening Badge Texture for Edition 3. */
function createCoasterBadgeTexture({ title = 'Marble Music Studio', subtitle = null }) {
  const c = document.createElement('canvas');
  c.width = 760;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 760, 128);

  const isWide = hasCjkOrKanaOrHangul(title);
  const resolvedSub = subtitle || (isWide ? '3D 纵深过山车版' : '3D Sky Coaster');
  const label = `${formatDisplayTitle(title)} · ${resolvedSub}`;
  const badgeFs = fitCanvasFontSize(ctx, label, '700', CALLIGRAPHY_FONT, 38, 600, 20);
  const tw = ctx.measureText(label).width;
  const pillW = Math.min(720, Math.max(460, tw + 118));
  const pillH = 84;
  const cx = 380;
  const cy = 64;

  ctx.save();
  ctx.shadowColor = 'rgba(18, 32, 54, 0.25)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = 'rgba(252, 248, 240, 0.90)';
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 42);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(196, 68, 52, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 42);
  ctx.stroke();

  // Miniature vermilion seal square on left
  const sx = cx - pillW * 0.5 + 32;
  ctx.fillStyle = '#c83a2d';
  ctx.beginPath();
  ctx.roundRect(sx, cy - 16, 32, 32, 6);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 20px ${CALLIGRAPHY_FONT}`;
  ctx.fillStyle = '#fff5e8';
  const rawFirst = Array.from(String(title || '').trim())[0] || '';
  const sealGlyph = isWide ? '游' : (/[a-z]/i.test(rawFirst) ? rawFirst.toUpperCase() : '♪');
  ctx.fillText(sealGlyph, sx + 16, cy + 1);

  ctx.textAlign = 'left';
  ctx.font = `700 ${badgeFs}px ${CALLIGRAPHY_FONT}`;
  ctx.fillStyle = '#1e2c44';
  ctx.fillText(label, sx + 46, cy + 1, 604);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Dynamic Procedural Sky-Dome GLSL Shader morphing seamlessly between Golden Song Twilight & Midnight Celadon Rain! */
function createSkyDomeMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#4a7ea8') },
      uMid: { value: new THREE.Color('#a6c5d8') },
      uHorizon: { value: new THREE.Color('#f4d8b5') },
      uSunColor: { value: new THREE.Color('#fff0c8') },
      uSunDir: { value: new THREE.Vector3(0.08, 0.16, -0.98).normalize() },
      uNightMix: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uNightMix;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 1.65 + 0.36, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
        sky = mix(sky, uZenith, smoothstep(0.30, 0.78, h));

        // Poetic glowing sun / moon-mist disc ahead on the horizon (film-calibrated, zero whiteout!)
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sunAmt, 16.0) * (0.28 - uNightMix * 0.10);
        float core = pow(sunAmt, 180.0) * (0.55 - uNightMix * 0.20);
        sky += uSunColor * (halo + core);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

export class Coaster3dRenderer {
  constructor(canvas, initialStage = STAGE_PROFILES['9:16']) {
    this.canvas = canvas;
    this.stage = resolveStageProfile(initialStage);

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
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#d8d6ce');
    this.scene.fog = new THREE.FogExp2('#e8d5bd', 0.0155);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(createStudioRoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(50, this.stage.width / this.stage.height, 0.35, 220);
    this.scene.add(this.camera);

    // Official Three.js Post-Processing Pipeline: Subtle Cinema Bloom + ACES OutputPass!
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(1);
    this.composer.setSize(this.stage.width, this.stage.height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.stage.width, this.stage.height),
      0.26, // refined cinema glow ONLY on lanterns, golden rings & sparks (zero sunset washout!)
      0.38,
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

    // Sky Dome attached smoothly around camera!
    this.skyMat = createSkyDomeMaterial();
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(145, 28, 18), this.skyMat);
    this.scene.add(this.skyDome);

    // Atmospheric Sunlight -> Celadon Moonlight Rig
    this.hemiLight = new THREE.HemisphereLight(0xfff3de, 0x5c728a, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe4bd, 1.85);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 70;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.radius = 4.0;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7cc8ff, 0.55);
    this.scene.add(this.rimLight);

    // Shared 3D Song Sky-Garden Materials & Geometries
    this.brassMat = new THREE.MeshStandardMaterial({ color: 0xdfb868, metalness: 0.84, roughness: 0.22 });
    this.jadeStoneMat = new THREE.MeshStandardMaterial({ color: 0xb8c5c8, roughness: 0.62, metalness: 0.08 });
    this.darkSlateRoofMat = new THREE.MeshStandardMaterial({ color: 0x223850, roughness: 0.36, metalness: 0.22 });
    this.vermilionMat = new THREE.MeshPhysicalMaterial({
      color: 0xc23228, roughness: 0.24, metalness: 0.08, clearcoat: 0.78,
      emissive: new THREE.Color('#6a140e'), emissiveIntensity: 0.14,
    });
    this.rosewoodMat = new THREE.MeshStandardMaterial({ color: 0x4f2e20, roughness: 0.36, metalness: 0.08 });
    this.trackRailMat = new THREE.MeshStandardMaterial({
      color: 0xe2bc6a, metalness: 0.82, roughness: 0.20,
      emissive: new THREE.Color('#7a5514'), emissiveIntensity: 0.18,
    });
    this.lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a0, emissive: new THREE.Color('#ff9d36'), emissiveIntensity: 1.45, roughness: 0.35,
    });
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f7eee2'), roughness: 0.94, metalness: 0.0,
      transparent: true, opacity: 0.86,
    });

    this.pillarGeo = new THREE.CylinderGeometry(0.24, 0.34, 28, 10);
    this.collarGeo = new THREE.CylinderGeometry(0.42, 0.36, 0.26, 12);
    this.tileBaseGeo = new THREE.BoxGeometry(1.72, 0.42, 1.72);
    this.tileTopPlaneGeo = new THREE.PlaneGeometry(1.56, 1.56);
    this.lotusDiscGeo = new THREE.CylinderGeometry(0.92, 0.74, 0.34, 16);
    this.lotusRimGeo = new THREE.TorusGeometry(0.90, 0.055, 8, 28);
    this.harpDeckGeo = new THREE.BoxGeometry(1.92, 0.38, 1.54);
    this.harpStrGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.68, 6);
    this.daisGeo = new THREE.CylinderGeometry(1.24, 1.06, 0.44, 8);
    this.rippleGeo = new THREE.RingGeometry(0.32, 0.44, 32);
    this.sparkGeo = new THREE.SphereGeometry(0.068, 8, 8);
    this.compRingGeo = new THREE.TorusGeometry(0.68, 0.052, 10, 28);

    this.charTexCache = new Map();
    this.radialGlowTex = createRadialGlowTexture();

    // Primary Song Porcelain Marble + Real-Time Local PointLight!
    this.marbleGroup = new THREE.Group();
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      emissive: new THREE.Color('#2c8cff'),
      emissiveIntensity: 0.32,
      envMapIntensity: 2.2,
    });
    this.marbleMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_R3D, 32, 24), this.marbleMat);
    this.marbleMesh.castShadow = true;
    this.marbleGroup.add(this.marbleMesh);

    this.ballLight = new THREE.PointLight(0x76d6ff, 2.2, 11.0, 1.5);
    this.ballLight.position.set(0, 0.45, 0.2);
    this.marbleGroup.add(this.ballLight);
    this.scene.add(this.marbleGroup);

    // Golden-Jade Companion Spirit Marble (spawns after flying through the 146.25s Vermilion Archway!)
    this.compGroup = new THREE.Group();
    this.compMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe48c,
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 1.0,
      emissive: new THREE.Color('#ffb834'),
      emissiveIntensity: 1.25,
    });
    this.compMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_R3D * 0.85, 24, 18), this.compMat);
    this.compGroup.add(this.compMesh);
    this.compLight = new THREE.PointLight(0xffbe42, 3.8, 10.0, 1.6);
    this.compGroup.add(this.compLight);
    this.compGroup.visible = false;
    this.scene.add(this.compGroup);

    // Smooth 3D Comet Trails (Main Cyan-Porcelain + Companion Liquid Gold)
    this.trailMeshes = [];
    const trailGeo = new THREE.SphereGeometry(MARBLE_R3D * 0.68, 12, 10);
    for (let i = 0; i < 16; i++) {
      const frac = 1 - i / 16;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 5 ? 0x90e8ff : 0x3892ff,
        transparent: true,
        opacity: frac * frac * 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.28 + frac * 0.72);
      this.scene.add(m);
      this.trailMeshes.push(m);
    }
    this.compTrailMeshes = [];
    for (let i = 0; i < 12; i++) {
      const frac = 1 - i / 12;
      const mat = new THREE.MeshBasicMaterial({
        color: i < 4 ? 0xffeaa2 : 0xffaa2b,
        transparent: true,
        opacity: frac * frac * 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.scale.setScalar(0.26 + frac * 0.62);
      m.visible = false;
      this.scene.add(m);
      this.compTrailMeshes.push(m);
    }

    // 3D Cloud Sea Cluster Pool (70 billowing multi-puff clouds floating beneath the canyon!)
    this.cloudPool = [];
    const puffGeo = new THREE.DodecahedronGeometry(1.0, 1);
    for (let i = 0; i < 64; i++) {
      const grp = new THREE.Group();
      const pCount = 3 + (i % 2);
      for (let p = 0; p < pCount; p++) {
        const mesh = new THREE.Mesh(puffGeo, this.cloudMat);
        mesh.scale.set(2.4 + (p % 2) * 1.4, 0.72 + (p % 2) * 0.26, 2.0 + (p % 3) * 0.9);
        mesh.position.set((p - 1.2) * 2.1, (p % 2) * 0.35, ((p * 7) % 3 - 1) * 1.1);
        grp.add(mesh);
      }
      this.scene.add(grp);
      this.cloudPool.push({
        group: grp,
        seedX: (((i * 37) % 100) / 100 - 0.5) * 46,
        seedY: -5.5 - ((i * 29) % 11),
        seedZ: ((i * 61) % 100) / 100,
        driftSpeed: 0.4 + (i % 4) * 0.22,
      });
    }

    // 52 Rising Glowing 3D Kongming Sky Lanterns (`孔明灯`) floating along both canyon flanks!
    this.skyLanterns = [];
    const lanternBodyGeo = new THREE.CylinderGeometry(0.24, 0.16, 0.48, 8);
    for (let i = 0; i < 52; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffdf94,
        emissive: new THREE.Color('#ff9d34'),
        emissiveIntensity: 0.85,
        roughness: 0.35,
        transparent: true,
        opacity: 0.92,
      });
      const lm = new THREE.Mesh(lanternBodyGeo, mat);
      this.scene.add(lm);
      const side = i % 2 === 0 ? 1 : -1;
      this.skyLanterns.push({
        mesh: lm,
        mat,
        side,
        distX: 4.5 + ((i * 19) % 14),
        baseY: -4.0 + ((i * 13) % 15),
        zSlot: (i / 52),
        riseSpeed: 0.55 + (i % 5) * 0.18,
        phase: i * 1.37,
      });
    }

    // 68 Slanted Silver 3D Rain Streaks (fade in smoothly after flying through the climax Archway!)
    this.rainPool = [];
    const rainGeo = new THREE.BoxGeometry(0.025, 0.85, 0.025);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xc2e6ff, transparent: true, opacity: 0, depthWrite: false,
    });
    for (let i = 0; i < 68; i++) {
      const rm = new THREE.Mesh(rainGeo, this.rainMat);
      rm.rotation.z = -0.14;
      rm.visible = false;
      this.scene.add(rm);
      this.rainPool.push({
        mesh: rm,
        sx: (((i * 47) % 100) / 100 - 0.5) * 18,
        sy: ((i * 71) % 100) / 100,
        sz: -2.0 - ((i * 23) % 28),
        spd: 14 + (i % 5) * 2.5,
      });
    }

    // Horizontal 3D Water-Ripple Shockwaves & Impact Sparks on Platforms
    this.vfxSlots = [];
    for (let s = 0; s < 8; s++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x70e8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(this.rippleGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.scene.add(ring);

      const sparks = [];
      for (let p = 0; p < 8; p++) {
        const sm = new THREE.MeshBasicMaterial({
          color: 0x9cf6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const sp = new THREE.Mesh(this.sparkGeo, sm);
        sp.visible = false;
        this.scene.add(sp);
        sparks.push({ mesh: sp, mat: sm });
      }
      this.vfxSlots.push({ ring, ringMat, sparks });
    }

    this.plan = null;
    this.planGroup = null;
    this.platformEntries = [];
    this.archEntries = [];
    this.compRingEntries = [];
    this.hudSubtitle = null;
    this.clipBadgeMesh = null;
  }

  getPlatformCharTextures(ch) {
    const key = ch || '♪';
    if (!this.charTexCache.has(key)) {
      this.charTexCache.set(key, {
        raw: createPlatformCharTexture(key, false),
        glazed: createPlatformCharTexture(key, true),
      });
    }
    return this.charTexCache.get(key);
  }

  buildPlatformMesh(obs) {
    const group = new THREE.Group();

    // Slender ancient Song jade-stone cloud pillar plunging 28m down into the misty cloud sea!
    const pillar = new THREE.Mesh(this.pillarGeo, this.jadeStoneMat);
    pillar.position.set(0, -14.25, 0);
    group.add(pillar);

    const collar = new THREE.Mesh(this.collarGeo, this.brassMat);
    collar.position.set(0, -0.34, 0);
    group.add(collar);

    const kind = obs.mechKind || 'lotusPad';

    // 1. Monumental Gilded Cinnabar Launch Dais (`archTrigger`)
    if (kind === 'archTrigger') {
      const daisMat = new THREE.MeshPhysicalMaterial({
        color: 0xc8372d, roughness: 0.22, metalness: 0.14, clearcoat: 0.9,
        emissive: new THREE.Color('#ff6a3a'), emissiveIntensity: 0.28,
      });
      const dais = new THREE.Mesh(this.daisGeo, daisMat);
      dais.position.set(0, -0.22, 0);
      dais.castShadow = true;
      dais.receiveShadow = true;
      group.add(dais);

      const rimMat = new THREE.MeshStandardMaterial({
        color: 0xffe08a, emissive: new THREE.Color('#ffbe3d'), emissiveIntensity: 0.72, metalness: 0.7, roughness: 0.2,
      });
      const rim = new THREE.Mesh(this.lotusRimGeo, rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.scale.setScalar(1.32);
      rim.position.set(0, -0.02, 0);
      group.add(rim);

      group.userData = { flashMat: daisMat, rimMat, isArchTrigger: true, extraMats: [rimMat] };
      return group;
    }

    // 2. Playable 3D Porcelain Calligraphy Sky-Island (`charPlatform`)
    if (kind === 'charPlatform' && obs.char) {
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e8decb'),
        roughness: 0.44,
        metalness: 0.05,
        clearcoat: 0.35,
        emissive: new THREE.Color('#1f78e8'),
        emissiveIntensity: 0.0,
      });
      const base = new THREE.Mesh(this.tileBaseGeo, bodyMat);
      base.position.set(0, -0.21, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const texSet = this.getPlatformCharTextures(obs.char);
      const topMat = new THREE.MeshStandardMaterial({
        map: texSet.raw,
        roughness: 0.36,
        metalness: 0.04,
        emissive: new THREE.Color('#46b8ff'),
        emissiveIntensity: 0.0,
      });
      const topPlane = new THREE.Mesh(this.tileTopPlaneGeo, topMat);
      topPlane.rotation.x = -Math.PI / 2;
      topPlane.position.set(0, 0.005, 0);
      topPlane.receiveShadow = true;
      group.add(topPlane);

      // Subtle gilded bottom molding frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.07, 1.80), this.brassMat);
      frame.position.set(0, -0.40, 0);
      frame.userData = { disposeGeo: true };
      group.add(frame);

      group.userData = {
        flashMat: bodyMat,
        tileTopMat: topMat,
        tileRawTex: texSet.raw,
        tileGlazedTex: texSet.glazed,
        isGlazed: false,
        extraMats: [topMat],
      };
      return group;
    }

    // 3. Floating Rosewood 5-String Guzheng Sky-Deck (`guzhengDeck`)
    if (kind === 'guzhengDeck') {
      const deckMat = new THREE.MeshStandardMaterial({
        color: 0x563222, roughness: 0.34, metalness: 0.10,
        emissive: new THREE.Color('#e0a63a'), emissiveIntensity: 0.04,
      });
      const deck = new THREE.Mesh(this.harpDeckGeo, deckMat);
      deck.position.set(0, -0.19, 0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);

      for (const ex of [-0.94, 0.94]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 1.58), this.brassMat);
        cap.position.set(ex, -0.19, 0);
        cap.userData = { disposeGeo: true };
        group.add(cap);
      }

      const strMat = new THREE.MeshStandardMaterial({
        color: 0xffe494, metalness: 0.72, roughness: 0.18,
        emissive: new THREE.Color('#ffbe3d'), emissiveIntensity: 0.48,
      });
      const strings = [];
      for (let s = 0; s < 5; s++) {
        const st = new THREE.Mesh(this.harpStrGeo, strMat);
        st.rotation.z = Math.PI / 2;
        const sz = -0.52 + s * 0.26;
        st.position.set(0, 0.04, sz);
        group.add(st);
        strings.push({ mesh: st, baseY: 0.04 });
      }
      group.userData = { flashMat: deckMat, harpStrings: strings, harpStringMat: strMat, extraMats: [strMat] };
      return group;
    }

    // 4. Floating Celadon Jade Lotus Terrace (`lotusPad`)
    const padMat = new THREE.MeshPhysicalMaterial({
      color: 0x7cb8b0, roughness: 0.28, metalness: 0.08, clearcoat: 0.65,
      emissive: new THREE.Color('#3ad8e8'), emissiveIntensity: 0.06,
    });
    const disc = new THREE.Mesh(this.lotusDiscGeo, padMat);
    disc.position.set(0, -0.17, 0);
    disc.castShadow = true;
    disc.receiveShadow = true;
    group.add(disc);

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x9ceeff, emissive: new THREE.Color('#46d6ff'), emissiveIntensity: 0.32, roughness: 0.22,
    });
    const rim = new THREE.Mesh(this.lotusRimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, -0.01, 0);
    group.add(rim);

    group.userData = { flashMat: padMat, rimMat, extraMats: [rimMat] };
    return group;
  }

  buildBridge3dMesh(bridge) {
    const group = new THREE.Group();
    const { p0, p1, p2, p3 } = bridge;
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(p0.x, p0.y, p0.z),
      new THREE.Vector3(p1.x, p1.y, p1.z),
      new THREE.Vector3(p2.x, p2.y, p2.z),
      new THREE.Vector3(p3.x, p3.y, p3.z)
    );
    const pts = curve.getPoints(42);
    const up = new THREE.Vector3(0, 1, 0);

    // Compute twin parallel banked 3D rails!
    const leftPts = [];
    const rightPts = [];
    for (let i = 0; i < pts.length; i++) {
      const tan = curve.getTangent(i / (pts.length - 1)).normalize();
      const side = new THREE.Vector3().crossVectors(tan, up).normalize();
      leftPts.push(pts[i].clone().addScaledVector(side, -0.34));
      rightPts.push(pts[i].clone().addScaledVector(side, 0.34));
    }

    for (const rPts of [leftPts, rightPts]) {
      const rGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 40, 0.068, 8, false);
      const rMesh = new THREE.Mesh(rGeo, this.trackRailMat);
      rMesh.castShadow = true;
      rMesh.userData = { disposeGeo: true };
      group.add(rMesh);
    }

    // Wooden cross-ties + slender sky-pillars anchoring the curved bridge into the clouds below!
    const tieGeo = new THREE.BoxGeometry(0.92, 0.08, 0.22);
    const tieCount = 12;
    for (let k = 1; k < tieCount; k++) {
      const u = k / tieCount;
      const p = curve.getPoint(u);
      const tan = curve.getTangent(u).normalize();
      const tie = new THREE.Mesh(tieGeo, this.rosewoodMat);
      tie.position.set(p.x, p.y - 0.08, p.z);
      tie.rotation.y = Math.atan2(tan.x, tan.z);
      tie.userData = { disposeGeo: k === 1 };
      group.add(tie);

      if (k === 3 || k === 6 || k === 9) {
        const pil = new THREE.Mesh(this.pillarGeo, this.jadeStoneMat);
        pil.scale.set(0.65, 1.0, 0.65);
        pil.position.set(p.x, p.y - 14.15, p.z);
        group.add(pil);
      }
    }
    return group;
  }

  /** Build Monumental Vermilion & Gold Song Dynasty Archway (朱红飞檐牌楼) flown straight through! */
  buildSongArchwayMesh(arch) {
    const group = new THREE.Group();
    const halfSpan = 3.45; // 6.9m clear grand opening so marble & drone soar straight through!
    const pillarH = 7.4;

    // Twin soaring vermilion lacquered columns + carved stone bases plunging into the cloud sea
    const colGeo = new THREE.CylinderGeometry(0.28, 0.34, pillarH, 14);
    const subColGeo = new THREE.CylinderGeometry(0.32, 0.42, 24, 10);
    for (const sx of [-halfSpan, halfSpan]) {
      const col = new THREE.Mesh(colGeo, this.vermilionMat);
      col.position.set(sx, pillarH * 0.5 - 0.6, 0);
      col.castShadow = true;
      col.userData = { disposeGeo: sx < 0 };
      group.add(col);

      const sub = new THREE.Mesh(subColGeo, this.jadeStoneMat);
      sub.position.set(sx, -12.6, 0);
      sub.userData = { disposeGeo: sx < 0 };
      group.add(sub);

      const baseRing = new THREE.Mesh(this.collarGeo, this.brassMat);
      baseRing.scale.setScalar(1.35);
      baseRing.position.set(sx, -0.45, 0);
      group.add(baseRing);

      // Glowing Palace Lantern hanging gracefully beneath each archway eave!
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.05, 6), this.brassMat);
      cord.position.set(sx * 0.78, 5.1, 0);
      cord.userData = { disposeGeo: true };
      group.add(cord);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), this.lanternGlowMat);
      lantern.scale.set(0.85, 1.28, 0.85);
      lantern.position.set(sx * 0.78, 4.45, 0);
      lantern.userData = { disposeGeo: true };
      group.add(lantern);
    }

    // Twin horizontal vermilion & brass lintel beams high above flight clearance (`y = 5.4..6.5m`)
    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 1.4, 0.42, 0.56), this.vermilionMat);
    lowerBeam.position.set(0, 5.65, 0);
    lowerBeam.userData = { disposeGeo: true };
    group.add(lowerBeam);

    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 2.2, 0.36, 0.68), this.brassMat);
    upperBeam.position.set(0, 6.45, 0);
    upperBeam.userData = { disposeGeo: true };
    group.add(upperBeam);

    // Tiered Glazed Song Upturned Roof (`飞檐`) + Gilded Roof Ridge
    const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 3.2, 0.46, 1.85), this.darkSlateRoofMat);
    mainRoof.position.set(0, 6.95, 0);
    mainRoof.userData = { disposeGeo: true };
    group.add(mainRoof);

    const crownRoof = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 1.45, 0.55, 1.35), this.darkSlateRoofMat);
    crownRoof.position.set(0, 7.52, 0);
    crownRoof.userData = { disposeGeo: true };
    group.add(crownRoof);

    // Upturned gilded corner eaves wings!
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 1.92), this.darkSlateRoofMat);
      wing.position.set(sx * (halfSpan + 1.85), 7.16, 0);
      wing.rotation.z = sx * 0.28;
      wing.userData = { disposeGeo: true };
      group.add(wing);
    }

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 1.5, 0.16, 0.24), this.brassMat);
    ridge.position.set(0, 7.86, 0);
    ridge.userData = { disposeGeo: true };
    group.add(ridge);

    // Central Illuminated Plaque facing the oncoming drone (derived dynamically from song/theme)
    const plaqueTex = createArchPlaqueTexture(arch.plaqueText || 'FINALE');
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      emissive: new THREE.Color('#ffcb66'),
      emissiveMap: plaqueTex,
      emissiveIntensity: arch.isClimaxPortal ? 0.55 : 0.25,
      roughness: 0.30,
    });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.92, 0.18), plaqueMat);
    plaque.position.set(0, 6.08, 0.34);
    plaque.userData = { disposeGeo: true, disposeTex: true, disposeMat: true };
    group.add(plaque);

    group.position.set(arch.x, arch.y, arch.z);
    group.rotation.y = -arch.yaw;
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

    this.renderer.setSize(stage.width, stage.height, false);
    this.composer.setSize(stage.width, stage.height);
    this.bloomPass.setSize(stage.width, stage.height);
    this.camera.aspect = stage.width / stage.height;
    this.camera.updateProjectionMatrix();

    this.hudCamera.left = -stage.width * 0.5;
    this.hudCamera.right = stage.width * 0.5;
    this.hudCamera.top = stage.height * 0.5;
    this.hudCamera.bottom = -stage.height * 0.5;
    this.hudCamera.updateProjectionMatrix();

    if (this.marbleMat.map) this.marbleMat.map.dispose();
    this.marbleMat.map = createMarbleTexture(plan.theme?.marbleColors || ['#1b4d8e', '#ffffff', '#6aaee8']);
    this.marbleMat.needsUpdate = true;

    this.planGroup = new THREE.Group();
    this.platformEntries = [];
    this.archEntries = [];
    this.compRingEntries = [];

    for (const br of plan.bridges3d || []) {
      this.planGroup.add(this.buildBridge3dMesh(br));
    }

    for (const obs of plan.obstacles || []) {
      const mesh = this.buildPlatformMesh(obs);
      mesh.position.set(obs.wx, obs.wy, obs.wz);
      mesh.rotation.y = -obs.yaw;
      this.planGroup.add(mesh);
      this.platformEntries.push({ obs, mesh });
    }

    for (const arch of plan.archways || []) {
      const aMesh = this.buildSongArchwayMesh(arch);
      this.planGroup.add(aMesh);
      this.archEntries.push({ arch, mesh: aMesh });
    }

    // Floating Golden Chime Rings for 3D Dual-Marble Spirit Harmony!
    for (const ct of plan.companionTracks3d || []) {
      for (const ring of ct.rings || []) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xffe494, emissive: new THREE.Color('#ffbe38'), emissiveIntensity: 0.95, metalness: 0.72, roughness: 0.18,
        });
        const rm = new THREE.Mesh(this.compRingGeo, mat);
        rm.position.set(ring.x, ring.y, ring.z);
        rm.userData = { flashMat: mat };
        this.planGroup.add(rm);
        this.compRingEntries.push({ ring, mesh: rm, t0: ct.t0, t1: ct.t1 });
      }
    }

    // Crisp Orthographic HUD Karaoke Subtitle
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

    // Opening Clip Title Badge
    const badgeTex = createCoasterBadgeTexture({
      title: `${plan.title || 'Marble Music Studio'}`,
    });
    const bMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(540, 90),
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

  computeNightShift(time) {
    const events = this.plan?.climaxEvents || [];
    let best = 0;
    for (const ev of events) {
      if (time >= ev.time - 0.05) {
        const dt = time - ev.time;
        if (dt < 14.5) {
          const rise = Math.min(1, Math.max(0, dt / 1.05));
          const ease = rise * rise * (3 - 2 * rise);
          if (ease > best) best = ease;
        } else if (dt < 17.5) {
          const fall = 1 - (dt - 14.5) / 3.0;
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

    const ball = this.plan.evaluateBall(time);
    const camPose = ball.cameraPose3d;
    const nightMix = this.computeNightShift(time);

    // 1. Update Sky-Dome Shader, Fog & Atmospheric Lighting (Rich Makoto Shinkai Golden-Hour Song Twilight -> Midnight Celadon Sky-Rain!)
    this.skyMat.uniforms.uZenith.value.set('#1f4972').lerp(new THREE.Color('#081326'), nightMix);
    this.skyMat.uniforms.uMid.value.set('#5e85a8').lerp(new THREE.Color('#132d4f'), nightMix);
    this.skyMat.uniforms.uHorizon.value.set('#d99362').lerp(new THREE.Color('#234c72'), nightMix);
    this.skyMat.uniforms.uSunColor.value.set('#ffd294').lerp(new THREE.Color('#8cd0ff'), nightMix);
    this.skyMat.uniforms.uNightMix.value = nightMix;

    const fogCol = new THREE.Color('#b68c74').lerp(new THREE.Color('#163454'), nightMix);
    this.scene.fog.color.copy(fogCol);
    this.scene.fog.density = 0.0088 + nightMix * 0.0038;
    this.scene.background.copy(fogCol);

    this.cloudMat.color.set('#d8b8a4').lerp(new THREE.Color('#24466c'), nightMix);
    this.hemiLight.color.set('#ffe4c4').lerp(new THREE.Color('#70b8f8'), nightMix);
    this.hemiLight.groundColor.set('#5c5262').lerp(new THREE.Color('#0e1e36'), nightMix);
    this.hemiLight.intensity = 0.56 * (1 - nightMix) + 0.48 * nightMix;

    this.sunLight.color.set('#ffd4a0').lerp(new THREE.Color('#8ec8ff'), nightMix);
    this.sunLight.intensity = 1.22 * (1 - nightMix) + 1.05 * nightMix;
    this.sunLight.position.set(ball.x + 14, ball.y + 22, ball.z + 10);
    this.sunLight.target.position.set(ball.x, ball.y, ball.z - 8);
    this.sunLight.target.updateMatrixWorld();

    this.rimLight.position.set(ball.x - 12, ball.y + 6, ball.z - 18);
    this.rimLight.intensity = 0.42 + nightMix * 0.65;
    this.bloomPass.strength = 0.24 + nightMix * 0.16;

    // 2. Apply Silky 3D FPV Drone Camera Pose!
    this.camera.fov = camPose.fovDeg || 50;
    this.camera.position.set(camPose.eye[0], camPose.eye[1], camPose.eye[2]);
    this.camera.up.set(camPose.up[0], camPose.up[1], camPose.up[2]);
    this.camera.lookAt(camPose.target[0], camPose.target[1], camPose.target[2]);
    this.skyDome.position.copy(this.camera.position);

    // 3. Update Main Porcelain Marble + Comet Trail (crisp porcelain swirl texture, never blown out!)
    this.marbleGroup.position.set(ball.x, ball.y, ball.z);
    this.marbleMesh.rotation.set(-time * 7.5, time * 2.4, -ball.vx * 0.15);
    this.marbleMat.emissiveIntensity = 0.14 + nightMix * 0.28;
    this.ballLight.intensity = 0.85 + nightMix * 1.45;

    for (let i = 0; i < this.trailMeshes.length; i++) {
      const past = this.plan.evaluateBall(Math.max(0, time - (i + 1) * 0.015));
      this.trailMeshes[i].position.set(past.x, past.y, past.z);
    }

    // 4. Update Visible 3D Floating Song Platforms (Glaze Flip + Guzheng Vibration + Spring Recoil!)
    const activeVfx = [];
    for (let i = 0; i < this.platformEntries.length; i++) {
      const { obs, mesh } = this.platformEntries[i];
      const dz = obs.wz - ball.z;
      const inRange = dz < 16 && dz > -78;
      mesh.visible = inRange;
      if (!inRange) continue;

      const dt = time - obs.time;
      const hitBurst = dt >= 0 && dt < 0.75 ? Math.exp(-dt * 4.2) : 0;

      if (mesh.userData.tileTopMat) {
        const shouldGlaze = dt >= -0.01;
        if (mesh.userData.isGlazed !== shouldGlaze) {
          mesh.userData.tileTopMat.map = shouldGlaze ? mesh.userData.tileGlazedTex : mesh.userData.tileRawTex;
          mesh.userData.tileTopMat.needsUpdate = true;
          mesh.userData.isGlazed = shouldGlaze;
        }
        if (shouldGlaze) {
          mesh.userData.flashMat.color.set('#dcebf8');
          mesh.userData.flashMat.clearcoat = 0.96;
          mesh.userData.tileTopMat.emissive.set('#1c6ed6');
          mesh.userData.tileTopMat.emissiveIntensity = 0.06 + nightMix * 0.14 + hitBurst * 0.26;
          mesh.userData.flashMat.emissiveIntensity = nightMix * 0.14 + hitBurst * 0.28;
        } else {
          mesh.userData.flashMat.color.set(nightMix > 0.45 ? '#264264' : '#e2d6c2');
          mesh.userData.tileTopMat.emissiveIntensity = nightMix * 0.05;
          mesh.userData.flashMat.emissiveIntensity = 0;
        }
      }

      if (mesh.userData.harpStrings) {
        if (dt >= 0 && dt < 0.85) {
          const vib = Math.sin(dt * 86) * Math.exp(-dt * 6.0) * 0.075;
          mesh.userData.harpStrings.forEach((s, idx) => {
            s.mesh.position.y = s.baseY + vib * (idx % 2 === 0 ? 1 : -1);
          });
          mesh.userData.harpStringMat.emissiveIntensity = 0.75 + hitBurst * 1.45;
        } else {
          mesh.userData.harpStrings.forEach((s) => { s.mesh.position.y = s.baseY; });
          mesh.userData.harpStringMat.emissiveIntensity = 0.42 + nightMix * 0.48;
        }
      }

      if (mesh.userData.rimMat) {
        mesh.userData.rimMat.emissiveIntensity = (dt >= 0 ? 0.65 : 0.28) + nightMix * 0.35 + hitBurst * 1.25;
      }

      if (dt >= 0 && dt < 0.65) {
        const dip = Math.sin(dt * 28) * Math.exp(-dt * 8.5) * 0.28;
        mesh.position.set(obs.wx, obs.wy - Math.abs(dip), obs.wz);
        if (activeVfx.length < 8) {
          activeVfx.push({
            id: obs.id,
            x: obs.wx,
            y: obs.wy + 0.05,
            z: obs.wz,
            dt,
            isGold: obs.isClimaxTrigger || obs.mechKind === 'guzhengDeck',
          });
        }
      } else {
        mesh.position.set(obs.wx, obs.wy, obs.wz);
      }
    }

    // 5. Companion Golden Spirit Marble & Floating Golden Canyon Rings!
    const comp = this.plan.evaluateCompanion ? this.plan.evaluateCompanion(time) : null;
    for (const entry of this.compRingEntries) {
      const activeWin = time >= entry.t0 - 1.5 && time <= entry.t1 + 2.0;
      entry.mesh.visible = activeWin;
      if (!activeWin) continue;
      entry.mesh.rotation.y = time * 1.8 + entry.ring.z;
      const dt = time - entry.ring.time;
      if (dt >= 0 && dt < 0.65) {
        entry.mesh.scale.setScalar(1 + Math.sin(dt * 30) * Math.exp(-dt * 7) * 0.35);
        entry.mesh.userData.flashMat.emissiveIntensity = 1.0 + Math.exp(-dt * 4) * 1.8;
      } else {
        entry.mesh.scale.setScalar(1.0);
        entry.mesh.userData.flashMat.emissiveIntensity = 0.85;
      }
    }
    if (comp) {
      this.compGroup.visible = true;
      this.compGroup.position.set(comp.x, comp.y, comp.z);
      for (let k = 0; k < this.compTrailMeshes.length; k++) {
        const past = this.plan.evaluateCompanion(Math.max(0, time - (k + 1) * 0.015));
        this.compTrailMeshes[k].visible = Boolean(past);
        if (past) this.compTrailMeshes[k].position.set(past.x, past.y, past.z);
      }
    } else {
      this.compGroup.visible = false;
      this.compTrailMeshes.forEach((m) => { m.visible = false; });
    }

    // 6. Recycle Billowing 3D Cloud Sea & Rising Sky Lanterns smoothly around camera depth!
    const cloudSpan = 96;
    for (const cl of this.cloudPool) {
      const zBase = ball.z + 10 - (((cl.seedZ * cloudSpan - ball.z) % cloudSpan + cloudSpan) % cloudSpan);
      cl.group.position.set(ball.x + cl.seedX + Math.sin(time * 0.25 + cl.seedX) * 1.8, ball.y + cl.seedY, zBase);
    }

    const lanternSpan = 74;
    for (const ln of this.skyLanterns) {
      const zBase = ball.z + 8 - (((ln.zSlot * lanternSpan - ball.z) % lanternSpan + lanternSpan) % lanternSpan);
      const yLift = ((ln.baseY + time * ln.riseSpeed) % 18 + 18) % 18 - 4.5;
      ln.mesh.position.set(
        ball.x + ln.side * ln.distX + Math.sin(time * 0.9 + ln.phase) * 0.55,
        ball.y + yLift,
        zBase
      );
      ln.mat.emissiveIntensity = 0.65 + nightMix * 1.45 + 0.18 * Math.sin(time * 3.2 + ln.phase);
      ln.mat.opacity = 0.42 + nightMix * 0.56;
    }

    // 7. Slanted Silver 3D Night Rain after Archway Transformation!
    this.rainMat.opacity = nightMix * 0.48;
    const showRain = nightMix > 0.05;
    for (const rn of this.rainPool) {
      rn.mesh.visible = showRain;
      if (!showRain) continue;
      const yOff = 12 - (((rn.sy * 24 + time * rn.spd) % 24 + 24) % 24);
      rn.mesh.position.set(ball.x + rn.sx, ball.y + yOff, ball.z + rn.sz);
    }

    // 8. 3D Platform Water-Ripple Rings & Rising Sparks
    for (let s = 0; s < this.vfxSlots.length; s++) {
      const slot = this.vfxSlots[s];
      if (s < activeVfx.length) {
        const v = activeVfx[s];
        const p = v.dt / 0.65;
        slot.ring.visible = true;
        slot.ring.position.set(v.x, v.y, v.z);
        slot.ring.scale.setScalar(0.8 + Math.pow(p, 0.65) * 4.8);
        slot.ringMat.color.set(v.isGold ? '#ffd670' : '#7ae8ff');
        slot.ringMat.opacity = (1 - p) * (1 - p) * 0.85;

        for (let k = 0; k < slot.sparks.length; k++) {
          const sp = slot.sparks[k];
          const ang = (k / slot.sparks.length) * Math.PI * 2 + (v.id % 11) * 0.4;
          const spd = 2.6 + (k % 3) * 1.1;
          sp.mesh.visible = true;
          sp.mesh.position.set(
            v.x + Math.cos(ang) * spd * v.dt,
            v.y + (2.8 + (k % 2) * 1.2) * v.dt - 5.8 * v.dt * v.dt,
            v.z + Math.sin(ang) * spd * v.dt
          );
          sp.mesh.scale.setScalar(Math.max(0.15, (1 - p) * 1.15));
          sp.mat.color.set(v.isGold ? '#ffe28c' : '#a2f6ff');
          sp.mat.opacity = Math.max(0, (1 - p) * 0.90);
        }
      } else {
        slot.ring.visible = false;
        slot.sparks.forEach((sp) => { sp.mesh.visible = false; });
      }
    }

    // 9. Adaptive Orthographic HUD Karaoke Subtitle (Warm Porcelain -> Frosted Midnight Glass!)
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
        const key = `${activeLy.id}@${Math.round(time * 30)}@${nightMix > 0.45 ? 'D' : 'L'}`;
        if (this.hudSubtitle.lastKey !== key) {
          drawHudKaraokeRibbon(this.hudSubtitle.ctx, this.hudSubtitle.canvas, activeLy, time, true, nightMix);
          this.hudSubtitle.tex.needsUpdate = true;
          this.hudSubtitle.lastKey = key;
        }
        this.hudSubtitle.mesh.visible = alpha > 0.02;
        this.hudSubtitle.mesh.material.opacity = alpha * 0.96;
      } else {
        this.hudSubtitle.mesh.visible = false;
      }
    }

    // Opening Clip Title Badge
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

    // Pass 1: Full 3D Floating Sky-Garden + Bloom + ACES OutputPass
    this.composer.render();

    // Pass 2: Composite Razor-Sharp Orthographic HUD Karaoke & Badge (ZERO Bloom Bleed!)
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
