/**
 * V8.0 Song Acoustic DNA & Lyric Imagery Style Recommender (`styleRecommender.js`).
 *
 * Pure isomorphic JS (works identically in Node.js CLI and Browser Web Studio with zero API latency!):
 *  1. Extracts 6 Acoustic DNA dimensions from `chart.json` / melody tracks:
 *     - BPM, melodic note density, pentatonic 5-tone scale coverage (`宫商角徴羽`),
 *       major-vs-minor interval bias, percussive drum ratio, and chorus climax burst contrast.
 *  2. Extracts an 8-Dimensional Poetic Mood Vector from song title, artist & LRC lyrics.
 *  3. Ranks all implemented V8.0 Style Packs (`S1..S8`) and emits Top-3 recommendations with
 *     calibrated 0..100 match scores, mood tags, Foley timbre pairings & Chinese artistic rationales!
 */

import { listStylePacks } from '../config/styleRegistry.js';

const MOOD_LEXICON = Object.freeze({
  guofeng_ink: {
    label: '国风烟雨',
    labelEn: 'Ink & Porcelain',
    words: [
      '青花', '素胚', '宣纸', '泼墨', '山水', '烟雨', '天青', '牡丹', '檀香', '釉色',
      '锦鲤', '宋体', '落款', '窑烧', '芭蕉', '铜绿', '江南', '古道', '汉隶', '炊烟',
      '前朝', '红尘', '长安', '琵琶', '古筝', '青砖', '油纸伞', '客栈', '侠', '剑',
      '东风', '兰亭', '菊花', '明月', '烟花', '月光', '竹林', '墨色', '仕女', '琼楼',
      '桜', '京都', '雅', '和風',
      'porcelain', 'ink', 'bamboo', 'guzheng', 'mist', 'pavilion', 'lotus', 'silk',
      'dynasty', 'calligraphy', 'celadon', 'jade', 'lantern', 'scroll', 'pagoda',
      'blossom', 'sakura', 'zen', 'oriental', 'courtyard', 'koto', 'tea',
    ],
  },
  summer_healing: {
    label: '夏日治愈',
    labelEn: 'Warm Summer',
    words: [
      '麻雀', '夏天', '阳光', '草莓', '稻穗', '田里', '麦浪', '晴朗', '操场', '微风',
      '教室', '初恋', '滋味', '草地', '海边', '汽水', '自行车', '青春', '夏日', '晚霞',
      '微笑', '温暖', '小黄花', '蝴蝶', '院子', '幸福', '季节', '番茄', '田野', '校园',
      '花香', '甜甜', '约定', '橘子', '白衬衫', '午后', '蝉鸣', '夏', '青空', '風', '太陽',
      'summer', 'breeze', 'sunny', 'sunlight', 'sunshine', 'meadow', 'flower', 'flowers',
      'warm', 'golden', 'guitar', 'afternoon', 'smile', 'beach', 'ocean', 'cicada',
      'bicycle', 'strawberry', 'butterfly', 'youth', 'bloom', 'sweet', 'happy', 'morning',
    ],
  },
  paper_nostalgia: {
    label: '手账童话',
    labelEn: 'Paper Nostalgia',
    words: [
      '铅笔', '信纸', '诗', '结尾', '章节', '故事', '日记', '童话', '气球', '木马',
      '糖果', '秘密', '回忆', '书页', '风铃', '落叶', '邮票', '明信片', '手账', '折纸',
      '风车', '窗台', '小女孩', '小时候', '摇篮', '森林', '画', '写进', '一页', '名字',
      '手紙', '記憶', '物語', '木漏れ日',
      'diary', 'journal', 'letter', 'letters', 'notebook', 'origami', 'postcard', 'stamp',
      'memory', 'memories', 'nostalgia', 'story', 'storybook', 'fairytale', 'childhood',
      'windmill', 'autumn', 'leaves', 'paper', 'sketch', 'pencil', 'lullaby', 'forest',
      'wooden', 'carousel', 'balloon', 'whisper', 'keepsake', 'vintage', 'pages',
    ],
  },
  nocturne_luxury: {
    label: '暗夜摩登',
    labelEn: 'Nocturne Atelier',
    words: [
      '午夜', '夜色', '黑夜', '钟表', '时钟', '机械', '钢琴', '黑胶', '酒吧', '爵士',
      '孤独', '微醺', '城市', '霓虹', '倒影', '古典', '暗', '沉默', '秘密', '面具',
      '迷雾', '优雅', '玫瑰', '红酒', '影子', '深处', '隐去', '悬疑', '奢华', '夜', '月夜',
      'midnight', 'nocturne', 'moonlit', 'moonlight', 'shadow', 'shadows', 'jazz', 'velvet',
      'piano', 'sonata', 'etude', 'prelude', 'chopin', 'waltz', 'clock', 'clockwork',
      'dark', 'night', 'noir', 'silence', 'lonely', 'solitude', 'candle', 'wine',
      'rose', 'masquerade', 'mystery', 'classical', 'chamber', 'elegance', 'vinyl',
    ],
  },
  rain_zen: {
    label: '雨夜空灵',
    labelEn: 'Rain Sanctuary',
    words: [
      '雨', '雨滴', '雨水', '整夜', '骤雨', '荷叶', '涟漪', '池塘', '水花', '云雾',
      '溪水', '滴落', '湿润', '屋檐', '雾', '镜面', '空山', '静谧', '萤火', '莲灯',
      '水墨', '隔江', '烟', '雾气', '雫', '雨音', '静寂', '蛍',
      'rain', 'raindrop', 'raindrops', 'rainfall', 'drizzle', 'shower', 'water', 'river',
      'mist', 'fog', 'pond', 'ripple', 'ripples', 'mirror', 'reflection', 'calm', 'quiet',
      'serene', 'tranquil', 'stillness', 'firefly', 'fireflies', 'umbrella', 'dew', 'teardrop',
    ],
  },
  cosmos_epic: {
    label: '星河史诗',
    labelEn: 'Cosmic Epic',
    words: [
      '星空', '银河', '宇宙', '星辰', '太阳', '黎明', '永恒', '光年', '苍穹', '云海',
      '飞翔', '翅膀', '海洋', '远方', '千万里', '奇迹', '绽放', '命运', '交响', '星轨',
      '星盘', '黑洞', '流星', '光芒', '星海', '星', '銀河', '星光', '翼',
      'star', 'stars', 'starlight', 'galaxy', 'cosmos', 'cosmic', 'interstellar', 'universe',
      'orbit', 'orbital', 'sky', 'infinity', 'infinite', 'eternal', 'eternity', 'light',
      'eclipse', 'nebula', 'meteor', 'constellation', 'symphony', 'destiny', 'wings', 'soar',
      'horizon', 'dawn', 'celestial', 'astrolabe', 'dream', 'dreams',
    ],
  },
  cyber_velocity: {
    label: '赛博极速',
    labelEn: 'Cyber Velocity',
    words: [
      '脉冲', '电流', '未来', '速度', '引擎', '爆炸', '失重', '代码', '激光', '赛博',
      '风暴', '燃烧', '极限', '英雄', '孤勇', '冲刺', '战斗', '狂想', '节拍', '电音',
      '疾走', '閃光', '鼓動',
      'cyber', 'cyberpunk', 'neon', 'pulse', 'bass', 'drop', 'electro', 'electronic', 'phonk',
      'hyper', 'laser', 'future', 'futuristic', 'synth', 'synthwave', 'velocity', 'speed',
      'power', 'fire', 'thunder', 'storm', 'electric', 'voltage', 'overdrive', 'shatter',
      'crystal', 'chrome', 'rush', 'adrenaline', 'glitch', 'matrix', 'rave', 'tempo',
    ],
  },
  monument_dream: {
    label: '梦境建筑',
    labelEn: 'Dream Architecture',
    words: [
      '梦境', '阶梯', '城堡', '圣殿', '宫殿', '迷宫', '浮岛', '天空之城', '风起', '极光',
      '旅途', '彼岸', '桥梁', '幻境', '千寻', '奇幻', '仙境', '云端', '秘境', '夢', '城',
      'island', 'castle', 'bridge', 'temple', 'sanctuary', 'aurora', 'horizon', 'journey',
      'valley', 'monument', 'labyrinth', 'cathedral', 'clouds', 'floating', 'wonderland',
      'fantasy', 'odyssey', 'voyage', 'kingdom', 'staircase', 'mirage', 'ethereal',
    ],
  },
});

