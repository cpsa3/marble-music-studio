/**
 * V14.6 Unified Template Archetype Registry (`M1`～`M6`) & GenerationProfile Contract (`modeRegistry.js`).
 *
 * Preserves ALL 6 mature, non-substitutable visual/spatial templates without over-merging distinct aesthetics,
 * while explicitly decoupling:
 *   1. `templateId` (`M1`..`M6`)  — spatial & gameplay archetype
 *   2. `craftTier`                — `graphic-25d` | `cycles-baked` | `cinema-optical` | `procedural-v7`
 *   3. `carrierType`              — extensible sound-carrier descriptor (default `marble`)
 */

import { resolveStageProfile } from './stageProfile.js';
import { getStylePack, getDefaultStyleForMode } from './styleRegistry.js';

export const TEMPLATE_ARCHETYPES = Object.freeze({
  M1: Object.freeze({
    id: 'M1',
    slug: 'graphic-journal-vertical',
    name: '竖落手账留白流',
    summary: '9:16 亮色纸面大留白 ＋ 可爱贴纸/瓷盘/白云 ＋ 路径内嵌手账歌词',
    defaultCarrier: 'marble',
    modes: Object.freeze(['vertical-cascade']),
  }),
  M2: Object.freeze({
    id: 'M2',
    slug: 'graphic-journal-horizontal',
    name: '横卷时间轴长卷',
    summary: '16:9 单向左→右推进 ＋ 方格纸视差远山 ＋ 横排节奏流',
    defaultCarrier: 'marble',
    modes: Object.freeze(['horizontal-runner']),
  }),
  M3: Object.freeze({
    id: 'M3',
    slug: 'terraced-stage',
    name: '阶梯立面剧场 / 影箱机关',
    summary: '左右折返阶梯下落 ＋ 可踩踏 3D 歌词活字块（含实体微缩影箱 S4 与立面声学机关墙 S2/S1）',
    defaultCarrier: 'marble',
    modes: Object.freeze(['paper-diorama', 'luminous-glass', 'ink-musicbox']),
  }),
  M4: Object.freeze({
    id: 'M4',
    slug: 'orbital-sanctuary',
    name: '俯视圆台星盘 / 水境',
    summary: '高空俯视对称圆台 ＋ 同心圆轨弹跳 ＋ 水镜焦散或星轨光网连线（S5 雨荷 / S8 浑天仪）',
    defaultCarrier: 'marble',
    modes: Object.freeze(['rain-lotus-mirror', 'orbital-astrolabe']),
  }),
  M5: Object.freeze({
    id: 'M5',
    slug: 'sky-coaster-roam',
    name: '开放式 3D 云海漫游',
    summary: '无人机跟飞穿梭云海 ＋ 脚下踩立体歌词方砖 ＋ 飞檐牌楼昼夜转场（S3 / 规划 S6）',
    defaultCarrier: 'marble',
    modes: Object.freeze(['coaster-3d']),
  }),
  M6: Object.freeze({
    id: 'M6',
    slug: 'kinetic-shatter-corridor',
    name: '封闭式高速碎晶长廊',
    summary: '高速纵深长廊 ＋ 多球真牛顿折线跳弹碎晶 ＋ 湿面 SSR 与 7× 快门动态模糊（S7）',
    defaultCarrier: 'marble',
    modes: Object.freeze(['cyber-voxel-coaster']),
  }),
});

