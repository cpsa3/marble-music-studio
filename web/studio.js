/**
 * Main Studio Controller for Marble Music Journal MVP.
 * Connects Web Audio playback, drag-and-drop song/LRC uploads,
 * real-time onset analysis, inverse-physics replanning,
 * MediaRecorder 1080x1920 video export, and offscreen battery-saving pausing.
 */

import { analyzeAudioBuffer, parseLrc } from '../engine/audio/audioAnalyzer.js';
import { formatDisplayTitle } from '../engine/audio/lyricTokenizer.js';
import { parseMidiArrayBuffer } from '../engine/audio/midiParser.js';
import {
  generateDemoTrack,
  DEFAULT_DEMO_TITLE,
  DEFAULT_DEMO_ARTIST,
  DEFAULT_DEMO_LRC,
} from '../engine/audio/demoTrack.js';
import { buildScenePlan } from '../engine/planner/trajectoryPlanner.js';
import { resolveGenerationProfile } from '../engine/config/modeRegistry.js';
import { listStylePacks } from '../engine/config/styleRegistry.js';
import { recommendStylesForSong } from '../engine/planner/styleRecommender.js';
import { createStageRenderer } from '../engine/render/rendererFactory.js';
import { renderSceneFrame } from '../engine/render/renderer2d.js';

const urlParams = new URLSearchParams(window.location.search);
const isRenderMode = urlParams.get('render') === '1';
const requestedSongSlug = urlParams.get('song') || '';
const rawRequestedMode = urlParams.get('mode') || '';
const rawRequestedStyle = urlParams.get('style') || '';
const hasExplicitStyleOrMode = Boolean(rawRequestedMode || (rawRequestedStyle && rawRequestedStyle !== 'auto'));
const isAutoStyleRequested = rawRequestedStyle === 'auto' || (!isRenderMode && !hasExplicitStyleOrMode);
const requestedDirectorMode = rawRequestedMode || 'paper-diorama';
const requestedAspect = urlParams.get('aspect') || '';
const requestedBackdropStyle = urlParams.get('backdrop') || '';
const requestedCarrier = urlParams.get('carrier') || '';
if (isRenderMode) {
  document.body.classList.add('is-render-mode');
}

let canvas = document.getElementById('marble-canvas');
const stageContainer = document.getElementById('stage-container');

function applyStageDimensions(stage) {
  if (!stage) return;
  if (canvas.width !== stage.width || canvas.height !== stage.height) {
    canvas.width = stage.width;
    canvas.height = stage.height;
  }
  document.documentElement.style.setProperty('--stage-w', `${stage.width}px`);
  document.documentElement.style.setProperty('--stage-h', `${stage.height}px`);
  document.body.classList.toggle('is-landscape-stage', stage.orientation === 'landscape');
}

const initialProfile = resolveGenerationProfile({
  mode: rawRequestedMode || undefined,
  style: rawRequestedStyle && rawRequestedStyle !== 'auto' ? rawRequestedStyle : (!rawRequestedMode ? 'paper-diorama' : undefined),
  carrier: requestedCarrier || undefined,
  aspect: requestedAspect || null,
  backdropStyle: requestedBackdropStyle || null,
});
applyStageDimensions(initialProfile.stage);

let activeRendererKind = initialProfile.rendererKind;
let renderer3d = null;
let ctx2d = null;
try {
  renderer3d = createStageRenderer(initialProfile.rendererKind, canvas, initialProfile.stage);
} catch (err) {
  console.warn('[V8] WebGL 3D StageRenderer unavailable, falling back to 2D Canvas:', err);
  ctx2d = canvas.getContext('2d');
}

/** Hot-swap specialized 3D StageRenderer cleanly on a fresh <canvas> when user switches V8 Styles! */
function ensureStageRendererForProfile(profile) {
  if (!profile) return;
  applyStageDimensions(profile.stage);
  if (renderer3d && activeRendererKind === profile.rendererKind) {
    return;
  }
  if (renderer3d && typeof renderer3d.dispose === 'function') {
    try { renderer3d.dispose(); } catch { /* ignore */ }
  }
  // Replace canvas element to guarantee a pristine WebGL2 context with zero stale VSM/composer state
  const freshCanvas = document.createElement('canvas');
  freshCanvas.id = 'marble-canvas';
  freshCanvas.width = profile.stage.width;
  freshCanvas.height = profile.stage.height;
  freshCanvas.setAttribute('aria-label', canvas.getAttribute('aria-label') || '弹珠音乐画布');
  canvas.replaceWith(freshCanvas);
  canvas = freshCanvas;
  canvas.addEventListener('click', togglePlayPause);

  activeRendererKind = profile.rendererKind;
  renderer3d = null;
  ctx2d = null;
  try {
    renderer3d = createStageRenderer(profile.rendererKind, canvas, profile.stage);
  } catch (err) {
    console.warn('[V8] WebGL StageRenderer fallback to 2D Canvas:', err);
    ctx2d = canvas.getContext('2d');
  }
}

let resolveStudioReady = null;
window.__studioReady = new Promise((resolve) => {
  resolveStudioReady = resolve;
});

// UI Elements
const metaSongPill = document.getElementById('meta-song-pill');
const metaStatsPill = document.getElementById('meta-stats-pill');
const playOverlay = document.getElementById('canvas-play-overlay');
const overlayHintText = document.getElementById('overlay-hint-text');
const btnPlay = document.getElementById('btn-play');
const btnPlayLabel = document.getElementById('btn-play-label');
const iconPlay = document.getElementById('icon-play');
const iconPause = document.getElementById('icon-pause');
const btnRestart = document.getElementById('btn-restart');
const timelineSlider = document.getElementById('timeline-slider');
const timeCurrentEl = document.getElementById('time-current');
const timeTotalEl = document.getElementById('time-total');
const chapterLiveEl = document.getElementById('chapter-live-label');

const audioDropzone = document.getElementById('audio-dropzone');
const audioFileInput = document.getElementById('audio-file-input');
const audioFileLabel = document.getElementById('audio-file-label');
const btnLoadDemo = document.getElementById('btn-load-demo');
const songTitleInput = document.getElementById('song-title-input');
const songArtistInput = document.getElementById('song-artist-input');
const lrcFileInput = document.getElementById('lrc-file-input');
const lyricsTextarea = document.getElementById('lyrics-textarea');
const btnApplyLyrics = document.getElementById('btn-apply-lyrics');
const lyricsCountBadge = document.getElementById('lyrics-count-badge');

