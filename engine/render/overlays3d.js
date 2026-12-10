/**
 * V6.0 Editorial Typography, Karaoke Lyric Cards, Clip Badges & HUD Subtitle Overlays.
 *
 * Supports BOTH:
 *  - `world-card`: Handwritten ink-bloom karaoke cards pinned onto the paper wall (vertical-cascade / diagonal-glide)
 *  - `hud-karaoke`: Crisp bottom-editorial cinema subtitle ribbon attached to camera (horizontal-runner)
 *    so fast rightward gliding never causes reading fatigue or motion sickness!
 */

import * as THREE from 'three';
import { WORLD_SCALE } from '../config/stageProfile.js';
import { HANDWRITING_FONT_STACK } from '../config/fontStacks.js';
import {
  hasCjkOrKanaOrHangul,
  measureVisualCharUnits,
  formatDisplayTitle,
  fitCanvasFontSize,
} from '../audio/lyricTokenizer.js';

export const HANDWRITING_FONT = HANDWRITING_FONT_STACK;

export function drawBrushPill(ctx, cx, cy, w, h, col, alpha = 0.76) {
  ctx.save();
  ctx.fillStyle = col;
  ctx.globalAlpha = alpha;
  const r = h * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + r, cy - r + 2);
  ctx.quadraticCurveTo(cx, cy - r - 4, cx + w / 2 - r, cy - r + 1);
  ctx.arc(cx + w / 2 - r, cy, r, -Math.PI / 2, Math.PI / 2);
  ctx.quadraticCurveTo(cx, cy + r + 3, cx - w / 2 + r, cy + r - 1);
  ctx.arc(cx - w / 2 + r, cy, r, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawKaraokeLyricCanvas(
  ctx,
  c,
  { lines, fontSize, highlightColor, charTimings, karaokeColor },
  time
) {
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const isCompactSingle = lines.length === 1 && measureVisualCharUnits(lines[0] || '') <= 10.2;
  const baseFs = fontSize || (lines.length > 1 ? 62 : (isCompactSingle ? 74 : 68));
  ctx.font = `700 ${baseFs}px ${HANDWRITING_FONT}`;
  const widestLine = lines.reduce(
    (best, s) => (ctx.measureText(s || '').width > ctx.measureText(best || '').width ? s : best),
    ''
  );
  const fs = fitCanvasFontSize(ctx, widestLine, '700', HANDWRITING_FONT, baseFs, c.width - 104, 30);
  const gap = Math.round(fs * 1.18 + 8);
  const startY = c.height / 2 - ((lines.length - 1) * gap) / 2;
  ctx.font = `700 ${fs}px ${HANDWRITING_FONT}`;
  const inkAccent = karaokeColor || '#1d529e';
  const centerX = c.width * 0.5;

  lines.forEach((txt, rowIdx) => {
    const ly = startY + rowIdx * gap;
    const totalW = ctx.measureText(txt).width;
    const brushW = Math.min(c.width - 80, totalW + 54);
    drawBrushPill(ctx, centerX, ly + fs * 0.34, brushW, isCompactSingle ? 34 : 30, highlightColor, 0.78);

    const rowTimings = charTimings?.[rowIdx];
    if (!rowTimings || time == null) {
      ctx.strokeStyle = 'rgba(255, 253, 248, 0.92)';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.strokeText(txt, centerX, ly);
      ctx.fillStyle = '#24201c';
      ctx.fillText(txt, centerX, ly);
      return;
    }

    const leftX = centerX - totalW * 0.5;
    let cursorX = leftX;
    for (let k = 0; k < rowTimings.length; k++) {
      const { ch, t0 } = rowTimings[k];
      const cw = ctx.measureText(ch).width;
      const cx = cursorX + cw * 0.5;
      cursorX += cw;

      const dt = time - t0;
      const sung = dt >= -0.025;
      const effDt = Math.max(0, dt + 0.025);
      const bloom = sung ? Math.exp(-effDt * 4.8) : 0;
      const pop = sung && effDt < 0.28 ? 1 + 0.13 * Math.sin((effDt / 0.28) * Math.PI) : 1.0;

      if (bloom > 0.04) {
        ctx.save();
        const rad = fs * (0.68 + (1 - bloom) * 0.28);
        const rg = ctx.createRadialGradient(cx, ly, 4, cx, ly, rad);
        rg.addColorStop(0, `${inkAccent}55`);
        rg.addColorStop(0.6, `${highlightColor || '#8cb7df'}38`);
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = bloom;
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, ly, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, ly);
      if (pop !== 1.0) {
        const popX = 1 + (pop - 1) * Math.min(1, fs / Math.max(fs, cw * 0.72));
        ctx.scale(popX, pop);
      }
      ctx.strokeStyle = sung ? 'rgba(255, 254, 250, 0.98)' : 'rgba(255, 253, 248, 0.88)';
      ctx.lineWidth = sung ? 11 : 9.5;
      ctx.lineJoin = 'round';
      ctx.strokeText(ch, 0, 0);
      ctx.fillStyle = sung ? inkAccent : '#2e2a25';
      ctx.globalAlpha = sung ? 1.0 : 0.84;
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
  });
}

/**
 * Draw one crisp bottom-editorial HUD Karaoke Subtitle Ribbon for `horizontal-runner`.
 * Displays the active lyric line as one clean horizontal cinema line with frosted Xuan-paper
 * pill + per-character SOFA ink-bloom highlight + tiny chapter motif cue!
 */
export function drawHudKaraokeRibbon(ctx, c, ly, time, isPorcelain = true, darkMix = 0) {
  ctx.clearRect(0, 0, c.width, c.height);
  if (!ly) return;

  const fullText = (ly.lines || [ly.text]).join('  ');
  let flatTimings = null;
  if (Array.isArray(ly.charTimings) && ly.charTimings.length > 0) {
    flatTimings = [];
    ly.charTimings.forEach((row, rIdx) => {
      if (rIdx > 0) {
        const prevT = flatTimings.length > 0 ? flatTimings[flatTimings.length - 1].t0 : ly.time;
        flatTimings.push({ ch: ' ', t0: prevT }, { ch: ' ', t0: prevT });
      }
      for (const item of row) flatTimings.push(item);
    });
  }

  const isDark = darkMix >= 0.45;
  const baseFs = measureVisualCharUnits(fullText) > 16 ? 48 : 54;
  const fs = fitCanvasFontSize(ctx, fullText, '700', HANDWRITING_FONT, baseFs, c.width - 170, 26);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const totalW = ctx.measureText(fullText).width;
  const pillW = Math.min(c.width - 72, Math.max(420, totalW + 124));
  const pillH = 102;
  const cx = c.width * 0.5;
  const cy = c.height * 0.52;

  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0, 8, 22, 0.55)' : 'rgba(24, 38, 60, 0.14)';
  ctx.shadowBlur = isDark ? 26 : 20;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = isDark ? 'rgba(13, 25, 42, 0.84)' : 'rgba(252, 249, 242, 0.92)';
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 51);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = isDark
    ? 'rgba(126, 204, 255, 0.42)'
    : (isPorcelain ? 'rgba(36, 82, 148, 0.28)' : 'rgba(186, 98, 64, 0.28)');
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 51);
  ctx.stroke();

  const highlightColor = isDark ? '#3a86d6' : (ly.highlightColor || '#8cb7df');
  const inkAccent = isDark ? '#7ce2ff' : (ly.karaokeColor || (isPorcelain ? '#1d529e' : '#d9573b'));
  drawBrushPill(ctx, cx, cy + fs * 0.32, Math.min(pillW - 70, totalW + 32), 18, highlightColor, isDark ? 0.32 : 0.58);

  if (!flatTimings) {
    ctx.strokeStyle = isDark ? 'rgba(6, 14, 26, 0.88)' : 'rgba(255, 254, 250, 0.96)';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeText(fullText, cx, cy - 2);
    ctx.fillStyle = isDark ? '#f2f7ff' : '#22262e';
    ctx.fillText(fullText, cx, cy - 2);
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
    const bloom = sung ? Math.exp(-effDt * 4.6) : 0;
    const pop = sung && effDt < 0.26 ? 1 + 0.13 * Math.sin((effDt / 0.26) * Math.PI) : 1.0;

    if (bloom > 0.04) {
      ctx.save();
      const rad = fs * (0.68 + (1 - bloom) * 0.28);
      const rg = ctx.createRadialGradient(chX, cy - 2, 3, chX, cy - 2, rad);
      rg.addColorStop(0, isDark ? 'rgba(124, 226, 255, 0.55)' : `${inkAccent}48`);
      rg.addColorStop(0.65, isDark ? 'rgba(244, 206, 118, 0.22)' : `${highlightColor}2e`);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = bloom;
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(chX, cy - 2, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(chX, cy - 2);
    if (pop !== 1.0) {
      const popX = 1 + (pop - 1) * Math.min(1, fs / Math.max(fs, cw * 0.72));
      ctx.scale(popX, pop);
    }
    ctx.strokeStyle = isDark ? 'rgba(6, 14, 26, 0.90)' : 'rgba(255, 254, 250, 0.96)';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.strokeText(ch, 0, 0);
    ctx.fillStyle = sung ? inkAccent : (isDark ? 'rgba(220, 234, 252, 0.72)' : '#36332e');
    ctx.globalAlpha = sung ? 1.0 : 0.82;
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }
}

export function createClipBadgeTexture({ title, artist, highlightColor, visualFamily = 'warm', isPorcelain = false, sealChar = null }) {
  const c = document.createElement('canvas');
  c.width = 620;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.textBaseline = 'middle';

  ctx.save();
  ctx.shadowColor = 'rgba(28, 42, 66, 0.16)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = 'rgba(253, 251, 246, 0.995)';
  ctx.beginPath();
  ctx.roundRect(30, 16, 560, 78, 39);
  ctx.fill();
  ctx.restore();

  const porcelainMode = isPorcelain || visualFamily === 'porcelain';
  const nocturneMode = visualFamily === 'nocturne';
  ctx.strokeStyle = porcelainMode ? 'rgba(36, 82, 148, 0.36)' : nocturneMode ? 'rgba(138, 36, 56, 0.36)' : 'rgba(186, 88, 64, 0.34)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(30, 16, 560, 78, 39);
  ctx.stroke();

  const isWideTitle = hasCjkOrKanaOrHangul(title || '');
  const rawFirst = title ? Array.from(String(title).trim())[0] : '';
  const fallbackGlyph = rawFirst ? (/[a-z]/i.test(rawFirst) ? rawFirst.toUpperCase() : rawFirst) : '♪';
  const glyph =
    sealChar || (isWideTitle ? (porcelainMode ? '青' : nocturneMode ? '月' : fallbackGlyph) : fallbackGlyph);
  ctx.fillStyle = porcelainMode ? '#c43b34' : nocturneMode ? '#92253a' : '#d65f44';
  ctx.beginPath();
  ctx.roundRect(56, 32, 46, 46, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.88)';
  ctx.lineWidth = 2;
  ctx.strokeRect(61, 37, 36, 36);
  ctx.fillStyle = '#fbf8f0';
  ctx.textAlign = 'center';
  ctx.font = `700 25px ${HANDWRITING_FONT}`;
  ctx.fillText(glyph, 79, 56);

  const displayTitle = formatDisplayTitle(title);
  const label = artist ? `${displayTitle} · ${artist}` : displayTitle;
  fitCanvasFontSize(ctx, label, '700', HANDWRITING_FONT, 36, 430, 20);
  const tw = Math.min(430, ctx.measureText(label).width);
  const centerX = 342;
  drawBrushPill(ctx, centerX, 68, tw + 22, 18, highlightColor || '#8cb7df', 0.68);
  ctx.fillStyle = '#20242c';
  ctx.fillText(label, centerX, 55, 436);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, width: c.width * WORLD_SCALE, height: c.height * WORLD_SCALE };
}

