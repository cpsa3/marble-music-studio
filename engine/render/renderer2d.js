/**
 * @deprecated LEGACY FALLBACK ONLY (frozen at V2).
 * Offline MP4 rendering requires WebGL 3D (`ThreeMarbleRenderer` / V6 `StageRenderer`).
 * This 2D Canvas renderer is retained solely as a browser fallback when WebGL is unavailable
 * and is NOT updated for V5/V6 multi-aspect or horizontal-runner modes.
 *
 * V2 Tactile 2.5D Tabletop-Clay & Hand-Journal Canvas Renderer (1080×1920 native).
 *
 * Upgrades over V1:
 *  - +25% larger tactile 3D clay obstacle geometry with deep soft floating off-wall shadows
 *  - 3 brand-new lyric-driven 3D clay collision bumpers: strawberry, butterfly (wing-flap recoil!), tomato
 *  - 2 new ambient weather layers: falling autumn maple leaves + fluttering mini butterflies
 *  - Bold 2-line editorial movie-storyboard lyric cards with per-line pastel highlighter strokes
 *  - Crisp rhythm-game hit-snap (marble squash-and-stretch + instant contact starburst)
 */

import { WORLD_WIDTH, VIEW_HEIGHT, MARBLE_RADIUS } from '../planner/trajectoryPlanner.js';
import { HANDWRITING_FONT_STACK } from '../config/fontStacks.js';
import { getStickerSprite } from './stickers.js';

const HANDWRITING_FONT = HANDWRITING_FONT_STACK;

let paperGrainPattern = null;

function getPaperPattern(ctx) {
  if (paperGrainPattern) return paperGrainPattern;
  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const tctx = tile.getContext('2d');
  const img = tctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + Math.floor((Math.random() - 0.5) * 30);
    img.data[i] = v;
    img.data[i + 1] = v - 2;
    img.data[i + 2] = v - 6;
    img.data[i + 3] = 10;
  }
  tctx.putImageData(img, 0, 0);
  paperGrainPattern = ctx.createPattern(tile, 'repeat');
  return paperGrainPattern;
}

function shadeHex(hex, amount) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawHighlighterStroke(ctx, x, y, width, height, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.74;
  ctx.beginPath();
  const r = height * 0.5;
  ctx.moveTo(x - width / 2 + r, y - r + 2);
  ctx.quadraticCurveTo(x, y - r - 4, x + width / 2 - r, y - r + 1);
  ctx.arc(x + width / 2 - r, y, r, -Math.PI / 2, Math.PI / 2);
  ctx.quadraticCurveTo(x, y + r + 3, x - width / 2 + r, y + r - 1);
  ctx.arc(x - width / 2 + r, y, r, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOpeningHeader(ctx, plan, camY) {
  const titleY = 345 - camY;
  if (titleY < -280 || titleY > VIEW_HEIGHT + 200) return;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const titleText = plan.title || 'Marble Music Studio';
  const fontSize = titleText.length > 6 ? 122 : 162;
  ctx.font = `700 ${fontSize}px ${HANDWRITING_FONT}`;
  const metrics = ctx.measureText(titleText);
  const strokeW = Math.min(820, Math.max(280, metrics.width + 72));

  drawHighlighterStroke(ctx, WORLD_WIDTH / 2, titleY + fontSize * 0.34, strokeW, 48, plan.theme.titleHighlight);

  ctx.shadowColor = 'rgba(40, 35, 25, 0.16)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#23201c';
  ctx.fillText(titleText, WORLD_WIDTH / 2, titleY);

  ctx.shadowColor = 'transparent';
  const artistText = plan.artist || '';
  const artistFontSize = artistText.length > 10 ? 40 : 52;
  ctx.font = `600 ${artistFontSize}px ${HANDWRITING_FONT}`;
  ctx.fillStyle = '#474239';
  ctx.fillText(artistText, WORLD_WIDTH / 2, titleY + fontSize * 0.84);
  ctx.restore();
}

function drawStaffBridge(ctx, bridge, camY) {
  const { p0, p1, p2, p3 } = bridge;
  const minY = Math.min(p0.y, p1.y, p2.y, p3.y) - camY;
  const maxY = Math.max(p0.y, p1.y, p2.y, p3.y) - camY;
  if (maxY < -160 || minY > VIEW_HEIGHT + 160) return;

  const evalPt = (u) => {
    const m = 1 - u;
    return {
      x: m * m * m * p0.x + 3 * m * m * u * p1.x + 3 * m * u * u * p2.x + u * u * u * p3.x,
      y: m * m * m * p0.y + 3 * m * m * u * p1.y + 3 * m * u * u * p2.y + u * u * u * p3.y - camY,
    };
  };

  ctx.save();
  // Deep soft floating shadow on paper wall
  ctx.strokeStyle = 'rgba(46, 52, 65, 0.16)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const pt = evalPt(i / 24);
    if (i === 0) ctx.moveTo(pt.x + 20, pt.y + 36);
    else ctx.lineTo(pt.x + 20, pt.y + 36);
  }
  ctx.stroke();

  // Vertical posts
  ctx.strokeStyle = '#312f2d';
  ctx.lineWidth = 4.6;
  for (let k = 1; k <= 8; k++) {
    const pt = evalPt(k / 9);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y - 38);
    ctx.lineTo(pt.x, pt.y + 26);
    ctx.stroke();
    ctx.fillStyle = '#252321';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - 38, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4 parallel staff rails
  const offsets = [-14, -3, 8, 19];
  offsets.forEach((off, idx) => {
    ctx.strokeStyle = idx === 0 ? '#23211f' : 'rgba(40, 38, 36, 0.78)';
    ctx.lineWidth = idx === 0 ? 6 : 3.5;
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const pt = evalPt(i / 28);
      if (i === 0) ctx.moveTo(pt.x, pt.y + off);
      else ctx.lineTo(pt.x, pt.y + off);
    }
    ctx.stroke();
  });
  ctx.restore();
}