const sensitivitySlider = document.getElementById('sensitivity-slider');
const sensitivityValue = document.getElementById('sensitivity-value');
const syncOffsetSlider = document.getElementById('sync-offset-slider');
const syncOffsetValue = document.getElementById('sync-offset-value');
const mingapSlider = document.getElementById('mingap-slider');
const mingapValue = document.getElementById('mingap-value');
const gravitySlider = document.getElementById('gravity-slider');
const gravityValue = document.getElementById('gravity-value');
const btnReplan = document.getElementById('btn-replan');
const midiFileInput = document.getElementById('midi-file-input');
const chartSourceBanner = document.getElementById('chart-source-banner');
const chartSourceText = document.getElementById('chart-source-text');
const toggleClickSfx = document.getElementById('toggle-click-sfx');
const toggleStickers = document.getElementById('toggle-stickers');
const toggleLyrics = document.getElementById('toggle-lyrics');

const btnExportVideo = document.getElementById('btn-export-video');
const btnExportLabel = document.getElementById('btn-export-label');
const btnExportClip = document.getElementById('btn-export-clip');
const btnSnapshot = document.getElementById('btn-snapshot');
const chapterPillsBar = document.getElementById('chapter-pills-bar');
const recordingBadge = document.getElementById('recording-badge');
const recordingStatusText = document.getElementById('recording-status-text');
const exportNote = document.getElementById('export-note');

const songSelector = document.getElementById('song-selector');
const btnAutoStyle = document.getElementById('btn-auto-style');
const styleDnaTagsEl = document.getElementById('style-dna-tags');
const styleRecommendListEl = document.getElementById('style-recommend-list');
const styleGalleryGridEl = document.getElementById('style-gallery-grid');
const activeStyleBadgeEl = document.getElementById('active-style-badge');

const DEFAULT_SONG_SLUG = 'summer-breeze';

// Application State
const state = {
  activeSongSlug: requestedSongSlug || DEFAULT_SONG_SLUG,
  songCatalog: [],
  audioCtx: null,
  audioBuffer: null,
  sourceNode: null,
  mediaDest: null,
  isDemo: true,
  demoHits: null,
  aiChart: null,       // { engine, bpm, tracks: { vocal_melody, hybrid, drums_pure } }
  customMidiHits: null, // uploaded .mid note hits
  customMidiLabel: '',
  bpmEstimate: 96,
  hits: [],
  plan: null,
  lastRecommendation: null,
  isPlaying: false,
  isStageVisible: true,
  playStartCtxTime: 0,
  playStartOffset: 0,
  currentTime: 0,
  rafId: null,
  seed: 202607,
  themeId: 'botanical-summer',
  themeOverride: null,
  lineBreaks: null,
  directorMode: initialProfile.mode,
  styleId: initialProfile.styleId || null,
  aspect: initialProfile.aspect,
  backdropStyle: initialProfile.backdropStyle,
  rhythmMode: 'ai_vocal',
  syncOffsetMs: 0,
  nextClickObsIdx: 0,
  clickTimerId: null,
  recorder: null,
  recordedChunks: [],
  isRecording: false,
  recordEndTime: null,
  isScrubbing: false,
};

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/** Sync native range slider CSS variables (supports Chrome, Firefox & Safari fallback) */
function syncSliderCss(slider) {
  slider.style.setProperty('--attr-min', slider.min || '0');
  slider.style.setProperty('--attr-max', slider.max || '100');
  slider.style.setProperty('--control-value', slider.value);
}

function ensureAudioContext() {
  if (!state.audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    state.audioCtx = new AudioCtx();
    state.mediaDest = state.audioCtx.createMediaStreamDestination();
  }
  return state.audioCtx;
}

/** Schedule a pitched celesta / piano bounce chime matching exact MIDI note (or crisp drum rim) */
function scheduleBounceClick(actx, when, obs) {
  const isPerc = obs.source === 'kick' || obs.source === 'snare';
  const osc = actx.createOscillator();
  const gain = actx.createGain();

  if (!isPerc && obs.midi != null) {
    // Exact musical MIDI pitch on warm celesta/kalimba so ears verify unison with the singing voice!
    const freq = 440 * Math.pow(2, (obs.midi - 69) / 12);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);

    const over = actx.createOscillator();
    const overGain = actx.createGain();
    over.type = 'triangle';
    over.frequency.setValueAtTime(freq * 2, when);
    overGain.gain.setValueAtTime(0.06, when);
    overGain.gain.exponentialRampToValueAtTime(0.0008, when + 0.16);
    over.connect(overGain);
    overGain.connect(gain);

    const vol = obs.isStrong ? 0.24 : 0.17;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, when + 0.26);

    osc.connect(gain);
    gain.connect(actx.destination);
    if (state.mediaDest) gain.connect(state.mediaDest);

    osc.start(when);
    over.start(when);
    osc.stop(when + 0.28);
    over.stop(when + 0.28);
    return;
  }

  // Crisp woody drum/beat click fallback
  const baseHz = obs.source === 'kick' ? 160 : obs.isStrong ? 680 : 520;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseHz, when);
  osc.frequency.exponentialRampToValueAtTime(baseHz * 0.55, when + 0.05);

  const vol = obs.isStrong ? 0.22 : 0.14;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(vol, when + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0008, when + 0.065);

  osc.connect(gain);
  gain.connect(actx.destination);
  if (state.mediaDest) gain.connect(state.mediaDest);

  osc.start(when);
  osc.stop(when + 0.07);
}

function stopClickScheduler() {
  if (state.clickTimerId !== null) {
    clearInterval(state.clickTimerId);
    state.clickTimerId = null;
  }
}

function startClickScheduler(offset) {
  stopClickScheduler();
  if (!state.plan || !state.audioCtx) return;

  const obsList = state.plan.obstacles;
  let idx = 0;
  while (idx < obsList.length && obsList[idx].time < offset - 0.01) idx++;
  state.nextClickObsIdx = idx;

  state.clickTimerId = setInterval(() => {
    if (!state.isPlaying || !state.audioCtx || !state.plan) return;
    const actx = state.audioCtx;
    const lookaheadEndSongT = state.playStartOffset + (actx.currentTime - state.playStartCtxTime) + 0.20;
    while (state.nextClickObsIdx < obsList.length) {
      const obs = obsList[state.nextClickObsIdx];
      if (obs.time > lookaheadEndSongT) break;
      if (toggleClickSfx.checked) {
        const audioWhen = state.playStartCtxTime + (obs.time - state.playStartOffset);
        if (audioWhen >= actx.currentTime - 0.015) {
          scheduleBounceClick(actx, Math.max(actx.currentTime, audioWhen), obs);
        }
      }
      state.nextClickObsIdx++;
    }
  }, 40);
}

