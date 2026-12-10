#!/usr/bin/env node
/**
 * V8.0 Song Mood Analyzer & Style Recommender CLI (`npm run recommend -- --song summer-breeze`).
 *
 * Inspects a song's acoustic DNA (BPM, pentatonic scale coverage, note density, drum energy,
 * climax contrast) + LRC lyric imagery in < 50ms and prints the Top-3 matched V8 Style Packs
 * with ready-to-run render commands!
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLrc } from '../engine/audio/audioAnalyzer.js';
import { recommendStylesForSong } from '../engine/planner/styleRecommender.js';
import { findGoldenHighlightClip } from '../engine/planner/highlightDetector.js';
import { formatDisplayTitle } from '../engine/audio/lyricTokenizer.js';
import { DEFAULT_DEMO_SLUG, resolveSongPackage } from '../engine/config/vaultConfig.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let song = DEFAULT_DEMO_SLUG;
let vaultDir = null;
let includePlanned = false;
let jsonMode = false;
let sourceLabel = null;
let lrcLabel = null;
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--song' && process.argv[i + 1]) song = process.argv[++i];
  else if (process.argv[i] === '--vault' && process.argv[i + 1]) vaultDir = process.argv[++i];
  else if (process.argv[i] === '--source-label' && process.argv[i + 1]) sourceLabel = process.argv[++i];
  else if (process.argv[i] === '--lrc-label' && process.argv[i + 1]) lrcLabel = process.argv[++i];
  else if (process.argv[i] === '--all') includePlanned = true;
  else if (process.argv[i] === '--json') jsonMode = true;
}

const pkg = resolveSongPackage(song, { rootDir: ROOT, vaultDir });
const songDir = pkg.dir;
const meta = pkg.meta;
const chart = JSON.parse(fs.readFileSync(path.join(songDir, meta.chartFile || 'chart.json'), 'utf8'));
const lrcPath = meta.lyricsFile ? path.join(songDir, meta.lyricsFile) : null;
const lrc = lrcPath && fs.existsSync(lrcPath) ? fs.readFileSync(lrcPath, 'utf8') : '';
const lyrics = lrc ? parseLrc(lrc, chart.duration) : [];

const t0 = performance.now();
const report = recommendStylesForSong({
  title: meta.title || song,
  artist: meta.artist || '',
  chart,
  lyrics,
  duration: chart.duration,
  includePlanned,
});
const ms = performance.now() - t0;

const golden45 = findGoldenHighlightClip({
  chart,
  lyrics,
  duration: chart.duration,
  targetDuration: 45.0,
});

if (jsonMode) {
  console.log(
    JSON.stringify(
      {
        song,
        title: report.title,
        artist: report.artist,
        isInstrumental: report.isInstrumental,
        analysisMs: Number(ms.toFixed(1)),
        dna: report.dna,
        topMoods: report.topMoods,
        best: report.best,
        recommendations: report.recommendations,
        golden45,
      },
      null,
      2
    )
  );
  process.exit(0);
}

console.log(`\n=== MARBLE MUSIC STUDIO V8.0 · 歌曲意境分析与风格推荐 [${song}] ===`);
console.log(`曲目: ${formatDisplayTitle(report.title)} (${report.artist}) | 分析耗时: ${ms.toFixed(1)}ms`);
console.log(
  `声学 DNA: BPM=${report.dna.bpm} | 旋律密度=${report.dna.noteDensity}/s | ` +
  `五声音阶占比=${Math.round(report.dna.pentatonicRatio * 100)}% | ` +
  `能量指数=${Math.round(report.dna.energy * 100)}% | 副歌爆发=${Math.round(report.dna.climaxContrast * 100)}%`
);
if (report.topMoods.length > 0) {
  console.log(
    `核心意象: ${report.topMoods.map((m) => `${m.label}(${Math.round(m.score * 100)}% · ${m.keywords.slice(0, 3).join('/')})`).join(' | ')}`
  );
}
console.log('\nTop 3 推荐风格组合:');
report.recommendations.forEach((rec, idx) => {
  const star = idx === 0 ? '★ 首推' : `  #${idx + 1}`;
  console.log(`\n  ${star} [${rec.code}] ${rec.name} (${rec.styleId}) — 匹配度 ${rec.matchScore}/100`);
  console.log(`       空间引擎: ${rec.modeId} | 专属拟音: ${rec.foleyLabel} (${rec.foleyTimbre})`);
  console.log(`       推荐理由: ${rec.rationale}`);
});

if (golden45) {
  console.log(`\n✨ 自动推荐 45s 抖音黄金高潮切片 (评分 ${golden45.score}/100):`);
  console.log(`   区间: ${golden45.start.toFixed(2)}s ～ ${(golden45.start + golden45.duration).toFixed(2)}s (${golden45.duration.toFixed(1)}s | +${golden45.climaxOffsetSec.toFixed(1)}s 进副歌高潮)`);
  console.log(`   理由: ${golden45.rationale}`);
}

if (report.best) {
  const quoteArg = (s) => (/[\s"'`]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);
  const targetStr = sourceLabel ? quoteArg(sourceLabel) : song;
  const lrcPart = sourceLabel && lrcLabel ? ` --lrc ${quoteArg(lrcLabel)}` : '';
  console.log(`\n一键按推荐风格 + 自动 45s 黄金切片渲染:`);
  console.log(`  npm run studio -- render ${targetStr}${lrcPart} --style auto --auto-clip`);
  console.log(`  # 等价于 --style ${report.best.styleId} --start ${golden45?.start ?? 60} --duration ${golden45?.duration ?? 45}\n`);
}