function drawMountingPin(ctx, x, y, len = 26, up = false) {
  ctx.save();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#68707b';
  ctx.lineWidth = 4.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, up ? y - len : y + len);
  ctx.stroke();

  ctx.fillStyle = '#b4bcc8';
  ctx.beginPath();
  ctx.arc(x, up ? y - len : y + len, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4e5560';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw one V2 25%-larger 3D clay obstacle with deep floating off-wall shadow & spring recoil.
 */
function drawObstacle(ctx, obs, camY, time) {
  const sy = obs.y - camY;
  if (sy < -200 || sy > VIEW_HEIGHT + 200) return;

  const dt = time - obs.time;
  let recoil = 0;
  let flash = 0;
  let wobble = 0;
  if (dt >= 0 && dt < 0.45) {
    const decay = Math.exp(-dt * 11.0);
    const amp = obs.isStrong ? 21 : 14;
    recoil = Math.sin(dt * 36) * decay * amp * (0.75 + obs.strength * 0.35);
    wobble = Math.sin(dt * 28) * decay * (obs.isStrong ? 0.16 : 0.11);
    flash = Math.max(0, 1 - dt / 0.22);
  }

  const drawX = obs.x - obs.nx * recoil;
  const drawY = sy - obs.ny * recoil;

  ctx.save();
  ctx.translate(drawX, drawY);
  ctx.rotate(obs.angle + wobble);
  ctx.scale(obs.scaleSeed, obs.scaleSeed);

  if (flash > 0.02) {
    ctx.save();
    ctx.globalAlpha = flash * 0.50;
    const g = ctx.createRadialGradient(0, 0, 18, 0, 0, 118);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, obs.color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Deep, soft off-wall floating tabletop shadow (matching Gorden Sun 3D depth!)
  ctx.shadowColor = 'rgba(42, 50, 66, 0.21)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 24;
  ctx.shadowOffsetY = 32;

  switch (obs.type) {
    case 'xylophone':
      drawXylophoneBar(ctx, obs.color, flash);
      break;
    case 'drum':
      drawDrumPad(ctx, obs.color, flash);
      break;
    case 'flower':
      drawFlowerBumper(ctx, obs.color, flash);
      break;
    case 'cloud':
      drawCloudBumper(ctx, flash);
      break;
    case 'umbrella':
      drawUmbrellaBumper(ctx, obs.color, flash);
      break;
    case 'heart':
      drawHeartBumper(ctx, obs.color, flash);
      break;
    case 'strawberry':
      drawStrawberryBumper(ctx, flash);
      break;
    case 'butterfly':
      drawButterflyBumper(ctx, obs.color, flash, recoil);
      break;
    case 'tomato':
      drawTomatoBumper(ctx, flash);
      break;
    default:
      drawXylophoneBar(ctx, obs.color, flash);
  }

  ctx.restore();
}

function drawXylophoneBar(ctx, color, flash) {
  drawMountingPin(ctx, 0, 32, 24, false);

  const w = 166;
  const h = 54;
  // Deeper 3D bottom extrusion face
  ctx.fillStyle = shadeHex(color, -32);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2 + 15, w, h, 10);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  grad.addColorStop(0, shadeHex(color, 26));
  grad.addColorStop(1, color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 10);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 13, -h / 2 + 10, w - 26, h - 20, 5);
  ctx.stroke();

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.48})`;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.fill();
  }
}

function drawDrumPad(ctx, color, flash) {
  drawMountingPin(ctx, 0, -28, 24, true);

  const rx = 62;
  const ry = 24;
  const depth = 36;

  const sideGrad = ctx.createLinearGradient(-rx, 0, rx, 0);
  sideGrad.addColorStop(0, shadeHex(color, 22));
  sideGrad.addColorStop(0.55, color);
  sideGrad.addColorStop(1, shadeHex(color, -34));
  ctx.fillStyle = sideGrad;

  ctx.beginPath();
  ctx.ellipse(0, depth / 2, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(-rx, -depth / 2);
  ctx.ellipse(0, -depth / 2, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#383532';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  const topGrad = ctx.createRadialGradient(-18, -depth / 2 - 6, 8, 0, -depth / 2, rx);
  topGrad.addColorStop(0, '#ffffff');
  topGrad.addColorStop(1, '#e6ebee');
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.ellipse(0, -depth / 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.6})`;
    ctx.beginPath();
    ctx.ellipse(0, -depth / 2, rx * 0.9, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlowerBumper(ctx, color, flash) {
  ctx.save();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#6da353';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.lineTo(0, 74);
  ctx.stroke();
  ctx.restore();

  const petalColor = '#fbd94c';
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const px = Math.cos(ang) * 32;
    const py = Math.sin(ang) * 32;
    const g = ctx.createRadialGradient(px - 8, py - 8, 5, px, py, 29);
    g.addColorStop(0, '#fff5b5');
    g.addColorStop(0.55, petalColor);
    g.addColorStop(1, '#deaa24');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
  }

  const cg = ctx.createRadialGradient(-6, -6, 4, 0, 0, 21);
  cg.addColorStop(0, '#9c673d');
  cg.addColorStop(1, '#543219');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.45})`;
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCloudBumper(ctx, flash) {
  drawMountingPin(ctx, 0, -40, 20, true);

  const puffs = [
    [-34, 8, 32],
    [34, 8, 32],
    [-17, -17, 34],
    [18, -16, 33],
    [0, 12, 33],
    [0, -5, 37],
  ];

  ctx.fillStyle = '#e7edf4';
  ctx.beginPath();
  for (const [px, py, pr] of puffs) {
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.shadowColor = 'transparent';
  for (const [px, py, pr] of puffs) {
    const g = ctx.createRadialGradient(px - pr * 0.34, py - pr * 0.34, pr * 0.14, px, py, pr);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.68, '#e8eef5');
    g.addColorStop(1, '#bfc9d7');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(180, 224, 255, ${flash * 0.36})`;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawUmbrellaBumper(ctx, color, flash) {
  ctx.save();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#6f5542';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.lineTo(0, 52);
  ctx.arc(-12, 52, 12, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  const r = 68;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 14, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'transparent';
  const facets = [
    { x1: -r, x2: -r * 0.45, shade: 22 },
    { x1: -r * 0.45, x2: 0, shade: 9 },
    { x1: 0, x2: r * 0.45, shade: -10 },
    { x1: r * 0.45, x2: r, shade: -28 },
  ];
  for (const f of facets) {
    ctx.fillStyle = shadeHex(color, f.shade);
    ctx.beginPath();
    ctx.moveTo(0, -r + 14);
    ctx.lineTo(f.x1, 14);
    ctx.quadraticCurveTo((f.x1 + f.x2) * 0.5, 22, f.x2, 14);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, -r + 16);
  ctx.lineTo(-r * 0.45, 13);
  ctx.stroke();

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.45})`;
    ctx.beginPath();
    ctx.arc(0, 14, r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHeartBumper(ctx, color, flash) {
  drawMountingPin(ctx, 0, -34, 22, true);

  const drawHeartPath = () => {
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.bezierCurveTo(-70, 12, -68, -50, -29, -50);
    ctx.bezierCurveTo(-10, -50, 0, -34, 0, -24);
    ctx.bezierCurveTo(0, -34, 10, -50, 29, -50);
    ctx.bezierCurveTo(68, -50, 70, 12, 0, 48);
    ctx.closePath();
  };

  const g = ctx.createRadialGradient(-20, -24, 8, 0, 0, 68);
  g.addColorStop(0, shadeHex(color, 36));
  g.addColorStop(0.65, color);
  g.addColorStop(1, shadeHex(color, -34));
  ctx.fillStyle = g;
  drawHeartPath();
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-24, -26, 13, 7, -0.5, 0, Math.PI * 2);
  ctx.fill();

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.45})`;
    drawHeartPath();
    ctx.fill();
  }
}

