/**
 * V10.0 Universal Acoustic & Structural Climax Detector + Automatic Golden Highlight Clip Finder
 * (`engine/planner/highlightDetector.js`).
 *
 * Pure isomorphic ESM (runs identically in Node CLI, physics solvers, and Browser Web Studio):
 *  - ZERO hardcoded song titles or lyric regexes! Works across Chinese, English, Japanese, and
 *    pure instrumental tracks alike.
 *  - Combines:
 *      1. Language-agnostic Lyric Chorus Repetition Analysis (bigram Dice similarity + verse->chorus boundary detection)
 *      2. Sliding-Window Acoustic Energy, Pitch Register Lift, Strong-Beat Density & Pre-Drop Breath Contrast
 *  - Exposes:
 *      - `detectAcousticClimaxEvents({ hits, lyrics, duration, minGapSec, maxEvents })`
 *      - `findGoldenHighlightClip({ hits, lyrics, duration, targetDuration })`
 */

import { LYRIC_CREDIT_RE } from '../audio/lyricTokenizer.js';

const CREDIT_LINE_RE = LYRIC_CREDIT_RE;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Normalize raw `hits` array OR `chart.json` (`chart.tracks.{vocal_melody,drums_pure,...}`) into sorted hits. */
export function normalizeHitsInput(hits, chart) {
  if (Array.isArray(hits) && hits.length > 0) return hits;
  if (!chart || !chart.tracks) return [];
  const vocal = Array.isArray(chart.tracks.vocal_melody) ? chart.tracks.vocal_melody : [];
  const lead = Array.isArray(chart.tracks.instrumental_lead) ? chart.tracks.instrumental_lead : [];
  const drums = Array.isArray(chart.tracks.drums_pure) ? chart.tracks.drums_pure : [];
  const merged = [];
  const minMidi = 48;
  const maxMidi = 84;
  for (const h of vocal) {
    merged.push({
      time: Number(h.time) || 0,
      strength: Number(h.strength ?? 0.78),
      pitchNorm: clamp(((Number(h.midi) || 64) - minMidi) / (maxMidi - minMidi), 0, 1),
      isStrong: Boolean(h.isStrong),
      source: 'vocal',
      char: h.char ?? h.word ?? h.token ?? '',
    });
  }
  for (const h of lead) {
    merged.push({
      time: Number(h.time) || 0,
      strength: Number(h.strength ?? 0.68),
      pitchNorm: clamp(((Number(h.midi) || 64) - minMidi) / (maxMidi - minMidi), 0, 1),
      isStrong: Boolean(h.isStrong),
      source: 'lead',
      char: '',
    });
  }
  if (merged.length < 10) {
    for (const d of drums) {
      merged.push({
        time: Number(d.time) || 0,
        strength: Number(d.strength ?? 0.85),
        pitchNorm: 0.45,
        isStrong: true,
        source: 'drum',
        char: '',
      });
    }
  }
  merged.sort((a, b) => a.time - b.time);
  return merged;
}

function normalizeLyricLine(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .trim();
}

