/**
 * V8.0 Built-in Style Universe Registry (`styleRegistry.js`).
 *
 * Orthogonally decouples visual craftsmanship, color grading, acoustic Foley timbre,
 * and mood affinity from spatial physics engines (`modeRegistry.js`).
 * Adding a new built-in style requires only registering a declarative Style Pack here
 * (plus its renderer/preset binding) — zero boilerplate across CLI, Web UI, or QA gates!
 */

export const STYLE_PACKS = Object.freeze({
  'song-ink-porcelain': Object.freeze({
    id: 'song-ink-porcelain',
    code: 'S1',
    templateId: 'M3',
    craftTier: 'procedural-v7',
    defaultCarrier: 'marble',
    name: '立体机关 · 宋韵青花水墨',
    shortTag: '国风青花',
    description: '宣纸山水底纹 ＋ 素胚击中变青花釉面活字砖 ＋ 5 弦古筝 ＋ 副歌全屏墨浪变天青夜雨与鎏金双球',
    implemented: true,
    defaultMode: 'ink-musicbox',
    compatibleModes: Object.freeze(['ink-musicbox', 'vertical-cascade', 'horizontal-runner']),
    foleyTimbre: 'porcelain_guzheng',
    foleyLabel: '青花瓷磬 ＋ 古筝拨弦',
    lumaProfile: 'mixed',
    swatches: Object.freeze(['#e2d4bc', '#1d529e', '#c8372d', '#172f4a']),
    climaxScript: 'ink-bloom-night-rain',
    moodProfile: Object.freeze({
      idealBpm: [78, 118],
      pentatonicBonus: 1.0,
      minorPreference: 0.45,
      energyPreference: 0.55,
      climaxBonus: 0.85,
      weights: Object.freeze({
        guofeng_ink: 1.0,
        rain_zen: 0.72,
        monument_dream: 0.25,
        paper_nostalgia: 0.20,
      }),
    }),
  }),

  'obsidian-horology': Object.freeze({
    id: 'obsidian-horology',
    code: 'S2',
    templateId: 'M3',
    craftTier: 'procedural-v7',
    defaultCarrier: 'marble',
    name: '暗曜琉璃 · 黑金机械匣',
    shortTag: '暗黑奢华',
    description: '殿堂级黑金暗棚 ＋ 44 根 3D 六棱暗岩板竖纹墙 ＋ 倒角烟熏光学水晶字键 ＋ 3 联黄铜共鸣管 ＋ 12 齿红宝石擒纵轮 ＋ 双轴陀飞轮',
    implemented: true,
    defaultMode: 'luminous-glass',
    compatibleModes: Object.freeze(['luminous-glass']),
    foleyTimbre: 'brass_horology',
    foleyLabel: '瑞士八音盒 ＋ 黄铜共鸣管',
    lumaProfile: 'dark',
    swatches: Object.freeze(['#0e131c', '#2c3442', '#d4aa60', '#2884d8']),
    climaxScript: 'atelier-sapphire-gold-gallery',
    moodProfile: Object.freeze({
      idealBpm: [72, 122],
      pentatonicBonus: 0.15,
      minorPreference: 0.88,
      energyPreference: 0.58,
      climaxBonus: 0.75,
      weights: Object.freeze({
        nocturne_luxury: 1.0,
        cyber_velocity: 0.42,
        rain_zen: 0.35,
        cosmos_epic: 0.32,
      }),
    }),
  }),

  'celadon-sky-coaster': Object.freeze({
    id: 'celadon-sky-coaster',
    code: 'S3',
    templateId: 'M5',
    craftTier: 'procedural-v7',
    defaultCarrier: 'marble',
    name: '云海青花 · 3D 飞檐过山车',
    shortTag: '三维国风',
    description: '真 XYZ 三维万米云海浮岛 ＋ 无人机压弯跟飞 ＋ 穿行朱红飞檐牌楼昼夜转场 ＋ 满天升腾孔明灯与峡谷伴奏金环',
    implemented: true,
    defaultMode: 'coaster-3d',
    compatibleModes: Object.freeze(['coaster-3d']),
    foleyTimbre: 'porcelain_guzheng',
    foleyLabel: '清脆瓷片 ＋ 空谷回响',
    lumaProfile: 'mixed',
    swatches: Object.freeze(['#d99362', '#c23228', '#143052', '#ffcf66']),
    climaxScript: 'archway-sunset-to-lantern-rain',
    moodProfile: Object.freeze({
      idealBpm: [88, 132],
      pentatonicBonus: 0.82,
      minorPreference: 0.40,
      energyPreference: 0.72,
      climaxBonus: 1.0,
      weights: Object.freeze({
        guofeng_ink: 0.88,
        cosmos_epic: 0.78,
        monument_dream: 0.55,
        rain_zen: 0.42,
      }),
    }),
  }),

  'paper-diorama': Object.freeze({
    id: 'paper-diorama',
    code: 'S4',
    templateId: 'M3',
    craftTier: 'cycles-baked',
    defaultCarrier: 'marble',
    name: '午后胡桃木纸雕影箱 (V10 实景)',
    shortTag: '夏日实景影箱',
    description: 'V10 范式② Cycles 2K HDR 双态实景：日式胡桃木实体影箱（百叶窗午后斜阳 / 四层和纸远山 / 电线杆麻雀）＋ 9 套精雕原木黄铜组件（活字印章块 / 4键马林巴 / 纸风车 / 落日徽章）＋ 实时投影波子汽水玻璃珠，副歌燃起 2700K 橘海落日灯箱与折纸飞机',
    implemented: true,
    defaultMode: 'paper-diorama',
    compatibleModes: Object.freeze(['paper-diorama']),
    foleyTimbre: 'wooden_marimba',
    foleyLabel: '温暖原木木琴 ＋ 玻璃风铃',
    lumaProfile: 'mixed',
    swatches: Object.freeze(['#6f4e32', '#e8dcc6', '#7fa290', '#e88b4e']),
    climaxScript: 'golden-sunset-paper-theater',
    moodProfile: Object.freeze({
      idealBpm: [62, 108],
      pentatonicBonus: 0.10,
      minorPreference: 0.15,
      energyPreference: 0.42,
      climaxBonus: 0.65,
      weights: Object.freeze({
        summer_healing: 1.0,
        paper_nostalgia: 0.96,
        monument_dream: 0.35,
        rain_zen: 0.28,
      }),
    }),
  }),

  'orbital-astrolabe': Object.freeze({
    id: 'orbital-astrolabe',
    code: 'S8',
    templateId: 'M4',
    craftTier: 'cycles-baked',
    defaultCarrier: 'marble',
    name: '机械浑天仪 · Cycles 实景台 (V9 标杆)',
    shortTag: '电影级实景',
    description: 'V9 标杆：Blender 5.0 Metal GPU Cycles 2K HDR 双态光影烘焙（胡桃木展台 / 莱姆石底座 / 18K 缎面黄铜齿轮盘）＋ Three.js 60fps 视角菲涅尔微反光与副歌 3000K 金灯带蜕变',
    implemented: true,
    defaultMode: 'orbital-astrolabe',
    compatibleModes: Object.freeze(['orbital-astrolabe']),
    foleyTimbre: 'crystal_harp',
    foleyLabel: '水晶竖琴 ＋ 宇宙钟琴',
    lumaProfile: 'mixed',
    swatches: Object.freeze(['#7b5536', '#6b675f', '#1c2c46', '#d8a852']),
    climaxScript: 'golden-cove-eclipse-illumination',
    moodProfile: Object.freeze({
      idealBpm: [92, 150],
      pentatonicBonus: 0.25,
      minorPreference: 0.60,
      energyPreference: 0.78,
      climaxBonus: 0.92,
      weights: Object.freeze({
        cosmos_epic: 1.0,
        cyber_velocity: 0.78,
        nocturne_luxury: 0.64,
        monument_dream: 0.58,
      }),
    }),
  }),

  'rain-lotus-mirror': Object.freeze({
    id: 'rain-lotus-mirror',
    code: 'S5',
    templateId: 'M4',
    craftTier: 'cycles-baked',
    defaultCarrier: 'marble',
    name: '江南雨荷 · 暗镜水境 (V9 实景)',
    shortTag: '烟雨禅意',
    description: 'V9 Cycles 2K HDR 双态实景：苏州青石方池 ＋ 四角六角石灯笼 ＋ 青竹惊鹿引水 ＋ 龙泉青瓷莲台 ＋ 实时多源雨滴焦散水镜，副歌百灯齐燃流萤共舞',
    implemented: true,
    defaultMode: 'rain-lotus-mirror',
    compatibleModes: Object.freeze(['rain-lotus-mirror']),
    foleyTimbre: 'raindrop_kalimba',
    foleyLabel: '空灵雨滴 ＋ 卡林巴拇指琴',
    lumaProfile: 'mixed',
    swatches: Object.freeze(['#183534', '#2c6244', '#86d6cc', '#f2b856']),
    climaxScript: 'lotus-lantern-mirror-pond',
    moodProfile: Object.freeze({
      idealBpm: [65, 112],
      pentatonicBonus: 0.85,
      minorPreference: 0.52,
      energyPreference: 0.42,
      climaxBonus: 0.78,
      weights: Object.freeze({ rain_zen: 1.0, guofeng_ink: 0.86 }),
    }),
  }),

  'monument-sanctuary': Object.freeze({
    id: 'monument-sanctuary',
    code: 'S6',
    templateId: 'M5',
    craftTier: 'planned',
    defaultCarrier: 'marble',
    name: '浮空神殿 · 不可能阶梯圣殿',
    shortTag: '极简建筑',
    description: '[Phase 2 规划] 莫兰迪象牙白/珊瑚粉/孔雀绿极简几何神殿阶梯与静谧水镜倒影，副歌切极光星夜圣殿',
    implemented: false,
    fallbackStyleId: 'celadon-sky-coaster',
    defaultMode: 'coaster-3d',
    compatibleModes: Object.freeze(['coaster-3d']),
    foleyTimbre: 'crystal_harp',
    foleyLabel: '空灵钢片琴 ＋ 圣殿混响',
    lumaProfile: 'mixed',
    swatches: Object.freeze(['#f4ede4', '#e49386', '#4c8e96', '#213554']),
    climaxScript: 'aurora-sanctuary-portal',
    moodProfile: Object.freeze({
      idealBpm: [75, 118],
      pentatonicBonus: 0.20,
      minorPreference: 0.30,
      energyPreference: 0.48,
      climaxBonus: 0.75,
      weights: Object.freeze({ monument_dream: 1.0, cosmos_epic: 0.65, summer_healing: 0.50 }),
    }),
  }),

  'cyber-pulse-highway': Object.freeze({
    id: 'cyber-pulse-highway',
    code: 'S7',
    templateId: 'M6',
    craftTier: 'cinema-optical',
    defaultCarrier: 'marble',
    name: '暗夜水晶长廊 · 碎裂过山车 (V13.3 电影光学)',
    shortTag: '水晶碎裂',
    description: 'V13.3 Three.js 离线电影光学管线 × 碎晶冲击水晶过山车：高折射色散晶柱 ＋ 0.65× 湿黑曜石地面实时 SSR 倒影 ＋ 2048 柔影 ＋ 7× 线性 HDR 物理快门动态模糊 ＋ 副歌真牛顿每 0.40s 跨廊跳弹三球分体击碎 5 列晶柱与空中晶钻 ＋ 世界空间 3D 视差柔焦微尘与银雨',
    implemented: true,
    defaultMode: 'cyber-voxel-coaster',
    compatibleModes: Object.freeze(['cyber-voxel-coaster']),
    foleyTimbre: 'crystal_shatter',
    foleyLabel: '音高水晶玻璃击碎 ＋ 碎屑闪烁',
    lumaProfile: 'dark',
    swatches: Object.freeze(['#0d1e32', '#64c8f0', '#6e1432', '#ffd296']),
    climaxScript: 'cathedral-crystal-gate-shatter',
    moodProfile: Object.freeze({
      idealBpm: [80, 165],
      pentatonicBonus: 0.0,
      minorPreference: 0.85,
      energyPreference: 0.88,
      climaxBonus: 0.96,
      weights: Object.freeze({ cyber_velocity: 1.0, nocturne_luxury: 0.82, cosmos_epic: 0.55 }),
    }),
  }),
});

