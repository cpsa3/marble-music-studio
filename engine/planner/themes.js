/**
 * Generic Lyric-Cue Visual Storyboard Director & Theme System (`engine/planner/themes.js`).
 *
 * Binds 3D obstacles, paper atmospheres, ambient particles, and die-cut stickers to
 * poetic lyric imagery (or time chapters for instrumental tracks). Supports declarative
 * per-song `theme.json` overrides so private/custom songs can define bespoke cue rules
 * without ever modifying engine source code.
 */

export const THEMES = {
  'botanical-summer': {
    id: 'botanical-summer',
    visualFamily: 'warm',
    parallaxStyle: 'warm-meadow',
    name: 'Botanical Summer · 盛夏手账',
    titleHighlight: '#f7d859',
    karaokeColor: '#d9573b',
    endingSubtitle: 'Marble Music Studio · Hand-Journal Edition',
    marbleColors: { base: '#2c5fd6', light: '#7db5ff', deep: '#17388a', stripe: '#f5f9ff' },
    lyricDriven: true,
    chapters: [
      {
        startRatio: 0.0,
        shortLabel: '前奏风铃',
        label: '序章 · 夏日风铃与五线谱',
        bg: [246, 240, 223],
        obstacleType: 'xylophone',
        ambient: 'notes',
        splash: 'notes',
        highlightColor: '#f8d75e',
        stickers: ['windChime', 'guitar', 'cassette', 'mic', 'vinyl', 'pencil'],
        heroStickers: ['windChime', 'guitar'],
        palette: ['#6ca9f5', '#f5c84c', '#f38c9e', '#8bd17c', '#b492f0', '#f5a15b'],
      },
      {
        startRatio: 0.25,
        shortLabel: '盛夏手鼓',
        label: '第二章 · 阳光与手鼓',
        bg: [249, 238, 220],
        obstacleType: 'drum',
        ambient: 'notes',
        splash: 'ripple',
        highlightColor: '#f9be6d',
        stickers: ['saury', 'cat', 'strawberry', 'balloon', 'radio', 'pinwheel'],
        heroStickers: ['cat', 'saury'],
        palette: ['#f296ab', '#7ab6f2', '#f7cf57', '#92d487', '#b697ee', '#f6a760'],
      },
      {
        startRatio: 0.50,
        shortLabel: '夏雨彩伞',
        label: '第三章 · 骤雨彩伞与落叶',
        bg: [215, 225, 236],
        obstacleType: 'umbrella',
        ambient: 'rain',
        splash: 'droplets',
        highlightColor: '#9ec8f2',
        stickers: ['rainCloud', 'rainWindow', 'mapleLeaf', 'rainBoots', 'wind'],
        heroStickers: ['rainCloud', 'mapleLeaf'],
        palette: ['#f59b4c', '#f8fafc', '#74d182', '#f7d354', '#e88eb2', '#82baf5'],
      },
      {
        startRatio: 0.78,
        shortLabel: '花海与爱',
        label: '终章 · 麦浪花海与爱心',
        bg: [247, 232, 238],
        obstacleType: 'heart',
        ambient: 'hearts',
        splash: 'hearts',
        highlightColor: '#f4aec1',
        stickers: ['butterfly', 'flowerBunch', 'wheat', 'paperPlane'],
        heroStickers: ['butterfly', 'flowerBunch'],
        palette: ['#f598b2', '#e85852', '#f7aec4', '#f27894'],
      },
    ],
  },

  'sunny-campus': {
    id: 'sunny-campus',
    visualFamily: 'warm',
    parallaxStyle: 'warm-meadow',
    name: 'Sunny Notebook · 晴空笔记本',
    titleHighlight: '#f7d859',
    karaokeColor: '#d9573b',
    endingSubtitle: 'Marble Music Studio · Sunny Notebook',
    marbleColors: { base: '#2c5fd6', light: '#7db5ff', deep: '#17388a', stripe: '#f5f9ff' },
    lyricDriven: true,
    chapters: [
      {
        startRatio: 0.0,
        shortLabel: '彩色琴键',
        label: '前奏 · 五线谱与彩色琴键',
        bg: [245, 241, 228],
        obstacleType: 'xylophone',
        ambient: 'notes',
        splash: 'notes',
        highlightColor: '#f7d95c',
        stickers: ['cassette', 'ipod', 'keyboard', 'guitar', 'vinyl', 'mic'],
        palette: ['#f5d24c', '#7cb3f5', '#b492ee', '#85d182', '#f391a8', '#f5a15b'],
      },
      {
        startRatio: 0.22,
        shortLabel: '彩色小鼓',
        label: '节奏段 · 彩色小鼓阵',
        bg: [245, 240, 226],
        obstacleType: 'drum',
        ambient: 'notes',
        splash: 'ripple',
        highlightColor: '#f7d95c',
        stickers: ['mic', 'balloon', 'radio', 'keyboard', 'guitar', 'cassette'],
        palette: ['#f093a8', '#7cb3f5', '#f7cf54', '#b492ee', '#85d182', '#f5a15b'],
      },
      {
        startRatio: 0.42,
        shortLabel: '小黄花',
        label: '田野与小黄花',
        bg: [247, 241, 217],
        obstacleType: 'flower',
        ambient: 'petals',
        splash: 'petals',
        highlightColor: '#f7d95c',
        stickers: ['flowerBunch', 'paperPlane', 'pinwheel', 'mic'],
        palette: ['#f7d44c', '#f5c538', '#fae06b'],
      },
      {
        startRatio: 0.60,
        shortLabel: '雨云彩伞',
        label: '阵雨 · 云朵与彩伞',
        bg: [212, 221, 232],
        obstacleType: 'cloud',
        secondaryType: 'umbrella',
        secondarySplit: 0.72,
        ambient: 'rain',
        splash: 'droplets',
        highlightColor: '#9ac5ee',
        stickers: ['rainCloud', 'rainWindow', 'rainBoots', 'wind'],
        palette: ['#f2994a', '#ffffff', '#77d185', '#f7d452', '#d97fa3'],
      },
      {
        startRatio: 0.84,
        shortLabel: '粉红心事',
        label: '尾声 · 粉红爱心',
        bg: [245, 230, 235],
        obstacleType: 'heart',
        ambient: 'hearts',
        splash: 'hearts',
        highlightColor: '#f2adc0',
        stickers: ['rainWindow', 'wind', 'rainBoots', 'paperPlane'],
        palette: ['#f497b2', '#e24c48', '#f6afc4'],
      },
    ],
  },

  'starlight-candy': {
    id: 'starlight-candy',
    visualFamily: 'pastel',
    parallaxStyle: 'warm-meadow',
    name: 'Starlight Candy · 梦幻糖果',
    titleHighlight: '#9ee0d5',
    endingSubtitle: 'Marble Music Studio · Starlight Candy',
    marbleColors: { base: '#6f4de6', light: '#c3b2ff', deep: '#39218c', stripe: '#ffffff' },
    lyricDriven: false,
    chapters: [
      {
        startRatio: 0.0,
        shortLabel: '糖果琴键',
        label: '糖果琴键 · 晴空开场',
        bg: [236, 243, 251],
        obstacleType: 'xylophone',
        ambient: 'notes',
        splash: 'notes',
        highlightColor: '#9dd6fa',
        stickers: ['ipod', 'vinyl', 'keyboard', 'balloon', 'paperPlane'],
        palette: ['#76b8ff', '#a892ff', '#ff94b8', '#6ee0c0', '#ffd066'],
      },
      {
        startRatio: 0.28,
        shortLabel: '梦幻鼓点',
        label: '梦幻鼓点 · 律动加速',
        bg: [235, 231, 249],
        obstacleType: 'drum',
        ambient: 'sparkles',
        splash: 'ripple',
        highlightColor: '#c4b1fa',
        stickers: ['mic', 'cassette', 'radio', 'pinwheel', 'balloon'],
        palette: ['#ff8fb3', '#7cc0ff', '#a991ff', '#71dfbf', '#ffca63'],
      },
      {
        startRatio: 0.56,
        shortLabel: '云端漫游',
        label: '云端漫游 · 棉花糖雨',
        bg: [223, 241, 238],
        obstacleType: 'cloud',
        secondaryType: 'umbrella',
        secondarySplit: 0.69,
        ambient: 'rain',
        splash: 'droplets',
        highlightColor: '#86decb',
        stickers: ['rainCloud', 'wind', 'paperPlane', 'balloon'],
        palette: ['#7adbc5', '#ffffff', '#8abfff', '#ffa0be', '#ffd26b'],
      },
      {
        startRatio: 0.80,
        shortLabel: '心动终章',
        label: '心动终章 · 樱桃派对',
        bg: [251, 233, 241],
        obstacleType: 'heart',
        ambient: 'hearts',
        splash: 'hearts',
        highlightColor: '#f7a6c1',
        stickers: ['flowerBunch', 'pinwheel', 'balloon', 'vinyl'],
        palette: ['#ff85ad', '#ff577f', '#ffa8c5', '#b194ff'],
      },
    ],
  },

  'ink-porcelain': {
    id: 'ink-porcelain',
    visualFamily: 'porcelain',
    parallaxStyle: 'ink-hills',
    sealChar: '青',
    name: 'Ink & Porcelain · 釉面山水',
    titleHighlight: '#8cb7df',
    karaokeColor: '#1d529e',
    bridgeRailColor: '#1e3556',
    endingHighlight: '#8bb8dc',
    endingSubtitle: '青花釉色 · 弹珠乐谱手账',
    endingAccentType: 'seal',
    endingVeilColor: '#f2f6f8',
    marbleColors: { base: '#245294', light: '#a3c8eb', deep: '#142f5c', stripe: '#fbf9f3' },
    lyricDriven: true,
    introCue: {
      key: 'intro',
      startTime: 0,
      shortLabel: '前奏古筝',
      label: '序章 · 古筝玉码与青花宣纸',
      bg: [244, 241, 232],
      obstacleType: 'porcelainBar',
      ambient: 'inkPetals',
      splash: 'inkSplash',
      highlightColor: '#8cb7df',
      stickers: ['guzheng', 'porcelainVase', 'calligraphyBrush', 'foldingFan', 'cinnabarSeal'],
      heroStickers: ['guzheng', 'porcelainVase'],
      palette: ['#2b5ea3', '#4e84c4', '#7eaad8', '#c6ddf2', '#e9f2fa'],
      isInterlude: false,
    },
    interludeCue: {
      shortLabel: '古筝间奏',
      label: '间奏 · 松烟五线谱与古筝青瓷',
      bg: [243, 240, 231],
      obstacleType: 'porcelainBar',
      ambient: 'inkPetals',
      splash: 'inkSplash',
      highlightColor: '#8bb8dc',
      stickers: ['guzheng', 'porcelainVase', 'foldingFan', 'jiangnanBridge', 'cinnabarSeal', 'calligraphyBrush'],
      heroStickers: ['guzheng', 'cinnabarSeal'],
      palette: ['#2b5ea3', '#4e84c4', '#7eaad8', '#c6ddf2', '#e9f2fa'],
    },
    outroCue: {
      shortLabel: '古筝尾声',
      label: '尾声 · 古筝余韵与朱砂落款',
      bg: [243, 240, 232],
      obstacleType: 'porcelainBar',
      ambient: 'inkPetals',
      splash: 'inkSplash',
      highlightColor: '#8cb7df',
      stickers: ['guzheng', 'cinnabarSeal', 'porcelainVase', 'calligraphyBrush', 'foldingFan'],
      heroStickers: ['cinnabarSeal', 'guzheng'],
      palette: ['#2b5ea3', '#4e84c4', '#7eaad8', '#c6ddf2', '#e9f2fa'],
    },
    chapters: [
      {
        startRatio: 0.0,
        shortLabel: '青花釉色',
        label: '序章 · 素瓷与古筝',
        bg: [244, 241, 232],
        obstacleType: 'porcelainBar',
        ambient: 'inkPetals',
        splash: 'inkSplash',
        highlightColor: '#8cb7df',
        stickers: ['guzheng', 'porcelainVase', 'calligraphyBrush', 'foldingFan', 'cinnabarSeal'],
        palette: ['#2b5ea3', '#4e84c4', '#7eaad8', '#c6ddf2'],
      },
      {
        startRatio: 0.28,
        shortLabel: '烟雨江南',
        label: '中章 · 细雨与油纸伞',
        bg: [214, 228, 234],
        obstacleType: 'oilUmbrella',
        ambient: 'mistRain',
        splash: 'droplets',
        highlightColor: '#7eb2d9',
        stickers: ['oilPaperUmbrella', 'jiangnanBridge', 'porcelainVase', 'foldingFan', 'cinnabarSeal'],
        palette: ['#3568ad', '#6c9dd0', '#a9cce9', '#e5f0f9'],
      },
      {
        startRatio: 0.56,
        shortLabel: '水月清风',
        label: '转折 · 孤月与琼楼',
        bg: [218, 227, 239],
        obstacleType: 'moon',
        ambient: 'inkPetals',
        splash: 'inkSplash',
        highlightColor: '#a8c2e0',
        stickers: ['moonLantern', 'jiangnanBridge', 'porcelainVase', 'foldingFan', 'cinnabarSeal'],
        palette: ['#f5df98', '#f8e6ac', '#eed282', '#f9ecc0'],
      },
      {
        startRatio: 0.78,
        shortLabel: '锦鲤朱印',
        label: '终章 · 锦鲤瓷盘与落款',
        bg: [218, 229, 238],
        obstacleType: 'porcelain',
        ambient: 'inkPetals',
        splash: 'inkSplash',
        highlightColor: '#8ab7dc',
        stickers: ['porcelainVase', 'cinnabarSeal', 'moonLantern', 'foldingFan', 'peonyBlossom'],
        palette: ['#245496', '#4a7ec0', '#8bb6df', '#dceaf7'],
      },
    ],
  },

  'moonlit-nocturne': {
    id: 'moonlit-nocturne',
    visualFamily: 'nocturne',
    parallaxStyle: 'warm-meadow',
    sealChar: '月',
    name: 'Moonlit Nocturne · 月光琴键手账',
    titleHighlight: '#b9c6e4',
    karaokeColor: '#8f2438',
    bridgeRailColor: '#252d44',
    endingHighlight: '#c6b4da',
    endingSubtitle: 'Moonlit Piano · Marble Music Studio',
    endingAccentType: 'heart',
    endingVeilColor: '#f2f0f5',
    marbleColors: { base: '#24355c', light: '#99b4e5', deep: '#131d38', stripe: '#faf7f0' },
    lyricDriven: true,
    introCue: {
      key: 'noc_intro',
      startTime: 0,
      shortLabel: '古典前奏',
      label: '序章 · 古典乐谱与轻落琴键',
      bg: [241, 237, 229],
      obstacleType: 'chopinKey',
      ambient: 'notes',
      splash: 'notes',
      highlightColor: '#c3cde4',
      stickers: ['chopinScore', 'keyboard', 'vinyl', 'whiteRose', 'nocturneLeaf'],
      heroStickers: ['chopinScore', 'keyboard'],
      palette: ['#1f2740', '#2d3b5c', '#4b362f', '#5c2435', '#344466'],
      isInterlude: false,
    },
    interludeCue: {
      shortLabel: '月光间奏',
      label: '间奏 · 月光五线谱与黑白琴键',
      bg: [224, 230, 242],
      obstacleType: 'chopinKey',
      ambient: 'sparkles',
      splash: 'notes',
      highlightColor: '#b7c7e8',
      stickers: ['keyboard', 'chopinScore', 'moonLantern', 'whiteRose', 'vinyl'],
      heroStickers: ['moonLantern', 'keyboard'],
      palette: ['#1f2740', '#2d3b5c', '#4b362f', '#5c2435', '#344466'],
    },
    outroCue: {
      shortLabel: '月光尾声',
      label: '尾声 · 白玫瑰与钢琴余韵',
      bg: [236, 233, 239],
      obstacleType: 'moon',
      ambient: 'sparkles',
      splash: 'notes',
      highlightColor: '#c2b8de',
      stickers: ['whiteRose', 'chopinScore', 'waxSealRose', 'moonLantern', 'keyboard'],
      heroStickers: ['whiteRose', 'waxSealRose'],
      palette: ['#f0d68e', '#e8c97a', '#f5dfa2', '#e0be6c'],
    },
    chapters: [
      {
        startRatio: 0.0,
        shortLabel: '古典琴键',
        label: '序章 · 黑白琴键与乐谱',
        bg: [241, 237, 229],
        obstacleType: 'chopinKey',
        ambient: 'notes',
        splash: 'notes',
        highlightColor: '#c3cde4',
        stickers: ['chopinScore', 'keyboard', 'vinyl', 'whiteRose', 'nocturneLeaf'],
        palette: ['#1f2740', '#2d3b5c', '#4b362f', '#5c2435', '#344466'],
      },
      {
        startRatio: 0.30,
        shortLabel: '夜风细雨',
        label: '中章 · 夜风与暮色雨伞',
        bg: [218, 225, 237],
        obstacleType: 'nocturneUmbrella',
        ambient: 'mistRain',
        splash: 'droplets',
        highlightColor: '#adc0dd',
        stickers: ['nocturneWindow', 'nocturneBreeze', 'nocturneCloud', 'nocturneLeaf', 'whiteRose'],
        palette: ['#253352', '#3a4e78', '#6b2236', '#4a5f88', '#2e3e61'],
      },
      {
        startRatio: 0.62,
        shortLabel: '月光奏鸣',
        label: '高潮 · 月光与金色微尘',
        bg: [219, 227, 241],
        obstacleType: 'moon',
        ambient: 'sparkles',
        splash: 'notes',
        highlightColor: '#b3c6e8',
        stickers: ['moonLantern', 'keyboard', 'chopinScore', 'whiteRose', 'nocturneWindow'],
        palette: ['#f0d68e', '#e8c97a', '#f5dfa2', '#e0be6c'],
      },
      {
        startRatio: 0.84,
        shortLabel: '蜡封情书',
        label: '终章 · 暖红心跳与蜡封情书',
        bg: [237, 231, 233],
        obstacleType: 'heart',
        ambient: 'hearts',
        splash: 'hearts',
        highlightColor: '#d9b5bf',
        stickers: ['waxSealRose', 'whiteRose', 'chopinScore', 'keyboard'],
        palette: ['#8a1c34', '#a62a44', '#6d172c', '#9c364c'],
      },
    ],
  },

  'midnight-crystal': {
    id: 'midnight-crystal',
    visualFamily: 'crystal',
    parallaxStyle: 'warm-meadow',
    sealChar: '晶',
    name: 'Midnight Crystal · 暗夜水晶',
    titleHighlight: '#8cc8f8',
    karaokeColor: '#d62256',
    endingSubtitle: 'Midnight Crystal · Marble Music Studio',
    marbleColors: { base: '#2c5fd6', light: '#99d4ff', deep: '#122248', stripe: '#f5f9ff' },
    lyricDriven: false,
    chapters: [
      {
        startRatio: 0.0,
        shortLabel: '暗夜序幕',
        label: '序幕 · 水晶棱镜',
        bg: [224, 231, 242],
        obstacleType: 'chopinKey',
        ambient: 'sparkles',
        splash: 'notes',
        highlightColor: '#9ec8f2',
        stickers: ['keyboard', 'vinyl', 'moonLantern'],
        palette: ['#24355c', '#3c6ea8', '#79b8f8', '#b492f0'],
      },
      {
        startRatio: 0.5,
        shortLabel: '碎晶高潮',
        label: '高潮 · 绯红折射',
        bg: [235, 224, 232],
        obstacleType: 'heart',
        ambient: 'sparkles',
        splash: 'sparkles',
        highlightColor: '#e6a8ba',
        stickers: ['waxSealRose', 'whiteRose', 'moonLantern'],
        palette: ['#8a1c34', '#d62256', '#3a4e78', '#ffd296'],
      },
    ],
  },
};

