/**
 * Builds the text-element catalog used by the renderer, the element-group
 * editor and the per-field settings dialog.
 *
 * Every base field has a stable key. Exposure info is split into individual
 * focal / aperture / shutter / ISO tokens so a group can show only the ISO
 * value or only the shutter speed.
 *
 * Prefixes and suffixes come from the saved template. The raw data for one
 * photo can be overridden in `meta.fieldDataOverrides`; that override is
 * deliberately kept out of config/presets.
 */
import { resolveExtraFieldValue } from './exif-fields.js';
import { gpsFieldValue } from './gps.js';
import { BASE_ELEMENT_LABELS } from './element-groups.js';
import { applyDateSeparator } from './util.js';

export const TEXT_ROLE_STYLES = {
  model: { family: 'sans', weight: 600, lineHeight: 1.15, scale: 1, tracking: 0.045 },
  custom: { family: 'serif', weight: 500, lineHeight: 1.15, scale: 0.95, tracking: 0.018 },
  detail: { family: 'sans', weight: 400, lineHeight: 1.22, scale: 1, tracking: 0.035 },
};

/** Double-prime suffix used by the viewfinder's full-second shutter readout. */
export const VIEWFINDER_SHUTTER_QUOTE_STYLE = {
  fontFollow: false,
  font: 'sans',
  weight: 500,
  size: 0.82,
  vertical: 0,
};

const FIELD_LABELS = BASE_ELEMENT_LABELS;
const BASE_FIELD_AFFIX_DEFAULTS = {
  focal: { prefix: '', suffix: 'mm' },
  aperture: { prefix: 'f/', suffix: '' },
  shutter: { prefix: '', suffix: 's' },
  iso: { prefix: 'ISO ', suffix: '' },
};
const SHUTTER_NUMBER_PATTERN = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

/**
 * Reads a shutter value and returns its viewfinder data.
 *
 * Only three input shapes are supported: a fraction (1/200), a decimal
 * fraction of a second (0.2), or a value of at least one second (2). The
 * viewfinder hides "1/" and uses the denominator; a sub-second decimal is
 * converted to its hundredths denominator first (0.2 -> 1/20 -> 20).
 * Whole-second-or-longer values keep their text and get the quote suffix.
 */
export function shutterValueReadout(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  if (text.startsWith('1/')) {
    const denominator = text.slice(2);
    if (
      !SHUTTER_NUMBER_PATTERN.test(denominator) ||
      !(Number(denominator) > 0)
    ) {
      return null;
    }
    return { type: 'fraction', value: text, display: denominator, quote: false };
  }
  if (!SHUTTER_NUMBER_PATTERN.test(text)) return null;
  const seconds = Number(text);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds < 1) {
    const denominator = Number((seconds * 100).toPrecision(12));
    if (!(denominator > 0)) return null;
    const display = Number.isInteger(denominator)
      ? String(denominator)
      : denominator.toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
    if (!(Number(display) > 0)) return null;
    return {
      type: 'decimal',
      value: text,
      display,
      quote: false,
    };
  }
  return { type: 'seconds', value: text, display: text, quote: true };
}

/** Whether a shutter rewrite value is one of the supported numeric shapes. */
export function isValidShutterValue(value) {
  return shutterValueReadout(value) !== null;
}

function dateTimeClock(meta) {
  const full = String(meta?.dateTimeText || '').trim();
  if (!full) return '';
  const rawDate = String(meta?.dateText || '').trim();
  if (rawDate && full.startsWith(rawDate)) return full.slice(rawDate.length).trim();
  const match = full.match(/\b\d{1,2}:\d{2}(?::\d{2})?\b/);
  return match ? match[0] : '';
}

function dateFieldData(meta, config) {
  const showDate = config?.dateShowDate !== false;
  const showTime = config?.dateShowTime === true;
  if (!showDate && !showTime) return '';
  const date = applyDateSeparator(meta?.dateText, config?.dateSeparator);
  const time = dateTimeClock(meta);
  if (showDate && showTime) return [date, time].filter(Boolean).join(' ');
  return showDate ? date : time;
}

function withModelBrand(data, meta, config) {
  if (!config?.modelBrandAuto) return String(data || '');
  const brand = String(meta?.brandName || meta?.vendorName || meta?.make || '').trim();
  if (!brand) return String(data || '');
  const value = String(data || '').trim();
  if (!value) return brand;
  if (value.toLowerCase().includes(brand.toLowerCase())) return value;
  return `${brand} ${value}`;
}

