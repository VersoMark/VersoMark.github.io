import { icon } from './icons.js';
import { brandById, resolveLogo } from './logos.js';
import { resolveExtraFieldValue } from './exif-fields.js';
import { formatKeyFromMime } from './exif.js';
import { buildTextCatalog } from './text-items.js';
import { PART_SEPARATOR_GLYPHS } from './element-groups.js';
import { allowedBoardZones, boardEqualAllowed, normalizeBoardZone } from './board.js';
import {
  ACCENT_FALLBACK_COLORS,
  BUILTIN_FONTS,
  getComposition,
  PALETTES,
  TEXT_LOGO_FONTS,
  isLightColor,
  normalizeHex,
  resolveOverlayInk,
  resolveLogoFontFamily,
} from './renderer.js';
import { escapeHtml as esc, formatFileSize, formatSettingValue } from './util.js';

const FIELD_ICONS = {
  model: 'camera',
  lens: 'lens',
  focal: 'focus',
  aperture: 'aperture',
  shutter: 'timer',
  iso: 'sun',
  date: 'calendar',
};
const FIELD_NAMES = {
  model: '相机型号',
  lens: '镜头',
  focal: '焦距',
  aperture: '光圈',
  shutter: '快门',
  iso: 'ISO',
  date: '拍摄日期',
};

function fieldStyleActive(config, key) {
  return Boolean(config.fieldStyles && config.fieldStyles[key]);
}

