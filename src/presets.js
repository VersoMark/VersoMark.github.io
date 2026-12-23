/**
 * Presets delivered to IndexedDB in batches. They are ordinary presets
 * afterwards: deleting one removes it permanently and that batch is never
 * restored. To ship more defaults later, give the new entries a higher
 * batch number; existing users then receive only the newer batch.
 */
import { NEW_BUILT_IN_PRESETS } from './new-presets.js';

const elementToken = (id) => ({ type: 'element', id });
const separatorToken = (id, glyph = '·') => ({ type: 'separator', id, glyph });
const breakToken = (id) => ({ type: 'break', id });
const makeGroup = (overrides) => ({
  id: 'main',
  name: '主元素组',
  x: 0,
  y: 50,
  frameY: 50,
  scale: 100,
  orientation: 'horizontal',
  rotation: 0,
  rotationMode: 'follow',
  align: 'left',
  collapsed: false,
  hidden: false,
  detached: false,
  frameSide: 'follow',
  boardSide: 'follow',
  ...overrides,
});

const SQUARE_ARCHIVE_GROUPS = [
  makeGroup({
    id: 'main',
    x: 50,
    y: 50,
    align: 'center',
    boardSide: 'follow',
    tokens: [
      elementToken('model'),
      separatorToken('sep-main-model'),
      elementToken('custom:custom-1'),
      breakToken('break-main-identity'),
      elementToken('focal'),
      separatorToken('sep-main-focal'),
      elementToken('aperture'),
      breakToken('break-main-exposure'),
      elementToken('date'),
    ],
  }),
  makeGroup({
    id: 'brand',
    name: '品牌标识',
    x: 50,
    y: 50,
    align: 'center',
    boardSide: 'top',
    tokens: [elementToken('logo')],
  }),
];

const CORNER_OVERLAY_GROUPS = [
  makeGroup({
    id: 'main',
    x: 0,
    y: 100,
    align: 'left',
    tokens: [
      elementToken('model'),
      separatorToken('sep-main-model'),
      elementToken('custom:custom-1'),
      breakToken('break-main-identity'),
      elementToken('date'),
    ],
  }),
  makeGroup({
    id: 'brand',
    name: '品牌标识',
    x: 100,
    y: 0,
    align: 'right',
    tokens: [elementToken('logo')],
  }),
];

const NOIR_GALLERY_GROUPS = [
  makeGroup({
    x: 50,
    y: 50,
    align: 'center',
    tokens: [
      elementToken('logo'),
      separatorToken('sep-main-logo'),
      elementToken('model'),
      separatorToken('sep-main-model'),
      elementToken('custom:custom-1'),
      breakToken('break-main-identity'),
      elementToken('focal'),
      separatorToken('sep-main-focal'),
      elementToken('aperture'),
      separatorToken('sep-main-aperture'),
      elementToken('date'),
    ],
  }),
];

