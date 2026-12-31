/**
 * Element groups describe one independently positioned watermark block.
 *
 * A group is a sequence of tokens:
 *   { type: 'element', id: 'logo' | 'model' | 'focal' | 'custom:…' | 'exif:…' }
 *   { type: 'separator', id: 'sep-…', glyph: '·' }
 *
 * Element ids are unique across the whole template; separators may repeat.
 * Group positions are stored as 0–100 percentages of the *free* space inside
 * the watermark band, so `x=0,y=100` is bottom-left and `x=100,y=100` is
 * bottom-right regardless of group width or wrapping.
 */

export const MAIN_GROUP_ID = 'main';
export const MAIN_GROUP_NAME = '主元素组';
export const VERTICAL_FIELD_GLYPH = '│';
export const SEPARATOR_GLYPHS = ['·', ' ', '/', '—', '•', '|', VERTICAL_FIELD_GLYPH];
export const PART_SEPARATOR_GLYPHS = ['|'];
export const BASE_ELEMENT_KEYS = ['model', 'lens', 'focal', 'aperture', 'shutter', 'iso', 'date', 'gps'];
export const BASE_ELEMENT_LABELS = {
  logo: '品牌标识',
  model: '相机型号',
  lens: '镜头',
  focal: '焦距',
  aperture: '光圈',
  shutter: '快门',
  iso: 'ISO',
  date: '拍摄日期',
  gps: 'GPS 位置',
};

export const ELEMENT_GROUP_LIMIT = 12;
const MAX_TOKENS_PER_GROUP = 240;
const MAX_NAME = 24;
const VALID_ID = /^[A-Za-z0-9_-]{1,80}$/;

export function groupRotationFromDirection(direction) {
  if (direction === 'right') return 90;
  if (direction === 'left') return 270;
  return 0;
}

export function normalizeGroupRotation(value, fallback = 0) {
  let angle = Number(value);
  if (!Number.isFinite(angle)) angle = Number(fallback);
  if (!Number.isFinite(angle)) angle = 0;
  if (angle < 0 || angle > 360) angle = ((angle % 360) + 360) % 360;
  return Math.round(angle * 10) / 10;
}


let sequence = 0;

