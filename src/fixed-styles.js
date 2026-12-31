/**
 * Developer-designed fixed watermark layouts. They intentionally override the
 * visual settings that the normal editor exposes, while leaving per-photo field
 * data overrides and logo source/mode controls available.
 */
import { normalizeElementGroups } from './element-groups.js';
import { VIEWFINDER_SHUTTER_QUOTE_STYLE } from './text-items.js';

const DARK_ACCENT = '#3B332D';
const FILM_FONT = 'ark-pixel-12px-monospaced';
const FILM_LOGO_SCALE = 0.5667;
const FILM_MODEL_SIZE = 1;
const FILM_DETAIL_SIZE = 1.5741;
const FILM_CUSTOM_SIZE = 1.0526;
const VIEWFINDER_GREEN = '#A6D24E';
const VIEWFINDER_FONT = 'dseg7classic-bolditalic';
const VIEWFINDER_LOGO_SCALE = 0.72;
const VIEWFINDER_DETAIL_SIZE = 1.35;
const VIEWFINDER_MODE_SIZE = 0.54;

export const FIXED_STYLE_DESCRIPTION = '开发者设计的固定版式';

/** Common film-stock colour themes. Only these presets are offered. */
export const FIXED_FILM_COLORS = [
  { id: 'classic', name: '黑金', paper: '#171614', ink: '#E6A64A' },
  { id: 'amber', name: '暖棕', paper: '#3B2A1E', ink: '#F0CCA0' },
  { id: 'olive', name: '橄榄', paper: '#283021', ink: '#D9D08A' },
  { id: 'navy', name: '海军蓝', paper: '#1B2838', ink: '#E8C98B' },
  { id: 'wine', name: '酒红', paper: '#351C1B', ink: '#F0C4A1' },
  { id: 'silver', name: '银盐', paper: '#2A2F2C', ink: '#E8E6DD' },
];

/** Solid swatches for the two blocks of the split-colour layout. */
export const FIXED_SPLIT_LEFT_COLORS = [
  '#B85C3B',
  '#C4473A',
  '#315A7A',
  '#456B52',
  '#2B2926',
  '#C9973F',
];

export const FIXED_SPLIT_RIGHT_COLORS = [
  '#F4EFE4',
  '#FFFFFF',
  '#E8DDC8',
  '#E2E4E1',
  '#DCE7E8',
  '#EFE0DA',
];

export function fixedFilmColorId(config) {
  const paper = String(config?.paperColor || '').toUpperCase();
  const ink = String(config?.inkColor || '').toUpperCase();
  return (
    FIXED_FILM_COLORS.find(
      (color) => color.paper.toUpperCase() === paper && color.ink.toUpperCase() === ink,
    )?.id || ''
  );
}

function element(id) {
  return { type: 'element', id };
}

function separator(id, glyph, color = '') {
  return {
    type: 'separator',
    id,
    glyph,
    ...(color ? { style: { color } } : {}),
  };
}

function lineBreak(id) {
  return { type: 'break', id };
}

function baseGroup(overrides = {}) {
  return {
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
    tokens: [],
    ...overrides,
  };
}

const filmGroups = [
  baseGroup({
    x: 0,
    frameY: 0,
    scale: 82,
    align: 'left',
    tokens: [
      element('logo'),
      separator('fixed-film-sep-1', ' '),
      element('model'),
      separator('fixed-film-sep-2', ' '),
      element('focal'),
      separator('fixed-film-sep-3', ' '),
      element('aperture'),
      separator('fixed-film-sep-4', ' '),
      element('shutter'),
      separator('fixed-film-sep-5', ' '),
      element('iso'),
    ],
  }),
  baseGroup({
    id: 'fixed-film-custom',
    name: '胶片落款',
    x: 100,
    frameY: 0,
    scale: 82,
    align: 'right',
    frameSide: 'bottom',
    tokens: [element('custom:custom-1')],
  }),
];