const FOREST_DOUBLE_CONFIG = {
  "style": "board",
  "board": {
    "ratio": "original",
    "zone": "bottom",
    "padding": 2,
    "radius": 3.5,
    "shadow": 85,
    "keepOriginalSize": false,
    "sideMode": "opposite"
  },
  "frame": {
    "kind": "full",
    "side": "bottom",
    "fullMode": "equal",
    "fullWidth": 8.5,
    "fullThinWidth": 4,
    "fullInfoWidth": 10,
    "singleWidth": 12,
    "zone": "bottom",
    "sideRotation": "rotate"
  },
  "overlay": {
    "inset": 5,
    "tone": "auto"
  },
  "video": {
    "fixAutoColor": false
  },
  "typography": {
    "fontId": "mixed"
  },
  "paperPreset": "blur",
  "paperAccent": 0,
  "paperBlur": 100,
  "paperColor": "#2F3531",
  "inkColor": "#F7F1E6",
  "logo": {
    "mode": "auto",
    "brand": null,
    "variant": "auto",
    "customColor": "#B2492F",
    "scale": 1,
    "prevMode": "auto",
    "text": "",
    "font": "mashan"
  },
  "elements": {
    "model": true,
    "lens": true,
    "focal": true,
    "aperture": true,
    "shutter": true,
    "iso": true,
    "date": false
  },
  "customTexts": [
    {
      "id": "custom-1",
      "text": "YourName"
    }
  ],
  "customPatterns": [],
  "extraFields": [],
  "fieldStyles": {
    "custom:custom-1": {
      "fontFollow": false,
      "font": "logo:greatvibes"
    }
  },
  "elementGroupsVersion": 2,
  "elementGroups": [
    {
      "id": "main",
      "name": "主元素组",
      "x": 100,
      "y": 100,
      "frameY": 50,
      "scale": 100,
      "orientation": "horizontal",
      "direction": "top",
      "rotationMode": "follow",
      "align": "right",
      "collapsed": true,
      "hidden": false,
      "detached": false,
      "frameSide": "follow",
      "boardSide": "follow",
      "tokens": [
        {
          "type": "element",
          "id": "model"
        },
        {
          "type": "separator",
          "id": "sep-main-model",
          "glyph": "·"
        },
        {
          "type": "element",
          "id": "custom:custom-1"
        },
        {
          "type": "break",
          "id": "break-main-identity"
        },
        {
          "type": "element",
          "id": "lens"
        },
        {
          "type": "separator",
          "id": "sep-main-lens",
          "glyph": "·"
        },
        {
          "type": "element",
          "id": "focal"
        },
        {
          "type": "separator",
          "id": "sep-main-focal",
          "glyph": "·"
        },
        {
          "type": "element",
          "id": "aperture"
        },
        {
          "type": "separator",
          "id": "sep-main-aperture",
          "glyph": "·"
        },
        {
          "type": "element",
          "id": "shutter"
        },
        {
          "type": "separator",
          "id": "sep-main-shutter",
          "glyph": "·"
        },
        {
          "type": "element",
          "id": "iso"
        }
      ]
    },
    {
      "id": "group-mxpb03o63i6zi",
      "name": "元素组 2",
      "x": 0,
      "y": 0,
      "frameY": 50,
      "scale": 100,
      "orientation": "horizontal",
      "direction": "top",
      "rotationMode": "follow",
      "align": "left",
      "collapsed": true,
      "hidden": false,
      "detached": false,
      "frameSide": "top",
      "boardSide": "top",
      "tokens": [
        {
          "type": "element",
          "id": "logo"
        }
      ]
    }
  ],
  "output": {
    "format": "jpeg",
    "quality": 1,
    "qualityVersion": 2,
    "keepExif": true,
    "keepGps": true,
    "videoCodec": "h264",
    "maskOnly": false
  }
};