export function newTokenId(prefix = 'token') {
  sequence += 1;
  return `${prefix}-${Date.now().toString(36)}${sequence.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

export function newGroupId() {
  return newTokenId('group');
}

export function makeSeparatorToken(glyph = SEPARATOR_GLYPHS[0], implicit = false) {
  const token = {
    type: 'separator',
    id: newTokenId('sep'),
    glyph: SEPARATOR_GLYPHS.includes(glyph) ? glyph : SEPARATOR_GLYPHS[0],
  };
  if (implicit === true && token.glyph === '|') token.implicit = true;
  return token;
}

export function cycleSeparatorGlyph(glyph) {
  const index = SEPARATOR_GLYPHS.indexOf(glyph);
  return SEPARATOR_GLYPHS[(index + 1) % SEPARATOR_GLYPHS.length];
}

export function normalizeBreakStyle(style) {
  if (!style || typeof style !== 'object') return null;
  const lineGap = readStyleNumber(style.lineGap, 0, 4);
  return lineGap == null ? null : { lineGap };
}

export function separatorStyleKind(glyph, implicit = false) {
  if (PART_SEPARATOR_GLYPHS.includes(glyph)) return implicit ? 'implicit' : 'part-line';
  if (glyph === VERTICAL_FIELD_GLYPH) return 'field-line';
  if (glyph === ' ') return 'space';
  return 'glyph';
}

function readStyleNumber(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : null;
}

export function normalizeSeparatorStyle(style, glyph, implicit = false) {
  if (!style || typeof style !== 'object') return null;
  const kind = separatorStyleKind(glyph, implicit);
  const result = {};
  if (kind === 'part-line' || kind === 'field-line') {
    const length = readStyleNumber(style.length, 0.05, 1.5);
    const thickness = readStyleNumber(style.thickness, 0.2, 5);
    const gap = readStyleNumber(style.gap, 0, 4);
    if (length != null) result.length = length;
    if (thickness != null) result.thickness = thickness;
    if (gap != null) result.gap = gap;
    if (typeof style.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(style.color)) {
      result.color = style.color.toUpperCase();
    }
  } else if (kind === 'implicit') {
    const gap = readStyleNumber(style.gap, 0, 4);
    if (gap != null) result.gap = gap;
  } else if (kind === 'space') {
    const size = readStyleNumber(style.size, 0.2, 3);
    const gap = readStyleNumber(style.gap, 0, 4);
    if (size != null) result.size = size;
    if (gap != null) result.gap = gap;
  } else {
    const size = readStyleNumber(style.size, 0.2, 3);
    const weight = readStyleNumber(style.weight, 100, 900);
    const gap = readStyleNumber(style.gap, 0, 4);
    if (size != null) result.size = size;
    if (weight != null) result.weight = weight;
    if (gap != null) result.gap = gap;
    if (typeof style.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(style.color)) {
      result.color = style.color.toUpperCase();
    }
  }
  return Object.keys(result).length ? result : null;
}

export function makeBreakToken() {
  return { type: 'break', id: newTokenId('break') };
}

export function isIdentityElementId(id) {
  return id === 'model' || id.startsWith('custom:');
}

export function elementTokenKey(token) {
  return token?.type === 'element' ? String(token.id || '') : '';
}

/** Every element token that can exist for this configuration. */
export function knownElementTokenIds(config) {
  const ids = new Set(['logo', ...BASE_ELEMENT_KEYS]);
  for (const entry of Array.isArray(config.customTexts) ? config.customTexts : []) {
    if (entry?.id) ids.add(`custom:${entry.id}`);
  }
  for (const entry of Array.isArray(config.customPatterns) ? config.customPatterns : []) {
    if (entry?.id) ids.add(`pattern:${entry.id}`);
  }
  for (const field of Array.isArray(config.extraFields) ? config.extraFields : []) {
    if (field?.id) ids.add(`exif:${field.id}`);
  }
  return ids;
}

/**
 * Elements that should currently be present in some group. Custom text entries
 * count as active even while empty so their group position survives editing;
 * the renderer simply skips them until they have text.
 */
export function activeElementTokenIds(config) {
  const ids = new Set();
  if (config.logo?.mode !== 'none') ids.add('logo');
  const elements = config.elements || {};
  for (const key of BASE_ELEMENT_KEYS) {
    if (elements[key] === true) ids.add(key);
  }
  for (const entry of Array.isArray(config.customTexts) ? config.customTexts : []) {
    if (entry?.id && entry.enabled !== false) ids.add(`custom:${entry.id}`);
  }
  for (const entry of Array.isArray(config.customPatterns) ? config.customPatterns : []) {
    if (entry?.id && entry.enabled !== false) ids.add(`pattern:${entry.id}`);
  }
  for (const field of Array.isArray(config.extraFields) ? config.extraFields : []) {
    if (field?.id && field.enabled !== false) ids.add(`exif:${field.id}`);
  }
  return ids;
}

function naturalTextTokenOrder(config) {
  const order = ['model'];
  for (const entry of Array.isArray(config.customTexts) ? config.customTexts : []) {
    if (entry?.id) order.push(`custom:${entry.id}`);
  }
  for (const entry of Array.isArray(config.customPatterns) ? config.customPatterns : []) {
    if (entry?.id) order.push(`pattern:${entry.id}`);
  }
  order.push('lens', 'focal', 'aperture', 'shutter', 'iso', 'date', 'gps');
  for (const field of Array.isArray(config.extraFields) ? config.extraFields : []) {
    if (field?.id) order.push(`exif:${field.id}`);
  }
  return order;
}

/** Expands the old combined `exposure` token into its four granular fields. */
function expandLegacyOrder(order) {
  const result = [];
  for (const entry of Array.isArray(order) ? order : []) {
    if (typeof entry !== 'string') continue;
    if (entry === 'exposure') result.push('focal', 'aperture', 'shutter', 'iso');
    else result.push(entry);
  }
  return result;
}

/** Active element ids in display order (logo first), honoring legacy textOrder. */
export function activeElementOrder(config, legacyOrder = []) {
  const active = activeElementTokenIds(config);
  const natural = naturalTextTokenOrder(config).filter((id) => active.has(id));
  const expanded = expandLegacyOrder(legacyOrder);
  if (expanded.length) {
    const rank = new Map();
    expanded.forEach((id, index) => {
      if (!rank.has(id)) rank.set(id, index);
    });
    natural.sort((a, b) => {
      const ra = rank.has(a) ? rank.get(a) : Number.MAX_SAFE_INTEGER;
      const rb = rank.has(b) ? rank.get(b) : Number.MAX_SAFE_INTEGER;
      if (ra !== rb) return ra - rb;
      return natural.indexOf(a) - natural.indexOf(b);
    });
  }
  return active.has('logo') ? ['logo', ...natural] : natural;
}

export function createMainGroup(activeOrder, position = null, options = {}) {
  const order = Array.isArray(activeOrder) ? activeOrder : [];
  const identityIndices = [];
  const detailIndices = [];
  order.forEach((id, index) => {
    if (isIdentityElementId(id)) identityIndices.push(index);
    else if (id !== 'logo') detailIndices.push(index);
  });
  const hasDefaultBreak =
    options.breakAfterIdentity !== false &&
    identityIndices.length > 0 &&
    detailIndices.length > 0 &&
    Math.max(...identityIndices) < Math.min(...detailIndices);
  const boundary = hasDefaultBreak ? Math.max(...identityIndices) : -1;
  const tokens = [];
  order.forEach((id, index) => {
    tokens.push({ type: 'element', id });
    if (index >= order.length - 1) return;
    if (index === boundary) tokens.push(makeBreakToken());
    else tokens.push(makeSeparatorToken(id === 'logo' ? '|' : '·'));
  });
  return {
    id: MAIN_GROUP_ID,
    name: MAIN_GROUP_NAME,
    x: clampPercent(position?.x, 0),
    y: clampPercent(position?.y, 100),
    frameY: clampPercent(options.frameY, 50),
    scale: 100,
    orientation: 'horizontal',
    rotation: 0,
    rotationMode: 'follow',
    align: ['left', 'center', 'right'].includes(options.defaultAlign)
      ? options.defaultAlign
      : 'left',
    positionMode: 'compact',
    sparseAlign: 'between',
    collapsed: false,
    hidden: false,
    detached: false,
    frameSide: 'follow',
    boardSide: 'follow',
    tokens,
  };
}

/**
 * Adds a default identity/detail line break to an already existing group.
 * Used once for templates created before line-break tokens existed.
 */
export function insertDefaultLineBreak(group) {
  if (!group || !Array.isArray(group.tokens)) return false;
  if (group.tokens.some((token) => token?.type === 'break')) return false;
  const identityIndices = [];
  const detailIndices = [];
  group.tokens.forEach((token, index) => {
    if (token?.type !== 'element') return;
    if (isIdentityElementId(token.id)) identityIndices.push(index);
    else if (token.id !== 'logo') detailIndices.push(index);
  });
  if (!identityIndices.length || !detailIndices.length) return false;
  if (Math.max(...identityIndices) >= Math.min(...detailIndices)) return false;
  let insertAt = Math.max(...identityIndices) + 1;
  while (group.tokens[insertAt]?.type === 'separator') group.tokens.splice(insertAt, 1);
  group.tokens.splice(insertAt, 0, makeBreakToken());
  return true;
}

function clampPercent(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.round(Math.min(100, Math.max(0, number)) * 10) / 10;
}

function cleanId(value, fallback) {
  const text = typeof value === 'string' ? value.trim() : '';
  return VALID_ID.test(text) ? text : fallback;
}

function cleanGlyph(value) {
  return SEPARATOR_GLYPHS.includes(value) ? value : SEPARATOR_GLYPHS[0];
}

function appendToken(group, token) {
  if (group.tokens.length >= MAX_TOKENS_PER_GROUP) return;
  group.tokens.push(token);
}

function hasSeparator(group) {
  return group.tokens.some((token) => token.type === 'separator');
}

/**
 * Ensures every active element is in exactly one group. Newly enabled fields
 * are appended to the main group; if the main group already uses separators,
 * a dot is inserted before the new field so the default look stays tidy.
 */
function ensureActiveTokens(groups, activeOrder, known) {
  const main = groups[0];
  const present = new Set();
  for (const group of groups) {
    for (const token of group.tokens) {
      if (token.type === 'element' && known.has(token.id)) present.add(token.id);
    }
  }
  for (const id of activeOrder) {
    if (present.has(id)) continue;
    const current = main.tokens[main.tokens.length - 1];
    if (current && current.type !== 'separator' && current.type !== 'break' && hasSeparator(main)) {
      appendToken(main, makeSeparatorToken('·'));
    }
    appendToken(main, { type: 'element', id });
    present.add(id);
  }
}

function sanitizeGroups(rawGroups, known, mainFallback, defaultAlign = 'left') {
  const source = Array.isArray(rawGroups) ? rawGroups : [];
  const usedGroupIds = new Set();
  const usedTokenIds = new Set();
  const usedElements = new Set();
  let mainRaw = null;
  const othersRaw = [];
  for (const entry of source) {
    if (!entry || typeof entry !== 'object') continue;
    if (entry.id === MAIN_GROUP_ID && !mainRaw) mainRaw = entry;
    else othersRaw.push(entry);
  }

  const cleanGroup = (entry, isMain, index) => {
    let id = cleanId(entry.id, isMain ? MAIN_GROUP_ID : newGroupId());
    if (isMain) id = MAIN_GROUP_ID;
    while (usedGroupIds.has(id)) {
      id = isMain ? id : newGroupId();
    }
    usedGroupIds.add(id);
    const fallbackName = isMain ? MAIN_GROUP_NAME : `元素组 ${index + 2}`;
    const rawName = typeof entry.name === 'string' ? entry.name.trim().slice(0, MAX_NAME) : '';
    const name = isMain ? MAIN_GROUP_NAME : rawName || fallbackName;
    const group = {
      id,
      name,
      x: clampPercent(entry.x, isMain ? mainFallback.x : 50),
      y: clampPercent(entry.y, isMain ? mainFallback.y : 50),
      frameY: clampPercent(entry.frameY, 50),
      scale: Number.isFinite(Number(entry.scale)) ? Math.max(0, Number(entry.scale)) : 100,
      orientation: entry.orientation === 'vertical' ? 'vertical' : 'horizontal',
      rotation: normalizeGroupRotation(
        entry.rotation,
        groupRotationFromDirection(entry.direction),
      ),
      rotationMode: ['follow', 'rotate', 'upright'].includes(entry.rotationMode)
        ? entry.rotationMode
        : 'follow',
      align: ['left', 'center', 'right'].includes(entry.align)
        ? entry.align
        : defaultAlign,
      positionMode: entry.positionMode === 'sparse' ? 'sparse' : 'compact',
      sparseAlign: entry.sparseAlign === 'around' ? 'around' : 'between',
      collapsed: entry.collapsed === true,
      hidden: entry.hidden === true,
      detached: !isMain && entry.detached === true,
      frameSide:
        !isMain && ['top', 'right', 'bottom', 'left'].includes(entry.frameSide)
          ? entry.frameSide
          : 'follow',
      boardSide:
        !isMain && ['top', 'right', 'bottom', 'left'].includes(entry.boardSide)
          ? entry.boardSide
          : 'follow',
      tokens: [],
    };
    for (const rawToken of Array.isArray(entry.tokens) ? entry.tokens : []) {
      if (!rawToken || typeof rawToken !== 'object') continue;
      if (group.tokens.length >= MAX_TOKENS_PER_GROUP) break;
      if (rawToken.type === 'separator') {
        let idSep = cleanId(rawToken.id, newGroupId());
        while (usedTokenIds.has(idSep)) idSep = newTokenId('sep');
        usedTokenIds.add(idSep);
        const tokenGlyph = cleanGlyph(rawToken.glyph);
        const style = normalizeSeparatorStyle(
          rawToken.style,
          tokenGlyph,
          tokenGlyph === '|' && rawToken.implicit === true,
        );
        group.tokens.push({
          type: 'separator',
          id: idSep,
          glyph: tokenGlyph,
          ...(tokenGlyph === '|' && rawToken.implicit === true ? { implicit: true } : {}),
          ...(style ? { style } : {}),
        });
      } else if (rawToken.type === 'break') {
        let idBreak = cleanId(rawToken.id, newGroupId());
        while (usedTokenIds.has(idBreak)) idBreak = newTokenId('break');
        usedTokenIds.add(idBreak);
        const style = normalizeBreakStyle(rawToken.style);
        group.tokens.push({
          type: 'break',
          id: idBreak,
          ...(style ? { style } : {}),
        });
      } else if (rawToken.type === 'element') {
        const idEl = String(rawToken.id || '');
        if (!known.has(idEl) || usedElements.has(idEl)) continue;
        usedElements.add(idEl);
        group.tokens.push({ type: 'element', id: idEl });
      }
    }
    return group;
  };

  const groups = [];
  if (mainRaw) groups.push(cleanGroup(mainRaw, true, -1));
  for (const entry of othersRaw) {
    if (groups.length >= ELEMENT_GROUP_LIMIT) break;
    groups.push(cleanGroup(entry, false, groups.length - 1));
  }
  if (!groups.length || groups[0].id !== MAIN_GROUP_ID) {
    groups.unshift({
      id: MAIN_GROUP_ID,
      name: MAIN_GROUP_NAME,
      x: clampPercent(mainFallback.x, 0),
      y: clampPercent(mainFallback.y, 100),
      frameY: 50,
      scale: 100,
      orientation: 'horizontal',
      rotation: 0,
      rotationMode: 'follow',
      align: defaultAlign,
      positionMode: 'compact',
      sparseAlign: 'between',
      collapsed: false,
      hidden: false,
      detached: false,
      frameSide: 'follow',
      boardSide: 'follow',
      tokens: [],
    });
  }
  return { groups, usedElements };
}

/**
 * Normalizes and synchronizes the configured groups in place.
 * @param {object} config merged configuration (mutated)
 * @param {{legacyOrder?: string[], fallbackMainPosition?: {x:number,y:number}, defaultAlign?: string}} options
 */
export function normalizeElementGroups(config, options = {}) {
  const known = knownElementTokenIds(config);
  const activeOrder = activeElementOrder(config, options.legacyOrder || []);
  const fallback = {
    x: clampPercent(options.fallbackMainPosition?.x, 0),
    y: clampPercent(options.fallbackMainPosition?.y, 100),
  };
  const defaultAlign = ['left', 'center', 'right'].includes(options.defaultAlign)
    ? options.defaultAlign
    : 'left';
  const rawGroups = Array.isArray(config.elementGroups) ? config.elementGroups : [];
  let groups;
  if (rawGroups.some((entry) => entry && typeof entry === 'object')) {
    const clean = sanitizeGroups(rawGroups, known, fallback, defaultAlign);
    groups = clean.groups;
  } else {
    groups = [
      createMainGroup(activeOrder, fallback, {
        breakAfterIdentity: options.lineBreak !== false,
        defaultAlign,
      }),
    ];
  }
  // Ensure main exists and is placed first before synchronization.
  const mainIndex = groups.findIndex((group) => group.id === MAIN_GROUP_ID);
  if (mainIndex < 0) {
    groups.unshift({
      id: MAIN_GROUP_ID,
      name: MAIN_GROUP_NAME,
      x: fallback.x,
      y: fallback.y,
      orientation: 'horizontal',
      rotation: 0,
      rotationMode: 'follow',
      align: defaultAlign,
      positionMode: 'compact',
      sparseAlign: 'between',
      collapsed: false,
      hidden: false,
      detached: false,
      frameSide: 'follow',
      boardSide: 'follow',
      tokens: [],
    });
  } else if (mainIndex > 0) {
    const [main] = groups.splice(mainIndex, 1);
    groups.unshift(main);
  }
  groups.length = Math.min(groups.length, ELEMENT_GROUP_LIMIT);
  ensureActiveTokens(groups, activeOrder, known);
  config.elementGroups = groups;
  return groups;
}

/**
 * Removes an element token and one adjacent separator from whichever group
 * contains it. Used when a custom text / extra field is deleted so the group
 * editor does not keep an orphan separator.
 */
export function removeElementTokenFromGroups(config, elementId) {
  let changed = false;
  for (const group of Array.isArray(config.elementGroups) ? config.elementGroups : []) {
    if (!Array.isArray(group.tokens)) continue;
    const index = group.tokens.findIndex(
      (token) => token.type === 'element' && token.id === elementId,
    );
    if (index < 0) continue;
    group.tokens.splice(index, 1);
    if (group.tokens[index]?.type === 'separator') {
      group.tokens.splice(index, 1);
    } else if (group.tokens[index - 1]?.type === 'separator') {
      group.tokens.splice(index - 1, 1);
    }
    changed = true;
  }
  return changed;
}

/** Returns the total number of element tokens in a group, useful for UI. */
export function groupElementCount(group) {
  return (Array.isArray(group?.tokens) ? group.tokens : []).filter((token) => token.type === 'element')
    .length;
}