const ASCII_WORD_RE = /^[a-z0-9']+$/i;
const WORD_REGEX_CACHE = new Map();

function countKeywordHits(haystack, keyword, maxHits = 5) {
  if (!haystack || !keyword) return 0;
  const wl = keyword.toLowerCase();
  if (ASCII_WORD_RE.test(wl)) {
    let re = WORD_REGEX_CACHE.get(wl);
    if (!re) {
      const escaped = wl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      re = new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'gu');
      WORD_REGEX_CACHE.set(wl, re);
    }
    re.lastIndex = 0;
    let occ = 0;
    while (occ < maxHits && re.exec(haystack) !== null) occ++;
    return occ;
  }
  let idx = haystack.indexOf(wl);
  let occ = 0;
  while (idx !== -1 && occ < maxHits) {
    occ++;
    idx = haystack.indexOf(wl, idx + wl.length);
  }
  return occ;
}

const MAJOR_PENTA = [0, 2, 4, 7, 9];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

/** Compute best-fit pentatonic scale coverage (`0..1`) & minor interval bias (`0..1`) from MIDI pitches. */
function analyzeScaleDna(melodyNotes) {
  const pcs = new Int32Array(12);
  let total = 0;
  for (const n of melodyNotes || []) {
    if (typeof n.midi === 'number' && Number.isFinite(n.midi)) {
      const pc = ((Math.round(n.midi) % 12) + 12) % 12;
      pcs[pc]++;
      total++;
    }
  }
  if (total < 12) {
    return { pentatonicRatio: 0.5, minorBias: 0.45, tonicPc: 0 };
  }

  let bestPenta = 0;
  let bestRoot = 0;
  for (let root = 0; root < 12; root++) {
    let inScale = 0;
    for (const deg of MAJOR_PENTA) {
      inScale += pcs[(root + deg) % 12];
    }
    const ratio = inScale / total;
    if (ratio > bestPenta) {
      bestPenta = ratio;
      bestRoot = root;
    }
  }

  // Estimate minor vs major mood by comparing relative minor tonic (root + 9) & minor 3rd weight vs major tonic (root) & major 3rd
  const majWeight = pcs[bestRoot] * 1.2 + pcs[(bestRoot + 4) % 12] * 1.1 + pcs[(bestRoot + 7) % 12] * 0.8;
  const minWeight = pcs[(bestRoot + 9) % 12] * 1.2 + pcs[(bestRoot + 2) % 12] * 0.85 + pcs[(bestRoot + 5) % 12] * 0.9;
  const minorBias = clamp01(minWeight / Math.max(1, majWeight + minWeight));

  return { pentatonicRatio: bestPenta, minorBias, tonicPc: bestRoot };
}

