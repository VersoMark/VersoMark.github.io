/**
 * Builds the text-element catalog used by the renderer, the element-group
 * editor and the per-field typography dialog.
 *
 * Every base field has a stable key. Exposure info is split into individual
 * focal / aperture / shutter / ISO tokens so a group can show only the ISO
 * value or only the shutter speed.
 */
import { resolveExtraFieldValue } from './exif-fields.js';
import { BASE_ELEMENT_LABELS } from './element-groups.js';

export const TEXT_ROLE_STYLES = {
  model: { family: 'sans', weight: 600, lineHeight: 1.15, scale: 1, tracking: 0.045 },
  custom: { family: 'serif', weight: 500, lineHeight: 1.15, scale: 0.95, tracking: 0.018 },
  detail: { family: 'sans', weight: 400, lineHeight: 1.22, scale: 1, tracking: 0.035 },
};

const FIELD_LABELS = BASE_ELEMENT_LABELS;

/**
 * The complete configured catalog. Items may be disabled by their primary
 * checkbox, or currently lack a value on this photo, but they are still listed
 * so the group editor can keep their position and per-field styling.
 */
export function buildTextCatalog(meta, config) {
  const elements = config.elements || {};
  const items = [];
  const add = (key, label, role, enabled, text) => {
    items.push({
      key,
      label,
      role,
      text: text ? String(text) : '',
      enabled: enabled === true,
      available: enabled === true && Boolean(text),
    });
  };

  add('model', FIELD_LABELS.model, 'model', elements.model === true, meta?.model);
  for (const [index, entry] of (Array.isArray(config.customTexts) ? config.customTexts : []).entries()) {
    if (!entry?.id) continue;
    const text = String(entry?.text || '').trim();
    items.push({
      key: `custom:${entry.id}`,
      label: `自定义文本 ${index + 1}`,
      role: 'custom',
      text,
      enabled: entry.enabled !== false,
      available: entry.enabled !== false && Boolean(text),
    });
  }
  add('lens', FIELD_LABELS.lens, 'detail', elements.lens === true, meta?.lens);
  add('focal', FIELD_LABELS.focal, 'detail', elements.focal === true, meta?.focalText);
  add('aperture', FIELD_LABELS.aperture, 'detail', elements.aperture === true, meta?.apertureText);
  add('shutter', FIELD_LABELS.shutter, 'detail', elements.shutter === true, meta?.exposureText);
  add('iso', FIELD_LABELS.iso, 'detail', elements.iso === true, meta?.isoText);
  add('date', FIELD_LABELS.date, 'detail', elements.date === true, meta?.dateText);

  for (const field of Array.isArray(config.extraFields) ? config.extraFields : []) {
    if (!field?.id) continue;
    const value = resolveExtraFieldValue(field, meta);
    const enabled = field.enabled !== false;
    items.push({
      key: `exif:${field.id}`,
      label: field.label || field.key,
      role: 'detail',
      text: value ? `${field.label || field.key}: ${value}` : '',
      enabled,
      available: enabled && Boolean(value),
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