/** Generic Nocturne lyric-cue rules (bilingual EN + ZH poetic motifs, zero commercial lyrics). */
const NOCTURNE_CUE_RULES = [
  {
    key: 'noc_moonlight',
    match: /月光|明月|月色|moonlight|moon/i,
    shortLabel: '月光独奏',
    label: '意象 · 月光下的独奏',
    bg: [219, 227, 241],
    obstacleType: 'moon',
    ambient: 'sparkles',
    splash: 'notes',
    highlightColor: '#b2c5e8',
    stickers: ['moonLantern', 'keyboard', 'chopinScore', 'nocturneWindow', 'whiteRose'],
    heroStickers: ['moonLantern', 'keyboard'],
    palette: ['#f0d68e', '#e8c97a', '#f5dfa2', '#e0be6c'],
  },
  {
    key: 'noc_piano',
    match: /钢琴|琴键|乐谱|旋律|piano|nocturne|keys|melody|chord/i,
    shortLabel: '古典琴键',
    label: '意象 · 黑白琴键与古典乐谱',
    bg: [244, 240, 232],
    obstacleType: 'chopinKey',
    ambient: 'notes',
    splash: 'notes',
    highlightColor: '#c3cde4',
    stickers: ['keyboard', 'chopinScore', 'vinyl', 'whiteRose', 'nocturneLeaf'],
    heroStickers: ['chopinScore', 'whiteRose'],
    palette: ['#1f2740', '#2d3b5c', '#4b362f', '#5c2435', '#344466'],
  },
  {
    key: 'noc_rose',
    match: /玫瑰|花瓣|凋零|孤单|rose|petal|bloom|solitude/i,
    shortLabel: '白瓷玫瑰',
    label: '意象 · 静谧白玫瑰',
    bg: [236, 233, 236],
    obstacleType: 'peony',
    ambient: 'peonyPetals',
    splash: 'peonyPetals',
    highlightColor: '#d4c0cb',
    stickers: ['whiteRose', 'nocturneLeaf', 'waxSealRose', 'nocturneWindow', 'chopinScore'],
    heroStickers: ['whiteRose', 'nocturneLeaf'],
    palette: ['#f2ebed', '#e4d5da', '#f7f2f3', '#d9c5cc'],
  },
  {
    key: 'noc_heart',
    match: /心跳|温热|思念|爱情|heart|love|warmth|memory/i,
    shortLabel: '绯红印记',
    label: '意象 · 心跳与蜡封情书',
    bg: [228, 219, 223],
    obstacleType: 'heart',
    ambient: 'hearts',
    splash: 'hearts',
    highlightColor: '#d9b5bf',
    stickers: ['waxSealRose', 'whiteRose', 'chopinScore', 'nocturneLeaf'],
    heroStickers: ['waxSealRose', 'whiteRose'],
    palette: ['#8a1c34', '#a62a44', '#6d172c', '#9c364c'],
  },
  {
    key: 'noc_wind_rain',
    match: /夜风|细雨|夜色|泪|屋檐|wind|rain|night|midnight|shadow/i,
    shortLabel: '夜风细雨',
    label: '意象 · 夜风与暮色细雨',
    bg: [204, 215, 231],
    obstacleType: 'nocturneUmbrella',
    ambient: 'mistRain',
    splash: 'droplets',
    highlightColor: '#adc0dd',
    stickers: ['nocturneBreeze', 'nocturneWindow', 'nocturneLeaf', 'nocturneCloud', 'whiteRose'],
    heroStickers: ['nocturneBreeze', 'nocturneWindow'],
    palette: ['#253352', '#3a4e78', '#6b2236', '#4a5f88', '#2e3e61'],
  },
];