/** Extract 6-dim acoustic DNA directly from chart tracks (works for both chart.json & browser WebAudio hits). */
export function extractAcousticDna({ chart = null, hits = null, duration = 180 }) {
  const melody = chart?.tracks?.vocal_melody || hits || [];
  const drums = chart?.tracks?.drums_pure || [];
  const dur = Math.max(10, chart?.duration || duration || 180);
  const bpm = Number(chart?.bpm) || estimateBpmFromHits(melody);

  const noteDensity = melody.length / dur;
  const { pentatonicRatio, minorBias } = analyzeScaleDna(melody);

  const strongCount = melody.filter((h) => h.isStrong || (h.strength ?? 0.6) > 0.78).length;
  const strongRatio = melody.length > 0 ? strongCount / melody.length : 0.35;
  const drumRatio = drums.length > 0 ? clamp01(drums.length / Math.max(40, melody.length * 1.4)) : strongRatio;

  // Compute dynamic climax contrast (max 15s note-energy window vs median window)
  const bucketSec = 15;
  const bucketCount = Math.max(1, Math.ceil(dur / bucketSec));
  const energies = new Float64Array(bucketCount);
  for (const h of melody) {
    const bi = Math.min(bucketCount - 1, Math.max(0, Math.floor((h.time || 0) / bucketSec)));
    energies[bi] += 0.5 + (h.strength ?? 0.65);
  }
  const sortedE = Array.from(energies).sort((a, b) => a - b);
  const medianE = sortedE[Math.floor(sortedE.length * 0.5)] || 1;
  const peakE = sortedE[sortedE.length - 1] || 1;
  const climaxContrast = clamp01((peakE / Math.max(0.5, medianE) - 1.0) / 1.4);

  // Energy composite (0 = ultra-calm ballad .. 1 = high-octane EDM/rock)
  const bpmScore = clamp01((bpm - 62) / 88);
  const densScore = clamp01((noteDensity - 1.2) / 3.2);
  const energy = clamp01(bpmScore * 0.45 + densScore * 0.30 + drumRatio * 0.25);

  return {
    bpm: Math.round(bpm * 10) / 10,
    duration: Math.round(dur * 10) / 10,
    noteDensity: Math.round(noteDensity * 100) / 100,
    pentatonicRatio: Math.round(pentatonicRatio * 1000) / 1000,
    minorBias: Math.round(minorBias * 1000) / 1000,
    drumRatio: Math.round(drumRatio * 1000) / 1000,
    climaxContrast: Math.round(climaxContrast * 1000) / 1000,
    energy: Math.round(energy * 1000) / 1000,
  };
}