function updatePlayUi() {
  iconPlay.hidden = state.isPlaying;
  iconPause.hidden = !state.isPlaying;
  btnPlayLabel.textContent = state.isPlaying ? '暂停' : '播放';
  // Only display the floating start prompt at t ≈ 0 before playback / scrubbing
  playOverlay.classList.toggle('is-hidden', state.isPlaying || state.currentTime > 0.05);
}

function stopAudioSource() {
  stopClickScheduler();
  if (state.sourceNode) {
    try {
      state.sourceNode.onended = null;
      state.sourceNode.stop();
      state.sourceNode.disconnect();
    } catch {
      // already stopped
    }
    state.sourceNode = null;
  }
}

function getPlaybackTime() {
  if (!state.isPlaying || !state.audioCtx) return state.currentTime;
  const actx = state.audioCtx;
  // Compensate speaker hardware latency during live listening (digital MediaRecorder capture has 0 speaker lag)
  const hwLatency = state.isRecording ? 0 : ((actx.outputLatency || 0) + (actx.baseLatency || 0));
  const userOffsetSec = (state.syncOffsetMs || 0) / 1000;
  const rawSongTime = state.playStartOffset + (actx.currentTime - state.playStartCtxTime);
  return Math.max(0, rawSongTime - hwLatency + userOffsetSec);
}

function renderOnce(t, optsOverride = null) {
  if (!state.plan) return null;
  const clamped = Math.max(0, Math.min(state.plan.duration, t));
  const baseOpts = {
    showStickers: toggleStickers.checked,
    showLyrics: toggleLyrics.checked,
  };
  const drawOpts = optsOverride ? { ...baseOpts, ...optsOverride } : baseOpts;
  const renderRes = renderer3d
    ? renderer3d.render(clamped, drawOpts)
    : renderSceneFrame(ctx2d, state.plan, clamped, drawOpts);
  const chapterState = renderRes?.chapter
    ? renderRes
    : (state.plan.getChapterInfo ? state.plan.getChapterInfo(clamped) : null);

  if (!isRenderMode && chapterState?.chapter) {
    timeCurrentEl.textContent = formatTime(clamped);
    chapterLiveEl.textContent = chapterState.chapter.label;
    chapterPillsBar.querySelectorAll('.chapter-pill').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.cueIndex) === chapterState.chapterIndex);
    });
    if (!state.isScrubbing) {
      timelineSlider.value = clamped.toFixed(2);
      timelineSlider.setAttribute('aria-valuetext', formatTime(clamped));
      syncSliderCss(timelineSlider);
    }
  }
  return chapterState;
}

window.__renderFrameAt = function renderFrameAt(timeSec, opts = null) {
  state.currentTime = timeSec;
  const chapterState = renderOnce(timeSec, opts);
  return {
    time: state.currentTime,
    chapter: chapterState?.chapter?.label || '',
    renderer: renderer3d ? '3d' : '2d',
  };
};

window.__getPlanHits = function getPlanHits() {
  if (!state.plan?.obstacles) return [];
  const stageW = state.plan.stage?.width || 1080;
  const halfW = stageW * 0.5;
  return state.plan.obstacles.map((o) => {
    const camX = state.plan.sampleCamXAtTime ? state.plan.sampleCamXAtTime(o.time) : halfW;
    const screenX = Math.max(0, Math.min(stageW, halfW + (o.x - camX)));
    const pan = Math.max(-1, Math.min(1, (screenX - halfW) / Math.max(1, halfW)));
    return {
      time: o.time,
      type: o.type,
      midi: o.midi ?? 64,
      strength: o.strength ?? 0.75,
      isStrong: Boolean(o.isStrong),
      source: o.source || 'vocal',
      x: screenX,
      stageWidth: stageW,
      pan,
    };
  });
};

window.__getPlanMeta = function getPlanMeta() {
  if (!state.plan) return null;
  const st = state.plan.stage || { aspect: '9:16', width: 1080, height: 1920 };
  return {
    duration: state.plan.duration,
    title: state.plan.title,
    artist: state.plan.artist,
    mode: state.plan.mode || 'vertical-cascade',
    aspect: st.aspect,
    width: st.width,
    height: st.height,
    obstacles: state.plan.obstacles.length,
    bridges: state.plan.bridges.length,
    lyrics: state.plan.lyrics.length,
    stickers: state.plan.stickers.length,
    cues: state.plan.cues.length,
    physicsStats: state.plan.physicsStats,
    chartVersion: state.aiChart?.version || 0,
    chartEngine: state.aiChart?.engine || 'browser',
    renderer: renderer3d ? '3d' : '2d',
  };
};

function renderChapterPills() {
  if (!state.plan) return;
  chapterPillsBar.innerHTML = '';
  const cues = state.plan.cues || [];
  // Keep distinct memorable scene cues (up to 10 pills) for crisp 1-click navigation
  const seenKeys = new Set();
  const picked = [];
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    const baseKey = c.key.replace(/_\d+$/, '');
    // Keep first appearance of each iconic motif + final love/heart finale
    const isFinalLove = baseKey === 'love_heart' && c.startTime > state.plan.duration * 0.75;
    if (!seenKeys.has(baseKey) || isFinalLove) {
      seenKeys.add(baseKey);
      picked.push({ cue: c, cueIndex: i });
    }
  }
  picked.slice(0, 15).forEach(({ cue, cueIndex }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chapter-pill';
    btn.dataset.cueIndex = String(cueIndex);
    const targetT = Math.min(state.plan.duration - 0.5, cue.startTime + (cueIndex === 0 ? 0 : 0.7));
    btn.textContent = `${cue.shortLabel || cue.label.split('·')[0].trim()} ${formatTime(targetT)}`;
    btn.addEventListener('click', () => {
      state.currentTime = targetT;
      updatePlayUi();
      renderOnce(targetT);
      if (state.isPlaying) {
        startPlayback(targetT);
      }
    });
    chapterPillsBar.appendChild(btn);
  });
}

function animationLoop() {
  if (!state.isPlaying) return;
  const t = getPlaybackTime();
  const stopLimit = state.isRecording && state.recordEndTime ? Math.min(state.plan.duration, state.recordEndTime) : state.plan.duration;

  if (t >= stopLimit) {
    pausePlayback(true);
    state.currentTime = stopLimit;
    renderOnce(state.currentTime);
    if (state.isRecording) {
      finishRecording();
    }
    return;
  }

  state.currentTime = t;
  if (state.isStageVisible || state.isRecording) {
    renderOnce(t);
  }

  if (state.isRecording) {
    const span = Math.max(1, stopLimit - state.playStartOffset);
    const pct = Math.min(100, Math.round(((t - state.playStartOffset) / span) * 100));
    recordingStatusText.textContent = `录制中 ${pct}% · ${formatTime(t)} / ${formatTime(stopLimit)}`;
  }

  state.rafId = requestAnimationFrame(animationLoop);
}

