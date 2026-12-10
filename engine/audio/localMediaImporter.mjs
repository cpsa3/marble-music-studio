/**
 * Zero-Python Local Audio / MIDI / LRC Importer & Chart Generator (`engine/audio/localMediaImporter.mjs`).
 *
 * Allows any user on macOS, Linux, or Windows to drop ANY local `.mp3 / .wav / .flac / .ogg / .m4a / .mid`
 * (+ optional `.lrc` lyrics) into `npm run studio -- preview / render / audit / import` without manually
 * authoring `song.json`, `chart.json`, or `songs/index.json` — and with ZERO Python dependencies:
 *
 *  1. Decodes local audio cleanly to mono Float32 PCM via bundled `ffmpeg-static` (or `FFMPEG_BIN` / PATH).
 *  2. Runs the isomorphic multi-band beat-locked DSP analyzer (`engine/audio/audioAnalyzer.js`) OR parses
 *     exact Standard MIDI tracks (`engine/audio/midiParser.js`) to emit a release-gate-ready v3 `chart.json`.
 *  3. If given a standalone `.mid` without audio, synthesizes a warm polyphonic electric-piano PCM WAV
 *     directly in pure Node.js so MIDI files play and render out-of-the-box!
 *  4. Auto-infers title/artist from LRC metadata (`[ti:]`/`[ar:]`) or filename (`Artist - Title.mp3`),
 *     recommends the best matching Style Pack & cover palette, and locks a golden highlight clip window.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { analyzeAudioBuffer, parseLrc } from './audioAnalyzer.js';
import { parseMidiArrayBuffer } from './midiParser.js';
import { recommendStylesForSong } from '../planner/styleRecommender.js';
import { findGoldenHighlightClip } from '../planner/highlightDetector.js';
import { hasCjkOrKanaOrHangul } from './lyricTokenizer.js';

export const SUPPORTED_AUDIO_EXTS = Object.freeze(
  new Set(['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac', '.opus'])
);
export const SUPPORTED_MIDI_EXTS = Object.freeze(new Set(['.mid', '.midi']));
export const SUPPORTED_MEDIA_EXTS = Object.freeze(
  new Set([...SUPPORTED_AUDIO_EXTS, ...SUPPORTED_MIDI_EXTS])
);

const VALID_SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const SCALE_MIDI_OFFSETS = [0, 2, 4, 5, 7, 9, 11];

/** Deterministic 32-bit FNV-1a hash for stable non-ASCII slug fallback & seed derivation. */
export function fnv1aHash(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Convert any filename or title into a safe ASCII slug matching `VALID_SLUG_RE`. */
export function slugifyTitle(rawInput, fallbackPrefix = 'track') {
  const base = String(rawInput || '').trim();
  const hasNonAscii = /[^\x00-\x7f]/.test(base);
  const nonSpaceLen = base.replace(/\s+/g, '').length;
  const ascii = base
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const hashHex = fnv1aHash(base || String(Date.now())).toString(16).padStart(8, '0');
  if (ascii && VALID_SLUG_RE.test(ascii) && !ascii.includes('..')) {
    // Prevent non-ASCII tracks with short ASCII tags like "水调歌头 (Live)" from colliding on "live"
    if (hasNonAscii && (ascii.length < 8 || ascii.length < nonSpaceLen * 0.5)) {
      return `${ascii}-${hashHex.slice(0, 6)}`;
    }
    return ascii;
  }
  return `${fallbackPrefix}-${hashHex}`;
}

/** Parse `[ti:...]` and `[ar:...]` metadata tags from an LRC string. */
export function parseLrcMetadata(lrcText = '') {
  let title = '';
  let artist = '';
  for (const rawLine of String(lrcText || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    const ti = /^\[ti:\s*(.+?)\s*\]$/i.exec(line);
    if (ti && !title) title = ti[1].trim();
    const ar = /^\[ar:\s*(.+?)\s*\]$/i.exec(line);
    if (ar && !artist) artist = ar[1].trim();
  }
  return { title, artist };
}

/** Infer clean display title & artist from explicit overrides, LRC tags, or filename (`Artist - Title`). */
export function inferMetaFromFileAndLrc({
  inputPath,
  lrcText = '',
  titleOverride = '',
  artistOverride = '',
}) {
  const lrcMeta = parseLrcMetadata(lrcText);
  const rawStem = path.basename(inputPath, path.extname(inputPath)).trim();
  let fileArtist = '';
  let fileTitle = rawStem;

  const cleanName = (s) => s.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const sepMatch = rawStem.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (sepMatch) {
    fileArtist = cleanName(sepMatch[1]);
    fileTitle = cleanName(sepMatch[2]);
  } else {
    fileTitle = cleanName(rawStem);
  }

  const title = String(titleOverride || lrcMeta.title || fileTitle || 'Untitled Track').trim();
  const artist = String(artistOverride || lrcMeta.artist || fileArtist || 'Local Artist').trim();
  return { title, artist };
}

/** Decode any FFmpeg-supported audio file to mono Float32 PCM (`AudioBuffer`-compatible object). */
export function decodeAudioToMonoFloat32(audioPath, { ffmpegBin, sampleRate = 22050 } = {}) {
  if (!ffmpegBin || !fs.existsSync(ffmpegBin)) {
    throw new Error('FFmpeg binary not found. Install ffmpeg or set FFMPEG_BIN.');
  }
  if (!fs.existsSync(audioPath)) {
    throw new Error(`Audio file not found: ${audioPath}`);
  }

  const rawBuf = execFileSync(
    ffmpegBin,
    [
      '-v', 'error',
      '-i', audioPath,
      '-vn',
      '-ac', '1',
      '-ar', String(sampleRate),
      '-f', 'f32le',
      'pipe:1',
    ],
    {
      maxBuffer: 512 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  const alignedBytes = rawBuf.byteLength - (rawBuf.byteLength % 4);
  if (alignedBytes < 4) {
    throw new Error(`Decoded audio is empty or unreadable: ${audioPath}`);
  }

  let samples;
  if (rawBuf.byteOffset % 4 === 0) {
    samples = new Float32Array(rawBuf.buffer, rawBuf.byteOffset, alignedBytes / 4);
  } else {
    const copy = Buffer.allocUnsafe(alignedBytes);
    rawBuf.copy(copy, 0, 0, alignedBytes);
    samples = new Float32Array(copy.buffer, copy.byteOffset, alignedBytes / 4);
  }

  const duration = samples.length / sampleRate;
  return {
    sampleRate,
    length: samples.length,
    duration,
    numberOfChannels: 1,
    getChannelData(ch = 0) {
      if (ch !== 0) throw new RangeError(`Channel ${ch} out of bounds (mono buffer)`);
      return samples;
    },
  };
}

/**
 * Pure-Node warm electric-piano WAV synthesizer for standalone `.mid` imports (zero Python!).
 * Writes a standard 16-bit mono RIFF/WAVE file that plays cleanly in browsers & FFmpeg.
 */
export const MAX_MIDI_SYNTH_DURATION_SEC = 1800;

export function synthesizeWavFromMidi(midiParsed, outWavPath, { sampleRate = 22050 } = {}) {
  const hits = midiParsed?.melodyHits || [];
  const rawDuration = Number(midiParsed?.duration);
  if (Number.isFinite(rawDuration) && rawDuration > MAX_MIDI_SYNTH_DURATION_SEC) {
    throw new Error(
      `MIDI duration (${rawDuration.toFixed(1)}s) exceeds safe synthesis limit (${MAX_MIDI_SYNTH_DURATION_SEC}s).`
    );
  }
  const duration = Math.max(4, Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 10);
  const totalSamples = Math.ceil(duration * sampleRate);
  const mix = new Float32Array(totalSamples);

  for (const h of hits) {
    const startIdx = Math.max(0, Math.floor(h.time * sampleRate));
    const noteDur = Math.max(0.18, Math.min(2.2, (h.duration || 0.35) + 0.32));
    const len = Math.min(totalSamples - startIdx, Math.floor(noteDur * sampleRate));
    if (len <= 0) continue;

    const freq = 440 * Math.pow(2, ((h.midi ?? 64) - 69) / 12);
    const amp = 0.24 * Math.max(0.35, Math.min(1, h.strength ?? 0.72));
    const attackSamples = Math.max(1, Math.floor(0.008 * sampleRate));
    const decayRate = 4.6 / Math.max(0.35, noteDur);

    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = (i < attackSamples ? i / attackSamples : 1.0) * Math.exp(-t * decayRate);
      const w = 2 * Math.PI * freq * t;
      const sample =
        Math.sin(w) * 0.68 +
        Math.sin(w * 2) * 0.22 * Math.exp(-t * 6.5) +
        Math.sin(w * 3) * 0.10 * Math.exp(-t * 11.0);
      mix[startIdx + i] += sample * env * amp;
    }
  }

  let peak = 1e-4;
  for (let i = 0; i < totalSamples; i++) {
    const a = Math.abs(mix[i]);
    if (a > peak) peak = a;
  }
  const normGain = peak > 0.88 ? 0.88 / peak : 1.0;

  const dataBytes = totalSamples * 2;
  const wav = Buffer.alloc(44 + dataBytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataBytes, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16); // PCM chunk size
  wav.writeUInt16LE(1, 20);  // PCM format
  wav.writeUInt16LE(1, 22);  // Mono
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < totalSamples; i++) {
    const s = Math.max(-1, Math.min(1, Math.tanh(mix[i] * normGain * 1.15)));
    wav.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }

  fs.mkdirSync(path.dirname(outWavPath), { recursive: true });
  fs.writeFileSync(outWavPath, wav);
  return { outWavPath, duration, sampleRate };
}

function pitchNormToMidi(pitchNorm) {
  const clamped = Math.max(0, Math.min(1, Number(pitchNorm) || 0.5));
  const step = Math.round(clamped * 14); // 2 octaves of diatonic steps (C4..C6)
  const octave = Math.floor(step / 7);
  const degree = SCALE_MIDI_OFFSETS[step % 7];
  return 55 + octave * 12 + degree;
}

/**
 * Build a complete v3 `chart.json` object from local audio and/or MIDI with zero Python!
 */
export function buildChartFromLocalMedia({
  audioPath = null,
  midiPath = null,
  lrcText = '',
  ffmpegBin = null,
  sensitivity = 0.45,
  minGap = 0.32,
} = {}) {
  let midiParsed = null;
  if (midiPath && fs.existsSync(midiPath)) {
    const buf = fs.readFileSync(midiPath);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    midiParsed = parseMidiArrayBuffer(ab);
  }

  let audioBuf = null;
  let audioGroove = null;
  let audioPulse = null;
  if (audioPath && fs.existsSync(audioPath)) {
    audioBuf = decodeAudioToMonoFloat32(audioPath, { ffmpegBin });
    audioGroove = analyzeAudioBuffer(audioBuf, { mode: 'groove', sensitivity, minGap });
    audioPulse = analyzeAudioBuffer(audioBuf, { mode: 'pulse', sensitivity: 0.52, minGap: 0.28 });
  }

  if (!midiParsed && !audioGroove) {
    throw new Error('Provide at least one readable audio or MIDI file.');
  }

  const duration = Number(
    (audioBuf?.duration ?? midiParsed?.duration ?? 30).toFixed(3)
  );
  const bpm = Number(
    (midiParsed?.bpm ?? audioGroove?.bpmEstimate ?? 100).toFixed(1)
  );

  let vocalMelody = [];
  if (midiParsed && midiParsed.melodyHits.length >= 6) {
    const midiMinGap = Math.max(0.24, minGap * 0.9);
    for (const n of midiParsed.melodyHits) {
      if (n.time < 0.25 || n.time > duration - 0.35) continue;
      if (vocalMelody.length > 0 && n.time - vocalMelody[vocalMelody.length - 1].time < midiMinGap) {
        if (n.isStrong && !vocalMelody[vocalMelody.length - 1].isStrong) {
          vocalMelody[vocalMelody.length - 1] = {
            time: Number(n.time.toFixed(4)),
            midi: n.midi,
            strength: Number(n.strength.toFixed(3)),
            isStrong: true,
            duration: Number(Math.max(0.16, Math.min(0.8, n.duration || 0.32)).toFixed(3)),
            source: 'midi',
            pitchNorm: Number(n.pitchNorm.toFixed(4)),
          };
        }
        continue;
      }
      vocalMelody.push({
        time: Number(n.time.toFixed(4)),
        midi: n.midi,
        strength: Number(n.strength.toFixed(3)),
        isStrong: Boolean(n.isStrong),
        duration: Number(Math.max(0.16, Math.min(0.8, n.duration || 0.32)).toFixed(3)),
        source: 'midi',
        pitchNorm: Number(n.pitchNorm.toFixed(4)),
      });
    }
  } else if (audioGroove) {
    for (const h of audioGroove.hits) {
      if (h.time < 0.25 || h.time > duration - 0.35) continue;
      const pNorm = Math.max(0, Math.min(1, Number(h.pitchNorm ?? 0.5)));
      vocalMelody.push({
        time: Number(h.time.toFixed(4)),
        midi: pitchNormToMidi(pNorm),
        strength: Number(Math.max(0.35, Math.min(1, h.strength ?? 0.65)).toFixed(3)),
        isStrong: Boolean(h.isStrong),
        duration: 0.32,
        source: 'lead',
        pitchNorm: Number(pNorm.toFixed(4)),
      });
    }
  }

  // Fallback sparse pulse if silence / ultra-short track yielded < 4 notes (strictly inside duration!)
  if (vocalMelody.length < 4) {
    const startT = Math.min(0.8, duration * 0.15);
    const endT = Math.max(startT + 0.05, duration - Math.min(0.4, duration * 0.1));
    const step = Math.max(0.18, Math.min(Math.max(0.45, 60 / Math.max(60, bpm)), (endT - startT) / 4));
    vocalMelody = [];
    let idx = 0;
    for (let t = startT; t <= endT + 1e-6; t += step, idx++) {
      const pNorm = (idx % 5) / 4;
      vocalMelody.push({
        time: Number(Math.min(endT, t).toFixed(4)),
        midi: pitchNormToMidi(pNorm),
        strength: idx % 4 === 0 ? 0.85 : 0.65,
        isStrong: idx % 4 === 0,
        duration: Number(Math.min(0.32, Math.max(0.08, step * 0.8)).toFixed(3)),
        source: 'lead',
        pitchNorm: Number(pNorm.toFixed(4)),
      });
    }
  }

  const drumsPure = (audioPulse?.hits || [])
    .filter((h) => h.time >= 0.25 && h.time <= duration - 0.35)
    .map((h) => ({
      time: Number(h.time.toFixed(4)),
      strength: Number(Math.max(0.45, Math.min(1, h.strength ?? 0.72)).toFixed(3)),
      pitchNorm: h.subdivision === 'downbeat' ? 0.15 : 0.52,
      midi: h.subdivision === 'downbeat' ? 36 : 38,
      isStrong: h.subdivision === 'downbeat' || Boolean(h.isStrong),
      source: h.subdivision === 'downbeat' ? 'kick' : 'snare',
    }));

  const hybrid = [...vocalMelody, ...drumsPure].sort((a, b) => a.time - b.time);

  const chart = {
    version: 3,
    engine: midiParsed ? 'marble-node-midi-v1' : 'marble-node-dsp-v1',
    duration,
    bpm,
    tracks: {
      vocal_melody: vocalMelody,
      hybrid,
      drums_pure: drumsPure,
    },
  };

  const parsedLyrics = lrcText ? parseLrc(lrcText, duration) : [];
  const rawHighlight = findGoldenHighlightClip({
    chart,
    lyrics: parsedLyrics,
    duration,
    targetDuration: Math.min(45.0, Math.max(0.5, duration - Math.min(1.5, duration * 0.1))),
  });
  const clampedHighlightDur = Number(
    Math.min(duration, Math.max(0.25, rawHighlight?.duration ?? Math.min(45, duration))).toFixed(2)
  );
  const clampedHighlightStart = Number(
    Math.max(0, Math.min(rawHighlight?.start ?? 0, Math.max(0, duration - clampedHighlightDur))).toFixed(2)
  );
  const highlight = rawHighlight
    ? { ...rawHighlight, start: clampedHighlightStart, duration: clampedHighlightDur }
    : { start: clampedHighlightStart, duration: clampedHighlightDur };

  return { chart, parsedLyrics, highlight, midiParsed };
}

function mapStyleToDefaultTheme(styleId) {
  switch (styleId) {
    case 'song-ink-porcelain':
    case 'celadon-sky-coaster':
    case 'rain-lotus-mirror':
      return { themeId: 'ink-porcelain', coverTheme: 'ink-porcelain' };
    case 'obsidian-horology':
    case 'orbital-astrolabe':
      return { themeId: 'moonlit-nocturne', coverTheme: 'moonlit-nocturne' };
    case 'cyber-pulse-highway':
      return { themeId: 'moonlit-nocturne', coverTheme: 'midnight-crystal' };
    case 'paper-diorama':
    default:
      return { themeId: 'botanical-summer', coverTheme: 'botanical-summer' };
  }
}

function resolvePathFollowingDanglingSymlinks(targetPath, maxHops = 20) {
  let current = path.resolve(targetPath);
  for (let hop = 0; hop < maxHops; hop++) {
    let probe = current;
    const tail = [];
    let resolvedViaLink = false;

    while (true) {
      let lstat = null;
      try {
        lstat = fs.lstatSync(probe);
      } catch (err) {
        if (err && err.code === 'ENOENT') {
          const parent = path.dirname(probe);
          if (parent === probe) break;
          tail.unshift(path.basename(probe));
          probe = parent;
          continue;
        }
        throw err;
      }

      if (lstat.isSymbolicLink()) {
        const linkTarget = fs.readlinkSync(probe);
        const nextBase = path.resolve(path.dirname(probe), linkTarget);
        current = tail.length ? path.join(nextBase, ...tail) : nextBase;
        resolvedViaLink = true;
        break;
      }

      const realBase = fs.realpathSync(probe);
      return tail.length ? path.join(realBase, ...tail) : realBase;
    }

    if (!resolvedViaLink) return current;
  }
  return current;
}

/** Check whether `candidatePath` is inside or equal to `containerDir` (including dangling symlinks & `..`-prefixed names). */
export function isPathInsideOrEqual(containerDir, candidatePath) {
  const realContainer = resolvePathFollowingDanglingSymlinks(containerDir);
  const resolvedCandidate = resolvePathFollowingDanglingSymlinks(candidatePath);
  const normA = process.platform === 'win32' ? realContainer.toLowerCase() : realContainer;
  const normB = process.platform === 'win32' ? resolvedCandidate.toLowerCase() : resolvedCandidate;
  const rel = path.relative(normA, normB);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

/**
 * Initialize a clean Private Creator Vault directory OUTSIDE the public OSS repository.
 * Optionally links `MARBLE_VAULT_DIR=<absPath>` into `<rootDir>/.env.local` (preserving other keys).
 */
export function initVaultDirectory(vaultPath, { rootDir, linkEnv = false } = {}) {
  if (!vaultPath || !String(vaultPath).trim() || /[\r\n\0]/.test(String(vaultPath))) {
    throw new Error('Invalid vault directory path.');
  }
  const resolvedVault = path.resolve(vaultPath);
  if (rootDir && isPathInsideOrEqual(rootDir, resolvedVault)) {
    throw new Error(
      `Refusing to create Private Vault inside the public OSS repository (${rootDir}). ` +
      'Choose a sibling or external directory, e.g.: npm run studio -- init ../marble-private-vault'
    );
  }

  const songsDir = path.join(resolvedVault, 'songs');
  const outputDir = path.join(resolvedVault, 'output');
  fs.mkdirSync(songsDir, { recursive: true });
  fs.mkdirSync(outputDir, { recursive: true });

  const idxPath = path.join(songsDir, 'index.json');
  if (!fs.existsSync(idxPath)) {
    fs.writeFileSync(
      idxPath,
      JSON.stringify({ defaultSong: '', songs: [] }, null, 2) + '\n',
      'utf8'
    );
  }

  const readmePath = path.join(resolvedVault, 'README.md');
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(
      readmePath,
      [
        '# Marble Music Studio — Private Creator Vault',
        '',
        'Local-only personal music workspace kept strictly outside the public open-source repository.',
        '',
        '- `songs/<slug>/`: Imported audio, optional `.lrc` lyrics, `.mid`, `chart.json`, `song.json`, and optional `theme.json`.',
        '- `output/`: Rendered 60fps MP4 videos and multi-platform covers.',
        '',
        'Quick commands:',
        '```bash',
        'npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc',
        'npm run studio -- preview my-song',
        'npm run studio -- render my-song --style auto --auto-clip',
        '```',
        '',
      ].join('\n'),
      'utf8'
    );
  }

  let envUpdated = false;
  if (linkEnv && rootDir) {
    const envPath = path.join(rootDir, '.env.local');
    const needsQuotes = /[\s#'"]/.test(resolvedVault);
    const escapedVal = needsQuotes ? `"${resolvedVault.replace(/"/g, '\\"')}"` : resolvedVault;
    const entryLine = `MARBLE_VAULT_DIR=${escapedVal}`;
    if (fs.existsSync(envPath)) {
      const existing = fs.readFileSync(envPath, 'utf8');
      const lines = existing.split(/\r?\n/);
      let replaced = false;
      const nextLines = lines.map((line) => {
        if (/^\s*MARBLE_VAULT_DIR\s*=/.test(line)) {
          replaced = true;
          return entryLine;
        }
        return line;
      });
      if (!replaced) {
        if (nextLines.length > 0 && nextLines[nextLines.length - 1] !== '') nextLines.push('');
        nextLines.push(entryLine);
      }
      fs.writeFileSync(envPath, nextLines.join('\n').replace(/\n*$/, '\n'), 'utf8');
    } else {
      fs.writeFileSync(envPath, `${entryLine}\n`, 'utf8');
    }
    envUpdated = true;
  }

  return { vaultDir: resolvedVault, songsDir, outputDir, envUpdated };
}

/**
 * Package a local audio/MIDI file (+ optional LRC/MIDI) into `<targetVaultDir>/songs/<slug>/`
 * with auto-generated v3 `chart.json`, `song.json`, and updated `songs/index.json`.
 */
export function stageSongPackage({
  inputPath,
  lrcPath = null,
  midiPath = null,
  targetVaultDir,
  slug: explicitSlug = '',
  title: titleOverride = '',
  artist: artistOverride = '',
  themeId: themeOverride = '',
  ffmpegBin = null,
  force = false,
  updateIndex = true,
} = {}) {
  const absInput = path.resolve(inputPath);
  if (!fs.existsSync(absInput) || !fs.statSync(absInput).isFile()) {
    throw new Error(`Input media file not found: ${absInput}`);
  }
  const inputExt = path.extname(absInput).toLowerCase();
  const isAudioInput = SUPPORTED_AUDIO_EXTS.has(inputExt);
  const isMidiInput = SUPPORTED_MIDI_EXTS.has(inputExt);
  if (!isAudioInput && !isMidiInput) {
    throw new Error(
      `Unsupported file format "${inputExt || '(none)'}". Supported: ${[...SUPPORTED_MEDIA_EXTS].join(', ')}`
    );
  }

  const absLrc = lrcPath ? path.resolve(lrcPath) : null;
  if (absLrc && (!fs.existsSync(absLrc) || !fs.statSync(absLrc).isFile())) {
    throw new Error(`Lyrics file not found: ${absLrc}`);
  }
  const absMidi = midiPath
    ? path.resolve(midiPath)
    : isMidiInput
      ? absInput
      : null;
  if (absMidi && (!fs.existsSync(absMidi) || !fs.statSync(absMidi).isFile())) {
    throw new Error(`MIDI file not found: ${absMidi}`);
  }

  const lrcText = absLrc ? fs.readFileSync(absLrc, 'utf8') : '';
  const inferred = inferMetaFromFileAndLrc({
    inputPath: absInput,
    lrcText,
    titleOverride,
    artistOverride,
  });

  const slug = explicitSlug
    ? String(explicitSlug).trim()
    : slugifyTitle(inferred.title || path.basename(absInput, inputExt));
  if (!VALID_SLUG_RE.test(slug) || slug.includes('..')) {
    throw new Error(`Invalid song slug "${slug}". Use ASCII letters, digits, hyphens, or underscores.`);
  }

  const songsRoot = path.join(path.resolve(targetVaultDir), 'songs');
  const songDir = path.join(songsRoot, slug);
  if (!isPathInsideOrEqual(songsRoot, songDir)) {
    throw new Error(`Refusing unsafe song target path: ${songDir}`);
  }
  if (fs.existsSync(songDir) && !force) {
    throw new Error(
      `Song "${slug}" already exists at ${songDir}. Pass --force to overwrite or choose another --slug.`
    );
  }

  // Decode & analyze media BEFORE creating songDir so corrupt inputs never leave orphan directories!
  const { chart, parsedLyrics, highlight, midiParsed } = buildChartFromLocalMedia({
    audioPath: isAudioInput ? absInput : null,
    midiPath: absMidi,
    lrcText,
    ffmpegBin,
  });

  const createdSongDir = !fs.existsSync(songDir);
  fs.mkdirSync(songDir, { recursive: true });

  const copyIfDifferent = (src, dest) => {
    const realSrc = fs.realpathSync(src);
    const destExists = fs.existsSync(dest);
    if (destExists && fs.realpathSync(dest) === realSrc) return;
    fs.copyFileSync(src, dest);
  };

  let songMeta;
  let recommendation;
  try {
    // Copy or synthesize audio
    let audioFileName;
    if (isAudioInput) {
      audioFileName = `audio${inputExt}`;
      copyIfDifferent(absInput, path.join(songDir, audioFileName));
    } else {
      audioFileName = 'audio.wav';
      synthesizeWavFromMidi(midiParsed, path.join(songDir, audioFileName));
    }

    // Copy optional LRC & MIDI
    let lyricsFileName = null;
    if (absLrc) {
      lyricsFileName = 'lyrics.lrc';
      copyIfDifferent(absLrc, path.join(songDir, lyricsFileName));
    }
    let midiFileName = null;
    if (absMidi) {
      midiFileName = 'melody.mid';
      copyIfDifferent(absMidi, path.join(songDir, midiFileName));
    }

    // Recommend default style & map to matching theme/cover family
    recommendation = recommendStylesForSong({
      title: inferred.title,
      artist: inferred.artist,
      chart,
      lyrics: parsedLyrics,
      duration: chart.duration,
    });
    const mappedTheme = mapStyleToDefaultTheme(recommendation.best?.styleId);
    const chosenTheme = themeOverride || mappedTheme.themeId;
    const chosenCoverTheme = themeOverride ? chosenTheme : mappedTheme.coverTheme;
    const isWide = hasCjkOrKanaOrHangul(inferred.title);
    const leadChar = Array.from(inferred.title)[0] || '';
    const sealChar = isWide
      ? leadChar
      : /[a-z]/i.test(leadChar)
        ? leadChar.toUpperCase()
        : '♪';

    songMeta = {
      slug,
      title: inferred.title,
      artist: inferred.artist,
      themeId: chosenTheme,
      coverTheme: chosenCoverTheme,
      sealChar,
      gravity: 2650,
      seed: (fnv1aHash(slug) % 900000) + 100000,
      sensitivity: 0.72,
      minGap: 0.30,
      audioFile: audioFileName,
      lyricsFile: lyricsFileName || null,
      chartFile: 'chart.json',
      midiFile: midiFileName || null,
      highlight: {
        start: Number((highlight?.start ?? 0).toFixed(2)),
        duration: Number((highlight?.duration ?? Math.min(45, chart.duration)).toFixed(2)),
      },
    };

    fs.writeFileSync(path.join(songDir, 'chart.json'), JSON.stringify(chart), 'utf8');
    fs.writeFileSync(path.join(songDir, 'song.json'), JSON.stringify(songMeta, null, 2) + '\n', 'utf8');

    if (updateIndex) {
      const idxPath = path.join(songsRoot, 'index.json');
      let idx = { defaultSong: slug, songs: [] };
      if (fs.existsSync(idxPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
          if (parsed && Array.isArray(parsed.songs)) idx = parsed;
        } catch {
          idx = { defaultSong: slug, songs: [] };
        }
      }
      const entry = {
        slug,
        title: songMeta.title,
        artist: songMeta.artist,
        themeId: songMeta.themeId,
      };
      const pos = idx.songs.findIndex((s) => s?.slug === slug);
      if (pos >= 0) idx.songs[pos] = { ...idx.songs[pos], ...entry };
      else idx.songs.push(entry);
      if (!idx.defaultSong) idx.defaultSong = slug;
      fs.writeFileSync(idxPath, JSON.stringify(idx, null, 2) + '\n', 'utf8');
    }
  } catch (err) {
    if (createdSongDir) {
      try {
        fs.rmSync(songDir, { recursive: true, force: true });
      } catch {
        // ignore rollback cleanup errors
      }
    }
    throw err;
  }

  return {
    slug,
    songDir,
    meta: songMeta,
    chart,
    recommendation,
    highlight,
  };
}
