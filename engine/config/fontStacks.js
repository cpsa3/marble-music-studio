/**
 * Cross-Platform Typography Stacks (`engine/config/fontStacks.js`).
 *
 * Preserves editorial macOS CJK craft typography first while providing clean native fallbacks
 * for Windows (`Microsoft YaHei`, `SimSun`, `KaiTi`, `FangSong`) and Linux (`Noto Serif/Sans CJK SC`,
 * `Source Han Serif/Sans SC`, `WenQuanYi Micro Hei`).
 */

export const HANDWRITING_FONT_STACK =
  '"Hannotate SC", "Kaiti SC", "STKaiti", "KaiTi", "FangSong", "Noto Serif CJK SC", "Source Han Serif SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "WenQuanYi Micro Hei", sans-serif';

export const CALLIGRAPHY_FONT_STACK =
  '"Songti SC", "STSong", "SimSun", "Kaiti SC", "STKaiti", "KaiTi", "Noto Serif CJK SC", "Source Han Serif SC", "PingFang SC", "Microsoft YaHei", serif';

export const SEAL_FONT_STACK =
  '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", "SimSun", "Noto Serif CJK SC", "Source Han Serif SC", serif';

export const CLEAN_CJK_FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", "Source Han Sans SC", "WenQuanYi Micro Hei", system-ui, -apple-system, sans-serif';

export const GLASS_MONO_FONT_STACK =
  '"SF Pro Display", "Segoe UI", "Inter", "Helvetica Neue", "Noto Sans", system-ui, sans-serif';