const duotoneGroups = [
  baseGroup({
    x: 0,
    frameY: 50,
    scale: 94,
    align: 'left',
    tokens: [
      element('logo'),
      separator('fixed-duotone-sep-1', ' '),
      element('model'),
      lineBreak('fixed-duotone-break-1'),
      element('lens'),
    ],
  }),
  baseGroup({
    id: 'fixed-duotone-detail',
    name: '异色信息',
    x: 100,
    frameY: 50,
    scale: 108,
    align: 'right',
    tokens: [
      element('focal'),
      separator('fixed-duotone-sep-2', ' '),
      element('aperture'),
      separator('fixed-duotone-sep-3', ' '),
      element('shutter'),
      separator('fixed-duotone-sep-4', ' '),
      element('iso'),
      lineBreak('fixed-duotone-break-2'),
      element('date'),
      separator('fixed-duotone-sep-5', ' '),
      element('custom:custom-1'),
    ],
  }),
];

const viewfinderGroups = [
  baseGroup({
    name: '取景信息',
    x: 50,
    frameY: 50,
    scale: 100,
    align: 'center',
    tokens: [
      element('shutter'),
      separator('fixed-viewfinder-sep-1', ' '),
      element('aperture'),
      separator('fixed-viewfinder-sep-2', ' '),
      element('custom:custom-1'),
      separator('fixed-viewfinder-sep-3', ' '),
      element('iso'),
    ],
  }),
];

const filmFrame = {
  kind: 'full',
  side: 'bottom',
  fullMode: 'opposite',
  fullWidth: 10,
  fullThinWidth: 2.6,
  fullInfoWidth: 14,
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
  infoColor: '#E6A64A',
  sideColors: { top: '', right: '', bottom: '', left: '' },
};

const duotoneFrame = {
  ...filmFrame,
  kind: 'single',
  side: 'bottom',
  singleWidth: 15,
  zone: 'bottom',
  sideRotation: 'rotate',
  borderColorMode: 'uniform',
  infoColor: '#B85C3B',
};

const viewfinderFrame = {
  ...filmFrame,
  kind: 'full',
  side: 'bottom',
  fullMode: 'custom',
  // The renderer keeps the photo window at the selected 3:2/4:3 aspect and
  // solves the side margins so the complete exported frame has that same
  // aspect. The shallow top margin and deeper bottom margin remain the
  // reference proportions for the green viewfinder readout.
  fullMargins: { top: 4.1, right: 66, bottom: 26, left: 66 },
  fullWidth: 6,
  fullThinWidth: 4,
  fullInfoWidth: 10,
  zone: 'bottom',
  sideRotation: 'rotate',
  borderColorMode: 'uniform',
  infoColor: VIEWFINDER_GREEN,
};

const filmPreview = `
  <svg viewBox="0 0 280 150" aria-hidden="true">
    <rect width="280" height="150" fill="#171614"/>
    <rect x="10" y="32" width="260" height="86" fill="#C6C9B7"/>
    <path d="M10 118 78 50 118 88 164 44 270 118Z" fill="#7F8C79"/>
    <path d="M10 118 102 87 270 118Z" fill="#98A48E"/>
    <circle cx="218" cy="56" r="9" fill="#E7B49A"/>
    <g fill="#F4EBDD">
      <rect x="13" y="7" width="15" height="11" rx="2"/><rect x="43" y="7" width="15" height="11" rx="2"/><rect x="73" y="7" width="15" height="11" rx="2"/><rect x="103" y="7" width="15" height="11" rx="2"/><rect x="133" y="7" width="15" height="11" rx="2"/><rect x="163" y="7" width="15" height="11" rx="2"/><rect x="193" y="7" width="15" height="11" rx="2"/><rect x="223" y="7" width="15" height="11" rx="2"/><rect x="253" y="7" width="15" height="11" rx="2"/>
      <rect x="13" y="132" width="15" height="11" rx="2"/><rect x="43" y="132" width="15" height="11" rx="2"/><rect x="73" y="132" width="15" height="11" rx="2"/><rect x="103" y="132" width="15" height="11" rx="2"/><rect x="133" y="132" width="15" height="11" rx="2"/><rect x="163" y="132" width="15" height="11" rx="2"/><rect x="193" y="132" width="15" height="11" rx="2"/><rect x="223" y="132" width="15" height="11" rx="2"/><rect x="253" y="132" width="15" height="11" rx="2"/>
    </g>
  </svg>`;