async function startPlayback(fromOffset = state.currentTime) {
  if (!state.audioBuffer || !state.plan) return;
  const actx = ensureAudioContext();
  if (actx.state === 'suspended') {
    await actx.resume();
  }
  stopAudioSource();

  let offset = fromOffset;
  if (offset >= state.plan.duration - 0.1) offset = 0;

  const src = actx.createBufferSource();
  src.buffer = state.audioBuffer;
  src.connect(actx.destination);
  if (state.mediaDest) {
    src.connect(state.mediaDest);
  }

  // Schedule 35ms ahead so hardware starts cleanly with zero startup jitter
  const startWhen = actx.currentTime + 0.035;
  state.sourceNode = src;
  state.playStartOffset = offset;
  state.playStartCtxTime = startWhen;
  state.currentTime = offset;
  state.isPlaying = true;
  src.start(startWhen, offset);

  startClickScheduler(offset);
  updatePlayUi();
  cancelAnimationFrame(state.rafId);
  state.rafId = requestAnimationFrame(animationLoop);
}

function pausePlayback(keepAtEnd = false) {
  if (state.isPlaying && !keepAtEnd) {
    state.currentTime = getPlaybackTime();
  }
  stopAudioSource();
  state.isPlaying = false;
  cancelAnimationFrame(state.rafId);
  updatePlayUi();
  if (state.isRecording && !keepAtEnd) {
    finishRecording();
  }
}

/** Filter a MIDI or AI-extracted note track cleanly by sensitivity & minGap */
function filterMelodyTrack(rawNotes, sensitivity, minGap) {
  if (!rawNotes || rawNotes.length === 0) return [];
  // At low sensitivity (<0.45), trim softer passing notes; at high sensitivity, keep every syllable!
  const strengthFloor = Math.max(0, 0.62 - sensitivity * 0.72);
  const kept = [];
  for (const n of rawNotes) {
    if (!n.isStrong && (n.strength ?? 0.6) < strengthFloor) continue;
    if (kept.length > 0 && n.time - kept[kept.length - 1].time < minGap) {
      const prev = kept[kept.length - 1];
      if (n.source === 'vocal' && prev.source !== 'vocal') {
        kept[kept.length - 1] = n;
      }
      continue;
    }
    kept.push(n);
  }
  return kept;
}

function setSelectedModeRadio(modeVal) {
  state.rhythmMode = modeVal;
  const radio = document.querySelector(`input[name="rhythm-mode"][value="${modeVal}"]`);
  if (radio) radio.checked = true;
}

function switchStyleOrMode({ styleId = null, mode = null, keepTime = true } = {}) {
  const wasPlaying = state.isPlaying;
  const resumeT = getPlaybackTime();
  if (wasPlaying) pausePlayback();

  const resolved = resolveGenerationProfile({
    style: styleId || undefined,
    mode: mode || undefined,
    aspect: state.aspect || null,
    backdropStyle: state.backdropStyle || null,
  });
  state.directorMode = resolved.mode;
  state.styleId = resolved.styleId || null;
  state.aspect = resolved.aspect;
  state.backdropStyle = resolved.backdropStyle;

  ensureStageRendererForProfile(resolved);
  recomputeHitsAndPlan({ keepTime, forceReanalyze: false, autoPickStyle: false });
  if (renderer3d?.readyPromise) {
    renderer3d.readyPromise.then(() => {
      if (!state.isPlaying) renderOnce(state.currentTime);
    });
  }

  if (wasPlaying) {
    startPlayback(Math.min(state.plan?.duration || 0, resumeT));
  }
}

