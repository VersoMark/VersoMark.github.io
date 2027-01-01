import { icon } from './icons.js';
import {
  VIDEO_BITRATE_MAX,
  VIDEO_BITRATE_MIN,
  normalizeVideoResolution,
  resolveVideoOutputResolution,
  videoResolutionLabel,
} from './video-output.js';
import { brandById, makeBrandName, resolveLogo } from './logos.js';
import { resolveExtraFieldValue } from './exif-fields.js';
import { formatKeyFromMime } from './exif.js';
import { buildTextCatalog } from './text-items.js';
import {
  GPS_COARSE_LEVELS,
  GPS_DISPLAY_MODES,
  GPS_PROVIDERS,
  GPS_SEPARATORS,
  gpsProviderById,
} from './gps.js';
import {
  BASE_ELEMENT_KEYS,
  PART_SEPARATOR_GLYPHS,
  VERTICAL_FIELD_GLYPH,
  normalizeGroupRotation,
} from './element-groups.js';
import { BOARD_RATIO_OPTIONS, boardEqualAllowed, normalizeBoardZone } from './board.js';
import {
  FRAME_FIT_RATIOS,
  FRAME_FULL_INFO_MAX,
  FRAME_FULL_INFO_MIN,
  FRAME_FULL_THIN_MAX,
  FRAME_FULL_THIN_MIN,
  frameFitSpec,
} from './frame-fit.js';
import {
  LAYOUT_LIMIT,
  effectiveLayoutStack,
  layoutStyleDescription,
  layoutStyleName,
} from './layout-workspace.js';
import {
  ACCENT_FALLBACK_COLORS,
  BUILTIN_FONTS,
  clamp,
  getComposition,
  PALETTES,
  TEXT_LOGO_FONTS,
  isLightColor,
  normalizeHex,
  resolveOverlayInk,
  resolveFontFamilies,
  resolveLogoFontFamily,
  splitAccentVariants,
  VIEWFINDER_BUFFER_MAX,
  VIEWFINDER_COUNTER_MAX,
  VIEWFINDER_METERING_MODES,
  VIEWFINDER_MODES,
  formatViewfinderCounterDisplay,
} from './renderer.js';
import { escapeHtml as esc, formatFileSize, formatSettingValue } from './util.js';
import {
  FIXED_COLLAGE_PREVIEW,
  FIXED_FILM_COLORS,
  FIXED_SPLIT_LEFT_COLORS,
  FIXED_SPLIT_RIGHT_COLORS,
  FIXED_STYLE_DESCRIPTION,
  FIXED_STYLES,
  fixedFilmColorId,
  fixedStyleById,
  fixedStyleName,
  fixedStylePolicy,
} from './fixed-styles.js';

const FIELD_ICONS = {
  model: 'camera',
  lens: 'lens',
  focal: 'focus',
  aperture: 'aperture',
  shutter: 'timer',
  iso: 'sun',
  date: 'calendar',
  gps: 'pin',
};
const FIELD_NAMES = {
  model: '相机型号',
  lens: '镜头',
  focal: '焦距',
  aperture: '光圈',
  shutter: '快门',
  iso: 'ISO',
  date: '拍摄日期',
  gps: 'GPS 位置',
};

function fieldStyleActive(config, key) {
  return Boolean(config.fieldStyles && config.fieldStyles[key]);
}

function fieldTileHtml(config, def, disabled = false, locked = false) {
  const customStyle = def.styleKey ? fieldStyleActive(config, def.styleKey) : false;
  const title = locked
    ? '固定版式字段不可关闭'
    : disabled
      ? '该字段已在其他版式中显示'
      : `${def.active ? '隐藏' : '显示'}${def.label}`;
  return `
    <div class="field-tile${def.active ? ' is-active' : ''}${disabled ? ' is-disabled' : ''}${locked ? ' is-locked' : ''}">
      <button type="button" class="field-toggle" data-action="element" data-value="${def.key}" aria-pressed="${def.active}" title="${esc(title)}"${disabled || locked ? ' disabled' : ''}>
        <span class="field-icon">${icon(def.icon, 15)}</span>
        <span class="field-label">${esc(def.label)}</span>
        ${locked ? '' : `<span class="field-check">${icon('check', 9)}</span>`}
      </button>
      ${def.styleKey ? `<button type="button" class="field-aa${customStyle ? ' is-custom' : ''}" data-action="field-style" data-value="${def.styleKey}" aria-label="设置「${esc(def.label)}」的字段设置" title="字段设置：数据 / 前后缀 / 文字样式"${disabled ? ' disabled' : ''}>Aa</button>` : ''}
    </div>`;
}

/** Fields already owned by another layer can only be shown in one layout. */
function layoutFieldUsage(config) {
  const usage = {
    elements: new Set(),
    logo: false,
    customTexts: new Set(),
    patterns: new Set(),
    extraFields: new Set(),
  };
  if (config.layoutMode !== 'multi' || !config.activeLayoutId) return usage;
  const others = effectiveLayoutStack(config).filter(
    (layer) => layer.id !== config.activeLayoutId,
  );
  for (const layer of others) {
    for (const key of BASE_ELEMENT_KEYS) {
      if (layer.elements?.[key] === true) usage.elements.add(key);
    }
    if (layer.logo?.mode !== 'none') usage.logo = true;
    for (const entry of Array.isArray(layer.customTexts) ? layer.customTexts : []) {
      if (entry?.id && entry.enabled !== false) usage.customTexts.add(entry.id);
    }
    for (const entry of Array.isArray(layer.customPatterns) ? layer.customPatterns : []) {
      if (entry?.id && entry.enabled !== false) usage.patterns.add(entry.id);
    }
    for (const field of Array.isArray(layer.extraFields) ? layer.extraFields : []) {
      if (field?.id && field.enabled !== false) usage.extraFields.add(field.id);
    }
  }
  return usage;
}

const ZONE_LABELS = { top: '上边', right: '右边', bottom: '下边', left: '左边' };

const STYLE_THUMBS = {
  frame: `
    <svg viewBox="0 0 112 70" aria-hidden="true">
      <rect x="5" y="5" width="102" height="60" rx="1.5" fill="#FFFCF6" stroke="#211F1B" stroke-opacity=".16"/>
      <rect x="17" y="15" width="78" height="40" fill="#C8CEC0"/>
      <path d="M17 55 38 28 52 45 69 22 95 55Z" fill="#8E9B88"/>
      <path d="M17 55 49 39 95 55Z" fill="#A8B39D"/>
      <circle cx="83" cy="25" r="4.5" fill="#E8B59C"/>
      <rect x="17" y="59" width="16" height="2.7" rx=".6" fill="#211F1B"/>
      <rect x="37" y="59" width="23" height="2.7" rx=".6" fill="#8B8479"/>
      <rect x="17" y="63.5" width="48" height="1.7" rx=".5" fill="#A9A297" opacity=".75"/>
    </svg>`,
  overlay: `
    <svg viewBox="0 0 112 70" aria-hidden="true">
      <rect x="7" y="4" width="98" height="62" rx="1.5" fill="#C8CEC0"/>
      <path d="M7 66 28 23 43 39 62 15 105 66Z" fill="#8E9B88"/>
      <path d="M7 66 41 44 105 66Z" fill="#A8B39D"/>
      <circle cx="86" cy="16" r="4.5" fill="#E8B59C"/>
      <rect x="7" y="43" width="98" height="23" fill="#17251F" opacity=".2"/>
      <rect x="16" y="55.5" width="18" height="3.1" rx=".6" fill="#FFFCF6"/>
      <rect x="39" y="53" width="28" height="2.7" rx=".6" fill="#FFFCF6"/>
      <rect x="39" y="58.4" width="41" height="1.7" rx=".5" fill="#FFFCF6" opacity=".8"/>
      <path d="M88 55.5c4-2 8 1 12-1.5" fill="none" stroke="#FFF4EB" stroke-width="1.5" stroke-linecap="round"/>
    </svg>`,
  board: `
    <svg viewBox="0 0 112 70" aria-hidden="true">
      <defs>
        <linearGradient id="boardBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#445A50"/>
          <stop offset=".5" stop-color="#1D2925"/>
          <stop offset="1" stop-color="#3D3C34"/>
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="108" height="66" rx="2" fill="url(#boardBg)"/>
      <rect x="25" y="8" width="62" height="39" rx="5" fill="#C8CEC0"/>
      <path d="M25 47 40 24 50 37 62 20 87 47Z" fill="#8E9B88"/>
      <path d="M25 47 49 37 87 47Z" fill="#A8B39D"/>
      <circle cx="76" cy="20" r="3.5" fill="#E8B59C"/>
      <rect x="35" y="54" width="42" height="2.6" rx=".7" fill="#FFFCF6"/>
      <rect x="25" y="59.5" width="62" height="1.7" rx=".5" fill="#FFFCF6" opacity=".78"/>
    </svg>`,
};

STYLE_THUMBS.fixed = FIXED_COLLAGE_PREVIEW;

function colorSwatchButton({ id, target, color, label, disabled = false, extra = '' }) {
  const hex = normalizeHex(color, '#000000').toUpperCase();
  return `<button type="button"${id ? ` id="${id}"` : ''} class="color-input color-swatch" data-action="open-color-picker" data-color-target="${esc(target)}" data-color-current="${esc(hex)}" style="--swatch-color:${esc(hex)}" aria-label="${esc(label)}" title="${esc(label)}"${extra ? ` ${extra}` : ''}${disabled ? ' disabled' : ''}></button>`;
}

function styleCard(kind, active, description) {
  const title =
    kind === 'fixed'
      ? '固定式'
      : kind === 'frame'
        ? '边框式'
        : kind === 'overlay'
          ? '附加式'
          : '背景板';
  return `
    <button type="button" class="style-card${active ? ' is-active' : ''}" data-action="style" data-value="${kind}" aria-pressed="${active}">
      <span class="style-visual">${STYLE_THUMBS[kind]}</span>
      <span class="style-name">${title}</span>
      <span class="style-desc">${esc(description)}</span>
      <span class="style-check">${icon('check', 11)}</span>
    </button>`;
}

function fixedStylePickerHtml(config) {
  const activeId = fixedStyleById(config.fixed?.styleId).id;
  const cards = FIXED_STYLES.map((style) => {
    const active = style.id === activeId;
    return `
      <button type="button" class="fixed-style-card${active ? ' is-active' : ''}" data-action="fixed-style-select" data-value="${esc(style.id)}" aria-pressed="${active}">
        <span class="fixed-style-preview">${style.preview}</span>
        <span class="fixed-style-meta">
          <b>${esc(style.name)}</b>
          <em>${esc(style.description)}</em>
        </span>
        <span class="fixed-style-check">${icon('check', 11)}</span>
      </button>`;
  }).join('');
  return `<div class="fixed-style-picker" role="listbox" aria-label="固定式样式">${cards}</div>`;
}

function fixedSelectedStyleHtml(config) {
  const style = fixedStyleById(config.fixed?.styleId);
  return `
    <button type="button" class="fixed-style-selected" data-action="open-fixed-style-menu" aria-label="更换固定式版式">
      <span class="fixed-style-selected-preview">${style.preview}</span>
      <span class="fixed-style-selected-meta">
        <em>已选择的版式：</em>
        <b>${esc(style.name)}</b>
      </span>
      <span class="fixed-style-selected-chevron">${icon('chevronRight', 16)}</span>
    </button>`;
}

