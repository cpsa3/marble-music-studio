/**
 * Universal Multilingual Lyric Tokenizer, Line Breaker & Karaoke Binder (`engine/audio/lyricTokenizer.js`).
 *
 * Replaces CJK-only `/[\u4e00-\u9fff]/` assumptions with full multilingual support:
 *   - Chinese / Hanzi: 1 character per singable token (100% backwards-compatible with SOFA Mandarin)
 *   - Japanese Kana: 1 mora per singable token (keeps small yoon glides & prolonged `ー` attached)
 *   - Korean Hangul: 1 syllable block per singable token
 *   - English & European scripts (Latin / Cyrillic / Greek): 1 word per singable token (preserves contractions)
 *   - Pure Instrumental (0 lyrics): graceful no-op
 */

export const LYRIC_CREDIT_RE =
  /^(作词|作曲|编曲|制作人|演唱|词|曲|混音|监制|发行|和声|吉他|贝斯|录音|母带|出品|企划|文案|统筹|版权|弦乐|OP|SP|Lyrics|Music|Composer|Arranged|Arrangement|Produced|Producer|Mixed|Mastering|Vocals?|Guitar|Bass|Strings|Written\s+by|Performed\s+by)\s*[:：]/i;

const CJK_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const KANA_CHAR_RE = /[\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fd-\u30ff\u31f0-\u31ff]/;
const KANA_GLIDE_RE = /[\u3099\u309aゃゅょぁぃぅぇぉャュョァィゥェォー]/;
const HANGUL_CHAR_RE = /[\uac00-\ud7af]/;
const WIDE_SCRIPT_RE = /[\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fd-\u30ff\u31f0-\u31ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff]/;
const FULLWIDTH_UNIT_RE = /[\u3000-\u30ff\u31f0-\u31ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
const PLAYABLE_CHAR_RE = /[\p{L}\p{N}]/u;
const WORD_TOKEN_RE = /^(?:[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}0-9]\p{M}*)+(?:['’](?:[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}0-9]\p{M}*)+)*/u;

function detectWordScript(raw) {
  if (/\p{Script=Cyrillic}/u.test(raw)) return 'cyrillic';
  if (/\p{Script=Greek}/u.test(raw)) return 'greek';
  if (/\p{Script=Latin}/u.test(raw)) return 'latin';
  return 'alnum';
}

/** Return true if text contains CJK Hanzi, Japanese Kana, or Korean Hangul. */
export function hasCjkOrKanaOrHangul(text) {
  return WIDE_SCRIPT_RE.test(String(text || ''));
}

/** Return true if a hit/obstacle glyph token is a singable character, mora, syllable, or word. */
export function isPlayableGlyphToken(token) {
  const clean = String(token || '').trim();
  if (!clean) return false;
  return PLAYABLE_CHAR_RE.test(clean);
}

/** Normalize a lyric token for cross-case/apostrophe matching (e.g. "Don’t" === "don't"). */
export function normalizeToken(token) {
  return String(token || '')
    .trim()
    .toLowerCase()
    .replace(/’/g, "'");
}

/**
 * Tokenize any lyric line into ordered karaoke/visual tokens whose concatenation
 * reproduces the exact input string (`tokens.map(t => t.text).join('') === text`).
 */
export function tokenizeLyricLine(text) {
  const str = String(text || '');
  const tokens = [];
  let i = 0;

  while (i < str.length) {
    const rest = str.slice(i);
    const wordMatch = rest.match(WORD_TOKEN_RE);
    if (wordMatch) {
      const raw = wordMatch[0];
      tokens.push({
        text: raw,
        singable: true,
        script: detectWordScript(raw),
        normalized: normalizeToken(raw),
      });
      i += raw.length;
      continue;
    }

    const cp = str.codePointAt(i);
    const ch = String.fromCodePoint(cp);
    i += ch.length;

    if (CJK_CHAR_RE.test(ch)) {
      let hanzi = ch;
      while (i < str.length && str[i] === 'ー') {
        hanzi += 'ー';
        i += 1;
      }
      tokens.push({ text: hanzi, singable: true, script: 'cjk', normalized: hanzi });
      continue;
    }
    if (HANGUL_CHAR_RE.test(ch)) {
      tokens.push({ text: ch, singable: true, script: 'hangul', normalized: ch });
      continue;
    }
    if (KANA_CHAR_RE.test(ch)) {
      let mora = ch;
      while (i < str.length) {
        const nextCp = str.codePointAt(i);
        const nextCh = String.fromCodePoint(nextCp);
        if (KANA_GLIDE_RE.test(nextCh)) {
          mora += nextCh;
          i += nextCh.length;
        } else {
          break;
        }
      }
      tokens.push({ text: mora, singable: true, script: 'kana', normalized: mora });
      continue;
    }

    tokens.push({
      text: ch,
      singable: false,
      script: 'sep',
      normalized: '',
    });
  }

  return tokens;
}

/** Count singable tokens (Hanzi, Kana morae, Hangul syllables, or Latin/Cyrillic/Greek words). */
export function countSingableTokens(text) {
  let n = 0;
  for (const tok of tokenizeLyricLine(text)) {
    if (tok.singable) n++;
  }
  return n;
}

/**
 * Estimate visual width in full-width CJK em-units (1.0 per CJK/Kana/Hangul, 0.56 per Latin char, 0.34 per space).
 * Produces exact character counts for pure Chinese lines while keeping English/mixed lines well-proportioned.
 */
export function measureVisualCharUnits(text) {
  let units = 0;
  for (const ch of Array.from(String(text || ''))) {
    if (ch === ' ' || ch === '\t') units += 0.34;
    else if (FULLWIDTH_UNIT_RE.test(ch)) units += 1.0;
    else units += 0.56;
  }
  return units;
}

/** Split a lyric line into 1 or 2 balanced poetic display rows across CJK, Kana, Hangul, and Latin scripts. */
export function splitPoeticLines(text, customLineBreaks = null) {
  const clean = String(text || '').trim();
  if (!clean) return [''];

  if (Array.isArray(customLineBreaks)) {
    for (const pair of customLineBreaks) {
      if (Array.isArray(pair) && pair.length === 2 && clean === pair[0] + pair[1]) {
        return [pair[0], pair[1]];
      }
    }
  }

  const hasWide = hasCjkOrKanaOrHangul(clean);
  const visUnits = measureVisualCharUnits(clean);
  if (visUnits <= (hasWide ? 9.05 : 11.2)) {
    return [clean];
  }

  // Classic Chinese/CJK 2-clause space break (e.g. "明月几时有 把酒问青天")
  if (hasWide && /\s+/.test(clean)) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 2) return parts;
  }

  // Balanced natural punctuation break near center (rejects lopsided breaks like "Hey, <10 words>")
  const puncRe = /[，、；,;—]/g;
  let bestPuncSplit = null;
  let bestPuncDiff = Infinity;
  let pm;
  while ((pm = puncRe.exec(clean)) !== null) {
    const left = clean.slice(0, pm.index).trim();
    const right = clean.slice(pm.index + 1).trim();
    if (left.length < 3 || right.length < 3) continue;
    const u1 = measureVisualCharUnits(left);
    const u2 = measureVisualCharUnits(right);
    const total = u1 + u2;
    if (total <= 0) continue;
    const ratio = Math.min(u1, u2) / total;
    if (ratio >= 0.25 && Math.max(u1, u2) <= 14.0) {
      const diff = Math.abs(u1 - u2);
      if (diff < bestPuncDiff) {
        bestPuncDiff = diff;
        bestPuncSplit = [left, right];
      }
    }
  }
  if (bestPuncSplit) return bestPuncSplit;

  // Balanced word-boundary split for space-separated Latin / Korean / mixed lyrics
  if (/\s/.test(clean)) {
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      let bestIdx = Math.ceil(words.length / 2);
      let bestDiff = Infinity;
      for (let i = 1; i < words.length; i++) {
        const a = measureVisualCharUnits(words.slice(0, i).join(' '));
        const b = measureVisualCharUnits(words.slice(i).join(' '));
        const diff = Math.abs(a - b);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      return [words.slice(0, bestIdx).join(' '), words.slice(bestIdx).join(' ')];
    }
  }

  // Code-point safe balanced midpoint split for unspaced CJK / Japanese strings
  const chars = Array.from(clean);
  const mid = Math.ceil(chars.length * 0.46);
  return [chars.slice(0, mid).join(''), chars.slice(mid).join('')];
}