THEMES['moonlit-nocturne'].cueRules = NOCTURNE_CUE_RULES;

/** Generic East-Asian ink & porcelain cue rules (classical poetry & nature motifs). */
const INK_PORCELAIN_CUE_RULES = [
  {
    key: 'ink_moon',
    match: /明月|月光|月色|月有|婵娟|蟾宫|琼楼|玉宇|moon/i,
    shortLabel: '明月玉宇',
    label: '意象 · 明月清辉与琼楼玉宇',
    bg: [218, 227, 239],
    obstacleType: 'moon',
    ambient: 'inkPetals',
    splash: 'inkSplash',
    highlightColor: '#a8c2e0',
    stickers: ['moonLantern', 'jiangnanBridge', 'porcelainVase', 'foldingFan', 'cinnabarSeal'],
    heroStickers: ['moonLantern', 'jiangnanBridge'],
    palette: ['#f5df98', '#f8e6ac', '#eed282', '#f9ecc0'],
  },
  {
    key: 'ink_rain',
    match: /烟雨|细雨|骤雨|江南|纸伞|轻舟|rain|mist/i,
    shortLabel: '江南烟雨',
    label: '意象 · 烟雨楼台与油纸伞',
    bg: [214, 228, 234],
    obstacleType: 'oilUmbrella',
    ambient: 'mistRain',
    splash: 'droplets',
    highlightColor: '#7eb2d9',
    stickers: ['oilPaperUmbrella', 'jiangnanBridge', 'porcelainVase', 'foldingFan', 'cinnabarSeal', 'guzheng'],
    heroStickers: ['oilPaperUmbrella', 'jiangnanBridge'],
    palette: ['#396eb3', '#5c8ec8', '#8eb6de', '#dceaf7'],
  },
  {
    key: 'ink_lotus',
    match: /荷|莲|芭蕉|青竹|翠微|竹林|lotus|bamboo/i,
    shortLabel: '荷风竹露',
    label: '意象 · 青荷绿竹与细雨',
    bg: [213, 227, 222],
    obstacleType: 'lotus',
    ambient: 'mistRain',
    splash: 'droplets',
    highlightColor: '#7fb8a6',
    stickers: ['bananaLeaf', 'oilPaperUmbrella', 'jiangnanBridge', 'incenseBurner', 'porcelainVase'],
    heroStickers: ['bananaLeaf', 'jiangnanBridge'],
    palette: ['#589e82', '#6db195', '#4c8e74', '#79bca0'],
  },
  {
    key: 'ink_koi',
    match: /锦鲤|清波|江水|碧波|把酒|杯|koi|river|wine/i,
    shortLabel: '碧波青盏',
    label: '意象 · 青花玉盏与游鱼',
    bg: [236, 243, 247],
    obstacleType: 'koiBowl',
    ambient: 'inkPetals',
    splash: 'inkSplash',
    highlightColor: '#7eb2dc',
    stickers: ['koiFish', 'porcelainVase', 'cinnabarSeal', 'guzheng', 'calligraphyBrush'],
    heroStickers: ['koiFish', 'porcelainVase'],
    palette: ['#dceaf7', '#b9d4ec', '#8cb7de', '#e8f3fb'],
  },
  {
    key: 'ink_peony',
    match: /牡丹|花开|朱阁|绮户|人长久|团圆|blossom|peony/i,
    shortLabel: '花好月圆',
    label: '意象 · 釉色牡丹与人间清欢',
    bg: [247, 239, 237],
    obstacleType: 'peony',
    ambient: 'peonyPetals',
    splash: 'peonyPetals',
    highlightColor: '#e6aab8',
    stickers: ['peonyBlossom', 'porcelainVase', 'foldingFan', 'incenseBurner', 'cinnabarSeal'],
    heroStickers: ['peonyBlossom', 'porcelainVase'],
    palette: ['#f0b2c2', '#e594a8', '#f6cbd6', '#dca5b8'],
  },
  {
    key: 'ink_fan',
    match: /清风|乘风|山水|泼墨|起舞|清影|宣纸|檀香|wind|ink|dance/i,
    shortLabel: '乘风起舞',
    label: '意象 · 泼墨折扇与清风起舞',
    bg: [223, 229, 235],
    obstacleType: 'fan',
    ambient: 'inkPetals',
    splash: 'inkSplash',
    highlightColor: '#8aa8c4',
    stickers: ['jiangnanBridge', 'foldingFan', 'calligraphyBrush', 'oilPaperUmbrella', 'cinnabarSeal'],
    heroStickers: ['foldingFan', 'jiangnanBridge'],
    palette: ['#3c6ea8', '#6893c4', '#94b5d9', '#dce7f3'],
  },
  {
    key: 'ink_porcelain',
    match: /青天|青花|古筝|千里|人间|瓷|porcelain/i,
    shortLabel: '青瓷玉盘',
    label: '意象 · 传世青瓷与古筝',
    bg: [239, 243, 247],
    obstacleType: 'porcelain',
    ambient: 'inkPetals',
    splash: 'inkSplash',
    highlightColor: '#86b5dc',
    stickers: ['porcelainVase', 'cinnabarSeal', 'calligraphyBrush', 'peonyBlossom', 'guzheng', 'foldingFan'],
    heroStickers: ['porcelainVase', 'cinnabarSeal'],
    palette: ['#e8f1fa', '#d6e5f5', '#c3d9f0', '#eff5fb'],
  },
];

