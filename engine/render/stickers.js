/**
 * Procedural Die-Cut Hand-Journal Sticker Sprite Cache.
 * Renders clean vector illustrations into offscreen canvases and automatically adds
 * a crisp organic thick white die-cut sticker border + subtle paper shadow.
 */

import { SEAL_FONT_STACK } from '../config/fontStacks.js';

const SPRITE_SIZE = 210;
const spriteCache = new Map();

function drawInkStyle(ctx, lineWidth = 4) {
  ctx.strokeStyle = '#2d2926';
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const ART_DRAWERS = {
  sparrow(ctx) {
    // Wire line + cute summer sparrow perched on it (summer journal motif)
    drawInkStyle(ctx, 3.8);
    ctx.beginPath();
    ctx.moveTo(24, 144);
    ctx.quadraticCurveTo(105, 152, 186, 138);
    ctx.stroke();

    // Little feet
    ctx.beginPath();
    ctx.moveTo(96, 132); ctx.lineTo(94, 147);
    ctx.moveTo(112, 132); ctx.lineTo(114, 147);
    ctx.stroke();

    // Tail
    ctx.fillStyle = '#9c6e49';
    ctx.beginPath();
    ctx.moveTo(68, 110); ctx.lineTo(34, 126); ctx.lineTo(44, 136); ctx.lineTo(78, 122);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Plump belly & warm brown body
    ctx.fillStyle = '#f6ebd7';
    ctx.beginPath();
    ctx.ellipse(106, 108, 36, 29, -0.15, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Brown cap & wing
    ctx.fillStyle = '#b98256';
    ctx.beginPath();
    ctx.arc(124, 82, 22, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#a87148';
    ctx.beginPath();
    ctx.ellipse(93, 104, 24, 15, -0.25, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Cute beak
    ctx.fillStyle = '#f3b23f';
    ctx.beginPath();
    ctx.moveTo(143, 83); ctx.lineTo(160, 88); ctx.lineTo(142, 95);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Eye + rosy cheek
    ctx.fillStyle = '#25211e';
    ctx.beginPath(); ctx.arc(131, 84, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(244, 134, 140, 0.65)';
    ctx.beginPath(); ctx.arc(127, 94, 5.5, 0, Math.PI * 2); ctx.fill();

    // Little chirp musical note
    ctx.fillStyle = '#f4b93e';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('♪', 155, 68);
  },

  wheat(ctx) {
    // Golden summer wheat / rice ears (meadow harvest motif)
    drawInkStyle(ctx, 3.6);
    const stalks = [
      { x0: 88, y0: 175, cx: 82, cy: 112, x1: 66, y1: 42, tilt: -0.25 },
      { x0: 105, y0: 178, cx: 108, cy: 110, x1: 116, y1: 34, tilt: 0.1 },
      { x0: 120, y0: 174, cx: 132, cy: 118, x1: 152, y1: 58, tilt: 0.36 },
    ];
    for (const s of stalks) {
      ctx.strokeStyle = '#7c8f43';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(s.x0, s.y0);
      ctx.quadraticCurveTo(s.cx, s.cy, s.x1, s.y1);
      ctx.stroke();

      // Grains along upper half
      drawInkStyle(ctx, 2.8);
      for (let k = 0; k < 5; k++) {
        const u = 0.45 + k * 0.12;
        const gx = (1 - u) * (1 - u) * s.x0 + 2 * (1 - u) * u * s.cx + u * u * s.x1;
        const gy = (1 - u) * (1 - u) * s.y0 + 2 * (1 - u) * u * s.cy + u * u * s.y1;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(gx + side * 7, gy);
          ctx.rotate(s.tilt + side * 0.48);
          ctx.fillStyle = k % 2 === 0 ? '#f6cb51' : '#e9ae35';
          ctx.beginPath();
          ctx.ellipse(0, 0, 6.5, 12.5, 0, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
    }
    // Red ribbon tie
    ctx.fillStyle = '#e76f78';
    drawInkStyle(ctx, 3);
    drawRoundedRect(ctx, 84, 146, 40, 12, 5);
    ctx.fill(); ctx.stroke();
  },

  cassette(ctx) {
    drawInkStyle(ctx, 4);
    ctx.fillStyle = '#539fb0';
    drawRoundedRect(ctx, 30, 56, 150, 98, 12);
    ctx.fill(); ctx.stroke();

    // Cream label
    ctx.fillStyle = '#faf3df';
    drawRoundedRect(ctx, 43, 68, 124, 58, 6);
    ctx.fill(); ctx.stroke();

    // Warm stripe
    ctx.fillStyle = '#f2a54a';
    ctx.fillRect(45, 72, 120, 14);

    // Dark window + reels
    ctx.fillStyle = '#2d2a28';
    drawRoundedRect(ctx, 64, 92, 82, 26, 10);
    ctx.fill();

    for (const rx of [82, 128]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(rx, 105, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2d2a28';
      ctx.beginPath(); ctx.arc(rx, 105, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Bottom trapezoid
    ctx.fillStyle = '#3c7e8d';
    ctx.beginPath();
    ctx.moveTo(58, 154); ctx.lineTo(68, 134); ctx.lineTo(142, 134); ctx.lineTo(152, 154);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  },

  mic(ctx) {
    drawInkStyle(ctx, 4);
    // Base stand
    ctx.fillStyle = '#bcc5d1';
    ctx.beginPath(); ctx.ellipse(105, 168, 34, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9ea8b6';
    drawRoundedRect(ctx, 99, 126, 12, 42, 4); ctx.fill(); ctx.stroke();

    // U-bracket
    ctx.beginPath();
    ctx.arc(105, 96, 36, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Mic capsule
    ctx.fillStyle = '#dce3ec';
    drawRoundedRect(ctx, 79, 44, 52, 74, 26);
    ctx.fill(); ctx.stroke();

    // Grille lines
    ctx.lineWidth = 3.2;
    for (let y = 58; y <= 104; y += 11) {
      ctx.beginPath();
      ctx.moveTo(85, y); ctx.lineTo(125, y);
      ctx.stroke();
    }
    // Yellow sound bursts
    ctx.strokeStyle = '#f2b738';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(142, 68); ctx.lineTo(158, 60);
    ctx.moveTo(145, 82); ctx.lineTo(164, 82);
    ctx.moveTo(142, 96); ctx.lineTo(158, 104);
    ctx.stroke();
  },

  guitar(ctx) {
    ctx.save();
    ctx.translate(105, 105);
    ctx.rotate(0.55);
    drawInkStyle(ctx, 3.8);

    // Neck & headstock
    ctx.fillStyle = '#8b5732';
    drawRoundedRect(ctx, -7, -86, 14, 72, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6c4022';
    drawRoundedRect(ctx, -12, -98, 24, 20, 4); ctx.fill(); ctx.stroke();

    // Acoustic body (figure-8)
    ctx.fillStyle = '#e59a45';
    ctx.beginPath();
    ctx.arc(0, 6, 28, 0, Math.PI * 2);
    ctx.arc(0, 46, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-26, -6);
    ctx.bezierCurveTo(-36, 12, -16, 20, -34, 34);
    ctx.bezierCurveTo(-48, 62, -26, 86, 0, 86);
    ctx.bezierCurveTo(26, 86, 48, 62, 34, 34);
    ctx.bezierCurveTo(16, 20, 36, 12, 26, -6);
    ctx.bezierCurveTo(18, -22, -18, -22, -26, -6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Soundhole & bridge
    ctx.fillStyle = '#3b2517';
    ctx.beginPath(); ctx.arc(0, 14, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawRoundedRect(ctx, -15, 48, 30, 8, 3); ctx.fill();
    ctx.restore();
  },

  ipod(ctx) {
    drawInkStyle(ctx, 4);
    // Earbud cord
    ctx.beginPath();
    ctx.moveTo(118, 152);
    ctx.bezierCurveTo(155, 166, 174, 126, 152, 104);
    ctx.bezierCurveTo(138, 92, 162, 74, 172, 88);
    ctx.stroke();

    ctx.fillStyle = '#7bb4ec';
    drawRoundedRect(ctx, 46, 38, 86, 134, 14);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#e8f4ff';
    drawRoundedRect(ctx, 57, 50, 64, 48, 6);
    ctx.fill(); ctx.stroke();

    // Click wheel
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(89, 134, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7bb4ec';
    ctx.beginPath(); ctx.arc(89, 134, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  },

  keyboard(ctx) {
    ctx.save();
    ctx.translate(105, 105);
    ctx.rotate(-0.14);
    drawInkStyle(ctx, 4);
    ctx.fillStyle = '#33302e';
    drawRoundedRect(ctx, -74, -42, 148, 84, 10);
    ctx.fill(); ctx.stroke();

    const keyW = 20;
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = '#fffdf8';
      drawRoundedRect(ctx, -70 + i * keyW, -32, keyW - 1, 68, 3);
      ctx.fill(); ctx.stroke();
    }
    const blackIdx = [0, 1, 3, 4, 5];
    for (const bi of blackIdx) {
      ctx.fillStyle = '#252321';
      drawRoundedRect(ctx, -57 + bi * keyW, -32, 13, 42, 2);
      ctx.fill();
    }
    ctx.restore();
  },

  vinyl(ctx) {
    drawInkStyle(ctx, 4);
    ctx.fillStyle = '#262425';
    ctx.beginPath(); ctx.arc(105, 105, 68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2.5;
    for (const r of [54, 43, 34]) {
      ctx.beginPath(); ctx.arc(105, 105, r, -0.4, 1.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(105, 105, r, 2.7, 4.1); ctx.stroke();
    }

    drawInkStyle(ctx, 3.5);
    ctx.fillStyle = '#ef7e6e';
    ctx.beginPath(); ctx.arc(105, 105, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath(); ctx.arc(105, 105, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  },

  balloon(ctx) {
    drawInkStyle(ctx, 3.8);
    // Ropes & basket
    ctx.beginPath();
    ctx.moveTo(89, 136); ctx.lineTo(93, 156);
    ctx.moveTo(121, 136); ctx.lineTo(117, 156);
    ctx.stroke();

    ctx.fillStyle = '#d7924f';
    drawRoundedRect(ctx, 90, 154, 30, 22, 5); ctx.fill(); ctx.stroke();

    // Rainbow balloon stripes clipped inside balloon path
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(105, 138);
    ctx.bezierCurveTo(50, 128, 46, 36, 105, 36);
    ctx.bezierCurveTo(164, 36, 160, 128, 105, 138);
    ctx.closePath();
    ctx.clip();

    const stripes = ['#f26a6a', '#f7a548', '#fae05c', '#7ed47b', '#6cb2f7', '#a78bf2'];
    const sw = 120 / stripes.length;
    stripes.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(45 + i * sw, 32, sw + 1, 110);
    });
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(105, 138);
    ctx.bezierCurveTo(50, 128, 46, 36, 105, 36);
    ctx.bezierCurveTo(164, 36, 160, 128, 105, 138);
    ctx.closePath();
    ctx.stroke();
  },

  radio(ctx) {
    drawInkStyle(ctx, 4);
    // Antenna
    ctx.beginPath(); ctx.moveTo(60, 68); ctx.lineTo(132, 34); ctx.stroke();
    ctx.fillStyle = '#c47b43';
    drawRoundedRect(ctx, 34, 66, 142, 92, 14); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#f8ecd4';
    drawRoundedRect(ctx, 48, 82, 74, 60, 8); ctx.fill(); ctx.stroke();

    ctx.lineWidth = 3;
    for (let y = 94; y <= 130; y += 12) {
      ctx.beginPath(); ctx.moveTo(56, y); ctx.lineTo(114, y); ctx.stroke();
    }

    drawInkStyle(ctx, 3.5);
    ctx.fillStyle = '#f2c155';
    ctx.beginPath(); ctx.arc(148, 98, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(148, 132, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  },

  paperPlane(ctx) {
    drawInkStyle(ctx, 3.8);
    // Dashed flight trail
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = '#6c7c91';
    ctx.beginPath();
    ctx.moveTo(32, 152);
    ctx.bezierCurveTo(58, 166, 98, 158, 84, 136);
    ctx.stroke();
    ctx.restore();

    // Plane wings
    ctx.fillStyle = '#d9edff';
    ctx.beginPath();
    ctx.moveTo(168, 48); ctx.lineTo(42, 98); ctx.lineTo(94, 116); ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#9ecaf5';
    ctx.beginPath();
    ctx.moveTo(168, 48); ctx.lineTo(94, 116); ctx.lineTo(110, 148); ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#f4faff';
    ctx.beginPath();
    ctx.moveTo(168, 48); ctx.lineTo(110, 148); ctx.lineTo(148, 130); ctx.closePath();
    ctx.fill(); ctx.stroke();
  },

  pinwheel(ctx) {
    drawInkStyle(ctx, 3.8);
    // Wooden stick
    ctx.fillStyle = '#d79c5a';
    drawRoundedRect(ctx, 100, 96, 10, 82, 4); ctx.fill(); ctx.stroke();

    const colors = ['#f37a86', '#f7d556', '#7bd483', '#75b5f6'];
    ctx.save();
    ctx.translate(105, 88);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(32, -16, 48, -42);
      ctx.quadraticCurveTo(10, -48, 0, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#fff5d1';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  },

  flowerBunch(ctx) {
    drawInkStyle(ctx, 3.6);
    ctx.strokeStyle = '#5f9e4c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(74, 168); ctx.quadraticCurveTo(96, 128, 118, 72);
    ctx.moveTo(74, 168); ctx.quadraticCurveTo(114, 134, 138, 104);
    ctx.stroke();

    const blooms = [
      { x: 118, y: 66, r: 22 },
      { x: 88, y: 92, r: 19 },
      { x: 136, y: 102, r: 19 },
      { x: 110, y: 124, r: 17 },
    ];
    drawInkStyle(ctx, 3);
    for (const b of blooms) {
      ctx.fillStyle = '#fbd84d';
      for (let a = 0; a < 5; a++) {
        const ang = (a * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(ang) * b.r * 0.56, b.y + Math.sin(ang) * b.r * 0.56, b.r * 0.48, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#8b572a';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.3, 0, Math.PI * 2); ctx.fill();
    }
  },

  rainCloud(ctx) {
    drawInkStyle(ctx, 4);
    ctx.fillStyle = '#b4c0ce';
    ctx.beginPath();
    ctx.arc(72, 92, 26, Math.PI * 0.5, Math.PI * 1.55);
    ctx.arc(102, 72, 32, Math.PI * 1.05, Math.PI * 1.95);
    ctx.arc(136, 90, 26, Math.PI * 1.4, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Cute falling rain drops
    ctx.fillStyle = '#6db5f5';
    const drops = [[68, 134], [92, 146], [116, 134], [138, 146], [80, 166], [124, 164]];
    for (const [dx, dy] of drops) {
      ctx.beginPath();
      ctx.moveTo(dx, dy - 12);
      ctx.quadraticCurveTo(dx + 9, dy + 4, dx, dy + 9);
      ctx.quadraticCurveTo(dx - 9, dy + 4, dx, dy - 12);
      ctx.fill(); ctx.stroke();
    }
  },

  rainWindow(ctx) {
    drawInkStyle(ctx, 4);
    ctx.fillStyle = '#99653c';
    drawRoundedRect(ctx, 40, 42, 130, 126, 8); ctx.fill(); ctx.stroke();

    // Panes
    const panes = [[52, 54, 48, 102], [110, 54, 48, 102]];
    for (const [px, py, pw, ph] of panes) {
      const grad = ctx.createLinearGradient(px, py, px, py + ph);
      grad.addColorStop(0, '#9cc4e6');
      grad.addColorStop(0.74, '#cbe1f5');
      grad.addColorStop(0.75, '#769a68');
      grad.addColorStop(1, '#58784d');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeRect(px, py, pw, ph);

      // Rain streaks on glass
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px + 14, py + 16); ctx.lineTo(px + 10, py + 44);
      ctx.moveTo(px + 32, py + 28); ctx.lineTo(px + 28, py + 62);
      ctx.stroke();
      drawInkStyle(ctx, 4);
    }
  },

  rainBoots(ctx) {
    drawInkStyle(ctx, 4);
    const drawBoot = (ox, oy) => {
      ctx.fillStyle = '#f8d247';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + 38, oy);
      ctx.lineTo(ox + 38, oy + 76);
      ctx.quadraticCurveTo(ox + 64, oy + 76, ox + 64, oy + 96);
      ctx.lineTo(ox, oy + 96);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Dark sole
      ctx.fillStyle = '#33312e';
      ctx.fillRect(ox, oy + 88, 64, 10);
      ctx.strokeRect(ox, oy + 88, 64, 10);
    };
    drawBoot(42, 54);
    drawBoot(96, 62);
  },

  wind(ctx) {
    drawInkStyle(ctx, 4);
    const swirls = [
      { y: 78, w: 122, r: 16, col: '#69b4f2' },
      { y: 108, w: 138, r: 18, col: '#8dc8f7' },
      { y: 132, w: 94, r: 12, col: '#69b4f2' },
    ];
    for (const s of swirls) {
      ctx.strokeStyle = s.col;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(36, s.y);
      ctx.lineTo(36 + s.w - s.r, s.y);
      ctx.arc(36 + s.w - s.r, s.y - s.r, s.r, Math.PI * 0.5, -Math.PI * 0.9, true);
      ctx.stroke();
    }
    // Two drifting green leaves
    drawInkStyle(ctx, 3);
    ctx.fillStyle = '#7ac96b';
    for (const [lx, ly, rot] of [[56, 66, -0.5], [156, 126, 0.4]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },

  windChime(ctx) {
    // Summer glass wind chime (盛夏玻璃风铃)
    drawInkStyle(ctx, 3.6);
    // Hanging string
    ctx.beginPath();
    ctx.moveTo(105, 22); ctx.lineTo(105, 44);
    ctx.moveTo(105, 96); ctx.lineTo(105, 118);
    ctx.stroke();

    // Translucent sky-blue glass bell dome
    const g = ctx.createRadialGradient(94, 62, 6, 105, 72, 34);
    g.addColorStop(0, '#eef9ff');
    g.addColorStop(0.55, '#9cd7fa');
    g.addColorStop(1, '#5fa8df');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(105, 76, 32, Math.PI, 0);
    ctx.quadraticCurveTo(137, 94, 126, 98);
    ctx.lineTo(84, 98);
    ctx.quadraticCurveTo(73, 94, 73, 76);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Specular highlight & floral paint dot
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(90, 66, 6, 11, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f9d85c';
    ctx.beginPath(); ctx.arc(118, 78, 6, 0, Math.PI * 2); ctx.fill();

    // Paper Tanzaku wish strip fluttering below
    ctx.save();
    ctx.translate(105, 116);
    ctx.rotate(0.12);
    ctx.fillStyle = '#fff5d9';
    drawRoundedRect(ctx, -16, 0, 32, 62, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f28290';
    ctx.fillRect(-14, 42, 28, 12);
    ctx.restore();
  },

  pencil(ctx) {
    // Yellow sketching pencil with pink eraser
    ctx.save();
    ctx.translate(105, 105);
    ctx.rotate(-0.68);
    drawInkStyle(ctx, 3.8);

    // Eraser
    ctx.fillStyle = '#f499ad';
    drawRoundedRect(ctx, -74, -14, 24, 28, 7); ctx.fill(); ctx.stroke();
    // Silver ferrule
    ctx.fillStyle = '#d3dbe3';
    ctx.fillRect(-52, -14, 14, 28); ctx.strokeRect(-52, -14, 14, 28);
    // Yellow barrel
    ctx.fillStyle = '#f8cf4e';
    ctx.fillRect(-38, -14, 86, 28); ctx.strokeRect(-38, -14, 86, 28);
    ctx.fillStyle = '#e5b32e';
    ctx.fillRect(-38, 2, 86, 12);
    ctx.strokeRect(-38, -14, 86, 28);

    // Wood cone + graphite tip
    ctx.fillStyle = '#f3d7b0';
    ctx.beginPath();
    ctx.moveTo(48, -14); ctx.lineTo(82, 0); ctx.lineTo(48, 14);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#302c2a';
    ctx.beginPath();
    ctx.moveTo(68, -6); ctx.lineTo(82, 0); ctx.lineTo(68, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  },

  strawberry(ctx) {
    // Fresh bright summer strawberry (鲜艳草莓)
    drawInkStyle(ctx, 3.8);
    // Plump heart-shaped berry body
    const g = ctx.createRadialGradient(90, 88, 10, 105, 110, 56);
    g.addColorStop(0, '#ff7b82');
    g.addColorStop(0.55, '#eb434d');
    g.addColorStop(1, '#c42733');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(105, 166);
    ctx.bezierCurveTo(50, 140, 44, 72, 82, 64);
    ctx.quadraticCurveTo(105, 62, 128, 64);
    ctx.bezierCurveTo(166, 72, 160, 140, 105, 166);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Cute cream seeds
    ctx.fillStyle = '#ffebb3';
    const seeds = [
      [82, 92], [105, 90], [128, 92],
      [74, 114], [94, 116], [116, 116], [134, 114],
      [88, 138], [105, 144], [122, 138],
    ];
    for (const [sx, sy] of seeds) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 3.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Green leafy crown + stem
    ctx.fillStyle = '#5eb858';
    ctx.beginPath();
    ctx.moveTo(105, 64);
    ctx.quadraticCurveTo(84, 44, 68, 64);
    ctx.quadraticCurveTo(88, 74, 105, 72);
    ctx.quadraticCurveTo(122, 74, 142, 64);
    ctx.quadraticCurveTo(126, 44, 105, 64);
    ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(105, 58); ctx.quadraticCurveTo(108, 42, 118, 36);
    ctx.stroke();
  },

  cat(ctx) {
    // Cozy orange-and-white kitty head (听故事的小猫)
    drawInkStyle(ctx, 3.8);
    // Pointy ears
    ctx.fillStyle = '#f3ad58';
    ctx.beginPath();
    ctx.moveTo(56, 86); ctx.lineTo(54, 44); ctx.lineTo(88, 64);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(154, 86); ctx.lineTo(156, 44); ctx.lineTo(122, 64);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Pink inner ears
    ctx.fillStyle = '#f7b2be';
    ctx.beginPath(); ctx.moveTo(62, 78); ctx.lineTo(61, 56); ctx.lineTo(80, 68); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(148, 78); ctx.lineTo(149, 56); ctx.lineTo(130, 68); ctx.closePath(); ctx.fill();

    // Round face
    ctx.fillStyle = '#fff9ee';
    ctx.beginPath();
    ctx.ellipse(105, 112, 54, 46, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Ginger forehead patch
    ctx.save();
    ctx.beginPath(); ctx.ellipse(105, 112, 52, 44, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#f3ad58';
    ctx.beginPath(); ctx.arc(82, 70, 34, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(132, 74, 28, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.beginPath(); ctx.ellipse(105, 112, 54, 46, 0, 0, Math.PI * 2); ctx.stroke();

    // Happy eyes, pink nose & w-mouth
    ctx.fillStyle = '#2b2724';
    ctx.beginPath(); ctx.arc(84, 110, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(126, 110, 5.2, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#f28fa2';
    ctx.beginPath(); ctx.arc(105, 118, 4.5, 0, Math.PI * 2); ctx.fill();

    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(95, 125); ctx.quadraticCurveTo(100, 132, 105, 124);
    ctx.quadraticCurveTo(110, 132, 115, 125);
    ctx.stroke();

    // Whiskers
    ctx.beginPath();
    ctx.moveTo(42, 112); ctx.lineTo(64, 115);
    ctx.moveTo(44, 124); ctx.lineTo(65, 122);
    ctx.moveTo(168, 112); ctx.lineTo(146, 115);
    ctx.moveTo(166, 124); ctx.lineTo(145, 122);
    ctx.stroke();
  },

  butterfly(ctx) {
    // Graceful blue-gold window butterfly (窗台蝴蝶)
    ctx.save();
    ctx.translate(105, 105);
    ctx.rotate(-0.18);
    drawInkStyle(ctx, 3.6);

    const drawSide = (sign) => {
      // Upper wing
      ctx.fillStyle = '#8ec5f8';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.bezierCurveTo(sign * 42, -62, sign * 80, -34, sign * 58, 4);
      ctx.bezierCurveTo(sign * 44, 16, sign * 16, 12, 0, 4);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Lower wing
      ctx.fillStyle = '#b9dcfa';
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(sign * 48, 12, sign * 56, 54, sign * 24, 52);
      ctx.bezierCurveTo(sign * 8, 50, sign * 2, 28, 0, 14);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Warm golden accent spot
      ctx.fillStyle = '#fae078';
      ctx.beginPath(); ctx.arc(sign * 34, -18, 9, 0, Math.PI * 2); ctx.fill();
    };
    drawSide(-1);
    drawSide(1);

    // Body + antennae
    ctx.fillStyle = '#3b3634';
    ctx.beginPath(); ctx.ellipse(0, 8, 6, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-2, -18); ctx.quadraticCurveTo(-12, -38, -22, -40);
    ctx.moveTo(2, -18); ctx.quadraticCurveTo(12, -38, 22, -40);
    ctx.stroke();
    ctx.restore();
  },

  mapleLeaf(ctx) {
    // Autumn courtyard fallen leaf (院子落叶)
    ctx.save();
    ctx.translate(105, 108);
    ctx.rotate(0.2);
    drawInkStyle(ctx, 3.8);

    const g = ctx.createLinearGradient(-45, -55, 45, 50);
    g.addColorStop(0, '#f6b34b');
    g.addColorStop(0.55, '#e87846');
    g.addColorStop(1, '#c94c36');
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.lineTo(-14, 30); ctx.lineTo(-48, 36); ctx.lineTo(-34, 10);
    ctx.lineTo(-64, -10); ctx.lineTo(-28, -18); ctx.lineTo(-34, -46);
    ctx.lineTo(-12, -34); ctx.lineTo(0, -68); ctx.lineTo(12, -34);
    ctx.lineTo(34, -46); ctx.lineTo(28, -18); ctx.lineTo(64, -10);
    ctx.lineTo(34, 10); ctx.lineTo(48, 36); ctx.lineTo(14, 30);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Stem + veins
    ctx.beginPath();
    ctx.moveTo(0, 68); ctx.lineTo(0, -44);
    ctx.moveTo(0, 12); ctx.lineTo(-34, -8);
    ctx.moveTo(0, 12); ctx.lineTo(34, -8);
    ctx.stroke();
    ctx.restore();
  },

  tomato(ctx) {
    // Ripe summer field tomato (熟透的番茄)
    drawInkStyle(ctx, 3.8);
    const g = ctx.createRadialGradient(86, 92, 10, 105, 114, 58);
    g.addColorStop(0, '#ff8570');
    g.addColorStop(0.5, '#ef4d3c');
    g.addColorStop(1, '#c42e22');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(105, 118, 54, 46, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Gloss highlight
    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    ctx.beginPath();
    ctx.ellipse(80, 100, 12, 7, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // Star-shaped green calyx
    ctx.fillStyle = '#5eb858';
    ctx.beginPath();
    ctx.moveTo(105, 70);
    ctx.lineTo(94, 58); ctx.lineTo(86, 74); ctx.lineTo(68, 72);
    ctx.lineTo(86, 86); ctx.lineTo(105, 82); ctx.lineTo(124, 86);
    ctx.lineTo(142, 72); ctx.lineTo(124, 74); ctx.lineTo(116, 58);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(105, 68); ctx.quadraticCurveTo(106, 52, 116, 46);
    ctx.stroke();
  },

  saury(ctx) {
    // Japanese-style autumn grilled saury fish on a tiny ceramic plate with lemon slice
    ctx.save();
    ctx.translate(105, 108);
    ctx.rotate(-0.18);
    drawInkStyle(ctx, 3.6);

    // Cream oval ceramic plate
    ctx.fillStyle = '#fff9ec';
    ctx.beginPath();
    ctx.ellipse(0, 12, 82, 34, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#92b6d9';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 12, 71, 25, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Sleek silver-blue & golden grilled saury body
    drawInkStyle(ctx, 3.6);
    const fg = ctx.createLinearGradient(0, -16, 0, 24);
    fg.addColorStop(0, '#5a88b5');
    fg.addColorStop(0.45, '#b6d2e8');
    fg.addColorStop(0.75, '#f2d39c');
    fg.addColorStop(1, '#d89b52');
    ctx.fillStyle = fg;

    ctx.beginPath();
    ctx.moveTo(-72, 4);
    ctx.quadraticCurveTo(-20, -24, 52, -4);
    ctx.lineTo(74, -18);
    ctx.lineTo(66, 4);
    ctx.lineTo(76, 22);
    ctx.lineTo(50, 11);
    ctx.quadraticCurveTo(-18, 30, -72, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Subtle grill marks
    ctx.strokeStyle = 'rgba(116, 68, 30, 0.55)';
    ctx.lineWidth = 3;
    for (const gx of [-30, -10, 10, 30]) {
      ctx.beginPath();
      ctx.moveTo(gx - 5, -8);
      ctx.lineTo(gx + 5, 14);
      ctx.stroke();
    }

    // Eye & cute lemon wedge garnish
    ctx.fillStyle = '#262321';
    ctx.beginPath(); ctx.arc(-52, 2, 3.8, 0, Math.PI * 2); ctx.fill();

    drawInkStyle(ctx, 2.8);
    ctx.fillStyle = '#fbe05c';
    ctx.beginPath();
    ctx.arc(38, 22, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  },

  // === Pack 2: 新中式青花釉面 × 烟雨江南 Hand-Journal Stickers ===
  porcelainVase(ctx) {
    drawInkStyle(ctx, 3.8);
    ctx.strokeStyle = '#1f3f72';
    // Classic Meiping blue-and-white porcelain vase silhouette
    const g = ctx.createLinearGradient(58, 30, 152, 175);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#f2f6fb');
    g.addColorStop(1, '#d7e4f2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(86, 32);
    ctx.lineTo(124, 32);
    ctx.quadraticCurveTo(120, 48, 128, 56);
    ctx.bezierCurveTo(156, 72, 154, 114, 134, 148);
    ctx.quadraticCurveTo(126, 162, 130, 174);
    ctx.lineTo(80, 174);
    ctx.quadraticCurveTo(84, 162, 76, 148);
    ctx.bezierCurveTo(56, 114, 54, 72, 82, 56);
    ctx.quadraticCurveTo(90, 48, 86, 32);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Cobalt neck & base decorative bands
    ctx.strokeStyle = '#25569c';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(84, 48); ctx.lineTo(126, 48);
    ctx.moveTo(74, 68); ctx.quadraticCurveTo(105, 76, 136, 68);
    ctx.moveTo(80, 158); ctx.lineTo(130, 158);
    ctx.stroke();

    // Hand-painted cobalt lotus/peony medallion in center
    ctx.fillStyle = '#336ab3';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.ellipse(105 + Math.cos(a) * 14, 108 + Math.sin(a) * 14, 9, 5.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f8fbff';
    ctx.beginPath(); ctx.arc(105, 108, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1f3f72'; ctx.lineWidth = 2.5; ctx.stroke();

    // Delicate vine tendrils
    ctx.strokeStyle = '#2d62a8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(76, 98); ctx.quadraticCurveTo(86, 86, 95, 96);
    ctx.moveTo(134, 120); ctx.quadraticCurveTo(124, 132, 114, 124);
    ctx.stroke();
  },

  peonyBlossom(ctx) {
    drawInkStyle(ctx, 3.4);
    ctx.strokeStyle = '#3c2f34';
    // Jade-green leaves behind blossom
    ctx.fillStyle = '#73a895';
    for (const [lx, ly, rot] of [[60, 136, -0.65], [150, 134, 0.65], [105, 156, 0]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Outer porcelain-blush petals
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7 - 0.3;
      ctx.save();
      ctx.translate(105 + Math.cos(a) * 28, 96 + Math.sin(a) * 24);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? '#f4c2ce' : '#fae0e6';
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 18, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Inner ruffled petals
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + 0.2;
      ctx.save();
      ctx.translate(105 + Math.cos(a) * 14, 95 + Math.sin(a) * 12);
      ctx.rotate(a);
      ctx.fillStyle = '#e78fa4';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 13, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Warm golden stamen cluster
    ctx.fillStyle = '#f5cb5c';
    ctx.beginPath(); ctx.arc(105, 96, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  },

  calligraphyBrush(ctx) {
    drawInkStyle(ctx, 3.6);
    // Oval slate inkstone
    ctx.fillStyle = '#47505c';
    ctx.beginPath();
    ctx.ellipse(98, 142, 54, 28, -0.06, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#242b34';
    ctx.beginPath();
    ctx.ellipse(106, 142, 34, 16, -0.06, 0, Math.PI * 2);
    ctx.fill();
    // Subtle cobalt-ink sheen
    ctx.strokeStyle = 'rgba(138, 179, 222, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(104, 142, 16, -2.5, -0.8);
    ctx.stroke();

    // Diagonal bamboo calligraphy brush
    ctx.save();
    ctx.translate(108, 96);
    ctx.rotate(-0.68);
    drawInkStyle(ctx, 3.4);
    ctx.fillStyle = '#d9b57c';
    drawRoundedRect(ctx, -64, -7, 114, 14, 6);
    ctx.fill(); ctx.stroke();
    // Bamboo nodes
    ctx.strokeStyle = '#8b6637';
    ctx.lineWidth = 2.6;
    for (const nx of [-36, -6, 24]) {
      ctx.beginPath(); ctx.moveTo(nx, -7); ctx.lineTo(nx, 7); ctx.stroke();
    }
    // White & ink-dipped brush tip
    drawInkStyle(ctx, 3.2);
    ctx.fillStyle = '#f7f4ec';
    ctx.beginPath();
    ctx.moveTo(50, -7);
    ctx.quadraticCurveTo(72, -10, 86, 0);
    ctx.quadraticCurveTo(72, 10, 50, 7);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f3654';
    ctx.beginPath();
    ctx.moveTo(68, -6);
    ctx.quadraticCurveTo(78, -5, 86, 0);
    ctx.quadraticCurveTo(78, 5, 68, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  incenseBurner(ctx) {
    drawInkStyle(ctx, 3.6);
    // Rising sandalwood smoke ribbons
    ctx.strokeStyle = '#88a8c7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(96, 84);
    ctx.bezierCurveTo(76, 66, 122, 54, 102, 32);
    ctx.moveTo(114, 82);
    ctx.bezierCurveTo(132, 66, 100, 56, 118, 38);
    ctx.stroke();

    // Celadon-bronze tripod burner body
    drawInkStyle(ctx, 3.6);
    ctx.fillStyle = '#739f98';
    // Three little legs
    for (const [lx, ly] of [[78, 158], [105, 164], [132, 158]]) {
      ctx.beginPath();
      ctx.roundRect(lx - 7, ly - 16, 14, 24, 6);
      ctx.fill(); ctx.stroke();
    }
    // Side ear handles
    ctx.beginPath();
    ctx.arc(62, 114, 12, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(148, 114, 12, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    // Plump cauldron bowl
    ctx.beginPath();
    ctx.ellipse(105, 124, 46, 30, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Pierced lid + bead knob
    ctx.fillStyle = '#92b9b2';
    ctx.beginPath();
    ctx.ellipse(105, 98, 38, 14, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e5bc69';
    ctx.beginPath(); ctx.arc(105, 82, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  },

  foldingFan(ctx) {
    ctx.save();
    ctx.translate(105, 148);
    drawInkStyle(ctx, 3.4);
    ctx.strokeStyle = '#244574';

    // Fan rice-paper arc
    const g = ctx.createRadialGradient(0, 0, 26, 0, 0, 96);
    g.addColorStop(0, '#f8f5ec');
    g.addColorStop(0.65, '#edf4fa');
    g.addColorStop(1, '#c5dcf0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 94, -Math.PI * 0.84, -Math.PI * 0.16);
    ctx.arc(0, 0, 32, -Math.PI * 0.16, -Math.PI * 0.84, true);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Misty blue mountains painted on fan face
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(54, 102, 166, 0.36)';
    ctx.beginPath();
    ctx.moveTo(-88, -32);
    ctx.quadraticCurveTo(-40, -86, 4, -44);
    ctx.quadraticCurveTo(46, -82, 90, -34);
    ctx.lineTo(90, 0); ctx.lineTo(-88, 0);
    ctx.closePath();
    ctx.fill();
    // Red sun stamp dot on fan
    ctx.fillStyle = '#c84b44';
    ctx.beginPath(); ctx.arc(38, -68, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Warm bamboo ribs
    ctx.strokeStyle = '#9c784c';
    ctx.lineWidth = 2.8;
    for (let i = 0; i <= 6; i++) {
      const a = -Math.PI * 0.84 + (i / 6) * Math.PI * 0.68;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
      ctx.stroke();
    }
    // Pivot pin
    ctx.fillStyle = '#c84b44';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2d2926'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.restore();
  },

  koiFish(ctx) {
    // Graceful paired koi fish circling like porcelain bowl motif
    drawInkStyle(ctx, 3.2);
    // Porcelain water ripple ring
    ctx.strokeStyle = '#79a8d6';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(105, 105, 62, 0, Math.PI * 2); ctx.stroke();

    const drawSingleKoi = (rot, bodyCol, spotCol) => {
      ctx.save();
      ctx.translate(105, 105);
      ctx.rotate(rot);
      drawInkStyle(ctx, 3.0);
      // Curved koi body
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(-42, -16);
      ctx.quadraticCurveTo(-8, -48, 34, -22);
      ctx.quadraticCurveTo(48, -14, 52, -30);
      ctx.quadraticCurveTo(50, -4, 34, -6);
      ctx.quadraticCurveTo(0, -18, -32, 0);
      ctx.quadraticCurveTo(-48, -4, -42, -16);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Decorative spot
      ctx.fillStyle = spotCol;
      ctx.beginPath(); ctx.ellipse(-14, -22, 11, 6.5, -0.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12, -19, 8, 5, 0.2, 0, Math.PI * 2); ctx.fill();
      // Eye
      ctx.fillStyle = '#1f2630';
      ctx.beginPath(); ctx.arc(-32, -14, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };

    drawSingleKoi(0.15, '#ffffff', '#df5246');
    drawSingleKoi(Math.PI + 0.15, '#e8f2fc', '#2c62a8');
  },

  bananaLeaf(ctx) {
    drawInkStyle(ctx, 3.6);
    ctx.save();
    ctx.translate(105, 108);
    ctx.rotate(-0.32);
    // Emerald rain-washed banana leaf
    const g = ctx.createLinearGradient(-56, -56, 56, 56);
    g.addColorStop(0, '#7bc29a');
    g.addColorStop(1, '#3f8a6e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-66, 26);
    ctx.bezierCurveTo(-56, -34, 8, -56, 68, -28);
    ctx.bezierCurveTo(56, 26, -4, 56, -66, 26);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Central spine & parallel veins
    ctx.strokeStyle = '#d3eedc';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-62, 24);
    ctx.quadraticCurveTo(2, -4, 62, -24);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (const [vx, vy] of [[-28, 8], [-4, -2], [22, -12]]) {
      ctx.beginPath();
      ctx.moveTo(vx, vy); ctx.lineTo(vx - 6, vy - 22);
      ctx.moveTo(vx, vy); ctx.lineTo(vx + 10, vy + 20);
      ctx.stroke();
    }
    // Glistening crystal raindrops
    for (const [dx, dy, r] of [[-12, -18, 7], [22, 10, 8.5], [40, -14, 5.5]]) {
      ctx.fillStyle = '#d9f0ff';
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3c7eb3'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(dx - r * 0.3, dy - r * 0.3, r * 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  jiangnanBridge(ctx) {
    drawInkStyle(ctx, 3.4);
    ctx.strokeStyle = '#28405c';
    // Water ripples
    ctx.fillStyle = '#c4dfef';
    drawRoundedRect(ctx, 30, 126, 150, 36, 16);
    ctx.fill(); ctx.stroke();

    // Classic Jiangnan arched stone bridge
    ctx.fillStyle = '#ebe6da';
    ctx.beginPath();
    ctx.moveTo(34, 130);
    ctx.quadraticCurveTo(105, 68, 176, 130);
    ctx.lineTo(148, 130);
    ctx.arc(105, 132, 42, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Little black-canopy boat gliding under arch
    ctx.fillStyle = '#3b4a5e';
    ctx.beginPath();
    ctx.moveTo(76, 146); ctx.quadraticCurveTo(105, 156, 134, 146);
    ctx.lineTo(124, 138); ctx.lineTo(86, 138);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5c728d';
    ctx.beginPath();
    ctx.arc(105, 138, 12, Math.PI, 0);
    ctx.fill(); ctx.stroke();

    // Flowing willow frond top-left
    ctx.strokeStyle = '#629c7a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(38, 42); ctx.quadraticCurveTo(56, 72, 48, 108);
    ctx.moveTo(58, 38); ctx.quadraticCurveTo(72, 68, 66, 98);
    ctx.stroke();
  },

  guzheng(ctx) {
    ctx.save();
    ctx.translate(105, 106);
    ctx.rotate(-0.46);
    drawInkStyle(ctx, 3.6);
    // Warm paulownia wood guzheng soundboard
    const g = ctx.createLinearGradient(-78, -24, 78, 24);
    g.addColorStop(0, '#c88c55');
    g.addColorStop(0.5, '#dfac74');
    g.addColorStop(1, '#a76c3a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-78, -18);
    ctx.lineTo(74, -24);
    ctx.quadraticCurveTo(86, 0, 74, 24);
    ctx.lineTo(-78, 18);
    ctx.quadraticCurveTo(-86, 0, -78, -18);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Delicate strings
    ctx.strokeStyle = 'rgba(255, 250, 236, 0.85)';
    ctx.lineWidth = 1.8;
    for (let y = -12; y <= 12; y += 6) {
      ctx.beginPath(); ctx.moveTo(-70, y); ctx.lineTo(68, y); ctx.stroke();
    }
    // Iconic diagonal row of white porcelain bridges (雁柱)
    ctx.fillStyle = '#fbf9f2';
    ctx.strokeStyle = '#3b2c20';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      const bx = -28 + i * 16;
      const by = -10 + i * 5;
      ctx.beginPath();
      ctx.moveTo(bx, by - 6); ctx.lineTo(bx + 5, by + 5); ctx.lineTo(bx - 5, by + 5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    // Floating cobalt musical note
    ctx.fillStyle = '#2d62a8';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('♪', 142, 62);
  },

  cinnabarSeal(ctx) {
    drawInkStyle(ctx, 3.6);
    // Red silk tassel
    ctx.strokeStyle = '#c43e38';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(105, 58); ctx.quadraticCurveTo(138, 42, 152, 74);
    ctx.stroke();

    // Classic square vermilion Chinese seal
    ctx.fillStyle = '#c83e37';
    ctx.strokeStyle = '#8f2520';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 56, 56, 98, 98, 12);
    ctx.fill(); ctx.stroke();

    // Inner white border frame
    ctx.strokeStyle = '#faf5ea';
    ctx.lineWidth = 3.2;
    drawRoundedRect(ctx, 66, 66, 78, 78, 6);
    ctx.stroke();

    // Classical Chinese seal characters
    ctx.fillStyle = '#faf5ea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 34px ${SEAL_FONT_STACK}`;
    ctx.fillText('青花', 105, 106);
  },

  oilPaperUmbrella(ctx) {
    ctx.save();
    ctx.translate(105, 106);
    ctx.rotate(-0.24);
    drawInkStyle(ctx, 3.4);
    ctx.strokeStyle = '#244574';

    // Slender bamboo handle
    ctx.strokeStyle = '#8b643c';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -54); ctx.lineTo(0, 62); ctx.stroke();

    // Wide graceful oil-paper canopy
    const g = ctx.createLinearGradient(0, -50, 0, 12);
    g.addColorStop(0, '#eef5fb');
    g.addColorStop(0.6, '#d6e7f7');
    g.addColorStop(1, '#396eb3');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#203f6e';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.quadraticCurveTo(44, -26, 74, 8);
    ctx.quadraticCurveTo(36, -2, 0, 4);
    ctx.quadraticCurveTo(-36, -2, -74, 8);
    ctx.quadraticCurveTo(-44, -26, 0, -52);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Fine bamboo umbrella ribs
    ctx.strokeStyle = 'rgba(36, 69, 116, 0.55)';
    ctx.lineWidth = 2;
    for (const rx of [-46, -22, 0, 22, 46]) {
      ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(rx, 4); ctx.stroke();
    }
    ctx.restore();
  },

  moonLantern(ctx) {
    drawInkStyle(ctx, 3.4);
    // Soft twilight moon halo
    ctx.fillStyle = 'rgba(186, 210, 238, 0.45)';
    ctx.beginPath(); ctx.arc(105, 92, 54, 0, Math.PI * 2); ctx.fill();

    // Warm ivory crescent moon
    ctx.fillStyle = '#fae49c';
    ctx.strokeStyle = '#4c5f7a';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(102, 86, 36, 0.45, Math.PI * 1.65);
    ctx.quadraticCurveTo(88, 92, 134, 102);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // River reflection ripples below
    ctx.strokeStyle = '#3b6ca8';
    ctx.lineWidth = 3.5;
    for (const [ry, rw] of [[140, 44], [152, 32], [163, 20]]) {
      ctx.beginPath();
      ctx.moveTo(105 - rw, ry);
      ctx.lineTo(105 + rw, ry);
      ctx.stroke();
    }
  },

  whiteRose(ctx) {
    // Delicate hand-journal white rose with dusty-sage leaves (classical nocturne motif)
    drawInkStyle(ctx, 3.6);
    ctx.strokeStyle = '#4e6f5c';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(105, 118);
    ctx.quadraticCurveTo(100, 146, 94, 174);
    ctx.stroke();

    // Two sage leaves
    drawInkStyle(ctx, 3.2);
    ctx.fillStyle = '#7fa38c';
    ctx.save();
    ctx.translate(80, 142);
    ctx.rotate(-0.55);
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(122, 134);
    ctx.rotate(0.48);
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 9.5, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // Layered ivory-white rose petals with soft slate-blush shading
    const outerPetals = [
      [105, 62, 24, 19, 0],
      [131, 78, 22, 18, 0.75],
      [124, 104, 22, 18, 1.85],
      [86, 104, 22, 18, -1.85],
      [79, 78, 22, 18, -0.75],
    ];
    for (const [px, py, rx, ry, rot] of outerPetals) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = '#faf6f2';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#f2e8eb';
    ctx.beginPath();
    ctx.arc(105, 86, 22, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Spiral rose bud center
    ctx.strokeStyle = '#5c4b52';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(105, 86, 13, 0.2, Math.PI * 1.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(105, 86, 6.5, 1.4, Math.PI * 2.85);
    ctx.stroke();
  },

  chopinScore(ctx) {
    // Antique classical nocturne sheet-music card
    ctx.save();
    ctx.translate(105, 105);
    ctx.rotate(-0.08);
    drawInkStyle(ctx, 3.8);

    // Back parchment sheet
    ctx.fillStyle = '#efe7d6';
    drawRoundedRect(ctx, -56, -64, 116, 132, 8);
    ctx.fill(); ctx.stroke();

    // Front parchment sheet slightly offset
    ctx.fillStyle = '#fbf7ee';
    drawRoundedRect(ctx, -62, -58, 116, 132, 8);
    ctx.fill(); ctx.stroke();

    // Five staff lines (2 staves)
    ctx.strokeStyle = '#6c7388';
    ctx.lineWidth = 2.0;
    for (const baseY of [-26, 24]) {
      for (let l = 0; l < 5; l++) {
        ctx.beginPath();
        ctx.moveTo(-48, baseY + l * 7);
        ctx.lineTo(40, baseY + l * 7);
        ctx.stroke();
      }
    }

    // Beamed eighth notes in midnight ink + burgundy accent
    ctx.fillStyle = '#2a3454';
    ctx.strokeStyle = '#2a3454';
    ctx.lineWidth = 3.2;
    const notes = [[-32, -8], [-12, -15], [14, -4], [-22, 42], [4, 34], [24, 38]];
    for (const [nx, ny] of notes) {
      ctx.beginPath();
      ctx.ellipse(nx, ny, 7, 5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(nx + 6, ny);
      ctx.lineTo(nx + 6, ny - 22);
      ctx.stroke();
    }
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-26, -30); ctx.lineTo(-6, -37);
    ctx.moveTo(-16, 20); ctx.lineTo(10, 12);
    ctx.stroke();

    // Tiny burgundy corner ribbon
    ctx.fillStyle = '#a83348';
    ctx.beginPath();
    ctx.arc(32, -44, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  waxSealRose(ctx) {
    // Antique burgundy wax seal stamped with a gold music note
    drawInkStyle(ctx, 3.6);
    // Small silk ribbon tail behind seal
    ctx.fillStyle = '#d69ba8';
    ctx.beginPath();
    ctx.moveTo(86, 128); ctx.lineTo(70, 174); ctx.lineTo(94, 162); ctx.lineTo(105, 176); ctx.lineTo(118, 162); ctx.lineTo(138, 174); ctx.lineTo(122, 128);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Organic scalloped wax ring
    ctx.fillStyle = '#a82d42';
    ctx.strokeStyle = '#681927';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      const r = i % 2 === 0 ? 54 : 49;
      const x = 105 + Math.cos(a) * r;
      const y = 95 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Raised inner rim
    ctx.fillStyle = '#bd3950';
    ctx.strokeStyle = '#f2d9b8';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(105, 95, 36, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Gold stamped eighth note
    ctx.fillStyle = '#f7e4c0';
    ctx.strokeStyle = '#f7e4c0';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(98, 108, 10, 7.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(106, 106);
    ctx.lineTo(106, 75);
    ctx.quadraticCurveTo(124, 79, 122, 92);
    ctx.stroke();
  },

  nocturneCloud(ctx) {
    // Low-saturation slate-indigo watercolor midnight cloud + fine silver rain (matches whiteRose/chopinScore)
    drawInkStyle(ctx, 3.4);
    ctx.strokeStyle = '#333d54';
    // Soft twilight moon peeking behind cloud
    ctx.fillStyle = '#efe0b2';
    ctx.beginPath();
    ctx.arc(140, 68, 22, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Layered watercolor slate-silver cloud body
    ctx.fillStyle = '#d3dce8';
    ctx.beginPath();
    ctx.arc(76, 98, 28, Math.PI * 0.5, Math.PI * 1.45);
    ctx.arc(106, 82, 32, Math.PI * 1.05, Math.PI * 1.92);
    ctx.arc(138, 98, 26, Math.PI * 1.45, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Fine slanted silver-slate rain lines
    ctx.strokeStyle = '#5c7096';
    ctx.lineWidth = 3.2;
    for (const [rx, ry, len] of [[68, 136, 22], [90, 140, 26], [112, 136, 24], [134, 140, 20]]) {
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + len);
      ctx.stroke();
    }
  },

  nocturneBreeze(ctx) {
    // Refined calligraphic midnight breeze ribbons + two tiny drifting white-rose petals (replaces neon cyan wind!)
    drawInkStyle(ctx, 3.6);
    ctx.strokeStyle = '#4e5f80';
    ctx.beginPath();
    ctx.moveTo(34, 86);
    ctx.bezierCurveTo(78, 72, 114, 96, 152, 82);
    ctx.quadraticCurveTo(172, 74, 164, 58);
    ctx.quadraticCurveTo(156, 48, 142, 56);
    ctx.stroke();

    ctx.strokeStyle = '#7585a4';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(46, 114);
    ctx.bezierCurveTo(92, 102, 126, 126, 166, 112);
    ctx.quadraticCurveTo(178, 108, 174, 124);
    ctx.quadraticCurveTo(170, 134, 156, 132);
    ctx.stroke();

    ctx.strokeStyle = '#9aa6be';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(58, 140);
    ctx.quadraticCurveTo(100, 132, 136, 144);
    ctx.stroke();

    // Two delicate drifting ivory-blush rose petals
    drawInkStyle(ctx, 2.8);
    ctx.strokeStyle = '#4a3d46';
    ctx.fillStyle = '#f5ecee';
    for (const [px, py, rot] of [[68, 64, -0.4], [128, 148, 0.5]]) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 6.5, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },

  nocturneLeaf(ctx) {
    // Pressed antique burgundy & dusty-sage botanical sprig (pressed inside a Chopin score!)
    drawInkStyle(ctx, 3.4);
    ctx.strokeStyle = '#4c4146';
    ctx.beginPath();
    ctx.moveTo(64, 168);
    ctx.quadraticCurveTo(94, 120, 144, 52);
    ctx.stroke();

    const leaves = [
      [88, 134, -0.85, '#7e9386', 24, 11],
      [114, 124, 0.35, '#9d6b76', 24, 11],
      [104, 96, -0.82, '#8b9c91', 23, 10],
      [129, 90, 0.38, '#8d4b5a', 22, 10],
      [138, 60, -0.45, '#b8969e', 20, 9.5],
    ];
    for (const [lx, ly, rot, col, rx, ry] of leaves) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },

  nocturneWindow(ctx) {
    // Arched Gothic walnut conservatory window with muted moonlit slate glass & rain droplets
    drawInkStyle(ctx, 3.6);
    ctx.strokeStyle = '#362d2a';
    // Outer arched walnut frame
    ctx.fillStyle = '#6c5347';
    ctx.beginPath();
    ctx.moveTo(54, 168);
    ctx.lineTo(54, 92);
    ctx.arc(105, 92, 51, Math.PI, 0, false);
    ctx.lineTo(156, 168);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Inner moonlit slate-blue glass
    const grad = ctx.createLinearGradient(64, 48, 146, 158);
    grad.addColorStop(0, '#5a6e94');
    grad.addColorStop(0.55, '#8fa3c4');
    grad.addColorStop(1, '#c5d1e3');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(66, 156);
    ctx.lineTo(66, 94);
    ctx.arc(105, 94, 39, Math.PI, 0, false);
    ctx.lineTo(144, 156);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Tiny pale moon inside upper arch
    ctx.fillStyle = '#f5e7be';
    ctx.beginPath();
    ctx.arc(118, 82, 10, 0, Math.PI * 2);
    ctx.fill();

    // Delicate Gothic mullions
    ctx.strokeStyle = '#4f3c33';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(105, 55); ctx.lineTo(105, 156);
    ctx.moveTo(66, 114); ctx.lineTo(144, 114);
    ctx.stroke();

    // Subtle rain sheen streaks on glass
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.65)';
    ctx.lineWidth = 2.4;
    for (const [gx, gy] of [[80, 94], [88, 128], [124, 130], [132, 98]]) {
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 5, gy + 14);
      ctx.stroke();
    }
  },
};

/**
 * Return a cached offscreen Canvas sprite with thick white die-cut border.
 */
export function getStickerSprite(kind) {
  if (spriteCache.has(kind)) return spriteCache.get(kind);

  const drawer = ART_DRAWERS[kind] || ART_DRAWERS.cassette;
  const art = document.createElement('canvas');
  art.width = SPRITE_SIZE;
  art.height = SPRITE_SIZE;
  const actx = art.getContext('2d');
  drawer(actx);

  // Build organic thick white die-cut silhouette by stamping art around radius 9px
  const silhouette = document.createElement('canvas');
  silhouette.width = SPRITE_SIZE;
  silhouette.height = SPRITE_SIZE;
  const sctx = silhouette.getContext('2d');
  const borderR = 9;
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const ang = (i * Math.PI * 2) / steps;
    sctx.drawImage(art, Math.cos(ang) * borderR, Math.sin(ang) * borderR);
  }
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  // Composite final sprite: subtle border shadow + white die-cut backing + crisp art
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = SPRITE_SIZE;
  finalCanvas.height = SPRITE_SIZE;
  const fctx = finalCanvas.getContext('2d');
  fctx.save();
  fctx.shadowColor = 'rgba(42, 46, 56, 0.16)';
  fctx.shadowBlur = 12;
  fctx.shadowOffsetX = 4;
  fctx.shadowOffsetY = 6;
  fctx.drawImage(silhouette, 0, 0);
  fctx.restore();
  fctx.drawImage(art, 0, 0);

  spriteCache.set(kind, finalCanvas);
  return finalCanvas;
}
