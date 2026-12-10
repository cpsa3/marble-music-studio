/**
 * V12.5 Style S7 — 《Smash Hit》 Kinetic Crystal Architecture × Nocturnal Gothic 4-Act Symphony (`cyberVoxelCoasterRenderer.js`).
 *
 * Signature Breakthroughs (ZERO monotonous triangles — true 4-Act Lyric-Driven Visual Escalation!):
 *  1. 6 Distinct Architectural & Kinetic Glass Obstacle Families (rotating rhythmically by phrase & musical act):
 *       ① `glassStele`      : Sleek flat-top beveled architectural vertical glass slabs (pitch-tiered pipe-organ height!)
 *       ② `crystalRing`     : Hollow floating octagonal crystal halo rings the chrome sphere flies STRAIGHT THROUGH & shatters!
 *       ③ `twinDoors`       : Sliding twin-leaf glass blast doors smoothly closing inward as the orb approaches -> symmetric shatter!
 *       ④ `kineticSpinner`  : Authentic 《Smash Hit》 4-blade rotating crystal windmills spinning on beat -> shatter on strike!
 *       ⑤ `crystalArray`    : Wide 5-column stepped crystal glass organ arrays built for multi-ball sweeping blasts!
 *       ⑥ `floatingDiamond` : Rare (~8%) pedestal-free hovering double-pointed faceted diamond gems on sustained peaks!
 *  2. True 4-Act Emotional & Spatial Color Progression synced to acoustic highlight structure:
 *       • Act I  (`Verse`)          : Cold Victorian Mist-Blue Sanctuary + 1 Heavy Mirror-Chrome Steel Orb (`FOV 50°`)
 *       • Act II (`Pre-Chorus`)     : Kinetic Glass Spinners awaken + Colossal 5-Lancet Stained-Crystal Gate looms crimson ahead
 *       • Act III-A (`Climax Drop`) : SMASH through the Colossal Gate (48 giant slabs + micro-shake + `FOV 54.5°`) -> Velvet Crimson
 *                                     Gothic Sanctuary + Molten-Crimson Fissured Overcharged Core + `1 → 2` Dual-Orb Choreography!
 *       • Act III-B (`Dawn Peak`)   : Molten Dawn-Gold Sky Rift + 80 rising golden ash embers + Orb Core IGNITES Molten White-Gold
 *                                     + `2 → 3` V-Formation Tri-Orb Sweeping Arrays (`FOV 56°`)!
 *       • Act IV (`Finale`)         : Silver Backlit Rain washes the dark gallery + `3 → 1` Orbs re-merge -> Lone Orb shatters the
 *                                     Final Crimson Drapery Crystal Curtain!
 *  3. Real Deterministic 3D Crystal-Glass Shatter Physics (`10` concurrent bursts × `18` splinters + `48` colossal gate slabs)
 *     with mirror-floor bounces + Ultra-Refined Translucent Frosted-Glass Hairline HUD (Un-Bloomed Orthographic Pass)!
 */

import * as THREE from 'three';

import { MARBLE_R3D } from '../physics/coaster3dSolver.js';
import { STAGE_PROFILES, resolveStageProfile } from '../config/stageProfile.js';
import { createStudioSoftboxScene } from './cyclesBakedKit.js';
import { CinemaOpticalPipeline } from './cinemaPipeline.js';
import { CLEAN_CJK_FONT_STACK, GLASS_MONO_FONT_STACK } from '../config/fontStacks.js';
import {
  hasCjkOrKanaOrHangul,
  measureVisualCharUnits,
  formatDisplayTitle,
  fitCanvasFontSize,
} from '../audio/lyricTokenizer.js';

const CLEAN_CJK_FONT = CLEAN_CJK_FONT_STACK;
const GLASS_MONO_FONT = GLASS_MONO_FONT_STACK;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Deterministic PRNG for 100% scrub-safe crystal shatter shards! */
function hashRand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** True World-Space Modular Volume Wrapper (Decouples atmospheric particles 100% from ball/camera bounce!). */
function wrapWorldCoord(worldVal, center, span) {
  const minV = center - span * 0.5;
  return minV + ((((worldVal - minV) % span) + span) % span);
}

/** Procedural Sleek Wet-Basalt Architectural Corridor Floor (Diffuse + Specular Roughness). */
function createBasaltMirrorTextures() {
  const w = 512;
  const h = 512;

  const colC = document.createElement('canvas');
  colC.width = w;
  colC.height = h;
  const cCtx = colC.getContext('2d');

  const baseGrad = cCtx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0.0, '#0c1420');
  baseGrad.addColorStop(0.18, '#162336');
  baseGrad.addColorStop(0.5, '#111b2c');
  baseGrad.addColorStop(0.82, '#162336');
  baseGrad.addColorStop(1.0, '#0c1420');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, w, h);

  // Clean Swiss architectural stone slab seams
  cCtx.strokeStyle = 'rgba(130, 188, 228, 0.11)';
  cCtx.lineWidth = 2;
  for (let y = 0; y < h; y += 128) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(w, y);
    cCtx.stroke();
  }
  // Subtle 3-lane architectural inlay hairlines
  cCtx.strokeStyle = 'rgba(168, 224, 255, 0.14)';
  cCtx.lineWidth = 1.5;
  for (const frac of [0.22, 0.50, 0.78]) {
    cCtx.beginPath();
    cCtx.moveTo(w * frac, 0);
    cCtx.lineTo(w * frac, h);
    cCtx.stroke();
  }
  for (let i = 0; i < 220; i++) {
    const sx = ((i * 97) % w);
    const sy = ((i * 61) % h);
    const sh = 24 + (i % 5) * 18;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(200, 232, 255, 0.025)' : 'rgba(5, 10, 18, 0.08)';
    cCtx.fillRect(sx, sy, 2, sh);
  }

  const rghC = document.createElement('canvas');
  rghC.width = w;
  rghC.height = h;
  const rCtx = rghC.getContext('2d');
  // Honed architectural satin-slate roughness (`0.48..0.64`) so point lights produce broad silky sheen — NEVER pinpoint laser dots!
  rCtx.fillStyle = '#8e8e8e';
  rCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 34; i++) {
    const px = ((i * 113) % w);
    const py = ((i * 73) % h);
    const rx = 24 + (i % 4) * 18;
    const ry = 60 + (i % 5) * 34;
    const g = rCtx.createRadialGradient(px, py, 4, px, py, ry);
    g.addColorStop(0.0, i % 3 === 0 ? '#686868' : '#a8a8a8');
    g.addColorStop(1.0, 'rgba(142,142,142,0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    rCtx.fill();
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rghC);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/** Soft Anisotropic Mirror-Floor Reflection Glow Pool. */
function createSpecularPoolTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 122);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.30, 'rgba(255, 255, 255, 0.28)');
  g.addColorStop(0.66, 'rgba(255, 255, 255, 0.06)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft Diagonal Volumetric Cathedral Skylight Beam Texture (God-Ray Shafts!). */
function createLightShaftTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);

  const vg = ctx.createLinearGradient(0, 0, 0, 512);
  vg.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  vg.addColorStop(0.14, 'rgba(255, 255, 255, 0.36)');
  vg.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  vg.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 256, 512);

  ctx.globalCompositeOperation = 'destination-in';
  const hg = ctx.createLinearGradient(0, 0, 256, 0);
  hg.addColorStop(0.0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.32, 'rgba(255,255,255,0.85)');
  hg.addColorStop(0.50, 'rgba(255,255,255,1.0)');
  hg.addColorStop(0.68, 'rgba(255,255,255,0.85)');
  hg.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, 256, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft Radial Diffused Light-Ripple Texture (Replaces hard hexagonal wireframes behind bottom subtitle!). */
function createSoftRippleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 72, 128, 128, 124);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  g.addColorStop(0.45, 'rgba(255, 255, 255, 0.22)');
  g.addColorStop(0.68, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.84, 'rgba(255, 255, 255, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Cinema Soft-Focus Bokeh Ember Texture (Hot white-gold core -> molten amber halo -> zero hard polygon edges!). */
function createSoftBokehEmberTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 252, 232, 1.0)');
  g.addColorStop(0.16, 'rgba(255, 224, 136, 0.92)');
  g.addColorStop(0.42, 'rgba(255, 166, 56, 0.44)');
  g.addColorStop(0.74, 'rgba(226, 102, 20, 0.12)');
  g.addColorStop(1.0, 'rgba(226, 102, 20, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sculpted Tapered Non-Overlapping Crystal Turbine Blade (Mounts radially from r=0.24m..1.05m into machined hub — 0 Z-fighting!). */
function createTurbineBladeGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0.22, -0.09);
  shape.lineTo(0.96, -0.14);
  shape.lineTo(1.08, 0.0);
  shape.lineTo(0.96, 0.14);
  shape.lineTo(0.22, 0.09);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.02,
  });
  geo.translate(0, 0, -0.0375);
  geo.computeVertexNormals();
  return geo;
}

/** Dynamic 3-Stage Atmospheric Cathedral Mist Sky Dome (Victorian Mist-Blue -> Velvet Crimson -> Blade Runner 2049 Burnished Amber Dawn!). */
function createCathedralSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#071222') },
      uMid: { value: new THREE.Color('#14304c') },
      uHorizon: { value: new THREE.Color('#28577c') },
      uShaftColor: { value: new THREE.Color('#78c8ee') },
      uDawnColor: { value: new THREE.Color('#df8626') },
      uForwardDir: { value: new THREE.Vector3(0, 0, -1) },
      uClimax: { value: 0.0 },
      uDawn: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uShaftColor;
      uniform vec3 uDawnColor;
      uniform vec3 uForwardDir;
      uniform float uClimax;
      uniform float uDawn;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 1.4 + 0.24, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.36, h));
        sky = mix(sky, uZenith, smoothstep(0.32, 0.86, h));

        vec3 fwd = normalize(vec3(uForwardDir.x, 0.04, uForwardDir.z));
        float align = max(dot(d, fwd), 0.0);
        float coreHalo = pow(align, 5.5) * smoothstep(-0.30, 0.16, d.y) * smoothstep(0.68, 0.02, d.y);
        float tightShaft = pow(align, 20.0) * smoothstep(-0.12, 0.16, d.y) * smoothstep(0.48, 0.04, d.y);
        sky += uShaftColor * (coreHalo * (0.32 + uClimax * 0.12) + tightShaft * (0.24 + uClimax * 0.16)) * (1.0 - uDawn * 0.88);

        // Act III-B Blade Runner 2049 Burnished Amber-Gold Horizon Sunrise:
        // Deep dark espresso-umber upper cathedral vault descending into molten amber horizon mist (ZERO flat orange top!).
        if (uDawn > 0.01) {
          float upperVaultDarken = smoothstep(0.04, 0.24, d.y) * uDawn;
          sky = mix(sky, uZenith * 0.72, upperVaultDarken * 0.88);
          float lowHorizon = smoothstep(-0.18, 0.02, d.y) * smoothstep(0.16, -0.02, d.y);
          float dawnBeam = pow(align, 3.8) * lowHorizon;
          float sunCore = pow(align, 22.0) * smoothstep(-0.08, 0.03, d.y) * smoothstep(0.12, 0.01, d.y);
          sky += uDawnColor * uDawn * (dawnBeam * 0.68 + sunCore * 0.42);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/** Ultra-Refined Translucent Frosted-Glass Hairline SOFA Karaoke Ribbon (Adapts cleanly across Cold Mist / Crimson / Dawn Gold!). */
function drawFrostedGlassKaraoke(ctx, c, ly, time, climaxMix = 0, dawnMix = 0) {
  ctx.clearRect(0, 0, c.width, c.height);
  if (!ly) return;

  const rawText = (ly.lines || [ly.text || '']).join(' ').replace(/\s+/g, ' ').trim();
  let flatTimings = null;
  if (Array.isArray(ly.charTimings) && ly.charTimings.length > 0) {
    flatTimings = [];
    ly.charTimings.forEach((row, rIdx) => {
      if (rIdx > 0) {
        const prevT = flatTimings.length > 0 ? flatTimings[flatTimings.length - 1].t0 : ly.time;
        flatTimings.push({ ch: ' ', t0: prevT });
      }
      for (const item of row) {
        if (item && item.ch != null) flatTimings.push(item);
      }
    });
  }

  const isDawn = dawnMix >= 0.40;
  const isClimax = climaxMix >= 0.42;
  const renderText = flatTimings ? flatTimings.map((t) => t.ch).join('') : rawText;
  const baseFs = measureVisualCharUnits(renderText) > 16 ? 42 : 46;
  const fs = fitCanvasFontSize(ctx, renderText, '600', CLEAN_CJK_FONT, baseFs, c.width - 170, 24);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const totalW = ctx.measureText(renderText).width;
  const pillW = Math.min(c.width - 72, Math.max(420, totalW + 132));
  const pillH = 92;
  const cx = c.width * 0.5;
  const cy = c.height * 0.52;
  const x0 = cx - pillW * 0.5;
  const y0 = cy - pillH * 0.5;
  const r = 18;

  ctx.save();
  ctx.shadowColor = isDawn ? 'rgba(84, 42, 6, 0.36)' : (isClimax ? 'rgba(60, 6, 22, 0.38)' : 'rgba(4, 14, 28, 0.36)');
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  const bgGrad = ctx.createLinearGradient(x0, y0, x0 + pillW, y0 + pillH);
  if (isDawn) {
    bgGrad.addColorStop(0.0, 'rgba(44, 20, 14, 0.54)');
    bgGrad.addColorStop(0.5, 'rgba(30, 12, 16, 0.46)');
    bgGrad.addColorStop(1.0, 'rgba(48, 24, 14, 0.54)');
  } else if (isClimax) {
    bgGrad.addColorStop(0.0, 'rgba(38, 10, 22, 0.52)');
    bgGrad.addColorStop(0.5, 'rgba(24, 7, 16, 0.44)');
    bgGrad.addColorStop(1.0, 'rgba(42, 12, 24, 0.52)');
  } else {
    bgGrad.addColorStop(0.0, 'rgba(10, 22, 38, 0.50)');
    bgGrad.addColorStop(0.5, 'rgba(8, 16, 28, 0.42)');
    bgGrad.addColorStop(1.0, 'rgba(14, 28, 46, 0.50)');
  }
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.roundRect(x0, y0, pillW, pillH, r);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0 + 1, y0 + 1, pillW - 2, pillH * 0.46, [r - 1, r - 1, 0, 0]);
  const sheen = ctx.createLinearGradient(0, y0, 0, y0 + pillH * 0.46);
  sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.11)');
  sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = isDawn
    ? 'rgba(255, 218, 148, 0.44)'
    : (isClimax ? 'rgba(255, 175, 196, 0.38)' : 'rgba(184, 232, 255, 0.34)');
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x0 + 0.7, y0 + 0.7, pillW - 1.4, pillH - 1.4, r);
  ctx.stroke();

  ctx.strokeStyle = isDawn
    ? 'rgba(255, 212, 118, 0.85)'
    : (isClimax ? 'rgba(255, 110, 148, 0.78)' : 'rgba(142, 228, 255, 0.72)');
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 46, y0 + 0.9);
  ctx.lineTo(cx + 46, y0 + 0.9);
  ctx.stroke();

  if (!flatTimings) {
    ctx.fillStyle = 'rgba(242, 248, 255, 0.95)';
    ctx.fillText(rawText, cx, cy);
    return;
  }

  let cursorX = cx - totalW * 0.5;
  for (let k = 0; k < flatTimings.length; k++) {
    const { ch, t0 } = flatTimings[k];
    const cw = ctx.measureText(ch).width;
    const chX = cursorX + cw * 0.5;
    cursorX += cw;
    if (ch === ' ') continue;

    const dt = time - t0;
    const sung = dt >= -0.025;
    const effDt = Math.max(0, dt + 0.025);
    const bloom = sung ? Math.exp(-effDt * 4.8) : 0;
    const pop = sung && effDt < 0.24 ? 1 + 0.10 * Math.sin((effDt / 0.24) * Math.PI) : 1.0;

    if (bloom > 0.04) {
      ctx.save();
      const rad = fs * (0.72 + (1 - bloom) * 0.22);
      const rg = ctx.createRadialGradient(chX, cy, 3, chX, cy, rad);
      rg.addColorStop(
        0,
        isDawn ? 'rgba(255, 212, 118, 0.48)' : (isClimax ? 'rgba(255, 130, 165, 0.42)' : 'rgba(148, 232, 255, 0.42)')
      );
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = bloom;
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(chX, cy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(chX, cy);
    if (pop !== 1.0) {
      const popX = 1 + (pop - 1) * Math.min(1, fs / Math.max(fs, cw * 0.72));
      ctx.scale(popX, pop);
    }
    ctx.strokeStyle = 'rgba(4, 10, 20, 0.74)';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.strokeText(ch, 0, 0);

    if (sung) {
      ctx.shadowColor = isDawn
        ? 'rgba(255, 208, 108, 0.90)'
        : (isClimax ? 'rgba(255, 118, 154, 0.88)' : 'rgba(130, 224, 255, 0.88)');
      ctx.shadowBlur = bloom > 0.15 ? 12 : 4;
      ctx.fillStyle = isDawn
        ? (bloom > 0.20 ? '#ffffff' : '#ffdf92')
        : (isClimax
          ? (bloom > 0.20 ? '#ffffff' : '#ffb4cb')
          : (bloom > 0.20 ? '#ffffff' : '#a8ecff'));
    } else {
      ctx.fillStyle = 'rgba(232, 242, 252, 0.82)';
    }
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }
}

/** Ultra-Clean Translucent Frosted-Glass Hairline `COMBO` Counter (Adapts cleanly across 1x / 2x / TRI-ORB 3x!). */
function drawFrostedGlassCombo(ctx, c, comboCount, hitPulse, tier = 'verse') {
  ctx.clearRect(0, 0, c.width, c.height);
  if (comboCount <= 0) return;

  const isDawn = tier === 'dawn';
  const isClimax = tier === 'climax' || tier === 'finale';
  const pad = 16;
  const w = c.width - pad * 2;
  const h = c.height - pad * 2;
  const x0 = pad;
  const y0 = pad;
  const r = 16;

  ctx.save();
  ctx.shadowColor = isDawn ? 'rgba(90, 44, 6, 0.36)' : (isClimax ? 'rgba(70, 8, 24, 0.34)' : 'rgba(4, 14, 28, 0.32)');
  ctx.shadowBlur = 18;
  ctx.fillStyle = isDawn
    ? 'rgba(42, 20, 14, 0.48)'
    : (isClimax ? 'rgba(34, 9, 20, 0.44)' : 'rgba(10, 22, 38, 0.42)');
  ctx.beginPath();
  ctx.roundRect(x0, y0, w, h, r);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0 + 1, y0 + 1, w - 2, h * 0.42, [r - 1, r - 1, 0, 0]);
  const sheen = ctx.createLinearGradient(0, y0, 0, y0 + h * 0.42);
  sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.13)');
  sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = isDawn
    ? 'rgba(255, 218, 144, 0.48)'
    : (isClimax ? 'rgba(255, 168, 192, 0.42)' : 'rgba(176, 228, 255, 0.36)');
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(x0 + 0.7, y0 + 0.7, w - 1.4, h - 1.4, r);
  ctx.stroke();

  // Delicate orb count diamonds (1 / 2 / 3 diamonds showing live active orbs!)
  const orbDots = isDawn ? 3 : (tier === 'climax' ? 2 : 1);
  for (let d = 0; d < orbDots; d++) {
    ctx.save();
    ctx.translate(x0 + 26 + d * 14, y0 + 28);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = isDawn ? '#ffd97a' : (isClimax ? '#ff7ea4' : '#8ce4ff');
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }

  const label = isDawn
    ? 'TRI-ORB ×3'
    : (tier === 'climax' ? 'DUAL ORB ×2' : (tier === 'finale' ? 'FINALE' : 'SHATTER COMBO'));
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = `600 16px ${GLASS_MONO_FONT}`;
  ctx.fillStyle = isDawn
    ? 'rgba(255, 226, 158, 0.92)'
    : (isClimax ? 'rgba(255, 186, 206, 0.88)' : 'rgba(182, 232, 255, 0.84)');
  ctx.fillText(label, x0 + w - 18, y0 + 18);

  const scalePop = 1.0 + hitPulse * 0.13;
  const numStr = String(comboCount).padStart(3, '0');
  ctx.save();
  ctx.translate(x0 + w - 18, y0 + 78);
  ctx.scale(scalePop, scalePop);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `300 62px ${GLASS_MONO_FONT}`;
  ctx.shadowColor = isDawn
    ? 'rgba(255, 206, 102, 0.85)'
    : (isClimax ? 'rgba(255, 108, 148, 0.75)' : 'rgba(130, 224, 255, 0.72)');
  ctx.shadowBlur = 10 + hitPulse * 12;
  ctx.fillStyle = hitPulse > 0.35
    ? '#ffffff'
    : (isDawn ? '#ffe9b2' : (isClimax ? '#ffd2e0' : '#dcf6ff'));
  ctx.fillText(numStr, 0, 0);
  ctx.restore();

  const frac = ((comboCount % 20) / 20) || 1.0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(x0 + 18, y0 + h - 14, w - 36, 2.5);
  ctx.fillStyle = isDawn
    ? 'rgba(255, 214, 118, 0.90)'
    : (isClimax ? 'rgba(255, 128, 165, 0.86)' : 'rgba(140, 228, 255, 0.86)');
  ctx.fillRect(x0 + 18, y0 + h - 14, (w - 36) * frac, 2.5);
}