THEMES['ink-porcelain'].cueRules = INK_PORCELAIN_CUE_RULES;

/** Generic Botanical Summer cue rules (bilingual EN + ZH nature & journal motifs). */
const BOTANICAL_CUE_RULES = [
  {
    key: 'butterfly',
    match: /蝴蝶|纷飞|羽翼|butterfly|wings|flutter/i,
    shortLabel: '窗台蝴蝶',
    label: '意象 · 蝴蝶纷飞',
    bg: [230, 237, 250],
    obstacleType: 'butterfly',
    ambient: 'butterflies',
    splash: 'sparkles',
    highlightColor: '#b4c9f7',
    stickers: ['butterfly', 'rainWindow', 'windChime', 'paperPlane'],
    heroStickers: ['butterfly', 'rainWindow'],
    palette: ['#79b8f8', '#a995f5', '#f7b2c8', '#7dd8c9', '#f7cf62'],
  },
  {
    key: 'love_heart',
    match: /心动|温柔|爱你|喜欢|思念|heart|love|forever|tender/i,
    shortLabel: '温柔心动',
    label: '意象 · 樱桃粉红爱心',
    bg: [247, 231, 238],
    obstacleType: 'heart',
    ambient: 'hearts',
    splash: 'hearts',
    highlightColor: '#f4adc1',
    stickers: ['butterfly', 'flowerBunch', 'paperPlane', 'pencil', 'windChime'],
    heroStickers: ['butterfly', 'pencil'],
    palette: ['#f595b1', '#e85252', '#f7afc5', '#f27894'],
  },
  {
    key: 'strawberry',
    match: /草莓|甜|莓果|strawberry|berry|sweet/i,
    shortLabel: '鲜艳草莓',
    label: '意象 · 暖阳草莓',
    bg: [250, 236, 230],
    obstacleType: 'strawberry',
    ambient: 'sparkles',
    splash: 'berries',
    highlightColor: '#f7a8b5',
    stickers: ['strawberry', 'cat', 'balloon', 'pinwheel', 'flowerBunch', 'windChime', 'paperPlane'],
    heroStickers: ['strawberry', 'cat'],
    palette: ['#ee4b57', '#f56c78', '#f25764'],
  },
  {
    key: 'flower_meadow',
    match: /稻穗|稻香|花海|小黄花|花香|晚霞|meadow|flower|golden|sunset|wheat/i,
    shortLabel: '麦浪花海',
    label: '意象 · 金色麦浪与小黄花',
    bg: [248, 241, 215],
    obstacleType: 'flower',
    ambient: 'petals',
    splash: 'petals',
    highlightColor: '#f8d75e',
    stickers: ['wheat', 'flowerBunch', 'sparrow', 'pinwheel', 'wind'],
    heroStickers: ['wheat', 'flowerBunch'],
    palette: ['#f9d857', '#f7ca42', '#fae272'],
  },
  {
    key: 'fallen_leaves',
    match: /落叶|枫叶|秋风|autumn|leaves|maple/i,
    shortLabel: '风吹落叶',
    label: '意象 · 落叶与彩伞',
    bg: [216, 224, 234],
    obstacleType: 'umbrella',
    ambient: 'maple',
    splash: 'droplets',
    highlightColor: '#a6c6e8',
    stickers: ['mapleLeaf', 'rainWindow', 'rainBoots', 'wind', 'rainCloud', 'paperPlane', 'windChime'],
    heroStickers: ['mapleLeaf', 'rainWindow'],
    palette: ['#f2964b', '#e86f51', '#f7cf54', '#ffffff', '#79c987'],
  },
  {
    key: 'rain_cloud',
    match: /云起|乌云|云朵|cloud|mist|sky/i,
    shortLabel: '漫步云端',
    label: '意象 · 云朵与阵雨',
    bg: [214, 224, 236],
    obstacleType: 'cloud',
    ambient: 'rain',
    splash: 'droplets',
    highlightColor: '#9bc6f2',
    stickers: ['rainCloud', 'rainWindow', 'rainBoots', 'wind', 'mapleLeaf', 'paperPlane', 'windChime'],
    heroStickers: ['rainCloud', 'rainWindow'],
    palette: ['#eef4fa', '#dce8f5', '#ffffff'],
  },
  {
    key: 'rain_umbrella',
    match: /落雨|雨滴|雨水|雨伞|下雨|rain|umbrella|shower|drizzle/i,
    shortLabel: '细雨彩伞',
    label: '意象 · 漫天细雨与彩伞',
    bg: [215, 224, 237],
    obstacleType: 'umbrella',
    ambient: 'rain',
    splash: 'droplets',
    highlightColor: '#9ec8f2',
    stickers: ['rainBoots', 'rainWindow', 'mapleLeaf', 'rainCloud', 'wind', 'pencil', 'paperPlane'],
    heroStickers: ['rainBoots', 'rainWindow'],
    palette: ['#f59b4c', '#ffffff', '#74d182', '#f7d354', '#e88eb2', '#82baf5'],
  },
  {
    key: 'rhythm_drum',
    match: /蝉鸣|猫咪|午后|吉他|节奏|guitar|rhythm|drum|afternoon|cat/i,
    shortLabel: '午后手鼓',
    label: '意象 · 午后微风与手鼓',
    bg: [249, 238, 220],
    obstacleType: 'drum',
    ambient: 'notes',
    splash: 'ripple',
    highlightColor: '#f7c862',
    stickers: ['saury', 'cat', 'radio', 'balloon', 'sparrow'],
    heroStickers: ['saury', 'cat'],
    palette: ['#f296ab', '#7ab6f2', '#f7cf57', '#92d487', '#b697ee', '#f6a760'],
  },
  {
    key: 'journal_keys',
    match: /手账|纸页|风铃|铅笔|旋律|夏天|微风|summer|breeze|journal|melody|chime/i,
    shortLabel: '夏日手账',
    label: '意象 · 夏日风铃与手账琴键',
    bg: [248, 242, 222],
    obstacleType: 'xylophone',
    ambient: 'notes',
    splash: 'notes',
    highlightColor: '#f8d75e',
    stickers: ['sparrow', 'windChime', 'guitar', 'pencil', 'keyboard'],
    heroStickers: ['sparrow', 'windChime'],
    palette: ['#72b0f6', '#f7cf54', '#f292a6', '#88d27d', '#b796f0', '#f6a35e'],
  },
];