const duotonePreview = `
  <svg viewBox="0 0 280 150" aria-hidden="true">
    <rect width="280" height="150" fill="#B8BBA8"/>
    <path d="M0 108 65 36 105 76 151 25 238 108 280 62 280 120 0 120Z" fill="#7D8976"/>
    <path d="M0 108 61 76 120 102 190 63 280 108 280 120 0 120Z" fill="#98A48D"/>
    <circle cx="214" cy="44" r="9" fill="#E7B49A"/>
    <rect x="0" y="108" width="280" height="42" fill="#F4EFE4"/>
    <rect x="0" y="108" width="93" height="42" fill="#B85C3B"/>
  </svg>`;
const viewfinderPreview = `
  <svg viewBox="0 0 280 150" aria-hidden="true">
    <rect width="280" height="150" fill="#020403"/>
    <rect x="50" y="5" width="180" height="120" fill="#253a16"/>
    <path d="M88 125 102 63 111 42 120 64 137 125Z" fill="#4D3E22"/>
    <path d="M137 125 156 55 170 28 183 59 196 125Z" fill="#5A4828"/>
    <path d="M102 62 70 42M170 58 218 31M155 78 228 61" stroke="#4D3E22" stroke-width="5" fill="none" stroke-linecap="round"/>
    <g fill="#6E8B3D">
      <circle cx="64" cy="42" r="17"/><circle cx="91" cy="28" r="20"/><circle cx="121" cy="37" r="16"/><circle cx="147" cy="22" r="18"/><circle cx="181" cy="25" r="15"/><circle cx="208" cy="39" r="17"/><circle cx="227" cy="56" r="12"/><circle cx="77" cy="72" r="13"/><circle cx="206" cy="85" r="16"/>
    </g>
    <g fill="#93B357"><circle cx="76" cy="49" r="9"/><circle cx="118" cy="52" r="8"/><circle cx="160" cy="38" r="9"/><circle cx="201" cy="59" r="7"/><circle cx="223" cy="72" r="6"/></g>
    <g fill="#A6D24E">
      <circle cx="66" cy="135" r="2.8"/>
      <path d="M78 132.5v-2.5h2.5M87.5 130h2.5v2.5M90 138.5v2.5h-2.5M80.5 141h-2.5v-2.5" fill="none" stroke="#A6D24E" stroke-width="1.1"/>
      <circle cx="81.5" cy="133" r="0.8"/><circle cx="84" cy="133" r="0.8"/><circle cx="86.5" cy="133" r="0.8"/>
      <circle cx="81.5" cy="135.5" r="0.8"/><circle cx="84" cy="135.5" r="0.8"/><circle cx="86.5" cy="135.5" r="0.8"/>
      <circle cx="81.5" cy="138" r="0.8"/><circle cx="84" cy="138" r="0.8"/><circle cx="86.5" cy="138" r="0.8"/>
      <rect x="100" y="132" width="5" height="8"/><rect x="108" y="132" width="5" height="8"/><rect x="116" y="132" width="5" height="8"/>
      <rect x="129" y="132" width="4" height="8"/><rect x="136" y="132" width="4" height="8"/><rect x="143" y="132" width="4" height="8"/>
      <rect x="155" y="131" width="5" height="9" transform="skewX(-8)"/>
      <rect x="171" y="135" width="15" height="3"/><rect x="193" y="132" width="5" height="8"/><rect x="201" y="132" width="5" height="8"/><rect x="209" y="132" width="5" height="8"/>
      <rect x="221" y="132" width="2" height="8"/><rect x="226" y="132" width="2" height="8"/><rect x="231" y="132" width="5" height="8"/><rect x="241" y="132" width="2" height="8"/><rect x="246" y="132" width="5" height="8"/>
    </g>
  </svg>`;

