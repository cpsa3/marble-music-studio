/**
 * V6.0 Procedural 3D Textures & Studio Softbox RoomEnvironment Library.
 *
 * Zero external asset/CDN dependencies — every porcelain glaze, paper grain,
 * radial wall glow, swirled glass marble, journal grid, and parallax horizon
 * texture is synthesized deterministically on offscreen Canvas2D.
 */

import * as THREE from 'three';
import { SEAL_FONT_STACK } from '../config/fontStacks.js';

/**
 * Self-contained Studio RoomEnvironment scene for PMREMGenerator IBL
 * (based on Three.js RoomEnvironment softbox geometry, zero bare-import dependency).
 */
export function createStudioRoomEnvironment() {
  const env = new THREE.Scene();
  env.position.y = -3.5;

  const geo = new THREE.BoxGeometry();
  geo.deleteAttribute('uv');
  const roomMat = new THREE.MeshStandardMaterial({ side: THREE.BackSide });
  const boxMat = new THREE.MeshStandardMaterial();
  const areaMat = (intensity) =>
    new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: intensity });

  const mainLight = new THREE.PointLight(0xffffff, 900, 28, 2);
  mainLight.position.set(0.418, 16.199, 0.300);
  env.add(mainLight);

  const room = new THREE.Mesh(geo, roomMat);
  room.position.set(-0.757, 13.219, 0.717);
  room.scale.set(31.713, 28.305, 28.591);
  env.add(room);

  const boxes = new THREE.InstancedMesh(geo, boxMat, 6);
  const tr = new THREE.Object3D();
  const specs = [
    [[-10.906, 2.009, 1.846], [0, -0.195, 0], [2.328, 7.905, 4.651]],
    [[-5.607, -0.754, -0.758], [0, 0.994, 0], [1.970, 1.534, 3.955]],
    [[6.167, 0.857, 7.803], [0, 0.561, 0], [3.927, 6.285, 3.687]],
    [[-2.017, 0.018, 6.124], [0, 0.333, 0], [2.002, 4.566, 2.064]],
    [[2.291, -0.756, -2.621], [0, -0.286, 0], [1.546, 1.552, 1.496]],
    [[-2.193, -0.369, -5.547], [0, 0.516, 0], [3.875, 3.487, 2.986]],
  ];
  specs.forEach(([p, r, s], idx) => {
    tr.position.set(p[0], p[1], p[2]);
    tr.rotation.set(r[0], r[1], r[2]);
    tr.scale.set(s[0], s[1], s[2]);
    tr.updateMatrix();
    boxes.setMatrixAt(idx, tr.matrix);
  });
  env.add(boxes);

  const panels = [
    [50, [-16.116, 14.37, 8.208], [0.1, 2.428, 2.739]],
    [50, [-16.109, 18.021, -8.207], [0.1, 2.425, 2.751]],
    [17, [14.904, 12.198, -1.832], [0.15, 4.265, 6.331]],
    [43, [-0.462, 8.89, 14.520], [4.38, 5.441, 0.088]],
    [20, [3.235, 11.486, -12.541], [2.5, 2.0, 0.1]],
    [100, [0.0, 20.0, 0.0], [1.0, 0.1, 1.0]],
  ];
  for (const [inten, p, s] of panels) {
    const l = new THREE.Mesh(geo, areaMat(inten));
    l.position.set(p[0], p[1], p[2]);
    l.scale.set(s[0], s[1], s[2]);
    env.add(l);
  }
  return env;
}

