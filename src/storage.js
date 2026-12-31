import { insertDefaultLineBreak, normalizeElementGroups } from './element-groups.js';
import {
  LAYOUT_LIMIT,
  applyLayoutVisual,
  snapshotLayoutVisual,
} from './layout-workspace.js';
import { HARDWARE_FONTS } from './hardware-fonts.js';
import { normalizeDateSeparator } from './util.js';
import { normalizeGpsSettings } from './gps.js';
import { normalizeModelMappingKey } from './brand-mappings.js';
import {
  PALETTES,
  readableInk,
  VIEWFINDER_BUFFER_MAX,
  VIEWFINDER_COUNTER_MAX,
  VIEWFINDER_METERING_IDS,
} from './renderer.js';
import { boardEqualAllowed, normalizeBoardZone } from './board.js';
import { FIXED_STYLE_IDS, fixedStylePolicy } from './fixed-styles.js';
import {
  BUILT_IN_PRESETS,
  latestBuiltInPresetBatch,
  selectBuiltInPresets,
} from './presets.js';

export const CONFIG_KEY = 'versomark.config.v1';

export const DEFAULT_CONFIG = {
  layoutMode: 'single',
  activeLayoutId: null,
  singleLayout: null,
  multiLayouts: [],
  style: 'frame',
  fixed: { enabled: false, styleId: 'film' },
  board: {
    ratio: 'original',
    zone: 'bottom',
    sideMode: 'info',
    sideRotation: 'rotate',
    padding: 6,
    radius: 3.5,
    shadow: 35,
    keepOriginalSize: false,
  },
  frame: {
    kind: 'full',
    side: 'bottom',
    fullMode: 'equal',
    fullWidth: 6,
    fullThinWidth: 4,
    fullInfoWidth: 10,
    fullMargins: { top: 0, right: 0, bottom: 0, left: 0 },
    singleWidth: 8.5,
    zone: 'bottom',
    sideRotation: 'rotate',
    innerLiner: false,
    innerLinerColor: '#000000',
    innerLinerWidth: 1.2,
    outerLiner: false,
    outerLinerColor: '#000000',
    outerLinerWidth: 1.2,
    outerLinerShadow: false,
    outerLinerShadowStrength: 55,
    innerLinerShadow: false,
    innerLinerShadowStrength: 55,
    borderColorMode: 'uniform',
    infoColor: '',
    sideColors: { top: '', right: '', bottom: '', left: '' },
  },
  overlay: {
    inset: 4.5,
    tone: 'auto',
  },
  viewfinder: {
    aspect: 'auto',
    metering: 'evaluative',
    counterMode: 'remaining',
    counter: 100,
    buffer: 11,
  },
  video: {
    fixAutoColor: false,
  },
  typography: {
    fontId: 'mixed',
  },
  paperPreset: 'ivory',
  paperAccent: 0,
  paperBlur: 50,
  paperOverlayStrength: 0,
  paperOverlayColor: '#FFFFFF',
  paperColor: '#F3EEE4',
  inkColor: '#26231F',
  inkFollowPaper: true,
  nestedShadow: false,
  nestedShadowStrength: 55,
  logo: {
    mode: 'auto',
    brand: null,
    variant: 'auto',
    customColor: '#B2492F',
    scale: 1,
    prevMode: 'auto',
    text: '',
    autoMake: false,
    font: 'mashan',
    weight: 'auto',
    colorFollow: true,
    color: '',
  },
  elements: {
    model: true,
    lens: true,
    focal: true,
    aperture: true,
    shutter: true,
    iso: true,
    date: false,
    gps: false,
  },
  customTexts: [{ id: 'custom-1', text: '© 2026 你的名字' }],
  customPatterns: [],
  extraFields: [],
  fieldStyles: {},
  fieldAffixes: {},
  dateSeparator: '.',
  dateShowDate: true,
  dateShowTime: false,
  modelBrandAuto: false,
  gps: {
    displayMode: 'coordinates',
    provider: 'bigdatacloud',
    levels: ['province', 'city', 'district'],
    separator: 'space',
    showCountry: false,
  },
  elementGroupsVersion: 2,
  elementGroups: [
    {
      id: 'main',
      name: '主元素组',
      x: 0,
      y: 100,
      frameY: 50,
      scale: 100,
      orientation: 'horizontal',
      rotation: 0,
      rotationMode: 'follow',
      align: 'left',
      positionMode: 'compact',
      sparseAlign: 'between',
      collapsed: false,
      hidden: false,
      detached: false,
      frameSide: 'follow',
      boardSide: 'follow',
      tokens: [
        { type: 'element', id: 'logo' },
        { type: 'separator', id: 'sep-main-logo', glyph: '|' },
        { type: 'element', id: 'model' },
        { type: 'separator', id: 'sep-main-model', glyph: '·' },
        { type: 'element', id: 'custom:custom-1' },
        { type: 'break', id: 'break-main-identity' },
        { type: 'element', id: 'lens' },
        { type: 'separator', id: 'sep-main-lens', glyph: '·' },
        { type: 'element', id: 'focal' },
        { type: 'separator', id: 'sep-main-focal', glyph: '·' },
        { type: 'element', id: 'aperture' },
        { type: 'separator', id: 'sep-main-aperture', glyph: '·' },
        { type: 'element', id: 'shutter' },
        { type: 'separator', id: 'sep-main-shutter', glyph: '·' },
        { type: 'element', id: 'iso' },
      ],
    },
  ],
  output: {
    format: 'jpeg',
    quality: 1,
    qualityVersion: 2,
    keepExif: false,
    keepGps: false,
    videoCodec: 'h264',
    videoResolution: 'original',
    videoLongEdge: 1920,
    videoBitrate: 12,
    maskOnly: false,
  },
};

const clone = (value) => JSON.parse(JSON.stringify(value));

/**
 * A GPS field added to a styled template should look like the existing detail
 * fields. Use the date field's per-field style as the closest baseline when
 * GPS has no explicit style of its own.
 */
export function inheritGpsFieldStyle(config) {
  if (!config || typeof config !== 'object') return false;
  if (config.elements?.gps !== true) return false;
  if (!config.fieldStyles || typeof config.fieldStyles !== 'object') {
    config.fieldStyles = {};
  }
  if (config.fieldStyles.gps) return false;
  const donor = config.fieldStyles.date;
  if (!donor || typeof donor !== 'object') return false;
  config.fieldStyles.gps = clone(donor);
  return true;
}
const HEX = /^#[0-9a-f]{6}$/i;
const LOGO_MODES = new Set(['auto', 'library', 'upload', 'text', 'none']);
const BOARD_RATIOS = ['original', '1:1', '4:5', '3:4', '2:3', '3:2', '16:9', '9:16'];
const LOGO_FONT_IDS = [
  'mixed',
  'sans',
  'serif',
  'mono',
  'mashan',
  'longcang',
  'greatvibes',
  'allura',
  ...HARDWARE_FONTS.map((font) => font.id),
];

function frameColorValue(value) {
  if (value === 'blur') return 'blur';
  return typeof value === 'string' && HEX.test(value) ? value.toUpperCase() : null;
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function nonNegativeNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
}

function pick(value, valid, fallback) {
  return valid.includes(value) ? value : fallback;
}