function customTextEntry(key, config) {
  if (!key.startsWith('custom:')) return null;
  const id = key.slice(7);
  return (
    (Array.isArray(config.customTexts) ? config.customTexts : []).find(
      (entry) => entry?.id === id,
    ) || null
  );
}

function extraFieldEntry(key, config) {
  if (!key.startsWith('exif:')) return null;
  const id = key.slice(5);
  return (
    (Array.isArray(config.extraFields) ? config.extraFields : []).find(
      (field) => field?.id === id,
    ) || null
  );
}

function baseFieldData(key, meta, config) {
  switch (key) {
    case 'model':
      return String(meta?.model || '');
    case 'lens':
      return String(meta?.lens || '');
    case 'focal':
      return String(meta?.focalText || '').replace(/mm$/i, '');
    case 'aperture':
      return String(meta?.apertureText || '').replace(/^f\//i, '');
    case 'shutter':
      return String(meta?.exposureText || '').replace(/s$/i, '');
    case 'iso':
      return String(meta?.isoText || '').replace(/^ISO\s+/i, '');
    case 'date':
      return dateFieldData(meta, config);
    case 'gps':
      return gpsFieldValue(meta, config);
    default:
      return '';
  }
}

function fieldAutoData(key, meta, config) {
  if (BASE_FIELD_AFFIX_DEFAULTS[key] || FIELD_LABELS[key]) {
    return baseFieldData(key, meta, config);
  }
  if (key.startsWith('custom:')) {
    return String(customTextEntry(key, config)?.text || '').trim();
  }
  if (key.startsWith('exif:')) {
    return resolveExtraFieldValue(extraFieldEntry(key, config), meta);
  }
  return '';
}

function defaultFieldAffixes(key, config) {
  if (BASE_FIELD_AFFIX_DEFAULTS[key]) return { ...BASE_FIELD_AFFIX_DEFAULTS[key] };
  if (key.startsWith('exif:')) {
    const field = extraFieldEntry(key, config);
    const label = field?.label || field?.key || '';
    return { prefix: label ? `${label}: ` : '', suffix: '' };
  }
  return { prefix: '', suffix: '' };
}

export function fieldAffixSettings(key, config) {
  const fallback = defaultFieldAffixes(key, config);
  const stored = config?.fieldAffixes?.[key];
  return {
    prefix: typeof stored?.prefix === 'string' ? stored.prefix : fallback.prefix,
    suffix: typeof stored?.suffix === 'string' ? stored.suffix : fallback.suffix,
    defaultPrefix: fallback.prefix,
    defaultSuffix: fallback.suffix,
  };
}

export function fieldDataOverride(meta, key) {
  const overrides = meta?.fieldDataOverrides;
  return overrides && Object.prototype.hasOwnProperty.call(overrides, key)
    ? String(overrides[key] ?? '')
    : null;
}

export function setFieldDataOverride(meta, key, value) {
  if (!meta) return;
  if (
    !meta.fieldDataOverrides ||
    typeof meta.fieldDataOverrides !== 'object' ||
    Array.isArray(meta.fieldDataOverrides)
  ) {
    meta.fieldDataOverrides = {};
  }
  meta.fieldDataOverrides[key] = String(value ?? '');
}

export function clearFieldDataOverride(meta, key) {
  if (!meta?.fieldDataOverrides) return;
  delete meta.fieldDataOverrides[key];
  if (!Object.keys(meta.fieldDataOverrides).length) delete meta.fieldDataOverrides;
}

export function fieldDataValue(key, meta, config) {
  const override = fieldDataOverride(meta, key);
  let data;
  if (override !== null) {
    data = key === 'date' ? applyDateSeparator(override, config?.dateSeparator) : override;
  } else {
    data = fieldAutoData(key, meta, config);
  }
  return key === 'model' ? withModelBrand(data, meta, config) : data;
}

/** Raw data and its template affixes, before rendering. */
export function fieldTextParts(key, meta, config) {
  let data = fieldDataValue(key, meta, config);
  if (!data) return { prefix: '', data: '', suffix: '', text: '' };
  const affix = fieldAffixSettings(key, config);
  let suffix = affix.suffix;
  if (
    key === 'shutter' &&
    config?.style === 'frame' &&
    config.fixed?.enabled === true &&
    config.fixed.styleId === 'viewfinder'
  ) {
    const readout = shutterValueReadout(data);
    if (readout) {
      data = readout.display;
      suffix = readout.quote ? '"' : '';
    }
  }
  return {
    prefix: affix.prefix,
    data,
    suffix,
    text: `${affix.prefix}${data}${suffix}`,
  };
}

/**
 * The full rendered value: prefix + raw data + suffix. Missing data renders
 * nothing, so a field with only a typed ISO prefix does not leak "ISO " onto
 * photos that have no ISO value.
 */
export function fieldDisplayText(key, meta, config) {
  return fieldTextParts(key, meta, config).text;
}

/** Per-side affix typography override for a field (empty means follow data). */
export function fieldAffixStyleConfig(key, side, config) {
  const style = config?.fieldAffixes?.[key]?.[`${side}Style`];
  return style && typeof style === 'object' ? style : {};
}

/** Data shown by the field settings menu (raw data only, no affixes). */
export function fieldContentSettings(key, meta, config) {
  const override = fieldDataOverride(meta, key);
  const autoData = fieldAutoData(key, meta, config);
  const rawData =
    override !== null
      ? key === 'date'
        ? applyDateSeparator(override, config?.dateSeparator)
        : override
      : autoData;
  const data = key === 'model' ? withModelBrand(rawData, meta, config) : rawData;
  const affix = fieldAffixSettings(key, config);
  const stored = config?.fieldAffixes?.[key] || {};
  return {
    data,
    autoData,
    hasOverride: override !== null,
    prefix: affix.prefix,
    suffix: affix.suffix,
    defaultPrefix: affix.defaultPrefix,
    defaultSuffix: affix.defaultSuffix,
    hasPrefixStyle: Boolean(stored.prefixStyle && Object.keys(stored.prefixStyle).length),
    hasSuffixStyle: Boolean(stored.suffixStyle && Object.keys(stored.suffixStyle).length),
  };
}

/**
 * The complete configured catalog. Items may be disabled by their primary
 * checkbox, or currently lack a value on this photo, but they are still listed
 * so the group editor can keep their position and per-field styling.
 */
export function buildTextCatalog(meta, config) {
  const elements = config.elements || {};
  const items = [];
  const add = (key, label, role, enabled) => {
    const parts = fieldTextParts(key, meta, config);
    items.push({
      key,
      label,
      role,
      text: parts.text,
      data: parts.data,
      prefix: parts.prefix,
      suffix: parts.suffix,
      enabled: enabled === true,
      available: enabled === true && Boolean(parts.text),
    });
  };

  add('model', FIELD_LABELS.model, 'model', elements.model === true);
  for (const [index, entry] of (Array.isArray(config.customTexts) ? config.customTexts : []).entries()) {
    if (!entry?.id) continue;
    const key = `custom:${entry.id}`;
    const parts = fieldTextParts(key, meta, config);
    items.push({
      key,
      label: `自定义文本 ${index + 1}`,
      role: 'custom',
      text: parts.text,
      data: parts.data,
      prefix: parts.prefix,
      suffix: parts.suffix,
      enabled: entry.enabled !== false,
      available: entry.enabled !== false && Boolean(parts.text),
    });
  }
  add('lens', FIELD_LABELS.lens, 'detail', elements.lens === true);
  add('focal', FIELD_LABELS.focal, 'detail', elements.focal === true);
  add('aperture', FIELD_LABELS.aperture, 'detail', elements.aperture === true);
  add('shutter', FIELD_LABELS.shutter, 'detail', elements.shutter === true);
  add('iso', FIELD_LABELS.iso, 'detail', elements.iso === true);
  add('date', FIELD_LABELS.date, 'detail', elements.date === true);
  add('gps', FIELD_LABELS.gps, 'detail', elements.gps === true);

  for (const field of Array.isArray(config.extraFields) ? config.extraFields : []) {
    if (!field?.id) continue;
    const key = `exif:${field.id}`;
    const parts = fieldTextParts(key, meta, config);
    const enabled = field.enabled !== false;
    items.push({
      key,
      label: field.label || field.key,
      role: 'detail',
      text: parts.text,
      data: parts.data,
      prefix: parts.prefix,
      suffix: parts.suffix,
      enabled,
      available: enabled && Boolean(parts.text),
    });
  }
  return items;
}

/** Active, renderable text items in their natural display order. */
export function buildTextItems(meta, config) {
  return buildTextCatalog(meta, config).filter((item) => item.available);
}

/** Map by stable token key for quick lookup by the element-group renderer. */
export function buildTextItemMap(meta, config) {
  return new Map(buildTextItems(meta, config).map((item) => [item.key, item]));
}