THEMES['botanical-summer'].cueRules = BOTANICAL_CUE_RULES;
THEMES['sunny-campus'].cueRules = BOTANICAL_CUE_RULES;

const THEME_ALIASES = Object.freeze({
  summer: 'botanical-summer',
  botanical: 'botanical-summer',
  sunny: 'sunny-campus',
  porcelain: 'ink-porcelain',
  ink: 'ink-porcelain',
  nocturne: 'moonlit-nocturne',
  piano: 'moonlit-nocturne',
  starlight: 'starlight-candy',
  candy: 'starlight-candy',
  crystal: 'midnight-crystal',
});

function compileCueRules(rules) {
  if (!Array.isArray(rules)) return null;
  return rules.map((r) => {
    if (r.match instanceof RegExp) return r;
    const pat = typeof r.matchPattern === 'string'
      ? r.matchPattern.trim()
      : (typeof r.match === 'string' ? r.match.trim() : '');
    if (!pat) {
      return { ...r, match: /(?!)/ };
    }
    try {
      return {
        ...r,
        match: new RegExp(pat, r.matchFlags || 'i'),
      };
    } catch (err) {
      console.warn(`[Theme] Ignoring invalid cueRule regex "${pat}": ${err?.message || err}`);
      return { ...r, match: /(?!)/ };
    }
  });
}