function viewfinderMeteringIcon(modeId) {
  const brackets =
    '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>';
  let glyph = '';
  if (modeId === 'evaluative') {
    glyph =
      '<g fill="currentColor" stroke="none"><circle cx="8" cy="8" r="0.9"/><circle cx="12" cy="8" r="0.9"/><circle cx="16" cy="8" r="0.9"/><circle cx="8" cy="12" r="0.9"/><circle cx="12" cy="12" r="0.9"/><circle cx="16" cy="12" r="0.9"/><circle cx="8" cy="16" r="0.9"/><circle cx="12" cy="16" r="0.9"/><circle cx="16" cy="16" r="0.9"/></g>';
  } else if (modeId === 'center') {
    glyph =
      '<circle cx="12" cy="12" r="5.3"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>';
  } else if (modeId === 'partial') {
    glyph =
      '<path d="M9.4 5.7C4.8 8 4.8 16 9.4 18.3M14.6 5.7C19.2 8 19.2 16 14.6 18.3"/>';
  } else if (modeId === 'spot') {
    glyph = '<circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/>';
  } else if (modeId === 'highlight') {
    glyph =
      '<circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><path d="M12 4.3v2.5M12 17.2v2.5M4.3 12h2.5M17.2 12h2.5M6.55 6.55l1.75 1.75M15.7 15.7l1.75 1.75M17.45 6.55l-1.75 1.75M8.3 15.7l-1.75 1.75"/>';
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${brackets}${glyph}</svg>`;
}

function fixedViewfinderControlsHtml(config) {
  const aspect = ['auto', '3:2', '4:3'].includes(config.viewfinder?.aspect)
    ? config.viewfinder.aspect
    : 'auto';
  const isoPrefix = String(config.fieldAffixes?.iso?.prefix || '');
  const isoLabel = /^ISO AUTO/i.test(isoPrefix) ? 'auto' : 'iso';
  const modeEntry = (Array.isArray(config.customTexts) ? config.customTexts : []).find(
    (entry) => entry?.id === 'custom-1',
  );
  const rawMode = String(modeEntry?.text || 'A').trim().toUpperCase();
  const mode = VIEWFINDER_MODES.includes(rawMode) ? rawMode : 'A';
  const metering =
    VIEWFINDER_METERING_MODES.find(
      (entry) => entry.id === config.viewfinder?.metering,
    ) || VIEWFINDER_METERING_MODES[0];
  const counterMode = config.viewfinder?.counterMode === 'buffer' ? 'buffer' : 'remaining';
  const rawCounter = Number(config.viewfinder?.counter);
  const counter = Math.max(
    0,
    Math.min(
      VIEWFINDER_COUNTER_MAX,
      Math.trunc(Number.isFinite(rawCounter) ? rawCounter : 100),
    ),
  );
  const rawBuffer = Number(config.viewfinder?.buffer);
  const buffer = Math.max(
    0,
    Math.min(
      VIEWFINDER_BUFFER_MAX,
      Math.trunc(Number.isFinite(rawBuffer) ? rawBuffer : 11),
    ),
  );
  const counterValue = counterMode === 'buffer' ? buffer : counter;
  const counterPath = counterMode === 'buffer' ? 'viewfinder.buffer' : 'viewfinder.counter';
  const counterMax = counterMode === 'buffer' ? VIEWFINDER_BUFFER_MAX : VIEWFINDER_COUNTER_MAX;
  const counterLabel = counterMode === 'buffer' ? '缓存区张数' : '剩余张数';
  const counterDisplay = formatViewfinderCounterDisplay(config);
  return `
    <div class="fixed-custom-block">
      <div class="field-row palette-heading">
        <label>画幅</label>
        <span class="value">${aspect === 'auto' ? '自动选择' : esc(aspect)}</span>
      </div>
      ${seg(
        'three',
        [
          segButton('自动选择', 'viewfinder-aspect', 'auto', aspect === 'auto'),
          segButton('3:2', 'viewfinder-aspect', '3:2', aspect === '3:2'),
          segButton('4:3', 'viewfinder-aspect', '4:3', aspect === '4:3'),
        ].join(''),
      )}
      <div class="field-row palette-heading">
        <label>ISO 标识</label>
        <span class="value">${isoLabel === 'auto' ? 'ISO AUTO' : 'ISO'}</span>
      </div>
      ${seg(
        'two',
        [
          segButton('ISO', 'viewfinder-iso-label', 'iso', isoLabel === 'iso'),
          segButton('ISO AUTO', 'viewfinder-iso-label', 'auto', isoLabel === 'auto'),
        ].join(''),
      )}
      <div class="field-row palette-heading">
        <label>模式</label>
        <span class="value">${esc(mode)}</span>
      </div>
      ${seg(
        'four',
        VIEWFINDER_MODES
          .map((value) => segButton(value, 'viewfinder-mode', value, mode === value))
          .join(''),
      )}
      <div class="field-row palette-heading">
        <label>测光</label>
        <span class="value">${esc(metering.name)}</span>
      </div>
      <div class="viewfinder-metering-picker" role="group" aria-label="测光模式">
        ${VIEWFINDER_METERING_MODES.map((entry) => {
          const active = entry.id === metering.id;
          return `<button type="button" class="viewfinder-metering-btn${active ? ' is-active' : ''}" data-action="viewfinder-metering" data-value="${esc(entry.id)}" aria-pressed="${active}" title="${esc(entry.name)}">
            <span class="viewfinder-metering-icon" aria-hidden="true">${viewfinderMeteringIcon(entry.id)}</span>
            <span class="viewfinder-metering-label">${esc(entry.shortName)}</span>
          </button>`;
        }).join('')}
      </div>
      <p class="help viewfinder-metering-help">${esc(metering.description)}</p>
      <div class="field-row palette-heading">
        <label>计数类型</label>
        <span class="value">${esc(counterLabel)}</span>
      </div>
      ${seg(
        'two',
        [
          segButton('剩余张数', 'viewfinder-counter-mode', 'remaining', counterMode === 'remaining'),
          segButton('缓存区张数', 'viewfinder-counter-mode', 'buffer', counterMode === 'buffer'),
        ].join(''),
      )}
      <div class="field-row palette-heading">
        <label>${esc(counterLabel)}</label>
        <span class="value" data-viewfinder-counter-value>${esc(counterDisplay)}</span>
      </div>
      ${
        counterMode === 'buffer'
          ? '<p class="help">r 固定显示，最多输入两位数字（0–99）。</p>'
          : ''
      }
      <input id="viewfinderCounterInput" class="text-input viewfinder-counter-input" type="number" inputmode="numeric" min="0" max="${counterMax}" step="1" data-config="${counterPath}" data-format="int" value="${counterValue}" aria-label="${esc(counterLabel)}" autocomplete="off">
    </div>`;
}

function fixedStyleCustomControlsHtml(config, accentColors) {
  if (config.fixed?.styleId === 'film') {
    const activeId = fixedFilmColorId(config);
    const active = FIXED_FILM_COLORS.find((color) => color.id === activeId);
    const buttons = FIXED_FILM_COLORS.map((color) => {
      const isActive = color.id === activeId;
      return `<button type="button" class="fixed-film-color${isActive ? ' is-active' : ''}" data-action="fixed-film-color" data-value="${esc(color.id)}" aria-pressed="${isActive}" title="${esc(color.name)}" style="--film-base:${esc(color.paper)};--film-ink:${esc(color.ink)}">
        <span class="fixed-film-color-chip" aria-hidden="true">Aa</span>
        <span>${esc(color.name)}</span>
      </button>`;
    }).join('');
    return `
      <div class="fixed-custom-block">
        <div class="field-row palette-heading">
          <label>胶片颜色</label>
          <span class="value">${esc(active?.name || '')}</span>
        </div>
        <div class="fixed-film-colors">${buttons}</div>
      </div>`;
  }
  if (config.fixed?.styleId === 'viewfinder') {
    return fixedViewfinderControlsHtml(config);
  }
  if (config.fixed?.styleId !== 'duotone') return '';

  const left = normalizeHex(config.frame?.infoColor, '#B85C3B');
  const right = normalizeHex(config.paperColor, '#F4EFE4');
  const accentVariants = splitAccentVariants(accentColors);
  const swatches = (colors, side, current) =>
    colors
      .map(
        (color) =>
          `<button type="button" class="fixed-solid-swatch${color.toUpperCase() === current ? ' is-active' : ''}" data-action="fixed-split-color" data-side="${side}" data-color="${esc(color)}" aria-label="${side === 'left' ? '左侧' : '右侧'}色块 ${esc(color)}" aria-pressed="${color.toUpperCase() === current}" style="--swatch-color:${esc(color)}"></button>`,
      )
      .join('');
  const accentSwatches = (colors, side) =>
    colors
      .map(
        (color, index) =>
          `<button type="button" class="fixed-solid-swatch fixed-accent-swatch${color.toUpperCase() === (side === 'left' ? left : right) ? ' is-active' : ''}" data-action="fixed-split-color" data-side="${side}" data-color="${esc(color)}" aria-label="图片${side === 'left' ? '原色' : '偏白'} ${index + 1} ${esc(color)}" aria-pressed="${color.toUpperCase() === (side === 'left' ? left : right)}" title="图片${side === 'left' ? '原色' : '偏白'} ${index + 1} · ${esc(color)}" style="--swatch-color:${esc(color)}"></button>`,
      )
      .join('');
  return `
    <div class="fixed-custom-block">
      <div class="fixed-split-row">
        <div class="field-row palette-heading">
          <label>左侧色块</label>
          <span class="value">${esc(left)}</span>
        </div>
        <div class="fixed-accent-line">
          <span class="fixed-accent-tag">图片原色</span>
          <div class="fixed-accent-swatches">${accentSwatches(accentVariants.original, 'left')}</div>
        </div>
        <div class="fixed-solid-swatches">
          ${swatches(FIXED_SPLIT_LEFT_COLORS, 'left', left)}
          <span class="fixed-custom-color">
            ${colorSwatchButton({ id: 'fixedSplitLeftColor', target: 'fixed-split-left', color: left, label: '自定义左侧色块颜色' })}
            <em>自定义</em>
          </span>
        </div>
      </div>
      <div class="fixed-split-row">
        <div class="field-row palette-heading">
          <label>右侧色块</label>
          <span class="value">${esc(right)}</span>
        </div>
        <div class="fixed-accent-line">
          <span class="fixed-accent-tag">图片偏白</span>
          <div class="fixed-accent-swatches">${accentSwatches(accentVariants.whitened, 'right')}</div>
        </div>
        <div class="fixed-solid-swatches">
          ${swatches(FIXED_SPLIT_RIGHT_COLORS, 'right', right)}
          <span class="fixed-custom-color">
            ${colorSwatchButton({ id: 'fixedSplitRightColor', target: 'fixed-split-right', color: right, label: '自定义右侧色块颜色' })}
            <em>自定义</em>
          </span>
        </div>
      </div>
    </div>`;
}

function fixedStyleMenuHtml(config) {
  return `
    <div class="fixed-style-menu-head">
      <button type="button" class="layout-edit-back" data-action="close-fixed-style-menu" title="返回版式" aria-label="返回版式">${icon('chevronLeft', 16)}</button>
      <div class="fixed-style-menu-title">
        <div class="eyebrow">FIXED LAYOUT</div>
        <h3>固定式版式</h3>
      </div>
    </div>
    ${fixedStylePickerHtml(config)}`;
}

function seg(className, buttons) {
  const content = Array.isArray(buttons) ? buttons.join('') : String(buttons || '');
  return `<div class="seg ${className}" role="group">${content}</div>`;
}

function segButton(label, action, value, active, extra = '') {
  return `<button type="button" class="seg-btn${active ? ' is-active' : ''}" data-action="${action}" data-value="${value}" aria-pressed="${active}" ${extra}>${label}</button>`;
}

function rangeInput(path, value, min, max, step, format, label, disabled = false) {
  return `<input type="range" data-config="${path}" data-format="${format}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label)}"${disabled ? ' disabled' : ''}>`;
}

function paperBlurControlsHtml(config, { videoFix = '' } = {}) {
  const overlayStrength = Number(config.paperOverlayStrength) || 0;
  return `
    <div class="field-row">
      <label>模糊强度</label>
      <span class="value" data-value-for="paperBlur">${Math.round(config.paperBlur)}</span>
    </div>
    ${rangeInput('paperBlur', config.paperBlur, 0, 100, 5, 'int', '纸张虚化强度')}
    <div class="field-row">
      <label for="paperOverlayStrength">底色叠加强度</label>
      <span class="value" data-value-for="paperOverlayStrength">${Math.round(overlayStrength)}</span>
    </div>
    ${rangeInput('paperOverlayStrength', overlayStrength, 0, 100, 5, 'int', '虚化底色叠加强度')}
    <div class="custom-color-row paper-overlay-color-row${overlayStrength > 0 ? '' : ' is-hidden'}"${overlayStrength > 0 ? '' : ' hidden'}>
      ${colorSwatchButton({ id: 'paperOverlayColorInput', target: 'blur-overlay', color: config.paperOverlayColor, label: '虚化底色叠加颜色' })}
      <div class="custom-color-info">
        <span>叠加颜色</span>
        <code>${esc(normalizeHex(config.paperOverlayColor, '#FFFFFF').toUpperCase())}</code>
      </div>
    </div>
    ${videoFix}`;
}

function zoneSeg(activeZone) {
  return seg(
    'four',
    ['top', 'right', 'bottom', 'left']
      .map((zone) => segButton(ZONE_LABELS[zone], 'frame-zone', zone, activeZone === zone))
      .join(''),
  );
}

function frameLinerCheckbox(side, label, note, enabled) {
  const id = side === 'inner' ? 'frameInnerLiner' : 'frameOuterLiner';
  return `
    <label class="meta-check frame-liner-check">
      <input type="checkbox" id="${id}"${enabled ? ' checked' : ''}>
      <span class="meta-check-box">${icon('check', 11)}</span>
      <span class="meta-check-text"><b>${label}</b><em>${note}</em></span>
    </label>`;
}

function frameLinerControls(config) {
  const controls = ['inner', 'outer']
    .map((side) => {
      const title = side === 'inner' ? '内衬线' : '外衬线';
      const idPrefix = side === 'inner' ? 'frameInnerLiner' : 'frameOuterLiner';
      const enabled = config.frame[`${side}Liner`] === true;
      const color = normalizeHex(config.frame[`${side}LinerColor`], '#000000');
      const note =
        side === 'inner' ? '加在照片与边框之间' : '加在整个边框外围，阴影落向边框';
      const widthKey = side === 'inner' ? 'innerLinerWidth' : 'outerLinerWidth';
      const widthPath = `frame.${widthKey}`;
      const rawWidth = Number(config.frame[widthKey]);
      const width = clamp(Number.isFinite(rawWidth) ? rawWidth : 1.2, 0.4, 4);
      const shadowKey = side === 'inner' ? 'innerLinerShadow' : 'outerLinerShadow';
      const strengthKey = side === 'inner' ? 'innerLinerShadowStrength' : 'outerLinerShadowStrength';
      const shadow = config.frame[shadowKey] === true;
      const rawStrength = Number(config.frame[strengthKey]);
      const strength = clamp(Number.isFinite(rawStrength) ? rawStrength : 55, 0, 100);
      const path = `frame.${strengthKey}`;
      const shadowNote =
        side === 'inner'
          ? '与外衬线同向，向内落向照片表面'
          : '只作用于衬线面向边框的一面';
      const shadowControls = `
        <label class="meta-check frame-liner-check frame-liner-shadow-check">
          <input type="checkbox" id="${idPrefix}Shadow"${shadow ? ' checked' : ''}>
          <span class="meta-check-box">${icon('check', 11)}</span>
          <span class="meta-check-text"><b>阴影</b><em>${shadowNote}</em></span>
        </label>
        ${
          shadow
            ? `<div class="field-row">
                <label>阴影强度</label>
                <span class="value" data-value-for="${path}">${formatSettingValue('int', strength)}</span>
              </div>
              ${rangeInput(path, strength, 0, 100, 5, 'int', `${title}阴影强度`)}`
            : ''
        }`;
      return `
        ${frameLinerCheckbox(side, title, note, enabled)}
        ${
          enabled
            ? `<div class="custom-color-row frame-liner-color-row">
                ${colorSwatchButton({ id: `${idPrefix}Color`, target: side === 'inner' ? 'frame-inner' : 'frame-outer', color, label: `${title}颜色` })}
                <div class="custom-color-info">
                  <span>${title}颜色</span>
                  <code>${esc(color)}</code>
                </div>
              </div>
              <div class="field-row">
                <label>${title}宽度</label>
                <span class="value" data-value-for="${widthPath}">${formatSettingValue('percent1', width)}</span>
              </div>
              ${rangeInput(widthPath, width, 0.4, 4, 0.1, 'percent1', `${title}宽度`)}
              ${shadowControls}`
            : ''
        }`;
    })
    .join('');
  return `
    <div class="frame-liner-group">
      <div class="field-row frame-liner-heading">
        <label>衬线</label>
        <span class="value">${config.frame.innerLiner || config.frame.outerLiner ? '已启用' : '关闭'}</span>
      </div>
      ${controls}
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Multi-layout list and mode switch                                   */
/* ------------------------------------------------------------------ */

function layoutModeSwitchHtml(config) {
  const mode = config.layoutMode === 'multi' ? 'multi' : 'single';
  return `
    <div class="layout-mode-switch">
      ${seg(
        'two layout-mode-seg',
        [
          segButton('单版式', 'layout-mode', 'single', mode === 'single'),
          segButton('多版式', 'layout-mode', 'multi', mode === 'multi'),
        ].join(''),
      )}
    </div>`;
}

function multiLayoutListHtml(config) {
  const layers = Array.isArray(config.multiLayouts) ? config.multiLayouts : [];
  const displayLayers = layers.slice().reverse();
  const rows = displayLayers
    .map((layer, index) => {
      const style = layer.fixed?.enabled
        ? 'fixed'
        : ['frame', 'overlay', 'board'].includes(layer.style)
          ? layer.style
          : 'frame';
      return `
        <div class="multi-layout-card" data-layout-card="${esc(layer.id)}">
          <button type="button" class="layout-drag-handle" data-layout-drag-handle="${esc(layer.id)}" title="拖动调整版式顺序" aria-label="拖动调整版式顺序">${icon('dragHandle', 15)}</button>
          <span class="layout-layer-thumb" aria-hidden="true">${STYLE_THUMBS[style] || STYLE_THUMBS.frame}</span>
          <span class="layout-layer-info">
            <b><i class="layout-layer-index">${String(index + 1).padStart(2, '0')}</i>${esc(layoutStyleName(layer))}</b>
            <em>${esc(layoutStyleDescription(layer))}</em>
          </span>
          <button type="button" class="layout-enter-btn" data-action="layout-enter" data-value="${esc(layer.id)}">进入</button>
          <button type="button" class="row-remove layout-delete-btn" data-action="layout-delete" data-value="${esc(layer.id)}" title="删除这个版式" aria-label="删除版式 ${esc(layoutStyleName(layer))}">${icon('trash', 14)}</button>
        </div>`;
    })
    .join('');
  return `
    <div class="multi-layout-panel">
      <div class="multi-layout-head">
        <span class="multi-layout-title">版式叠层</span>
        <span class="multi-layout-count">${layers.length ? `${layers.length} 层` : '空'}</span>
      </div>
      ${
        layers.length
          ? `<div class="multi-layout-order"><span>↑ 内层</span><span>外层 ↓</span></div>
             <div class="multi-layout-list" data-layout-list>${rows}</div>
             <p class="help">列表越靠上越在内层，越靠下越在外层。拖动左侧手柄调整顺序。</p>`
          : `<div class="multi-layout-empty">
               <span class="multi-layout-empty-icon">${icon('layers', 28)}</span>
               <b>还没有版式</b>
               <p>当前预览为原始照片。点击“添加版式”选择边框式、附加式或背景板。</p>
             </div>`
      }
      <button type="button" class="mini-add multi-layout-add" data-action="open-add-layout"${layers.length >= LAYOUT_LIMIT ? ' disabled title="最多添加 12 个版式"' : ''}>${icon('plus', 13)}<span>添加版式</span></button>
    </div>`;
}


function layoutChoiceCard(kind, description) {
  const title = kind === 'frame' ? '边框式' : kind === 'overlay' ? '附加式' : '背景板';
  return `
    <button type="button" class="style-card" data-action="layout-add-style" data-value="${kind}">
      <span class="style-visual">${STYLE_THUMBS[kind]}</span>
      <span class="style-name">${title}</span>
      <span class="style-desc">${esc(description)}</span>
    </button>`;
}

export function buildDeleteLayoutModalHtml({ layer, index, count }) {
  const name = layoutStyleName(layer);
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="deleteLayoutTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">DELETE LAYOUT</div>
            <h2 id="deleteLayoutTitle">删除版式？</h2>
            <p>“${esc(name)}”会从列表中移除。${count > 1 ? '它占用的字段会释放给其他版式使用，画布会重新合成。' : '删除后将回到“只有原照片”的多版式空状态。'}</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">删除后可以用撤销按钮恢复。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-accent" data-action="confirm-layout-delete" data-value="${esc(layer.id)}">删除版式</button>
          </div>
        </div>
      </div>
    </div>`;
}

export function buildAddLayoutModalHtml() {
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="addLayoutModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">ADD LAYOUT</div>
            <h2 id="addLayoutModalTitle">添加版式</h2>
            <p>选择一种版式加入叠层。新添加的版式会放在最外层，可拖动改变顺序。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body add-layout-body">
          <div class="style-options add-layout-options">
            ${layoutChoiceCard('frame', '全边框 / 单边框')}
            ${layoutChoiceCard('overlay', '直接叠加 · 不占画面')}
            ${layoutChoiceCard('board', '画面居中 · 背景板')}
          </div>
        </div>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* 01 · Layout                                                         */
/* ------------------------------------------------------------------ */

function layoutNestedShadowControls(config) {
  if (config.layoutMode !== 'multi' || !config.activeLayoutId) return '';
  if (config.style !== 'frame' && config.style !== 'board') return '';
  const layers = Array.isArray(config.multiLayouts) ? config.multiLayouts : [];
  const activeIndex = layers.findIndex((layer) => layer.id === config.activeLayoutId);
  if (activeIndex < 0 || activeIndex >= layers.length - 1) return '';
  const enabled = config.nestedShadow === true;
  const rawStrength = Number(config.nestedShadowStrength);
  const strength = clamp(Number.isFinite(rawStrength) ? rawStrength : 55, 0, 100);
  return `
    <div class="layout-nested-shadow-group">
      <label class="meta-check frame-liner-check layout-nested-shadow-check">
        <input type="checkbox" id="layoutNestedShadow"${enabled ? ' checked' : ''}>
        <span class="meta-check-box">${icon('check', 11)}</span>
        <span class="meta-check-text"><b>内部阴影</b><em>仅投向本层内部的版式，不影响最内层照片</em></span>
      </label>
      ${
        enabled
          ? `<div class="field-row">
              <label>阴影强度</label>
              <span class="value" data-value-for="nestedShadowStrength">${formatSettingValue('int', strength)}</span>
            </div>
            ${rangeInput('nestedShadowStrength', strength, 0, 100, 5, 'int', '版式嵌套内部阴影强度')}`
          : ''
      }
    </div>`;
}

function layoutSection(config, accentColors) {
  if (config.fixed?.enabled) {
    return `${fixedSelectedStyleHtml(config)}${fixedStyleCustomControlsHtml(config, accentColors)}`;
  }
  const nestedShadowControls = layoutNestedShadowControls(config);
  if (config.style === 'board') {
    const ratioOptions = BOARD_RATIO_OPTIONS;
    const currentRatio = ratioOptions.some(([value]) => value === config.board.ratio)
      ? config.board.ratio
      : 'original';
    const equalAllowed = boardEqualAllowed(currentRatio);
    const requestedSideMode =
      config.board.sideMode === 'equal'
        ? 'equal'
        : config.board.sideMode === 'opposite'
          ? 'opposite'
          : 'info';
    const sideMode =
      requestedSideMode === 'equal' && !equalAllowed ? 'opposite' : requestedSideMode;
    const sideRotation = config.board.sideRotation === 'upright' ? 'upright' : 'rotate';
    const currentZone = normalizeBoardZone(config.board.zone, currentRatio);
    const hasLeftRightBand =
      sideMode === 'equal' || currentZone === 'left' || currentZone === 'right';
    const keepOriginalSize = config.board.keepOriginalSize === true;
    const cardControls = `
      <div class="field-row">
        <label>图片圆角</label>
        <span class="value" data-value-for="board.radius">${formatSettingValue('percent1', config.board.radius)}</span>
      </div>
      ${rangeInput('board.radius', config.board.radius, 0, 12, 0.5, 'percent1', '背景板图片圆角')}
      <div class="field-row">
        <label>图片阴影</label>
        <span class="value" data-value-for="board.shadow">${formatSettingValue('int', config.board.shadow)}</span>
      </div>
      ${rangeInput('board.shadow', config.board.shadow, 0, 100, 5, 'int', '背景板图片阴影')}
      <p class="help">圆角和阴影调到 0 即关闭。</p>`;

    return `
      ${nestedShadowControls}
      <div class="field-row">
        <label for="boardKeepOriginalSwitch">保持主图原尺寸</label>
        <button
          id="boardKeepOriginalSwitch"
          type="button"
          class="setting-switch${keepOriginalSize ? ' is-on' : ''}"
          data-action="board-keep-size"
          role="switch"
          aria-checked="${keepOriginalSize}"
          aria-label="保持主图原尺寸"
        ><span class="setting-switch-knob"></span></button>
      </div>
      <p class="help">关闭时主图缩小居中。开启后主图保持原始像素，画布和背景板向外扩展来适配当前比例；选择竖版或四边/对边布局时，导出尺寸可能明显变大。视频导出超出设备编码器上限时，会自动降低输出分辨率并提示。</p>
      <div class="field-row custom-select-row">
        <label for="boardRatioTrigger">导出比例</label>
        <button type="button" id="boardRatioTrigger" class="custom-select-trigger" data-action="board-ratio-menu" aria-haspopup="listbox" aria-expanded="false">
          <span>${esc(ratioOptions.find(([value]) => value === currentRatio)?.[1] || '原始比例')}</span>
          <span class="custom-select-caret">${icon('chevronDown', 14)}</span>
        </button>
      </div>
      <div class="field-row">
        <label>布局方式</label>
        <span class="value">${
          sideMode === 'equal' ? '等宽' : sideMode === 'opposite' ? '对边等宽' : '信息侧加宽'
        }</span>
      </div>
      ${seg(
        'three',
        [
          segButton(
            '等宽',
            'board-side-mode',
            'equal',
            sideMode === 'equal',
            equalAllowed ? '' : 'disabled title="仅原始比例可用"',
          ),
          segButton('对边等宽', 'board-side-mode', 'opposite', sideMode === 'opposite'),
          segButton('信息侧加宽', 'board-side-mode', 'info', sideMode === 'info'),
        ].join(''),
      )}
      <p class="help">等宽：照片四边实际留白相等，仅原始比例可用，输出画布会随留白扩展。对边等宽：所选信息侧与其对边等宽。信息侧加宽：所选信息侧更宽。任意导出比例都可以选择上下左右信息区，导出画布会保持所选比例。</p>
      <div class="field-row">
        <label>信息区位置</label>
        <span class="value">${
          { top: '上方', right: '右侧', bottom: '下方', left: '左侧' }[currentZone] || '下方'
        }</span>
      </div>
      ${seg(
        'four',
        [
          segButton('上方', 'board-zone', 'top', currentZone === 'top'),
          segButton('右侧', 'board-zone', 'right', currentZone === 'right'),
          segButton('下方', 'board-zone', 'bottom', currentZone === 'bottom'),
          segButton('左侧', 'board-zone', 'left', currentZone === 'left'),
        ].join(''),
      )}
      ${
        hasLeftRightBand
          ? `<div class="field-row">
              <label>左右位置元素</label>
              <span class="value">${sideRotation === 'upright' ? '回正' : '旋转'}</span>
            </div>
            ${seg(
              'two',
              [
                segButton('旋转', 'board-side-rotation', 'rotate', sideRotation === 'rotate'),
                segButton('回正', 'board-side-rotation', 'upright', sideRotation === 'upright'),
              ].join(''),
            )}
            <p class="help">旋转沿用背景板方向；回正后与上下位置一致。</p>`
          : ''
      }
      <div class="field-row">
        <label>画布留白</label>
        <span class="value" data-value-for="board.padding">${formatSettingValue('percent1', config.board.padding)}</span>
      </div>
      ${rangeInput('board.padding', config.board.padding, 2, 14, 0.5, 'percent1', '背景板画布留白')}
      ${cardControls}
`;
  }

  if (config.style === 'overlay') {
    return `
      ${nestedShadowControls}
      <div class="field-row">
        <label for="overlayInset">安全边距</label>
        <span class="value" data-value-for="overlay.inset">${formatSettingValue('percent1', config.overlay.inset)}</span>
      </div>
      ${rangeInput('overlay.inset', config.overlay.inset, 2.5, 9, 0.5, 'percent1', '叠加水印的安全边距')}
      <p class="help">安全边距决定元素组的活动范围。</p>`;
  }

  const isSingle = config.frame.kind === 'single';
  const isWeighted = config.frame.fullMode === 'weighted';
  const isOpposite = config.frame.fullMode === 'opposite';
  const kindSeg = seg(
    'two',
    [
      segButton('全边框', 'frame-kind', 'full', !isSingle),
      segButton('单边框', 'frame-kind', 'single', isSingle),
    ].join(''),
  );

  if (isSingle) {
    return `
      ${nestedShadowControls}
      <div class="field-row">
        <label>边框类型</label>
        <span class="value">单边框</span>
      </div>
      ${kindSeg}
      <div class="field-row">
        <label>单边框位置</label>
        <span class="value">${ZONE_LABELS[config.frame.side] || '下边'}</span>
      </div>
      ${seg(
        'four',
        ['top', 'right', 'bottom', 'left']
          .map((side) => segButton(ZONE_LABELS[side], 'frame-side', side, config.frame.side === side))
          .join(''),
      )}
      <div class="field-row">
        <label for="singleWidth">边框宽度</label>
        <span class="value" data-value-for="frame.singleWidth">${formatSettingValue('percent1', config.frame.singleWidth)}</span>
      </div>
      ${rangeInput('frame.singleWidth', config.frame.singleWidth, 6, 14, 0.5, 'percent1', '单边框宽度')}
      ${frameLinerControls(config)}
      <p class="help">竖边上的水印会自动旋转。</p>`;
  }

  const modeSeg = seg(
    'three',
    [
      segButton('等宽', 'frame-full-mode', 'equal', !isWeighted && !isOpposite),
      segButton('对边等宽', 'frame-full-mode', 'opposite', isOpposite),
      segButton('信息侧加宽', 'frame-full-mode', 'weighted', isWeighted),
    ].join(''),
  );
  const sideRotation = config.frame.sideRotation === 'upright' ? 'upright' : 'rotate';
  const frameGroups = Array.isArray(config.elementGroups) ? config.elementGroups : [];
  const frameZone = ['top', 'right', 'bottom', 'left'].includes(config.frame.zone)
    ? config.frame.zone
    : 'bottom';
  const frameOpposite =
    frameZone === 'top'
      ? 'bottom'
      : frameZone === 'bottom'
        ? 'top'
        : frameZone === 'left'
          ? 'right'
          : 'left';
  const framePair = isOpposite ? [frameZone, frameOpposite] : [];
  const hasLeftRightBand =
    config.frame.zone === 'left' ||
    config.frame.zone === 'right' ||
    (((isOpposite
      ? framePair.some((side) => side === 'left' || side === 'right')
      : !isWeighted)) &&
      frameGroups.some(
        (group) =>
          group &&
          group.id !== 'main' &&
          group.detached !== true &&
          (group.frameSide === 'left' || group.frameSide === 'right') &&
          (!isOpposite || framePair.includes(group.frameSide)),
      ));
  const sideRotationControls = hasLeftRightBand
    ? `<div class="field-row">
          <label>左右位置元素</label>
          <span class="value">${sideRotation === 'upright' ? '回正' : '旋转'}</span>
        </div>
        ${seg(
          'two',
          [
            segButton('旋转', 'frame-side-rotation', 'rotate', sideRotation === 'rotate'),
            segButton('回正', 'frame-side-rotation', 'upright', sideRotation === 'upright'),
          ].join(''),
        )}
        <p class="help">旋转沿用边框方向；回正后与上下位置一致。</p>`
      : '';

  if (isWeighted || isOpposite) {
    const rawInfoPercent = Number(config.frame.fullInfoWidth) || 10;
    const infoPercent = clamp(rawInfoPercent, FRAME_FULL_INFO_MIN, FRAME_FULL_INFO_MAX);
    const portrait = config.frame.zone === 'left' || config.frame.zone === 'right';
    const ratioButtons = FRAME_FIT_RATIOS.map((entry) => {
      const spec = frameFitSpec(entry.id, config.frame.zone);
      return `<button type="button" class="seg-btn" data-action="frame-fit" data-value="${entry.id}" title="按 ${spec.label} 计算信息边框宽度">${spec.label}</button>`;
    }).join('');
    return `
      ${nestedShadowControls}
      <div class="field-row">
        <label>边框类型</label>
        <span class="value">${isOpposite ? '全边框 · 对边等宽' : '全边框 · 信息侧加宽'}</span>
      </div>
      ${kindSeg}
      <div class="field-row">
        <label>边框宽度模式</label>
        <span class="value">${isOpposite ? '对边等宽' : '信息侧加宽'}</span>
      </div>
      ${modeSeg}
      <div class="field-row">
        <label>水印所在边</label>
        <span class="value">${ZONE_LABELS[config.frame.zone] || '下边'}</span>
      </div>
      ${zoneSeg(config.frame.zone)}
      ${sideRotationControls}
      <div class="field-row">
        <label for="fullInfoWidth">${isOpposite ? '对边宽度' : '信息边框宽度'}</label>
        <span class="value" data-value-for="frame.fullInfoWidth">${formatSettingValue('percent1', infoPercent)}</span>
      </div>
      ${rangeInput('frame.fullInfoWidth', infoPercent, FRAME_FULL_INFO_MIN, FRAME_FULL_INFO_MAX, 0.5, 'percent1', isOpposite ? '对边宽度' : '信息边框宽度')}
      <div class="field-row">
        <label for="fullThinWidth">其余边框宽度</label>
        <span class="value" data-value-for="frame.fullThinWidth">${formatSettingValue('percent1', config.frame.fullThinWidth)}</span>
      </div>
      ${rangeInput('frame.fullThinWidth', config.frame.fullThinWidth, FRAME_FULL_THIN_MIN, FRAME_FULL_THIN_MAX, 0.5, 'percent1', '其余边框宽度')}
      <p class="help">${
        isOpposite
          ? '所选边与对边等宽；两边都有元素时，会按较宽的一边自动计算宽度。其余两边使用下方宽度。'
          : '有水印的一边更宽，切换位置时随之移动。两侧宽度手动设置，水印会在边框范围内自动缩放。'
      }</p>
      ${
        isWeighted
          ? `<div class="frame-fit-group">
        <div class="field-row">
          <label>按比例计算边框</label>
          <span class="value">${portrait ? '竖版 · 比例已翻转' : '横版'}</span>
        </div>
        ${seg('five ratio-fit-seg', ratioButtons)}
        <p class="help">点击比例会保持当前“其余边框宽度”，反算“信息边框宽度”。${portrait ? '当前为竖版，上述比例数字已翻转。' : '当前为横版。'}</p>
      </div>`
          : ''
      }
      ${frameLinerControls(config)}`;
  }

  return `
    ${nestedShadowControls}
    <div class="field-row">
      <label>边框类型</label>
      <span class="value">全边框 · 等宽</span>
    </div>
    ${kindSeg}
    <div class="field-row">
      <label>边框宽度模式</label>
      <span class="value">四边等宽</span>
    </div>
    ${modeSeg}
    <div class="field-row">
      <label>水印所在边</label>
      <span class="value">${ZONE_LABELS[config.frame.zone] || '下边'}</span>
    </div>
    ${zoneSeg(config.frame.zone)}
    ${sideRotationControls}
    <div class="field-row">
      <label for="fullWidth">边框宽度</label>
      <span class="value" data-value-for="frame.fullWidth">${formatSettingValue('percent1', config.frame.fullWidth)}</span>
    </div>
    ${rangeInput('frame.fullWidth', config.frame.fullWidth, 4, 11.5, 0.5, 'percent1', '边框宽度')}
    <p class="help">水印可放在任意一边；竖边会自动旋转。边框宽度会按元素组在边框方向的原始尺寸自动适配，等比缩小不改变边框宽度。</p>
    ${frameLinerControls(config)}`;
}

/* ------------------------------------------------------------------ */
/* 02 · Logo                                                           */
/* ------------------------------------------------------------------ */

function logoThumb(ref, options = {}) {
  if (ref?.url) {
    const upload = Boolean(options.upload);
    const style = upload ? '' : ` style="background:${esc(options.background || '#F3EEE4')}"`;
    return `<span class="logo-well${upload ? ' is-upload' : ''}"${style}><img src="${esc(ref.url)}" alt="${esc(ref.label || '品牌标识')}" draggable="false"></span>`;
  }
  return `<span class="logo-well is-empty">${icon('image', 20)}</span>`;
}

function logoLink(label, action) {
  return `<button type="button" class="link-btn" data-action="${action}">${esc(label)}${icon('chevronRight', 10)}</button>`;
}

/** Background behind the logo group, matching the renderer's border logic. */
function logoPreviewBackground(config) {
  const frame = config.frame || {};
  if (config.style === 'frame' && frame.kind === 'full') {
    const mode = frame.borderColorMode;
    if (mode === 'info' || mode === 'all') {
      const zone = ['top', 'right', 'bottom', 'left'].includes(frame.zone)
        ? frame.zone
        : 'bottom';
      const groups = Array.isArray(config.elementGroups) ? config.elementGroups : [];
      const group =
        groups.find(
          (entry) =>
            entry.hidden !== true &&
            Array.isArray(entry.tokens) &&
            entry.tokens.some((token) => token?.type === 'element' && token.id === 'logo'),
        ) || null;
      let side = zone;
      if (group && group.id !== 'main') {
        if (frame.fullMode === 'opposite') {
          const opposite =
            zone === 'top'
              ? 'bottom'
              : zone === 'bottom'
                ? 'top'
                : zone === 'left'
                  ? 'right'
                  : 'left';
          side = group.frameSide === opposite ? opposite : zone;
        } else if (['top', 'right', 'bottom', 'left'].includes(group.frameSide)) {
          side = group.frameSide;
        }
      }
      const raw =
        mode === 'info'
          ? side === zone
            ? frame.infoColor
            : null
          : frame.sideColors?.[side];
      if (raw === 'blur') {
        return Number(config.paperOverlayStrength) > 0
          ? normalizeHex(config.paperOverlayColor, '#FFFFFF')
          : '#2F3531';
      }
      if (/^#[0-9a-f]{6}$/i.test(String(raw || ''))) return String(raw).toUpperCase();
    }
  }
  if (
    config.style === 'frame' &&
    config.paperPreset === 'blur' &&
    Number(config.paperOverlayStrength) > 0
  ) {
    return normalizeHex(config.paperOverlayColor, config.paperColor || '#FFFFFF');
  }
  return config.paperColor;
}

function logoSection(config, meta, item, ready, userLogo, userFonts, effectiveInk, usedLogoElsewhere = false) {
  const mode = config.logo.mode;
  const fixed = config.fixed?.enabled === true;
  const overlay = config.style === 'overlay';
  const isBoard = config.style === 'board';
  const onImage = overlay || isBoard;
  const inkColor = overlay
    ? effectiveInk || resolveOverlayInk(config.overlay?.tone, null)
    : config.inkColor;
  const logoBackground = logoPreviewBackground(config);
  const lightVariant = onImage ? !isLightColor(inkColor) : isLightColor(logoBackground);
  const rawRef = resolveLogo(config.logo, meta, lightVariant, userLogo);
  let logoRef = null;
  if (rawRef) {
    logoRef = {
      ...rawRef,
      url: rawRef.source === 'upload' && userLogo?.previewUrl ? userLogo.previewUrl : rawRef.url,
    };
  }
  const wellBackground = onImage
    ? isLightColor(inkColor)
      ? '#2C3833'
      : '#E8E2D7'
    : logoBackground;
  const variant = ['auto', 'color', 'mono', 'custom'].includes(config.logo?.variant)
    ? config.logo.variant
    : 'auto';
  const builtinBrand =
    mode === 'library'
      ? brandById(config.logo.brand)
      : mode === 'auto' && meta?.brandId
        ? brandById(meta.brandId)
        : null;
  const hasColor = Boolean(builtinBrand?.files?.color);
  const hasMono = Boolean(
    builtinBrand?.files?.light ||
      builtinBrand?.files?.dark ||
      builtinBrand?.files?.monoLight,
  );
  const effectiveVariant =
    (variant === 'color' && !hasColor) ||
    ((variant === 'mono' || variant === 'custom') && !hasMono)
      ? 'auto'
      : variant;
  const variantNote =
    effectiveVariant === 'color'
      ? '手动使用彩色版本。'
      : effectiveVariant === 'mono'
        ? onImage
          ? '手动使用单色版本，随水印深浅切换黑白。'
          : '手动使用单色版本，随纸面明暗切换黑白。'
        : effectiveVariant === 'custom'
          ? '以单色素材为基底套用自定义颜色。'
          : onImage
            ? '随水印深浅自动反色。'
            : '随纸面明暗自动反色。';

  const modeButtons = [
    ['auto', '自动'],
    ['library', '内置'],
    ['upload', '上传'],
    ['text', '文字'],
    ['none', '无'],
  ]
    .filter(([value]) => !fixed || value === 'text' || value === 'none')
    .map(([value, label]) =>
    segButton(
      label,
      'logo-mode',
      value,
      mode === value,
      usedLogoElsewhere && value !== 'none'
        ? 'disabled title="品牌标识已在其他版式中显示"'
        : '',
    ),
  );

  let body = '';

  if (mode === 'auto') {
    const brand = meta?.brandId ? brandById(meta.brandId) : null;
    const vendor = meta?.brandName || meta?.vendorName || '';
    let kicker = 'AUTO · EXIF';
    let name = '等待文件信息';
    let note = '读取到照片 EXIF 后会自动匹配品牌标识。';
    let action = '';
    if (logoRef) {
      kicker = 'EXIF 自动识别';
      name = brand?.name || vendor || logoRef.label;
      note = `已匹配内置标识，${variantNote}`;
      action = logoLink('更换标识', 'logo-pick');
    } else if (vendor && ready) {
      kicker = 'EXIF 自动识别';
      name = vendor;
      note = '已识别厂商，但内置标识库暂未收录。';
      action = logoLink('从内置标识中选择', 'logo-pick');
    } else if (ready) {
      kicker = 'EXIF 自动识别';
      name = '未识别到相机品牌';
      note = '这个文件没有可用的厂商信息，可手动选择标识。';
      action = logoLink('手动选择标识', 'logo-pick');
    } else if (item?.status === 'error') {
      name = '文件读取失败';
      note = '无法从这个文件读取厂商信息。';
    }
    body = `
      <div class="logo-current">
        ${logoThumb(logoRef, { background: wellBackground })}
        <div class="logo-info">
          <div class="logo-kicker">${esc(kicker)}</div>
          <div class="logo-name">${esc(name)}</div>
          <div class="logo-note">${esc(note)}</div>
          ${action}
        </div>
      </div>`;
  } else if (mode === 'library') {
    const brand = brandById(config.logo.brand);
    const note = brand
      ? `已手动选择，${variantNote}`
      : '从内置标识库中挑选一个相机或手机品牌。';
    if (!brand) logoRef = null;
    body = `
      <div class="logo-current">
        ${logoThumb(logoRef, { background: wellBackground })}
        <div class="logo-info">
          <div class="logo-kicker">BUILT-IN LIBRARY</div>
          <div class="logo-name">${esc(brand?.name || '尚未选择标识')}</div>
          <div class="logo-note">${esc(note)}</div>
          ${logoLink(brand ? '更换标识' : '选择标识', 'logo-pick')}
        </div>
      </div>`;
  } else if (mode === 'upload') {
    if (logoRef) {
      body = `
        <div class="logo-current">
          ${logoThumb(logoRef, { upload: true })}
          <div class="logo-info">
            <div class="logo-kicker">CUSTOM UPLOAD</div>
            <div class="logo-name">${esc(userLogo?.name || logoRef.label || '自定义标识')}</div>
            <div class="logo-note">自动等比缩放；位图与矢量图均可。</div>
            ${logoLink('更换标识', 'upload-logo')}
          </div>
        </div>`;
    } else {
      logoRef = null;
      body = `
        <button type="button" class="logo-upload" data-action="upload-logo">
          <span class="upload-icon">${icon('upload', 18)}</span>
          <span>
            <span class="logo-upload-title">上传你的标识</span>
            <span class="logo-upload-sub">SVG / PNG / WebP / JPG · 最大 4 MB</span>
          </span>
        </button>
        <p class="help">透明底的 PNG / SVG 效果最好。</p>`;
    }
  } else if (mode === 'text') {
    const fonts = Array.isArray(userFonts) ? userFonts : [];
    const autoMake = config.logo.autoMake === true;
    const makeText = ready ? makeBrandName(meta?.make) : '';
    const manualText = String(config.logo.text || '').trim();
    const logoText = autoMake ? makeText : manualText;
    const fontId = config.logo.font || 'mashan';
    const logoFontFamily = resolveLogoFontFamily(fontId, fonts);
    const selectedBuiltin =
      TEXT_LOGO_FONTS.find((font) => font.id === fontId) ||
      BUILTIN_FONTS.find((font) => font.id === fontId);
    const selectedUser = fontId.startsWith('user:')
      ? fonts.find((font) => `user:${font.id}` === fontId)
      : null;
    const fontName = selectedBuiltin?.name || selectedUser?.name || '马善政毛笔楷书';
    const logoWeightValue = ['auto', '300', '400', '500', '600', '700'].includes(
      String(config.logo.weight),
    )
      ? String(config.logo.weight)
      : 'auto';
    const logoWeight = logoWeightValue === 'auto' ? 400 : Number(logoWeightValue) || 400;
    const logoColorFollow = config.logo.colorFollow !== false;
    const logoColorValue = normalizeHex(
      config.logo.color || inkColor,
      inkColor || '#26231F',
    ).toUpperCase();
    const logoTextColor = logoColorFollow ? inkColor : logoColorValue;
    const logoWeightButtons = [
      ['auto', '自动', '自动'],
      ['300', '细', '300'],
      ['400', '常规', '400'],
      ['500', '中等', '500'],
      ['600', '半粗', '600'],
      ['700', '粗', '700'],
    ]
      .map(([value, label, title]) =>
        segButton(label, 'logo-weight', value, logoWeightValue === value, `title="${title}"`),
      )
      .join('');
    const previewChars = Array.from(logoText).length;
    const previewSize =
      previewChars > 8 ? 9 : previewChars > 4 ? 12 : previewChars > 3 ? 14 : previewChars > 2 ? 18 : 22;
    const preview = logoText
      ? `<span class="logo-text-well" style="font-family:${esc(logoFontFamily)};color:${esc(logoTextColor)};background:${esc(wellBackground)};font-size:${previewSize}px;font-weight:${logoWeight}">${esc(logoText)}</span>`
      : `<span class="logo-well is-empty">${icon('pen', 20)}</span>`;
    body = `
      <div class="logo-current">
        ${preview}
        <div class="logo-info">
          <div class="logo-kicker">TEXT WORDMARK</div>
          <div class="logo-name">${logoText ? esc(logoText) : '文字标识'}</div>
          <div class="logo-note">${
            fixed
              ? autoMake
                ? '自动读取 Make 并显示对应相机品牌。'
                : '使用文字标识。'
              : autoMake
                ? '自动读取 Make 并显示对应相机品牌；没有映射时直接使用 Make。'
                : '可选择基础字体、书法字体或已上传字体；可单独设置粗细和颜色。'
          }</div>
        </div>
      </div>
      <label class="meta-check logo-auto-make">
        <input type="checkbox" id="logoAutoMakeInput"${autoMake ? ' checked' : ''}>
        <span class="meta-check-box">${icon('check', 11)}</span>
        <span class="meta-check-text"><b>自动识别</b><em>自动使用 Make 对应的品牌名；没有映射时直接使用 Make</em></span>
      </label>
      <div class="field-row">
        <label for="logoTextInput">标识文字</label>
        <span class="value">${Array.from(logoText).length}/40${autoMake ? ' · Make' : ''}</span>
      </div>
      <div class="text-field-wrap logo-text-field">
        <input id="logoTextInput" class="text-input" type="text" maxlength="40" value="${esc(logoText)}" placeholder="${autoMake ? '当前照片没有 Make 字段' : '输入文字标识，例如：VersoMark / Nikon'}" autocomplete="off" spellcheck="false"${autoMake ? ' disabled' : ''}>
      </div>
      <div class="field-row"${fixed ? ' hidden' : ''}>
        <label>标识字体</label>
        <span class="value">${esc(fontName)}</span>
      </div>
      <div class="logo-font-row"${fixed ? ' hidden' : ''}>
        <button type="button" id="logoFontTrigger" class="font-picker-trigger" data-action="open-font-picker" data-value="logo" aria-label="选择文字标识字体">
          <span class="font-picker-value" style="font-family:${esc(logoFontFamily)}">${esc(fontName)}</span>
          <span class="font-picker-chevron">${icon('chevronRight', 15)}</span>
        </button>
      </div>
      <div class="field-style-block logo-text-block"${fixed ? ' hidden' : ''}>
        <div class="field-style-label"><span>字重</span><span class="value">${logoWeightValue === 'auto' ? '自动' : logoWeightValue}</span></div>
        ${seg('six field-weight-seg logo-weight-seg', logoWeightButtons)}
        <div class="field-style-scale"><span>细</span><span>常规</span><span>粗</span></div>
      </div>
      <div class="field-style-block logo-text-block"${fixed ? ' hidden' : ''}>
        <div class="field-style-label"><span>颜色</span><span class="value">${logoColorFollow ? '跟随字体颜色' : '自定义'}</span></div>
        <label class="meta-check field-follow-check">
          <input type="checkbox" id="logoColorFollowInput"${logoColorFollow ? ' checked' : ''}>
          <span class="meta-check-box">${icon('check', 11)}</span>
          <span class="meta-check-text"><b>跟随字体颜色</b><em>取消勾选后可单独为文字标识取色</em></span>
        </label>
        <div class="custom-color-row field-style-color-row${logoColorFollow ? ' is-disabled' : ''}">
          ${colorSwatchButton({ id: 'logoTextColorInput', target: 'logo-text', color: logoTextColor, label: '文字标识颜色', disabled: logoColorFollow })}
          <div class="custom-color-info">
            <span>自定义标识颜色</span>
            <code>${esc(logoTextColor)}</code>
          </div>
        </div>
      </div>
`;
  } else {
    logoRef = null;
    body = `
      <div class="logo-current">
        ${logoThumb(null)}
        <div class="logo-info">
          <div class="logo-kicker">LOGO OFF</div>
          <div class="logo-name">不显示品牌标识</div>
          <div class="logo-note">文字元素仍会正常保留。</div>
          ${usedLogoElsewhere ? '' : logoLink('恢复显示', 'logo-restore')}
        </div>
      </div>`;
  }

  const customColor = normalizeHex(config.logo.customColor, '#B2492F').toUpperCase();
  const variantControl =
    !fixed && builtinBrand && (mode === 'auto' || mode === 'library')
      ? `
      <div class="field-row">
        <label>标识版本</label>
        <span class="value">${
          effectiveVariant === 'custom'
            ? '自定义'
            : effectiveVariant === 'color'
              ? '彩色'
              : effectiveVariant === 'mono'
                ? '单色'
                : '自动'
        }</span>
      </div>
      ${seg(
        'four logo-variant-seg',
        [
          segButton('自动', 'logo-variant', 'auto', effectiveVariant === 'auto'),
          segButton('彩色', 'logo-variant', 'color', effectiveVariant === 'color', hasColor ? '' : 'disabled'),
          segButton('单色', 'logo-variant', 'mono', effectiveVariant === 'mono', hasMono ? '' : 'disabled'),
          segButton('自定义', 'logo-variant', 'custom', effectiveVariant === 'custom', hasMono ? '' : 'disabled'),
        ].join(''),
      )}
      ${
        effectiveVariant === 'custom'
          ? `<div class="custom-color-row logo-color-row">
        ${colorSwatchButton({ id: 'logoCustomColorInput', target: 'logo', color: customColor, label: '自定义标识颜色' })}
        <div class="custom-color-info">
          <span>自定义标识颜色</span>
          <code>${customColor}</code>
        </div>
      </div>`
          : ''
      }
      ${
        !hasColor
          ? '<p class="help">这个品牌没有彩色版本，将使用单色标识。</p>'
          : !hasMono
            ? '<p class="help">这个图标只有彩色版本，单色和自定义不可用。</p>'
            : ''
      }` 
      : '';
  const showScale = !fixed && (mode === 'text' || (mode !== 'none' && (mode !== 'auto' || Boolean(logoRef))));
  const scaleControl = showScale
    ? `
      <div class="field-row">
        <label for="logoScale">标识大小</label>
        <span class="value" data-value-for="logo.scale">${formatSettingValue('scale', config.logo.scale)}</span>
      </div>
      <input id="logoScale" type="range" data-config="logo.scale" data-format="scale" min="0.5" max="2" step="0.05" value="${config.logo.scale}" aria-label="标识大小">
      <p class="help">过宽时会自动限宽。</p>`
    : '';
  return `
    <div class="panel-section" data-section="logo">
      <div class="section-head">
        <span class="section-num">02</span>
        <h3>${fixed ? '文字标识' : '品牌标识'}</h3>
        <span class="section-hint">${
          fixed
            ? mode === 'none'
              ? '已关闭'
              : '仅文字'
            : mode === 'none'
              ? '已关闭'
              : effectiveVariant === 'custom'
                ? '自定义标识颜色'
                : effectiveVariant === 'color'
                  ? '彩色标识'
                  : effectiveVariant === 'mono'
                    ? '单色标识'
                    : overlay
                      ? '随水印明暗反色'
                      : '自动适配纸色'
        }</span>
      </div>
      ${seg('five', modeButtons)}
      ${body}
      ${variantControl}
      ${scaleControl}
      ${
        usedLogoElsewhere
          ? '<p class="help">品牌标识已在其他版式中显示；当前版式只能关闭“无”。</p>'
          : ''
      }
      ${fixed ? '' : '<p class="help">分组和顺序在“位置”页调整。</p>'}
      <div class="logo-mapping-entry">${logoLink('自定义品牌与型号映射', 'open-brand-mappings')}</div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* 03 · Elements                                                       */
/* ------------------------------------------------------------------ */

function elementsSection(config, meta, ready, customPatternAssets, usage = null) {
  const fixed = config.fixed?.enabled === true;
  const policy = fixed ? fixedStylePolicy(config.fixed.styleId) : null;
  const hiddenFields = new Set(policy?.hiddenElements || []);
  const baseDefs = [
    {
      key: 'logo',
      label: fixed ? '文字标识' : '品牌标识',
      icon: 'spark',
      active: config.logo.mode !== 'none',
      styleKey: null,
    },
    {
      key: 'model',
      label: '相机型号',
      icon: FIELD_ICONS.model,
      active: config.elements.model,
      styleKey: 'model',
    },
    {
      key: 'lens',
      label: '镜头',
      icon: FIELD_ICONS.lens,
      active: config.elements.lens,
      styleKey: 'lens',
    },
    {
      key: 'focal',
      label: '焦距',
      icon: FIELD_ICONS.focal,
      active: config.elements.focal,
      styleKey: 'focal',
    },
    {
      key: 'aperture',
      label: '光圈',
      icon: FIELD_ICONS.aperture,
      active: config.elements.aperture,
      styleKey: 'aperture',
    },
    {
      key: 'shutter',
      label: '快门',
      icon: FIELD_ICONS.shutter,
      active: config.elements.shutter,
      styleKey: 'shutter',
    },
    {
      key: 'iso',
      label: 'ISO',
      icon: FIELD_ICONS.iso,
      active: config.elements.iso,
      styleKey: 'iso',
    },
    {
      key: 'date',
      label: '拍摄日期',
      icon: FIELD_ICONS.date,
      active: config.elements.date,
      styleKey: 'date',
    },
    {
      key: 'gps',
      label: 'GPS 位置',
      icon: FIELD_ICONS.gps,
      active: config.elements.gps,
      styleKey: 'gps',
    },
  ];
  const used = usage || layoutFieldUsage(config);
  const flexibleFields = new Set(
    fixed ? ['logo', ...(policy?.flexibleElements || [])] : [],
  );
  const baseTiles = baseDefs
    .filter(
      (def) =>
        !fixed ||
        (!hiddenFields.has(def.key) &&
          (def.key !== 'logo' || policy?.allowLogo !== false)),
    )
    .map((def) => {
      const blocked = def.key === 'logo' ? used.logo : used.elements.has(def.key);
      const locked = fixed && !flexibleFields.has(def.key);
      return fieldTileHtml(
        config,
        { ...def, active: locked ? true : def.active },
        fixed ? false : blocked,
        locked,
      );
    })
    .join('');

  const customTexts = Array.isArray(config.customTexts) ? config.customTexts : [];
  const customList = customTexts
    .map((entry, index) => {
      const styleKey = `custom:${entry.id}`;
      const toggleAllowed = !fixed || policy?.customTextToggle !== false;
      const enabled = fixed && !toggleAllowed ? true : entry.enabled !== false;
      const blocked = used.customTexts.has(entry.id);
      return `
        <div class="custom-text-item${enabled ? '' : ' is-off'}${blocked && !fixed ? ' is-disabled' : ''}">
          ${
            toggleAllowed
              ? `<button type="button" class="custom-text-toggle" data-action="toggle-custom-text" data-value="${esc(entry.id)}" aria-pressed="${enabled}" title="${blocked ? '该字段已在其他版式中显示' : `${enabled ? '隐藏' : '显示'}这段自定义文本`}"${blocked ? ' disabled' : ''}><span class="field-check">${icon('check', 9)}</span></button>`
              : ''
          }
          <input type="text" class="text-input text-input-inline" maxlength="48" value="${esc(entry.text)}" data-custom-id="${esc(entry.id)}" aria-label="自定义文本 ${index + 1}" placeholder="输入署名或补充文字…" autocomplete="off" spellcheck="false"${blocked && !fixed ? ' disabled' : ''}>
          <button type="button" class="field-aa${fieldStyleActive(config, styleKey) ? ' is-custom' : ''}" data-action="field-style" data-value="${esc(styleKey)}" aria-label="设置自定义文本 ${index + 1} 的字段设置" title="${fixed ? '字段数据改写' : '字段设置：数据 / 前后缀 / 文字样式'}"${blocked ? ' disabled' : ''}>Aa</button>
          <button type="button" class="row-remove" data-action="remove-custom-text" data-value="${esc(entry.id)}" aria-label="删除自定义文本 ${index + 1}" title="删除这段文本"${fixed ? ' hidden' : ''}${blocked ? ' disabled' : ''}>${icon('x', 14)}</button>
        </div>`;
    })
    .join('');
  const hideCustomTexts = fixed && policy?.hideCustomTexts === true;
  const customTextSection = hideCustomTexts
    ? ''
    : `
      <div class="sub-head">
        <span class="sub-title">自定义文本</span>
        <span class="sub-count">${customTexts.length}/8</span>
        <button type="button" class="mini-add" data-action="add-custom-text"${fixed ? ' hidden' : ''}>${icon('plus', 13)}<span>添加文本</span></button>
      </div>
      ${
        customTexts.length
          ? `<div class="custom-text-list">${customList}</div>`
          : '<p class="sub-empty">可以添加多条署名、备注或说明文字，每条都支持独立的字号、字重与颜色。</p>'
      }`;

  const customPatterns = Array.isArray(config.customPatterns) ? config.customPatterns : [];
  const patternAssetMap =
    customPatternAssets instanceof Map ? customPatternAssets : new Map();
  const customPatternList = customPatterns
    .map((entry, index) => {
      const asset = patternAssetMap.get(entry.id);
      const name = entry.name || `自定义图案 ${index + 1}`;
      const scale = Number.isFinite(Number(entry.scale)) ? Math.max(0, Number(entry.scale)) : 1;
      const enabled = entry.enabled !== false;
      const blocked = used.patterns.has(entry.id);
      return `
        <div class="custom-pattern-item${enabled ? '' : ' is-off'}${blocked ? ' is-disabled' : ''}">
          <button type="button" class="custom-pattern-toggle" data-action="toggle-custom-pattern" data-value="${esc(entry.id)}" aria-pressed="${enabled}" title="${blocked ? '该字段已在其他版式中显示' : `${enabled ? '隐藏' : '显示'}这个图案`}"${blocked ? ' disabled' : ''}><span class="field-check">${icon('check', 9)}</span></button>
          <div class="custom-pattern-thumb">
            ${asset?.dataUrl ? `<img src="${esc(asset.dataUrl)}" alt="">` : `<span>${icon('image', 16)}</span>`}
          </div>
          <div class="custom-pattern-main">
            <div class="custom-pattern-head">
              <b>${esc(name)}</b>
              <button type="button" class="row-remove" data-action="remove-custom-pattern" data-value="${esc(entry.id)}" aria-label="删除图案 ${esc(name)}" title="删除图案"${blocked ? ' disabled' : ''}>${icon('x', 14)}</button>
            </div>
            <label class="custom-pattern-scale">
              <span>大小</span>
              <input type="range" data-pattern-id="${esc(entry.id)}" data-pattern-prop="scale" min="0.4" max="2" step="0.05" value="${scale}" aria-label="图案大小"${blocked ? ' disabled' : ''}>
              <em data-pattern-value="scale">${formatSettingValue('scale', scale)}</em>
            </label>
          </div>
        </div>`;
    })
    .join('');

  const extraFields = Array.isArray(config.extraFields) ? config.extraFields : [];
  const extraList = extraFields
    .map((field) => {
      const styleKey = `exif:${field.id}`;
      const value = ready ? resolveExtraFieldValue(field, meta) : '';
      const enabled = field.enabled !== false;
      const blocked = used.extraFields.has(field.id);
      return `
        <div class="extra-item${enabled ? '' : ' is-off'}${blocked ? ' is-disabled' : ''}">
          <button type="button" class="extra-toggle" data-action="toggle-extra" data-value="${esc(field.id)}" aria-pressed="${enabled}" title="${blocked ? '该字段已在其他版式中显示' : `${enabled ? '隐藏' : '显示'}这个字段`}"${blocked ? ' disabled' : ''}>
            <span class="field-check">${icon('check', 9)}</span>
            <span class="extra-info">
              <b>${esc(field.label || field.key)}</b>
              <em>${value ? esc(value) : '当前素材无此字段 · 有则自动显示'}</em>
            </span>
          </button>
          <button type="button" class="field-aa${fieldStyleActive(config, styleKey) ? ' is-custom' : ''}" data-action="field-style" data-value="${esc(styleKey)}" aria-label="设置「${esc(field.label || field.key)}」的字段设置" title="字段设置：数据 / 前后缀 / 文字样式"${blocked ? ' disabled' : ''}>Aa</button>
          <button type="button" class="row-remove" data-action="remove-extra-field" data-value="${esc(field.id)}" aria-label="删除字段 ${esc(field.label || field.key)}" title="删除字段"${blocked ? ' disabled' : ''}>${icon('x', 14)}</button>
        </div>`;
    })
    .join('');

  const wantsExif =
    config.elements.model ||
    config.elements.lens ||
    config.elements.focal ||
    config.elements.aperture ||
    config.elements.shutter ||
    config.elements.iso ||
    config.elements.date ||
    config.elements.gps;
  const missingNote =
    ready && meta && !meta.hasExif && (wantsExif || extraFields.length)
      ? `<div class="inline-note">当前素材没有可用的 EXIF，缺失字段会自动留空。</div>`
      : '';

  return `
    <div class="panel-section" data-section="elements">
      <div class="section-head">
        <span class="section-num">03</span>
        <h3>水印元素</h3>
        <span class="section-hint">${fixed ? '固定版式 · 仅数据' : '可逐项调样式'}</span>
      </div>
      <div class="field-grid">${baseTiles}</div>
      ${
        config.layoutMode === 'multi' && config.activeLayoutId
          ? '<p class="help">其他版式已使用的字段会置灰，同一字段只能在一个版式中显示。</p>'
          : ''
      }

      ${customTextSection}

      <div class="elements-advanced"${fixed ? ' hidden' : ''}>
      <div class="sub-head">
        <span class="sub-title">自定义图案</span>
        <span class="sub-count">${customPatterns.length}/8</span>
        <button type="button" class="mini-add" data-action="add-custom-pattern">${icon('plus', 13)}<span>添加图案</span></button>
      </div>
      ${
        customPatterns.length
          ? `<div class="custom-pattern-list">${customPatternList}</div>`
          : '<p class="sub-empty">可添加 PNG / SVG 图片图案。</p>'
      }

      <div class="sub-head">
        <span class="sub-title">更多 EXIF 字段</span>
        <span class="sub-count">${extraFields.length}/24</span>
        <button type="button" class="mini-add" data-action="open-add-field">${icon('plus', 13)}<span>添加</span></button>
      </div>
      ${
        extraFields.length
          ? `<div class="extra-list">${extraList}</div>`
          : '<p class="sub-empty">从当前素材的其他 EXIF 或厂商私有 MakerNote 字段中选择；没有该字段时会自动跳过。</p>'
      }

      </div>
      ${fixed ? '<p class="help">点击 <b class="inline-aa">Aa</b> 可改写当前照片的字段数据。</p>' : '<p class="help">点击字段右侧的 <b class="inline-aa">Aa</b> 可单独调整样式。</p>'}
      ${missingNote}
    </div>`;
}

/* ------------------------------------------------------------------ */
/* 04 · Position                                                       */
/* ------------------------------------------------------------------ */

const QUICK_POSITIONS = [
  ['左上', 0, 0],
  ['上方', 50, 0],
  ['右上', 100, 0],
  ['左侧', 0, 50],
  ['居中', 50, 50],
  ['右侧', 100, 50],
  ['左下', 0, 100],
  ['下方', 50, 100],
  ['右下', 100, 100],
];

function groupPercent(value, fallback = 0) {
  const number = Number(value);
  const safe = Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : fallback;
  return String(Math.round(safe * 10) / 10);
}

function groupScalePercent(value, fallback = 100) {
  const number = Number(value);
  const safe = Number.isFinite(number) ? Math.max(0, number) : fallback;
  return String(Math.round(safe * 10) / 10);
}

function groupTokenHtml(config, group, token, catalog) {
  if (token.type === 'break') {
    return `
      <div class="group-token is-break" data-group-id="${esc(group.id)}" data-token-id="${esc(token.id)}" title="换行：在这里把后面的内容排到下一行">
        <span class="group-token-handle" data-token-handle title="拖动换行位置">${icon('dragHandle', 12)}</span>
        <span class="group-token-break-glyph" aria-hidden="true">↵</span>
        <span class="group-token-break-label">换行</span>
        <button type="button" class="group-token-settings" data-action="edit-break-style" data-group-id="${esc(group.id)}" data-value="${esc(token.id)}" aria-label="设置换行行距" title="设置换行行距">${icon('gear', 12)}</button>
        <button type="button" class="group-token-remove" data-action="remove-break" data-group-id="${esc(group.id)}" data-value="${esc(token.id)}" aria-label="移除换行" title="移除换行">${icon('x', 11)}</button>
      </div>`;
  }
  if (token.type === 'separator') {
    const glyph = token.glyph || '·';
    const isPart = PART_SEPARATOR_GLYPHS.includes(glyph);
    const implicit = isPart && token.implicit === true;
    const displayGlyph = implicit ? '▯' : glyph === ' ' ? '␣' : glyph;
    const kindLabel = isPart
      ? implicit
        ? '隐式分隔符：拆成并列部分，但不显示竖线'
        : '分隔：拆成并列部分，换行只影响所在部分'
      : glyph === ' '
        ? '空格分隔符：只分隔字段'
        : glyph === VERTICAL_FIELD_GLYPH
          ? '竖线字段分隔：只分隔字段，不拆分内容'
          : '字段分隔符：只分隔字段';
    return `
      <div class="group-token is-separator${isPart ? ' is-part-separator' : ''}${implicit ? ' is-implicit-separator' : ''}" data-group-id="${esc(group.id)}" data-token-id="${esc(token.id)}" title="拖动调整位置；点击符号切换（${kindLabel}）">
        <span class="group-token-handle" data-token-handle title="拖动">${icon('dragHandle', 12)}</span>
        <button type="button" class="group-token-glyph" data-action="cycle-separator" data-group-id="${esc(group.id)}" data-value="${esc(token.id)}" title="切换分隔符符号（${kindLabel}）">${esc(displayGlyph)}</button>
        <button type="button" class="group-token-settings" data-action="edit-separator-style" data-group-id="${esc(group.id)}" data-value="${esc(token.id)}" aria-label="设置分隔符样式" title="设置分隔符样式">${icon('gear', 12)}</button>
        <button type="button" class="group-token-remove" data-action="remove-separator" data-group-id="${esc(group.id)}" data-value="${esc(token.id)}" aria-label="移除分隔符" title="移除分隔符">${icon('x', 11)}</button>
      </div>`;
  }
  let label = token.id;
  let off = false;
  let detail = '';
  if (token.id === 'logo') {
    label = '品牌标识';
    off = config.logo?.mode === 'none';
  } else if (token.id.startsWith('pattern:')) {
    const pattern = (Array.isArray(config.customPatterns) ? config.customPatterns : []).find(
      (entry) => `pattern:${entry.id}` === token.id,
    );
    label = pattern?.name || '自定义图案';
    off = !pattern || pattern.enabled === false;
  } else {
    const item = catalog.get(token.id);
    label = item?.label || token.id;
    off = !item || !item.enabled || !item.available;
    detail = item?.text || (item && item.enabled && !item.available ? '当前素材无此信息' : '');
  }
  const title = detail ? `${label} · ${detail}` : label;
  return `
    <div class="group-token${off ? ' is-off' : ''}" data-group-id="${esc(group.id)}" data-token-id="${esc(token.id)}" title="${esc(title)}">
      <span class="group-token-handle" data-token-handle title="拖动排序 / 移到其他组">${icon('dragHandle', 12)}</span>
      <span class="group-token-label">${esc(label)}</span>
    </div>`;
}

function positionSection(config, meta, groupLayouts) {
  const groups = Array.isArray(config.elementGroups) ? config.elementGroups : [];
  const isOverlay = config.style === 'overlay';
  const isFrame = config.style === 'frame';
  const isBoard = config.style === 'board';
  const multiEditing = config.layoutMode === 'multi' && Boolean(config.activeLayoutId);
  const frameFullMode =
    config.frame?.fullMode === 'opposite'
      ? 'opposite'
      : config.frame?.fullMode === 'weighted'
        ? 'weighted'
        : 'equal';
  const frameZone = ['top', 'right', 'bottom', 'left'].includes(config.frame?.zone)
    ? config.frame.zone
    : 'bottom';
  const frameOpposite =
    frameZone === 'top'
      ? 'bottom'
      : frameZone === 'bottom'
        ? 'top'
        : frameZone === 'left'
          ? 'right'
          : 'left';
  const frameSideValues =
    frameFullMode === 'equal'
      ? ['top', 'right', 'bottom', 'left']
      : frameFullMode === 'opposite'
        ? [frameZone, frameOpposite]
        : [];
  const canChooseFrameSide =
    isFrame && config.frame?.kind === 'full' && frameSideValues.length > 0;
  const boardRatio = config.board?.ratio || 'original';
  const boardZone = normalizeBoardZone(config.board?.zone, boardRatio);
  const boardSideMode =
    config.board?.sideMode === 'equal' && boardEqualAllowed(boardRatio)
      ? 'equal'
      : config.board?.sideMode === 'opposite' ||
          (config.board?.sideMode === 'equal' && !boardEqualAllowed(boardRatio))
        ? 'opposite'
        : 'info';
  const boardSideValues =
    boardSideMode === 'equal'
      ? ['top', 'right', 'bottom', 'left']
      : boardSideMode === 'opposite'
        ? boardZone === 'left' || boardZone === 'right'
          ? ['left', 'right']
          : ['top', 'bottom']
        : [];
  const canChooseBoardSide = isBoard && boardSideValues.length > 0;
  const sideLabels = {
    follow: '跟随版式',
    top: '上方',
    right: '右侧',
    bottom: '下方',
    left: '左侧',
  };
  const placement = canChooseFrameSide
    ? {
        field: 'frameSide',
        action: 'group-frame-side',
        label: '边框位置',
        values: ['follow', ...frameSideValues],
        buttons: [
          ['follow', '跟随'],
          ...frameSideValues.map((side) => [
            side,
            { top: '上', right: '右', bottom: '下', left: '左' }[side],
          ]),
        ],
        segClass: `${frameSideValues.length === 4 ? 'five' : 'three'} group-placement-seg`,
      }
    : canChooseBoardSide
      ? {
          field: 'boardSide',
          action: 'group-board-side',
          label: '放置位置',
          values: ['follow', ...boardSideValues],
          buttons: [
            ['follow', '跟随'],
            ...boardSideValues.map((side) => [side, sideLabels[side]]),
          ],
          segClass: `${boardSideValues.length === 4 ? 'five' : 'three'} group-placement-seg`,
        }
      : null;
  const catalog = new Map(buildTextCatalog(meta, config).map((item) => [item.key, item]));
  const layoutById = new Map(
    (Array.isArray(groupLayouts) ? groupLayouts : [])
      .filter((entry) => entry && entry.id)
      .map((entry) => [entry.id, entry]),
  );
  const cards = groups
    .map((group, index) => {
      const isMain = group.id === 'main';
      const isDetached = !isOverlay && !isMain && group.detached === true;
      const canDetach = !isOverlay && !isMain;
      const isFrameFull = isFrame && config.frame?.kind === 'full';
      const boardHasSideBands = isBoard && canChooseBoardSide;
      const groupBandSide = isFrameFull
        ? canChooseFrameSide && frameSideValues.includes(group.frameSide)
          ? group.frameSide
          : frameZone
        : isBoard
          ? boardHasSideBands && boardSideValues.includes(group.boardSide)
            ? group.boardSide
            : boardZone || 'bottom'
          : null;
      const showRotationMode = Boolean(
        (isFrameFull || isBoard) &&
          !isMain &&
          !isDetached &&
          ['left', 'right'].includes(groupBandSide),
      );
      const rotationMode = ['follow', 'rotate', 'upright'].includes(group.rotationMode)
        ? group.rotationMode
        : 'follow';
      const rotationModeLabel = {
        follow: '跟随',
        rotate: '旋转',
        upright: '回正',
      }[rotationMode];
      const tokens = Array.isArray(group.tokens) ? group.tokens : [];
      const chips = tokens.map((token) => groupTokenHtml(config, group, token, catalog)).join('');
      const groupScale = Number(groupScalePercent(group.scale));
      const layoutBox = layoutById.get(group.id);
      const frameFull = isFrame && config.frame?.kind === 'full';
      const frameYEnabled =
        isFrame &&
        !isDetached &&
        (frameFull
          ? layoutBox && Number.isFinite(Number(layoutBox.slackV))
            ? Number(layoutBox.slackV) > 1
            : groupScale < 100
          : groupScale < 100);
      const activeY = isDetached
        ? Number(group.y) || 0
        : isFrame
          ? frameYEnabled
            ? Number(group.frameY) || 0
            : 50
          : Number(group.y) || 0;
      const positionMode = group.positionMode === 'sparse' ? 'sparse' : 'compact';
      const sparse = positionMode === 'sparse';
      const sparseAlign = group.sparseAlign === 'around' ? 'around' : 'between';
      const sparseUpright = sparse && layoutBox?.upright === true;
      const sparseAxis = sparse ? (sparseUpright ? 'x' : 'y') : '';
      const sparseAxisEnabled = !sparse
        ? true
        : sparseAxis === 'x'
          ? !layoutBox ||
            !Number.isFinite(Number(layoutBox.slackU)) ||
            Number(layoutBox.slackU) > 1
          : isFrame && !isDetached
            ? frameYEnabled
            : true;
      const sideBand = ['left', 'right'].includes(groupBandSide);
      const sparseAxisIsVertical = sparseAxis === (sideBand ? 'x' : 'y');
      const quickPositionList = !sparse
        ? QUICK_POSITIONS
        : sparseAxis === 'x'
          ? [
              ['上方', 0, 50],
              ['居中', 50, 50],
              ['下方', 100, 50],
            ]
          : [
              ['上方', 50, 0],
              ['居中', 50, 50],
              ['下方', 50, 100],
            ];
      const quickButtons = quickPositionList
        .map(([label, x, y]) => {
          const active = sparse
            ? sparseAxis === 'x'
              ? Math.abs((Number(group.x) || 0) - x) < 0.05
              : Math.abs(activeY - y) < 0.05
            : Math.abs((Number(group.x) || 0) - x) < 0.05 &&
              Math.abs(activeY - y) < 0.05;
          return `<button type="button" class="quick-pos${active ? ' is-active' : ''}" data-action="group-position" data-group-id="${esc(group.id)}" data-x="${x}" data-y="${y}"${sparse ? ` data-sparse-axis="${sparseAxis}"` : ''} title="放到${label}" aria-label="放到${label}" aria-pressed="${active}"><span>${label}</span></button>`;
        })
        .join('');
      const sparseAxisValue = sparseAxis === 'x' ? Number(group.x) || 0 : activeY;
      const sparseAxisLabel = sparseAxisIsVertical ? '垂直位置' : '水平位置';
      const quickHeadLabel = sparse
        ? sparseAxisEnabled
          ? sparseAxisLabel
          : '位置'
        : isFrame && !frameYEnabled && !isDetached
          ? '水平位置'
          : '快捷定位';
      const quickCoordinates = sparse
        ? `${sparseAxis === 'x' ? 'X' : 'Y'} ${groupPercent(sparseAxisValue)}%`
        : isFrame && !frameYEnabled && !isDetached
          ? `X ${groupPercent(group.x)}%`
          : `X ${groupPercent(group.x)}% · Y ${groupPercent(activeY)}%`;
      const percentInputX = sparse && sparseAxis !== 'x'
        ? ''
        : `<label class="group-percent">
            <span>X</span>
            <input class="group-percent-input" type="number" min="0" max="100" step="0.1" inputmode="decimal" value="${groupPercent(group.x)}" data-group-id="${esc(group.id)}" data-group-axis="x" aria-label="元素组 X 位置百分比">
            <span>%</span>
          </label>`;
      const percentInputY = sparse && sparseAxis !== 'y'
        ? ''
        : `<label class="group-percent group-percent-y">
            <span>Y</span>
            <input class="group-percent-input" type="number" min="0" max="100" step="0.1" inputmode="decimal" value="${groupPercent(activeY)}" data-group-id="${esc(group.id)}" data-group-axis="y" aria-label="元素组 Y 位置百分比"${!sparse && isFrame && !frameYEnabled && !isDetached ? ' disabled' : ''}>
            <span>%</span>
          </label>`;
      const quickHtml =
        sparse && !sparseAxisEnabled
          ? ''
          : `<div class="group-quick${sparse ? ' is-sparse' : ''}"${sparse ? ` data-sparse-axis="${sparseAxis}"` : ''}>
            <div class="group-quick-head">
              <span>${quickHeadLabel}</span>
              <span class="group-coordinates">${quickCoordinates}</span>
            </div>
            <div class="group-quick-grid" role="group" aria-label="快捷定位">${quickButtons}</div>
            <div class="group-percent-row">
              ${percentInputX}
              ${percentInputY}
            </div>
          </div>`;
      const tokenCount = tokens.filter((token) => token.type === 'element').length;
      const orientation = group.orientation === 'vertical' ? 'vertical' : 'horizontal';
      const align = ['left', 'center', 'right'].includes(group.align) ? group.align : 'left';
      const alignLabels = { left: '靠左', center: '居中', right: '靠右' };
      const alignLabel = alignLabels[align];
      const collapsed = group.collapsed === true;
      const hidden = group.hidden === true;
      const showPlacement = Boolean(placement) && !isMain && !isDetached;
      const showDirection = isOverlay || isDetached;
      const rotationAngle = normalizeGroupRotation(group.rotation, 0);
      const sideValue =
        placement && !isMain && placement.values.includes(group[placement.field])
          ? group[placement.field]
          : 'follow';
      const sideLabel = sideLabels[sideValue] || sideLabels.follow;
      const sideButtons = showPlacement
        ? seg(
            placement.segClass,
            placement.buttons
              .map(([value, label]) =>
                segButton(
                  label,
                  placement.action,
                  value,
                  sideValue === value,
                  `data-group-id="${esc(group.id)}" title="${sideLabels[value]}"`,
                ),
              )
              .join(''),
          )
        : '';
      return `
        <section class="group-card${collapsed ? ' is-collapsed' : ''}${isFrame && !frameYEnabled ? ' is-y-locked' : ''}${isDetached ? ' is-detached' : ''}${hidden ? ' is-hidden' : ''}${sparse ? ' is-sparse' : ''}" data-group-card="${esc(group.id)}">
          <div class="group-card-head">
            <div class="group-card-title">
              <span class="group-index">${String(index + 1).padStart(2, '0')}</span>
              <b>${esc(group.name || (isMain ? '主元素组' : `元素组 ${index + 1}`))}</b>
              <span class="group-element-count">${tokenCount} 个元素</span>
              ${
                isDetached
                  ? '<span class="group-side-badge">画布解离</span>'
                  : showPlacement && sideValue !== 'follow'
                    ? `<span class="group-side-badge">${esc(sideLabel)}</span>`
                    : ''
              }
              ${hidden ? '<span class="group-side-badge group-hidden-badge">已隐藏</span>' : ''}
            </div>
            <div class="group-card-actions">
              <button type="button" class="group-collapse" data-action="toggle-group-collapse" data-value="${esc(group.id)}" aria-expanded="${collapsed ? 'false' : 'true'}" title="${collapsed ? '展开元素组' : '折叠元素组'}" aria-label="${collapsed ? '展开' : '折叠'} ${esc(group.name || (isMain ? '主元素组' : '元素组'))}"><span class="group-collapse-icon">${icon('chevronRight', 15)}</span></button>
              <button type="button" class="group-hide${hidden ? ' is-active' : ''}" data-action="toggle-group-hidden" data-value="${esc(group.id)}" aria-pressed="${hidden}" title="${hidden ? '显示元素组' : '隐藏元素组'}" aria-label="${hidden ? '显示' : '隐藏'} ${esc(group.name || (isMain ? '主元素组' : '元素组'))}">${icon(hidden ? 'eyeOff' : 'eye', 14)}</button>
              ${
                !isMain
                  ? `<button type="button" class="group-remove" data-action="remove-group" data-value="${esc(group.id)}" title="删除这个组，元素回到主元素组" aria-label="删除 ${esc(group.name || '元素组')}">${icon('trash', 14)}</button>`
                  : ''
              }
            </div>
          </div>
          <div class="group-card-body"${collapsed ? ' inert' : ''}>
          <div class="group-card-body-inner">
          ${
            canDetach
              ? `<label class="meta-check group-detach-check">
                  <input type="checkbox" data-group-detach="${esc(group.id)}"${isDetached ? ' checked' : ''}>
                  <span class="meta-check-box">${icon('check', 11)}</span>
                  <span class="meta-check-text">
                    <b>画布解离</b>
                    <em>${isDetached ? 'X/Y 作用于整个画布；关闭后会吸附到最近的边框位置' : '解离后可把元素组放到边框或背景板以外的位置'}</em>
                  </span>
                </label>`
              : ''
          }
          <div class="field-row group-position-mode-row">
            <label>位置</label>
            <span class="value">${sparse ? '稀疏' : '紧凑'}</span>
          </div>
          ${seg(
            'two group-position-mode-seg',
            [
              segButton('紧凑', 'group-position-mode', 'compact', !sparse, `data-group-id="${esc(group.id)}"`),
              segButton('稀疏', 'group-position-mode', 'sparse', sparse, `data-group-id="${esc(group.id)}"`),
            ].join(''),
          )}
          ${
            sparse
              ? `<p class="help">稀疏模式下组宽占满所在边框，各部分按行上下排列；各行元素按分布模式分配，单元素行居中。</p>`
              : ''
          }
          ${quickHtml}
          <div class="field-row group-scale-row">
            <label>等比缩小</label>
            <span class="value" data-group-scale-value="${esc(group.id)}">${groupScale}%</span>
          </div>
          <input class="group-scale-input" type="range" min="20" max="100" step="1" value="${groupScale}" data-group-id="${esc(group.id)}" data-group-prop="scale" aria-label="元素组等比缩小">
          ${
            showPlacement
              ? `<div class="field-row group-placement-row">
            <label>${esc(placement.label)}</label>
            <span class="value">${esc(sideLabel)}</span>
          </div>
          ${sideButtons}`
              : ''
          }
          ${
            showRotationMode
              ? `<div class="field-row group-rotation-mode-row">
                  <label>旋转方式</label>
                  <span class="value">${rotationModeLabel}</span>
                </div>
                ${seg(
                  'three group-rotation-mode-seg',
                  [
                    ['follow', '跟随'],
                    ['rotate', '旋转'],
                    ['upright', '回正'],
                  ]
                    .map(([value, label]) =>
                      segButton(
                        label,
                        'group-rotation-mode',
                        value,
                        rotationMode === value,
                        `data-group-id="${esc(group.id)}"`,
                      ),
                    )
                    .join(''),
                )}
                <p class="help">跟随左右位置设置；旋转沿用边框方向；回正与上下位置一致。</p>`
              : ''
          }
          ${
            showDirection
              ? `<div class="field-row group-rotation-row">
                  <label>旋转角度</label>
                  <span class="value" data-group-rotation-value="${esc(group.id)}">${Math.round(rotationAngle)}°</span>
                </div>
                ${seg(
                  'five group-rotation-preset-seg',
                  [0, 90, 180, 270, 360]
                    .map((angle) =>
                      segButton(
                        `${angle}°`,
                        'group-rotation-preset',
                        angle,
                        Math.abs(rotationAngle - angle) < 0.05,
                        `data-group-id="${esc(group.id)}"`,
                      ),
                    )
                    .join(''),
                )}
                <input class="group-rotation-input" type="range" min="0" max="360" step="1" value="${Math.round(rotationAngle)}" data-group-id="${esc(group.id)}" data-group-prop="rotation" aria-label="元素组旋转角度">`
              : ''
          }
          ${
            sparse
              ? ''
              : `<div class="field-row group-orientation-row">
            <label>${showDirection ? '内部排列' : '排列方向'}</label>
            <span class="value">${orientation === 'vertical' ? '竖排 · 各部分上下排列' : '横排 · 各部分左右并列'}</span>
          </div>
          ${seg(
            'two group-orientation-seg',
            [
              segButton(
                '横排',
                'group-orientation',
                'horizontal',
                orientation === 'horizontal',
                `data-group-id="${esc(group.id)}"`,
              ),
              segButton(
                '竖排',
                'group-orientation',
                'vertical',
                orientation === 'vertical',
                `data-group-id="${esc(group.id)}"`,
              ),
            ].join(''),
          )}`
          }
          ${
            sparse
              ? `<div class="field-row group-align-row">
            <label>对齐模式</label>
            <span class="value">${sparseAlign === 'around' ? '环绕分布' : '两端分布'}</span>
          </div>
          ${seg(
            'two group-align-seg',
            [
              segButton('两端分布', 'group-sparse-align', 'between', sparseAlign === 'between', `data-group-id="${esc(group.id)}"`),
              segButton('环绕分布', 'group-sparse-align', 'around', sparseAlign === 'around', `data-group-id="${esc(group.id)}"`),
            ].join(''),
          )}
          <p class="help">两端分布首尾贴边、中间等距；环绕分布让每个元素两侧留白相等。单元素行始终居中。</p>`
              : `<div class="field-row group-align-row">
            <label>内部对齐</label>
            <span class="value">${esc(alignLabel)}</span>
          </div>
          ${seg(
            'three group-align-seg',
            [
              segButton('左', 'group-align', 'left', align === 'left', `data-group-id="${esc(group.id)}"`),
              segButton('中', 'group-align', 'center', align === 'center', `data-group-id="${esc(group.id)}"`),
              segButton('右', 'group-align', 'right', align === 'right', `data-group-id="${esc(group.id)}"`),
            ].join(''),
          )}`
          }
          <div class="group-tokens" data-group-tokens="${esc(group.id)}">
            ${chips || '<span class="group-empty">把其他组的元素拖到这里，或先添加一个分隔符</span>'}
          </div>
          <div class="group-card-foot">
            <div class="group-add-actions">
              <button type="button" class="group-add-separator group-add-part" data-action="add-separator" data-value="${esc(group.id)}" data-glyph="|" title="添加竖线分隔，把组分成并排部分">| <span>分隔</span></button>
              <button type="button" class="group-add-separator group-add-part" data-action="add-separator" data-value="${esc(group.id)}" data-glyph="|" data-implicit="true" title="添加隐式分隔符：与竖线分隔占位一致，但不显示竖线">▯ <span>隐式分隔</span></button>
              <span class="group-add-divider" aria-hidden="true"></span>
              <button type="button" class="group-add-separator" data-action="add-separator" data-value="${esc(group.id)}" data-glyph="${VERTICAL_FIELD_GLYPH}" title="添加竖线字段分隔：只分隔字段，不拆分内容">${VERTICAL_FIELD_GLYPH} <span>竖线</span></button>
              <button type="button" class="group-add-separator" data-action="add-separator" data-value="${esc(group.id)}" data-glyph="·" title="添加圆点，分隔字段">• <span>圆点</span></button>
              <button type="button" class="group-add-separator" data-action="add-separator" data-value="${esc(group.id)}" data-glyph=" " title="添加空格分隔符">␣ <span>空格</span></button>
              <button type="button" class="group-add-separator group-add-break" data-action="add-break" data-value="${esc(group.id)}" title="在组内加入一个强制换行">↵ <span>换行</span></button>
            </div>
            <span class="group-drag-hint">拖动左侧手柄排序 / 换组</span>
          </div>
          </div>
          </div>
        </section>`;
    })
    .join('');

  return `
    <div class="panel-section" data-section="position">
      <div class="section-head">
        <span class="section-num">04</span>
        <h3>元素组与位置</h3>
        <span class="section-hint">${groups.length} 个组</span>
      </div>
      ${
        multiEditing
          ? '<p class="help multi-inner-drag-hint">多版式中，元素组的画布解离范围限于当前版式及其内层版式，不会进入更外层版式。</p>'
          : ''
      }
      <div class="group-toolbar">
        <p class="help">${
          isFrame
            ? config.frame?.kind === 'full' && config.frame?.fullMode === 'opposite'
              ? '对边等宽；非主元素组可选择水印侧或其对边。'
              : '默认垂直居中；等比缩小低于 100% 后可调整 Y 轴位置。'
            : isBoard
              ? canChooseBoardSide
                ? boardSideMode === 'equal'
                  ? '四边等宽；非主元素组可选择任意一边。'
                  : '对边等宽；非主元素组可选择信息侧或其对边。'
                : '信息侧加宽，图片与文字随信息侧移动；非主元素组跟随信息侧。'
              : 'X / Y 为元素组活动范围的百分比。'
        }</p>
        <button type="button" class="mini-add" data-action="add-group">${icon('plus', 13)}<span>添加元素组</span></button>
      </div>
      <div class="group-list">${cards || '<p class="sub-empty">当前没有元素组，点击上方按钮添加。</p>'}</div>
      <p class="help">拖动可排序或换组；分隔符会将同组元素拆分为多个部分，换行只作用于所在部分。</p>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* 05 · Fonts & colors                                                 */
/* ------------------------------------------------------------------ */

function videoPaperAutoColorFix(config, mode = 'auto') {
  const help =
    mode === 'blur'
      ? '视频导出时纸张/背景板的虚化渐变只使用第一帧画面，后续帧不再变化'
      : '视频导出时纸张/背景板颜色只按第一帧自动取色，后续帧不再变化';
  return `
    <label class="meta-check video-auto-color-fix">
      <input type="checkbox" id="videoFixedAutoColorInput"${config.video?.fixAutoColor ? ' checked' : ''}>
      <span class="meta-check-box">${icon('check', 11)}</span>
      <span class="meta-check-text">
        <b>固定为第一帧颜色</b>
        <em>${esc(help)}</em>
      </span>
    </label>`;
}

function fontSection(config, userFonts, effectiveInk, accentColors, isVideo = false) {
  const overlay = config.style === 'overlay';
  const isBoard = config.style === 'board';
  const fonts = Array.isArray(userFonts) ? userFonts : [];
  const selectedId = config.typography?.fontId || 'mixed';
  const selectedBuiltin = BUILTIN_FONTS.find((font) => font.id === selectedId) || null;
  const selectedCustom = selectedId.startsWith('user:')
    ? fonts.find((font) => `user:${font.id}` === selectedId) || null
    : null;
  const selectedName = selectedBuiltin?.name || selectedCustom?.name || '默认搭配';

  const builtinCards = BUILTIN_FONTS.map((font) => {
    const active = selectedId === font.id;
    const cssStack = esc(font.sans.replace(/"/g, "'"));
    return `
      <button type="button" class="font-card${active ? ' is-active' : ''}" data-action="font-select" data-value="${font.id}" aria-pressed="${active}" title="${esc(font.name)} · ${esc(font.note)}">
        <span class="font-sample" style="font-family:${cssStack}">${esc(font.sample)}</span>
        <span class="font-card-meta">
          <b>${esc(font.name)}</b>
          <em>${esc(font.note)}</em>
        </span>
        <span class="font-check">${icon('check', 10)}</span>
      </button>`;
  }).join('');

  const customRows = fonts
    .map((font) => {
      const value = `user:${font.id}`;
      const active = selectedId === value;
      const family = font.family.replace(/[^A-Za-z0-9-]/g, '');
      return `
        <div class="font-row${active ? ' is-active' : ''}">
          <button type="button" class="font-row-main" data-action="font-select" data-value="${esc(value)}" aria-pressed="${active}" title="使用字体：${esc(font.name)}">
            <span class="font-row-sample" style="font-family:'${family}', 'Noto Sans SC', sans-serif">${esc(font.sample || 'VersoMark Aa')}</span>
            <span class="font-row-info">
              <b>${esc(font.name)}</b>
              <em>${esc(formatFileSize(font.size))} · 本地字体</em>
            </span>
            <span class="font-check">${icon('check', 10)}</span>
          </button>
          <button type="button" class="font-remove" data-action="remove-font" data-value="${esc(font.id)}" aria-label="移除字体 ${esc(font.name)}" title="移除字体">${icon('x', 14)}</button>
        </div>`;
    })
    .join('');

  const uploadBlock = `
    <button type="button" class="logo-upload font-upload" data-action="upload-font">
      <span class="upload-icon">${icon('upload', 18)}</span>
      <span>
        <span class="logo-upload-title">上传字体文件</span>
        <span class="logo-upload-sub">TTF / OTF / WOFF / WOFF2 · 最大 50 MB</span>
      </span>
    </button>`;

  let colorControls;
  let fontHintSuffix;
  let colorHelp;
  const inkFollowPaper = config.inkFollowPaper !== false;
  if (overlay) {
    const rawTone = config.overlay?.tone;
    const tone = ['auto', 'light', 'dark', 'custom'].includes(rawTone) ? rawTone : 'auto';
    const ink = normalizeHex(
      effectiveInk || (tone === 'custom' ? config.inkColor : resolveOverlayInk(tone, null)),
      '#F7F1E6',
    ).toUpperCase();
    const toneLabels = { auto: '自动对比', light: '浅色', dark: '深色', custom: '自定义' };
    const toneHint =
      tone === 'auto' ? '自动' : tone === 'custom' ? '自定义' : toneLabels[tone];
    fontHintSuffix = toneLabels[tone];
    colorHelp = '自动按画面明暗选择浅色或深色；自定义会覆盖自动。';
    colorControls = `
      <div class="field-row palette-heading">
        <label>字体颜色</label>
        <span class="value">${esc(toneHint)}</span>
      </div>
      ${seg(
        'three',
        [
          segButton('自动', 'overlay-tone', 'auto', tone === 'auto'),
          segButton('浅色', 'overlay-tone', 'light', tone === 'light'),
          segButton('深色', 'overlay-tone', 'dark', tone === 'dark'),
        ].join(''),
      )}
      <div class="custom-color-row font-color-row${tone === 'custom' ? ' is-active' : ''}">
        ${colorSwatchButton({ id: 'fontColorInput', target: 'font', color: ink, label: '自定义字体颜色' })}
        <div class="custom-color-info">
          <span>自定义字体颜色</span>
          <code>${esc(ink)}</code>
        </div>
      </div>
      <p class="help">${esc(colorHelp)}</p>`;
  } else {
    const ink = normalizeHex(config.inkColor, '#26231F').toUpperCase();
    const inkMode = inkFollowPaper ? '自动' : '自定义';
    fontHintSuffix = inkMode;
    colorHelp = isBoard
      ? '勾选后，更换背景配色会自动匹配文字颜色；取消勾选后可手动选择文字颜色。'
      : '勾选后，更换纸张配色会自动匹配文字颜色；取消勾选后可手动选择文字颜色。';
    colorControls = `
      <div class="field-row palette-heading">
        <label>字体颜色</label>
        <span class="value">${esc(inkMode)}</span>
      </div>
      <div class="custom-color-row font-color-row${inkFollowPaper ? ' is-disabled' : ''}">
        ${colorSwatchButton({ id: 'fontColorInput', target: 'font', color: ink, label: '自定义字体颜色', disabled: inkFollowPaper })}
        <div class="custom-color-info">
          <span>自定义文字颜色</span>
          <code>${esc(ink)}</code>
        </div>
      </div>
      <label class="meta-check ink-follow-check">
        <input type="checkbox" id="inkFollowPaperInput"${inkFollowPaper ? ' checked' : ''}>
        <span class="meta-check-box">${icon('check', 11)}</span>
        <span class="meta-check-text"><b>${isBoard ? '随背景自动' : '随纸张自动'}</b><em>${isBoard ? '更换背景时自动匹配文字颜色' : '更换纸张时自动匹配文字颜色'}</em></span>
      </label>
      <p class="help">${esc(colorHelp)}</p>`;
  }

  let paperControls = '';
  if (!overlay) {
    const activePaper = PALETTES.find((palette) => palette.id === config.paperPreset);
    const accentPalette =
      Array.isArray(accentColors) && accentColors.length >= 5
        ? accentColors.slice(0, 5)
        : ACCENT_FALLBACK_COLORS;
    const accentIndex = Math.max(0, Math.min(4, Math.trunc(Number(config.paperAccent) || 0)));
    const swatches = PALETTES.map((palette) => {
      const active = config.paperPreset === palette.id;
      const special =
        palette.type === 'auto'
          ? ' is-auto'
          : palette.type === 'blur'
            ? ' is-blur'
            : '';
      const style =
        palette.type === 'solid'
          ? ` style="--swatch-paper:${palette.paper};--swatch-ink:${palette.ink}"`
          : '';
      const title =
        palette.type === 'auto'
          ? `${palette.name} · 从画面自动提取 5 个强调色`
          : palette.type === 'blur'
            ? `${palette.name} · 用虚化的画面色彩作为${isBoard ? '背景板' : '纸面'}`
            : `${palette.name} · ${palette.paper}`;
      return `
        <button type="button" class="palette-option${active ? ' is-active' : ''}" data-action="palette" data-value="${palette.id}" aria-pressed="${active}" title="${esc(title)}">
          <span class="palette-dot${special}"${style}>Aa</span>
          <span class="palette-label">${esc(palette.name)}</span>
        </button>`;
    }).join('');
    paperControls = `
      <div class="field-row palette-heading">
        <label>${isBoard ? '背景配色' : '纸张配色'}</label>
        <span class="value">${esc(activePaper?.name || '自定义')}</span>
      </div>
      <div class="palette-grid">${swatches}</div>
      ${
        activePaper?.type === 'auto'
          ? `<div class="accent-menu">
              <div class="accent-menu-head">
                <span>自动取色 · 强调色</span>
                <small>第 ${accentIndex + 1} / 5 色</small>
              </div>
              <div class="accent-swatches">
                ${accentPalette
                  .map(
                    (color, index) =>
                      `<button type="button" class="accent-swatch${index === accentIndex ? ' is-active' : ''}" data-action="paper-accent" data-value="${index}" aria-pressed="${index === accentIndex}" title="强调色 ${index + 1} · ${esc(color)}" style="--accent-color:${esc(color)}">Aa</button>`,
                  )
                  .join('')}
              </div>
              <p class="help">自动取色取自当前画面；批量导出时分别取色。</p>
              ${isVideo ? videoPaperAutoColorFix(config) : ''}
            </div>`
          : activePaper?.type === 'blur'
            ? `<div class="paper-blur-control">${paperBlurControlsHtml(config, {
                videoFix: isVideo ? videoPaperAutoColorFix(config, 'blur') : '',
              })}</div>`
            : ''
      }
      <div class="custom-color-row">
        ${colorSwatchButton({ id: 'paperColorInput', target: 'paper', color: config.paperColor, label: '自定义纸张底色' })}
        <div class="custom-color-info">
          <span>自定义纯色底 · ${inkFollowPaper ? '文字自动反色' : '文字颜色固定'}</span>
          <code>${esc(config.paperColor)}</code>
        </div>
      </div>`;
  }

  let frameColorControls = '';
  if (config.style === 'frame' && config.frame?.kind === 'full') {
    const frame = config.frame || {};
    const colorMode = ['uniform', 'info', 'all'].includes(frame.borderColorMode)
      ? frame.borderColorMode
      : 'uniform';
    const fallback = normalizeHex(config.paperColor, '#F3EEE4');
    const infoBlur = frame.infoColor === 'blur';
    const infoColor = infoBlur
      ? fallback
      : normalizeHex(frame.infoColor || fallback, fallback);
    const sideLabels = { top: '上边', right: '右边', bottom: '下边', left: '左边' };
    const sideRows = ['top', 'right', 'bottom', 'left']
      .map((side) => {
        const raw = frame.sideColors?.[side];
        const isBlur = raw === 'blur';
        const color = isBlur ? fallback : normalizeHex(raw || fallback, fallback);
        return `<div class="frame-side-color-row${isBlur ? ' is-blur' : ''}">
          <span class="frame-side-color-label">${sideLabels[side]}</span>
          ${colorSwatchButton({
            id: `frameSideColorInput-${side}`,
            target: 'frame-side',
            color,
            label: `${sideLabels[side]}边框颜色`,
            extra: `data-color-side="${side}"${isBlur ? ' data-blur-active="true"' : ''}`,
          })}
          <code>${isBlur ? '虚化渐变' : esc(color.toUpperCase())}</code>
          <button type="button" class="frame-blur-toggle${isBlur ? ' is-active' : ''}" data-action="frame-color-blur" data-value="${side}" aria-pressed="${isBlur}" title="使用虚化渐变">虚化</button>
        </div>`;
      })
      .join('');
    const anyBlur =
      (colorMode === 'info' && infoBlur) ||
      (colorMode === 'all' && ['top', 'right', 'bottom', 'left'].some((side) => frame.sideColors?.[side] === 'blur'));
    frameColorControls = `
      <div class="frame-color-block">
        <div class="field-row palette-heading">
          <label>边框颜色分离</label>
          <span class="value">${
            colorMode === 'uniform'
              ? '四边同色'
              : colorMode === 'info'
                ? '信息侧与其他边分离'
                : '四边颜色各自独立'
          }</span>
        </div>
        ${seg(
          'three',
          [
            segButton('四边同色', 'frame-color-mode', 'uniform', colorMode === 'uniform'),
            segButton('信息侧分离', 'frame-color-mode', 'info', colorMode === 'info'),
            segButton('四边分离', 'frame-color-mode', 'all', colorMode === 'all'),
          ].join(''),
        )}
        ${
          colorMode === 'info'
            ? `<div class="custom-color-row frame-color-row${infoBlur ? ' is-blur' : ''}">
                ${colorSwatchButton({
                  id: 'frameInfoColorInput',
                  target: 'frame-info',
                  color: infoColor,
                  label: '信息侧边框颜色',
                  extra: infoBlur ? 'data-blur-active="true"' : '',
                })}
                <div class="custom-color-info">
                  <span>信息侧边框</span>
                  <code>${infoBlur ? '虚化渐变' : esc(infoColor.toUpperCase())}</code>
                </div>
                <button type="button" class="frame-blur-toggle${infoBlur ? ' is-active' : ''}" data-action="frame-color-blur" data-value="info" aria-pressed="${infoBlur}" title="使用虚化渐变">虚化渐变</button>
              </div>`
            : ''
        }
        ${colorMode === 'all' ? `<div class="frame-side-colors">${sideRows}</div>` : ''}
        ${anyBlur ? '<p class="help frame-blur-hint">虚化渐变使用纸张虚化参数。</p>' : ''}
        ${
          anyBlur && config.paperPreset !== 'blur'
            ? `<div class="frame-blur-settings">${paperBlurControlsHtml(config)}</div>`
            : ''
        }
      </div>`;
  }

  return `
    <div class="panel-section" data-section="type">
      <div class="section-head">
        <span class="section-num">05</span>
        <h3>外观与配色</h3>
        <span class="section-hint">${esc(selectedName)} · ${esc(fontHintSuffix)}</span>
      </div>
      <div class="font-grid">${builtinCards}</div>
      ${customRows ? `<div class="font-custom-list">${customRows}</div>` : ''}
      ${uploadBlock}
      ${colorControls}
      ${paperControls}
      ${frameColorControls}
    </div>`;
}

/* ------------------------------------------------------------------ */
/* 06 · Output                                                         */
/* ------------------------------------------------------------------ */

function videoOutputResolution(meta, config, compOverride = null) {
  if (!meta || !Number(meta.width) || !Number(meta.height)) return null;
  try {
    const comp = compOverride || getComposition(meta, config);
    return resolveVideoOutputResolution(comp.canvasW, comp.canvasH, config.output);
  } catch {
    return null;
  }
}

function maskOnlyOption(config) {
  return `
    <div class="export-meta mask-only-export">
      <label class="meta-check">
        <input type="checkbox" id="maskOnlyInput"${config.output.maskOnly ? ' checked' : ''}>
        <span class="meta-check-box">${icon('check', 11)}</span>
        <span class="meta-check-text">
          <b>仅导出水印遮罩</b>
          <em>导出为仅包含水印与装饰元素的图片，帧图片位置挖空（视频取第一帧）</em>
        </span>
      </label>
    </div>`;
}

function maskOutputResolution(meta, config, compOverride = null) {
  if (!meta || !Number(meta.width) || !Number(meta.height)) return null;
  const comp = compOverride || getComposition(meta, config);
  return { width: comp.canvasW, height: comp.canvasH };
}

function outputSection(
  config,
  sourceFormat = '',
  ready = false,
  { isVideo = false, meta = null, hevcAvailable = false, videoPlan = null, previewComp = null } = {},
) {
  const quality = formatSettingValue('quality', config.output.quality);
  const maskOnly = config.output.maskOnly === true;

  if (isVideo) {
    const videoCodec = config.output.videoCodec === 'hevc' ? 'hevc' : 'h264';
    const codecLabel = videoCodec === 'hevc' ? 'H.265' : 'H.264';
    const resolutionMode = normalizeVideoResolution(config.output.videoResolution);
    const resolutionLabel = videoResolutionLabel(resolutionMode);
    const videoLongEdge = Number(config.output.videoLongEdge) || 1920;
    const bitrate = Math.min(
      VIDEO_BITRATE_MAX,
      Math.max(VIDEO_BITRATE_MIN, Number(config.output.videoBitrate) || 12),
    );
    const bitrateBps = Math.round(bitrate * 1_000_000);
    const resolution = videoOutputResolution(meta, config, previewComp);
    const resolutionText = resolution
      ? `${resolution.width} × ${resolution.height}`
      : '读取中…';
    const maskResolution = maskOutputResolution(meta, config, previewComp);
    const maskResolutionText = maskResolution
      ? `${maskResolution.width} × ${maskResolution.height}`
      : '读取中…';
    const planApplies = Boolean(
      resolution &&
        videoPlan &&
        videoPlan.targetWidth === resolution.width &&
        videoPlan.targetHeight === resolution.height &&
        videoPlan.requestedVideoCodec === videoCodec &&
        Number(videoPlan.requestedBitrate) === bitrateBps,
    );
    let actualResolutionText = '检测中…';
    if (planApplies) {
      if (videoPlan.status === 'ready' && videoPlan.supported) {
        actualResolutionText = `${videoPlan.videoCodec === 'hevc' ? 'H.265' : 'H.264'} · ${videoPlan.width} × ${videoPlan.height}`;
      } else if (videoPlan.status === 'error' || videoPlan.supported === false) {
        actualResolutionText = '当前编码器不可用';
      }
    }
    const codecButtons = [
      segButton('H.264', 'video-codec', 'h264', videoCodec === 'h264'),
      segButton('H.265', 'video-codec', 'hevc', videoCodec === 'hevc', hevcAvailable ? '' : 'disabled'),
    ].join('');
    const codecHelp =
      hevcAvailable === null || hevcAvailable === undefined
        ? '正在检测当前设备是否支持 H.265 (HEVC) 编码…'
        : hevcAvailable
          ? 'H.265 (HEVC) 压缩效率更高，但兼容性和编码速度取决于设备硬件。'
          : videoCodec === 'hevc'
            ? '当前设备未检测到 H.265 (HEVC) 编码器，导出时会自动改用 H.264。'
            : '当前设备未检测到 H.265 (HEVC) 编码器，H.265 暂不可用。';

    const videoBody = maskOnly
      ? `
        <div class="field-row">
          <label>输出格式</label>
          <span class="value">PNG</span>
        </div>
        <div class="field-row">
          <label>输出内容</label>
          <span class="value">视频第 1 帧</span>
        </div>
        <div class="field-row">
          <label>遮罩分辨率</label>
          <span class="value" data-video-resolution>${maskResolutionText}</span>
        </div>
        <p class="help">仅保留第 1 帧上的水印与装饰元素；原画面区域完全透明，背景板的圆角与阴影保留。不编码音频。</p>`
      : `
        <div class="field-row">
          <label>编码器</label>
          <span class="value">${codecLabel}</span>
        </div>
        ${seg('two', codecButtons)}
        <p class="help">${codecHelp}</p>
        <div class="field-row custom-select-row">
          <label for="videoResolutionTrigger">视频分辨率</label>
          <button type="button" id="videoResolutionTrigger" class="custom-select-trigger" data-action="video-resolution-menu" aria-haspopup="listbox" aria-expanded="false">
            <span>${esc(resolutionLabel)}</span>
            <span class="custom-select-caret">${icon('chevronDown', 14)}</span>
          </button>
        </div>
        ${
          resolutionMode === 'custom'
            ? `<div class="field-row">
                <label for="videoLongEdgeInput">自定义长边</label>
                <span class="value" data-value-for="output.videoLongEdge">${formatSettingValue('px', videoLongEdge)}</span>
              </div>
              <input id="videoLongEdgeInput" class="video-long-edge-input" type="number" min="240" max="7680" step="10" inputmode="numeric" value="${Math.round(videoLongEdge)}" data-config="output.videoLongEdge" data-format="px" aria-label="视频自定义长边">`
            : ''
        }
        <div class="field-row">
          <label>目标分辨率</label>
          <span class="value" data-video-resolution>${resolutionText}</span>
        </div>
        <div class="field-row">
          <label>实际输出</label>
          <span class="value" data-video-actual-resolution>${actualResolutionText}</span>
        </div>
        <p class="help">常用档位按短边等比计算，自定义按长边等比计算，不会拉伸画面；实际输出会按所选编码器和设备能力决定，超出上限时自动降低，H.265 不可用时会回退 H.264。</p>
        <div class="field-row">
          <label for="videoBitrateRange">视频码率</label>
          <span class="value" data-value-for="output.videoBitrate">${formatSettingValue('mbps', bitrate)}</span>
        </div>
        ${rangeInput('output.videoBitrate', bitrate, VIDEO_BITRATE_MIN, VIDEO_BITRATE_MAX, 0.5, 'mbps', '视频码率')}
        <p class="help">码率单位为 Mbps。分辨率越高，需要的码率通常越大。</p>`;

    return `
      <div class="panel-section" data-section="output">
        <div class="section-head">
          <span class="section-num">06</span>
          <h3>导出设置</h3>
          <span class="section-hint">${maskOnly ? 'PNG · 首帧遮罩' : `${codecLabel} · ${resolutionLabel} · ${formatSettingValue('mbps', bitrate)}`}</span>
        </div>
        ${maskOnlyOption(config)}
        ${videoBody}
      </div>`;
  }

  const formatLabels = { jpeg: 'JPG', png: 'PNG', webp: 'WebP' };
  const format = config.output.format;
  const formatButtons = [
    ['jpeg', 'JPG'],
    ['png', 'PNG'],
    ['webp', 'WebP'],
  ]
    .map(([value, label]) => segButton(label, 'format', value, format === value))
    .join('');
  const sameFormat = Boolean(ready && sourceFormat && sourceFormat === config.output.format);
  const metadataControls = sameFormat
    ? `
      <div class="export-meta">
        <label class="meta-check">
          <input type="checkbox" id="keepExifInput"${config.output.keepExif ? ' checked' : ''}>
          <span class="meta-check-box">${icon('check', 11)}</span>
          <span class="meta-check-text">
            <b>保留 EXIF 信息</b>
            <em>相机、镜头、曝光参数、时间等</em>
          </span>
        </label>
        <label class="meta-check">
          <input type="checkbox" id="keepGpsInput"${config.output.keepGps ? ' checked' : ''}>
          <span class="meta-check-box">${icon('check', 11)}</span>
          <span class="meta-check-text">
            <b>保留 GPS 位置信息</b>
            <em>单独勾选才会写入，默认关闭</em>
          </span>
        </label>
      </div>
      <p class="help">两项都不勾选时不会写入任何元数据。</p>`
    : `<p class="help">仅同格式图片可保留元数据。</p>`;

  const imageBody = maskOnly
    ? `
      <div class="field-row">
        <label>输出格式</label>
        <span class="value">PNG</span>
      </div>
      <div class="field-row">
        <label>输出内容</label>
        <span class="value">仅水印与装饰元素</span>
      </div>
      <p class="help">原图片区域完全透明；文字、标识、边框，以及背景板的圆角与阴影都会保留。</p>`
    : `
      <div class="field-row">
        <label>输出格式</label>
        <span class="value">${formatLabels[format]}</span>
      </div>
      ${seg('three', formatButtons)}
      <div class="field-row">
        <label for="qualityRange">画质</label>
        <span class="value" data-value-for="output.quality">${format === 'png' ? '无损' : quality}</span>
      </div>
      ${rangeInput('output.quality', config.output.quality, 0.7, 1, 0.01, 'quality', '导出画质', format === 'png')}
      ${metadataControls}`;

  return `
    <div class="panel-section" data-section="output">
      <div class="section-head">
        <span class="section-num">06</span>
        <h3>导出设置</h3>
        <span class="section-hint">${maskOnly ? 'PNG · 透明遮罩' : `${formatLabels[format]} · ${format === 'png' ? '无损' : `${quality}%`}`}</span>
      </div>
      ${maskOnlyOption(config)}
      ${imageBody}
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Assemble the inspector                                              */
/* ------------------------------------------------------------------ */

/**
 * Build the complete inspector panel. Every dynamic string is escaped here;
 * canvas rendering (not HTML) is the only place EXIF strings reach output
 * pixels.
 */
export function buildInspectorHtml({
  config,
  meta,
  item,
  ready,
  userLogo,
  userFonts,
  customPatternAssets,
  exporting,
  effectiveInk,
  accentColors,
  hevcAvailable,
  videoPlan,
  groupLayouts,
  previewComp,
  mobileTab = 'layout',
  fixedStyleMenuOpen = false,
}) {
  const isOverlay = config.style === 'overlay';
  const isBoard = config.style === 'board';
  const isFixed = config.fixed?.enabled === true;
  const fixedPolicy = isFixed ? fixedStylePolicy(config.fixed.styleId) : null;
  const showLogo = !fixedPolicy || fixedPolicy.allowLogo;
  const isSingle = config.style === 'frame' && config.frame.kind === 'single';
  const isWeighted = config.style === 'frame' && config.frame.kind === 'full' && config.frame.fullMode === 'weighted';
  const isOpposite = config.style === 'frame' && config.frame.kind === 'full' && config.frame.fullMode === 'opposite';
  const fixedStyleMenu = isFixed && fixedStyleMenuOpen === true;
  const isMultiMode = config.layoutMode === 'multi';
  const multiEditing = isMultiMode && Boolean(config.activeLayoutId);
  const multiOverview = isMultiMode && !multiEditing;
  const layoutCount = Array.isArray(config.multiLayouts) ? config.multiLayouts.length : 0;
  const otherFieldUsage = layoutFieldUsage(config);

  const sourceFormat = formatKeyFromMime(meta?.mime || item?.file?.type, item?.name);
  const frameDescription = isSingle
    ? '单边框 · 一侧留边'
    : !isOverlay && isOpposite
      ? '全边框 · 对边等宽'
      : !isOverlay && isWeighted
        ? '全边框 · 信息侧加宽'
        : '全边框 · 四周等宽';
  const overlayDescription = isOverlay ? '直接叠加 · 不加边框' : '直接叠加 · 不占画面';

  const styleOptions = `
    <div class="style-options">
      ${styleCard('frame', config.style === 'frame' && !isFixed, frameDescription)}
      ${styleCard('overlay', isOverlay, overlayDescription)}
      ${styleCard('board', isBoard, isBoard ? '画面居中 · 背景板' : '画面居中 · 圆角 / 阴影')}
      ${styleCard('fixed', isFixed, FIXED_STYLE_DESCRIPTION)}
    </div>`;

  const styleHint = multiOverview
    ? `多版式 · ${layoutCount ? `${layoutCount} 层` : '空'}`
    : multiEditing
      ? `正在编辑 · ${layoutStyleName(config)}`
      : isFixed
        ? '固定式' 
        : isOverlay
          ? '直接叠加'
          : isBoard
            ? '背景板'
            : isSingle
            ? '单边框'
            : isOpposite
              ? '全边框 · 对边等宽'
              : isWeighted
                ? '全边框 · 信息侧加宽'
                : '全边框 · 等宽';

  const mobileTabDefs = [
    ['layout', '版式', 'frame'],
    ['logo', '标识', 'spark'],
    ['elements', '元素', 'sliders'],
    ...(isFixed ? [] : [['position', '位置', 'move'], ['type', '外观', 'pen']]),
    ['output', '导出', 'download'],
  ].filter(([value]) => showLogo || value !== 'logo');
  const mobileTabsHtml = mobileTabDefs
    .map(
      ([value, label, iconName]) => {
        const blocked = multiOverview && value !== 'layout';
        const active = value === (multiOverview ? 'layout' : mobileTab);
        return `
        <button type="button" class="mobile-tab${active ? ' is-active' : ''}${blocked ? ' is-disabled' : ''}" role="tab" data-action="mobile-tab" data-value="${value}" aria-selected="${active}"${blocked ? ' disabled' : ''}>
          ${icon(iconName, 15)}
          <span>${label}</span>
        </button>`;
      },
    )
    .join('');

  if (fixedStyleMenu) {
    return `
      <div class="mobile-sheet-head">
        <div class="mobile-sheet-row">
          <div class="mobile-sheet-title">
            <span class="eyebrow">WATERMARK</span>
            <b>水印设计</b>
          </div>
          <div class="mobile-sheet-actions">
            <button type="button" class="icon-btn" data-action="undo" title="撤销" aria-label="撤销">${icon('undo', 17)}</button>
            <button type="button" class="icon-btn" data-action="redo" title="重做" aria-label="重做">${icon('redo', 17)}</button>
            <button type="button" class="preset-trigger" data-action="open-presets" title="水印预设：保存与套用" aria-label="水印预设">${icon('archive', 15)}<span>预设</span></button>
            <button type="button" class="icon-btn" data-action="reset" title="恢复默认样式" aria-label="恢复默认样式">${icon('reset', 17)}</button>
            <button type="button" class="icon-btn" data-action="close-inspector" title="完成设置" aria-label="完成设置">${icon('check', 17)}</button>
          </div>
        </div>
      </div>
      <div class="inspector-head">
        <div class="inspector-title">
          <div class="eyebrow">WATERMARK</div>
          <h2>水印设计</h2>
        </div>
        <div class="inspector-head-actions">
          <button type="button" class="icon-btn" data-action="undo" title="撤销" aria-label="撤销">${icon('undo', 17)}</button>
          <button type="button" class="icon-btn" data-action="redo" title="重做" aria-label="重做">${icon('redo', 17)}</button>
          <button type="button" class="preset-trigger" data-action="open-presets" title="水印预设：保存与套用" aria-label="水印预设">${icon('archive', 15)}<span>预设</span></button>
          <button type="button" class="icon-btn" data-action="reset" title="恢复默认样式" aria-label="恢复默认样式">${icon('reset', 17)}</button>
          <button type="button" class="icon-btn inspector-close" data-action="close-inspector" title="关闭设置" aria-label="关闭设置">${icon('x', 17)}</button>
        </div>
      </div>
      <div class="inspector-scroll fixed-style-menu-scroll">${fixedStyleMenuHtml(config)}</div>`;
  }

  return `
    <div class="mobile-sheet-head">
      <div class="mobile-sheet-row">
        <div class="mobile-sheet-title">
          <span class="eyebrow">WATERMARK</span>
          <b>水印设计</b>
        </div>
        <div class="mobile-sheet-actions">
          <button type="button" class="icon-btn" data-action="undo" title="撤销" aria-label="撤销">${icon('undo', 17)}</button>
          <button type="button" class="icon-btn" data-action="redo" title="重做" aria-label="重做">${icon('redo', 17)}</button>
          <button type="button" class="preset-trigger" data-action="open-presets" title="水印预设：保存与套用" aria-label="水印预设">${icon('archive', 15)}<span>预设</span></button>
          <button type="button" class="icon-btn" data-action="reset" title="恢复默认样式" aria-label="恢复默认样式">${icon('reset', 17)}</button>
          <button type="button" class="icon-btn" data-action="close-inspector" title="完成设置" aria-label="完成设置">${icon('check', 17)}</button>
        </div>
      </div>
    </div>
    <div class="mobile-tabs" role="tablist" aria-label="水印设置分类">${mobileTabsHtml}</div>
    <div class="inspector-head">
      <div class="inspector-title">
        <div class="eyebrow">WATERMARK</div>
        <h2>水印设计</h2>
      </div>
      <div class="inspector-head-actions">
        <button type="button" class="icon-btn" data-action="undo" title="撤销" aria-label="撤销">${icon('undo', 17)}</button>
        <button type="button" class="icon-btn" data-action="redo" title="重做" aria-label="重做">${icon('redo', 17)}</button>
        <button type="button" class="preset-trigger" data-action="open-presets" title="水印预设：保存与套用" aria-label="水印预设">${icon('archive', 15)}<span>预设</span></button>
        <button type="button" class="icon-btn" data-action="reset" title="恢复默认样式" aria-label="恢复默认样式">${icon('reset', 17)}</button>
        <button type="button" class="icon-btn inspector-close" data-action="close-inspector" title="关闭设置" aria-label="关闭设置">${icon('x', 17)}</button>
      </div>
    </div>
    <nav class="inspector-jump" aria-label="设置分区">
      <button type="button" data-action="jump-section" data-value="layout">版式</button>
      ${showLogo ? '<button type="button" data-action="jump-section" data-value="logo">标识</button>' : ''}
      <button type="button" data-action="jump-section" data-value="elements">元素</button>
      ${isFixed ? '' : '<button type="button" data-action="jump-section" data-value="position">位置</button><button type="button" data-action="jump-section" data-value="type">外观</button>'}
      <button type="button" data-action="jump-section" data-value="output">导出</button>
    </nav>
    <div class="inspector-scroll">
      <div class="panel-section" data-section="layout">
        ${
          multiEditing
            ? `<div class="section-head layout-edit-head">
                 <button type="button" class="layout-edit-back" data-action="layout-back" title="返回版式列表" aria-label="返回版式列表">${icon('chevronLeft', 16)}</button>
                 <span class="section-num">01</span>
                 <div class="layout-edit-title">
                   <h3>版式</h3>
                   <span class="layout-edit-style">${esc(layoutStyleName(config))}</span>
                 </div>
                 <button type="button" class="row-remove layout-edit-delete" data-action="layout-delete" data-value="${esc(config.activeLayoutId)}" title="删除这个版式" aria-label="删除当前版式">${icon('trash', 14)}</button>
               </div>`
            : `<div class="section-head">
                 <span class="section-num">01</span>
                 <h3>版式</h3>
                 <span class="section-hint">${esc(styleHint)}</span>
               </div>`
        }
        ${
          multiEditing
            ? layoutSection(config, accentColors)
            : `${layoutModeSwitchHtml(config)}
               ${
                 multiOverview
                   ? multiLayoutListHtml(config)
                   : `${styleOptions}${layoutSection(config, accentColors)}`
               }`
        }
      </div>
      ${showLogo ? logoSection(config, meta, item, ready, userLogo, userFonts, effectiveInk, otherFieldUsage.logo) : ''}
      ${elementsSection(config, meta, ready, customPatternAssets, otherFieldUsage)}
      ${isFixed ? '' : positionSection(config, meta, groupLayouts)}
      ${isFixed ? '' : fontSection(config, userFonts, effectiveInk, accentColors, item?.kind === 'video')}
      ${outputSection(config, sourceFormat, ready, {
        isVideo: item?.kind === 'video',
        meta,
        hevcAvailable,
        videoPlan,
        previewComp,
      })}
    </div>
    <div class="inspector-foot">
      <button type="button" class="btn-export-current" data-action="export-current"${!ready || exporting ? ' disabled' : ''}>
        ${icon('download', 16)}
        <span>${exporting ? '正在导出…' : '导出当前素材'}</span>
      </button>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Modals: add extra fields & per-field typography                     */
/* ------------------------------------------------------------------ */

function modalCloseButton() {
  return `<button type="button" class="icon-btn" data-action="close-modal" aria-label="关闭" title="关闭">${icon('x', 18)}</button>`;
}

export function buildAddFieldModalHtml({ candidates, addedIds }) {
  const added = addedIds instanceof Set ? addedIds : new Set(addedIds || []);
  const presets = Array.isArray(candidates?.presets) ? candidates.presets : [];
  const system = Array.isArray(candidates?.system) ? candidates.system : [];
  const imageFields = Array.isArray(candidates?.imageFields) ? candidates.imageFields : [];

  const renderCandidate = (candidate) => {
    const isAdded = added.has(candidate.id);
    const search =
      `${candidate.label} ${candidate.key} ${candidate.value || ''} ${candidate.source}`.toLowerCase();
    return `
      <button type="button" class="add-field-row${isAdded ? ' is-added' : ''}" data-action="add-extra-field" data-id="${esc(candidate.id)}" data-source="${esc(candidate.source)}" data-key="${esc(candidate.key)}" data-label="${esc(candidate.label)}" data-group="${candidate.group}" data-search="${esc(search)}"${isAdded ? ' disabled' : ''}>
        <span class="add-field-check">${isAdded ? icon('check', 11) : icon('plus', 13)}</span>
        <span class="add-field-text">
          <b>${esc(candidate.label)}</b>
          <em>${candidate.available ? esc(candidate.value) : '当前素材没有 · 之后有则自动显示'}</em>
        </span>
        <span class="add-field-source">${candidate.source === 'makerNotes' ? 'MakerNote' : candidate.source === 'system' ? '图片' : 'EXIF'}</span>
      </button>`;
  };

  const group = (title, description, items) => {
    if (!items.length) return '';
    return `
      <section class="add-field-group" data-add-group>
        <div class="add-field-group-head">
          <h4>${esc(title)}</h4>
          <span>${items.length}</span>
        </div>
        <p class="add-field-group-note">${esc(description)}</p>
        <div class="add-field-list">${items.map(renderCandidate).join('')}</div>
      </section>`;
  };

  const body = `
    ${group(
      '预设字段',
      '这些常用字段始终可选。当前素材缺少时也可以先加入模板，之后遇到包含它们的文件会自动显示。',
      presets,
    )}
    ${group(
      '这个文件读取到的全部 EXIF 字段',
      '已与上方预设字段以及五个基础字段去重。标签名就是原始字段名本身，包含厂商私有 MakerNote 字段，方便继续添加更多信息。',
      imageFields,
    )}
    ${group(
      '非 EXIF 图片信息',
      '由当前文件本身计算得出，不依赖 EXIF：尺寸、像素量、文件名、格式等。',
      system,
    )}
    <div class="add-field-empty" data-add-empty hidden>没有找到匹配的字段，换个关键词试试。</div>`;

  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="addFieldModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">EXTRA EXIF FIELDS</div>
            <h2 id="addFieldModalTitle">添加 EXIF 字段</h2>
            <p>选择要加入水印的字段；缺少的字段会自动跳过。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body add-field-body">
          <div class="add-field-search">
            ${icon('search', 16)}
            <input id="addFieldSearch" class="text-input" type="search" placeholder="搜索字段，支持字段名、标签与值" autocomplete="off" spellcheck="false" data-autofocus aria-label="搜索可选字段">
          </div>
          ${body}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">选择后点击「完成」才会加入水印；点击叉号会丢弃本次选择；最多可添加 24 个附加字段。GPS 字段同样会以原始字段名列出，是否加入水印由你决定；导出 JPG 时另有两个复选框。</span>
          <button type="button" class="btn btn-quiet" data-action="add-field-confirm">完成</button>
        </div>
      </div>
    </div>`;
}

export function fieldFontPreviewFamily(fontId, userFonts = []) {
  if (typeof fontId === 'string' && fontId.startsWith('logo:')) {
    return resolveLogoFontFamily(fontId.slice(5), userFonts);
  }
  return resolveFontFamilies(fontId, userFonts).sans;
}

function fontPickerOption(value, label, family, active) {
  const stack = String(family || '').replace(/"/g, "'");
  return `
    <button type="button" class="font-picker-option${active ? ' is-active' : ''}" data-action="pick-font" data-value="${esc(value)}" aria-pressed="${active}" title="使用字体：${esc(label)}">
      <span class="font-picker-option-name" style="font-family:${esc(stack)}">${esc(label)}</span>
      <span class="font-picker-check">${icon('check', 12)}</span>
    </button>`;
}

function fontPickerSection(title, content) {
  if (!content) return '';
  return `
    <section class="font-picker-section">
      <h3 class="font-picker-section-title">${esc(title)}</h3>
      <div class="font-picker-list">${content}</div>
    </section>`;
}

function fontPickerSeriesRows(fonts, isLogo, current) {
  const series = new Map();
  for (const font of fonts) {
    if (!font.series) continue;
    if (!series.has(font.series)) {
      series.set(font.series, { label: font.seriesLabel || font.series, fonts: [] });
    }
    series.get(font.series).fonts.push(font);
  }
  return [...series.entries()]
    .map(([seriesId, entry]) => {
      const representative =
        entry.fonts.find(
          (font) =>
            font.styleLabel === (seriesId.startsWith('ark') ? 'Monospaced' : 'Classic (Regular)'),
        ) || entry.fonts[0];
      const valueFor = (font) => (isLogo ? font.id : `logo:${font.id}`);
      const activeFont = entry.fonts.find((font) => valueFor(font) === current);
      const open = Boolean(activeFont);
      const meta = activeFont ? activeFont.styleLabel : `${entry.fonts.length} 种样式`;
      const styleOptions = entry.fonts
        .map((font) =>
          fontPickerOption(
            valueFor(font),
            font.styleLabel || font.name,
            font.family,
            valueFor(font) === current,
          ),
        )
        .join('');
      return `
        <div class="font-series${activeFont ? ' has-active' : ''}">
          <button type="button" class="font-series-toggle" data-action="toggle-font-series" data-value="${esc(seriesId)}" aria-expanded="${open}">
            <span class="font-series-main">
              <span class="font-series-name" style="font-family:${esc(representative.family.replace(/"/g, "'"))}">${esc(entry.label)}</span>
              <span class="font-series-meta">${esc(meta)}</span>
            </span>
            <span class="font-series-chevron">${icon('chevronRight', 16)}</span>
          </button>
          <div class="font-series-options${open ? ' is-open' : ''}"${open ? '' : ' inert'}>
            <div class="font-series-options-inner">${styleOptions}</div>
          </div>
        </div>`;
    })
    .join('');
}

/**
 * Custom font chooser shared by the text-logo panel and the field-style modal.
 * Every option renders its own name in that font; grouped sections replace the
 * browser-native select so names and previews are visible together.
 */
export function buildFontPickerModalHtml({ target = 'logo', current = '', userFonts = [] } = {}) {
  const isLogo = target === 'logo';
  const fonts = Array.isArray(userFonts) ? userFonts : [];
  const sections = [];

  sections.push(
    fontPickerSection(
      '基础字体',
      BUILTIN_FONTS.map((font) =>
        fontPickerOption(font.id, font.name, font.sans, current === font.id),
      ).join(''),
    ),
  );

  const logoGroups = [
    ['chinese-calligraphy', '中文书法字体'],
    ['english-calligraphy', '英文书法字体'],
    ['hardware', '硬件仿真字体'],
  ];
  for (const [category, title] of logoGroups) {
    const list = TEXT_LOGO_FONTS.filter((font) => font.category === category);
    const content =
      category === 'hardware'
        ? fontPickerSeriesRows(list, isLogo, current)
        : list
            .map((font) => {
              const value = isLogo ? font.id : `logo:${font.id}`;
              return fontPickerOption(value, font.name, font.family, current === value);
            })
            .join('');
    sections.push(fontPickerSection(title, content));
  }

  if (fonts.length) {
    const content = fonts
      .map((font) => {
        const value = `user:${font.id}`;
        const family = isLogo
          ? resolveLogoFontFamily(value, fonts)
          : resolveFontFamilies(value, fonts).sans;
        return fontPickerOption(value, font.name, family, current === value);
      })
      .join('');
    sections.push(fontPickerSection('本地上传字体', content));
  }

  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal font-picker-modal" role="dialog" aria-modal="true" aria-labelledby="fontPickerTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">FONT</div>
            <h2 id="fontPickerTitle">${isLogo ? '选择标识字体' : '选择字体'}</h2>
            <p>每个字体名称都会直接用对应字体显示，方便同时比较字形效果。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body font-picker-body">${sections.join('')}</div>
        <div class="modal-footer modal-footer-end">
          <button type="button" class="btn btn-quiet" data-action="close-modal">完成</button>
        </div>
      </div>
    </div>`;
}

export function fieldFontName(fontId, userFonts = []) {
  if (typeof fontId !== 'string') return '默认搭配';
  if (fontId.startsWith('user:')) {
    const id = fontId.slice(5);
    return (Array.isArray(userFonts) ? userFonts : []).find((font) => font.id === id)?.name || '本地字体';
  }
  if (fontId.startsWith('logo:')) {
    const id = fontId.slice(5);
    return TEXT_LOGO_FONTS.find((font) => font.id === id)?.name || '书法字体';
  }
  return BUILTIN_FONTS.find((font) => font.id === fontId)?.name || '默认搭配';
}

function verticalPositionControl({ id, action, label, value, enabled }) {
  const percent = Math.round(Number.isFinite(Number(value)) ? Number(value) : 50);
  const button = (text, next) =>
    segButton(
      text,
      action,
      String(next),
      Math.abs(percent - next) < 0.5,
    );
  return `
    <div class="field-style-block" id="${id}"${enabled ? '' : ' hidden'}>
      <div class="field-style-label"><span>${esc(label)}</span><span class="value" data-vertical-value="${id}">${percent}%</span></div>
      ${seg('three', [button('上', 0), button('中', 50), button('下', 100)].join(''))}
      <input id="${id}Input" type="range" min="0" max="100" step="1" value="${percent}" aria-label="${esc(label)}">
      <div class="field-style-scale"><span>上 0%</span><span>中 50%</span><span>下 100%</span></div>
    </div>`;
}

function gpsLevelPickerHtml(gps) {
  if (!gps) return '';
  const settings = gps.settings || {};
  const selected = new Set(Array.isArray(settings.levels) ? settings.levels : []);
  const options = [];
  for (const level of GPS_COARSE_LEVELS) {
    const active = selected.has(level.id);
    options.push(`
      <label class="meta-check gps-level-check">
        <input type="checkbox" data-gps-level="${level.id}"${active ? ' checked' : ''}>
        <span class="meta-check-box">${icon('check', 11)}</span>
        <span class="meta-check-text"><b>${esc(level.label)}</b></span>
      </label>`);
    if (!active) break;
  }
  return `
    <div class="gps-level-picker">
      <div class="field-style-label">
        <span>显示层级</span>
        <span class="value">随预设保存</span>
      </div>
      <div class="gps-level-options">${options.join('')}</div>
      <p class="help">国家在上方单独勾选；省、市、区县、街道按顺序勾选，勾选上一级才会显示下一级，取消上一级会同时取消后面的层级。</p>
    </div>`;
}

function gpsProviderSettingsHtml(gps) {
  if (!gps) return '';
  const settings = gps.settings || {};
  const provider = gpsProviderById(settings.provider) || GPS_PROVIDERS[0];
  const keyButton = provider.requiresKey
    ? `<button type="button" class="btn btn-quiet gps-key-button${gps.keySet ? ' is-configured' : ''}" data-action="open-gps-api-key">${gps.keySet ? '已设置 API KEY' : '设置 API KEY'}</button>`
    : '';
  const links = [];
  if (provider.officialUrl) {
    links.push(
      `<button type="button" class="link-button" data-action="open-gps-url" data-url="${esc(provider.officialUrl)}">官方地址</button>`,
    );
  }
  if (provider.docsUrl && provider.docsUrl !== provider.officialUrl) {
    links.push(
      `<button type="button" class="link-button" data-action="open-gps-url" data-url="${esc(provider.docsUrl)}">接口文档</button>`,
    );
  }
  return `
    <div class="field-style-block gps-provider-block" id="gpsProviderBlock">
      <div class="field-style-label">
        <span>地图接口</span>
        <span class="value">${provider.requiresKey ? (gps.keySet ? 'KEY 已配置' : '需要 KEY') : esc(provider.scope)}</span>
      </div>
      <div class="gps-provider-row">
        <button type="button" class="btn btn-quiet gps-provider-button" data-action="open-gps-provider" aria-haspopup="dialog">
          <span class="gps-provider-button-label">${esc(provider.name)}</span>
          <span class="gps-provider-chevron">${icon('chevronDown', 15)}</span>
        </button>
        ${keyButton}
      </div>
      <p class="help">${esc(provider.note || '')}</p>
      <div class="gps-provider-links">${links.join('')}</div>
      <p class="help gps-provider-status${gps.statusIsError ? ' is-error' : ''}" data-gps-status>${esc(gps.statusText || '')}</p>
    </div>`;
}

export function buildGpsProviderModalHtml({ current = '' } = {}) {
  const rows = GPS_PROVIDERS.map(
    (provider) => `
      <button type="button" class="add-field-row${provider.id === current ? ' is-added' : ''}" data-action="pick-gps-provider" data-value="${provider.id}" aria-pressed="${provider.id === current}">
        <span class="add-field-check">${provider.id === current ? icon('check', 11) : icon('chevronRight', 13)}</span>
        <span class="add-field-text">
          <b>${esc(provider.name)}</b>
          <em>${esc(provider.scope)} · ${provider.requiresKey ? '需要 API KEY' : '无需 API KEY'}</em>
        </span>
        <span class="add-field-source">${provider.requiresKey ? 'KEY' : 'FREE'}</span>
      </button>`,
  ).join('');
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="gpsProviderTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">MAP PROVIDER</div>
            <h2 id="gpsProviderTitle">选择地图接口</h2>
            <p>选择用于解析照片位置的逆地理编码服务。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body">
          <div class="gps-provider-list">${rows}</div>
        </div>
        <div class="modal-footer modal-footer-end">
          <button type="button" class="btn btn-quiet" data-action="close-modal">完成</button>
        </div>
      </div>
    </div>`;
}

export function buildMediaSourceModalHtml() {
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="mediaSourceTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">IMPORT SOURCE</div>
            <h2 id="mediaSourceTitle">选择打开方式</h2>
            <p>部分手机相册会移除照片的部分元数据，如需保留这些元数据，可尝试使用文件管理器进行上传，或改用APP。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body">
          <div class="media-source-options">
            <button type="button" class="media-source-option" data-action="pick-media-source" data-value="gallery">
              <span class="media-source-icon">${icon('images', 22)}</span>
              <span class="media-source-text">
                <b>相册图库</b>
                <em>用系统相册选择图片，部分系统可能移除部分元数据。</em>
              </span>
            </button>
            <button type="button" class="media-source-option" data-action="pick-media-source" data-value="files">
              <span class="media-source-icon">${icon('folder', 22)}</span>
              <span class="media-source-text">
                <b>文件管理器</b>
                <em>打开原始文件，尽量保留照片中的元数据。</em>
              </span>
            </button>
          </div>
        </div>
        <div class="modal-footer modal-footer-end">
          <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
        </div>
      </div>
    </div>`;
}

function gpsSettingsBlockHtml(gps) {
  if (!gps) return '';
  const settings = gps.settings || {};
  const mode = settings.displayMode || 'coordinates';
  const modeButtons = GPS_DISPLAY_MODES.map((entry) =>
    segButton(entry.label, 'gps-display-mode', entry.id, mode === entry.id),
  ).join('');
  const nonCoordinate = mode !== 'coordinates';
  const showSeparator = nonCoordinate;
  const separator = settings.separator || 'space';
  const separatorButtons = GPS_SEPARATORS.map((entry) =>
    segButton(entry.label, 'gps-separator', entry.id, separator === entry.id),
  ).join('');
  return `
    <div class="field-style-block gps-settings-block">
      <div class="field-style-label">
        <span>GPS 显示方式</span>
        <span class="value">随预设保存</span>
      </div>
      ${seg('three gps-display-mode-seg', modeButtons)}
      <p class="help">默认显示经纬度坐标；粗略位置可勾选省、市、区县、街道等显示层级，由地图接口自动解析；细致位置解析更完整的地址。两种地址模式都可选择是否显示国家。</p>
      ${
        showSeparator
          ? `<div class="gps-separator-picker">
        <div class="field-style-label">
          <span>地址分隔符</span>
          <span class="value">随预设保存</span>
        </div>
        ${seg('three gps-separator-seg', separatorButtons)}
        <p class="help">作用于国家、省、市、区县、街道等地址片段之间；默认使用空格。</p>
      </div>`
          : ''
      }
      ${
        nonCoordinate
          ? `<label class="meta-check gps-country-check">
        <input type="checkbox" data-gps-country="1"${settings.showCountry === true ? ' checked' : ''}>
        <span class="meta-check-box">${icon('check', 11)}</span>
        <span class="meta-check-text"><b>显示国家</b><em>在地址最前面加入国家名称</em></span>
      </label>`
          : ''
      }
      ${mode === 'coarse' ? gpsLevelPickerHtml(gps) : ''}
      ${nonCoordinate ? gpsProviderSettingsHtml(gps) : ''}
    </div>`;
}

export function buildGpsApiKeyModalHtml({ provider, apiKey = '' }) {
  if (!provider) return '';
  const links = [];
  if (provider.officialUrl) {
    links.push(
      `<button type="button" class="link-button" data-action="open-gps-url" data-url="${esc(provider.officialUrl)}">官方网站</button>`,
    );
  }
  if (provider.keyUrl) {
    links.push(
      `<button type="button" class="link-button" data-action="open-gps-url" data-url="${esc(provider.keyUrl)}">申请 / 管理 API KEY</button>`,
    );
  }
  if (provider.docsUrl && provider.docsUrl !== provider.officialUrl) {
    links.push(
      `<button type="button" class="link-button" data-action="open-gps-url" data-url="${esc(provider.docsUrl)}">接口文档</button>`,
    );
  }
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="gpsApiKeyTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">MAP API KEY</div>
            <h2 id="gpsApiKeyTitle">${esc(provider.name)} · API KEY</h2>
            <p>${provider.requiresKey ? 'API KEY 只保存在本机浏览器中，不会写入预设或导出的图片。' : '这个接口不需要 API KEY，可以直接使用。'}</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body field-style-body">
          <div class="field-style-block">
            <div class="field-style-label">
              <span>${provider.requiresKey ? 'API KEY' : '使用方式'}</span>
              <span class="value">${provider.scope}</span>
            </div>
            ${
              provider.requiresKey
                ? `<div class="field-content-row">
              <input id="gpsApiKeyInput" class="field-text-input" type="password" value="${esc(apiKey)}" placeholder="粘贴 API KEY" autocomplete="off" spellcheck="false" aria-label="${esc(provider.name)} API KEY">
              <button type="button" class="gps-key-visibility" data-action="gps-api-key-toggle" aria-label="显示 API KEY" aria-pressed="false" title="显示 API KEY">${icon('eye', 15)}</button>
              <button type="button" class="btn btn-quiet field-content-reset" data-action="gps-api-key-clear"${apiKey ? '' : ' disabled'}>清除</button>
            </div>`
                : '<p class="help">无需 API KEY。请在字段设置里直接选择这个接口。</p>'
            }
            <p class="help">${esc(provider.note || '')}</p>
            <div class="gps-provider-links">${links.join('')}</div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
          ${
            provider.requiresKey
              ? '<button type="button" class="btn btn-primary" data-action="gps-api-key-save">保存</button>'
              : '<button type="button" class="btn btn-primary" data-action="close-modal">知道了</button>'
          }
        </div>
      </div>
    </div>`;
}

export function buildFieldStyleModalHtml({
  title,
  style,
  content = null,
  verticalEnabled = false,
  globalInk,
  userFonts = [],
  globalFontId = 'mixed',
  dateSeparator = null,
  dateShowDate = null,
  dateShowTime = null,
  modelBrandAuto = null,
  dataOnly = false,
  shutterValueOnly = false,
  gps = null,
}) {
  const shutterRule = shutterValueOnly === true;
  const contentPlaceholder = shutterRule ? '1/200、0.2、2 或 2.5' : '仅当前照片';
  const contentRule = shutterRule
    ? '<p class="help field-content-rule" id="fieldContentRule">只支持 1/200、0.2、2 或 2.5 这类快门值，不能包含单位或其他文字。</p>'
    : '';
  const contentError = shutterRule
    ? '<p class="help field-content-error" data-field-content-error role="alert" hidden>格式不支持，请填写 1/200、0.2、2 或 2.5 这类快门值。</p>'
    : '';
  if (dataOnly) {
    return `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="fieldStyleModalTitle">
          <div class="modal-head">
            <div>
              <div class="eyebrow">FIELD DATA</div>
              <h2 id="fieldStyleModalTitle">${esc(title)} · 数据改写</h2>
              <p>仅对当前照片生效。</p>
            </div>
            ${modalCloseButton()}
          </div>
          <div class="modal-body field-style-body">
            <div class="field-style-block field-content-block">
              <div class="field-style-label">
                <span>数据</span>
                <span class="value" data-field-content-state>${content?.hasOverride ? '当前照片已改写' : '当前照片识别值'}</span>
              </div>
              <div class="field-content-row">
                <input id="fieldContentInput" class="field-text-input" type="text" value="${esc(content?.data || '')}" placeholder="${contentPlaceholder}" maxlength="200" autocomplete="off" spellcheck="false" aria-label="字段显示数据"${shutterRule ? ' aria-describedby="fieldContentRule" aria-invalid="false"' : ''}>
                <button type="button" class="btn btn-quiet field-content-reset" data-action="field-content-reset"${content?.hasOverride ? '' : ' disabled'}>重置</button>
              </div>
              ${contentRule}
              ${contentError}
            </div>
          </div>
          <div class="modal-footer modal-footer-end">
            <button type="button" class="btn btn-primary" data-action="field-style-confirm">完成</button>
          </div>
        </div>
      </div>`;
  }
  const isDateField = typeof dateSeparator === 'string';
  const dateSign = isDateField && dateSeparator ? dateSeparator : '.';
  const size = Number.isFinite(Number(style?.size)) ? Number(style.size) : 1;
  const sizePercent = Math.round(size * 100);
  const opacity = Number.isFinite(Number(style?.opacity))
    ? Math.min(1, Math.max(0, Number(style.opacity)))
    : 1;
  const opacityPercent = Math.round(opacity * 100);
  const vertical = Number.isFinite(Number(style?.vertical))
    ? Math.min(100, Math.max(0, Number(style.vertical)))
    : 50;
  const rawWeight = style?.weight;
  const weight = ['300', '400', '500', '600', '700'].includes(String(rawWeight))
    ? String(rawWeight)
    : 'auto';
  const follow = style?.colorFollow !== false;
  const ink = normalizeHex(
    style?.color || globalInk || '#26231F',
    '#26231F',
  ).toUpperCase();
  const weightOptions = [
    ['auto', '自动', '跟随默认字重'],
    ['300', '细', '300'],
    ['400', '常规', '400'],
    ['500', '中等', '500'],
    ['600', '半粗', '600'],
    ['700', '粗', '700'],
  ];
  const weightButtons = weightOptions
    .map(([value, label, title]) =>
      segButton(label, 'field-weight', value, weight === value, `title="${title}"`),
    )
    .join('');

  const fontFollow = style?.fontFollow !== false;
  const storedFont =
    typeof style?.font === 'string' &&
    /^(?:mixed|sans|serif|mono|logo:[A-Za-z0-9_-]{1,80}|user:[A-Za-z0-9_-]{1,80})$/.test(
      style.font,
    )
      ? style.font
      : null;
  const selectedFont = fontFollow ? globalFontId || 'mixed' : storedFont || globalFontId || 'mixed';
  const availableFonts = Array.isArray(userFonts) ? userFonts : [];
  const fontSelect = `
    <button type="button" id="fieldFontTrigger" class="font-picker-trigger field-font-trigger" data-action="open-font-picker" data-value="field" aria-label="选择字段字体"${fontFollow ? ' disabled' : ''}>
      <span class="font-picker-value" data-field-font-name style="font-family:${esc(fieldFontPreviewFamily(selectedFont, availableFonts))}">${esc(fieldFontName(selectedFont, availableFonts))}</span>
      <span class="font-picker-chevron">${icon('chevronRight', 15)}</span>
    </button>`;

  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="fieldStyleModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">FIELD SETTINGS</div>
            <h2 id="fieldStyleModalTitle">${esc(title)} · 字段设置</h2>
            <p>设置这个字段的显示数据、前后缀与文字样式。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body field-style-body">
          <div class="field-style-block field-content-block">
            <div class="field-style-label">
              <span>数据</span>
              <span class="value" data-field-content-state>${content?.hasOverride ? '当前照片已改写' : '当前照片识别值'}</span>
            </div>
            <div class="field-content-row">
              <input id="fieldContentInput" class="field-text-input" type="text" value="${esc(content?.data || '')}" placeholder="${contentPlaceholder}" maxlength="200" autocomplete="off" spellcheck="false" aria-label="字段显示数据"${shutterRule ? ' aria-describedby="fieldContentRule" aria-invalid="false"' : ''}>
              <button type="button" class="btn btn-quiet field-content-reset" data-action="field-content-reset"${content?.hasOverride ? '' : ' disabled'}>重置</button>
            </div>
            ${contentRule}
            ${contentError}
            <p class="help">这里只填写数据本身，不包含下面的前后缀。数据改写仅对当前照片生效，不会写入预设。</p>
          </div>

          ${gpsSettingsBlockHtml(gps)}

          ${
            typeof modelBrandAuto === 'boolean'
              ? `<div class="field-style-block field-model-brand-block">
            <div class="field-style-label">
              <span>自动添加设备品牌名</span>
              <span class="value">随预设保存</span>
            </div>
            <div class="field-row field-model-brand-row">
              <label for="modelBrandAutoSwitch">启用</label>
              <button id="modelBrandAutoSwitch" type="button" class="setting-switch${modelBrandAuto ? ' is-on' : ''}" data-action="model-brand-auto" role="switch" aria-checked="${modelBrandAuto}" aria-label="自动添加设备品牌名" title="自动添加设备品牌名"><span class="setting-switch-knob"></span></button>
            </div>
            <p class="help">开启后会自动在机型前补上设备品牌；机型中已有品牌名时不重复添加。此开关随预设保存，不属于前缀或后缀。</p>
          </div>`
              : ''
          }

          ${
            isDateField
              ? `<div class="field-style-block field-date-parts-block">
            <div class="field-style-label">
              <span>显示内容</span>
              <span class="value">随预设保存</span>
            </div>
            <div class="field-date-parts">
              <label class="meta-check">
                <input type="checkbox" id="dateShowDateInput"${dateShowDate !== false ? ' checked' : ''}>
                <span class="meta-check-box">${icon('check', 11)}</span>
                <span class="meta-check-text"><b>日期</b></span>
              </label>
              <label class="meta-check">
                <input type="checkbox" id="dateShowTimeInput"${dateShowTime === true ? ' checked' : ''}>
                <span class="meta-check-box">${icon('check', 11)}</span>
                <span class="meta-check-text"><b>具体时间</b></span>
              </label>
            </div>
            <p class="help">可单独或同时显示日期与具体时间；都不勾选时该字段留空。时间取自照片 EXIF 的“时:分”。</p>
          </div>`
              : ''
          }

          ${
            isDateField
              ? `<div class="field-style-block field-date-block">
            <div class="field-style-label">
              <span>日期分隔符</span>
              <span class="value">随预设保存</span>
            </div>
            ${seg(
              'three',
              [
                segButton('点 .', 'date-separator-quick', '.', dateSign === '.'),
                segButton('横线 -', 'date-separator-quick', '-', dateSign === '-'),
                segButton('斜杠 /', 'date-separator-quick', '/', dateSign === '/'),
              ].join(''),
            )}
            <label class="field-date-custom" for="dateSeparatorInput">
              <span>自定义</span>
              <input id="dateSeparatorInput" class="field-text-input field-date-input" type="text" value="${esc(dateSign)}" maxlength="3" placeholder="." autocomplete="off" spellcheck="false" aria-label="自定义日期分隔符">
            </label>
            <p class="help">日期显示为 <b data-date-separator-preview>2026${esc(dateSign)}12${esc(dateSign)}23</b>。默认使用点号，可改为横线、斜杠或自定义分隔符。</p>
          </div>`
              : ''
          }

          <div class="field-style-block">
            <div class="field-style-label">
              <span>前缀 / 后缀</span>
              <span class="value">随预设保存</span>
            </div>
            <div class="field-affix-inputs">
              <div class="field-affix-field">
                <div class="field-affix-head">
                  <span>前缀</span>
                  <button type="button" class="field-aa field-affix-aa${content?.hasPrefixStyle ? ' is-custom' : ''}" data-action="field-affix-style" data-affix="prefix" aria-label="设置前缀文字样式" title="设置前缀文字样式：大小 / 字体 / 字重 / 颜色">Aa</button>
                </div>
                <input id="fieldPrefixInput" class="field-text-input" type="text" value="${esc(content?.prefix || '')}" placeholder="无" maxlength="80" autocomplete="off" spellcheck="false" aria-label="字段前缀">
              </div>
              <div class="field-affix-field">
                <div class="field-affix-head">
                  <span>后缀</span>
                  <button type="button" class="field-aa field-affix-aa${content?.hasSuffixStyle ? ' is-custom' : ''}" data-action="field-affix-style" data-affix="suffix" aria-label="设置后缀文字样式" title="设置后缀文字样式：大小 / 字体 / 字重 / 颜色">Aa</button>
                </div>
                <input id="fieldSuffixInput" class="field-text-input" type="text" value="${esc(content?.suffix || '')}" placeholder="无" maxlength="80" autocomplete="off" spellcheck="false" aria-label="字段后缀">
              </div>
            </div>
            <p class="help">显示为：前缀 + 数据 + 后缀。前缀和后缀会随预设保存，换到其他照片仍会生效。</p>
          </div>

          <div class="field-style-block">
            <div class="field-style-label"><span>字体</span><span class="value" data-field-font-mode>${fontFollow ? `跟随全局（${esc(fieldFontName(globalFontId, availableFonts))}）` : esc(fieldFontName(selectedFont, availableFonts))}</span></div>
            <label class="meta-check field-follow-check">
              <input type="checkbox" id="fieldFontFollow"${fontFollow ? ' checked' : ''}>
              <span class="meta-check-box">${icon('check', 11)}</span>
              <span class="meta-check-text"><b>跟随全局字体</b><em>取消勾选后可为这个字段单独选择字体</em></span>
            </label>
            ${fontSelect}
          </div>

          <div class="field-style-block">
            <div class="field-style-label">
              <span>字号</span>
              <span class="value" data-field-size-value>${sizePercent}%</span>
            </div>
            <input id="fieldSizeInput" type="range" min="20" max="500" step="5" value="${sizePercent}" aria-label="字段字号比例" data-autofocus>
            <div class="field-style-scale"><span>20%</span><span>100%</span><span>500%</span></div>
          </div>

          ${verticalPositionControl({
            id: 'fieldVertical',
            action: 'field-vertical',
            label: '数据垂直位置',
            value: vertical,
            enabled: verticalEnabled,
          })}

          <div class="field-style-block">
            <div class="field-style-label"><span>字重</span><span class="value" data-field-weight-value>${weight === 'auto' ? '跟随默认' : weight}</span></div>
            ${seg('six field-weight-seg', weightButtons)}
            <div class="field-style-scale"><span>细</span><span>常规</span><span>粗</span></div>
          </div>

          <div class="field-style-block">
            <div class="field-style-label"><span>颜色</span><span class="value" data-field-color-mode>${follow ? '跟随全局' : ink}</span></div>
            <label class="meta-check field-follow-check">
              <input type="checkbox" id="fieldColorFollow"${follow ? ' checked' : ''}>
              <span class="meta-check-box">${icon('check', 11)}</span>
              <span class="meta-check-text"><b>跟随全局字体颜色</b><em>取消勾选后可单独取色</em></span>
            </label>
            <div class="custom-color-row field-style-color-row${follow ? ' is-disabled' : ''}">
              ${colorSwatchButton({ id: 'fieldColorInput', target: 'field', color: ink, label: '字段独立颜色', disabled: follow })}
              <div class="custom-color-info">
                <span>独立颜色</span>
                <code data-field-color-code>${esc(ink)}</code>
              </div>
            </div>
          </div>

          <div class="field-style-block">
            <div class="field-style-label"><span>透明度</span><span class="value" data-field-opacity-value>${opacityPercent}%</span></div>
            <input id="fieldOpacityInput" type="range" min="0" max="100" step="1" value="${opacityPercent}" aria-label="字段透明度">
            <div class="field-style-scale"><span>透明 0%</span><span>100%</span></div>
          </div>

        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-quiet" data-action="field-style-reset">恢复字段默认</button>
          <button type="button" class="btn btn-primary" data-action="field-style-confirm">完成</button>
        </div>
      </div>
    </div>`;
}

export function buildAffixStyleModalHtml({
  title,
  side = 'prefix',
  style = {},
  fallback = {},
  verticalEnabled = false,
  globalInk = '#26231F',
  globalFontId = 'mixed',
  userFonts = [],
}) {
  const fallbackFont =
    fallback?.fontFollow === false && fallback?.font ? fallback.font : globalFontId || 'mixed';
  const fontFollow = style?.fontFollow !== false;
  const selectedFont =
    fontFollow || typeof style?.font !== 'string' ? fallbackFont : style.font;
  const sizeRaw = Number(style?.size);
  const hasSize = Number.isFinite(sizeRaw) && sizeRaw > 0;
  const size = hasSize ? Math.min(5, Math.max(0.2, sizeRaw)) : Number(fallback?.size) || 1;
  const sizePercent = Math.round(size * 100);
  const weightRaw = Number(style?.weight);
  const weight = [300, 400, 500, 600, 700].includes(weightRaw)
    ? String(weightRaw)
    : 'auto';
  const colorFollow = style?.colorFollow !== false;
  const fallbackColor =
    fallback?.colorFollow === false && fallback?.color
      ? String(fallback.color).toUpperCase()
      : String(globalInk || '#26231F').toUpperCase();
  const ink = colorFollow ? fallbackColor : String(style?.color || fallbackColor).toUpperCase();
  const opacityFollow = style?.opacity === undefined;
  const fallbackOpacity = Number.isFinite(Number(fallback?.opacity))
    ? Math.min(1, Math.max(0, Number(fallback.opacity)))
    : 1;
  const opacity = opacityFollow
    ? fallbackOpacity
    : Math.min(1, Math.max(0, Number(style.opacity)));
  const opacityPercent = Math.round(opacity * 100);
  const vertical = Number.isFinite(Number(style?.vertical))
    ? Math.min(100, Math.max(0, Number(style.vertical)))
    : 50;
  const label = side === 'suffix' ? '后缀' : '前缀';
  const weightOptions = [
    ['auto', '跟随', '跟随字段数据字重'],
    ['300', '细', '300'],
    ['400', '常规', '400'],
    ['500', '中等', '500'],
    ['600', '半粗', '600'],
    ['700', '粗', '700'],
  ];
  const weightButtons = weightOptions
    .map(([value, text, title]) =>
      segButton(text, 'affix-weight', value, weight === value, `title="${title}"`),
    )
    .join('');

  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="affixStyleModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">AFFIX STYLE</div>
            <h2 id="affixStyleModalTitle">${esc(title)} · ${label}样式</h2>
            <p>单独设置这个${label}的字体、字号、字重与颜色；默认跟随字段数据。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body field-style-body">
          <div class="field-style-block">
            <div class="field-style-label">
              <span>字体</span>
              <span class="value" data-affix-font-mode>${fontFollow ? `跟随数据（${esc(fieldFontName(fallbackFont, userFonts))}）` : esc(fieldFontName(selectedFont, userFonts))}</span>
            </div>
            <label class="meta-check field-follow-check">
              <input type="checkbox" id="affixFontFollow"${fontFollow ? ' checked' : ''}>
              <span class="meta-check-box">${icon('check', 11)}</span>
              <span class="meta-check-text"><b>跟随数据字体</b><em>取消勾选后可单独选择${label}字体</em></span>
            </label>
            <button type="button" id="affixFontTrigger" class="font-picker-trigger field-font-trigger" data-action="open-font-picker" data-value="affix" aria-label="选择${label}字体"${fontFollow ? ' disabled' : ''}>
              <span class="font-picker-value" data-affix-font-name style="font-family:${esc(fieldFontPreviewFamily(selectedFont, userFonts))}">${esc(fieldFontName(selectedFont, userFonts))}</span>
              <span class="font-picker-chevron">${icon('chevronRight', 15)}</span>
            </button>
          </div>

          <div class="field-style-block">
            <div class="field-style-label">
              <span>字号</span>
              <span class="value" data-affix-size-value>${sizePercent}%${hasSize ? '' : ' · 跟随数据'}</span>
            </div>
            <label class="meta-check field-follow-check">
              <input type="checkbox" id="affixSizeFollow"${hasSize ? '' : ' checked'}>
              <span class="meta-check-box">${icon('check', 11)}</span>
              <span class="meta-check-text"><b>跟随数据字号</b><em>取消勾选后可单独设置${label}字号</em></span>
            </label>
            <input id="affixSizeInput" type="range" min="20" max="500" step="5" value="${sizePercent}" aria-label="${label}字号比例"${hasSize ? '' : ' disabled'}>
            <div class="field-style-scale"><span>20%</span><span>跟随数据</span><span>500%</span></div>
          </div>

          ${verticalPositionControl({
            id: 'affixVertical',
            action: 'affix-vertical',
            label: `${label}垂直位置`,
            value: vertical,
            enabled: verticalEnabled,
          })}

          <div class="field-style-block">
            <div class="field-style-label"><span>字重</span><span class="value" data-affix-weight-value>${weight === 'auto' ? '跟随数据' : weight}</span></div>
            ${seg('six field-weight-seg affix-weight-seg', weightButtons)}
            <div class="field-style-scale"><span>细</span><span>跟随</span><span>粗</span></div>
          </div>

          <div class="field-style-block">
            <div class="field-style-label"><span>颜色</span><span class="value" data-affix-color-mode>${colorFollow ? '跟随数据' : ink}</span></div>
            <label class="meta-check field-follow-check">
              <input type="checkbox" id="affixColorFollow"${colorFollow ? ' checked' : ''}>
              <span class="meta-check-box">${icon('check', 11)}</span>
              <span class="meta-check-text"><b>跟随数据颜色</b><em>取消勾选后可单独为${label}取色</em></span>
            </label>
            <div class="custom-color-row field-style-color-row${colorFollow ? ' is-disabled' : ''}">
              ${colorSwatchButton({ id: 'affixColorInput', target: 'affix', color: ink, label: `${label}独立颜色`, disabled: colorFollow })}
              <div class="custom-color-info">
                <span>独立颜色</span>
                <code data-affix-color-code>${esc(ink)}</code>
              </div>
            </div>
          </div>

          <div class="field-style-block">
            <div class="field-style-label"><span>透明度</span><span class="value" data-affix-opacity-value>${opacityFollow ? '跟随数据' : `${opacityPercent}%`}</span></div>
            <label class="meta-check field-follow-check">
              <input type="checkbox" id="affixOpacityFollow"${opacityFollow ? ' checked' : ''}>
              <span class="meta-check-box">${icon('check', 11)}</span>
              <span class="meta-check-text"><b>跟随数据透明度</b><em>取消勾选后可单独设置${label}透明度</em></span>
            </label>
            <input id="affixOpacityInput" type="range" min="0" max="100" step="1" value="${opacityPercent}" aria-label="${label}透明度"${opacityFollow ? ' disabled' : ''}>
            <div class="field-style-scale"><span>透明 0%</span><span>100%</span></div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-quiet" data-action="affix-style-reset">恢复跟随数据</button>
          <button type="button" class="btn btn-primary" data-action="affix-style-confirm">完成</button>
        </div>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Saved watermark presets                                             */
/* ------------------------------------------------------------------ */

function presetSummary(config) {
  if (config.layoutMode === 'multi') {
    const layers = Array.isArray(config.multiLayouts) ? config.multiLayouts : [];
    if (!layers.length) return '多版式 · 空';
    const names = layers.slice().reverse().slice(0, 3).map((layer) => layoutStyleName(layer)).join(' / ');
    return `多版式 · ${layers.length} 层${names ? ` · ${names}${layers.length > 3 ? ' …' : ''}` : ''}`;
  }
  const isOverlay = config.style === 'overlay';
  const isBoard = config.style === 'board';
  let styleText;
  if (config.fixed?.enabled === true) {
    styleText = `固定式 · ${fixedStyleName(config.fixed.styleId)}`;
  } else if (isOverlay) {
    styleText = '直接叠加';
  } else if (isBoard) {
    const modeText =
      config.board?.sideMode === 'equal'
        ? '等宽'
        : config.board?.sideMode === 'opposite'
          ? '对边等宽'
          : '信息侧加宽';
    styleText = `背景板 · ${
      config.board?.ratio === 'original' ? '原始比例' : config.board?.ratio || '原始比例'
    } · ${modeText}`;
  } else if (config.frame?.kind === 'single') {
    styleText = `单边框 · ${ZONE_LABELS[config.frame.side] || '下边'}`;
  } else if (config.frame?.fullMode === 'opposite') {
    styleText = '全边框 · 对边等宽';
  } else if (config.frame?.fullMode === 'weighted') {
    styleText = '全边框 · 信息侧加宽';
  } else {
    styleText = '全边框 · 四周等宽';
  }
  let paper = isOverlay
    ? ''
    : PALETTES.find((palette) => palette.id === config.paperPreset)?.name || '自定义纸色';
  if (!isOverlay && config.paperPreset === 'auto') {
    paper = `自动强调 · 第 ${Math.max(0, Math.min(4, Math.trunc(Number(config.paperAccent) || 0))) + 1} 色`;
  } else if (!isOverlay && config.paperPreset === 'blur') {
    paper = `虚化渐变 · 强度 ${Math.round(Number(config.paperBlur) || 0)}`;
  }
  const fontId = config.typography?.fontId || 'mixed';
  const font = BUILTIN_FONTS.find((candidate) => candidate.id === fontId)?.name ||
    (fontId.startsWith('user:') ? '上传字体' : '');
  const logoMode = config.logo?.mode;
  const logo =
    logoMode === 'auto'
      ? '自动标识'
      : logoMode === 'library'
        ? '内置标识'
        : logoMode === 'upload'
          ? '上传标识'
          : logoMode === 'none'
            ? '无标识'
            : logoMode === 'text'
              ? '文字标识'
              : '';
  const groupCount = Array.isArray(config.elementGroups) ? config.elementGroups.length : 0;
  const groups = groupCount > 1 ? `${groupCount} 个元素组` : '';
  return [styleText, paper, font, logo, groups].filter(Boolean).join(' · ');
}

export function buildSettingsModalHtml({
  themePreference = 'auto',
  animationMode = 'low',
  shutterSoundMode = 'normal',
  syncEncodeMode = 'async',
  canChooseDownload = false,
  canChooseZip = false,
  preferDownload = false,
  preferZip = false,
} = {}) {
  const themeButtons = [
    ['auto', '自动'],
    ['light', '浅色'],
    ['dark', '深色'],
  ]
    .map(([value, label]) =>
      segButton(label, 'settings-theme', value, themePreference === value),
    )
    .join('');
  const animationButtons = [
    ['low', '低性能'],
    ['high', '高性能'],
  ]
    .map(([value, label]) =>
      segButton(label, 'settings-animation', value, animationMode === value),
    )
    .join('');
  const shutterButtons = [
    ['off', '不需要'],
    ['normal', '保留'],
    ['burst', '高速快门'],
  ]
    .map(([value, label]) =>
      segButton(label, 'settings-shutter-sound', value, shutterSoundMode === value),
    )
    .join('');
  const syncButtons = [
    ['sync', '同步'],
    ['async', '异步'],
  ]
    .map(([value, label]) =>
      segButton(label, 'settings-sync-encode', value, syncEncodeMode === value),
    )
    .join('');
  const showBatchDownload = canChooseZip && (!canChooseDownload || preferDownload);
  const downloadBody = [
    canChooseDownload
      ? `<div class="field-style-block">
        <div class="field-style-label"><span>导出方式</span></div>
        ${seg(
          'two settings-seg',
          [
            segButton('文件夹', 'settings-export-mode', 'folder', !preferDownload),
            segButton('下载', 'settings-export-mode', 'download', preferDownload),
          ].join(''),
        )}
        <p class="help">下载会跳过文件夹选择；浏览器不支持文件夹保存时仍会自动改用下载。</p>
      </div>`
      : '',
    showBatchDownload
      ? `<div class="field-style-block">
        <div class="field-style-label"><span>批量下载</span></div>
        ${seg(
          'two settings-seg',
          [
            segButton('逐个文件', 'settings-batch-download', 'files', !preferZip),
            segButton('ZIP 压缩包', 'settings-batch-download', 'zip', preferZip),
          ].join(''),
        )}
        <p class="help">选择 ZIP 后会先打包再下载；逐个下载可能被浏览器拦截。</p>
      </div>`
      : '',
  ]
    .filter(Boolean)
    .join('');
  const downloadNote =
    !canChooseDownload && !canChooseZip
      ? `<p class="help">当前版本使用系统保存方式；下载方式与 ZIP 打包设置适用于浏览器版。</p>`
      : '';

  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="settingsModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">PREFERENCES</div>
            <h2 id="settingsModalTitle">设置</h2>
            <p>主题和偏好保存在本机，不会写入预设或导出文件。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body field-style-body settings-body">
          <section class="settings-group">
            <div class="settings-group-title">外观</div>
            <div class="field-style-block">
              <div class="field-style-label"><span>主题</span></div>
              ${seg('three settings-seg', themeButtons)}
              <p class="help">自动跟随系统外观。</p>
            </div>
          </section>
          <section class="settings-group">
            <div class="settings-group-title">性能</div>
            <div class="field-style-block">
              <div class="field-style-label"><span>动画性能</span></div>
              ${seg('two settings-seg', animationButtons)}
              <p class="help">低性能会保留简化动画；高性能会恢复高度、宽度过渡，并逐帧调整画布。系统的“减弱动态效果”仍优先。</p>
            </div>
          </section>
          <section class="settings-group">
            <div class="settings-group-title">导出</div>
            <div class="field-style-block">
              <div class="field-style-label"><span>快门声</span></div>
              ${seg('three settings-seg', shutterButtons)}
              <p class="help">高速快门会在批量导出时按照片数量连续播放。</p>
            </div>
            <div class="field-style-block">
              <div class="field-style-label"><span>导出编码</span></div>
              ${seg('two settings-seg', syncButtons)}
              <p class="help">同步可能让界面短暂停顿；异步不阻塞画面，但在部分 WebView 中可能明显变慢。</p>
            </div>
          </section>
          <section class="settings-group">
            <div class="settings-group-title">下载与保存</div>
            ${downloadBody || downloadNote}
          </section>
        </div>
        <div class="modal-footer modal-footer-end">
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-primary" data-action="close-modal">完成</button>
          </div>
        </div>
      </div>
    </div>`;
}

export function buildPresetsModalHtml({ presets }) {
  const list = Array.isArray(presets) ? presets : [];
  const rows = list
    .map((preset) => {
      const updated = Number(preset.updatedAt || preset.createdAt || 0);
      let stamp = '';
      if (updated) {
        try {
          stamp = new Date(updated).toLocaleString('zh-CN', {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          });
        } catch {
          stamp = '';
        }
      }
      return `
        <div class="preset-item" data-preset-id="${esc(preset.id)}" data-preset-name="${esc(preset.name)}">
          <div class="preset-item-main">
            <b>${esc(preset.name)}</b>
            <em>${esc(presetSummary(preset.config))}${stamp ? ` · ${esc(stamp)}` : ''}</em>
          </div>
          <button type="button" class="btn btn-quiet preset-apply" data-action="apply-preset" data-value="${esc(preset.id)}">套用</button>
          <button type="button" class="btn btn-quiet preset-export" data-action="export-preset" data-value="${esc(preset.id)}" title="导出这个预设" aria-label="导出预设 ${esc(preset.name)}">导出</button>
          <button type="button" class="btn btn-quiet preset-rename" data-action="rename-preset" data-value="${esc(preset.id)}" title="重命名这个预设" aria-label="重命名预设 ${esc(preset.name)}">改名</button>
          <button type="button" class="icon-btn preset-delete" data-action="delete-preset" data-value="${esc(preset.id)}" title="删除预设（不可恢复）" aria-label="删除预设 ${esc(preset.name)}">${icon('trash', 15)}</button>
        </div>`;
    })
    .join('');

  const listHtml = rows
    ? `<div class="preset-list">${rows}</div>`
    : `<div class="preset-empty">
        <span class="preset-empty-icon">${icon('archive', 22)}</span>
        <p>还没有保存的预设。</p>
      </div>`;

  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-presets" role="dialog" aria-modal="true" aria-labelledby="presetsModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">WATERMARK PRESETS</div>
            <h2 id="presetsModalTitle">水印预设</h2>
            <p>保存当前设置，换一个素材时一键套用。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body preset-body">
          <div class="preset-save">
            <label class="field-row" for="presetNameInput"><span>保存当前设置</span><span class="value">同名预设会被更新</span></label>
            <div class="preset-save-row">
              <input id="presetNameInput" class="text-input" type="text" maxlength="40" placeholder="给预设起个名字，例如：山野白边" autocomplete="off" spellcheck="false">
              <button type="button" class="btn btn-primary" data-action="save-preset">${icon('archive', 15)}<span>保存</span></button>
            </div>
            <p class="help">保存版式、元素、字体、位置与导出设置；自动模式保持自动。</p>
          </div>
          <div class="preset-list-heading">
            <div class="preset-list-title">
              <span>已保存的预设</span>
              <span class="preset-count">${list.length}</span>
            </div>
            <div class="preset-transfer-actions">
              <button type="button" class="btn btn-quiet" data-action="import-presets" title="从 JSON 文件导入预设（可多选）" aria-label="从 JSON 文件批量导入预设">导入</button>
            </div>
          </div>
          ${listHtml}
        </div>
        <div class="modal-footer modal-footer-end">
          <button type="button" class="btn btn-quiet" data-action="close-modal">完成</button>
        </div>
      </div>
    </div>`;
}