/** NEW V2 3D Clay Bumper: Fresh Glossy Summer Strawberry (鲜艳草莓!) */
function drawStrawberryBumper(ctx, flash) {
  drawMountingPin(ctx, 0, 46, 20, false);

  const drawBerryPath = () => {
    ctx.beginPath();
    ctx.moveTo(0, 56);
    ctx.bezierCurveTo(-56, 30, -60, -36, -24, -44);
    ctx.quadraticCurveTo(0, -48, 24, -44);
    ctx.bezierCurveTo(60, -36, 56, 30, 0, 56);
    ctx.closePath();
  };

  const g = ctx.createRadialGradient(-18, -16, 8, 0, 4, 64);
  g.addColorStop(0, '#ff858c');
  g.addColorStop(0.5, '#eb434f');
  g.addColorStop(1, '#ba222f');
  ctx.fillStyle = g;
  drawBerryPath();
  ctx.fill();

  ctx.shadowColor = 'transparent';
  // Gloss highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-20, -14, 10, 18, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Golden cream seeds
  ctx.fillStyle = '#ffe9a8';
  const seeds = [[-22, -6], [0, -10], [22, -6], [-28, 14], [-8, 16], [12, 16], [28, 14], [-14, 34], [10, 34]];
  for (const [sx, sy] of seeds) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, 3.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted 3D green leafy calyx crown
  const lg = ctx.createLinearGradient(0, -58, 0, -28);
  lg.addColorStop(0, '#80d878');
  lg.addColorStop(1, '#449940');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.quadraticCurveTo(-24, -62, -40, -38);
  ctx.quadraticCurveTo(-18, -28, 0, -34);
  ctx.quadraticCurveTo(18, -28, 40, -38);
  ctx.quadraticCurveTo(24, -62, 0, -44);
  ctx.fill();

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.45})`;
    drawBerryPath();
    ctx.fill();
  }
}

/** NEW V2 3D Clay Bumper: Iridescent Window Butterfly with Wing-Flap Recoil (窗台蝴蝶!) */
function drawButterflyBumper(ctx, color, flash, recoil) {
  drawMountingPin(ctx, 0, 36, 18, false);
  const flap = 1 + Math.min(0.22, Math.abs(recoil) * 0.015);

  ctx.save();
  ctx.scale(flap, 1 / Math.sqrt(flap));

  const drawWingPair = (sign) => {
    const ug = ctx.createRadialGradient(sign * 28, -18, 6, sign * 36, -12, 58);
    ug.addColorStop(0, shadeHex(color, 44));
    ug.addColorStop(0.65, color);
    ug.addColorStop(1, shadeHex(color, -26));
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.bezierCurveTo(sign * 38, -62, sign * 84, -36, sign * 62, 6);
    ctx.bezierCurveTo(sign * 44, 18, sign * 14, 12, 0, 4);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = shadeHex(color, 16);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(sign * 50, 12, sign * 58, 52, sign * 24, 50);
    ctx.bezierCurveTo(sign * 8, 48, sign * 2, 26, 0, 14);
    ctx.closePath();
    ctx.fill();

    // Warm shimmer accent dot
    ctx.fillStyle = 'rgba(255, 240, 160, 0.85)';
    ctx.beginPath();
    ctx.arc(sign * 34, -18, 9, 0, Math.PI * 2);
    ctx.fill();
  };

  drawWingPair(-1);
  ctx.shadowColor = 'rgba(42, 50, 66, 0.21)';
  drawWingPair(1);

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#3f3834';
  ctx.beginPath();
  ctx.ellipse(0, 8, 6.5, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.45})`;
    ctx.beginPath();
    ctx.arc(0, 0, 60, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** NEW V2 3D Clay Bumper: Plump Ripe Field Tomato (熟透的番茄!) */
function drawTomatoBumper(ctx, flash) {
  drawMountingPin(ctx, 0, 48, 18, false);

  const g = ctx.createRadialGradient(-20, -18, 8, 0, 4, 66);
  g.addColorStop(0, '#ff8e75');
  g.addColorStop(0.52, '#ef4e3c');
  g.addColorStop(1, '#bd291c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 4, 62, 52, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.46)';
  ctx.beginPath();
  ctx.ellipse(-24, -16, 15, 8.5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Star green calyx on top
  const cg = ctx.createLinearGradient(0, -56, 0, -24);
  cg.addColorStop(0, '#7ed675');
  cg.addColorStop(1, '#41943e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(-10, -58); ctx.lineTo(-18, -42); ctx.lineTo(-38, -44);
  ctx.lineTo(-18, -30); ctx.lineTo(0, -34); ctx.lineTo(18, -30);
  ctx.lineTo(38, -44); ctx.lineTo(18, -42); ctx.lineTo(10, -58);
  ctx.closePath();
  ctx.fill();

  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.45})`;
    ctx.beginPath();
    ctx.ellipse(0, 4, 62, 52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Deterministic crisp impact VFX */
function drawImpactVfx(ctx, obs, camY, time) {
  const dt = time - obs.time;
  if (dt < 0 || dt > 0.72) return;

  const progress = dt / 0.72;
  const alpha = (1 - progress) * (1 - progress);
  const hx = obs.hitX;
  const hy = obs.hitY - camY;
  if (hy < -160 || hy > VIEW_HEIGHT + 160) return;

  ctx.save();
  if (dt < 0.14) {
    const fAlpha = 1 - dt / 0.14;
    const flashR = 30 + (1 - fAlpha) * (obs.isStrong ? 46 : 32);
    const fg = ctx.createRadialGradient(hx, hy, 2, hx, hy, flashR);
    fg.addColorStop(0, `rgba(255, 255, 255, ${fAlpha * 0.95})`);
    fg.addColorStop(0.55, `rgba(255, 244, 184, ${fAlpha * 0.55})`);
    fg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(hx, hy, flashR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = obs.splashType === 'droplets' ? '#6db7f5' : obs.color;
  ctx.globalAlpha = alpha * (obs.isStrong ? 0.85 : 0.65);
  ctx.lineWidth = Math.max(2, (obs.isStrong ? 7.6 : 5.6) * (1 - progress));
  ctx.beginPath();
  ctx.arc(hx, hy, 26 + progress * (obs.isStrong ? 116 : 92), 0, Math.PI * 2);
  ctx.stroke();

  const count = obs.isStrong ? 7 : 5;
  for (let p = 0; p < count; p++) {
    const seed = obs.id * 31 + p * 17;
    const spread = ((seed % 100) / 100 - 0.5) * 2.2;
    const speed = 130 + ((seed * 7) % 150);
    const vx = Math.sin(spread) * speed;
    const vy = -Math.abs(Math.cos(spread)) * speed - 70;

    const px = hx + vx * dt;
    const py = hy + vy * dt + 490 * dt * dt;

    ctx.globalAlpha = alpha * 0.94;
    if (obs.splashType === 'droplets') {
      ctx.fillStyle = '#5eb0f5';
      ctx.beginPath();
      ctx.ellipse(px, py, 6, 9.5, spread * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.splashType === 'petals') {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(dt * 5 + p);
      ctx.fillStyle = '#f8d24c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (obs.splashType === 'hearts') {
      ctx.fillStyle = p % 2 === 0 ? '#f48aa8' : '#e65353';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('♥', px - 9, py + 9);
    } else if (obs.splashType === 'berries' || obs.splashType === 'sparkles') {
      ctx.fillStyle = obs.splashType === 'berries' ? (p % 2 === 0 ? '#ff6f80' : '#ffe17d') : '#ffe078';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('✦', px - 8, py + 8);
    } else if (obs.splashType === 'notes') {
      ctx.fillStyle = shadeHex(obs.color, -18);
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(p % 2 === 0 ? '♪' : '♫', px - 8, py + 8);
    } else {
      ctx.fillStyle = obs.color;
      ctx.beginPath();
      ctx.arc(px, py, 6.2 * (1 - progress * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMarble(ctx, plan, time, ball) {
  const bx = ball.x;
  const by = ball.y - ball.cameraY;
  const colors = plan.theme.marbleColors;

  let squash = 0;
  let impactAngle = 0;
  for (let i = 0; i < plan.obstacles.length; i++) {
    const obs = plan.obstacles[i];
    const dt = time - obs.time;
    if (dt >= 0 && dt < 0.095) {
      squash = Math.sin((1 - dt / 0.095) * Math.PI * 0.5) * (obs.isStrong ? 0.25 : 0.18);
      impactAngle = obs.angle;
      break;
    }
    if (obs.time > time + 0.1) break;
  }

  ctx.save();
  for (let k = 1; k <= 7; k++) {
    const pastT = Math.max(0, time - k * 0.02);
    const prev = plan.evaluateBall(pastT);
    const frac = 1 - k / 8;
    ctx.fillStyle = colors.light;
    ctx.globalAlpha = frac * 0.24;
    ctx.beginPath();
    ctx.arc(prev.x, prev.y - ball.cameraY, MARBLE_RADIUS * (0.4 + frac * 0.42), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(bx, by);
  if (squash > 0.005) {
    ctx.rotate(impactAngle);
    ctx.scale(1 + squash, 1 - squash * 0.92);
    ctx.rotate(-impactAngle);
  }

  ctx.save();
  ctx.shadowColor = 'rgba(32, 46, 78, 0.28)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 16;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = colors.base;
  ctx.beginPath();
  ctx.arc(0, 0, MARBLE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, MARBLE_RADIUS, 0, Math.PI * 2);
  ctx.clip();

  const bodyGrad = ctx.createRadialGradient(-10, -11, 4, 2, 2, MARBLE_RADIUS * 1.15);
  bodyGrad.addColorStop(0, colors.light);
  bodyGrad.addColorStop(0.5, colors.base);
  bodyGrad.addColorStop(1, colors.deep);
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(-MARBLE_RADIUS, -MARBLE_RADIUS, MARBLE_RADIUS * 2, MARBLE_RADIUS * 2);

  ctx.save();
  ctx.rotate(ball.roll);
  ctx.strokeStyle = colors.stripe;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 6.8;
  ctx.lineCap = 'round';
  for (let s = 0; s < 3; s++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(-2, -3);
    ctx.bezierCurveTo(11, -20, 26, -12, 29, 13);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-10, -11, 8.5, 5, -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(195, 224, 255, 0.48)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, MARBLE_RADIUS - 2, 0.25, 1.45);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawAmbientWeather(ctx, ambientType, time, camY) {
  ctx.save();
  if (ambientType === 'rain' || ambientType === 'maple') {
    ctx.strokeStyle = 'rgba(98, 126, 158, 0.30)';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const rx = ((i * 239 + time * 240) % (WORLD_WIDTH + 180)) - 90;
      const ry = ((i * 197 + time * 1280 - camY * 0.25) % (VIEW_HEIGHT + 220)) - 110;
      const len = 38 + (i % 4) * 14;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.22, ry + len);
      ctx.stroke();
    }
    if (ambientType === 'maple') {
      // Drifting autumn red-orange courtyard maple leaves!
      for (let i = 0; i < 14; i++) {
        const lx = ((i * 227 + Math.sin(time * 0.8 + i) * 75 + time * 30) % (WORLD_WIDTH + 120)) - 60;
        const ly = ((i * 251 + time * 115 - camY * 0.18) % (VIEW_HEIGHT + 180)) - 90;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(time * 1.1 + i * 0.9);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 118, 66, 0.72)' : 'rgba(244, 174, 72, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 7, 0.3, 0, Math.PI * 2);
        ctx.ellipse(0, 0, 7, 14, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  } else if (ambientType === 'butterflies') {
    for (let i = 0; i < 12; i++) {
      const bx = ((i * 193 + Math.sin(time * 1.2 + i * 1.7) * 80) % (WORLD_WIDTH - 100)) + 50;
      const by = VIEW_HEIGHT - (((i * 223 + time * 62 + camY * 0.12) % (VIEW_HEIGHT + 180)) - 90);
      const wing = 0.55 + 0.45 * Math.abs(Math.sin(time * 8 + i));
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(time * 1.5 + i) * 0.25);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 186, 248, 0.62)' : 'rgba(176, 152, 246, 0.56)';
      ctx.beginPath();
      ctx.ellipse(-8 * wing, -4, 10 * wing, 7, -0.4, 0, Math.PI * 2);
      ctx.ellipse(8 * wing, -4, 10 * wing, 7, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (ambientType === 'petals') {
    for (let i = 0; i < 22; i++) {
      const px = ((i * 173 + Math.sin(time * 0.9 + i) * 65 + time * 24) % (WORLD_WIDTH + 100)) - 50;
      const py = ((i * 211 + time * 98 - camY * 0.16) % (VIEW_HEIGHT + 160)) - 80;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(time * 1.4 + i * 0.8);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(246, 178, 198, 0.72)' : 'rgba(248, 212, 74, 0.82)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (ambientType === 'hearts') {
    for (let i = 0; i < 18; i++) {
      const hx = ((i * 199 + Math.sin(time * 0.7 + i) * 45) % (WORLD_WIDTH - 80)) + 40;
      const hy = VIEW_HEIGHT - (((i * 173 + time * 70 + camY * 0.14) % (VIEW_HEIGHT + 160)) - 80);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 146, 176, 0.45)' : 'rgba(232, 92, 108, 0.34)';
      ctx.font = `${28 + (i % 3) * 8}px sans-serif`;
      ctx.fillText('♥', hx, hy);
    }
  } else {
    ctx.fillStyle = 'rgba(130, 124, 114, 0.22)';
    for (let i = 0; i < 14; i++) {
      const nx = ((i * 217 + Math.sin(time * 0.6 + i) * 40) % (WORLD_WIDTH - 100)) + 50;
      const ny = ((i * 263 + time * 35 - camY * 0.18) % (VIEW_HEIGHT + 140)) - 70;
      ctx.font = `600 ${28 + (i % 3) * 10}px sans-serif`;
      ctx.fillText(ambientType === 'sparkles' ? '✦' : (i % 2 === 0 ? '♪' : '♫'), nx, ny);
    }
  }
  ctx.restore();
}

/** Draw 2-line poetic movie-storyboard lyric cards */
function drawInlineLyrics(ctx, lyrics, camY, time) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const ly of lyrics) {
    const sy = ly.y - camY;
    if (sy < -180 || sy > VIEW_HEIGHT + 180) continue;

    const dt = time - ly.time;
    const isActive = dt >= -0.4 && dt <= 5.2;
    const scale = isActive ? 1 + Math.sin(Math.min(1, Math.max(0, (dt + 0.4) / 0.5)) * Math.PI * 0.5) * 0.045 : 1;

    ctx.save();
    ctx.translate(ly.x, sy);
    ctx.rotate(ly.tilt);
    ctx.scale(scale, scale);

    if (ly.isCredit) {
      const creditText = `· ${ly.text} ·`;
      ctx.font = `600 40px ${HANDWRITING_FONT}`;
      ctx.strokeStyle = 'rgba(255, 253, 248, 0.85)';
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeText(creditText, 0, 0);
      ctx.fillStyle = '#5c554b';
      ctx.fillText(creditText, 0, 0);
      ctx.restore();
      continue;
    }

    const lines = ly.lines && ly.lines.length > 0 ? ly.lines : [ly.text];
    const fontSize = lines.length > 1 ? 60 : (ly.text.length > 10 ? 56 : 64);
    const lineGap = 78;
    const startY = -((lines.length - 1) * lineGap) / 2;

    ctx.font = `700 ${fontSize}px ${HANDWRITING_FONT}`;

    lines.forEach((txt, idx) => {
      const lineY = startY + idx * lineGap;
      const width = Math.min(920, ctx.measureText(txt).width + 44);
      drawHighlighterStroke(ctx, 0, lineY + fontSize * 0.34, width, 28, ly.highlightColor);

      ctx.strokeStyle = 'rgba(255, 253, 248, 0.88)';
      ctx.lineWidth = 9;
      ctx.lineJoin = 'round';
      ctx.strokeText(txt, 0, lineY);

      ctx.fillStyle = isActive ? '#1a1714' : '#332f2a';
      ctx.fillText(txt, 0, lineY);
    });

    ctx.restore();
  }
  ctx.restore();
}

export function renderSceneFrame(ctx, plan, time, options = {}) {
  const showStickers = options.showStickers ?? true;
  const showLyrics = options.showLyrics ?? true;

  const ball = plan.evaluateBall(time);
  const camY = ball.cameraY;
  const chapterState = plan.getChapterInfo(time);

  // 1. Smoothly interpolated background + warm paper grain
  ctx.fillStyle = chapterState.bgCss;
  ctx.fillRect(0, 0, WORLD_WIDTH, VIEW_HEIGHT);

  const grain = getPaperPattern(ctx);
  if (grain) {
    ctx.save();
    ctx.translate(0, -(camY % 128));
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, WORLD_WIDTH, VIEW_HEIGHT + 128);
    ctx.restore();
  }

  const vig = ctx.createRadialGradient(
    WORLD_WIDTH / 2, VIEW_HEIGHT * 0.46, 360,
    WORLD_WIDTH / 2, VIEW_HEIGHT * 0.5, 1180
  );
  vig.addColorStop(0, 'rgba(255,255,255,0)');
  vig.addColorStop(1, 'rgba(40,36,30,0.065)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD_WIDTH, VIEW_HEIGHT);

  // 2. Ambient weather layer
  drawAmbientWeather(ctx, chapterState.chapter.ambient, time, camY);

  // 3. Large edge-bleed magazine die-cut stickers
  if (showStickers) {
    for (const st of plan.stickers) {
      const sy = st.y - camY;
      if (sy < -220 || sy > VIEW_HEIGHT + 220) continue;
      const sprite = getStickerSprite(st.kind);
      ctx.save();
      ctx.translate(st.x, sy);
      ctx.rotate(st.rotation);
      const drawDim = 228 * st.scale;
      ctx.drawImage(sprite, -drawDim / 2, -drawDim / 2, drawDim, drawDim);
      ctx.restore();
    }
  }

  // 4. Opening cover header
  drawOpeningHeader(ctx, plan, camY);

  // 5. Curved musical-staff bridges (opening + mid-song chapter transitions!)
  for (const bridge of plan.bridges) {
    drawStaffBridge(ctx, bridge, camY);
  }

  // 6. V2 25%-larger 3D clay obstacles + impact burst VFX
  for (const obs of plan.obstacles) {
    drawObstacle(ctx, obs, camY, time);
  }
  for (const obs of plan.obstacles) {
    drawImpactVfx(ctx, obs, camY, time);
  }

  // 7. 2-Line poetic lyric cards (above obstacles, below marble)
  if (showLyrics) {
    drawInlineLyrics(ctx, plan.lyrics, camY, time);
  }

  // 8. Swirled 3D glass marble on top
  drawMarble(ctx, plan, time, ball);

  return chapterState;
}