/**
 * Resolve a built-in generic theme, optionally merged with a declarative per-song
 * `theme.json` override loaded from a private vault or custom song folder.
 */
export function getTheme(themeId, themeOverride = null) {
  const baseKey = themeOverride?.extends || themeId || 'botanical-summer';
  const canonical = THEME_ALIASES[baseKey] || baseKey;
  const base = THEMES[canonical] || THEMES['botanical-summer'];
  if (!themeOverride || typeof themeOverride !== 'object') {
    return base;
  }
  const merged = {
    ...base,
    ...themeOverride,
    id: themeOverride.id || base.id,
    visualFamily: themeOverride.visualFamily || base.visualFamily,
    parallaxStyle: themeOverride.parallaxStyle || base.parallaxStyle,
    marbleColors: themeOverride.marbleColors ? { ...base.marbleColors, ...themeOverride.marbleColors } : base.marbleColors,
    chapters: Array.isArray(themeOverride.chapters) ? themeOverride.chapters : base.chapters,
  };
  if (Array.isArray(themeOverride.cueRules)) {
    merged.cueRules = compileCueRules(themeOverride.cueRules);
  }
  return merged;
}

export function listThemes() {
  return Object.values(THEMES);
}

/**
 * Build an exact-second storyboard cue timeline from the song's real LRC lyrics.
 * Automatically inserts a warm intro cue and mid-song interlude cues (with staff bridges!).
 */