export const DIRECTOR_MODES = Object.freeze({
  'vertical-cascade': Object.freeze({
    id: 'vertical-cascade',
    templateId: 'M1',
    craftTier: 'graphic-25d',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M1 · 经典竖落手账 (V5 基线)',
    description: '9:16 竖屏牛顿自由落体 + 24° 影棚斜俯视 + 嵌入式手账歌词卡',
    defaultAspect: '9:16',
    allowedAspects: Object.freeze(['9:16']),
    cameraRig: 'studio-oblique-24',
    lyricLayout: 'world-card',
    backdropStyle: 'paper-plain',
    physicsStrategy: 'vertical-cascade',
    rendererKind: 'wall-25d',
    gateProfile: 'vertical-cascade',
    lumaProfile: 'bright',
    allowedBackdropStyles: Object.freeze(['paper-plain', 'paper-grid']),
  }),
  'horizontal-runner': Object.freeze({
    id: 'horizontal-runner',
    templateId: 'M2',
    craftTier: 'graphic-25d',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M2 · 单向横滚长卷 (V6 横卷)',
    description: 'vx > 0 恒向单推 + 锯齿海拔弹射 + 2.5D 侧前视镜头 + 双层视差底纹 + 电影卡拉OK字幕',
    defaultAspect: '16:9',
    allowedAspects: Object.freeze(['16:9', '9:16']),
    cameraRig: 'side-follow-3d',
    lyricLayout: 'hud-karaoke',
    backdropStyle: 'parallax-journal',
    physicsStrategy: 'horizontal-runner',
    rendererKind: 'wall-25d',
    gateProfile: 'horizontal-runner',
    lumaProfile: 'bright',
    allowedBackdropStyles: Object.freeze(['parallax-journal', 'paper-grid', 'paper-plain']),
  }),
  'ink-musicbox': Object.freeze({
    id: 'ink-musicbox',
    templateId: 'M3',
    craftTier: 'procedural-v7',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M3 · 宋韵青花水墨机关墙 (S1 / V7.5)',
    description: '横扫开场 + 盘山左右梯度下降 + 古筝发光琴弦/可踩踏活字青花块 + 副歌水墨染色变身 + 一球裂双球',
    defaultAspect: '9:16',
    allowedAspects: Object.freeze(['9:16', '16:9']),
    cameraRig: 'terraced-28',
    lyricLayout: 'hud-karaoke',
    backdropStyle: 'ink-transform',
    physicsStrategy: 'terraced-cascade',
    rendererKind: 'ink-musicbox',
    gateProfile: 'terraced-v7',
    lumaProfile: 'mixed',
    allowedBackdropStyles: Object.freeze(['ink-transform']),
  }),
  'luminous-glass': Object.freeze({
    id: 'luminous-glass',
    templateId: 'M3',
    craftTier: 'procedural-v7',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M3 · 暗曜琉璃黑金机械匣 (S2 / V7.5)',
    description: '殿堂级黑金暗棚 + 3D 竖纹岩板实影墙 + 倒角烟熏光学水晶键 + 缎面黄铜共鸣管 + 陀飞轮钟摆编舞 + 克制微辉光',
    defaultAspect: '9:16',
    allowedAspects: Object.freeze(['9:16', '16:9']),
    cameraRig: 'atelier-macro-36',
    lyricLayout: 'hud-karaoke',
    backdropStyle: 'dark-fluted-slate',
    physicsStrategy: 'atelier-pendulum',
    rendererKind: 'luminous-glass',
    gateProfile: 'atelier-v7',
    lumaProfile: 'dark',
    allowedBackdropStyles: Object.freeze(['dark-fluted-slate']),
  }),
  'coaster-3d': Object.freeze({
    id: 'coaster-3d',
    templateId: 'M5',
    craftTier: 'procedural-v7',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M5 · 云海青花 3D 飞檐漫游 (S3 / V7.5)',
    description: '真 XYZ 三维盘旋空中青花园林 + 踩踏立体字砖 + 朱红牌楼穿门高潮 + 无人机压弯跟飞相机',
    defaultAspect: '9:16',
    allowedAspects: Object.freeze(['9:16', '16:9']),
    cameraRig: 'drone-chase-3d',
    lyricLayout: 'hud-karaoke',
    backdropStyle: 'sky-garden-3d',
    physicsStrategy: 'coaster-3d',
    rendererKind: 'coaster-3d',
    gateProfile: 'coaster-3d',
    lumaProfile: 'mixed',
    foleyTimbre: 'porcelain_guzheng',
    allowedBackdropStyles: Object.freeze(['sky-garden-3d']),
  }),
  'paper-diorama': Object.freeze({
    id: 'paper-diorama',
    templateId: 'M3',
    craftTier: 'cycles-baked',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M3 · 午后胡桃木纸雕影箱 (S4 / V10 Cycles 实景)',
    description: 'V10 范式② Blender 5.0 Cycles 2K HDR 双态胡桃木实体纸雕影箱（午后百叶窗斜阳 ↔ 2700K 橘海落日灯箱）+ 9 套模块化精雕原木/黄铜组件 + 实时投影波子汽水玻璃珠',
    defaultAspect: '9:16',
    allowedAspects: Object.freeze(['9:16', '16:9']),
    cameraRig: 'terraced-28',
    lyricLayout: 'hud-karaoke',
    backdropStyle: 'paper-shadowbox',
    physicsStrategy: 'terraced-cascade',
    rendererKind: 'paper-diorama',
    gateProfile: 'terraced-v7',
    lumaProfile: 'mixed',
    foleyTimbre: 'wooden_marimba',
    allowedBackdropStyles: Object.freeze(['paper-shadowbox']),
  }),
  'orbital-astrolabe': Object.freeze({
    id: 'orbital-astrolabe',
    templateId: 'M4',
    craftTier: 'cycles-baked',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M4 · 机械天文浑天仪 (S8 / V9 Cycles 实景)',
    description: 'Blender 5.0 Metal GPU Cycles 2K HDR 双态光影烘焙实景台（胡桃木展台/莱姆石底座/精密黄铜倒角星盘）+ Three.js 60fps 视角菲涅尔微反光与副歌 3000K 金灯带蜕变',
    defaultAspect: '9:16',
    allowedAspects: Object.freeze(['9:16', '16:9']),
    cameraRig: 'orbital-3d',
    lyricLayout: 'hud-karaoke',
    backdropStyle: 'cosmos-astrolabe',
    physicsStrategy: 'orbital-polyrhythm',
    rendererKind: 'orbital-astrolabe',
    gateProfile: 'orbital-v8',
    lumaProfile: 'mixed',
    foleyTimbre: 'crystal_harp',
    allowedBackdropStyles: Object.freeze(['cosmos-astrolabe']),
  }),
  'rain-lotus-mirror': Object.freeze({
    id: 'rain-lotus-mirror',
    templateId: 'M4',
    craftTier: 'cycles-baked',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M4 · 江南雨荷暗镜水境 (S5 / V9.1 Cycles 实景)',
    description: 'Blender 5.0 Cycles 2K HDR 双态苏州青石庭院方池（六角石灯笼/青竹惊鹿/龙泉青瓷莲台/浮水莲花灯）+ Three.js 60fps 实时多源雨滴焦散水镜与副歌夜灯流萤',
    defaultAspect: '9:16',
    allowedAspects: Object.freeze(['9:16', '16:9']),
    cameraRig: 'orbital-3d',
    lyricLayout: 'hud-karaoke',
    backdropStyle: 'rain-lotus-pond',
    physicsStrategy: 'orbital-polyrhythm',
    rendererKind: 'rain-lotus-mirror',
    gateProfile: 'orbital-v8',
    lumaProfile: 'mixed',
    foleyTimbre: 'raindrop_kalimba',
    allowedBackdropStyles: Object.freeze(['rain-lotus-pond']),
  }),
  'cyber-voxel-coaster': Object.freeze({
    id: 'cyber-voxel-coaster',
    templateId: 'M6',
    craftTier: 'cinema-optical',
    defaultCarrier: 'marble',
    supportedCarriers: Object.freeze(['marble']),
    label: 'M6 · 暗夜水晶碎裂长廊 (S7 / V13.3 电影光学)',
    description: 'Three.js 0.187 离线电影光学管线（真玻璃折射色散 + 0.65× 湿黑曜石地面 SSR 倒影 + 2048 柔影 + 7× 线性 HDR 快门动态模糊）+ 副歌真牛顿每 0.40s 跨廊折线跳弹三球与 5 列晶柱分体实爆',
    defaultAspect: '9:16',
    allowedAspects: Object.freeze(['9:16', '16:9']),
    cameraRig: 'drone-chase-3d',
    lyricLayout: 'hud-karaoke',
    backdropStyle: 'cyber-voxel-rain',
    physicsStrategy: 'coaster-3d',
    rendererKind: 'cyber-voxel-coaster',
    gateProfile: 'coaster-3d',
    lumaProfile: 'dark',
    foleyTimbre: 'crystal_shatter',
    allowedBackdropStyles: Object.freeze(['cyber-voxel-rain']),
  }),
});

