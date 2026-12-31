import { normalizeElementGroups } from './element-groups.js';
import { FIXED_STYLE_DESCRIPTION, fixedStyleName } from './fixed-styles.js';

/** Visual settings owned by one layout layer. */
export const LAYOUT_VISUAL_KEYS = [
  'style',
  'fixed',
  'frame',
  'board',
  'overlay',
  'viewfinder',
  'typography',
  'paperPreset',
  'paperAccent',
  'paperBlur',
  'paperOverlayStrength',
  'paperOverlayColor',
  'paperColor',
  'inkColor',
  'inkFollowPaper',
  'logo',
  'elements',
  'customTexts',
  'customPatterns',
  'extraFields',
  'fieldStyles',
  'fieldAffixes',
  'dateSeparator',
  'dateShowDate',
  'dateShowTime',
  'modelBrandAuto',
  'gps',
  'elementGroupsVersion',
  'elementGroups',
  'nestedShadow',
  'nestedShadowStrength',
];

export const LAYOUT_LIMIT = 12;

export function cloneLayoutValue(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

export function snapshotLayoutVisual(config) {
  const snapshot = {};
  for (const key of LAYOUT_VISUAL_KEYS) {
    if (config && config[key] !== undefined) snapshot[key] = cloneLayoutValue(config[key]);
  }
  return snapshot;
}

export function applyLayoutVisual(target, source) {
  if (!target || !source) return;
  for (const key of LAYOUT_VISUAL_KEYS) {
    if (source[key] !== undefined) target[key] = cloneLayoutValue(source[key]);
  }
}

export function findActiveLayout(config) {
  if (!config || config.layoutMode !== 'multi' || !config.activeLayoutId) return null;
  return (
    (Array.isArray(config.multiLayouts) ? config.multiLayouts : []).find(
      (layer) => layer?.id === config.activeLayoutId,
    ) || null
  );
}

/**
 * The layers used for composition/export, outermost first. While a layer is
 * being edited, its live top-level visual settings replace the stored copy so
 * previews and exports see the current edit immediately.
 */
export function effectiveLayoutStack(config) {
  if (!config || config.layoutMode !== 'multi') return [];
  const layers = Array.isArray(config.multiLayouts) ? config.multiLayouts : [];
  const activeId = config.activeLayoutId;
  const stack = [];
  for (const layer of layers) {
    if (!layer?.id) continue;
    if (activeId && layer.id === activeId) {
      stack.push({ id: layer.id, ...snapshotLayoutVisual(config) });
    } else {
      stack.push(layer);
    }
  }
  return stack;
}

/** Persist the live top-level visual design into its layer or single slot. */
export function syncLayoutWorkspace(config) {
  if (!config) return;
  if (config.layoutMode === 'multi' && config.activeLayoutId) {
    const layer = findActiveLayout(config);
    if (layer) applyLayoutVisual(layer, config);
    return;
  }
  if (!config.singleLayout || typeof config.singleLayout !== 'object') {
    config.singleLayout = snapshotLayoutVisual(config);
  } else {
    applyLayoutVisual(config.singleLayout, config);
  }
}

export function prepareLayoutEdit(config, layerId) {
  const layer = (Array.isArray(config.multiLayouts) ? config.multiLayouts : []).find(
    (entry) => entry?.id === layerId,
  );
  if (!layer) return false;
  if (config.layoutMode !== 'multi') config.layoutMode = 'multi';
  if (!config.singleLayout || typeof config.singleLayout !== 'object') {
    config.singleLayout = snapshotLayoutVisual(config);
  }
  config.activeLayoutId = layer.id;
  applyLayoutVisual(config, layer);
  return true;
}

export function leaveLayoutEdit(config) {
  if (config.layoutMode === 'multi' && config.activeLayoutId) {
    syncLayoutWorkspace(config);
  }
  config.activeLayoutId = null;
  if (config.layoutMode === 'multi') {
    if (config.singleLayout && typeof config.singleLayout === 'object') {
      applyLayoutVisual(config, config.singleLayout);
    }
  }
}

export function switchLayoutMode(config, mode) {
  const next = mode === 'multi' ? 'multi' : 'single';
  if (config.layoutMode === next) return false;
  if (config.layoutMode === 'single') {
    const live = snapshotLayoutVisual(config);
    config.singleLayout = live;
    config.layoutMode = 'multi';
    config.activeLayoutId = null;
    // Keep the single design at the top level while the multi list is shown.
    applyLayoutVisual(config, live);
  } else {
    if (config.activeLayoutId) syncLayoutWorkspace(config);
    config.activeLayoutId = null;
    config.layoutMode = 'single';
    if (config.singleLayout && typeof config.singleLayout === 'object') {
      applyLayoutVisual(config, config.singleLayout);
    }
  }
  return true;
}

export function newLayoutId() {
  return `layout-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Strip every watermark field from a layout while keeping its visual style. */
export function clearLayoutFields(layout) {
  layout.elements = {
    model: false,
    lens: false,
    focal: false,
    aperture: false,
    shutter: false,
    iso: false,
    date: false,
    gps: false,
  };
  layout.logo = { ...(layout.logo || {}), mode: 'none', prevMode: 'auto', brand: null };
  layout.customTexts = (Array.isArray(layout.customTexts) ? layout.customTexts : []).map(
    (entry) => ({ ...entry, enabled: false }),
  );
  layout.customPatterns = (Array.isArray(layout.customPatterns)
    ? layout.customPatterns
    : []
  ).map((entry) => ({ ...entry, enabled: false }));
  layout.extraFields = (Array.isArray(layout.extraFields) ? layout.extraFields : []).map(
    (field) => ({ ...field, enabled: false }),
  );
  layout.fieldStyles = {};
  layout.elementGroups = [];
  normalizeElementGroups(layout);
}

export function layoutStyleName(layout) {
  if (layout?.fixed?.enabled) return `固定式 · ${fixedStyleName(layout.fixed.styleId)}`;
  if (layout?.style === 'overlay') return '附加式';
  if (layout?.style === 'board') return '背景板';
  return '边框式';
}

export function layoutStyleDescription(layout) {
  if (layout?.fixed?.enabled) return FIXED_STYLE_DESCRIPTION;
  if (layout?.style === 'overlay') return '直接叠加 · 不占画面';
  if (layout?.style === 'board') return '画面居中 · 背景板';
  const frame = layout?.frame || {};
  if (frame.kind === 'single') {
    const side = { top: '上边', right: '右边', bottom: '下边', left: '左边' }[frame.side] || '下边';
    return `单边框 · ${side}`;
  }
  if (frame.fullMode === 'opposite') return '全边框 · 对边等宽';
  if (frame.fullMode === 'weighted') return '全边框 · 信息侧加宽';
  return '全边框 · 四周等宽';
}