export function buildStoryboardCues(theme, lyrics = [], duration = 60) {
  const creditRe = /^(词|曲|编曲|作词|作曲|制作人|混音|和声|吉他|弦乐|Lyrics|Music|Arranged|Produced)[:：]/i;
  const sungLyrics = (lyrics || []).filter(
    (l) => l.time >= 1.5 && l.text && !creditRe.test(l.text.trim())
  );

  // If theme isn't lyric-driven or no lyrics exist, map percentage chapters to seconds
  if (!theme.lyricDriven || sungLyrics.length < 3) {
    return theme.chapters.map((ch) => ({
      ...ch,
      startTime: ch.startRatio * duration,
      key: ch.shortLabel || ch.label,
      isInterlude: false,
    }));
  }

  const cueRules = theme.cueRules || BOTANICAL_CUE_RULES;
  const cues = [];
  // 1. Opening intro cue (0s until first sung lyric)
  cues.push(
    theme.introCue
      ? { ...theme.introCue, startTime: 0, isInterlude: false }
      : {
          key: 'intro',
          startTime: 0,
          shortLabel: '前奏风铃',
          label: '序章 · 夏日风铃与五线谱',
          bg: [246, 240, 223],
          obstacleType: 'xylophone',
          ambient: 'notes',
          splash: 'notes',
          highlightColor: '#f8d75e',
          stickers: ['windChime', 'guitar', 'cassette', 'mic', 'vinyl'],
          heroStickers: ['windChime', 'guitar'],
          palette: ['#6ca9f5', '#f5c84c', '#f38c9e', '#8bd17c', '#b492f0', '#f5a15b'],
          isInterlude: false,
        }
  );

  for (let i = 0; i < sungLyrics.length; i++) {
    const ly = sungLyrics[i];
    const matched = cueRules.find((rule) => rule.match.test(ly.text));
    if (matched) {
      const prevCue = cues[cues.length - 1];
      const cueTime = Math.max(0.5, ly.time - 0.35);
      if (!prevCue || prevCue.key !== matched.key) {
        cues.push({
          ...matched,
          startTime: cueTime,
          isInterlude: false,
        });
      }
    }

    // Detect long instrumental interlude gaps (> 14s between consecutive lyrics)
    if (i + 1 < sungLyrics.length) {
      const gap = sungLyrics[i + 1].time - ly.time;
      if (gap > 14.0) {
        const interludeStart = ly.time + 5.4;
        const interBase = theme.interludeCue || {
          shortLabel: '轻快间奏',
          label: '间奏 · 五线谱滑轨与琴键',
          bg: [246, 238, 219],
          obstacleType: 'xylophone',
          ambient: 'notes',
          splash: 'notes',
          highlightColor: '#f5d262',
          stickers: ['vinyl', 'guitar', 'windChime', 'keyboard', 'butterfly', 'paperPlane'],
          heroStickers: ['vinyl', 'windChime'],
          palette: ['#f5c84c', '#77b4f5', '#f38fa6', '#86d17d', '#b492f0', '#f5a15b'],
        };
        cues.push({
          ...interBase,
          key: `interlude_${i}`,
          startTime: interludeStart,
          isInterlude: true,
        });
      }
    }
  }

  // Instrumental outro bookend
  if (theme.outroCue && sungLyrics.length > 0) {
    const lastSung = sungLyrics[sungLyrics.length - 1];
    if (duration - lastSung.time > 14.0) {
      cues.push({
        ...theme.outroCue,
        key: 'outro_bookend',
        startTime: lastSung.time + 3.0,
        isInterlude: false,
      });
    }
  }

  cues.sort((a, b) => a.startTime - b.startTime);
  return cues;
}