const ACCENT_EDITORIAL_CONFIG = {
  "style": "frame",
  "board": {
    "ratio": "original",
    "zone": "bottom",
    "sideMode": "info",
    "sideRotation": "rotate",
    "padding": 6,
    "radius": 3.5,
    "shadow": 35,
    "keepOriginalSize": false
  },
  "frame": {
    "kind": "full",
    "side": "bottom",
    "fullMode": "weighted",
    "fullWidth": 11.5,
    "fullThinWidth": 5.5,
    "fullInfoWidth": 16.5,
    "singleWidth": 8.5,
    "zone": "right",
    "sideRotation": "upright"
  },
  "overlay": {
    "inset": 4.5,
    "tone": "auto"
  },
  "video": {
    "fixAutoColor": false
  },
  "typography": {
    "fontId": "mixed"
  },
  "paperPreset": "auto",
  "paperAccent": 0,
  "paperBlur": 50,
  "paperColor": "#E9E1D4",
  "inkColor": "#26231F",
  "logo": {
    "mode": "auto",
    "brand": null,
    "variant": "auto",
    "customColor": "#B2492F",
    "scale": 1,
    "prevMode": "auto",
    "text": "",
    "font": "mashan"
  },
  "elements": {
    "model": true,
    "lens": true,
    "focal": true,
    "aperture": true,
    "shutter": true,
    "iso": true,
    "date": false
  },
  "customTexts": [
    {
      "id": "custom-1",
      "text": "YourName"
    }
  ],
  "customPatterns": [],
  "extraFields": [],
  "fieldStyles": {
    "custom:custom-1": {
      "fontFollow": false,
      "font": "logo:greatvibes"
    }
  },
  "elementGroupsVersion": 2,
  "elementGroups": [
    {
      "id": "main",
      "name": "主元素组",
      "x": 50,
      "y": 100,
      "frameY": 50,
      "scale": 75,
      "orientation": "vertical",
      "direction": "top",
      "rotationMode": "follow",
      "align": "center",
      "collapsed": false,
      "hidden": false,
      "detached": false,
      "frameSide": "follow",
      "boardSide": "follow",
      "tokens": [
        {
          "type": "element",
          "id": "logo"
        },
        {
          "type": "separator",
          "id": "sep-main-logo",
          "glyph": "|"
        },
        {
          "type": "element",
          "id": "model"
        },
        {
          "type": "separator",
          "id": "sep-main-model",
          "glyph": "·"
        },
        {
          "type": "break",
          "id": "break-mxr2kd31ou08n"
        },
        {
          "type": "element",
          "id": "custom:custom-1"
        },
        {
          "type": "break",
          "id": "break-main-identity"
        },
        {
          "type": "element",
          "id": "lens"
        },
        {
          "type": "break",
          "id": "break-mxr2kcu3npzr4"
        },
        {
          "type": "separator",
          "id": "sep-main-lens",
          "glyph": "·"
        },
        {
          "type": "element",
          "id": "focal"
        },
        {
          "type": "separator",
          "id": "sep-main-focal",
          "glyph": "·"
        },
        {
          "type": "element",
          "id": "aperture"
        },
        {
          "type": "separator",
          "id": "sep-main-aperture",
          "glyph": "·"
        },
        {
          "type": "break",
          "id": "break-mxr2kddiq40ec"
        },
        {
          "type": "element",
          "id": "shutter"
        },
        {
          "type": "separator",
          "id": "sep-main-shutter",
          "glyph": "·"
        },
        {
          "type": "element",
          "id": "iso"
        }
      ]
    }
  ],
  "output": {
    "format": "jpeg",
    "quality": 1,
    "qualityVersion": 2,
    "keepExif": false,
    "keepGps": false,
    "videoCodec": "h264",
    "maskOnly": false
  }
};