const PAPER_PRESET_COLORS = {
  ivory: '#F3EEE4',
  white: '#FFFFFF',
  fog: '#D8D2C6',
  charcoal: '#201F1C',
  pine: '#2E3B35',
  clay: '#CBA98F',
  auto: '#E9E1D4',
  blur: '#2F3531',
};

const CUSTOM_TEXT_LIMIT = 8;
export const CUSTOM_PATTERN_LIMIT = 8;
const EXTRA_FIELD_LIMIT = 24;
const FIELD_WEIGHTS = [300, 400, 500, 600, 700];
const FIELD_STYLE_KEY = /^(?:model|lens|focal|aperture|shutter|iso|date|gps|custom:[A-Za-z0-9_-]{1,60}|exif:(?:exif|makerNotes|system):[^\u0000-\u001f]{1,200})$/;
const FIELD_FONT_VALUES = ['mixed', 'sans', 'serif', 'mono'];
const FIELD_FONT_LOGO_IDS = LOGO_FONT_IDS;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Sanitizes custom text entries (new schema) while preserving stable ids. */
export function sanitizeCustomTexts(list) {
  const result = [];
  const seen = new Set();
  for (const entry of Array.isArray(list) ? list : []) {
    if (result.length >= CUSTOM_TEXT_LIMIT) break;
    const source = isPlainObject(entry) ? entry : { text: String(entry ?? '') };
    const rawId = typeof source.id === 'string' ? source.id : '';
    let id = /^[A-Za-z0-9_-]{1,60}$/.test(rawId) ? rawId : `custom-${result.length + 1}`;
    while (seen.has(id)) id = `${id}-${result.length + 1}`;
    seen.add(id);
    const text = typeof source.text === 'string' ? source.text.replace(/\s+/g, ' ').slice(0, 48) : '';
    result.push({ id, text, enabled: source.enabled !== false });
  }
  return result;
}

/** Sanitizes user-uploaded decorative patterns. Image data lives in IndexedDB. */
export function sanitizeCustomPatterns(list) {
  const result = [];
  const seen = new Set();
  for (const entry of Array.isArray(list) ? list : []) {
    if (result.length >= CUSTOM_PATTERN_LIMIT) break;
    if (!isPlainObject(entry)) continue;
    const rawId = typeof entry.id === 'string' ? entry.id : '';
    let id = /^[A-Za-z0-9_-]{1,60}$/.test(rawId) ? rawId : `pattern-${result.length + 1}`;
    while (seen.has(id)) id = `${id}-${result.length + 1}`;
    seen.add(id);
    const name =
      typeof entry.name === 'string' && entry.name.trim()
        ? entry.name.trim().slice(0, 48)
        : `自定义图案 ${result.length + 1}`;
    result.push({
      id,
      name,
      scale: nonNegativeNumber(entry.scale, 1),
      enabled: entry.enabled !== false,
    });
  }
  return result;
}