/** A small montage so the fixed-style card does not look film-only. */
export const FIXED_COLLAGE_PREVIEW = `
  <svg viewBox="0 0 280 150" aria-hidden="true">
    <g transform="translate(2 47) rotate(-5 48 36)">
      <g transform="scale(0.762)">
        <rect x="0" y="0" width="126" height="94" rx="6" fill="#171614"/>
        <g fill="#F4EBDD">
          <rect x="8" y="8" width="12" height="9" rx="2"/><rect x="30" y="8" width="12" height="9" rx="2"/><rect x="52" y="8" width="12" height="9" rx="2"/><rect x="74" y="8" width="12" height="9" rx="2"/><rect x="96" y="8" width="12" height="9" rx="2"/>
          <rect x="8" y="77" width="12" height="9" rx="2"/><rect x="30" y="77" width="12" height="9" rx="2"/><rect x="52" y="77" width="12" height="9" rx="2"/><rect x="74" y="77" width="12" height="9" rx="2"/><rect x="96" y="77" width="12" height="9" rx="2"/>
        </g>
        <rect x="7" y="24" width="112" height="47" fill="#C6C9B7"/>
        <path d="M7 71 38 39 55 56 74 32 119 71Z" fill="#7F8C79"/>
        <path d="M7 71 43 55 119 71Z" fill="#98A48E"/>
        <circle cx="95" cy="38" r="6" fill="#E7B49A"/>
      </g>
    </g>
    <g transform="translate(178 47) rotate(5 48 36)">
      <g transform="scale(0.762)">
        <rect x="0" y="0" width="126" height="94" rx="6" fill="#F4EFE4"/>
        <rect x="0" y="0" width="126" height="62" fill="#B8BBA8"/>
        <path d="M0 62 30 28 49 48 68 21 112 62Z" fill="#7D8976"/>
        <path d="M0 62 32 46 126 62Z" fill="#98A48D"/>
        <circle cx="96" cy="26" r="6" fill="#E7B49A"/>
        <rect x="0" y="62" width="44" height="32" fill="#B85C3B"/>
        <rect x="44" y="62" width="82" height="32" fill="#F4EFE4"/>
      </g>
    </g>
    <g transform="translate(90 19)">
      <rect x="0" y="0" width="100" height="76" rx="6" fill="#020403"/>
      <rect x="20" y="6" width="60" height="42" fill="#253a16"/>
      <path d="M31 48 37 23 42 13 46 23 53 48Z" fill="#4D3E22"/>
      <path d="M49 48 56 21 62 9 68 23 73 48Z" fill="#5A4828"/>
      <path d="M37 23 26 16M62 21 80 11M56 30 84 22" stroke="#4D3E22" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <g fill="#6E8B3D"><circle cx="24" cy="15" r="7"/><circle cx="35" cy="9" r="8"/><circle cx="47" cy="14" r="6"/><circle cx="57" cy="7" r="7"/><circle cx="68" cy="9" r="6"/><circle cx="78" cy="15" r="7"/><circle cx="83" cy="24" r="5"/><circle cx="29" cy="28" r="5"/><circle cx="80" cy="32" r="6"/></g>
      <g fill="#A6D24E">
        <circle cx="27" cy="61" r="1.8"/>
        <rect x="33" y="56" width="8" height="9" rx="1" fill="none" stroke="#A6D24E" stroke-width="1.2"/>
        <circle cx="37" cy="60.5" r="2" fill="none" stroke="#A6D24E" stroke-width="1.2"/>
        <circle cx="37" cy="60.5" r="0.8"/>
        <rect x="46" y="57" width="4" height="8"/><rect x="52" y="57" width="4" height="8"/><rect x="58" y="57" width="4" height="8"/>
        <rect x="66" y="57" width="3" height="8"/><rect x="72" y="57" width="3" height="8"/>
        <rect x="81" y="62" width="14" height="2"/>
      </g>
    </g>
  </svg>`;

