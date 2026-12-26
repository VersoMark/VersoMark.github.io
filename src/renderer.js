import {
  TEXT_ROLE_STYLES,
  VIEWFINDER_SHUTTER_QUOTE_STYLE,
  buildTextItemMap,
} from './text-items.js';
import {
  PART_SEPARATOR_GLYPHS,
  VERTICAL_FIELD_GLYPH,
  groupRotationFromDirection,
  normalizeGroupRotation,
} from './element-groups.js';
import { boardEqualAllowed, normalizeBoardZone } from './board.js';
import { HARDWARE_FONTS } from './hardware-fonts.js';

/* ------------------------------------------------------------------ */
/* VersoMark · canvas watermark renderer                                    */
/* ------------------------------------------------------------------ */

export const FONT_SANS =
  '"Avenir Next", "Helvetica Neue", "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
export const FONT_SERIF =
  '"Iowan Old Style", "Baskerville", "Songti SC", "STSong", "Noto Serif CJK SC", "Noto Serif SC", Georgia, serif';
export const FONT_MONO =
  '"SFMono-Regular", "JetBrains Mono", "Cascadia Mono", "Roboto Mono", "DejaVu Sans Mono", "Noto Sans Mono CJK SC", monospace';
const FONT_FILM_DOT = '"Ark Pixel 12px Monospaced", monospace';
const FONT_VIEWFINDER_DSEG = '"DSEG7 Classic Bold Italic", monospace';
const VIEWFINDER_GREEN = '#A6D24E';
export const VIEWFINDER_MODES = ['P', 'S', 'A', 'M'];
export const VIEWFINDER_METERING_MODES = [
  {
    id: 'evaluative',
    name: '评价/矩阵测光',
    shortName: '评价/矩阵',
    description: '综合整个画面的多区测光，多数单反的默认模式',
  },
  {
    id: 'center',
    name: '中央重点测光',
    shortName: '中央重点',
    description: '以画面中央为主要权重，同时兼顾整体亮度',
  },
  {
    id: 'partial',
    name: '局部测光',
    shortName: '局部',
    description: '测量中央较大的局部区域，适合逆光主体',
  },
  {
    id: 'spot',
    name: '点测光',
    shortName: '点测',
    description: '只测量画面中心很小的区域，适合精确控制单点曝光',
  },
  {
    id: 'highlight',
    name: '高光重点测光',
    shortName: '高光重点',
    description: '优先保留高光细节，适合舞台和高反差场景',
  },
];
export const VIEWFINDER_METERING_IDS = VIEWFINDER_METERING_MODES.map((mode) => mode.id);
const VIEWFINDER_INFO_WIDTH_RATIO = 0.80;

export const PREVIEW_MAX_EDGE = 1800;

/** Built-in font pairings. "mixed" reproduces the original sans + serif look. */
export const BUILTIN_FONTS = [
  {
    id: 'mixed',
    name: '默认搭配',
    note: '黑体参数 + 宋体署名',
    sample: 'VersoMark Aa',
    sans: FONT_SANS,
    serif: FONT_SERIF,
  },
  {
    id: 'sans',
    name: '现代黑体',
    note: '干净、克制',
    sample: 'VersoMark Aa',
    sans: FONT_SANS,
    serif: FONT_SANS,
  },
  {
    id: 'serif',
    name: '文艺衬线',
    note: '书卷、编辑感',
    sample: 'VersoMark Aa',
    sans: FONT_SERIF,
    serif: FONT_SERIF,
  },
  {
    id: 'mono',
    name: '等宽字体',
    note: '参数、技术感',
    sample: 'VersoMark Aa',
    sans: FONT_MONO,
    serif: FONT_MONO,
  },
];

/**
 * Resolve a saved font id (built-in or "user:<id>") into the two families the
 * renderer uses for sans and serif slots. Unknown custom ids fall back safely.
 */
/** Bundled calligraphy fonts offered when the logo mode is plain text. */
export const TEXT_LOGO_FONTS = [
  {
    id: 'mashan',
    name: '马善政毛笔楷书',
    note: '中文毛笔楷书',
    category: 'chinese-calligraphy',
    family: '"Ma Shan Zheng", "STKaiti", "KaiTi", serif',
    loadFamily: 'Ma Shan Zheng',
  },
  {
    id: 'longcang',
    name: '龙藏行书',
    note: '中文行草',
    category: 'chinese-calligraphy',
    family: '"Long Cang", "Ma Shan Zheng", "STKaiti", cursive',
    loadFamily: 'Long Cang',
  },
  {
    id: 'greatvibes',
    name: 'Great Vibes',
    note: '英文花体',
    category: 'english-calligraphy',
    family: '"Great Vibes", "Snell Roundhand", cursive',
    loadFamily: 'Great Vibes',
  },
  {
    id: 'allura',
    name: 'Allura',
    note: '英文手写',
    category: 'english-calligraphy',
    family: '"Allura", "Snell Roundhand", cursive',
    loadFamily: 'Allura',
  },
  ...HARDWARE_FONTS,
];

/**
 * Resolves the logo font setting (built-in id or `user:<id>`) to a CSS font
 * family stack usable by both canvas and the inspector preview.
 */