function bigramDice(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const mapA = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const g = a.slice(i, i + 2);
    mapA.set(g, (mapA.get(g) || 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const g = b.slice(i, i + 2);
    const cnt = mapA.get(g) || 0;
    if (cnt > 0) {
      overlap++;
      mapA.set(g, cnt - 1);
    }
  }
  return (2 * overlap) / (a.length - 1 + b.length - 1);
}

function filterPlayableLyrics(lyrics = [], duration = 120) {
  const out = [];
  for (const ly of lyrics || []) {
    const txt = String(ly?.text || '').trim();
    if (!txt) continue;
    if (CREDIT_LINE_RE.test(txt)) continue;
    // Skip title/artist header lines at t < 2.0s containing "-"
    if ((ly.time ?? 0) < 2.0 && /[-—–]/.test(txt)) continue;
    if ((ly.time ?? 0) > duration - 1.0) continue;
    out.push({
      time: Number(ly.time) || 0,
      endTime: Number(ly.endTime) || 0,
      text: txt,
      norm: normalizeLyricLine(txt),
    });
  }
  out.sort((a, b) => a.time - b.time);
  for (let i = 0; i < out.length; i++) {
    if (!out[i].endTime || out[i].endTime <= out[i].time) {
      const nextT = i + 1 < out.length ? out[i + 1].time : Math.min(duration, out[i].time + 4.5);
      out[i].endTime = Math.min(nextT, out[i].time + 6.5);
    }
  }
  return out;
}

/** Compute acoustic energy & melodic lift features inside `[t0, t1]` from `hits`. */
function measureAcousticWindow(hits, t0, t1) {
  const span = Math.max(0.5, t1 - t0);
  let count = 0;
  let strongCount = 0;
  let vocalCount = 0;
  let pitchSum = 0;
  let strengthSum = 0;

  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (h.time < t0) continue;
    if (h.time > t1) break;
    count++;
    if (h.isStrong) strongCount++;
    if (h.source === 'vocal' || h.char || h.word || h.token) vocalCount++;
    pitchSum += h.pitchNorm ?? 0.5;
    strengthSum += h.strength ?? 0.65;
  }

  const density = count / span;
  const strongRatio = count > 0 ? strongCount / count : 0;
  const avgPitch = count > 0 ? pitchSum / count : 0.45;
  const avgStrength = count > 0 ? strengthSum / count : 0.5;
  const vocalRatio = count > 0 ? vocalCount / count : 0;

  // Normalized 0..1 acoustic excitement index
  const energy = clamp(
    clamp(density / 3.4, 0, 1) * 0.34 +
      strongRatio * 0.24 +
      avgPitch * 0.22 +
      avgStrength * 0.14 +
      vocalRatio * 0.06,
    0,
    1
  );

  return { count, density, strongRatio, avgPitch, avgStrength, vocalRatio, energy };
}

/** Measure local musical breath gap immediately preceding timestamp `t`. */
function measurePreGap(hits, t) {
  let prevT = 0;
  for (let i = 0; i < hits.length; i++) {
    if (hits[i].time >= t - 0.12) break;
    prevT = hits[i].time;
  }
  return Math.max(0, t - prevT);
}

/**
 * Detect structural chorus / climax drop timestamps across ANY song (lyrics OR pure instrumental).
 *
 * Returns sorted array of `{ time, score, reason, lyricText, isRepeatedChorus }`.
 */