function fieldTileHtml(config, def) {
  const customStyle = def.styleKey ? fieldStyleActive(config, def.styleKey) : false;
  return `
    <div class="field-tile${def.active ? ' is-active' : ''}">
      <button type="button" class="field-toggle" data-action="element" data-value="${def.key}" aria-pressed="${def.active}" title="${def.active ? '隐藏' : '显示'}${esc(def.label)}">
        <span class="field-icon">${icon(def.icon, 15)}</span>
        <span class="field-label">${esc(def.label)}</span>
        <span class="field-check">${icon('check', 9)}</span>
      </button>
      ${def.styleKey ? `<button type="button" class="field-aa${customStyle ? ' is-custom' : ''}" data-action="field-style" data-value="${def.styleKey}" aria-label="设置「${esc(def.label)}」的文字样式" title="文字样式：字号 / 字重 / 颜色 / 字体">Aa</button>` : ''}
    </div>`;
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

function styleCard(kind, active, description) {
  const title = kind === 'frame' ? '边框式' : kind === 'overlay' ? '附加式' : '背景板';
  return `
    <button type="button" class="style-card${active ? ' is-active' : ''}" data-action="style" data-value="${kind}" aria-pressed="${active}">
      <span class="style-visual">${STYLE_THUMBS[kind]}</span>
      <span class="style-name">${title}</span>
      <span class="style-desc">${esc(description)}</span>
      <span class="style-check">${icon('check', 11)}</span>
    </button>`;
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

function zoneSeg(activeZone) {
  return seg(
    'four',
    ['top', 'right', 'bottom', 'left']
      .map((zone) => segButton(ZONE_LABELS[zone], 'frame-zone', zone, activeZone === zone))
      .join(''),
  );
}

/* ------------------------------------------------------------------ */
/* 01 · Layout                                                         */
/* ------------------------------------------------------------------ */

function layoutSection(config) {
  if (config.style === 'board') {
    const ratioOptions = [
      ['original', '原始比例（默认）'],
      ['1:1', '1:1 方形'],
      ['4:5', '4:5 竖版'],
      ['3:4', '3:4 竖版'],
      ['2:3', '2:3 竖版'],
      ['3:2', '3:2 横版'],
      ['16:9', '16:9 宽幅'],
      ['9:16', '9:16 竖屏'],
    ];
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
    const allowedZones = allowedBoardZones(currentRatio);
    const currentZone = normalizeBoardZone(config.board.zone, currentRatio);
    const hasLeftRightBand =
      sideMode === 'equal' || currentZone === 'left' || currentZone === 'right';
    const keepOriginalSize = config.board.keepOriginalSize === true;
    const ratioSelect = ratioOptions
      .map(
        ([value, label]) =>
          `<option value="${value}"${currentRatio === value ? ' selected' : ''}>${label}</option>`,
      )
      .join('');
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
      <div class="field-row">
        <label for="boardRatioInput">导出比例</label>
        <span class="value">${esc(ratioOptions.find(([value]) => value === currentRatio)?.[1] || '原始比例')}</span>
      </div>
      <select id="boardRatioInput" class="select-input" aria-label="背景板导出比例">${ratioSelect}</select>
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
      <p class="help">等宽：照片四边实际留白相等，仅原始比例可用，输出画布会随留白扩展。对边等宽：所选信息侧与其对边等宽。信息侧加宽：所选信息侧更宽。竖版比例只提供上下信息区，横版比例只提供左右信息区；正方形和原始比例可选任意边。</p>
      <div class="field-row">
        <label>信息区位置</label>
        <span class="value">${
          { top: '上方', right: '右侧', bottom: '下方', left: '左侧' }[currentZone] || '下方'
        }</span>
      </div>
      ${seg(
        'four',
        [
          segButton(
            '上方',
            'board-zone',
            'top',
            currentZone === 'top',
            allowedZones.includes('top') ? '' : 'disabled title="竖版比例只允许上下信息区"',
          ),
          segButton(
            '右侧',
            'board-zone',
            'right',
            currentZone === 'right',
            allowedZones.includes('right') ? '' : 'disabled title="横版比例只允许左右信息区"',
          ),
          segButton(
            '下方',
            'board-zone',
            'bottom',
            currentZone === 'bottom',
            allowedZones.includes('bottom') ? '' : 'disabled title="横版比例只允许左右信息区"',
          ),
          segButton(
            '左侧',
            'board-zone',
            'left',
            currentZone === 'left',
            allowedZones.includes('left') ? '' : 'disabled title="竖版比例只允许上下信息区"',
          ),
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
      <div class="field-row">
        <label for="overlayInset">安全边距</label>
        <span class="value" data-value-for="overlay.inset">${formatSettingValue('percent1', config.overlay.inset)}</span>
      </div>
      ${rangeInput('overlay.inset', config.overlay.inset, 2.5, 9, 0.5, 'percent1', '叠加水印的安全边距')}
      <p class="help">安全边距决定元素组的活动范围。</p>`;
  }

  const isSingle = config.frame.kind === 'single';
  const isWeighted = config.frame.fullMode === 'weighted';
  const kindSeg = seg(
    'two',
    [
      segButton('全边框', 'frame-kind', 'full', !isSingle),
      segButton('单边框', 'frame-kind', 'single', isSingle),
    ].join(''),
  );

  if (isSingle) {
    return `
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
      <p class="help">竖边上的水印会自动旋转。</p>`;
  }

  const modeSeg = seg(
    'two',
    [
      segButton('等宽', 'frame-full-mode', 'equal', !isWeighted),
      segButton('信息侧加宽', 'frame-full-mode', 'weighted', isWeighted),
    ].join(''),
  );
  const sideRotation = config.frame.sideRotation === 'upright' ? 'upright' : 'rotate';
  const frameGroups = Array.isArray(config.elementGroups) ? config.elementGroups : [];
  const hasLeftRightBand =
    config.frame.zone === 'left' ||
    config.frame.zone === 'right' ||
    (!isWeighted &&
      frameGroups.some(
        (group) =>
          group &&
          group.id !== 'main' &&
          group.detached !== true &&
          (group.frameSide === 'left' || group.frameSide === 'right'),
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

  if (isWeighted) {
    return `
      <div class="field-row">
        <label>边框类型</label>
        <span class="value">全边框 · 信息侧加宽</span>
      </div>
      ${kindSeg}
      <div class="field-row">
        <label>边框宽度模式</label>
        <span class="value">信息侧加宽</span>
      </div>
      ${modeSeg}
      <div class="field-row">
        <label>水印所在边</label>
        <span class="value">${ZONE_LABELS[config.frame.zone] || '下边'}</span>
      </div>
      ${zoneSeg(config.frame.zone)}
      ${sideRotationControls}
      <div class="field-row">
        <label for="fullInfoWidth">信息边框宽度</label>
        <span class="value" data-value-for="frame.fullInfoWidth">${formatSettingValue('percent1', config.frame.fullInfoWidth)}</span>
      </div>
      ${rangeInput('frame.fullInfoWidth', config.frame.fullInfoWidth, 8, 18, 0.5, 'percent1', '信息边框宽度')}
      <div class="field-row">
        <label for="fullThinWidth">其余边框宽度</label>
        <span class="value" data-value-for="frame.fullThinWidth">${formatSettingValue('percent1', config.frame.fullThinWidth)}</span>
      </div>
      ${rangeInput('frame.fullThinWidth', config.frame.fullThinWidth, 2.5, 5.5, 0.5, 'percent1', '其余边框宽度')}
      <p class="help">有水印的一边更宽，切换位置时随之移动。边框宽度会按元素组在边框方向的原始尺寸自动适配，等比缩小不改变边框宽度。</p>`;
  }

  return `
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
    <p class="help">水印可放在任意一边；竖边会自动旋转。边框宽度会按元素组在边框方向的原始尺寸自动适配，等比缩小不改变边框宽度。</p>`;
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

function logoSection(config, meta, item, ready, userLogo, userFonts, effectiveInk) {
  const mode = config.logo.mode;
  const overlay = config.style === 'overlay';
  const isBoard = config.style === 'board';
  const onImage = overlay || isBoard;
  const inkColor = overlay
    ? effectiveInk || resolveOverlayInk(config.overlay?.tone, null)
    : config.inkColor;
  const lightVariant = onImage ? !isLightColor(inkColor) : isLightColor(config.paperColor);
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
    : config.paperColor;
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
  ].map(([value, label]) => segButton(label, 'logo-mode', value, mode === value));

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
    const logoText = String(config.logo.text || '').trim();
    const fontId = config.logo.font || 'mashan';
    const logoFontFamily = resolveLogoFontFamily(fontId, fonts);
    const selectedBuiltin = TEXT_LOGO_FONTS.find((font) => font.id === fontId);
    const selectedUser = fontId.startsWith('user:')
      ? fonts.find((font) => `user:${font.id}` === fontId)
      : null;
    const fontName = selectedBuiltin?.name || selectedUser?.name || '马善政毛笔楷书';
    const builtinOptions = TEXT_LOGO_FONTS.map(
      (font) =>
        `<option value="${font.id}"${fontId === font.id ? ' selected' : ''}>${esc(font.name)} · ${esc(font.note)}</option>`,
    ).join('');
    const userOptions = fonts
      .map((font) => {
        const value = `user:${font.id}`;
        return `<option value="${esc(value)}"${fontId === value ? ' selected' : ''}>${esc(font.name)}</option>`;
      })
      .join('');
    const previewChars = Array.from(logoText).length;
    const previewSize =
      previewChars > 8 ? 9 : previewChars > 4 ? 12 : previewChars > 3 ? 14 : previewChars > 2 ? 18 : 22;
    const preview = logoText
      ? `<span class="logo-text-well" style="font-family:${esc(logoFontFamily)};color:${esc(inkColor)};background:${esc(wellBackground)};font-size:${previewSize}px">${esc(logoText)}</span>`
      : `<span class="logo-well is-empty">${icon('pen', 20)}</span>`;
    body = `
      <div class="logo-current">
        ${preview}
        <div class="logo-info">
          <div class="logo-kicker">TEXT WORDMARK</div>
          <div class="logo-name">${logoText ? esc(logoText) : '文字标识'}</div>
          <div class="logo-note">使用书法字体或上传字体；颜色跟随当前字体颜色。</div>
        </div>
      </div>
      <div class="field-row">
        <label for="logoTextInput">标识文字</label>
        <span class="value">${Array.from(config.logo.text || '').length}/40</span>
      </div>
      <div class="text-field-wrap logo-text-field">
        <input id="logoTextInput" class="text-input" type="text" maxlength="40" value="${esc(config.logo.text || '')}" placeholder="输入文字标识，例如：落•款 / Nikon" autocomplete="off" spellcheck="false">
      </div>
      <div class="field-row">
        <label for="logoFontInput">标识字体</label>
        <span class="value">${esc(fontName)}</span>
      </div>
      <div class="logo-font-row">
        <select id="logoFontInput" class="select-input" aria-label="文字标识字体">
          <optgroup label="内置书法字体">${builtinOptions}</optgroup>
          ${userOptions ? `<optgroup label="我的字体">${userOptions}</optgroup>` : ''}
        </select>
        <button type="button" class="link-btn logo-font-upload" data-action="upload-logo-font">${icon('upload', 12)}上传字体</button>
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
          ${logoLink('恢复显示', 'logo-restore')}
        </div>
      </div>`;
  }

  const customColor = normalizeHex(config.logo.customColor, '#B2492F').toUpperCase();
  const variantControl =
    builtinBrand && (mode === 'auto' || mode === 'library')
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
        <input id="logoCustomColorInput" class="color-input" type="color" value="${customColor.toLowerCase()}" aria-label="自定义标识颜色" title="自定义标识颜色">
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
  const showScale = mode === 'text' || (mode !== 'none' && (mode !== 'auto' || Boolean(logoRef)));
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
        <h3>品牌标识</h3>
        <span class="section-hint">${
          mode === 'none'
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
      <p class="help">分组和顺序在“位置”页调整。</p>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* 03 · Elements                                                       */
/* ------------------------------------------------------------------ */

function elementsSection(config, meta, ready, customPatternAssets) {
  const baseDefs = [
    {
      key: 'logo',
      label: '品牌标识',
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
  ];
  const baseTiles = baseDefs.map((def) => fieldTileHtml(config, def)).join('');

  const customTexts = Array.isArray(config.customTexts) ? config.customTexts : [];
  const customList = customTexts
    .map((entry, index) => {
      const styleKey = `custom:${entry.id}`;
      return `
        <div class="custom-text-item">
          <input type="text" class="text-input text-input-inline" maxlength="48" value="${esc(entry.text)}" data-custom-id="${esc(entry.id)}" aria-label="自定义文本 ${index + 1}" placeholder="输入署名或补充文字…" autocomplete="off" spellcheck="false">
          <button type="button" class="field-aa${fieldStyleActive(config, styleKey) ? ' is-custom' : ''}" data-action="field-style" data-value="${esc(styleKey)}" aria-label="设置自定义文本 ${index + 1} 的文字样式" title="文字样式：字号 / 字重 / 颜色 / 字体">Aa</button>
          <button type="button" class="row-remove" data-action="remove-custom-text" data-value="${esc(entry.id)}" aria-label="删除自定义文本 ${index + 1}" title="删除这段文本">${icon('x', 14)}</button>
        </div>`;
    })
    .join('');

  const customPatterns = Array.isArray(config.customPatterns) ? config.customPatterns : [];
  const patternAssetMap =
    customPatternAssets instanceof Map ? customPatternAssets : new Map();
  const customPatternList = customPatterns
    .map((entry, index) => {
      const asset = patternAssetMap.get(entry.id);
      const name = entry.name || `自定义图案 ${index + 1}`;
      const scale = Math.min(2, Math.max(0.4, Number(entry.scale) || 1));
      return `
        <div class="custom-pattern-item">
          <div class="custom-pattern-thumb">
            ${asset?.dataUrl ? `<img src="${esc(asset.dataUrl)}" alt="">` : `<span>${icon('image', 16)}</span>`}
          </div>
          <div class="custom-pattern-main">
            <div class="custom-pattern-head">
              <b>${esc(name)}</b>
              <button type="button" class="row-remove" data-action="remove-custom-pattern" data-value="${esc(entry.id)}" aria-label="删除图案 ${esc(name)}" title="删除图案">${icon('x', 14)}</button>
            </div>
            <label class="custom-pattern-scale">
              <span>大小</span>
              <input type="range" data-pattern-id="${esc(entry.id)}" data-pattern-prop="scale" min="0.4" max="2" step="0.05" value="${scale}" aria-label="图案大小">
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
      return `
        <div class="extra-item${enabled ? '' : ' is-off'}">
          <button type="button" class="extra-toggle" data-action="toggle-extra" data-value="${esc(field.id)}" aria-pressed="${enabled}" title="${enabled ? '隐藏' : '显示'}这个字段">
            <span class="field-check">${icon('check', 9)}</span>
            <span class="extra-info">
              <b>${esc(field.label || field.key)}</b>
              <em>${value ? esc(value) : '当前素材无此字段 · 有则自动显示'}</em>
            </span>
          </button>
          <button type="button" class="field-aa${fieldStyleActive(config, styleKey) ? ' is-custom' : ''}" data-action="field-style" data-value="${esc(styleKey)}" aria-label="设置「${esc(field.label || field.key)}」的文字样式" title="文字样式：字号 / 字重 / 颜色 / 字体">Aa</button>
          <button type="button" class="row-remove" data-action="remove-extra-field" data-value="${esc(field.id)}" aria-label="删除字段 ${esc(field.label || field.key)}" title="删除字段">${icon('x', 14)}</button>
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
    config.elements.date;
  const missingNote =
    ready && meta && !meta.hasExif && (wantsExif || extraFields.length)
      ? `<div class="inline-note">当前素材没有可用的 EXIF，缺失字段会自动留空。</div>`
      : '';

  return `
    <div class="panel-section" data-section="elements">
      <div class="section-head">
        <span class="section-num">03</span>
        <h3>水印元素</h3>
        <span class="section-hint">可逐项调样式</span>
      </div>
      <div class="field-grid">${baseTiles}</div>

      <div class="sub-head">
        <span class="sub-title">自定义文本</span>
        <span class="sub-count">${customTexts.length}/8</span>
        <button type="button" class="mini-add" data-action="add-custom-text">${icon('plus', 13)}<span>添加文本</span></button>
      </div>
      ${
        customTexts.length
          ? `<div class="custom-text-list">${customList}</div>`
          : '<p class="sub-empty">可以添加多条署名、备注或说明文字，每条都支持独立的字号、字重与颜色。</p>'
      }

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

      <p class="help">点击字段右侧的 <b class="inline-aa">Aa</b> 可单独调整样式。</p>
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
  const safe = Number.isFinite(number) ? Math.min(100, Math.max(20, number)) : fallback;
  return String(Math.round(safe * 10) / 10);
}

function groupTokenHtml(config, group, token, catalog) {
  if (token.type === 'break') {
    return `
      <div class="group-token is-break" data-group-id="${esc(group.id)}" data-token-id="${esc(token.id)}" title="换行：在这里把后面的内容排到下一行">
        <span class="group-token-handle" data-token-handle title="拖动换行位置">${icon('dragHandle', 12)}</span>
        <span class="group-token-break-glyph" aria-hidden="true">↵</span>
        <span class="group-token-break-label">换行</span>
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
        : '字段分隔符：只分隔字段';
    return `
      <div class="group-token is-separator${isPart ? ' is-part-separator' : ''}${implicit ? ' is-implicit-separator' : ''}" data-group-id="${esc(group.id)}" data-token-id="${esc(token.id)}" title="拖动调整位置；点击符号切换（${kindLabel}）">
        <span class="group-token-handle" data-token-handle title="拖动">${icon('dragHandle', 12)}</span>
        <button type="button" class="group-token-glyph" data-action="cycle-separator" data-group-id="${esc(group.id)}" data-value="${esc(token.id)}" title="切换分隔符符号（${kindLabel}）">${esc(displayGlyph)}</button>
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
    off = !pattern;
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
  const canChooseFrameSide =
    isFrame && config.frame?.kind === 'full' && config.frame?.fullMode === 'equal';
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
        values: ['follow', 'top', 'right', 'bottom', 'left'],
        buttons: [
          ['follow', '跟随'],
          ['top', '上'],
          ['right', '右'],
          ['bottom', '下'],
          ['left', '左'],
        ],
        segClass: 'five group-placement-seg',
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
        ? canChooseFrameSide &&
          ['top', 'right', 'bottom', 'left'].includes(group.frameSide)
          ? group.frameSide
          : config.frame.zone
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
      const quickPositionList = QUICK_POSITIONS;
      const quickButtons = quickPositionList.map(([label, x, y]) => {
        const active =
          Math.abs((Number(group.x) || 0) - x) < 0.05 &&
          Math.abs(activeY - y) < 0.05;
        return `<button type="button" class="quick-pos${active ? ' is-active' : ''}" data-action="group-position" data-group-id="${esc(group.id)}" data-x="${x}" data-y="${y}" title="放到${label}" aria-label="放到${label}" aria-pressed="${active}"><span>${label}</span></button>`;
      }).join('');
      const tokenCount = tokens.filter((token) => token.type === 'element').length;
      const orientation = group.orientation === 'vertical' ? 'vertical' : 'horizontal';
      const align = ['left', 'center', 'right'].includes(group.align) ? group.align : 'left';
      const alignLabels = { left: '靠左', center: '居中', right: '靠右' };
      const alignLabel = alignLabels[align];
      const collapsed = group.collapsed === true;
      const hidden = group.hidden === true;
      const showPlacement = Boolean(placement) && !isMain && !isDetached;
      const showDirection = isOverlay || isDetached;
      const direction = ['top', 'right', 'bottom', 'left'].includes(group.direction)
        ? group.direction
        : 'top';
      const directionText = {
        top: '横向',
        bottom: '横向',
        right: '右 · 顺时针旋转 90°',
        left: '左 · 逆时针旋转 90°',
      }[direction];
      const horizontalDirection = direction === 'top' || direction === 'bottom';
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
        <section class="group-card${collapsed ? ' is-collapsed' : ''}${isFrame && !frameYEnabled ? ' is-y-locked' : ''}${isDetached ? ' is-detached' : ''}${hidden ? ' is-hidden' : ''}" data-group-card="${esc(group.id)}">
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
          <div class="group-card-body">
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
          <div class="group-quick">
            <div class="group-quick-head">
              <span>${isFrame && !frameYEnabled && !isDetached ? '水平位置' : '快捷定位'}</span>
              <span class="group-coordinates">${isFrame && !frameYEnabled && !isDetached ? `X ${groupPercent(group.x)}%` : `X ${groupPercent(group.x)}% · Y ${groupPercent(activeY)}%`}</span>
            </div>
            <div class="group-quick-grid" role="group" aria-label="快捷定位">${quickButtons}</div>
            <div class="group-percent-row">
              <label class="group-percent">
                <span>X</span>
                <input class="group-percent-input" type="number" min="0" max="100" step="0.1" inputmode="decimal" value="${groupPercent(group.x)}" data-group-id="${esc(group.id)}" data-group-axis="x" aria-label="元素组 X 位置百分比">
                <span>%</span>
              </label>
              <label class="group-percent group-percent-y">
                <span>Y</span>
                <input class="group-percent-input" type="number" min="0" max="100" step="0.1" inputmode="decimal" value="${groupPercent(activeY)}" data-group-id="${esc(group.id)}" data-group-axis="y" aria-label="元素组 Y 位置百分比"${isFrame && !frameYEnabled && !isDetached ? ' disabled' : ''}>
                <span>%</span>
              </label>
            </div>
          </div>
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
              ? `<div class="field-row group-direction-row">
                  <label>元素组方向</label>
                  <span class="value">${directionText}</span>
                </div>
                ${seg(
                  'three group-direction-seg',
                  [
                    ['top', '横', horizontalDirection],
                    ['right', '右', direction === 'right'],
                    ['left', '左', direction === 'left'],
                  ]
                    .map(([value, label, active]) =>
                      segButton(
                        label,
                        'group-direction',
                        value,
                        active,
                        `data-group-id="${esc(group.id)}"`,
                      ),
                    )
                    .join(''),
                )}
                <p class="help">横向保持不旋转；左 / 右会让元素组旋转 90°。</p>`
              : ''
          }
          <div class="field-row group-orientation-row">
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
          )}
          <div class="field-row group-align-row">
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
          )}
          <div class="group-tokens" data-group-tokens="${esc(group.id)}">
            ${chips || '<span class="group-empty">把其他组的元素拖到这里，或先添加一个分隔符</span>'}
          </div>
          <div class="group-card-foot">
            <div class="group-add-actions">
              <button type="button" class="group-add-separator group-add-part" data-action="add-separator" data-value="${esc(group.id)}" data-glyph="|" title="添加竖线分隔，把组分成并排部分">| <span>分隔</span></button>
              <button type="button" class="group-add-separator group-add-part" data-action="add-separator" data-value="${esc(group.id)}" data-glyph="|" data-implicit="true" title="添加隐式分隔符：与竖线分隔占位一致，但不显示竖线">▯ <span>隐式分隔</span></button>
              <button type="button" class="group-add-separator" data-action="add-separator" data-value="${esc(group.id)}" data-glyph="·" title="添加圆点，分隔字段">• <span>圆点</span></button>
              <button type="button" class="group-add-separator" data-action="add-separator" data-value="${esc(group.id)}" data-glyph=" " title="添加空格分隔符">␣ <span>空格</span></button>
              <button type="button" class="group-add-separator group-add-break" data-action="add-break" data-value="${esc(group.id)}" title="在组内加入一个强制换行">↵ <span>换行</span></button>
            </div>
            <span class="group-drag-hint">拖动左侧手柄排序 / 换组</span>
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
      <div class="group-toolbar">
        <p class="help">${
          isFrame
            ? '默认垂直居中；等比缩小低于 100% 后可调整 Y 轴位置。'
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
            <span class="font-row-sample" style="font-family:'${family}', 'Noto Sans SC', sans-serif">${esc(font.sample || '落•款 Aa')}</span>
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
        <span class="logo-upload-sub">TTF / OTF / WOFF / WOFF2 · 最大 50 MB · 仅保存在本机</span>
      </span>
    </button>`;

  let colorControls;
  let fontHintSuffix;
  let colorHelp;
  if (overlay) {
    const rawTone = config.overlay?.tone;
    const tone = ['auto', 'light', 'dark', 'custom'].includes(rawTone) ? rawTone : 'auto';
    const ink = normalizeHex(
      effectiveInk || (tone === 'custom' ? config.inkColor : resolveOverlayInk(tone, null)),
      '#F7F1E6',
    ).toUpperCase();
    const toneLabels = { auto: '自动对比', light: '浅色', dark: '深色', custom: '自定义' };
    const toneHint =
      tone === 'auto'
        ? `自动 · 当前${isLightColor(ink) ? '浅色' : '深色'}`
        : tone === 'custom'
          ? `自定义 · ${ink}`
          : toneLabels[tone];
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
        <input id="fontColorInput" class="color-input" type="color" value="${ink.toLowerCase()}" aria-label="自定义字体颜色" title="自定义字体颜色">
        <div class="custom-color-info">
          <span>自定义字体颜色</span>
          <code>${esc(ink)}</code>
        </div>
      </div>
      <p class="help">${esc(colorHelp)}</p>`;
  } else {
    const ink = normalizeHex(config.inkColor, '#26231F').toUpperCase();
    fontHintSuffix = ink;
    colorHelp = isBoard
      ? '点击可恢复与背景对比更清晰的文字颜色。'
      : '点击可恢复与纸张对比更清晰的文字颜色。';
    colorControls = `
      <div class="field-row palette-heading">
        <label>字体颜色</label>
        <span class="value">${esc(ink)}</span>
      </div>
      <div class="custom-color-row font-color-row">
        <input id="fontColorInput" class="color-input" type="color" value="${ink.toLowerCase()}" aria-label="自定义字体颜色" title="自定义字体颜色">
        <div class="custom-color-info">
          <span>自定义文字颜色</span>
          <code>${esc(ink)}</code>
        </div>
        <button type="button" class="link-btn auto-color-btn" data-action="font-color-auto">${isBoard ? '随背景自动' : '随纸张自动'}</button>
      </div>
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
            ? `<div class="paper-blur-control">
                <div class="field-row">
                  <label>模糊强度</label>
                  <span class="value" data-value-for="paperBlur">${Math.round(config.paperBlur)}</span>
                </div>
                ${rangeInput('paperBlur', config.paperBlur, 0, 100, 5, 'int', '纸张虚化强度')}
                <div class="field-style-scale"><span>轻 · 0</span><span>强 · 100</span></div>
                <p class="help">强度越高越接近大色块，越低越接近原图。</p>
                ${isVideo ? videoPaperAutoColorFix(config, 'blur') : ''}
              </div>`
            : ''
      }
      <div class="custom-color-row">
        <input id="paperColorInput" class="color-input" type="color" value="${esc(config.paperColor.toLowerCase())}" aria-label="自定义纸张底色" title="自定义纸张底色">
        <div class="custom-color-info">
          <span>自定义纯色底 · 文字自动反色</span>
          <code>${esc(config.paperColor)}</code>
        </div>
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
    </div>`;
}

/* ------------------------------------------------------------------ */
/* 06 · Output                                                         */
/* ------------------------------------------------------------------ */

function videoOutputResolution(meta, config, compOverride = null) {
  if (!meta || !Number(meta.width) || !Number(meta.height)) return null;
  try {
    const comp = compOverride || getComposition(meta, config);
    return {
      width: comp.canvasW + (comp.canvasW % 2),
      height: comp.canvasH + (comp.canvasH % 2),
    };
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
        videoPlan.requestedVideoCodec === videoCodec,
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
        <div class="field-row">
          <label>目标分辨率</label>
          <span class="value" data-video-resolution>${resolutionText}</span>
        </div>
        <div class="field-row">
          <label>实际输出</label>
          <span class="value" data-video-actual-resolution>${actualResolutionText}</span>
        </div>
        <p class="help">实际输出按所选编码器和设备能力计算；超出上限时会自动降低，H.265 不可用时会回退 H.264。</p>
        <div class="field-row">
          <label for="qualityRange">画质</label>
          <span class="value" data-value-for="output.quality">${quality}</span>
        </div>
        ${rangeInput('output.quality', config.output.quality, 0.7, 1, 0.01, 'quality', '视频导出画质')}`;

    return `
      <div class="panel-section" data-section="output">
        <div class="section-head">
          <span class="section-num">06</span>
          <h3>导出设置</h3>
          <span class="section-hint">${maskOnly ? 'PNG · 首帧遮罩' : `${codecLabel} · ${quality}%`}</span>
        </div>
        ${maskOnlyOption(config)}
        ${videoBody}
        <div class="privacy-note">
          ${icon('shield', 15)}
          <span>照片和视频只在本机处理。</span>
        </div>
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
      <div class="privacy-note">
        ${icon('shield', 15)}
        <span>照片和视频只在本机处理。</span>
      </div>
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
}) {
  const isOverlay = config.style === 'overlay';
  const isBoard = config.style === 'board';
  const isSingle = config.style === 'frame' && config.frame.kind === 'single';
  const isWeighted = config.style === 'frame' && config.frame.kind === 'full' && config.frame.fullMode === 'weighted';

  const sourceFormat = formatKeyFromMime(meta?.mime || item?.file?.type, item?.name);
  const frameDescription = isSingle
    ? '单边框 · 一侧留边'
    : !isOverlay && isWeighted
      ? '全边框 · 信息侧加宽'
      : '全边框 · 四周等宽';
  const overlayDescription = isOverlay ? '直接叠加 · 不加边框' : '直接叠加 · 不占画面';

  const styleOptions = `
    <div class="style-options">
      ${styleCard('frame', config.style === 'frame', frameDescription)}
      ${styleCard('overlay', isOverlay, overlayDescription)}
      ${styleCard('board', isBoard, isBoard ? '画面居中 · 背景板' : '画面居中 · 圆角 / 阴影')}
    </div>`;

  const styleHint = isOverlay
    ? '直接叠加'
    : isBoard
      ? '背景板'
      : isSingle
        ? '单边框'
        : isWeighted
          ? '全边框 · 信息侧加宽'
          : '全边框 · 等宽';

  const mobileTabDefs = [
    ['layout', '版式', 'frame'],
    ['logo', '标识', 'spark'],
    ['elements', '元素', 'sliders'],
    ['position', '位置', 'move'],
    ['type', '外观', 'pen'],
    ['output', '导出', 'download'],
  ];
  const mobileTabsHtml = mobileTabDefs
    .map(
      ([value, label, iconName]) => {
        const active = value === mobileTab;
        return `
        <button type="button" class="mobile-tab${active ? ' is-active' : ''}" role="tab" data-action="mobile-tab" data-value="${value}" aria-selected="${active}">
          ${icon(iconName, 15)}
          <span>${label}</span>
        </button>`;
      },
    )
    .join('');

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
      <button type="button" data-action="jump-section" data-value="logo">标识</button>
      <button type="button" data-action="jump-section" data-value="elements">元素</button>
      <button type="button" data-action="jump-section" data-value="position">位置</button>
      <button type="button" data-action="jump-section" data-value="type">外观</button>
      <button type="button" data-action="jump-section" data-value="output">导出</button>
    </nav>
    <div class="inspector-scroll">
      <div class="panel-section" data-section="layout">
        <div class="section-head">
          <span class="section-num">01</span>
          <h3>版式</h3>
          <span class="section-hint">${esc(styleHint)}</span>
        </div>
        ${styleOptions}
        ${layoutSection(config)}
      </div>
      ${logoSection(config, meta, item, ready, userLogo, userFonts, effectiveInk)}
      ${elementsSection(config, meta, ready, customPatternAssets)}
      ${positionSection(config, meta, groupLayouts)}
      ${fontSection(config, userFonts, effectiveInk, accentColors, item?.kind === 'video')}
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
          <span class="modal-footer-note">选择后会立即加入水印；最多可添加 24 个附加字段。GPS 字段同样会以原始字段名列出，是否加入水印由你决定；导出 JPG 时另有两个复选框。</span>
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

export function buildFieldStyleModalHtml({
  title,
  style,
  globalInk,
  userFonts = [],
  globalFontId = 'mixed',
}) {
  const size = Number.isFinite(Number(style?.size)) ? Number(style.size) : 1;
  const sizePercent = Math.round(size * 100);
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
    /^(?:mixed|sans|serif|mono|logo:(?:mashan|longcang|greatvibes|allura)|user:[A-Za-z0-9_-]{1,80})$/.test(
      style.font,
    )
      ? style.font
      : null;
  const selectedFont = fontFollow ? globalFontId || 'mixed' : storedFont || globalFontId || 'mixed';
  const availableFonts = Array.isArray(userFonts) ? userFonts : [];
  const option = (value, label) =>
    `<option value="${esc(value)}"${selectedFont === value ? ' selected' : ''}>${esc(label)}</option>`;
  const userFontOptions = availableFonts
    .map((font) => option(`user:${font.id}`, `${font.name}（本地字体）`))
    .join('');
  const fontSelect = `
    <select id="fieldFontInput" class="select-input field-font-select" aria-label="字段字体"${fontFollow ? ' disabled' : ''}>
      <optgroup label="内置字体">${BUILTIN_FONTS.map((font) => option(font.id, font.name)).join('')}</optgroup>
      <optgroup label="书法 / 手写">${TEXT_LOGO_FONTS.map((font) => option(`logo:${font.id}`, font.name)).join('')}</optgroup>
      ${userFontOptions ? `<optgroup label="本地上传字体">${userFontOptions}</optgroup>` : ''}
    </select>`;

  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="fieldStyleModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">FIELD TYPOGRAPHY</div>
            <h2 id="fieldStyleModalTitle">${esc(title)} · 文字样式</h2>
            <p>单独调整这个字段的字体、字号、字重与颜色。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body field-style-body">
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
            <input id="fieldSizeInput" type="range" min="60" max="180" step="5" value="${sizePercent}" aria-label="字段字号比例" data-autofocus>
            <div class="field-style-scale"><span>60%</span><span>100%</span><span>180%</span></div>
          </div>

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
              <input id="fieldColorInput" class="color-input" type="color" value="${ink.toLowerCase()}" aria-label="字段独立颜色"${follow ? ' disabled' : ''}>
              <div class="custom-color-info">
                <span>独立颜色</span>
                <code data-field-color-code>${esc(ink)}</code>
              </div>
            </div>
          </div>

        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-quiet" data-action="field-style-reset">恢复默认</button>
          <button type="button" class="btn btn-primary" data-action="close-modal">完成</button>
        </div>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Saved watermark presets                                             */
/* ------------------------------------------------------------------ */

function presetSummary(config) {
  const isOverlay = config.style === 'overlay';
  const isBoard = config.style === 'board';
  let styleText;
  if (isOverlay) {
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
        <div class="preset-item">
          <div class="preset-item-main">
            <b>${esc(preset.name)}</b>
            <em>${esc(presetSummary(preset.config))}${stamp ? ` · ${esc(stamp)}` : ''}</em>
          </div>
          <button type="button" class="btn btn-quiet preset-apply" data-action="apply-preset" data-value="${esc(preset.id)}">套用</button>
          <button type="button" class="btn btn-quiet preset-export" data-action="export-preset" data-value="${esc(preset.id)}" title="导出这个预设" aria-label="导出预设 ${esc(preset.name)}">导出</button>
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
              <button type="button" class="btn btn-quiet" data-action="import-presets" title="从 JSON 文件导入预设">导入</button>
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