const ALIAS_MAP = Object.freeze({
  s1: 'song-ink-porcelain',
  ink: 'song-ink-porcelain',
  porcelain: 'song-ink-porcelain',
  'ink-musicbox': 'song-ink-porcelain',
  s2: 'obsidian-horology',
  dark: 'obsidian-horology',
  horology: 'obsidian-horology',
  'luminous-glass': 'obsidian-horology',
  s3: 'celadon-sky-coaster',
  coaster: 'celadon-sky-coaster',
  'coaster-3d': 'celadon-sky-coaster',
  s4: 'paper-diorama',
  paper: 'paper-diorama',
  diorama: 'paper-diorama',
  summer: 'paper-diorama',
  s5: 'rain-lotus-mirror',
  lotus: 'rain-lotus-mirror',
  s6: 'monument-sanctuary',
  monument: 'monument-sanctuary',
  s7: 'cyber-pulse-highway',
  cyber: 'cyber-pulse-highway',
  voxel: 'cyber-pulse-highway',
  'cyber-voxel': 'cyber-pulse-highway',
  'cyber-voxel-coaster': 'cyber-pulse-highway',
  s8: 'orbital-astrolabe',
  orbital: 'orbital-astrolabe',
  astrolabe: 'orbital-astrolabe',
  'orbital-polyrhythm': 'orbital-astrolabe',
});

export function getStylePack(styleId) {
  if (!styleId) return null;
  const key = String(styleId).trim().toLowerCase();
  const canonical = ALIAS_MAP[key] || key;
  const pack = STYLE_PACKS[canonical] || null;
  if (!pack) return null;
  if (!pack.implemented && pack.fallbackStyleId && STYLE_PACKS[pack.fallbackStyleId]) {
    return {
      ...STYLE_PACKS[pack.fallbackStyleId],
      requestedStyleId: pack.id,
      fallbackNotice: `Style "${pack.id}" is scheduled for Phase 2; routed to closest implemented style "${pack.fallbackStyleId}".`,
    };
  }
  return pack;
}

export function listStylePacks({ includePlanned = false } = {}) {
  const all = Object.values(STYLE_PACKS);
  return includePlanned ? all : all.filter((s) => s.implemented);
}

export function getDefaultStyleForMode(modeId) {
  for (const s of Object.values(STYLE_PACKS)) {
    if (s.implemented && s.defaultMode === modeId) return s;
  }
  return STYLE_PACKS['song-ink-porcelain'];
}