/** Soft radial glow texture for wall-blooming impact backlights */
export function createRadialGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.52)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build subtle warm paper grain texture for the backdrop wall */
export function createPaperTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  const img = ctx.getImageData(0, 0, 256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 252 + Math.floor((Math.random() - 0.5) * 6);
    img.data[i] = Math.min(255, n);
    img.data[i + 1] = Math.min(255, n);
    img.data[i + 2] = Math.min(255, n - 1);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * V6 Architectural Hand-Journal Grid & Subtle Measure-Line Texture.
 * Gives crisp, tasteful world-locked horizontal parallax cues so horizontal scrolling is
 * unmistakably perceptible without ever cluttering foreground 3D props!
 */
export function createJournalGridTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic paper grain
  const img = ctx.getImageData(0, 0, 256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 252 + Math.floor((Math.random() - 0.5) * 5);
    img.data[i] = Math.min(255, n);
    img.data[i + 1] = Math.min(255, n);
    img.data[i + 2] = Math.min(255, n - 1);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Delicate architectural ledger grid (major vertical beat bar + minor subdivision + dot intersections)
  ctx.strokeStyle = 'rgba(42, 68, 108, 0.055)';
  ctx.lineWidth = 1.5;
  for (let p = 64; p < 256; p += 64) {
    ctx.beginPath(); ctx.moveTo(p + 0.5, 0); ctx.lineTo(p + 0.5, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p + 0.5); ctx.lineTo(256, p + 0.5); ctx.stroke();
  }
  // Slightly firmer vertical measure line at x=0 so rightward horizontal scroll reads crisply!
  ctx.strokeStyle = 'rgba(42, 68, 108, 0.11)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(1, 256); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(256, 1); ctx.stroke();

  // Tactile journal pin-dots at intersections
  ctx.fillStyle = 'rgba(42, 68, 108, 0.14)';
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      ctx.beginPath(); ctx.arc(x + 1, y + 1, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * V6 Seamless Horizontal Parallax Horizon Silhouette Texture (0.35× depth scroll layer).
 *  - `ink-hills`: Song ink-wash misty hills, distant arched bridge & lakeside willow accents
 *  - `warm-meadow`: Soft pastel rolling hills, dreamy summer clouds & distant silhouettes
 */
export function createParallaxHorizonTexture(parallaxStyle = 'ink-hills') {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  if (parallaxStyle === 'ink-hills') {
    // Seamless periodic far ink-wash mountain range (period = W so horizontal wrap has ZERO seam!)
    ctx.fillStyle = 'rgba(72, 114, 162, 0.085)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) {
      const a = (x / W) * Math.PI * 2;
      const y = 265 - Math.sin(a) * 48 - Math.sin(a * 2 + 1.1) * 34 - Math.cos(a * 3 - 0.5) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Closer misty cobalt ridge + subtle Song water-mist band
    ctx.fillStyle = 'rgba(46, 86, 138, 0.11)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) {
      const a = (x / W) * Math.PI * 2;
      const y = 342 - Math.cos(a + 0.7) * 36 - Math.sin(a * 3 + 0.3) * 22 - Math.sin(a * 5) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Delicate classical Jiangnan pagoda / pavilion eaves silhouettes nestled on the ridges
    ctx.fillStyle = 'rgba(38, 74, 122, 0.13)';
    for (const [px, py, sc] of [[210, 326, 0.85], [740, 344, 0.72]]) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(-26, 0); ctx.quadraticCurveTo(0, -14, 26, 0); ctx.lineTo(18, 4); ctx.lineTo(-18, 4); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-18, -12); ctx.quadraticCurveTo(0, -24, 18, -12); ctx.lineTo(12, -8); ctx.lineTo(-12, -8); ctx.closePath(); ctx.fill();
      ctx.fillRect(-10, 4, 20, 24);
      ctx.restore();
    }

    // Subtle arched stone bridge reflection motif across lower mist
    ctx.strokeStyle = 'rgba(54, 96, 148, 0.12)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(410, 424);
    ctx.quadraticCurveTo(490, 378, 570, 424);
    ctx.stroke();

    // Soft ink-wash drifting mist wisps (radial gradient so they look like genuine Song watercolor clouds!)
    for (const [cx, cy, rw, rh] of [[160, 128, 125, 26], [560, 102, 150, 30], [875, 146, 118, 24]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, rh / rw);
      const cg = ctx.createRadialGradient(0, 0, rw * 0.12, 0, 0, rw);
      cg.addColorStop(0, 'rgba(92, 134, 180, 0.09)');
      cg.addColorStop(0.6, 'rgba(92, 134, 180, 0.04)');
      cg.addColorStop(1, 'rgba(92, 134, 180, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Warm sunlit hand-journal meadow hills & soft summer clouds
    ctx.fillStyle = 'rgba(186, 138, 92, 0.08)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) {
      const a = (x / W) * Math.PI * 2;
      const y = 325 - Math.sin(a) * 34 - Math.cos(a * 2 + 0.6) * 24;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(164, 118, 78, 0.09)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) {
      const a = (x / W) * Math.PI * 2;
      const y = 385 - Math.cos(a + 1.2) * 26 - Math.sin(a * 3) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Soft distant summer cloud puffs
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    for (const [cx, cy, r] of [[180, 110, 36], [218, 116, 28], [148, 118, 24], [690, 92, 42], [734, 98, 30], [652, 100, 26]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Build glossy cobalt-blue & white swirled glass marble equirectangular texture */
export function createMarbleTexture(colors) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, colors.light || '#7db5ff');
  g.addColorStop(0.5, colors.base || '#2c5fd6');
  g.addColorStop(1, colors.deep || '#17388a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = colors.stripe || '#ffffff';
  ctx.lineCap = 'round';
  for (let s = -2; s <= 5; s++) {
    ctx.lineWidth = s % 2 === 0 ? 22 : 11;
    ctx.globalAlpha = s % 2 === 0 ? 0.92 : 0.62;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = ((x * 0.65 + s * 96 + Math.sin(x * 0.025 + s) * 34) % 320) - 32;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural Song/Ming cobalt-blue underglaze textures (3 museum-grade Song porcelain motifs!) */
export function createPorcelainPlateTexture(variant = 0) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  if (variant === 2) {
    g.addColorStop(0, '#f7fbfc');
    g.addColorStop(0.72, '#e8f2f5');
    g.addColorStop(1, '#cde0ea');
  } else {
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.75, '#f6f9fc');
    g.addColorStop(1, '#dce7f4');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#1f4d8f';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(128, 128, 102, 0, Math.PI * 2); ctx.stroke();

  if (variant === 0) {
    ctx.strokeStyle = '#336ab3';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.save();
      ctx.translate(128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#25589e';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      ctx.save();
      ctx.translate(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#f8fbff';
    ctx.beginPath(); ctx.arc(128, 128, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1b437d';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#2c62ab';
    ctx.beginPath(); ctx.arc(128, 128, 7, 0, Math.PI * 2); ctx.fill();
  } else if (variant === 1) {
    ctx.strokeStyle = '#2d62ab';
    ctx.lineWidth = 3.2;
    for (let ring = 0; ring < 2; ring++) {
      const rr = ring === 0 ? 84 : 58;
      const cnt = ring === 0 ? 14 : 10;
      for (let i = 0; i < cnt; i++) {
        const a = (i * Math.PI * 2) / cnt + ring * 0.2;
        ctx.beginPath();
        ctx.arc(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 13, a - 1.25, a + 1.25);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#245496';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 20, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f8fbff';
    ctx.beginPath(); ctx.arc(128, 128, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1d4785'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#336ab5';
    ctx.beginPath(); ctx.arc(128, 128, 5.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(54, 102, 160, 0.28)';
    ctx.lineWidth = 2;
    const crackPts = [
      [34, 96, 86, 114, 128, 88, 184, 106, 224, 92],
      [62, 46, 98, 108, 136, 156, 186, 208],
      [196, 48, 152, 98, 108, 148, 58, 198],
      [42, 162, 104, 142, 166, 162, 218, 152],
    ];
    for (const seg of crackPts) {
      ctx.beginPath();
      ctx.moveTo(seg[0], seg[1]);
      for (let k = 2; k < seg.length; k += 2) ctx.lineTo(seg[k], seg[k + 1]);
      ctx.stroke();
    }
    ctx.strokeStyle = '#1f4478';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 174);
    ctx.quadraticCurveTo(124, 128, 186, 80);
    ctx.moveTo(118, 132);
    ctx.quadraticCurveTo(148, 144, 174, 166);
    ctx.stroke();

    const drawPlum = (px, py, rad) => {
      ctx.fillStyle = '#2d63ad';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - 0.3;
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * rad, py + Math.sin(a) * rad, rad * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px, py, rad * 0.45, 0, Math.PI * 2); ctx.fill();
    };
    drawPlum(102, 122, 12);
    drawPlum(158, 92, 10.5);
    drawPlum(154, 158, 9.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createKoiPlateTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  g.addColorStop(0, '#eef7fb');
  g.addColorStop(0.65, '#d9ecf6');
  g.addColorStop(1, '#c3dcef');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(42, 95, 164, 0.25)';
  ctx.lineWidth = 2.5;
  for (const r of [38, 62, 86]) {
    ctx.beginPath(); ctx.arc(128, 128, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = '#1d4a8a';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#3c73ba';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98, 11, a - 1.1, a + 1.1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createPorcelainBarTexture(variant = 0) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = variant === 1 ? '#f2f7fa' : '#fbfaf6';
  ctx.fillRect(0, 0, 256, 96);

  ctx.strokeStyle = '#235599';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 240, 80);
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 224, 64);

  if (variant === 0) {
    ctx.strokeStyle = '#3c74bc';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(128, 48);
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.bezierCurveTo(44, -22, 72, 22, 96, 0);
      ctx.stroke();
      ctx.fillStyle = '#3c74bc';
      ctx.beginPath(); ctx.arc(54, -9, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(82, 8, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#235599';
    ctx.beginPath();
    ctx.moveTo(128, 28); ctx.lineTo(146, 48); ctx.lineTo(128, 68); ctx.lineTo(110, 48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbfaf6';
    ctx.beginPath(); ctx.arc(128, 48, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#3a71b8';
    ctx.lineWidth = 2.6;
    for (let x = 34; x <= 222; x += 28) {
      ctx.beginPath();
      ctx.arc(x, 48, 12, Math.PI, 0);
      ctx.stroke();
    }
    for (const bx of [62, 128, 194]) {
      ctx.fillStyle = '#25589e';
      ctx.beginPath(); ctx.arc(bx, 48, 9.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2f7fa';
      ctx.beginPath(); ctx.arc(bx, 48, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createInkFanTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, '#dceaf6');
  g.addColorStop(0.55, '#f4f6f2');
  g.addColorStop(1, '#faf5e8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 160);

  ctx.fillStyle = 'rgba(48, 92, 148, 0.32)';
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.quadraticCurveTo(56, 36, 118, 92);
  ctx.quadraticCurveTo(176, 26, 256, 108);
  ctx.lineTo(256, 160); ctx.lineTo(0, 160);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(30, 66, 114, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0, 136);
  ctx.quadraticCurveTo(84, 72, 164, 118);
  ctx.quadraticCurveTo(212, 82, 256, 128);
  ctx.lineTo(256, 160); ctx.lineTo(0, 160);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#c84840';
  ctx.beginPath(); ctx.arc(188, 46, 9, 0, Math.PI * 2); ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createOilUmbrellaTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#2a5a9e');
  g.addColorStop(0.18, '#eef5fb');
  g.addColorStop(0.76, '#f9fbfd');
  g.addColorStop(0.84, '#396eb4');
  g.addColorStop(1, '#1d4580');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = 'rgba(33, 72, 124, 0.36)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * 256;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
    ctx.fillStyle = 'rgba(42, 92, 158, 0.55)';
    ctx.beginPath(); ctx.arc(x + 8, 84, 5, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCinnabarSealTexture(label = '青花') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c43b34';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255, 245, 232, 0.12)';
  for (let i = 0; i < 60; i++) {
    const sx = ((i * 73) % 240) + 8;
    const sy = ((i * 47) % 240) + 8;
    ctx.fillRect(sx, sy, 3, 3);
  }

  ctx.strokeStyle = '#fbf6ec';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 208, 208);

  ctx.fillStyle = '#fbf6ec';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 84px ${SEAL_FONT_STACK}`;
  ctx.fillText(label.slice(0, 2), 128, 132);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createLotusLeafTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 138, 12, 128, 128, 132);
  g.addColorStop(0, '#8cc9a6');
  g.addColorStop(0.55, '#5ca383');
  g.addColorStop(1, '#3e7f65');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(222, 244, 231, 0.62)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.92 + (i / 8) * Math.PI * 1.84;
    ctx.lineWidth = i === 4 ? 3.5 : 2.6;
    ctx.beginPath();
    ctx.moveTo(128, 134);
    ctx.quadraticCurveTo(
      128 + Math.cos(a + 0.08) * 56,
      134 + Math.sin(a + 0.08) * 56,
      128 + Math.cos(a) * 116,
      134 + Math.sin(a) * 116
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#d9f2e1';
  ctx.beginPath(); ctx.arc(128, 134, 7, 0, Math.PI * 2); ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