/** Check whether a hit's label (`char`/`word`/`token`) matches a singable lyric token. */
export function matchSingableToken(hitLabel, lyricToken) {
  if (!hitLabel || !lyricToken?.singable) return false;
  const raw = String(hitLabel).trim();
  if (!raw) return false;
  if (raw === lyricToken.text) return true;
  return normalizeToken(raw) === lyricToken.normalized;
}

/**
 * Bind per-token karaoke timestamps to each display row in `linesArr`.
 *
 * Supports two clean modes:
 *  1. Labeled vocal hits (`hasLabeledVocalHits === true`: SOFA Mandarin char hits, WhisperX word hits,
 *     built-in demos) -> exact sequential token matching (100% identical to V5/V6 Mandarin precision).
 *  2. Unlabeled beat/onset hits (`hasLabeledVocalHits === false`: English/Japanese/Korean LRC paired with
 *     raw WebAudio/MIDI hits) -> beat-anchored / paced per-token distribution so every language gets live karaoke!
 */
export function bindLineTimings({
  linesArr,
  lineTime,
  nextLineTime,
  vocalHits = [],
  allHits = [],
  cursorRef = { index: 0 },
  hasLabeledVocalHits = true,
}) {
  const tokenizedRows = linesArr.map((seg) => tokenizeLyricLine(seg));
  let singableTotal = 0;
  for (const row of tokenizedRows) {
    for (const tok of row) {
      if (tok.singable) singableTotal++;
    }
  }
  if (singableTotal === 0) return null;

  const safeLineT = Number.isFinite(lineTime) ? lineTime : 0;
  const safeNextT =
    Number.isFinite(nextLineTime) && nextLineTime > safeLineT
      ? nextLineTime
      : safeLineT + Math.max(1.8, singableTotal * 0.45);

  function backfillLeadingPunctuation(rows, tokRows) {
    let firstSingableT = null;
    for (let r = 0; r < rows.length && firstSingableT == null; r++) {
      for (let k = 0; k < rows[r].length; k++) {
        if (tokRows[r][k].singable) {
          firstSingableT = rows[r][k].t0;
          break;
        }
      }
    }
    if (firstSingableT == null) return rows;
    for (let r = 0; r < rows.length; r++) {
      for (let k = 0; k < rows[r].length; k++) {
        if (tokRows[r][k].singable) return rows;
        rows[r][k].t0 = firstSingableT;
      }
    }
    return rows;
  }

  if (hasLabeledVocalHits) {
    while (cursorRef.index < vocalHits.length && vocalHits[cursorRef.index].time < safeLineT - 1.15) {
      cursorRef.index++;
    }
    const lineTimings = [];
    let lastMatchedT = safeLineT;
    let matchedCount = 0;

    for (const row of tokenizedRows) {
      const arr = [];
      for (const tok of row) {
        let hitT = null;
        if (tok.singable) {
          for (let look = 0; look < 4 && cursorRef.index + look < vocalHits.length; look++) {
            const cand = vocalHits[cursorRef.index + look];
            if (!Number.isFinite(cand?.time)) continue;
            if (cand.time > safeNextT + 0.35) break;
            const label = cand.char ?? cand.word ?? cand.token;
            if (matchSingableToken(label, tok)) {
              hitT = cand.time;
              cursorRef.index = cursorRef.index + look + 1;
              matchedCount++;
              break;
            }
          }
        }
        if (hitT == null) {
          hitT = tok.singable ? lastMatchedT + 0.24 : lastMatchedT;
        }
        lastMatchedT = hitT;
        arr.push({ ch: tok.text, t0: hitT });
      }
      lineTimings.push(arr);
    }

    const minMatches = singableTotal === 1 ? 1 : 2;
    return matchedCount >= minMatches ? backfillLeadingPunctuation(lineTimings, tokenizedRows) : null;
  }

  // Mode 2: Unlabeled hits (e.g. English/Japanese/Korean LRC + pure audio/MIDI onset track)
  const spanEnd = Math.max(
    safeLineT + 0.6,
    Math.min(safeNextT - 0.12, safeLineT + Math.max(1.2, singableTotal * 0.38))
  );
  const rawWinHits = (allHits || [])
    .map((h) => Number(h?.time))
    .filter((t) => Number.isFinite(t) && t >= safeLineT - 0.12 && t <= spanEnd)
    .sort((a, b) => a - b);
  const winHits = [];
  for (const t of rawWinHits) {
    if (winHits.length === 0 || t - winHits[winHits.length - 1] >= 0.04) {
      winHits.push(t);
    }
  }

  const tokenTimes = [];
  if (winHits.length >= singableTotal) {
    for (let k = 0; k < singableTotal; k++) {
      const idx = singableTotal === 1 ? 0 : Math.round((k * (winHits.length - 1)) / (singableTotal - 1));
      tokenTimes.push(winHits[idx]);
    }
  } else {
    const dur = Math.max(0.4, spanEnd - safeLineT);
    for (let k = 0; k < singableTotal; k++) {
      const frac = singableTotal === 1 ? 0 : k / singableTotal;
      tokenTimes.push(safeLineT + frac * dur);
    }
  }
  for (let k = 1; k < tokenTimes.length; k++) {
    if (tokenTimes[k] < tokenTimes[k - 1] + 0.03) {
      tokenTimes[k] = tokenTimes[k - 1] + 0.03;
    }
  }

  const lineTimings = [];
  let sIdx = 0;
  let lastT = tokenTimes[0] ?? safeLineT;
  for (const row of tokenizedRows) {
    const arr = [];
    for (const tok of row) {
      if (tok.singable) {
        const t0 = tokenTimes[Math.min(sIdx, tokenTimes.length - 1)] ?? lastT;
        sIdx++;
        lastT = t0;
        arr.push({ ch: tok.text, t0 });
      } else {
        arr.push({ ch: tok.text, t0: lastT });
      }
    }
    lineTimings.push(arr);
  }
  return backfillLeadingPunctuation(lineTimings, tokenizedRows);
}