function estimateBpmFromHits(hits) {
  if (!hits || hits.length < 8) return 96;
  const gaps = [];
  for (let i = 1; i < hits.length; i++) {
    const dt = hits[i].time - hits[i - 1].time;
    if (dt >= 0.22 && dt <= 1.1) gaps.push(dt);
  }
  if (gaps.length < 4) return 96;
  gaps.sort((a, b) => a - b);
  const med = gaps[Math.floor(gaps.length * 0.5)];
  let bpm = 60 / med;
  while (bpm < 66) bpm *= 2;
  while (bpm > 155) bpm /= 2;
  return bpm;
}

/** Score 8 poetic imagery axes from title, artist, and LRC lyric lines. */
export function extractLyricMoodVector({ title = '', artist = '', lyrics = [] }) {
  const titleStr = `${title} ${artist}`.toLowerCase();
  const lineTexts = (lyrics || []).map((l) => (typeof l === 'string' ? l : (l.text || ''))).filter(Boolean);
  const fullText = lineTexts.join(' ').toLowerCase();

  // Detect chorus repeated lines (give chorus imagery 1.6x boost!)
  const lineFreq = new Map();
  for (const t of lineTexts) {
    const clean = t.trim();
    if (clean.length >= 4) lineFreq.set(clean, (lineFreq.get(clean) || 0) + 1);
  }
  const chorusText = [...lineFreq.entries()]
    .filter(([, cnt]) => cnt >= 2)
    .map(([txt]) => txt)
    .join(' ')
    .toLowerCase();

  const rawScores = {};
  const matchedKeywords = {};
  let maxRaw = 0;

  for (const [axis, def] of Object.entries(MOOD_LEXICON)) {
    let sc = 0;
    const hits = [];
    for (const w of def.words) {
      if (countKeywordHits(titleStr, w, 1) > 0) {
        sc += 4.2;
        if (!hits.includes(w)) hits.push(w);
      }
      if (chorusText && countKeywordHits(chorusText, w, 1) > 0) {
        sc += 1.8;
        if (!hits.includes(w)) hits.push(w);
      }
      const occ = countKeywordHits(fullText, w, 5);
      if (occ > 0) {
        sc += Math.min(4.0, occ * 1.05);
        if (!hits.includes(w)) hits.push(w);
      }
    }
    rawScores[axis] = sc;
    matchedKeywords[axis] = hits.slice(0, 5);
    if (sc > maxRaw) maxRaw = sc;
  }

  const moodVector = {};
  for (const axis of Object.keys(MOOD_LEXICON)) {
    moodVector[axis] = maxRaw > 0 ? Math.round((rawScores[axis] / maxRaw) * 1000) / 1000 : 0;
  }

  const topMoods = Object.entries(moodVector)
    .filter(([, v]) => v >= 0.28)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([axis, score]) => ({
      axis,
      label: MOOD_LEXICON[axis].label,
      labelEn: MOOD_LEXICON[axis].labelEn,
      score,
      keywords: matchedKeywords[axis],
    }));

  return {
    moodVector,
    rawScores,
    matchedKeywords,
    topMoods,
    lyricLineCount: lineTexts.length,
    isInstrumental: lineTexts.length === 0,
    hasRichLyrics: maxRaw >= 2.0,
  };
}