export function getDirectorMode(modeId = 'vertical-cascade') {
  const key = String(modeId || 'vertical-cascade').trim().toLowerCase();
  if (key === 'horizontal' || key === 'runner' || key === 'horizontal-runner') {
    return DIRECTOR_MODES['horizontal-runner'];
  }
  if (key === 'ink' || key === 'musicbox' || key === 'ink-musicbox' || key === 'v7a') {
    return DIRECTOR_MODES['ink-musicbox'];
  }
  if (key === 'glass' || key === 'bloom' || key === 'dark' || key === 'luminous-glass' || key === 'v7b') {
    return DIRECTOR_MODES['luminous-glass'];
  }
  if (key === 'coaster' || key === '3d' || key === 'coaster-3d' || key === 'v7c' || key === 's3') {
    return DIRECTOR_MODES['coaster-3d'];
  }
  if (key === 'paper' || key === 'diorama' || key === 'paper-diorama' || key === 'summer' || key === 's4') {
    return DIRECTOR_MODES['paper-diorama'];
  }
  if (key === 'lotus' || key === 'rain-lotus' || key === 'rain-lotus-mirror' || key === 's5') {
    return DIRECTOR_MODES['rain-lotus-mirror'];
  }
  if (key === 'cyber' || key === 'voxel' || key === 'cyber-voxel' || key === 'cyber-voxel-coaster' || key === 'cyber-pulse-highway' || key === 's7') {
    return DIRECTOR_MODES['cyber-voxel-coaster'];
  }
  if (key === 'orbital' || key === 'astrolabe' || key === 'orbital-astrolabe' || key === 'orbital-polyrhythm' || key === 's8') {
    return DIRECTOR_MODES['orbital-astrolabe'];
  }
  return DIRECTOR_MODES['vertical-cascade'];
}