/** Sanitizes user-selected extra EXIF fields. Unknown keys are ignored. */
export function sanitizeExtraFields(list) {
  const result = [];
  const seen = new Set();
  for (const entry of Array.isArray(list) ? list : []) {
    if (result.length >= EXTRA_FIELD_LIMIT || !isPlainObject(entry)) continue;
    const source = ['makerNotes', 'system'].includes(entry.source) ? entry.source : 'exif';
    const key = typeof entry.key === 'string' ? entry.key.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 200) : '';
    if (!key) continue;
    const id = `${source}:${key}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const label =
      typeof entry.label === 'string' && entry.label.trim()
        ? entry.label.trim().slice(0, 80)
        : key.split('.').pop().slice(0, 80);
    result.push({ id, source, key, label, enabled: entry.enabled !== false });
  }
  return result;
}

/** Sanitizes per-field typography/color overrides. */
export function sanitizeFieldStyles(raw) {
  const result = {};
  if (!isPlainObject(raw)) return result;
  for (const [key, style] of Object.entries(raw)) {
    if (!FIELD_STYLE_KEY.test(key) || !isPlainObject(style)) continue;
    const next = {};
    if (style.size !== undefined) {
      next.size = clampNumber(style.size, 0.2, 5, 1);
    }
    if (style.weight !== undefined) {
      const weight = Number(style.weight);
      next.weight = FIELD_WEIGHTS.includes(weight) ? weight : 'auto';
    }
    if (style.colorFollow !== undefined) {
      next.colorFollow = style.colorFollow !== false;
    }
    if (typeof style.color === 'string' && HEX.test(style.color)) {
      next.color = style.color.toUpperCase();
    }
    if (style.opacity !== undefined) {
      next.opacity = clampNumber(style.opacity, 0, 1, 1);
    }
    if (style.vertical !== undefined) {
      next.vertical = clampNumber(style.vertical, 0, 100, 50);
    }
    if (style.italic !== undefined) {
      next.italic = style.italic === true;
    }
    if (style.fontFollow !== undefined) {
      next.fontFollow = style.fontFollow !== false;
    }
    if (typeof style.font === 'string') {
      const font = style.font;
      if (
        FIELD_FONT_VALUES.includes(font) ||
        (font.startsWith('logo:') && FIELD_FONT_LOGO_IDS.includes(font.slice(5))) ||
        /^user:[A-Za-z0-9_-]{1,80}$/.test(font)
      ) {
        next.font = font;
      }
    }
    if (Object.keys(next).length) result[key] = next;
  }
  return result;
}

/** Arbitrary per-field text prefixes/suffixes, saved with the template. */
export function sanitizeFieldAffixes(raw) {
  const result = {};
  if (!isPlainObject(raw)) return result;
  const sanitizeSide = (style) => {
    if (!isPlainObject(style)) return null;
    const next = {};
    if (style.size !== undefined) {
      next.size = clampNumber(style.size, 0.2, 5, 1);
    }
    if (style.weight !== undefined) {
      const weight = Number(style.weight);
      next.weight = FIELD_WEIGHTS.includes(weight) ? weight : 'auto';
    }
    if (style.colorFollow !== undefined) {
      next.colorFollow = style.colorFollow !== false;
    }
    if (typeof style.color === 'string' && HEX.test(style.color)) {
      next.color = style.color.toUpperCase();
    }
    if (style.opacity !== undefined) {
      next.opacity = clampNumber(style.opacity, 0, 1, 1);
    }
    if (style.vertical !== undefined) {
      next.vertical = clampNumber(style.vertical, 0, 100, 50);
    }
    if (style.italic !== undefined) {
      next.italic = style.italic === true;
    }
    if (style.fontFollow !== undefined) {
      next.fontFollow = style.fontFollow !== false;
    }
    if (typeof style.font === 'string') {
      const font = style.font;
      if (
        FIELD_FONT_VALUES.includes(font) ||
        (font.startsWith('logo:') && FIELD_FONT_LOGO_IDS.includes(font.slice(5))) ||
        /^user:[A-Za-z0-9_-]{1,80}$/.test(font)
      ) {
        next.font = font;
      }
    }
    return Object.keys(next).length ? next : null;
  };
  for (const [key, affix] of Object.entries(raw)) {
    if (!FIELD_STYLE_KEY.test(key) || !isPlainObject(affix)) continue;
    const next = {};
    if (typeof affix.prefix === 'string') next.prefix = affix.prefix.slice(0, 80);
    if (typeof affix.suffix === 'string') next.suffix = affix.suffix.slice(0, 80);
    for (const side of ['prefixStyle', 'suffixStyle']) {
      const style = sanitizeSide(affix[side]);
      if (style) next[side] = style;
    }
    if (Object.keys(next).length) result[key] = next;
  }
  return result;
}

/** A field/logo can only be visible in one layer. Outermost wins on import. */
function enforceLayoutFieldUniqueness(layers) {
  const usedElements = new Set();
  const usedTexts = new Set();
  const usedPatterns = new Set();
  const usedExtras = new Set();
  let usedLogo = false;
  for (const layer of Array.isArray(layers) ? layers : []) {
    if (!layer || typeof layer !== 'object') continue;
    for (const key of ['model', 'lens', 'focal', 'aperture', 'shutter', 'iso', 'date', 'gps']) {
      if (layer.elements?.[key] === true) {
        if (usedElements.has(key)) layer.elements[key] = false;
        else usedElements.add(key);
      }
    }
    if (layer.logo?.mode && layer.logo.mode !== 'none') {
      if (usedLogo) layer.logo.mode = 'none';
      else usedLogo = true;
    }
    for (const entry of Array.isArray(layer.customTexts) ? layer.customTexts : []) {
      if (!entry?.id || entry.enabled === false) continue;
      if (usedTexts.has(entry.id)) entry.enabled = false;
      else usedTexts.add(entry.id);
    }
    for (const entry of Array.isArray(layer.customPatterns) ? layer.customPatterns : []) {
      if (!entry?.id || entry.enabled === false) continue;
      if (usedPatterns.has(entry.id)) entry.enabled = false;
      else usedPatterns.add(entry.id);
    }
    for (const field of Array.isArray(layer.extraFields) ? layer.extraFields : []) {
      if (!field?.id || field.enabled === false) continue;
      if (usedExtras.has(field.id)) field.enabled = false;
      else usedExtras.add(field.id);
    }
  }
}

export function mergeConfig(raw) {
  const base = clone(DEFAULT_CONFIG);
  if (!raw || typeof raw !== 'object') return base;
  // When a legacy template has no groups, normalizeElementGroups() must build
  // one from the merged elements/order instead of keeping the static default.
  const rawHasGroups = Array.isArray(raw.elementGroups) && raw.elementGroups.some((entry) => entry && typeof entry === 'object');
  base.elementGroups = Array.isArray(raw.elementGroups) ? clone(raw.elementGroups) : [];
  base.elementGroupsVersion = 2;

  // Early builds called the overlay style "caption"; migrate it silently.
  const legacyFixed = raw.style === 'fixed';
  const style = raw.style === 'caption' ? 'overlay' : legacyFixed ? 'frame' : raw.style;
  base.style = pick(style, ['frame', 'overlay', 'board'], base.style);
  base.fixed.enabled =
    base.style === 'frame' && (legacyFixed || raw.fixed?.enabled === true);
  base.fixed.styleId = pick(raw.fixed?.styleId, FIXED_STYLE_IDS, base.fixed.styleId);

  if (raw.frame && typeof raw.frame === 'object') {
    base.frame.kind = pick(raw.frame.kind, ['full', 'single'], base.frame.kind);
    base.frame.side = pick(raw.frame.side, ['top', 'right', 'bottom', 'left'], base.frame.side);
    base.frame.zone = pick(raw.frame.zone, ['top', 'right', 'bottom', 'left'], base.frame.zone);
    base.frame.sideRotation = pick(
      raw.frame.sideRotation,
      ['rotate', 'upright'],
      base.frame.sideRotation,
    );
    base.frame.fullMode = pick(
      raw.frame.fullMode,
      ['equal', 'opposite', 'weighted', 'custom'],
      base.frame.fullMode,
    );
    base.frame.fullWidth = nonNegativeNumber(raw.frame.fullWidth, base.frame.fullWidth);
    base.frame.fullThinWidth = nonNegativeNumber(raw.frame.fullThinWidth, base.frame.fullThinWidth);
    base.frame.fullInfoWidth = nonNegativeNumber(raw.frame.fullInfoWidth, base.frame.fullInfoWidth);
    if (raw.frame.fullMargins && typeof raw.frame.fullMargins === 'object') {
      for (const side of ['top', 'right', 'bottom', 'left']) {
        if (raw.frame.fullMargins[side] !== undefined) {
          base.frame.fullMargins[side] = clampNumber(
            raw.frame.fullMargins[side],
            0,
            300,
            base.frame.fullMargins[side],
          );
        }
      }
    }
    base.frame.singleWidth = nonNegativeNumber(raw.frame.singleWidth, base.frame.singleWidth);
    for (const side of ['inner', 'outer']) {
      base.frame[`${side}Liner`] = raw.frame[`${side}Liner`] === true;
      const rawColor = raw.frame[`${side}LinerColor`];
      if (typeof rawColor === 'string' && HEX.test(rawColor)) {
        base.frame[`${side}LinerColor`] = rawColor.toUpperCase();
      }
      base.frame[`${side}LinerWidth`] = nonNegativeNumber(
        raw.frame[`${side}LinerWidth`],
        base.frame[`${side}LinerWidth`],
      );
    }
    base.frame.outerLinerShadow = raw.frame.outerLinerShadow === true;
    base.frame.outerLinerShadowStrength = clampNumber(
      raw.frame.outerLinerShadowStrength,
      0,
      100,
      base.frame.outerLinerShadowStrength,
    );
    base.frame.innerLinerShadow = raw.frame.innerLinerShadow === true;
    base.frame.innerLinerShadowStrength = clampNumber(
      raw.frame.innerLinerShadowStrength,
      0,
      100,
      base.frame.innerLinerShadowStrength,
    );
    base.frame.borderColorMode = pick(
      raw.frame.borderColorMode,
      ['uniform', 'info', 'all'],
      base.frame.borderColorMode,
    );
    const infoColor = frameColorValue(raw.frame.infoColor);
    if (infoColor !== null) base.frame.infoColor = infoColor;
    if (raw.frame.sideColors && typeof raw.frame.sideColors === 'object') {
      for (const side of ['top', 'right', 'bottom', 'left']) {
        const color = frameColorValue(raw.frame.sideColors[side]);
        if (color !== null) base.frame.sideColors[side] = color;
      }
    }
  }

  base.nestedShadow = raw.nestedShadow === true;
  base.nestedShadowStrength = clampNumber(
    raw.nestedShadowStrength,
    0,
    100,
    base.nestedShadowStrength,
  );

  if (raw.overlay && typeof raw.overlay === 'object') {
    base.overlay.inset = nonNegativeNumber(raw.overlay.inset, base.overlay.inset);
    base.overlay.tone = pick(raw.overlay.tone, ['auto', 'light', 'dark', 'custom'], base.overlay.tone);
  }

  if (raw.viewfinder && typeof raw.viewfinder === 'object') {
    base.viewfinder.metering = pick(
      raw.viewfinder.metering,
      VIEWFINDER_METERING_IDS,
      base.viewfinder.metering,
    );
    base.viewfinder.aspect = pick(
      raw.viewfinder.aspect,
      ['auto', '3:2', '4:3'],
      base.viewfinder.aspect,
    );
    base.viewfinder.counter = clampNumber(
      Math.trunc(Number(raw.viewfinder.counter)),
      0,
      VIEWFINDER_COUNTER_MAX,
      base.viewfinder.counter,
    );
    base.viewfinder.counterMode = pick(
      raw.viewfinder.counterMode,
      ['remaining', 'buffer'],
      base.viewfinder.counterMode,
    );
    base.viewfinder.buffer = clampNumber(
      Math.trunc(Number(raw.viewfinder.buffer)),
      0,
      VIEWFINDER_BUFFER_MAX,
      base.viewfinder.buffer,
    );
  }

  if (raw.video && typeof raw.video === 'object') {
    base.video.fixAutoColor = raw.video.fixAutoColor === true;
  }

  if (raw.board && typeof raw.board === 'object') {
    base.board.ratio = pick(raw.board.ratio, BOARD_RATIOS, base.board.ratio);
    base.board.zone = pick(raw.board.zone, ['top', 'right', 'bottom', 'left'], base.board.zone);
    const legacySideMode = raw.board.heightMode === 'equal' ? 'opposite' : 'info';
    base.board.sideMode = pick(raw.board.sideMode, ['equal', 'opposite', 'info'], legacySideMode);
    base.board.sideRotation = pick(
      raw.board.sideRotation,
      ['rotate', 'upright'],
      base.board.sideRotation,
    );
    if (base.board.sideMode === 'equal' && !boardEqualAllowed(base.board.ratio)) {
      base.board.sideMode = 'opposite';
    }
    base.board.zone = normalizeBoardZone(base.board.zone, base.board.ratio);
    base.board.padding = nonNegativeNumber(raw.board.padding, base.board.padding);
    base.board.radius = nonNegativeNumber(raw.board.radius, base.board.radius);
    base.board.shadow = clampNumber(raw.board.shadow, 0, 100, base.board.shadow);
    base.board.keepOriginalSize = raw.board.keepOriginalSize === true;
  }

  if (raw.typography && typeof raw.typography === 'object') {
    const fontId = raw.typography.fontId;
    if (
      typeof fontId === 'string' &&
      /^(mixed|sans|serif|mono|user:[A-Za-z0-9_-]{1,80})$/.test(fontId)
    ) {
      base.typography.fontId = fontId;
    }
  }

  if (typeof raw.paperColor === 'string' && HEX.test(raw.paperColor)) {
    base.paperColor = raw.paperColor.toUpperCase();
  }
  if (typeof raw.inkColor === 'string' && HEX.test(raw.inkColor)) {
    base.inkColor = raw.inkColor.toUpperCase();
  }
  const validPaperPresets = [...Object.keys(PAPER_PRESET_COLORS), 'custom'];
  if (typeof raw.paperPreset === 'string' && validPaperPresets.includes(raw.paperPreset)) {
    base.paperPreset = raw.paperPreset;
  } else {
    const matchedPreset = Object.entries(PAPER_PRESET_COLORS).find(
      ([, paper]) => paper === base.paperColor,
    );
    base.paperPreset = matchedPreset ? matchedPreset[0] : 'custom';
  }
  if (base.paperPreset !== 'custom') {
    base.paperColor = PAPER_PRESET_COLORS[base.paperPreset];
  }
  if (raw.inkFollowPaper === true || raw.inkFollowPaper === false) {
    base.inkFollowPaper = raw.inkFollowPaper;
  } else {
    // Existing configs had no switch and always followed the paper. Preserve
    // that for matching auto ink, but infer a past manual colour as fixed.
    const preset =
      PALETTES.find((candidate) => candidate.id === base.paperPreset) ||
      PALETTES.find((candidate) => candidate.paper === base.paperColor);
    const autoInk = (preset ? preset.ink : readableInk(base.paperColor)).toUpperCase();
    base.inkFollowPaper = base.inkColor === autoInk;
  }
  if (raw.paperAccent !== undefined) {
    base.paperAccent = clampNumber(Math.trunc(Number(raw.paperAccent)), 0, 4, 0);
  }
  if (raw.paperBlur !== undefined) {
    base.paperBlur = clampNumber(raw.paperBlur, 0, 100, 50);
  }
  if (raw.paperOverlayStrength !== undefined) {
    base.paperOverlayStrength = clampNumber(raw.paperOverlayStrength, 0, 100, 0);
  }
  if (typeof raw.paperOverlayColor === 'string' && HEX.test(raw.paperOverlayColor)) {
    base.paperOverlayColor = raw.paperOverlayColor.toUpperCase();
  }
  if (
    base.inkFollowPaper !== false &&
    base.paperPreset === 'blur' &&
    Number(base.paperOverlayStrength) > 0
  ) {
    base.inkColor = readableInk(base.paperOverlayColor).toUpperCase();
  }

  if (raw.logo && typeof raw.logo === 'object') {
    base.logo.mode = LOGO_MODES.has(raw.logo.mode) ? raw.logo.mode : base.logo.mode;
    base.logo.prevMode = pick(raw.logo.prevMode, ['auto', 'library', 'upload', 'text'], 'auto');
    base.logo.brand = typeof raw.logo.brand === 'string' && raw.logo.brand ? raw.logo.brand : null;
    base.logo.variant = pick(
      raw.logo.variant,
      ['auto', 'color', 'mono', 'custom'],
      base.logo.variant,
    );
    if (typeof raw.logo.customColor === 'string' && HEX.test(raw.logo.customColor)) {
      base.logo.customColor = raw.logo.customColor.toUpperCase();
    }
    base.logo.scale = nonNegativeNumber(raw.logo.scale, base.logo.scale);
    base.logo.text =
      typeof raw.logo.text === 'string'
        ? raw.logo.text.replace(/\s+/g, ' ').slice(0, 40)
        : base.logo.text;
    base.logo.autoMake = raw.logo.autoMake === true;
    base.logo.font =
      LOGO_FONT_IDS.includes(raw.logo.font) ||
      (typeof raw.logo.font === 'string' && /^user:[A-Za-z0-9_-]{1,80}$/.test(raw.logo.font))
        ? raw.logo.font
        : base.logo.font;
    base.logo.weight = ['auto', '300', '400', '500', '600', '700'].includes(
      String(raw.logo.weight),
    )
      ? String(raw.logo.weight)
      : base.logo.weight;
    base.logo.colorFollow = raw.logo.colorFollow !== false;
    if (typeof raw.logo.color === 'string' && HEX.test(raw.logo.color)) {
      base.logo.color = raw.logo.color.toUpperCase();
    }
    if (base.logo.colorFollow === false && !base.logo.color) {
      base.logo.color = base.inkColor;
    }
    if (base.fixed.enabled) {
      const policy = fixedStylePolicy(base.fixed.styleId);
      if (!policy.allowLogo) {
        base.logo.mode = 'none';
      } else if (base.logo.mode !== 'none') {
        base.logo.mode = 'text';
      }
      base.logo.prevMode = 'text';
    }
  }

  if (raw.elements && typeof raw.elements === 'object') {
    for (const key of ['model', 'lens', 'focal', 'aperture', 'shutter', 'iso', 'date', 'gps']) {
      base.elements[key] = typeof raw.elements[key] === 'boolean' ? raw.elements[key] : base.elements[key];
    }
    const hasGranular = ['focal', 'aperture', 'shutter', 'iso'].some(
      (key) => typeof raw.elements[key] === 'boolean',
    );
    if (!hasGranular && typeof raw.elements.exposure === 'boolean') {
      for (const key of ['focal', 'aperture', 'shutter', 'iso']) {
        base.elements[key] = raw.elements.exposure;
      }
    }
  }
  if (base.fixed.enabled) {
    const policy = fixedStylePolicy(base.fixed.styleId);
    const flexible = new Set(policy.flexibleElements);
    const hidden = new Set(policy.hiddenElements);
    for (const key of ['model', 'lens', 'focal', 'aperture', 'shutter', 'iso', 'date', 'gps']) {
      if (hidden.has(key)) {
        base.elements[key] = false;
      } else if (flexible.has(key)) {
        // These are the only elements a fixed layout lets the user switch off.
        base.elements[key] = base.elements[key] === true;
      } else {
        base.elements[key] = true;
      }
    }
  }

  if (Array.isArray(raw.customTexts)) {
    base.customTexts = sanitizeCustomTexts(raw.customTexts);
  } else if (raw.elements && raw.elements.custom === false) {
    base.customTexts = [];
  } else if (typeof raw.customText === 'string') {
    base.customTexts = raw.customText.trim()
      ? sanitizeCustomTexts([{ id: 'custom-1', text: raw.customText }])
      : [];
  }

  if (
    base.fixed.enabled &&
    base.fixed.styleId === 'duotone' &&
    base.customTexts.length
  ) {
    base.customTexts = base.customTexts.map((entry) => ({ ...entry, enabled: true }));
  }

  if (Array.isArray(raw.customPatterns)) {
    base.customPatterns = sanitizeCustomPatterns(raw.customPatterns);
  }

  if (Array.isArray(raw.extraFields)) {
    base.extraFields = sanitizeExtraFields(raw.extraFields);
  }

  if (raw.fieldStyles && typeof raw.fieldStyles === 'object') {
    const rawStyles = { ...raw.fieldStyles };
    if (rawStyles.exposure && typeof rawStyles.exposure === 'object') {
      for (const key of ['focal', 'aperture', 'shutter', 'iso']) {
        if (!rawStyles[key]) rawStyles[key] = rawStyles.exposure;
      }
      delete rawStyles.exposure;
    }
    base.fieldStyles = sanitizeFieldStyles(rawStyles);
  }
  inheritGpsFieldStyle(base);

  if (raw.fieldAffixes && typeof raw.fieldAffixes === 'object') {
    base.fieldAffixes = sanitizeFieldAffixes(raw.fieldAffixes);
  }
  base.dateSeparator = normalizeDateSeparator(raw.dateSeparator);
  base.dateShowDate = raw.dateShowDate !== false;
  base.dateShowTime = raw.dateShowTime === true;
  base.modelBrandAuto = raw.modelBrandAuto === true;
  base.gps = normalizeGpsSettings(raw.gps);

  if (raw.output && typeof raw.output === 'object') {
    base.output.format = pick(raw.output.format, ['jpeg', 'png', 'webp'], base.output.format);
    base.output.quality = clampNumber(raw.output.quality, 0.6, 1, base.output.quality);
    // The old default was 92%. Migrate it once to the new 100% default while
    // preserving any other quality the user chose.
    if (!(Number(raw.output.qualityVersion) >= 2) && Math.abs(base.output.quality - 0.92) < 0.0001) {
      base.output.quality = 1;
    }
    base.output.qualityVersion = 2;
    base.output.keepExif = raw.output.keepExif === true;
    base.output.keepGps = raw.output.keepGps === true;
    base.output.videoCodec = pick(raw.output.videoCodec, ['h264', 'hevc'], base.output.videoCodec);
    base.output.videoResolution = pick(
      raw.output.videoResolution,
      ['original', '4k', '2k', '1080p', '720p', 'custom'],
      base.output.videoResolution,
    );
    base.output.videoLongEdge = clampNumber(
      raw.output.videoLongEdge,
      240,
      7680,
      base.output.videoLongEdge,
    );
    base.output.videoBitrate = clampNumber(
      raw.output.videoBitrate,
      0.5,
      100,
      base.output.videoBitrate,
    );
    base.output.maskOnly = raw.output.maskOnly === true;
  }

  // Groups replace the old align/free plus logo-text separation controls. Derive
  // a sensible fallback position so legacy templates keep their approximate
  // placement; the old text order becomes the initial token order.
  let legacyX = 0;
  let legacyY = 100;
  if (raw.free && typeof raw.free === 'object') {
    const x = Number(raw.free.x);
    const y = Number(raw.free.y);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      legacyX = x * 100;
      legacyY = y * 100;
    }
  } else {
    const legacyAlign = pick(raw.align, ['left', 'center', 'right'], 'left');
    legacyX = legacyAlign === 'center' ? 50 : legacyAlign === 'right' ? 100 : 0;
    legacyY = base.style === 'overlay' ? (raw.frame?.zone === 'top' ? 0 : 100) : 50;
  }
  normalizeElementGroups(base, {
    legacyOrder: Array.isArray(raw.textOrder) ? raw.textOrder : [],
    fallbackMainPosition: { x: legacyX, y: legacyY },
    lineBreak: raw.textFlow?.enabled !== true,
    // The old global text alignment becomes each group's own alignment.
    defaultAlign: pick(raw.textAlign, ['left', 'center', 'right'], 'left'),
  });

  // Element groups created before line-break tokens existed are migrated once
  // to the familiar two-row layout. Later user edits are preserved because the
  // version travels with the configuration.
  if (rawHasGroups && !(Number(raw.elementGroupsVersion) >= 2)) {
    insertDefaultLineBreak(base.elementGroups[0]);
  }

  const topLevelVisual = snapshotLayoutVisual(base);
  const layoutMode = raw.layoutMode === 'multi' ? 'multi' : 'single';
  const parseLayoutVisual = (source) => {
    if (!source || typeof source !== 'object') return null;
    const merged = mergeConfig(source);
    return snapshotLayoutVisual(merged);
  };
  const singleLayout =
    parseLayoutVisual(raw.singleLayout) || topLevelVisual;
  const multiLayouts = [];
  const seenLayoutIds = new Set();
  for (const rawLayout of Array.isArray(raw.multiLayouts) ? raw.multiLayouts : []) {
    if (multiLayouts.length >= LAYOUT_LIMIT) break;
    if (!rawLayout || typeof rawLayout !== 'object') continue;
    const rawId = typeof rawLayout.id === 'string' ? rawLayout.id : '';
    let id = /^[A-Za-z0-9_-]{3,80}$/.test(rawId)
      ? rawId
      : `layout-${multiLayouts.length + 1}`;
    while (seenLayoutIds.has(id)) id = `${id}-${multiLayouts.length + 1}`;
    const visual = parseLayoutVisual(rawLayout);
    if (!visual) continue;
    seenLayoutIds.add(id);
    multiLayouts.push({ id, ...visual });
  }
  let activeLayoutId =
    typeof raw.activeLayoutId === 'string' && seenLayoutIds.has(raw.activeLayoutId)
      ? raw.activeLayoutId
      : null;
  base.layoutMode = layoutMode;
  base.singleLayout = singleLayout;
  base.multiLayouts = multiLayouts;
  base.activeLayoutId = activeLayoutId;
  if (layoutMode === 'multi') {
    if (activeLayoutId) {
      const activeLayer = multiLayouts.find((layer) => layer.id === activeLayoutId);
      if (activeLayer) {
        // The live top-level design wins while a layer is being edited.
        applyLayoutVisual(activeLayer, base);
      } else {
        base.activeLayoutId = null;
        activeLayoutId = null;
      }
    }
    enforceLayoutFieldUniqueness(multiLayouts);
    if (activeLayoutId) {
      const activeLayer = multiLayouts.find((layer) => layer.id === activeLayoutId);
      if (activeLayer) applyLayoutVisual(base, activeLayer);
      else applyLayoutVisual(base, singleLayout);
    } else {
      applyLayoutVisual(base, singleLayout);
    }
  } else {
    base.activeLayoutId = null;
    base.singleLayout = snapshotLayoutVisual(base);
  }

  return base;
}

export function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return mergeConfig(null);
    return mergeConfig(JSON.parse(raw));
  } catch {
    return mergeConfig(null);
  }
}

export function saveConfig(config) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Custom logo storage — IndexedDB first, localStorage as a fallback.  */
/* ------------------------------------------------------------------ */

const DB_NAME = 'versomark-studio';
const STORE_NAME = 'assets';
const FONTS_STORE_NAME = 'fonts';
const PHOTOS_STORE_NAME = 'photos';
const PRESETS_STORE_NAME = 'presets';
const META_STORE_NAME = 'meta';
const PRESET_SEED_KEY = 'builtin-presets-v1';
const VIDEO_BLOCKS_STORE_NAME = 'video-blocks';
const EXPORT_DIRECTORY_STORE_NAME = 'export-directory';
const BRAND_MAPPINGS_STORE_NAME = 'brand-mappings';
const EXPORT_DIRECTORY_KEY = 'current';
const DB_VERSION = 7;
const LOGO_KEY = 'user-logo';
const LOGO_LS_KEY = 'versomark.userLogo.v1';
let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    let request;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(FONTS_STORE_NAME)) {
        db.createObjectStore(FONTS_STORE_NAME);
      }
      if (!db.objectStoreNames.contains(PHOTOS_STORE_NAME)) {
        db.createObjectStore(PHOTOS_STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PRESETS_STORE_NAME)) {
        db.createObjectStore(PRESETS_STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(META_STORE_NAME)) {
        db.createObjectStore(META_STORE_NAME);
      }
      if (!db.objectStoreNames.contains(VIDEO_BLOCKS_STORE_NAME)) {
        db.createObjectStore(VIDEO_BLOCKS_STORE_NAME);
      }
      if (!db.objectStoreNames.contains(EXPORT_DIRECTORY_STORE_NAME)) {
        db.createObjectStore(EXPORT_DIRECTORY_STORE_NAME);
      }
      if (!db.objectStoreNames.contains(BRAND_MAPPINGS_STORE_NAME)) {
        db.createObjectStore(BRAND_MAPPINGS_STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB is blocked'));
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

function idbRequest(storeName, mode, operation) {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        let tx;
        try {
          tx = db.transaction(storeName, mode);
        } catch (error) {
          reject(error);
          return;
        }
        const store = tx.objectStore(storeName);
        let request;
        try {
          request = operation(store);
        } catch (error) {
          reject(error);
          return;
        }
        tx.oncomplete = () => resolve(request?.result);
        tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
        tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
      }),
  );
}

function withTimeout(promise, ms = 2200) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Storage operation timed out')), ms);
    }),
  ]);
}

function sanitizeAsset(asset) {
  if (!asset || typeof asset !== 'object') return null;
  if (typeof asset.dataUrl !== 'string' || !asset.dataUrl.startsWith('data:image/')) return null;
  const aspect = Number(asset.aspect);
  if (!Number.isFinite(aspect) || aspect <= 0) return null;
  return {
    dataUrl: asset.dataUrl,
    aspect,
    name: typeof asset.name === 'string' ? asset.name.slice(0, 120) : '自定义标识',
    kind: typeof asset.kind === 'string' ? asset.kind : 'image',
  };
}

export async function loadUserLogo() {
  try {
    const stored = await withTimeout(idbRequest(STORE_NAME, 'readonly', (store) => store.get(LOGO_KEY)));
    const asset = sanitizeAsset(stored);
    if (asset) return asset;
  } catch {
    /* fall through to localStorage */
  }
  try {
    const raw = localStorage.getItem(LOGO_LS_KEY);
    if (raw) return sanitizeAsset(JSON.parse(raw));
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Persists a user-uploaded logo and reports how it was stored.
 * @returns {Promise<{persisted: boolean, method: 'indexeddb'|'localstorage'|'memory'}>}
 */
export async function saveUserLogo(asset) {
  const cleanAsset = sanitizeAsset(asset);
  if (!cleanAsset) return { persisted: false, method: 'memory' };
  try {
    await withTimeout(idbRequest(STORE_NAME, 'readwrite', (store) => store.put(cleanAsset, LOGO_KEY)));
    return { persisted: true, method: 'indexeddb' };
  } catch {
    /* fall through */
  }
  try {
    localStorage.setItem(LOGO_LS_KEY, JSON.stringify(cleanAsset));
    return { persisted: true, method: 'localstorage' };
  } catch {
    return { persisted: false, method: 'memory' };
  }
}

export async function removeUserLogo() {
  try {
    await withTimeout(idbRequest(STORE_NAME, 'readwrite', (store) => store.delete(LOGO_KEY)));
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(LOGO_LS_KEY);
  } catch {
    /* ignore */
  }
}


/* ------------------------------------------------------------------ */
/* User-uploaded custom patterns — IndexedDB, one array record.         */
/* ------------------------------------------------------------------ */

const CUSTOM_PATTERNS_KEY = 'custom-patterns';
const CUSTOM_PATTERNS_LS_KEY = 'versomark.customPatterns.v1';

function sanitizePatternAsset(asset) {
  const base = sanitizeAsset(asset);
  const id = String(asset?.id || '');
  if (!base || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
  return {
    id,
    ...base,
    name: typeof asset?.name === 'string' && asset.name.trim() ? asset.name.trim().slice(0, 48) : '自定义图案',
  };
}

export async function loadCustomPatternAssets() {
  try {
    const stored = await withTimeout(
      idbRequest(STORE_NAME, 'readonly', (store) => store.get(CUSTOM_PATTERNS_KEY)),
    );
    if (Array.isArray(stored)) {
      return stored.map(sanitizePatternAsset).filter(Boolean);
    }
  } catch {
    /* fall through to localStorage */
  }
  try {
    const raw = localStorage.getItem(CUSTOM_PATTERNS_LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(sanitizePatternAsset).filter(Boolean);
    }
  } catch {
    /* ignore */
  }
  return [];
}

export async function saveCustomPatternAssets(assets) {
  const clean = (Array.isArray(assets) ? assets : [])
    .map(sanitizePatternAsset)
    .filter(Boolean);
  try {
    await withTimeout(
      idbRequest(STORE_NAME, 'readwrite', (store) => store.put(clean, CUSTOM_PATTERNS_KEY)),
    );
    return { persisted: true, method: 'indexeddb' };
  } catch {
    /* fall through */
  }
  try {
    localStorage.setItem(CUSTOM_PATTERNS_LS_KEY, JSON.stringify(clean));
    return { persisted: true, method: 'localstorage' };
  } catch {
    return { persisted: false, method: 'memory' };
  }
}

/* ------------------------------------------------------------------ */
/* User-uploaded fonts — IndexedDB only (files can be several MB).      */
/* ------------------------------------------------------------------ */

function sanitizeFontRecord(record) {
  if (!record || typeof record !== 'object') return null;
  const id = String(record.id || '');
  const family = String(record.family || '');
  if (!/^[A-Za-z0-9_-]{3,80}$/.test(id)) return null;
  if (!/^[A-Za-z][A-Za-z0-9-]{2,63}$/.test(family)) return null;
  if (!(record.blob instanceof Blob) || !record.blob.size) return null;
  return {
    id,
    name: String(record.name || '自定义字体').slice(0, 80),
    family,
    size: Number(record.size) || record.blob.size,
    format: String(record.format || '').slice(0, 12),
    addedAt: Number(record.addedAt) || Date.now(),
    blob: record.blob,
  };
}

/** Returns all persisted custom fonts, newest last. */
export async function loadUserFonts() {
  try {
    const records = await withTimeout(
      idbRequest(FONTS_STORE_NAME, 'readonly', (store) => store.getAll()),
      4500,
    );
    if (!Array.isArray(records)) return [];
    return records.map(sanitizeFontRecord).filter(Boolean);
  } catch {
    return [];
  }
}

export async function saveUserFont(record) {
  const clean = sanitizeFontRecord(record);
  if (!clean) return false;
  try {
    await withTimeout(
      idbRequest(FONTS_STORE_NAME, 'readwrite', (store) => store.put(clean, clean.id)),
      5000,
    );
    return true;
  } catch {
    return false;
  }
}

export async function deleteUserFont(id) {
  if (!/^[A-Za-z0-9_-]{3,80}$/.test(String(id || ''))) return false;
  try {
    await withTimeout(
      idbRequest(FONTS_STORE_NAME, 'readwrite', (store) => store.delete(id)),
      3000,
    );
    return true;
  } catch {
    return false;
  }
}


/* ------------------------------------------------------------------ */
/* Uploaded photos — IndexedDB so the working set survives a refresh.  */
/* A Blob is stored verbatim; metadata is re-read on the next load.    */
/* ------------------------------------------------------------------ */

const PHOTO_ID = /^photo-[A-Za-z0-9_-]{3,120}$/;

function sanitizePhotoRecord(record) {
  if (!record || typeof record !== 'object') return null;
  const id = String(record.id || '');
  if (!PHOTO_ID.test(id)) return null;
  if (!(record.blob instanceof Blob) || !record.blob.size) return null;
  return {
    id,
    name: String(record.name || '文件').slice(0, 180),
    type: String(record.type || record.blob.type || '').slice(0, 80),
    size: Number(record.size) || record.blob.size,
    addedAt: Number(record.addedAt) || Date.now(),
    blob: record.blob,
  };
}

/** Returns persisted user photos, oldest first. */
export async function loadUserPhotos() {
  try {
    const records = await withTimeout(
      idbRequest(PHOTOS_STORE_NAME, 'readonly', (store) => store.getAll()),
      9000,
    );
    if (!Array.isArray(records)) return [];
    return records.map(sanitizePhotoRecord).filter(Boolean).sort((a, b) => a.addedAt - b.addedAt);
  } catch {
    return [];
  }
}

export async function saveUserPhoto(record) {
  const clean = sanitizePhotoRecord(record);
  if (!clean) return false;
  try {
    await withTimeout(
      idbRequest(PHOTOS_STORE_NAME, 'readwrite', (store) => store.put(clean)),
      15000,
    );
    return true;
  } catch {
    return false;
  }
}

export async function deleteUserPhoto(id) {
  if (!PHOTO_ID.test(String(id || ''))) return false;
  try {
    await withTimeout(
      idbRequest(PHOTOS_STORE_NAME, 'readwrite', (store) => store.delete(id)),
      4000,
    );
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Temporary encoded-video blocks. Video export writes 1 MB blocks here */
/* so it never has to keep the complete MP4 in JavaScript heap.        */
/* ------------------------------------------------------------------ */

function videoBlockKey(exportId, index) {
  return `${exportId}:${String(index).padStart(8, '0')}`;
}

export async function putVideoBlock(exportId, index, blob) {
  return idbRequest(VIDEO_BLOCKS_STORE_NAME, 'readwrite', (store) =>
    store.put(blob, videoBlockKey(exportId, index)),
  );
}

export async function getVideoBlock(exportId, index) {
  return idbRequest(VIDEO_BLOCKS_STORE_NAME, 'readonly', (store) =>
    store.get(videoBlockKey(exportId, index)),
  );
}

export async function getVideoBlocks(exportId) {
  const prefix = `${exportId}:`;
  const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const blocks = [];
        let tx;
        try {
          tx = db.transaction(VIDEO_BLOCKS_STORE_NAME, 'readonly');
        } catch (error) {
          reject(error);
          return;
        }
        const request = tx.objectStore(VIDEO_BLOCKS_STORE_NAME).openCursor(range);
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          const key = String(cursor.key || '');
          const index = Number(key.slice(prefix.length));
          blocks.push({ index, blob: cursor.value });
          cursor.continue();
        };
        tx.oncomplete = () => {
          blocks.sort((a, b) => a.index - b.index);
          resolve(blocks);
        };
        tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
        tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
      }),
  );
}

export async function clearVideoBlocks(exportId) {
  const prefix = `${exportId}:`;
  const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
  try {
    await idbRequest(VIDEO_BLOCKS_STORE_NAME, 'readwrite', (store) => store.delete(range));
  } catch {
    /* A failed cleanup must not hide the export result. */
  }
}

/* ------------------------------------------------------------------ */
/* Default browser export directory. Chromium allows a directory handle */
/* to be structured-cloned into IndexedDB, so the next export can reuse  */
/* the same folder without opening the picker again.                    */
/* ------------------------------------------------------------------ */

export async function loadExportDirectoryHandle() {
  try {
    const handle = await withTimeout(
      idbRequest(EXPORT_DIRECTORY_STORE_NAME, 'readonly', (store) =>
        store.get(EXPORT_DIRECTORY_KEY),
      ),
      3500,
    );
    return handle && typeof handle.getFileHandle === 'function' ? handle : null;
  } catch {
    return null;
  }
}

export async function saveExportDirectoryHandle(handle) {
  if (!handle || typeof handle.getFileHandle !== 'function') return false;
  try {
    await withTimeout(
      idbRequest(EXPORT_DIRECTORY_STORE_NAME, 'readwrite', (store) =>
        store.put(handle, EXPORT_DIRECTORY_KEY),
      ),
      3500,
    );
    return true;
  } catch {
    return false;
  }
}

export async function clearExportDirectoryHandle() {
  try {
    await idbRequest(EXPORT_DIRECTORY_STORE_NAME, 'readwrite', (store) =>
      store.delete(EXPORT_DIRECTORY_KEY),
    );
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* Saved watermark presets — IndexedDB, same database as the assets.   */
/* Automatic modes (logo / paper accent / blur / tone) stay automatic; */
/* only the mode plus choices such as the accent ordinal are stored.   */
/* ------------------------------------------------------------------ */

const PRESET_ID = /^[A-Za-z0-9_-]{3,90}$/;

function sanitizePresetRecord(record) {
  if (!record || typeof record !== 'object') return null;
  const id = String(record.id || '');
  if (!PRESET_ID.test(id)) return null;
  const name = String(record.name || '').trim().slice(0, 40);
  if (!name) return null;
  const config = mergeConfig(record.config || {});
  // Never freeze a brand that was merely resolved by automatic logo mode.
  if (config.logo?.mode === 'auto') config.logo.brand = null;
  const logoAsset = sanitizeAsset(record.logoAsset);
  return {
    id,
    name,
    createdAt: Number(record.createdAt) || Date.now(),
    updatedAt: Number(record.updatedAt) || Number(record.createdAt) || Date.now(),
    config,
    ...(logoAsset ? { logoAsset } : {}),
  };
}

/** Returns saved presets, newest first. */
export async function loadUserPresets() {
  try {
    const records = await withTimeout(
      idbRequest(PRESETS_STORE_NAME, 'readonly', (store) => store.getAll()),
      5000,
    );
    if (!Array.isArray(records)) return [];
    return records
      .map(sanitizePresetRecord)
      .filter(Boolean)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

/**
 * Installs built-in presets by batch number. The marker lives in IndexedDB and
 * records the newest delivered batch, so deleting seeded presets does not
 * restore them, while a later app update can deliver only newer batches.
 */
export async function ensureBuiltInPresetsSeeded() {
  try {
    const db = await openDB();
    return await withTimeout(
      new Promise((resolve, reject) => {
        let tx;
        try {
          tx = db.transaction([PRESETS_STORE_NAME, META_STORE_NAME], 'readwrite');
        } catch (error) {
          reject(error);
          return;
        }
        const presets = tx.objectStore(PRESETS_STORE_NAME);
        const meta = tx.objectStore(META_STORE_NAME);
        let seeded = false;
        const marker = meta.get(PRESET_SEED_KEY);
        marker.onsuccess = () => {
          const stored = marker.result;
          // Pre-release markers did not contain a batch number. They are
          // ignored so the first numbered batch installs cleanly.
          const storedBatch =
            stored && typeof stored === 'object' ? Number(stored.batch) || 0 : 0;
          const pending = selectBuiltInPresets(BUILT_IN_PRESETS, storedBatch);
          if (!pending.length) return;
          const now = Date.now();
          pending.forEach((seed, index) => {
            const added = Date.parse(seed.addedAt) || now;
            const record = sanitizePresetRecord({
              ...seed,
              createdAt: added - index * 1000,
              updatedAt: added - index * 1000,
            });
            if (record) presets.put(record);
          });
          meta.put(
            { batch: latestBuiltInPresetBatch(BUILT_IN_PRESETS), seededAt: now },
            PRESET_SEED_KEY,
          );
          seeded = true;
        };
        tx.oncomplete = () => resolve(seeded);
        tx.onerror = () => reject(tx.error || new Error('Preset seeding failed'));
        tx.onabort = () => reject(tx.error || new Error('Preset seeding aborted'));
      }),
      5000,
    );
  } catch {
    return false;
  }
}

export async function saveUserPreset(record) {
  const clean = sanitizePresetRecord(record);
  if (!clean) return false;
  try {
    await withTimeout(
      idbRequest(PRESETS_STORE_NAME, 'readwrite', (store) => store.put(clean)),
      5000,
    );
    return true;
  } catch {
    return false;
  }
}

export async function deleteUserPreset(id) {
  if (!PRESET_ID.test(String(id || ''))) return false;
  try {
    await withTimeout(
      idbRequest(PRESETS_STORE_NAME, 'readwrite', (store) => store.delete(id)),
      3500,
    );
    return true;
  } catch {
    return false;
  }
}

function sanitizeBrandMappingRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const source = String(raw.source ?? raw.model ?? '').trim().replace(/\s+/g, ' ');
  const sourceKey = normalizeModelMappingKey(source);
  const type =
    raw.type === 'model' || String(raw.key || '').startsWith('model:') ? 'model' : 'brand';
  const target = String(
    type === 'model'
      ? raw.target ?? raw.modelName ?? raw.modelDisplayName ?? ''
      : raw.target ?? raw.brand ?? raw.brandName ?? raw.brandId ?? '',
  )
    .trim()
    .slice(0, type === 'model' ? 120 : 80);
  const scope =
    type === 'model'
      ? String(raw.scope ?? raw.manufacturer ?? raw.brandScope ?? '').trim().slice(0, 120)
      : '';
  if (!sourceKey || !target || sourceKey === normalizeModelMappingKey(target)) return null;
  const updatedAt = Number.isFinite(Number(raw.updatedAt))
    ? Number(raw.updatedAt)
    : Date.now();
  const key =
    type === 'model'
      ? `model:${normalizeModelMappingKey(scope) || '*'}:${sourceKey}`
      : `brand:${sourceKey}`;
  return {
    key,
    type,
    source: source.slice(0, 120),
    target,
    ...(type === 'model' ? { scope } : {}),
    updatedAt,
  };
}

export async function loadBrandMappings() {
  try {
    const records = await withTimeout(
      idbRequest(BRAND_MAPPINGS_STORE_NAME, 'readonly', (store) => store.getAll()),
      4500,
    );
    if (!Array.isArray(records)) return [];
    const byKey = new Map();
    for (const raw of records) {
      const clean = sanitizeBrandMappingRecord(raw);
      if (clean && !byKey.has(clean.key)) byKey.set(clean.key, clean);
    }
    return [...byKey.values()].sort((a, b) => a.source.localeCompare(b.source));
  } catch {
    return [];
  }
}

export async function saveBrandMapping(record) {
  const clean = sanitizeBrandMappingRecord(record);
  if (!clean) return false;
  const sourceKey = normalizeModelMappingKey(clean.source);
  const legacyKey = clean.type === 'model' ? `model:${sourceKey}` : sourceKey;
  try {
    await withTimeout(
      idbRequest(BRAND_MAPPINGS_STORE_NAME, 'readwrite', (store) => {
        const request = store.put(clean, clean.key);
        if (legacyKey && legacyKey !== clean.key) store.delete(legacyKey);
        return request;
      }),
      5000,
    );
    return true;
  } catch {
    return false;
  }
}

export async function deleteBrandMapping(key) {
  const storageKey = String(key || '');
  if (!storageKey) return false;
  const isModel = storageKey.startsWith('model:');
  const isBrand = storageKey.startsWith('brand:');
  let sourceKey = storageKey;
  if (isModel) {
    const rest = storageKey.slice('model:'.length);
    const separator = rest.indexOf(':');
    sourceKey = separator >= 0 ? rest.slice(separator + 1) : rest;
  } else if (isBrand) {
    sourceKey = storageKey.slice('brand:'.length);
  } else {
    sourceKey = normalizeModelMappingKey(storageKey);
  }
  try {
    await withTimeout(
      idbRequest(BRAND_MAPPINGS_STORE_NAME, 'readwrite', (store) => {
        const request = store.delete(storageKey);
        if (isModel) {
          const legacyKey = `model:${sourceKey}`;
          if (legacyKey !== storageKey) store.delete(legacyKey);
        } else if (isBrand && sourceKey && sourceKey !== storageKey) {
          store.delete(sourceKey);
        }
        return request;
      }),
      4000,
    );
    return true;
  } catch {
    return false;
  }
}