function renderStyleUniverseUi(rec) {
  if (isRenderMode || !styleRecommendListEl || !styleGalleryGridEl) return;

  // 1. Acoustic & Lyric DNA tags
  if (styleDnaTagsEl && rec?.dna) {
    styleDnaTagsEl.innerHTML = '';
    const pills = [
      { txt: `🎵 ${rec.dna.bpm.toFixed(1)} BPM`, mood: false },
      { txt: `⚡ ${rec.dna.noteDensity.toFixed(1)} 音/秒`, mood: false },
    ];
    if (rec.dna.pentatonicRatio >= 0.72) {
      pills.push({ txt: `🏮 五声调式 ${Math.round(rec.dna.pentatonicRatio * 100)}%`, mood: true });
    }
    for (const m of (rec.topMoods || []).slice(0, 2)) {
      pills.push({ txt: `✨ ${m.label}`, mood: true });
    }
    for (const p of pills) {
      const span = document.createElement('span');
      span.className = p.mood ? 'dna-pill dna-mood' : 'dna-pill';
      span.textContent = p.txt;
      styleDnaTagsEl.appendChild(span);
    }
  }

  // 2. Top-3 AI Recommended Style Cards
  styleRecommendListEl.innerHTML = '';
  const recs = rec?.recommendations || [];
  recs.forEach((item, idx) => {
    const isActive = state.directorMode === item.modeId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `rec-style-card${isActive ? ' is-active' : ''}`;
    btn.setAttribute('role', 'listitem');
    btn.addEventListener('click', () => switchStyleOrMode({ styleId: item.styleId, mode: item.modeId, keepTime: true }));

    const swatchesHtml = (item.swatches || [])
      .map((hex) => `<i style="background:${hex}"></i>`)
      .join('');
    btn.innerHTML = `
      <div class="rec-card-top">
        <div class="rec-title-wrap">
          <span class="rec-rank-badge${idx === 0 ? ' is-top1' : ''}">${idx === 0 ? '★ #1 最佳' : `#${idx + 1}`}</span>
          <span class="rec-style-title">[${item.code}] ${item.name}</span>
        </div>
        <span class="rec-score-pill">${item.matchScore} 分</span>
      </div>
      <div class="rec-reason">${item.rationale}</div>
      <div class="rec-meta-row">
        <span class="rec-swatches" aria-hidden="true">${swatchesHtml}</span>
        <span class="rec-foley-tag">🔊 ${item.foleyLabel || item.foleyTimbre}</span>
      </div>
    `;
    styleRecommendListEl.appendChild(btn);
  });

  // 3. Built-In Style Universe Gallery (All 5 live V8 3D Styles + Classic V5/V6 modes)
  const galleryItems = [
    ...listStylePacks({ includePlanned: false }).map((st) => ({
      code: st.code,
      label: st.shortTag || st.name.split('·')[0].trim(),
      styleId: st.id,
      modeId: st.defaultMode,
      dot: st.swatches?.[1] || st.swatches?.[0] || '#2f6ee5',
    })),
    { code: 'V5', label: '竖屏手账', styleId: null, modeId: 'vertical-cascade', dot: '#c87d55' },
    { code: 'V6', label: '横向长卷', styleId: null, modeId: 'horizontal-runner', dot: '#6e9ac4' },
  ];

  styleGalleryGridEl.innerHTML = '';
  let activeLabel = state.directorMode;
  for (const g of galleryItems) {
    const active = state.directorMode === g.modeId;
    if (active) activeLabel = `${g.code} ${g.label}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `style-gallery-pill${active ? ' is-active' : ''}`;
    btn.innerHTML = `
      <span class="style-gallery-dot" style="background:${g.dot}" aria-hidden="true"></span>
      <span class="style-gallery-code">${g.code}</span>
      <span>${g.label}</span>
    `;
    btn.addEventListener('click', () => switchStyleOrMode({ styleId: g.styleId, mode: g.modeId, keepTime: true }));
    styleGalleryGridEl.appendChild(btn);
  }
  if (activeStyleBadgeEl) activeStyleBadgeEl.textContent = activeLabel;
}

function recomputeHitsAndPlan({ keepTime = true, forceReanalyze = false, autoPickStyle = false } = {}) {
  const trackDuration = state.audioBuffer?.duration || state.aiChart?.duration;
  if (!trackDuration) return;

  const sensitivity = parseFloat(sensitivitySlider.value);
  const minGap = parseFloat(mingapSlider.value);
  const gravity = parseFloat(gravitySlider.value);

  const sensLabel = sensitivity < 0.4 ? '精简' : sensitivity > 0.7 ? '逐字满载' : '均衡';
  sensitivityValue.textContent = `${sensLabel} (${sensitivity.toFixed(2)})`;
  mingapValue.textContent = `${minGap.toFixed(2)} 秒`;
  gravityValue.textContent = `${gravity} px/s²`;

  let sourceLabel = '';
  const isSofaV3 = (state.aiChart?.version || 0) >= 3;

  if (state.customMidiHits && state.rhythmMode.startsWith('ai_')) {
    state.hits = filterMelodyTrack(state.customMidiHits, sensitivity, minGap);
    sourceLabel = `已启用 MIDI 乐谱：${state.customMidiLabel}`;
  } else if (state.aiChart && state.rhythmMode === 'ai_vocal') {
    state.hits = filterMelodyTrack(state.aiChart.tracks.vocal_melody, sensitivity, minGap);
    state.bpmEstimate = state.aiChart.bpm || state.bpmEstimate;
    sourceLabel = isSofaV3
      ? 'SOFA 中文歌声强制对齐逐字谱面（声母/韵母 P-center 精准切分）'
      : 'AI 分轨人声主旋律逐字谱面（Demucs + pYIN）';
  } else if (state.aiChart && state.rhythmMode === 'ai_hybrid') {
    state.hits = filterMelodyTrack(state.aiChart.tracks.hybrid, sensitivity, minGap);
    state.bpmEstimate = state.aiChart.bpm || state.bpmEstimate;
    sourceLabel = isSofaV3
      ? 'SOFA 逐字主旋律 + 纯净原鼓融合谱面'
      : 'AI 分轨主旋律 + 纯净原鼓融合谱面';
  } else if (state.aiChart && state.rhythmMode === 'ai_drums') {
    state.hits = filterMelodyTrack(state.aiChart.tracks.drums_pure, sensitivity, minGap);
    state.bpmEstimate = state.aiChart.bpm || state.bpmEstimate;
    sourceLabel = 'AI 剥离纯净原曲鼓组轨（Demucs Drums）';
  } else if (state.isDemo && !forceReanalyze && state.demoHits) {
    state.hits = state.demoHits;
  } else if (state.audioBuffer) {
    const analysis = analyzeAudioBuffer(state.audioBuffer, {
      sensitivity,
      minGap,
      mode: state.rhythmMode === 'groove' ? 'groove' : 'melody',
    });
    state.hits = analysis.hits;
    state.bpmEstimate = analysis.bpmEstimate;
  }

  if (sourceLabel) {
    chartSourceBanner.hidden = false;
    chartSourceText.textContent = sourceLabel;
  } else {
    chartSourceBanner.hidden = true;
  }

  const parsedLyrics = parseLrc(lyricsTextarea.value, trackDuration);
  lyricsCountBadge.textContent = `${parsedLyrics.length} 句`;

  // V8.0 AI Song Acoustic DNA & Lyric Imagery Recommender
  const rec = recommendStylesForSong({
    title: songTitleInput.value.trim() || state.activeSongSlug || '未命名旋律',
    artist: songArtistInput.value.trim(),
    chart: state.aiChart,
    hits: state.hits,
    lyrics: parsedLyrics,
    duration: trackDuration,
  });
  state.lastRecommendation = rec;

  if (autoPickStyle && rec?.best) {
    const autoProfile = resolveGenerationProfile({
      style: rec.best.styleId,
      aspect: state.aspect || null,
      backdropStyle: state.backdropStyle || null,
    });
    state.directorMode = autoProfile.mode;
    state.styleId = autoProfile.styleId;
    ensureStageRendererForProfile(autoProfile);
  }

  state.plan = buildScenePlan({
    duration: trackDuration,
    hits: state.hits,
    lyrics: parsedLyrics,
    themeId: state.themeId,
    themeOverride: state.themeOverride,
    lineBreaks: state.lineBreaks,
    gravity,
    seed: state.seed,
    title: songTitleInput.value.trim() || '未命名旋律',
    artist: songArtistInput.value.trim(),
    mode: state.directorMode,
    aspect: state.aspect,
    backdropStyle: state.backdropStyle,
    carrierType: requestedCarrier || undefined,
    chartTracks: state.aiChart?.tracks || null,
  });

  ensureStageRendererForProfile(state.plan.profile);
  if (renderer3d) {
    renderer3d.setPlan(state.plan);
  }
  renderStyleUniverseUi(rec);

  timelineSlider.max = state.plan.duration.toFixed(2);
  timeTotalEl.textContent = formatTime(state.plan.duration);
  metaSongPill.textContent = state.plan.title;
  const tag = state.aiChart && state.rhythmMode.startsWith('ai_')
    ? (isSofaV3 ? 'SOFA逐字' : 'AI主旋律')
    : `${state.bpmEstimate} BPM`;
  const exactPct = state.plan.physicsStats
    ? Math.round(state.plan.physicsStats.exactRate * 100)
    : 100;
  const engineTag = renderer3d ? '3D' : '2D';
  metaStatsPill.textContent = `${state.plan.obstacles.length} 音符 · ${tag} · 真物理${exactPct}% · ${engineTag}`;
  renderChapterPills();

  if (!keepTime || state.currentTime > state.plan.duration) {
    state.currentTime = 0;
  }
  updatePlayUi();
  renderOnce(state.currentTime);
}

/** Load merged catalog from ../api/catalog.json (Vault + Demos) or static ../demos/index.json */
async function loadSongCatalog() {
  try {
    let data = null;
    for (const url of [`../api/catalog.json?v=${Date.now()}`, `../demos/index.json?v=${Date.now()}`]) {
      try {
        const resp = await fetch(url);
        if (resp.ok) {
          data = await resp.json();
          break;
        }
      } catch {
        // try next catalog endpoint
      }
    }
    const list = Array.isArray(data?.songs) ? data.songs : [];
    if (list.length === 0) return;
    state.songCatalog = list;
    if (songSelector) {
      songSelector.innerHTML = '';
      for (const item of list) {
        const opt = document.createElement('option');
        opt.value = item.slug;
        const prefix = item.source === 'vault' ? '[Vault] ' : '';
        opt.textContent = prefix + (item.artist ? `${item.title} · ${item.artist}` : item.title);
        songSelector.appendChild(opt);
      }
      if (!requestedSongSlug && data.defaultSong) {
        state.activeSongSlug = data.defaultSong;
      }
      songSelector.value = state.activeSongSlug;
    }
  } catch {
    // keep default option
  }
}

/** Auto-load selected song from mounted Private Vault or built-in copyright-free demos/ */
async function loadLocalBundledOrDemo(slug = state.activeSongSlug) {
  pausePlayback();
  const safeSlug = slug || DEFAULT_SONG_SLUG;
  state.activeSongSlug = safeSlug;
  if (songSelector) songSelector.value = safeSlug;

  const catalogEntry = state.songCatalog.find((s) => s.slug === safeSlug);
  const candidateBases = catalogEntry?.baseUrl
    ? [catalogEntry.baseUrl]
    : [`../songs/${encodeURIComponent(safeSlug)}`, `../demos/${encodeURIComponent(safeSlug)}`];

  metaStatsPill.textContent = `正在加载曲目「${safeSlug}」与节奏谱面…`;
  try {
    let songBase = candidateBases[0];
    let songMeta = {
      slug: safeSlug,
      title: safeSlug,
      artist: '',
      themeId: 'botanical-summer',
      gravity: 2600,
      seed: 202607,
      sensitivity: 0.88,
      minGap: 0.14,
      audioFile: 'audio.mp3',
      lyricsFile: null,
      chartFile: 'chart.json',
    };
    let foundMeta = false;
    for (const base of candidateBases) {
      try {
        const metaResp = await fetch(`${base}/song.json?v=${Date.now()}`);
        if (metaResp.ok) {
          songBase = base;
          songMeta = { ...songMeta, ...(await metaResp.json()) };
          foundMeta = true;
          break;
        }
      } catch {
        // try next base
      }
    }
    if (!foundMeta) throw new Error(`Song metadata not found for "${safeSlug}"`);

    // Optional single-song declarative theme override (`theme.json`, e.g. from Private Vault!)
    let themeOverride = null;
    const themeFile = songMeta.themeFile || (catalogEntry?.hasThemeOverride ? 'theme.json' : null);
    if (themeFile) {
      try {
        const themeResp = await fetch(`${songBase}/${encodeURIComponent(themeFile)}?v=${Date.now()}`);
        if (themeResp.ok) themeOverride = await themeResp.json();
      } catch {
        // optional
      }
    }

    let lrcText = '';
    if (songMeta.lyricsFile) {
      try {
        const lrcResp = await fetch(`${songBase}/${encodeURIComponent(songMeta.lyricsFile)}?v=${Date.now()}`);
        if (lrcResp.ok) lrcText = await lrcResp.text();
      } catch {
        // pure instrumental / no LRC
      }
    }

    let aiChart = null;
    try {
      const chartResp = await fetch(`${songBase}/${encodeURIComponent(songMeta.chartFile)}?v=${Date.now()}`);
      if (chartResp.ok) aiChart = await chartResp.json();
    } catch {
      // fall back to browser analyzer
    }

    // In deterministic offline ?render=1 mode, skip MP3 WebAudio decoding when chart already has full metadata!
    let decoded = null;
    if (!isRenderMode || !aiChart) {
      const audioResp = await fetch(`${songBase}/${encodeURIComponent(songMeta.audioFile)}`);
      if (!audioResp.ok) throw new Error(`Audio not found: ${songBase}/${songMeta.audioFile}`);
      const arrayBuf = await audioResp.arrayBuffer();
      const actx = ensureAudioContext();
      decoded = await actx.decodeAudioData(arrayBuf.slice(0));
    }

    state.audioBuffer = decoded;
    state.isDemo = false;
    state.demoHits = null;
    state.aiChart = aiChart;
    state.customMidiHits = null;
    state.customMidiLabel = '';
    state.currentTime = 0;
    state.seed = songMeta.seed ?? 202607;
    state.themeId = songMeta.themeId || 'botanical-summer';
    state.themeOverride = themeOverride;
    state.lineBreaks = Array.isArray(songMeta.lineBreaks) ? songMeta.lineBreaks : null;
    const radioTarget = themeOverride?.extends || state.themeId;
    const escapedTarget = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(String(radioTarget))
      : String(radioTarget).replace(/["\\]/g, '\\$&');
    const themeRadio = document.querySelector(`input[name="theme"][value="${escapedTarget}"]`);
    if (themeRadio) themeRadio.checked = true;

    songTitleInput.value = songMeta.title || safeSlug;
    songArtistInput.value = songMeta.artist || '';
    lyricsTextarea.value = lrcText;

    if (aiChart) {
      setSelectedModeRadio('ai_vocal');
      mingapSlider.value = String(songMeta.minGap ?? (aiChart.version >= 3 ? 0.14 : 0.16));
      sensitivitySlider.value = String(songMeta.sensitivity ?? (aiChart.version >= 2 ? 0.88 : 0.65));
      gravitySlider.value = String(songMeta.gravity ?? 2600);
    } else {
      setSelectedModeRadio('groove');
      mingapSlider.value = '0.24';
    }
    syncSliderCss(mingapSlider);
    syncSliderCss(sensitivitySlider);
    syncSliderCss(gravitySlider);

    const dur = decoded?.duration || aiChart?.duration || 0;
    audioFileLabel.textContent = `已加载曲目：${songMeta.title} (${formatTime(dur)})`;
    overlayHintText.textContent = `点击播放 ${formatDisplayTitle(songMeta.title)} 3D 真物理弹珠动画`;

    recomputeHitsAndPlan({ keepTime: false, forceReanalyze: true, autoPickStyle: isAutoStyleRequested });
    // Ensure async Cycles-baked GLB & 2K HDR textures are 100% uploaded to GPU before signaling render readiness!
    if (renderer3d?.readyPromise) {
      await renderer3d.readyPromise;
      renderOnce(state.currentTime);
    }
    if (resolveStudioReady) {
      resolveStudioReady(window.__getPlanMeta());
      resolveStudioReady = null;
    }
    return;
  } catch (err) {
    console.info('Falling back to built-in synthesized demo track:', err?.message || err);
    await loadDemo();
    if (resolveStudioReady) {
      resolveStudioReady(window.__getPlanMeta());
      resolveStudioReady = null;
    }
  }
}

/** Load built-in synthesized "Summer Breeze" copyright-free demo track */
async function loadDemo() {
  pausePlayback();
  metaStatsPill.textContent = '合成内置示范曲中…';
  const demo = await generateDemoTrack();

  state.audioBuffer = demo.audioBuffer;
  state.isDemo = true;
  state.demoHits = demo.hits;
  state.bpmEstimate = demo.bpmEstimate;
  state.currentTime = 0;
  state.themeId = 'botanical-summer';
  state.themeOverride = null;
  state.lineBreaks = null;

  songTitleInput.value = DEFAULT_DEMO_TITLE;
  songArtistInput.value = DEFAULT_DEMO_ARTIST;
  lyricsTextarea.value = DEFAULT_DEMO_LRC;
  audioFileLabel.textContent = '当前：内置免版权示范曲（点击或拖入任意 MP3/WAV/MIDI 替换）';
  overlayHintText.textContent = '点击播放示范曲 3D 弹珠动画';

  recomputeHitsAndPlan({ keepTime: false, forceReanalyze: false });
}

/** Decode and analyze ANY user-uploaded audio file */
async function handleAudioFile(file) {
  if (!file) return;
  pausePlayback();
  metaStatsPill.textContent = `解析「${file.name}」节拍中…`;
  audioFileLabel.textContent = `解析中：${file.name}`;

  try {
    const actx = ensureAudioContext();
    const arrayBuf = await file.arrayBuffer();
    const decoded = await actx.decodeAudioData(arrayBuf.slice(0));

    state.audioBuffer = decoded;
    state.isDemo = false;
    state.demoHits = null;
    state.aiChart = null;
    state.customMidiHits = null;
    state.customMidiLabel = '';
    state.themeOverride = null;
    state.lineBreaks = null;
    setSelectedModeRadio('groove');
    state.currentTime = 0;

    // Infer clean song title & artist from filename (e.g. "Artist - Song Title.mp3")
    const baseName = file.name.replace(/\.[^.]+$/, '').trim();
    if (baseName.includes('-')) {
      const [p1, p2] = baseName.split('-').map((s) => s.trim());
      if (p1 && p2) {
        songArtistInput.value = p1;
        songTitleInput.value = p2;
      } else {
        songTitleInput.value = baseName;
      }
    } else {
      songTitleInput.value = baseName;
      songArtistInput.value = '本地音频 · 自动踩点';
    }

    audioFileLabel.textContent = `已加载：${file.name} (${formatTime(decoded.duration)})`;
    overlayHintText.textContent = `点击播放 ${formatDisplayTitle(songTitleInput.value)} 弹珠动画`;

    recomputeHitsAndPlan({ keepTime: false, forceReanalyze: true, autoPickStyle: !isRenderMode });
  } catch (err) {
    console.error('Audio decode error:', err);
    metaStatsPill.textContent = '音频解码失败，请换 MP3/WAV';
    audioFileLabel.textContent = '音频格式不支持或文件损坏，请重试';
  }
}

/** Export 1080×1920 60fps video with live audio using MediaRecorder */
async function startRecordingExport({ fromOffset = 0, clipSeconds = null } = {}) {
  if (!state.audioBuffer || !state.plan) return;
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    exportNote.textContent = '当前浏览器不支持 MediaRecorder 画布录制，建议使用最新版 Chrome / Edge。';
    return;
  }

  const actx = ensureAudioContext();
  if (actx.state === 'suspended') {
    await actx.resume();
  }
  const videoStream = canvas.captureStream(60);
  const combined = new MediaStream();
  videoStream.getVideoTracks().forEach((tr) => combined.addTrack(tr));
  if (state.mediaDest) {
    state.mediaDest.stream.getAudioTracks().forEach((tr) => combined.addTrack(tr));
  }

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  state.recordedChunks = [];
  const recorder = new MediaRecorder(combined, {
    mimeType: chosenMime || undefined,
    videoBitsPerSecond: 10_000_000,
    audioBitsPerSecond: 192_000,
  });

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      state.recordedChunks.push(e.data);
    }
  };

  recorder.onstop = () => {
    const ext = chosenMime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(state.recordedChunks, { type: chosenMime || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const suffix = clipSeconds ? `_${clipSeconds}s_clip` : '_full';
    a.download = `${(state.plan.title || 'marble-music').replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}${suffix}_1080x1920.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    exportNote.textContent = `已导出 ${ext.toUpperCase()} 竖屏视频（${(blob.size / (1024 * 1024)).toFixed(1)} MB）。`;
  };

  state.recorder = recorder;
  state.isRecording = true;
  state.recordEndTime = clipSeconds ? Math.min(state.plan.duration, fromOffset + clipSeconds) : null;
  btnExportVideo.classList.add('is-recording');
  btnExportLabel.textContent = '停止录制并立即保存';
  recordingBadge.hidden = false;

  recorder.start(250);
  startPlayback(fromOffset);
}

function finishRecording() {
  if (!state.isRecording) return;
  state.isRecording = false;
  state.recordEndTime = null;
  btnExportVideo.classList.remove('is-recording');
  btnExportLabel.textContent = '从头录制完整视频';
  recordingBadge.hidden = true;
  if (state.recorder && state.recorder.state !== 'inactive') {
    state.recorder.stop();
  }
}

// --- Event Wiring ---
function togglePlayPause() {
  if (state.isPlaying) pausePlayback();
  else startPlayback(state.currentTime);
}

btnPlay.addEventListener('click', togglePlayPause);
playOverlay.addEventListener('click', togglePlayPause);
canvas.addEventListener('click', togglePlayPause);

btnRestart.addEventListener('click', () => {
  startPlayback(0);
});

timelineSlider.addEventListener('pointerdown', () => {
  state.isScrubbing = true;
});
timelineSlider.addEventListener('pointerup', () => {
  state.isScrubbing = false;
});
timelineSlider.addEventListener('input', () => {
  syncSliderCss(timelineSlider);
  const t = parseFloat(timelineSlider.value);
  state.currentTime = t;
  updatePlayUi();
  renderOnce(t);
  if (state.isPlaying) {
    startPlayback(t);
  }
});

// Keyboard Spacebar shortcut (when not typing in inputs)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    togglePlayPause();
  }
});

// Audio drag & drop + file picker
audioFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleAudioFile(file);
});

['dragenter', 'dragover'].forEach((ev) => {
  audioDropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    audioDropzone.classList.add('is-dragover');
  });
});
['dragleave', 'drop'].forEach((ev) => {
  audioDropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    audioDropzone.classList.remove('is-dragover');
  });
});
async function handleMidiOrChartFile(file) {
  if (!file) return;
  try {
    if (/\.json$/i.test(file.name)) {
      const parsed = JSON.parse(await file.text());
      if (parsed?.tracks?.vocal_melody) {
        state.aiChart = parsed;
        state.customMidiHits = null;
        setSelectedModeRadio('ai_vocal');
        recomputeHitsAndPlan({ keepTime: true });
        return;
      }
    }
    const buf = await file.arrayBuffer();
    const midi = parseMidiArrayBuffer(buf);
    state.customMidiHits = midi.melodyHits;
    state.customMidiLabel = `${file.name} (${midi.trackName}, ${midi.melodyHits.length} 音符)`;
    setSelectedModeRadio('ai_vocal');
    recomputeHitsAndPlan({ keepTime: true });
  } catch (err) {
    console.error('MIDI/Chart parse error:', err);
    exportNote.textContent = `乐谱解析失败：${err.message || err}`;
  }
}

midiFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleMidiOrChartFile(file);
});

audioDropzone.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  if (/\.lrc$/i.test(file.name)) {
    file.text().then((txt) => {
      lyricsTextarea.value = txt;
      recomputeHitsAndPlan({ keepTime: true });
    });
  } else if (/\.(mid|midi|json)$/i.test(file.name)) {
    handleMidiOrChartFile(file);
  } else {
    handleAudioFile(file);
  }
});

btnLoadDemo.addEventListener('click', () => {
  loadLocalBundledOrDemo(state.activeSongSlug);
});

if (songSelector) {
  songSelector.addEventListener('change', (e) => {
    loadLocalBundledOrDemo(e.target.value);
  });
}

if (btnAutoStyle) {
  btnAutoStyle.addEventListener('click', () => {
    if (state.lastRecommendation?.best) {
      switchStyleOrMode({
        styleId: state.lastRecommendation.best.styleId,
        mode: state.lastRecommendation.best.modeId,
        keepTime: true,
      });
    }
  });
}

// LRC upload & live edit
lrcFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  lyricsTextarea.value = await file.text();
  recomputeHitsAndPlan({ keepTime: true });
});

btnApplyLyrics.addEventListener('click', () => {
  recomputeHitsAndPlan({ keepTime: true });
});

songTitleInput.addEventListener('change', () => {
  if (!state.plan) return;
  state.plan.title = songTitleInput.value.trim() || '未命名旋律';
  metaSongPill.textContent = state.plan.title;
  if (renderer3d) renderer3d.setPlan(state.plan);
  renderOnce(state.currentTime);
});
songArtistInput.addEventListener('change', () => {
  if (!state.plan) return;
  state.plan.artist = songArtistInput.value.trim();
  if (renderer3d) renderer3d.setPlan(state.plan);
  renderOnce(state.currentTime);
});

// Theme switching
document.querySelectorAll('input[name="theme"]').forEach((radio) => {
  radio.addEventListener('change', (e) => {
    state.themeId = e.target.value;
    state.themeOverride = null;
    recomputeHitsAndPlan({ keepTime: true });
  });
});

// Beat-locked rhythm mode switching (instant via cached DSP features!)
document.querySelectorAll('input[name="rhythm-mode"]').forEach((radio) => {
  radio.addEventListener('change', (e) => {
    state.rhythmMode = e.target.value;
    const wasPlaying = state.isPlaying;
    const t = getPlaybackTime();
    recomputeHitsAndPlan({ keepTime: true, forceReanalyze: true });
    if (wasPlaying) startPlayback(t);
  });
});

// Audio-visual sync latency calibrator
syncSliderCss(syncOffsetSlider);
syncOffsetSlider.addEventListener('input', () => {
  syncSliderCss(syncOffsetSlider);
  state.syncOffsetMs = parseInt(syncOffsetSlider.value, 10) || 0;
  syncOffsetValue.textContent = `${state.syncOffsetMs > 0 ? '+' : ''}${state.syncOffsetMs} ms`;
});

// Algorithm sliders
[sensitivitySlider, mingapSlider, gravitySlider].forEach((slider) => {
  syncSliderCss(slider);
  slider.addEventListener('input', () => {
    syncSliderCss(slider);
    const forceReanalyze = slider === sensitivitySlider || slider === mingapSlider;
    const wasPlaying = state.isPlaying;
    const t = getPlaybackTime();
    recomputeHitsAndPlan({ keepTime: true, forceReanalyze });
    if (wasPlaying) startPlayback(t);
  });
});

btnReplan.addEventListener('click', () => {
  state.seed = Math.floor(Math.random() * 1_000_000);
  recomputeHitsAndPlan({ keepTime: true });
});

[toggleStickers, toggleLyrics].forEach((cb) => {
  cb.addEventListener('change', () => renderOnce(state.currentTime));
});

// Export buttons
btnExportVideo.addEventListener('click', () => {
  if (state.isRecording) {
    pausePlayback();
  } else {
    startRecordingExport({ fromOffset: 0 });
  }
});

btnExportClip.addEventListener('click', () => {
  if (state.isRecording) {
    pausePlayback();
  } else {
    const startFrom = state.currentTime >= state.plan.duration - 2 ? 0 : state.currentTime;
    startRecordingExport({ fromOffset: startFrom, clipSeconds: 30 });
  }
});

btnSnapshot.addEventListener('click', () => {
  if (!state.plan) return;
  const link = document.createElement('a');
  link.download = `${state.plan.title || 'marble'}_frame_${Math.round(state.currentTime)}s.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});

// Efficient background processing: pause canvas drawing when off-screen
// (following modern-web-guidance: efficient-background-processing)
if ('contentVisibility' in document.documentElement.style) {
  stageContainer.addEventListener('contentvisibilityautostatechange', (event) => {
    state.isStageVisible = !event.skipped;
    if (state.isStageVisible && !state.isPlaying) {
      renderOnce(state.currentTime);
    }
  });
} else if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      state.isStageVisible = entries[0]?.isIntersecting ?? true;
    },
    { rootMargin: '150px' }
  );
  observer.observe(stageContainer);
}

// Init all sliders, load song catalog & selected track (or fallback demo)
syncSliderCss(timelineSlider);
loadSongCatalog().then(() => loadLocalBundledOrDemo(state.activeSongSlug));