/**
 * Sample active visual cue & silky-smooth interpolated RGB background at exact timestamp `time`.
 */
export function sampleStoryboardAtTime(cues, time) {
  if (!cues || cues.length === 0) {
    return {
      chapterIndex: 0,
      chapter: THEMES['botanical-summer'].chapters[0],
      obstacleType: 'xylophone',
      bgRgb: [246, 240, 223],
      bgCss: 'rgb(246, 240, 223)',
    };
  }

  let idx = 0;
  for (let i = 0; i < cues.length; i++) {
    if (time >= cues[i].startTime) idx = i;
    else break;
  }

  const current = cues[idx];
  const next = cues[Math.min(cues.length - 1, idx + 1)];

  // Smooth 1.4-second color crossfade right around each cue boundary
  let bg = current.bg;
  if (next !== current) {
    const transStart = next.startTime - 0.9;
    const transEnd = next.startTime + 0.5;
    if (time > transStart) {
      const u = Math.max(0, Math.min(1, (time - transStart) / (transEnd - transStart)));
      const smooth = u * u * (3 - 2 * u);
      bg = [
        Math.round(current.bg[0] + (next.bg[0] - current.bg[0]) * smooth),
        Math.round(current.bg[1] + (next.bg[1] - current.bg[1]) * smooth),
        Math.round(current.bg[2] + (next.bg[2] - current.bg[2]) * smooth),
      ];
    }
  }

  let obstacleType = current.obstacleType;
  if (current.secondaryType && current.secondarySplit != null) {
    const endT = next !== current ? next.startTime : time + 30;
    const localRatio = (time - current.startTime) / Math.max(1, endT - current.startTime);
    if (localRatio >= 0.5) obstacleType = current.secondaryType;
  }

  return {
    chapterIndex: idx,
    chapter: current,
    obstacleType,
    bgRgb: bg,
    bgCss: `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`,
  };
}