export function detectAcousticClimaxEvents({
  hits = [],
  chart = null,
  lyrics = [],
  duration = 120,
  minGapSec = 18.0,
  maxEvents = 8,
} = {}) {
  const normHits = normalizeHitsInput(hits, chart);
  const safeDuration = Math.max(
    10,
    Number(duration) || Number(chart?.duration) || (normHits.length ? normHits[normHits.length - 1].time + 3 : 60)
  );
  const cleanLyrics = filterPlayableLyrics(lyrics, safeDuration);

  // Baseline song average acoustic energy
  const songBase = measureAcousticWindow(normHits, safeDuration * 0.12, safeDuration * 0.88);
  const candidates = [];

  if (cleanLyrics.length >= 4) {
    // 1. Language-agnostic Chorus Repetition Analysis across all lyric lines
    const repCounts = new Array(cleanLyrics.length).fill(0);
    const repPeers = Array.from({ length: cleanLyrics.length }, () => []);

    for (let i = 0; i < cleanLyrics.length; i++) {
      if (cleanLyrics[i].norm.length < 4) continue;
      for (let j = 0; j < cleanLyrics.length; j++) {
        if (i === j) continue;
        if (Math.abs(cleanLyrics[i].time - cleanLyrics[j].time) < 10.0) continue;
        const sim = bigramDice(cleanLyrics[i].norm, cleanLyrics[j].norm);
        if (sim >= 0.66) {
          repCounts[i]++;
          repPeers[i].push(j);
        }
      }
    }

    const maxRep = Math.max(0, ...repCounts);

    // Identify chorus hook head lines:
    // A line is a Chorus Head if it is repeated AND the previous line is NOT a member of the same chorus block
    // (or has a notable musical breath before it, or has strictly fewer repetitions than this line!).
    for (let i = 0; i < cleanLyrics.length; i++) {
      const ly = cleanLyrics[i];
      if (ly.time < Math.min(12.0, safeDuration * 0.10)) continue;
      if (ly.time > safeDuration - 8.0) continue;

      const rep = repCounts[i];
      const prevRep = i > 0 ? repCounts[i - 1] : 0;
      const prevGap = i > 0 ? ly.time - cleanLyrics[i - 1].endTime : 3.0;
      const hitPreGap = measurePreGap(normHits, ly.time);

      // Check if previous line is also a repeated chorus line paired immediately before each repeat of `ly`
      let prevFollowsSameChorus = false;
      if (i > 0 && rep > 0 && prevRep > 0) {
        let pairedBefore = 0;
        for (const peerIdx of repPeers[i]) {
          if (peerIdx > 0 && bigramDice(cleanLyrics[i - 1].norm, cleanLyrics[peerIdx - 1].norm) >= 0.66) {
            pairedBefore++;
          }
        }
        // If the previous line consistently precedes THIS line in >= 50% of chorus repeats, then THIS line
        // is line #2/#3/#4 of the chorus, NOT the chorus head!
        if (pairedBefore >= Math.max(1, Math.floor(rep * 0.5))) {
          prevFollowsSameChorus = true;
        }
      }

      const afterWin = measureAcousticWindow(normHits, ly.time, Math.min(safeDuration, ly.time + 9.0));
      const beforeWin = measureAcousticWindow(normHits, Math.max(0, ly.time - 8.0), ly.time);
      const energyJump = Math.max(0, afterWin.energy - beforeWin.energy);
      const energyLift = Math.max(0, afterWin.energy - songBase.energy * 0.85);
      const pitchLift = Math.max(0, afterWin.avgPitch - beforeWin.avgPitch);

      const isChorusHookHead = rep >= 1 && !prevFollowsSameChorus;
      const breathBonus =
        (prevGap >= 1.1 || hitPreGap >= 0.65) ? 0.24 : (prevGap >= 0.45 ? 0.10 : 0.0);

      let score = 0;
      if (isChorusHookHead) {
        score += 1.65 + (maxRep > 0 ? (rep / maxRep) * 0.85 : 0);
      } else if (rep >= 1) {
        // Interior repeated chorus line: much lower priority than the chorus opening hook
        score += 0.22;
      }

      score += energyLift * 0.72 + energyJump * 0.68 + pitchLift * 0.35 + breathBonus;

      // Slight preference for classic chorus drop zones (20%..88% of song)
      const posFrac = ly.time / safeDuration;
      if (posFrac >= 0.18 && posFrac <= 0.88) score += 0.15;

      if (score >= 0.78 || isChorusHookHead) {
        candidates.push({
          time: ly.time,
          score,
          lyricText: ly.text,
          isRepeatedChorus: isChorusHookHead,
          reason: isChorusHookHead
            ? `chorus-hook(x${rep + 1}, E=${afterWin.energy.toFixed(2)})`
            : `acoustic-surge(dE=+${energyJump.toFixed(2)})`,
        });
      }
    }
  }

  // 2. Pure Instrumental / Non-Repetitive Song Acoustic Fallback (scans high-contrast phrase onsets!)
  if (candidates.length === 0 && normHits.length >= 6) {
    const stepSec = 2.0;
    for (let t = Math.max(8.0, safeDuration * 0.16); t < safeDuration * 0.86; t += stepSec) {
      let bestHit = null;
      let bestHitDist = 1.2;
      for (const h of normHits) {
        const d = Math.abs(h.time - t);
        if (d < bestHitDist && (h.isStrong || (h.strength ?? 0.5) >= 0.7)) {
          bestHitDist = d;
          bestHit = h;
        }
      }
      if (!bestHit) continue;
      const ht = bestHit.time;
      const afterWin = measureAcousticWindow(normHits, ht, Math.min(safeDuration, ht + 8.5));
      const beforeWin = measureAcousticWindow(normHits, Math.max(0, ht - 8.5), ht);
      const energyJump = Math.max(0, afterWin.energy - beforeWin.energy);
      const pitchLift = Math.max(0, afterWin.avgPitch - beforeWin.avgPitch);
      const preGap = measurePreGap(normHits, ht);
      const score =
        afterWin.energy * 0.75 +
        energyJump * 1.25 +
        pitchLift * 0.45 +
        (preGap >= 0.55 ? 0.25 : 0);
      candidates.push({
        time: ht,
        score,
        lyricText: '',
        isRepeatedChorus: false,
        reason: `instrumental-peak(E=${afterWin.energy.toFixed(2)}, dE=+${energyJump.toFixed(2)})`,
      });
    }
  }

  // 3. Greedy Non-Maximum Suppression enforcing `minGapSec` (keeping strongest chorus hooks first!)
  candidates.sort((a, b) => b.score - a.score);
  const selected = [];
  const hasChorusHooks = candidates.some((c) => c.isRepeatedChorus);

  for (const cand of candidates) {
    // If real repeated chorus hooks exist, suppress weak non-chorus acoustic blips unless dramatically strong
    if (hasChorusHooks && !cand.isRepeatedChorus && selected.length >= 2) continue;
    if (selected.some((s) => Math.abs(s.time - cand.time) < minGapSec)) continue;
    selected.push(cand);
    if (selected.length >= maxEvents) break;
  }

  // Always guarantee at least 1 climax event for short/flat demos
  if (selected.length === 0) {
    const fallbackT = clamp(safeDuration * 0.45, 4.0, Math.max(4.0, safeDuration - 6.0));
    selected.push({
      time: fallbackT,
      score: 0.5,
      lyricText: '',
      isRepeatedChorus: false,
      reason: 'mid-song-fallback',
    });
  }

  selected.sort((a, b) => a.time - b.time);
  return selected;
}