export function resolveLogoFontFamily(fontId, userFonts = []) {
  const fallback = TEXT_LOGO_FONTS[0].family;
  const basic = BUILTIN_FONTS.find((candidate) => candidate.id === fontId);
  if (basic) return basic.sans;
  if (typeof fontId === 'string' && fontId.startsWith('user:')) {
    const id = fontId.slice(5);
    const record = Array.isArray(userFonts) ? userFonts.find((font) => font.id === id) : null;
    if (record?.family) {
      const safeFamily = String(record.family).replace(/["';{}<>]/g, '');
      return `"${safeFamily}", ${fallback}`;
    }
    return fallback;
  }
  const font = TEXT_LOGO_FONTS.find((candidate) => candidate.id === fontId) || TEXT_LOGO_FONTS[0];
  return font.family;
}

/** Primary family name of a logo font, useful for `document.fonts.load`. */
export function logoFontLoadFamily(fontId, userFonts = []) {
  if (BUILTIN_FONTS.some((candidate) => candidate.id === fontId)) return '';
  if (typeof fontId === 'string' && fontId.startsWith('user:')) {
    const id = fontId.slice(5);
    const record = Array.isArray(userFonts) ? userFonts.find((font) => font.id === id) : null;
    if (record?.family) return record.family;
  }
  const font = TEXT_LOGO_FONTS.find((candidate) => candidate.id === fontId) || TEXT_LOGO_FONTS[0];
  return font.loadFamily;
}

export function resolveFontFamilies(fontId, userFonts = []) {
  if (typeof fontId === 'string' && fontId.startsWith('user:')) {
    const id = fontId.slice(5);
    const record = Array.isArray(userFonts) ? userFonts.find((font) => font.id === id) : null;
    if (record?.family) {
      const safeFamily = String(record.family).replace(/["';{}<>]/g, '');
      const stack = `"${safeFamily}", ${FONT_SANS}`;
      return { sans: stack, serif: stack, id: fontId, custom: true };
    }
  }
  const font = BUILTIN_FONTS.find((candidate) => candidate.id === fontId) || BUILTIN_FONTS[0];
  return { sans: font.sans, serif: font.serif, id: font.id, custom: false };
}

/** Resolves `logo:*` / `user:*` field-font ids into canvas-ready stacks. */
export function buildFieldFontMap(userFonts = []) {
  const map = {};
  for (const font of TEXT_LOGO_FONTS) map[`logo:${font.id}`] = font.family;
  for (const font of Array.isArray(userFonts) ? userFonts : []) {
    if (!font?.id || !font?.family) continue;
    const safe = String(font.family).replace(/["'\\;{}<>]/g, '');
    if (safe) map[`user:${font.id}`] = `"${safe}", ${FONT_SANS}`;
  }
  return map;
}

export const PALETTES = [
  { id: 'ivory', name: '暖白', paper: '#F3EEE4', ink: '#26231F', type: 'solid' },
  { id: 'white', name: '纯白', paper: '#FFFFFF', ink: '#1F1D1A', type: 'solid' },
  { id: 'fog', name: '雾灰', paper: '#D8D2C6', ink: '#25231F', type: 'solid' },
  { id: 'charcoal', name: '墨黑', paper: '#201F1C', ink: '#F1EBDD', type: 'solid' },
  { id: 'pine', name: '松墨', paper: '#2E3B35', ink: '#EEE8DA', type: 'solid' },
  { id: 'clay', name: '陶土', paper: '#CBA98F', ink: '#2A211B', type: 'solid' },
  // The fallback colours below pair with a light / dark frame. The actual
  // border pixels are generated from the photo when rendering.
  { id: 'auto', name: '自动强调', paper: '#E9E1D4', ink: '#26231F', type: 'auto' },
  { id: 'blur', name: '虚化渐变', paper: '#2F3531', ink: '#F7F1E6', type: 'blur' },
];

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function nonNegative(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
}

function styleFactor(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function styleColor(value) {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
    ? value.toUpperCase()
    : '';
}

function separatorBoundaryGap(previous, next, baseGap) {
  const factor = Number(next?.gapFactor ?? previous?.gapFactor ?? 1);
  return baseGap * (Number.isFinite(factor) ? Math.max(0, factor) : 1);
}

export function normalizeHex(value, fallback = '#000000') {
  const text = String(value || '').trim();
  return /^#[0-9a-f]{6}$/i.test(text) ? text.toUpperCase() : fallback;
}

export function hexToRgb(value) {
  const hex = normalizeHex(value);
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

export function withAlpha(value, alpha) {
  const { r, g, b } = hexToRgb(value);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

export function relativeLuminance(value) {
  const { r, g, b } = hexToRgb(value);
  const linear = [r, g, b].map((channel) => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function isLightColor(value) {
  return relativeLuminance(value) > 0.42;
}

export function readableInk(paper) {
  return isLightColor(paper) ? '#26231F' : '#F1EBDD';
}

function rgbToHsl(r, g, b) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  if (max === min) return [0, 0, lightness];
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue;
  if (max === red) hue = (green - blue) / delta + (green < blue ? 6 : 0);
  else if (max === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  return [hue * 60, saturation, lightness];
}

function hslToHex(hue, saturation, lightness) {
  const h = ((hue % 360) + 360) % 360;
  const s = clamp(saturation, 0, 1);
  const l = clamp(lightness, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let [r, g, b] = [0, 0, 0];
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (value) =>
    Math.round((value + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/* ------------------------------------------------------------------ */
/* Overlay ink & geometry                                              */
/* ------------------------------------------------------------------ */

export const OVERLAY_LIGHT_INK = '#F7F1E6';
export const OVERLAY_DARK_INK = '#201D1A';

/**
 * Picks the overlay text/logo tone. In auto mode a lower luminance means the
 * photo is dark, so light ink wins; `luminance` is null while unknown, which
 * safely falls back to light ink (with a soft shadow).
 */
export function resolveOverlayInk(tone, luminance) {
  if (tone === 'light') return OVERLAY_LIGHT_INK;
  if (tone === 'dark') return OVERLAY_DARK_INK;
  if (!Number.isFinite(luminance)) return OVERLAY_LIGHT_INK;
  return luminance > 0.46 ? OVERLAY_DARK_INK : OVERLAY_LIGHT_INK;
}

/**
 * Compute the final print geometry. The returned `band` is the area that hosts
 * the watermark; vertical bands are drawn in a rotated local coordinate system
 * so the same horizontal content layout can be reused.
 *
 *  - `frame` + `full`:   mat on all four sides. `fullMode` switches between an
 *                         equal-width mat and a weighted mat where the side
 *                         carrying the watermark gets its own width.
 *  - `frame` + `single`: mat on one chosen side only.
 *  - `overlay`:          no mat at all; the canvas stays the same size as the
 *                         photo and the watermark floats directly on top.
 */
export function getComposition(meta, config) {
  const W = Math.max(1, Math.round(Number(meta.width) || 1));
  const H = Math.max(1, Math.round(Number(meta.height) || 1));
  const S = Math.min(W, H);

  if (config.style === 'overlay') {
    const zone = config.frame.zone === 'top' ? 'top' : 'bottom';
    return {
      type: 'overlay',
      style: 'overlay',
      zone,
      canvasW: W,
      canvasH: H,
      photo: { x: 0, y: 0, w: W, h: H },
      band: { x: 0, y: 0, w: W, h: H },
      localW: W,
      localH: H,
      rotation: 'none',
      S,
      sourceW: W,
      sourceH: H,
    };
  }

  if (config.style === 'board') {
    const board = config.board || {};
    const ratio = ['original', '1:1', '4:5', '3:4', '2:3', '3:2', '16:9', '9:16'].includes(board.ratio)
      ? board.ratio
      : 'original';
    const ratios = {
      '1:1': [1, 1],
      '4:5': [4, 5],
      '3:4': [3, 4],
      '2:3': [2, 3],
      '3:2': [3, 2],
      '16:9': [16, 9],
      '9:16': [9, 16],
    };
    const requestedSideMode =
      board.sideMode === 'equal'
        ? 'equal'
        : board.sideMode === 'opposite'
          ? 'opposite'
          : board.sideMode === 'info'
            ? 'info'
            : board.heightMode === 'equal'
              ? 'opposite'
              : 'info';
    // Equal-width needs four real, equal photo margins. Fixed board ratios
    // cannot provide that without cropping, so they fall back to the
    // opposite-pair layout.
    const sideMode =
      requestedSideMode === 'equal' && !boardEqualAllowed(ratio)
        ? 'opposite'
        : requestedSideMode;
    const requestedZone = ['top', 'right', 'bottom', 'left'].includes(board.zone)
      ? board.zone
      : 'bottom';
    const zone = normalizeBoardZone(requestedZone, ratio);
    const sideRotation = board.sideRotation === 'upright' ? 'upright' : 'rotate';
    const horizontalZone = zone === 'top' || zone === 'bottom';
    const verticalZone = !horizontalZone;

    let baseCanvasW = W;
    let baseCanvasH = H;
    if (ratio !== 'original') {
      const [ratioW, ratioH] = ratios[ratio];
      const longEdge = Math.max(W, H);
      if (ratioW >= ratioH) {
        baseCanvasW = longEdge;
        baseCanvasH = Math.max(1, Math.round((longEdge * ratioH) / ratioW));
      } else {
        baseCanvasH = longEdge;
        baseCanvasW = Math.max(1, Math.round((longEdge * ratioW) / ratioH));
      }
    }

    const metricsFor = (canvasW, canvasH) => {
      const shortSide = Math.min(canvasW, canvasH);
      const padding = Math.max(0, Math.round(shortSide * (nonNegative(board.padding, 6) / 100)));
      const minPadding = Math.round(shortSide * 0.02);
      const bandHeight = Math.max(64, Math.round(canvasH * 0.16));
      const bandWidth = Math.max(64, Math.round(canvasW * 0.16));
      const sourceRatio = W / Math.max(1, H);
      const fitWithin = (areaW, areaH) => {
        const areaRatio = areaW / Math.max(1, areaH);
        if (sourceRatio > areaRatio) {
          return { w: areaW, h: Math.max(1, Math.round(areaW / sourceRatio)) };
        }
        return { w: Math.max(1, Math.round(areaH * sourceRatio)), h: areaH };
      };

      // Calibrate the opposite edge of a strip against the same content fit
      // used by "信息侧加宽". This keeps the existing top/bottom layout stable
      // when the user switches between "对边等宽" and "信息侧加宽".
      const horizontalAreaAtMin = {
        w: Math.max(1, canvasW - minPadding * 2),
        h: Math.max(1, canvasH - bandHeight - minPadding),
      };
      const horizontalPhotoAtMin = fitWithin(horizontalAreaAtMin.w, horizontalAreaAtMin.h);
      const horizontalTarget = Math.min(
        (canvasH - 1) / 2,
        bandHeight +
          Math.max(0, horizontalAreaAtMin.h - horizontalPhotoAtMin.h) / 2 +
          Math.max(0, padding - minPadding),
      );
      const verticalAreaAtMin = {
        w: Math.max(1, canvasW - bandWidth - minPadding),
        h: Math.max(1, canvasH - minPadding * 2),
      };
      const verticalPhotoAtMin = fitWithin(verticalAreaAtMin.w, verticalAreaAtMin.h);
      const verticalTarget = Math.min(
        (canvasW - 1) / 2,
        bandWidth +
          Math.max(0, verticalAreaAtMin.w - verticalPhotoAtMin.w) / 2 +
          Math.max(0, padding - minPadding),
      );
      // All-four-equal must fit both axes, so use the smaller axis target.
      const equalAllBand = Math.max(1, Math.min(horizontalTarget, verticalTarget));

      let area;
      if (sideMode === 'equal') {
        area = {
          x: equalAllBand,
          y: equalAllBand,
          w: Math.max(1, canvasW - equalAllBand * 2),
          h: Math.max(1, canvasH - equalAllBand * 2),
        };
      } else if (sideMode === 'opposite') {
        if (horizontalZone) {
          area = {
            x: padding,
            y: horizontalTarget,
            w: Math.max(1, canvasW - padding * 2),
            h: Math.max(1, canvasH - horizontalTarget * 2),
          };
        } else {
          area = {
            x: verticalTarget,
            y: padding,
            w: Math.max(1, canvasW - verticalTarget * 2),
            h: Math.max(1, canvasH - padding * 2),
          };
        }
      } else if (zone === 'top') {
        area = {
          x: padding,
          y: bandHeight,
          w: Math.max(1, canvasW - padding * 2),
          h: Math.max(1, canvasH - bandHeight - padding),
        };
      } else if (zone === 'bottom') {
        area = {
          x: padding,
          y: padding,
          w: Math.max(1, canvasW - padding * 2),
          h: Math.max(1, canvasH - bandHeight - padding),
        };
      } else if (zone === 'left') {
        area = {
          x: bandWidth,
          y: padding,
          w: Math.max(1, canvasW - bandWidth - padding),
          h: Math.max(1, canvasH - padding * 2),
        };
      } else {
        area = {
          x: padding,
          y: padding,
          w: Math.max(1, canvasW - bandWidth - padding),
          h: Math.max(1, canvasH - padding * 2),
        };
      }
      return {
        canvasW,
        canvasH,
        shortSide,
        padding,
        minPadding,
        bandHeight,
        bandWidth,
        sideMode,
        zone,
        sourceRatio,
        area,
        equalBand: equalAllBand,
      };
    };

    const keepOriginalSize = board.keepOriginalSize === true;
    let scale = 1;
    let metrics = metricsFor(baseCanvasW, baseCanvasH);
    let equalOriginal = false;
    if (sideMode === 'equal' && ratio === 'original') {
      equalOriginal = true;
      const band = metrics.equalBand;
      // Add the same band on all four sides instead of squeezing the photo
      // into an aspect-mismatched inner rectangle. This is what makes the
      // four visible margins truly equal.
      metrics = {
        ...metrics,
        canvasW: W + band * 2,
        canvasH: H + band * 2,
        shortSide: Math.min(W + band * 2, H + band * 2),
        area: { x: band, y: band, w: W, h: H },
      };
    }
    if (keepOriginalSize && !equalOriginal) {
      // Keep the source pixels untouched. If the selected ratio or padding
      // would otherwise require shrinking, grow the board proportionally until
      // the original-size photo fits inside the content area.
      for (let attempt = 0; attempt < 24; attempt += 1) {
        if (metrics.area.w >= W && metrics.area.h >= H) break;
        const factor = Math.max(
          W / Math.max(1, metrics.area.w),
          H / Math.max(1, metrics.area.h),
        );
        scale *= Math.max(1.01, factor + 0.001);
        metrics = metricsFor(
          Math.max(1, Math.round(baseCanvasW * scale)),
          Math.max(1, Math.round(baseCanvasH * scale)),
        );
      }
    }
    const { canvasW, canvasH, shortSide, sourceRatio, area, equalBand } = metrics;

    let photoW;
    let photoH;
    if (keepOriginalSize) {
      photoW = W;
      photoH = H;
    } else {
      const areaRatio = area.w / Math.max(1, area.h);
      if (sourceRatio > areaRatio) {
        photoW = area.w;
        photoH = Math.max(1, Math.round(area.w / sourceRatio));
      } else {
        photoH = area.h;
        photoW = Math.max(1, Math.round(area.h * sourceRatio));
      }
    }
    const photo = {
      x: Math.round(area.x + (area.w - photoW) / 2),
      y: Math.round(area.y + (area.h - photoH) / 2),
      w: photoW,
      h: photoH,
    };
    const topBandH = sideMode === 'equal' ? equalBand : Math.max(1, photo.y);
    const rightBandW =
      sideMode === 'equal' ? equalBand : Math.max(1, canvasW - (photo.x + photo.w));
    const bottomBandH =
      sideMode === 'equal' ? equalBand : Math.max(1, canvasH - (photo.y + photo.h));
    const leftBandW = sideMode === 'equal' ? equalBand : Math.max(1, photo.x);
    const allBands = {
      top: {
        band: { x: 0, y: 0, w: canvasW, h: topBandH },
        localW: canvasW,
        localH: topBandH,
        layoutLocalH: topBandH,
        rotation: 'none',
      },
      right: {
        band: { x: canvasW - rightBandW, y: 0, w: rightBandW, h: canvasH },
        localW: canvasH,
        localH: rightBandW,
        layoutLocalH: rightBandW,
        rotation: 'right',
      },
      bottom: {
        band: { x: 0, y: canvasH - bottomBandH, w: canvasW, h: bottomBandH },
        localW: canvasW,
        localH: bottomBandH,
        layoutLocalH: bottomBandH,
        rotation: 'none',
      },
      left: {
        band: { x: 0, y: 0, w: leftBandW, h: canvasH },
        localW: canvasH,
        localH: leftBandW,
        layoutLocalH: leftBandW,
        rotation: 'left',
      },
    };
    const activeSides =
      sideMode === 'equal'
        ? ['top', 'right', 'bottom', 'left']
        : sideMode === 'opposite'
          ? horizontalZone
            ? ['top', 'bottom']
            : ['left', 'right']
          : [zone];
    const bands = {};
    for (const side of activeSides) bands[side] = allBands[side];
    const selectedBand = bands[zone] || allBands[zone] || allBands.bottom;
    // Rounded corners and shadow are independent user controls: 0 means off,
    // regardless of whether the background is solid or blurred.
    const radius = Math.round(
      Math.min(photoW, photoH) * (nonNegative(board.radius, 0) / 100),
    );
    const shadow = clamp(Number(board.shadow) || 0, 0, 100);
    return {
      type: 'board',
      style: 'board',
      ratio,
      zone,
      sideMode,
      sideRotation,
      canvasW,
      canvasH,
      photo,
      band: selectedBand.band,
      localW: selectedBand.localW,
      localH: selectedBand.localH,
      layoutLocalH: selectedBand.layoutLocalH,
      rotation: selectedBand.rotation,
      bands,
      S: shortSide,
      sourceW: W,
      sourceH: H,
      boardRadius: radius,
      boardShadow: shadow,
    };
  }

  const frameLineWidth = (value) =>
    Math.max(0, Math.round(S * (nonNegative(value, 1.2) / 100)));
  const innerLinerWidth = config.frame.innerLiner === true ? frameLineWidth(config.frame.innerLinerWidth) : 0;
  const outerLinerWidth = config.frame.outerLiner === true ? frameLineWidth(config.frame.outerLinerWidth) : 0;
  const linerInset = innerLinerWidth + outerLinerWidth;
  const frameLines = {
    innerWidth: innerLinerWidth,
    outerWidth: outerLinerWidth,
    innerColor: normalizeHex(config.frame.innerLinerColor, '#000000'),
    outerColor: normalizeHex(config.frame.outerLinerColor, '#000000'),
    outerShadow: outerLinerWidth > 0 && config.frame.outerLinerShadow === true,
    outerShadowStrength: clamp(Number(config.frame.outerLinerShadowStrength) || 0, 0, 100),
    innerShadow: innerLinerWidth > 0 && config.frame.innerLinerShadow === true,
    innerShadowStrength: clamp(Number(config.frame.innerLinerShadowStrength) || 0, 0, 100),
  };

  if (config.frame.kind === 'full') {
    const viewfinderFrame =
      config.fixed?.enabled === true && config.fixed.styleId === 'viewfinder';
    const portraitViewfinder = viewfinderFrame && H > W;
    const targetAspect = viewfinderFrame
      ? resolveViewfinderAspect(config.viewfinder?.aspect, W, H)
      : null;
    let frameW = W;
    let frameH = H;
    if (viewfinderFrame) {
      if (portraitViewfinder) {
        frameH = Math.max(1, Math.round(S * targetAspect));
      } else {
        frameW = Math.max(1, Math.round(S * targetAspect));
      }
    }
    const zone = portraitViewfinder
      ? 'left'
      : ['top', 'right', 'bottom', 'left'].includes(config.frame.zone)
        ? config.frame.zone
        : 'bottom';
    const fullMode =
      config.frame.fullMode === 'weighted'
        ? 'weighted'
        : config.frame.fullMode === 'opposite'
          ? 'opposite'
          : config.frame.fullMode === 'custom'
            ? 'custom'
            : 'equal';
    let margins;
    let referenceMargins;
    if (fullMode === 'equal') {
      const baseMargin = Math.max(
        0,
        Math.round((S * nonNegative(config.frame.fullWidth, 6)) / 100),
      );
      const autoMargin = Number(config._frameAutoWidths?.full) || 0;
      const margin = autoMargin > 0 ? autoMargin : baseMargin;
      margins = { top: margin, right: margin, bottom: margin, left: margin };
      referenceMargins = { top: baseMargin, right: baseMargin, bottom: baseMargin, left: baseMargin };
    } else if (fullMode === 'custom') {
      const rawMargins =
        config.frame.fullMargins && typeof config.frame.fullMargins === 'object'
          ? config.frame.fullMargins
          : {};
      const marginFor = (side) =>
        Math.max(0, Math.round((S * nonNegative(rawMargins[side], 0)) / 100));
      const baseMargins = {
        top: marginFor('top'),
        right: marginFor('right'),
        bottom: marginFor('bottom'),
        left: marginFor('left'),
      };
      // Portrait viewfinder: the readout stays on the left edge, but its text
      // is turned around to face outward instead of following the photo.
      margins = portraitViewfinder
        ? {
            top: baseMargins.left,
            right: baseMargins.top,
            bottom: baseMargins.right,
            left: baseMargins.bottom,
          }
        : baseMargins;
      if (viewfinderFrame) {
        // Keep the photo window at the selected viewfinder aspect, but size
        // the black housing so the complete exported canvas has that same
        // aspect ratio. The information side keeps its designed thickness;
        // the margins along the other axis are solved from it.
        const liner = linerInset * 2;
        if (portraitViewfinder) {
          const totalX = margins.left + margins.right;
          const totalY = Math.max(
            0,
            Math.round(targetAspect * (frameW + totalX + liner)) - frameH - liner,
          );
          margins.top = Math.round(totalY / 2);
          margins.bottom = totalY - margins.top;
        } else {
          const totalY = margins.top + margins.bottom;
          const totalX = Math.max(
            0,
            Math.round(targetAspect * (frameH + totalY + liner)) - frameW - liner,
          );
          margins.left = Math.round(totalX / 2);
          margins.right = totalX - margins.left;
        }
      }
      referenceMargins = { ...margins };
    } else {
      const thin = Math.max(
        0,
        Math.round((S * nonNegative(config.frame.fullThinWidth, 4)) / 100),
      );
      const baseInfo = Math.max(
        0,
        Math.round((S * nonNegative(config.frame.fullInfoWidth, 10)) / 100),
      );
      const autoInfo = Number(config._frameAutoWidths?.info) || 0;
      const info = autoInfo > 0 ? autoInfo : baseInfo;
      margins = { top: thin, right: thin, bottom: thin, left: thin };
      margins[zone] = info;
      referenceMargins = { top: thin, right: thin, bottom: thin, left: thin };
      referenceMargins[zone] = baseInfo;
      if (fullMode === 'opposite') {
        const opposite =
          zone === 'top'
            ? 'bottom'
            : zone === 'bottom'
              ? 'top'
              : zone === 'left'
                ? 'right'
                : 'left';
        margins[opposite] = info;
        referenceMargins[opposite] = baseInfo;
      }
    }
    const { top, right, bottom, left } = margins;
    const canvasW = frameW + left + right + linerInset * 2;
    const canvasH = frameH + top + bottom + linerInset * 2;
    const windowX = outerLinerWidth + left + innerLinerWidth;
    const windowY = outerLinerWidth + top + innerLinerWidth;
    const fitScale = Math.min(frameW / Math.max(1, W), frameH / Math.max(1, H));
    const fitW = Math.max(1, Math.round(W * fitScale));
    const fitH = Math.max(1, Math.round(H * fitScale));
    const photo = {
      x: windowX + Math.round((frameW - fitW) / 2),
      y: windowY + Math.round((frameH - fitH) / 2),
      w: fitW,
      h: fitH,
    };
    // Every side is a separately addressable band. In equal-width mode a
    // non-main group may use one of these instead of the configured frame zone.
    const bands = {
      top: {
        band: { x: 0, y: outerLinerWidth, w: canvasW, h: top },
        localW: canvasW,
        localH: top,
        layoutLocalH: referenceMargins.top,
        rotation: 'none',
      },
      right: {
        band: { x: canvasW - outerLinerWidth - right, y: 0, w: right, h: canvasH },
        localW: canvasH,
        localH: right,
        layoutLocalH: referenceMargins.right,
        rotation: 'right',
      },
      bottom: {
        band: { x: 0, y: canvasH - outerLinerWidth - bottom, w: canvasW, h: bottom },
        localW: canvasW,
        localH: bottom,
        layoutLocalH: referenceMargins.bottom,
        rotation: 'none',
      },
      left: {
        band: { x: outerLinerWidth, y: 0, w: left, h: canvasH },
        localW: canvasH,
        localH: left,
        layoutLocalH: referenceMargins.left,
        rotation: 'left',
      },
    };
    if (portraitViewfinder) {
      // Keep the bar on the left but rotate the whole readout 180° so the
      // text faces outward instead of reading with the portrait photo.
      bands.left.rotation = 'right';
    }
    const selectedBand = bands[zone] || bands.bottom;
    return {
      type: 'frame-full',
      style: 'frame',
      frameKind: 'full',
      fullMode,
      zone,
      canvasW,
      canvasH,
      windowW: frameW,
      windowH: frameH,
      photo,
      band: selectedBand.band,
      localW: selectedBand.localW,
      localH: selectedBand.localH,
      layoutLocalH: selectedBand.layoutLocalH,
      rotation: selectedBand.rotation,
      bands,
      frameLines,
      S,
      sourceW: W,
      sourceH: H,
    };
  }

  const thickness = Math.max(
    0,
    Math.round((S * nonNegative(config.frame.singleWidth, 8.5)) / 100),
  );
  const side = ['top', 'right', 'bottom', 'left'].includes(config.frame.side)
    ? config.frame.side
    : 'bottom';
  const borderMargins = { top: 0, right: 0, bottom: 0, left: 0 };
  borderMargins[side] = thickness;
  const canvasW = W + borderMargins.left + borderMargins.right + linerInset * 2;
  const canvasH = H + borderMargins.top + borderMargins.bottom + linerInset * 2;
  const photo = {
    x: outerLinerWidth + borderMargins.left + innerLinerWidth,
    y: outerLinerWidth + borderMargins.top + innerLinerWidth,
    w: W,
    h: H,
  };
  let band;
  let localW;
  let rotation;
  if (side === 'top') {
    band = { x: 0, y: outerLinerWidth, w: canvasW, h: thickness };
    localW = canvasW;
    rotation = 'none';
  } else if (side === 'left') {
    band = { x: outerLinerWidth, y: 0, w: thickness, h: canvasH };
    localW = canvasH;
    rotation = 'left';
  } else if (side === 'right') {
    band = { x: canvasW - outerLinerWidth - thickness, y: 0, w: thickness, h: canvasH };
    localW = canvasH;
    rotation = 'right';
  } else {
    band = { x: 0, y: canvasH - outerLinerWidth - thickness, w: canvasW, h: thickness };
    localW = canvasW;
    rotation = 'none';
  }
  return {
    type: 'frame-single',
    style: 'frame',
    frameKind: 'single',
    side,
    canvasW,
    canvasH,
    photo,
    band,
    localW,
    localH: thickness,
    rotation,
    frameLines,
    S,
    sourceW: W,
    sourceH: H,
  };
}

function getPads(comp, config) {
  if (comp.type === 'overlay') {
    const inset = nonNegative(config.overlay?.inset, 4.5) / 100;
    return {
      u: Math.max(0, comp.sourceW * inset),
      v: Math.max(0, comp.sourceH * inset),
    };
  }
  if (comp.type === 'board') {
    return {
      u: Math.max(18, comp.S * 0.04),
      v: Math.max(8, comp.localH * 0.18),
    };
  }
  if (comp.type === 'frame-full') {
    const bandLocalH = Number(comp.layoutLocalH) || comp.localH;
    if (config.fixed?.enabled === true && config.fixed.styleId === 'film') {
      // Film credits hug the same left/right inset as the static strip labels.
      return { u: Math.max(12, comp.S * 0.022), v: Math.max(5, bandLocalH * 0.14) };
    }
    return { u: Math.max(12, bandLocalH * 0.52), v: Math.max(5, bandLocalH * 0.14) };
  }
  return { u: Math.max(18, comp.S * 0.032), v: Math.max(6, comp.localH * 0.16) };
}

export function getBandLayoutMetrics(comp, config) {
  const pads = getPads(comp, config);
  return {
    padsU: pads.u,
    padsV: pads.v,
    availU: Math.max(8, comp.localW - pads.u * 2),
    availV: Math.max(8, comp.localH - pads.v * 2),
  };
}

function getBaseSizes(comp, config) {
  const S = comp.S;
  const logoScale = nonNegative(config.logo?.scale, 1);
  if (comp.type === 'overlay') {
    return { logo: S * 0.036 * logoScale, primary: S * 0.019, secondary: S * 0.0115 };
  }
  // A thicker band can carry larger typography. This also gives minimum-size
  // bands (small photos, wide frames) content that still feels intentional.
  if (comp.type === 'board') {
    return {
      logo: comp.S * 0.04 * logoScale,
      primary: comp.S * 0.026,
      secondary: comp.S * 0.016,
    };
  }
  if (comp.type === 'frame-single') {
    const effectiveS = Math.max(S, comp.localH / 0.085);
    return {
      logo: effectiveS * 0.031 * logoScale,
      primary: effectiveS * 0.0175,
      secondary: effectiveS * 0.011,
    };
  }
  const effectiveS = Math.max(S, (Number(comp.layoutLocalH) || comp.localH) / 0.06);
  return {
    logo: effectiveS * 0.03 * logoScale,
    primary: effectiveS * 0.017,
    secondary: effectiveS * 0.0108,
  };
}

/** Map a point in composition space to the band's (possibly rotated) space. */
export function canvasToBandLocal(comp, x, y) {
  if (comp.rotation === 'left') {
    return { u: comp.band.y + comp.band.h - y, v: x - comp.band.x };
  }
  if (comp.rotation === 'right') {
    return { u: y - comp.band.y, v: comp.band.x + comp.band.w - x };
  }
  return { u: x - comp.band.x, v: y - comp.band.y };
}

/* ------------------------------------------------------------------ */
/* Typography helpers                                                  */
/* ------------------------------------------------------------------ */

function useFont(ctx, font) {
  ctx.font = `${font.italic ? 'italic ' : ''}${font.weight} ${font.size}px ${font.family}`;
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${font.tracking || 0}px`;
  }
}

function measureWidth(ctx, font, text) {
  if (!text) return 0;
  useFont(ctx, font);
  return ctx.measureText(text).width;
}

function ellipsize(ctx, font, text, maxWidth) {
  if (!text) return '';
  const full = measureWidth(ctx, font, text);
  if (full <= maxWidth) return text;
  if (maxWidth <= 0) return '';
  const glyphs = Array.from(text);
  const ellipsis = '…';
  const ellipsisWidth = measureWidth(ctx, font, ellipsis);
  if (maxWidth <= ellipsisWidth) return ellipsis;
  let low = 0;
  let high = glyphs.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = glyphs.slice(0, mid).join('') + ellipsis;
    if (measureWidth(ctx, font, candidate) <= maxWidth) low = mid;
    else high = mid - 1;
  }
  return low > 0 ? glyphs.slice(0, low).join('') + ellipsis : ellipsis;
}

/* ------------------------------------------------------------------ */
/* Multi-field watermark content                                       */
/* ------------------------------------------------------------------ */

const FIELD_FONT_CHOICE =
  /^(?:mixed|sans|serif|mono|logo:[A-Za-z0-9_-]{1,80}|user:[A-Za-z0-9_-]{1,80})$/;

/** Reads a per-field override. Missing/invalid values fall back to defaults. */
function readFieldStyle(config, key) {
  const source = config.fieldStyles && typeof config.fieldStyles[key] === 'object'
    ? config.fieldStyles[key]
    : {};
  const sizeNumber = Number(source.size);
  const size = Number.isFinite(sizeNumber) && sizeNumber > 0 ? clamp(sizeNumber, 0.2, 5) : 1;
  const weightNumber = Number(source.weight);
  const weight = [300, 400, 500, 600, 700].includes(weightNumber) ? weightNumber : 'auto';
  const colorFollow = source.colorFollow !== false;
  const color = !colorFollow && /^#[0-9a-f]{6}$/i.test(String(source.color || ''))
    ? String(source.color).toUpperCase()
    : null;
  const fontFollow = source.fontFollow !== false;
  const font =
    typeof source.font === 'string' && FIELD_FONT_CHOICE.test(source.font) ? source.font : null;
  const opacityNumber = Number(source.opacity);
  const opacity =
    Number.isFinite(opacityNumber) && opacityNumber >= 0 ? clamp(opacityNumber, 0, 1) : 1;
  const verticalNumber = Number(source.vertical);
  const vertical = Number.isFinite(verticalNumber) ? clamp(verticalNumber, 0, 100) : 50;
  return { size, weight, color, fontFollow, font, opacity, vertical, italic: source.italic === true };
}

/** Per-side prefix/suffix override. Null means follow the field's data style. */
function readAffixStyle(config, key, side) {
  const stored =
    config.fieldAffixes &&
    config.fieldAffixes[key] &&
    typeof config.fieldAffixes[key][`${side}Style`] === 'object'
      ? config.fieldAffixes[key][`${side}Style`]
      : {};
  const source =
    Object.keys(stored).length ||
    key !== 'shutter' ||
    side !== 'suffix' ||
    config.fixed?.enabled !== true ||
    config.fixed.styleId !== 'viewfinder'
      ? stored
      : VIEWFINDER_SHUTTER_QUOTE_STYLE;
  const sizeNumber = Number(source.size);
  const size =
    Number.isFinite(sizeNumber) && sizeNumber > 0 ? clamp(sizeNumber, 0.2, 5) : null;
  const weightNumber = Number(source.weight);
  const weight = [300, 400, 500, 600, 700].includes(weightNumber)
    ? weightNumber
    : null;
  const colorFollow = source.colorFollow !== false;
  const color =
    !colorFollow && /^#[0-9a-f]{6}$/i.test(String(source.color || ''))
      ? String(source.color).toUpperCase()
      : null;
  const fontFollow = source.fontFollow !== false;
  const font =
    !fontFollow &&
    typeof source.font === 'string' &&
    FIELD_FONT_CHOICE.test(source.font)
      ? source.font
      : null;
  const opacityNumber = Number(source.opacity);
  const opacity =
    Number.isFinite(opacityNumber) && opacityNumber >= 0
      ? clamp(opacityNumber, 0, 1)
      : null;
  const verticalNumber = Number(source.vertical);
  const vertical = Number.isFinite(verticalNumber) ? clamp(verticalNumber, 0, 100) : 50;
  return {
    size,
    weight,
    color,
    font,
    opacity,
    vertical,
    italic: typeof source.italic === 'boolean' ? source.italic : null,
  };
}

function resolveFieldFontFamily(config, style, roleFamily) {
  const fallback =
    config._fonts?.[roleFamily] || (roleFamily === 'serif' ? FONT_SERIF : FONT_SANS);
  if (style.fontFollow || !style.font) return fallback;
  if (style.font === 'mixed') return roleFamily === 'serif' ? FONT_SERIF : FONT_SANS;
  if (style.font === 'sans') return FONT_SANS;
  if (style.font === 'serif') return FONT_SERIF;
  if (style.font === 'mono') return FONT_MONO;
  if (style.font.startsWith('logo:')) {
    const font = TEXT_LOGO_FONTS.find((candidate) => candidate.id === style.font.slice(5));
    if (font) return font.family;
  }
  if (style.font.startsWith('user:')) {
    const family = config._fieldFonts?.[style.font];
    if (family) return family;
  }
  return fallback;
}

function groupUprightForBand(comp, config, group) {
  if (comp.type !== 'frame-full' && comp.type !== 'board') return false;
  if (comp.rotation !== 'left' && comp.rotation !== 'right') return false;
  const globalMode =
    comp.type === 'board'
      ? config.board?.sideRotation === 'upright'
        ? 'upright'
        : 'rotate'
      : config.frame?.sideRotation === 'upright'
        ? 'upright'
        : 'rotate';
  const mode =
    group.id === 'main'
      ? globalMode
      : ['follow', 'rotate', 'upright'].includes(group.rotationMode)
        ? group.rotationMode
        : 'follow';
  return (mode === 'follow' ? globalMode : mode) === 'upright';
}

function drawBandContent(ctx, comp, config, meta, logo, options = {}) {
  const pads = getPads(comp, config);
  const availU = Math.max(8, comp.localW - pads.u * 2);
  const availV = Math.max(8, comp.localH - pads.v * 2);
  const base = getBaseSizes(comp, config);
  const groups = Array.isArray(config.elementGroups) ? config.elementGroups : [];
  if (!groups.length) {
    return { groups: [], availU, availV, padU: pads.u, padV: pads.v, x: 0, y: 0, contentW: 0, contentH: 0 };
  }

  const itemMap = buildTextItemMap(meta, config);
  const patternMap = new Map(
    (Array.isArray(config.customPatterns) ? config.customPatterns : [])
      .filter((entry) => entry && entry.enabled !== false)
      .map((entry) => [entry.id, entry]),
  );
  const patternImages =
    config._patternImages instanceof Map ? config._patternImages : new Map();
  const fontFamilies = config._fonts || { sans: FONT_SANS, serif: FONT_SERIF };
  const ink = config.inkColor || '#26231F';
  const logoTextWeight = (() => {
    const weight = Number(logo?.weight);
    return Number.isFinite(weight) && weight > 0
      ? Math.min(900, Math.max(100, Math.round(weight)))
      : 400;
  })();
  const logoTextColor = logo?.color || ink;
  const overlay = comp.type === 'overlay';
  const detachedPlacement = options.placementMode === 'detached';
  const hasLogo = Boolean(logo && (logo.img || (logo.type === 'text' && logo.text)));
  const logoIsText = Boolean(logo && logo.type === 'text' && logo.text);
  let logoAspect = 1;
  if (hasLogo) {
    if (logoIsText) {
      useFont(ctx, {
        family: logo.fontFamily || FONT_SERIF,
        weight: logoTextWeight,
        size: 100,
        tracking: 0,
      });
      logoAspect = clamp(ctx.measureText(logo.text).width / 100, 0.15, 20);
    } else {
      logoAspect = clamp(Number(logo.aspect) || 1, 0.15, 20);
    }
  }

  const partGlyphs = new Set(PART_SEPARATOR_GLYPHS);

  const rawEntriesFor = (groupTokens) => {
    const raw = [];
    (Array.isArray(groupTokens) ? groupTokens : []).forEach((token, index) => {
      if (!token || typeof token !== 'object') return;
      if (token.type === 'separator') {
        const glyph = token.glyph || '·';
        raw.push({
          type: 'separator',
          glyph,
          index,
          isPart: partGlyphs.has(glyph),
          implicit: token.implicit === true && partGlyphs.has(glyph),
          style: token.style && typeof token.style === 'object' ? token.style : null,
        });
        return;
      }
      if (token.type === 'break') {
        raw.push({
          type: 'break',
          index,
          style: token.style && typeof token.style === 'object' ? token.style : null,
        });
        return;
      }
      if (token.type !== 'element') return;
      if (token.id === 'logo') {
        if (hasLogo) raw.push({ type: 'element', logo: true, tokenId: 'logo', index });
        return;
      }
      if (typeof token.id === 'string' && token.id.startsWith('pattern:')) {
        const patternId = token.id.slice('pattern:'.length);
        const pattern = patternMap.get(patternId);
        const patternImage = patternImages.get(patternId);
        if (pattern && patternImage?.img) {
          raw.push({
            type: 'element',
            pattern,
            patternImage,
            tokenId: token.id,
            index,
          });
        }
        return;
      }
      const item = itemMap.get(token.id);
      if (item) raw.push({ type: 'element', item, tokenId: token.id, index });
    });
    return raw;
  };

  /** Cleans one part: drops leading/trailing field separators and stray breaks. */
  const cleanPartEntries = (entries) => {
    const raw = entries;
    const nextElementAfter = new Array(raw.length).fill(-1);
    let nextElement = -1;
    for (let i = raw.length - 1; i >= 0; i -= 1) {
      nextElementAfter[i] = nextElement;
      if (raw[i].type === 'element') nextElement = i;
    }

    const visible = [];
    let seenElement = false;
    let previousKeptIndex = -2;
    let previousKeptType = null;
    for (let i = 0; i < raw.length; i += 1) {
      const token = raw[i];
      if (token.type === 'element') {
        visible.push(token);
        seenElement = true;
        previousKeptIndex = token.index;
        previousKeptType = 'element';
        continue;
      }
      if (token.type === 'break') {
        if (!seenElement || nextElementAfter[i] < 0) continue;
        visible.push(token);
        previousKeptIndex = token.index;
        previousKeptType = 'break';
        continue;
      }
      if (!seenElement || nextElementAfter[i] < 0) continue;
      // A hidden element between two field-separator runs collapses the later
      // run; explicit adjacent separators remain untouched.
      if (previousKeptType === 'separator' && token.index > previousKeptIndex + 1) continue;
      visible.push(token);
      previousKeptIndex = token.index;
      previousKeptType = 'separator';
    }
    return visible;
  };

  const segmentFor = (entry, fit, widthLimit = availU) => {
    if (entry.type === 'separator') {
      const style = entry.style || {};
      if (entry.glyph === VERTICAL_FIELD_GLYPH) {
        const lengthFactor = styleFactor(style.length, 0.34, 0.05, 1.5);
        const thicknessFactor = styleFactor(style.thickness, 1, 0.2, 5);
        const height = Math.max(1, base.primary * fit * lengthFactor);
        return {
          kind: 'field-divider',
          width: Math.max(1.2, height * 0.19 * thicknessFactor),
          height,
          lengthFactor,
          thicknessFactor,
          gapFactor: styleFactor(style.gap, 1, 0, 4),
          color: styleColor(style.color),
        };
      }
      const size = base.secondary * fit * 0.95 * styleFactor(style.size, 1, 0.2, 3);
      const weight = Math.round(styleFactor(style.weight, 400, 100, 900) / 100) * 100;
      const font = { family: fontFamilies.sans, weight, size, tracking: 0 };
      return {
        kind: 'separator',
        text: entry.glyph,
        font,
        width: measureWidth(ctx, font, entry.glyph),
        height: size * 1.15,
        gapFactor: styleFactor(style.gap, 1, 0, 4),
        color: styleColor(style.color),
      };
    }
    if (entry.logo) {
      let height = base.logo * fit;
      let width = height * logoAspect;
      const maxWidth = widthLimit * (logoIsText ? 0.42 : 0.34);
      if (width > maxWidth) {
        width = maxWidth;
        height = width / logoAspect;
      }
      return { kind: 'logo', width, height };
    }
    if (entry.pattern) {
      const scale = nonNegative(entry.pattern.scale, 1);
      const aspect = clamp(Number(entry.patternImage?.aspect) || 1, 0.05, 20);
      let height = base.logo * fit * scale;
      let width = height * aspect;
      const maxWidth = widthLimit * 0.42;
      if (width > maxWidth) {
        width = maxWidth;
        height = width / aspect;
      }
      return {
        kind: 'pattern',
        image: entry.patternImage.img,
        width,
        height,
      };
    }
    const item = entry.item;
    const role = TEXT_ROLE_STYLES[item.role] || TEXT_ROLE_STYLES.detail;
    const style = readFieldStyle(config, item.key);
    const unit = item.role === 'model' || item.role === 'custom' ? base.primary : base.secondary;
    const dataFamily = resolveFieldFontFamily(config, style, role.family);
    const dataWeight = style.weight === 'auto' ? role.weight : style.weight;
    const makeRun = (text, side = null) => {
      const affix = side ? readAffixStyle(config, item.key, side) : null;
      const fontSize = unit * fit * role.scale * (affix?.size ?? style.size);
      const font = {
        family: affix?.font
          ? resolveFieldFontFamily(
              config,
              { fontFollow: false, font: affix.font },
              role.family,
            )
          : dataFamily,
        weight: affix?.weight ?? dataWeight,
        size: fontSize,
        tracking: fontSize * role.tracking,
        italic: affix?.italic ?? style.italic,
      };
      return {
        text,
        font,
        color: affix?.color ?? style.color,
        opacity: affix?.opacity ?? style.opacity,
        vertical: affix?.vertical ?? style.vertical,
        width: measureWidth(ctx, font, text),
        height: fontSize * role.lineHeight,
      };
    };
    const runs = [];
    if (item.prefix) runs.push({ ...makeRun(item.prefix, 'prefix'), kind: 'prefix' });
    if (item.data) runs.push({ ...makeRun(item.data), kind: 'data' });
    if (item.suffix) runs.push({ ...makeRun(item.suffix, 'suffix'), kind: 'suffix' });
    if (
      config.fixed?.enabled === true &&
      config.fixed.styleId === 'viewfinder' &&
      item.key === 'iso' &&
      runs.length
    ) {
      // The ISO label occupies a fixed three-digit segment slot whether it
      // reads "ISO" or "ISO AUTO". A LCD-style slot keeps the whole readout
      // from shifting when the label mode changes.
      const prefixRun = runs.find((run) => run.kind === 'prefix');
      const dataRun = runs.find((run) => run.kind === 'data');
      if (prefixRun) {
        prefixRun.text = prefixRun.text.trimEnd();
        // Reserve one fixed label slot for both "ISO" and "ISO AUTO". Anchor
        // it on the left so turning AUTO off keeps ISO in place, and size the
        // slot to the longer label so the value stays close to it.
        prefixRun.width =
          Math.max(
            measureWidth(ctx, prefixRun.font, 'ISO AUTO'),
            measureWidth(ctx, prefixRun.font, prefixRun.text),
          ) +
          (dataRun ? dataRun.font.size * 0.15 : 0);
      }
    }
    const fontSize = unit * fit * role.scale * style.size;
    const font = {
      family: dataFamily,
      weight: dataWeight,
      size: fontSize,
      tracking: fontSize * role.tracking,
      italic: style.italic,
    };
    if (
      config.fixed?.enabled === true &&
      config.fixed.styleId === 'viewfinder' &&
      item.key === 'custom:custom-1'
    ) {
      // The viewfinder mode is four independent display positions (P S A M).
      // Only the selected position is lit, but all four positions stay in the
      // layout so changing modes never changes the width of the readout.
      const rawMode = String(item.data || '').trim().toUpperCase();
      const selected = VIEWFINDER_MODES.includes(rawMode) ? rawMode : 'A';
      const selectedIndex = VIEWFINDER_MODES.indexOf(selected);
      const letterWidths = VIEWFINDER_MODES.map((letter) =>
        measureWidth(ctx, font, letter),
      );
      const slotWidth =
        Math.max(...letterWidths) + fontSize * 0.45;
      return {
        kind: 'viewfinder-mode',
        tokenId: item.key,
        role: item.role,
        text: item.text,
        font,
        width: slotWidth * VIEWFINDER_MODES.length,
        height: fontSize * role.lineHeight,
        color: style.color,
        opacity: style.opacity,
        vertical: style.vertical,
        selected,
        selectedIndex,
        slotWidth,
        selectedWidth: letterWidths[selectedIndex],
      };
    }
    return {
      kind: 'text',
      tokenId: item.key,
      role: item.role,
      text: item.text,
      runs,
      font,
      width: runs.reduce((sum, run) => sum + run.width, 0),
      height: runs.reduce((max, run) => Math.max(max, run.height), 0),
      color: style.color,
    };
  };

  const segmentListForAtom = (atom, fit, widthLimit = availU) => [
    segmentFor({ ...atom.element }, fit, widthLimit),
    ...atom.separators.map((separator) => segmentFor(separator, fit, widthLimit)),
  ];

  const preparePart = (entries, widthLimit = availU) => {
    const visible = cleanPartEntries(entries);
    if (!visible.some((token) => token.type === 'element')) return null;
    const atoms = [];
    let currentAtom = null;
    for (const entry of visible) {
      if (entry.type === 'element') {
        if (currentAtom) atoms.push(currentAtom);
        currentAtom = { element: entry, separators: [], breakAfter: false };
      } else if (entry.type === 'break') {
        if (currentAtom) {
          currentAtom.separators = [];
          currentAtom.breakAfter = true;
          currentAtom.breakStyle = entry.style || null;
          atoms.push(currentAtom);
          currentAtom = null;
        }
      } else if (currentAtom) {
        currentAtom.separators.push(entry);
      }
    }
    if (currentAtom) atoms.push(currentAtom);
    if (!atoms.length) return null;

    // Decide line breaks at fit=1, then keep that grouping as the group scales.
    const gapAtOne = base.secondary * 0.44;
    const segmentWidth = (segments) => {
      let width = 0;
      for (let index = 0; index < segments.length; index += 1) {
        if (index > 0) {
          width += separatorBoundaryGap(segments[index - 1], segments[index], gapAtOne);
        }
        width += segments[index].width;
      }
      return width;
    };
    const preparedAtoms = atoms.map((atom) => {
      const segments = segmentListForAtom(atom, 1, widthLimit);
      return { atom, segments, width: segmentWidth(segments) };
    });
    const lineAtoms = [];
    let currentLine = [];
    let currentWidth = 0;
    let lastSegment = null;
    for (const prepared of preparedAtoms) {
      const firstSegment = prepared.segments[0];
      const boundary =
        currentLine.length && lastSegment
          ? separatorBoundaryGap(lastSegment, firstSegment, gapAtOne)
          : 0;
      if (currentLine.length && currentWidth + boundary + prepared.width > widthLimit) {
        lineAtoms.push(currentLine);
        currentLine = [];
        currentWidth = 0;
        lastSegment = null;
      }
      currentWidth += (currentLine.length ? boundary : 0) + prepared.width;
      currentLine.push(prepared.atom);
      lastSegment = prepared.segments[prepared.segments.length - 1] || lastSegment;
      if (prepared.atom.breakAfter) {
        lineAtoms.push(currentLine);
        currentLine = [];
        currentWidth = 0;
        lastSegment = null;
      }
    }
    if (currentLine.length) lineAtoms.push(currentLine);
    return { lineAtoms, widthLimit };
  };

  const measurePart = (part, fit) => {
    const gap = base.secondary * fit * 0.44;
    const lineGap = base.secondary * fit * 0.7;
    const lines = part.lineAtoms.map((atomList) => {
      const segments = atomList.flatMap((atom) =>
        segmentListForAtom(atom, fit, part.widthLimit),
      );
      // A field divider is a vertical rule, not a text glyph. Give it a height
      // relative to the actual nearby text / logo so it stays visually aligned
      // with enlarged fields instead of staying at the base secondary size.
      const contentHeight = segments.reduce(
        (max, segment) =>
          segment.kind === 'field-divider' ? max : Math.max(max, segment.height),
        0,
      );
      if (contentHeight > 0) {
        for (const segment of segments) {
          if (segment.kind !== 'field-divider') continue;
          segment.height = contentHeight * (segment.lengthFactor ?? 0.34);
          segment.width = Math.max(
            1.2,
            segment.height * 0.19 * (segment.thicknessFactor ?? 1),
          );
        }
      }
      let width = 0;
      for (let segmentIndex = 0; segmentIndex < segments.length; segmentIndex += 1) {
        if (segmentIndex > 0) {
          width += separatorBoundaryGap(
            segments[segmentIndex - 1],
            segments[segmentIndex],
            gap,
          );
        }
        width += segments[segmentIndex].width;
      }
      const height = segments.reduce(
        (max, segment) => Math.max(max, segment.height),
        0,
      );
      const lastAtom = atomList[atomList.length - 1];
      const gapAfterFactor =
        lastAtom?.breakAfter && lastAtom.breakStyle
          ? styleFactor(lastAtom.breakStyle.lineGap, 1, 0, 4)
          : 1;
      return { segments, width, height, gapAfterFactor };
    });
    const width = lines.reduce((max, line) => Math.max(max, line.width), 0);
    const height =
      lines.reduce((sum, line) => sum + line.height, 0) +
      lines.slice(0, -1).reduce(
        (sum, line) => sum + lineGap * (line.gapAfterFactor ?? 1),
        0,
      );
    return { lines, gap, lineGap, width, height };
  };

  const buildGroupLayout = (group, uprightMode = false, forcedFit = null) => {
    const sparse = group.positionMode === 'sparse';
    const sparseAlign = group.sparseAlign === 'around' ? 'around' : 'between';
    // Sparse groups are rows: parts stack so every line can use the full
    // available width. Compact groups keep the existing part arrangement.
    const orientation = sparse
      ? 'vertical'
      : group.orientation === 'vertical'
        ? 'vertical'
        : 'horizontal';
    const groupAlign = ['left', 'center', 'right'].includes(group.align)
      ? group.align
      : 'left';
    const sparseTargetWidth = Math.max(1, uprightMode ? availV : availU);
    const raw = rawEntriesFor(group.tokens);
    if (!raw.length) return null;

    // `|` is the vertical divider that splits a group into side-by-side parts.
    // Every other separator and every break stays inside its own part.
    const chunks = [{ entries: [], implicit: false, style: null }];
    for (const entry of raw) {
      if (entry.type === 'separator' && entry.isPart) {
        chunks.push({
          entries: [],
          implicit: entry.implicit === true,
          style: entry.style || null,
        });
      } else {
        chunks[chunks.length - 1].entries.push(entry);
      }
    }
    const preparedParts = chunks
      .map((chunk) => ({
        layout: preparePart(
          chunk.entries,
          sparse ? sparseTargetWidth : availU,
        ),
        implicit: chunk.implicit,
        style: chunk.style,
      }))
      .filter((entry) => entry.layout);
    const parts = preparedParts.map((entry) => entry.layout);
    if (!parts.length) return null;
    const separatorImplicit = preparedParts.map((entry, index) =>
      index > 0 && entry.implicit === true,
    );

    const partGapAtOne = base.secondary * 0.8;
    const separatorAtOne = Math.max(1, base.secondary * 0.08);
    const separatorMetricsAt = (fit) =>
      parts.map((_, index) => {
        if (index === 0) return null;
        const style = preparedParts[index]?.style || {};
        return {
          implicit: preparedParts[index]?.implicit === true,
          thickness: Math.max(
            1,
            separatorAtOne * styleFactor(style.thickness, 1, 0.2, 5) * fit,
          ),
          gap: partGapAtOne * fit * styleFactor(style.gap, 1, 0, 4),
          lengthFactor: styleFactor(style.length, 0.9, 0.05, 1.5),
          color: styleColor(style.color),
        };
      });
    const naturalMetrics = separatorMetricsAt(1);
    const naturalParts = parts.map((part) => measurePart(part, 1));
    const boundarySpan = (metrics, index) =>
      metrics[index] ? metrics[index].thickness + metrics[index].gap * 2 : 0;
    const naturalWidth =
      orientation === 'vertical'
        ? naturalParts.reduce((max, part) => Math.max(max, part.width), 0)
        : naturalParts.reduce((sum, part) => sum + part.width, 0) +
          naturalMetrics.reduce(
            (sum, _, index) => sum + boundarySpan(naturalMetrics, index),
            0,
          );
    const naturalHeight =
      orientation === 'vertical'
        ? naturalParts.reduce((sum, part) => sum + part.height, 0) +
          naturalMetrics.reduce(
            (sum, _, index) => sum + boundarySpan(naturalMetrics, index),
            0,
          )
        : naturalParts.reduce((max, part) => Math.max(max, part.height), 0);
    // When the group is counter-rotated to upright, both its visual width
    // and its visual height travel along the band's long axis. Using the
    // thin border thickness as the height limit would collapse multi-line
    // and vertical groups. Keep both axes in the long-direction space; the
    // border thickness itself is resolved separately from the group width.
    // Frame-full border thickness is resolved from the groups, so upright
    // elements may use the long axis. Background boards have a fixed band
    // thickness, so upright elements must still fit inside both band axes.
    const ignoreThickness =
      (uprightMode && comp.type !== 'board') || options.measureThickness === true;
    const fitU = ignoreThickness
      ? Math.max(availU, availV)
      : uprightMode
        ? availV
        : availU;
    const fitV = ignoreThickness
      ? Math.max(availU, availV)
      : uprightMode
        ? availU
        : availV;
    const baseFit = sparse
      ? Math.max(
          0.05,
          Math.min(
            1,
            sparseTargetWidth / Math.max(1, naturalWidth),
            Math.max(1, uprightMode ? availU : availV) /
              Math.max(1, naturalHeight),
          ),
        )
      : Math.max(
          0.25,
          Math.min(
            1,
            fitU / Math.max(1, naturalWidth),
            fitV / Math.max(1, naturalHeight),
          ),
        );
    // Each group can be proportionally reduced without changing other groups.
    const groupScale = nonNegative(group.scale, 100) / 100;
    const fit = Number.isFinite(forcedFit)
      ? Math.max(0.05, forcedFit)
      : Math.max(0.05, baseFit * groupScale);
    const partGap = base.secondary * fit * 0.8;
    const separatorWidth = Math.max(1, base.secondary * fit * 0.08);
    const separatorMetrics = separatorMetricsAt(fit);
    const measuredParts = parts.map((part) => measurePart(part, fit));
    if (sparse) {
      const distributeLine = (line, partGap) => {
        const segments = line.segments;
        if (!segments.length) return;
        const target = sparseTargetWidth;
        if (segments.length === 1) {
          line.sparseStart = Math.max(0, (target - segments[0].width) / 2);
          line.sparseGaps = [];
        } else {
          // Existing per-token spacing is kept as a minimum margin; flexbox
          // distribution then shares the remaining free space. This keeps the
          // separator "留白" controls meaningful in sparse mode.
          const naturalGaps = segments
            .slice(1)
            .map((segment, index) =>
              separatorBoundaryGap(segments[index], segment, partGap),
            );
          const occupied =
            segments.reduce((sum, segment) => sum + segment.width, 0) +
            naturalGaps.reduce((sum, gap) => sum + gap, 0);
          const free = Math.max(0, target - occupied);
          const positions = [];
          if (sparseAlign === 'around') {
            const extra = free / segments.length;
            let cursor = extra / 2;
            for (let index = 0; index < segments.length; index += 1) {
              positions.push(cursor);
              cursor += segments[index].width + (naturalGaps[index] || 0) + extra;
            }
          } else {
            const extra = free / (segments.length - 1);
            let cursor = 0;
            for (let index = 0; index < segments.length; index += 1) {
              positions.push(cursor);
              cursor += segments[index].width + (naturalGaps[index] || 0) + extra;
            }
          }
          line.sparseStart = positions[0] || 0;
          line.sparseGaps = positions
            .slice(1)
            .map(
              (position, index) =>
                position - (positions[index] + segments[index].width),
            );
        }
        line.width = target;
      };
      for (const part of measuredParts) {
        for (const line of part.lines) distributeLine(line, part.gap);
        part.width = sparseTargetWidth;
      }
    }
    const contentW =
      orientation === 'vertical'
        ? measuredParts.reduce((max, part) => Math.max(max, part.width), 0)
        : measuredParts.reduce((sum, part) => sum + part.width, 0) +
          separatorMetrics.reduce(
            (sum, _, index) => sum + boundarySpan(separatorMetrics, index),
            0,
          );
    const contentH =
      orientation === 'vertical'
        ? measuredParts.reduce((sum, part) => sum + part.height, 0) +
          separatorMetrics.reduce(
            (sum, _, index) => sum + boundarySpan(separatorMetrics, index),
            0,
          )
        : measuredParts.reduce((max, part) => Math.max(max, part.height), 0);
    return {
      orientation,
      align: groupAlign,
      parts: measuredParts,
      separatorImplicit,
      separatorMetrics,
      partGap,
      separatorWidth,
      contentW,
      contentH,
      fit,
      sparse,
      sparseAlign,
    };
  };

  let groupsWithLayout = groups
    .map((group) => {
      const uprightMode =
        !detachedPlacement && !overlay && groupUprightForBand(comp, config, group);
      return { group, uprightMode, layout: buildGroupLayout(group, uprightMode) };
    })
    .filter((entry) => entry.layout);

  // The film fixed layout puts its credits and metadata on one line. They are
  // separate groups (so one can hug each side) but must share the same type
  // size, so use the smallest group fit for every film group.
  if (
    config.fixed?.enabled === true &&
    config.fixed.styleId === 'film' &&
    groupsWithLayout.length > 1
  ) {
    const widthsPerFit = groupsWithLayout.reduce(
      (sum, entry) => sum + entry.layout.contentW / Math.max(0.001, entry.layout.fit),
      0,
    );
    const fitForWidth = (availU * 0.96) / Math.max(1, widthsPerFit);
    const commonFit = Math.min(
      ...groupsWithLayout.map((entry) => entry.layout.fit),
      fitForWidth,
    );
    groupsWithLayout = groupsWithLayout
      .map((entry) => ({
        ...entry,
        layout: buildGroupLayout(entry.group, entry.uprightMode, commonFit),
      }))
      .filter((entry) => entry.layout);
  }

  const layoutGroups = [];
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const toCanvasBox = (box) => {
    if (comp.rotation === 'left') {
      return {
        x: comp.band.x + box.y,
        y: comp.band.y + comp.band.h - (box.x + box.w),
        w: box.h,
        h: box.w,
      };
    }
    if (comp.rotation === 'right') {
      return {
        x: comp.band.x + comp.band.w - (box.y + box.h),
        y: comp.band.y + box.x,
        w: box.h,
        h: box.w,
      };
    }
    return {
      x: comp.band.x + box.x,
      y: comp.band.y + box.y,
      w: box.w,
      h: box.h,
    };
  };

  for (const entry of groupsWithLayout) {
    const { group, layout } = entry;
    const groupScale = nonNegative(group.scale, 100);
    const useDirection = detachedPlacement || overlay;
    const upright = entry.uprightMode === true;
    let rotationAngle = 0;
    if (useDirection) {
      rotationAngle = normalizeGroupRotation(
        group.rotation,
        groupRotationFromDirection(group.direction),
      );
    } else if (!upright) {
      rotationAngle =
        comp.rotation === 'left' ? 270 : comp.rotation === 'right' ? 90 : 0;
    }
    const radians = (rotationAngle * Math.PI) / 180;
    const absCos = Math.abs(Math.cos(radians));
    const absSin = Math.abs(Math.sin(radians));
    const visualW = useDirection
      ? Math.max(1, Math.round(absCos * layout.contentW + absSin * layout.contentH))
      : layout.contentW;
    const visualH = useDirection
      ? Math.max(1, Math.round(absSin * layout.contentW + absCos * layout.contentH))
      : layout.contentH;
    const xPct = clamp(Number(group.x) || 0, 0, 100) / 100;
    const frameFull = config.style === 'frame' && config.frame?.kind === 'full';
    const frameYEnabled =
      !detachedPlacement &&
      !overlay &&
      config.style === 'frame' &&
      (frameFull || groupScale < 100);
    const yPct =
      detachedPlacement || overlay
        ? clamp(Number(group.y) || 0, 0, 100) / 100
        : config.style === 'frame' && !frameYEnabled
          ? 0.5
          : clamp(
              Number(config.style === 'frame' ? group.frameY : group.y) || 0,
              0,
              100,
            ) / 100;

    let visualX;
    let visualY;
    let slackU;
    let slackV;
    if (detachedPlacement) {
      const detachBounds = comp._detachBounds || {
        x: 0,
        y: 0,
        w: comp.canvasW,
        h: comp.canvasH,
      };
      slackU = Math.max(0, detachBounds.w - visualW);
      slackV = Math.max(0, detachBounds.h - visualH);
      visualX = detachBounds.x + xPct * slackU;
      visualY = detachBounds.y + yPct * slackV;
    } else if (overlay) {
      slackU = Math.max(0, availU - visualW);
      slackV = Math.max(0, availV - visualH);
      visualX = pads.u + xPct * slackU;
      visualY = pads.v + yPct * slackV;
    } else {
      // Upright content exchanges its visual width/height with the band
      // axes. Its centre still travels along the band, so the available
      // slack must use the visually aligned extents instead of the raw
      // layout extents. This also lets narrower groups use the full border
      // width once the widest upright group has set the frame thickness.
      slackU = Math.max(0, availU - (upright ? layout.contentH : layout.contentW));
      slackV = Math.max(0, availV - (upright ? layout.contentW : layout.contentH));
      visualX = pads.u + xPct * slackU;
      visualY = pads.v + yPct * slackV;
    }
    // The upright group is drawn as a rotated box about its centre.
    // Position the *visual* bounding box inside the padded band, then
    // convert its centre back to the unrotated drawing box. Without this
    // correction the usable range along each band axis is offset by
    // (contentW - contentH) / 2 and edge positions would overflow.
    const uprightBoxX =
      pads.u + xPct * slackU + (layout.contentH - layout.contentW) / 2;
    const uprightBoxY =
      pads.v + yPct * slackV + (layout.contentW - layout.contentH) / 2;
    const box = {
      x: overlay || detachedPlacement ? visualX : upright ? uprightBoxX : pads.u + xPct * slackU,
      y: overlay || detachedPlacement ? visualY : upright ? uprightBoxY : pads.v + yPct * slackV,
      w: overlay || detachedPlacement ? visualW : layout.contentW,
      h: overlay || detachedPlacement ? visualH : layout.contentH,
    };
    if (
      !overlay &&
      !detachedPlacement &&
      comp.type === 'frame-full' &&
      config.fixed?.enabled === true &&
      config.fixed.styleId === 'viewfinder' &&
      group.id === 'main'
    ) {
      // Include the viewfinder's decorative dot/icon and the bracket counter
      // when centering the row. paintViewfinderDecorations measures the same
      // group, so both the text and the artwork follow this offset.
      box.x += viewfinderCenterShift(ctx, comp, box, pads);
    }
    const baseCanvasBox =
      overlay || detachedPlacement
        ? { x: visualX, y: visualY, w: visualW, h: visualH }
        : toCanvasBox(box);
    const canvasBox = upright
      ? {
          x: baseCanvasBox.x + baseCanvasBox.w / 2 - layout.contentW / 2,
          y: baseCanvasBox.y + baseCanvasBox.h / 2 - layout.contentH / 2,
          w: layout.contentW,
          h: layout.contentH,
        }
      : baseCanvasBox;

    layoutGroups.push({
      id: group.id,
      name: group.name,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      xPct: xPct * 100,
      yPct: yPct * 100,
      fit: layout.fit,
      contentW: layout.contentW,
      contentH: layout.contentH,
      visualW,
      visualH,
      rotation: rotationAngle,
      bandRotation: comp.rotation,
      upright,
      sparse: layout.sparse === true,
      detached: detachedPlacement,
      placementMode: detachedPlacement ? 'detached' : overlay ? 'overlay' : 'band',
      slackU,
      slackV,
      padsU: pads.u,
      padsV: pads.v,
      availU,
      availV,
      canvas: canvasBox,
      hidden: group.hidden === true,
    });

    if (group.hidden === true) continue;
    if (options.measureOnly === true) continue;

    if (useDirection) {
      const centerX = visualX + visualW / 2;
      const centerY = visualY + visualH / 2;
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(radians);
      drawGroup(ctx, layout, {
        x: -layout.contentW / 2,
        y: -layout.contentH / 2,
        w: layout.contentW,
        h: layout.contentH,
      });
      ctx.restore();
    } else if (upright) {
      const centerX = box.x + box.w / 2;
      const centerY = box.y + box.h / 2;
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(comp.rotation === 'left' ? Math.PI / 2 : -Math.PI / 2);
      ctx.translate(-centerX, -centerY);
      drawGroup(ctx, layout, box);
      ctx.restore();
    } else {
      drawGroup(ctx, layout, box);
    }
  }

  ctx.restore();
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  return {
    groups: layoutGroups,
    availU,
    availV,
    padU: pads.u,
    padV: pads.v,
    x: 0,
    y: 0,
    contentW: 0,
    contentH: 0,
  };

  function drawGroup(context, layout, box) {
    context.save();
    if (overlay) {
      context.shadowColor = isLightColor(ink) ? 'rgba(0, 0, 0, 0.42)' : 'rgba(255, 255, 255, 0.5)';
      context.shadowBlur = Math.max(2, base.secondary * layout.fit * 0.28);
      context.shadowOffsetX = 0;
      context.shadowOffsetY = Math.max(1, base.secondary * layout.fit * 0.08);
    } else {
      context.shadowColor = 'transparent';
      context.shadowBlur = 0;
      context.shadowOffsetX = 0;
      context.shadowOffsetY = 0;
    }
    context.textBaseline = 'middle';
    context.textAlign = 'left';

    const vertical = layout.orientation === 'vertical';
    const drawSeparator = (x, y, wide, metric) => {
      context.save();
      context.shadowColor = 'transparent';
      context.shadowBlur = 0;
      context.shadowOffsetX = 0;
      context.shadowOffsetY = 0;
      context.fillStyle = metric?.color || withAlpha(ink, overlay ? 0.36 : 0.3);
      const thickness = metric?.thickness ?? layout.separatorWidth;
      const lengthFactor = metric?.lengthFactor ?? 0.9;
      if (wide) {
        context.fillRect(x, y, thickness, layout.contentH * lengthFactor);
      } else {
        context.fillRect(x, y, layout.contentW * lengthFactor, thickness);
      }
      context.restore();
    };
    const drawPart = (part, left, top) => {
      let lineTop = top;
      for (const line of part.lines) {
        const offset =
          layout.align === 'center'
            ? (part.width - line.width) / 2
            : layout.align === 'right'
              ? part.width - line.width
              : 0;
        let lineCursor =
          left + offset + (Number.isFinite(line.sparseStart) ? line.sparseStart : 0);
        let previousSegment = null;
        let segmentIndex = 0;
        const sparseGaps = Array.isArray(line.sparseGaps) ? line.sparseGaps : null;
        const lineCenterY = lineTop + line.height / 2;
        for (const segment of line.segments) {
          if (previousSegment) {
            lineCursor += sparseGaps
              ? Number(sparseGaps[segmentIndex - 1]) || 0
              : separatorBoundaryGap(previousSegment, segment, part.gap);
          }
          if (segment.kind === 'logo') {
            if (logoIsText) {
              useFont(context, {
                family: logo.fontFamily || FONT_SERIF,
                weight: logoTextWeight,
                size: segment.height,
                tracking: 0,
              });
              context.fillStyle = logoTextColor;
              context.fillText(logo.text, lineCursor, lineCenterY);
            } else {
              context.imageSmoothingEnabled = true;
              context.imageSmoothingQuality = 'high';
              try {
                context.drawImage(
                  logo.img,
                  lineCursor,
                  lineCenterY - segment.height / 2,
                  segment.width,
                  segment.height,
                );
              } catch {
                /* A broken upload must never stop the rest of the watermark. */
              }
            }
          } else if (segment.kind === 'pattern') {
            context.save();
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';
            try {
              context.drawImage(
                segment.image,
                lineCursor,
                lineCenterY - segment.height / 2,
                segment.width,
                segment.height,
              );
            } catch {
              /* A broken uploaded pattern must never stop the rest of the watermark. */
            }
            context.restore();
          } else if (segment.kind === 'separator') {
            useFont(context, segment.font);
            context.fillStyle = segment.color || withAlpha(ink, 0.45);
            context.fillText(segment.text, lineCursor, lineCenterY);
          } else if (segment.kind === 'field-divider') {
            context.fillStyle = segment.color || withAlpha(ink, 0.45);
            roundedRectPath(
              context,
              lineCursor,
              lineCenterY - segment.height / 2,
              segment.width,
              segment.height,
              Math.min(segment.width * 0.25, segment.height * 0.06),
            );
            context.fill();
          } else if (segment.kind === 'viewfinder-mode') {
            const identity = segment.role === 'model' || segment.role === 'custom';
            const defaultAlpha = identity ? 1 : overlay ? 0.8 : 0.68;
            const opacity = segment.opacity ?? 1;
            const alpha = (segment.color ? 1 : defaultAlpha) * opacity;
            const x =
              lineCursor +
              segment.selectedIndex * segment.slotWidth +
              (segment.slotWidth - segment.selectedWidth) / 2;
            const y =
              lineTop +
              segment.height / 2 +
              (line.height - segment.height) * ((segment.vertical ?? 50) / 100);
            useFont(context, segment.font);
            context.fillStyle = segment.color
              ? alpha >= 0.999
                ? segment.color
                : withAlpha(segment.color, alpha)
              : withAlpha(ink, alpha);
            context.fillText(segment.selected, x, y);
          } else {
            const identity = segment.role === 'model' || segment.role === 'custom';
            const defaultAlpha = identity ? 1 : overlay ? 0.8 : 0.68;
            const runs = Array.isArray(segment.runs) && segment.runs.length
              ? segment.runs
              : [{ text: segment.text, font: segment.font, color: segment.color }];
            let runCursor = lineCursor;
            for (const run of runs) {
              const opacity = run.opacity ?? 1;
              const alpha = (run.color ? 1 : defaultAlpha) * opacity;
              const runY =
                lineTop +
                run.height / 2 +
                (line.height - run.height) * ((run.vertical ?? 50) / 100);
              useFont(context, run.font);
              context.fillStyle = run.color
                ? alpha >= 0.999
                  ? run.color
                  : withAlpha(run.color, alpha)
                : withAlpha(ink, alpha);
              context.fillText(run.text, runCursor, runY);
              runCursor += run.width;
            }
          }
          lineCursor += segment.width;
          previousSegment = segment;
          segmentIndex += 1;
        }
        lineTop += line.height + part.lineGap * (line.gapAfterFactor ?? 1);
      }
    };

    if (vertical) {
      let top = box.y;
      layout.parts.forEach((part, partIndex) => {
        if (partIndex > 0) {
          const metric = layout.separatorMetrics?.[partIndex];
          const gap = metric?.gap ?? layout.partGap;
          const thickness = metric?.thickness ?? layout.separatorWidth;
          const lengthFactor = metric?.lengthFactor ?? 0.9;
          top += gap;
          if (!layout.separatorImplicit?.[partIndex]) {
            const lineWidth = layout.contentW * lengthFactor;
            drawSeparator(
              box.x + (layout.contentW - lineWidth) / 2,
              top,
              false,
              metric,
            );
          }
          top += thickness + gap;
        }
        const offset =
          layout.align === 'center'
            ? (layout.contentW - part.width) / 2
            : layout.align === 'right'
              ? layout.contentW - part.width
              : 0;
        drawPart(part, box.x + offset, top);
        top += part.height;
      });
    } else {
      let cursor = box.x;
      const centerY = box.y + layout.contentH / 2;
      layout.parts.forEach((part, partIndex) => {
        if (partIndex > 0) {
          const metric = layout.separatorMetrics?.[partIndex];
          const gap = metric?.gap ?? layout.partGap;
          const thickness = metric?.thickness ?? layout.separatorWidth;
          const lineHeight = Math.max(1, layout.contentH * (metric?.lengthFactor ?? 0.9));
          cursor += gap;
          if (!layout.separatorImplicit?.[partIndex]) {
            drawSeparator(
              cursor,
              centerY - lineHeight / 2,
              true,
              metric,
            );
          }
          cursor += thickness + gap;
        }
        drawPart(part, cursor, box.y + (layout.contentH - part.height) / 2);
        cursor += part.width;
      });
    }
    context.restore();
  }
}

function applyBandTransform(ctx, comp) {
  if (comp.rotation === 'left') {
    ctx.translate(comp.band.x, comp.band.y + comp.band.h);
    ctx.rotate(-Math.PI / 2);
  } else if (comp.rotation === 'right') {
    ctx.translate(comp.band.x + comp.band.w, comp.band.y);
    ctx.rotate(Math.PI / 2);
  } else {
    ctx.translate(comp.band.x, comp.band.y);
  }
}

let paperProbe = null;

function getProbeContext(width, height) {
  if (!paperProbe) {
    if (typeof document !== 'undefined') {
      paperProbe = document.createElement('canvas');
    } else if (typeof OffscreenCanvas !== 'undefined') {
      paperProbe = new OffscreenCanvas(1, 1);
    } else {
      return null;
    }
  }
  paperProbe.width = Math.max(1, width);
  paperProbe.height = Math.max(1, height);
  const context = paperProbe.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  return context;
}

function imageSizeOf(image) {
  const width =
    Number(
      image?.naturalWidth ||
        image?.videoWidth ||
        image?.displayWidth ||
        image?.codedWidth ||
        image?.width,
    ) || 0;
  const height =
    Number(
      image?.naturalHeight ||
        image?.videoHeight ||
        image?.displayHeight ||
        image?.codedHeight ||
        image?.height,
    ) || 0;
  return { width, height };
}

function coverRect(srcW, srcH, dstW, dstH) {
  const sourceRatio = srcW / Math.max(1, srcH);
  const destRatio = dstW / Math.max(1, dstH);
  if (sourceRatio > destRatio) {
    const sw = srcH * destRatio;
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / destRatio;
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

/** Blurred cover of the photo for the "虚化渐变" paper. */
function paintBlurPaper(ctx, image, comp, config, clipRect = null) {
  const source = config._fixedPaperImage || image;
  const { width: srcW, height: srcH } = imageSizeOf(source);
  const strength = clamp(Number(config.paperBlur) || 0, 0, 100);
  // Higher strength → a much smaller probe that gets upscaled into a heavy
  // blur. At 0 the probe is close to the canvas resolution.
  const divisor = Math.pow(2, (strength / 100) * 8.5);
  const probeW = Math.max(4, Math.min(1536, Math.round(comp.canvasW / divisor)));
  const probeH = Math.max(4, Math.round((probeW * comp.canvasH) / Math.max(1, comp.canvasW)));
  const probe = getProbeContext(probeW, probeH);
  if (!probe || !srcW || !srcH) return false;
  const crop = coverRect(srcW, srcH, comp.canvasW, comp.canvasH);
  probe.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, probeW, probeH);
  ctx.save();
  if (clipRect) {
    ctx.beginPath();
    ctx.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h);
    ctx.clip();
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(paperProbe, 0, 0, comp.canvasW, comp.canvasH);
  const overlayStrength = clamp(Number(config.paperOverlayStrength) || 0, 0, 100);
  const overlayAlpha = overlayStrength / 100;
  const scrimRetain = 1 - overlayAlpha * 0.9;
  const scrim = ctx.createLinearGradient(0, 0, comp.canvasW, comp.canvasH);
  scrim.addColorStop(0, `rgba(12, 16, 14, ${0.34 * scrimRetain})`);
  scrim.addColorStop(0.55, `rgba(8, 12, 10, ${0.44 * scrimRetain})`);
  scrim.addColorStop(1, `rgba(5, 8, 7, ${0.58 * scrimRetain})`);
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, comp.canvasW, comp.canvasH);
  if (overlayAlpha > 0) {
    ctx.globalAlpha = overlayAlpha * 0.9;
    ctx.fillStyle = normalizeHex(config.paperOverlayColor, '#FFFFFF');
    ctx.fillRect(0, 0, comp.canvasW, comp.canvasH);
  }
  ctx.restore();
  return true;
}

export const ACCENT_FALLBACK_COLORS = [
  '#E9E1D3',
  '#DDE7E4',
  '#E9DED6',
  '#E1E3E9',
  '#E5E9DC',
];

function circularHueDistance(a, b) {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

/**
 * Monet-like automatic accents: samples the photo, finds up to five distinct
 * chromatic hues, and converts each into a soft light surface colour suitable
 * for dark ink. Low-colour / greyscale photos fall back to neutral accents so
 * the picker always offers five usable choices.
 */
export function deriveAccentPalette(image) {
  const { width: srcW, height: srcH } = imageSizeOf(image);
  const size = 40;
  const probe = getProbeContext(size, size);
  if (!probe || !srcW || !srcH) return [...ACCENT_FALLBACK_COLORS];
  try {
    probe.drawImage(image, 0, 0, srcW, srcH, 0, 0, size, size);
  } catch {
    return [...ACCENT_FALLBACK_COLORS];
  }
  let pixels;
  try {
    pixels = probe.getImageData(0, 0, size, size).data;
  } catch {
    return [...ACCENT_FALLBACK_COLORS];
  }
  const buckets = new Float64Array(12);
  const hueSums = new Float64Array(12);
  const satSums = new Float64Array(12);
  let weightSum = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] < 16) continue;
    const [hue, saturation, lightness] = rgbToHsl(
      pixels[index],
      pixels[index + 1],
      pixels[index + 2],
    );
    if (lightness < 0.06 || lightness > 0.96) continue;
    if (saturation < 0.07) continue;
    // Mid-tones with stronger colour dominate; pure shadows and blown-out
    // highlights barely move the result.
    const weight = (0.3 + saturation) * (1 - Math.min(1, Math.abs(lightness - 0.5) * 1.5));
    if (weight <= 0) continue;
    const bucket = Math.min(11, Math.floor(hue / 30));
    buckets[bucket] += weight;
    hueSums[bucket] += hue * weight;
    satSums[bucket] += saturation * weight;
    weightSum += weight;
  }
  if (weightSum < 0.8) return [...ACCENT_FALLBACK_COLORS];

  const candidates = [];
  for (let bucket = 0; bucket < buckets.length; bucket += 1) {
    if (buckets[bucket] <= 0) continue;
    candidates.push({
      weight: buckets[bucket],
      hue: hueSums[bucket] / buckets[bucket],
      saturation: satSums[bucket] / buckets[bucket],
    });
  }
  candidates.sort((a, b) => b.weight - a.weight);

  // Keep the strongest hues but reject near-duplicates so the five menu
  // choices stay visibly distinct.
  const picked = [];
  for (const candidate of candidates) {
    if (
      picked.every((existing) => circularHueDistance(existing.hue, candidate.hue) >= 16) &&
      picked.length < 5
    ) {
      picked.push(candidate);
    }
  }

  const colors = picked.map((candidate) =>
    hslToHex(
      candidate.hue,
      clamp(0.24 + candidate.saturation * 0.5, 0.24, 0.64),
      0.87,
    ),
  );
  for (const fallback of ACCENT_FALLBACK_COLORS) {
    if (colors.length >= 5) break;
    if (!colors.includes(fallback)) colors.push(fallback);
  }
  return colors.slice(0, 5);
}

/**
 * Two usable versions of the photo accents for the split-colour layout: the
 * original hue at a stronger tone for the accent block, and a whitened tone
 * for the light block.
 */
export const VIEWFINDER_COUNTER_MAX = 9999;
export const VIEWFINDER_BUFFER_MAX = 99;

/** Picks 3:2 or 4:3 for the viewfinder window; orientation follows the photo. */
export function resolveViewfinderAspect(mode, width, height) {
  const longest = Math.max(1, Math.max(Number(width) || 0, Number(height) || 0));
  const shortest = Math.max(1, Math.min(Number(width) || 0, Number(height) || 0));
  const ratio = longest / shortest;
  if (mode === '3:2') return 3 / 2;
  if (mode === '4:3') return 4 / 3;
  return Math.abs(ratio - 3 / 2) <= Math.abs(ratio - 4 / 3) ? 3 / 2 : 4 / 3;
}

/** Remaining-shot counter for the viewfinder, truncated (never rounded) to 0.1k. */
export function viewfinderCounterParts(value) {
  const count = Math.min(
    VIEWFINDER_COUNTER_MAX,
    Math.max(0, Math.trunc(Number(value) || 0)),
  );
  if (count < 1000) return { number: String(count), suffix: '' };
  const tenths = Math.floor(count / 100);
  return { number: `${Math.floor(tenths / 10)}.${tenths % 10}`, suffix: 'k' };
}

export function formatViewfinderCounter(value) {
  const { number, suffix } = viewfinderCounterParts(value);
  return `${number}${suffix}`;
}

export function formatViewfinderCounterFrame(value) {
  const { number, suffix } = viewfinderCounterParts(value);
  return `[${number}${suffix}]`;
}

/**
 * What the bracket counter currently represents. Remaining shots use the
 * card-capacity display (with the reserved "k" slot); buffer mode uses the
 * Nikon-style fixed "r" + two-digit continuous-shooting count.
 */
export function viewfinderCounterDisplay(config) {
  if (config?.viewfinder?.counterMode === 'buffer') {
    const raw = Number(config.viewfinder.buffer);
    const value = clamp(
      Math.trunc(Number.isFinite(raw) ? raw : 11),
      0,
      VIEWFINDER_BUFFER_MAX,
    );
    return {
      mode: 'buffer',
      prefix: 'r',
      number: String(value).padStart(2, '0'),
      suffix: '',
      value,
    };
  }
  const raw = Number(config?.viewfinder?.counter);
  const value = clamp(
    Math.trunc(Number.isFinite(raw) ? raw : 100),
    0,
    VIEWFINDER_COUNTER_MAX,
  );
  const { number, suffix } = viewfinderCounterParts(value);
  return { mode: 'remaining', prefix: '', number, suffix, value };
}

/** Bracketed text used by the inspector's live preview and field summary. */
export function formatViewfinderCounterDisplay(config) {
  const display = viewfinderCounterDisplay(config);
  return `[${display.prefix}${display.number}${display.suffix}]`;
}

/**
 * Measure the fixed seven-segment counter area. Like a real LCD, the number
 * field and the "k" suffix slot are always present, so the brackets keep the
 * same width whether the count ends in "k" or not.
 */
function viewfinderCounterMetrics(ctx, comp, box) {
  const fontSize = Math.max(8, Math.min(box.h * 0.72, comp.localH * 0.36));
  const kFontSize = fontSize * 0.56;
  const kGap = fontSize * 0.1;
  const bracketW = fontSize * 0.2;
  const innerGap = fontSize * 0.12;
  const numberFont = `700 italic ${fontSize}px ${FONT_VIEWFINDER_DSEG}`;
  const kFont = `500 ${kFontSize}px ${FONT_SANS}`;
  ctx.save();
  ctx.font = numberFont;
  const widestDigits = Math.max(
    ctx.measureText('999').width,
    ctx.measureText('9.9').width,
  );
  ctx.font = kFont;
  const kWidth = ctx.measureText('k').width;
  ctx.restore();
  const kSlot = kWidth + kGap;
  const boxWidth = bracketW * 2 + innerGap * 2 + widestDigits + kSlot;
  return {
    fontSize,
    kFontSize,
    kGap,
    bracketW,
    innerGap,
    numberFont,
    kFont,
    widestDigits,
    kWidth,
    kSlot,
    boxWidth,
  };
}

/** Width of the decorative dot + metering icon and of the counter on both sides. */
function viewfinderRowMetrics(ctx, comp, box) {
  const iconSize = Math.max(6, Math.min(box.h * 0.64, comp.localH * 0.36));
  const gap = iconSize * 0.7;
  const dotRadius = iconSize * 0.2;
  const leftWidth = gap + iconSize + gap * 0.9 + dotRadius * 2;
  const counter = viewfinderCounterMetrics(ctx, comp, box);
  const rightWidth = gap * 0.9 + counter.boxWidth;
  return { iconSize, gap, dotRadius, leftWidth, rightWidth, counter };
}

/**
 * The viewfinder readout is one visual row: the dot, metering icon, info text
 * and the counter. Center that complete row under the photo instead of only
 * centering the text group (which used to make the row drift to the right).
 */
function viewfinderCenterShift(ctx, comp, box, pads) {
  const metrics = viewfinderRowMetrics(ctx, comp, box);
  const rowWidth = box.w + metrics.leftWidth + metrics.rightWidth;
  const targetX = (comp.localW - rowWidth) / 2 + metrics.leftWidth;
  const leftLimit = Math.max(4, pads.u * 0.2);
  const rightLimit = comp.localW - Math.max(4, pads.u * 0.2);
  const minShift = leftLimit - (box.x - metrics.leftWidth);
  const maxShift = rightLimit - (box.x + box.w + metrics.rightWidth);
  if (minShift > maxShift) return 0;
  return clamp(targetX - box.x, minShift, maxShift);
}

function viewfinderWindowLongSide(comp) {
  const length =
    comp?.zone === 'left' || comp?.zone === 'right'
      ? Number(comp?.windowH)
      : Number(comp?.windowW);
  return Number.isFinite(length) ? Math.max(0, length) : 0;
}

/**
 * The reference OVF readout spans about 80% of the image width. If the
 * naturally measured row is wider than that, compress the whole row
 * horizontally around its center. Keeping the scale at 1 for already-small
 * rows avoids stretching.
 */
function viewfinderInfoScale(comp, rowWidth) {
  const windowWidth = viewfinderWindowLongSide(comp);
  if (!(windowWidth > 0) || !(rowWidth > 0)) return 1;
  return Math.min(1, (windowWidth * VIEWFINDER_INFO_WIDTH_RATIO) / rowWidth);
}

function applyViewfinderInfoScale(ctx, comp, config) {
  if (
    config?.fixed?.enabled !== true ||
    config.fixed.styleId !== 'viewfinder'
  ) {
    return;
  }
  const scale = Number(comp?._viewfinderInfoScale);
  if (!(scale > 0) || Math.abs(scale - 1) < 0.001) return;
  const center = (Number(comp.localW) || 0) / 2;
  ctx.translate(center, 0);
  ctx.scale(scale, 1);
  ctx.translate(-center, 0);
}

function drawViewfinderMeteringIcon(ctx, iconSize, mode) {
  const half = iconSize / 2;
  const corner = iconSize * 0.34;
  const inset = iconSize * 0.12;
  const dotAt = (x, y, radius) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };

  // Every classic DSLR metering icon sits inside the AF-area brackets.
  ctx.beginPath();
  ctx.moveTo(-half + inset, -half + inset + corner);
  ctx.lineTo(-half + inset, -half + inset);
  ctx.lineTo(-half + inset + corner, -half + inset);
  ctx.moveTo(half - inset - corner, -half + inset);
  ctx.lineTo(half - inset, -half + inset);
  ctx.lineTo(half - inset, -half + inset + corner);
  ctx.moveTo(half - inset, half - inset - corner);
  ctx.lineTo(half - inset, half - inset);
  ctx.lineTo(half - inset - corner, half - inset);
  ctx.moveTo(-half + inset + corner, half - inset);
  ctx.lineTo(-half + inset, half - inset);
  ctx.lineTo(-half + inset, half - inset - corner);
  ctx.stroke();

  if (mode === 'center') {
    ctx.beginPath();
    ctx.arc(0, 0, iconSize * 0.27, 0, Math.PI * 2);
    ctx.stroke();
    dotAt(0, 0, iconSize * 0.085);
    return;
  }

  if (mode === 'evaluative') {
    const step = iconSize * 0.2;
    const radius = iconSize * 0.07;
    for (let row = -1; row <= 1; row += 1) {
      for (let column = -1; column <= 1; column += 1) {
        dotAt(column * step, row * step, radius);
      }
    }
    return;
  }

  if (mode === 'partial') {
    const radius = iconSize * 0.27;
    ctx.beginPath();
    ctx.arc(0, 0, radius, Math.PI * 0.58, Math.PI * 1.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    return;
  }

  if (mode === 'highlight') {
    dotAt(0, 0, iconSize * 0.085);
    ctx.beginPath();
    for (let index = 0; index < 8; index += 1) {
      const angle = (index * Math.PI) / 4;
      ctx.moveTo(
        Math.cos(angle) * iconSize * 0.19,
        Math.sin(angle) * iconSize * 0.19,
      );
      ctx.lineTo(
        Math.cos(angle) * iconSize * 0.31,
        Math.sin(angle) * iconSize * 0.31,
      );
    }
    ctx.stroke();
    return;
  }

  // Spot: a single small meter point inside the brackets.
  dotAt(0, 0, iconSize * 0.13);
}

export function splitAccentVariants(colors) {
  const source =
    Array.isArray(colors) && colors.length
      ? colors.slice(0, 5)
      : ACCENT_FALLBACK_COLORS;
  const original = [];
  const whitened = [];
  for (const entry of source) {
    const { r, g, b } = hexToRgb(entry);
    const [hue, saturation] = rgbToHsl(r, g, b);
    original.push(
      hslToHex(hue, clamp(0.3 + saturation * 0.55, 0.34, 0.72), 0.5),
    );
    whitened.push(
      hslToHex(hue, clamp(saturation * 0.55, 0.1, 0.32), 0.94),
    );
  }
  return { original, whitened };
}

function paintFrameBorderColors(ctx, comp, config, paper, image) {
  if (comp.style !== 'frame') return;
  const frame = config.frame || {};
  const mode = frame.borderColorMode === 'info' || frame.borderColorMode === 'all'
    ? frame.borderColorMode
    : 'uniform';
  if (mode === 'uniform') return;
  const lineWidths = comp.frameLines || {};
  const outer = Math.max(0, Number(lineWidths.outerWidth) || 0);
  const inner = Math.max(0, Number(lineWidths.innerWidth) || 0);
  const paperColor = normalizeHex(paper || config.paperColor, '#F3EEE4');
  const resolveSideColor = (value) => (value === 'blur' ? 'blur' : normalizeHex(value, paperColor));
  const fillRectWithColor = (rect, color) => {
    if (!rect || rect.w <= 0 || rect.h <= 0) return;
    if (color === 'blur') {
      if (image && paintBlurPaper(ctx, image, comp, config, rect)) return;
      ctx.save();
      ctx.fillStyle = paperColor;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  };

  if (comp.type === 'frame-single') {
    const side = comp.side;
    const color = resolveSideColor(
      mode === 'info' ? frame.infoColor : frame.sideColors?.[side],
    );
    fillRectWithColor(comp.band, color);
    return;
  }
  if (comp.type !== 'frame-full') return;
  const canvasW = Number(comp.canvasW) || 0;
  const canvasH = Number(comp.canvasH) || 0;
  const photo = comp.photo;
  if (!photo) return;
  const topH = Math.max(0, photo.y - outer - inner);
  const bottomH = Math.max(0, canvasH - outer - (photo.y + photo.h) - inner);
  const leftW = Math.max(0, photo.x - outer - inner);
  const rightW = Math.max(0, canvasW - outer - (photo.x + photo.w) - inner);
  const interiorY = outer + topH;
  const interiorH = Math.max(0, canvasH - outer * 2 - topH - bottomH);

  const sideRect = (side) => {
    if (side === 'top') {
      return { x: outer, y: outer, w: Math.max(0, canvasW - outer * 2), h: topH };
    }
    if (side === 'bottom') {
      return {
        x: outer,
        y: canvasH - outer - bottomH,
        w: Math.max(0, canvasW - outer * 2),
        h: bottomH,
      };
    }
    if (side === 'left') {
      return { x: outer, y: interiorY, w: leftW, h: interiorH };
    }
    return { x: canvasW - outer - rightW, y: interiorY, w: rightW, h: interiorH };
  };

  if (mode === 'info') {
    const side = ['top', 'right', 'bottom', 'left'].includes(comp.zone) ? comp.zone : 'bottom';
    if (side === 'top' || side === 'bottom') {
      fillRectWithColor(sideRect(side), resolveSideColor(frame.infoColor));
    } else {
      // Info colors span the full border length, including the corners.
      const rect =
        side === 'left'
          ? { x: outer, y: outer, w: leftW, h: Math.max(0, canvasH - outer * 2) }
          : {
              x: canvasW - outer - rightW,
              y: outer,
              w: rightW,
              h: Math.max(0, canvasH - outer * 2),
            };
      fillRectWithColor(rect, resolveSideColor(frame.infoColor));
    }
    return;
  }

  for (const side of ['top', 'bottom', 'left', 'right']) {
    fillRectWithColor(sideRect(side), resolveSideColor(frame.sideColors?.[side]));
  }
}
/**
 * Draws the paper layer according to the active preset:
 *  - solid / custom: one flat paper colour
 *  - auto:          a Monet-like tint derived from the photo
 *  - blur:          a heavily blurred, darkened extension of the photo
 * Overlay mode never shows paper, so it always falls back to a flat fill.
 */
function paintPaper(ctx, image, comp, config) {
  const width = comp.canvasW;
  const height = comp.canvasH;
  const preset = config.paperPreset || 'custom';
  let result = null;
  let painted = false;
  if ((comp.style === 'frame' || comp.style === 'board') && image) {
    if (preset === 'blur' && paintBlurPaper(ctx, image, comp, config)) {
      painted = true;
    } else if (preset === 'auto') {
      const fixed = Array.isArray(config._fixedAccentPalette)
        ? config._fixedAccentPalette
        : null;
      const palette =
        fixed && fixed.length >= 5 ? fixed.slice(0, 5) : deriveAccentPalette(image);
      const index = Math.min(4, Math.max(0, Math.trunc(Number(config.paperAccent) || 0)));
      const accent = palette[index] || palette[0];
      if (accent) {
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, width, height);
        result = { palette, index };
        painted = true;
      }
    }
  }
  const paper = normalizeHex(config.paperColor, '#F3EEE4');
  if (!painted) {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);
  }
  paintFrameBorderColors(ctx, comp, config, paper, image);
  return result;
}

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (!r) {
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function paintPhotoShadowRect(ctx, rect, radius, shadow) {
  if (!rect || shadow <= 0) return;
  const minSide = Math.min(rect.w, rect.h);
  const strength = shadow / 100;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.shadowColor = 'rgba(5, 7, 6, 0.48)';
  ctx.shadowBlur = Math.max(2, minSide * 0.085 * strength);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, minSide * 0.028 * strength);
  ctx.fillStyle = '#1E1D1A';
  roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fill();
  ctx.restore();
}

function paintBoardShadow(ctx, comp) {
  paintPhotoShadowRect(ctx, comp.photo, comp.boardRadius, comp.boardShadow);
}


function paintBoardPhoto(ctx, image, comp) {
  if (!image) return;
  const { photo, boardRadius } = comp;
  paintBoardShadow(ctx, comp);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (boardRadius > 0) {
    roundedRectPath(ctx, photo.x, photo.y, photo.w, photo.h, boardRadius);
    ctx.clip();
  }
  ctx.drawImage(image, photo.x, photo.y, photo.w, photo.h);
  ctx.restore();
}

function fillFrameRing(ctx, outer, inner, color) {
  if (outer.w <= 0 || outer.h <= 0 || inner.w <= 0 || inner.h <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(outer.x, outer.y, outer.w, outer.h);
  ctx.rect(inner.x, inner.y, inner.w, inner.h);
  ctx.fillStyle = color;
  ctx.fill('evenodd');
  ctx.restore();
}

/**
 * Adds the two optional frame lines. Only the outer line casts its shadow
 * inward. The lines live outside the white border (never on top of it), so the
 * border widths and the photo geometry remain untouched; the shadow is clipped
 * to the actual border ring and is therefore visible only on the border side.
 */
function paintInsetLinerShadow(ctx, edge, thickness, lineWidth, shortSide, alpha) {
  const drawGradient = (x, y, width, height, x0, y0, x1, y1) => {
    if (width <= 0 || height <= 0 || alpha <= 0) return;
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    gradient.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
    gradient.addColorStop(0.32, `rgba(0, 0, 0, ${alpha * 0.58})`);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, width, height);
  };
  const depth = Math.max(lineWidth * 2.4, (Number(shortSide) || 0) * 0.035, 6);
  const top = Math.min(thickness.top, depth);
  const right = Math.min(thickness.right, depth);
  const bottom = Math.min(thickness.bottom, depth);
  const left = Math.min(thickness.left, depth);
  const edgeX = edge.x + edge.w;
  const edgeY = edge.y + edge.h;
  if (top > 0) {
    drawGradient(
      edge.x,
      edge.y,
      edge.w,
      top,
      edge.x,
      edge.y,
      edge.x,
      edge.y + top,
    );
  }
  if (bottom > 0) {
    drawGradient(
      edge.x,
      edgeY - bottom,
      edge.w,
      bottom,
      edge.x,
      edgeY,
      edge.x,
      edgeY - bottom,
    );
  }
  if (left > 0) {
    drawGradient(
      edge.x,
      edge.y,
      left,
      edge.h,
      edge.x,
      edge.y,
      edge.x + left,
      edge.y,
    );
  }
  if (right > 0) {
    drawGradient(
      edgeX - right,
      edge.y,
      right,
      edge.h,
      edgeX,
      edge.y,
      edgeX - right,
      edge.y,
    );
  }
}

function paintInnerLinerShadow(ctx, comp) {
  const lines = comp.frameLines;
  const innerLine = Number(lines?.innerWidth) || 0;
  if (!innerLine || !lines.innerShadow) return;
  const { photo } = comp;
  if (!photo || photo.w <= 0 || photo.h <= 0) return;
  const alpha = Math.min(0.85, (Number(lines.innerShadowStrength) / 100) * 1.05);
  if (alpha <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(photo.x, photo.y, photo.w, photo.h);
  ctx.clip();
  paintInsetLinerShadow(
    ctx,
    photo,
    { top: photo.h, right: photo.w, bottom: photo.h, left: photo.w },
    innerLine,
    comp.S,
    alpha,
  );
  ctx.restore();
}

function paintNestedShadow(ctx, comp, config, nested) {
  if (!nested || config?.nestedShadow !== true) return;
  if (comp.style !== 'frame' && comp.style !== 'board') return;
  const { photo } = comp;
  if (!photo || photo.w <= 0 || photo.h <= 0) return;
  const alpha = Math.min(0.85, (Number(config.nestedShadowStrength) / 100) * 1.05);
  if (alpha <= 0) return;
  ctx.save();
  if (comp.style === 'board' && comp.boardRadius > 0) {
    roundedRectPath(ctx, photo.x, photo.y, photo.w, photo.h, comp.boardRadius);
  } else {
    ctx.beginPath();
    ctx.rect(photo.x, photo.y, photo.w, photo.h);
  }
  ctx.clip();
  // Same inset language as the liner shadows, but this one belongs to the
  // outer layout and falls on the nested layout, never on the raw photo.
  const edgeUnit = Math.max(1, (Number(comp.S) || 0) * 0.02);
  paintInsetLinerShadow(
    ctx,
    photo,
    { top: photo.h, right: photo.w, bottom: photo.h, left: photo.w },
    edgeUnit,
    comp.S,
    alpha,
  );
  ctx.restore();
}

function paintFrameDecorations(ctx, comp) {
  const lines = comp.frameLines;
  if (!lines) return;
  const outerLine = Number(lines.outerWidth) || 0;
  const innerLine = Number(lines.innerWidth) || 0;
  if (!outerLine && !innerLine) return;
  const { photo } = comp;
  const canvasW = Number(comp.canvasW) || 0;
  const canvasH = Number(comp.canvasH) || 0;
  const borderOuter = {
    x: outerLine,
    y: outerLine,
    w: Math.max(0, canvasW - outerLine * 2),
    h: Math.max(0, canvasH - outerLine * 2),
  };
  const borderInner = {
    x: photo.x - innerLine,
    y: photo.y - innerLine,
    w: photo.w + innerLine * 2,
    h: photo.h + innerLine * 2,
  };
  const thickness = {
    top: Math.max(0, borderInner.y - borderOuter.y),
    right: Math.max(0, borderOuter.x + borderOuter.w - (borderInner.x + borderInner.w)),
    bottom: Math.max(0, borderOuter.y + borderOuter.h - (borderInner.y + borderInner.h)),
    left: Math.max(0, borderInner.x - borderOuter.x),
  };
  if (!Object.values(thickness).some((value) => value > 0.5)) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(borderOuter.x, borderOuter.y, borderOuter.w, borderOuter.h);
  ctx.rect(borderInner.x, borderInner.y, borderInner.w, borderInner.h);
  ctx.clip('evenodd');

  if (outerLine && lines.outerShadow) {
    const alpha = Math.min(0.85, (Number(lines.outerShadowStrength) / 100) * 1.05);
    paintInsetLinerShadow(ctx, borderOuter, thickness, outerLine, comp.S, alpha);
  }

  ctx.restore();

  if (outerLine > 0) {
    fillFrameRing(
      ctx,
      { x: 0, y: 0, w: canvasW, h: canvasH },
      { x: outerLine, y: outerLine, w: canvasW - outerLine * 2, h: canvasH - outerLine * 2 },
      lines.outerColor,
    );
  }
  if (innerLine > 0) {
    fillFrameRing(
      ctx,
      borderInner,
      {
        x: borderInner.x + innerLine,
        y: borderInner.y + innerLine,
        w: borderInner.w - innerLine * 2,
        h: borderInner.h - innerLine * 2,
      },
      lines.innerColor,
    );
  }
}

/**
 * The solid border colour directly behind a group in a full frame. Returns
 * null for paper-coloured, blurred, or non-separated sides so their existing
 * auto colours remain untouched.
 */
function frameBandBackground(comp, config, side) {
  if (comp.type !== 'frame-full' || config.style !== 'frame') return null;
  const frame = config.frame || {};
  const mode = frame.borderColorMode;
  if (mode !== 'info' && mode !== 'all') return null;
  let raw = null;
  if (mode === 'info') {
    if (side === comp.zone) raw = frame.infoColor;
  } else {
    raw = frame.sideColors?.[side];
  }
  if (raw === 'blur') {
    return Number(config.paperOverlayStrength) > 0
      ? normalizeHex(config.paperOverlayColor, '#FFFFFF')
      : '#2F3531';
  }
  return /^#[0-9a-f]{6}$/i.test(String(raw || '')) ? String(raw).toUpperCase() : null;
}

function applyBandContrast(config, logo, background) {
  if (!background) return { config, logo };
  const nextConfig =
    config.inkFollowPaper === false
      ? config
      : { ...config, inkColor: readableInk(background) };
  let nextLogo = logo;
  if (logo?.type !== 'text' && logo?.variants) {
    nextLogo = isLightColor(background)
      ? logo.variants.onLight || logo
      : logo.variants.onDark || logo;
  }
  return { config: nextConfig, logo: nextLogo };
}

function drawComposedGroups(ctx, comp, config, meta, logo) {
  const groups = Array.isArray(config.elementGroups) ? config.elementGroups : [];
  const overlayMode = comp.type === 'overlay';
  const useSideBands =
    (comp.type === 'frame-full' &&
      (comp.fullMode === 'equal' ||
        comp.fullMode === 'opposite' ||
        (config.fixed?.enabled && comp.fullMode === 'weighted')) &&
      comp.bands) ||
    (comp.type === 'board' && comp.bands && Object.keys(comp.bands).length > 1);

  if (!useSideBands) {
    if (overlayMode) {
      ctx.save();
      let layout;
      try {
        applyBandTransform(ctx, comp);
        layout = drawBandContent(ctx, comp, config, meta, logo);
      } finally {
        ctx.restore();
      }
      return {
        ...layout,
        groups: layout.groups.map((group) => ({
          ...group,
          comp,
          availU: layout.availU,
          availV: layout.availV,
        })),
      };
    }

    const attachedGroups = groups.filter((group) => group.detached !== true);
    const detachedGroups = groups.filter((group) => group.detached === true);
    let primary = null;
    const combined = [];

    if (attachedGroups.length) {
      const band = applyBandContrast(
        config,
        logo,
        frameBandBackground(comp, config, comp.zone),
      );
      ctx.save();
      let layout;
      try {
        applyBandTransform(ctx, comp);
        applyViewfinderInfoScale(ctx, comp, band.config);
        layout = drawBandContent(
          ctx,
          comp,
          { ...band.config, elementGroups: attachedGroups },
          meta,
          band.logo,
        );
      } finally {
        ctx.restore();
      }
      primary = layout;
      for (const groupLayout of layout.groups) {
        combined.push({
          ...groupLayout,
          comp,
          availU: layout.availU,
          availV: layout.availV,
        });
      }
    }

    if (detachedGroups.length) {
      const layout = drawBandContent(
        ctx,
        comp,
        { ...config, elementGroups: detachedGroups },
        meta,
        logo,
        { placementMode: 'detached' },
      );
      if (!primary) primary = layout;
      for (const groupLayout of layout.groups) {
        combined.push({
          ...groupLayout,
          comp,
          availU: layout.availU,
          availV: layout.availV,
        });
      }
    }

    return {
      ...(primary || {
        groups: [],
        availU: 0,
        availV: 0,
        padU: 0,
        padV: 0,
        x: 0,
        y: 0,
        contentW: 0,
        contentH: 0,
      }),
      groups: combined,
    };
  }

  const sides =
    comp.type === 'board'
      ? ['top', 'right', 'bottom', 'left'].filter((side) => comp.bands?.[side])
      : ['top', 'right', 'bottom', 'left'];
  const sideForGroup = (group) => {
    if (group.id === 'main') return comp.zone;
    if (comp.type === 'frame-full') {
      const frameSides =
        comp.fullMode === 'opposite'
          ? [
              comp.zone,
              comp.zone === 'top'
                ? 'bottom'
                : comp.zone === 'bottom'
                  ? 'top'
                  : comp.zone === 'left'
                    ? 'right'
                    : 'left',
            ]
          : ['top', 'right', 'bottom', 'left'];
      return frameSides.includes(group.frameSide) ? group.frameSide : comp.zone;
    }
    if (comp.type === 'board') {
      return comp.bands?.[group.boardSide] ? group.boardSide : comp.zone;
    }
    return comp.zone;
  };
  const attachedBySide = new Map();
  const detachedBySide = new Map();
  for (const group of groups) {
    const side = sideForGroup(group);
    const map = group.detached === true ? detachedBySide : attachedBySide;
    if (!map.has(side)) map.set(side, []);
    map.get(side).push(group);
  }

  const order = [comp.zone, ...sides.filter((side) => side !== comp.zone)];
  const compForSide = (side) => {
    const band = comp.bands[side];
    if (!band) return null;
    return {
      ...comp,
      band: band.band,
      localW: band.localW,
      localH: band.localH,
      layoutLocalH: band.layoutLocalH,
      rotation: band.rotation,
    };
  };
  let primary = null;
  const combined = [];

  for (const side of order) {
    const sideGroups = attachedBySide.get(side);
    if (!sideGroups?.length) continue;
    const sideComp = compForSide(side);
    if (!sideComp) continue;
    const band = applyBandContrast(
      config,
      logo,
      frameBandBackground(comp, config, side),
    );
    ctx.save();
    let sideLayout;
    try {
      applyBandTransform(ctx, sideComp);
      sideLayout = drawBandContent(
        ctx,
        sideComp,
        { ...band.config, elementGroups: sideGroups },
        meta,
        band.logo,
      );
    } finally {
      ctx.restore();
    }
    if (!primary || side === comp.zone) primary = sideLayout;
    for (const groupLayout of sideLayout.groups) {
      combined.push({
        ...groupLayout,
        comp: sideComp,
        availU: sideLayout.availU,
        availV: sideLayout.availV,
      });
    }
  }

  // Detached groups are drawn after the band groups so they can freely cross
  // over the photo, frame or board without being clipped by a band context.
  for (const side of order) {
    const sideGroups = detachedBySide.get(side);
    if (!sideGroups?.length) continue;
    const sideComp = compForSide(side);
    if (!sideComp) continue;
    const sideLayout = drawBandContent(
      ctx,
      sideComp,
      { ...config, elementGroups: sideGroups },
      meta,
      logo,
      { placementMode: 'detached' },
    );
    if (!primary) primary = sideLayout;
    for (const groupLayout of sideLayout.groups) {
      combined.push({
        ...groupLayout,
        comp: sideComp,
        availU: sideLayout.availU,
        availV: sideLayout.availV,
      });
    }
  }

  return {
    ...(primary || {
      groups: [],
      availU: 0,
      availV: 0,
      padU: 0,
      padV: 0,
      x: 0,
      y: 0,
      contentW: 0,
      contentH: 0,
    }),
    groups: combined,
  };
}

/**
 * Paint the complete print (paper, photo and watermark) into an already-sized
 * context. The context is expected to be in composition coordinates unless a
 * `scale` is supplied.
 */
function paintViewfinderDecorations(ctx, comp, config, meta, logo) {
  if (!comp.band) return;
  const main = (Array.isArray(config.elementGroups) ? config.elementGroups : []).find(
    (group) => group.id === 'main',
  );
  if (!main) return;
  const measure = drawBandContent(
    ctx,
    comp,
    { ...config, elementGroups: [main] },
    meta,
    logo,
    { measureOnly: true },
  );
  const group = measure?.groups?.[0];
  if (!group || group.contentW <= 0 || group.contentH <= 0) return;
  const box = {
    x: group.x,
    y: group.y,
    w: group.contentW,
    h: group.contentH,
  };

  const green = normalizeHex(config.inkColor, VIEWFINDER_GREEN);
  const metering = VIEWFINDER_METERING_IDS.includes(config.viewfinder?.metering)
    ? config.viewfinder.metering
    : 'evaluative';
  const pads = getPads(comp, config);
  const leftLimit = Math.max(4, pads.u * 0.2);
  const rightLimit = comp.localW - Math.max(4, pads.u * 0.2);
  const centerY = box.y + box.h / 2;
  const row = viewfinderRowMetrics(ctx, comp, box);
  comp._viewfinderInfoScale = viewfinderInfoScale(
    comp,
    box.w + row.leftWidth + row.rightWidth,
  );
  const { iconSize, gap, dotRadius } = row;
  const iconX = box.x - gap - iconSize;
  const dotX = iconX - gap * 0.9 - dotRadius;

  ctx.save();
  applyBandTransform(ctx, comp);
  applyViewfinderInfoScale(ctx, comp, config);
  ctx.fillStyle = green;
  ctx.strokeStyle = green;
  ctx.lineCap = 'round';

  if (dotX - dotRadius >= leftLimit && iconX >= leftLimit) {
    ctx.beginPath();
    ctx.arc(dotX, centerY, dotRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(iconX + iconSize / 2, centerY);
    ctx.lineWidth = Math.max(1, iconSize * 0.075);
    drawViewfinderMeteringIcon(ctx, iconSize, metering);
    ctx.restore();
  }

  const counter = viewfinderCounterDisplay(config);
  const {
    fontSize,
    bracketW,
    innerGap,
    numberFont,
    kFont,
    kWidth,
    kSlot,
    boxWidth,
  } = row.counter;
  const labelX = box.x + box.w + gap * 0.9;

  if (labelX + boxWidth <= rightLimit) {
    const bracketH = fontSize * 0.92;
    const stroke = Math.max(1, fontSize * 0.075);
    const top = centerY - bracketH / 2;
    const bottom = centerY + bracketH / 2;
    const left = labelX;
    const right = labelX + boxWidth;
    ctx.lineWidth = stroke;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(left + bracketW, top);
    ctx.lineTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.lineTo(left + bracketW, bottom);
    ctx.moveTo(right - bracketW, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right - bracketW, bottom);
    ctx.stroke();

    ctx.font = numberFont;
    const counterText = `${counter.prefix}${counter.number}`;
    const digitsWidth = ctx.measureText(counterText).width;
    // The "k" segment always occupies the rightmost part of the bracket,
    // even when this value is below 1000. The number right-aligns against
    // that reserved slot, so the frame never changes width.
    const contentRight = right - bracketW - innerGap;
    const contentX = contentRight - kSlot - digitsWidth;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = green;
    ctx.fillText(counterText, contentX, centerY);
    if (counter.mode === 'remaining' && counter.suffix) {
      ctx.font = kFont;
      ctx.fillText(
        counter.suffix,
        contentRight - kWidth,
        centerY + fontSize * 0.24,
      );
    }
  }
  ctx.restore();
}

function paintFixedDecorations(ctx, comp, config, meta, logo) {
  const fixed = config.fixed;
  if (!fixed?.enabled || config.style !== 'frame') return;
  if (fixed.styleId === 'duotone') {
    if (comp.type !== 'frame-single' || comp.side !== 'bottom' || !comp.band) return;
    const band = comp.band;
    const main = (Array.isArray(config.elementGroups) ? config.elementGroups : []).find(
      (group) => group.id === 'main',
    );
    // The colour block is one third of the band when there is room. On a
    // shorter band it must never be narrower than the left element group,
    // so grow it to the group's width instead of shrinking the group.
    let groupWidth = 0;
    if (main) {
      const measure = drawBandContent(
        ctx,
        comp,
        { ...config, elementGroups: [main] },
        meta,
        logo,
        { measureOnly: true },
      );
      const left = measure?.groups?.[0];
      if (left && Number(left.contentW) > 0) {
        const pads = getPads(comp, config);
        groupWidth = left.contentW + pads.u * 2;
      }
    }
    const blockWidth = Math.max(
      1,
      Math.min(band.w, Math.round(Math.max(band.w / 3, groupWidth))),
    );
    ctx.save();
    ctx.fillStyle = normalizeHex(config.frame?.infoColor, '#B85C3B');
    ctx.fillRect(band.x, band.y, blockWidth, band.h);
    ctx.restore();
    return;
  }
  if (comp.type !== 'frame-full') return;
  if (fixed.styleId === 'viewfinder') {
    paintViewfinderDecorations(ctx, comp, config, meta, logo);
    return;
  }
  if (fixed.styleId !== 'film') return;
  const bands = comp.bands;
  if (!bands?.top || !bands?.bottom) return;
  const canvasW = Number(comp.canvasW) || 0;
  const S = Number(comp.S) || Math.min(canvasW, Number(comp.canvasH) || 0);
  const amber = normalizeHex(config.inkColor, '#E6A64A');
  const holeColor = '#F4E8D3';
  const topBand = bands.top.band;
  const bottomBand = bands.bottom.band;
  const count = Math.max(6, Math.min(12, Math.round(canvasW / Math.max(40, S * 0.27))));
  const spacing = canvasW / count;
  const holeW = spacing * 0.36;
  const holeH = Math.max(8, topBand.h * 0.19);
  const radius = Math.max(2, holeH * 0.18);

  ctx.save();
  ctx.fillStyle = holeColor;
  for (let index = 0; index < count; index += 1) {
    const centerX = spacing * (index + 0.5);
    const x = centerX - holeW / 2;
    const topY = topBand.y + Math.max(4, topBand.h * 0.12);
    const bottomY = bottomBand.y + bottomBand.h - Math.max(4, bottomBand.h * 0.1) - holeH;
    roundedRectPath(ctx, x, topY, holeW, holeH, radius);
    ctx.fill();
    roundedRectPath(ctx, x, bottomY, holeW, holeH, radius);
    ctx.fill();
  }

  let labelSize = Math.max(10, topBand.h * 0.13);
  if (meta && logo) {
    const bandComp = {
      ...comp,
      band: bottomBand,
      localW: bands.bottom.localW,
      localH: bands.bottom.localH,
      layoutLocalH: bands.bottom.layoutLocalH,
      rotation: bands.bottom.rotation,
    };
    const filmMeasure = drawBandContent(ctx, bandComp, config, meta, logo, {
      measureOnly: true,
    });
    const filmFit = filmMeasure?.groups?.[0]?.fit;
    if (filmFit) {
      labelSize = Math.max(10, getBaseSizes(bandComp, config).primary * filmFit);
    }
  }
  ctx.fillStyle = amber;
  ctx.font = `400 ${labelSize}px ${FONT_FILM_DOT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const pad = Math.max(12, S * 0.022);
  const labelY = topBand.y + topBand.h * 0.63;
  ctx.fillText('SAFETY FILM 400', pad, labelY);
  ctx.textAlign = 'right';
  ctx.fillText('24A', canvasW - pad, labelY);
  ctx.restore();
}

export function paintComposition(ctx, image, comp, config, meta, logo, scale = 1, nested = false) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const accentInfo = paintPaper(ctx, image, comp, config);
  paintFrameDecorations(ctx, comp);
  paintFixedDecorations(ctx, comp, config, meta, logo);
  if (image) {
    try {
      if (comp.style === 'board') {
        paintBoardPhoto(ctx, image, comp);
      } else {
        ctx.drawImage(image, comp.photo.x, comp.photo.y, comp.photo.w, comp.photo.h);
      }
    } catch (error) {
      // Surface the error to the caller; the paper remains as a graceful base.
      ctx.restore();
      throw error;
    }
  }
  paintInnerLinerShadow(ctx, comp);
  paintNestedShadow(ctx, comp, config, nested);

  let layout = null;
  layout = drawComposedGroups(ctx, comp, config, meta, logo);

  ctx.restore();
  return {
    layout: layout ? { ...layout, comp } : null,
    accentColors: accentInfo?.palette || null,
    accentIndex: accentInfo?.index ?? null,
  };
}

/** Removes the source-photo aperture while keeping all added print elements. */
function clearPhotoRegion(ctx, comp) {
  if (comp.style === 'overlay') return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  if (comp.style === 'board') {
    roundedRectPath(ctx, comp.photo.x, comp.photo.y, comp.photo.w, comp.photo.h, comp.boardRadius);
    ctx.fill();
  } else {
    ctx.fillRect(comp.photo.x, comp.photo.y, comp.photo.w, comp.photo.h);
  }
  ctx.restore();
}

/**
 * Render only the added artwork for a mask export. The original photo pixels
 * are never painted. Frame and board backgrounds remain, with the photo
 * aperture cleared to transparency; board shadows are drawn before the clear so
 * the shadow and rounded aperture survive as mask elements. Overlay mode starts
 * from a transparent canvas and draws only the watermark groups.
 */
export function paintCompositionMask(ctx, image, comp, config, meta, logo, scale = 1, nested = false) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, comp.canvasW, comp.canvasH);

  let accentInfo = null;
  if (comp.style !== 'overlay') {
    // Auto/blur paper still needs the source image to reproduce the exact
    // background tint or blur, but the image itself is never drawn.
    accentInfo = paintPaper(ctx, image, comp, config);
    paintFrameDecorations(ctx, comp);
    paintFixedDecorations(ctx, comp, config, meta, logo);
    if (comp.style === 'board') paintBoardShadow(ctx, comp);
    clearPhotoRegion(ctx, comp);
    paintInnerLinerShadow(ctx, comp);
    paintNestedShadow(ctx, comp, config, nested);
  }

  const layout = drawComposedGroups(ctx, comp, config, meta, logo);
  ctx.restore();
  return {
    layout: layout ? { ...layout, comp } : null,
    accentColors: accentInfo?.palette || null,
    accentIndex: accentInfo?.index ?? null,
  };
}

/**
 * Full-resolution mask export. The canvas has alpha and is sized to the final
 * composition, including board ratio, padding and rounded-corner geometry.
 */
export function paintMaskToCanvas(canvas, image, meta, config, logo, scale = 1) {
  const renderConfig = resolveFrameAutoWidths(meta, config, logo);
  const comp = getComposition(meta, renderConfig);
  const outputScale = Math.max(1, Number(scale) || 1);
  canvas.width = Math.max(1, Math.round(comp.canvasW * outputScale));
  canvas.height = Math.max(1, Math.round(comp.canvasH * outputScale));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const result = paintCompositionMask(ctx, image, comp, renderConfig, meta, logo, outputScale);
  return {
    comp,
    layout: result.layout,
    accentColors: result.accentColors,
    scale: outputScale,
    width: canvas.width,
    height: canvas.height,
  };
}

function makeMeasureContext() {
  try {
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      return canvas.getContext('2d');
    }
  } catch {
    /* fall through to an offscreen canvas */
  }
  try {
    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(1, 1);
      const ctx = canvas.getContext('2d');
      if (ctx) return ctx;
    }
  } catch {
    /* measurement is unavailable in this environment */
  }
  return null;
}

/**
 * Resize a preview canvas only when its backing store actually changes.
 * Assigning width/height reallocates (and clears) the canvas, which causes a
 * visible flash on every button-driven repaint. Reusing the same GPU-backed
 * surface keeps the previous frame on screen until the new one is drawn.
 */
function preparePreviewCanvas(canvas, width, height) {
  const targetWidth = Math.max(1, Math.round(width));
  const targetHeight = Math.max(1, Math.round(height));
  const resized =
    canvas.width !== targetWidth || canvas.height !== targetHeight;
  if (canvas.width !== targetWidth) canvas.width = targetWidth;
  if (canvas.height !== targetHeight) canvas.height = targetHeight;
  return resized;
}

/**
 * In full-frame modes the border is sized from the largest visible group
 * extent across the border direction. Measure groups at their original
 * scale and resize the frame to contain the largest one exactly;
 * proportional shrinking must not change the border. The resolved thickness
 * is stored as an internal render option so the configured base scale and
 * group typography stay untouched.
 */
export function resolveFrameAutoWidths(meta, config, logo) {
  if (!config || config.style !== 'frame' || config.frame?.kind !== 'full') return config;
  if (config.fixed?.enabled) return config;
  if (config._frameAutoWidthsResolved === true) return config;
  const groups = Array.isArray(config.elementGroups) ? config.elementGroups : [];
  if (!groups.length) return config;
  // A sparse group fills its border; size that border from the group's natural
  // compact layout, not from the already-expanded sparse width.
  const measureGroups = groups.map((group) =>
    group && group.positionMode === 'sparse'
      ? { ...group, positionMode: 'compact', orientation: 'vertical' }
      : group,
  );
  const ctx = makeMeasureContext();
  if (!ctx) return config;
  const baseConfig = config._frameAutoWidths
    ? { ...config, _frameAutoWidths: null }
    : config;
  const atOriginalScale = (list) =>
    list.map((group) =>
      group && Number(group.scale) !== 100 ? { ...group, scale: 100 } : group,
    );
  const comp = getComposition(meta, baseConfig);
  let required = 0;
  const measureOptions = { measureOnly: true, measureThickness: true };
  const considerLayout = (layout, bandRotation) => {
    if (!layout || !Array.isArray(layout.groups)) return;
    const acrossVertical = bandRotation === 'left' || bandRotation === 'right';
    for (const entry of layout.groups) {
      if (!entry) continue;
      // Hidden groups still reserve their position and width; only their
      // drawing is skipped. Keep them in the border sizing pass.
      // The border thickness direction is horizontal on vertical bands and
      // vertical on horizontal bands. Use the visual extent in that
      // direction, at the group's original scale.
      const extent = Math.max(
        0,
        acrossVertical
          ? Number(entry.canvas?.w) || Number(entry.visualW) || Number(entry.contentW) || 0
          : Number(entry.canvas?.h) || Number(entry.visualH) || Number(entry.contentH) || 0,
      );
      const padding = Math.max(0, Number(entry.padsV) || 0) * 2;
      required = Math.max(required, extent + padding);
    }
  };

  if (comp.fullMode === 'opposite' && comp.bands) {
    const opposite =
      comp.zone === 'top'
        ? 'bottom'
        : comp.zone === 'bottom'
          ? 'top'
          : comp.zone === 'left'
            ? 'right'
            : 'left';
    const pair = [comp.zone, opposite];
    for (const side of pair) {
      const band = comp.bands[side];
      if (!band) continue;
      const sideComp = {
        ...comp,
        band: band.band,
        localW: band.localW,
        localH: band.localH,
        layoutLocalH: band.layoutLocalH,
        rotation: band.rotation,
      };
      const sideGroups = measureGroups.filter((group) => {
        if (!group || group.detached === true) return false;
        const groupSide =
          group.id === 'main'
            ? comp.zone
            : pair.includes(group.frameSide)
              ? group.frameSide
              : comp.zone;
        return groupSide === side;
      });
      if (!sideGroups.length) continue;
      const layout = drawBandContent(
        ctx,
        sideComp,
        { ...baseConfig, elementGroups: atOriginalScale(sideGroups) },
        meta,
        logo,
        measureOptions,
      );
      considerLayout(layout, band.rotation);
    }
    if (required > 0.5) {
      return { ...baseConfig, _frameAutoWidths: { info: Math.ceil(required) } };
    }
    return baseConfig;
  }

  if (comp.fullMode === 'equal' && comp.bands) {
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const band = comp.bands[side];
      if (!band) continue;
      const sideComp = {
        ...comp,
        band: band.band,
        localW: band.localW,
        localH: band.localH,
        layoutLocalH: band.layoutLocalH,
        rotation: band.rotation,
      };
      const sideGroups = measureGroups.filter((group) => {
        if (!group || group.detached === true) return false;
        const groupSide =
          group.id === 'main'
            ? comp.zone
            : ['top', 'right', 'bottom', 'left'].includes(group.frameSide)
              ? group.frameSide
              : comp.zone;
        return groupSide === side;
      });
      if (!sideGroups.length) continue;
      const layout = drawBandContent(
        ctx,
        sideComp,
        { ...baseConfig, elementGroups: atOriginalScale(sideGroups) },
        meta,
        logo,
        measureOptions,
      );
      considerLayout(layout, band.rotation);
    }
    if (required > 0.5) {
      return { ...baseConfig, _frameAutoWidths: { full: Math.ceil(required) } };
    }
    return baseConfig;
  }

  const attached = measureGroups.filter((group) => group && group.detached !== true);
  if (!attached.length) return baseConfig;
  const layout = drawBandContent(
    ctx,
    comp,
    { ...baseConfig, elementGroups: atOriginalScale(attached) },
    meta,
    logo,
    measureOptions,
  );
  considerLayout(layout, comp.rotation);
  if (required > 0.5) {
    return { ...baseConfig, _frameAutoWidths: { info: Math.ceil(required) } };
  }
  return baseConfig;
}

/**
 * Full-resolution export render. The canvas is resized to the final
 * composition and the source image is drawn at native resolution.
 */
export function paintToCanvas(canvas, image, meta, config, logo, scale = 1) {
  const renderConfig = resolveFrameAutoWidths(meta, config, logo);
  const comp = getComposition(meta, renderConfig);
  const outputScale = Math.max(1, Number(scale) || 1);
  canvas.width = Math.max(1, Math.round(comp.canvasW * outputScale));
  canvas.height = Math.max(1, Math.round(comp.canvasH * outputScale));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const result = paintComposition(ctx, image, comp, renderConfig, meta, logo, outputScale);
  return {
    comp,
    layout: result.layout,
    accentColors: result.accentColors,
    scale: outputScale,
    width: canvas.width,
    height: canvas.height,
  };
}

/**
 * Draw the scaled preview (or the original photo for before/after compare).
 */
export function renderPreviewCanvas(canvas, image, meta, config, logo, options = {}) {
  const maxEdge = options.maxEdge || PREVIEW_MAX_EDGE;
  const original = Boolean(options.original);
  const renderConfig = original ? config : resolveFrameAutoWidths(meta, config, logo);
  const comp = original ? null : getComposition(meta, renderConfig);
  const W = original ? Math.max(1, Math.round(meta.width)) : comp.canvasW;
  const H = original ? Math.max(1, Math.round(meta.height)) : comp.canvasH;

  // Always give the preview a generous pixel buffer. Large photos are
  // downsampled to ~1800px; small photos are supersampled (up to 6×) so the
  // canvas-drawn watermark stays crisp when the preview fills the stage.
  const scale = Math.max(0.01, Math.min(6, maxEdge / Math.max(W, H)));
  const resized = preparePreviewCanvas(canvas, W * scale, H * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Resizing already clears the backing store. When the size is unchanged,
  // clear synchronously so stale pixels can never bleed through the new
  // composition, without paying for a GPU surface reallocation.
  if (!resized) ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (original) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#D8D2C7';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      canvasW: W,
      canvasH: H,
      scale,
      comp: null,
      layout: null,
      accentColors: null,
      original: true,
    };
  }

  const result = paintComposition(ctx, image, comp, renderConfig, meta, logo, scale);
  return {
    canvasW: W,
    canvasH: H,
    scale,
    comp,
    layout: result.layout,
    accentColors: result.accentColors,
    original: false,
  };
}

/* ------------------------------------------------------------------ */
/* Multi-layout composition                                            */
/* ------------------------------------------------------------------ */

function buildMultiLayerPlan(meta, layers) {
  const W = Math.max(1, Math.round(Number(meta?.width) || 1));
  const H = Math.max(1, Math.round(Number(meta?.height) || 1));
  const list = Array.isArray(layers) ? layers.filter((layer) => layer && typeof layer === 'object') : [];
  if (!list.length) {
    const identity = {
      type: 'multi-empty',
      style: 'overlay',
      canvasW: W,
      canvasH: H,
      photo: { x: 0, y: 0, w: W, h: H },
      band: { x: 0, y: 0, w: W, h: H },
      localW: W,
      localH: H,
      rotation: 'none',
      S: Math.min(W, H),
      sourceW: W,
      sourceH: H,
    };
    return {
      entries: [],
      canvasW: W,
      canvasH: H,
      outerComp: identity,
      outerLayout: null,
      activeEntry: null,
      innerSourceW: W,
      innerSourceH: H,
    };
  }
  let contentW = W;
  let contentH = H;
  const entries = [];
  // The list is outer -> inner. Compose from the innermost layer outwards.
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const layer = list[index];
    const innerW = contentW;
    const innerH = contentH;
    // Each layer must resolve its own auto-sized frame against the source it
    // actually receives. Without this, the active multi-layout layer would
    // fall back to the manual info width and side-upright content would spill
    // or be forced to shrink.
    // Geometry uses the inner composition size, but text fields still need
    // the original photo metadata; otherwise auto-width measurement would
    // omit field text and make the information border too narrow.
    const layerMeta = { ...meta, width: innerW, height: innerH };
    const resolvedLayer = resolveFrameAutoWidths(
      layerMeta,
      layer,
      layer._logo || null,
    );
    const comp = getComposition(layerMeta, resolvedLayer);
    entries.push({ layer: resolvedLayer, comp, innerW, innerH });
    contentW = comp.canvasW;
    contentH = comp.canvasH;
  }
  const outer = entries[entries.length - 1];
  return {
    entries,
    canvasW: contentW,
    canvasH: contentH,
    outerComp: outer?.comp || null,
    outerLayout: null,
    activeEntry: null,
    innerSourceW: W,
    innerSourceH: H,
  };
}

function renderMultiLayerStack(canvas, image, meta, layers, options = {}) {
  const stack = buildMultiLayerPlan(meta, layers);
  const scale = Math.max(0.01, Number(options.scale) || 1);
  const activeLayoutId = options.activeLayoutId || null;
  preparePreviewCanvas(canvas, stack.canvasW * scale, stack.canvasH * scale);
  const target = canvas.getContext('2d');
  if (!target) {
    return { ...stack, comp: stack.outerComp, layout: null, outputComp: stack.outerComp };
  }
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.clearRect(0, 0, canvas.width, canvas.height);

  if (!stack.entries.length) {
    target.fillStyle = '#D8D2C7';
    target.fillRect(0, 0, canvas.width, canvas.height);
    target.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      ...stack,
      comp: stack.outerComp,
      layout: null,
      outputComp: stack.outerComp,
      activeLayout: null,
      accentColors: null,
      accentIndex: null,
    };
  }

  let previous = null;
  let previousIsTemporary = false;
  let activeEntry = null;
  let outerLayout = null;
  let outerComp = stack.outerComp;
  let activeAccent = null;
  let outerAccent = null;
  for (const entry of stack.entries) {
    const source = previous || image;
    const isFinal = entry === stack.entries[stack.entries.length - 1];
    const layerCanvas = document.createElement('canvas');
    layerCanvas.width = Math.max(1, Math.round(entry.comp.canvasW * scale));
    layerCanvas.height = Math.max(1, Math.round(entry.comp.canvasH * scale));
    const layerCtx = layerCanvas.getContext('2d');
    layerCtx.setTransform(1, 0, 0, 1, 0, 0);
    const info = paintComposition(
      layerCtx,
      source,
      entry.comp,
      entry.layer,
      meta,
      entry.layer._logo || null,
      scale,
      Boolean(previous),
    );
    if (entry.layer.id === activeLayoutId) {
      activeEntry = {
        comp: entry.comp,
        layout: info.layout ? { ...info.layout, comp: entry.comp } : null,
        index: stack.entries.indexOf(entry),
      };
      activeAccent = info;
    }
    if (isFinal) {
      outerComp = entry.comp;
      outerLayout = info.layout ? { ...info.layout, comp: entry.comp } : null;
      outerAccent = info;
    }
    if (previousIsTemporary && previous) {
      previous.width = 0;
      previous.height = 0;
    }
    previous = layerCanvas;
    previousIsTemporary = true;
  }

  if (previous) {
    target.drawImage(previous, 0, 0, canvas.width, canvas.height);
    previous.width = 0;
    previous.height = 0;
  }
  return {
    ...stack,
    canvasW: stack.canvasW,
    canvasH: stack.canvasH,
    comp: activeEntry?.comp || outerComp,
    layout: activeEntry?.layout || outerLayout,
    outputComp: outerComp,
    outerLayout,
    activeLayout: activeEntry?.layout || null,
    activeComp: activeEntry?.comp || null,
    activeIndex: activeEntry?.index ?? -1,
    entriesCount: stack.entries.length,
    outerToActive: activeEntry
      ? stack.entries
          .slice(activeEntry.index + 1)
          .reverse()
          .map((entry) => ({
            style: entry.layer.style,
            photo: { ...entry.comp.photo },
            innerW: entry.innerW,
            innerH: entry.innerH,
          }))
      : [],
    accentColors: (activeAccent || outerAccent)?.accentColors || null,
    accentIndex: (activeAccent || outerAccent)?.accentIndex ?? null,
  };
}

/**
 * Preview a full multi-layout stack. The canvas contains the complete nested
 * composition while `comp`/`layout` still describe the layer being edited.
 */
export function renderMultiPreviewCanvas(canvas, image, meta, layers, options = {}) {
  const stack = buildMultiLayerPlan(meta, layers);
  const maxEdge = options.maxEdge || PREVIEW_MAX_EDGE;
  const maxSide = Math.max(stack.canvasW, stack.canvasH, 1);
  const scale = Math.max(0.01, Math.min(6, maxEdge / maxSide));
  const info = renderMultiLayerStack(canvas, image, meta, layers, {
    scale,
    activeLayoutId: options.activeLayoutId || null,
  });
  const layersList = Array.isArray(layers) ? layers.filter(Boolean) : [];
  const activeIndex = layersList.findIndex((layer) => layer.id === options.activeLayoutId);
  return {
    canvasW: stack.canvasW,
    canvasH: stack.canvasH,
    scale,
    comp: info.comp,
    layout: info.layout,
    outputComp: info.outputComp,
    activeLayoutId: options.activeLayoutId || null,
    activeComp: info.activeComp || null,
    activeLayout: info.activeLayout || null,
    dragEnabled: Boolean(options.activeLayoutId),
    outerToActive: info.outerToActive || [],
    accentColors: info.accentColors || null,
    accentIndex: info.accentIndex ?? null,
    isMulti: true,
    original: false,
  };
}

/** Full-resolution multi-layout export into the supplied canvas. */
export function paintMultiToCanvas(canvas, image, meta, layers, scale = 1, options = {}) {
  const outputScale = Math.max(1, Number(scale) || 1);
  const info = renderMultiLayerStack(canvas, image, meta, layers, {
    scale: outputScale,
    activeLayoutId: options.activeLayoutId || null,
  });
  return {
    comp: info.comp,
    layout: info.layout,
    outputComp: info.outputComp,
    scale: outputScale,
    width: canvas.width,
    height: canvas.height,
    canvasW: info.canvasW,
    canvasH: info.canvasH,
    isMulti: true,
  };
}

export function getMultiComposition(meta, layers) {
  const stack = buildMultiLayerPlan(meta, layers);
  return {
    canvasW: stack.canvasW,
    canvasH: stack.canvasH,
    comp: stack.outerComp,
    entries: stack.entries,
    isMulti: true,
  };
}

function renderMultiMaskStack(canvas, image, meta, layers, options = {}) {
  const stack = buildMultiLayerPlan(meta, layers);
  const scale = Math.max(0.01, Number(options.scale) || 1);
  canvas.width = Math.max(1, Math.round(stack.canvasW * scale));
  canvas.height = Math.max(1, Math.round(stack.canvasH * scale));
  const target = canvas.getContext('2d');
  if (!target) return { ...stack, layout: null, outputComp: stack.outerComp };
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.clearRect(0, 0, canvas.width, canvas.height);
  if (!stack.entries.length) {
    return {
      ...stack,
      comp: stack.outerComp,
      layout: null,
      outputComp: stack.outerComp,
      activeLayout: null,
    };
  }
  let previous = null;
  let outerComp = stack.outerComp;
  let outerLayout = null;
  let activeLayout = null;
  let activeComp = null;
  for (const entry of stack.entries) {
    const layerCanvas = document.createElement('canvas');
    layerCanvas.width = Math.max(1, Math.round(entry.comp.canvasW * scale));
    layerCanvas.height = Math.max(1, Math.round(entry.comp.canvasH * scale));
    const ctx = layerCanvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const comp = entry.comp;
    if (entry.layer.style === 'overlay') {
      ctx.clearRect(0, 0, comp.canvasW, comp.canvasH);
      if (previous) {
        ctx.drawImage(previous, 0, 0, comp.canvasW, comp.canvasH);
      }
    } else {
      paintPaper(ctx, image, comp, entry.layer);
      paintFrameDecorations(ctx, comp);
      if (comp.style === 'board') paintBoardShadow(ctx, comp);
      clearPhotoRegion(ctx, comp);
      if (previous) {
        ctx.save();
        if (comp.style === 'board' && comp.boardRadius > 0) {
          roundedRectPath(
            ctx,
            comp.photo.x,
            comp.photo.y,
            comp.photo.w,
            comp.photo.h,
            comp.boardRadius,
          );
          ctx.clip();
        }
        ctx.drawImage(
          previous,
          comp.photo.x,
          comp.photo.y,
          comp.photo.w,
          comp.photo.h,
        );
        ctx.restore();
      }
    }
    paintInnerLinerShadow(ctx, comp);
    paintNestedShadow(ctx, comp, entry.layer, Boolean(previous));
    const layout = drawComposedGroups(
      ctx,
      comp,
      entry.layer,
      meta,
      entry.layer._logo || null,
    );
    if (entry.layer.id === options.activeLayoutId) {
      activeLayout = layout ? { ...layout, comp } : null;
      activeComp = comp;
    }
    if (entry === stack.entries[stack.entries.length - 1]) {
      outerComp = comp;
      outerLayout = layout ? { ...layout, comp } : null;
    }
    ctx.restore();
    if (previous) {
      previous.width = 0;
      previous.height = 0;
    }
    previous = layerCanvas;
  }
  if (previous) {
    target.drawImage(previous, 0, 0, canvas.width, canvas.height);
    previous.width = 0;
    previous.height = 0;
  }
  return {
    ...stack,
    comp: activeComp || outerComp,
    layout: activeLayout || outerLayout,
    outputComp: outerComp,
    activeLayout,
    activeComp,
  };
}

/** Full-resolution masked export for a multi-layout composition. */
export function paintMultiMaskToCanvas(canvas, image, meta, layers, scale = 1) {
  const outputScale = Math.max(1, Number(scale) || 1);
  const info = renderMultiMaskStack(canvas, image, meta, layers, { scale: outputScale });
  return {
    comp: info.comp,
    layout: info.layout,
    outputComp: info.outputComp,
    scale: outputScale,
    width: canvas.width,
    height: canvas.height,
    canvasW: info.canvasW,
    canvasH: info.canvasH,
    isMulti: true,
  };
}