/** Format title cleanly per script: CJK/Kana/Hangul uses `《...》`, Latin titles stay bare. */
export function formatDisplayTitle(title) {
  const clean = String(title || 'Marble Music Studio').trim() || 'Marble Music Studio';
  return hasCjkOrKanaOrHangul(clean) ? `《${clean}》` : clean;
}

/**
 * Derive dynamic archway plaque labels (climax portal + scenic prelude) from theme override,
 * theme defaults, or song title — eliminating hardcoded Chinese-only plaque text.
 */
export function deriveArchPlaqueTexts({ title = '', theme = null, themeOverride = null } = {}) {
  const custom = themeOverride?.archPlaques || theme?.archPlaques;
  if (Array.isArray(custom) && custom.length > 0) {
    const primary = String(custom[0] || '').trim();
    const scenic = String(custom[1] || custom[0] || '').trim();
    if (primary) return { climax: primary, scenic: scenic || primary };
  }

  const cleanTitle = String(title || '').trim();
  const isWide = hasCjkOrKanaOrHangul(cleanTitle);
  if (cleanTitle && cleanTitle !== 'Untitled Track') {
    if (isWide) {
      const chars = Array.from(cleanTitle);
      const primary = chars.slice(0, 6).join('');
      const scenic = theme?.visualFamily === 'porcelain' ? '水墨云海' : (theme?.shortLabel || '乐章序幕');
      return { climax: primary, scenic };
    }
    const shortLatin = cleanTitle.length > 14 ? cleanTitle.slice(0, 14).trim() : cleanTitle;
    return {
      climax: shortLatin.toUpperCase(),
      scenic: 'CRESCENDO',
    };
  }

  if (theme?.visualFamily === 'porcelain') {
    return { climax: '云海烟雨', scenic: '泼墨山水' };
  }
  return { climax: 'FINALE', scenic: 'PRELUDE' };
}

/** Fit a Canvas2D font size so single CJK chars stay full-sized while multi-char English/Japanese words fit cleanly. */
export function fitCanvasFontSize(ctx, text, weight, fontFamily, baseSize, maxWidth, minSize = 24) {
  const str = String(text || '');
  ctx.font = `${weight} ${baseSize}px ${fontFamily}`;
  if (!str || !(maxWidth > 0)) return baseSize;
  const w = ctx.measureText(str).width;
  if (w <= maxWidth || w <= 0) return baseSize;
  let fitted = Math.max(minSize, Math.floor(baseSize * (maxWidth / w)));
  ctx.font = `${weight} ${fitted}px ${fontFamily}`;
  while (fitted > minSize && ctx.measureText(str).width > maxWidth) {
    fitted -= 1;
    ctx.font = `${weight} ${fitted}px ${fontFamily}`;
  }
  return fitted;
}