function buildRationale(style, dna, lyricMood) {
  const parts = [];
  const topAxisMatch = Object.entries(style.moodProfile.weights || {})
    .map(([axis, w]) => ({ axis, w, val: lyricMood.moodVector[axis] || 0, kws: lyricMood.matchedKeywords[axis] || [] }))
    .sort((a, b) => b.w * b.val - a.w * a.val)[0];

  if (lyricMood.isInstrumental) {
    const tonalDesc = dna.minorBias >= 0.54 ? '偏小调抒情张力' : (dna.minorBias <= 0.42 ? '偏明亮大调色彩' : '均衡调性张力');
    parts.push(`纯器乐声学 DNA 匹配（${tonalDesc}，能量指数 ${Math.round(dna.energy * 100)}%）`);
    if (topAxisMatch && topAxisMatch.val >= 0.35 && topAxisMatch.kws.length > 0) {
      parts.push(`曲名蕴含「${topAxisMatch.kws.slice(0, 3).join(' / ')}」${MOOD_LEXICON[topAxisMatch.axis].label}线索`);
    }
  } else if (topAxisMatch && topAxisMatch.val >= 0.35 && topAxisMatch.kws.length > 0) {
    parts.push(`歌词富含「${topAxisMatch.kws.slice(0, 3).join(' / ')}」等${MOOD_LEXICON[topAxisMatch.axis].label}意象`);
  }
  if (dna.pentatonicRatio >= 0.80 && style.moodProfile.pentatonicBonus >= 0.7) {
    parts.push(`旋律五声音阶占比高达 ${Math.round(dna.pentatonicRatio * 100)}%`);
  }
  const tempoDesc = dna.bpm < 82 ? '舒缓抒情' : dna.bpm > 118 ? '动感高能' : '流动中速';
  parts.push(`${dna.bpm} BPM ${tempoDesc}律动`);
  parts.push(`搭档「${style.foleyLabel}」拟音最具沉浸质感`);
  return parts.join('，') + '。';
}

function buildRationaleEn(style, dna, lyricMood) {
  const parts = [];
  const topAxisMatch = Object.entries(style.moodProfile.weights || {})
    .map(([axis, w]) => ({ axis, w, val: lyricMood.moodVector[axis] || 0, kws: lyricMood.matchedKeywords[axis] || [] }))
    .sort((a, b) => b.w * b.val - a.w * a.val)[0];

  if (lyricMood.isInstrumental) {
    const tonalDesc = dna.minorBias >= 0.54 ? 'minor-key depth' : (dna.minorBias <= 0.42 ? 'bright major warmth' : 'balanced tonality');
    parts.push(`Pure-instrumental acoustic DNA (${tonalDesc}, energy ${Math.round(dna.energy * 100)}%)`);
    if (topAxisMatch && topAxisMatch.val >= 0.35 && topAxisMatch.kws.length > 0) {
      parts.push(`title cue: ${MOOD_LEXICON[topAxisMatch.axis].labelEn} (${topAxisMatch.kws.slice(0, 3).join(', ')})`);
    }
  } else if (topAxisMatch && topAxisMatch.val >= 0.35 && topAxisMatch.kws.length > 0) {
    parts.push(`${MOOD_LEXICON[topAxisMatch.axis].labelEn} imagery (${topAxisMatch.kws.slice(0, 3).join(', ')})`);
  }
  if (dna.pentatonicRatio >= 0.80 && style.moodProfile.pentatonicBonus >= 0.7) {
    parts.push(`${Math.round(dna.pentatonicRatio * 100)}% pentatonic scale profile`);
  }
  const tempoDesc = dna.bpm < 82 ? 'expressive slow' : dna.bpm > 118 ? 'high-energy' : 'flowing mid-tempo';
  parts.push(`${dna.bpm} BPM ${tempoDesc} groove`);
  return parts.join(' · ') + '.';
}