export const FIXED_STYLES = [
  {
    id: 'film',
    name: '胶片',
    description: '35mm 齿孔边框',
    customText: 'YOURNAME',
    flexibleElements: ['focal', 'aperture', 'shutter', 'iso'],
    hiddenElements: ['lens', 'date', 'gps'],
    customTextToggle: true,
    preview: filmPreview,
  },
  {
    id: 'duotone',
    name: '拼色',
    description: '底部双色信息栏',
    customText: '',
    flexibleElements: ['lens'],
    hiddenElements: ['gps'],
    customTextToggle: false,
    preview: duotonePreview,
  },
  {
    id: 'viewfinder',
    name: '光学取景器',
    description: '黑色取景框 · 绿色读数',
    customText: 'A',
    flexibleElements: [],
    hiddenElements: ['model', 'lens', 'focal', 'date', 'gps'],
    customTextToggle: true,
    hideCustomTexts: true,
    allowLogo: false,
    preview: viewfinderPreview,
  },
];

export const FIXED_STYLE_IDS = FIXED_STYLES.map((style) => style.id);

export function fixedStylePolicy(id) {
  const style = fixedStyleById(id);
  return {
    flexibleElements: [...(style.flexibleElements || [])],
    hiddenElements: [...(style.hiddenElements || [])],
    customTextToggle: style.customTextToggle !== false,
    hideCustomTexts: style.hideCustomTexts === true,
    allowLogo: style.allowLogo !== false,
  };
}

export function fixedStyleById(id) {
  return FIXED_STYLES.find((style) => style.id === id) || FIXED_STYLES[0];
}

export function fixedStyleName(id) {
  return fixedStyleById(id).name;
}