/**
 * Resolve and validate a single normalized GenerationProfile consumed across
 * physics solver, trajectory planner, 3D renderer, Web studio, CLI exporter, and QA gates.
 */
export function resolveGenerationProfile(opts = {}) {
  const stylePack = opts.style && opts.style !== 'auto' ? getStylePack(opts.style) : null;
  const resolvedModeId = opts.mode || (stylePack ? stylePack.defaultMode : 'vertical-cascade');
  const modeDef = getDirectorMode(resolvedModeId);
  const activeStyle = stylePack || getDefaultStyleForMode(modeDef.id);
  const requestedAspect = opts.aspect ? String(opts.aspect).trim().toLowerCase() : modeDef.defaultAspect;
  const normalizedAspect =
    requestedAspect === '16:9' || requestedAspect === '16x9' || requestedAspect === 'landscape'
      ? '16:9'
      : '9:16';

  const aspect = modeDef.allowedAspects.includes(normalizedAspect)
    ? normalizedAspect
    : modeDef.defaultAspect;

  const stage = resolveStageProfile(aspect);
  const backdropStyle =
    opts.backdropStyle && modeDef.allowedBackdropStyles.includes(opts.backdropStyle)
      ? opts.backdropStyle
      : modeDef.backdropStyle;

  const requestedCarrier = opts.carrier || opts.carrierType
    ? String(opts.carrier || opts.carrierType).trim().toLowerCase()
    : null;
  const supportedCarriers = modeDef.supportedCarriers || Object.freeze(['marble']);
  const carrierType = requestedCarrier && supportedCarriers.includes(requestedCarrier)
    ? requestedCarrier
    : (modeDef.defaultCarrier || 'marble');

  return Object.freeze({
    version: 9,
    templateId: modeDef.templateId || 'M1',
    craftTier: modeDef.craftTier || 'graphic-25d',
    carrierType,
    supportedCarriers,
    mode: modeDef.id,
    modeLabel: modeDef.label,
    styleId: activeStyle?.id || null,
    styleCode: activeStyle?.code || null,
    styleName: activeStyle?.name || modeDef.label,
    foleyTimbre: activeStyle?.foleyTimbre || modeDef.foleyTimbre || 'auto',
    aspect: stage.aspect,
    stage,
    cameraRig: opts.cameraRig || modeDef.cameraRig,
    lyricLayout: opts.lyricLayout || modeDef.lyricLayout,
    backdropStyle,
    physicsStrategy: modeDef.physicsStrategy,
    rendererKind: modeDef.rendererKind,
    gateProfile: modeDef.gateProfile,
    lumaProfile: modeDef.lumaProfile || activeStyle?.lumaProfile || 'bright',
  });
}

export function listDirectorModes() {
  return Object.values(DIRECTOR_MODES);
}

export function listTemplateArchetypes() {
  return Object.values(TEMPLATE_ARCHETYPES);
}