export function createTextCardTexture({
  lines,
  fontSize,
  highlightColor,
  isCredit,
  isCover,
  isEnding,
  subtitle,
  charTimings,
  karaokeColor,
}) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = isCover ? 420 : isEnding ? 360 : (lines.length > 1 ? 260 : 140);
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (isCover) {
    const title = lines[0] || 'Marble Music Studio';
    const baseFs = measureVisualCharUnits(title) > 6 ? 124 : 164;
    const fs = fitCanvasFontSize(ctx, title, '700', HANDWRITING_FONT, baseFs, 880, 56);
    const w = Math.min(900, Math.max(290, ctx.measureText(title).width + 78));
    drawBrushPill(ctx, 512, 160 + fs * 0.34, w, 50, highlightColor);

    ctx.fillStyle = '#23201c';
    ctx.fillText(title, 512, 160, 890);

    if (subtitle) {
      const subBase = measureVisualCharUnits(subtitle) > 10 ? 40 : 54;
      fitCanvasFontSize(ctx, subtitle, '600', HANDWRITING_FONT, subBase, 880, 26);
      ctx.fillStyle = '#474239';
      ctx.fillText(subtitle, 512, 160 + fs * 0.88);
    }
  } else if (isEnding) {
    const title = lines[0] || '— FIN —';
    const fs = fitCanvasFontSize(ctx, title, '700', HANDWRITING_FONT, 74, 880, 34);
    const w = Math.min(900, Math.max(320, ctx.measureText(title).width + 72));
    drawBrushPill(ctx, 512, 138 + fs * 0.30, w, 34, highlightColor || '#f4adc1');
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.92)';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.strokeText(title, 512, 138, 890);
    ctx.fillStyle = '#2a2420';
    ctx.fillText(title, 512, 138, 890);

    if (subtitle) {
      fitCanvasFontSize(ctx, subtitle, '600', HANDWRITING_FONT, 40, 880, 22);
      ctx.fillStyle = '#6c5c62';
      ctx.fillText(subtitle, 512, 244, 890);
    }
  } else if (isCredit) {
    const txt = `· ${lines[0]} ·`;
    fitCanvasFontSize(ctx, txt, '600', HANDWRITING_FONT, 42, 900, 22);
    ctx.strokeStyle = 'rgba(255,253,248,0.85)';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeText(txt, 512, c.height / 2, 910);
    ctx.fillStyle = '#5c554b';
    ctx.fillText(txt, 512, c.height / 2, 910);
  } else {
    drawKaraokeLyricCanvas(
      ctx,
      c,
      { lines, fontSize, highlightColor, charTimings, karaokeColor },
      null
    );
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, canvas: c, ctx, width: c.width * WORLD_SCALE, height: c.height * WORLD_SCALE };
}
