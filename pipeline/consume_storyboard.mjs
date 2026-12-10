#!/usr/bin/env node
/**
 * Thin Contract Consumer for Marble Music Studio (.mv-studio.yaml adapter).
 *
 * Reads engine-agnostic Open Contracts:
 *   - <work_dir>/01-storyboard.v2.json
 *   - <work_dir>/02-lookdev/02-lookdev-lock.json (required unless --allow-pre-lookdev)
 *
 * Emits engine-local execution plan `<work_dir>/adapter_plan.json` mapping abstract
 * storyboard + LookDev constraints into Marble Music Studio style/mode parameters
 * and exact 6s preview / full render CLI commands.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listStylePacks } from '../engine/config/styleRegistry.js';
import { resolveSongPackage, resolveVaultDir } from '../engine/config/vaultConfig.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = {
    song: null,
    vault: null,
    dir: null,
    allowPreLookdev: false,
    syncSongJson: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--song' && v) { out.song = v; i++; }
    else if (k === '--vault' && v) { out.vault = v; i++; }
    else if (k === '--dir' && v) { out.dir = path.resolve(v); i++; }
    else if (k === '--allow-pre-lookdev') { out.allowPreLookdev = true; }
    else if (k === '--sync-song-json') { out.syncSongJson = true; }
  }
  return out;
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function scoreStyleMatch(storyboard, lookdev) {
  const tags = new Set([
    ...(storyboard.aesthetic?.style_tags || []).map((s) => s.toLowerCase()),
    ...(storyboard.aesthetic?.material_families || []).map((s) => s.toLowerCase()),
    String(storyboard.meta?.target_medium || '').toLowerCase(),
    String(storyboard.meta?.key || '').toLowerCase(),
  ]);
  const tagline = `${storyboard.aesthetic?.tagline || ''} ${lookdev?.subject_and_materials?.hero_subject || ''}`.toLowerCase();

  const scores = listStylePacks().map((st) => {
    let score = 50;
    const hay = `${st.id} ${st.code || ''} ${st.name} ${st.shortTag || ''} ${st.description || ''}`.toLowerCase();
    for (const t of tags) {
      if (t.length >= 3 && hay.includes(t)) score += 12;
    }
    if ((tagline.includes('crystal') || tagline.includes('glass') || tagline.includes('corridor')) && st.id === 'cyber-pulse-highway') {
      score += 25;
    }
    if ((tagline.includes('lotus') || tagline.includes('rain') || tagline.includes('ink')) && st.id === 'rain-lotus-mirror') {
      score += 25;
    }
    if ((tagline.includes('paper') || tagline.includes('walnut') || tagline.includes('diorama')) && st.id === 'paper-diorama') {
      score += 25;
    }
    const carrierHint = String(lookdev?.motion_and_world_coherence?.visual_carrier_form || '').toLowerCase();
    const inferredCarrier = (carrierHint.includes('self-playing') || carrierHint.includes('phantom') || carrierHint.includes('no marble') || carrierHint.includes('无弹珠') || carrierHint.includes('自动演奏'))
      ? 'phantom-instrument'
      : (st.defaultCarrier || 'marble');
    return {
      styleId: st.id,
      code: st.code,
      templateId: st.templateId || null,
      craftTier: st.craftTier || null,
      carrierType: inferredCarrier,
      name: st.name,
      recommendedMode: st.defaultMode || null,
      score,
    };
  });

  scores.sort((a, b) => b.score - a.score);
  return scores;
}

function main() {
  const args = parseArgs(process.argv);
  if (!args.song) {
    console.error('Usage: node pipeline/consume_storyboard.mjs --song <slug> [--dir <work_dir>] [--sync-song-json]');
    process.exit(2);
  }

  const activeVault = resolveVaultDir(ROOT_DIR, args.vault);
  const pkg = resolveSongPackage(args.song, { rootDir: ROOT_DIR, vaultDir: activeVault });
  const workDir = args.dir || path.join(pkg.dir, 'production');
  const sbPath = path.join(workDir, '01-storyboard.v2.json');
  const ldPath = path.join(workDir, '02-lookdev', '02-lookdev-lock.json');

  if (!fs.existsSync(sbPath)) {
    console.error(`FAIL: Open Storyboard v2.0 contract not found: ${sbPath}`);
    process.exit(1);
  }
  const storyboard = readJson(sbPath);
  if (storyboard.schema_version !== '2.0') {
    console.error(`FAIL: Expected storyboard schema_version '2.0', got '${storyboard.schema_version}'`);
    process.exit(1);
  }

  let lookdev = null;
  if (fs.existsSync(ldPath)) {
    lookdev = readJson(ldPath);
    if (lookdev.human_approval?.status !== 'approved' && !args.allowPreLookdev) {
      console.error(`FAIL: Gate G2 not approved in ${ldPath} (status=${lookdev.human_approval?.status})`);
      process.exit(1);
    }
  } else if (!args.allowPreLookdev) {
    console.error(`FAIL: Gate G2 LookDev Lock missing: ${ldPath} (pass --allow-pre-lookdev only for dry-run inspection)`);
    process.exit(1);
  }

  const rankedStyles = scoreStyleMatch(storyboard, lookdev);
  const topStyle = rankedStyles[0] || null;
  const hc = storyboard.highlight_clip || { start_sec: 0, duration_sec: 45, climax_sec: 20 };
  const previewStart = Math.max(0, Number(((hc.climax_sec ?? hc.start_sec) - 3.0).toFixed(2)));

  const plan = {
    adapter_version: '1.0',
    engine_name: 'marble-music-studio',
    song_slug: args.song,
    consumed_contracts: {
      storyboard_v2: sbPath,
      lookdev_lock: lookdev ? ldPath : null,
      gate_g2_approved: lookdev?.human_approval?.status === 'approved',
    },
    recommended_style: topStyle,
    top_candidates: rankedStyles.slice(0, 3),
    highlight_clip: {
      start_sec: hc.start_sec,
      duration_sec: hc.duration_sec,
      hook_sec: hc.hook_sec,
      climax_sec: hc.climax_sec,
    },
    camera_shots_count: Array.isArray(storyboard.camera_plan) ? storyboard.camera_plan.length : 0,
    camera_shake_allowed: Boolean(storyboard.rhythm_layers?.low_end_gravity?.camera_shake_allowed),
    render_strategy_hint: lookdev?.render_strategy_hint || null,
    luma_targets: lookdev
      ? {
          intro: lookdev.lighting_and_contrast?.luma_intro_range,
          climax: lookdev.lighting_and_contrast?.luma_climax_range,
          accent_cap_pct: lookdev.lighting_and_contrast?.peak_accent_area_pct_max,
        }
      : null,
    suggested_commands: {
      preview_6s: `node pipeline/render_video.mjs --song ${args.song} --start ${previewStart} --duration 6 --fps 60 --no-covers --out ${path.join(workDir, '03-render', 'preview_6s.mp4')}`,
      render_full: `node pipeline/render_video.mjs --song ${args.song} --start ${hc.start_sec} --duration ${hc.duration_sec} --fps 60 --out ${path.join(workDir, '03-render', 'final_60fps.mp4')}`,
      audit_plan: `node pipeline/audit_plan.mjs --song ${args.song}`,
    },
  };

  fs.mkdirSync(workDir, { recursive: true });
  const outPath = path.join(workDir, 'adapter_plan.json');
  fs.writeFileSync(outPath, `${JSON.stringify(plan, null, 2)}\n`, 'utf8');

  if (args.syncSongJson) {
    const songJsonPath = path.join(pkg.dir, 'song.json');
    if (fs.existsSync(songJsonPath)) {
      const sj = readJson(songJsonPath);
      sj.highlight = {
        ...(sj.highlight || {}),
        start: hc.start_sec,
        duration: hc.duration_sec,
        label: sj.highlight?.label || 'Open Storyboard v2 Highlight',
      };
      fs.writeFileSync(songJsonPath, `${JSON.stringify(sj, null, 2)}\n`, 'utf8');
    }
  }

  console.log(JSON.stringify({ status: 'PASS', adapter_plan: outPath, recommended_style: topStyle, preview_start_sec: previewStart }, null, 2));
}

main();