export function fixedVisualConfig(id) {
  const style = fixedStyleById(id);
  const styleId = style.id;
  const isFilm = styleId === 'film';
  const isViewfinder = styleId === 'viewfinder';
  const fieldStyles = {};
  let fieldAffixes = {};
  let frame = duotoneFrame;
  let paperColor = '#F4EFE4';
  let inkColor = '#FFF8EF';
  let typography = { fontId: 'sans' };
  let logoFont = 'serif';
  let logoWeight = '600';
  let logoScale = 0.8;
  let logoMode = 'text';
  let elements = {
    model: true,
    lens: true,
    focal: true,
    aperture: true,
    shutter: true,
    iso: true,
    date: true,
  };
  let dateSeparator = '-';
  let dateShowTime = true;
  let elementGroups = duotoneGroups;

  if (isFilm) {
    const filmStyle = (size) => ({
      fontFollow: false,
      font: `logo:${FILM_FONT}`,
      weight: 400,
      size,
    });
    fieldStyles.model = filmStyle(FILM_MODEL_SIZE);
    fieldStyles.lens = filmStyle(FILM_DETAIL_SIZE);
    for (const key of ['focal', 'aperture', 'shutter', 'iso', 'date']) {
      fieldStyles[key] = filmStyle(FILM_DETAIL_SIZE);
    }
    fieldStyles['custom:custom-1'] = filmStyle(FILM_CUSTOM_SIZE);
    frame = filmFrame;
    paperColor = '#171614';
    inkColor = '#E6A64A';
    typography = { fontId: 'mono' };
    logoFont = FILM_FONT;
    logoWeight = '400';
    logoScale = FILM_LOGO_SCALE;
    elements = {
      model: true,
      lens: false,
      focal: true,
      aperture: true,
      shutter: true,
      iso: true,
      date: false,
    };
    dateSeparator = '.';
    dateShowTime = false;
    elementGroups = filmGroups;
  } else if (isViewfinder) {
    const pixelStyle = (size) => ({
      fontFollow: false,
      font: `logo:${VIEWFINDER_FONT}`,
      weight: 400,
      size,
    });
    fieldStyles.shutter = pixelStyle(VIEWFINDER_DETAIL_SIZE);
    fieldStyles.aperture = pixelStyle(VIEWFINDER_DETAIL_SIZE);
    fieldStyles.iso = pixelStyle(VIEWFINDER_DETAIL_SIZE);
    fieldStyles['custom:custom-1'] = {
      fontFollow: false,
      font: 'sans',
      weight: 500,
      size: VIEWFINDER_MODE_SIZE,
      vertical: 15,
    };
    fieldAffixes = {
      shutter: {
        prefix: '',
        suffix: '',
        suffixStyle: { ...VIEWFINDER_SHUTTER_QUOTE_STYLE },
      },
      aperture: {
        prefix: 'F ',
        suffix: '',
        prefixStyle: {
          fontFollow: false,
          font: 'sans',
          weight: 500,
          size: 0.82,
          vertical: 100,
          italic: true,
        },
      },
      iso: {
        prefix: 'ISO ',
        suffix: '',
        prefixStyle: {
          fontFollow: false,
          font: 'sans',
          weight: 500,
          size: 0.48,
          vertical: 100,
        },
      },
    };
    frame = viewfinderFrame;
    paperColor = '#000000';
    inkColor = VIEWFINDER_GREEN;
    typography = { fontId: 'mono' };
    logoMode = 'none';
    logoFont = VIEWFINDER_FONT;
    logoWeight = '400';
    logoScale = VIEWFINDER_LOGO_SCALE;
    elements = {
      model: false,
      lens: false,
      focal: false,
      aperture: true,
      shutter: true,
      iso: true,
      date: false,
    };
    dateSeparator = '.';
    dateShowTime = false;
    elementGroups = viewfinderGroups;
  } else {
    for (const key of ['focal', 'aperture', 'shutter', 'iso', 'date', 'custom:custom-1']) {
      fieldStyles[key] = { colorFollow: false, color: DARK_ACCENT };
    }
  }

  return {
    style: 'frame',
    fixed: { enabled: true, styleId },
    frame,
    paperPreset: 'custom',
    paperColor,
    inkColor,
    inkFollowPaper: false,
    paperAccent: 0,
    paperBlur: 50,
    paperOverlayStrength: 0,
    paperOverlayColor: '#FFFFFF',
    typography,
    logo: {
      mode: logoMode,
      autoMake: true,
      font: logoFont,
      weight: logoWeight,
      scale: logoScale,
      colorFollow: true,
      color: '',
      variant: 'auto',
      prevMode: 'text',
    },
    elements,
    fieldStyles,
    fieldAffixes,
    dateSeparator,
    dateShowDate: true,
    dateShowTime,
    modelBrandAuto: false,
    viewfinder: {
      aspect: 'auto',
      metering: 'evaluative',
      counterMode: 'remaining',
      counter: 100,
      buffer: 11,
    },
    customPatterns: [],
    extraFields: [],
    nestedShadow: false,
    nestedShadowStrength: 55,
    elementGroups,
  };
}

export function applyFixedStyle(config, id) {
  if (!config) return null;
  const style = fixedStyleById(id);
  const visual = JSON.parse(JSON.stringify(fixedVisualConfig(style.id)));
  const keepLogoHidden =
    config.fixed?.enabled === true && config.logo?.mode === 'none';
  Object.assign(config, visual, {
    customTexts: [
      {
        id: 'custom-1',
        text: style.customText || '',
        enabled: true,
      },
    ],
    logo: {
      ...(config.logo && typeof config.logo === 'object' ? config.logo : {}),
      ...visual.logo,
      ...(keepLogoHidden
        ? { mode: 'none', prevMode: 'text' }
        : { prevMode: 'text' }),
    },
  });
  normalizeElementGroups(config);
  return style;
}