/**
 * Recommend Top-3 built-in V8.0 Styles for any song from its chart + lyrics + metadata.
 */
export function recommendStylesForSong({
  title = '',
  artist = '',
  chart = null,
  hits = null,
  lyrics = [],
  duration = 180,
  includePlanned = false,
} = {}) {
  const dna = extractAcousticDna({ chart, hits, duration });
  const lyricMood = extractLyricMoodVector({ title, artist, lyrics });
  const candidates = listStylePacks({ includePlanned });

  const scored = candidates.map((style) => {
    const mp = style.moodProfile;

    // 1. Lyric semantic match (weight 52% when lyrics are rich, 12% for instrumentals)
    let lyricScore = 0;
    let weightSum = 0;
    for (const [axis, w] of Object.entries(mp.weights || {})) {
      lyricScore += (lyricMood.moodVector[axis] || 0) * w;
      weightSum += w;
    }
    const normLyric = weightSum > 0 ? clamp01(lyricScore / Math.max(0.85, weightSum * 0.65)) : 0;

    // 2. BPM comfort affinity
    const [bLo, bHi] = mp.idealBpm || [70, 130];
    let bpmFit = 1.0;
    if (dna.bpm < bLo) bpmFit = clamp01(1 - (bLo - dna.bpm) / 42);
    else if (dna.bpm > bHi) bpmFit = clamp01(1 - (dna.bpm - bHi) / 48);

    // 3. Energy & tonal affinity
    const energyFit = clamp01(1 - Math.abs(dna.energy - (mp.energyPreference ?? 0.5)) * 1.25);
    const minorFit = clamp01(1 - Math.abs(dna.minorBias - (mp.minorPreference ?? 0.5)) * 1.15);
    const pentaBoost = dna.pentatonicRatio >= 0.78 ? (mp.pentatonicBonus || 0) * ((dna.pentatonicRatio - 0.72) / 0.28) : 0;
    const climaxFit = dna.climaxContrast * (mp.climaxBonus || 0.5);

    const acousticFit = clamp01(
      bpmFit * 0.34 + energyFit * 0.26 + minorFit * 0.16 + climaxFit * 0.14 + pentaBoost * 0.28
    );

    const blended = lyricMood.isInstrumental
      ? (lyricMood.hasRichLyrics ? acousticFit * 0.68 + normLyric * 0.32 : acousticFit * 0.95 + normLyric * 0.05)
      : lyricMood.hasRichLyrics
        ? normLyric * 0.58 + acousticFit * 0.42
        : acousticFit * 0.85 + normLyric * 0.15;

    // Small preference tie-breaker so iconic flagship styles have crisp differentiation
    const matchScore = Math.round(clamp01(0.18 + blended * 0.80) * 100);

    return {
      styleId: style.id,
      code: style.code,
      name: style.name,
      shortTag: style.shortTag,
      modeId: style.defaultMode,
      foleyTimbre: style.foleyTimbre,
      foleyLabel: style.foleyLabel,
      lumaProfile: style.lumaProfile,
      implemented: style.implemented,
      swatches: style.swatches,
      matchScore,
      lyricFit: Math.round(normLyric * 100),
      acousticFit: Math.round(acousticFit * 100),
      rationale: buildRationale(style, dna, lyricMood),
      rationaleEn: buildRationaleEn(style, dna, lyricMood),
      style,
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);

  return {
    title,
    artist,
    isInstrumental: lyricMood.isInstrumental,
    dna,
    moodVector: lyricMood.moodVector,
    topMoods: lyricMood.topMoods,
    best: scored[0] || null,
    recommendations: scored.slice(0, 3),
    allRanked: scored,
  };
}