export const BUILT_IN_PRESETS = [
  {
    id: 'builtin-white-editorial',
    batch: 1,
    addedAt: '2026-12-17T12:00:00+08:00',
    name: '白场手记',
    config: {
      style: 'frame',
      frame: {
        kind: 'full',
        fullMode: 'equal',
        fullWidth: 6.5,
        zone: 'bottom',
        sideRotation: 'rotate',
      },
      paperPreset: 'white',
      inkColor: '#1F1D1A',
      typography: { fontId: 'serif' },
      logo: { mode: 'auto', scale: 1 },
      elements: {
        model: true,
        lens: true,
        focal: true,
        aperture: true,
        shutter: true,
        iso: false,
        date: true,
      },
      customTexts: [{ id: 'custom-1', text: '© 2026 你的名字' }],
    },
  },
  {
    id: 'builtin-noir-gallery',
    batch: 1,
    addedAt: '2026-12-17T12:00:00+08:00',
    name: '墨夜画廊',
    config: {
      style: 'board',
      board: {
        ratio: '4:5',
        zone: 'bottom',
        sideMode: 'info',
        sideRotation: 'rotate',
        padding: 5,
        radius: 3,
        shadow: 45,
        keepOriginalSize: false,
      },
      paperPreset: 'charcoal',
      inkColor: '#F1EBDD',
      typography: { fontId: 'mixed' },
      logo: { mode: 'auto', scale: 0.95 },
      elements: {
        model: true,
        lens: false,
        focal: true,
        aperture: true,
        shutter: false,
        iso: false,
        date: true,
      },
      customTexts: [{ id: 'custom-1', text: '© 2026 你的名字' }],
      elementGroups: NOIR_GALLERY_GROUPS,
    },
  },
  {
    id: 'builtin-film-overlay',
    batch: 1,
    addedAt: '2026-12-17T12:00:00+08:00',
    name: '胶片浮字',
    config: {
      style: 'overlay',
      overlay: { inset: 5, tone: 'auto' },
      typography: { fontId: 'mixed' },
      logo: { mode: 'auto', scale: 0.95 },
      elements: {
        model: true,
        lens: true,
        focal: false,
        aperture: false,
        shutter: false,
        iso: false,
        date: true,
      },
      customTexts: [{ id: 'custom-1', text: '© 2026 你的名字' }],
    },
  },
  {
    id: 'builtin-pine-side',
    batch: 1,
    addedAt: '2026-12-17T12:00:00+08:00',
    name: '松墨侧签',
    config: {
      style: 'frame',
      frame: {
        kind: 'single',
        side: 'left',
        singleWidth: 9,
        sideRotation: 'rotate',
      },
      paperPreset: 'pine',
      inkColor: '#EEE8DA',
      typography: { fontId: 'serif' },
      logo: { mode: 'auto', scale: 1 },
      elements: {
        model: true,
        lens: false,
        focal: false,
        aperture: true,
        shutter: false,
        iso: false,
        date: false,
      },
      customTexts: [{ id: 'custom-1', text: '© 2026 你的名字' }],
    },
  },
  {
    id: 'builtin-brand-panel',
    batch: 1,
    addedAt: '2026-12-17T17:30:00+08:00',
    name: '雾面方册',
    config: {
      style: 'board',
      board: {
        ratio: '1:1',
        zone: 'bottom',
        sideMode: 'opposite',
        sideRotation: 'rotate',
        padding: 5,
        radius: 3,
        shadow: 32,
        keepOriginalSize: false,
      },
      paperPreset: 'fog',
      inkColor: '#25231F',
      typography: { fontId: 'serif' },
      logo: { mode: 'auto', scale: 1.1 },
      elements: {
        model: true,
        lens: false,
        focal: true,
        aperture: true,
        shutter: false,
        iso: false,
        date: true,
      },
      customTexts: [{ id: 'custom-1', text: '© 2026 你的名字' }],
      elementGroups: SQUARE_ARCHIVE_GROUPS,
    },
  },
  {
    id: 'builtin-forest-frame',
    batch: 1,
    addedAt: '2026-12-17T17:30:00+08:00',
    name: '雾林双签',
    config: FOREST_DOUBLE_CONFIG,
  },
  {
    id: 'builtin-clay-archive',
    batch: 1,
    addedAt: '2026-12-17T17:30:00+08:00',
    name: '色域画报',
    config: ACCENT_EDITORIAL_CONFIG,
  },
  {
    id: 'builtin-corner-overlay',
    batch: 1,
    addedAt: '2026-12-17T17:30:00+08:00',
    name: '双角浮印',
    config: {
      style: 'overlay',
      overlay: { inset: 5, tone: 'auto' },
      typography: { fontId: 'serif' },
      logo: { mode: 'auto', scale: 1.05 },
      elements: {
        model: true,
        lens: false,
        focal: false,
        aperture: false,
        shutter: false,
        iso: false,
        date: true,
      },
      customTexts: [{ id: 'custom-1', text: '© 2026 你的名字' }],
      elementGroups: CORNER_OVERLAY_GROUPS,
    },
  },

  ...NEW_BUILT_IN_PRESETS,
];

function presetBatch(preset) {
  const batch = Math.trunc(Number(preset?.batch));
  return batch > 0 ? batch : 1;
}

export function latestBuiltInPresetBatch(presets) {
  return (Array.isArray(presets) ? presets : []).reduce(
    (latest, preset) => Math.max(latest, presetBatch(preset)),
    0,
  );
}

/**
 * Returns only presets from batches newer than the stored marker. A missing
 * marker imports everything; an existing marker never re-adds its old batches.
 */
export function selectBuiltInPresets(presets, storedBatch) {
  const list = Array.isArray(presets) ? presets : [];
  const markerBatch = Math.max(0, Math.trunc(Number(storedBatch)) || 0);
  return list.filter((preset) => presetBatch(preset) > markerBatch);
}