/** Minimalist A24 / Apple-Grade Translucent Frosted-Glass Opening Title Card (`0..3.0s`). */
function createFrostedBadgeTexture({ title = 'Marble Music Studio', subtitle = null }) {
  const c = document.createElement('canvas');
  c.width = 760;
  c.height = 116;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 760, 116);

  const resolvedSub = subtitle || (hasCjkOrKanaOrHangul(title) ? '暗夜水晶长廊' : 'Crystal Shatter Corridor');
  const label = `${formatDisplayTitle(title)}  ·  ${resolvedSub}`;
  fitCanvasFontSize(ctx, label, '500', CLEAN_CJK_FONT, 32, 592, 18);
  const tw = ctx.measureText(label).width;
  const pillW = Math.min(700, Math.max(430, tw + 112));
  const pillH = 72;
  const cx = 380;
  const cy = 58;
  const x0 = cx - pillW * 0.5;
  const y0 = cy - pillH * 0.5;

  ctx.save();
  ctx.shadowColor = 'rgba(4, 14, 28, 0.32)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = 'rgba(10, 22, 38, 0.46)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, pillW, pillH, 36);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(184, 232, 255, 0.38)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(x0 + 0.7, y0 + 0.7, pillW - 1.4, pillH - 1.4, 35);
  ctx.stroke();

  for (const sx of [x0 + 30, x0 + pillW - 30]) {
    ctx.save();
    ctx.translate(sx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(154, 230, 255, 0.88)';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(240, 248, 255, 0.94)';
  ctx.fillText(label, cx, cy + 1, 596);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** ① Flat-Top Beveled Architectural Glass Stele (Sleek Smash-Hit vertical slab — ZERO triangles!). */
function createBeveledSteleGeometry(width = 0.68, height = 1.56, depth = 0.24) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.045,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Tall Gothic Pointed Lancet Glass Blade (Used ONLY for the colossal 76.85s cathedral stained-glass gate!). */
function createGothicLancetBladeGeometry(width = 0.96, height = 4.6, depth = 0.18) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  const shoulderY = height * 0.72;
  shape.moveTo(-hw * 0.88, 0);
  shape.lineTo(hw * 0.88, 0);
  shape.lineTo(hw, shoulderY);
  shape.lineTo(0, height);
  shape.lineTo(-hw, shoulderY);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.05,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Razor-Sharp Faceted Crystal Shatter Splinter Geometry. */
function createCrystalShardGeometry() {
  const geo = new THREE.TetrahedronGeometry(0.22, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) * 0.78);
    pos.setY(i, pos.getY(i) * 1.75);
    pos.setZ(i, pos.getZ(i) * 0.26);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Continuous Camera-Facing Tapered Aerodynamic Ribbon Mesh (ZERO beaded circle trails!). */
function createRibbonMesh(segmentCount, maxWidth, colorHex) {
  const vertCount = segmentCount * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];
  for (let i = 0; i < segmentCount; i++) {
    const u = i / (segmentCount - 1);
    uvs[i * 4 + 0] = 0; uvs[i * 4 + 1] = u;
    uvs[i * 4 + 2] = 1; uvs[i * 4 + 3] = u;
    if (i < segmentCount - 1) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.24, 'rgba(255,255,255,0.44)');
  g.addColorStop(0.70, 'rgba(255,255,255,0.12)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  ctx.globalCompositeOperation = 'destination-in';
  const hg = ctx.createLinearGradient(0, 0, 64, 0);
  hg.addColorStop(0.0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.34, 'rgba(255,255,255,0.92)');
  hg.addColorStop(0.5, 'rgba(255,255,255,1)');
  hg.addColorStop(0.66, 'rgba(255,255,255,0.92)');
  hg.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: colorHex,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, geo, mat, tex, segmentCount, maxWidth };
}

export class CyberVoxelCoasterRenderer {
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
    // V13 Offline Cinema Optical Engine: Real PCFShadowMap + High-Res Optical Crystal Transmission!
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.transmissionResolutionScale = 0.72;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#132a44');
    this.scene.fog = new THREE.FogExp2('#132a44', 0.0110);

    // High-Contrast Cathedral Gallery PMREM CubeMap (Makes the Liquid-Chrome Steel Orbs & Cut Glass GLEAM!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = createStudioSoftboxScene({
      backgroundHex: 0x071324,
      strips: [
        { size: [26, 3.6], pos: [0, 15, -4], rot: [Math.PI / 2, 0, 0], color: '#dff6ff', intensity: 4.8 },
        { size: [4.2, 20], pos: [-14, 5, -2], rot: [0, Math.PI / 2, 0], color: '#5cc4ff', intensity: 3.0 },
        { size: [4.2, 20], pos: [14, 5, -2], rot: [0, -Math.PI / 2, 0], color: '#ffc278', intensity: 2.4 },
        { size: [14, 3.2], pos: [0, 7, 13], rot: [0.35, Math.PI, 0], color: '#9ee4ff', intensity: 2.6 },
        { size: [18, 12], pos: [0, -10, 0], rot: [-Math.PI / 2, 0, 0], color: '#0d2238', intensity: 0.9 },
      ],
    });
    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    this.scene.environmentIntensity = 1.18;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(50, this.stage.width / this.stage.height, 0.35, 220);
    this.scene.add(this.camera);

    // Shared Cinema Optical Pipeline (4×MSAA Linear HalfFloat HDR + 0.65× Selective Wet-Floor SSR + 7× Shutter Blur + Bloom + ACES)
    this.cinemaPipeline = new CinemaOpticalPipeline(this.renderer, this.scene, this.camera, this.stage, {
      msaaSamples: 4,
      enableSSR: true,
      ssrScale: 0.65,
      ssrOpacity: 0.56,
      ssrMaxDistance: 20,
      ssrThickness: 0.09,
      ssrBlendStrength: 0.52,
      enableFilmGrade: false,
      bloomStrength: 0.21,
      bloomRadius: 0.34,
      bloomThreshold: 0.88,
    });
    this.isOfflineRenderMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('render') === '1';

    // Isolated Orthographic HUD Scene (ZERO bloom bleed on frosted-glass hairline karaoke & COMBO!)
    this.hudScene = new THREE.Scene();
    this.hudCamera = new THREE.OrthographicCamera(
      -this.stage.width * 0.5, this.stage.width * 0.5,
      this.stage.height * 0.5, -this.stage.height * 0.5,
      -10, 10
    );

    // Dynamic 3-Stage Cathedral Mist Sky Dome
    this.skyMat = createCathedralSkyMaterial();
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 28, 18), this.skyMat);
    this.scene.add(this.skyDome);

    // 3-Point Architectural Sculpture Lighting
    this.hemiLight = new THREE.HemisphereLight(0x5ea8dc, 0x0c1626, 0.96);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xc4ecff, 1.92);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2.0;
    this.keyLight.shadow.camera.far = 76.0;
    this.keyLight.shadow.camera.left = -16.0;
    this.keyLight.shadow.camera.right = 16.0;
    this.keyLight.shadow.camera.top = 30.0;
    this.keyLight.shadow.camera.bottom = -24.0;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.035;
    this.keyLight.shadow.radius = 3.2;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffb46e, 0.65);
    this.scene.add(this.rimLight);

    this.impactLight = new THREE.PointLight(0x7ae4ff, 0.0, 18.0, 1.8);
    this.scene.add(this.impactLight);

    // Shared Architectural & Optical Glass Materials
    this.basaltTextures = createBasaltMirrorTextures();
    this.specPoolTex = createSpecularPoolTexture();
    this.softRippleTex = createSoftRippleTexture();
    this.emberBokehTex = createSoftBokehEmberTexture();
    this.lightShaftTex = createLightShaftTexture();

    this.floorMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d1724,
      map: this.basaltTextures.map,
      roughness: 0.92,
      roughnessMap: this.basaltTextures.roughnessMap,
      metalness: 0.18,
      clearcoat: 0.12,
      clearcoatRoughness: 0.56, // Deep velvety dark honed obsidian: ZERO grazing directional glare, pure crisp V13 SSR reflections & real shadows!
      envMapIntensity: 0.78,
    });

    this.monolithStoneMat = new THREE.MeshStandardMaterial({
      color: 0x1c2c40,
      roughness: 0.46,
      metalness: 0.34,
      envMapIntensity: 0.85,
    });

    this.darkTitaniumMat = new THREE.MeshStandardMaterial({
      color: 0x141f32,
      roughness: 0.24,
      metalness: 0.82,
      envMapIntensity: 1.35,
    });

    this.pedestalTopMat = new THREE.MeshPhysicalMaterial({
      color: 0x152234,
      roughness: 0.16,
      metalness: 0.78,
      clearcoat: 0.90,
      envMapIntensity: 1.45,
    });

    this.hairlineAccentMat = new THREE.MeshStandardMaterial({
      color: 0x86e2ff,
      emissive: new THREE.Color('#48ccff'),
      emissiveIntensity: 1.24,
      roughness: 0.18,
    });

    this.bridgeAccentMat = new THREE.MeshStandardMaterial({
      color: 0x90d8ff,
      emissive: new THREE.Color('#38a8e8'),
      emissiveIntensity: 0.62, // Restrained jewel-like glow on floating stepping plates — NEVER blinding white noodles!
      roughness: 0.22,
    });

    this.lancetGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffd088,
      emissive: new THREE.Color('#ffa03c'),
      emissiveIntensity: 1.18,
      roughness: 0.24,
    });

    // V13 Luminous Baccarat / Swarovski Physical Optical Crystal Materials (Snell Refraction + RGB Dispersion + Vivid Jewel Pop!)
    this.crystalPrimaryMat = new THREE.MeshPhysicalMaterial({
      color: 0x8ae2ff,
      attenuationColor: new THREE.Color('#22b4ff'),
      attenuationDistance: 1.35,
      emissive: new THREE.Color('#12588c'),
      emissiveIntensity: 0.28,
      transmission: 0.72,
      ior: 1.54,
      thickness: 0.72,
      dispersion: 3.6,
      iridescence: 0.42,
      iridescenceIOR: 1.40,
      sheen: 0.35,
      sheenRoughness: 0.28,
      sheenColor: new THREE.Color('#c6f4ff'),
      roughness: 0.04,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      specularIntensity: 1.0,
      envMapIntensity: 3.3,
      transparent: false,
      opacity: 1.0,
      flatShading: true,
      side: THREE.FrontSide,
    });

    this.crystalSecondaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xdcf4ff,
      attenuationColor: new THREE.Color('#86d2ff'),
      attenuationDistance: 1.65,
      emissive: new THREE.Color('#1e5282'),
      emissiveIntensity: 0.24,
      transmission: 0.74,
      ior: 1.54,
      thickness: 0.65,
      dispersion: 3.4,
      iridescence: 0.44,
      iridescenceIOR: 1.40,
      sheen: 0.32,
      sheenRoughness: 0.26,
      sheenColor: new THREE.Color('#eefaff'),
      roughness: 0.035,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      specularIntensity: 1.0,
      envMapIntensity: 3.4,
      transparent: false,
      opacity: 1.0,
      flatShading: true,
      side: THREE.FrontSide,
    });

    // Softened natural chamfer bevel glint (`0.34`, eliminates harsh CAD acrylic wireframe!)
    this.crystalEdgePrimaryMat = new THREE.LineBasicMaterial({
      color: 0xcaf6ff,
      transparent: true,
      opacity: 0.34,
    });

    this.crystalEdgeSecondaryMat = new THREE.LineBasicMaterial({
      color: 0xebf8ff,
      transparent: true,
      opacity: 0.30,
    });

    this.crystalHeartMat = new THREE.MeshBasicMaterial({
      color: 0x88ebff,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // V13 3-Tone Stained-Crystal Cathedral Gate & Theatre Curtain Physical Refracting Glass Palette!
    this.gateGlassMatA = new THREE.MeshPhysicalMaterial({
      color: 0x9ce8ff,
      attenuationColor: new THREE.Color('#1892e0'),
      attenuationDistance: 1.4,
      emissive: new THREE.Color('#0c4c80'),
      emissiveIntensity: 0.22,
      transmission: 0.86,
      ior: 1.52,
      thickness: 0.48,
      dispersion: 3.0,
      iridescence: 0.30,
      roughness: 0.045,
      metalness: 0.05,
      clearcoat: 1.0,
      envMapIntensity: 2.8,
      transparent: false,
      opacity: 1.0,
      flatShading: true,
      side: THREE.FrontSide,
    });
    this.gateGlassMatB = new THREE.MeshPhysicalMaterial({
      color: 0xff628c,
      attenuationColor: new THREE.Color('#c80c40'),
      attenuationDistance: 1.15,
      emissive: new THREE.Color('#6a0826'),
      emissiveIntensity: 0.28,
      transmission: 0.82,
      ior: 1.54,
      thickness: 0.52,
      dispersion: 2.8,
      iridescence: 0.26,
      roughness: 0.045,
      metalness: 0.06,
      clearcoat: 1.0,
      envMapIntensity: 2.8,
      transparent: false,
      opacity: 1.0,
      flatShading: true,
      side: THREE.FrontSide,
    });
    this.gateGlassMatDeep = new THREE.MeshPhysicalMaterial({
      color: 0xa8284e,
      attenuationColor: new THREE.Color('#56041c'),
      attenuationDistance: 0.85,
      emissive: new THREE.Color('#340414'),
      emissiveIntensity: 0.20,
      transmission: 0.74,
      ior: 1.54,
      thickness: 0.56,
      dispersion: 2.4,
      roughness: 0.055,
      metalness: 0.08,
      clearcoat: 1.0,
      envMapIntensity: 2.7,
      transparent: false,
      opacity: 1.0,
      flatShading: true,
      side: THREE.FrontSide,
    });

    this.shaftMat = new THREE.MeshBasicMaterial({
      map: this.lightShaftTex,
      color: 0x88d4ff,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.bgCrystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x4a82a8,
      roughness: 0.12,
      metalness: 0.30,
      clearcoat: 0.95,
      envMapIntensity: 2.2,
      transparent: true,
      opacity: 0.36,
      flatShading: true,
    });

    // Precision Industrial-Design Glass & Titanium Geometries!
    this.steleGeo = createBeveledSteleGeometry(0.68, 1.56, 0.22);
    this.steleEdgesGeo = new THREE.EdgesGeometry(this.steleGeo, 20);
    // Upgraded 16-sided refined concentric architectural crystal ring + sleek outer titanium cradle!
    this.haloRingGeo = new THREE.TorusGeometry(0.74, 0.088, 8, 16);
    this.haloRingEdgesGeo = new THREE.EdgesGeometry(this.haloRingGeo, 22);
    this.haloOuterCradleGeo = new THREE.TorusGeometry(0.86, 0.022, 6, 24);
    this.doorLeafGeo = createBeveledSteleGeometry(0.56, 1.72, 0.14);
    this.doorLeafEdgesGeo = new THREE.EdgesGeometry(this.doorLeafGeo, 20);
    // Upgraded 4 separate tapered crystal turbine blades + machined rotary hub (ZERO overlap / Z-fighting!)
    this.turbineBladeGeo = createTurbineBladeGeometry();
    this.turbineBladeEdgesGeo = new THREE.EdgesGeometry(this.turbineBladeGeo, 20);
    this.spinnerHubGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.18, 16);
    this.spinnerCollarGeo = new THREE.TorusGeometry(0.25, 0.026, 8, 20);
    this.spinnerGemGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.arrayPipeGeo = createBeveledSteleGeometry(0.38, 1.0, 0.18);
    this.arrayPipeEdgesGeo = new THREE.EdgesGeometry(this.arrayPipeGeo, 20);
    this.diamondGeo = new THREE.OctahedronGeometry(0.58, 0);
    this.diamondEdgesGeo = new THREE.EdgesGeometry(this.diamondGeo, 14);
    // Sleek low-profile circular machined dark-titanium discs (20% trimmer — ZERO chunky hexagons!)
    this.pedestalGeo = new THREE.CylinderGeometry(0.41, 0.47, 0.14, 24);
    this.pedestalRingGeo = new THREE.PlaneGeometry(1.18, 1.18);
    this.shardGeo = createCrystalShardGeometry();
    this.poolGeo = new THREE.PlaneGeometry(2.2, 2.6);

    // =========================================================================
    // HERO LIQUID-CHROME STEEL SPHERE (Rich Gunmetal-Chrome Mirror Curvature — ZERO White Blur!)
    // =========================================================================
    this.marbleGroup = new THREE.Group();
    this.marbleChromeMat = new THREE.MeshPhysicalMaterial({
      color: 0x98b0c8, // Rich dark-silver gunmetal chrome so reflections pop with liquid-metal luxury!
      roughness: 0.04,
      metalness: 0.97,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      emissive: new THREE.Color('#0a2842'),
      emissiveIntensity: 0.16,
      envMapIntensity: 3.3,
    });
    this.marbleMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_R3D * 1.12, 36, 28), this.marbleChromeMat);
    this.marbleMesh.castShadow = true;
    this.marbleGroup.add(this.marbleMesh);

    // Single Precision Machined Equatorial Energy Seam (crisp Swiss detail — ZERO scribbled white ball!)
    this.coreFissureMat = new THREE.MeshStandardMaterial({
      color: 0x90e8ff,
      emissive: new THREE.Color('#3ecbff'),
      emissiveIntensity: 0.30,
      roughness: 0.14,
      metalness: 0.45,
    });
    const fissureGeo = new THREE.TorusGeometry(MARBLE_R3D * 1.132, 0.013, 8, 40);
    this.fissureEq = new THREE.Mesh(fissureGeo, this.coreFissureMat);
    this.fissureEq.rotation.x = Math.PI * 0.5;
    this.marbleGroup.add(this.fissureEq);

    // Whisper-subtle outer Fresnel sheen (never obscures dark chrome solidity!)
    this.overchargeAuraMat = new THREE.MeshBasicMaterial({
      color: 0xffd274,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.overchargeAura = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_R3D * 1.32, 24, 18), this.overchargeAuraMat);
    this.marbleGroup.add(this.overchargeAura);

    // Hair-Fine Swiss Horology Counter-Rotating Orbital Rings (`0.009m` & `0.0075m` — half thickness!)
    this.gyroRingMat = new THREE.MeshStandardMaterial({
      color: 0xd8f4ff,
      emissive: new THREE.Color('#66d8ff'),
      emissiveIntensity: 0.85,
      metalness: 0.88,
      roughness: 0.10,
    });
    this.gyroRing = new THREE.Mesh(new THREE.TorusGeometry(MARBLE_R3D * 1.44, 0.0095, 8, 40), this.gyroRingMat);
    this.gyroRing.rotation.x = Math.PI * 0.38;
    this.marbleGroup.add(this.gyroRing);

    this.gyroRing2Mat = new THREE.MeshStandardMaterial({
      color: 0xffdce8,
      emissive: new THREE.Color('#ff4478'),
      emissiveIntensity: 1.05,
      metalness: 0.86,
      roughness: 0.10,
      transparent: true,
      opacity: 0.0,
    });
    this.gyroRing2 = new THREE.Mesh(new THREE.TorusGeometry(MARBLE_R3D * 1.60, 0.0075, 8, 40), this.gyroRing2Mat);
    this.gyroRing2.rotation.x = -Math.PI * 0.34;
    this.marbleGroup.add(this.gyroRing2);

    this.ballLight = new THREE.PointLight(0x88e4ff, 2.6, 13.5, 1.6);
    this.ballLight.position.set(0, 0.35, 0.25);
    this.marbleGroup.add(this.ballLight);
    this.scene.add(this.marbleGroup);

    this.marblePoolMat = new THREE.MeshBasicMaterial({
      map: this.specPoolTex,
      color: 0x76d8ff,
      transparent: true,
      opacity: 0.40,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.marblePoolMesh = new THREE.Mesh(this.poolGeo, this.marblePoolMat);
    this.marblePoolMesh.rotation.x = -Math.PI / 2;
    this.scene.add(this.marblePoolMesh);

    this.mainRibbon = createRibbonMesh(28, 0.30, 0x8ce8ff);
    this.scene.add(this.mainRibbon.mesh);

    // =========================================================================
    // MULTI-BALL ACT III-A COMPANION ORB (1 -> 2 Pure Liquid Rose-Chrome Sphere!)
    // =========================================================================
    this.compGroup = new THREE.Group();
    this.compChromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6b4c4,
      roughness: 0.04,
      metalness: 0.96,
      clearcoat: 1.0,
      emissive: new THREE.Color('#7a0c32'),
      emissiveIntensity: 0.32,
      envMapIntensity: 3.2,
    });
    this.compMesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_R3D * 0.92, 28, 20), this.compChromeMat);
    this.compMesh.castShadow = true;
    this.compGroup.add(this.compMesh);
    this.compRing = new THREE.Mesh(new THREE.TorusGeometry(MARBLE_R3D * 1.28, 0.008, 8, 36), this.gyroRing2Mat);
    this.compGroup.add(this.compRing);
    this.compLight = new THREE.PointLight(0xff346c, 1.65, 9.5, 1.8);
    this.compGroup.add(this.compLight);
    this.compGroup.visible = false;
    this.scene.add(this.compGroup);

    this.compRibbon = createRibbonMesh(24, 0.22, 0xff5488);
    this.compRibbon.mesh.visible = false;
    this.scene.add(this.compRibbon.mesh);

    // =========================================================================
    // MULTI-BALL ACT III-B LEMNISCATE (∞) B3 BRAID GOLDEN ORBS (Solar Gold + Molten Rose-Amber + 38-Segment Sweeping Braid Tails!)
    // =========================================================================
    this.wingmen = [];
    this.wingChromeMatA = new THREE.MeshPhysicalMaterial({
      color: 0xf4cf7e,
      roughness: 0.032,
      metalness: 0.97,
      clearcoat: 1.0,
      emissive: new THREE.Color('#96560c'),
      emissiveIntensity: 0.30,
      envMapIntensity: 3.6,
    });
    this.wingChromeMatB = new THREE.MeshPhysicalMaterial({
      color: 0xf0aa78,
      roughness: 0.032,
      metalness: 0.97,
      clearcoat: 1.0,
      emissive: new THREE.Color('#8e2c14'),
      emissiveIntensity: 0.30,
      envMapIntensity: 3.6,
    });
    for (const side of [-1, 1]) {
      const wg = new THREE.Group();
      const wm = new THREE.Mesh(
        new THREE.SphereGeometry(MARBLE_R3D * 0.78, 28, 20),
        side < 0 ? this.wingChromeMatA : this.wingChromeMatB
      );
      wm.castShadow = true;
      wg.add(wm);
      wg.visible = false;
      this.scene.add(wg);

      // 28-segment crisp ballistic ricochet ribbon (traces sharp V-corner Newtonian bounce arcs across the cathedral!)
      const ribbon = createRibbonMesh(28, 0.21, side < 0 ? 0xffcf64 : 0xff9454);
      ribbon.mesh.visible = false;
      this.scene.add(ribbon.mesh);

      // Dedicated wet-floor golden ripple ring blooming crisply whenever a wingman rebounds off the obsidian floor!
      const bounceRingMat = new THREE.MeshBasicMaterial({
        map: this.softRippleTex,
        color: side < 0 ? 0xffd670 : 0xff9a5c,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bounceRing = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), bounceRingMat);
      bounceRing.rotation.x = -Math.PI / 2;
      bounceRing.visible = false;
      this.scene.add(bounceRing);

      this.wingmen.push({
        side,
        group: wg,
        ribbon,
        bounceRing,
        bounceRingMat,
        ribbonTint: new THREE.Color(side < 0 ? '#ffd26a' : '#ff9858'),
      });
    }

    // REAL Deterministic 3D Crystal-Glass Shatter Shard Pool (16 concurrent bursts × 18 optical splinters — supports independent 3-orb split-column demolition!)
    this.shatterBurstSlots = [];
    const softShockGeo = new THREE.PlaneGeometry(1.5, 1.5);
    for (let s = 0; s < 16; s++) {
      const shards = [];
      for (let p = 0; p < 18; p++) {
        const sm = new THREE.MeshPhysicalMaterial({
          color: 0x9ceeff,
          emissive: new THREE.Color('#145a8c'),
          emissiveIntensity: 0.20,
          roughness: 0.035,
          metalness: 0.24,
          iridescence: 0.85,
          iridescenceIOR: 1.48,
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          envMapIntensity: 3.6,
          transparent: true,
          opacity: 0.78,
          flatShading: true,
          side: THREE.DoubleSide,
        });
        const sp = new THREE.Mesh(this.shardGeo, sm);
        sp.visible = false;
        this.scene.add(sp);
        shards.push({ mesh: sp, mat: sm });
      }
      const ringMat = new THREE.MeshBasicMaterial({
        map: this.softRippleTex,
        color: 0x9ef0ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(softShockGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.scene.add(ring);
      this.shatterBurstSlots.push({ shards, ring, ringMat });
    }

    // Dedicated COLOSSAL Climax & Finale Cathedral Crystal Gate Explosion Pool (48 oversized ruby/diamond/gold slabs!)
    this.gateBurstShards = [];
    for (let p = 0; p < 48; p++) {
      const isCrimson = p % 2 === 0;
      const sm = new THREE.MeshPhysicalMaterial({
        color: isCrimson ? 0xff346c : 0xc6f2ff,
        emissive: new THREE.Color(isCrimson ? '#820a30' : '#14588a'),
        emissiveIntensity: 0.32,
        roughness: 0.035,
        metalness: 0.30,
        clearcoat: 1.0,
        envMapIntensity: 3.6,
        transparent: true,
        opacity: 0.82,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      const sp = new THREE.Mesh(this.shardGeo, sm);
      sp.visible = false;
      this.scene.add(sp);
      this.gateBurstShards.push({ mesh: sp, mat: sm, isCrimson });
    }

    // True World-Space 3D Parallax Midnight Silver Rain (100% decoupled from ball bounce — streaks genuinely rush past lens!)
    this.rainPool = [];
    const rainGeo = new THREE.BoxGeometry(0.013, 0.74, 0.013);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xaadfff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 110; i++) {
      const rm = new THREE.Mesh(rainGeo, this.rainMat);
      rm.rotation.z = -0.09;
      this.scene.add(rm);
      this.rainPool.push({
        mesh: rm,
        wx0: (hashRand(i * 17.3 + 1) - 0.5) * 18.0,
        wy0: hashRand(i * 29.7 + 2) * 22.0,
        wz0: hashRand(i * 41.1 + 3) * 32.0,
        spd: 14.5 + hashRand(i * 11.9 + 4) * 7.5,
      });
    }

    // True World-Space 3D Parallax Cinema Soft-Bokeh Golden Ash Embers (ZERO hard square cubes, ZERO ball-locked sticking!)
    this.emberPool = [];
    const emberGeo = new THREE.PlaneGeometry(1.0, 1.0);
    for (let i = 0; i < 92; i++) {
      const isWarmAmber = i % 3 === 0;
      const emMat = new THREE.MeshBasicMaterial({
        map: this.emberBokehTex,
        color: isWarmAmber ? 0xffae46 : 0xffe49e,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const em = new THREE.Mesh(emberGeo, emMat);
      em.visible = false;
      this.scene.add(em);
      const baseSize = 0.09 + Math.pow(hashRand(i * 19.7 + 5), 1.8) * 0.22; // Layered delicate sparks + soft foreground bokeh!
      this.emberPool.push({
        mesh: em,
        mat: emMat,
        wx0: (hashRand(i * 31.1 + 6) - 0.5) * 20.0,
        wy0: hashRand(i * 47.3 + 7) * 16.0,
        wz0: hashRand(i * 53.9 + 8) * 36.0,
        riseSpd: 0.65 + hashRand(i * 13.7 + 9) * 1.15,
        driftAmp: 0.35 + hashRand(i * 23.3 + 10) * 0.55,
        driftFreq: 0.55 + hashRand(i * 7.1 + 11) * 0.65,
        twinkleFreq: 2.2 + hashRand(i * 37.9 + 12) * 3.4,
        baseSize,
        phase: i * 1.37,
      });
    }

    this.distantCathedral = this.buildDistantCathedralSilhouette();
    this.scene.add(this.distantCathedral);

    this.plan = null;
    this.planGroup = null;
    this.spineSamples = [];
    this.platformEntries = [];
    this.climaxGates = [];
    this.archEntries = [];
    this.pierEntries = [];
    this.bgCrystalEntries = [];
    this.compPyramidEntries = [];
    this.dawnBraidGems = [];
    this.dawnRicochetTracks = [];
    this.hudSubtitle = null;
    this.hudCombo = null;
    this.clipBadgeMesh = null;
  }

  /** Subtle Moody Distant Neo-Gothic Cathedral Silhouette with Backlit Rose Window. */
  buildDistantCathedralSilhouette() {
    const group = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x101c2d,
      roughness: 0.65,
      metalness: 0.25,
    });

    for (const sx of [-4.6, 4.6]) {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.2, 34, 3.2), stoneMat);
      shaft.position.set(sx, 17, 0);
      group.add(shaft);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 14, 4), stoneMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(sx, 41, 0);
      group.add(spire);
    }

    const nave = new THREE.Mesh(new THREE.BoxGeometry(7.2, 26, 3.6), stoneMat);
    nave.position.set(0, 13, 0.4);
    group.add(nave);

    const centralSpire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 16, 4), stoneMat);
    centralSpire.rotation.y = Math.PI / 4;
    centralSpire.position.set(0, 34, 0.4);
    group.add(centralSpire);

    const roseRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.85, 12), this.lancetGlowMat);
    roseRing.position.set(0, 21.5, 2.25);
    group.add(roseRing);

    const roseCore = new THREE.Mesh(new THREE.CircleGeometry(0.62, 12), this.lancetGlowMat);
    roseCore.position.set(0, 21.5, 2.24);
    group.add(roseCore);

    for (const sx of [-4.6, -1.6, 1.6, 4.6]) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.2, 0.12), this.lancetGlowMat);
      slit.position.set(sx, 14.5, 2.25);
      group.add(slit);
    }

    return group;
  }

  buildCorridorSpine(plan) {
    const nodes = plan.obstacles || [];
    if (nodes.length < 2) return [];

    const rawPts = [];
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const firstYaw = first.yaw || 0;
    const lastYaw = last.yaw || 0;
    const fCX = first.corridorX ?? first.wx;
    const lCX = last.corridorX ?? last.wx;

    for (let k = 4; k >= 1; k--) {
      rawPts.push(new THREE.Vector3(
        fCX - Math.sin(firstYaw) * (k * 4.5),
        first.wy - 0.34 + k * 0.50,
        first.wz + Math.cos(firstYaw) * (k * 4.5)
      ));
    }

    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      const cx = nd.corridorX ?? nd.wx;
      rawPts.push(new THREE.Vector3(cx, nd.wy - 0.34, nd.wz));
      if (i < nodes.length - 1) {
        const nxt = nodes[i + 1];
        const distZ = Math.abs(nxt.wz - nd.wz);
        if (distZ > 7.5) {
          const steps = Math.min(6, Math.ceil(distZ / 3.5));
          for (let s = 1; s < steps; s++) {
            const u = s / steps;
            const nCX = nxt.corridorX ?? nxt.wx;
            const bp = plan.evaluateBall(nd.time + (nxt.time - nd.time) * u);
            const yEst = Math.min(
              nd.wy + (nxt.wy - nd.wy) * u - 0.34,
              bp.y - MARBLE_R3D - 0.28
            );
            rawPts.push(new THREE.Vector3(cx + (nCX - cx) * u, yEst, nd.wz + (nxt.wz - nd.wz) * u));
          }
        }
      }
    }

    for (let k = 1; k <= 6; k++) {
      rawPts.push(new THREE.Vector3(
        lCX + Math.sin(lastYaw) * (k * 4.5),
        last.wy - 0.34 - k * 0.32,
        last.wz - Math.cos(lastYaw) * (k * 4.5)
      ));
    }

    const smPts = rawPts.map((p) => p.clone());
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < smPts.length - 1; i++) {
        smPts[i].x = smPts[i - 1].x * 0.25 + smPts[i].x * 0.50 + smPts[i + 1].x * 0.25;
        smPts[i].y = smPts[i - 1].y * 0.25 + smPts[i].y * 0.50 + smPts[i + 1].y * 0.25;
      }
    }

    const curve = new THREE.CatmullRomCurve3(smPts, false, 'centripetal', 0.4);
    const totalLen = curve.getLength();
    const numSamples = Math.max(40, Math.min(2400, Math.round(totalLen / 1.9)));
    const up = new THREE.Vector3(0, 1, 0);
    const samples = [];

    for (let i = 0; i <= numSamples; i++) {
      const u = i / numSamples;
      const p = curve.getPoint(u);
      const t = curve.getTangent(u).normalize();
      const right = new THREE.Vector3().crossVectors(t, up).normalize();
      const yaw = Math.atan2(t.x, -t.z);
      samples.push({ pos: p, tan: t, right, yaw, dist: u * totalLen });
    }
    return samples;
  }

  sampleRoadAtZ(z) {
    const arr = this.spineSamples;
    if (!arr || arr.length === 0) return { x: 0, y: 0, yaw: 0 };
    if (z >= arr[0].pos.z) return { x: arr[0].pos.x, y: arr[0].pos.y, yaw: arr[0].yaw };
    const last = arr[arr.length - 1];
    if (z <= last.pos.z) return { x: last.pos.x, y: last.pos.y, yaw: last.yaw };

    let lo = 0;
    let hi = arr.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid].pos.z > z) lo = mid;
      else hi = mid;
    }
    const a = arr[lo];
    const b = arr[hi];
    const span = a.pos.z - b.pos.z;
    const u = span > 1e-4 ? clamp((a.pos.z - z) / span, 0, 1) : 0;
    return {
      x: a.pos.x + (b.pos.x - a.pos.x) * u,
      y: a.pos.y + (b.pos.y - a.pos.y) * u,
      yaw: a.yaw + (b.yaw - a.yaw) * u,
    };
  }

  buildMirrorStoneCorridor(samples) {
    const group = new THREE.Group();
    if (samples.length < 2) return group;

    const halfW = 3.45;
    const n = samples.length;

    const topPos = new Float32Array(n * 2 * 3);
    const topNorm = new Float32Array(n * 2 * 3);
    const topUv = new Float32Array(n * 2 * 2);
    const topIdx = [];
    const sidePos = [];
    const sideIdx = [];
    const leftEdgePts = [];
    const rightEdgePts = [];
    const leftCurbPts = [];
    const rightCurbPts = [];

    for (let i = 0; i < n; i++) {
      const s = samples[i];
      const pL = s.pos.clone().addScaledVector(s.right, -halfW);
      const pR = s.pos.clone().addScaledVector(s.right, halfW);

      topPos[i * 6 + 0] = pL.x; topPos[i * 6 + 1] = pL.y; topPos[i * 6 + 2] = pL.z;
      topPos[i * 6 + 3] = pR.x; topPos[i * 6 + 4] = pR.y; topPos[i * 6 + 5] = pR.z;
      topNorm[i * 6 + 0] = 0; topNorm[i * 6 + 1] = 1; topNorm[i * 6 + 2] = 0;
      topNorm[i * 6 + 3] = 0; topNorm[i * 6 + 4] = 1; topNorm[i * 6 + 5] = 0;
      const vCoord = s.dist * 0.14;
      topUv[i * 4 + 0] = 0; topUv[i * 4 + 1] = vCoord;
      topUv[i * 4 + 2] = 1; topUv[i * 4 + 3] = vCoord;

      if (i < n - 1) {
        const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
        topIdx.push(a, b, d, a, d, c);
      }

      const pLB = pL.clone().addScaledVector(s.right, 0.35).add(new THREE.Vector3(0, -1.15, 0));
      const pRB = pR.clone().addScaledVector(s.right, -0.35).add(new THREE.Vector3(0, -1.15, 0));
      sidePos.push(pL.x, pL.y, pL.z, pLB.x, pLB.y, pLB.z, pRB.x, pRB.y, pRB.z, pR.x, pR.y, pR.z);
      if (i < n - 1) {
        const o0 = i * 4, o1 = (i + 1) * 4;
        sideIdx.push(o0 + 0, o0 + 1, o1 + 1, o0 + 0, o1 + 1, o1 + 0);
        sideIdx.push(o0 + 2, o0 + 3, o1 + 3, o0 + 2, o1 + 3, o1 + 2);
        sideIdx.push(o0 + 1, o0 + 2, o1 + 2, o0 + 1, o1 + 2, o1 + 1);
      }

      leftEdgePts.push(s.pos.clone().addScaledVector(s.right, -(halfW - 0.12)).add(new THREE.Vector3(0, 0.05, 0)));
      rightEdgePts.push(s.pos.clone().addScaledVector(s.right, +(halfW - 0.12)).add(new THREE.Vector3(0, 0.05, 0)));
      leftCurbPts.push(s.pos.clone().addScaledVector(s.right, -(halfW + 0.18)).add(new THREE.Vector3(0, 0.16, 0)));
      rightCurbPts.push(s.pos.clone().addScaledVector(s.right, +(halfW + 0.18)).add(new THREE.Vector3(0, 0.16, 0)));
    }

    const topGeo = new THREE.BufferGeometry();
    topGeo.setAttribute('position', new THREE.BufferAttribute(topPos, 3));
    topGeo.setAttribute('normal', new THREE.BufferAttribute(topNorm, 3));
    topGeo.setAttribute('uv', new THREE.BufferAttribute(topUv, 2));
    topGeo.setIndex(topIdx);
    topGeo.computeVertexNormals();
    const topMesh = new THREE.Mesh(topGeo, this.floorMat);
    topMesh.receiveShadow = true;
    topMesh.userData = { disposeGeo: true };
    this.floorTopMesh = topMesh;
    group.add(topMesh);

    const sideGeo = new THREE.BufferGeometry();
    sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
    sideGeo.setIndex(sideIdx);
    sideGeo.computeVertexNormals();
    const sideMesh = new THREE.Mesh(sideGeo, this.monolithStoneMat);
    sideMesh.userData = { disposeGeo: true };
    group.add(sideMesh);

    const chunkStep = 80;
    for (let start = 0; start < n - 1; start += chunkStep) {
      const end = Math.min(n, start + chunkStep + 2);
      const segs = Math.max(8, (end - start) * 2);
      for (const pts of [leftEdgePts.slice(start, end), rightEdgePts.slice(start, end)]) {
        if (pts.length < 2) continue;
        const rGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, 0.026, 6, false);
        const rMesh = new THREE.Mesh(rGeo, this.hairlineAccentMat);
        rMesh.userData = { disposeGeo: true };
        group.add(rMesh);
      }
      for (const pts of [leftCurbPts.slice(start, end), rightCurbPts.slice(start, end)]) {
        if (pts.length < 2) continue;
        const cGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, 0.24, 4, false);
        const cMesh = new THREE.Mesh(cGeo, this.darkTitaniumMat);
        cMesh.userData = { disposeGeo: true };
        group.add(cMesh);
      }
    }

    return group;
  }

  /** Build Suspended Monument-Valley Style Glass Stepping-Plate Bridge (ZERO bright white noodle tubes!). */
  buildGlassBridgeMesh(bridge) {
    const group = new THREE.Group();
    const { p0, p1, p2, p3 } = bridge;
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(p0.x, p0.y, p0.z),
      new THREE.Vector3(p1.x, p1.y, p1.z),
      new THREE.Vector3(p2.x, p2.y, p2.z),
      new THREE.Vector3(p3.x, p3.y, p3.z)
    );
    const len = curve.getLength();
    const stepCount = Math.max(5, Math.min(11, Math.round(len / 1.35)));
    const frameGeo = new THREE.BoxGeometry(0.92, 0.045, 0.34);
    const glassGeo = new THREE.BoxGeometry(0.80, 0.032, 0.24);
    const trimGeo = new THREE.BoxGeometry(0.035, 0.025, 0.30);

    for (let k = 1; k < stepCount; k++) {
      const u = k / stepCount;
      const p = curve.getPoint(u);
      const tan = curve.getTangent(u).normalize();
      const plate = new THREE.Group();
      plate.position.set(p.x, p.y - 0.03, p.z);
      plate.rotation.y = Math.atan2(tan.x, tan.z);

      const frame = new THREE.Mesh(frameGeo, this.darkTitaniumMat);
      const inlay = new THREE.Mesh(glassGeo, this.crystalSecondaryMat);
      inlay.position.y = 0.015;
      plate.add(frame, inlay);

      for (const sx of [-0.45, 0.45]) {
        const tick = new THREE.Mesh(trimGeo, this.bridgeAccentMat);
        tick.position.set(sx, 0.012, 0);
        plate.add(tick);
      }
      if (k === 1) {
        frame.userData = { disposeGeo: true };
        inlay.userData = { disposeGeo: true };
        plate.children[2].userData = { disposeGeo: true };
      }
      group.add(plate);
    }
    return group;
  }

  buildMonumentalCathedralArch(isClimaxAccent = false) {
    const group = new THREE.Group();
    const spanX = 4.75;
    const colH = 8.4;

    const pierGeo = new THREE.BoxGeometry(1.15, colH + 14, 1.55);
    const buttressGeo = new THREE.BoxGeometry(0.42, colH + 6, 2.25);
    const veinGeo = new THREE.BoxGeometry(0.06, colH + 1.5, 0.08);
    for (const sgn of [-1, 1]) {
      const pier = new THREE.Mesh(pierGeo, this.monolithStoneMat);
      pier.position.set(sgn * spanX, (colH - 14) * 0.5, 0);
      group.add(pier);

      const butt = new THREE.Mesh(buttressGeo, this.darkTitaniumMat);
      butt.position.set(sgn * (spanX + 0.65), (colH - 6) * 0.5, 0);
      group.add(butt);

      const vein = new THREE.Mesh(veinGeo, isClimaxAccent ? this.lancetGlowMat : this.hairlineAccentMat);
      vein.position.set(sgn * (spanX - 0.60), colH * 0.5, 0.52);
      group.add(vein);
    }

    const ribLen = 6.3;
    const ribGeo = new THREE.BoxGeometry(0.88, ribLen, 1.35);
    const ribVeinGeo = new THREE.BoxGeometry(0.06, ribLen * 0.94, 0.08);
    for (const sgn of [-1, 1]) {
      const rib = new THREE.Mesh(ribGeo, this.monolithStoneMat);
      rib.position.set(sgn * (spanX * 0.52), colH + 1.55, 0);
      rib.rotation.z = sgn * 0.72;
      group.add(rib);

      const rVein = new THREE.Mesh(ribVeinGeo, this.hairlineAccentMat);
      rVein.position.set(sgn * (spanX * 0.52 - 0.36), colH + 1.32, 0.48);
      rVein.rotation.z = sgn * 0.72;
      group.add(rVein);
    }

    const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), this.darkTitaniumMat);
    keystone.scale.set(0.8, 1.4, 0.9);
    keystone.position.set(0, colH + 3.4, 0);
    group.add(keystone);

    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 13.5), this.shaftMat);
    shaft.position.set(0.4, colH * 0.55, -0.35);
    shaft.rotation.z = -0.18;
    group.add(shaft);

    return group;
  }

  buildMonolithPier(seed) {
    const group = new THREE.Group();
    const h = 24 + (seed % 5) * 4.5;
    const w = 1.65 + (seed % 3) * 0.35;
    const d = 2.1 + (seed % 4) * 0.45;

    const mainCol = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.monolithStoneMat);
    mainCol.position.set(0, h * 0.5 - 12, 0);
    group.add(mainCol);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, h * 0.85, d * 1.18), this.darkTitaniumMat);
    fin.position.set(0, h * 0.44 - 12, 0);
    group.add(fin);

    if (seed % 2 === 0) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.4, 0.14), this.lancetGlowMat);
      slit.position.set(0, 3.2 + (seed % 4) * 1.4, d * 0.52);
      group.add(slit);
    }
    return group;
  }

  /** Build Architectural Framed Gothic Stained-Crystal Cathedral Gate (`76.85s`) & 7-Pleated Crimson Theatre Curtain (`100.4s`)! */
  buildColossalClimaxCrystalGate(arch, isFinaleCurtain = false) {
    const group = new THREE.Group();

    if (isFinaleCurtain) {
      // Grand 7-Pleated Velvet-Ruby & Deep-Burgundy Glass Theatre Drapery Curtain hanging from an overhead Proscenium Beam!
      const proscenium = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.36, 0.56), this.darkTitaniumMat);
      proscenium.position.set(0, 5.55, 0);
      proscenium.userData = { disposeGeo: true };
      group.add(proscenium);

      const trimLine = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.045, 0.60), this.lancetGlowMat);
      trimLine.position.set(0, 5.36, 0);
      trimLine.userData = { disposeGeo: true };
      group.add(trimLine);

      for (let k = 0; k < 7; k++) {
        const u = k - 3;
        const px = u * 0.84;
        // Staggered depth & angled pleating like heavy theatre curtains!
        const pz = (k % 2 === 0 ? 0.16 : -0.14);
        const h = 5.35 - Math.abs(u) * 0.14;
        const mat = k % 2 === 0 ? this.gateGlassMatB : this.gateGlassMatDeep;
        const pGeo = createBeveledSteleGeometry(0.76, h, 0.12);
        const pleat = new THREE.Mesh(pGeo, mat);
        pleat.position.set(px, 0.05, pz);
        pleat.rotation.y = (k % 2 === 0 ? 1 : -1) * 0.18;
        pleat.userData = { disposeGeo: true };
        group.add(pleat);

        const eGeo = new THREE.EdgesGeometry(pGeo, 20);
        const pEdge = new THREE.LineSegments(eGeo, this.crystalEdgeSecondaryMat);
        pEdge.position.copy(pleat.position);
        pEdge.rotation.copy(pleat.rotation);
        pEdge.userData = { disposeGeo: true };
        group.add(pEdge);

        // Delicate metallic horizontal theatre curtain tie-bar accents
        for (const ty of [1.65, 3.65]) {
          const mull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.18), this.darkTitaniumMat);
          mull.position.set(px, ty, pz);
          mull.rotation.y = pleat.rotation.y;
          mull.userData = { disposeGeo: true };
          group.add(mull);
        }
      }
    } else {
      // Monumental 5-Lancet Gothic Stained-Crystal Cathedral Portal with Full Dark-Titanium Architectural Mullions & 3-Tone Glass!
      const lancets = [
        { x: -2.26, w: 0.92, h: 3.75, mat: this.gateGlassMatA },
        { x: -1.16, w: 1.00, h: 4.75, mat: this.gateGlassMatDeep },
        { x:  0.00, w: 1.16, h: 5.65, mat: this.gateGlassMatB },
        { x:  1.16, w: 1.00, h: 4.75, mat: this.gateGlassMatDeep },
        { x:  2.26, w: 0.92, h: 3.75, mat: this.gateGlassMatA },
      ];

      for (const ln of lancets) {
        const pGeo = createGothicLancetBladeGeometry(ln.w, ln.h, 0.16);
        const pane = new THREE.Mesh(pGeo, ln.mat);
        pane.position.set(ln.x, 0.0, 0);
        pane.userData = { disposeGeo: true };
        group.add(pane);

        const eGeo = new THREE.EdgesGeometry(pGeo, 20);
        const edges = new THREE.LineSegments(eGeo, this.crystalEdgePrimaryMat);
        edges.position.copy(pane.position);
        edges.userData = { disposeGeo: true };
        group.add(edges);

        // Architectural horizontal gothic iron transoms dividing each lancet into 3 stained-glass tiers!
        for (const ty of [1.25, 2.55]) {
          if (ty < ln.h - 0.8) {
            const transom = new THREE.Mesh(new THREE.BoxGeometry(ln.w + 0.06, 0.06, 0.24), this.darkTitaniumMat);
            transom.position.set(ln.x, ty, 0);
            transom.userData = { disposeGeo: true };
            group.add(transom);
          }
        }
      }

      // Vertical dark-titanium mullion ribs separating every lancet cleanly + luminous vertical filaments
      for (const mx of [-1.71, -0.59, 0.59, 1.71]) {
        const ribH = Math.abs(mx) < 1.0 ? 4.9 : 3.9;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, ribH, 0.28), this.darkTitaniumMat);
        rib.position.set(mx, ribH * 0.5, 0);
        rib.userData = { disposeGeo: true };
        group.add(rib);
      }

      // Central faceted crimson rose-diamond crystal framed inside a precision dark-titanium bezel!
      const coreGeo = new THREE.OctahedronGeometry(0.92, 0);
      const coreDiamond = new THREE.Mesh(coreGeo, this.gateGlassMatB);
      coreDiamond.scale.set(0.95, 1.42, 0.38);
      coreDiamond.position.set(0, 1.92, 0.16);
      coreDiamond.userData = { disposeGeo: true };
      group.add(coreDiamond);
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.032, 8, 24), this.darkTitaniumMat);
      coreRing.position.set(0, 1.92, 0.16);
      coreRing.userData = { disposeGeo: true };
      group.add(coreRing);
    }

    // Heavy Architectural Dark-Titanium Portal Jambs flanking left & right
    for (const sx of [-2.96, 2.96]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.5, 0.42), this.darkTitaniumMat);
      col.position.set(sx, 2.75, 0);
      col.userData = { disposeGeo: true };
      group.add(col);
      const lightVein = new THREE.Mesh(new THREE.BoxGeometry(0.04, 4.8, 0.08), this.lancetGlowMat);
      lightVein.position.set(sx - Math.sign(sx) * 0.15, 2.5, 0.18);
      lightVein.userData = { disposeGeo: true };
      group.add(lightVein);
    }

    const roadInfo = this.sampleRoadAtZ(arch.z);
    group.position.set(roadInfo.x, roadInfo.y + 0.02, arch.z);
    group.rotation.y = -(arch.yaw || roadInfo.yaw);

    return {
      arch,
      mesh: group,
      cx: roadInfo.x,
      cy: roadInfo.y + 1.85,
      cz: arch.z,
      floorY: roadInfo.y,
      isFinaleCurtain,
    };
  }

  /** Choose one of our 6 Distinct Architectural & Kinetic Glass Obstacle Families based on Musical Act & Beat Phrase! */
  chooseObstacleKind(obs, idx, climaxEvents) {
    // Find nearest climax event to align obstacle vocabulary cleanly to the 4 Acts!
    let relClimax = -999;
    for (const ev of climaxEvents) {
      const d = obs.time - ev.time;
      if (d >= -12.0 && d < 32.0) {
        relClimax = d;
        break;
      }
    }

    const isStrong = obs.mechKind === 'guzhengDeck' || obs.mechKind === 'archTrigger';

    // Act III-B (Dawn Tri-Orb Sweep: +9.2s..+15.5s after climax!) -> Wide 5-Column Crystal Organ Arrays & Spinners!
    if (relClimax >= 9.2 && relClimax < 15.6) {
      const pat = ['crystalArray', 'kineticSpinner', 'crystalArray', 'crystalRing', 'twinDoors'];
      return pat[idx % pat.length];
    }

    // Act III-A (Crimson Overdrive: 0s..+9.2s after climax) -> Dynamic Climax Architecture (Arrays, Spinners, Twin Doors, Rings!)
    if (relClimax >= 0 && relClimax < 9.2) {
      if (isStrong) return 'crystalArray';
      const pat = ['glassStele', 'kineticSpinner', 'twinDoors', 'crystalRing', 'glassStele', 'kineticSpinner'];
      return pat[idx % pat.length];
    }

    // Act II (Pre-Chorus Tension: -5.8s..0s before climax) -> Kinetic Spinners awaken + Twin Sliding Doors!
    if (relClimax >= -5.8 && relClimax < 0) {
      const pat = ['kineticSpinner', 'twinDoors', 'glassStele', 'crystalRing', 'kineticSpinner'];
      return pat[idx % pat.length];
    }

    // Act IV (Silver Rain Finale: +15.6s..+32s) -> Open Grand Floating Rings, Tall Steles & Twin Curtain Doors!
    if (relClimax >= 15.6) {
      const pat = ['crystalRing', 'glassStele', 'twinDoors', 'floatingDiamond', 'glassStele'];
      return pat[idx % pat.length];
    }

    // Act I (Victorian Mist Verse) -> Clean Smash-Hit Architectural Variety (ZERO monotonous triangles!)
    // Steles (~33%), Hollow Floating Rings (~25%), Twin Sliding Doors (~25%), Rare Floating Diamonds (~10%), Spinners (~7%)
    const verseCycle = [
      'glassStele',
      'crystalRing',
      'twinDoors',
      'glassStele',
      'crystalRing',
      'twinDoors',
      'glassStele',
      'floatingDiamond',
      'glassStele',
      'twinDoors',
      'crystalRing',
      'kineticSpinner',
    ];
    if (isStrong) return idx % 2 === 0 ? 'twinDoors' : 'crystalRing';
    return verseCycle[idx % verseCycle.length];
  }

  /** Build One Architectural / Kinetic Glass Obstacle from our 6-Family Smash-Hit Arsenal! */
  buildCrystalBeatEntry(obs, idx, climaxEvents) {
    const kind = this.chooseObstacleKind(obs, idx, climaxEvents);
    const isSecondary = idx % 2 === 1;
    const isStrong = kind === 'crystalArray' || kind === 'kineticSpinner' || obs.mechKind === 'guzhengDeck';
    const glassMat = isSecondary ? this.crystalSecondaryMat : this.crystalPrimaryMat;
    const altGlassMat = isSecondary ? this.crystalPrimaryMat : this.crystalSecondaryMat;
    const edgeMat = isSecondary ? this.crystalEdgeSecondaryMat : this.crystalEdgePrimaryMat;
    const altEdgeMat = isSecondary ? this.crystalEdgePrimaryMat : this.crystalEdgeSecondaryMat;

    const holder = new THREE.Group();
    holder.position.set(obs.wx, obs.wy, obs.wz);
    holder.rotation.y = -obs.yaw;

    // Sleek Low-Profile Circular Machined Dark-Titanium Disc + Soft Diffused Radial Ripple (ZERO chunky hexagons!)
    const ringMat = new THREE.MeshBasicMaterial({
      map: this.softRippleTex,
      color: isSecondary ? 0xdcf4ff : 0x86e8ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    let pedRing = null;
    if (kind !== 'floatingDiamond') {
      const ped = new THREE.Mesh(this.pedestalGeo, this.pedestalTopMat);
      ped.position.set(0, -0.07, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;
      holder.add(ped);

      pedRing = new THREE.Mesh(this.pedestalRingGeo, ringMat);
      pedRing.rotation.x = -Math.PI / 2;
      pedRing.position.set(0, 0.015, 0);
      holder.add(pedRing);
    }

    const prismGroup = new THREE.Group();
    let spinnerNode = null;
    let doorLeft = null;
    let doorRight = null;
    let floatingGem = null;
    let arrayCenterGroup = null;
    let arrayLeftWing = null;
    let arrayRightWing = null;
    let isDawnArray = false;
    let leftWingDt = 0;
    let rightWingDt = 0;

    if (kind === 'glassStele') {
      // ① V13 Baccarat Optical Crystal Stele: Solid Refracting Crystal Block (ior 1.54 + dispersion 3.4) enclosing a Machined Titanium Spine!
      const hScale = 0.78 + clamp(obs.pitchNorm ?? 0.5, 0.1, 1.0) * 0.62;
      const clampBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.30), this.darkTitaniumMat);
      clampBase.position.set(0, 0.11, 0);
      clampBase.castShadow = true;
      clampBase.userData = { disposeGeo: true };
      prismGroup.add(clampBase);

      const stele = new THREE.Mesh(this.steleGeo, glassMat);
      stele.scale.set(1.0, hScale, 1.0);
      stele.castShadow = true;
      prismGroup.add(stele);

      // Precision opaque internal titanium optical spine + subtle hairline filament (physically refracted & magnified through solid crystal!)
      const innerSpine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.24 * hScale, 0.05), this.darkTitaniumMat);
      innerSpine.position.set(0, 0.78 * hScale, 0);
      innerSpine.userData = { disposeGeo: true };
      prismGroup.add(innerSpine);

      const innerVein = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.16 * hScale, 0.062), this.bridgeAccentMat);
      innerVein.position.set(0, 0.78 * hScale, 0);
      innerVein.userData = { disposeGeo: true };
      prismGroup.add(innerVein);

      const edges = new THREE.LineSegments(this.steleEdgesGeo, edgeMat);
      edges.scale.set(1.003, hScale, 1.003);
      prismGroup.add(edges);

      // Brushed dark-titanium top cap bevel
      const capMetal = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.26), this.darkTitaniumMat);
      capMetal.position.set(0, 1.56 * hScale + 0.02, 0);
      capMetal.castShadow = true;
      capMetal.userData = { disposeGeo: true };
      prismGroup.add(capMetal);

    } else if (kind === 'crystalRing') {
      // ② Precision 16-Sided Concentric Architectural Crystal Ring inside Slim Dark-Titanium Mounting Cradle!
      const ringMesh = new THREE.Mesh(this.haloRingGeo, glassMat);
      ringMesh.position.set(0, 0.80, 0);
      prismGroup.add(ringMesh);

      const ringEdges = new THREE.LineSegments(this.haloRingEdgesGeo, edgeMat);
      ringEdges.position.copy(ringMesh.position);
      ringEdges.scale.setScalar(1.004);
      prismGroup.add(ringEdges);

      const outerCradle = new THREE.Mesh(this.haloOuterCradleGeo, this.darkTitaniumMat);
      outerCradle.position.copy(ringMesh.position);
      prismGroup.add(outerCradle);

      for (const sgn of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.075), this.darkTitaniumMat);
        post.position.set(sgn * 0.56, 0.14, 0);
        post.userData = { disposeGeo: true };
        prismGroup.add(post);
      }

    } else if (kind === 'twinDoors') {
      // ③ Precision Sci-Fi Sanctuary Twin Sliding Glass Blast Doors with Machined Top/Bottom Guide Tracks & Seam Glow!
      doorLeft = new THREE.Group();
      const lPane = new THREE.Mesh(this.doorLeafGeo, glassMat);
      const lEdge = new THREE.LineSegments(this.doorLeafEdgesGeo, edgeMat);
      const lTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.74, 0.20), this.darkTitaniumMat);
      lTrim.position.set(0.28, 0.87, 0);
      lTrim.userData = { disposeGeo: true };
      const lFoot = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.10, 0.22), this.darkTitaniumMat);
      lFoot.position.set(0, 0.05, 0);
      lFoot.userData = { disposeGeo: true };
      const lSeam = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.48, 0.21), this.bridgeAccentMat);
      lSeam.position.set(0.30, 0.88, 0);
      lSeam.userData = { disposeGeo: true };
      doorLeft.add(lPane, lEdge, lTrim, lFoot, lSeam);
      doorLeft.position.set(-0.78, 0, 0);
      prismGroup.add(doorLeft);

      doorRight = new THREE.Group();
      const rPane = new THREE.Mesh(this.doorLeafGeo, altGlassMat);
      const rEdge = new THREE.LineSegments(this.doorLeafEdgesGeo, altEdgeMat);
      const rTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.74, 0.20), this.darkTitaniumMat);
      rTrim.position.set(-0.28, 0.87, 0);
      rTrim.userData = { disposeGeo: true };
      const rFoot = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.10, 0.22), this.darkTitaniumMat);
      rFoot.position.set(0, 0.05, 0);
      rFoot.userData = { disposeGeo: true };
      const rSeam = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.48, 0.21), this.bridgeAccentMat);
      rSeam.position.set(-0.30, 0.88, 0);
      rSeam.userData = { disposeGeo: true };
      doorRight.add(rPane, rEdge, rTrim, rFoot, rSeam);
      doorRight.position.set(+0.78, 0, 0);
      prismGroup.add(doorRight);

    } else if (kind === 'kineticSpinner') {
      // ④ Precision Machined 4-Blade Tapered Crystal Turbine Mounted on Multi-Ring Dark-Titanium Bearing Hub (ZERO Z-fighting!)
      spinnerNode = new THREE.Group();
      spinnerNode.position.set(0, 0.94, 0);

      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2;
        const bHolder = new THREE.Group();
        bHolder.rotation.z = ang;
        const blade = new THREE.Mesh(this.turbineBladeGeo, b % 2 === 0 ? glassMat : altGlassMat);
        const bEdge = new THREE.LineSegments(this.turbineBladeEdgesGeo, b % 2 === 0 ? edgeMat : altEdgeMat);
        bEdge.scale.setScalar(1.003);
        const rootClamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.13), this.darkTitaniumMat);
        rootClamp.position.set(0.24, 0, 0);
        if (b === 0) rootClamp.userData = { disposeGeo: true };
        bHolder.add(blade, bEdge, rootClamp);
        spinnerNode.add(bHolder);
      }

      // Multi-ring machined titanium bearing hub + luminous jewel center axle
      const hubDrum = new THREE.Mesh(this.spinnerHubGeo, this.darkTitaniumMat);
      hubDrum.rotation.x = Math.PI / 2;
      const hubCollar = new THREE.Mesh(this.spinnerCollarGeo, this.pedestalTopMat);
      hubCollar.position.z = 0.08;
      const hubGem = new THREE.Mesh(this.spinnerGemGeo, this.bridgeAccentMat);
      hubGem.position.z = 0.11;
      spinnerNode.add(hubDrum, hubCollar, hubGem);
      prismGroup.add(spinnerNode);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.90, 12), this.darkTitaniumMat);
      mast.position.set(0, 0.45, -0.11);
      mast.castShadow = true;
      mast.userData = { disposeGeo: true };
      prismGroup.add(mast);

    } else if (kind === 'crystalArray') {
      // ⑤ V13.1 Independently Destructible 5-Column Crystal Organ-Pipe Array:
      // Center 3 pipes shattered by Hero Orb; Outer Left (-1.42m) & Outer Right (+1.42m) towers independently shattered by Lemniscate Golden Wingmen!
      for (const ev of climaxEvents) {
        const dC = obs.time - ev.time;
        if (dC >= 9.2 && dC <= 15.6) {
          isDawnArray = true;
          // Stagger outer-wing impact instants cleanly to match the V13.2 Keplerian braid Z-depth phase!
          const tau = dC - 9.25;
          const u = (tau - 0.26) * 3.05;
          const phi = u + 0.22 * Math.sin(2.0 * u);
          const zBias = Math.cos(phi);
          leftWingDt = clamp(-zBias * 0.12, -0.14, 0.14);
          rightWingDt = clamp(+zBias * 0.12, -0.14, 0.14);
          break;
        }
      }

      arrayCenterGroup = new THREE.Group();
      const centerManifold = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 0.34), this.darkTitaniumMat);
      centerManifold.position.set(0, 0.09, 0);
      centerManifold.castShadow = true;
      centerManifold.userData = { disposeGeo: true };
      arrayCenterGroup.add(centerManifold);

      const centerCols = [
        { x: -0.72, h: 1.38, alt: false },
        { x:  0.00, h: 1.08, alt: true },
        { x:  0.72, h: 1.38, alt: false },
      ];
      for (const col of centerCols) {
        const pipe = new THREE.Mesh(this.arrayPipeGeo, col.alt ? altGlassMat : glassMat);
        pipe.scale.set(1.0, col.h, 1.0);
        pipe.position.set(col.x, 0.08, 0);
        pipe.castShadow = true;
        arrayCenterGroup.add(pipe);

        const pEdge = new THREE.LineSegments(this.arrayPipeEdgesGeo, col.alt ? altEdgeMat : edgeMat);
        pEdge.scale.set(1.003, col.h, 1.003);
        pEdge.position.set(col.x, 0.08, 0);
        arrayCenterGroup.add(pEdge);
      }
      prismGroup.add(arrayCenterGroup);

      // Independent Outer Left Wing Tower (-1.42m)
      arrayLeftWing = new THREE.Group();
      const lClamp = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.34), this.darkTitaniumMat);
      lClamp.position.set(-1.42, 0.09, 0);
      lClamp.castShadow = true;
      lClamp.userData = { disposeGeo: true };
      const lPipe = new THREE.Mesh(this.arrayPipeGeo, altGlassMat);
      lPipe.scale.set(1.04, 1.88, 1.04);
      lPipe.position.set(-1.42, 0.08, 0);
      lPipe.castShadow = true;
      const lEdge = new THREE.LineSegments(this.arrayPipeEdgesGeo, altEdgeMat);
      lEdge.scale.set(1.044, 1.88, 1.044);
      lEdge.position.set(-1.42, 0.08, 0);
      arrayLeftWing.add(lClamp, lPipe, lEdge);
      prismGroup.add(arrayLeftWing);

      // Independent Outer Right Wing Tower (+1.42m)
      arrayRightWing = new THREE.Group();
      const rClamp = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.34), this.darkTitaniumMat);
      rClamp.position.set(+1.42, 0.09, 0);
      rClamp.castShadow = true;
      rClamp.userData = { disposeGeo: true };
      const rPipe = new THREE.Mesh(this.arrayPipeGeo, altGlassMat);
      rPipe.scale.set(1.04, 1.88, 1.04);
      rPipe.position.set(+1.42, 0.08, 0);
      rPipe.castShadow = true;
      const rEdge = new THREE.LineSegments(this.arrayPipeEdgesGeo, altEdgeMat);
      rEdge.scale.set(1.044, 1.88, 1.044);
      rEdge.position.set(+1.42, 0.08, 0);
      arrayRightWing.add(rClamp, rPipe, rEdge);
      prismGroup.add(arrayRightWing);

    } else {
      // ⑥ Rare (~8%) Pedestal-Free Floating Faceted Double-Pointed Diamond Gem!
      floatingGem = new THREE.Group();
      floatingGem.position.set(0, 0.82, 0);
      const gem = new THREE.Mesh(this.diamondGeo, glassMat);
      gem.scale.set(0.82, 1.38, 0.82);
      floatingGem.add(gem);

      const gEdge = new THREE.LineSegments(this.diamondEdgesGeo, edgeMat);
      gEdge.scale.set(0.83, 1.39, 0.83);
      floatingGem.add(gEdge);

      const core = new THREE.Mesh(this.spinnerGemGeo, this.crystalHeartMat);
      core.scale.set(1.1, 1.8, 1.1);
      floatingGem.add(core);
      prismGroup.add(floatingGem);
    }

    holder.add(prismGroup);

    const roadInfo = this.sampleRoadAtZ(obs.wz);
    const poolMat = new THREE.MeshBasicMaterial({
      map: this.specPoolTex,
      color: isSecondary ? 0x9cd2ff : 0x62d6ff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const poolMesh = new THREE.Mesh(this.poolGeo, poolMat);
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.set(obs.wx, roadInfo.y + 0.02, obs.wz);
    poolMesh.scale.set(kind === 'crystalArray' ? 1.55 : 0.76, 0.82, 1.0);

    return {
      obs,
      kind,
      mesh: holder,
      prismGroup,
      spinnerNode,
      doorLeft,
      doorRight,
      floatingGem,
      arrayCenterGroup,
      arrayLeftWing,
      arrayRightWing,
      isDawnArray,
      leftWingDt,
      rightWingDt,
      pedRing,
      ringMat,
      poolMesh,
      poolMat,
      floorY: roadInfo.y,
      baseY: obs.wy,
      isSecondary,
      isStrong,
      spinDir: idx % 2 === 0 ? 1 : -1,
      spinPhase: idx * 0.9,
      disposableMats: [ringMat, poolMat],
    };
  }

  setPlan(plan) {
    if (this.planGroup) {
      this.planGroup.traverse((obj) => {
        if (obj.userData?.disposeGeo && obj.geometry) obj.geometry.dispose();
        if (obj.userData?.disposeMat && obj.material) obj.material.dispose();
        if (Array.isArray(obj.userData?.disposableMats)) {
          obj.userData.disposableMats.forEach((m) => m.dispose());
        }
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
    if (this.hudCombo?.mesh) {
      this.hudScene.remove(this.hudCombo.mesh);
      this.hudCombo.tex?.dispose();
      this.hudCombo.mesh.geometry?.dispose();
      this.hudCombo.mesh.material?.dispose();
      this.hudCombo = null;
    }

    this.plan = plan;
    const stage = resolveStageProfile(plan.stage || STAGE_PROFILES['9:16']);
    this.stage = stage;

    this.renderer.setSize(stage.width, stage.height, false);
    this.cinemaPipeline.resize(stage.width, stage.height);
    this.camera.aspect = stage.width / stage.height;
    this.camera.updateProjectionMatrix();

    this.hudCamera.left = -stage.width * 0.5;
    this.hudCamera.right = stage.width * 0.5;
    this.hudCamera.top = stage.height * 0.5;
    this.hudCamera.bottom = -stage.height * 0.5;
    this.hudCamera.updateProjectionMatrix();

    this.planGroup = new THREE.Group();
    this.platformEntries = [];
    this.climaxGates = [];
    this.archEntries = [];
    this.pierEntries = [];
    this.bgCrystalEntries = [];
    this.compPyramidEntries = [];
    this.dawnBraidGems = [];
    this.dawnRicochetTracks = [];

    this.floorTopMesh = null;
    this.spineSamples = this.buildCorridorSpine(plan);
    this.planGroup.add(this.buildMirrorStoneCorridor(this.spineSamples));
    this.cinemaPipeline.setSsrSelects(this.floorTopMesh ? [this.floorTopMesh] : []);

    for (const br of plan.bridges3d || []) {
      this.planGroup.add(this.buildGlassBridgeMesh(br));
    }

    // 3. 6-Family Diverse Architectural & Kinetic Glass Obstacles!
    const obstacles = plan.obstacles || [];
    const climaxEvents = plan.climaxEvents || [];
    for (let i = 0; i < obstacles.length; i++) {
      const entry = this.buildCrystalBeatEntry(obstacles[i], i, climaxEvents);
      entry.mesh.userData.disposableMats = entry.disposableMats;
      this.planGroup.add(entry.mesh);
      this.planGroup.add(entry.poolMesh);
      this.platformEntries.push(entry);
    }

    // 4. Colossal Stained-Crystal Cathedral Gates at EVERY Climax Event (`76.85s`) + Finale Crimson Curtain Gate (`+23.4s`!)
    for (const arch of plan.archways || []) {
      if (arch.isClimaxPortal) {
        const gate = this.buildColossalClimaxCrystalGate(arch, false);
        this.planGroup.add(gate.mesh);
        this.climaxGates.push(gate);

        // Place a grand Crimson Curtain Finale Gate ~23.4s after climax (theatrical crimson curtain drop!)
        const finaleT = arch.time + 23.4;
        if (finaleT < plan.duration - 2.0) {
          const fb = plan.evaluateBall(finaleT);
          const fGate = this.buildColossalClimaxCrystalGate(
            { time: finaleT, z: fb.z, yaw: 0, isClimaxPortal: true },
            true
          );
          this.planGroup.add(fGate.mesh);
          this.climaxGates.push(fGate);
        }
      }
    }

    // 5. Soaring Monumental Vaulted Cathedral Arches + Volumetric God-Ray Skylights!
    let nextArchDist = 14.0;
    let archIdx = 0;
    for (let i = 0; i < this.spineSamples.length; i++) {
      const s = this.spineSamples[i];
      if (s.dist < nextArchDist) continue;
      nextArchDist = s.dist + 18.5;
      const aMesh = this.buildMonumentalCathedralArch(archIdx % 2 === 1);
      aMesh.position.set(s.pos.x, s.pos.y - 0.10, s.pos.z);
      aMesh.rotation.y = -s.yaw;
      this.planGroup.add(aMesh);
      this.archEntries.push({ z: s.pos.z, mesh: aMesh });
      archIdx++;
    }

    // 6. Sculpted Flanking Obsidian-Slate Piers + Floating Background Mist Crystal Megastructures!
    let nextPierDist = 4.0;
    let pIdx = 0;
    for (let i = 0; i < this.spineSamples.length; i++) {
      const s = this.spineSamples[i];
      if (s.dist < nextPierDist) continue;
      nextPierDist = s.dist + 10.5;

      for (const side of [-1, 1]) {
        const pier = this.buildMonolithPier(pIdx * 7 + (side > 0 ? 3 : 0));
        const lat = 6.3 + ((pIdx * 13 + (side > 0 ? 4 : 0)) % 5) * 0.65;
        const tp = s.pos.clone().addScaledVector(s.right, side * lat);
        pier.position.set(tp.x, s.pos.y - 1.5, tp.z);
        pier.rotation.y = -s.yaw + (side > 0 ? Math.PI : 0);
        this.planGroup.add(pier);
        this.pierEntries.push({ z: tp.z, mesh: pier });
      }

      if (pIdx % 3 === 1) {
        const bgSide = (pIdx % 6 === 1) ? -1 : 1;
        const octa = new THREE.Mesh(new THREE.OctahedronGeometry(2.4 + (pIdx % 3) * 0.7, 0), this.bgCrystalMat);
        const bp = s.pos.clone().addScaledVector(s.right, bgSide * (11.2 + (pIdx % 3) * 2.2));
        octa.position.set(bp.x, s.pos.y + 6.5 + (pIdx % 4) * 2.2, bp.z);
        octa.userData = { disposeGeo: true };
        this.planGroup.add(octa);
        this.bgCrystalEntries.push({ z: bp.z, mesh: octa, baseY: octa.position.y, phase: pIdx * 1.4 });
      }
      pIdx++;
    }

    // 7. Climax Dual-Marble Flanking Rotating Crystal Spin-Wheels (`plan.companionTracks3d`)!
    for (const ct of plan.companionTracks3d || []) {
      for (const ring of ct.rings || []) {
        const pGrp = new THREE.Group();
        const wheel = new THREE.Mesh(this.haloRingGeo, this.gateGlassMatB);
        wheel.scale.setScalar(0.82);
        pGrp.add(wheel);
        const ed = new THREE.LineSegments(this.haloRingEdgesGeo, this.crystalEdgeSecondaryMat);
        ed.scale.setScalar(0.826);
        pGrp.add(ed);
        pGrp.position.set(ring.x, ring.y, ring.z);
        this.planGroup.add(pGrp);
        this.compPyramidEntries.push({ ring, mesh: pGrp, t0: ct.t0, t1: ct.t1 });
      }
    }

    // 7b. V13.3 True Newtonian Ballistic Ricochet Multi-Ball Tracks (`~0.40s` cross-corridor zig-zag bounces + exact outer-tower & aerial-diamond impacts!)
    this.buildDawnRicochetTracks(plan, climaxEvents);

    this.scene.add(this.planGroup);

    // 8. Ultra-Refined Frosted-Glass Hairline HUD Elements
    const subCanvas = document.createElement('canvas');
    subCanvas.width = 1280;
    subCanvas.height = 144;
    const subCtx = subCanvas.getContext('2d');
    const subTex = new THREE.CanvasTexture(subCanvas);
    subTex.colorSpace = THREE.SRGBColorSpace;
    const subW = Math.round(stage.width * 0.90);
    const subH = Math.round(subW * (144 / 1280));
    const subMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(subW, subH),
      new THREE.MeshBasicMaterial({ map: subTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })
    );
    subMesh.position.set(0, -(stage.height * 0.5 - 245), 0);
    subMesh.visible = false;
    this.hudScene.add(subMesh);
    this.hudSubtitle = { mesh: subMesh, canvas: subCanvas, ctx: subCtx, tex: subTex, lastKey: '' };

    const comboCanvas = document.createElement('canvas');
    comboCanvas.width = 296;
    comboCanvas.height = 152;
    const comboCtx = comboCanvas.getContext('2d');
    const comboTex = new THREE.CanvasTexture(comboCanvas);
    comboTex.colorSpace = THREE.SRGBColorSpace;
    const comboW = stage.aspect === '9:16' ? 256 : 238;
    const comboH = Math.round(comboW * (152 / 296));
    const comboMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(comboW, comboH),
      new THREE.MeshBasicMaterial({ map: comboTex, transparent: true, opacity: 1.0, depthTest: false, depthWrite: false, toneMapped: false })
    );
    comboMesh.position.set(stage.width * 0.5 - comboW * 0.5 - 32, stage.height * 0.5 - comboH * 0.5 - 148, 0);
    comboMesh.visible = false;
    this.hudScene.add(comboMesh);
    this.hudCombo = { mesh: comboMesh, canvas: comboCanvas, ctx: comboCtx, tex: comboTex, lastKey: '' };

    const badgeTex = createFrostedBadgeTexture({
      title: `${plan.title || 'Marble Music Studio'}`,
    });
    const bMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(580, 90),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })
    );
    const badgeBaseY = stage.height * 0.5 - 88;
    bMesh.position.set(0, badgeBaseY, 0);
    bMesh.visible = false;
    bMesh.userData = { baseY: badgeBaseY };
    this.hudScene.add(bMesh);
    this.clipBadgeMesh = bMesh;
  }

  /**
   * V13.3 Build True Newtonian Ballistic Ricochet Multi-Ball Tracks for Act III-B Dawn!
   * ZERO continuous sine-wave hovering — BOTH golden marbles leap on genuine Newtonian gravity (`g = 26 m/s²`)
   * every `~0.40s`, strictly crossing from LEFT to RIGHT to LEFT on EVERY consecutive hop (`~3.8m` cross in `0.40s`),
   * snapping directly onto outer `crystalArray` organ towers + dedicated high aerial faceted crystal diamonds + wet-floor rebounds!
   */
  buildDawnRicochetTracks(plan, climaxEvents) {
    this.dawnRicochetTracks = [];
    const claimedWings = new Set();

    for (const ev of climaxEvents || []) {
      const dawnStartT = ev.time + 9.25;
      const dawnEndT = ev.time + 15.45;
      if (dawnEndT > plan.duration - 1.5) continue;

      // Collect Dawn `crystalArray` entries so ricochet nodes snap physically onto real outer ruby/champagne organ towers!
      const dawnArrays = this.platformEntries.filter(
        (e) => e.kind === 'crystalArray' && e.isDawnArray && e.obs.time >= dawnStartT + 0.30 && e.obs.time <= dawnEndT - 0.38
      );

      for (const side of [-1, 1]) {
        const nodes = [];
        const bStart = plan.evaluateBall(dawnStartT);
        const rStart = this.sampleRoadAtZ(bStart.z);
        nodes.push({
          time: dawnStartT,
          x: bStart.x,
          y: bStart.y,
          z: bStart.z,
          floorY: rStart.y,
          targetKind: 'launch',
        });

        // Stagger Orb B (`side = +1`) by exact half-hop (+0.20s) for crisp stereo polyrhythmic ricochet cadence!
        const hopStep = 0.40;
        let tCur = dawnStartT + (side < 0 ? 0.36 : 0.56);
        let k = 1;

        while (tCur < dawnEndT - 0.36) {
          // STRICT cross-corridor alternation on EVERY single hop: Left -> Right -> Left -> Right (ZERO parallel flight possible!)
          const latSgn = (k % 2 === 1 ? 1 : -1) * side;
          let node = null;

          // Check if a real unclaimed Dawn `crystalArray` outer tower on `latSgn` side is right here (`±0.24s`)!
          let bestArr = null;
          let bestDt = 0.24;
          for (const arr of dawnArrays) {
            const wingKey = `${arr.obs.id || arr.obs.time}:${latSgn < 0 ? 'L' : 'R'}`;
            if (claimedWings.has(wingKey)) continue;
            const dAbs = Math.abs(arr.obs.time - tCur);
            if (dAbs < bestDt) {
              bestDt = dAbs;
              bestArr = { arr, wingKey };
            }
          }

          if (bestArr) {
            const { arr, wingKey } = bestArr;
            // Exact physical strike instant staggered slightly (`±0.05s`) off hero center hit for vivid 1-2-3 domino shatter!
            const tSnap = Math.max(nodes[nodes.length - 1].time + 0.24, Math.min(dawnEndT - 0.34, arr.obs.time + side * 0.05));
            const yaw = arr.obs.yaw || 0;
            const wx = arr.obs.wx + latSgn * 1.42 * Math.cos(yaw);
            const wz = arr.obs.wz + latSgn * 1.42 * Math.sin(yaw);
            const rInfo = this.sampleRoadAtZ(wz);
            claimedWings.add(wingKey);
            if (latSgn < 0) arr.leftWingDt = tSnap - arr.obs.time;
            else arr.rightWingDt = tSnap - arr.obs.time;
            node = {
              time: tSnap,
              x: wx,
              y: arr.obs.wy + 1.15,
              z: wz,
              floorY: rInfo.y,
              targetKind: 'arrayWing',
            };
          } else {
            const bRef = plan.evaluateBall(tCur);
            const rInfo = this.sampleRoadAtZ(bRef.z);
            const yaw = rInfo.yaw || 0;
            const rightX = Math.cos(yaw);
            const rightZ = Math.sin(yaw);
            const fwdX = -Math.sin(yaw);
            const fwdZ = -Math.cos(yaw);

            // Rich 3-step rhythm: 2 high aerial faceted crystal diamonds + 1 crisp wet-obsidian floor rebound!
            const isFloorBounce = (k % 3 === 0);
            const latMag = isFloorBounce ? (1.72 + (k % 2) * 0.24) : (1.92 + (k % 3) * 0.14);
            const fwdLead = isFloorBounce ? 0.15 : (0.55 + (k % 2) * 0.35);
            const targetY = isFloorBounce
              ? (rInfo.y + 0.24)
              : (rInfo.y + 1.56 + ((k + (side > 0 ? 1 : 0)) % 3) * 0.22);

            const wx = rInfo.x + rightX * (latSgn * latMag) + fwdX * fwdLead;
            const wz = bRef.z + rightZ * (latSgn * latMag) + fwdZ * fwdLead;

            node = {
              time: tCur,
              x: wx,
              y: targetY,
              z: wz,
              floorY: rInfo.y,
              targetKind: isFloorBounce ? 'floorBounce' : 'airDiamond',
            };

            if (!isFloorBounce) {
              const gGrp = new THREE.Group();
              const gemMesh = new THREE.Mesh(this.diamondGeo, side < 0 ? this.crystalSecondaryMat : this.gateGlassMatB);
              gemMesh.scale.set(0.54, 0.92, 0.54);
              gemMesh.castShadow = true;
              gGrp.add(gemMesh);

              const gemEdge = new THREE.LineSegments(this.diamondEdgesGeo, side < 0 ? this.crystalEdgeSecondaryMat : this.crystalEdgePrimaryMat);
              gemEdge.scale.set(0.55, 0.93, 0.55);
              gGrp.add(gemEdge);

              const core = new THREE.Mesh(this.spinnerGemGeo, this.bridgeAccentMat);
              core.scale.set(0.85, 1.45, 0.85);
              gGrp.add(core);

              gGrp.position.set(wx, targetY, wz);
              this.planGroup.add(gGrp);
              this.dawnBraidGems.push({
                id: 82000 + (side > 0 ? 500 : 0) + k + Math.round(ev.time * 10),
                side,
                time: tCur,
                x: wx,
                y: targetY,
                z: wz,
                floorY: rInfo.y,
                mesh: gGrp,
                dawnStartT,
                dawnEndT,
              });
            }
          }

          nodes.push(node);
          tCur = node.time + hopStep;
          k++;
        }

        // Final Ricochet Re-Merge Node slamming cleanly back into the hero sphere right before Act IV Silver Rain!
        const bEnd = plan.evaluateBall(dawnEndT);
        const rEnd = this.sampleRoadAtZ(bEnd.z);
        nodes.push({
          time: dawnEndT,
          x: bEnd.x,
          y: bEnd.y,
          z: bEnd.z,
          floorY: rEnd.y,
          targetKind: 'merge',
        });

        this.dawnRicochetTracks.push({ side, dawnStartT, dawnEndT, nodes });
      }
    }
  }

  /** Evaluate EXACT Newtonian Gravity (`g = 26 m/s²`) Ballistic Position Along a Discrete Ricochet Track! */
  evaluateRicochetTrack(track, tSample) {
    const nodes = track.nodes;
    if (!nodes || nodes.length < 2) return null;
    if (tSample <= nodes[0].time) {
      const n0 = nodes[0];
      return { x: n0.x, y: n0.y, z: n0.z, floorY: n0.floorY, lastImpactNode: null, sinceImpact: 99 };
    }
    const last = nodes[nodes.length - 1];
    if (tSample >= last.time) {
      return { x: last.x, y: last.y, z: last.z, floorY: last.floorY, lastImpactNode: null, sinceImpact: 99 };
    }

    // Binary search active hop [A -> B]
    let lo = 0;
    let hi = nodes.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (nodes[mid].time <= tSample) lo = mid;
      else hi = mid;
    }
    const A = nodes[lo];
    const B = nodes[hi];
    const dt = Math.max(0.05, B.time - A.time);
    const s = clamp(tSample - A.time, 0, dt);
    const u = s / dt;

    // Exact Newtonian ballistic gravity parabola (`g = 26 m/s²` -> ~0.55m crisp arch over every 0.40s cross-corridor hop!)
    const g = 26.0;
    const vy0 = (B.y - A.y) / dt + 0.5 * g * dt;
    const x = A.x + (B.x - A.x) * u;
    const z = A.z + (B.z - A.z) * u;
    const floorY = A.floorY + (B.floorY - A.floorY) * u;
    const y = Math.max(floorY + 0.24, A.y + vy0 * s - 0.5 * g * s * s);

    return {
      x,
      y,
      z,
      floorY,
      lastImpactNode: A,
      sinceImpact: s,
    };
  }

  /** Compute Exact 4-Act Musical Envelope (`climaxMix`, `dawnMix`, `finaleMix`, `triOrbMix`, `hudTier`, `dawnStartT`, `dawnEndT`)! */
  computeActState(time, clipStart = null) {
    const events = this.plan?.climaxEvents || [];
    const minEvTime = Number.isFinite(clipStart) ? clipStart - 0.5 : -Infinity;
    let climaxMix = 0;
    let dawnMix = 0;
    let triOrbMix = 0;
    let finaleMix = 0;
    let dawnStartT = -1;
    let dawnEndT = -1;

    for (const ev of events) {
      if (ev.time < minEvTime) continue;
      const dt = time - ev.time;
      if (dt >= -0.04 && dt < 35.0) {
        const cEase = dt < 31.0 ? smoothstep(0.0, 0.85, dt) : (1.0 - smoothstep(31.0, 35.0, dt));
        if (cEase > climaxMix) climaxMix = cEase;

        // Act III-B Dawn Gold Rift & Lemniscate (∞) B3 Tri-Orb (`+9.25s .. +15.45s` past climax!)
        if (dt >= 9.15 && dt <= 16.0) {
          const dUp = smoothstep(9.15, 9.95, dt);
          const dDn = 1.0 - smoothstep(14.85, 15.85, dt);
          const dVal = Math.min(dUp, dDn);
          if (dVal > dawnMix) dawnMix = dVal;

          const tUp = smoothstep(9.25, 9.55, dt);
          const tDn = 1.0 - smoothstep(15.20, 15.48, dt);
          const tVal = Math.min(tUp, tDn);
          if (tVal > triOrbMix) {
            triOrbMix = tVal;
            dawnStartT = ev.time + 9.25;
            dawnEndT = ev.time + 15.45;
          }
        }

        // Act IV Silver Rain & Finale Curtain (`+15.3s .. +32s` -> `92.15s..107.48s`!)
        if (dt >= 15.0 && dt <= 33.0) {
          const fVal = smoothstep(15.0, 16.2, dt) * (1.0 - smoothstep(31.0, 33.0, dt));
          if (fVal > finaleMix) finaleMix = fVal;
        }
      }
    }

    let hudTier = 'verse';
    if (triOrbMix > 0.35 || dawnMix > 0.40) hudTier = 'dawn';
    else if (finaleMix > 0.40) hudTier = 'finale';
    else if (climaxMix > 0.42) hudTier = 'climax';

    return { climaxMix, dawnMix, triOrbMix, finaleMix, hudTier, dawnStartT, dawnEndT };
  }

  /** Deterministic Analytical Ballistic Glass-Shard Position with Real Mirror-Floor Bounce! */
  evalShardBallistic(originX, originY, originZ, floorY, vx, vy0, vz, dt) {
    const g = 24.0;
    const x = originX + vx * dt;
    const z = originZ + vz * dt;
    let y = originY + vy0 * dt - 0.5 * g * dt * dt;
    if (y < floorY) {
      const h0 = Math.max(0.02, originY - floorY);
      const tHit = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * h0)) / g;
      const dtPost = Math.max(0, dt - tHit);
      const vyImpact = Math.abs(vy0 - g * tHit);
      const vyBounce = vyImpact * 0.44;
      const yBounce = floorY + vyBounce * dtPost - 0.5 * g * dtPost * dtPost;
      if (yBounce >= floorY) {
        y = yBounce;
      } else {
        const tHit2 = (2 * vyBounce) / g;
        const dt2 = Math.max(0, dtPost - tHit2);
        const vy2 = vyBounce * 0.36;
        y = Math.max(floorY, floorY + vy2 * dt2 - 0.5 * g * dt2 * dt2);
      }
    }
    return { x, y, z };
  }

  /** Update all 3D world geometry, optical crystal attenuation, lights, shards & camera for a given instant `time` (no HUD draw!). */
  updateSceneAtTime(time, clipStart = null) {
    const ball = this.plan.evaluateBall(time);
    const camPose = ball.cameraPose3d;
    const { climaxMix, dawnMix, triOrbMix, finaleMix, hudTier, dawnStartT, dawnEndT } = this.computeActState(time, clipStart);

    // 1. Live 4-Act Spatial Color Progression (Victorian Mist-Blue -> Velvet Crimson -> Blade Runner 2049 Burnished Amber Dawn!)
    this.skyMat.uniforms.uZenith.value
      .set('#071222')
      .lerp(new THREE.Color('#16050d'), climaxMix)
      .lerp(new THREE.Color('#18080b'), dawnMix); // Deep espresso-burgundy upper vault — ZERO top-edge whiteout!
    this.skyMat.uniforms.uMid.value
      .set('#14304c')
      .lerp(new THREE.Color('#420c24'), climaxMix)
      .lerp(new THREE.Color('#3b1514'), dawnMix);
    this.skyMat.uniforms.uHorizon.value
      .set('#28577c')
      .lerp(new THREE.Color('#86193b'), climaxMix)
      .lerp(new THREE.Color('#b6531e'), dawnMix);
    this.skyMat.uniforms.uShaftColor.value
      .set('#78c8ee')
      .lerp(new THREE.Color('#f04e68'), climaxMix)
      .lerp(new THREE.Color('#e89c36'), dawnMix);
    this.skyMat.uniforms.uForwardDir.value.set(camPose.forward[0], camPose.forward[1], camPose.forward[2]);
    this.skyMat.uniforms.uClimax.value = climaxMix;
    this.skyMat.uniforms.uDawn.value = dawnMix;

    const fogCol = new THREE.Color('#132a44')
      .lerp(new THREE.Color('#3a0b1f'), climaxMix)
      .lerp(new THREE.Color('#3e1814'), dawnMix * 0.85);
    this.scene.fog.color.copy(fogCol);
    this.scene.fog.density = 0.0110 + climaxMix * 0.0006 - dawnMix * 0.0008;
    this.scene.background.copy(fogCol);

    this.hemiLight.color
      .set('#64b2e8')
      .lerp(new THREE.Color('#ec547a'), climaxMix)
      .lerp(new THREE.Color('#e09848'), dawnMix);
    this.hemiLight.intensity = 0.92 - dawnMix * 0.16;
    this.hemiLight.groundColor.set('#0c1728').lerp(new THREE.Color('#220814'), climaxMix);
    this.keyLight.color
      .set('#c4ecff')
      .lerp(new THREE.Color('#ffd6c4'), climaxMix)
      .lerp(new THREE.Color('#ffdfa2'), dawnMix);
    this.keyLight.position.set(ball.x + 12, ball.y + 20, ball.z + 10);
    this.keyLight.target.position.set(ball.x, ball.y, ball.z - 14);
    this.keyLight.updateMatrixWorld();
    this.keyLight.target.updateMatrixWorld();

    this.rimLight.color
      .set('#ffb46e')
      .lerp(new THREE.Color('#68dcff'), climaxMix)
      .lerp(new THREE.Color('#f2aa42'), dawnMix);
    // High side-angle rim elevation: highlights vertical crystal bevels & chrome orbs WITHOUT grazing specular glare off the obsidian road!
    this.rimLight.position.set(ball.x - 22, ball.y + 22, ball.z - 6);

    this.hairlineAccentMat.color
      .set('#8ae6ff')
      .lerp(new THREE.Color('#ff5884'), climaxMix)
      .lerp(new THREE.Color('#f2be5c'), dawnMix);
    this.hairlineAccentMat.emissive
      .set('#46ccff')
      .lerp(new THREE.Color('#e81652'), climaxMix)
      .lerp(new THREE.Color('#c87614'), dawnMix);
    this.hairlineAccentMat.emissiveIntensity = 1.24 - dawnMix * 0.28;

    this.bridgeAccentMat.color
      .set('#90d8ff')
      .lerp(new THREE.Color('#ff6a96'), climaxMix)
      .lerp(new THREE.Color('#f0be62'), dawnMix);
    this.bridgeAccentMat.emissive
      .set('#38a8e8')
      .lerp(new THREE.Color('#b81848'), climaxMix)
      .lerp(new THREE.Color('#c47a18'), dawnMix);

    this.lancetGlowMat.color
      .set('#ffd088')
      .lerp(new THREE.Color('#ff6284'), climaxMix)
      .lerp(new THREE.Color('#f6cc70'), dawnMix);
    this.lancetGlowMat.emissive
      .set('#ffa03c')
      .lerp(new THREE.Color('#e8184e'), climaxMix)
      .lerp(new THREE.Color('#d8861c'), dawnMix);
    this.shaftMat.color
      .set('#88d4ff')
      .lerp(new THREE.Color('#ff547c'), climaxMix)
      .lerp(new THREE.Color('#eb9e38'), dawnMix);
    this.shaftMat.opacity = 0.13 + climaxMix * 0.04 + dawnMix * 0.05;

    // V13 Luminous Baccarat Refracting Crystal Palette (Vibrant Jewel Surface + Beer-Lambert Volumetric Depth + Sheen!)
    this.crystalPrimaryMat.color
      .set('#8ae2ff')
      .lerp(new THREE.Color('#ff3e76'), climaxMix)
      .lerp(new THREE.Color('#ff426c'), dawnMix);
    this.crystalPrimaryMat.attenuationColor
      .set('#22b4ff')
      .lerp(new THREE.Color('#e0104c'), climaxMix)
      .lerp(new THREE.Color('#d81440'), dawnMix);
    this.crystalPrimaryMat.emissive
      .set('#12588c')
      .lerp(new THREE.Color('#7a0c2c'), climaxMix)
      .lerp(new THREE.Color('#801428'), dawnMix);
    this.crystalPrimaryMat.sheenColor
      .set('#c6f4ff')
      .lerp(new THREE.Color('#ff9ab8'), climaxMix)
      .lerp(new THREE.Color('#ffd896'), dawnMix);

    this.crystalSecondaryMat.color
      .set('#dcf4ff')
      .lerp(new THREE.Color('#d4f2ff'), climaxMix)
      .lerp(new THREE.Color('#fce4aa'), dawnMix);
    this.crystalSecondaryMat.attenuationColor
      .set('#86d2ff')
      .lerp(new THREE.Color('#80d0ff'), climaxMix)
      .lerp(new THREE.Color('#e09826'), dawnMix);
    this.crystalSecondaryMat.emissive
      .set('#1e5282')
      .lerp(new THREE.Color('#245684'), climaxMix)
      .lerp(new THREE.Color('#784c14'), dawnMix);
    this.crystalSecondaryMat.sheenColor
      .set('#eefaff')
      .lerp(new THREE.Color('#dff6ff'), climaxMix)
      .lerp(new THREE.Color('#fff0c2'), dawnMix);

    this.crystalEdgePrimaryMat.color
      .set('#caf6ff')
      .lerp(new THREE.Color('#ff88aa'), climaxMix)
      .lerp(new THREE.Color('#f4ca78'), dawnMix);
    this.crystalEdgeSecondaryMat.color
      .set('#ebf8ff')
      .lerp(new THREE.Color('#e0f6ff'), climaxMix)
      .lerp(new THREE.Color('#fae4b4'), dawnMix);
    this.crystalHeartMat.color
      .set('#88ebff')
      .lerp(new THREE.Color('#ff5e8c'), climaxMix)
      .lerp(new THREE.Color('#f4ca6c'), dawnMix);

    this.cinemaPipeline.setBloomStrength(0.22 + climaxMix * 0.04);

    // 2. Check Colossal Climax & Finale Crystal Gate Shatters + Micro Camera Tremor!
    let activeGateBurst = null;
    let camShakeX = 0;
    let camShakeY = 0;
    for (const gate of this.climaxGates) {
      const dtGate = time - gate.arch.time;
      const inRange = (gate.cz - ball.z) < 12 && (gate.cz - ball.z) > -95;
      gate.mesh.visible = inRange && dtGate < 0;
      if (dtGate >= 0 && dtGate < 2.4) {
        activeGateBurst = { gate, dt: dtGate };
        if (dtGate < 0.24) {
          const shake = Math.exp(-dtGate * 16.0) * 0.22;
          camShakeX += Math.sin(dtGate * 110) * shake;
          camShakeY += Math.cos(dtGate * 135) * shake;
        }
      }
    }

    // 3. Dynamic Breathing Speed-FOV (`50°` Verse -> `54.5°` Climax Overdrive -> `56°` Tri-Orb Dawn Sweep!)
    const targetFov = (camPose.fovDeg || 50) + climaxMix * 4.2 + triOrbMix * 1.8;
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(
      camPose.eye[0] + camShakeX,
      camPose.eye[1] - 0.55 + camShakeY,
      camPose.eye[2]
    );
    this.camera.up.set(camPose.up[0], camPose.up[1], camPose.up[2]);
    this.camera.lookAt(camPose.target[0], camPose.target[1] + 0.85, camPose.target[2]);
    this.camera.updateMatrixWorld();
    this.skyDome.position.copy(this.camera.position);

    // 4. Anchor Subtle Misty Distant Gothic Cathedral Spire Silhouette
    if (this.distantCathedral) {
      const camFwd = new THREE.Vector3();
      this.camera.getWorldDirection(camFwd);
      const dist = 86.0;
      const targetPos = this.camera.position.clone().addScaledVector(camFwd, dist);
      this.distantCathedral.position.set(targetPos.x, this.camera.position.y - 21.5, targetPos.z);
      const faceYaw = Math.atan2(this.camera.position.x - targetPos.x, this.camera.position.z - targetPos.z);
      this.distantCathedral.rotation.set(0, faceYaw, 0);
    }

    // 5. Update Hero Liquid-Chrome Sphere (Sculptural Dark Mirror-Metal Curvature + Precision Seam — ZERO white blur!)
    this.marbleGroup.position.set(ball.x, ball.y, ball.z);
    this.marbleMesh.rotation.set(-time * 7.2, time * 1.8, -ball.vx * 0.14);
    this.fissureEq.rotation.y = time * 3.8;
    this.fissureEq.rotation.z = Math.sin(time * 2.0) * 0.35;

    this.marbleChromeMat.color
      .set('#9ab2ca')
      .lerp(new THREE.Color('#b096a4'), climaxMix)
      .lerp(new THREE.Color('#d8be8a'), dawnMix);
    this.marbleChromeMat.emissive
      .set('#08243c')
      .lerp(new THREE.Color('#3c081a'), climaxMix)
      .lerp(new THREE.Color('#5a3008'), dawnMix);
    this.marbleChromeMat.emissiveIntensity = 0.14 + climaxMix * 0.10 + dawnMix * 0.10;

    this.coreFissureMat.color
      .set('#90e8ff')
      .lerp(new THREE.Color('#ff3468'), climaxMix)
      .lerp(new THREE.Color('#ffdc84'), dawnMix);
    this.coreFissureMat.emissive
      .set('#3ecbff')
      .lerp(new THREE.Color('#ff1450'), climaxMix)
      .lerp(new THREE.Color('#e69820'), dawnMix);
    this.coreFissureMat.emissiveIntensity = 0.28 + climaxMix * 0.85 + dawnMix * 0.35;

    this.overchargeAuraMat.color.set('#ff4478').lerp(new THREE.Color('#f4ba54'), dawnMix);
    this.overchargeAuraMat.opacity = climaxMix * 0.03 + dawnMix * 0.05;

    this.gyroRing.rotation.z = time * (4.2 + climaxMix * 2.5);
    this.gyroRing.rotation.y = Math.sin(time * 2.1) * 0.45;
    this.gyroRingMat.emissive
      .set('#66d8ff')
      .lerp(new THREE.Color('#ff5486'), climaxMix)
      .lerp(new THREE.Color('#f0b648'), dawnMix);

    this.gyroRing2.rotation.z = -time * 5.6;
    this.gyroRing2.rotation.y = Math.cos(time * 2.7) * 0.55;
    this.gyroRing2Mat.opacity = climaxMix * 0.82;
    this.gyroRing2Mat.emissive.set('#ff3468').lerp(new THREE.Color('#e8a638'), dawnMix);

    this.ballLight.color
      .set('#88e4ff')
      .lerp(new THREE.Color('#ff4478'), climaxMix)
      .lerp(new THREE.Color('#f2b650'), dawnMix);
    this.ballLight.intensity = 2.6 + climaxMix * 1.0 + dawnMix * 1.2;

    const ballRoad = this.sampleRoadAtZ(ball.z);
    this.marblePoolMesh.position.set(ball.x, ballRoad.y + 0.025, ball.z);
    this.marblePoolMat.color
      .set('#76d8ff')
      .lerp(new THREE.Color('#ff5280'), climaxMix)
      .lerp(new THREE.Color('#ebaa44'), dawnMix);
    this.marblePoolMat.opacity = clamp(0.42 - (ball.y - ballRoad.y) * 0.09, 0.14, 0.44);

    this.mainRibbon.maxWidth = 0.28 + climaxMix * 0.06 + dawnMix * 0.04;
    const ribColor = new THREE.Color('#9aeaff')
      .lerp(new THREE.Color('#ff4a80'), climaxMix)
      .lerp(new THREE.Color('#f4bc58'), dawnMix);
    this.updateRibbonMesh(
      this.mainRibbon,
      (i) => this.plan.evaluateBall(Math.max(0, time - i * 0.0076)),
      ribColor
    );

    // 6. Update Act III-B V13.3 True Newtonian Ballistic Ricochet Multi-Ball Orbs (`~0.40s` cross-corridor zig-zag bounces!)
    const showWingmen = triOrbMix > 0.015 && dawnStartT > 0;
    for (const w of this.wingmen) {
      const track = showWingmen
        ? (this.dawnRicochetTracks || []).find((tr) => tr.side === w.side && Math.abs(tr.dawnStartT - dawnStartT) < 0.5)
        : null;
      if (!track) {
        w.group.visible = false;
        w.ribbon.mesh.visible = false;
        w.bounceRing.visible = false;
        continue;
      }

      w.group.visible = true;
      w.ribbon.mesh.visible = true;
      const wPos = this.evaluateRicochetTrack(track, time);
      w.group.position.set(wPos.x, wPos.y, wPos.z);
      w.group.scale.setScalar(0.55 + 0.45 * triOrbMix);
      this.updateRibbonMesh(
        w.ribbon,
        (i) => this.evaluateRicochetTrack(track, Math.max(track.dawnStartT, time - i * 0.0082)),
        w.ribbonTint
      );

      // Bloom crisp golden wet-obsidian ripple ring RIGHT ON the exact floor bounce impact node (`0.00s..0.34s` post-rebound)!
      const imp = wPos.lastImpactNode;
      if (imp && imp.targetKind === 'floorBounce' && wPos.sinceImpact >= 0 && wPos.sinceImpact < 0.34) {
        const rp = wPos.sinceImpact / 0.34;
        w.bounceRing.visible = true;
        w.bounceRing.position.set(imp.x, imp.floorY + 0.025, imp.z);
        w.bounceRing.scale.setScalar(0.55 + Math.pow(rp, 0.60) * 1.25);
        w.bounceRingMat.opacity = (1 - rp) * (1 - rp) * 0.72;
      } else {
        w.bounceRing.visible = false;
      }
    }

    // 7. Update 6-Family Architectural & Kinetic Glass Obstacles + Independent Split-Column Demolition (`crystalArray`)!
    const activeBursts = [];
    const comboStartT = Number.isFinite(clipStart) ? clipStart - 0.05 : -Infinity;
    let comboCount = 0;
    let newestHitDt = 999;
    let newestHitPos = null;

    for (let i = 0; i < this.platformEntries.length; i++) {
      const entry = this.platformEntries[i];
      const {
        obs, kind, mesh, prismGroup, spinnerNode, doorLeft, doorRight, floatingGem,
        arrayCenterGroup, arrayLeftWing, arrayRightWing, isDawnArray, leftWingDt, rightWingDt,
        ringMat, poolMesh, poolMat,
      } = entry;
      const dt = time - obs.time;

      if (obs.time >= comboStartT && dt >= -0.01) {
        comboCount++;
        if (dt >= 0 && dt < newestHitDt) {
          newestHitDt = dt;
          newestHitPos = entry;
        }
      }

      const dz = obs.wz - ball.z;
      // Smoothly cull passed pedestals BEFORE they enter the bottom frosted-glass karaoke subtitle safe zone!
      const inRange = dz < 0.72 && dz > -82 && !(dt > 0.24 && dz > 0.24);
      mesh.visible = inRange;
      poolMesh.visible = inRange && dt < 0.26 && dz < 0.25;
      if (!inRange) continue;

      const nearCamFade = clamp(1.0 - (dz + 0.25) / 0.85, 0, 1);
      const isShattered = dt >= -0.005;

      // V13.1 Split 5-Column Crystal Array Demolition during Dawn: Hero shatters center; Golden Wingmen independently shatter Left/Right Wings!
      if (kind === 'crystalArray' && isDawnArray && arrayCenterGroup && arrayLeftWing && arrayRightWing) {
        const dtL = time - (obs.time + leftWingDt);
        const dtR = time - (obs.time + rightWingDt);
        const centerBroken = isShattered;
        const leftBroken = dtL >= -0.005;
        const rightBroken = dtR >= -0.005;

        prismGroup.visible = !centerBroken || !leftBroken || !rightBroken;
        arrayCenterGroup.visible = !centerBroken;
        arrayLeftWing.visible = !leftBroken;
        arrayRightWing.visible = !rightBroken;

        const yaw = obs.yaw || 0;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        if (dtL >= 0 && dtL < 1.35) {
          activeBursts.push({
            id: (obs.id || i) * 3 + 1,
            kind: 'glassStele',
            x: obs.wx - 1.42 * cosY,
            y: obs.wy + 0.92,
            z: obs.wz - 1.42 * sinY,
            floorY: entry.floorY + 0.05,
            dt: dtL,
            dz,
            isSecondary: true,
            isStrong: true,
          });
        }
        if (dtR >= 0 && dtR < 1.35) {
          activeBursts.push({
            id: (obs.id || i) * 3 + 2,
            kind: 'glassStele',
            x: obs.wx + 1.42 * cosY,
            y: obs.wy + 0.92,
            z: obs.wz + 1.42 * sinY,
            floorY: entry.floorY + 0.05,
            dt: dtR,
            dz,
            isSecondary: false,
            isStrong: true,
          });
        }
      } else {
        prismGroup.visible = !isShattered;
      }

      if (!isShattered) {
        const approach = clamp(1.0 - Math.abs(dt) / 1.4, 0, 1);

        if (spinnerNode) {
          spinnerNode.rotation.z = time * 1.45 * entry.spinDir + entry.spinPhase;
        }
        if (doorLeft && doorRight) {
          const gapX = 1.08 - smoothstep(0.0, 1.0, approach) * 0.66;
          doorLeft.position.x = -gapX;
          doorRight.position.x = +gapX;
        }
        if (floatingGem) {
          floatingGem.rotation.y = time * 1.8 + entry.spinPhase;
          floatingGem.position.y = 0.82 + Math.sin(time * 3.2 + entry.spinPhase) * 0.14;
        }

        ringMat.color
          .set(entry.isSecondary ? '#ffe0a8' : '#8ce8ff')
          .lerp(new THREE.Color('#ff7ea4'), climaxMix * 0.8)
          .lerp(new THREE.Color('#f4ca78'), dawnMix);
        ringMat.opacity = (0.30 + approach * 0.36) * nearCamFade;
        poolMat.color
          .set(entry.isSecondary ? '#9cd4ff' : '#64d8ff')
          .lerp(new THREE.Color('#ff5884'), climaxMix)
          .lerp(new THREE.Color('#f0be64'), dawnMix);
        poolMat.opacity = (0.18 + approach * 0.14) * nearCamFade;
        mesh.position.y = entry.baseY;
      } else {
        const hitDecay = dt < 0.50 ? Math.exp(-dt * 6.5) : 0;
        const dip = dt < 0.35 ? Math.abs(Math.sin(dt * 32) * Math.exp(-dt * 11.0) * 0.14) : 0;
        mesh.position.y = entry.baseY - dip;
        ringMat.color.set('#ffffff').lerp(
          new THREE.Color(dawnMix > 0.4 ? '#f2c264' : (climaxMix > 0.4 ? '#ff5888' : '#7ae8ff')),
          1 - hitDecay
        );
        ringMat.opacity = hitDecay * 0.56 * nearCamFade;
        if (poolMesh.visible) poolMat.opacity = hitDecay * 0.32 * nearCamFade;

        if (dt >= 0 && dt < 1.35) {
          activeBursts.push({
            id: obs.id || i,
            kind: (kind === 'crystalArray' && isDawnArray) ? 'glassStele' : kind,
            x: obs.wx,
            y: obs.wy + 0.68,
            z: obs.wz,
            floorY: entry.floorY + 0.05,
            dt,
            dz,
            isSecondary: entry.isSecondary,
            isStrong: entry.isStrong,
          });
        }
      }
    }

    // 7b. Update Dedicated Mid-Air Lemniscate (∞) Braid Faceted Crystal Gems (Smashed mid-air by the swirling Golden Orbs!)
    for (let g = 0; g < this.dawnBraidGems.length; g++) {
      const dg = this.dawnBraidGems[g];
      const dtG = time - dg.time;
      const dzG = dg.z - ball.z;
      const inWin = time >= dg.dawnStartT - 1.2 && time <= dg.dawnEndT + 1.5 && dzG < 2.0 && dzG > -78;
      dg.mesh.visible = inWin && dtG < -0.005;
      if (dg.mesh.visible) {
        dg.mesh.rotation.y = time * 2.6 * dg.side + g;
        dg.mesh.rotation.z = Math.sin(time * 2.0 + g) * 0.25;
      }
      if (inWin && dtG >= 0 && dtG < 1.30) {
        activeBursts.push({
          id: dg.id,
          kind: 'floatingDiamond',
          x: dg.x,
          y: dg.y,
          z: dg.z,
          floorY: dg.floorY + 0.05,
          dt: dtG,
          dz: dzG,
          isSecondary: dg.side < 0,
          isStrong: true,
        });
      }
    }

    activeBursts.sort((a, b) => a.dt - b.dt);

    if (newestHitPos && newestHitDt < 0.24) {
      const flash = Math.exp(-newestHitDt * 14.0);
      this.impactLight.position.set(newestHitPos.obs.wx, newestHitPos.obs.wy + 0.9, newestHitPos.obs.wz);
      this.impactLight.color
        .set('#9ef0ff')
        .lerp(new THREE.Color('#ff4c82'), climaxMix)
        .lerp(new THREE.Color('#f4ca74'), dawnMix);
      this.impactLight.intensity = flash * (6.2 + dawnMix * 1.8);
    } else {
      this.impactLight.intensity = 0;
    }

    // 8. Render REAL Deterministic 3D Crystal-Glass Shatter Shards + Soft Radial Water-Light Ripple (Zero clutter in subtitle zone!)
    for (let s = 0; s < this.shatterBurstSlots.length; s++) {
      const slot = this.shatterBurstSlots[s];
      if (s < activeBursts.length) {
        const b = activeBursts[s];
        const p = b.dt / 1.35;
        const subClear = clamp(1.0 - (b.dz - 0.1) / 1.2, 0, 1);

        if (b.dt < 0.40 && subClear > 0.02) {
          const rp = b.dt / 0.40;
          slot.ring.visible = true;
          slot.ring.position.set(b.x, b.y - 0.64, b.z);
          slot.ring.scale.setScalar(0.85 + Math.pow(rp, 0.60) * (b.kind === 'crystalArray' ? 1.65 : 1.05));
          slot.ringMat.color.set(dawnMix > 0.4 ? '#f4ca74' : (climaxMix > 0.4 ? '#ff7aa4' : '#9ef2ff'));
          slot.ringMat.opacity = (1 - rp) * (1 - rp) * 0.54 * subClear;
        } else {
          slot.ring.visible = false;
        }

        const baseGlassCol = new THREE.Color(b.isSecondary ? '#dcf4ff' : '#7ae4ff')
          .lerp(new THREE.Color(b.isSecondary ? '#cef0ff' : '#ff3068'), climaxMix)
          .lerp(new THREE.Color(b.isSecondary ? '#ffe6a2' : '#ff4c70'), dawnMix);
        const baseEmCol = new THREE.Color('#145a8c')
          .lerp(new THREE.Color('#7a0c2c'), climaxMix)
          .lerp(new THREE.Color('#a85814'), dawnMix);

        for (let k = 0; k < slot.shards.length; k++) {
          const sh = slot.shards[k];
          const sd = b.id * 37.3 + k * 11.7;
          const isWide = b.kind === 'crystalArray' || b.kind === 'twinDoors';
          const isRing = b.kind === 'crystalRing';
          const ang = isRing ? (k / slot.shards.length) * Math.PI * 2 : hashRand(sd) * Math.PI * 2;
          const spread = (isWide ? 2.4 : 1.5) + hashRand(sd + 1) * (b.isStrong ? 6.4 : 4.6);
          const vx = Math.cos(ang) * spread;
          const vy0 = (isRing ? Math.sin(ang) * 3.5 + 2.6 : 1.6 + hashRand(sd + 2) * (b.isStrong ? 5.2 : 4.2));
          const vz = -(5.5 + hashRand(sd + 3) * 11.8) + Math.sin(ang) * 1.6;

          const ox = b.x + (isWide ? (hashRand(sd + 4) - 0.5) * 2.4 : (isRing ? Math.cos(ang) * 0.72 : (hashRand(sd + 4) - 0.5) * 0.55));
          const oy = b.y + (isRing ? Math.sin(ang) * 0.72 : (hashRand(sd + 5) - 0.3) * 0.75);
          const oz = b.z + (hashRand(sd + 6) - 0.5) * 0.25;

          const pos = this.evalShardBallistic(ox, oy, oz, b.floorY, vx, vy0, vz, b.dt);
          sh.mesh.visible = true;
          sh.mesh.position.set(pos.x, pos.y, pos.z);
          sh.mesh.rotation.set(
            hashRand(sd + 7) * 6 + b.dt * (6 + hashRand(sd + 8) * 10),
            hashRand(sd + 9) * 6 + b.dt * (5 + hashRand(sd + 10) * 9),
            hashRand(sd + 11) * 6 + b.dt * 7
          );
          const sz = (0.48 + hashRand(sd + 12) * (b.isStrong ? 0.96 : 0.68)) * (1 - p * 0.35);
          sh.mesh.scale.set(sz, sz * (0.95 + hashRand(sd + 13) * 0.55), sz);
          sh.mat.color.copy(baseGlassCol);
          sh.mat.emissive.copy(baseEmCol);
          sh.mat.emissiveIntensity = 0.20 + Math.exp(-b.dt * 8.0) * 0.45 + dawnMix * 0.16;
          sh.mat.opacity = clamp((1 - p) * 1.35, 0, 0.80);
        }
      } else {
        slot.ring.visible = false;
        for (let k = 0; k < slot.shards.length; k++) slot.shards[k].mesh.visible = false;
      }
    }

    // 9. Render COLOSSAL 48-Slab Cathedral Crystal Gate Explosion!
    for (let k = 0; k < this.gateBurstShards.length; k++) {
      const gs = this.gateBurstShards[k];
      if (activeGateBurst) {
        const { gate, dt } = activeGateBurst;
        const p = dt / 2.4;
        const sd = (gate.isFinaleCurtain ? 9100 : 7000) + k * 23.1;
        const gx = gate.cx + (hashRand(sd) - 0.5) * 5.4;
        const gy = gate.floorY + 0.4 + hashRand(sd + 1) * 4.5;
        const gz = gate.cz;

        const vx = (gx - gate.cx) * 2.1 + (hashRand(sd + 2) - 0.5) * 3.8;
        const vy0 = 1.5 + hashRand(sd + 3) * 5.8;
        const vz = -(7.0 + hashRand(sd + 4) * 14.0);
        const pos = this.evalShardBallistic(gx, gy, gz, gate.floorY + 0.08, vx, vy0, vz, dt);

        gs.mesh.visible = true;
        gs.mesh.position.set(pos.x, pos.y, pos.z);
        gs.mesh.rotation.set(
          sd + dt * (4 + hashRand(sd + 5) * 8),
          sd + dt * (3 + hashRand(sd + 6) * 7),
          sd + dt * 5
        );
        const sz = (1.35 + hashRand(sd + 7) * 1.65) * (1 - p * 0.28);
        gs.mesh.scale.set(sz * 1.1, sz * 1.45, sz * 0.55);
        gs.mat.opacity = clamp((1 - p) * 1.4, 0, 0.84);
      } else {
        gs.mesh.visible = false;
      }
    }

    // 10. Fast Distance Culling for Arches, Piers & Background Mist Megastructures
    for (let i = 0; i < this.archEntries.length; i++) {
      const a = this.archEntries[i];
      const dzCam = a.z - this.camera.position.z;
      a.mesh.visible = dzCam < -6.5 && dzCam > -98;
    }
    for (let i = 0; i < this.pierEntries.length; i++) {
      const pr = this.pierEntries[i];
      const dz = pr.z - ball.z;
      pr.mesh.visible = dz < 18 && dz > -104;
    }
    for (let i = 0; i < this.bgCrystalEntries.length; i++) {
      const bc = this.bgCrystalEntries[i];
      const dz = bc.z - ball.z;
      bc.mesh.visible = dz < 18 && dz > -115;
      if (bc.mesh.visible) {
        bc.mesh.rotation.y = time * 0.35 + bc.phase;
        bc.mesh.rotation.x = time * 0.22 + bc.phase;
        bc.mesh.position.y = bc.baseY + Math.sin(time * 0.8 + bc.phase) * 0.65;
      }
    }

    // 11. Act III-A Dual-Marble Companion Orb smashing flanking Crystal Spin-Wheels (`1 -> 2`!)
    const comp = this.plan.evaluateCompanion ? this.plan.evaluateCompanion(time) : null;
    for (const entry of this.compPyramidEntries) {
      const dt = time - entry.ring.time;
      const activeWin = time >= entry.t0 - 1.5 && time <= entry.t1 + 2.0 && dt < 0;
      entry.mesh.visible = activeWin;
      if (!activeWin) continue;
      entry.mesh.rotation.z = time * 2.2 + entry.ring.z;
      entry.mesh.rotation.y = Math.sin(time * 1.4 + entry.ring.z) * 0.45;
    }
    if (comp) {
      this.compGroup.visible = true;
      this.compGroup.position.set(comp.x, comp.y, comp.z);
      this.compRing.rotation.z = -time * 5.2;
      this.compRibbon.mesh.visible = true;
      this.updateRibbonMesh(
        this.compRibbon,
        (i) => this.plan.evaluateCompanion(Math.max(0, time - i * 0.0085)) || comp,
        new THREE.Color('#ff5488')
      );
    } else {
      this.compGroup.visible = false;
      this.compRibbon.mesh.visible = false;
    }

    // 12. True World-Space 3D Parallax Midnight Silver Rain (100% Decoupled from Ball Bounce — Streaks Rush Past Camera!)
    const camPos = this.camera.position;
    this.rainMat.color
      .set('#b4e4ff')
      .lerp(new THREE.Color('#ff98b6'), climaxMix * 0.45)
      .lerp(new THREE.Color('#e8f6ff'), finaleMix * 0.85);
    this.rainMat.opacity = 0.20 + climaxMix * 0.08 + finaleMix * 0.26;
    for (let i = 0; i < this.rainPool.length; i++) {
      const rn = this.rainPool[i];
      const rx = wrapWorldCoord(rn.wx0, camPos.x, 18.0);
      const ry = wrapWorldCoord(rn.wy0 - time * rn.spd, camPos.y + 3.0, 22.0);
      const rz = wrapWorldCoord(rn.wz0, camPos.z - 15.0, 32.0);
      rn.mesh.position.set(rx, ry, rz);
    }

    // 13. True World-Space 3D Parallax Cinema Soft-Bokeh Golden Ash Embers (dawn glow embers — ZERO Ball-Locking, ZERO Hard Squares!)
    const showEmbers = dawnMix > 0.03;
    for (let i = 0; i < this.emberPool.length; i++) {
      const em = this.emberPool[i];
      em.mesh.visible = showEmbers;
      if (!showEmbers) continue;
      // World-space coordinates stay anchored in the cathedral air while camera flies through with genuine 3D parallax!
      const ex = wrapWorldCoord(em.wx0 + Math.sin(time * em.driftFreq + em.phase) * em.driftAmp, camPos.x, 20.0);
      const ey = wrapWorldCoord(em.wy0 + time * em.riseSpd, camPos.y + 1.5, 16.0);
      const ez = wrapWorldCoord(em.wz0, camPos.z - 16.0, 36.0);
      em.mesh.position.set(ex, ey, ez);
      em.mesh.quaternion.copy(this.camera.quaternion);

      // Smooth near/far depth fade + gentle organic bokeh breathing
      const distCam = Math.max(0.5, camPos.z - ez);
      const depthFade = smoothstep(2.0, 6.2, distCam) * smoothstep(34.0, 19.0, distCam);
      const twinkle = 0.58 + 0.42 * Math.sin(time * em.twinkleFreq + em.phase);
      // Slight near-field bokeh expansion so foreground embers feel like out-of-focus cinema lens sparks!
      const bokehScale = em.baseSize * (1.0 + smoothstep(12.0, 3.5, distCam) * 0.85);
      em.mesh.scale.setScalar(bokehScale);
      em.mat.opacity = dawnMix * depthFade * twinkle * 0.92;
    }

    return { ball, climaxMix, dawnMix, hudTier, comboCount, newestHitDt };
  }

  /** Run Selective Wet-Obsidian Floor SSR while hiding transparent ground decal planes so ZERO rectangular holes punch through SSR! */
  runWetFloorSSR() {
    if (!this.cinemaPipeline.ssrPass || !this.floorTopMesh) return;
    // Save & hide ground-hugging additive decal planes (specular pools & ripple planes) during SSR override-material pass!
    const prevMarblePool = this.marblePoolMesh.visible;
    this.marblePoolMesh.visible = false;
    const hiddenDecals = [];
    for (let i = 0; i < this.platformEntries.length; i++) {
      const e = this.platformEntries[i];
      if (e.poolMesh.visible) { e.poolMesh.visible = false; hiddenDecals.push(e.poolMesh); }
      if (e.pedRing && e.pedRing.visible) { e.pedRing.visible = false; hiddenDecals.push(e.pedRing); }
    }
    for (let s = 0; s < this.shatterBurstSlots.length; s++) {
      const r = this.shatterBurstSlots[s].ring;
      if (r.visible) { r.visible = false; hiddenDecals.push(r); }
    }
    for (let i = 0; i < this.emberPool.length; i++) {
      const em = this.emberPool[i].mesh;
      if (em.visible) { em.visible = false; hiddenDecals.push(em); }
    }
    for (let i = 0; i < this.rainPool.length; i++) {
      const rm = this.rainPool[i].mesh;
      if (rm.visible) { rm.visible = false; hiddenDecals.push(rm); }
    }
    for (const w of this.wingmen || []) {
      if (w.bounceRing?.visible) { w.bounceRing.visible = false; hiddenDecals.push(w.bounceRing); }
    }

    this.cinemaPipeline.runSSR();

    this.marblePoolMesh.visible = prevMarblePool;
    for (let i = 0; i < hiddenDecals.length; i++) hiddenDecals[i].visible = true;
  }

  render(time, options = {}) {
    if (!this.plan) return null;
    const showLyrics = options.showLyrics ?? true;
    const clipStart = options.clipStart;
    const clipDur = options.clipDur;
    const fps = options.fps || 60;
    // Default to 7× smooth sub-frame cinema shutter integration in offline render mode (ZERO onion-skin ghosting!)
    const motionBlurSamples = options.motionBlurSamples ?? (this.isOfflineRenderMode ? 7 : 1);

    const finalState = this.cinemaPipeline.renderFrame({
      time,
      subSamples: motionBlurSamples,
      shutterSec: 0.34 / fps,
      weightMode: 'trailing',
      clearAlpha: 0,
      onBeforeAccum: (shutter) => {
        this.updateSceneAtTime(Math.max(0, time - shutter * 0.35), clipStart);
        this.runWetFloorSSR();
      },
      onSubFrame: (subT) => {
        const st = this.updateSceneAtTime(subT, clipStart);
        if (motionBlurSamples <= 1) this.runWetFloorSSR();
        return st;
      },
    });

    const { ball, climaxMix, dawnMix, hudTier, comboCount, newestHitDt } = finalState;

    // Pass 2: Ultra-Refined Frosted-Glass Hairline HUD (Rendered ONCE at exact `time` — 100% Razor-Sharp, ZERO Motion Blur & ZERO Bloom Bleed!)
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
        const alpha = clamp((dtS + 0.16) / 0.24, 0, 1) * clamp((dtE + 0.22) / 0.28, 0, 1);
        const key = `${activeLy.id}@${Math.round(time * 30)}@${hudTier}`;
        if (this.hudSubtitle.lastKey !== key) {
          drawFrostedGlassKaraoke(this.hudSubtitle.ctx, this.hudSubtitle.canvas, activeLy, time, climaxMix, dawnMix);
          this.hudSubtitle.tex.needsUpdate = true;
          this.hudSubtitle.lastKey = key;
        }
        this.hudSubtitle.mesh.visible = alpha > 0.02;
        this.hudSubtitle.mesh.material.opacity = alpha * 0.98;
      } else {
        this.hudSubtitle.mesh.visible = false;
      }
    }

    if (this.hudCombo) {
      if (comboCount > 0) {
        const pulse = newestHitDt < 0.22 ? Math.exp(-newestHitDt * 12.0) : 0;
        const key = `${comboCount}@${Math.round(pulse * 12)}@${hudTier}`;
        if (this.hudCombo.lastKey !== key) {
          drawFrostedGlassCombo(this.hudCombo.ctx, this.hudCombo.canvas, comboCount, pulse, hudTier);
          this.hudCombo.tex.needsUpdate = true;
          this.hudCombo.lastKey = key;
        }
        this.hudCombo.mesh.visible = true;
      } else {
        this.hudCombo.mesh.visible = false;
      }
    }

    if (this.clipBadgeMesh && Number.isFinite(clipStart) && Number.isFinite(clipDur) && clipDur > 0 && clipDur < this.plan.duration - 2) {
      const relT = time - clipStart;
      if (relT >= 0 && relT < 3.0) {
        const fadeIn = clamp(relT / 0.40, 0, 1);
        const fadeOut = relT > 2.25 ? clamp(1 - (relT - 2.25) / 0.75, 0, 1) : 1;
        const alpha = fadeIn * fadeOut;
        const easeSlide = 1 - Math.pow(1 - fadeIn, 3);
        this.clipBadgeMesh.visible = alpha > 0.01;
        this.clipBadgeMesh.material.opacity = alpha * 0.96;
        this.clipBadgeMesh.position.y = this.clipBadgeMesh.userData.baseY + (1 - easeSlide) * 22;
      } else {
        this.clipBadgeMesh.visible = false;
      }
    } else if (this.clipBadgeMesh) {
      this.clipBadgeMesh.visible = false;
    }

    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.hudScene, this.hudCamera);
    this.renderer.autoClear = true;

    return ball;
  }

  /** Update Continuous Camera-Facing Tapered Aerodynamic Ribbon Mesh smoothly along past positions! */
  updateRibbonMesh(ribbon, sampleFn, tintColor) {
    const posAttr = ribbon.geo.attributes.position;
    const n = ribbon.segmentCount;
    const camPos = this.camera.position;
    const pCur = new THREE.Vector3();
    const pNext = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const toCam = new THREE.Vector3();
    const side = new THREE.Vector3();

    const pts = [];
    for (let i = 0; i < n; i++) {
      const s = sampleFn(i);
      pts.push(new THREE.Vector3(s.x, s.y, s.z));
    }

    for (let i = 0; i < n; i++) {
      pCur.copy(pts[i]);
      if (i < n - 1) pNext.copy(pts[i + 1]);
      else pNext.copy(pts[i]).add(pts[i]).sub(pts[i - 1]);
      tan.subVectors(pCur, pNext).normalize();
      toCam.subVectors(camPos, pCur).normalize();
      side.crossVectors(tan, toCam);
      if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
      else side.normalize();

      const taper = Math.pow(1 - i / (n - 1), 1.35) * ribbon.maxWidth;
      posAttr.setXYZ(i * 2 + 0, pCur.x - side.x * taper, pCur.y - side.y * taper, pCur.z - side.z * taper);
      posAttr.setXYZ(i * 2 + 1, pCur.x + side.x * taper, pCur.y + side.y * taper, pCur.z + side.z * taper);
    }
    posAttr.needsUpdate = true;
    ribbon.mat.color.copy(tintColor);
  }

  dispose() {
    this.cinemaPipeline?.dispose();
    this.basaltTextures?.map?.dispose();
    this.basaltTextures?.roughnessMap?.dispose();
    this.specPoolTex?.dispose();
    this.softRippleTex?.dispose();
    this.emberBokehTex?.dispose();
    this.lightShaftTex?.dispose();
    for (const em of this.emberPool || []) {
      em.mat?.dispose();
    }
    this.mainRibbon?.geo?.dispose();
    this.mainRibbon?.mat?.dispose();
    this.mainRibbon?.tex?.dispose();
    this.compRibbon?.geo?.dispose();
    this.compRibbon?.mat?.dispose();
    this.compRibbon?.tex?.dispose();
    for (const w of this.wingmen || []) {
      w.ribbon?.geo?.dispose();
      w.ribbon?.mat?.dispose();
      w.ribbon?.tex?.dispose();
      w.bounceRing?.geometry?.dispose();
      w.bounceRingMat?.dispose();
    }
    this.renderer?.dispose();
  }
}