/**
 * Automatically find the highest-converting Golden Highlight Clip window (default 45.0s for Douyin/Reels):
 *  - Opens cleanly on a complete Verse phrase (~7..13s before Chorus drop -> builds anticipation!)
 *  - Drops into Chorus transformation around +8..11s (highest retention hook!)
 *  - Sustains full chorus culmination and ends cleanly after a finished phrase (zero mid-word cutoff!).
 */
export function findGoldenHighlightClip({
  hits = [],
  chart = null,
  lyrics = [],
  duration = 120,
  targetDuration = 45.0,
  idealLeadInSec = 9.0,
  minLeadInSec = 5.5,
  maxLeadInSec = 14.5,
} = {}) {
  const normHits = normalizeHitsInput(hits, chart);
  const safeDuration = Math.max(10, Number(duration) || Number(chart?.duration) || 60);
  const clipDur = Math.min(targetDuration, Math.max(8, safeDuration - 1.0));
  const cleanLyrics = filterPlayableLyrics(lyrics, safeDuration);

  // Use tighter minGap (14s) so we consider every chorus repetition
  const climaxEvents = detectAcousticClimaxEvents({
    hits: normHits,
    lyrics: cleanLyrics,
    duration: safeDuration,
    minGapSec: 14.0,
    maxEvents: 10,
  });

  if (safeDuration <= clipDur + 2.0) {
    return {
      start: 0,
      duration: Number(safeDuration.toFixed(2)),
      climaxTime: climaxEvents[0]?.time ?? safeDuration * 0.4,
      climaxOffsetSec: Number((climaxEvents[0]?.time ?? safeDuration * 0.4).toFixed(2)),
      openingLyric: cleanLyrics[0]?.text || '',
      climaxLyric: climaxEvents[0]?.lyricText || '',
      closingLyric: cleanLyrics[cleanLyrics.length - 1]?.text || '',
      score: 100,
      rationale: '全曲时长小于目标切片时长，自动保留完整版。',
    };
  }

  let best = null;

  for (const ev of climaxEvents) {
    // Collect candidate phrase-aligned start times in `[ev.time - maxLeadInSec .. ev.time - minLeadInSec]`
    const candidateStarts = [];

    for (const ly of cleanLyrics) {
      const lead = ev.time - ly.time;
      if (lead >= minLeadInSec && lead <= maxLeadInSec) {
        candidateStarts.push({
          start: Math.max(0, ly.time - 0.12),
          leadIn: lead,
          openingLyric: ly.text,
          isPhraseAligned: true,
        });
      }
    }

    // Fallback when instrumental or no lyric line lies inside the ideal lead-in range
    if (candidateStarts.length === 0) {
      const rawStart = clamp(ev.time - idealLeadInSec, 0, Math.max(0, safeDuration - clipDur));
      // Snap to nearest hit or phrase boundary
      let snapped = rawStart;
      for (const ly of cleanLyrics) {
        if (Math.abs(ly.time - rawStart) < 2.2) {
          snapped = Math.max(0, ly.time - 0.12);
          break;
        }
      }
      candidateStarts.push({
        start: snapped,
        leadIn: ev.time - snapped,
        openingLyric: cleanLyrics.find((l) => l.time >= snapped - 0.2)?.text || '',
        isPhraseAligned: false,
      });
    }

    for (const cs of candidateStarts) {
      const start = clamp(cs.start, 0, Math.max(0, safeDuration - clipDur));
      const end = Math.min(safeDuration, start + clipDur);
      const actualDur = end - start;
      if (actualDur < Math.min(clipDur * 0.85, 12)) continue;

      const leadIn = ev.time - start;
      const winAcoustic = measureAcousticWindow(normHits, start, end);

      // Count how many climax hooks sit inside this window (double-chorus windows score huge!)
      const hooksInside = climaxEvents.filter((c) => c.time >= start + 4.0 && c.time <= end - 6.0).length;

      // Evaluate closing phrase cleanliness (zero mid-sentence cutoff!)
      let closingLyric = '';
      let endCleanScore = 0;
      if (cleanLyrics.length > 0) {
        const insideLyrics = cleanLyrics.filter((l) => l.time >= start - 0.1 && l.time < end - 0.5);
        const lastLy = insideLyrics[insideLyrics.length - 1];
        if (lastLy) {
          closingLyric = lastLy.text;
          const tailAfterLast = end - lastLy.endTime;
          if (tailAfterLast >= 0.8 && tailAfterLast <= 4.8) {
            endCleanScore = 1.25; // Ideal poetic breath before fade-out!
          } else if (tailAfterLast >= 0.0 && tailAfterLast < 0.8) {
            endCleanScore = 0.65;
          } else if (tailAfterLast > 4.8) {
            endCleanScore = 0.45; // Long instrumental tail
          } else {
            // Cuts right across the middle of a singing line!
            endCleanScore = -0.85;
          }
        }
        // Check if we accidentally sliced into the end of a previous lyric right at `start`
        const straddlingStart = cleanLyrics.find((l) => l.time < start - 0.4 && l.endTime > start + 0.35);
        if (straddlingStart) endCleanScore -= 0.75;
      }

      // Lead-in closeness to ideal ~9.0s Douyin Verse->Chorus build-up
      const leadScore = 1.0 - Math.abs(leadIn - idealLeadInSec) / 10.0;
      // Slight preference for first/second major chorus (high instant song recognition)
      const earlyChorusBonus = ev.time <= safeDuration * 0.62 ? 0.38 : 0.12;

      const totalScore =
        ev.score * 1.45 +
        leadScore * 0.95 +
        endCleanScore * 1.15 +
        Math.min(2, hooksInside) * 0.65 +
        winAcoustic.energy * 0.55 +
        (cs.isPhraseAligned ? 0.45 : 0) +
        earlyChorusBonus;

      if (!best || totalScore > best.rawScore) {
        best = {
          rawScore: totalScore,
          start: Number(start.toFixed(2)),
          duration: Number(actualDur.toFixed(2)),
          climaxTime: Number(ev.time.toFixed(2)),
          climaxOffsetSec: Number((ev.time - start).toFixed(2)),
          openingLyric: cs.openingLyric,
          climaxLyric: ev.lyricText,
          closingLyric,
          hooksInside,
          score: Math.round(clamp(68 + totalScore * 6.5, 65, 99)),
          rationale: cs.openingLyric
            ? `从完整乐句「${cs.openingLyric.slice(0, 14)}」起首，+${(ev.time - start).toFixed(1)}s 切入副歌爆点「${(ev.lyricText || '高潮段').slice(0, 14)}」，覆盖 ${hooksInside} 次高潮且结尾自然留白。`
            : `基于声学能量跃升锁定 +${(ev.time - start).toFixed(1)}s 器乐高潮爆发点，完整覆盖 ${actualDur.toFixed(1)}s 黄金起伏弧线。`,
        };
      }
    }
  }

  return best;
}
