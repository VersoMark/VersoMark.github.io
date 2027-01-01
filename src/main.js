import './styles.css';
import { icon, hydrateIcons } from './icons.js';
import { initSegmentedControls, syncSegmentedControls } from './segmented-controls.js';
import { BOARD_RATIO_OPTIONS, boardEqualAllowed, normalizeBoardZone } from './board.js';
import {
  FRAME_FULL_INFO_MAX,
  FRAME_FULL_THIN_MAX,
  FRAME_FULL_THIN_MIN,
  frameFitSpec,
  solveFrameFitInfo,
} from './frame-fit.js';
import {
  clearLayoutFields,
  effectiveLayoutStack,
  findActiveLayout,
  layoutStyleDescription,
  layoutStyleName,
  leaveLayoutEdit,
  newLayoutId,
  prepareLayoutEdit,
  snapshotLayoutVisual,
  switchLayoutMode,
  syncLayoutWorkspace,
} from './layout-workspace.js';
import { SAMPLES } from './samples.js';
import {
  FIXED_FILM_COLORS,
  FIXED_STYLES,
  applyFixedStyle,
  fixedStyleById,
  fixedStylePolicy,
} from './fixed-styles.js';
import {
  BRANDS,
  BRAND_MAPPING_OPTIONS,
  LOGO_GROUPS,
  brandById,
  brandLogo,
  detectBrand,
  inferVendorName,
  makeBrandName,
  resolveLogo,
} from './logos.js';
import {
  builtinBrandDisplayNameForSource,
  builtinBrandMappingCount,
  builtinModelDisplayNameForModel,
  builtinModelDisplayNameForSource,
  builtinModelMappingCount,
  customModelDisplayNameForModel,
  listBuiltinBrandMappings,
  listBuiltinModelMappings,
  normalizeModelMappingKey,
  setCustomBrandMappings,
} from './brand-mappings.js';
import { buildMetadata, extractMetadata, formatKeyFromMime } from './exif.js';
import {
  GPS_PROVIDERS,
  ensureGpsLocation,
  formatGpsCoordinates,
  getGpsApiKey,
  gpsFieldStatus,
  gpsModalStatusText,
  gpsProviderById,
  normalizeGpsSettings,
  setGpsApiKey,
  setGpsLocationChangeHandler,
} from './gps.js';
import {
  extraFieldId,
  labelForExtraField,
  listExtraFieldCandidates,
  resolveExtraFieldValue,
} from './exif-fields.js';
import { addJpegMetadata, addPngMetadata, addWebpMetadata } from './jpeg-meta.js';
import {
  BASE_ELEMENT_KEYS,
  ELEMENT_GROUP_LIMIT,
  MAIN_GROUP_ID,
  cycleSeparatorGlyph,
  makeBreakToken,
  makeSeparatorToken,
  newGroupId,
  newTokenId,
  normalizeElementGroups,
  removeElementTokenFromGroups,
  normalizeGroupRotation,
  separatorStyleKind,
} from './element-groups.js';
import {
  PALETTES,
  TEXT_LOGO_FONTS,
  canvasToBandLocal,
  clamp,
  buildFieldFontMap,
  getBandLayoutMetrics,
  getComposition,
  isLightColor,
  logoFontLoadFamily,
  normalizeHex,
  deriveAccentPalette,
  paintMaskToCanvas,
  paintMultiMaskToCanvas,
  paintMultiToCanvas,
  paintToCanvas,
  renderMultiPreviewCanvas,
  readableInk,
  renderPreviewCanvas,
  resolveFrameAutoWidths,
  resolveFontFamilies,
  resolveLogoFontFamily,
  resolveOverlayInk,
  VIEWFINDER_BUFFER_MAX,
  VIEWFINDER_COUNTER_MAX,
  VIEWFINDER_METERING_IDS,
  VIEWFINDER_MODES,
  formatViewfinderCounterDisplay,
} from './renderer.js';
import {
  CUSTOM_PATTERN_LIMIT,
  deleteUserFont,
  deleteUserPhoto,
  deleteUserPreset,
  loadConfig,
  loadExportDirectoryHandle,
  loadUserFonts,
  loadUserLogo,
  loadUserPhotos,
  loadBrandMappings,
  loadCustomPatternAssets,
  loadUserPresets,
  ensureBuiltInPresetsSeeded,
  inheritGpsFieldStyle,
  mergeConfig,
  saveConfig,
  saveExportDirectoryHandle,
  saveUserFont,
  saveUserLogo,
  saveUserPhoto,
  saveBrandMapping,
  saveCustomPatternAssets,
  saveUserPreset,
  deleteBrandMapping,
} from './storage.js';
import {
  buildAddFieldModalHtml,
  buildAddLayoutModalHtml,
  buildAffixStyleModalHtml,
  buildDeleteLayoutModalHtml,
  buildFieldStyleModalHtml,
  buildFontPickerModalHtml,
  buildGpsApiKeyModalHtml,
  buildGpsProviderModalHtml,
  buildMediaSourceModalHtml,
  buildInspectorHtml,
  buildPresetsModalHtml,
  buildSettingsModalHtml,
  fieldFontName,
  fieldFontPreviewFamily,
} from './inspector-view.js';
import { makeZipFromBlobs } from './zip.js';
import { buildColorPickerModalHtml, mountColorPicker } from './color-picker.js';
import { rgbToHex } from './color-models.js';
import {
  clearFieldDataOverride,
  fieldAffixStyleConfig,
  fieldContentSettings,
  isValidShutterValue,
  setFieldDataOverride,
} from './text-items.js';
import {
  VIDEO_RESOLUTION_OPTIONS,
  normalizeVideoResolution,
  resolveVideoOutputResolution,
  videoResolutionLabel,
} from './video-output.js';
import {
  decodeVideoPreview,
  detectHevcEncoderSupport,
  exportVideoWatermark,
  inspectVideoOutputPlan,
  isVideoFile,
  readVideoFrameRate,
} from './video.js';
import {
  clampNumber,
  dataUrlToBlob,
  escapeHtml as esc,
  formatSettingValue,
  normalizeDateSeparator,
} from './util.js';

/* ------------------------------------------------------------------ */
/* Constants and DOM                                                   */
/* ------------------------------------------------------------------ */

const FORMATS = {
  jpeg: { mime: 'image/jpeg', ext: 'jpg', label: 'JPG' },
  png: { mime: 'image/png', ext: 'png', label: 'PNG' },
  webp: { mime: 'image/webp', ext: 'webp', label: 'WebP' },
};
const ZOOM_STEPS = [1, 1.25, 1.5, 2, 2.5, 3];
const THEME_STORAGE_KEY = 'versomark.theme';
const THEME_PREFERENCES = ['auto', 'light', 'dark'];
const SOURCE_REPO_URL = 'https://github.com/VersoMark/VersoMark.github.io';
const RELEASES_URL = 'https://github.com/VersoMark/VersoMark.github.io/releases/latest';
const LATEST_RELEASE_API = 'https://api.github.com/repos/VersoMark/VersoMark.github.io/releases/latest';
const CALLIGRAPHY_FONT_URLS = {
  mashan: new URL('./assets/logo-fonts/MaShanZheng-Regular.ttf', import.meta.url).href,
  longcang: new URL('./assets/logo-fonts/LongCang-Regular.ttf', import.meta.url).href,
  greatvibes: new URL('./assets/logo-fonts/GreatVibes-Regular.ttf', import.meta.url).href,
  allura: new URL('./assets/logo-fonts/Allura-Regular.ttf', import.meta.url).href,
};
const BUILTIN_FONT_FILE_URLS = Object.fromEntries(
  Object.entries(
    import.meta.glob('./assets/logo-fonts/*.woff2', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]),
);
for (const font of TEXT_LOGO_FONTS) {
  if (font.file && BUILTIN_FONT_FILE_URLS[font.file]) {
    CALLIGRAPHY_FONT_URLS[font.id] = BUILTIN_FONT_FILE_URLS[font.file];
  }
}
const BUILTIN_FONT_FACES = new Map();
const MAX_LOGO_BYTES = 4 * 1024 * 1024;
const MAX_FONT_BYTES = 50 * 1024 * 1024;
const MAX_USER_FONTS = 8;
// The Android WebView build hides the marketing landing, sample photos and
// brand block in the editor header while keeping the same watermark engine.
const ANDROID_APP =
  typeof window !== 'undefined' && window.__VERSOMARK_ANDROID__ === true;
const WEBVIEW_SYNC_MARKER_KEY = 'versomark-webview-sync';
const SYNC_ENCODE_PREFERENCE_KEY = 'versomark-sync-encode-preference';
const SYNC_ENCODE_DEFAULT_KEY = 'versomark-sync-encode-default';
const SYNC_PROMPT_DISABLED_KEY = 'versomark-sync-export-prompt-disabled';
const LOW_ANIMATION_PREFERENCE_KEY = 'versomark-low-animation-preference';
const SLOW_SINGLE_IMAGE_EXPORT_MS = 10000;
const MIN_SYNC_IMPROVEMENT_MS = 500;
const MIN_SYNC_IMPROVEMENT_RATIO = 0.2;
// Low-performance mode keeps only the canvas and page opacity fades.
const VIEW_TRANSITION_TIMING = {
  full: { canvasOut: 150, canvasIn: 160, sidebars: 280, pageOut: 160, pageIn: 200 },
  low: { canvasOut: 80, canvasIn: 80, sidebars: 0, pageOut: 90, pageIn: 110 },
};
const WEB_BUILD_VERSION =
  typeof __WEB_BUILD_VERSION__ === 'string' ? __WEB_BUILD_VERSION__ : '';
const SUPPORTED_EXT = /\.(jpe?g|png|webp|avif|heic|heif|mp4|m4v|mov)$/i;
const SUPPORTED_MIME = /^(image\/(jpeg|png|webp|avif|heic|heif)|video\/(mp4|quicktime|x-m4v))$/i;
const FIELD_STYLE_TITLES = {
  model: '相机型号',
  lens: '镜头',
  focal: '焦距',
  aperture: '光圈',
  shutter: '快门',
  iso: 'ISO',
  date: '拍摄日期',
  gps: 'GPS 位置',
};

const SPECIMEN_MAIN_CONFIG = mergeConfig({
  style: 'overlay',
  overlay: { inset: 4.5, tone: 'light' },
  logo: { mode: 'auto', scale: 1.02 },
  elements: { model: true, lens: false, exposure: true, date: true, custom: true },
  customTexts: [{ id: 'specimen-1', text: '© 2026 山止川行' }],
  align: 'left',
});

const SPECIMEN_FOREST_CONFIG = mergeConfig({
  style: 'frame',
  frame: {
    kind: 'full',
    fullMode: 'weighted',
    fullThinWidth: 4,
    fullInfoWidth: 9,
    zone: 'bottom',
  },
  paperColor: '#201F1C',
  inkColor: '#F1EBDD',
  logo: { mode: 'auto', scale: 1 },
  elements: { model: true, lens: false, exposure: true, date: false, custom: false },
  align: 'left',
});

const overlayProbe = document.createElement('canvas');
overlayProbe.width = 36;
overlayProbe.height = 24;
const overlayProbeCtx = overlayProbe.getContext('2d', { willReadFrequently: true });

const $ = (selector, root = document) => root.querySelector(selector);

const dom = {
  app: $('#app'),
  main: $('#main'),
  header: $('.site-header'),
  landing: $('#landing'),
  workspace: $('#workspace'),
  stage: $('#stage'),
  headerSample: $('#headerSample'),
  headerUploadDesktop: $('#headerUploadDesktop'),
  exportAllBtn: $('#exportAllBtn'),
  exportAllIcon: $('#exportAllIcon'),
  exportBlockingLayer: $('#exportBlockingLayer'),
  exportFloatingCancel: $('#exportFloatingCancel'),
  exportAllLabel: $('#exportAllLabel'),
  exportFolderReset: $('#exportFolderReset'),
  sidebarsToggle: $('#sidebarsToggle'),
  heroUpload: $('#heroUpload'),
  androidPick: $('#androidPick'),
  androidPickFolder: $('#androidPickFolder'),
  heroFolder: $('#heroFolder'),
  heroSample: $('#heroSample'),
  fileInput: $('#fileInput'),
  mediaFileInput: $('#mediaFileInput'),
  folderInput: $('#folderInput'),
  logoInput: $('#logoInput'),
  patternInput: $('#patternInput'),
  fontInput: $('#fontInput'),
  presetInput: $('#presetInput'),
  brandMappingInput: $('#brandMappingInput'),
  imageCount: $('#imageCount'),
  imageList: $('#imageList'),
  rail: $('.rail'),
  railAddRow: $('#railAddRow'),
  railAdd: $('#railAdd'),
  railFolder: $('#railFolder'),
  railManage: $('#railManage'),
  railBulkRow: $('#railBulkRow'),
  railSelectAll: $('#railSelectAll'),
  railSelectAllLabel: $('#railSelectAllLabel'),
  railBulkDelete: $('#railBulkDelete'),
  railBulkDeleteLabel: $('#railBulkDeleteLabel'),
  railBulkDone: $('#railBulkDone'),
  stageFile: $('#stageFile'),
  stageSample: $('#stageSample'),
  stageDims: $('#stageDims'),
  exifBtn: $('#exifBtn'),
  compareBtn: $('#compareBtn'),
  settingsToggle: $('#settingsToggle'),
  stageViewport: $('#stageViewport'),
  previewFrame: $('#previewFrame'),
  previewCanvas: $('#previewCanvas'),
  stageLoading: $('#stageLoading'),
  stageError: $('#stageError'),
  stageErrorTitle: $('#stageErrorTitle'),
  stageErrorText: $('#stageErrorText'),
  stageMeta: $('#stageMeta'),
  zoomOut: $('#zoomOut'),
  zoomIn: $('#zoomIn'),
  zoomReset: $('#zoomReset'),
  inspector: $('#inspector'),
  inspectorContent: $('#inspectorContent'),
  drawerScrim: $('#drawerScrim'),
  modalRoot: $('#modalRoot'),
  toastRoot: $('#toastRoot'),
  dropOverlay: $('#dropOverlay'),
  exportProgress: $('#exportProgress'),
  exportProgressText: $('#exportProgressText'),
  exportProgressCount: $('#exportProgressCount'),
  exportProgressBar: $('#exportProgressBar'),
  specimenMain: $('#specimenMain'),
  specimenSmall: $('#specimenSmall'),
};

const state = {
  config: loadConfig(),
  history: null,
  historyIndex: -1,
  historyPending: false,
  historyRestoring: false,
  modalConfigEdit: false,
  fieldStyleSession: null,
  affixStyleSession: null,
  tokenStyleSession: null,
  addFieldSession: null,
  userLogo: null,
  userLogoVersion: 0,
  appVersion: '',
  latestAppRelease: null,
  customPatternAssets: new Map(),
  userFonts: [],
  brandMappings: [],
  brandMappingsReady: false,
  brandMappingPrompt: null,
  inspectorInk: null,
  accentColors: [],
  groupLockSignature: '',
  images: [],
  selectedId: null,
  imageMultiSelect: false,
  fixedStyleMenuOpen: false,
  fixedStyleMenuReturnScroll: 0,
  inspectorScrollReturn: null,
  styleSnapshots: {},
  imageBulkSelection: new Set(),
  preview: null,
  previewErrorId: null,
  viewTransition: null,
  entryCanvasPending: false,
  entryCanvasArmed: false,
  tauriImportLoading: false,
  shutterSoundPreference: null,
  exportFallback: {
    preferDownload: false,
    preferZip: false,
    reminderShown: false,
    cancelCount: 0,
  },
  previewRaf: 0,
  previewToken: 0,
  previewRangeDragging: false,
  previewSliderRefreshDeferred: false,
  configVersion: 0,
  zoom: 1,
  compare: false,
  themePreference: 'auto',
  themeMedia: null,
  sidebarsHidden: false,
  decoded: null,
  queue: [],
  processing: false,
  sampleLoading: false,
  userPresets: [],
  fontUploadTarget: 'typography',
  boardSwitchBackup: null,
  tokenDrag: null,
  layoutDrag: null,
  colorPicker: null,
  colorPickerModel: 'hex',
  colorPickerSession: null,
  canvasColorPick: null,
  customMenu: null,
  photoPersistWarned: false,
  exporting: false,
  exportCancelable: true,
  exportFolder: null,
  inspectorOpen: false,
  mobileTab: 'layout',
  modal: null,
  modalStack: [],
  drag: null,
  pan: null,
  touchTap: null,
  lastTouchTap: null,
  lastTouchZoomAt: 0,
  groupScaleDrag: null,
  inspectorRefreshDeferred: false,
  inspectorTextRefreshDeferred: false,
  logoCache: new Map(),
  sampleCache: new Map(),
  sequence: 0,
  hevcAvailable: null,
  videoPlan: null,
  videoPlanToken: 0,
  exportAbort: null,
};

let saveTimer = 0;
let hevcProbe = null;
let videoPlanTimer = 0;
let headerFolderRaf = 0;
let headerWidthAnimationCount = 0;
const headerWidthAnimations = new WeakMap();
const headerWidthOverflow = new WeakMap();

const exportKeepAlive = {
  active: false,
  native: false,
  wakeLock: null,
  pending: null,
};
let dragDepth = 0;
let stageScaleRaf = 0;
let stageScaleReflowRaf = 0;
let layoutTransitionTimer = 0;
let railModeTransitionTimer = 0;
let entryCanvasRevealAnimation = null;

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function getSelected() {
  return state.images.find((item) => item.id === state.selectedId) || null;
}

function anyLoading() {
  return state.images.some((item) => item.status === 'loading');
}

function safeClose(handle) {
  try {
    handle?.close?.();
  } catch {
    /* ignore */
  }
}

function safeRevokeUrl(url) {
  if (typeof url === 'string' && url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
  }
}

function closeDecoded() {
  if (state.decoded) {
    safeClose(state.decoded.handle);
    state.decoded = null;
  }
}

function invalidatePreview() {
  state.previewToken += 1;
  if (state.previewRaf) {
    cancelAnimationFrame(state.previewRaf);
    state.previewRaf = 0;
  }
  state.previewRangeDragging = false;
  state.previewSliderRefreshDeferred = false;
}

function imageDecodeErrorMessage(file) {
  const name = String(file?.name || '').toLowerCase();
  const type = String(file?.type || '').toLowerCase();
  if (isVideoFile(file)) {
    return '无法读取这个视频，请使用 MP4 / MOV / M4V 格式';
  }
  if (/(heic|heif)/.test(name) || /heic|heif/.test(type)) {
    return '无法解码 HEIC 照片，请先转换为 JPG';
  }
  return '无法解码这张图片';
}

function formatDuration(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(total / 60);
  const remainder = Math.floor(total % 60);
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function colorPickerPreviewIsLive() {
  return Boolean(state.colorPickerSession) && state.modal?.type === 'color-picker';
}

function modalConfigEditIsLive() {
  return state.modalConfigEdit === true;
}

function beginModalConfigEdit() {
  if (state.modalConfigEdit) return;
  // Commit whatever came before the field edit so undo has a clean baseline.
  saveConfigNow();
  state.modalConfigEdit = true;
}

function finishModalConfigEdit() {
  if (!state.modalConfigEdit) return;
  state.modalConfigEdit = false;
  saveConfigNow();
}

function modalEditSessionActive() {
  return Boolean(
    state.fieldStyleSession ||
      state.affixStyleSession ||
      state.tokenStyleSession ||
      state.addFieldSession,
  );
}

function beginFieldStyleSession(key) {
  if (state.fieldStyleSession) return;
  const item = getSelected();
  const meta = item?.meta || null;
  state.fieldStyleSession = {
    key,
    itemId: item?.id || null,
    meta,
    overrides: meta?.fieldDataOverrides
      ? JSON.parse(JSON.stringify(meta.fieldDataOverrides))
      : null,
    config: JSON.stringify(state.config),
    history: Array.isArray(state.history) ? state.history.slice() : null,
    historyIndex: state.historyIndex,
    historyPending: state.historyPending,
  };
  state.affixStyleSession = null;
}

function restoreFieldStyleMeta(session) {
  if (!session?.meta) return;
  if (session.overrides) {
    session.meta.fieldDataOverrides = JSON.parse(JSON.stringify(session.overrides));
  } else {
    delete session.meta.fieldDataOverrides;
  }
}

function cancelFieldStyleSession() {
  const session = state.fieldStyleSession;
  if (!session) return;
  state.fieldStyleSession = null;
  state.affixStyleSession = null;
  state.modalConfigEdit = false;
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  restoreFieldStyleMeta(session);
  state.config = mergeConfig(JSON.parse(session.config));
  if (session.history) {
    state.history = session.history.slice();
    state.historyIndex = session.historyIndex;
    state.historyPending = session.historyPending;
  }
  state.configVersion += 1;
  state.historyRestoring = true;
  try {
    saveConfigNow();
  } finally {
    state.historyRestoring = false;
  }
  syncCurrentHistorySnapshot();
  updateHistoryUi();
  schedulePreviewIfReady();
}

function commitFieldStyleSession() {
  if (!state.fieldStyleSession) return;
  finishModalConfigEdit();
  state.fieldStyleSession = null;
  state.affixStyleSession = null;
  state.historyPending = false;
  saveConfigNow();
}

function beginAffixStyleSession(fieldKey, side) {
  if (state.affixStyleSession) return;
  state.affixStyleSession = {
    fieldKey,
    side,
    config: JSON.stringify(state.config),
  };
}

function cancelAffixStyleSession() {
  const session = state.affixStyleSession;
  if (!session) return;
  state.affixStyleSession = null;
  state.modalConfigEdit = false;
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  state.config = mergeConfig(JSON.parse(session.config));
  state.configVersion += 1;
  state.historyRestoring = true;
  try {
    saveConfigNow();
  } finally {
    state.historyRestoring = false;
  }
  schedulePreviewIfReady();
}

function commitAffixStyleSession() {
  if (!state.affixStyleSession) return;
  finishModalConfigEdit();
  state.affixStyleSession = null;
  if (!state.fieldStyleSession) saveConfigNow();
}

function beginTokenStyleSession() {
  if (state.tokenStyleSession) return;
  state.tokenStyleSession = {
    config: JSON.stringify(state.config),
    history: Array.isArray(state.history) ? state.history.slice() : null,
    historyIndex: state.historyIndex,
    historyPending: state.historyPending,
  };
}

function cancelTokenStyleSession() {
  const session = state.tokenStyleSession;
  if (!session) return;
  state.tokenStyleSession = null;
  state.modalConfigEdit = false;
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  state.config = mergeConfig(JSON.parse(session.config));
  if (session.history) {
    state.history = session.history.slice();
    state.historyIndex = session.historyIndex;
    state.historyPending = session.historyPending;
  }
  state.configVersion += 1;
  state.historyRestoring = true;
  try {
    saveConfigNow();
  } finally {
    state.historyRestoring = false;
  }
  syncCurrentHistorySnapshot();
  updateHistoryUi();
  schedulePreviewIfReady();
}

function commitTokenStyleSession() {
  if (!state.tokenStyleSession) return;
  finishModalConfigEdit();
  state.tokenStyleSession = null;
  state.historyPending = false;
  saveConfigNow();
}

function beginAddFieldSession() {
  if (state.addFieldSession) return;
  state.addFieldSession = {
    config: JSON.stringify(state.config),
    history: Array.isArray(state.history) ? state.history.slice() : null,
    historyIndex: state.historyIndex,
    historyPending: state.historyPending,
  };
}

function cancelAddFieldSession() {
  const session = state.addFieldSession;
  if (!session) return;
  state.addFieldSession = null;
  state.modalConfigEdit = false;
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  state.config = mergeConfig(JSON.parse(session.config));
  if (session.history) {
    state.history = session.history.slice();
    state.historyIndex = session.historyIndex;
    state.historyPending = session.historyPending;
  }
  state.configVersion += 1;
  state.historyRestoring = true;
  try {
    saveConfigNow();
  } finally {
    state.historyRestoring = false;
  }
  syncCurrentHistorySnapshot();
  updateHistoryUi();
  schedulePreviewIfReady();
}

function commitAddFieldSession() {
  if (!state.addFieldSession) return;
  finishModalConfigEdit();
  state.addFieldSession = null;
  state.historyPending = false;
  saveConfigNow();
}

function saveConfigSoon() {
  // Color swatch changes are a live preview until the user confirms. Keep
  // them out of autosave and history: confirm records one final entry, cancel
  // restores the baseline.
  if (colorPickerPreviewIsLive()) return;
  syncLayoutWorkspace(state.config);
  if (
    !modalConfigEditIsLive() &&
    !modalEditSessionActive() &&
    Array.isArray(state.history)
  ) {
    state.historyPending = true;
    updateHistoryUi();
  }
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = 0;
    syncLayoutWorkspace(state.config);
    normalizeElementGroups(state.config);
    rememberStyleSnapshot();
    if (!modalConfigEditIsLive() && !modalEditSessionActive()) {
      recordConfigSnapshot();
    }
    saveConfig(state.config);
  }, 180);
}

function saveConfigNow() {
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  syncLayoutWorkspace(state.config);
  normalizeElementGroups(state.config);
  rememberStyleSnapshot();
  recordConfigSnapshot();
  saveConfig(state.config);
}

function dataOverridesSnapshot() {
  const overrides = {};
  for (const item of state.images) {
    const entry = item?.meta?.fieldDataOverrides;
    if (!entry || typeof entry !== 'object') continue;
    const keys = Object.keys(entry);
    if (!keys.length) continue;
    overrides[item.id] = JSON.parse(JSON.stringify(entry));
  }
  return overrides;
}

function configSnapshot() {
  syncLayoutWorkspace(state.config);
  normalizeElementGroups(state.config);
  return JSON.stringify({
    config: JSON.parse(JSON.stringify(state.config)),
    fieldDataOverrides: dataOverridesSnapshot(),
  });
}

function syncCurrentHistorySnapshot() {
  if (!Array.isArray(state.history) || state.historyIndex < 0) return;
  state.history[state.historyIndex] = configSnapshot();
}

function initConfigHistory() {
  state.history = [configSnapshot()];
  state.historyIndex = 0;
  state.historyPending = false;
  updateHistoryUi();
}

function recordConfigSnapshot() {
  if (
    colorPickerPreviewIsLive() ||
    modalConfigEditIsLive() ||
    modalEditSessionActive()
  ) {
    return;
  }
  if (
    state.historyRestoring ||
    !Array.isArray(state.history) ||
    state.historyIndex < 0
  ) {
    return;
  }
  const snapshot = configSnapshot();
  if (state.history[state.historyIndex] === snapshot) {
    state.historyPending = false;
    updateHistoryUi();
    return;
  }
  state.history = state.history.slice(0, state.historyIndex + 1);
  state.history.push(snapshot);
  if (state.history.length > 80) state.history.shift();
  state.historyIndex = state.history.length - 1;
  state.historyPending = false;
  updateHistoryUi();
}

function updateHistoryUi() {
  if (!dom?.inspectorContent || !Array.isArray(state.history)) return;
  const canUndo = state.historyIndex > 0 || state.historyPending;
  const canRedo =
    !state.historyPending && state.historyIndex < state.history.length - 1;
  dom.inspectorContent.querySelectorAll('[data-action="undo"], [data-action="redo"]').forEach((button) => {
    const enabled = button.dataset.action === 'undo' ? canUndo : canRedo;
    button.disabled = !enabled;
    button.setAttribute('aria-disabled', String(!enabled));
  });
}

function applyHistorySnapshot() {
  const snapshot = state.history?.[state.historyIndex];
  if (!snapshot) return;
  const parsed = JSON.parse(snapshot);
  const nextConfig = parsed?.config && typeof parsed.config === 'object' ? parsed.config : parsed;
  const overrides =
    parsed?.fieldDataOverrides && typeof parsed.fieldDataOverrides === 'object'
      ? parsed.fieldDataOverrides
      : null;
  state.historyRestoring = true;
  try {
    state.config = mergeConfig(nextConfig);
    if (overrides) {
      for (const item of state.images) {
        const entry = overrides[item.id];
        if (entry && typeof entry === 'object' && Object.keys(entry).length) {
          item.meta = item.meta || {};
          item.meta.fieldDataOverrides = JSON.parse(JSON.stringify(entry));
        } else if (item?.meta?.fieldDataOverrides) {
          delete item.meta.fieldDataOverrides;
        }
      }
    }
    normalizeElementGroups(state.config);
    state.configVersion += 1;
    state.historyPending = false;
    state.drag = null;
    state.boardSwitchBackup = null;
    saveConfigNow();
    syncCurrentHistorySnapshot();
    renderInspector();
    syncDragUi();
    schedulePreviewIfReady();
  } finally {
    state.historyRestoring = false;
  }
  updateHistoryUi();
}

function undoConfig() {
  if (state.exporting || !Array.isArray(state.history)) return;
  if (state.historyPending) recordConfigSnapshot();
  if (state.historyIndex <= 0) {
    updateHistoryUi();
    return;
  }
  state.historyIndex -= 1;
  applyHistorySnapshot();
}

function redoConfig() {
  if (state.exporting || !Array.isArray(state.history)) return;
  if (state.historyPending) recordConfigSnapshot();
  if (state.historyIndex >= state.history.length - 1) {
    updateHistoryUi();
    return;
  }
  state.historyIndex += 1;
  applyHistorySnapshot();
}

function vendorModelTitle(meta, fallback = '') {
  const vendor = meta?.vendorName || meta?.brandName || meta?.make || '';
  const model = meta?.model || '';
  if (model && vendor) {
    const lowerVendor = vendor.toLowerCase();
    const lowerModel = model.toLowerCase();
    if (lowerModel.startsWith(lowerVendor)) return model;
    if (lowerVendor.startsWith(lowerModel)) return vendor;
    return `${vendor} ${model}`;
  }
  return model || vendor || fallback;
}

function inkForPaper(paper) {
  const normalized = normalizeHex(paper, '#F3EEE4').toUpperCase();
  const preset = PALETTES.find((palette) => palette.paper === normalized);
  return { paper: normalized, ink: preset ? preset.ink : readableInk(normalized) };
}

function autoInkForConfig(config) {
  if (config.paperPreset === 'blur' && Number(config.paperOverlayStrength) > 0) {
    return readableInk(config.paperOverlayColor);
  }
  const preset = PALETTES.find((candidate) => candidate.id === config.paperPreset);
  return preset ? preset.ink : inkForPaper(config.paperColor).ink;
}

function styleKeyForConfig(config) {
  if (config?.style === 'frame' && config.fixed?.enabled) {
    return `fixed:${fixedStyleById(config.fixed.styleId).id}`;
  }
  return ['frame', 'overlay', 'board'].includes(config?.style) ? config.style : 'frame';
}

/** Keeps the active layout's latest state for this session. */
function rememberStyleSnapshot() {
  if (!state.config || state.config.layoutMode !== 'single') return;
  state.styleSnapshots[styleKeyForConfig(state.config)] = snapshotLayoutVisual(state.config);
}

/** A layout nobody has edited yet opens in its own initial form. */
function initialStyleSnapshot(key) {
  const config = mergeConfig(null);
  if (key.startsWith('fixed:')) {
    applyFixedStyle(config, key.slice('fixed:'.length));
  } else {
    config.style = key;
    config.fixed = { ...(config.fixed || {}), enabled: false };
    if (key === 'overlay' && !['top', 'bottom'].includes(config.frame.zone)) {
      config.frame.zone = 'bottom';
    }
    if (key === 'board') {
      const blur = PALETTES.find((palette) => palette.id === 'blur');
      if (blur) {
        config.paperPreset = 'blur';
        config.paperColor = blur.paper;
        if (config.inkFollowPaper !== false) config.inkColor = blur.ink;
      }
    }
  }
  normalizeElementGroups(config);
  return snapshotLayoutVisual(config);
}

function takeFixedStyleMenuReturnScroll() {
  const scroll = state.fixedStyleMenuReturnScroll;
  state.fixedStyleMenuReturnScroll = 0;
  return Number.isFinite(scroll) ? scroll : null;
}

function switchVisualStyle(targetKey) {
  if (!state.config || state.config.layoutMode !== 'single') return false;
  if (styleKeyForConfig(state.config) === targetKey) {
    if (state.fixedStyleMenuOpen) {
      state.fixedStyleMenuOpen = false;
      const returnScroll = takeFixedStyleMenuReturnScroll();
      if (returnScroll !== null) state.inspectorScrollReturn = returnScroll;
      renderInspector();
    }
    return false;
  }
  const returnScroll = state.fixedStyleMenuOpen
    ? takeFixedStyleMenuReturnScroll()
    : null;
  rememberStyleSnapshot();
  const saved = state.styleSnapshots[targetKey];
  const snapshot = saved ? JSON.parse(JSON.stringify(saved)) : initialStyleSnapshot(targetKey);
  const previousFixedId = fixedStyleById(state.config.fixed?.styleId).id;
  const next = mergeConfig({ ...state.config, ...snapshot });
  if (targetKey.startsWith('fixed:')) {
    const styleId = fixedStyleById(targetKey.slice('fixed:'.length)).id;
    next.style = 'frame';
    next.fixed = { ...(next.fixed || {}), enabled: true, styleId };
  } else {
    next.style = targetKey;
    next.fixed = { ...(next.fixed || {}), enabled: false, styleId: previousFixedId };
  }
  normalizeElementGroups(next);
  state.config = next;
  syncLayoutWorkspace(state.config);
  state.styleSnapshots[targetKey] = snapshotLayoutVisual(state.config);
  state.fixedStyleMenuOpen = false;
  if (returnScroll !== null) state.inspectorScrollReturn = returnScroll;
  state.boardSwitchBackup = null;
  state.drag = null;
  state.mobileTab = 'layout';
  touchConfig({ rerender: true });
  return true;
}

function setConfigPath(target, path, value) {
  const parts = String(path).split('.');
  let cursor = target;
  for (let index = 0; index < parts.length - 1; index += 1) {
    if (!cursor[parts[index]] || typeof cursor[parts[index]] !== 'object') cursor[parts[index]] = {};
    cursor = cursor[parts[index]];
  }
  cursor[parts[parts.length - 1]] = value;
}

function getConfigPathValue(target, path) {
  let cursor = target;
  for (const part of String(path).split('.')) {
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = cursor[part];
  }
  return cursor;
}

const PERCENT_SLIDER_FORMATS = new Set(['percent1', 'scale']);
const percentLabelTapTimes = new WeakMap();
let lastGraySliderTap = { slider: null, time: 0 };

function percentControlFromSlider(slider) {
  if (!slider || slider.disabled) return null;
  if (slider.dataset.groupProp === 'scale' && slider.dataset.groupId) {
    return {
      kind: 'group',
      groupId: slider.dataset.groupId,
      slider,
      mode: 'percent',
    };
  }
  if (slider.dataset.patternProp === 'scale' && slider.dataset.patternId) {
    return {
      kind: 'pattern',
      patternId: slider.dataset.patternId,
      slider,
      mode: 'factor',
    };
  }
  const path = slider.dataset.config;
  if (path && PERCENT_SLIDER_FORMATS.has(slider.dataset.format)) {
    return {
      kind: 'config',
      path,
      slider,
      mode: slider.dataset.format === 'percent1' ? 'percent' : 'factor',
    };
  }
  return null;
}

function percentControlFromLabel(label) {
  if (!label || label.dataset.editing === 'true') return null;
  if (!String(label.textContent || '').includes('%')) return null;
  const path = label.dataset.valueFor;
  if (path) {
    const section =
      label.closest('.panel-section') || label.closest('.modal') || dom.inspectorContent;
    const slider = section
      ? Array.from(section.querySelectorAll('input[type="range"][data-config]')).find(
          (input) => input.dataset.config === path,
        )
      : null;
    const control = percentControlFromSlider(slider);
    return control?.kind === 'config' ? control : null;
  }
  if (label.dataset.groupScaleValue) {
    const card = label.closest('.group-card') || dom.inspectorContent;
    const slider = card?.querySelector('input[type="range"][data-group-prop="scale"]');
    const control = percentControlFromSlider(slider);
    return control?.kind === 'group' ? control : null;
  }
  if (label.dataset.patternValue === 'scale') {
    const item = label.closest('.custom-pattern-item') || dom.inspectorContent;
    const slider = item?.querySelector('input[type="range"][data-pattern-prop="scale"]');
    const control = percentControlFromSlider(slider);
    return control?.kind === 'pattern' ? control : null;
  }
  return null;
}

function percentControlStoredValue(control) {
  if (!control) return NaN;
  if (control.kind === 'config') {
    return Number(getConfigPathValue(state.config, control.path));
  }
  if (control.kind === 'group') {
    return Number(
      (state.config.elementGroups || []).find((group) => group.id === control.groupId)?.scale,
    );
  }
  if (control.kind === 'pattern') {
    return Number(
      (state.config.customPatterns || []).find((entry) => entry.id === control.patternId)?.scale,
    );
  }
  return NaN;
}

function percentControlDisplayNumber(control, stored) {
  return control?.mode === 'factor' ? Number(stored) * 100 : Number(stored);
}

function percentControlStoredNumber(control, display) {
  return control?.mode === 'factor' ? Number(display) / 100 : Number(display);
}

function setPercentControlValue(control, stored) {
  if (!control || state.exporting) return false;
  const value = Math.max(0, Number(stored));
  if (!Number.isFinite(value)) return false;
  return mutateConfig(
    (config) => {
      if (control.kind === 'config') {
        setConfigPath(config, control.path, value);
      } else if (control.kind === 'group') {
        const group = (config.elementGroups || []).find((entry) => entry.id === control.groupId);
        if (group) group.scale = value;
      } else if (control.kind === 'pattern') {
        const entry = (config.customPatterns || []).find(
          (candidate) => candidate.id === control.patternId,
        );
        if (entry) entry.scale = value;
      }
    },
    { rerender: true },
  );
}

function syncPercentSliderStates() {
  if (!dom.inspectorContent) return;
  const labels = dom.inspectorContent.querySelectorAll(
    '[data-value-for], [data-group-scale-value], [data-pattern-value="scale"]',
  );
  labels.forEach((label) => {
    const control = percentControlFromLabel(label);
    if (!control) return;
    const stored = percentControlStoredValue(control);
    if (!Number.isFinite(stored)) return;
    const min = Number(control.slider.min);
    const max = Number(control.slider.max);
    const outOfRange = stored < min || stored > max;
    control.slider.classList.toggle('is-out-of-range', outOfRange);
    control.slider.setAttribute('aria-invalid', String(outOfRange));
    control.slider.title = outOfRange ? '当前值超出滑块范围，双击恢复' : '';
    control.slider.value = String(Math.min(max, Math.max(min, stored)));
    control.slider.dataset.lockedValue = outOfRange
      ? String(Math.min(max, Math.max(min, stored)))
      : '';
    label.classList.add('is-percent-editable');
    label.setAttribute('title', '双击输入自定义数值');
  });
}

function formatEditablePercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return String(Math.round(number * 1000) / 1000);
}

function handleLockedPercentSliderInput(event) {
  const slider = event.target.closest?.('input[type="range"].is-out-of-range');
  if (!slider) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const locked = Number(slider.dataset.lockedValue);
  if (Number.isFinite(locked)) slider.value = String(locked);
}

function handleLockedPercentSliderKeydown(event) {
  const slider = event.target.closest?.('input[type="range"].is-out-of-range');
  if (!slider || event.key === 'Tab') return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

function beginPercentLabelEdit(label) {
  if (!label || label.dataset.editing === 'true' || state.exporting) return;
  const control = percentControlFromLabel(label);
  if (!control) return;
  const stored = percentControlStoredValue(control);
  if (!Number.isFinite(stored)) return;
  const display = percentControlDisplayNumber(control, stored);
  const previousHtml = label.innerHTML;
  label.dataset.editing = 'true';
  label.classList.add('is-editing-percent');
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'percent-edit-input';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.value = formatEditablePercent(display);
  input.setAttribute('aria-label', '自定义百分比数值');
  const unit = document.createElement('span');
  unit.className = 'percent-edit-unit';
  unit.textContent = '%';
  label.replaceChildren(input, unit);
  input.focus();
  input.select();

  let finished = false;
  const finish = (commit) => {
    if (finished) return;
    finished = true;
    if (!commit) {
      label.innerHTML = previousHtml;
      delete label.dataset.editing;
      label.classList.remove('is-editing-percent');
      return;
    }
    const typed = input.value.trim().replace(/%/g, '').replace(/,/g, '.');
    const number = typed === '' ? NaN : Number(typed);
    if (!Number.isFinite(number)) {
      label.innerHTML = previousHtml;
      delete label.dataset.editing;
      label.classList.remove('is-editing-percent');
      return;
    }
    setPercentControlValue(control, percentControlStoredNumber(control, Math.max(0, number)));
  };

  input.addEventListener('input', (event) => event.stopPropagation());
  input.addEventListener('click', (event) => event.stopPropagation());
  input.addEventListener('pointerdown', (event) => event.stopPropagation());
  input.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener('blur', () => finish(true));
}

function handlePercentLabelClick(event) {
  if (state.exporting) return;
  const label = event.target.closest?.('.is-percent-editable');
  if (!label || label.dataset.editing === 'true') return;
  const now = performance.now();
  const last = percentLabelTapTimes.get(label) || 0;
  if (now - last < 450) {
    percentLabelTapTimes.delete(label);
    event.preventDefault();
    beginPercentLabelEdit(label);
    return;
  }
  percentLabelTapTimes.set(label, now);
}

function lockedPercentSliderAt(event) {
  const direct = event.target.closest?.('input[type="range"].is-out-of-range');
  if (direct) return direct;
  if (!dom.inspectorContent || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
    return null;
  }
  for (const slider of dom.inspectorContent.querySelectorAll(
    'input[type="range"].is-out-of-range',
  )) {
    const rect = slider.getBoundingClientRect();
    if (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    ) {
      return slider;
    }
  }
  return null;
}

function handleGrayPercentSliderPointerDown(event) {
  const slider = lockedPercentSliderAt(event);
  if (!slider) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const now = performance.now();
  if (lastGraySliderTap.slider === slider && now - lastGraySliderTap.time < 450) {
    lastGraySliderTap = { slider: null, time: 0 };
    const control = percentControlFromSlider(slider);
    if (!control) return;
    const stored = percentControlStoredValue(control);
    const min = Number(slider.min);
    const max = Number(slider.max);
    const next = stored < min ? min : stored > max ? max : stored;
    if (Number.isFinite(next) && next !== stored) {
      setPercentControlValue(control, next);
    }
    return;
  }
  lastGraySliderTap = { slider, time: now };
}

function touchConfig({ rerender = false, preview = true } = {}) {
  normalizeElementGroups(state.config);
  state.configVersion += 1;
  saveConfigSoon();
  if (rerender) renderInspector();
  if (preview) schedulePreviewIfReady();
}

function mutateConfig(mutator, options = {}) {
  if (state.exporting) return false;
  mutator(state.config);
  touchConfig(options);
  return true;
}

let exportLoadingToast = null;

function hideExportLoadingToast() {
  if (exportLoadingToast) {
    exportLoadingToast.remove();
    exportLoadingToast = null;
  }
}

function showExportLoadingToast(message = '处理中') {
  hideExportLoadingToast();
  const node = document.createElement('div');
  node.className = 'toast toast-loading';
  node.setAttribute('role', 'status');
  node.setAttribute('data-export-loading', 'true');
  node.innerHTML = '<span class="spinner" aria-hidden="true"></span><span></span>';
  node.querySelector('span:last-child').textContent = message;
  dom.toastRoot.appendChild(node);
  exportLoadingToast = node;
}

function formatTimingSeconds(value) {
  const ms = Math.max(0, Number(value) || 0);
  return `${(ms / 1000).toFixed(1)}s`;
}

function showExportTiming(totalMs, details = {}) {
  if (!Number.isFinite(totalMs)) return;
  const labels = [
    ['选目录', 'destinationMs'],
    ['解码', 'decodeMs'],
    ['读取素材', 'prepareMs'],
    ['渲染', 'renderMs'],
    ['首帧', 'probeMs'],
    ['编码', 'encodeMs'],
    ['元数据', 'metadataMs'],
    ['保存', 'saveMs'],
    ['打包', 'zipMs'],
  ];
  const parts = labels
    .map(([label, key]) => [label, Number(details[key]) || 0])
    .filter(([, value]) => value >= 50)
    .map(([label, value]) => `${label} ${formatTimingSeconds(value)}`);
  const record = { totalMs: Math.round(totalMs), ...details };
  window.__lastExportTiming = record;
  console.info('[VersoMark 导出耗时]', record);
  showToast(
    `导出耗时 ${formatTimingSeconds(totalMs)}${parts.length ? `：${parts.join(' · ')}` : ''}`,
    'info',
    6500,
  );
  queueShutterSoundPreferencePrompt();
}

let slowSyncPromptPending = false;

function openSlowSyncExportPrompt(processingMs, encodeMs) {
  let settle;
  let settled = false;
  const result = new Promise((resolve) => {
    settle = resolve;
  });
  const finish = (value) => {
    if (settled) return;
    settled = true;
    settle(value);
  };
  const hasEncodeMs = Number.isFinite(Number(encodeMs)) && Number(encodeMs) > 0;
  const timeNote = hasEncodeMs
    ? `这次处理用了 ${formatTimingSeconds(processingMs)}，其中编码 ${formatTimingSeconds(encodeMs)}`
    : `这次处理用了 ${formatTimingSeconds(processingMs)}`;
  openModal(
    `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="slowSyncTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">EXPORT SPEED</div>
            <h2 id="slowSyncTitle">单张图片处理超过 10 秒</h2>
            <p>${timeNote}。是否改用同步编码，再对同一张图片试跑一次？试跑不会保存文件。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">如果同步没有明显更快，会恢复异步导出，并记住这个浏览器不再询问。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">保持异步</button>
            <button type="button" class="btn btn-primary" data-action="confirm-sync-export-trial">试用同步</button>
          </div>
        </div>
      </div>
    </div>`,
    {
      type: 'slow-sync-export',
      key: `slow-sync-${Math.round(processingMs)}`,
      confirm: () => finish(true),
      onClose: () => finish(false),
    },
  );
  return result;
}

async function runSyncExportBenchmark(offer) {
  const item = offer?.item;
  if (!item || item.kind !== 'image') return;
  if (!state.images.includes(item) || item.status !== 'ready') {
    showToast('这张图片已不可用，无法测试同步编码', 'info', 3200);
    return;
  }
  if (state.exporting) return;
  const abortController = new AbortController();
  const signal = abortController.signal;
  state.exportAbort = abortController;
  state.exportCancelable = false;
  state.exporting = true;
  let cleanup = null;
  let syncTotalMs = 0;
  let syncEncodeMs = 0;
  let benchmarkError = null;
  beginExportKeepAlive();
  renderStageChrome();
  renderExportControls();
  showExportLoadingToast('正在测试同步编码…');
  const startedAt = performance.now();
  try {
    const exported = await exportMediaItem(item, {
      signal,
      maskOnly: offer.maskOnly === true,
      forceSyncEncode: true,
    });
    cleanup = exported.cleanup;
    syncTotalMs = performance.now() - startedAt;
    syncEncodeMs = Number(exported.timings?.encodeMs) || 0;
  } catch (error) {
    if (isExportAbortedError(error) || signal.aborted) {
      benchmarkError = error;
    } else {
      benchmarkError = error;
      console.warn('同步编码基准测试失败', error);
    }
  } finally {
    if (cleanup) scheduleExportCleanup(cleanup, 0);
    if (state.exportAbort === abortController) state.exportAbort = null;
    endExportKeepAlive();
    hideExportProgress();
    hideExportLoadingToast();
    state.exporting = false;
    state.exportCancelable = true;
    renderStageChrome();
    renderExportControls();
  }
  if (benchmarkError) {
    if (!(isExportAbortedError(benchmarkError) || signal.aborted)) {
      disableSyncEncodePrompt();
      showToast('同步测试失败，已恢复异步导出；之后不再询问', 'info', 6500);
    }
    return;
  }
  const originalMetric = Number(offer.encodeMs) > 0 ? Number(offer.encodeMs) : Number(offer.processingMs);
  const syncMetric = syncEncodeMs > 0 ? syncEncodeMs : syncTotalMs;
  const gainMs = originalMetric - syncMetric;
  const gainRatio = originalMetric > 0 ? gainMs / originalMetric : 0;
  const improved =
    gainMs >= MIN_SYNC_IMPROVEMENT_MS && gainRatio >= MIN_SYNC_IMPROVEMENT_RATIO;
  console.info('[VersoMark 同步编码基准]', {
    originalMs: Math.round(originalMetric),
    syncMs: Math.round(syncMetric),
    gainMs: Math.round(gainMs),
    gainRatio,
    improved,
  });
  if (improved) {
    writeSyncEncodePreference(true);
    showToast(
      `同步编码明显更快（${formatTimingSeconds(originalMetric)} → ${formatTimingSeconds(syncMetric)}），之后将使用同步导出`,
      'success',
      6500,
    );
    maybeAskLowAnimationPreference();
  } else {
    writeSyncEncodePreference(false);
    disableSyncEncodePrompt();
    showToast(
      `同步编码没有明显更快（${formatTimingSeconds(originalMetric)} → ${formatTimingSeconds(syncMetric)}），已恢复异步导出，之后不再询问`,
      'info',
      6500,
    );
  }
}

function maybeOfferSlowSyncEncode(offer) {
  if (!offer || offer.item?.kind !== 'image') return;
  if (!(Number(offer.processingMs) > SLOW_SINGLE_IMAGE_EXPORT_MS)) return;
  if (slowSyncPromptPending) return;
  if (effectiveSyncEncodeMode() === 'sync') return;
  if (readSyncEncodePreference() || isSyncEncodePromptDisabled()) return;
  slowSyncPromptPending = true;
  const open = async () => {
    if (state.exporting || state.modalStack.length > 0) {
      window.setTimeout(open, 300);
      return;
    }
    if (
      effectiveSyncEncodeMode() === 'sync' ||
      readSyncEncodePreference() ||
      isSyncEncodePromptDisabled()
    ) {
      slowSyncPromptPending = false;
      return;
    }
    if (!state.images.includes(offer.item) || offer.item.status !== 'ready') {
      slowSyncPromptPending = false;
      return;
    }
    const wantsSync = await openSlowSyncExportPrompt(
      offer.processingMs,
      offer.encodeMs,
    );
    slowSyncPromptPending = false;
    if (wantsSync) void runSyncExportBenchmark(offer);
  };
  window.setTimeout(open, 350);
}

let lowAnimationPromptPending = false;
let lowAnimationPromptAskedThisLoad = false;

function openLowAnimationPreferencePrompt() {
  let settle;
  let settled = false;
  const result = new Promise((resolve) => {
    settle = resolve;
  });
  const finish = (value) => {
    if (settled) return;
    settled = true;
    settle(value);
  };
  openModal(
    `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="lowAnimationTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">ANIMATION</div>
            <h2 id="lowAnimationTitle">降低动画性能？</h2>
            <p>是否降低桌面端动画性能？</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">点击叉号视为未应答，下次打开页面仍会询问。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="confirm-low-animation" data-value="0">否</button>
            <button type="button" class="btn btn-primary" data-action="confirm-low-animation" data-value="1">是</button>
          </div>
        </div>
      </div>
    </div>`,
    {
      type: 'low-animation-preference',
      key: 'low-animation-preference',
      confirm: (value) => finish(value === true),
      onClose: () => finish(null),
    },
  );
  return result;
}

function maybeAskLowAnimationPreference() {
  if (lowAnimationPromptAskedThisLoad || lowAnimationPromptPending) return;
  // Mobile devices already default to low-performance animation, so only
  // desktop users need the question when they opt into synchronous encoding.
  if (isMobileAnimationRuntime()) return;
  if (refreshWebviewRuntimeClass()) return;
  if (readLowAnimationPreference() !== null) return;
  if (!readSyncEncodePreference()) return;
  lowAnimationPromptPending = true;
  const open = async () => {
    if (state.exporting || state.modalStack.length > 0 || state.viewTransition) {
      window.setTimeout(open, 300);
      return;
    }
    lowAnimationPromptPending = false;
    if (isMobileAnimationRuntime() || refreshWebviewRuntimeClass()) return;
    if (readLowAnimationPreference() !== null || !readSyncEncodePreference()) return;
    lowAnimationPromptAskedThisLoad = true;
    const answer = await openLowAnimationPreferencePrompt();
    if (answer === null) return;
    writeLowAnimationPreference(answer);
    syncLowAnimationPreferenceClass();
  };
  window.setTimeout(open, 300);
}

function showToast(message, type = 'info', duration = 3400) {
  const node = document.createElement('div');
  node.className = `toast is-dismissible${type === 'error' ? ' is-error' : ''}`;
  node.setAttribute('role', type === 'error' ? 'alert' : 'status');
  node.title = '点击关闭';
  const iconName = type === 'success' ? 'check' : 'info';
  node.innerHTML = `${icon(iconName, 15)}<span></span>`;
  node.querySelector('span:last-child').textContent = message;
  const dismiss = () => {
    if (node.classList.contains('is-leaving')) return;
    node.classList.add('is-leaving');
    window.setTimeout(() => node.remove(), 240);
  };
  node.addEventListener('click', dismiss);
  dom.toastRoot.appendChild(node);
  while (dom.toastRoot.children.length > 3) {
    dom.toastRoot.firstElementChild?.remove();
  }
  window.setTimeout(dismiss, duration);
}

/* ------------------------------------------------------------------ */
/* Logo assets                                                         */
/* ------------------------------------------------------------------ */

function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image failed to load'));
    image.src = url;
  });
}

function loadCachedImage(url, cacheKey) {
  let promise = state.logoCache.get(cacheKey);
  if (!promise) {
    promise = loadImageElement(url);
    state.logoCache.set(cacheKey, promise);
    promise.catch(() => {
      if (state.logoCache.get(cacheKey) === promise) state.logoCache.delete(cacheKey);
    });
  }
  return promise;
}

function effectiveLogoPaperColor(config) {
  // A blur paper with an overlay is visually the overlay colour, not the
  // original blurred-paper base. Auto text ink already follows that colour;
  // the automatic image wordmark must follow it too.
  if (
    config.style === 'frame' &&
    config.paperPreset === 'blur' &&
    Number(config.paperOverlayStrength) > 0
  ) {
    return normalizeHex(
      config.paperOverlayColor,
      config.paperColor || '#FFFFFF',
    );
  }
  return config.paperColor;
}

function resolveLogoRef(meta, config, lightOverride = null) {
  if (
    config.fixed?.enabled === true &&
    config.fixed.styleId === 'viewfinder'
  ) {
    return null;
  }
  const logoPaperColor = effectiveLogoPaperColor(config);
  if (config.logo?.mode === 'text') {
    const text = String(
      config.logo.autoMake === true ? makeBrandName(meta?.make) : config.logo.text || '',
    ).trim();
    if (!text) return null;
    const weight = ['auto', '300', '400', '500', '600', '700'].includes(
      String(config.logo.weight),
    )
      ? String(config.logo.weight)
      : 'auto';
    const color =
      config.logo.colorFollow === false
        ? normalizeHex(config.logo.color, config.inkColor || '#26231F')
        : null;
    return {
      source: 'text',
      type: 'text',
      text,
      fontId: config.logo.font || 'mashan',
      fontFamily: resolveLogoFontFamily(config.logo.font, state.userFonts),
      weight,
      color,
      label: text,
      aspect: null,
      key: `text:${text}:${config.logo.font || 'mashan'}`,
      paper: logoPaperColor,
      overlay: config.style === 'overlay',
      lightPaper: isLightColor(logoPaperColor),
    };
  }
  // On paper the wordmark follows paper brightness. On an overlay it follows
  // the tone of the text itself: light ink gets the white wordmark, dark ink
  // gets the black/color wordmark.
  const useLightWordmark =
    typeof lightOverride === 'boolean'
      ? lightOverride
      : config.style === 'overlay' || config.style === 'board'
        ? !isLightColor(config.inkColor)
        : isLightColor(logoPaperColor);
  const resolved = resolveLogo(config.logo, meta, useLightWordmark, state.userLogo);
  if (!resolved) return null;
  if (resolved.source === 'upload' && state.userLogo?.previewUrl) {
    return {
      ...resolved,
      url: state.userLogo.previewUrl,
      paper: logoPaperColor,
      overlay: config.style === 'overlay',
      lightPaper: useLightWordmark,
    };
  }
  return {
    ...resolved,
    paper: logoPaperColor,
    overlay: config.style === 'overlay',
    lightPaper: useLightWordmark,
  };
}

/**
 * Loads the image element for the resolved logo. Returns null when no logo
 * applies (no brand, mode "none", or a failed image load).
 */
function ensureBuiltinFontFace(fontId) {
  const definition = TEXT_LOGO_FONTS.find((font) => font.id === fontId);
  if (!definition?.file) return Promise.resolve(null);
  if (BUILTIN_FONT_FACES.has(fontId)) return BUILTIN_FONT_FACES.get(fontId);
  const url = CALLIGRAPHY_FONT_URLS[fontId];
  if (!url || typeof FontFace !== 'function' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  const promise = new FontFace(definition.loadFamily, `url("${url}")`, {
    style: 'normal',
    weight: '400',
  })
    .load()
    .then((face) => {
      if (document.fonts) document.fonts.add(face);
      return face;
    })
    .catch((error) => {
      console.warn('内置字体加载失败', definition.name, error);
      return null;
    });
  BUILTIN_FONT_FACES.set(fontId, promise);
  return promise;
}

async function ensureLogoFontLoaded(fontId, sampleText = '') {
  if (typeof document === 'undefined' || !document.fonts) return;
  const definition = TEXT_LOGO_FONTS.find((font) => font.id === fontId);
  if (definition?.file) await ensureBuiltinFontFace(fontId);
  const family = logoFontLoadFamily(fontId, state.userFonts);
  if (!family) return;
  try {
    const safeFamily = String(family).replace(/["']/g, '');
    await document.fonts.load(`16px "${safeFamily}"`, sampleText || 'Aa');
  } catch {
    /* Font fallback is acceptable; the text logo still renders. */
  }
}

async function attachLogoImage(ref) {
  if (!ref || ref.type === 'text') return ref;
  const cacheKey =
    ref.source === 'upload'
      ? `upload:${state.userLogoVersion}:${ref.aspect}:${ref.label}`
      : ref.key;
  try {
    const img = await loadCachedImage(ref.url, cacheKey);
    return { ...ref, img };
  } catch {
    return null;
  }
}

function needsBorderLogoVariants(config) {
  return (
    config.style === 'frame' &&
    config.frame?.kind === 'full' &&
    (config.frame?.borderColorMode === 'info' ||
      config.frame?.borderColorMode === 'all')
  );
}

async function loadLogoAsset(meta, config) {
  const ref = resolveLogoRef(meta, config);
  if (!ref) return null;
  if (ref.type === 'text') {
    await ensureLogoFontLoaded(ref.fontId, ref.text);
    return ref;
  }
  const primary = await attachLogoImage(ref);
  if (!primary) return null;
  // Separated border colours can put the same wordmark on different
  // backgrounds. Keep both automatic black/white variants so the renderer can
  // choose per border side without reloading the artwork for every group.
  if (
    !needsBorderLogoVariants(config) ||
    primary.source === 'upload' ||
    typeof primary.lightPaper !== 'boolean'
  ) {
    return primary;
  }
  const alternateRef = resolveLogoRef(meta, config, !primary.lightPaper);
  if (!alternateRef || alternateRef.type === 'text') return primary;
  if (alternateRef.key === primary.key) return primary;
  const alternate = await attachLogoImage(alternateRef);
  if (!alternate) return primary;
  const primaryVariant = { ...primary };
  const alternateVariant = { ...alternate };
  primary.variants = primary.lightPaper
    ? { onLight: primaryVariant, onDark: alternateVariant }
    : { onLight: alternateVariant, onDark: primaryVariant };
  return primary;
}

/**
 * Resolve every layout layer's fonts, logo and pattern assets for a multi
 * composition. Layers are returned in list order (outermost first).
 */
async function prepareMultiRenderLayers(image, meta, config) {
  const stack = effectiveLayoutStack(config);
  const layers = [];
  for (const layer of stack) {
    let renderConfig = effectiveConfigForImage(image, meta, layer);
    await ensureFieldFontsLoaded(renderConfig);
    const logo = await loadLogoAsset(meta, renderConfig);
    renderConfig = {
      ...renderConfig,
      _patternImages: await loadPatternImages(renderConfig),
      _logo: logo,
    };
    layers.push({ ...renderConfig, id: layer.id });
  }
  return layers;
}

/** Resolve uploaded custom patterns into images the canvas renderer can draw. */
async function loadPatternImages(config) {
  const map = new Map();
  const entries = Array.isArray(config.customPatterns) ? config.customPatterns : [];
  await Promise.all(
    entries.map(async (entry) => {
      const asset = state.customPatternAssets.get(entry.id);
      if (!asset?.dataUrl) return;
      try {
        const img = await loadCachedImage(asset.dataUrl, `pattern:${entry.id}`);
        map.set(entry.id, { img, aspect: Number(asset.aspect) || 1 });
      } catch {
        /* A broken pattern asset must not stop the watermark. */
      }
    }),
  );
  return map;
}

/**
 * Average relative luminance of the top or bottom 30% band of the photo. It
 * deliberately ignores free-drag position so the automatically chosen tone
 * stays stable while the watermark is being dragged.
 */
function sampleOverlayLuminance(image, meta, config) {
  try {
    const W = Math.max(1, Math.round(meta.width));
    const H = Math.max(1, Math.round(meta.height));

    const measure = (sx, sy, sw, sh) => {
      const width = Math.max(1, Math.min(W, Math.round(sw)));
      const height = Math.max(1, Math.min(H, Math.round(sh)));
      const x = Math.max(0, Math.min(W - width, Math.round(sx)));
      const y = Math.max(0, Math.min(H - height, Math.round(sy)));
      overlayProbeCtx.clearRect(0, 0, overlayProbe.width, overlayProbe.height);
      overlayProbeCtx.drawImage(
        image,
        x,
        y,
        width,
        height,
        0,
        0,
        overlayProbe.width,
        overlayProbe.height,
      );
      const data = overlayProbeCtx.getImageData(0, 0, overlayProbe.width, overlayProbe.height).data;
      let total = 0;
      let count = 0;
      for (let index = 0; index < data.length; index += 4) {
        if (data[index + 3] < 16) continue;
        const channels = [data[index] / 255, data[index + 1] / 255, data[index + 2] / 255].map(
          (channel) =>
            channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
        );
        total += 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
        count += 1;
      }
      return count ? total / count : null;
    };

    // With element groups, contrast must follow where the groups actually sit,
    // not the old top/bottom overlay preset. Sampling a patch around each group
    // anchor keeps auto light/dark ink meaningful when groups are placed at
    // opposite corners or anywhere else on the image.
    const groups = (Array.isArray(config.elementGroups) ? config.elementGroups : []).filter(
      (group) => Array.isArray(group?.tokens) && group.tokens.length > 0,
    );
    if (groups.length) {
      const insetRatio = Math.max(0.02, Math.min(0.12, (Number(config.overlay?.inset) || 4.5) / 100));
      const inset = Math.max(0, Math.min(W / 2, Math.max(16, W * insetRatio)));
      const insetY = Math.max(0, Math.min(H / 2, Math.max(14, H * insetRatio)));
      const areaW = Math.max(1, W - inset * 2);
      const areaH = Math.max(1, H - insetY * 2);
      const patchW = Math.max(24, W * 0.3);
      const patchH = Math.max(24, H * 0.16);
      let total = 0;
      let weighted = 0;
      for (const group of groups) {
        const x = Math.max(0, Math.min(100, Number(group.x) || 0)) / 100;
        const y = Math.max(0, Math.min(100, Number(group.y) || 0)) / 100;
        const cx = inset + x * areaW;
        const cy = insetY + y * areaH;
        const lum = measure(cx - patchW / 2, cy - patchH / 2, patchW, patchH);
        if (lum !== null) {
          total += lum;
          weighted += 1;
        }
      }
      if (weighted) return total / weighted;
    }

    const zone = config.frame.zone === 'top' ? 'top' : 'bottom';
    const sampleHeight = Math.max(1, Math.round(H * 0.3));
    const sampleY = zone === 'top' ? 0 : Math.max(0, H - sampleHeight);
    return measure(0, sampleY, W, sampleHeight);
  } catch {
    return null;
  }
}

/** Attach the resolved font stacks the canvas renderer consumes. */
function withRenderFonts(config) {
  return {
    ...config,
    _fonts: resolveFontFamilies(config.typography?.fontId || 'mixed', state.userFonts),
    _fieldFonts: buildFieldFontMap(state.userFonts),
  };
}

/**
 * The render/export config for one concrete photo. Overlay mode resolves a
 * per-image ink colour (auto samples image brightness); every mode needs the
 * resolved font stacks for the selected built-in or uploaded typeface.
 */
function effectiveConfigForImage(image, meta, config) {
  let next = config;
  if (config.style === 'overlay') {
    const rawTone = config.overlay?.tone;
    const tone = ['auto', 'light', 'dark', 'custom'].includes(rawTone) ? rawTone : 'auto';
    let ink;
    if (tone === 'custom') {
      ink = normalizeHex(config.inkColor, '#F7F1E6').toUpperCase();
    } else {
      const luminance =
        tone === 'auto' && image ? sampleOverlayLuminance(image, meta, config) : null;
      ink = resolveOverlayInk(tone, luminance);
    }
    next = { ...config, inkColor: ink };
  }
  return withRenderFonts(next);
}

function eachAffixStyle(config, callback) {
  for (const affix of Object.values(config?.fieldAffixes || {})) {
    for (const key of ['prefixStyle', 'suffixStyle']) {
      if (affix?.[key] && typeof affix[key] === 'object') callback(affix[key]);
    }
  }
}

/** Ensures calligraphy and uploaded fonts selected per field are ready for canvas. */
async function ensureFieldFontsLoaded(config) {
  if (typeof document === 'undefined' || !document.fonts) return;
  const fonts = new Set();
  const addStyleFont = (style) => {
    if (!style || style.fontFollow === true || !style.font) return;
    if (style.font.startsWith('logo:')) fonts.add(style.font.slice(5));
    else if (style.font.startsWith('user:')) fonts.add(style.font);
  };
  for (const style of Object.values(config.fieldStyles || {})) addStyleFont(style);
  eachAffixStyle(config, addStyleFont);
  await Promise.all([...fonts].map((fontId) => ensureLogoFontLoaded(fontId, 'Aa')));
}

/**
 * Collect only the web fonts needed by this frame. System/bundled sans-serif
 * stacks need no transfer; custom uploads and the four calligraphy files do.
 */
function buildWorkerFontAssets(renderConfig, logo) {
  const builtinIds = new Set();
  const userIds = new Set();
  const addFontId = (fontId) => {
    if (typeof fontId !== 'string') return;
    if (fontId.startsWith('logo:')) builtinIds.add(fontId.slice(5));
    else if (fontId.startsWith('user:')) userIds.add(fontId.slice(5));
  };
  const globalFontId = renderConfig._fonts?.id || renderConfig.typography?.fontId;
  if (typeof globalFontId === 'string' && globalFontId.startsWith('user:')) {
    userIds.add(globalFontId.slice(5));
  }
  for (const style of Object.values(renderConfig.fieldStyles || {})) {
    if (!style || style.fontFollow !== false) continue;
    addFontId(style.font);
  }
  eachAffixStyle(renderConfig, (style) => {
    if (style.fontFollow === false) addFontId(style.font);
  });
  if (logo?.type === 'text') {
    const fontId = logo.fontId || renderConfig.logo?.font || 'mashan';
    if (String(fontId).startsWith('user:')) userIds.add(String(fontId).slice(5));
    else addFontId(`logo:${fontId}`);
  }
  const builtin = [];
  for (const id of builtinIds) {
    const definition = TEXT_LOGO_FONTS.find((font) => font.id === id);
    const url = CALLIGRAPHY_FONT_URLS[id];
    if (definition?.loadFamily && url) {
      builtin.push({
        family: definition.loadFamily,
        url: new URL(url, document.baseURI).href,
      });
    }
  }
  const userFonts = [];
  for (const id of userIds) {
    const record = state.userFonts.find((font) => font.id === id);
    if (record?.family && record.blob) {
      userFonts.push({ family: record.family, blob: record.blob });
    }
  }
  return { builtin, userFonts };
}

/** Ink used by the inspector font/logo previews; mirrors the canvas when possible. */
function displayOverlayInk() {
  const config = state.config;
  if (config.style !== 'overlay') return null;
  const rawTone = config.overlay?.tone;
  const tone = ['auto', 'light', 'dark', 'custom'].includes(rawTone) ? rawTone : 'auto';
  if (tone === 'custom') {
    return normalizeHex(config.inkColor, '#F7F1E6').toUpperCase();
  }
  if (tone === 'light' || tone === 'dark') return resolveOverlayInk(tone, null);
  const item = getSelected();
  if (item?.meta && state.decoded?.id === item.id) {
    return effectiveConfigForImage(state.decoded.handle.drawable, item.meta, config).inkColor;
  }
  return resolveOverlayInk('auto', null);
}

/* ------------------------------------------------------------------ */
/* Image decoding & EXIF                                               */
/* ------------------------------------------------------------------ */

function decodeImageInWorker(file, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createExportAbortError());
      return;
    }
    let worker;
    try {
      worker = new Worker(new URL('./image-decode-worker.js', import.meta.url), {
        type: 'module',
      });
    } catch (error) {
      reject(error);
      return;
    }
    let settled = false;
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(createExportAbortError());
    };
    const fail = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    worker.onmessage = (event) => {
      const data = event.data || {};
      if (data.bitmap) {
        if (settled) {
          data.bitmap.close?.();
          return;
        }
        settled = true;
        cleanup();
        resolve(data.bitmap);
        return;
      }
      fail(new Error(data.error || 'decode-error'));
    };
    worker.onerror = (event) => {
      fail(new Error(event?.message || 'decode-error'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    if (signal?.aborted) {
      onAbort();
      return;
    }
    try {
      worker.postMessage({ file });
    } catch (error) {
      fail(error);
    }
  });
}

async function decodeImageFile(file, { signal = null } = {}) {
  if (signal && typeof Worker === 'function') {
    try {
      const bitmap = await decodeImageInWorker(file, signal);
      return {
        drawable: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch (error) {
      if (isExportAbortedError(error) || signal.aborted) throw createExportAbortError();
      console.warn('图片解码 Worker 失败，回退主线程解码', error);
    }
  }
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        drawable: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      /* Fall through to the HTMLImageElement path for browsers or formats
         where createImageBitmap is unavailable. */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImageElement(url);
    return {
      drawable: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function decodeMediaPreviewFile(file, options = {}) {
  return isVideoFile(file) ? decodeVideoPreview(file, options) : decodeImageFile(file, options);
}

async function ensureDecoded(item) {
  if (state.decoded?.id === item.id) return state.decoded.handle;
  const handle = await decodeMediaPreviewFile(item.file);
  if (!state.images.includes(item)) {
    safeClose(handle);
    throw new Error('Image was removed');
  }
  if (state.decoded?.id === item.id) {
    safeClose(handle);
    return state.decoded.handle;
  }
  if (state.decoded) safeClose(state.decoded.handle);
  state.decoded = { id: item.id, handle };
  return handle;
}

function isSupportedFile(file) {
  return SUPPORTED_MIME.test(String(file.type || '').toLowerCase()) || SUPPORTED_EXT.test(file.name || '');
}

function createImageItem(file, isSample = false) {
  state.sequence += 1;
  return {
    id: `photo-${Date.now().toString(36)}-${state.sequence}`,
    file,
    name: file.name || `文件-${state.sequence}`,
    kind: isVideoFile(file) ? 'video' : 'image',
    url: URL.createObjectURL(file),
    previewUrl: '',
    status: 'loading',
    width: 0,
    height: 0,
    meta: null,
    error: '',
    isSample,
    addedAt: Date.now(),
    persisted: false,
  };
}

function addFolderFiles(files) {
  if (state.exporting) {
    showToast('正在导出，请稍候再添加文件', 'info');
    return;
  }
  const incoming = Array.from(files || []);
  if (!incoming.length) {
    showToast('文件夹里没有可用的照片或视频', 'info');
    return;
  }
  const images = incoming
    .filter(isSupportedFile)
    .sort((a, b) =>
      String(a.webkitRelativePath || a.name).localeCompare(
        String(b.webkitRelativePath || b.name),
        undefined,
        { numeric: true },
      ),
    );
  const ignored = incoming.length - images.length;
  if (!images.length) {
    showToast('文件夹里没有可用的照片或视频', 'info');
    return;
  }
  addFiles(images);
  const folder = String(images[0].webkitRelativePath || '').split('/')[0];
  showToast(
    ignored > 0
      ? `已从${folder ? `「${folder}」` : '文件夹'}添加 ${images.length} 个素材，忽略 ${ignored} 个文件`
      : folder
        ? `已从「${folder}」添加 ${images.length} 个素材`
        : `已添加 ${images.length} 个素材`,
    'success',
    3200,
  );
}

/* ------------------------------------------------------------------ */
/* Views: header, rail, stage                                          */
/* ------------------------------------------------------------------ */

let headerMoveTimer = 0;

function updateHeaderFolderLayout() {
  const header = document.querySelector('.site-header');
  const inner = header?.querySelector('.site-header-inner');
  const actions = header?.querySelector('.header-actions');
  const leftSide = header?.querySelector('.header-left');
  const reset = dom.exportFolderReset;
  if (!header || !inner || !actions || !reset) return;

  // Measure with the full label. The state is applied before the next paint,
  // so this does not flash the full label on a compact screen.
  const wasCompact = header.classList.contains('is-folder-compact');
  const resetWidthBefore = reset.getBoundingClientRect().width;
  header.classList.remove('is-folder-compact');
  if (!reset.getClientRects().length) return;

  const style = getComputedStyle(inner);
  const paddingRight = parseFloat(style.paddingRight) || 0;
  const contentRight = inner.getBoundingClientRect().right - paddingRight;
  const actionsRect = actions.getBoundingClientRect();
  let leftContentRight = 0;
  if (leftSide) {
    for (const child of leftSide.children) {
      if (!child.getClientRects().length) continue;
      leftContentRight = Math.max(leftContentRight, child.getBoundingClientRect().right);
    }
  }
  const overlapWithLeft = leftContentRight > 0 && actionsRect.left < leftContentRight - 0.5;
  const overflow = actionsRect.right > contentRight + 0.5 || overlapWithLeft;
  if (overflow) header.classList.add('is-folder-compact');
  if (wasCompact !== overflow && resetWidthBefore > 0) {
    animateHeaderElementWidth(reset, resetWidthBefore);
  }
}

function scheduleHeaderFolderLayout() {
  if (headerFolderRaf) return;
  headerFolderRaf = requestAnimationFrame(() => {
    headerFolderRaf = 0;
    if (headerWidthAnimationCount > 0) return;
    updateHeaderFolderLayout();
    updateExportBlockingButtonPosition();
  });
}

function animateHeaderElementWidth(element, fromWidth) {
  if (!element) return null;
  const previous = headerWidthAnimations.get(element);
  if (previous) previous.cancel();
  const toWidth = element.getBoundingClientRect().width;
  if (prefersReducedMotion() || Math.abs(toWidth - fromWidth) < 0.5) {
    scheduleHeaderFolderLayout();
    return null;
  }
  if (!headerWidthOverflow.has(element)) {
    headerWidthOverflow.set(element, element.style.overflow);
  }
  element.style.overflow = 'hidden';
  const animation = element.animate(
    [{ width: `${fromWidth}px` }, { width: `${toWidth}px` }],
    { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
  );
  headerWidthAnimations.set(element, animation);
  headerWidthAnimationCount += 1;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    headerWidthAnimationCount = Math.max(0, headerWidthAnimationCount - 1);
    if (headerWidthAnimations.get(element) === animation) {
      headerWidthAnimations.delete(element);
      const original = headerWidthOverflow.get(element);
      headerWidthOverflow.delete(element);
      element.style.overflow = original ?? '';
    }
    scheduleHeaderFolderLayout();
  };
  animation.addEventListener('finish', cleanup, { once: true });
  animation.addEventListener('cancel', cleanup, { once: true });
  return animation;
}

function animateHeaderButtonWidth(button, mutate) {
  if (!button) {
    mutate();
    return;
  }
  const previous = headerWidthAnimations.get(button);
  const startWidth = button.getBoundingClientRect().width;
  if (previous) previous.cancel();
  mutate();
  animateHeaderElementWidth(button, startWidth);
}

function prepareHeaderMotion() {
  const header = document.querySelector('.site-header');
  if (!header || window.innerWidth <= 1520) return;
  header.classList.add('is-moving');
  // Force the starting width to be committed before data-view changes.
  void header.offsetWidth;
  window.clearTimeout(headerMoveTimer);
  headerMoveTimer = window.setTimeout(() => {
    header.classList.remove('is-moving');
    headerMoveTimer = 0;
  }, 480);
}

function updateView() {
  const hasImages = state.images.length > 0;
  const nextView = hasImages ? 'workspace' : 'landing';
  const changed = dom.app.dataset.view !== nextView;
  if (changed && window.innerWidth > 1520) prepareHeaderMotion();
  dom.app.dataset.view = nextView;
  dom.landing.hidden = hasImages;
  dom.workspace.hidden = !hasImages;

  if (!hasImages) {
    invalidatePreview();
    closeDecoded();
    state.preview = null;
    state.previewErrorId = null;
    state.compare = false;
    state.zoom = 1;
    state.drag = null;
    state.entryCanvasPending = false;
    state.entryCanvasArmed = false;
    dom.stageViewport.classList.remove('is-dragging-mode', 'is-drag-active');
    dom.workspace.classList.remove('is-view-canvas-pending');
    resetPreviewFrameViewTransitionStyle();
    closeInspectorDrawerNow();
    if (state.sidebarsHidden) setSidebarsHidden(false);
    if (changed) void renderLandingSpecimens();
  } else if (changed) {
    dom.stageViewport.scrollTo?.({ top: 0, left: 0 });
  }
  scheduleHeaderFolderLayout();
}

/* ------------------------------------------------------------------ */
/* Landing <-> workspace transitions                                  */
/* ------------------------------------------------------------------ */

function viewTransitionMotionIsLow() {
  // The Android app has its own compact home, but it should keep the same
  // landing <-> workspace motion as the web build. The low-animation shortcut
  // is for WebViews in browsers and the desktop opt-in only: it skips the
  // rail fold, which made the Android app look like it had no transition.
  if (ANDROID_APP) return false;
  return document.documentElement.classList.contains('low-animation');
}

function canAnimateViewTransition() {
  return !prefersReducedMotion();
}

function viewTransitionDurations() {
  return viewTransitionMotionIsLow()
    ? VIEW_TRANSITION_TIMING.low
    : VIEW_TRANSITION_TIMING.full;
}

function viewTransitionWait(duration) {
  const ms = Math.max(0, Number(duration) || 0);
  return ms > 0
    ? new Promise((resolve) => window.setTimeout(resolve, ms + 20))
    : Promise.resolve();
}

function waitForViewTransitionIdle() {
  if (!state.viewTransition) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (!state.viewTransition) resolve();
      else window.setTimeout(check, 40);
    };
    check();
  });
}

function setPageViewTransitionOpacity(opacity, duration) {
  const elements =
    window.innerWidth <= 1520 ? [dom.main, dom.header] : [dom.main];
  for (const element of elements) {
    if (!element) continue;
    const style = element.style;
    if (duration > 0) {
      style.transition = `opacity ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
      style.opacity = String(opacity);
    } else {
      style.transition = 'none';
      style.opacity = String(opacity);
    }
  }
  return viewTransitionWait(duration);
}

function resetPageViewTransitionStyles() {
  for (const element of [dom.main, dom.header]) {
    if (!element) continue;
    element.style.transition = '';
    element.style.opacity = '';
  }
}

function cancelEntryCanvasReveal() {
  const animation = entryCanvasRevealAnimation;
  entryCanvasRevealAnimation = null;
  if (!animation) return;
  try {
    animation.cancel();
  } catch {
    /* The animation may already have finished. */
  }
}

function resetPreviewFrameViewTransitionStyle() {
  cancelEntryCanvasReveal();
  if (!dom.previewFrame) return;
  dom.previewFrame.style.transition = '';
  dom.previewFrame.style.opacity = '';
}

function fadeWorkspacePreviewOutForTransition(duration) {
  cancelEntryCanvasReveal();
  const frame = dom.previewFrame;
  if (!frame || frame.hidden) return Promise.resolve();
  if (duration > 0) {
    frame.style.transition = `opacity ${duration}ms ease`;
    frame.style.opacity = '0';
  } else {
    frame.style.transition = 'none';
    frame.style.opacity = '0';
  }
  return viewTransitionWait(duration);
}

function revealEntryCanvasIfReady() {
  if (!state.entryCanvasPending || !state.entryCanvasArmed) return false;
  const item = getSelected();
  if (!item || !state.preview || state.preview.itemId !== item.id) return false;
  const frame = dom.previewFrame;
  state.entryCanvasPending = false;
  state.entryCanvasArmed = false;
  dom.workspace?.classList.remove('is-view-canvas-pending');
  if (!frame || frame.hidden) {
    syncStageVisibility();
  }
  if (!frame || frame.hidden) return false;
  const duration = viewTransitionDurations().canvasIn;
  if (!prefersReducedMotion() && duration > 0 && typeof frame.animate === 'function') {
    const animation = frame.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
    entryCanvasRevealAnimation = animation;
    animation.finished
      .then(() => {
        if (entryCanvasRevealAnimation === animation) {
          entryCanvasRevealAnimation = null;
        }
      })
      .catch(() => {});
  }
  return true;
}

async function enterWorkspaceWithTransition(showWorkspace) {
  if (!canAnimateViewTransition() || state.viewTransition) {
    showWorkspace();
    return false;
  }
  const low = viewTransitionMotionIsLow();
  const timing = viewTransitionDurations();
  state.viewTransition = 'entering';
  dom.app.classList.add('is-view-transitioning');
  dom.app.setAttribute('aria-busy', 'true');
  resetPreviewFrameViewTransitionStyle();
  resetPageViewTransitionStyles();
  let switched = false;
  try {
    await setPageViewTransitionOpacity(0, timing.pageOut);
    dom.workspace.classList.toggle('is-view-sidebars-collapsed', !low);
    dom.workspace.classList.add('is-view-canvas-pending');
    state.entryCanvasPending = true;
    state.entryCanvasArmed = false;
    showWorkspace();
    switched = true;
    await setPageViewTransitionOpacity(1, timing.pageIn);
    if (!low) {
      dom.workspace.classList.remove('is-view-sidebars-collapsed');
      await viewTransitionWait(timing.sidebars);
      applyStageScale();
    }
    state.entryCanvasArmed = true;
    revealEntryCanvasIfReady();
  } catch (error) {
    console.error('无法播放进入工作台动画', error);
    if (!switched) {
      try {
        showWorkspace();
        switched = true;
      } catch (fallbackError) {
        console.error('无法切换到工作台', fallbackError);
      }
    }
    state.entryCanvasArmed = true;
    revealEntryCanvasIfReady();
  } finally {
    state.viewTransition = null;
    dom.app.classList.remove('is-view-transitioning');
    dom.app.removeAttribute('aria-busy');
    dom.workspace.classList.remove('is-view-sidebars-collapsed');
    resetPageViewTransitionStyles();
    if (dom.app.dataset.view !== 'workspace') {
      state.entryCanvasPending = false;
      state.entryCanvasArmed = false;
      dom.workspace.classList.remove('is-view-canvas-pending');
    }
  }
  return true;
}

async function leaveWorkspaceWithTransition(finalize) {
  if (!canAnimateViewTransition() || state.viewTransition) {
    finalize();
    return false;
  }
  const low = viewTransitionMotionIsLow();
  const timing = viewTransitionDurations();
  const canvasPending = state.entryCanvasPending;
  state.viewTransition = 'leaving';
  dom.app.classList.add('is-view-transitioning');
  dom.app.setAttribute('aria-busy', 'true');
  state.entryCanvasArmed = false;
  invalidatePreview();
  let committed = false;
  try {
    if (!canvasPending) {
      await fadeWorkspacePreviewOutForTransition(timing.canvasOut);
    }
    if (!low) {
      dom.workspace.classList.add('is-view-sidebars-collapsed');
      await viewTransitionWait(timing.sidebars);
    }
    await setPageViewTransitionOpacity(0, timing.pageOut);
    state.entryCanvasPending = false;
    finalize();
    committed = true;
    await setPageViewTransitionOpacity(1, timing.pageIn);
  } catch (error) {
    console.error('无法播放离开工作台动画', error);
    state.entryCanvasPending = false;
    if (!committed) {
      try {
        finalize();
        committed = true;
      } catch (fallbackError) {
        console.error('无法关闭工作台素材', fallbackError);
      }
    }
  } finally {
    state.viewTransition = null;
    state.entryCanvasArmed = false;
    dom.app.classList.remove('is-view-transitioning');
    dom.app.removeAttribute('aria-busy');
    dom.workspace.classList.remove(
      'is-view-sidebars-collapsed',
      'is-view-canvas-pending',
    );
    resetPageViewTransitionStyles();
    resetPreviewFrameViewTransitionStyle();
  }
}

async function fadeSelectedPreviewBeforeRemoval(finish) {
  if (!canAnimateViewTransition() || state.viewTransition) {
    finish();
    return;
  }
  state.viewTransition = 'switching-image';
  dom.app.classList.add('is-view-transitioning');
  const timing = viewTransitionDurations();
  let applied = false;
  try {
    await fadeWorkspacePreviewOutForTransition(timing.canvasOut);
    resetPreviewFrameViewTransitionStyle();
    // Reuse the pending-reveal canvas state so the next preview fades in.
    state.entryCanvasPending = true;
    state.entryCanvasArmed = true;
    dom.workspace.classList.add('is-view-canvas-pending');
    applied = true;
    finish();
  } catch (error) {
    console.error('无法播放切换图片动画', error);
    if (!applied) finish();
  } finally {
    state.viewTransition = null;
    dom.app.classList.remove('is-view-transitioning');
  }
}

function renderExportControls() {
  const readyCount = state.images.filter((item) => item.status === 'ready').length;
  const loading = anyLoading();
  const readyItems = state.images.filter((item) => item.status === 'ready');
  const hasVideo = readyItems.some((item) => item.kind === 'video');
  const singleReady = readyCount === 1 ? readyItems[0] : null;
  const maskOnly = state.config.output.maskOnly === true;
  const cancelable = state.exportCancelable !== false;
  let readyLabel = maskOnly ? '导出遮罩' : singleReady?.kind === 'video' ? '导出视频' : '导出照片';
  if (maskOnly && readyCount > 1) readyLabel = `导出 ${readyCount} 个遮罩`;
  else if (!maskOnly && readyCount > 1) readyLabel = hasVideo ? `导出 ${readyCount} 项` : `导出 ${readyCount} 张`;
  let label = state.exporting
    ? cancelable
      ? '取消导出'
      : readyLabel
    : loading
      ? '处理中…'
      : readyLabel;

  if (dom.exportAllLabel.textContent !== label) {
    animateHeaderButtonWidth(dom.exportAllBtn, () => {
      dom.exportAllLabel.textContent = label;
    });
  }
  dom.exportAllBtn.disabled = state.exporting ? false : loading || readyCount === 0;
  dom.exportAllBtn.title =
    state.exporting && cancelable
      ? '取消导出'
      : loading
        ? '文件仍在读取中'
        : readyCount > 1
          ? maskOnly
            ? '仅导出水印遮罩并打包为 ZIP'
            : `打包为 ZIP 保存 ${readyCount} 个文件`
          : readyCount === 1
            ? maskOnly
              ? '仅导出水印遮罩（PNG）'
              : singleReady?.kind === 'video'
                ? '导出视频'
                : '导出照片'
            : maskOnly
              ? '导出水印遮罩（PNG）'
              : '添加照片或视频后可导出';
  dom.exportAllBtn.setAttribute('aria-busy', String(state.exporting));
  if (dom.exportAllIcon) {
    const iconName = state.exporting && cancelable ? 'x' : 'archive';
    dom.exportAllIcon.dataset.icon = iconName;
    dom.exportAllIcon.innerHTML = icon(iconName, 16);
  }
  scheduleHeaderFolderLayout();

  const current = getSelected();
  const currentBtn = dom.inspectorContent.querySelector('[data-action="export-current"]');
  if (currentBtn) {
    currentBtn.disabled = state.exporting || loading || current?.status !== 'ready';
    const labelNode = currentBtn.querySelector('span:last-child');
    if (labelNode) {
      labelNode.textContent = state.exporting
        ? '正在导出…'
        : state.config.output.maskOnly === true
          ? '导出当前遮罩'
          : current?.kind === 'video'
            ? '导出当前视频'
            : '导出当前照片';
    }
  }
  renderExportFolderControl();
  syncExportBlockingUi();
}

function renderRail() {
  dom.imageCount.textContent = String(state.images.length);
  dom.imageList.innerHTML = state.images
    .map((item, index) => {
      const selected = item.id === state.selectedId;
      const bulkSelected = state.imageBulkSelection.has(item.id);
      const statusClass =
        item.status === 'loading' ? ' is-loading' : item.status === 'error' ? ' is-error' : '';
      const thumbSrc = item.kind === 'video' ? item.previewUrl : item.url;
      const thumb =
        item.status === 'error'
          ? `<span class="thumb-wrap">${icon('image', 18)}</span>`
          : thumbSrc
            ? `<span class="thumb-wrap"><img src="${esc(thumbSrc)}" alt="" loading="lazy" draggable="false"></span>`
            : `<span class="thumb-wrap">${icon('image', 18)}</span>`;

      const pieces = [];
      if (item.status === 'ready') {
        pieces.push(`<span>${item.width} × ${item.height}</span>`);
        if (item.kind === 'video') {
          pieces.push('<span class="noexif-tag">视频</span>');
        } else if (item.isSample) {
          pieces.push('<span class="sample-tag">示例</span>');
        } else if (!item.meta?.hasExif) {
          pieces.push('<span class="noexif-tag">无 EXIF</span>');
        } else {
          const brand = item.meta.brandName || item.meta.vendorName;
          if (brand) pieces.push(`<span class="noexif-tag">${esc(brand)}</span>`);
        }
      } else if (item.status === 'loading') {
        pieces.push('<span>读取中…</span>');
      } else {
        pieces.push(`<span class="noexif-tag">无法读取</span>`);
      }
      const subline = pieces.join('<span class="dot"></span>');

      return `
        <div class="image-item${selected ? ' is-selected' : ''}${statusClass}" role="listitem" data-id="${esc(item.id)}">
          ${
            state.imageMultiSelect
              ? `<button type="button" class="image-bulk-toggle" data-action="toggle-image-select" data-id="${esc(item.id)}" aria-pressed="${bulkSelected}" aria-label="${bulkSelected ? '取消选择' : '选择'} ${esc(item.name)}" title="${bulkSelected ? '取消选择' : '选择'}">${icon('check', 11)}</button>`
              : ''
          }
          <button type="button" class="image-main" data-action="select-image" data-id="${esc(item.id)}" aria-pressed="${selected}" aria-label="选择 ${esc(item.name)}${item.isSample ? '（示例照片）' : ''}" title="${esc(item.name)}">
            ${thumb}
            <span class="image-info">
              <span class="image-name">${esc(item.name)}</span>
              <span class="image-sub${item.status === 'error' ? ' is-error' : ''}">${subline}</span>
            </span>
          </button>
          <button type="button" class="image-remove" data-action="remove-image" data-id="${esc(item.id)}" aria-label="移除 ${esc(item.name)}" title="移除素材">
            ${icon('x', 14)}
          </button>
        </div>`;
    })
    .join('');
  dom.imageCount.setAttribute('aria-label', `共 ${state.images.length} 个素材`);
  syncRailBulkUi();
}

function syncStageVisibility() {
  const item = getSelected();
  if (!item) {
    dom.previewFrame.hidden = true;
    dom.stageLoading.hidden = true;
    dom.stageError.hidden = true;
    return;
  }

  if (state.previewErrorId === item.id) {
    dom.previewFrame.hidden = true;
    dom.stageLoading.hidden = true;
    dom.stageError.hidden = false;
    dom.stageErrorTitle.textContent = item.kind === 'video' ? '无法生成这个视频的首帧预览' : '无法生成这个文件的预览';
    dom.stageErrorText.textContent = '处理文件时遇到问题，请尝试其他格式或尺寸。';
    return;
  }

  if (state.preview && state.preview.itemId === item.id) {
    if (!(state.entryCanvasPending && !state.entryCanvasArmed)) {
      dom.previewFrame.hidden = false;
      dom.stageLoading.hidden = true;
      dom.stageError.hidden = true;
      return;
    }
  }

  if (item.status === 'error') {
    dom.previewFrame.hidden = true;
    dom.stageLoading.hidden = true;
    dom.stageError.hidden = false;
    dom.stageErrorTitle.textContent = item.error || (item.kind === 'video' ? '无法读取这个视频' : '无法读取这个文件');
    dom.stageErrorText.textContent =
      item.kind === 'video'
        ? '请使用 MP4 / MOV / M4V 视频后重新添加。'
        : '请将照片转换为 JPG、PNG 或 WebP 后重新添加。';
    return;
  }

  dom.previewFrame.hidden = true;
  dom.stageError.hidden = true;
  dom.stageLoading.hidden = false;
  const title = dom.stageLoading.querySelector('b');
  const text = dom.stageLoading.querySelector('span:not(.spinner)');
  if (item.status === 'ready') {
    title.textContent = '正在套用水印';
    text.textContent = '生成实时预览…';
  } else {
    title.textContent = item.kind === 'video' ? '正在读取视频' : '正在读取照片';
    text.textContent = item.kind === 'video' ? '解析首帧与画面尺寸…' : '解析 EXIF 与画面尺寸…';
  }
}

function syncDragUi() {
  // Groups are dragged directly on the preview. touch-action must be disabled
  // before a touch starts, otherwise the browser claims the gesture and fires
  // pointercancel after the first movement.
  const item = getSelected();
  const canDrag = Boolean(
    item &&
    item.status === 'ready' &&
    !state.compare &&
    !state.exporting &&
    !(state.config.style === 'frame' && state.config.fixed?.enabled),
  );
  dom.stageViewport.classList.toggle('is-group-draggable', canDrag);
  dom.stageViewport.classList.remove('is-dragging-mode');
}

function renderStageChrome() {
  const item = getSelected();
  const ready = item?.status === 'ready';
  dom.stageFile.textContent = item?.name || '—';
  dom.stageSample.hidden = !item?.isSample;
  dom.stageDims.textContent = ready ? `${item.width} × ${item.height}` : '';
  dom.exifBtn.disabled = !ready || state.exporting;
  dom.compareBtn.disabled = !ready || state.exporting;
  dom.compareBtn.setAttribute('aria-pressed', String(Boolean(state.compare && ready)));

  if (!item) {
    dom.stageMeta.classList.add('is-empty');
    dom.stageMeta.innerHTML = '';
  } else if (ready) {
    const meta = item.meta;
    if (item.kind === 'video') {
      const duration = item.duration ? `${formatDuration(item.duration)} · ` : '';
      dom.stageMeta.classList.remove('is-empty');
      dom.stageMeta.innerHTML = `${icon('info', 14)}<span class="stage-meta-title">视频 · ${duration}仅预览首帧</span>`;
    } else if (meta?.hasExif) {
      const title = vendorModelTitle(meta);
      const detail = meta.exposureLine || meta.lens || meta.dateText || '';
      dom.stageMeta.classList.remove('is-empty');
      dom.stageMeta.innerHTML = `${icon('camera', 14)}<span class="stage-meta-title">${esc(title || 'EXIF 已读取')}</span>${detail ? `<span class="meta-extra">${esc(detail)}</span>` : ''}`;
    } else {
      dom.stageMeta.classList.add('is-empty');
      dom.stageMeta.innerHTML = `${icon('info', 14)}<span class="stage-meta-text">未读取到 EXIF · 可手动选择标识</span>`;
    }
  } else if (item.status === 'error') {
    dom.stageMeta.classList.add('is-empty');
    dom.stageMeta.innerHTML = `${icon('info', 14)}<span class="stage-meta-text">无法读取文件信息</span>`;
  } else {
    dom.stageMeta.classList.add('is-empty');
    dom.stageMeta.innerHTML = `${icon('info', 14)}<span class="stage-meta-text">正在读取文件信息…</span>`;
  }

  syncStageVisibility();
  syncDragUi();
  applyStageScale();
}

function applyStageScale({ verifyScrollbars = false } = {}) {
  if (stageScaleReflowRaf) {
    cancelAnimationFrame(stageScaleReflowRaf);
    stageScaleReflowRaf = 0;
  }
  const preview = state.preview;
  if (!preview) {
    dom.stageViewport.classList.remove('is-pannable', 'is-pan-active');
    dom.zoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
    dom.zoomReset.title = '适应画布';
    dom.zoomOut.disabled = true;
    dom.zoomIn.disabled = true;
    return;
  }
  const viewport = dom.stageViewport;
  const measuredWidth = viewport.clientWidth;
  const measuredHeight = viewport.clientHeight;
  if (!measuredWidth || !measuredHeight) return;
  const styles = getComputedStyle(viewport);
  const padX = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
  const padY = parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);
  const borderY =
    parseFloat(styles.borderTopWidth) + parseFloat(styles.borderBottomWidth);
  // Leave a tiny rounding margin; an exact pixel fit can make a fractional
  // canvas repeatedly show/hide scrollbars in WebView. Height uses the
  // border box so a horizontal scrollbar left from a zoomed view does not
  // shrink the next fitted size; width keeps honoring the stable gutter.
  const availableW = Math.max(40, measuredWidth - padX - 1);
  const availableH = Math.max(40, viewport.offsetHeight - borderY - padY - 1);
  const fit = Math.min(availableW / preview.canvasW, availableH / preview.canvasH);
  const scale = Math.max(0.01, fit) * state.zoom;
  dom.previewCanvas.style.width = `${Math.max(1, preview.canvasW * scale)}px`;
  dom.previewCanvas.style.height = `${Math.max(1, preview.canvasH * scale)}px`;
  dom.zoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
  dom.zoomReset.title = state.zoom === 1 ? '放大到 300%' : '恢复适应画布';
  dom.zoomOut.disabled = state.zoom <= 1;
  dom.zoomIn.disabled = state.zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1];
  syncStagePanState();
  // WebView can update scrollbar layout only after the new canvas size lands.
  // At 100%, fit once more against the settled viewport.
  if (!verifyScrollbars && state.zoom <= 1.001) {
    if (
      viewport.clientWidth !== measuredWidth ||
      viewport.clientHeight !== measuredHeight
    ) {
      applyStageScale({ verifyScrollbars: true });
      return;
    }
    scheduleStageScaleReflowCheck(measuredWidth, measuredHeight);
  }
}

function scheduleStageScaleReflowCheck(width, height) {
  if (stageScaleReflowRaf) cancelAnimationFrame(stageScaleReflowRaf);
  stageScaleReflowRaf = requestAnimationFrame(() => {
    stageScaleReflowRaf = 0;
    const viewport = dom.stageViewport;
    if (!viewport || !state.preview || state.zoom > 1.001) return;
    if (viewport.clientWidth !== width || viewport.clientHeight !== height) {
      applyStageScale({ verifyScrollbars: true });
    }
  });
}

function stageCanPan() {
  if (!(state.zoom > 1.001)) return false;
  const viewport = dom.stageViewport;
  if (!viewport) return false;
  return (
    viewport.scrollWidth > viewport.clientWidth + 1 ||
    viewport.scrollHeight > viewport.clientHeight + 1
  );
}

function syncStagePanState() {
  const viewport = dom.stageViewport;
  if (!viewport) return;
  const canPan = stageCanPan();
  viewport.classList.toggle('is-pannable', canPan);
  if (!canPan) viewport.classList.remove('is-pan-active');
}

function startStagePan(event) {
  if (state.exporting || state.pan || !stageCanPan()) return false;
  const viewport = dom.stageViewport;
  state.pan = {
    pointerId: event.pointerId,
    canvas: dom.previewCanvas,
    startX: event.clientX,
    startY: event.clientY,
    startLeft: viewport.scrollLeft,
    startTop: viewport.scrollTop,
  };
  try {
    dom.previewCanvas.setPointerCapture(event.pointerId);
  } catch {
    /* pointer capture is a convenience, not a requirement */
  }
  viewport.classList.add('is-pan-active');
  event.preventDefault();
  return true;
}

function currentVideoOutputResolution() {
  const item = getSelected();
  if (!item || item.kind !== 'video' || !item.meta) return null;
  try {
    const previewComp =
      state.preview?.itemId === item.id
        ? state.preview.outputComp || state.preview.comp
        : null;
    const comp = previewComp || getComposition(item.meta, state.config);
    return resolveVideoOutputResolution(comp.canvasW, comp.canvasH, state.config.output);
  } catch {
    return null;
  }
}

function updateVideoOutputResolution() {
  const node = dom.inspectorContent?.querySelector('[data-video-resolution]');
  if (!node) return;
  if (state.config.output.maskOnly === true) {
    const item = getSelected();
    if (!item?.meta) return;
    try {
      const previewComp =
        state.preview?.itemId === item.id
          ? state.preview.outputComp || state.preview.comp
          : null;
      const comp = previewComp || getComposition(item.meta, state.config);
      node.textContent = `${comp.canvasW} × ${comp.canvasH}`;
    } catch {
      /* Keep the existing text when geometry is unavailable. */
    }
    return;
  }
  const resolution = currentVideoOutputResolution();
  if (resolution) node.textContent = `${resolution.width} × ${resolution.height}`;
}

function videoBitrateBps(output = state.config.output) {
  return Math.round(
    clampNumber(Number(output?.videoBitrate) || 12, 0.5, 100) * 1_000_000,
  );
}

function videoPlanKey(item, resolution, videoCodec, bitrateBps) {
  return [
    item.id,
    item.file?.size ?? 0,
    item.file?.lastModified ?? 0,
    resolution.width,
    resolution.height,
    videoCodec,
    bitrateBps,
  ].join('|');
}

async function ensureVideoFrameRate(item) {
  const cached = Number(item.videoFrameRate);
  if (cached > 1 && cached < 240) return cached;
  if (!item.videoFrameRatePromise) {
    item.videoFrameRatePromise = readVideoFrameRate(item.file)
      .then((rate) => {
        const value = Number(rate);
        item.videoFrameRate = value > 1 && value < 240 ? value : 30;
        return item.videoFrameRate;
      })
      .catch(() => {
        item.videoFrameRate = 30;
        return 30;
      })
      .finally(() => {
        item.videoFrameRatePromise = null;
      });
  }
  return item.videoFrameRatePromise;
}

function updateVideoPlanUi() {
  const node = dom.inspectorContent?.querySelector('[data-video-actual-resolution]');
  if (!node) return;
  const item = getSelected();
  const target = currentVideoOutputResolution();
  const requested = state.config.output.videoCodec === 'hevc' ? 'hevc' : 'h264';
  const bitrateBps = videoBitrateBps();
  if (!item || item.kind !== 'video' || !target || !state.videoPlan) {
    node.textContent = '检测中…';
    return;
  }
  if (state.videoPlan.key !== videoPlanKey(item, target, requested, bitrateBps)) {
    node.textContent = '检测中…';
    return;
  }
  if (state.videoPlan.status === 'ready' && state.videoPlan.supported) {
    const codec = state.videoPlan.videoCodec === 'hevc' ? 'H.265' : 'H.264';
    node.textContent = `${codec} · ${state.videoPlan.width} × ${state.videoPlan.height}`;
  } else if (state.videoPlan.status === 'error' || state.videoPlan.supported === false) {
    node.textContent = '当前编码器不可用';
  } else {
    node.textContent = '检测中…';
  }
}

function scheduleVideoOutputPlan() {
  if (state.config.output.maskOnly === true) {
    window.clearTimeout(videoPlanTimer);
    state.videoPlan = null;
    state.videoPlanToken += 1;
    return;
  }
  const item = getSelected();
  const target = currentVideoOutputResolution();
  if (!item || item.kind !== 'video' || !item.meta || !target) {
    window.clearTimeout(videoPlanTimer);
    state.videoPlan = null;
    state.videoPlanToken += 1;
    updateVideoPlanUi();
    return;
  }
  const requested = state.config.output.videoCodec === 'hevc' ? 'hevc' : 'h264';
  const bitrateBps = videoBitrateBps();
  const key = videoPlanKey(item, target, requested, bitrateBps);
  if (state.videoPlan?.key === key) return;
  const token = ++state.videoPlanToken;
  state.videoPlan = {
    key,
    status: 'pending',
    supported: true,
    targetWidth: target.width,
    targetHeight: target.height,
    requestedVideoCodec: requested,
    requestedBitrate: bitrateBps,
  };
  updateVideoPlanUi();
  window.clearTimeout(videoPlanTimer);
  videoPlanTimer = window.setTimeout(async () => {
    try {
      if (token !== state.videoPlanToken || getSelected() !== item) return;
      const frameRate = await ensureVideoFrameRate(item);
      if (token !== state.videoPlanToken || getSelected() !== item) return;
      const plan = await inspectVideoOutputPlan({
        width: target.width,
        height: target.height,
        quality: state.config.output.quality,
        frameRate,
        videoCodec: requested,
        bitrate: bitrateBps,
      });
      if (token !== state.videoPlanToken || getSelected() !== item || !state.images.includes(item)) {
        return;
      }
      state.videoPlan = {
        ...plan,
        key,
        status: plan.supported ? 'ready' : 'error',
        targetWidth: target.width,
        targetHeight: target.height,
        requestedVideoCodec: requested,
        requestedBitrate: bitrateBps,
      };
      updateVideoPlanUi();
    } catch (error) {
      if (token !== state.videoPlanToken) return;
      console.warn('无法检测视频输出分辨率', error);
      state.videoPlan = {
        key,
        status: 'error',
        supported: false,
        targetWidth: target.width,
        targetHeight: target.height,
        requestedVideoCodec: requested,
        requestedBitrate: bitrateBps,
      };
      updateVideoPlanUi();
    }
  }, 160);
}

function ensureHevcSupportDetected() {
  if (state.hevcAvailable !== null || hevcProbe) return;
  hevcProbe = detectHevcEncoderSupport()
    .then((available) => {
      state.hevcAvailable = available === true;
      if (getSelected()?.kind === 'video') renderInspector();
    })
    .catch((error) => {
      console.warn('无法检测 HEVC 编码能力', error);
      state.hevcAvailable = false;
      if (getSelected()?.kind === 'video') renderInspector();
    })
    .finally(() => {
      hevcProbe = null;
    });
}

function resetInspectorScrollPosition() {
  const scroller = dom.inspectorContent?.querySelector('.inspector-scroll');
  if (scroller) scroller.scrollTop = 0;
}

function renderInspector() {
  if (state.previewRangeDragging) {
    state.previewSliderRefreshDeferred = true;
    return;
  }
  if (state.customMenu && state.customMenu.kind !== 'video-resolution') closeCustomMenu();
  const item = getSelected();
  if (item?.kind === 'video') {
    ensureHevcSupportDetected();
    scheduleVideoOutputPlan();
  } else {
    window.clearTimeout(videoPlanTimer);
    state.videoPlan = null;
    state.videoPlanToken += 1;
  }
  normalizeElementGroups(state.config);
  state.inspectorTextRefreshDeferred = false;
  if (!item) {
    dom.inspectorContent.innerHTML = '';
    syncSegmentedControls(dom.inspectorContent);
    state.inspectorInk = null;
    state.groupLockSignature = '';
    return;
  }
  const multiMode = state.config.layoutMode === 'multi';
  const multiEditing = multiMode && Boolean(state.config.activeLayoutId);
  const multiOverview = multiMode && !multiEditing;
  const layoutUiKey = multiOverview ? 'overview' : multiEditing ? 'edit' : 'single';
  const previousLayoutUiKey = state.inspectorLayoutUiKey || null;
  if (multiOverview) state.mobileTab = 'layout';
  if (
    state.config.style === 'frame' &&
    state.config.fixed?.enabled &&
    (state.mobileTab === 'position' || state.mobileTab === 'type')
  ) {
    state.mobileTab = 'layout';
  }
  if (
    state.fixedStyleMenuOpen &&
    !(state.config.style === 'frame' && state.config.fixed?.enabled)
  ) {
    state.fixedStyleMenuOpen = false;
  }
  const previousScroller = dom.inspectorContent.querySelector('.inspector-scroll');
  const requestedScroll = Number.isFinite(state.inspectorScrollReturn)
    ? Math.max(0, state.inspectorScrollReturn)
    : null;
  const scrollTop =
    requestedScroll !== null
      ? requestedScroll
      : previousScroller
        ? previousScroller.scrollTop
        : 0;
  state.inspectorScrollReturn = null;
  const effectiveInk = displayOverlayInk();
  const previewGroupLayouts = currentPreviewGroupLayouts();
  const previewComp =
    state.preview?.itemId === item.id
      ? state.preview.outputComp || state.preview.comp || null
      : null;
  state.inspectorInk = effectiveInk;
  state.groupLockSignature = frameGroupLockSignature(previewGroupLayouts);
  dom.inspectorContent.innerHTML = buildInspectorHtml({
    config: state.config,
    meta: item.meta,
    item,
    ready: item.status === 'ready',
    userLogo: state.userLogo,
    userFonts: state.userFonts,
    customPatternAssets: state.customPatternAssets,
    exporting: state.exporting,
    effectiveInk,
    accentColors: state.accentColors,
    hevcAvailable: state.hevcAvailable,
    videoPlan: state.videoPlan,
    groupLayouts: previewGroupLayouts,
    previewComp,
    mobileTab: state.mobileTab,
    fixedStyleMenuOpen: state.fixedStyleMenuOpen,
  });
  syncPercentSliderStates();
  dom.inspectorContent.classList.toggle('is-layout-overview', multiOverview);
  dom.inspectorContent.classList.toggle('is-layout-editing', multiEditing);
  state.inspectorLayoutUiKey = layoutUiKey;
  if (previousLayoutUiKey && previousLayoutUiKey !== layoutUiKey) {
    dom.inspectorContent.classList.add('is-layout-transition');
    window.clearTimeout(layoutTransitionTimer);
    layoutTransitionTimer = window.setTimeout(() => {
      dom.inspectorContent?.classList.remove('is-layout-transition');
    }, 260);
  }
  state.inspectorRefreshDeferred = false;
  const nextScroller = dom.inspectorContent.querySelector('.inspector-scroll');
  applyMobileTab();
  updateHistoryUi();
  renderExportControls();
  if (nextScroller) {
    const restoreScroll = () => {
      if (!nextScroller.isConnected) return;
      if (Math.abs(nextScroller.scrollTop - scrollTop) > 0.5) {
        nextScroller.scrollTop = scrollTop;
      }
    };
    // WebViews can reset a freshly rebuilt scroll container after the first
    // layout pass. Restore immediately and again after layout has settled.
    restoreScroll();
    window.requestAnimationFrame(restoreScroll);
    window.setTimeout(restoreScroll, 120);
  }
}

/* ------------------------------------------------------------------ */
/* Inspector drawer                                                    */
/* ------------------------------------------------------------------ */

function applyMobileTab() {
  const tabs = Array.from(dom.inspectorContent.querySelectorAll('.mobile-tab'));
  const valid = new Set(tabs.map((tab) => tab.dataset.value));
  if (!valid.has(state.mobileTab)) state.mobileTab = 'layout';
  tabs.forEach((tab) => {
    const active = tab.dataset.value === state.mobileTab;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  dom.inspectorContent.querySelectorAll('.panel-section[data-section]').forEach((section) => {
    const active = section.dataset.section === state.mobileTab;
    section.classList.toggle('is-mobile-hidden', !active);
  });
  syncSegmentedControls(dom.inspectorContent);
}

let inspectorCloseTimer = 0;
let inspectorSheetAnimating = false;
let lightSidebarAnimating = false;
const INSPECTOR_PREVIEW_FADE_OUT_MS = 100;
const INSPECTOR_SHEET_SWAP_MS = 320;

function openInspectorDrawerNow() {
  window.clearTimeout(inspectorCloseTimer);
  inspectorCloseTimer = 0;
  dom.inspector.classList.remove('is-closing');
  dom.drawerScrim.classList.remove('is-closing');
  state.inspectorOpen = true;
  if (getSelected()?.kind === 'video') ensureHevcSupportDetected();
  dom.inspector.classList.add('is-open');
  dom.workspace.classList.add('sheet-open');
  dom.drawerScrim.hidden = false;
  dom.settingsToggle.setAttribute('aria-pressed', 'true');
  dom.toastRoot.classList.add('above-sheet');
  applyMobileTab();
}

function closeInspectorDrawerNow() {
  if (!state.inspectorOpen) return;
  state.inspectorOpen = false;
  window.clearTimeout(inspectorCloseTimer);
  // The mobile sheet and the rail animate, so the classes must change
  // immediately or the transition will not start until after the
  // entrance/exit animation.
  dom.inspector.classList.remove('is-open', 'is-closing');
  dom.workspace.classList.remove('sheet-open');
  dom.drawerScrim.classList.add('is-closing');
  dom.settingsToggle.setAttribute('aria-pressed', 'false');
  dom.toastRoot.classList.remove('above-sheet');
  inspectorCloseTimer = window.setTimeout(() => {
    inspectorCloseTimer = 0;
    dom.drawerScrim.hidden = true;
    dom.drawerScrim.classList.remove('is-closing');
  }, prefersReducedMotion() ? 0 : 180);
}

function isMobileSheetLayout() {
  return window.matchMedia('(max-width: 860px)').matches;
}

function isHighPerformanceMotion() {
  return document.documentElement.classList.contains('motion-high');
}

function syncMobileSheetStageScale() {
  if (isMobileSheetLayout()) applyStageScale();
}

function canAnimateMobileInspectorDrawer() {
  return isMobileSheetLayout() && !prefersReducedMotion();
}

function canFadePreviewForInspector() {
  return (
    canAnimateMobileInspectorDrawer() &&
    Boolean(dom.previewFrame) &&
    !dom.previewFrame.hidden &&
    !isHighPerformanceMotion()
  );
}

/**
 * The low-performance path slides the panel and fades the preview while it
 * refits. High-performance mode keeps the preview visible and refits it every
 * frame while the inspector height and stage padding animate.
 */
async function animateMobileInspectorDrawer(open) {
  if (inspectorSheetAnimating) return;
  inspectorSheetAnimating = true;
  const frame = dom.previewFrame;
  const highPerformance = isHighPerformanceMotion();
  const fadePreview = canFadePreviewForInspector();
  let scaleFrame = 0;
  try {
    if (fadePreview) {
      frame.classList.add('is-sheet-fading');
      await new Promise((resolve) =>
        window.setTimeout(resolve, INSPECTOR_PREVIEW_FADE_OUT_MS),
      );
      frame.classList.add('is-sheet-hidden');
    }
    if (open) openInspectorDrawerNow();
    else closeInspectorDrawerNow();
    if (highPerformance) {
      const startedAt = performance.now();
      applyStageScale();
      await new Promise((resolve) => {
        const tick = (now) => {
          scaleFrame = 0;
          applyStageScale();
          if (now - startedAt < INSPECTOR_SHEET_SWAP_MS) {
            scaleFrame = requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        scaleFrame = requestAnimationFrame(tick);
      });
    } else {
      syncMobileSheetStageScale();
    }
    if (fadePreview) {
      await new Promise((resolve) =>
        window.setTimeout(resolve, INSPECTOR_SHEET_SWAP_MS),
      );
      syncMobileSheetStageScale();
      frame.classList.remove('is-sheet-hidden');
      frame.classList.remove('is-sheet-fading');
    }
  } finally {
    if (scaleFrame) cancelAnimationFrame(scaleFrame);
    if (fadePreview) {
      frame.classList.remove('is-sheet-hidden');
      frame.classList.remove('is-sheet-fading');
    }
    inspectorSheetAnimating = false;
  }
}

function shouldAnimateMobileInspectorDrawer() {
  if (!canAnimateMobileInspectorDrawer()) return false;
  return isHighPerformanceMotion() || canFadePreviewForInspector();
}

function openInspectorDrawer() {
  if (state.inspectorOpen || inspectorSheetAnimating) return;
  if (shouldAnimateMobileInspectorDrawer()) {
    void animateMobileInspectorDrawer(true);
    return;
  }
  openInspectorDrawerNow();
  syncMobileSheetStageScale();
}

function closeInspectorDrawer() {
  if (!state.inspectorOpen || inspectorSheetAnimating) return;
  if (shouldAnimateMobileInspectorDrawer()) {
    void animateMobileInspectorDrawer(false);
    return;
  }
  closeInspectorDrawerNow();
  syncMobileSheetStageScale();
}

/* ------------------------------------------------------------------ */
/* Preview rendering                                                   */
/* ------------------------------------------------------------------ */

function schedulePreviewIfReady() {
  if (state.viewTransition === 'leaving') return;
  const item = getSelected();
  if (!item || item.status !== 'ready') return;
  if (state.previewRaf) cancelAnimationFrame(state.previewRaf);
  state.previewRaf = requestAnimationFrame(() => {
    state.previewRaf = 0;
    renderPreviewNow();
  });
}

let previewRecoveryTimer = 0;
let previewRenderRetries = 0;

function previewCanvasIsLost(canvas = dom.previewCanvas) {
  if (!canvas) return false;
  try {
    const context = canvas.getContext('2d');
    return typeof context?.isContextLost === 'function' && context.isContextLost();
  } catch {
    return true;
  }
}

function attachPreviewCanvasEvents(canvas) {
  if (!canvas) return;
  canvas.addEventListener('pointerdown', handleDragStart);
  canvas.addEventListener('pointerdown', handleCanvasTouchTapStart);
  canvas.addEventListener('dblclick', handleCanvasDoubleClick);
  canvas.addEventListener('contextlost', handlePreviewContextLost);
  canvas.addEventListener('contextrestored', handlePreviewContextRestored);
}

function replacePreviewCanvas() {
  const previous = dom.previewCanvas;
  if (!previous || !previous.isConnected) return false;
  const canvas = document.createElement('canvas');
  // Keep the same id, aria-label and inline size before the first redraw so
  // the stage does not jump while the fresh backing store is painted.
  for (const attribute of previous.attributes) {
    canvas.setAttribute(attribute.name, attribute.value);
  }
  canvas.width = Math.max(1, previous.width);
  canvas.height = Math.max(1, previous.height);
  previous.replaceWith(canvas);
  dom.previewCanvas = canvas;
  state.drag = null;
  state.pan = null;
  dom.stageViewport?.classList.remove('is-drag-active', 'is-pan-active');
  attachPreviewCanvasEvents(canvas);
  return true;
}

function handlePreviewContextLost(event) {
  if (event?.cancelable) event.preventDefault();
  schedulePreviewRecovery('context-lost');
}

function handlePreviewContextRestored() {
  schedulePreviewRecovery('context-restored');
}

/**
 * The browser may drop GPU-backed canvas contents (or even the 2D context)
 * while a tab/app is in the background. Rebuild a lost canvas, reload the
 * decoded source, then paint the current preview again on resume.
 */
function schedulePreviewRecovery(reason = 'resume', delay = 120) {
  if (typeof window === 'undefined') return;
  window.clearTimeout(previewRecoveryTimer);
  previewRecoveryTimer = window.setTimeout(() => {
    previewRecoveryTimer = 0;
    if (state.exporting) {
      if (document.visibilityState === 'hidden') return;
      schedulePreviewRecovery(reason, 400);
      return;
    }
    const item = getSelected();
    if (!item || item.status !== 'ready') return;
    if (previewCanvasIsLost() && !replacePreviewCanvas()) {
      schedulePreviewRecovery(reason, 400);
      return;
    }
    // Drop the cached bitmap instead of trusting it after a suspend. This
    // also recovers when the browser evicted the decoded image while hidden.
    invalidatePreview();
    closeDecoded();
    state.previewErrorId = null;
    previewRenderRetries = 0;
    schedulePreviewIfReady();
  }, Math.max(0, Number(delay) || 0));
}

function handlePreviewRangePointerDown(event) {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || target.type !== 'range') return;
  state.previewRangeDragging = true;
}

function finishPreviewInteraction() {
  if (!state.previewRangeDragging) return;
  state.previewRangeDragging = false;
  if (state.previewSliderRefreshDeferred) {
    state.previewSliderRefreshDeferred = false;
    window.requestAnimationFrame(() => {
      if (!state.previewRangeDragging) renderInspector();
    });
  }
}

async function renderPreviewNow() {
  const item = getSelected();
  if (!item || item.status !== 'ready') return;
  if (state.exporting) return;
  normalizeElementGroups(state.config);

  const token = ++state.previewToken;
  const configVersion = state.configVersion;
  const compare = state.compare;
  const itemId = item.id;
  const isCurrent = () =>
    token === state.previewToken && state.selectedId === itemId && state.images.includes(item);

  const gpsConfig = gpsSettingsConfigForImage(state.config);
  if (gpsConfig) {
    await ensureGpsLocation(item.meta, gpsConfig);
    if (!isCurrent()) return;
  }

  let decoded;
  try {
    decoded = await ensureDecoded(item);
  } catch (error) {
    if (!isCurrent()) return;
    console.error('无法解码素材', error);
    state.previewErrorId = itemId;
    state.preview = null;
    syncStageVisibility();
    return;
  }
  if (!isCurrent()) return;

  let logo = null;
  let renderConfig = state.config;
  let multiLayers = null;
  let splitAccents = null;
  if (!compare) {
    if (
      state.config.style === 'frame' &&
      state.config.fixed?.enabled &&
      state.config.fixed.styleId === 'duotone'
    ) {
      splitAccents = deriveAccentPalette(decoded.drawable);
    }
    if (state.config.layoutMode === 'multi') {
      multiLayers = await prepareMultiRenderLayers(
        decoded.drawable,
        item.meta,
        state.config,
      );
      if (!isCurrent()) return;
    } else {
      renderConfig = effectiveConfigForImage(decoded.drawable, item.meta, state.config);
      await ensureFieldFontsLoaded(renderConfig);
      logo = await loadLogoAsset(item.meta, renderConfig);
      const patternImages = await loadPatternImages(renderConfig);
      if (!isCurrent()) return;
      renderConfig = { ...renderConfig, _patternImages: patternImages };
    }
  }

  if (state.compare !== compare || state.configVersion !== configVersion) {
    schedulePreviewIfReady();
    return;
  }

  try {
    if (previewCanvasIsLost()) {
      replacePreviewCanvas();
      if (previewCanvasIsLost()) {
        previewRenderRetries += 1;
        if (previewRenderRetries <= 2) schedulePreviewIfReady();
        return;
      }
    }
    const info = multiLayers
      ? renderMultiPreviewCanvas(
          dom.previewCanvas,
          decoded.drawable,
          item.meta,
          multiLayers,
          { activeLayoutId: state.config.activeLayoutId },
        )
      : renderPreviewCanvas(
          dom.previewCanvas,
          decoded.drawable,
          item.meta,
          renderConfig,
          logo,
          { original: compare },
        );
    if (!isCurrent()) return;
    const nextAccentColors =
      Array.isArray(splitAccents) && splitAccents.length
        ? splitAccents
        : Array.isArray(info.accentColors) && info.accentColors.length
          ? info.accentColors
          : null;
    const accentChanged = Boolean(
      nextAccentColors &&
        nextAccentColors.join('|') !== (state.accentColors || []).join('|'),
    );
    if (nextAccentColors) state.accentColors = nextAccentColors;
    state.preview = { ...info, itemId };
    state.previewErrorId = null;
    previewRenderRetries = 0;
    const lockSignatureChanged =
      frameGroupLockSignature(info.layout?.groups) !== state.groupLockSignature;
    syncStageVisibility();
    applyStageScale();
    syncDragUi();
    revealEntryCanvasIfReady();
    // Auto tone / auto accent may resolve after the inspector was first painted
    // (before the bitmap was decoded). Refresh only when something visible changed.
    const needsInspectorRefresh =
      (state.config.style === 'overlay' && state.inspectorInk !== renderConfig.inkColor) ||
      ((state.config.style === 'frame' || state.config.style === 'board') &&
        state.config.paperPreset === 'auto' &&
        accentChanged) ||
      (state.config.style === 'frame' &&
        state.config.fixed?.enabled &&
        state.config.fixed.styleId === 'duotone' &&
        accentChanged) ||
      lockSignatureChanged;
    if (needsInspectorRefresh) {
      if (state.groupScaleDrag) state.inspectorRefreshDeferred = true;
      else if (isInspectorTextField()) state.inspectorTextRefreshDeferred = true;
      else renderInspector();
    }
    if (item.kind === 'video' && !state.exporting) {
      updateVideoOutputResolution();
      scheduleVideoOutputPlan();
    }
  } catch (error) {
    if (!isCurrent()) return;
    if (previewCanvasIsLost() && previewRenderRetries < 2) {
      previewRenderRetries += 1;
      replacePreviewCanvas();
      state.previewErrorId = null;
      schedulePreviewIfReady();
      return;
    }
    previewRenderRetries = 0;
    console.error('无法渲染水印预览', error);
    state.previewErrorId = itemId;
    state.preview = null;
    syncStageVisibility();
  }
}

/* ------------------------------------------------------------------ */
/* Selection, adding, removing                                         */
/* ------------------------------------------------------------------ */

function setSelectionState(id) {
  invalidatePreview();
  state.selectedId = id;
  state.zoom = 1;
  state.compare = false;
  state.preview = null;
  state.previewErrorId = null;
  state.accentColors = [];
  state.drag = null;
  closeDecoded();
  dom.stageViewport.classList.remove('is-drag-active');
  dom.stageViewport.scrollTo?.({ top: 0, left: 0 });
}

function refreshWorkspaceUi({ inspector = true } = {}) {
  updateView();
  renderRail();
  renderStageChrome();
  if (inspector) renderInspector();
  else renderExportControls();
  schedulePreviewIfReady();
}

function addFiles(files, options = {}) {
  if (state.exporting) {
    showToast('正在导出，请稍候再添加文件', 'info');
    return;
  }
  const incoming = Array.from(files || []);
  if (!incoming.length) return;
  if (state.viewTransition) {
    void waitForViewTransitionIdle().then(() => addFiles(incoming, options));
    return;
  }
  const accepted = [];
  let rejected = 0;
  for (const file of incoming) {
    if (isSupportedFile(file)) accepted.push(file);
    else rejected += 1;
  }
  if (rejected) {
    showToast(`已忽略 ${rejected} 个不支持的文件（支持 JPG / PNG / WebP / AVIF / HEIC / MP4 / MOV / M4V）`, 'error', 4200);
  }
  if (!accepted.length) return;

  const wasEmpty = state.images.length === 0;
  const items = accepted.map((file) => createImageItem(file, options.sample === true));
  state.images.push(...items);

  const current = getSelected();
  const shouldSelectFirst = !current || current.status === 'error';
  if (shouldSelectFirst) {
    invalidatePreview();
    state.selectedId = items[0].id;
    state.zoom = 1;
    state.compare = false;
    state.preview = null;
    state.previewErrorId = null;
    state.drag = null;
    closeDecoded();
  }

  state.queue.push(...items);
  const showWorkspace = () => {
    updateView();
    if (wasEmpty) dom.stageViewport.scrollTo?.({ top: 0, left: 0 });
    refreshWorkspaceUi({ inspector: true });
    processQueue();
  };
  if (wasEmpty && canAnimateViewTransition()) {
    void enterWorkspaceWithTransition(showWorkspace);
  } else {
    showWorkspace();
  }
}

/** Stores a newly uploaded photo; a quota failure never blocks editing. */
async function persistUserPhoto(item) {
  if (!item || item.isSample || item.persisted) return;
  let ok = false;
  try {
    ok = await saveUserPhoto({
      id: item.id,
      name: item.name,
      type: item.file.type || '',
      size: item.file.size || 0,
      addedAt: item.addedAt || Date.now(),
      blob: item.file,
    });
  } catch {
    ok = false;
  }
  if (!state.images.includes(item)) {
    if (ok) await deleteUserPhoto(item.id);
    return;
  }
  if (ok) {
    item.persisted = true;
    return;
  }
  if (!state.photoPersistWarned) {
    state.photoPersistWarned = true;
    showToast(
      '素材已载入，但存储空间不足或不可用；重新打开后这个文件可能需要重新选择。',
      'info',
      5200,
    );
  }
}

function createStoredImageItem(record) {
  let file;
  try {
    file = new File([record.blob], record.name || '文件', {
      type: record.type || record.blob.type || '',
      lastModified: record.addedAt || Date.now(),
    });
  } catch {
    file = record.blob;
  }
  return {
    id: record.id,
    file,
    name: record.name || file.name || '文件',
    kind: isVideoFile(file) ? 'video' : 'image',
    url: URL.createObjectURL(record.blob),
    previewUrl: '',
    status: 'loading',
    width: 0,
    height: 0,
    meta: null,
    error: '',
    isSample: false,
    addedAt: record.addedAt || Date.now(),
    persisted: true,
  };
}

/** Rehydrates user photos saved in IndexedDB (samples are never persisted). */
async function restoreUserPhotos() {
  let records = [];
  try {
    records = await loadUserPhotos();
  } catch {
    return;
  }
  if (!Array.isArray(records) || !records.length) return;
  await waitForViewTransitionIdle();
  const wasEmpty = state.images.length === 0;
  const items = records.map(createStoredImageItem);
  state.images.push(...items);
  const current = getSelected();
  if (!current) {
    invalidatePreview();
    state.selectedId = items[0].id;
    state.zoom = 1;
    state.compare = false;
    state.preview = null;
    state.previewErrorId = null;
    state.accentColors = [];
    state.drag = null;
    closeDecoded();
  }
  state.queue.push(...items);
  const showRestoredWorkspace = () => {
    updateView();
    renderRail();
    renderStageChrome();
    renderInspector();
    renderExportControls();
    processQueue();
  };
  if (wasEmpty && canAnimateViewTransition()) {
    void enterWorkspaceWithTransition(showRestoredWorkspace);
  } else {
    showRestoredWorkspace();
  }
}

async function prepareItem(item) {
  try {
    const video = isVideoFile(item.file);
    const handle = video
      ? await decodeVideoPreview(item.file, { withPreview: true })
      : await decodeImageFile(item.file);
    try {
      item.width = handle.width;
      item.height = handle.height;
      if (video) {
        item.duration = handle.duration || 0;
        if (handle.previewBlob && !item.previewUrl) {
          item.previewUrl = URL.createObjectURL(handle.previewBlob);
        }
      }
    } finally {
      safeClose(handle);
    }
    if (video) {
      item.meta = buildMetadata(
        {},
        item.width,
        item.height,
        item.name,
        item.file.type || 'video/mp4',
        item.file.size,
      );
      item.meta.isVideo = true;
      item.meta.videoDuration = item.duration || 0;
      item.meta.hasExif = false;
    } else {
      item.meta = await extractMetadata(item.file, item.width, item.height);
    }
    item.status = 'ready';
    item.error = '';
    // Keep the original upload in IndexedDB for the next visit. Samples and
    // photos restored from IndexedDB never need to be written again.
    if (!item.isSample && !item.persisted && state.viewTransition !== 'leaving') {
      void persistUserPhoto(item);
    }
  } catch (error) {
    if (!state.images.includes(item)) return;
    console.error('无法读取素材', error);
    item.status = 'error';
    item.error = imageDecodeErrorMessage(item.file);
    showToast(`${item.error}：${item.name}`, 'error', 4600);
  }
  if (!state.images.includes(item)) return;
  if (state.viewTransition === 'leaving') return;

  let selectorChanged = false;
  if (state.selectedId === item.id && item.status === 'error') {
    const replacement = state.images.find(
      (candidate) => candidate.id !== item.id && candidate.status !== 'error',
    );
    if (replacement) {
      setSelectionState(replacement.id);
      selectorChanged = true;
    }
  }

  const isCurrent = state.selectedId === item.id;
  renderRail();
  if (isCurrent || selectorChanged) {
    renderStageChrome();
    renderInspector();
    renderExportControls();
    schedulePreviewIfReady();
  } else {
    renderExportControls();
  }
}

async function processQueue() {
  if (state.processing) return;
  state.processing = true;
  try {
    while (state.queue.length) {
      const item = state.queue.shift();
      if (!item || !state.images.includes(item)) continue;
      await prepareItem(item);
    }
  } finally {
    state.processing = false;
    if (state.viewTransition !== 'leaving') {
      renderExportControls();
      const selected = getSelected();
      if (selected) {
        renderStageChrome();
        if (selected.status === 'ready') schedulePreviewIfReady();
      }
    }
  }
}

function selectImage(id) {
  if (state.exporting) return;
  const item = state.images.find((candidate) => candidate.id === id);
  if (!item || id === state.selectedId) return;
  setSelectionState(id);
  renderRail();
  renderStageChrome();
  renderInspector();
  renderExportControls();
  if (item.status === 'ready') schedulePreviewIfReady();
}

function imageRowById(id) {
  return (
    Array.from(dom.imageList.querySelectorAll('.image-item')).find(
      (node) => node.dataset.id === id,
    ) || null
  );
}

function captureRailPositions() {
  const positions = new Map();
  for (const node of dom.imageList.querySelectorAll('.image-item[data-id]')) {
    const rect = node.getBoundingClientRect();
    positions.set(node.dataset.id, { left: rect.left, top: rect.top });
  }
  return positions;
}

function animateRailReorder(positions) {
  if (!positions || prefersReducedMotion()) return;
  for (const node of dom.imageList.querySelectorAll('.image-item[data-id]')) {
    const previous = positions.get(node.dataset.id);
    if (!previous) continue;
    const current = node.getBoundingClientRect();
    const dx = previous.left - current.left;
    const dy = previous.top - current.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: 'translate(0, 0)' },
      ],
      { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }
}

function animateRemovedImageRow(row) {
  if (!row || prefersReducedMotion()) return false;
  const rect = row.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const background = getComputedStyle(row).backgroundColor;
  const rail = row.closest('.rail');
  const fallbackBackground = rail ? getComputedStyle(rail).backgroundColor : '#e8ecdf';
  const ghost = row.cloneNode(true);
  ghost.classList.add('image-remove-ghost');
  ghost.removeAttribute('data-id');
  ghost.removeAttribute('role');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.setAttribute('inert', '');
  ghost.querySelector('.image-remove')?.remove();
  ghost.querySelectorAll('button, a, input').forEach((element) => {
    element.tabIndex = -1;
  });
  ghost.style.position = 'fixed';
  ghost.style.left = `${rect.left}px`;
  ghost.style.top = `${rect.top}px`;
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  ghost.style.margin = '0';
  ghost.style.zIndex = '90';
  ghost.style.pointerEvents = 'none';
  ghost.style.overflow = 'hidden';
  ghost.style.background =
    background && background !== 'rgba(0, 0, 0, 0)'
      ? background
      : fallbackBackground;
  const list = row.closest('.image-list');
  if (list) {
    const viewport = list.getBoundingClientRect();
    ghost.style.clipPath = `inset(${Math.max(0, viewport.top - rect.top)}px ${Math.max(
      0,
      rect.right - viewport.right,
    )}px ${Math.max(0, rect.bottom - viewport.bottom)}px ${Math.max(
      0,
      viewport.left - rect.left,
    )}px)`;
  }
  document.body.appendChild(ghost);
  ghost.animate(
    [
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(0.975)' },
    ],
    { duration: 180, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
  );
  window.setTimeout(() => ghost.remove(), 210);
  return true;
}

function imageHasUniqueSettings(item) {
  const overrides = item?.meta?.fieldDataOverrides;
  return Boolean(overrides && typeof overrides === 'object' && Object.keys(overrides).length);
}

function syncRailBulkUi() {
  const validIds = new Set(state.images.map((item) => item.id));
  for (const id of [...state.imageBulkSelection]) {
    if (!validIds.has(id)) state.imageBulkSelection.delete(id);
  }
  const selectedCount = state.imageBulkSelection.size;
  const allSelected = state.images.length > 0 && selectedCount === state.images.length;
  if (dom.imageList) dom.imageList.classList.toggle('is-managing', state.imageMultiSelect);
  if (dom.railAddRow && dom.railAddRow.hidden !== state.imageMultiSelect) {
    dom.railAddRow.hidden = state.imageMultiSelect;
  }
  if (dom.railBulkRow && dom.railBulkRow.hidden !== !state.imageMultiSelect) {
    dom.railBulkRow.hidden = !state.imageMultiSelect;
  }
  if (dom.railManage) dom.railManage.disabled = state.images.length === 0;
  if (dom.railSelectAll) {
    dom.railSelectAll.disabled = state.images.length === 0;
    dom.railSelectAll.setAttribute('aria-pressed', String(allSelected));
  }
  if (dom.railSelectAllLabel) {
    dom.railSelectAllLabel.textContent = allSelected ? '取消全选' : '全选';
  }
  if (dom.railBulkDelete) {
    dom.railBulkDelete.disabled = selectedCount === 0;
    dom.railBulkDelete.setAttribute(
      'title',
      selectedCount ? `清除所选素材 (${selectedCount})` : '清除所选素材',
    );
  }
  if (dom.railBulkDeleteLabel) {
    dom.railBulkDeleteLabel.textContent = selectedCount ? `清除 ${selectedCount}` : '清除';
  }
}

function animateRailModeSwitch() {
  if (!dom.rail) return;
  dom.rail.classList.remove('is-mode-switching');
  window.clearTimeout(railModeTransitionTimer);
  window.requestAnimationFrame(() => {
    dom.rail?.classList.add('is-mode-switching');
    railModeTransitionTimer = window.setTimeout(() => {
      dom.rail?.classList.remove('is-mode-switching');
    }, 280);
  });
}

function setImageMultiSelect(active) {
  const next = active === true;
  if (state.imageMultiSelect === next) {
    if (!next) state.imageBulkSelection.clear();
    renderRail();
    return;
  }
  state.imageMultiSelect = next;
  state.imageBulkSelection.clear();
  renderRail();
  animateRailModeSwitch();
}

function toggleImageBulkSelection(id) {
  if (!state.imageMultiSelect) return;
  if (!state.images.some((item) => item.id === id)) return;
  if (state.imageBulkSelection.has(id)) state.imageBulkSelection.delete(id);
  else state.imageBulkSelection.add(id);
  renderRail();
}

function toggleSelectAllImages() {
  if (!state.imageMultiSelect) return;
  const allSelected =
    state.images.length > 0 &&
    state.images.every((item) => state.imageBulkSelection.has(item.id));
  state.imageBulkSelection.clear();
  if (!allSelected) {
    for (const item of state.images) state.imageBulkSelection.add(item.id);
  }
  renderRail();
}

function requestRemoveImages(ids) {
  if (state.exporting || state.viewTransition) return;
  const wanted = new Set(Array.isArray(ids) ? ids : [ids]);
  const items = state.images.filter((item) => wanted.has(item.id));
  if (!items.length) return;
  const uniqueCount = items.filter(imageHasUniqueSettings).length;
  if (uniqueCount > 0) {
    const single = items.length === 1;
    openDeleteConfirmModal({
      title: single ? '关闭这张图片？' : '关闭所选图片？',
      message: single
        ? `图片「${items[0].name}」包含仅对当前照片生效的字段数据改写，关闭后会一并移除。`
        : `所选的 ${items.length} 张图片中有 ${uniqueCount} 张包含仅对当前照片生效的字段数据改写，关闭后会一并移除。`,
      confirmLabel: '关闭',
      note: '关闭后无法恢复。',
      onConfirm: () => removeImages(items.map((item) => item.id)),
    });
    return;
  }
  removeImages(items.map((item) => item.id));
}

function removeImages(ids) {
  if (state.exporting || state.viewTransition) return;
  const idSet = new Set(Array.isArray(ids) ? ids : [ids]);
  if (!idSet.size) return;
  const removed = state.images.filter((item) => idSet.has(item.id));
  if (!removed.length) return;
  const firstRemovedIndex = Math.min(
    ...state.images.map((item, index) => (idSet.has(item.id) ? index : Number.POSITIVE_INFINITY)),
  );
  const remaining = state.images.filter((item) => !idSet.has(item.id));
  const selectedRemoved = idSet.has(state.selectedId);
  const revokeItemUrls = () => {
    for (const item of removed) {
      safeRevokeUrl(item.url);
      safeRevokeUrl(item.previewUrl);
    }
  };

  if (!remaining.length) {
    state.queue = [];
    const finalizeRemoveAll = () => {
      if (!state.images.some((item) => idSet.has(item.id))) return;
      revokeItemUrls();
      state.queue = state.queue.filter((queued) => !idSet.has(queued.id));
      state.images = [];
      for (const item of removed) {
        if (!item.isSample) void deleteUserPhoto(item.id);
        state.imageBulkSelection.delete(item.id);
      }
      state.imageMultiSelect = false;
      state.imageBulkSelection.clear();
      invalidatePreview();
      closeDecoded();
      state.selectedId = null;
      state.preview = null;
      state.previewErrorId = null;
      state.compare = false;
      state.zoom = 1;
      state.drag = null;
      updateView();
      renderRail();
      renderStageChrome();
      renderInspector();
      renderExportControls();
    };
    if (canAnimateViewTransition()) {
      void leaveWorkspaceWithTransition(finalizeRemoveAll);
    } else {
      finalizeRemoveAll();
    }
    return;
  }

  const applyRemoval = () => {
    const animateRemoval =
      removed.length === 1 && !prefersReducedMotion();
    const positions = animateRemoval ? captureRailPositions() : null;
    const ghosted = animateRemoval
      ? animateRemovedImageRow(imageRowById(removed[0].id))
      : false;
    if (ghosted) window.setTimeout(revokeItemUrls, 220);
    else revokeItemUrls();

    state.queue = state.queue.filter((queued) => !idSet.has(queued.id));
    state.images = remaining;
    for (const item of removed) {
      if (!item.isSample) void deleteUserPhoto(item.id);
      state.imageBulkSelection.delete(item.id);
    }

    let selectionChanged = false;
    if (selectedRemoved) {
      const nextIndex = Math.max(0, Math.min(firstRemovedIndex, state.images.length - 1));
      const next = state.images[nextIndex] || state.images[0] || null;
      if (next) {
        setSelectionState(next.id);
        selectionChanged = true;
      }
    }

    renderRail();
    if (positions) animateRailReorder(positions);
    renderStageChrome();
    if (selectionChanged) renderInspector();
    renderExportControls();
    if (selectionChanged && getSelected()?.status === 'ready') schedulePreviewIfReady();
  };

  const fadeSelectedPreview =
    selectedRemoved &&
    !prefersReducedMotion() &&
    !state.entryCanvasPending &&
    Boolean(state.preview && state.preview.itemId === state.selectedId) &&
    Boolean(dom.previewFrame && !dom.previewFrame.hidden);
  if (fadeSelectedPreview) {
    void fadeSelectedPreviewBeforeRemoval(applyRemoval);
  } else {
    applyRemoval();
  }
}

/* ------------------------------------------------------------------ */
/* Inspector events                                                    */
/* ------------------------------------------------------------------ */

function addDefinitionToOtherLayouts(key, entry) {
  if (!isEditingMultiLayout()) return;
  const activeId = state.config.activeLayoutId;
  for (const layer of state.config.multiLayouts) {
    if (!layer || layer.id === activeId) continue;
    const list = Array.isArray(layer[key]) ? layer[key] : [];
    if (list.some((item) => item?.id === entry.id)) continue;
    layer[key] = [...list, { ...entry, enabled: false }];
  }
}

function updateDefinitionTextInLayouts(id, text) {
  const apply = (target) => {
    const entry = (Array.isArray(target?.customTexts) ? target.customTexts : []).find(
      (item) => item.id === id,
    );
    if (entry) entry.text = text;
  };
  apply(state.config);
  if (!isEditingMultiLayout()) return;
  for (const layer of state.config.multiLayouts) apply(layer);
}

function isEditingMultiLayout() {
  return state.config.layoutMode === 'multi' && Boolean(state.config.activeLayoutId);
}

function otherLayoutLayers(config = state.config) {
  if (config.layoutMode !== 'multi' || !config.activeLayoutId) return [];
  return effectiveLayoutStack(config).filter((layer) => layer.id !== config.activeLayoutId);
}

function isBaseElementUsedElsewhere(key, config = state.config) {
  return otherLayoutLayers(config).some((layer) => layer.elements?.[key] === true);
}

function isLogoUsedElsewhere(config = state.config) {
  return otherLayoutLayers(config).some((layer) => layer.logo?.mode !== 'none');
}

function isExtraFieldUsedElsewhere(id, config = state.config) {
  return otherLayoutLayers(config).some((layer) =>
    (Array.isArray(layer.extraFields) ? layer.extraFields : []).some(
      (field) => field.id === id && field.enabled !== false,
    ),
  );
}

function isCustomTextUsedElsewhere(id, config = state.config) {
  return otherLayoutLayers(config).some((layer) =>
    (Array.isArray(layer.customTexts) ? layer.customTexts : []).some(
      (entry) => entry.id === id && entry.enabled !== false,
    ),
  );
}

function isCustomPatternUsedElsewhere(id, config = state.config) {
  return otherLayoutLayers(config).some((layer) =>
    (Array.isArray(layer.customPatterns) ? layer.customPatterns : []).some(
      (entry) => entry.id === id && entry.enabled !== false,
    ),
  );
}

function ensureLibraryBrand(config) {
  if (config.logo.mode === 'library' && (!config.logo.brand || !brandById(config.logo.brand))) {
    config.logo.brand = getSelected()?.meta?.brandId || 'canon';
  }
}

function changeLogoMode(mode) {
  if (state.exporting) return;
  if (mode !== 'none' && isLogoUsedElsewhere()) {
    showToast('品牌标识已在其他版式中显示', 'info', 2600);
    return;
  }
  if (mode === 'upload' && !state.userLogo) {
    dom.logoInput.click();
    return;
  }
  mutateConfig(
    (config) => {
      if (mode === 'none') {
        if (config.logo.mode !== 'none') config.logo.prevMode = config.logo.mode;
        config.logo.mode = 'none';
      } else {
        config.logo.mode = mode;
        config.logo.prevMode = mode;
      }
      if (mode === 'text') {
        if (!config.logo.autoMake && !String(config.logo.text || '').trim()) {
          config.logo.text = getSelected()?.meta?.brandName || getSelected()?.meta?.vendorName || 'VersoMark';
        }
        if (!config.logo.font) config.logo.font = 'mashan';
      }
      ensureLibraryBrand(config);
    },
    { rerender: true },
  );
  if (mode === 'text') {
    const sampleText =
      state.config.logo.autoMake === true
        ? makeBrandName(getSelected()?.meta?.make)
        : state.config.logo.text;
    void ensureLogoFontLoaded(state.config.logo.font, sampleText).then(() => {
      if (getSelected()) schedulePreviewIfReady();
    });
  }
}

function restoreLogo() {
  if (isLogoUsedElsewhere()) {
    showToast('品牌标识已在其他版式中显示', 'info', 2600);
    return;
  }
  const fixed = state.config.fixed?.enabled === true;
  mutateConfig(
    (config) => {
      let mode = fixed ? 'text' : config.logo.prevMode || 'auto';
      if (!fixed) {
        if (!['auto', 'library', 'upload', 'text'].includes(mode)) mode = 'auto';
        if (mode === 'upload' && !state.userLogo) mode = 'auto';
      }
      config.logo.mode = mode;
      config.logo.prevMode = mode;
      ensureLibraryBrand(config);
    },
    { rerender: true },
  );
}

function toggleLogoElement() {
  const mode = state.config.logo.mode;
  if (mode !== 'none') {
    mutateConfig(
      (config) => {
        config.logo.prevMode = mode;
        config.logo.mode = 'none';
      },
      { rerender: true },
    );
  } else {
    if (isLogoUsedElsewhere()) {
      showToast('品牌标识已在其他版式中显示', 'info', 2600);
      return;
    }
    if (state.config.fixed?.enabled) {
      changeLogoMode('text');
      return;
    }
    restoreLogo();
  }
}


function fieldStyleTitle(key) {
  if (FIELD_STYLE_TITLES[key]) return FIELD_STYLE_TITLES[key];
  if (key.startsWith('custom:')) {
    const id = key.slice(7);
    const index = (state.config.customTexts || []).findIndex((entry) => entry.id === id);
    return `自定义文本 ${index >= 0 ? index + 1 : ''}`.trim();
  }
  if (key.startsWith('exif:')) {
    const id = key.slice(5);
    const field = (state.config.extraFields || []).find((entry) => entry.id === id);
    return field?.label || field?.key || '附加字段';
  }
  return '字段';
}

function fieldStyleKeyIsValid(key) {
  if (!key) return false;
  if (BASE_ELEMENT_KEYS.includes(key)) return true;
  if (key.startsWith('custom:')) {
    return (state.config.customTexts || []).some((entry) => `custom:${entry.id}` === key);
  }
  if (key.startsWith('exif:')) {
    return (state.config.extraFields || []).some((field) => `exif:${field.id}` === key);
  }
  return false;
}

function gpsModalState() {
  const settings = normalizeGpsSettings(state.config.gps);
  const provider = gpsProviderById(settings.provider) || GPS_PROVIDERS[0];
  const meta = getSelected()?.meta || null;
  return {
    settings,
    keySet: Boolean(getGpsApiKey(provider.id)),
    statusText: gpsModalStatusText(meta, state.config),
    statusIsError: gpsFieldStatus(meta, state.config) === 'error',
  };
}

function updateGpsSettings(patch) {
  state.config.gps = normalizeGpsSettings({ ...state.config.gps, ...patch });
  state.configVersion += 1;
  saveConfigSoon();
  schedulePreviewIfReady();
}

function refreshGpsFieldStyleModal() {
  if (state.modal?.type === 'field-style' && state.modal.key === 'gps') {
    openFieldStyleModal('gps', { replace: true });
  }
}

function handleGpsLocationChange(meta) {
  const selected = getSelected();
  if (!selected || selected.meta !== meta) return;
  if (state.modal?.type === 'field-style' && state.modal.key === 'gps') {
    const status = dom.modalRoot.querySelector('[data-gps-status]');
    if (status) {
      status.textContent = gpsModalStatusText(meta, state.config);
      status.classList.toggle('is-error', gpsFieldStatus(meta, state.config) === 'error');
    }
    const content = fieldContentSettings('gps', meta, state.config);
    const input = dom.modalRoot.querySelector('#fieldContentInput');
    if (input && !content.hasOverride) input.value = content.data;
  } else if (!state.modal) {
    if (isInspectorTextField()) state.inspectorTextRefreshDeferred = true;
    else renderInspector();
  }
  schedulePreviewIfReady();
}

function gpsSettingsConfigForImage(config) {
  if (!config || typeof config !== 'object') return null;
  if (config.layoutMode === 'multi') {
    const layer = effectiveLayoutStack(config).find(
      (entry) => entry?.elements?.gps === true,
    );
    if (!layer) return null;
    return { ...layer, gps: layer.gps || config.gps };
  }
  return config.elements?.gps === true ? config : null;
}

function styleValueForModal(key) {
  const current = state.config.fieldStyles?.[key] || {};
  const item = getSelected();
  const globalInk =
    state.config.style === 'overlay'
      ? displayOverlayInk() || '#F7F1E6'
      : state.config.inkColor;
  return {
    style: {
      size: Number.isFinite(Number(current.size)) ? Number(current.size) : 1,
      weight: current.weight === undefined ? 'auto' : current.weight,
      colorFollow: current.colorFollow !== false,
      color: current.color || globalInk,
      opacity: Number.isFinite(Number(current.opacity)) ? clampNumber(Number(current.opacity), 0, 1) : 1,
      vertical: Number.isFinite(Number(current.vertical)) ? clampNumber(Number(current.vertical), 0, 100) : 50,
      fontFollow: current.fontFollow !== false,
      font: current.font || '',
    },
    content: fieldContentSettings(key, item?.meta || null, state.config),
    globalInk,
    globalFontId: state.config.typography?.fontId || 'mixed',
  };
}

function openFieldStyleModal(key, { replace = false } = {}) {
  if (state.exporting) return;
  if (!fieldStyleKeyIsValid(key)) return;
  finishModalConfigEdit();
  if (!replace) {
    saveConfigNow();
    beginFieldStyleSession(key);
  }
  const { style, content, globalInk, globalFontId } = styleValueForModal(key);
  const runs = fieldRunInfo(key);
  const gps = key === 'gps' ? gpsModalState() : null;
  const html = buildFieldStyleModalHtml({
    title: fieldStyleTitle(key),
    style,
    content,
    verticalEnabled: runs.dataCanVertical,
    globalInk,
    globalFontId,
    userFonts: state.userFonts,
    dateSeparator: key === 'date' ? normalizeDateSeparator(state.config.dateSeparator) : null,
    dateShowDate: key === 'date' ? state.config.dateShowDate !== false : null,
    dateShowTime: key === 'date' ? state.config.dateShowTime === true : null,
    modelBrandAuto: key === 'model' ? state.config.modelBrandAuto === true : null,
    dataOnly: state.config.style === 'frame' && state.config.fixed?.enabled === true,
    shutterValueOnly: key === 'shutter',
    gps,
  });
  if (replace && state.modal?.type === 'field-style') {
    replaceTopModal(html, { type: 'field-style', key });
  } else {
    openModal(html, { type: 'field-style', key });
  }
}

function setFieldStyleValue(key, patch) {
  state.config.fieldStyles = state.config.fieldStyles || {};
  state.config.fieldStyles[key] = { ...(state.config.fieldStyles[key] || {}), ...patch };
  state.configVersion += 1;
  saveConfigSoon();
  schedulePreviewIfReady();
}

function setFieldAffixValue(key, side, value) {
  if (!['prefix', 'suffix'].includes(side)) return;
  state.config.fieldAffixes = state.config.fieldAffixes || {};
  state.config.fieldAffixes[key] = {
    ...(state.config.fieldAffixes[key] || {}),
    [side]: String(value ?? '').slice(0, 80),
  };
  state.configVersion += 1;
  saveConfigSoon();
  schedulePreviewIfReady();
}

function syncDateSeparatorUi({ inputValue = null } = {}) {
  if (state.modal?.type !== 'field-style' || state.modal.key !== 'date') return;
  const separator = normalizeDateSeparator(state.config.dateSeparator);
  const input = dom.modalRoot.querySelector('#dateSeparatorInput');
  if (input && inputValue !== null && input.value !== inputValue) input.value = inputValue;
  const preview = dom.modalRoot.querySelector('[data-date-separator-preview]');
  if (preview) preview.textContent = `2026${separator}12${separator}23`;
  for (const button of dom.modalRoot.querySelectorAll('[data-action="date-separator-quick"]')) {
    const active = button.dataset.value === separator;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  syncSegmentedControls(dom.modalRoot);
}

function setDateSeparator(value, { fromInput = false } = {}) {
  if (state.modal?.type !== 'field-style' || state.modal.key !== 'date') return;
  const separator = normalizeDateSeparator(value);
  if (normalizeDateSeparator(state.config.dateSeparator) !== separator) {
    state.config.dateSeparator = separator;
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
  }
  const content = fieldContentSettings('date', getSelected()?.meta || null, state.config);
  setFieldContentInputValue(content.data);
  syncDateSeparatorUi({ inputValue: fromInput ? null : separator });
}

function setDateDisplayPart(part, checked) {
  if (state.modal?.type !== 'field-style' || state.modal.key !== 'date') return;
  const key = part === 'time' ? 'dateShowTime' : 'dateShowDate';
  const next = checked === true;
  if (state.config[key] === next) return;
  state.config[key] = next;
  state.configVersion += 1;
  saveConfigSoon();
  schedulePreviewIfReady();
  const content = fieldContentSettings('date', getSelected()?.meta || null, state.config);
  setFieldContentInputValue(content.data);
  syncFieldContentUi();
}

function setModelBrandAuto(enabled) {
  if (state.modal?.type !== 'field-style' || state.modal.key !== 'model') return;
  const next = enabled === true;
  if (state.config.modelBrandAuto === next) return;
  state.config.modelBrandAuto = next;
  state.configVersion += 1;
  saveConfigSoon();
  schedulePreviewIfReady();
  const content = fieldContentSettings('model', getSelected()?.meta || null, state.config);
  setFieldContentInputValue(content.data);
  syncFieldContentUi();
  const toggle = dom.modalRoot.querySelector('#modelBrandAutoSwitch');
  if (toggle) {
    toggle.classList.toggle('is-on', next);
    toggle.setAttribute('aria-checked', String(next));
  }
}

function syncFieldContentUi() {
  if (state.modal?.type !== 'field-style') return;
  const key = state.modal.key;
  if (!key) return;
  const content = fieldContentSettings(key, getSelected()?.meta || null, state.config);
  const stateNode = dom.modalRoot.querySelector('[data-field-content-state]');
  if (stateNode) {
    stateNode.textContent = content.hasOverride ? '当前照片已改写' : '当前照片识别值';
  }
  const reset = dom.modalRoot.querySelector('[data-action="field-content-reset"]');
  if (reset) reset.disabled = !content.hasOverride;
}

function setFieldContentInputValue(value) {
  const input = dom.modalRoot.querySelector('#fieldContentInput');
  if (input && input.value !== value) input.value = value;
}

function syncShutterContentValidity(valid) {
  if (state.modal?.type !== 'field-style' || state.modal.key !== 'shutter') return;
  const input = dom.modalRoot.querySelector('#fieldContentInput');
  if (!input) return;
  const invalid = valid !== true;
  input.classList.toggle('is-invalid', invalid);
  input.setAttribute('aria-invalid', String(invalid));
  const error = dom.modalRoot.querySelector('[data-field-content-error]');
  if (error) error.hidden = !invalid;
  const confirm = dom.modalRoot.querySelector('[data-action="field-style-confirm"]');
  if (confirm) confirm.disabled = invalid;
}

function resetFieldContent() {
  if (state.modal?.type !== 'field-style') return;
  const key = state.modal.key;
  const meta = getSelected()?.meta;
  if (!key || !meta) return;
  clearFieldDataOverride(meta, key);
  const content = fieldContentSettings(key, meta, state.config);
  setFieldContentInputValue(content.data);
  syncFieldContentUi();
  if (key === 'shutter') syncShutterContentValidity(true);
  schedulePreviewIfReady();
}

function syncFieldWeightUi(weight) {
  const segment = dom.modalRoot.querySelector('.field-weight-seg');
  if (!segment) return;
  const target = weight === 'auto' ? 'auto' : String(weight);
  segment.querySelectorAll('.seg-btn').forEach((button) => {
    const active = button.dataset.value === target;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  syncSegmentedControls(segment);
  const label = dom.modalRoot.querySelector('[data-field-weight-value]');
  if (label) label.textContent = target === 'auto' ? '跟随默认' : target;
}

function syncFieldFollowUi() {
  const follow = dom.modalRoot.querySelector('#fieldColorFollow');
  const colorInput = dom.modalRoot.querySelector('#fieldColorInput');
  const row = dom.modalRoot.querySelector('.field-style-color-row');
  const label = dom.modalRoot.querySelector('[data-field-color-mode]');
  if (!follow || !colorInput) return;
  const checked = follow.checked;
  const colorValue = colorInput.dataset.colorCurrent || '#26231F';
  colorInput.disabled = checked;
  if (row) row.classList.toggle('is-disabled', checked);
  if (label) label.textContent = checked ? '跟随全局' : colorValue.toUpperCase();
}

function currentFieldFontValue(key) {
  const globalFont = state.config.typography?.fontId || 'mixed';
  const style = key ? state.config.fieldStyles?.[key] : null;
  return style && style.fontFollow === false && style.font ? style.font : globalFont;
}

function syncFieldFontUi() {
  const follow = dom.modalRoot.querySelector('#fieldFontFollow');
  const trigger = dom.modalRoot.querySelector('#fieldFontTrigger');
  const label = dom.modalRoot.querySelector('[data-field-font-mode]');
  if (!follow || !trigger) return;
  const checked = follow.checked;
  const globalFont = state.config.typography?.fontId || 'mixed';
  const value = currentFieldFontValue(state.modal?.key);
  trigger.disabled = checked;
  const nameNode = trigger.querySelector('[data-field-font-name]');
  if (nameNode) {
    nameNode.textContent = fieldFontName(value, state.userFonts);
    nameNode.style.fontFamily = fieldFontPreviewFamily(value, state.userFonts);
  }
  if (label) {
    label.textContent = checked
      ? `跟随全局（${fieldFontName(globalFont, state.userFonts)}）`
      : fieldFontName(value, state.userFonts);
  }
}

async function loadCurrentFieldFont() {
  await ensureFieldFontsLoaded(state.config);
  schedulePreviewIfReady();
}

function closeCustomMenu() {
  const active = state.customMenu;
  if (!active) return;
  active.abort.abort();
  active.trigger.classList.remove('is-open');
  active.trigger.setAttribute('aria-expanded', 'false');
  state.customMenu = null;
  const menu = active.element;
  if (!menu?.isConnected) return;
  const remove = () => menu.remove();
  if (prefersReducedMotion()) {
    remove();
    return;
  }
  menu.classList.add('is-closing');
  let removed = false;
  const finish = () => {
    if (removed) return;
    removed = true;
    menu.remove();
  };
  menu.addEventListener('animationend', finish, { once: true });
  window.setTimeout(finish, 160);
}

function applyBoardRatio(nextRatio) {
  if (!BOARD_RATIO_OPTIONS.some(([value]) => value === nextRatio)) return;
  const board = state.config.board;
  const previousZone = normalizeBoardZone(board.zone, board.ratio);
  board.ratio = nextRatio;
  if (board.sideMode === 'equal' && !boardEqualAllowed(nextRatio)) {
    board.sideMode = 'opposite';
    remapBoardGroupsForOppositeMode(state.config);
  }
  const nextZone = normalizeBoardZone(previousZone, nextRatio);
  if (nextZone !== previousZone) {
    board.zone = nextZone;
    remapBoardGroupsAfterZoneChange(state.config, previousZone, nextZone);
  }
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
}

function openBoardRatioMenu(trigger) {
  if (state.exporting) return;
  if (state.customMenu?.trigger === trigger) {
    closeCustomMenu();
    return;
  }
  closeCustomMenu();
  const board = state.config.board;
  const current = BOARD_RATIO_OPTIONS.some(([value]) => value === board.ratio)
    ? board.ratio
    : 'original';
  const menu = document.createElement('div');
  menu.className = 'custom-select-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', '画面比例');
  menu.innerHTML = BOARD_RATIO_OPTIONS.map(
    ([value, label]) => `
      <button type="button" class="custom-select-option${value === current ? ' is-selected' : ''}" role="option" aria-selected="${value === current}" data-ratio="${esc(value)}">
        <span>${esc(label)}</span>
        ${value === current ? icon('check', 12) : ''}
      </button>`,
  ).join('');
  document.body.appendChild(menu);
  const abort = new AbortController();
  const signal = abort.signal;
  const position = () => {
    const rect = trigger.getBoundingClientRect();
    const width = Math.max(rect.width, 210);
    menu.style.width = `${width}px`;
    const height = menu.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width));
    let top = rect.bottom + 6;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - 6);
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  };
  position();
  trigger.classList.add('is-open');
  trigger.setAttribute('aria-expanded', 'true');
  state.customMenu = { element: menu, trigger, abort };
  menu.addEventListener(
    'click',
    (event) => {
      const option = event.target.closest('[data-ratio]');
      if (!option) return;
      const value = option.dataset.ratio;
      closeCustomMenu();
      applyBoardRatio(value);
    },
    { signal },
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (menu.contains(event.target) || trigger.contains(event.target)) return;
      closeCustomMenu();
    },
    { capture: true, signal },
  );
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeCustomMenu();
      trigger.focus();
    }
  }, { signal });
  window.addEventListener('scroll', () => closeCustomMenu(), { capture: true, signal });
  window.addEventListener('resize', () => closeCustomMenu(), { signal });
}

function applyVideoResolution(nextResolution) {
  if (!VIDEO_RESOLUTION_OPTIONS.some((option) => option.id === nextResolution)) return;
  mutateConfig(
    (config) => {
      config.output = config.output || {};
      config.output.videoResolution = normalizeVideoResolution(nextResolution);
      if (
        config.output.videoResolution === 'custom' &&
        !(Number(config.output.videoLongEdge) > 0)
      ) {
        config.output.videoLongEdge = 1920;
      }
    },
    { rerender: true },
  );
}

function openVideoResolutionMenu(trigger) {
  if (state.exporting) return;
  if (state.customMenu?.trigger === trigger) {
    closeCustomMenu();
    return;
  }
  closeCustomMenu();
  const current = normalizeVideoResolution(state.config.output.videoResolution);
  const menu = document.createElement('div');
  menu.className = 'custom-select-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', '视频分辨率');
  menu.innerHTML = VIDEO_RESOLUTION_OPTIONS.map(
    (option) => `
      <button type="button" class="custom-select-option${option.id === current ? ' is-selected' : ''}" role="option" aria-selected="${option.id === current}" data-video-resolution-option="${esc(option.id)}">
        <span>${esc(option.label)}</span>
        ${option.id === current ? icon('check', 12) : ''}
      </button>`,
  ).join('');
  document.body.appendChild(menu);
  const abort = new AbortController();
  const signal = abort.signal;
  const position = () => {
    const rect = trigger.getBoundingClientRect();
    const width = Math.max(rect.width, 210);
    menu.style.width = `${width}px`;
    const height = menu.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width));
    let top = rect.bottom + 6;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - 6);
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  };
  position();
  trigger.classList.add('is-open');
  trigger.setAttribute('aria-expanded', 'true');
  state.customMenu = { element: menu, trigger, abort, kind: 'video-resolution' };
  menu.addEventListener(
    'click',
    (event) => {
      const option = event.target.closest('[data-video-resolution-option]');
      if (!option) return;
      const value = option.dataset.videoResolutionOption;
      closeCustomMenu();
      applyVideoResolution(value);
    },
    { signal },
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (menu.contains(event.target) || trigger.contains(event.target)) return;
      closeCustomMenu();
    },
    { capture: true, signal },
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeCustomMenu();
        trigger.focus();
      }
    },
    { signal },
  );
  window.addEventListener('scroll', () => closeCustomMenu(), { capture: true, signal });
  window.addEventListener('resize', () => closeCustomMenu(), { signal });
}

const COLOR_PICKER_LABELS = {
  paper: '纸张底色',
  font: '字体颜色',
  logo: '自定义标识颜色',
  'logo-text': '文字标识颜色',
  'frame-inner': '内衬线颜色',
  'frame-outer': '外衬线颜色',
  'frame-info': '信息侧边框颜色',
  'frame-side': '单边边框颜色',
  'blur-overlay': '虚化底色叠加颜色',
  'fixed-split-left': '左侧色块颜色',
  'fixed-split-right': '右侧色块颜色',
  field: '字段颜色',
  separator: '分隔符颜色',
  affix: '前后缀颜色',
};

function updateColorSwatchButton(button, color) {
  if (!button) return;
  const hex = normalizeHex(color, '#000000').toUpperCase();
  button.dataset.colorCurrent = hex;
  button.style.setProperty('--swatch-color', hex);
}

function syncAutoInkUi() {
  const swatch = dom.inspectorContent.querySelector('#fontColorInput');
  if (swatch) updateColorSwatchButton(swatch, state.config.inkColor);
  const code = dom.inspectorContent.querySelector('.font-color-row code');
  if (code) code.textContent = state.config.inkColor;
}

function applyFixedSplitColor(config, side, value) {
  const color = normalizeHex(value, side === 'left' ? '#B85C3B' : '#F4EFE4').toUpperCase();
  if (side === 'left') {
    config.frame.infoColor = color;
    config.inkColor = readableInk(color).toUpperCase();
    return;
  }
  if (side !== 'right') return;
  config.paperPreset = 'custom';
  config.paperColor = color;
  const ink = readableInk(color).toUpperCase();
  config.fieldStyles = config.fieldStyles || {};
  for (const key of ['focal', 'aperture', 'shutter', 'iso', 'date', 'custom:custom-1']) {
    config.fieldStyles[key] = {
      ...(config.fieldStyles[key] || {}),
      colorFollow: false,
      color: ink,
    };
  }
}

function applyColorTarget(target, key, color, opener, affixSide = null) {
  const hex = normalizeHex(color, '#000000').toUpperCase();
  if (target === 'affix') {
    if (!key || !affixSide) return;
    setAffixStyleValue(key, affixSide, { color: hex, colorFollow: false });
    updateColorSwatchButton(opener, hex);
    const swatch = dom.modalRoot.querySelector('#affixColorInput');
    updateColorSwatchButton(swatch, hex);
    const modal = state.modalStack.find((entry) => entry.type === 'affix-style') || state.modal;
    const code = modal?.element?.querySelector('[data-affix-color-code]');
    if (code) code.textContent = hex;
    return;
  }
  if (target === 'separator') {
    const groupId = opener?.dataset.colorGroupId || '';
    const tokenId = opener?.dataset.colorTokenId || '';
    const group = (state.config.elementGroups || []).find((entry) => entry.id === groupId);
    const token = group?.tokens?.find(
      (entry) => entry.type === 'separator' && entry.id === tokenId,
    );
    if (!token) return;
    token.style = { ...(token.style || {}), color: hex };
    updateColorSwatchButton(opener, hex);
    touchConfig({ rerender: false });
    syncSeparatorColorUi();
    return;
  }
  if (target === 'field') {
    if (!key) return;
    setFieldStyleValue(key, { color: hex, colorFollow: false });
    updateColorSwatchButton(opener, hex);
    const fieldButton = opener?.isConnected ? opener : dom.modalRoot.querySelector('#fieldColorInput');
    updateColorSwatchButton(fieldButton, hex);
    const code = dom.modalRoot.querySelector('[data-field-color-code]');
    if (code) code.textContent = hex;
    syncFieldFollowUi();
    return;
  }
  const config = state.config;
  if (target === 'paper') {
    const { paper, ink } = inkForPaper(hex);
    config.paperPreset = 'custom';
    config.paperColor = paper;
    if (config.inkFollowPaper !== false) config.inkColor = ink;
  } else if (target === 'font') {
    config.inkColor = hex;
    config.inkFollowPaper = false;
    if (config.style === 'overlay') config.overlay.tone = 'custom';
  } else if (target === 'logo') {
    config.logo.customColor = hex;
  } else if (target === 'logo-text') {
    config.logo.color = hex;
    config.logo.colorFollow = false;
  } else if (target === 'frame-inner') {
    config.frame.innerLinerColor = hex;
  } else if (target === 'frame-outer') {
    config.frame.outerLinerColor = hex;
  } else if (target === 'frame-info') {
    config.frame.infoColor = hex;
  } else if (target === 'frame-side') {
    const side = opener?.dataset.colorSide;
    if (!['top', 'right', 'bottom', 'left'].includes(side)) return;
    config.frame.sideColors = { ...(config.frame.sideColors || {}), [side]: hex };
  } else if (target === 'blur-overlay') {
    config.paperOverlayColor = hex;
    if (config.inkFollowPaper !== false) {
      config.inkColor = autoInkForConfig(config);
      syncAutoInkUi();
    }
  } else if (target === 'fixed-split-left') {
    applyFixedSplitColor(config, 'left', hex);
  } else if (target === 'fixed-split-right') {
    applyFixedSplitColor(config, 'right', hex);
  } else {
    return;
  }
  updateColorSwatchButton(opener, hex);
  state.configVersion += 1;
  saveConfigSoon();
  schedulePreviewIfReady();
}

function openColorPickerForButton(button) {
  if (!button || state.exporting) return;
  const target = button.dataset.colorTarget || 'paper';
  const affixTarget = target === 'affix' ? affixStyleTargetFromModal() : null;
  const key =
    target === 'field'
      ? state.modal?.key || button.dataset.colorKey || null
      : affixTarget?.fieldKey || null;
  if ((target === 'field' || target === 'affix') && !key) return;
  const initial = normalizeHex(button.dataset.colorCurrent, '#26231F');
  const label = COLOR_PICKER_LABELS[target] || '颜色';
  const model = state.colorPickerModel || 'hex';
  // Commit any pending edit before the color transaction starts, so undo has
  // a clean baseline and only the confirmed color is recorded afterwards.
  finishModalConfigEdit();
  saveConfigNow();
  state.colorPickerSession = {
    config: JSON.parse(JSON.stringify(state.config)),
    history: Array.isArray(state.history) ? state.history.slice() : null,
    historyIndex: state.historyIndex,
    historyPending: state.historyPending,
    target,
    affixSide: affixTarget?.side || null,
  };
  let controller = null;
  openModal(
    buildColorPickerModalHtml({ color: initial, model, label }),
    {
      type: 'color-picker',
      key: target,
      onClose: () => {
        if (state.canvasColorPick) cancelCanvasColorPick();
        controller?.destroy();
        if (state.colorPicker === controller) state.colorPicker = null;
        if (target === 'field') {
          syncFieldFollowUi();
        } else if (target === 'separator') {
          syncSeparatorColorUi();
        } else if (target === 'affix') {
          const current = affixStyleTargetFromModal();
          if (current) {
            openAffixStyleModal(current.fieldKey, current.side, { replace: true });
          }
        } else {
          renderInspector();
        }
      },
    },
  );
  const root = state.modal?.element;
  controller = mountColorPicker({
    root,
    initialColor: initial,
    model,
    label,
    onChange: (hex) => applyColorTarget(target, key, hex, button, affixTarget?.side || null),
    onModelChange: (nextModel) => {
      state.colorPickerModel = nextModel;
    },
    onRequestPick: (picker) => startCanvasColorPick(picker),
  });
  if (controller) {
    state.colorPicker = controller;
  } else {
    closeModal();
  }
}

function separatorStyleTargetFromModal() {
  if (state.modal?.type !== 'separator-style') return null;
  const key = String(state.modal.key || '');
  const split = key.indexOf('::');
  if (split < 0) return null;
  const groupId = key.slice(0, split);
  const tokenId = key.slice(split + 2);
  const group = (state.config.elementGroups || []).find((entry) => entry.id === groupId);
  const token = group?.tokens?.find(
    (entry) => entry.type === 'separator' && entry.id === tokenId,
  );
  if (!group || !token) return null;
  return { group, token, groupId, tokenId };
}

function separatorStyleNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function placeholderSeparatorPercent(value) {
  return String(Math.round(Number(value) * 1000) / 10);
}

function separatorStyleRow(label, prop, value, suffix, min, max, step) {
  return `<label class="token-style-row">
    <span>${esc(label)}</span>
    <input type="number" data-separator-prop="${prop}" value="${value}" min="${min}" max="${max}" step="${step}" inputmode="decimal">
    <em>${esc(suffix || '')}</em>
  </label>`;
}

function buildSeparatorStyleModalHtml(group, token) {
  const glyph = token.glyph || '·';
  const implicit = token.implicit === true;
  const kind = separatorStyleKind(glyph, implicit);
  const style = token.style || {};
  const displayGlyph = implicit ? '▯' : glyph === ' ' ? '␣' : glyph;
  const autoColor = normalizeHex(state.inspectorInk || state.config.inkColor, '#26231F');
  const customColor = typeof style.color === 'string' ? style.color : '';
  const currentColor = customColor || autoColor;
  const kindLabel = {
    'part-line': '拆分布局 · 竖线',
    implicit: '拆分布局 · 隐式',
    'field-line': '字段分隔 · 竖线',
    glyph: '字段分隔 · 符号',
    space: '字段分隔 · 空格',
  }[kind];
  const help = {
    'part-line': '长度按所在组的内容高度计算；粗细与留白会改变拆分布局之间的占比。',
    implicit: '隐式拆分不显示线条，只能调整两侧留白。',
    'field-line': '竖线只分隔字段，不拆分内容；长度按所在行的高度计算。',
    glyph: '大小与字重只作用于这个符号，不会改变其他字段。',
    space: '空格只提供间距，不会显示出来。',
  }[kind];
  const rows = [];
  if (kind === 'part-line' || kind === 'field-line') {
    const defaultLength = kind === 'field-line' ? 0.34 : 0.9;
    rows.push(
      separatorStyleRow(
        '长度',
        'length',
        placeholderSeparatorPercent(separatorStyleNumber(style.length, defaultLength)),
        '%',
        5,
        150,
        1,
      ),
    );
    rows.push(
      separatorStyleRow(
        '粗细',
        'thickness',
        placeholderSeparatorPercent(separatorStyleNumber(style.thickness, 1)),
        '%',
        20,
        500,
        5,
      ),
    );
  }
  if (kind === 'glyph') {
    rows.push(
      separatorStyleRow(
        '大小',
        'size',
        placeholderSeparatorPercent(separatorStyleNumber(style.size, 1)),
        '%',
        20,
        300,
        5,
      ),
    );
    rows.push(
      separatorStyleRow(
        '粗细',
        'weight',
        String(Math.round(separatorStyleNumber(style.weight, 400))),
        '',
        100,
        900,
        100,
      ),
    );
  }
  if (kind === 'space') {
    rows.push(
      separatorStyleRow(
        '宽度',
        'size',
        placeholderSeparatorPercent(separatorStyleNumber(style.size, 1)),
        '%',
        20,
        300,
        5,
      ),
    );
  }
  rows.push(
    separatorStyleRow(
      '留白',
      'gap',
      placeholderSeparatorPercent(separatorStyleNumber(style.gap, 1)),
      '%',
      0,
      400,
      5,
    ),
  );
  const colorRow =
    kind === 'part-line' || kind === 'field-line' || kind === 'glyph'
      ? `<div class="token-style-color-row">
          <span>颜色</span>
          <button type="button" class="color-input color-swatch" data-action="open-color-picker" data-color-target="separator" data-separator-color data-color-current="${currentColor}" data-color-group-id="${esc(group.id)}" data-color-token-id="${esc(token.id)}" style="--swatch-color:${currentColor}" aria-label="分隔符颜色" title="分隔符颜色"></button>
          <code data-separator-color-code>${customColor || '跟随文字'}</code>
          <button type="button" class="link-btn" data-action="separator-color-auto">跟随文字</button>
        </div>`
      : '';
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow separator-style-modal" role="dialog" aria-modal="true" aria-labelledby="separatorStyleTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">SEPARATOR STYLE</div>
            <h2 id="separatorStyleTitle">分隔符样式 <span class="separator-style-glyph">${esc(displayGlyph)}</span></h2>
            <p>${esc(kindLabel)}。${esc(help)}</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body token-style-body">
          <div class="token-style-rows">${rows.join('')}</div>
          ${colorRow}
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-quiet" data-action="separator-style-reset">恢复默认</button>
          <button type="button" class="btn btn-primary" data-action="separator-style-confirm">完成</button>
        </div>
      </div>
    </div>`;
}

function openSeparatorStyleModal(groupId, tokenId, { replace = false } = {}) {
  if (state.exporting) return;
  finishModalConfigEdit();
  if (!replace) {
    saveConfigNow();
    beginTokenStyleSession();
  }
  const group = (state.config.elementGroups || []).find((entry) => entry.id === groupId);
  const token = group?.tokens?.find(
    (entry) => entry.type === 'separator' && entry.id === tokenId,
  );
  if (!group || !token) return;
  const html = buildSeparatorStyleModalHtml(group, token);
  const key = `${groupId}::${tokenId}`;
  if (replace && state.modal?.type === 'separator-style') {
    replaceTopModal(html, { type: 'separator-style', key });
  } else {
    openModal(html, { type: 'separator-style', key });
  }
}

function syncSeparatorColorUi() {
  const target = separatorStyleTargetFromModal();
  if (!target) return;
  const style = target.token.style || {};
  const color = typeof style.color === 'string' ? style.color : '';
  const autoColor = normalizeHex(state.inspectorInk || state.config.inkColor, '#26231F');
  const swatch = state.modal?.element?.querySelector('[data-separator-color]');
  if (swatch) updateColorSwatchButton(swatch, color || autoColor);
  const code = state.modal?.element?.querySelector('[data-separator-color-code]');
  if (code) code.textContent = color || '跟随文字';
}

function handleSeparatorStyleInput(input) {
  if (state.modal?.type !== 'separator-style') return;
  const target = separatorStyleTargetFromModal();
  if (!target) return;
  const prop = input.dataset.separatorProp;
  if (!prop) return;
  const kind = separatorStyleKind(target.token.glyph || '·', target.token.implicit === true);
  const allowed = {
    'part-line': ['length', 'thickness', 'gap'],
    'field-line': ['length', 'thickness', 'gap'],
    glyph: ['size', 'weight', 'gap'],
    space: ['size', 'gap'],
    implicit: ['gap'],
  }[kind] || [];
  if (!allowed.includes(prop)) return;
  const raw = Number(input.value);
  if (!Number.isFinite(raw)) return;
  const value = prop === 'weight' ? raw : raw / 100;
  target.token.style = { ...(target.token.style || {}), [prop]: value };
  touchConfig({ rerender: false });
}

function resetSeparatorStyle() {
  const target = separatorStyleTargetFromModal();
  if (!target) return;
  delete target.token.style;
  touchConfig({ rerender: false });
  openSeparatorStyleModal(target.groupId, target.tokenId, { replace: true });
}

function breakStyleTargetFromModal() {
  if (state.modal?.type !== 'break-style') return null;
  const key = String(state.modal.key || '');
  const split = key.indexOf('::');
  if (split < 0) return null;
  const groupId = key.slice(0, split);
  const tokenId = key.slice(split + 2);
  const group = (state.config.elementGroups || []).find((entry) => entry.id === groupId);
  const token = group?.tokens?.find(
    (entry) => entry.type === 'break' && entry.id === tokenId,
  );
  if (!group || !token) return null;
  return { group, token, groupId, tokenId };
}

function buildBreakStyleModalHtml(group, token) {
  const lineGap = separatorStyleNumber(token.style?.lineGap, 1);
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow separator-style-modal" role="dialog" aria-modal="true" aria-labelledby="breakStyleTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">LINE BREAK</div>
            <h2 id="breakStyleTitle">换行样式 <span class="separator-style-glyph">↵</span></h2>
            <p>只调整这个换行之后的真实行距。默认 100% 为原有间距，不会影响其他换行。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body token-style-body">
          <div class="token-style-rows">
            <label class="token-style-row">
              <span>行距</span>
              <input type="number" data-break-prop="lineGap" value="${placeholderSeparatorPercent(lineGap)}" min="0" max="400" step="5" inputmode="decimal">
              <em>%</em>
            </label>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-quiet" data-action="break-style-reset">恢复默认</button>
          <button type="button" class="btn btn-primary" data-action="break-style-confirm">完成</button>
        </div>
      </div>
    </div>`;
}

function openBreakStyleModal(groupId, tokenId, { replace = false } = {}) {
  if (state.exporting) return;
  finishModalConfigEdit();
  if (!replace) {
    saveConfigNow();
    beginTokenStyleSession();
  }
  const group = (state.config.elementGroups || []).find((entry) => entry.id === groupId);
  const token = group?.tokens?.find(
    (entry) => entry.type === 'break' && entry.id === tokenId,
  );
  if (!group || !token) return;
  const html = buildBreakStyleModalHtml(group, token);
  const key = `${groupId}::${tokenId}`;
  if (replace && state.modal?.type === 'break-style') {
    replaceTopModal(html, { type: 'break-style', key });
  } else {
    openModal(html, { type: 'break-style', key });
  }
}

function handleBreakStyleInput(input) {
  const target = breakStyleTargetFromModal();
  if (!target) return;
  const raw = Number(input.value);
  if (!Number.isFinite(raw)) return;
  target.token.style = {
    ...(target.token.style || {}),
    lineGap: raw / 100,
  };
  touchConfig({ rerender: false });
}

function resetBreakStyle() {
  const target = breakStyleTargetFromModal();
  if (!target) return;
  delete target.token.style;
  touchConfig({ rerender: false });
  openBreakStyleModal(target.groupId, target.tokenId, { replace: true });
}

function resetSeparatorColor() {
  const target = separatorStyleTargetFromModal();
  if (!target) return;
  if (target.token.style) {
    delete target.token.style.color;
    if (!Object.keys(target.token.style).length) delete target.token.style;
  }
  touchConfig({ rerender: false });
  syncSeparatorColorUi();
}

function confirmColorPicker() {
  if (state.modal?.type !== 'color-picker') return;
  state.colorPickerSession = null;
  saveConfigNow();
  closeModal();
}

function cancelColorPicker() {
  const session = state.colorPickerSession;
  if (!session) {
    closeModal();
    return;
  }
  if (state.canvasColorPick) cancelCanvasColorPick();
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  state.config = mergeConfig(JSON.parse(JSON.stringify(session.config)));
  if (Array.isArray(session.history)) {
    state.history = session.history.slice();
    state.historyIndex = session.historyIndex;
    state.historyPending = session.historyPending;
  }
  state.configVersion += 1;
  state.drag = null;
  state.boardSwitchBackup = null;
  state.historyRestoring = true;
  try {
    saveConfigNow();
  } finally {
    state.historyRestoring = false;
  }
  if (!modalEditSessionActive()) syncCurrentHistorySnapshot();
  updateHistoryUi();
  state.colorPickerSession = null;
  closeModal();
  schedulePreviewIfReady();
}

function samplePreviewColorAt(clientX, clientY) {
  const canvas = dom.previewCanvas;
  if (!canvas || !canvas.width || !canvas.height) return null;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  if (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  ) {
    return null;
  }
  const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * canvas.width)));
  const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * canvas.height)));
  try {
    const context = canvas.getContext('2d');
    const data = context.getImageData(x, y, 1, 1).data;
    return { hex: rgbToHex({ r: data[0], g: data[1], b: data[2] }) };
  } catch (error) {
    console.warn('无法读取预览画布颜色', error);
    return { error: true };
  }
}

function stopCanvasColorPick() {
  const active = state.canvasColorPick;
  if (!active) return;
  active.abort.abort();
  active.shade.remove();
  document.body.classList.remove('is-canvas-color-picking');
  state.canvasColorPick = null;
}

function cancelCanvasColorPick() {
  stopCanvasColorPick();
}

function startCanvasColorPick(controller) {
  if (!controller || state.canvasColorPick) return;
  const item = getSelected();
  const preview = state.preview;
  if (!item || !preview || preview.itemId !== item.id || !dom.previewCanvas.width) {
    showToast('预览完成后才能在画布上取色', 'info', 2600);
    return;
  }
  const shade = document.createElement('div');
  shade.className = 'canvas-pick-shade';
  shade.innerHTML = `
    <div class="canvas-pick-banner" role="note">
      <span class="canvas-pick-icon">${icon('eyedropper', 16)}</span>
      <span class="canvas-pick-copy"><b>在预览画布上取色</b><em>点击任意位置，可选取照片、边框、衬线、背景板和附加元素</em></span>
      <button type="button" class="canvas-pick-cancel" data-canvas-pick-cancel>取消</button>
    </div>`;
  document.body.appendChild(shade);
  document.body.classList.add('is-canvas-color-picking');
  const abort = new AbortController();
  const signal = abort.signal;
  state.canvasColorPick = { shade, abort, controller };
  const finish = (apply, hex) => {
    stopCanvasColorPick();
    if (apply && hex && state.colorPicker === controller) controller.setColor(hex);
  };
  shade.addEventListener(
    'pointerdown',
    (event) => {
      if (event.target.closest('[data-canvas-pick-cancel]')) {
        event.preventDefault();
        finish(false);
        return;
      }
      if (event.target.closest('.canvas-pick-banner')) return;
      event.preventDefault();
      const sample = samplePreviewColorAt(event.clientX, event.clientY);
      if (!sample) return;
      if (sample.error) {
        showToast('当前预览画布无法取色，请检查素材或标识图片', 'error', 4200);
        finish(false);
        return;
      }
      finish(true, sample.hex);
    },
    { signal },
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(false);
      }
    },
    { signal },
  );
}

function resetFieldStyle() {
  const key = state.modal?.key;
  if (!key) return;
  let changed = false;
  if (state.config.fieldStyles && state.config.fieldStyles[key]) {
    delete state.config.fieldStyles[key];
    changed = true;
  }
  if (state.config.fieldAffixes && state.config.fieldAffixes[key]) {
    delete state.config.fieldAffixes[key];
    changed = true;
  }
  if (key === 'date' && normalizeDateSeparator(state.config.dateSeparator) !== '.') {
    state.config.dateSeparator = '.';
    changed = true;
  }
  if (key === 'date' && state.config.dateShowDate !== true) {
    state.config.dateShowDate = true;
    changed = true;
  }
  if (key === 'date' && state.config.dateShowTime !== false) {
    state.config.dateShowTime = false;
    changed = true;
  }
  if (key === 'model' && state.config.modelBrandAuto === true) {
    state.config.modelBrandAuto = false;
    changed = true;
  }
  if (key === 'gps') {
    const nextGps = normalizeGpsSettings(null);
    if (JSON.stringify(nextGps) !== JSON.stringify(state.config.gps)) {
      state.config.gps = nextGps;
      changed = true;
    }
  }
  const meta = getSelected()?.meta;
  const hadDataOverride = Boolean(
    meta?.fieldDataOverrides &&
      Object.prototype.hasOwnProperty.call(meta.fieldDataOverrides, key),
  );
  if (hadDataOverride) clearFieldDataOverride(meta, key);
  if (changed) {
    state.configVersion += 1;
    saveConfigSoon();
  }
  if (changed || hadDataOverride) schedulePreviewIfReady();
  renderInspector();
  openFieldStyleModal(key, { replace: true });
}

function affixStyleTargetFromModal() {
  if (state.modal?.type !== 'affix-style') return null;
  const key = String(state.modal.key || '');
  const split = key.lastIndexOf('::');
  if (split < 0) return null;
  const fieldKey = key.slice(0, split);
  const side = key.slice(split + 2);
  if (!fieldStyleKeyIsValid(fieldKey) || !['prefix', 'suffix'].includes(side)) return null;
  return { fieldKey, side };
}

function fieldRunInfo(fieldKey) {
  const dataStyle = state.config.fieldStyles?.[fieldKey] || {};
  const dataSize = Number.isFinite(Number(dataStyle.size)) && Number(dataStyle.size) > 0
    ? clampNumber(Number(dataStyle.size), 0.2, 5)
    : 1;
  const content = fieldContentSettings(fieldKey, getSelected()?.meta || null, state.config);
  const prefixStyle = fieldAffixStyleConfig(fieldKey, 'prefix', state.config);
  const suffixStyle = fieldAffixStyleConfig(fieldKey, 'suffix', state.config);
  const prefixSize =
    Number.isFinite(Number(prefixStyle.size)) && Number(prefixStyle.size) > 0
      ? clampNumber(Number(prefixStyle.size), 0.2, 5)
      : dataSize;
  const suffixSize =
    Number.isFinite(Number(suffixStyle.size)) && Number(suffixStyle.size) > 0
      ? clampNumber(Number(suffixStyle.size), 0.2, 5)
      : dataSize;
  const dataPresent = Boolean(content.data);
  const prefixPresent = dataPresent && Boolean(content.prefix);
  const suffixPresent = dataPresent && Boolean(content.suffix);
  const candidates = [];
  if (dataPresent) candidates.push(dataSize);
  if (prefixPresent) candidates.push(prefixSize);
  if (suffixPresent) candidates.push(suffixSize);
  const maxSize = candidates.length ? Math.max(...candidates) : dataSize;
  const epsilon = 0.001;
  return {
    dataSize,
    prefixSize,
    suffixSize,
    dataCanVertical: dataPresent && dataSize < maxSize - epsilon,
    prefixCanVertical: prefixPresent && prefixSize < maxSize - epsilon,
    suffixCanVertical: suffixPresent && suffixSize < maxSize - epsilon,
  };
}

function syncVerticalUi(blockId, value) {
  const block = state.modal?.element?.querySelector(`#${blockId}`);
  if (!block) return;
  const numeric = clampNumber(Number(value), 0, 100);
  const percent = Math.round(numeric);
  const label = block.querySelector(`[data-vertical-value="${blockId}"]`);
  if (label) label.textContent = `${percent}%`;
  const input = block.querySelector(`#${blockId}Input`);
  if (input && String(input.value) !== String(percent)) input.value = String(percent);
  block.querySelectorAll('.seg-btn').forEach((button) => {
    const active = Number(button.dataset.value) === percent;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  syncSegmentedControls(block);
}

function syncVerticalControls() {
  if (state.modal?.type === 'field-style') {
    const runs = fieldRunInfo(state.modal.key);
    const block = state.modal.element?.querySelector('#fieldVertical');
    if (block) block.hidden = !runs.dataCanVertical;
    return;
  }
  if (state.modal?.type === 'affix-style') {
    const target = affixStyleTargetFromModal();
    if (!target) return;
    const runs = fieldRunInfo(target.fieldKey);
    const block = state.modal.element?.querySelector('#affixVertical');
    if (block) {
      block.hidden =
        target.side === 'prefix' ? !runs.prefixCanVertical : !runs.suffixCanVertical;
    }
  }
}

function styleValueForAffixModal(fieldKey, side) {
  const data = styleValueForModal(fieldKey);
  const runs = fieldRunInfo(fieldKey);
  return {
    title: fieldStyleTitle(fieldKey),
    side,
    style: fieldAffixStyleConfig(fieldKey, side, state.config),
    fallback: data.style,
    verticalEnabled: side === 'prefix' ? runs.prefixCanVertical : runs.suffixCanVertical,
    globalInk: data.globalInk,
    globalFontId: data.globalFontId,
    userFonts: state.userFonts,
  };
}

function openAffixStyleModal(fieldKey, side, { replace = false } = {}) {
  if (state.exporting) return;
  if (!fieldStyleKeyIsValid(fieldKey) || !['prefix', 'suffix'].includes(side)) return;
  if (!replace) {
    finishModalConfigEdit();
    saveConfigNow();
    beginAffixStyleSession(fieldKey, side);
  }
  const html = buildAffixStyleModalHtml(styleValueForAffixModal(fieldKey, side));
  const key = `${fieldKey}::${side}`;
  if (replace && state.modal?.type === 'affix-style') {
    replaceTopModal(html, { type: 'affix-style', key });
  } else {
    openModal(html, { type: 'affix-style', key });
  }
}

function syncFieldAffixStyleButtons() {
  if (state.modal?.type !== 'field-style') return;
  const key = state.modal.key;
  const entry = state.config.fieldAffixes?.[key] || {};
  for (const side of ['prefix', 'suffix']) {
    const button = state.modal.element?.querySelector(
      `[data-action="field-affix-style"][data-affix="${side}"]`,
    );
    if (!button) continue;
    const style = entry[`${side}Style`];
    button.classList.toggle(
      'is-custom',
      Boolean(style && typeof style === 'object' && Object.keys(style).length),
    );
  }
}

function setAffixStyleValue(fieldKey, side, patch) {
  if (!fieldKey || !['prefix', 'suffix'].includes(side)) return;
  state.config.fieldAffixes = state.config.fieldAffixes || {};
  const entry = { ...(state.config.fieldAffixes[fieldKey] || {}) };
  const prop = side === 'prefix' ? 'prefixStyle' : 'suffixStyle';
  const next = { ...(entry[prop] || {}) };
  for (const [key, value] of Object.entries(patch || {})) {
    if (value === undefined) delete next[key];
    else next[key] = value;
  }
  if (Object.keys(next).length) entry[prop] = next;
  else delete entry[prop];
  if (Object.keys(entry).length) state.config.fieldAffixes[fieldKey] = entry;
  else delete state.config.fieldAffixes[fieldKey];
  state.configVersion += 1;
  saveConfigSoon();
  schedulePreviewIfReady();
}

function clearAffixStyle(fieldKey, side) {
  if (!fieldKey || !['prefix', 'suffix'].includes(side)) return;
  const entry = state.config.fieldAffixes?.[fieldKey];
  if (!entry) return;
  const prop = side === 'prefix' ? 'prefixStyle' : 'suffixStyle';
  if (!entry[prop]) return;
  delete entry[prop];
  if (!entry.prefix && !entry.suffix && !entry.prefixStyle && !entry.suffixStyle) {
    delete state.config.fieldAffixes[fieldKey];
  }
  state.configVersion += 1;
  saveConfigSoon();
  schedulePreviewIfReady();
}

function openAddFieldsModal() {
  if (state.exporting) return;
  const item = getSelected();
  if (!item || item.status !== 'ready') {
    showToast('文件读取完成后才能查看更多 EXIF 字段', 'info');
    return;
  }
  const candidates = listExtraFieldCandidates(item.meta);
  const addedIds = new Set();
  if (isEditingMultiLayout()) {
    for (const layer of effectiveLayoutStack(state.config)) {
      for (const field of Array.isArray(layer.extraFields) ? layer.extraFields : []) {
        if (field?.id) addedIds.add(field.id);
      }
    }
  } else {
    for (const field of state.config.extraFields || []) addedIds.add(field.id);
  }
  saveConfigNow();
  beginAddFieldSession();
  openModal(buildAddFieldModalHtml({ candidates, addedIds }), { type: 'add-field' });
}

function addExtraFieldFromButton(button) {
  if (state.exporting) return;
  const source = ['makerNotes', 'system'].includes(button.dataset.source)
    ? button.dataset.source
    : 'exif';
  const key = button.dataset.key || '';
  if (!key) return;
  const id = extraFieldId(source, key);
  const list = state.config.extraFields || [];
  if (list.some((field) => field.id === id)) return;
  if (isEditingMultiLayout()) {
    const targets = effectiveLayoutStack(state.config);
    if (targets.some((layer) => (layer.extraFields || []).some((field) => field.id === id))) {
      return;
    }
  }
  if (list.length >= 24) {
    showToast('最多可添加 24 个附加字段，请先删除不用的字段', 'info', 4200);
    return;
  }
  const label = labelForExtraField(source, key, button.dataset.label || '');
  const newField = { id, source, key, label, enabled: true };
  if (isEditingMultiLayout()) {
    syncLayoutWorkspace(state.config);
    const activeId = state.config.activeLayoutId;
    for (const layer of state.config.multiLayouts) {
      layer.extraFields = [
        ...(Array.isArray(layer.extraFields) ? layer.extraFields : []),
        { ...newField, enabled: layer.id === activeId },
      ];
    }
    state.config.extraFields = [
      ...(Array.isArray(state.config.extraFields) ? state.config.extraFields : []),
      { ...newField, enabled: true },
    ];
  } else {
    list.push(newField);
    state.config.extraFields = list;
  }
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
  button.disabled = true;
  button.classList.add('is-added');
  const iconSlot = button.querySelector('.add-field-check');
  if (iconSlot) iconSlot.innerHTML = icon('check', 11);
}

function toggleExtraField(id) {
  const field = (state.config.extraFields || []).find((entry) => entry.id === id);
  if (!field) return;
  if (isExtraFieldUsedElsewhere(id)) {
    showToast('这个字段已在其他版式中显示', 'info', 2600);
    return;
  }
  mutateConfig(
    (config) => {
      field.enabled = field.enabled === false;
      config.extraFields = config.extraFields || [];
    },
    { rerender: true },
  );
}

function removeExtraField(id) {
  if (isEditingMultiLayout()) {
    syncLayoutWorkspace(state.config);
    const removeFrom = (target) => {
      if (!target) return false;
      const had = Array.isArray(target.extraFields)
        ? target.extraFields.some((field) => field.id === id)
        : false;
      if (Array.isArray(target.extraFields)) {
        target.extraFields = target.extraFields.filter((field) => field.id !== id);
      }
      if (target.fieldStyles) delete target.fieldStyles[`exif:${id}`];
      removeElementTokenFromGroups(target, `exif:${id}`);
      return had;
    };
    let removed = false;
    for (const layer of state.config.multiLayouts) removed = removeFrom(layer) || removed;
    removed = removeFrom(state.config) || removed;
    if (!removed) return;
  } else {
    if (!state.config.extraFields?.some((field) => field.id === id)) return;
    state.config.extraFields = state.config.extraFields.filter((field) => field.id !== id);
    if (state.config.fieldStyles) delete state.config.fieldStyles[`exif:${id}`];
    removeElementTokenFromGroups(state.config, `exif:${id}`);
  }
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
}

function addCustomText() {
  if (state.exporting) return;
  const list = state.config.customTexts || (state.config.customTexts = []);
  if (list.length >= 8) {
    showToast('最多可以添加 8 条自定义文本', 'info');
    return;
  }
  const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const newText = { id, text: '', enabled: true };
  if (isEditingMultiLayout()) {
    addDefinitionToOtherLayouts('customTexts', newText);
  }
  list.push(newText);
  state.config.customTexts = list;
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
  window.requestAnimationFrame(() => {
    const input = Array.from(dom.inspectorContent.querySelectorAll('input[data-custom-id]')).find(
      (node) => node.dataset.customId === id,
    );
    if (input) {
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: 'nearest' });
    }
  });
}

function removeCustomText(id) {
  const removeFrom = (target) => {
    if (!target) return false;
    const had = (Array.isArray(target.customTexts) ? target.customTexts : []).some(
      (entry) => entry.id === id,
    );
    if (Array.isArray(target.customTexts)) {
      target.customTexts = target.customTexts.filter((entry) => entry.id !== id);
    }
    if (target.fieldStyles) delete target.fieldStyles[`custom:${id}`];
    removeElementTokenFromGroups(target, `custom:${id}`);
    return had;
  };
  if (isEditingMultiLayout()) {
    let removed = false;
    for (const layer of state.config.multiLayouts) removed = removeFrom(layer) || removed;
    if (removeFrom(state.config)) removed = true;
    if (!removed) return;
  } else {
    if (!removeFrom(state.config)) return;
  }
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
}

function filterAddFieldRows(query) {
  const needle = String(query || '').trim().toLowerCase();
  let visibleCount = 0;
  dom.modalRoot.querySelectorAll('.add-field-row').forEach((row) => {
    const match = !needle || String(row.dataset.search || '').includes(needle);
    row.hidden = !match;
    if (match) visibleCount += 1;
  });
  dom.modalRoot.querySelectorAll('[data-add-group]').forEach((group) => {
    const hasVisible = Array.from(group.querySelectorAll('.add-field-row')).some(
      (row) => !row.hidden,
    );
    group.hidden = !hasVisible;
  });
  const empty = dom.modalRoot.querySelector('[data-add-empty]');
  if (empty) empty.hidden = visibleCount > 0;
}

function currentPreviewGroupLayouts() {
  const item = getSelected();
  if (!item || !state.preview || state.preview.itemId !== item.id) return null;
  return Array.isArray(state.preview.layout?.groups) ? state.preview.layout.groups : null;
}

function frameGroupLockSignature(layoutGroups) {
  if (!Array.isArray(layoutGroups)) return '';
  const groups = Array.isArray(state.config.elementGroups)
    ? state.config.elementGroups
    : [];
  const hasSparse = groups.some((group) => group?.positionMode === 'sparse');
  if (
    !hasSparse &&
    (state.config.style !== 'frame' || state.config.frame?.kind !== 'full')
  ) {
    return '';
  }
  return layoutGroups
    .filter((entry) => entry && entry.id)
    .map((entry) => {
      const group = groups.find((candidate) => candidate?.id === entry.id);
      if (group?.positionMode === 'sparse') {
        return `${entry.id}:s${entry.upright ? 'u' : 'r'}${
          Number(entry.slackU) > 1 ? 'x' : 'X'
        }${Number(entry.slackV) > 1 ? 'y' : 'Y'}`;
      }
      return `${entry.id}:${
        Number.isFinite(Number(entry.slackV)) && Number(entry.slackV) > 1 ? '1' : '0'
      }`;
    })
    .join('|');
}

const INSPECTOR_TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'email',
  'url',
  'tel',
  'number',
  'password',
]);

function isInspectorTextField(node = document.activeElement) {
  if (!node || !dom.inspectorContent?.contains(node)) return false;
  if (node instanceof HTMLTextAreaElement) return true;
  if (node instanceof HTMLInputElement) {
    return INSPECTOR_TEXT_INPUT_TYPES.has(String(node.type || 'text').toLowerCase());
  }
  return node instanceof HTMLElement && node.isContentEditable === true;
}

function flushInspectorTextRefresh() {
  if (!state.inspectorTextRefreshDeferred) return;
  if (state.groupScaleDrag || isInspectorTextField()) return;
  state.inspectorTextRefreshDeferred = false;
  renderInspector();
}

function refreshInspectorUnlessEditing() {
  if (isInspectorTextField()) {
    state.inspectorTextRefreshDeferred = true;
    return;
  }
  state.inspectorTextRefreshDeferred = false;
  renderInspector();
}

function isFrameGroupYLocked(group, box) {
  if (!group || state.config.style !== 'frame' || group.detached === true) return false;
  const scale = Number.isFinite(Number(group.scale)) ? Math.max(0, Number(group.scale)) : 100;
  if (state.config.frame?.kind !== 'full') return scale >= 100;
  if (box && Number.isFinite(Number(box.slackV))) return Number(box.slackV) <= 1;
  return scale >= 100;
}

function findPreviewGroupBox(groupId) {
  const groups = currentPreviewGroupLayouts();
  if (!groups) return null;
  return groups.find((entry) => entry && entry.id === groupId) || null;
}

function findElementGroup(id) {
  return (state.config.elementGroups || []).find((group) => group.id === id) || null;
}

const BOARD_OPPOSITE_SIDE = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

function boardSideAxis(side) {
  return side === 'top' || side === 'bottom' ? 'vertical' : 'horizontal';
}

function mapBoardGroupToOppositePair(side, zone) {
  if (side === 'follow' || side === zone || side === BOARD_OPPOSITE_SIDE[zone]) return side;
  if (zone === 'left' || zone === 'right') {
    if (side === 'top') return BOARD_OPPOSITE_SIDE[zone];
    if (side === 'bottom') return zone;
  } else {
    if (side === 'left') return BOARD_OPPOSITE_SIDE[zone];
    if (side === 'right') return zone;
  }
  return 'follow';
}

function remapBoardGroupsAfterZoneChange(config, previousZone, nextZone) {
  if (config.board?.sideMode !== 'opposite') return;
  if (boardSideAxis(previousZone) === boardSideAxis(nextZone)) return;
  const previousOpposite = BOARD_OPPOSITE_SIDE[previousZone];
  const nextOpposite = BOARD_OPPOSITE_SIDE[nextZone];
  for (const group of config.elementGroups || []) {
    if (!group || group.id === 'main') continue;
    const side = group.boardSide;
    if (side === previousZone) group.boardSide = nextZone;
    else if (side === previousOpposite) group.boardSide = nextOpposite;
    else if (![nextZone, nextOpposite, 'follow'].includes(side)) {
      group.boardSide = mapBoardGroupToOppositePair(side, nextZone);
    }
  }
}

function remapBoardGroupsForOppositeMode(config) {
  if (config.board?.sideMode !== 'opposite') return;
  const zone = config.board.zone;
  for (const group of config.elementGroups || []) {
    if (!group || group.id === 'main') continue;
    group.boardSide = mapBoardGroupToOppositePair(group.boardSide, zone);
  }
}

function groupWouldBeUpright(comp, config, group) {
  if (!comp || (comp.type !== 'frame-full' && comp.type !== 'board')) return false;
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

function groupRotationForBand(side, rotation) {
  if (rotation === 'left') return 270;
  if (rotation === 'right') return 90;
  if (side === 'left') return 270;
  if (side === 'right') return 90;
  return 0;
}

function frameOppositeSide(zone) {
  return zone === 'top'
    ? 'bottom'
    : zone === 'bottom'
      ? 'top'
      : zone === 'left'
        ? 'right'
        : 'left';
}

function groupSideCandidates(comp, style) {
  if (style === 'frame' && comp?.type === 'frame-full' && comp.bands) {
    if (comp.fullMode === 'equal') return ['top', 'right', 'bottom', 'left'];
    if (comp.fullMode === 'opposite') return [comp.zone, frameOppositeSide(comp.zone)];
    return [];
  }
  if (style === 'board' && comp?.type === 'board' && comp.bands) {
    return ['top', 'right', 'bottom', 'left'].filter((side) => comp.bands[side]);
  }
  return [];
}

function groupBandCompForSide(comp, side) {
  const band = side && comp?.bands?.[side];
  if (!band) return comp;
  return {
    ...comp,
    band: band.band,
    localW: band.localW,
    localH: band.localH,
    layoutLocalH: band.layoutLocalH,
    rotation: band.rotation,
  };
}

function groupBandSide(group, comp, style) {
  if (style === 'frame' && comp?.type === 'frame-full' && comp.bands) {
    if (comp.fullMode === 'equal') {
      return ['top', 'right', 'bottom', 'left'].includes(group.frameSide)
        ? group.frameSide
        : comp.zone;
    }
    if (comp.fullMode === 'opposite') {
      const pair = [comp.zone, frameOppositeSide(comp.zone)];
      return pair.includes(group.frameSide) ? group.frameSide : comp.zone;
    }
    return null;
  }
  if (style === 'board' && comp?.type === 'board' && comp.bands) {
    return comp.bands[group.boardSide] ? group.boardSide : comp.zone;
  }
  return null;
}

function groupPointDistanceToRect(x, y, rect) {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.w));
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.h));
  return Math.hypot(dx, dy);
}

function chooseNearestGroupSide(comp, style, point, preferredSide = null) {
  const candidates = groupSideCandidates(comp, style);
  if (!candidates.length) return null;
  let best = null;
  for (const side of candidates) {
    const rect = comp.bands[side]?.band;
    if (!rect) continue;
    const edge = groupPointDistanceToRect(point.x, point.y, rect);
    const center = Math.hypot(
      point.x - (rect.x + rect.w / 2),
      point.y - (rect.y + rect.h / 2),
    );
    const preferred = side === preferredSide ? 0 : 1;
    const score = [edge, center, preferred];
    if (
      !best ||
      score[0] < best.score[0] - 0.01 ||
      (Math.abs(score[0] - best.score[0]) <= 0.01 &&
        (score[1] < best.score[1] - 0.01 ||
          (Math.abs(score[1] - best.score[1]) <= 0.01 && score[2] < best.score[2])))
    ) {
      best = { side, score };
    }
  }
  return best?.side || candidates[0];
}

function roundGroupPercent(value) {
  return Math.round(clamp(Number(value) || 0, 0, 100) * 10) / 10;
}

function setGroupDetached(groupId, detached) {
  if (state.exporting) return;
  const current = findElementGroup(groupId);
  if (!current || current.id === 'main') return;
  if (state.config.style === 'overlay') return;
  const preview = state.preview;
  const item = getSelected();
  if (state.compare) {
    showToast('请先退出原图对比，再调整元素组', 'info', 2600);
    renderInspector();
    return;
  }
  if (!preview || preview.itemId !== item?.id || !preview.layout || !preview.comp) {
    showToast('预览尚未完成，请稍后再试', 'info', 2600);
    renderInspector();
    return;
  }
  const box = (preview.layout.groups || []).find((entry) => entry.id === groupId);
  if (!box?.canvas) {
    showToast('预览尚未完成，请稍后再试', 'info', 2600);
    renderInspector();
    return;
  }
  const comp = preview.comp;
  const style = state.config.style;

  if (detached) {
    const side = groupBandSide(current, comp, style);
    const rotationAngle = Number(box.rotation);
    const slackW = Math.max(0, comp.canvasW - box.canvas.w);
    const slackH = Math.max(0, comp.canvasH - box.canvas.h);
    const x = slackW > 0.01 ? roundGroupPercent((box.canvas.x / slackW) * 100) : 0;
    const y = slackH > 0.01 ? roundGroupPercent((box.canvas.y / slackH) * 100) : 0;
    mutateConfig(
      (config) => {
        const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
        if (!group) return;
        group.detached = true;
        group.rotation = Number.isFinite(rotationAngle) ? rotationAngle : 0;
        group.x = x;
        group.y = y;
        if (
          side &&
          style === 'frame' &&
          comp.bands &&
          (comp.fullMode === 'equal' || comp.fullMode === 'opposite')
        ) {
          group.frameSide = side;
        }
        if (side && style === 'board' && comp.bands) {
          group.boardSide = side;
        }
      },
      { rerender: true },
    );
    return;
  }

  const candidates = groupSideCandidates(comp, style);
  const preferredSide =
    style === 'frame' ? current.frameSide : style === 'board' ? current.boardSide : null;
  const centerX = box.canvas.x + box.canvas.w / 2;
  const centerY = box.canvas.y + box.canvas.h / 2;
  const targetSide = candidates.length
    ? chooseNearestGroupSide(comp, style, { x: centerX, y: centerY }, preferredSide)
    : null;
  const targetComp = targetSide ? groupBandCompForSide(comp, targetSide) : comp;
  const metrics = getBandLayoutMetrics(targetComp, state.config);
  const localCenter = canvasToBandLocal(targetComp, centerX, centerY);
  const contentW = Math.max(1, Number(box.contentW) || Number(box.canvas?.w) || 1);
  const contentH = Math.max(1, Number(box.contentH) || Number(box.canvas?.h) || 1);
  const willUpright =
    (style === 'frame' || style === 'board') &&
    groupWouldBeUpright(targetComp, state.config, current);
  const slackU = Math.max(0, metrics.availU - (willUpright ? contentH : contentW));
  const slackV = Math.max(0, metrics.availV - (willUpright ? contentW : contentH));
  const frameYEnabled =
    style === 'frame' &&
    (state.config.frame?.kind === 'full'
      ? slackV > 1
      : (Number.isFinite(Number(current.scale)) ? Math.max(0, Number(current.scale)) : 100) < 100);
  const x =
    slackU > 0.01
      ? roundGroupPercent(
          ((localCenter.u -
            (willUpright ? contentH : contentW) / 2 -
            metrics.padsU) /
            slackU) *
            100,
        )
      : 50;
  const y =
    slackV > 0.01
      ? roundGroupPercent(
          ((localCenter.v -
            (willUpright ? contentW : contentH) / 2 -
            metrics.padsV) /
            slackV) *
            100,
        )
      : 50;
  const rotationAngle = groupRotationForBand(targetSide, targetComp.rotation);
  mutateConfig(
    (config) => {
      const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
      if (!group) return;
      group.detached = false;
      group.x = x;
      if (style === 'frame') {
        group.frameY = frameYEnabled ? y : 50;
        group.y = y;
      } else {
        group.y = y;
      }
      if (targetSide) {
        if (style === 'frame') group.frameSide = targetSide;
        if (style === 'board') group.boardSide = targetSide;
      }
      group.rotation = rotationAngle;
    },
    { rerender: true },
  );
}

function formatGroupPosition(value) {
  const number = Number(value);
  const safe = Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 0;
  return String(Math.round(safe * 10) / 10);
}

function updateGroupPositionUi(groupId, { updateInputs = true } = {}) {
  const group = findElementGroup(groupId);
  if (!group) return;
  const card = dom.inspectorContent.querySelector(`[data-group-card="${groupId}"]`);
  if (!card) return;
  const isFrame = state.config.style === 'frame';
  const isDetached = state.config.style !== 'overlay' && group.detached === true;
  const x = Number(group.x) || 0;
  const yLocked = isFrameGroupYLocked(group, findPreviewGroupBox(group.id));
  const y = isDetached
    ? Number(group.y) || 0
    : isFrame
      ? yLocked
        ? 50
        : Number(group.frameY) || 0
      : Number(group.y) || 0;
  const sparseAxis =
    card.querySelector('.group-quick')?.dataset?.sparseAxis || '';
  card.classList.toggle('is-y-locked', yLocked);
  card.querySelectorAll('.quick-pos').forEach((button) => {
    const active = sparseAxis
      ? sparseAxis === 'x'
        ? Math.abs(x - Number(button.dataset.x)) < 0.05
        : Math.abs(y - Number(button.dataset.y)) < 0.05
      : Math.abs(x - Number(button.dataset.x)) < 0.05 &&
        Math.abs(y - Number(button.dataset.y)) < 0.05;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const coords = card.querySelector('.group-coordinates');
  if (coords) {
    coords.textContent = sparseAxis
      ? `${sparseAxis === 'x' ? 'X' : 'Y'} ${formatGroupPosition(sparseAxis === 'x' ? x : y)}%`
      : yLocked
        ? `X ${formatGroupPosition(x)}%`
        : `X ${formatGroupPosition(x)}% · Y ${formatGroupPosition(y)}%`;
  }
  if (updateInputs) {
    card.querySelectorAll('.group-percent-input').forEach((input) => {
      const axis = input.dataset.groupAxis === 'x' ? 'x' : 'y';
      input.value = formatGroupPosition(axis === 'x' ? x : y);
      input.disabled = axis === 'y' && yLocked;
    });
  }
}

function handleGroupScalePointerDown(event) {
  const input = event.target?.closest?.('.group-scale-input');
  if (!input) return;
  state.groupScaleDrag = {
    pointerId: event.pointerId,
    groupId: input.dataset.groupId || '',
  };
}

function finishGroupScaleDrag(event) {
  const drag = state.groupScaleDrag;
  if (!drag) return;
  if (event && event.pointerId !== undefined && event.pointerId !== drag.pointerId) return;
  state.groupScaleDrag = null;
  const signatureChanged =
    frameGroupLockSignature(currentPreviewGroupLayouts()) !== state.groupLockSignature;
  const pending = state.inspectorRefreshDeferred;
  state.inspectorRefreshDeferred = false;
  // The coordinate tray above the slider may gain its Y controls once a
  // shrunk group unlocks. Rebuild only after the pointer is released so the
  // range slider is not replaced mid-drag.
  if (pending || signatureChanged) renderInspector();
}

function addElementGroup() {
  if (state.exporting) return;
  normalizeElementGroups(state.config);
  const groups = state.config.elementGroups || [];
  if (groups.length >= ELEMENT_GROUP_LIMIT) {
    showToast(`最多可添加 ${ELEMENT_GROUP_LIMIT} 个元素组`, 'info');
    return;
  }
  const names = new Set(groups.map((group) => group.name));
  let number = 2;
  while (names.has(`元素组 ${number}`)) number += 1;
  mutateConfig(
    (config) => {
      config.elementGroups = config.elementGroups || [];
      config.elementGroups.push({
        id: newGroupId(),
        name: `元素组 ${number}`,
        x: 50,
        y: 50,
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
      });
    },
    { rerender: true },
  );
}

function openDeleteConfirmModal({
  title,
  message,
  confirmLabel = '删除',
  note = '此操作无法撤销。',
  onConfirm,
}) {
  if (state.exporting || typeof onConfirm !== 'function') return;
  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="deleteConfirmTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">DELETE</div>
            <h2 id="deleteConfirmTitle">${esc(title)}</h2>
            <p>${esc(message)}</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">${esc(note)}</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-accent" data-action="confirm-delete">${esc(confirmLabel)}</button>
          </div>
        </div>
      </div>
    </div>`, {
    type: 'delete-confirm',
    confirm: onConfirm,
  });
}

function openRemoveFontModal(fontId) {
  const record = state.userFonts.find((font) => font.id === fontId);
  if (!record) return;
  openDeleteConfirmModal({
    title: '移除字体？',
    message: `字体“${record.name}”会从字体库中删除，并停止在水印中使用。`,
    confirmLabel: '移除字体',
    note: '移除后无法恢复。',
    onConfirm: () => handleRemoveFont(fontId),
  });
}

function openApplyPresetModal(id) {
  const preset = state.userPresets.find((candidate) => candidate.id === id);
  if (!preset) return;
  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="applyPresetTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">APPLY PRESET</div>
            <h2 id="applyPresetTitle">套用预设？</h2>
            <p>当前水印设置会被“${esc(preset.name)}”替换，尚未保存为预设的修改将丢失。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">可以先取消，把当前设置保存为预设后再套用。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-primary" data-action="confirm-apply-preset" data-value="${esc(preset.id)}">套用预设</button>
          </div>
        </div>
      </div>
    </div>`, { type: 'apply-preset-confirm', key: preset.id });
}

function openRenamePresetModal(id) {
  const preset = state.userPresets.find((candidate) => candidate.id === id);
  if (!preset) return;
  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="renamePresetTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">RENAME PRESET</div>
            <h2 id="renamePresetTitle">重命名预设</h2>
            <p>只修改预设名称，不会改变预设内容和顺序。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body">
          <label class="field-row" for="presetRenameInput">新名称</label>
          <input id="presetRenameInput" class="text-input" type="text" maxlength="40" value="${esc(preset.name)}" data-autofocus data-preset-id="${esc(preset.id)}" autocomplete="off" spellcheck="false">
          <p class="help">最多 40 个字符；不能与其他预设同名。</p>
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">原名：${esc(preset.name)}</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-primary" data-action="confirm-rename-preset" data-value="${esc(preset.id)}">保存名称</button>
          </div>
        </div>
      </div>
    </div>`, { type: 'rename-preset', key: preset.id });
  const input = dom.modalRoot.querySelector('#presetRenameInput');
  if (input) {
    input.focus();
    input.select();
  }
}

async function renamePresetFromModal(id) {
  const preset = state.userPresets.find((candidate) => candidate.id === id);
  if (!preset) return;
  const input = dom.modalRoot.querySelector('#presetRenameInput');
  const name = String(input?.value || '').trim().slice(0, 40);
  if (!name) {
    showToast('请输入新的预设名称', 'info');
    input?.focus();
    return;
  }
  if (name === preset.name) {
    closeModal();
    return;
  }
  if (
    state.userPresets.some(
      (candidate) =>
        candidate.id !== id && candidate.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    showToast('已有同名预设，请换一个名称', 'info', 3200);
    input?.focus();
    return;
  }
  const record = { ...preset, name };
  const saved = await saveUserPreset(record);
  if (!saved) {
    showToast('重命名失败，请稍后再试', 'error', 4200);
    return;
  }
  state.userPresets = state.userPresets.map((candidate) =>
    candidate.id === id ? record : candidate,
  );
  closeModal();
  if (state.modal?.type === 'presets') renderPresetModal();
  showToast(`已重命名为「${name}」`, 'success');
}

function openDeletePresetModal(id) {
  const preset = state.userPresets.find((candidate) => candidate.id === id);
  if (!preset) return;
  openDeleteConfirmModal({
    title: '删除预设？',
    message: `预设“${preset.name}”会被永久删除。`,
    confirmLabel: '删除预设',
    note: '删除后无法恢复。',
    onConfirm: async () => {
      await deletePreset(id);
    },
  });
}

function openDeleteGroupModal(groupId) {
  if (state.exporting) return;
  const group = findElementGroup(groupId);
  if (!group || group.id === MAIN_GROUP_ID) return;
  const name = group.name || '元素组';
  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="deleteGroupTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">DELETE GROUP</div>
            <h2 id="deleteGroupTitle">删除元素组？</h2>
            <p>“${esc(name)}”里的元素会回到主元素组，其他元素组不受影响。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">删除后可以用撤销按钮恢复。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-accent" data-action="confirm-remove-group" data-value="${esc(groupId)}">删除元素组</button>
          </div>
        </div>
      </div>
    </div>`, { type: 'delete-group', key: groupId });
}

function removeElementGroup(groupId) {
  if (!groupId || groupId === MAIN_GROUP_ID) return;
  mutateConfig(
    (config) => {
      const groups = config.elementGroups || [];
      const target = groups.find((group) => group.id === groupId);
      const main = groups.find((group) => group.id === MAIN_GROUP_ID);
      if (!target || !main) return;
      const movedElements = target.tokens.filter((token) => token.type === 'element');
      if (movedElements.length) {
        const last = main.tokens[main.tokens.length - 1];
        if (last && last.type !== 'separator' && main.tokens.some((token) => token.type === 'separator')) {
          main.tokens.push(makeSeparatorToken('·'));
        }
        for (const token of movedElements) main.tokens.push({ type: 'element', id: token.id });
      }
      config.elementGroups = groups.filter((group) => group.id !== groupId);
      normalizeElementGroups(config);
    },
    { rerender: true },
  );
}

function addSeparatorToGroup(groupId, glyph = '·', implicit = false) {
  mutateConfig(
    (config) => {
      const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
      if (!group) return;
      group.tokens = Array.isArray(group.tokens) ? group.tokens : [];
      if (group.tokens.length >= 240) {
        showToast('这个组的元素太多了，请先整理或拆到其他组', 'info');
        return;
      }
      group.tokens.push(makeSeparatorToken(glyph, implicit));
    },
    { rerender: true },
  );
}

function addBreakToGroup(groupId) {
  mutateConfig(
    (config) => {
      const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
      if (!group) return;
      group.tokens = Array.isArray(group.tokens) ? group.tokens : [];
      if (group.tokens.length >= 240) {
        showToast('这个组的元素太多了，请先整理或拆到其他组', 'info');
        return;
      }
      group.tokens.push(makeBreakToken());
    },
    { rerender: true },
  );
}

function removeBreakFromGroup(groupId, tokenId) {
  mutateConfig(
    (config) => {
      const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
      if (!group) return;
      group.tokens = (group.tokens || []).filter(
        (token) => !(token.type === 'break' && token.id === tokenId),
      );
    },
    { rerender: true },
  );
}

function removeSeparatorFromGroup(groupId, tokenId) {
  mutateConfig(
    (config) => {
      const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
      if (!group) return;
      group.tokens = (group.tokens || []).filter(
        (token) => !(token.type === 'separator' && token.id === tokenId),
      );
    },
    { rerender: true },
  );
}

function cycleSeparatorToken(groupId, tokenId) {
  mutateConfig(
    (config) => {
      const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
      const token = group?.tokens?.find(
        (entry) => entry.type === 'separator' && entry.id === tokenId,
      );
      if (!token) return;
      if (token.implicit === true) {
        token.implicit = false;
        token.glyph = '|';
        return;
      }
      token.glyph = cycleSeparatorGlyph(token.glyph);
    },
    { rerender: true },
  );
}

function openAddLayoutModal() {
  if (state.exporting) return;
  if (state.config.layoutMode !== 'multi') return;
  const count = Array.isArray(state.config.multiLayouts) ? state.config.multiLayouts.length : 0;
  if (count >= 12) {
    showToast('最多可以添加 12 个版式', 'info', 3200);
    return;
  }
  openModal(buildAddLayoutModalHtml(), { type: 'add-layout' });
}

function addLayoutFromStyle(style) {
  if (state.exporting) return;
  if (!['frame', 'overlay', 'board'].includes(style)) return;
  if (state.config.layoutMode !== 'multi') return;
  syncLayoutWorkspace(state.config);
  const list = Array.isArray(state.config.multiLayouts) ? state.config.multiLayouts : [];
  if (list.length >= 12) {
    showToast('最多可以添加 12 个版式', 'info', 3200);
    return;
  }
  const template = snapshotLayoutVisual(
    list.length
      ? list[0]
      : state.config.singleLayout || state.config,
  );
  template.style = style;
  template.fixed = {
    enabled: false,
    styleId: template.fixed?.styleId || 'film',
  };
  template.nestedShadow = false;
  template.nestedShadowStrength = 55;
  if (list.length) clearLayoutFields(template);
  // The list is displayed top (inner) to bottom (outer); the internal stack is
  // outer to inner. New layouts are added at the bottom as the new outermost
  // container, while existing layers keep their fields and positions.
  list.unshift({ id: newLayoutId(), ...template });
  closeModal();
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
  showToast(`已添加${layoutStyleName(template)}`, 'success', 2600);
}

function openDeleteLayoutModal(layerId) {
  if (state.exporting) return;
  const layers = Array.isArray(state.config.multiLayouts) ? state.config.multiLayouts : [];
  const index = layers.findIndex((layer) => layer.id === layerId);
  if (index < 0) return;
  openModal(
    buildDeleteLayoutModalHtml({ layer: layers[index], index, count: layers.length }),
    { type: 'delete-layout', key: layerId },
  );
}

function deleteLayout(layerId) {
  if (state.exporting) return;
  const layers = Array.isArray(state.config.multiLayouts) ? state.config.multiLayouts : [];
  const index = layers.findIndex((layer) => layer.id === layerId);
  if (index < 0) return;
  if (state.config.activeLayoutId === layerId) {
    // Leave the layer first so the single-layout snapshot is restored
    // before the removed layer's live values could overwrite it.
    leaveLayoutEdit(state.config);
  } else {
    syncLayoutWorkspace(state.config);
  }
  const [removed] = state.config.multiLayouts.splice(index, 1);
  if (state.config.activeLayoutId === layerId) {
    state.config.activeLayoutId = null;
  }
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
  showToast(`已删除${layoutStyleName(removed)}`, 'success', 2600);
}

function switchConfigLayoutMode(mode) {
  if (state.exporting) return;
  const changed = switchLayoutMode(state.config, mode);
  if (!changed) return;
  state.mobileTab = 'layout';
  state.drag = null;
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
}

function enterLayoutEditing(layerId) {
  if (state.exporting) return;
  syncLayoutWorkspace(state.config);
  if (!prepareLayoutEdit(state.config, layerId)) return;
  state.mobileTab = 'layout';
  state.compare = false;
  dom.compareBtn?.setAttribute('aria-pressed', 'false');
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
}

function exitLayoutEditing() {
  if (state.exporting) return;
  syncLayoutWorkspace(state.config);
  leaveLayoutEdit(state.config);
  state.mobileTab = 'layout';
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
}

function applyFrameFitRatio(ratioId) {
  if (state.exporting) return;
  const item = getSelected();
  const meta = item?.meta || {};
  const width = Number(meta.width) || Number(item?.width) || 0;
  const height = Number(meta.height) || Number(item?.height) || 0;
  const frame = state.config.frame;
  const spec = frameFitSpec(ratioId, frame.zone);
  if (
    !item ||
    item.status !== 'ready' ||
    state.config.style !== 'frame' ||
    frame.kind !== 'full' ||
    frame.fullMode !== 'weighted' ||
    !spec ||
    !(width > 0) ||
    !(height > 0)
  ) {
    return;
  }
  const S = Math.min(width, height);
  const lineUnit = Math.max(3, Math.round(S * 0.012));
  const artworkInset =
    lineUnit *
    ((frame.innerLiner === true ? 1 : 0) + (frame.outerLiner === true ? 1 : 0));
  const otherWidth = Math.max(
    10,
    Math.round((S * clamp(frame.fullThinWidth, FRAME_FULL_THIN_MIN, FRAME_FULL_THIN_MAX)) / 100),
  );
  const solved = solveFrameFitInfo({
    width,
    height,
    zone: frame.zone,
    ratioId,
    otherWidth,
    artworkInset,
  });
  if (!solved.valid) {
    showToast(
      `当前照片与边框条件下无法按 ${spec.label} 计算，请调整比例、信息侧位置或其余边框宽度`,
      'info',
      4200,
    );
    return;
  }
  const infoPercent = Math.min(
    FRAME_FULL_INFO_MAX,
    Math.ceil(solved.infoPercent * 100) / 100,
  );
  mutateConfig(
    (config) => {
      config.frame.fullInfoWidth = infoPercent;
    },
    { rerender: true },
  );
  showToast(
    `已按 ${spec.label} 计算：信息边框 ${formatSettingValue('percent1', infoPercent)} · 其余边框 ${formatSettingValue('percent1', frame.fullThinWidth)}`,
    'success',
    3400,
  );
}

function handleInspectorClick(event) {
  if (state.exporting) return;
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  const value = target.dataset.value;

  switch (action) {
    case 'open-color-picker':
      openColorPickerForButton(target);
      break;
    case 'board-ratio-menu':
      openBoardRatioMenu(target);
      break;
    case 'video-resolution-menu':
      openVideoResolutionMenu(target);
      break;
    case 'edit-separator-style':
      openSeparatorStyleModal(target.dataset.groupId, target.dataset.value);
      break;
    case 'edit-break-style':
      openBreakStyleModal(target.dataset.groupId, target.dataset.value);
      break;
    case 'style':
      if (value === 'fixed') {
        const styleId = fixedStyleById(state.config.fixed?.styleId).id;
        switchVisualStyle(`fixed:${styleId}`);
      } else if (value === 'frame' || value === 'overlay' || value === 'board') {
        switchVisualStyle(value);
      }
      break;
    case 'fixed-style-select':
      if (FIXED_STYLES.some((style) => style.id === value)) {
        switchVisualStyle(`fixed:${value}`);
      }
      break;
    case 'open-fixed-style-menu':
      if (state.config.style !== 'frame' || !state.config.fixed?.enabled) break;
      {
        const scroller = dom.inspectorContent?.querySelector('.inspector-scroll');
        state.fixedStyleMenuReturnScroll = scroller ? scroller.scrollTop : 0;
      }
      state.inspectorScrollReturn = null;
      state.fixedStyleMenuOpen = true;
      state.mobileTab = 'layout';
      resetInspectorScrollPosition();
      renderInspector();
      // The film preview uses the bundled dot-matrix face even when the
      // current style is the split-colour layout.
      void ensureLogoFontLoaded('ark-pixel-12px-monospaced', 'SONY A1').then(() => {
        if (state.fixedStyleMenuOpen) renderInspector();
      });
      break;
    case 'close-fixed-style-menu':
      state.fixedStyleMenuOpen = false;
      {
        const returnScroll = takeFixedStyleMenuReturnScroll();
        if (returnScroll !== null) state.inspectorScrollReturn = returnScroll;
      }
      renderInspector();
      break;
    case 'fixed-film-color': {
      const preset = FIXED_FILM_COLORS.find((entry) => entry.id === value);
      if (
        !preset ||
        state.config.style !== 'frame' ||
        !state.config.fixed?.enabled ||
        state.config.fixed.styleId !== 'film'
      ) {
        break;
      }
      mutateConfig((config) => {
        config.paperPreset = 'custom';
        config.paperColor = preset.paper;
        config.inkColor = preset.ink;
        config.inkFollowPaper = false;
      }, { rerender: true });
      break;
    }
    case 'fixed-split-color': {
      const side = target.dataset.side === 'left' ? 'left' : 'right';
      const color = target.dataset.color || '';
      if (
        !color ||
        state.config.style !== 'frame' ||
        !state.config.fixed?.enabled ||
        state.config.fixed.styleId !== 'duotone'
      ) {
        break;
      }
      mutateConfig((config) => {
        applyFixedSplitColor(config, side, color);
      }, { rerender: true });
      break;
    }
    case 'viewfinder-aspect': {
      if (
        !['auto', '3:2', '4:3'].includes(value) ||
        state.config.style !== 'frame' ||
        !state.config.fixed?.enabled ||
        state.config.fixed.styleId !== 'viewfinder'
      ) {
        break;
      }
      mutateConfig((config) => {
        config.viewfinder = { ...(config.viewfinder || {}), aspect: value };
      }, { rerender: true });
      break;
    }
    case 'viewfinder-counter-mode': {
      if (
        !['remaining', 'buffer'].includes(value) ||
        state.config.style !== 'frame' ||
        !state.config.fixed?.enabled ||
        state.config.fixed.styleId !== 'viewfinder'
      ) {
        break;
      }
      mutateConfig((config) => {
        const viewfinder = config.viewfinder || {};
        config.viewfinder = {
          ...viewfinder,
          buffer: viewfinder.buffer ?? 11,
          counterMode: value,
        };
      }, { rerender: true });
      break;
    }
    case 'viewfinder-iso-label': {
      if (
        state.config.style !== 'frame' ||
        !state.config.fixed?.enabled ||
        state.config.fixed.styleId !== 'viewfinder'
      ) {
        break;
      }
      mutateConfig((config) => {
        config.fieldAffixes = config.fieldAffixes || {};
        config.fieldAffixes.iso = {
          ...(config.fieldAffixes.iso || {}),
          prefix: value === 'auto' ? 'ISO AUTO ' : 'ISO ',
        };
      }, { rerender: true });
      break;
    }
    case 'viewfinder-mode': {
      if (
        !VIEWFINDER_MODES.includes(value) ||
        state.config.style !== 'frame' ||
        !state.config.fixed?.enabled ||
        state.config.fixed.styleId !== 'viewfinder'
      ) {
        break;
      }
      mutateConfig((config) => {
        const texts = Array.isArray(config.customTexts) ? config.customTexts : [];
        const entry = texts.find((candidate) => candidate?.id === 'custom-1');
        if (entry) {
          entry.text = value;
          entry.enabled = true;
        } else {
          config.customTexts = [...texts, { id: 'custom-1', text: value, enabled: true }];
        }
      }, { rerender: true });
      break;
    }
    case 'viewfinder-metering': {
      if (
        !VIEWFINDER_METERING_IDS.includes(value) ||
        state.config.style !== 'frame' ||
        !state.config.fixed?.enabled ||
        state.config.fixed.styleId !== 'viewfinder'
      ) {
        break;
      }
      mutateConfig((config) => {
        config.viewfinder = {
          ...(config.viewfinder || {}),
          metering: value,
        };
      }, { rerender: true });
      break;
    }
    case 'frame-color-blur': {
      const side = value;
      mutateConfig((config) => {
        const fallback = config.paperColor || '#F3EEE4';
        if (side === 'info') {
          config.frame.infoColor = config.frame.infoColor === 'blur' ? fallback : 'blur';
          return;
        }
        if (!['top', 'right', 'bottom', 'left'].includes(side)) return;
        config.frame.sideColors = { ...(config.frame.sideColors || {}) };
        const current = config.frame.sideColors[side];
        config.frame.sideColors[side] = current === 'blur' ? fallback : 'blur';
      }, { rerender: true });
      break;
    }
    case 'frame-kind':
      if (value === 'full' || value === 'single') {
        mutateConfig((config) => {
          config.frame.kind = value;
        }, { rerender: true });
      }
      break;
    case 'frame-side':
      if (['top', 'right', 'bottom', 'left'].includes(value)) {
        mutateConfig((config) => {
          config.frame.side = value;
        }, { rerender: true });
      }
      break;
    case 'frame-full-mode':
      if (value === 'equal' || value === 'opposite' || value === 'weighted') {
        mutateConfig((config) => {
          config.frame.fullMode = value;
        }, { rerender: true });
      }
      break;
    case 'frame-color-mode':
      if (value === 'uniform' || value === 'info' || value === 'all') {
        mutateConfig((config) => {
          config.frame.borderColorMode = value;
          const fallback = config.paperColor || '#F3EEE4';
          if (value === 'info' && !config.frame.infoColor) {
            config.frame.infoColor = fallback;
          }
          if (value === 'all') {
            config.frame.sideColors = { ...(config.frame.sideColors || {}) };
            for (const side of ['top', 'right', 'bottom', 'left']) {
              if (!config.frame.sideColors[side]) config.frame.sideColors[side] = fallback;
            }
          }
        }, { rerender: true });
      }
      break;
    case 'frame-zone':
      if (['top', 'right', 'bottom', 'left'].includes(value)) {
        if (state.config.style === 'overlay' && !['top', 'bottom'].includes(value)) break;
        mutateConfig((config) => {
          config.frame.zone = value;
        }, { rerender: true });
      }
      break;
    case 'frame-fit':
      applyFrameFitRatio(value);
      break;
    case 'layout-mode':
      if (value === 'single' || value === 'multi') switchConfigLayoutMode(value);
      break;
    case 'open-add-layout':
      openAddLayoutModal();
      break;
    case 'layout-add-style':
      addLayoutFromStyle(value);
      break;
    case 'layout-enter':
      enterLayoutEditing(value);
      break;
    case 'layout-back':
      exitLayoutEditing();
      break;
    case 'layout-delete':
      openDeleteLayoutModal(value);
      break;
    case 'overlay-tone':
      if (['auto', 'light', 'dark'].includes(value)) {
        mutateConfig((config) => {
          config.overlay.tone = value;
        }, { rerender: true });
      }
      break;
    case 'font-select': {
      const known =
        ['mixed', 'sans', 'serif', 'mono'].includes(value) ||
        (typeof value === 'string' &&
          value.startsWith('user:') &&
          state.userFonts.some((font) => `user:${font.id}` === value));
      if (known) {
        mutateConfig((config) => {
          config.typography = config.typography || {};
          config.typography.fontId = value;
        }, { rerender: true });
      }
      break;
    }
    case 'upload-font':
      state.fontUploadTarget = 'typography';
      dom.fontInput.click();
      break;
    case 'remove-font':
      openRemoveFontModal(value);
      break;
    case 'logo-mode':
      if (['auto', 'library', 'upload', 'text', 'none'].includes(value)) changeLogoMode(value);
      break;
    case 'logo-variant':
      if (['auto', 'color', 'mono', 'custom'].includes(value)) {
        mutateConfig((config) => {
          config.logo.variant = value;
        }, { rerender: true });
      }
      break;
    case 'logo-weight':
      if (['auto', '300', '400', '500', '600', '700'].includes(value)) {
        mutateConfig((config) => {
          config.logo.weight = value;
        }, { rerender: true });
      }
      break;
    case 'logo-pick':
      openLogoModal();
      break;
    case 'open-brand-mappings':
      void openBrandMappingModal();
      break;
    case 'open-font-picker':
      if (value === 'logo') openFontPickerModal('logo');
      break;
    case 'upload-logo':
      dom.logoInput.click();
      break;
    case 'logo-restore':
      restoreLogo();
      break;
    case 'board-zone':
      if (['top', 'right', 'bottom', 'left'].includes(value)) {
        mutateConfig((config) => {
          const previousZone = normalizeBoardZone(config.board.zone, config.board.ratio);
          config.board.zone = value;
          remapBoardGroupsAfterZoneChange(config, previousZone, value);
        }, { rerender: true });
      }
      break;
    case 'board-keep-size':
      mutateConfig((config) => {
        config.board.keepOriginalSize = !config.board.keepOriginalSize;
      }, { rerender: true });
      break;
    case 'board-side-mode':
      if (
        ['equal', 'opposite', 'info'].includes(value) &&
        !(value === 'equal' && !boardEqualAllowed(state.config.board.ratio))
      ) {
        mutateConfig((config) => {
          config.board.sideMode = value;
          remapBoardGroupsForOppositeMode(config);
        }, { rerender: true });
      }
      break;
    case 'board-side-rotation':
      if (['rotate', 'upright'].includes(value)) {
        mutateConfig((config) => {
          config.board.sideRotation = value;
        }, { rerender: true });
      }
      break;
    case 'group-align':
      if (['left', 'center', 'right'].includes(value)) {
        const groupId = target.dataset.groupId;
        mutateConfig((config) => {
          const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
          if (group) group.align = value;
        }, { rerender: true });
      }
      break;
    case 'group-position-mode':
      if (value === 'compact' || value === 'sparse') {
        const groupId = target.dataset.groupId;
        mutateConfig((config) => {
          const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
          if (group) group.positionMode = value;
        }, { rerender: true });
      }
      break;
    case 'group-sparse-align':
      if (value === 'between' || value === 'around') {
        const groupId = target.dataset.groupId;
        mutateConfig((config) => {
          const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
          if (group) group.sparseAlign = value;
        }, { rerender: true });
      }
      break;
    case 'group-orientation':
      if (['horizontal', 'vertical'].includes(value)) {
        const groupId = target.dataset.groupId;
        mutateConfig((config) => {
          const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
          if (group) group.orientation = value;
        }, { rerender: true });
      }
      break;
    case 'frame-side-rotation':
      if (['rotate', 'upright'].includes(value)) {
        mutateConfig((config) => {
          config.frame = config.frame || {};
          config.frame.sideRotation = value;
        }, { rerender: true });
      }
      break;
    case 'group-rotation-preset': {
      const groupId = target.dataset.groupId;
      const angle = normalizeGroupRotation(value, 0);
      mutateConfig((config) => {
        const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
        if (group) group.rotation = angle;
      }, { rerender: true });
      break;
    }
    case 'group-rotation-mode':
      if (['follow', 'rotate', 'upright'].includes(value)) {
        const groupId = target.dataset.groupId;
        mutateConfig((config) => {
          const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
          if (group) group.rotationMode = value;
        }, { rerender: true });
      }
      break;
    case 'undo':
      undoConfig();
      break;
    case 'redo':
      redoConfig();
      break;
    case 'add-group':
      addElementGroup();
      break;
    case 'remove-group':
      openDeleteGroupModal(value);
      break;
    case 'toggle-group-collapse': {
      const groupId = target.dataset.value;
      const current = (state.config.elementGroups || []).find((entry) => entry.id === groupId);
      if (!current) break;
      const collapsed = current.collapsed !== true;
      const card = target.closest('.group-card');
      mutateConfig((config) => {
        const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
        if (group) group.collapsed = collapsed;
      }, { rerender: !card, preview: false });
      if (card) {
        card.classList.toggle('is-collapsed', collapsed);
        const body = card.querySelector('.group-card-body');
        if (body) body.toggleAttribute('inert', collapsed);
        target.setAttribute('aria-expanded', String(!collapsed));
        target.title = collapsed ? '展开元素组' : '折叠元素组';
        const groupName =
          current.name ||
          card.querySelector('.group-card-title b')?.textContent?.trim() ||
          (groupId === 'main' ? '主元素组' : '元素组');
        target.setAttribute(
          'aria-label',
          `${collapsed ? '展开' : '折叠'} ${groupName}`,
        );
        updateHistoryUi();
      }
      break;
    }
    case 'toggle-group-hidden': {
      const groupId = target.dataset.value;
      mutateConfig((config) => {
        const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
        if (!group) return;
        group.hidden = group.hidden !== true;
      }, { rerender: true });
      break;
    }
    case 'group-frame-side': {
      const groupId = target.dataset.groupId;
      if (!['follow', 'top', 'right', 'bottom', 'left'].includes(value)) break;
      mutateConfig((config) => {
        const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
        if (!group || group.id === 'main') return;
        group.frameSide = value;
      }, { rerender: true });
      break;
    }
    case 'group-board-side': {
      const groupId = target.dataset.groupId;
      if (!['follow', 'top', 'right', 'bottom', 'left'].includes(value)) break;
      mutateConfig((config) => {
        const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
        if (!group || group.id === 'main') return;
        group.boardSide = value;
      }, { rerender: true });
      break;
    }
    case 'group-position': {
        const groupId = target.dataset.groupId;
        const x = Number(target.dataset.x);
        const y = Number(target.dataset.y);
        const previewBox = groupId ? findPreviewGroupBox(groupId) : null;
        if (groupId && Number.isFinite(x) && Number.isFinite(y)) {
          const sparseAxis = target.dataset.sparseAxis || '';
          mutateConfig((config) => {
            const group = (config.elementGroups || []).find((entry) => entry.id === groupId);
            if (!group) return;
            if (group.positionMode === 'sparse' && sparseAxis === 'x') {
              group.x = clamp(x, 0, 100);
              return;
            }
            if (group.positionMode === 'sparse' && sparseAxis === 'y') {
              if (config.style === 'frame' && group.detached !== true) {
                if (!isFrameGroupYLocked(group, previewBox)) {
                  group.frameY = clamp(y, 0, 100);
                }
              } else {
                group.y = clamp(y, 0, 100);
              }
              return;
            }
            group.x = clamp(x, 0, 100);
            if (config.style === 'frame' && group.detached !== true) {
              if (!isFrameGroupYLocked(group, previewBox)) {
                group.frameY = clamp(y, 0, 100);
              }
            } else {
              group.y = clamp(y, 0, 100);
            }
          }, { rerender: true });
        }
      }
      break;
    case 'add-separator':
      addSeparatorToGroup(
        value,
        target.dataset.glyph || '·',
        target.dataset.implicit === 'true',
      );
      break;
    case 'add-break':
      addBreakToGroup(value);
      break;
    case 'remove-break':
      removeBreakFromGroup(target.dataset.groupId, value);
      break;
    case 'remove-separator':
      removeSeparatorFromGroup(target.dataset.groupId, value);
      break;
    case 'cycle-separator':
      cycleSeparatorToken(target.dataset.groupId, value);
      break;
    case 'element': {
      if (state.config.fixed?.enabled) {
        const policy = fixedStylePolicy(state.config.fixed.styleId);
        const canToggle =
          value === 'logo'
            ? policy.allowLogo
            : policy.flexibleElements.includes(value);
        if (!canToggle) break;
      }
      if (value === 'logo') {
        toggleLogoElement();
      } else if (BASE_ELEMENT_KEYS.includes(value)) {
        if (isBaseElementUsedElsewhere(value)) {
          showToast('这个字段已在其他版式中显示', 'info', 2600);
          break;
        }
        mutateConfig((config) => {
          config.elements[value] = !config.elements[value];
          if (value === 'gps' && config.elements[value] === true) {
            inheritGpsFieldStyle(config);
          }
        }, { rerender: true });
      }
      break;
    }
    case 'palette': {
      const palette = PALETTES.find((candidate) => candidate.id === value);
      if (palette) {
        mutateConfig((config) => {
          config.paperPreset = palette.id;
          config.paperColor = palette.paper;
          if (config.inkFollowPaper !== false) config.inkColor = autoInkForConfig(config);
        }, { rerender: true });
      }
      break;
    }
    case 'paper-accent': {
      const accentIndex = Number(value);
      if (Number.isInteger(accentIndex) && accentIndex >= 0 && accentIndex <= 4) {
        mutateConfig((config) => {
          config.paperAccent = accentIndex;
        }, { rerender: true });
      }
      break;
    }
    case 'toggle-custom-text': {
      if (isCustomTextUsedElsewhere(value)) {
        showToast('这个字段已在其他版式中显示', 'info', 2600);
        break;
      }
      const entry = (state.config.customTexts || []).find((item) => item.id === value);
      if (!entry) break;
      mutateConfig((config) => {
        const target = (config.customTexts || []).find((item) => item.id === value);
        if (target) target.enabled = target.enabled === false;
      }, { rerender: true });
      break;
    }
    case 'toggle-custom-pattern': {
      if (isCustomPatternUsedElsewhere(value)) {
        showToast('这个字段已在其他版式中显示', 'info', 2600);
        break;
      }
      const entry = (state.config.customPatterns || []).find((item) => item.id === value);
      if (!entry) break;
      mutateConfig((config) => {
        const target = (config.customPatterns || []).find((item) => item.id === value);
        if (target) target.enabled = target.enabled === false;
      }, { rerender: true });
      break;
    }
    case 'add-custom-text':
      addCustomText();
      break;
    case 'add-custom-pattern':
      if (!state.exporting) dom.patternInput.click();
      break;
    case 'remove-custom-pattern':
      removeCustomPattern(value);
      break;
    case 'remove-custom-text':
      removeCustomText(value);
      break;
    case 'open-add-field':
      openAddFieldsModal();
      break;
    case 'open-presets':
      void openPresetsModal();
      break;
    case 'toggle-extra':
      toggleExtraField(value);
      break;
    case 'remove-extra-field':
      removeExtraField(value);
      break;
    case 'field-style':
      openFieldStyleModal(value);
      break;
    case 'format':
      if (FORMATS[value]) {
        mutateConfig((config) => {
          config.output.format = value;
        }, { rerender: true });
      }
      break;
    case 'video-codec':
      if (value === 'h264' || (value === 'hevc' && state.hevcAvailable)) {
        mutateConfig((config) => {
          config.output.videoCodec = value;
        }, { rerender: true });
      }
      break;
    case 'mobile-tab':
      if (['layout', 'logo', 'elements', 'position', 'type', 'output'].includes(value)) {
        if (
          state.config.layoutMode === 'multi' &&
          !state.config.activeLayoutId &&
          value !== 'layout'
        ) {
          break;
        }
        state.mobileTab = value;
        applyMobileTab();
        const scroller = dom.inspectorContent.querySelector('.inspector-scroll');
        if (scroller) scroller.scrollTop = 0;
        const activeSection = dom.inspectorContent.querySelector(
          `.panel-section[data-section="${value}"]:not(.is-mobile-hidden)`,
        );
        if (activeSection) {
          activeSection.classList.remove('is-tab-entering');
          // Restart the short entrance when moving between tabs.
          void activeSection.offsetWidth;
          activeSection.classList.add('is-tab-entering');
          activeSection.addEventListener(
            'animationend',
            () => activeSection.classList.remove('is-tab-entering'),
            { once: true },
          );
        }
      }
      break;
    case 'jump-section': {
      const scroller = dom.inspectorContent.querySelector('.inspector-scroll');
      const target = scroller?.querySelector(`.panel-section[data-section="${value}"]`);
      if (!scroller || !target) break;
      const top =
        target.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop;
      scroller.scrollTo({ top, behavior: 'smooth' });
      break;
    }
    case 'reset':
      openResetModal();
      break;
    case 'export-current':
      exportCurrent();
      break;
    case 'close-inspector':
      closeInspectorDrawer();
      break;
    default:
      break;
  }
}

function handleInspectorInput(event) {
  if (state.exporting) return;
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;

  if (input.dataset.patternId && input.dataset.patternProp) {
    const entry = (state.config.customPatterns || []).find(
      (item) => item.id === input.dataset.patternId,
    );
    if (!entry) return;
    if (input.dataset.patternProp === 'scale') {
      const value = clamp(Number(input.value) || 1, 0.4, 2);
      entry.scale = Math.round(value * 100) / 100;
      input.classList.remove('is-out-of-range');
      if (isEditingMultiLayout()) {
        for (const layer of state.config.multiLayouts) {
          const target = (Array.isArray(layer.customPatterns) ? layer.customPatterns : []).find(
            (item) => item.id === entry.id,
          );
          if (target) target.scale = entry.scale;
        }
      }
      const label = input
        .closest('.custom-pattern-item')
        ?.querySelector('[data-pattern-value="scale"]');
      if (label) label.textContent = formatSettingValue('scale', entry.scale);
    }
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.dataset.groupId && input.dataset.groupProp === 'rotation') {
    const group = (state.config.elementGroups || []).find(
      (entry) => entry.id === input.dataset.groupId,
    );
    if (!group) return;
    const angle = normalizeGroupRotation(input.value, 0);
    group.rotation = angle;
    if (input.value !== String(angle)) input.value = String(angle);
    const card = input.closest('.group-card');
    const valueNode = card?.querySelector(`[data-group-rotation-value="${group.id}"]`);
    if (valueNode) valueNode.textContent = `${Math.round(angle)}°`;
    card?.querySelectorAll('[data-action="group-rotation-preset"]').forEach((button) => {
      const active = Math.abs(angle - Number(button.dataset.value)) < 0.05;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    syncSegmentedControls(card);
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.dataset.groupId && input.dataset.groupProp === 'scale') {
    const group = (state.config.elementGroups || []).find(
      (entry) => entry.id === input.dataset.groupId,
    );
    if (!group) return;
    const scale = Math.min(100, Math.max(20, Number(input.value) || 100));
    group.scale = Math.round(scale * 10) / 10;
    input.classList.remove('is-out-of-range');
    const valueNode = input
      .closest('.group-card')
      ?.querySelector(`[data-group-scale-value="${group.id}"]`);
    if (valueNode) valueNode.textContent = `${group.scale}%`;
    if (!state.groupScaleDrag) updateGroupPositionUi(group.id, { updateInputs: true });
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.dataset.groupId && input.dataset.groupAxis) {
    const group = (state.config.elementGroups || []).find(
      (entry) => entry.id === input.dataset.groupId,
    );
    if (!group) return;
    if (input.value === '') return;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return;
    const isFrame = state.config.style === 'frame';
    const isDetached = state.config.style !== 'overlay' && group.detached === true;
    const frameYEnabled =
      isFrame &&
      !isDetached &&
      !isFrameGroupYLocked(group, findPreviewGroupBox(group.id));
    if (isFrame && !isDetached && input.dataset.groupAxis === 'y') {
      if (!frameYEnabled) return;
      group.frameY = clamp(value, 0, 100);
    } else {
      group[input.dataset.groupAxis] = clamp(value, 0, 100);
    }
    updateGroupPositionUi(group.id, { updateInputs: false });
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.dataset.config) {
    const path = input.dataset.config;
    const format = input.dataset.format || 'int';
    let value = Number(input.value);
    if (!Number.isFinite(value)) return;
    if (path === 'output.videoLongEdge') {
      value = Math.round(Math.min(7680, Math.max(240, value)));
      input.value = String(value);
    } else if (path === 'output.videoBitrate') {
      value = Math.min(100, Math.max(0.5, value));
    } else if (path === 'viewfinder.counter') {
      value = Math.max(0, Math.min(VIEWFINDER_COUNTER_MAX, Math.trunc(value)));
      input.value = String(value);
    } else if (path === 'viewfinder.buffer') {
      value = Math.max(0, Math.min(VIEWFINDER_BUFFER_MAX, Math.trunc(value)));
      input.value = String(value);
    }
    setConfigPath(state.config, path, value);
    input.classList.remove('is-out-of-range');
    const section = input.closest('.panel-section');
    const valueNode = section?.querySelector(`[data-value-for="${path}"]`);
    if (valueNode) valueNode.textContent = formatSettingValue(format, value);
    if (path === 'viewfinder.counter' || path === 'viewfinder.buffer') {
      const counterLabel = section?.querySelector('[data-viewfinder-counter-value]');
      if (counterLabel) counterLabel.textContent = formatViewfinderCounterDisplay(state.config);
    }
    if (path === 'paperOverlayStrength') {
      section?.querySelectorAll('.paper-overlay-color-row').forEach((row) => {
        row.hidden = value <= 0;
        row.classList.toggle('is-hidden', value <= 0);
      });
      if (state.config.inkFollowPaper !== false) {
        state.config.inkColor = autoInkForConfig(state.config);
        syncAutoInkUi();
      }
    }
    if (path === 'output.quality') {
      const current = getSelected();
      const isVideo = current?.kind === 'video';
      if (isVideo || state.config.output.format !== 'png') {
        const hint = section?.querySelector('.section-hint');
        if (hint) {
          const label = isVideo
            ? state.config.output.videoCodec === 'hevc'
              ? 'H.265'
              : 'H.264'
            : FORMATS[state.config.output.format].label;
          hint.textContent = `${label} · ${formatSettingValue('quality', value)}%`;
        }
      }
    } else if (path === 'output.videoBitrate') {
      const hint = section?.querySelector('.section-hint');
      if (hint) {
        const codec = state.config.output.videoCodec === 'hevc' ? 'H.265' : 'H.264';
        hint.textContent = `${codec} · ${videoResolutionLabel(
          state.config.output.videoResolution,
        )} · ${formatSettingValue('mbps', value)}`;
      }
    }
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    updateVideoOutputResolution();
    scheduleVideoOutputPlan();
    return;
  }

  if (input.dataset.customId) {
    const entry = (state.config.customTexts || []).find(
      (candidate) => candidate.id === input.dataset.customId,
    );
    if (!entry) return;
    const text = input.value.slice(0, 48);
    if (input.value !== text) input.value = text;
    updateDefinitionTextInLayouts(entry.id, text);
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.id === 'logoTextInput') {
    if (state.config.logo.autoMake === true) return;
    const text = input.value.slice(0, 40);
    if (input.value !== text) input.value = text;
    state.config.logo.text = text;
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.id === 'logoCustomColorInput') {
    const color = normalizeHex(input.value, '#B2492F').toUpperCase();
    state.config.logo.customColor = color;
    const code = input.closest('.custom-color-row')?.querySelector('code');
    if (code) code.textContent = color;
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.id === 'frameInnerLinerColor' || input.id === 'frameOuterLinerColor') {
    const key = input.id === 'frameInnerLinerColor' ? 'innerLinerColor' : 'outerLinerColor';
    const color = normalizeHex(input.value, '#000000').toUpperCase();
    state.config.frame[key] = color;
    const code = input.closest('.frame-liner-color-row')?.querySelector('code');
    if (code) code.textContent = color;
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.id === 'fontColorInput') {
    const color = normalizeHex(input.value, '#26231F').toUpperCase();
    state.config.inkColor = color;
    state.config.inkFollowPaper = false;
    const followInput = dom.inspectorContent.querySelector('#inkFollowPaperInput');
    if (followInput) followInput.checked = false;
    // Choosing a custom colour on the overlay switches it out of auto/light/dark.
    if (state.config.style === 'overlay') {
      state.config.overlay.tone = 'custom';
      const toneSeg = input.closest('.panel-section')?.querySelector('.seg .seg-btn.is-active');
      if (toneSeg) toneSeg.classList.remove('is-active');
    }
    const code = input.closest('.custom-color-row')?.querySelector('code');
    if (code) code.textContent = color;
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
    return;
  }

  if (input.id === 'paperColorInput') {
    const { paper, ink } = inkForPaper(input.value);
    state.config.paperPreset = 'custom';
    state.config.paperColor = paper;
    const code = input.closest('.custom-color-row')?.querySelector('code');
    if (code) code.textContent = paper;
    if (state.config.inkFollowPaper !== false) {
      state.config.inkColor = ink;
      // The automatic ink changed; keep the font colour swatch in sync.
      const fontColorInput = dom.inspectorContent.querySelector('#fontColorInput');
      if (fontColorInput) fontColorInput.value = ink.toLowerCase();
      const fontCode = dom.inspectorContent.querySelector('.font-color-row code');
      if (fontCode) fontCode.textContent = ink;
    }
    state.configVersion += 1;
    saveConfigSoon();
    schedulePreviewIfReady();
  }
}

function handleInspectorChange(event) {
  if (state.exporting) return;
  const input = event.target;
  if (!(input instanceof HTMLInputElement) && !(input instanceof HTMLSelectElement)) return;
  if (input instanceof HTMLInputElement && input.dataset.groupDetach) {
    setGroupDetached(input.dataset.groupDetach, input.checked);
    return;
  }
  if (input instanceof HTMLInputElement && input.id === 'inkFollowPaperInput') {
    const follow = input.checked;
    mutateConfig(
      (config) => {
        config.inkFollowPaper = follow;
        if (follow) config.inkColor = autoInkForConfig(config);
      },
      { rerender: true },
    );
    return;
  }
  if (
    input.id === 'paperColorInput' ||
    input.id === 'fontColorInput' ||
    input.id === 'logoCustomColorInput'
  ) {
    renderInspector();
    return;
  }
  if (input.id === 'logoColorFollowInput') {
    const follow = input.checked;
    mutateConfig(
      (config) => {
        config.logo.colorFollow = follow;
        if (!follow && !config.logo.color) {
          config.logo.color = normalizeHex(
            state.inspectorInk || config.inkColor,
            '#26231F',
          );
        }
      },
      { rerender: true },
    );
    return;
  }
  if (input.id === 'logoAutoMakeInput') {
    mutateConfig(
      (config) => {
        config.logo.autoMake = input.checked;
      },
      { rerender: true },
    );
    return;
  }
  if (input.id === 'logoTextInput') {
    refreshInspectorUnlessEditing();
    return;
  }
  const frameLinerOption = {
    frameInnerLiner: 'innerLiner',
    frameOuterLiner: 'outerLiner',
    frameOuterLinerShadow: 'outerLinerShadow',
    frameInnerLinerShadow: 'innerLinerShadow',
  }[input.id];
  if (frameLinerOption) {
    mutateConfig((config) => {
      config.frame[frameLinerOption] = input.checked;
    }, { rerender: true });
    return;
  }
  if (input.id === 'layoutNestedShadow') {
    mutateConfig((config) => {
      config.nestedShadow = input.checked;
    }, { rerender: true });
    return;
  }
  if (input.id === 'boardRatioInput') {
    applyBoardRatio(input.value);
    return;
  }
  if (input.id === 'keepExifInput' || input.id === 'keepGpsInput') {
    state.config.output[input.id === 'keepExifInput' ? 'keepExif' : 'keepGps'] = input.checked;
    state.configVersion += 1;
    saveConfigSoon();
  }
  if (input.id === 'maskOnlyInput') {
    state.config.output.maskOnly = input.checked;
    state.configVersion += 1;
    saveConfigNow();
    renderInspector();
    renderExportControls();
  }
  if (input.id === 'videoFixedAutoColorInput') {
    state.config.video.fixAutoColor = input.checked;
    state.configVersion += 1;
    saveConfigSoon();
  }
}

/* ------------------------------------------------------------------ */
/* Modal inputs (field picker + field style)                           */
/* ------------------------------------------------------------------ */

function handleModalInput(event) {
  if (state.exporting) return;
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  if (state.modal?.type === 'presets' && input.id === 'presetNameInput') {
    input.dataset.presetNameEdited = '1';
    lastPresetItemClick = { id: '', time: 0 };
    return;
  }

  if (state.modal?.type === 'affix-style' && input.id === 'affixSizeInput') {
    const target = affixStyleTargetFromModal();
    if (!target) return;
    const size = clampNumber(Number(input.value) / 100, 0.2, 5);
    setAffixStyleValue(target.fieldKey, target.side, { size });
    const label = dom.modalRoot.querySelector('[data-affix-size-value]');
    if (label) label.textContent = `${Math.round(size * 100)}%`;
    syncVerticalControls();
    return;
  }

  if (state.modal?.type === 'field-style' && input.id === 'dateSeparatorInput') {
    setDateSeparator(input.value, { fromInput: true });
    return;
  }

  if (state.modal?.type === 'field-style' && input.id === 'fieldContentInput') {
    const key = state.modal.key;
    const meta = getSelected()?.meta;
    if (!key || !meta) return;
    let value = input.value;
    if (key === 'shutter') {
      value = value.trim();
      if (!isValidShutterValue(value)) {
        syncShutterContentValidity(false);
        return;
      }
      if (input.value !== value) input.value = value;
      syncShutterContentValidity(true);
    }
    setFieldDataOverride(meta, key, value);
    syncFieldContentUi();
    syncVerticalControls();
    schedulePreviewIfReady();
    return;
  }

  if (
    state.modal?.type === 'field-style' &&
    (input.id === 'fieldPrefixInput' || input.id === 'fieldSuffixInput')
  ) {
    if (!state.modal.key) return;
    setFieldAffixValue(
      state.modal.key,
      input.id === 'fieldPrefixInput' ? 'prefix' : 'suffix',
      input.value,
    );
    syncVerticalControls();
    return;
  }

  if (input.id === 'addFieldSearch') {
    filterAddFieldRows(input.value);
    return;
  }

  if (state.modal?.type === 'separator-style' && input.dataset.separatorProp) {
    if (input.value === '') return;
    handleSeparatorStyleInput(input);
    return;
  }

  if (state.modal?.type === 'break-style' && input.dataset.breakProp) {
    if (input.value === '') return;
    handleBreakStyleInput(input);
    return;
  }

  if (state.modal?.type === 'field-style' && input.id === 'fieldOpacityInput') {
    const opacity = clampNumber(Number(input.value) / 100, 0, 1);
    setFieldStyleValue(state.modal.key, { opacity });
    const label = dom.modalRoot.querySelector('[data-field-opacity-value]');
    if (label) label.textContent = `${Math.round(opacity * 100)}%`;
    return;
  }

  if (state.modal?.type === 'field-style' && input.id === 'fieldVerticalInput') {
    const vertical = clampNumber(Number(input.value), 0, 100);
    setFieldStyleValue(state.modal.key, { vertical });
    syncVerticalUi('fieldVertical', vertical);
    return;
  }

  if (state.modal?.type === 'affix-style' && input.id === 'affixOpacityInput') {
    const target = affixStyleTargetFromModal();
    if (!target) return;
    const opacity = clampNumber(Number(input.value) / 100, 0, 1);
    setAffixStyleValue(target.fieldKey, target.side, { opacity });
    const label = dom.modalRoot.querySelector('[data-affix-opacity-value]');
    if (label) label.textContent = `${Math.round(opacity * 100)}%`;
    return;
  }

  if (state.modal?.type === 'affix-style' && input.id === 'affixVerticalInput') {
    const target = affixStyleTargetFromModal();
    if (!target) return;
    const vertical = clampNumber(Number(input.value), 0, 100);
    setAffixStyleValue(target.fieldKey, target.side, { vertical });
    syncVerticalUi('affixVertical', vertical);
    return;
  }

  const key = state.modal?.key;
  if (!key) return;

  if (input.id === 'fieldSizeInput') {
    const size = clampNumber(Number(input.value) / 100, 0.2, 5);
    setFieldStyleValue(key, { size });
    const label = dom.modalRoot.querySelector('[data-field-size-value]');
    if (label) label.textContent = `${Math.round(size * 100)}%`;
    syncVerticalControls();
    return;
  }

  if (input.id === 'fieldColorInput') {
    const color = normalizeHex(input.value, '#26231F').toUpperCase();
    setFieldStyleValue(key, { color, colorFollow: false });
    const code = dom.modalRoot.querySelector('[data-field-color-code]');
    if (code) code.textContent = color;
    const label = dom.modalRoot.querySelector('[data-field-color-mode]');
    if (label) label.textContent = color;
  }
}

function isModalConfigEditInput(input) {
  if (!(input instanceof HTMLInputElement)) return false;
  if (state.modal?.type === 'separator-style' && input.dataset.separatorProp) return true;
  if (state.modal?.type === 'break-style' && input.dataset.breakProp) return true;
  if (
    state.modal?.type === 'field-style' &&
    (input.id === 'dateSeparatorInput' ||
      input.id === 'fieldPrefixInput' ||
      input.id === 'fieldSuffixInput' ||
      input.id === 'fieldSizeInput' ||
      input.id === 'fieldOpacityInput' ||
      input.id === 'fieldVerticalInput')
  ) {
    return true;
  }
  if (
    state.modal?.type === 'affix-style' &&
    (input.id === 'affixSizeInput' ||
      input.id === 'affixOpacityInput' ||
      input.id === 'affixVerticalInput')
  ) {
    return true;
  }
  return false;
}

function handleModalFocusIn(event) {
  if (isModalConfigEditInput(event.target)) beginModalConfigEdit();
}

function handleModalFocusOut(event) {
  if (isModalConfigEditInput(event.target)) finishModalConfigEdit();
}

function handleModalChange(event) {
  if (state.exporting) return;
  if (isModalConfigEditInput(event.target)) {
    finishModalConfigEdit();
    return;
  }
  const input = event.target;
  if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return;
  if (state.modal?.type === 'field-style' && state.modal.key === 'date') {
    if (input.id === 'dateShowDateInput') {
      setDateDisplayPart('date', input.checked);
      return;
    }
    if (input.id === 'dateShowTimeInput') {
      setDateDisplayPart('time', input.checked);
      return;
    }
  }
  if (state.modal?.type === 'field-style' && state.modal.key === 'gps') {
    if (input instanceof HTMLInputElement && input.dataset.gpsCountry !== undefined) {
      updateGpsSettings({ showCountry: input.checked });
      renderInspector();
      refreshGpsFieldStyleModal();
      return;
    }
    if (input instanceof HTMLInputElement && input.dataset.gpsLevel !== undefined) {
      const level = input.dataset.gpsLevel;
      const current = normalizeGpsSettings(state.config.gps).levels;
      const levels = current.filter((entry) => entry !== level);
      if (input.checked && level) levels.push(level);
      updateGpsSettings({ levels });
      renderInspector();
      refreshGpsFieldStyleModal();
      return;
    }
  }
  if (state.modal?.type === 'field-style' && input.id === 'fieldContentInput') {
    if (state.config.modelBrandAuto === true && state.modal.key === 'model') {
      const content = fieldContentSettings('model', getSelected()?.meta || null, state.config);
      setFieldContentInputValue(content.data);
      syncFieldContentUi();
    }
    return;
  }
  if (
    state.modal?.type === 'affix-style' &&
    (input.id === 'affixFontFollow' ||
      input.id === 'affixColorFollow' ||
      input.id === 'affixSizeFollow' ||
      input.id === 'affixOpacityFollow')
  ) {
    const target = affixStyleTargetFromModal();
    if (!target) return;
    if (input.id === 'affixFontFollow') {
      if (input.checked) {
        setAffixStyleValue(target.fieldKey, target.side, { fontFollow: true });
      } else {
        setAffixStyleValue(target.fieldKey, target.side, {
          fontFollow: false,
          font: currentFieldFontValue(target.fieldKey),
        });
      }
    } else if (input.id === 'affixSizeFollow') {
      if (input.checked) {
        setAffixStyleValue(target.fieldKey, target.side, { size: undefined });
      } else {
        const data = styleValueForModal(target.fieldKey);
        setAffixStyleValue(target.fieldKey, target.side, { size: data.style.size });
      }
    } else if (input.id === 'affixOpacityFollow') {
      if (input.checked) {
        setAffixStyleValue(target.fieldKey, target.side, { opacity: undefined });
      } else {
        const data = styleValueForModal(target.fieldKey);
        setAffixStyleValue(target.fieldKey, target.side, {
          opacity: data.style.opacity,
        });
      }
    } else if (input.checked) {
      setAffixStyleValue(target.fieldKey, target.side, { colorFollow: true });
    } else {
      const data = styleValueForModal(target.fieldKey);
      const color =
        data.style.colorFollow === false && data.style.color
          ? data.style.color
          : data.globalInk;
      setAffixStyleValue(target.fieldKey, target.side, {
        colorFollow: false,
        color,
      });
    }
    openAffixStyleModal(target.fieldKey, target.side, { replace: true });
    return;
  }
  if (input.id === 'fieldFontFollow' && state.modal?.key) {
    const key = state.modal.key;
    if (input.checked) {
      setFieldStyleValue(key, { fontFollow: true });
    } else {
      const current = state.config.fieldStyles?.[key] || {};
      const fallback = current.font || state.config.typography?.fontId || 'mixed';
      setFieldStyleValue(key, { fontFollow: false, font: fallback });
      void loadCurrentFieldFont();
    }
    syncFieldFontUi();
    return;
  }
  if (input.id === 'fieldColorFollow' && state.modal?.key) {
    const colorInput = dom.modalRoot.querySelector('#fieldColorInput');
    const patch = { colorFollow: input.checked };
    // Switching to an independent colour should store an explicit value even
    // before the user opens the picker, so the choice survives a reload.
    if (!input.checked) {
      patch.color = normalizeHex(colorInput?.dataset.colorCurrent, '#26231F').toUpperCase();
    }
    setFieldStyleValue(state.modal.key, patch);
    syncFieldFollowUi();
  }
}

/* ------------------------------------------------------------------ */
/* Drag positioning                                                    */
/* ------------------------------------------------------------------ */

function clearTokenDropTarget() {
  dom.inspectorContent
    .querySelectorAll('.group-card.is-drop-target, .group-token.is-drop-before, .group-token.is-drop-after')
    .forEach((node) => {
      node.classList.remove('is-drop-target', 'is-drop-before', 'is-drop-after');
    });
}

function endTokenDrag(commit) {
  const drag = state.tokenDrag;
  if (!drag) return;
  if (drag.scrollRaf) cancelAnimationFrame(drag.scrollRaf);
  clearTokenDropTarget();
  if (drag.ghost) drag.ghost.remove();
  const sourceChip = Array.from(dom.inspectorContent.querySelectorAll('.group-token')).find(
    (node) => node.dataset.groupId === drag.sourceGroupId && node.dataset.tokenId === drag.tokenId,
  );
  if (sourceChip) sourceChip.classList.remove('is-dragging');
  dom.inspectorContent.classList.remove('is-token-dragging');
  document.body.classList.remove('is-token-dragging');
  state.tokenDrag = null;
  if (!commit || !drag.targetGroupId) return;
  if (drag.targetGroupId === drag.sourceGroupId && !drag.referenceTokenId && drag.position !== 'end') return;
  mutateConfig(
    (config) => {
      const groups = config.elementGroups || [];
      const source = groups.find((group) => group.id === drag.sourceGroupId);
      const target = groups.find((group) => group.id === drag.targetGroupId);
      if (!source || !target) return;
      const sourceIndex = source.tokens.findIndex((token) => token.id === drag.tokenId);
      if (sourceIndex < 0) return;
      const [token] = source.tokens.splice(sourceIndex, 1);
      // Moving an element to another group leaves its old neighbouring
      // separator behind. Drop one of them so the source group stays tidy.
      if (token.type === 'element' && drag.sourceGroupId !== drag.targetGroupId) {
        if (source.tokens[sourceIndex]?.type === 'separator') {
          source.tokens.splice(sourceIndex, 1);
        } else if (source.tokens[sourceIndex - 1]?.type === 'separator') {
          source.tokens.splice(sourceIndex - 1, 1);
        }
      }
      let insertionIndex = target.tokens.length;
      if (drag.referenceTokenId) {
        const referenceIndex = target.tokens.findIndex((entry) => entry.id === drag.referenceTokenId);
        if (referenceIndex >= 0) {
          insertionIndex = referenceIndex + (drag.position === 'after' ? 1 : 0);
        }
      }
      target.tokens.splice(insertionIndex, 0, token);
    },
    { rerender: true },
  );
}

function clearLayoutDragUi() {
  const drag = state.layoutDrag;
  if (!drag) return;
  if (drag.scrollRaf) cancelAnimationFrame(drag.scrollRaf);
  drag.ghost?.remove();
  drag.card?.classList.remove('is-layout-dragging');
  state.layoutDrag = null;
}

function layoutDragScrollTick() {
  const drag = state.layoutDrag;
  if (!drag) return;
  const scroller = drag.list.closest('.inspector-scroll');
  if (scroller) {
    const rect = scroller.getBoundingClientRect();
    const edge = 55;
    const maxSpeed = 16;
    let delta = 0;
    if (drag.lastClientY < rect.top + edge) {
      delta = -Math.ceil(((rect.top + edge - drag.lastClientY) / edge) * maxSpeed);
    } else if (drag.lastClientY > rect.bottom - edge) {
      delta = Math.ceil(((drag.lastClientY - (rect.bottom - edge)) / edge) * maxSpeed);
    }
    if (delta) {
      const before = scroller.scrollTop;
      scroller.scrollTop += delta;
      if (scroller.scrollTop !== before) {
        const reference = layoutDropReference(drag.list, drag.card, drag.lastClientY);
        if (reference) {
          if (drag.card.nextElementSibling !== reference) {
            drag.list.insertBefore(drag.card, reference);
          }
        } else if (drag.list.lastElementChild !== drag.card) {
          drag.list.appendChild(drag.card);
        }
      }
    }
  }
  drag.scrollRaf = requestAnimationFrame(layoutDragScrollTick);
}

function layoutDropReference(list, card, clientY) {
  const siblings = Array.from(list.querySelectorAll('.multi-layout-card')).filter(
    (node) => node !== card,
  );
  for (const sibling of siblings) {
    const rect = sibling.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) return sibling;
  }
  return null;
}

function handleLayoutDragStart(event) {
  if (state.exporting || state.config.layoutMode !== 'multi' || state.config.activeLayoutId) {
    return;
  }
  const handle = event.target.closest?.('[data-layout-drag-handle]');
  if (!handle) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const card = handle.closest('[data-layout-card]');
  const list = handle.closest('[data-layout-list]');
  if (!card || !list) return;
  const rect = card.getBoundingClientRect();
  const ghost = card.cloneNode(true);
  ghost.classList.add('layout-drag-ghost');
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  ghost.style.left = `${rect.left}px`;
  ghost.style.top = `${rect.top}px`;
  document.body.appendChild(ghost);
  card.classList.add('is-layout-dragging');
  state.layoutDrag = {
    pointerId: event.pointerId,
    card,
    list,
    ghost,
    offsetY: event.clientY - rect.top,
    lastClientY: event.clientY,
    scrollRaf: 0,
  };
  state.layoutDrag.scrollRaf = requestAnimationFrame(layoutDragScrollTick);
  try {
    handle.setPointerCapture(event.pointerId);
  } catch {
    /* pointer capture is not required for window-level move events */
  }
  event.preventDefault();
}

function handleLayoutDragMove(event) {
  const drag = state.layoutDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  drag.lastClientY = event.clientY;
  drag.ghost.style.top = `${event.clientY - drag.offsetY}px`;
  const reference = layoutDropReference(drag.list, drag.card, event.clientY);
  if (reference) {
    if (drag.card.nextElementSibling !== reference) {
      drag.list.insertBefore(drag.card, reference);
    }
  } else if (drag.list.lastElementChild !== drag.card) {
    drag.list.appendChild(drag.card);
  }
  event.preventDefault();
}

function handleLayoutDragEnd(event) {
  const drag = state.layoutDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  const domIds = Array.from(drag.list.querySelectorAll('.multi-layout-card'))
    .map((node) => node.dataset.layoutCard)
    .filter(Boolean);
  const ids = domIds.reverse();
  clearLayoutDragUi();
  if (ids.length !== state.config.multiLayouts.length) return;
  const byId = new Map(state.config.multiLayouts.map((layer) => [layer.id, layer]));
  const next = ids.map((id) => byId.get(id)).filter(Boolean);
  if (next.length !== state.config.multiLayouts.length) return;
  if (next.every((layer, index) => layer === state.config.multiLayouts[index])) return;
  state.config.multiLayouts = next;
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
}

function handleTokenDragStart(event) {
  if (state.exporting) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const handle = event.target.closest?.('[data-token-handle]');
  if (!handle) return;
  const chip = handle.closest('.group-token');
  if (!chip) return;
  const groupId = chip.dataset.groupId;
  const tokenId = chip.dataset.tokenId;
  if (!groupId || !tokenId) return;
  const ghost = chip.cloneNode(true);
  ghost.classList.add('group-token-ghost');
  ghost.removeAttribute('data-token-handle');
  ghost.querySelectorAll('[data-token-handle]').forEach((node) => node.removeAttribute('data-token-handle'));
  document.body.appendChild(ghost);
  chip.classList.add('is-dragging');
  dom.inspectorContent.classList.add('is-token-dragging');
  document.body.classList.add('is-token-dragging');
  state.tokenDrag = {
    pointerId: event.pointerId,
    sourceGroupId: groupId,
    tokenId,
    ghost,
    targetGroupId: null,
    referenceTokenId: null,
    position: null,
    lastX: event.clientX,
    lastY: event.clientY,
    scrollRaf: 0,
  };
  state.tokenDrag.scrollRaf = requestAnimationFrame(tokenDragScrollTick);
  moveTokenGhost(event);
  event.preventDefault();
}

function moveTokenGhost(event) {
  const drag = state.tokenDrag;
  if (!drag?.ghost) return;
  drag.ghost.style.transform = `translate(${Math.round(event.clientX + 10)}px, ${Math.round(event.clientY - 16)}px)`;
}

function updateTokenDropTargetAt(clientX, clientY) {
  const drag = state.tokenDrag;
  if (!drag) return;
  const element = document.elementFromPoint(clientX, clientY);
  const groupCard = element?.closest('.group-card');
  const tokensContainer = element?.closest('.group-tokens');
  if (!groupCard || !tokensContainer || !groupCard.contains(tokensContainer)) {
    drag.targetGroupId = null;
    drag.referenceTokenId = null;
    drag.position = null;
    clearTokenDropTarget();
    return;
  }
  const tokenEl = element.closest('.group-token');
  const targetGroupId = groupCard.dataset.groupCard;
  let referenceTokenId = null;
  let position = 'end';
  if (tokenEl && tokenEl.dataset.tokenId === drag.tokenId) {
    drag.targetGroupId = null;
    drag.referenceTokenId = null;
    drag.position = null;
    clearTokenDropTarget();
    return;
  }
  if (tokenEl) {
    referenceTokenId = tokenEl.dataset.tokenId || null;
    const rect = tokenEl.getBoundingClientRect();
    position = clientX < rect.left + rect.width / 2 ? 'before' : 'after';
  }
  drag.targetGroupId = targetGroupId;
  drag.referenceTokenId = referenceTokenId;
  drag.position = position;
  clearTokenDropTarget();
  groupCard.classList.add('is-drop-target');
  if (tokenEl) tokenEl.classList.add(position === 'before' ? 'is-drop-before' : 'is-drop-after');
}

function tokenDragScrollTick() {
  const drag = state.tokenDrag;
  if (!drag) return;
  const scroller = dom.inspectorContent.querySelector('.inspector-scroll');
  if (scroller) {
    const rect = scroller.getBoundingClientRect();
    const edge = 58;
    const maxSpeed = 18;
    let delta = 0;
    if (drag.lastY < rect.top + edge) {
      delta = -Math.ceil(((rect.top + edge - drag.lastY) / edge) * maxSpeed);
    } else if (drag.lastY > rect.bottom - edge) {
      delta = Math.ceil(((drag.lastY - (rect.bottom - edge)) / edge) * maxSpeed);
    }
    if (delta) {
      const before = scroller.scrollTop;
      scroller.scrollTop += Math.max(-maxSpeed, Math.min(maxSpeed, delta));
      if (scroller.scrollTop !== before) {
        updateTokenDropTargetAt(drag.lastX, drag.lastY);
      }
    }
  }
  drag.scrollRaf = requestAnimationFrame(tokenDragScrollTick);
}

function handleTokenDragMove(event) {
  const drag = state.tokenDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  event.preventDefault();
  drag.lastX = event.clientX;
  drag.lastY = event.clientY;
  moveTokenGhost(event);
  updateTokenDropTargetAt(event.clientX, event.clientY);
}

function handleTokenDragEnd(event) {
  const drag = state.tokenDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  endTokenDrag(event.type !== 'pointercancel');
}

function eventToCanvasPoint(event) {
  const preview = state.preview;
  const rect = dom.previewCanvas.getBoundingClientRect();
  if (!preview || !rect.width || !rect.height) return null;
  let x = ((event.clientX - rect.left) / rect.width) * preview.canvasW;
  let y = ((event.clientY - rect.top) / rect.height) * preview.canvasH;
  if (preview.isMulti && Array.isArray(preview.outerToActive)) {
    for (const step of preview.outerToActive) {
      if (step.style === 'overlay') continue;
      const scaleX = step.photo.w / Math.max(1, step.innerW);
      const scaleY = step.photo.h / Math.max(1, step.innerH);
      x = (x - step.photo.x) / Math.max(0.0001, scaleX);
      y = (y - step.photo.y) / Math.max(0.0001, scaleY);
    }
  }
  const activeW = preview.isMulti && preview.comp ? preview.comp.canvasW : preview.canvasW;
  const activeH = preview.isMulti && preview.comp ? preview.comp.canvasH : preview.canvasH;
  return {
    x: clamp(x, 0, activeW),
    y: clamp(y, 0, activeH),
  };
}

function handleDragStart(event) {
  if (state.exporting) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const item = getSelected();
  const preview = state.preview;
  const canDragGroup =
    !state.compare &&
    !(state.config.style === 'frame' && state.config.fixed?.enabled) &&
    Boolean(
      item &&
      item.status === 'ready' &&
      preview &&
      preview.itemId === item.id &&
      preview.layout,
    ) &&
    (state.config.layoutMode !== 'multi' || preview.dragEnabled === true);
  if (!canDragGroup) {
    startStagePan(event);
    return;
  }
  const point = eventToCanvasPoint(event);
  if (!point) {
    startStagePan(event);
    return;
  }

  const layout = preview.layout;
  const groupBoxes = Array.isArray(layout.groups) ? layout.groups : [];
  if (!groupBoxes.length) {
    startStagePan(event);
    return;
  }
  const rect = dom.previewCanvas.getBoundingClientRect();
  const logicalPerPixel = preview.canvasW / Math.max(1, rect.width);
  const hitPad = 14 * logicalPerPixel;

  let target = null;
  let targetLocal = null;
  for (let index = groupBoxes.length - 1; index >= 0; index -= 1) {
    const box = groupBoxes[index];
    if (box.hidden === true) continue;
    if (box.placementMode === 'band' && box.upright !== true) {
      const boxComp = box.comp || preview.comp;
      const local = canvasToBandLocal(boxComp, point.x, point.y);
      if (
        local.u >= box.x - hitPad &&
        local.u <= box.x + box.w + hitPad &&
        local.v >= box.y - hitPad &&
        local.v <= box.y + box.h + hitPad
      ) {
        target = box;
        targetLocal = local;
        break;
      }
    } else {
      const rect = box.canvas || box;
      if (
        point.x >= rect.x - hitPad &&
        point.x <= rect.x + rect.w + hitPad &&
        point.y >= rect.y - hitPad &&
        point.y <= rect.y + rect.h + hitPad
      ) {
        target = box;
        targetLocal = point;
        break;
      }
    }
  }
  if (!target || !targetLocal) {
    startStagePan(event);
    return;
  }
  const group = (state.config.elementGroups || []).find((entry) => entry.id === target.id);
  if (!group) {
    startStagePan(event);
    return;
  }

  const uprightMode = target.upright === true;
  const canvasMode = target.placementMode !== 'band' || uprightMode;
  const isFrame = state.config.style === 'frame';
  const isDetached = state.config.style !== 'overlay' && group.detached === true;
  const frameYEnabled = isFrame && !isDetached && !isFrameGroupYLocked(group, target);
  const targetSlackU = Number(target.slackU);
  const targetSlackV = Number(target.slackV);
  state.drag = {
    pointerId: event.pointerId,
    type: 'group',
    groupId: group.id,
    canvasMode,
    uprightMode,
    bandRotation: target.bandRotation || null,
    startU: targetLocal.u,
    startV: targetLocal.v,
    startCanvasX: point.x,
    startCanvasY: point.y,
    startX: Number(group.x) || 0,
    startY:
      state.config.style === 'frame' && !group.detached
        ? frameYEnabled
          ? Number(group.frameY) || 0
          : 50
        : Number(group.y) || 0,
    frameYEnabled,
    slackU: Number.isFinite(targetSlackU)
      ? Math.max(0, targetSlackU)
      : canvasMode
        ? 0
        : Math.max(0, (target.availU ?? layout.availU) - target.w),
    slackV: Number.isFinite(targetSlackV)
      ? Math.max(0, targetSlackV)
      : canvasMode
        ? 0
        : Math.max(0, (target.availV ?? layout.availV) - target.h),
    comp: target.comp || preview.comp,
    canvas: dom.previewCanvas,
  };
  try {
    dom.previewCanvas.setPointerCapture(event.pointerId);
  } catch {
    /* pointer capture is a convenience, not a requirement */
  }
  dom.stageViewport.classList.add('is-drag-active');
  event.preventDefault();
}

function handleDragMove(event) {
  const pan = state.pan;
  if (pan) {
    if (event.pointerId !== pan.pointerId) return;
    try {
      if (!pan.canvas.hasPointerCapture?.(event.pointerId)) {
        pan.canvas.setPointerCapture(event.pointerId);
      }
    } catch {
      /* pointer capture is a convenience, not a requirement */
    }
    const viewport = dom.stageViewport;
    viewport.scrollLeft = pan.startLeft - (event.clientX - pan.startX);
    viewport.scrollTop = pan.startTop - (event.clientY - pan.startY);
    event.preventDefault();
    return;
  }
  const drag = state.drag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  // Canvas redraws reset the backing store on every move. Re-acquire capture
  // if the browser dropped it so the drag survives all the way to pointerup.
  try {
    if (!drag.canvas.hasPointerCapture?.(event.pointerId)) {
      drag.canvas.setPointerCapture(event.pointerId);
    }
  } catch {
    /* pointer capture is a convenience, not a requirement */
  }
  const point = eventToCanvasPoint(event);
  if (!point) return;
  const local = canvasToBandLocal(drag.comp, point.x, point.y);
  if (drag.type !== 'group') return;
  const group = (state.config.elementGroups || []).find((entry) => entry.id === drag.groupId);
  if (!group) return;

  const isFrame = state.config.style === 'frame';
  let deltaU = drag.canvasMode ? point.x - drag.startCanvasX : local.u - drag.startU;
  let deltaV = drag.canvasMode ? point.y - drag.startCanvasY : local.v - drag.startV;
  if (drag.uprightMode) {
    if (drag.bandRotation === 'left') {
      const originalU = deltaU;
      deltaU = -deltaV;
      deltaV = originalU;
    } else if (drag.bandRotation === 'right') {
      const originalU = deltaU;
      deltaU = deltaV;
      deltaV = -originalU;
    }
  }
  const nextX =
    drag.slackU > 0.01
      ? clamp(drag.startX + (deltaU / drag.slackU) * 100, 0, 100)
      : drag.startX;
  const frameYEnabled = drag.frameYEnabled === true;
  const nextY =
    drag.canvasMode && !drag.uprightMode
      ? drag.slackV > 0.01
        ? clamp(drag.startY + (deltaV / drag.slackV) * 100, 0, 100)
        : drag.startY
      : isFrame && !frameYEnabled
        ? drag.startY
        : drag.slackV > 0.01
          ? clamp(drag.startY + (deltaV / drag.slackV) * 100, 0, 100)
          : drag.startY;
  const roundedX = Math.round(nextX * 10) / 10;
  const roundedY = Math.round(nextY * 10) / 10;
  const currentY = drag.canvasMode && !drag.uprightMode
    ? Number(group.y) || 0
    : isFrame
      ? frameYEnabled
        ? Number(group.frameY) || 0
        : drag.startY
      : Number(group.y) || 0;
  if (Math.abs(roundedX - (Number(group.x) || 0)) < 0.05 && Math.abs(roundedY - currentY) < 0.05) {
    return;
  }
  group.x = roundedX;
  if (drag.canvasMode && !drag.uprightMode) {
    group.y = roundedY;
  } else if (!isFrame) {
    group.y = roundedY;
  } else if (frameYEnabled) {
    group.frameY = roundedY;
  }
  state.configVersion += 1;
  saveConfigSoon();
  updateGroupPositionUi(group.id);
  schedulePreviewIfReady();
  event.preventDefault();
}

function handleDragEnd(event) {
  const pan = state.pan;
  if (pan) {
    if (event.pointerId !== undefined && event.pointerId !== pan.pointerId) return;
    try {
      pan.canvas.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    state.pan = null;
    dom.stageViewport.classList.remove('is-pan-active');
    return;
  }
  const drag = state.drag;
  if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
  try {
    drag.canvas.releasePointerCapture(event.pointerId);
  } catch {
    /* ignore */
  }
  state.drag = null;
  dom.stageViewport.classList.remove('is-drag-active');
  saveConfigNow();
}

/* ------------------------------------------------------------------ */
/* Saved watermark presets                                             */
/* ------------------------------------------------------------------ */

let lastPresetItemClick = { id: '', time: 0 };

function fillPresetNameFromRow(presetItem) {
  if (state.modal?.type !== 'presets') return;
  const input = dom.modalRoot.querySelector('#presetNameInput');
  if (!input) return;
  const id = presetItem.dataset.presetId || '';
  const name = presetItem.dataset.presetName || '';
  if (!id || !name) return;
  const now = Date.now();
  const isDoubleClick =
    lastPresetItemClick.id === id && now - lastPresetItemClick.time <= 400;
  lastPresetItemClick = { id, time: now };
  if (!isDoubleClick && input.dataset.presetNameEdited === '1') return;
  input.value = name;
}

function forceFillPresetNameFromRow(presetItem) {
  if (state.modal?.type !== 'presets') return;
  const input = dom.modalRoot.querySelector('#presetNameInput');
  const name = presetItem.dataset.presetName || '';
  if (!input || !name) return;
  lastPresetItemClick = { id: '', time: 0 };
  input.value = name;
}

function renderPresetModal() {
  lastPresetItemClick = { id: '', time: 0 };
  const html = buildPresetsModalHtml({ presets: state.userPresets });
  if (state.modal?.type === 'presets') {
    replaceTopModal(html, { type: 'presets' });
  } else {
    openModal(html, { type: 'presets' });
  }
}

async function openPresetsModal() {
  if (state.exporting) return;
  try {
    await ensureBuiltInPresetsSeeded();
    state.userPresets = await loadUserPresets();
  } catch {
    /* keep whatever is already in memory */
  }
  renderPresetModal();
}

const PRESET_ID_PATTERN = /^[A-Za-z0-9_-]{3,90}$/;

function newPresetId() {
  const now = Date.now();
  return `preset-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function configUsesUploadLogo(config) {
  const usesUpload = (layer) => layer?.logo?.mode === 'upload';
  return (
    usesUpload(config) ||
    usesUpload(config?.singleLayout) ||
    (Array.isArray(config?.multiLayouts) ? config.multiLayouts : []).some(usesUpload)
  );
}

function currentLogoAsset() {
  if (!state.userLogo?.dataUrl) return null;
  const aspect = Number(state.userLogo.aspect);
  if (!Number.isFinite(aspect) || aspect <= 0) return null;
  return {
    dataUrl: state.userLogo.dataUrl,
    aspect,
    name: state.userLogo.name || '自定义标识',
    kind: state.userLogo.kind || 'image',
  };
}

/**
 * Captures the current template. Automatic modes stay automatic: resolved
 * logo brands, accent colours and overlay ink are never written into the
 * preset; only mode flags and explicit choices (such as accent slot) are.
 */
function snapshotPresetConfig() {
  syncLayoutWorkspace(state.config);
  const raw = JSON.parse(JSON.stringify(state.config));
  if (raw.layoutMode === 'multi') raw.activeLayoutId = null;
  const snapshot = mergeConfig(raw);
  if (snapshot.logo?.mode === 'auto') snapshot.logo.brand = null;
  return snapshot;
}

async function saveCurrentPreset() {
  if (state.exporting || !state.modal || state.modal.type !== 'presets') return;
  const input = dom.modalRoot.querySelector('#presetNameInput');
  const name = String(input?.value || '').trim().slice(0, 40);
  if (!name) {
    showToast('请先给预设起个名字', 'info');
    input?.focus();
    return;
  }
  const existing = state.userPresets.find(
    (preset) => preset.name.trim().toLowerCase() === name.toLowerCase(),
  );
  const now = Date.now();
  const config = snapshotPresetConfig();
  const logoAsset = configUsesUploadLogo(state.config) ? currentLogoAsset() : null;
  const record = {
    id: existing?.id || newPresetId(),
    name,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    config,
    ...(logoAsset ? { logoAsset } : {}),
  };
  const modalStillOpen = state.modal?.type === 'presets';
  const saved = await saveUserPreset(record);
  if (!saved) {
    showToast('无法保存预设：存储不可用或空间不足', 'error', 4800);
    return;
  }
  state.userPresets = [
    record,
    ...state.userPresets.filter((preset) => preset.id !== record.id),
  ].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  showToast(existing ? `已更新预设「${name}」` : `已保存预设「${name}」`, 'success');
  if (modalStillOpen && state.modal?.type === 'presets') renderPresetModal();
}

function applyPreset(id) {
  const preset = state.userPresets.find((candidate) => candidate.id === id);
  if (!preset) return;
  state.boardSwitchBackup = null;
  closeModal();
  state.config = mergeConfig(preset.config);
  if (preset.logoAsset && configUsesUploadLogo(state.config)) {
    installUserLogoAsset(preset.logoAsset);
  }
  if (state.config.layoutMode === 'multi' && state.config.activeLayoutId) {
    leaveLayoutEdit(state.config);
  }
  state.mobileTab = 'layout';
  state.configVersion += 1;
  state.drag = null;
  state.compare = false;
  dom.compareBtn.setAttribute('aria-pressed', 'false');
  saveConfigNow();
  renderInspector();
  syncDragUi();
  schedulePreviewIfReady();
  showToast(`已套用预设「${preset.name}」`, 'success');
}

async function deletePreset(id) {
  const preset = state.userPresets.find((candidate) => candidate.id === id);
  if (!preset) return;
  const modalStillOpen = state.modal?.type === 'presets';
  const removed = await deleteUserPreset(id);
  if (!removed) {
    showToast('删除预设失败，请稍后再试', 'error');
    return;
  }
  state.userPresets = state.userPresets.filter((candidate) => candidate.id !== id);
  showToast(`已删除预设「${preset.name}」`, 'success');
  if (modalStillOpen && state.modal?.type === 'presets') renderPresetModal();
}

async function exportUserPreset(id) {
  if (state.exporting) return;
  const preset = state.userPresets.find((candidate) => candidate.id === id);
  if (!preset) {
    showToast('找不到这个预设', 'info', 3000);
    return;
  }
  stopShutterBurst();
  playShutterSound();
  const exportStartedAt = performance.now();
  let destination;
  try {
    destination = await prepareExportDestination();
  } catch (error) {
    console.error('准备导出失败', error);
    showToast(`导出失败：${error.message || '请重试'}`, 'error', 4800);
    return;
  }
  const destinationMs = performance.now() - exportStartedAt;
  if (destination.type === 'cancelled') {
    showToast('已取消导出', 'info', 2400);
    return;
  }
  state.exporting = true;
  try {
    const exportPreset = { ...preset };
    if (!exportPreset.logoAsset && configUsesUploadLogo(exportPreset.config)) {
      const asset = currentLogoAsset();
      if (asset) exportPreset.logoAsset = asset;
    }
    const payload = {
      format: 'versomark-presets',
      formatVersion: 1,
      app: 'VersoMark',
      exportedAt: new Date().toISOString(),
      presets: [exportPreset],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const filename = `${safePresetFilename(preset.name)}-${stampForFile()}.json`;
    const saveStartedAt = performance.now();
    const result = await triggerDownload(blob, filename, destination);
    const saveMs = performance.now() - saveStartedAt;
    showToast(
      result.status === 'folder'
        ? `预设「${preset.name}」已保存到「${result.folderName}」`
        : `已导出预设「${preset.name}」`,
      'success',
      4200,
    );
    showExportTiming(performance.now() - exportStartedAt, { destinationMs, saveMs });
  } catch (error) {
    console.error('导出预设失败', error);
    showToast(`导出预设失败：${error.message || '请重试'}`, 'error', 4800);
  } finally {
    state.exporting = false;
  }
}

function presetRecordsFromPayload(payload) {
  return Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.presets)
      ? payload.presets
      : payload?.name && payload?.config
        ? [payload]
        : null;
}

async function importUserPresetsFromFiles(files) {
  if (state.exporting) return;
  const fileList = Array.from(files || []).filter(Boolean);
  if (!fileList.length) return;

  const current = await loadUserPresets();
  const byName = new Map(current.map((preset) => [preset.name.trim().toLowerCase(), preset]));
  const usedIds = new Set(current.map((preset) => preset.id));
  const now = Date.now();
  let added = 0;
  let updated = 0;
  let skipped = 0;
  let invalidFiles = 0;

  for (const file of fileList) {
    let payload;
    try {
      payload = JSON.parse(await file.text());
    } catch (error) {
      console.warn(`无法读取预设文件：${file.name || '未命名文件'}`, error);
      invalidFiles += 1;
      continue;
    }
    const records = presetRecordsFromPayload(payload);
    if (!records) {
      invalidFiles += 1;
      continue;
    }
    for (const raw of records) {
      if (!raw || typeof raw !== 'object' || !raw.config || typeof raw.config !== 'object') {
        skipped += 1;
        continue;
      }
      const name = String(raw.name || '').trim().slice(0, 40);
      if (!name) {
        skipped += 1;
        continue;
      }
      const config = mergeConfig(raw.config);
      if (config.logo?.mode === 'auto') config.logo.brand = null;
      const existing = byName.get(name.toLowerCase());
      let id = existing?.id || String(raw.id || '');
      if (!PRESET_ID_PATTERN.test(id) || (!existing && usedIds.has(id))) {
        do {
          id = newPresetId();
        } while (usedIds.has(id));
      }
      const record = {
        id,
        name,
        createdAt: existing?.createdAt || Number(raw.createdAt) || now,
        updatedAt: now,
        config,
        ...(raw.logoAsset ? { logoAsset: raw.logoAsset } : {}),
      };
      const saved = await saveUserPreset(record);
      if (!saved) {
        skipped += 1;
        continue;
      }
      usedIds.add(id);
      byName.set(name.toLowerCase(), record);
      if (existing) updated += 1;
      else added += 1;
    }
  }

  state.userPresets = await loadUserPresets();
  if (state.modal?.type === 'presets') renderPresetModal();
  const parts = [];
  if (added) parts.push(`新增 ${added} 个`);
  if (updated) parts.push(`更新 ${updated} 个`);
  if (skipped) parts.push(`跳过 ${skipped} 个`);
  if (invalidFiles) parts.push(`${invalidFiles} 个文件无法读取`);
  if (!added && !updated) {
    showToast(
      invalidFiles
        ? `没有导入预设：${invalidFiles} 个文件无法读取`
        : skipped
          ? '没有可导入的有效预设'
          : '没有可导入的预设',
      invalidFiles ? 'error' : 'info',
      4200,
    );
    return;
  }
  showToast(`预设导入完成：${parts.join('，')}`, 'success', 4800);
}

/* ------------------------------------------------------------------ */
/* Modals                                                              */
/* ------------------------------------------------------------------ */

function createModalElement(html) {
  const template = document.createElement('template');
  template.innerHTML = String(html || '').trim();
  return template.content.firstElementChild;
}

function syncModalStackState() {
  state.modal = state.modalStack[state.modalStack.length - 1] || null;
  state.modalStack.forEach((entry, index) => {
    const top = index === state.modalStack.length - 1;
    if (entry.element) {
      if ('inert' in entry.element) entry.element.inert = !top;
      entry.element.setAttribute('aria-hidden', String(!top));
    }
  });
}

function focusModalLayer(modal) {
  const focusTarget =
    modal.element.querySelector('[data-autofocus]') ||
    modal.element.querySelector('.modal button');
  focusTarget?.focus({ preventScroll: true });
}

function openModal(html, options = {}) {
  if (state.customMenu) closeCustomMenu();
  const previousFocus = document.activeElement;
  const element = createModalElement(html);
  if (!element) return;
  dom.modalRoot.appendChild(element);
  syncSegmentedControls(element);
  const entry = {
    element,
    focusReturn: previousFocus instanceof HTMLElement ? previousFocus : null,
    type: options.type || null,
    key: options.key || null,
    confirm: typeof options.confirm === 'function' ? options.confirm : null,
    onClose: typeof options.onClose === 'function' ? options.onClose : null,
  };
  state.modalStack.push(entry);
  syncModalStackState();
  focusModalLayer(entry);
}

function replaceTopModal(html, options = {}) {
  if (!state.modal) {
    openModal(html, options);
    return;
  }
  const entry = state.modal;
  const scrollTops = Array.from(entry.element.querySelectorAll('.modal-body')).map(
    (node) => node.scrollTop,
  );
  const element = createModalElement(html);
  if (!element) return;
  // Replacing an open modal's content must not replay its entrance
  // animation; otherwise a toast followed by a list refresh makes the
  // whole dialog blink out and back in.
  element.classList.add('is-replacing');
  entry.element.replaceWith(element);
  entry.element = element;
  entry.type = options.type || entry.type || null;
  entry.key = options.key || null;
  syncModalStackState();
  syncSegmentedControls(element);
  const restoreScroll = () => {
    Array.from(element.querySelectorAll('.modal-body')).forEach((node, index) => {
      const scrollTop = scrollTops[index];
      if (scrollTop) node.scrollTop = scrollTop;
    });
  };
  restoreScroll();
  if (scrollTops.some(Boolean)) requestAnimationFrame(restoreScroll);
  focusModalLayer(entry);
}

function closeModal() {
  if (state.modal?.type === 'color-picker' && state.colorPickerSession) {
    cancelColorPicker();
    return;
  }
  const topType = state.modal?.type;
  if (topType === 'field-style' && state.fieldStyleSession) {
    cancelFieldStyleSession();
  } else if (topType === 'affix-style' && state.affixStyleSession) {
    cancelAffixStyleSession();
  } else if (
    (topType === 'separator-style' || topType === 'break-style') &&
    state.tokenStyleSession
  ) {
    cancelTokenStyleSession();
  } else if (topType === 'add-field' && state.addFieldSession) {
    cancelAddFieldSession();
  }
  if (
    state.modalConfigEdit &&
    (state.modal?.type === 'separator-style' ||
      state.modal?.type === 'break-style' ||
      state.modal?.type === 'field-style' ||
      state.modal?.type === 'affix-style')
  ) {
    finishModalConfigEdit();
  }
  if (!state.modalStack.length) return;
  const entry = state.modalStack.pop();
  const { focusReturn, type, element, onClose } = entry;
  syncModalStackState();
  if (type === 'affix-style') {
    syncFieldAffixStyleButtons();
    syncVerticalControls();
  }
  if (element) {
    element.inert = true;
    element.setAttribute('aria-hidden', 'true');
    // A replaced modal keeps is-replacing to suppress its entrance animation.
    // Drop it before closing so the close transition can run.
    element.classList.remove('is-replacing');
    element.classList.add('is-closing');
    let removed = false;
    const remove = () => {
      if (removed) return;
      removed = true;
      element.remove();
    };
    element.addEventListener('animationend', (event) => {
      if (event.target === element) remove();
    });
    // Fallback for reduced-motion users, interrupted animations and older
    // WebViews that do not dispatch animationend reliably.
    window.setTimeout(remove, 260);
  }
  // These two modals edit properties rendered in the inspector; refresh it
  // so custom-style dots and newly added fields appear immediately.
  if (type === 'field-style' || type === 'add-field') renderInspector();
  if (focusReturn && document.contains(focusReturn)) {
    focusReturn.focus({ preventScroll: true });
  }
  if (typeof onClose === 'function') onClose();
}

function modalCloseButton() {
  return `<button type="button" class="icon-btn" data-action="close-modal" aria-label="关闭" title="关闭" data-autofocus>${icon('x', 18)}</button>`;
}

function preloadFontPickerFonts() {
  for (const font of TEXT_LOGO_FONTS) {
    void ensureLogoFontLoaded(font.id, font.name);
  }
}

function openFontPickerModal(target = 'logo', styleKey = null) {
  if (state.exporting) return;
  const isLogo = target === 'logo';
  const isAffix = target === 'affix';
  const modalTarget = isAffix ? affixStyleTargetFromModal() : null;
  const key = isLogo ? null : styleKey || state.modal?.key;
  if (!isLogo && !key) return;
  const globalFont = state.config.typography?.fontId || 'mixed';
  const field = key ? state.config.fieldStyles?.[key] : null;
  let current;
  let pickerKey;
  if (isLogo) {
    current = state.config.logo.font || 'mashan';
    pickerKey = 'logo';
  } else if (isAffix && modalTarget) {
    const dataField = state.config.fieldStyles?.[modalTarget.fieldKey];
    const fallback =
      dataField && dataField.fontFollow === false && dataField.font
        ? dataField.font
        : globalFont;
    const style = fieldAffixStyleConfig(
      modalTarget.fieldKey,
      modalTarget.side,
      state.config,
    );
    current = style.fontFollow === false && style.font ? style.font : fallback;
    pickerKey = `affix:${modalTarget.side}:${modalTarget.fieldKey}`;
  } else {
    current = field && field.fontFollow === false && field.font ? field.font : globalFont;
    pickerKey = `field:${key}`;
  }
  openModal(
    buildFontPickerModalHtml({
      target: isLogo ? 'logo' : 'field',
      current,
      userFonts: state.userFonts,
    }),
    {
      type: 'font-picker',
      key: pickerKey,
    },
  );
  preloadFontPickerFonts();
}

function openLogoModal() {
  if (state.exporting) return;
  const activeBrand = state.config.logo.mode === 'library' ? state.config.logo.brand : null;
  const lightPaperPreview = document.documentElement.dataset.theme !== 'dark';
  const groups = LOGO_GROUPS.map((group) => {
    const brands = BRANDS.filter((brand) => brand.group === group.id);
    const options = brands
      .map((brand) => {
        const variant = ['auto', 'color', 'mono', 'custom'].includes(state.config.logo.variant)
          ? state.config.logo.variant
          : 'auto';
        const logo = brandLogo(brand, lightPaperPreview, variant, state.config.logo.customColor);
        const active = activeBrand === brand.id;
        return `
          <button type="button" class="brand-option${active ? ' is-active' : ''}" data-brand-id="${esc(brand.id)}" aria-label="选择 ${esc(brand.name)} 标识" aria-pressed="${active}">
            ${logo ? `<img src="${esc(logo.url)}" alt="${esc(brand.name)}" draggable="false">` : ''}
            <span class="brand-option-name">${esc(brand.name)}</span>
          </button>`;
      })
      .join('');
    return `
      <section class="logo-group">
        <div class="logo-group-title">${esc(group.label)}</div>
        <div class="logo-grid">${options}</div>
      </section>`;
  }).join('');

  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="logoModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">BUILT-IN LIBRARY</div>
            <h2 id="logoModalTitle">内置标识库</h2>
            <p>选择一个品牌标识，可在标识面板切换自动、彩色或单色版本；标识会按画面尺寸等比缩放。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body">${groups}</div>
        <div class="modal-footer modal-footer-end">
          <button type="button" class="btn btn-quiet" data-action="close-modal">完成</button>
        </div>
      </div>
    </div>`);
}

function chooseBrand(brandId) {
  if (state.exporting) return;
  if (!brandById(brandId)) return;
  const brand = brandById(brandId);
  mutateConfig(
    (config) => {
      config.logo.mode = 'library';
      config.logo.prevMode = 'library';
      config.logo.brand = brandId;
      if (!brand?.files?.color && config.logo.variant === 'color') {
        config.logo.variant = 'auto';
      }
      const hasMono = Boolean(
        brand?.files?.light || brand?.files?.dark || brand?.files?.monoLight,
      );
      if (!hasMono && ['mono', 'custom'].includes(config.logo.variant)) {
        config.logo.variant = 'auto';
      }
    },
    { rerender: true },
  );
  closeModal();
}

function brandMappingBrandLabel(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const resolved = brandById(raw);
  if (resolved) return resolved.name;
  const byName = BRAND_MAPPING_OPTIONS.find(
    (option) => option.name.toLowerCase() === raw.toLowerCase(),
  );
  return byName ? byName.name : raw;
}

function brandMappingNormalizeBrand(value) {
  return brandMappingBrandLabel(value).toLowerCase();
}

function brandMappingBrandName(record) {
  return brandMappingBrandLabel(record?.target ?? record?.brand ?? record?.brandName ?? record?.brandId);
}

function brandMappingModelName(record) {
  return String(record?.target ?? record?.modelName ?? '').trim();
}

function brandMappingRecordTarget(record) {
  return record?.type === 'model' ? brandMappingModelName(record) : brandMappingBrandName(record);
}

function brandMappingBuiltinTarget(type, source) {
  return type === 'model'
    ? builtinModelDisplayNameForSource(source)
    : builtinBrandDisplayNameForSource(source);
}

function brandMappingTargetsEqual(type, left, right) {
  const a = type === 'model' ? String(left || '').trim().toLowerCase() : brandMappingNormalizeBrand(left);
  const b = type === 'model' ? String(right || '').trim().toLowerCase() : brandMappingNormalizeBrand(right);
  return a === b;
}

function brandMappingIsIdentity(type, source, target) {
  return brandMappingTargetsEqual(type, source, target);
}

function brandMappingTypeLabel(type) {
  return type === 'model' ? '型号显示映射' : '品牌名映射';
}

function brandMappingCustomRowsHtml(type) {
  const records = state.brandMappings
    .filter(
      (record) =>
        record.type === type &&
        !brandMappingIsIdentity(type, record.source, brandMappingRecordTarget(record)),
    )
    .sort((a, b) => a.source.localeCompare(b.source, undefined, { numeric: true }));
  if (!records.length) {
    return `<div class="brand-mapping-empty">还没有自定义${brandMappingTypeLabel(type)}。</div>`;
  }
  return records
    .map((record) => {
      const target = brandMappingRecordTarget(record);
      const sourceLabel =
        type === 'model' && record.scope
          ? `${record.scope} · ${record.source}`
          : record.source;
      const builtin = brandMappingBuiltinTarget(type, record.source);
      const tag =
        builtin && brandMappingTargetsEqual(type, builtin, target)
          ? '<span class="brand-mapping-tag">与内置相同</span>'
          : builtin
            ? '<span class="brand-mapping-tag is-override">覆盖内置</span>'
            : '';
      return `
        <div class="brand-mapping-row">
          <span class="brand-mapping-source" title="${esc(sourceLabel)}">${esc(sourceLabel)}</span>
          <span class="brand-mapping-arrow" aria-hidden="true">→</span>
          <span class="brand-mapping-brand">${esc(target)}</span>
          ${tag}
          <button type="button" class="row-remove" data-action="delete-brand-mapping" data-value="${esc(record.key)}" aria-label="删除映射 ${esc(record.source)}" title="删除这条映射">${icon('trash', 14)}</button>
        </div>`;
    })
    .join('');
}

function brandMappingBuiltinRowsHtml(type) {
  const entries =
    type === 'model' ? listBuiltinModelMappings() : listBuiltinBrandMappings();
  const customByKey = new Map(
    state.brandMappings
      .filter(
        (record) =>
          !brandMappingIsIdentity(
            record.type === 'model' ? 'model' : 'brand',
            record.source,
            brandMappingRecordTarget(record),
          ),
      )
      .map((record) => [record.key, record]),
  );
  return entries
    .map((entry) => {
      const target = type === 'model' ? entry.target : brandMappingBrandLabel(entry.target);
      let overridden = false;
      if (type === 'model') {
        overridden = state.brandMappings.some(
          (record) =>
            record.type === 'model' &&
            !brandMappingIsIdentity('model', record.source, brandMappingRecordTarget(record)) &&
            normalizeModelMappingKey(record.source) === entry.key &&
            !brandMappingTargetsEqual('model', brandMappingRecordTarget(record), target),
        );
      } else {
        const custom = customByKey.get(`brand:${entry.key}`);
        overridden =
          Boolean(custom) &&
          !brandMappingTargetsEqual('brand', brandMappingRecordTarget(custom), target);
      }
      return `
        <div class="brand-mapping-row is-builtin">
          <span class="brand-mapping-source" title="${esc(entry.source)}">${esc(entry.source)}</span>
          <span class="brand-mapping-arrow" aria-hidden="true">→</span>
          <span class="brand-mapping-brand">${esc(target)}</span>
          ${overridden ? '<span class="brand-mapping-overridden">（已被覆盖）</span>' : ''}
        </div>`;
    })
    .join('');
}

function buildBrandMappingModalHtml() {
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal brand-mapping-modal" role="dialog" aria-modal="true" aria-labelledby="brandMappingModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">DISPLAY MAPPINGS</div>
            <h2 id="brandMappingModalTitle">品牌与型号显示映射</h2>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body brand-mapping-body">
          <section class="brand-mapping-section">
            <div class="brand-mapping-section-head">
              <div>
                <h3>型号显示映射</h3>
                <p>例如 ILCE-1 → A1。</p>
              </div>
              <div class="brand-mapping-section-actions">
                <button type="button" class="btn btn-quiet" data-action="brand-mapping-fill-model">填入本图型号</button>
                <button type="button" class="btn btn-quiet" data-action="open-brand-mapping-builtin-model">查看内置型号映射</button>
              </div>
            </div>
            <div class="display-mapping-add display-mapping-add-model">
              <label class="brand-mapping-field">
                <span>型号原值</span>
                <input id="brandMappingModelSourceInput" class="text-input" type="text" maxlength="120" placeholder="例如 ILCE-1" autocomplete="off" spellcheck="false">
              </label>
              <label class="brand-mapping-field">
                <span>显示型号名</span>
                <input id="brandMappingModelTargetInput" class="text-input" type="text" maxlength="120" placeholder="例如 A1" autocomplete="off" spellcheck="false">
              </label>
              <label class="brand-mapping-field">
                <span>制造商（可选，留空通用）</span>
                <input id="brandMappingModelScopeInput" class="text-input" type="text" maxlength="120" placeholder="例如 SONY" autocomplete="off" spellcheck="false">
              </label>
              <button type="button" class="btn btn-primary" data-action="brand-mapping-add-model">添加型号映射</button>
            </div>
            <div class="brand-mapping-list">${brandMappingCustomRowsHtml('model')}</div>
          </section>

          <section class="brand-mapping-section">
            <div class="brand-mapping-section-head">
              <div>
                <h3>品牌名映射</h3>
                <p>例如 Sony Corporation → Sony。</p>
              </div>
              <div class="brand-mapping-section-actions">
                <button type="button" class="btn btn-quiet" data-action="brand-mapping-fill-brand">填入本图制造商</button>
                <button type="button" class="btn btn-quiet" data-action="open-brand-mapping-builtin-brand">查看内置品牌名映射</button>
              </div>
            </div>
            <div class="display-mapping-add">
              <label class="brand-mapping-field">
                <span>制造商 / 品牌名原值</span>
                <input id="brandMappingBrandSourceInput" class="text-input" type="text" maxlength="120" placeholder="例如 Sony Corporation" autocomplete="off" spellcheck="false">
              </label>
              <label class="brand-mapping-field">
                <span>显示品牌名</span>
                <input id="brandMappingBrandTargetInput" class="text-input" type="text" maxlength="80" placeholder="例如 Sony" autocomplete="off" spellcheck="false">
              </label>
              <button type="button" class="btn btn-primary" data-action="brand-mapping-add-brand">添加品牌名映射</button>
            </div>
            <div class="brand-mapping-list">${brandMappingCustomRowsHtml('brand')}</div>
          </section>
        </div>
        <div class="modal-footer modal-footer-end">
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="brand-mapping-import">导入</button>
            <button type="button" class="btn btn-quiet" data-action="brand-mapping-export">导出</button>
            <button type="button" class="btn btn-primary" data-action="close-modal">完成</button>
          </div>
        </div>
      </div>
    </div>`;
}

function buildBrandMappingBuiltinModalHtml(type) {
  const isModel = type === 'model';
  const label = isModel ? '型号显示映射' : '品牌名映射';
  const count = isModel ? builtinModelMappingCount() : builtinBrandMappingCount();
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal brand-mapping-builtin-modal" role="dialog" aria-modal="true" aria-labelledby="brandMappingBuiltinTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">BUILT-IN MAPPINGS</div>
            <h2 id="brandMappingBuiltinTitle">内置${label}</h2>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body brand-mapping-body">
          <section class="brand-mapping-builtin-section">
            <div class="brand-mapping-builtin-title">
              <h3>${label}</h3>
              <span>${count} 条</span>
            </div>
            <div class="brand-mapping-builtin-list">${brandMappingBuiltinRowsHtml(type)}</div>
          </section>
        </div>
        <div class="modal-footer modal-footer-end">
          <button type="button" class="btn btn-primary" data-action="close-modal">关闭</button>
        </div>
      </div>
    </div>`;
}

function renderBrandMappingModal({ replace = false } = {}) {
  const html = buildBrandMappingModalHtml();
  if (replace && state.modal?.type === 'brand-mappings') {
    replaceTopModal(html, { type: 'brand-mappings' });
  } else {
    openModal(html, { type: 'brand-mappings' });
  }
}

function openBrandMappingBuiltinModal(type = 'model') {
  if (state.exporting) return;
  openModal(buildBrandMappingBuiltinModalHtml(type === 'brand' ? 'brand' : 'model'), {
    type: 'brand-mapping-builtin',
  });
}

function remapPhotoDisplayFields() {
  let changed = false;
  for (const item of state.images) {
    const meta = item?.meta;
    if (!meta) continue;
    const baseModel = meta.baseModel || meta.model || '';
    const rawModel = meta.rawModel || baseModel;
    const brand = detectBrand(meta.make || '', rawModel);
    const vendor = inferVendorName(meta.make || '', rawModel);
    const mappedModel =
      customModelDisplayNameForModel(
        meta.make || '',
        meta.rawModel || '',
        baseModel,
        brand?.name || '',
        brand?.id || '',
      ) ||
      builtinModelDisplayNameForModel(meta.make || '', meta.rawModel || '', baseModel) ||
      baseModel;
    const nextId = brand?.id || null;
    const nextName = brand?.name || '';
    const nextVendor = vendor || nextName;
    if (
      meta.baseModel !== baseModel ||
      meta.brandId !== nextId ||
      meta.brandName !== nextName ||
      meta.vendorName !== nextVendor ||
      meta.model !== mappedModel
    ) {
      meta.baseModel = baseModel;
      meta.brandId = nextId;
      meta.brandName = nextName;
      meta.vendorName = nextVendor;
      meta.model = mappedModel;
      changed = true;
    }
  }
  if (!changed) return;
  renderRail();
  renderInspector();
  renderExportControls();
  schedulePreviewIfReady();
}

async function initBrandMappings() {
  let records = [];
  try {
    records = await loadBrandMappings();
  } catch {
    records = [];
  }
  state.brandMappings = records;
  state.brandMappingsReady = true;
  setCustomBrandMappings(records);
  remapPhotoDisplayFields();
}

async function openBrandMappingModal() {
  if (state.exporting) return;
  try {
    state.brandMappings = await loadBrandMappings();
  } catch {
    /* keep the in-memory list */
  }
  setCustomBrandMappings(state.brandMappings);
  renderBrandMappingModal();
}

function fillBrandMappingFromCurrent(type = 'model') {
  if (state.modal?.type !== 'brand-mappings') return;
  const meta = getSelected()?.meta;
  if (!meta) {
    showToast('请先选择一张有照片信息的图片', 'info', 3200);
    return;
  }
  const isModel = type === 'model';
  const value = isModel
    ? String(meta.rawModel || meta.model || '').trim()
    : String(meta.make || meta.vendorName || meta.brandName || '').trim();
  if (!value) {
    showToast(
      isModel ? '当前图片没有可用的型号信息' : '当前图片没有可用的制造商或品牌名信息',
      'info',
      3200,
    );
    return;
  }
  const sourceInput = dom.modalRoot.querySelector(
    isModel ? '#brandMappingModelSourceInput' : '#brandMappingBrandSourceInput',
  );
  const targetInput = dom.modalRoot.querySelector(
    isModel ? '#brandMappingModelTargetInput' : '#brandMappingBrandTargetInput',
  );
  if (sourceInput) sourceInput.value = value;
  let filledManufacturer = '';
  if (isModel) {
    filledManufacturer = String(meta.make || meta.vendorName || meta.brandName || '').trim();
    const scopeInput = dom.modalRoot.querySelector('#brandMappingModelScopeInput');
    if (scopeInput) scopeInput.value = filledManufacturer;
  }
  targetInput?.focus();
  showToast(
    isModel
      ? `已填入型号「${value}」${filledManufacturer ? `和制造商「${filledManufacturer}」` : ''}`
      : `已填入制造商「${value}」`,
    'info',
    3000,
  );
}

async function addBrandMappingFromModal(type = 'brand') {
  if (state.modal?.type !== 'brand-mappings') return;
  const isModel = type === 'model';
  const sourceInput = dom.modalRoot.querySelector(
    isModel ? '#brandMappingModelSourceInput' : '#brandMappingBrandSourceInput',
  );
  const targetInput = dom.modalRoot.querySelector(
    isModel ? '#brandMappingModelTargetInput' : '#brandMappingBrandTargetInput',
  );
  const scopeInput = isModel
    ? dom.modalRoot.querySelector('#brandMappingModelScopeInput')
    : null;
  const source = String(sourceInput?.value || '').trim().replace(/\s+/g, ' ');
  const rawTarget = String(targetInput?.value || '').trim();
  const rawScope = String(scopeInput?.value || '').trim().replace(/\s+/g, ' ');
  if (!source) {
    showToast(`请输入${isModel ? '型号' : '制造商或品牌名'}原值`, 'info', 3200);
    sourceInput?.focus();
    return;
  }
  if (!rawTarget) {
    showToast(`请输入${isModel ? '显示型号名' : '显示品牌名'}`, 'info', 3000);
    targetInput?.focus();
    return;
  }
  const target = isModel ? rawTarget : brandMappingBrandLabel(rawTarget);
  const scope = isModel && rawScope ? brandMappingBrandLabel(rawScope) : '';
  if (brandMappingIsIdentity(type, source, target)) {
    showToast('原值与显示值相同，无需添加这条映射', 'info', 3400);
    return;
  }
  const normalized = normalizeModelMappingKey(source);
  if (!normalized) {
    showToast('请输入有效的原值', 'info', 3200);
    return;
  }
  const record = {
    key: isModel
      ? `model:${normalizeModelMappingKey(scope) || '*'}:${normalized}`
      : `brand:${normalized}`,
    type: isModel ? 'model' : 'brand',
    source: source.slice(0, 120),
    target: target.slice(0, isModel ? 120 : 80),
    ...(isModel ? { scope: scope.slice(0, 120) } : {}),
    updatedAt: Date.now(),
  };
  const saved = await saveBrandMapping(record);
  if (!saved) {
    showToast('无法保存这条映射', 'error', 4200);
    return;
  }
  state.brandMappings = await loadBrandMappings();
  setCustomBrandMappings(state.brandMappings);
  remapPhotoDisplayFields();
  renderBrandMappingModal({ replace: true });
  showToast(`已保存${brandMappingTypeLabel(type)}`, 'success', 3600);
  dom.modalRoot
    .querySelector(isModel ? '#brandMappingModelTargetInput' : '#brandMappingBrandTargetInput')
    ?.focus();
}

function resolveBrandMappingPrompt(value) {
  const resolve = state.brandMappingPrompt;
  state.brandMappingPrompt = null;
  if (typeof resolve === 'function') resolve(value);
}

function askBrandMappingImport(fileName, count) {
  return new Promise((resolve) => {
    state.brandMappingPrompt = resolve;
    openModal(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="brandMappingImportTitle">
          <div class="modal-head">
            <div>
              <div class="eyebrow">IMPORT</div>
              <h2 id="brandMappingImportTitle">导入映射？</h2>
              <p>从「${esc(fileName || '未命名文件')}」读取到 ${count} 条有效映射，是否导入到本机数据库？</p>
            </div>
            ${modalCloseButton()}
          </div>
          <div class="modal-footer modal-footer-end">
            <button type="button" class="btn btn-quiet" data-action="brand-mapping-import-cancel">取消</button>
            <button type="button" class="btn btn-primary" data-action="brand-mapping-import-confirm">导入映射</button>
          </div>
        </div>
      </div>`, {
      type: 'brand-mapping-import-confirm',
      onClose: () => resolveBrandMappingPrompt(null),
    });
  });
}

function askBrandMappingConflict(existing, incoming) {
  return new Promise((resolve) => {
    state.brandMappingPrompt = resolve;
    openModal(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="brandMappingConflictTitle">
          <div class="modal-head">
            <div>
              <div class="eyebrow">DISPLAY MAPPING</div>
              <h2 id="brandMappingConflictTitle">原值重复，是否覆盖？</h2>
              <p>「${esc(brandMappingTypeLabel(existing.type))}」的原值「${esc(existing.source)}」当前显示为「${esc(brandMappingRecordTarget(existing))}」，导入值为「${esc(brandMappingRecordTarget(incoming))}」。</p>
            </div>
            ${modalCloseButton()}
          </div>
          <div class="modal-body brand-mapping-conflict-body">
            <label class="meta-check brand-mapping-conflict-check">
              <input type="checkbox" id="brandMappingConflictApplyAll">
              <span class="meta-check-box">${icon('check', 11)}</span>
              <span class="meta-check-text"><b>为后续冲突执行相同操作</b><em>后续遇到重复原值时，直接沿用本次选择</em></span>
            </label>
          </div>
          <div class="modal-footer modal-footer-end">
            <button type="button" class="btn btn-quiet" data-action="brand-mapping-conflict-cancel">取消导入</button>
            <button type="button" class="btn btn-quiet" data-action="brand-mapping-conflict-skip">跳过</button>
            <button type="button" class="btn btn-accent" data-action="brand-mapping-conflict-overwrite">覆盖</button>
          </div>
        </div>
      </div>`, {
      type: 'brand-mapping-conflict',
      onClose: () => resolveBrandMappingPrompt(null),
    });
  });
}

function parseBrandMappingSource(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const source = String(raw.source ?? raw.model ?? '').trim().replace(/\s+/g, ' ');
  if (!source) return null;
  const type =
    raw.type === 'model' || String(raw.key || '').startsWith('model:') ? 'model' : 'brand';
  const rawTarget = String(
    raw.target ?? raw.modelName ?? raw.brandName ?? raw.brand ?? raw.brandId ?? '',
  ).trim();
  if (!rawTarget) return null;
  const target = type === 'brand' ? brandMappingBrandLabel(rawTarget) : rawTarget;
  if (brandMappingIsIdentity(type, source, target)) return null;
  const rawScope =
    type === 'model' ? String(raw.scope ?? raw.manufacturer ?? raw.brandScope ?? '').trim() : '';
  const scope = rawScope ? brandMappingBrandLabel(rawScope) : '';
  const normalized = normalizeModelMappingKey(source);
  if (!normalized) return null;
  return {
    key:
      type === 'model'
        ? `model:${normalizeModelMappingKey(scope) || '*'}:${normalized}`
        : `brand:${normalized}`,
    type,
    source: source.slice(0, 120),
    target: target.slice(0, type === 'brand' ? 80 : 120),
    ...(type === 'model' ? { scope: scope.slice(0, 120) } : {}),
    updatedAt: Date.now(),
  };
}

async function importBrandMappingsFromFile(file) {
  if (!file || state.exporting) return;
  let payload;
  try {
    payload = JSON.parse(await file.text());
  } catch {
    showToast('无法读取映射文件：不是有效的 JSON', 'error', 4200);
    return;
  }
  const rawMappings = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.mappings)
      ? payload.mappings
      : payload && typeof payload === 'object' && !payload.format
        ? Object.entries(payload).map(([source, value]) => ({
            source,
            brand: typeof value === 'string' ? value : value?.brand,
            target: typeof value === 'string' ? '' : value?.target,
          }))
        : null;
  if (!rawMappings) {
    showToast('映射文件格式不正确', 'error', 4200);
    return;
  }
  const byKey = new Map();
  let invalid = 0;
  for (const raw of rawMappings) {
    const entry = parseBrandMappingSource(raw);
    if (!entry) {
      invalid += 1;
      continue;
    }
    byKey.set(entry.key, entry);
  }
  const entries = [...byKey.values()];
  if (!entries.length) {
    showToast('没有可导入的有效映射', 'info', 3600);
    return;
  }
  const accepted = await askBrandMappingImport(file.name, entries.length);
  if (!accepted) return;

  const current = await loadBrandMappings();
  const currentByKey = new Map(current.map((record) => [record.key, record]));
  let applyAll = null;
  const plan = [];
  let skipped = 0;
  for (const entry of entries) {
    const existing = currentByKey.get(entry.key);
    if (!existing) {
      plan.push({ entry, overwrite: false });
      continue;
    }
    let overwrite;
    if (applyAll !== null) {
      overwrite = applyAll;
    } else {
      const choice = await askBrandMappingConflict(existing, entry);
      if (!choice) return;
      overwrite = choice.overwrite === true;
      if (choice.applyAll === true) applyAll = overwrite;
    }
    if (overwrite) plan.push({ entry, overwrite: true });
    else skipped += 1;
  }

  let added = 0;
  let updated = 0;
  let failed = 0;
  for (const step of plan) {
    const saved = await saveBrandMapping(step.entry);
    if (!saved) {
      failed += 1;
      continue;
    }
    if (step.overwrite) updated += 1;
    else added += 1;
  }
  state.brandMappings = await loadBrandMappings();
  setCustomBrandMappings(state.brandMappings);
  remapPhotoDisplayFields();
  if (state.modal?.type === 'brand-mappings') renderBrandMappingModal({ replace: true });
  const parts = [];
  if (added) parts.push(`新增 ${added} 条`);
  if (updated) parts.push(`覆盖 ${updated} 条`);
  if (skipped) parts.push(`跳过 ${skipped} 条`);
  if (failed) parts.push(`保存失败 ${failed} 条`);
  if (invalid) parts.push(`忽略无效 ${invalid} 条`);
  if (!added && !updated) {
    showToast(parts.length ? `没有导入映射：${parts.join('，')}` : '没有导入映射', 'info', 4200);
    return;
  }
  showToast(`映射导入完成：${parts.join('，')}`, 'success', 4600);
}

function openDeleteBrandMappingModal(key) {
  if (state.exporting) return;
  const record = state.brandMappings.find((candidate) => candidate.key === key);
  if (!record) return;
  const typeLabel = brandMappingTypeLabel(record.type);
  openDeleteConfirmModal({
    title: `删除${typeLabel}？`,
    message: `将删除「${record.source} → ${brandMappingRecordTarget(record)}」这条${typeLabel}。`,
    confirmLabel: '删除映射',
    note: '删除后无法恢复。',
    onConfirm: async () => {
      const removed = await deleteBrandMapping(record.key);
      if (!removed) {
        showToast('删除映射失败，请稍后再试', 'error', 3600);
        return;
      }
      state.brandMappings = await loadBrandMappings();
      setCustomBrandMappings(state.brandMappings);
      remapPhotoDisplayFields();
      if (state.modal?.type === 'brand-mappings') renderBrandMappingModal({ replace: true });
      showToast(`已删除映射「${record.source}」`, 'success', 3600);
    },
  });
}

function mappingFileStamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

async function exportBrandMappings() {
  if (state.exporting) return;
  const exported = [...state.brandMappings]
    .map((record) => {
      const type = record.type === 'model' ? 'model' : 'brand';
      const target = brandMappingRecordTarget(record);
      if (brandMappingIsIdentity(type, record.source, target)) return null;
      const builtin = brandMappingBuiltinTarget(type, record.source);
      if (builtin && brandMappingTargetsEqual(type, builtin, target)) return null;
      return {
        type,
        source: record.source,
        target,
        ...(type === 'model' && record.scope ? { scope: record.scope } : {}),
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.type !== b.type) return a.type.localeCompare(b.type);
      const bySource = a.source.localeCompare(b.source, undefined, { numeric: true });
      return bySource || String(a.scope || '').localeCompare(String(b.scope || ''));
    });
  if (!exported.length) {
    showToast(
      state.brandMappings.length
        ? '没有需要导出的映射：自定义内容与内置映射完全相同'
        : '还没有自定义映射可导出',
      'info',
      4200,
    );
    return;
  }
  const date = new Date();
  const payload = {
    format: 'versomark-display-mappings',
    formatVersion: 2,
    exportedAt: date.toISOString(),
    mappings: exported,
  };
  const filename = `VersoMark-brand-mappings-${mappingFileStamp(date)}.json`;
  try {
    await triggerDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      filename,
    );
    const skipped = state.brandMappings.length - exported.length;
    showToast(
      skipped
        ? `已导出 ${exported.length} 条映射，跳过 ${skipped} 条与内置相同的映射`
        : `已导出 ${exported.length} 条映射`,
      'success',
      4600,
    );
  } catch (error) {
    console.error('导出显示映射失败', error);
    showToast(`导出映射失败：${error.message || '请重试'}`, 'error', 4400);
  }
}

function exifRow(label, value) {
  if (!value) return '';
  return `<div class="exif-row"><span class="k">${esc(label)}</span><span class="v">${esc(value)}</span></div>`;
}

function openExifModal() {
  if (state.exporting) return;
  const item = getSelected();
  if (!item || item.status !== 'ready') return;
  const meta = item.meta;

  if (!meta?.hasExif) {
    const isVideo = item.kind === 'video';
    openModal(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="exifModalTitle">
          <div class="modal-head">
            <div>
              <div class="eyebrow">${isVideo ? 'VIDEO INFO' : 'EXIF READER'}</div>
              <h2 id="exifModalTitle">${isVideo ? '视频信息' : '拍摄信息'}</h2>
              <p>${esc(item.name)} ${isVideo ? '是视频文件，工作台仅解析首帧、时长与画面尺寸。' : '没有携带可读取的 EXIF 信息。'}</p>
            </div>
            ${modalCloseButton()}
          </div>
          <div class="modal-body">
            <div class="empty-state">
              <span class="empty-icon">${icon('aperture', 26)}</span>
              <b>${isVideo ? '视频文件不含 EXIF' : '没有可读取的 EXIF'}</b>
              <p>${isVideo ? '你仍然可以手动选择品牌标识，或用自定义署名。' : '照片在导出或压缩时可能已移除拍摄信息。你仍然可以手动选择品牌标识，或用自定义署名。'}</p>
            </div>
          </div>
          <div class="modal-footer">
            <div class="modal-footer-actions">
              <button type="button" class="btn btn-quiet" data-action="close-modal">关闭</button>
              <button type="button" class="btn btn-primary" data-action="pick-logo">${icon('image', 15)}<span>手动选择标识</span></button>
            </div>
          </div>
        </div>
      </div>`);
    return;
  }

  const brand = brandById(meta.brandId);
  const modelLabel = meta.model
    ? meta.rawModel && meta.rawModel !== meta.model
      ? `${meta.model}（${meta.rawModel}）`
      : meta.model
    : '';
  const focalLabel = meta.focal
    ? `${meta.focalText}${meta.focal35 ? `（等效 ${meta.focal35Text}）` : ''}`
    : '';

  const gearRows = [
    exifRow('厂商', meta.vendorName || meta.brandName || meta.make),
    exifRow('标识匹配', brand ? brand.name : meta.make || meta.rawModel ? '未收录到内置标识' : ''),
    exifRow('型号', modelLabel),
    exifRow('镜头', meta.lens),
    exifRow('焦距', focalLabel),
  ].join('');

  const exposureRows = [
    exifRow('光圈', meta.apertureText),
    exifRow('快门', meta.exposureText),
    exifRow('ISO', meta.iso ? String(meta.iso) : ''),
    exifRow('曝光补偿', meta.exposureBiasText),
    exifRow('曝光程序', meta.exposureProgram),
    exifRow('测光模式', meta.meteringMode),
    exifRow('白平衡', meta.whiteBalance),
    exifRow('闪光灯', meta.flash),
  ].join('');

  const fileRows = [
    exifRow('拍摄时间', meta.dateTimeText),
    exifRow('画幅', `${item.width} × ${item.height} px`),
    exifRow('格式', meta.mimeLabel),
    exifRow('文件大小', meta.sizeText),
    exifRow('软件', meta.software),
    exifRow('作者', meta.artist),
    exifRow('版权', meta.copyright),
    exifRow('描述', meta.description),
    exifRow('方向', meta.orientation),
    exifRow('色彩空间', meta.colorSpace),
  ].join('');

  const groups = [
    { title: '器材 / GEAR', rows: gearRows },
    { title: '曝光 / EXPOSURE', rows: exposureRows },
    { title: '文件 / FILE', rows: fileRows },
  ].filter((group) => group.rows);

  // Extend the reader with every tag we could decode, including MakerNote
  // fields. Keep the compact core groups above and show the full list below.
  const candidates = listExtraFieldCandidates(meta);
  const shownLabels = new Set([
    '厂商',
    '型号',
    '镜头',
    '焦距',
    '光圈',
    '快门',
    'ISO',
    '曝光补偿',
    '曝光程序',
    '测光模式',
    '白平衡',
    '闪光灯',
    '拍摄时间',
    '格式',
    '文件大小',
    '软件',
    '作者',
    '版权',
    '描述',
    '方向',
    '色彩空间',
  ]);
  const extraExifRows = [
    ...candidates.presets.filter(
      (field) => field.available && !shownLabels.has(field.label),
    ),
    ...candidates.imageFields.filter((field) => field.source === 'exif'),
  ]
    .filter((field, index, list) => {
      if (!field.value) return false;
      const seen = list.findIndex(
        (entry) => entry.label === field.label && entry.value === field.value,
      );
      return seen === index;
    })
    .map((field) => exifRow(field.label, field.value))
    .join('');
  const makerNoteRows = candidates.imageFields
    .filter((field) => field.source === 'makerNotes' && field.value)
    .map((field) => exifRow(field.label, field.value))
    .join('');
  const systemRows = candidates.system
    .filter((field) => field.value)
    .map((field) => exifRow(field.label, field.value))
    .join('');
  const gpsRows = meta.gps
    ? [
        exifRow('经纬度', formatGpsCoordinates(meta)),
        exifRow('纬度', Number(meta.gps.latitude).toFixed(6)),
        exifRow('经度', Number(meta.gps.longitude).toFixed(6)),
      ].join('')
    : '';
  const extraGroups = [
    { title: '位置 / LOCATION', rows: gpsRows },
    { title: '更多 EXIF', rows: extraExifRows },
    { title: 'MakerNote', rows: makerNoteRows },
    { title: '系统信息 / SYSTEM', rows: systemRows },
  ].filter((group) => group.rows);

  const title = vendorModelTitle(meta, item.name);
  const summarySub = `${item.name} · ${item.width} × ${item.height} · ${meta.mimeLabel}`;

  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="exifModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">EXIF READER</div>
            <h2 id="exifModalTitle">拍摄信息</h2>
            <p>以下显示从这张照片读取到的全部可用信息；用于水印的元素可在右侧自由取舍。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-body">
          <div class="exif-summary">
            <span class="exif-summary-icon">${icon('camera', 21)}</span>
            <div style="min-width:0">
              <b>${esc(title)}</b>
              <span>${esc(summarySub)}</span>
            </div>
          </div>
          <div class="exif-groups">
            ${groups.map((group) => `<section class="exif-group"><h4>${esc(group.title)}</h4>${group.rows}</section>`).join('')}
          </div>
          ${
            extraGroups.length
              ? `<div class="exif-extra-groups">${extraGroups.map((group) => `<section class="exif-group"><h4>${esc(group.title)}</h4>${group.rows}</section>`).join('')}</div>`
              : ''
          }
        </div>
        <div class="modal-footer">
          ${item.isSample ? '<span class="modal-footer-note">示例照片 · 已嵌入演示用 EXIF</span>' : ''}
          <button type="button" class="btn btn-quiet" data-action="close-modal">关闭</button>
        </div>
      </div>
    </div>`);
}

function openResetModal() {
  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="resetModalTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">RESET</div>
            <h2 id="resetModalTitle">恢复默认样式？</h2>
            <p>版式、元素、标识模式与纸张配色会回到初始状态。已添加的素材与自定义上传的标识不会被删除。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">当前模板会立即更新，并继续应用到之后添加的素材。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-primary" data-action="reset-confirm">恢复默认</button>
          </div>
        </div>
      </div>
    </div>`);
}

function applyResetConfig() {
  if (state.exporting) return;
  state.config = mergeConfig(null);
  state.configVersion += 1;
  state.compare = false;
  state.zoom = 1;
  state.drag = null;
  state.boardSwitchBackup = null;
  state.styleSnapshots = {};
  dom.compareBtn.setAttribute('aria-pressed', 'false');
  dom.stageViewport.classList.remove('is-drag-active');
  saveConfigNow();
  renderStageChrome();
  renderInspector();
  schedulePreviewIfReady();
  showToast('已恢复默认样式', 'success');
}

function handleModalClick(event) {
  if (event.target.closest('[data-brand-id]')) {
    chooseBrand(event.target.closest('[data-brand-id]').dataset.brandId);
    return;
  }
  const actionEl = event.target.closest('[data-action]');
  if (!event.target.closest('.modal')) {
    closeModal();
    return;
  }
  if (!actionEl) {
    const presetItem = event.target.closest('.preset-item');
    if (presetItem && !event.target.closest('button')) {
      fillPresetNameFromRow(presetItem);
    } else {
      lastPresetItemClick = { id: '', time: 0 };
    }
    return;
  }
  lastPresetItemClick = { id: '', time: 0 };
  const value = actionEl.dataset.value;
  switch (actionEl.dataset.action) {
    case 'close-modal':
      closeModal();
      break;
    case 'open-color-picker':
      openColorPickerForButton(actionEl);
      break;
    case 'separator-style-confirm':
      commitTokenStyleSession();
      closeModal();
      break;
    case 'break-style-confirm':
      commitTokenStyleSession();
      closeModal();
      break;
    case 'add-field-confirm':
      commitAddFieldSession();
      closeModal();
      break;
    case 'separator-style-reset':
      resetSeparatorStyle();
      break;
    case 'break-style-reset':
      resetBreakStyle();
      break;
    case 'separator-color-auto':
      resetSeparatorColor();
      break;
    case 'color-picker-confirm':
      confirmColorPicker();
      break;
    case 'confirm-layout-delete':
      closeModal();
      deleteLayout(value);
      break;
    case 'layout-add-style':
      addLayoutFromStyle(value);
      break;
    case 'open-font-picker':
      if (value === 'field') {
        openFontPickerModal('field', state.modal?.key);
      } else if (value === 'affix') {
        openFontPickerModal('affix', state.modal?.key);
      }
      break;
    case 'toggle-font-series': {
      const series = actionEl.closest('.font-series');
      const panel = series?.querySelector('.font-series-options');
      if (!panel) break;
      const open = actionEl.getAttribute('aria-expanded') !== 'true';
      actionEl.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('is-open', open);
      panel.toggleAttribute('inert', !open);
      break;
    }
    case 'pick-font': {
      const targetKey = state.modal?.key || '';
      const picked = actionEl.dataset.value;
      if (!picked) break;
      if (targetKey === 'logo') {
        state.config.logo.font = picked;
        state.configVersion += 1;
        saveConfigSoon();
        closeModal();
        renderInspector();
        schedulePreviewIfReady();
        void ensureLogoFontLoaded(picked, state.config.logo.text).then(() => {
          if (state.config.logo.font === picked) {
            renderInspector();
            schedulePreviewIfReady();
          }
        });
      } else if (targetKey.startsWith('affix:')) {
        const rest = targetKey.slice(6);
        const split = rest.indexOf(':');
        const side = split >= 0 ? rest.slice(0, split) : '';
        const fieldKey = split >= 0 ? rest.slice(split + 1) : '';
        if (!fieldKey || !['prefix', 'suffix'].includes(side)) break;
        setAffixStyleValue(fieldKey, side, { fontFollow: false, font: picked });
        closeModal();
        openAffixStyleModal(fieldKey, side, { replace: true });
        void loadCurrentFieldFont();
      } else if (targetKey.startsWith('field:')) {
        const styleKey = targetKey.slice(6);
        setFieldStyleValue(styleKey, { fontFollow: false, font: picked });
        closeModal();
        const follow = dom.modalRoot.querySelector('#fieldFontFollow');
        if (follow) follow.checked = false;
        syncFieldFontUi();
        void loadCurrentFieldFont();
      }
      break;
    }
    case 'pick-logo':
      closeModal();
      openLogoModal();
      break;
    case 'reset-confirm':
      closeModal();
      applyResetConfig();
      break;
    case 'confirm-remove-group': {
      const groupId = actionEl.dataset.value || state.modal?.key;
      closeModal();
      if (groupId) removeElementGroup(groupId);
      break;
    }
    case 'confirm-shutter-sound': {
      const value = actionEl.dataset.value;
      const mode = setShutterSoundPreferenceMode(
        value === '2' ? 'burst' : value === '1' ? 'normal' : 'off',
      );
      closeModal();
      showToast(
        mode === 'burst'
          ? '已启用连拍快门，批量导出时会按照片数量播放快门声'
          : mode === 'normal'
            ? '以后导出会播放单次快门声'
            : '已关闭导出快门声',
        'info',
        mode === 'burst' ? 3400 : 2600,
      );
      break;
    }
    case 'confirm-multi-download':
    case 'confirm-multi-download-zip': {
      const run = state.modal?.confirm;
      if (typeof run === 'function') {
        run(actionEl.dataset.action === 'confirm-multi-download-zip' ? 'zip' : 'download');
      }
      closeModal();
      break;
    }
    case 'confirm-folder-fallback': {
      const run = state.modal?.confirm;
      if (typeof run === 'function') run();
      closeModal();
      break;
    }
    case 'confirm-sync-export-trial': {
      const run = state.modal?.confirm;
      if (typeof run === 'function') run();
      closeModal();
      break;
    }
    case 'confirm-low-animation': {
      const run = state.modal?.confirm;
      if (typeof run === 'function') run(actionEl.dataset.value === '1');
      closeModal();
      break;
    }
    case 'confirm-delete': {
      const run = state.modal?.confirm;
      closeModal();
      if (typeof run === 'function') {
        Promise.resolve()
          .then(run)
          .catch((error) => {
            console.error('删除失败', error);
            showToast(`删除失败：${error.message || '请重试'}`, 'error', 4200);
          });
      }
      break;
    }
    case 'add-extra-field':
      addExtraFieldFromButton(actionEl);
      break;
    case 'field-weight': {
      if (!state.modal?.key) break;
      const raw = actionEl.dataset.value;
      const weight = ['300', '400', '500', '600', '700'].includes(raw) ? Number(raw) : 'auto';
      setFieldStyleValue(state.modal.key, { weight });
      syncFieldWeightUi(weight);
      break;
    }
    case 'field-style-reset':
      resetFieldStyle();
      break;
    case 'field-content-reset':
      resetFieldContent();
      break;
    case 'brand-mapping-add-brand':
      void addBrandMappingFromModal('brand');
      break;
    case 'brand-mapping-add-model':
      void addBrandMappingFromModal('model');
      break;
    case 'brand-mapping-fill-model':
      fillBrandMappingFromCurrent('model');
      break;
    case 'brand-mapping-fill-brand':
      fillBrandMappingFromCurrent('brand');
      break;
    case 'open-brand-mapping-builtin-model':
      openBrandMappingBuiltinModal('model');
      break;
    case 'open-brand-mapping-builtin-brand':
      openBrandMappingBuiltinModal('brand');
      break;
    case 'delete-brand-mapping':
      openDeleteBrandMappingModal(value);
      break;
    case 'brand-mapping-export':
      void exportBrandMappings();
      break;
    case 'brand-mapping-import':
      dom.brandMappingInput?.click();
      break;
    case 'brand-mapping-import-confirm':
      resolveBrandMappingPrompt(true);
      closeModal();
      break;
    case 'brand-mapping-import-cancel':
      resolveBrandMappingPrompt(null);
      closeModal();
      break;
    case 'brand-mapping-conflict-overwrite': {
      const applyAll = Boolean(
        dom.modalRoot.querySelector('#brandMappingConflictApplyAll')?.checked,
      );
      resolveBrandMappingPrompt({ overwrite: true, applyAll });
      closeModal();
      break;
    }
    case 'brand-mapping-conflict-skip': {
      const applyAll = Boolean(
        dom.modalRoot.querySelector('#brandMappingConflictApplyAll')?.checked,
      );
      resolveBrandMappingPrompt({ overwrite: false, applyAll });
      closeModal();
      break;
    }
    case 'brand-mapping-conflict-cancel':
      resolveBrandMappingPrompt(null);
      closeModal();
      break;
    case 'gps-display-mode': {
      if (state.modal?.type !== 'field-style' || state.modal.key !== 'gps') break;
      updateGpsSettings({ displayMode: value });
      renderInspector();
      refreshGpsFieldStyleModal();
      break;
    }
    case 'gps-separator': {
      if (state.modal?.type !== 'field-style' || state.modal.key !== 'gps') break;
      updateGpsSettings({ separator: value });
      renderInspector();
      refreshGpsFieldStyleModal();
      break;
    }
    case 'pick-media-source': {
      if (state.modal?.type !== 'media-source') break;
      closeModal();
      openMediaPickerWithSource(value);
      break;
    }
    case 'open-gps-provider': {
      if (state.modal?.type !== 'field-style' || state.modal.key !== 'gps') break;
      const settings = normalizeGpsSettings(state.config.gps);
      openModal(buildGpsProviderModalHtml({ current: settings.provider }), {
        type: 'gps-provider',
      });
      break;
    }
    case 'pick-gps-provider': {
      if (state.modal?.type !== 'gps-provider') break;
      updateGpsSettings({ provider: value });
      closeModal();
      renderInspector();
      refreshGpsFieldStyleModal();
      break;
    }
    case 'open-gps-api-key': {
      const provider = gpsProviderById(normalizeGpsSettings(state.config.gps).provider);
      if (!provider) break;
      openModal(buildGpsApiKeyModalHtml({ provider, apiKey: getGpsApiKey(provider.id) }), {
        type: 'gps-api-key',
        key: provider.id,
      });
      break;
    }
    case 'gps-api-key-toggle': {
      if (state.modal?.type !== 'gps-api-key') break;
      const input = dom.modalRoot.querySelector('#gpsApiKeyInput');
      if (!(input instanceof HTMLInputElement)) break;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      const label = reveal ? '隐藏 API KEY' : '显示 API KEY';
      actionEl.innerHTML = icon(reveal ? 'eyeOff' : 'eye', 15);
      actionEl.setAttribute('aria-label', label);
      actionEl.setAttribute('title', label);
      actionEl.setAttribute('aria-pressed', String(reveal));
      break;
    }
    case 'gps-api-key-save': {
      if (state.modal?.type !== 'gps-api-key') break;
      const providerId = state.modal.key;
      const input = dom.modalRoot.querySelector('#gpsApiKeyInput');
      if (!setGpsApiKey(providerId, input?.value || '')) {
        showToast('无法保存 API KEY，请检查浏览器存储权限', 'error', 3600);
        break;
      }
      closeModal();
      refreshGpsFieldStyleModal();
      renderInspector();
      schedulePreviewIfReady();
      showToast(input?.value ? 'API KEY 已保存到本机' : '已清除 API KEY', 'success', 2800);
      break;
    }
    case 'gps-api-key-clear': {
      if (state.modal?.type !== 'gps-api-key') break;
      setGpsApiKey(state.modal.key, '');
      closeModal();
      refreshGpsFieldStyleModal();
      renderInspector();
      schedulePreviewIfReady();
      showToast('已清除 API KEY', 'success', 2400);
      break;
    }
    case 'settings-theme':
      applyThemePreference(value);
      refreshSettingsModal();
      break;
    case 'settings-animation':
      writeAnimationPerformanceMode(value);
      refreshSettingsModal();
      break;
    case 'settings-shutter-sound':
      setShutterSoundPreferenceMode(value);
      refreshSettingsModal();
      break;
    case 'settings-sync-encode':
      writeSyncEncodeMode(value);
      refreshSettingsModal();
      break;
    case 'settings-export-mode':
      state.exportFallback.preferDownload = value === 'download';
      writeExportFallbackPreferences();
      refreshSettingsModal();
      break;
    case 'settings-batch-download':
      state.exportFallback.preferZip = value === 'zip';
      writeExportFallbackPreferences();
      refreshSettingsModal();
      break;
    case 'open-gps-url':
      openExternalUrl(actionEl.dataset.url);
      break;
    case 'date-separator-quick':
      setDateSeparator(value);
      break;
    case 'model-brand-auto':
      setModelBrandAuto(state.config.modelBrandAuto !== true);
      break;
    case 'field-style-confirm': {
      if (state.modal?.type === 'field-style' && state.modal.key === 'shutter') {
        const input = dom.modalRoot.querySelector('#fieldContentInput');
        if (input?.classList.contains('is-invalid')) break;
      }
      commitFieldStyleSession();
      closeModal();
      break;
    }
    case 'affix-style-confirm':
      commitAffixStyleSession();
      closeModal();
      break;
    case 'field-affix-style': {
      const fieldKey = state.modal?.key;
      const side = actionEl.dataset.affix;
      if (fieldKey && side) openAffixStyleModal(fieldKey, side);
      break;
    }
    case 'field-vertical': {
      if (!state.modal?.key) break;
      const vertical = clampNumber(Number(actionEl.dataset.value), 0, 100);
      setFieldStyleValue(state.modal.key, { vertical });
      syncVerticalUi('fieldVertical', vertical);
      break;
    }
    case 'affix-vertical': {
      const target = affixStyleTargetFromModal();
      if (!target) break;
      const vertical = clampNumber(Number(actionEl.dataset.value), 0, 100);
      setAffixStyleValue(target.fieldKey, target.side, { vertical });
      syncVerticalUi('affixVertical', vertical);
      break;
    }
    case 'affix-style-reset': {
      const target = affixStyleTargetFromModal();
      if (!target) break;
      clearAffixStyle(target.fieldKey, target.side);
      openAffixStyleModal(target.fieldKey, target.side, { replace: true });
      break;
    }
    case 'affix-weight': {
      const target = affixStyleTargetFromModal();
      if (!target) break;
      const raw = actionEl.dataset.value;
      setAffixStyleValue(target.fieldKey, target.side, {
        weight: ['300', '400', '500', '600', '700'].includes(raw) ? Number(raw) : 'auto',
      });
      openAffixStyleModal(target.fieldKey, target.side, { replace: true });
      break;
    }
    case 'save-preset':
      void saveCurrentPreset();
      break;
    case 'export-preset':
      void exportUserPreset(actionEl.dataset.value);
      break;
    case 'import-presets':
      dom.presetInput?.click();
      break;
    case 'apply-preset':
      openApplyPresetModal(actionEl.dataset.value);
      break;
    case 'rename-preset':
      openRenamePresetModal(actionEl.dataset.value);
      break;
    case 'confirm-rename-preset':
      void renamePresetFromModal(actionEl.dataset.value);
      break;
    case 'confirm-apply-preset': {
      const presetId = actionEl.dataset.value;
      closeModal();
      if (presetId) applyPreset(presetId);
      break;
    }
    case 'delete-preset':
      openDeletePresetModal(actionEl.dataset.value);
      break;
    default:
      break;
  }
}

function handleModalDoubleClick(event) {
  if (state.modal?.type !== 'presets') return;
  if (!event.target.closest('.modal')) return;
  const presetItem = event.target.closest('.preset-item');
  if (!presetItem || event.target.closest('button')) return;
  forceFillPresetNameFromRow(presetItem);
}

function trapModalFocus(event) {
  if (!state.modal || event.key !== 'Tab') return;
  const trapRoot = state.modal?.element || dom.modalRoot;
  const focusable = Array.from(
    trapRoot.querySelectorAll(
      'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((node) => node.offsetParent !== null);
  if (!focusable.length) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  } else if (!trapRoot.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  }
}

/* ------------------------------------------------------------------ */
/* User-uploaded logo                                                  */
/* ------------------------------------------------------------------ */

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

function parseSvgAspect(text) {
  try {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg') return null;
    const viewBox = svg.getAttribute('viewBox');
    if (viewBox) {
      const numbers = viewBox
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (numbers.length === 4 && numbers[2] > 0 && numbers[3] > 0) {
        return numbers[2] / numbers[3];
      }
    }
    const width = svg.getAttribute('width') || '';
    const height = svg.getAttribute('height') || '';
    const widthMatch = /^\s*([\d.]+)\s*(?:px|pt)?\s*$/i.exec(width);
    const heightMatch = /^\s*([\d.]+)\s*(?:px|pt)?\s*$/i.exec(height);
    if (widthMatch && heightMatch) {
      const w = Number(widthMatch[1]);
      const h = Number(heightMatch[1]);
      if (w > 0 && h > 0) return w / h;
    }
  } catch {
    /* ignore malformed SVG */
  }
  return null;
}

async function handleLogoFile(file) {
  if (!file || state.exporting) return;
  const name = file.name || '自定义标识';
  const type = String(file.type || '').toLowerCase();
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const isSvg = type === 'image/svg+xml' || ext === 'svg';
  const allowed =
    isSvg || ['image/png', 'image/jpeg', 'image/webp'].includes(type) || ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
  if (!allowed) {
    showToast('标识仅支持 SVG、PNG、WebP 或 JPG', 'error');
    return;
  }
  if (file.size > MAX_LOGO_BYTES) {
    showToast('标识文件超过 4 MB，请压缩后再上传', 'error');
    return;
  }

  try {
    const dataUrl = await readFileAsDataURL(file);
    const validationImage = await loadImageElement(dataUrl);
    let aspect = null;
    if (isSvg) {
      const svgText = await file.text();
      aspect = parseSvgAspect(svgText);
    }
    if (!aspect) {
      aspect = validationImage.naturalWidth / Math.max(1, validationImage.naturalHeight);
    }
    if (!Number.isFinite(aspect) || aspect <= 0) throw new Error('Invalid logo aspect ratio');

    const previewUrl = URL.createObjectURL(file);
    const previous = state.userLogo;
    state.userLogoVersion += 1;
    state.userLogo = {
      dataUrl,
      aspect,
      name,
      kind: isSvg ? 'image/svg+xml' : type || 'image',
      previewUrl,
    };
    if (previous?.previewUrl && previous.previewUrl !== previewUrl) {
      safeRevokeUrl(previous.previewUrl);
    }

    const persisted = await saveUserLogo({
      dataUrl,
      aspect,
      name,
      kind: isSvg ? 'image/svg+xml' : type || 'image',
    });

    mutateConfig(
      (config) => {
        config.logo.mode = 'upload';
        config.logo.prevMode = 'upload';
      },
      { rerender: true },
    );
    showToast(
      persisted.persisted
        ? '自定义标识已添加'
        : '标识已添加，但无法持久保存，本次会话仍可使用',
      'success',
      3800,
    );
  } catch (error) {
    console.error('无法读取标识文件', error);
    showToast('无法读取这个标识文件，请尝试 SVG、PNG 或透明底图片', 'error', 4200);
  }
}

async function handlePatternFiles(fileList) {
  if (state.exporting) return;
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const current = Array.isArray(state.config.customPatterns)
    ? state.config.customPatterns
    : [];
  const remaining = CUSTOM_PATTERN_LIMIT - current.length;
  if (remaining <= 0) {
    showToast(`最多可以添加 ${CUSTOM_PATTERN_LIMIT} 个自定义图案`, 'info');
    return;
  }

  const entries = [];
  const assets = [];
  let rejected = 0;

  for (const file of files.slice(0, remaining)) {
    const name = String(file.name || '')
      .replace(/\.[^.]+$/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 32);
    const type = String(file.type || '').toLowerCase();
    const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
    const isSvg = type === 'image/svg+xml' || ext === 'svg';
    const allowed =
      isSvg ||
      ['image/png', 'image/jpeg', 'image/webp'].includes(type) ||
      ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext);
    if (!allowed || file.size > MAX_LOGO_BYTES) {
      rejected += 1;
      continue;
    }
    try {
      const dataUrl = await readFileAsDataURL(file);
      const validationImage = await loadImageElement(dataUrl);
      let aspect = isSvg ? parseSvgAspect(await file.text()) : null;
      if (!aspect) {
        aspect = validationImage.naturalWidth / Math.max(1, validationImage.naturalHeight);
      }
      if (!Number.isFinite(aspect) || aspect <= 0) throw new Error('Invalid pattern aspect ratio');
      const id = newTokenId('pattern');
      const label = name || `自定义图案 ${current.length + entries.length + 1}`;
      entries.push({ id, name: label, scale: 1 });
      assets.push({
        id,
        dataUrl,
        aspect,
        name: label,
        kind: isSvg ? 'image/svg+xml' : type || 'image',
      });
    } catch (error) {
      console.warn('无法读取自定义图案', file?.name, error);
      rejected += 1;
    }
  }

  if (!entries.length) {
    showToast('无法读取这些图案，请尝试 PNG、SVG、WebP 或 JPG', 'error', 4200);
    return;
  }

  for (const asset of assets) {
    state.customPatternAssets.set(asset.id, asset);
  }
  const persisted = await saveCustomPatternAssets(
    Array.from(state.customPatternAssets.values()),
  );
  for (const entry of entries) {
    addDefinitionToOtherLayouts('customPatterns', { ...entry, enabled: true });
  }
  mutateConfig(
    (config) => {
      config.customPatterns = [
        ...entries.map((entry) => ({ ...entry, enabled: true })),
        ...(Array.isArray(config.customPatterns) ? config.customPatterns : []),
      ];
    },
    { rerender: true },
  );

  const skipped = files.length > remaining || rejected > 0;
  showToast(
    persisted.persisted
      ? skipped
        ? `已添加 ${entries.length} 个自定义图案，其余文件未添加`
        : `已添加 ${entries.length} 个自定义图案`
      : '图案已添加，但未能持久保存，本次会话仍可使用',
    persisted.persisted ? 'success' : 'info',
    4200,
  );
}

function removeCustomPattern(id) {
  if (state.exporting) return;
  const removeFrom = (target) => {
    if (!target) return false;
    const had = (Array.isArray(target.customPatterns) ? target.customPatterns : []).some(
      (entry) => entry.id === id,
    );
    if (Array.isArray(target.customPatterns)) {
      target.customPatterns = target.customPatterns.filter((entry) => entry.id !== id);
    }
    removeElementTokenFromGroups(target, `pattern:${id}`);
    return had;
  };
  if (isEditingMultiLayout()) {
    let removed = false;
    for (const layer of state.config.multiLayouts) removed = removeFrom(layer) || removed;
    if (removeFrom(state.config)) removed = true;
    if (!removed) return;
  } else {
    if (!removeFrom(state.config)) return;
  }
  state.customPatternAssets.delete(id);
  state.logoCache.delete(`pattern:${id}`);
  state.configVersion += 1;
  saveConfigNow();
  renderInspector();
  schedulePreviewIfReady();
  void saveCustomPatternAssets(Array.from(state.customPatternAssets.values()));
}

function cleanFontName(fileName) {
  const name = String(fileName || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 56);
  return name || '自定义字体';
}

async function handleFontFile(file) {
  if (!file || state.exporting) return;
  if (typeof FontFace === 'undefined') {
    showToast('当前环境不支持自定义字体，请更新后再试', 'error');
    return;
  }
  if (state.userFonts.length >= MAX_USER_FONTS) {
    showToast(`最多保存 ${MAX_USER_FONTS} 个自定义字体，请先移除不用的字体`, 'info', 4200);
    return;
  }
  const name = file.name || 'font';
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const type = String(file.type || '').toLowerCase();
  const allowedExt = ['ttf', 'otf', 'woff', 'woff2'];
  const allowed =
    allowedExt.includes(ext) ||
    /^(font\/(ttf|otf|woff|woff2)|application\/(x-font-ttf|x-font-opentype|font-woff|font-woff2|octet-stream))$/.test(
      type,
    );
  if (!allowed) {
    showToast('字体仅支持 TTF、OTF、WOFF 或 WOFF2 文件', 'error');
    return;
  }
  if (file.size > MAX_FONT_BYTES) {
    showToast('字体文件超过 50 MB，请压缩或裁剪后再上传', 'error', 4200);
    return;
  }

  try {
    const buffer = await file.arrayBuffer();
    if (!buffer || buffer.byteLength < 24) throw new Error('Font file is empty');
    const id = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const family = `LKFont-${id}`;
    // FontFace may take ownership of the passed buffer, so keep a copy for
    // persistence and for the Blob stored in IndexedDB.
    // Register as a regular face so canvas weight 600 can synthesize a bold
    // hierarchy for the identity line while regular text stays crisp.
    const face = new FontFace(family, buffer.slice(0), { style: 'normal' });
    await face.load();
    document.fonts.add(face);

    const record = {
      id,
      family,
      name: cleanFontName(file.name),
      size: file.size,
      format: ext,
      addedAt: Date.now(),
      blob: new Blob([buffer], { type: file.type || `font/${ext}` }),
    };
    state.userFonts.push(record);
    const persisted = await saveUserFont(record);

    const uploadTarget = state.fontUploadTarget;
    state.fontUploadTarget = 'typography';
    mutateConfig(
      (config) => {
        if (uploadTarget === 'logo') {
          config.logo.font = `user:${id}`;
        } else {
          config.typography = config.typography || {};
          config.typography.fontId = `user:${id}`;
        }
      },
      { rerender: true },
    );
    showToast(
      persisted
        ? `字体「${record.name}」已添加`
        : '字体已载入，但无法持久保存，本次会话仍可使用',
      'success',
      4000,
    );
  } catch (error) {
    console.error('无法载入字体文件', error);
    showToast('无法载入这个字体文件，请确认它是有效的 TTF、OTF、WOFF 或 WOFF2', 'error', 4800);
  }
}

async function handleRemoveFont(fontId) {
  if (state.exporting) return;
  const record = state.userFonts.find((font) => font.id === fontId);
  if (!record) return;
  state.userFonts = state.userFonts.filter((font) => font.id !== fontId);
  await deleteUserFont(fontId);
  mutateConfig(
    (config) => {
      if (config.typography?.fontId === `user:${fontId}`) {
        config.typography.fontId = 'mixed';
      }
      if (config.logo?.font === `user:${fontId}`) {
        config.logo.font = 'mashan';
      }
    },
    { rerender: true },
  );
  showToast(`已移除字体「${record.name}」`, 'success');
}

async function initUserFonts() {
  let records = [];
  try {
    records = await loadUserFonts();
  } catch {
    records = [];
  }
  records.sort((a, b) => a.addedAt - b.addedAt);
  for (const record of records) {
    try {
      const buffer = await record.blob.arrayBuffer();
      const face = new FontFace(record.family, buffer, { style: 'normal' });
      await face.load();
      document.fonts.add(face);
      state.userFonts.push(record);
    } catch (error) {
      console.warn('无法恢复自定义字体', record.name, error);
    }
  }
  if (
    typeof state.config.logo?.font === 'string' &&
    state.config.logo.font.startsWith('user:') &&
    !state.userFonts.some((font) => `user:${font.id}` === state.config.logo.font)
  ) {
    state.config.logo.font = 'mashan';
    state.configVersion += 1;
    saveConfigNow();
  }
  const selected = state.config.typography?.fontId || 'mixed';
  if (
    typeof selected === 'string' &&
    selected.startsWith('user:') &&
    !state.userFonts.some((font) => `user:${font.id}` === selected)
  ) {
    state.config.typography = state.config.typography || {};
    state.config.typography.fontId = 'mixed';
    state.configVersion += 1;
    saveConfigNow();
  }
  let removedFieldFont = false;
  const cleanRemovedUserFont = (style) => {
    if (
      style &&
      typeof style.font === 'string' &&
      style.font.startsWith('user:') &&
      !state.userFonts.some((font) => `user:${font.id}` === style.font)
    ) {
      style.fontFollow = true;
      delete style.font;
      removedFieldFont = true;
    }
  };
  for (const style of Object.values(state.config.fieldStyles || {})) {
    cleanRemovedUserFont(style);
  }
  eachAffixStyle(state.config, cleanRemovedUserFont);
  if (removedFieldFont) {
    state.configVersion += 1;
    saveConfigNow();
  }
  if (state.config.logo?.mode === 'text') {
    void ensureLogoFontLoaded(state.config.logo.font, state.config.logo.text).then(() => {
      if (getSelected()) schedulePreviewIfReady();
    });
  }
  if (getSelected()) {
    renderInspector();
    schedulePreviewIfReady();
  }
}

async function initUserPatterns() {
  try {
    const assets = await loadCustomPatternAssets();
    state.customPatternAssets = new Map(assets.map((asset) => [asset.id, asset]));
  } catch {
    state.customPatternAssets = new Map();
  }
  if (getSelected()) {
    renderInspector();
    schedulePreviewIfReady();
  }
}

async function initUserPresets() {
  try {
    await ensureBuiltInPresetsSeeded();
    state.userPresets = await loadUserPresets();
  } catch {
    state.userPresets = [];
  }
}

function installUserLogoAsset(asset) {
  if (!asset?.dataUrl) return false;
  let previewUrl = asset.dataUrl;
  try {
    previewUrl = URL.createObjectURL(dataUrlToBlob(asset.dataUrl));
  } catch {
    previewUrl = asset.dataUrl;
  }
  const previous = state.userLogo;
  state.userLogoVersion += 1;
  const next = {
    dataUrl: asset.dataUrl,
    aspect: Number(asset.aspect) || 1,
    name: asset.name || '自定义标识',
    kind: asset.kind || 'image',
    previewUrl,
  };
  state.userLogo = next;
  if (previous?.previewUrl && previous.previewUrl !== previewUrl) {
    safeRevokeUrl(previous.previewUrl);
  }
  void saveUserLogo({
    dataUrl: next.dataUrl,
    aspect: next.aspect,
    name: next.name,
    kind: next.kind,
  });
  return true;
}

async function initUserLogo() {
  let stored = null;
  try {
    stored = await loadUserLogo();
  } catch {
    stored = null;
  }
  if (stored) {
    let previewUrl = stored.dataUrl;
    try {
      previewUrl = URL.createObjectURL(dataUrlToBlob(stored.dataUrl));
    } catch {
      previewUrl = stored.dataUrl;
    }
    state.userLogo = { ...stored, previewUrl };
    state.userLogoVersion += 1;
  }
  if (state.config.logo.mode === 'upload' && !state.userLogo) {
    state.config.logo.mode = 'auto';
    state.config.logo.prevMode = 'auto';
    saveConfigNow();
  }
  if (getSelected()) {
    renderInspector();
    schedulePreviewIfReady();
  }
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

function safePresetFilename(name) {
  const safe = String(name || '')
    .replace(/\.json$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/, '')
    .trim()
    .slice(0, 80);
  return safe || '预设';
}

function safeStem(name) {
  const stem = String(name || 'photo')
    .replace(/\.[^.]+$/, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return stem || 'photo';
}

function exportDateTag(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  return `${year}-${month}-${day}-${hours}${minutes}${seconds}`;
}

function uniqueEntryName(filename, used) {
  if (!used.has(filename.toLowerCase())) {
    used.add(filename.toLowerCase());
    return filename;
  }
  const dot = filename.lastIndexOf('.');
  const stem = dot > 0 ? filename.slice(0, dot) : filename;
  const ext = dot > 0 ? filename.slice(dot) : '';
  let index = 2;
  let candidate = `${stem}-${index}${ext}`;
  while (used.has(candidate.toLowerCase())) {
    index += 1;
    candidate = `${stem}-${index}${ext}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function createExportAbortError() {
  if (typeof DOMException === 'function') {
    return new DOMException('已取消导出', 'AbortError');
  }
  const error = new Error('已取消导出');
  error.name = 'AbortError';
  return error;
}

function throwIfExportAborted(signal) {
  if (signal?.aborted) throw createExportAbortError();
}

function isExportAbortedError(error) {
  return error?.name === 'AbortError' || /已取消/.test(String(error?.message || ''));
}

function cancelExport() {
  const controller = state.exportAbort;
  if (
    !state.exporting ||
    state.exportCancelable === false ||
    !controller ||
    controller.signal.aborted
  ) {
    return;
  }
  controller.abort();
  hideExportLoadingToast();
  if (dom.exportProgress && !dom.exportProgress.hidden) {
    dom.exportProgressText.textContent = '正在取消导出…';
    dom.exportProgressBar.style.width = '0%';
  }
  showToast('正在取消导出…', 'info', 1800);
}

const exportBlocking = {
  active: false,
  lastFocus: null,
  appInert: false,
  modalInert: false,
};

function updateExportBlockingButtonPosition() {
  if (!exportBlocking.active || !dom.exportBlockingLayer || dom.exportBlockingLayer.hidden) {
    return;
  }
  if (state.exportCancelable === false) return;
  const source = dom.exportAllBtn;
  const target = dom.exportFloatingCancel;
  if (!source || !target) return;
  const rect = source.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  target.style.left = `${rect.left}px`;
  target.style.top = `${rect.top}px`;
  target.style.width = `${rect.width}px`;
  target.style.height = `${rect.height}px`;
}

function activateExportBlockingUi() {
  if (exportBlocking.active) return;
  const layer = dom.exportBlockingLayer;
  if (!layer) return;
  exportBlocking.lastFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  exportBlocking.appInert = Boolean(dom.app?.inert);
  exportBlocking.modalInert = Boolean(dom.modalRoot?.inert);
  const cancelable = state.exportCancelable !== false;
  dom.exportAllBtn?.classList.toggle('is-export-source-hidden', cancelable);
  if (dom.exportFloatingCancel) dom.exportFloatingCancel.hidden = !cancelable;
  if (dom.app) dom.app.inert = true;
  if (dom.modalRoot) dom.modalRoot.inert = true;
  layer.hidden = false;
  exportBlocking.active = true;
  updateExportBlockingButtonPosition();
  if (cancelable) {
    try {
      dom.exportFloatingCancel?.focus({ preventScroll: true });
    } catch {
      /* Focus is an enhancement; the overlay still blocks interaction. */
    }
  }
}

function deactivateExportBlockingUi() {
  const layer = dom.exportBlockingLayer;
  if (!exportBlocking.active) {
    if (layer) layer.hidden = true;
    dom.exportAllBtn?.classList.remove('is-export-source-hidden');
    if (dom.exportFloatingCancel) dom.exportFloatingCancel.hidden = false;
    return;
  }
  const lastFocus = exportBlocking.lastFocus;
  if (layer) layer.hidden = true;
  dom.exportAllBtn?.classList.remove('is-export-source-hidden');
  if (dom.exportFloatingCancel) dom.exportFloatingCancel.hidden = false;
  if (dom.app) dom.app.inert = exportBlocking.appInert;
  if (dom.modalRoot) dom.modalRoot.inert = exportBlocking.modalInert;
  exportBlocking.active = false;
  exportBlocking.lastFocus = null;
  if (
    lastFocus instanceof HTMLElement &&
    lastFocus.isConnected &&
    !lastFocus.closest('[inert]')
  ) {
    try {
      lastFocus.focus({ preventScroll: true });
    } catch {
      /* ignore */
    }
  }
}

function syncExportBlockingUi() {
  if (state.exporting && state.exportAbort) {
    activateExportBlockingUi();
    updateExportBlockingButtonPosition();
  } else {
    deactivateExportBlockingUi();
  }
}

async function encodeWebviewCanvas(canvas, mime, quality, signal) {
  throwIfExportAborted(signal);
  // Let the export loading toast paint (and its compositor spinner start)
  // before the synchronous data-URL encoder takes over the main thread.
  await new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(done));
      setTimeout(done, 100);
    } else {
      setTimeout(done, 0);
    }
  });
  throwIfExportAborted(signal);
  const dataUrl = canvas.toDataURL(mime, quality);
  if (!dataUrl || dataUrl === 'data:,') {
    throw new Error('无法编码这张图片');
  }
  const blob = dataUrlToBlob(dataUrl);
  throwIfExportAborted(signal);
  if (!blob || !blob.size) throw new Error('无法编码这张图片');
  return blob;
}

function canvasToBlobAsync(canvas, mime, quality, signal = null) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createExportAbortError());
      return;
    }
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', onAbort);
      reject(createExportAbortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    canvas.toBlob(
      (blob) => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', onAbort);
        if (blob) resolve(blob);
        else reject(new Error('无法编码这张图片'));
      },
      mime,
      quality,
    );
  });
}

function canvasToBlob(canvas, mime, quality, signal = null, options = {}) {
  // Android WebView 147+ can starve canvas encoding idle tasks while a page
  // is static, making toBlob() wait for Chromium's 4s/5.7s fallback timeout
  // (and then encode). toDataURL() encodes synchronously and avoids it.
  // Re-check now: Via can change its UA between WebView and desktop modes
  // without reloading, so a class set only at boot would be stale.
  const forceSyncEncode = options.forceSyncEncode === true;
  if (
    shouldUseSyncEncode(forceSyncEncode) &&
    typeof canvas.toDataURL === 'function'
  ) {
    return encodeWebviewCanvas(canvas, mime, quality, signal).catch((error) => {
      if (isExportAbortedError(error) || signal?.aborted) throw error;
      console.warn('WebView 同步编码失败，回退异步编码', error);
      return canvasToBlobAsync(canvas, mime, quality, signal);
    });
  }
  return canvasToBlobAsync(canvas, mime, quality, signal);
}

async function exportMediaItem(item, options = {}) {
  throwIfExportAborted(options.signal);
  if (item.kind === 'video') return exportVideoItem(item, options);
  return exportImageItem(item, options);
}

async function exportImageItem(
  item,
  { signal = null, maskOnly = false, forceSyncEncode = false } = {},
) {
  const exportStartedAt = performance.now();
  throwIfExportAborted(signal);
  normalizeElementGroups(state.config);
  const gpsConfig = gpsSettingsConfigForImage(state.config);
  if (gpsConfig) {
    await ensureGpsLocation(item.meta, gpsConfig);
    throwIfExportAborted(signal);
  }
  const output = state.config.output;
  const format = maskOnly ? FORMATS.png : FORMATS[output.format] || FORMATS.jpeg;
  const quality = clampNumber(output.quality, 0.6, 1);
  const keepExif = output.keepExif === true;
  const keepGps = output.keepGps === true;
  const cachedHandle =
    item.kind === 'image' && state.decoded?.id === item.id ? state.decoded.handle : null;
  const handle = cachedHandle || (await decodeImageFile(item.file, { signal }));
  const borrowedHandle = Boolean(cachedHandle);
  const decodeEnd = performance.now();
  const timings = {
    decodeMs: decodeEnd - exportStartedAt,
    decodeReused: borrowedHandle,
  };
  let canvas = null;
  try {
    throwIfExportAborted(signal);
    syncLayoutWorkspace(state.config);
    canvas = document.createElement('canvas');
    let outputW;
    let outputH;
    let prepareEnd;
    if (state.config.layoutMode === 'multi') {
      const layers = await prepareMultiRenderLayers(handle.drawable, item.meta, state.config);
      throwIfExportAborted(signal);
      prepareEnd = performance.now();
      timings.prepareMs = prepareEnd - decodeEnd;
      const info = maskOnly
        ? paintMultiMaskToCanvas(canvas, handle.drawable, item.meta, layers)
        : paintMultiToCanvas(canvas, handle.drawable, item.meta, layers);
      outputW = info.width;
      outputH = info.height;
    } else {
      let renderConfig = effectiveConfigForImage(handle.drawable, item.meta, state.config);
      await ensureFieldFontsLoaded(renderConfig);
      throwIfExportAborted(signal);
      const logo = await loadLogoAsset(item.meta, renderConfig);
      throwIfExportAborted(signal);
      renderConfig = {
        ...renderConfig,
        _patternImages: await loadPatternImages(renderConfig),
      };
      throwIfExportAborted(signal);
      prepareEnd = performance.now();
      timings.prepareMs = prepareEnd - decodeEnd;
      const painter = maskOnly ? paintMaskToCanvas : paintToCanvas;
      const result = painter(
        canvas,
        handle.drawable,
        item.meta,
        renderConfig,
        logo,
      );
      outputW = result.width;
      outputH = result.height;
    }
    const renderEnd = performance.now();
    timings.renderMs = renderEnd - prepareEnd;
    let blob = await canvasToBlob(canvas, format.mime, quality, signal, {
      forceSyncEncode,
    });
    const encodeEnd = performance.now();
    timings.encodeMs = encodeEnd - renderEnd;
    throwIfExportAborted(signal);
    if (maskOnly) {
      return {
        blob,
        filename: `${safeStem(item.name)}-watermark-mask-${exportDateTag()}.png`,
        metadata: null,
        timings,
      };
    }
    let metadata = null;
    // Metadata is never converted between containers. Only a same-format
    // export may carry over the EXIF / GPS blocks from the original file.
    const sourceFormat = formatKeyFromMime(item.meta?.mime || item.file?.type, item.name);
    const sameFormat = Boolean(sourceFormat && sourceFormat === output.format);
    if (sameFormat && (keepExif || keepGps)) {
      throwIfExportAborted(signal);
      const metadataOptions = { keepExif, keepGps, width: outputW, height: outputH };
      metadata =
        output.format === 'jpeg'
          ? await addJpegMetadata(blob, item.file, metadataOptions)
          : output.format === 'png'
            ? await addPngMetadata(blob, item.file, metadataOptions)
            : await addWebpMetadata(blob, item.file, metadataOptions);
      blob = metadata.blob;
    }
    timings.metadataMs = performance.now() - encodeEnd;
    throwIfExportAborted(signal);
    const filename = `${safeStem(item.name)}-watermark-${exportDateTag()}.${format.ext}`;
    return { blob, filename, metadata, timings };
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (!borrowedHandle) safeClose(handle);
  }
}

async function exportVideoMaskItem(item, { signal = null } = {}) {
  throwIfExportAborted(signal);
  const gpsConfig = gpsSettingsConfigForImage(state.config);
  if (gpsConfig) {
    await ensureGpsLocation(item.meta, gpsConfig);
    throwIfExportAborted(signal);
  }
  const handle = await decodeVideoPreview(item.file, {
    maxEdge: Number.POSITIVE_INFINITY,
    signal,
  });
  const sceneCanvas = document.createElement('canvas');
  try {
    throwIfExportAborted(signal);
    if (state.config.layoutMode === 'multi') {
      syncLayoutWorkspace(state.config);
      const layers = await prepareMultiRenderLayers(handle.drawable, item.meta, state.config);
      throwIfExportAborted(signal);
      paintMultiMaskToCanvas(sceneCanvas, handle.drawable, item.meta, layers);
    } else {
      let renderConfig = effectiveConfigForImage(handle.drawable, item.meta, state.config);
      await ensureFieldFontsLoaded(renderConfig);
      throwIfExportAborted(signal);
      const logo = await loadLogoAsset(item.meta, renderConfig);
      renderConfig = {
        ...renderConfig,
        _patternImages: await loadPatternImages(renderConfig),
      };
      throwIfExportAborted(signal);
      paintMaskToCanvas(
        sceneCanvas,
        handle.drawable,
        item.meta,
        renderConfig,
        logo,
      );
    }
    const blob = await canvasToBlob(sceneCanvas, FORMATS.png.mime, undefined, signal);
    throwIfExportAborted(signal);
    return {
      blob,
      filename: `${safeStem(item.name)}-watermark-mask-${exportDateTag()}.png`,
      metadata: null,
    };
  } finally {
    sceneCanvas.width = 0;
    sceneCanvas.height = 0;
    safeClose(handle);
  }
}

async function exportVideoItem(item, { onProgress, signal = null, maskOnly = false } = {}) {
  const exportStartedAt = performance.now();
  throwIfExportAborted(signal);
  if (maskOnly) return exportVideoMaskItem(item, { signal });
  if (typeof VideoDecoder === 'undefined' || typeof VideoEncoder === 'undefined') {
    throw new Error('当前环境不支持视频处理，请使用新版 Chrome 或 Edge');
  }
  const handle = await decodeVideoPreview(item.file, { signal });
  const decodeEnd = performance.now();
  const timings = { decodeMs: decodeEnd - exportStartedAt };
  const sceneCanvas = document.createElement('canvas');
  try {
    throwIfExportAborted(signal);
    syncLayoutWorkspace(state.config);
    if (state.config.layoutMode === 'multi') {
      const layers = await prepareMultiRenderLayers(handle.drawable, item.meta, state.config);
      throwIfExportAborted(signal);
      if (state.config.video?.fixAutoColor === true) {
        for (const layer of layers) {
          if (layer.style !== 'frame' && layer.style !== 'board') continue;
          if (layer.paperPreset === 'auto') {
            layer._fixedAccentPalette = deriveAccentPalette(handle.drawable);
          } else if (layer.paperPreset === 'blur') {
            layer._fixedPaperImage = handle.drawable;
          }
        }
      }
      const prepareEnd = performance.now();
      timings.prepareMs = prepareEnd - decodeEnd;
      const probe = paintMultiToCanvas(
        sceneCanvas,
        handle.drawable,
        item.meta,
        layers,
      );
      const probeEnd = performance.now();
      timings.probeMs = probeEnd - prepareEnd;
      throwIfExportAborted(signal);
      const target = resolveVideoOutputResolution(
        probe.width,
        probe.height,
        state.config.output,
      );
      const encodeWidth = target.width;
      const encodeHeight = target.height;
      const bitrate = videoBitrateBps();
      const result = await exportVideoWatermark({
        file: item.file,
        width: encodeWidth,
        height: encodeHeight,
        bitrate,
        videoCodec: state.config.output?.videoCodec === 'hevc' ? 'hevc' : 'h264',
        onProgress,
        signal,
        renderFrame: (
          targetCanvas,
          frame,
          outputWidth = encodeWidth,
          outputHeight = encodeHeight,
        ) => {
          paintMultiToCanvas(sceneCanvas, frame, item.meta, layers);
          if (targetCanvas.width !== outputWidth || targetCanvas.height !== outputHeight) {
            targetCanvas.width = outputWidth;
            targetCanvas.height = outputHeight;
          }
          const context = targetCanvas.getContext('2d', { alpha: false });
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.fillStyle = '#000000';
          context.fillRect(0, 0, outputWidth, outputHeight);
          context.drawImage(sceneCanvas, 0, 0, outputWidth, outputHeight);
        },
      });
      timings.encodeMs = performance.now() - probeEnd;
      return {
        blob: result.blob,
        filename: `${safeStem(item.name)}-watermark-${exportDateTag()}.mp4`,
        metadata: null,
        cleanup: result.cleanup,
        timings,
        warning: [
          result.audioSkipped ? '原视频的音频编码不受支持，已仅导出画面' : '',
          result.downscaled
            ? `当前设备的 ${result.videoCodec === 'hevc' ? 'H.265' : 'H.264'} 编码器不支持 ${result.requestedWidth}×${result.requestedHeight}，已按 ${result.width}×${result.height} 导出`
            : '',
          result.codecFallback
            ? '当前设备不支持 H.265 (HEVC) 编码，已改用 H.264 导出'
            : '',
        ]
          .filter(Boolean)
          .join('；'),
      };
    }
    let renderConfig = effectiveConfigForImage(handle.drawable, item.meta, state.config);
    await ensureFieldFontsLoaded(renderConfig);
    throwIfExportAborted(signal);
    const logo = await loadLogoAsset(item.meta, renderConfig);
    renderConfig = {
      ...renderConfig,
      _patternImages: await loadPatternImages(renderConfig),
    };
    if (
      state.config.video?.fixAutoColor === true &&
      (renderConfig.style === 'frame' || renderConfig.style === 'board')
    ) {
      if (renderConfig.paperPreset === 'auto') {
        // Freeze the auto paper palette to the first frame for the whole video.
        renderConfig = {
          ...renderConfig,
          _fixedAccentPalette: deriveAccentPalette(handle.drawable),
        };
      } else if (renderConfig.paperPreset === 'blur') {
        // The blurred paper is derived from the frame itself; reuse frame one.
        renderConfig = {
          ...renderConfig,
          _fixedPaperImage: handle.drawable,
        };
      }
    }
    renderConfig = {
      ...resolveFrameAutoWidths(item.meta, renderConfig, logo),
      _frameAutoWidthsResolved: true,
    };
    const prepareEnd = performance.now();
    timings.prepareMs = prepareEnd - decodeEnd;
    throwIfExportAborted(signal);
    const probe = paintToCanvas(sceneCanvas, handle.drawable, item.meta, renderConfig, logo);
    const probeEnd = performance.now();
    timings.probeMs = probeEnd - prepareEnd;
    throwIfExportAborted(signal);
    const target = resolveVideoOutputResolution(
      probe.width,
      probe.height,
      state.config.output,
    );
    const encodeWidth = target.width;
    const encodeHeight = target.height;
    const bitrate = videoBitrateBps();
    const result = await exportVideoWatermark({
      file: item.file,
      width: encodeWidth,
      height: encodeHeight,
      bitrate,
      videoCodec: renderConfig.output?.videoCodec === 'hevc' ? 'hevc' : 'h264',
      onProgress,
      signal,
      renderFrame: (
        targetCanvas,
        frame,
        outputWidth = encodeWidth,
        outputHeight = encodeHeight,
      ) => {
        paintToCanvas(sceneCanvas, frame, item.meta, renderConfig, logo);
        if (targetCanvas.width !== outputWidth || targetCanvas.height !== outputHeight) {
          targetCanvas.width = outputWidth;
          targetCanvas.height = outputHeight;
        }
        const context = targetCanvas.getContext('2d', { alpha: false });
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.fillStyle = '#000000';
        context.fillRect(0, 0, outputWidth, outputHeight);
        context.drawImage(sceneCanvas, 0, 0, outputWidth, outputHeight);
      },
      workerRender: {
        meta: item.meta,
        config: renderConfig,
        logo,
        fonts: buildWorkerFontAssets(renderConfig, logo),
      },
    });
    timings.encodeMs = performance.now() - probeEnd;
    return {
      blob: result.blob,
      filename: `${safeStem(item.name)}-watermark-${exportDateTag()}.mp4`,
      metadata: null,
      cleanup: result.cleanup,
      timings,
      warning: [
        result.audioSkipped ? '原视频的音频编码不受支持，已仅导出画面' : '',
        result.downscaled
          ? `当前设备的 ${result.videoCodec === 'hevc' ? 'H.265' : 'H.264'} 编码器不支持 ${result.requestedWidth}×${result.requestedHeight}，已按 ${result.width}×${result.height} 导出`
          : '',
        result.codecFallback
          ? '当前设备不支持 H.265 (HEVC) 编码，已改用 H.264 导出'
          : '',
      ]
        .filter(Boolean)
        .join('；'),
    };
  } finally {
    sceneCanvas.width = 0;
    sceneCanvas.height = 0;
    safeClose(handle);
  }
}

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('读取导出文件失败'));
    reader.readAsDataURL(blob);
  });
}

async function streamBlobChunks(blob, writeChunk, signal = null) {
  // Use reasonably sized chunks: large enough to reduce bridge/IPC round
  // trips, small enough to avoid one huge base64 payload. A 2 MB slice is
  // about 2.67 MB of base64 text.
  const chunkSize = 2 * 1024 * 1024;
  for (let offset = 0; offset < blob.size; offset += chunkSize) {
    throwIfExportAborted(signal);
    const part = blob.slice(offset, Math.min(blob.size, offset + chunkSize));
    const dataUrl = await readBlobAsDataUrl(part);
    throwIfExportAborted(signal);
    const comma = dataUrl.indexOf(',');
    const payload = comma >= 0 ? dataUrl.slice(comma + 1) : '';
    if (!payload) throw new Error('导出文件分块读取失败');
    await writeChunk(payload);
  }
}

async function saveBlobToAndroidDirect(blob, filename, mime, signal = null) {
  const bridge = window.VersoMarkAndroid;
  if (
    !bridge ||
    typeof bridge.beginDirectFile !== 'function' ||
    typeof bridge.writeDirectChunk !== 'function' ||
    typeof bridge.finishDirectFile !== 'function'
  ) {
    return null;
  }
  throwIfExportAborted(signal);
  if (!bridge.beginDirectFile(filename, mime)) return false;
  try {
    await streamBlobChunks(
      blob,
      (payload) => {
        if (!bridge.writeDirectChunk(payload)) {
          throw new Error('Android 直接写入失败');
        }
      },
      signal,
    );
    throwIfExportAborted(signal);
    return Boolean(bridge.finishDirectFile());
  } catch (error) {
    try {
      bridge.abortDirectFile?.();
    } catch {
      /* ignore */
    }
    if (isExportAbortedError(error) || signal?.aborted) throw error;
    console.warn('Android 直接保存失败，尝试兼容写入', error);
    return false;
  }
}

async function saveBlobToAndroidChunked(blob, filename, mime, signal = null) {
  const bridge = window.VersoMarkAndroid;
  if (!bridge) return null;
  const canWriteDirect =
    typeof bridge.beginDirectFile === 'function' &&
    typeof bridge.writeDirectChunk === 'function' &&
    typeof bridge.finishDirectFile === 'function';
  if (canWriteDirect) {
    const direct = await saveBlobToAndroidDirect(blob, filename, mime, signal);
    if (direct === true) return true;
  }
  if (
    typeof bridge.beginStreamFile !== 'function' ||
    typeof bridge.writeStreamChunk !== 'function' ||
    typeof bridge.finishStreamFile !== 'function'
  ) {
    return canWriteDirect ? false : null;
  }
  throwIfExportAborted(signal);
  if (!bridge.beginStreamFile(filename, mime)) return false;
  try {
    await streamBlobChunks(
      blob,
      (payload) => {
        if (!bridge.writeStreamChunk(payload)) {
          throw new Error('Android 分块写入失败');
        }
      },
      signal,
    );
    throwIfExportAborted(signal);
    return Boolean(bridge.finishStreamFile());
  } catch (error) {
    try {
      bridge.abortStreamFile?.();
    } catch {
      /* ignore */
    }
    if (isExportAbortedError(error) || signal?.aborted) throw error;
    console.warn('Android 分块保存失败', error);
    return false;
  }
}

async function saveBlobToTauriChunked(blob, filename, destination, signal = null) {
  const internals = window.__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== 'function') return false;
  const invoke = (command, args) => internals.invoke(command, args);
  try {
    await invoke('begin_stream_file', {
      fileName: filename,
      useSelectedFolder: destination?.type === 'tauri-folder',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Older desktop builds do not have the streaming commands. Let the
    // existing WebView download handler save the file instead of failing.
    // Real write/permission errors must not be hidden behind that fallback.
    if (!/not found|unknown command/i.test(message)) throw error;
    try {
      await invoke('abort_stream_file', {});
    } catch {
      /* ignore */
    }
    console.warn('Desktop chunked save unavailable, falling back to download.', error);
    return false;
  }
  try {
    await streamBlobChunks(
      blob,
      (data) => invoke('write_stream_chunk', { data }),
      signal,
    );
    throwIfExportAborted(signal);
    await invoke('finish_stream_file', {});
    return true;
  } catch (error) {
    try {
      await invoke('abort_stream_file', {});
    } catch {
      /* ignore */
    }
    console.warn('Desktop chunked save failed', error);
    throw error;
  }
}

function supportsFolderExport() {
  return window.isSecureContext !== false && typeof window.showDirectoryPicker === 'function';
}

/**
 * Browsers do not expose a "multiple downloads" feature flag. Chromium-based
 * browsers and Firefox support it (often with a one-time permission prompt);
 * Safari and iOS do not reliably allow it, so keep the ZIP fallback there.
 */
function browserSupportsMultipleDownloads() {
  if (ANDROID_APP || isTauriDesktopApp()) return true;
  const ua = String(navigator.userAgent || '');
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return false;
  const isSafari = /Safari\//i.test(ua) && !/(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)\//i.test(ua);
  if (isSafari) return false;
  return Boolean(
    navigator.userAgentData?.brands?.length ||
      /(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)\//i.test(ua),
  );
}

function exportDestinationSupportsMultipleFiles(destination) {
  if (!destination) return false;
  if (
    destination.type === 'folder' ||
    destination.type === 'tauri-folder' ||
    destination.type === 'android'
  ) {
    return true;
  }
  return destination.type === 'download' && browserSupportsMultipleDownloads();
}

function isTauriDesktopApp() {
  return Boolean(
    window.__TAURI_INTERNALS__ &&
      typeof window.__TAURI_INTERNALS__.invoke === 'function',
  );
}

function versionDisplayLabel(version) {
  const text = String(version || '').trim().replace(/^v/i, '');
  return text ? `v${text}` : '';
}

function versionParts(value) {
  const text = String(value || '').trim().replace(/^v/i, '');
  const match = text.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/);
  if (!match) return null;
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4] ? match[4].split('.') : [],
  };
}

function isPrerelease(value) {
  const parts = versionParts(value);
  return Boolean(parts && parts.prerelease.length > 0);
}

function isNewerVersion(candidate, current) {
  const next = versionParts(candidate);
  const now = versionParts(current);
  if (!next || !now) return false;

  for (let index = 0; index < 3; index += 1) {
    if (next.core[index] > now.core[index]) return true;
    if (next.core[index] < now.core[index]) return false;
  }
  
  const nextPre = next.prerelease.length > 0;
  const nowPre = now.prerelease.length > 0;
  if (!nextPre && nowPre) return true;
  return false;
}

function showVersionUpdate(release, localVersion) {
  const latest = String(release?.tag_name || release?.name || '').trim();
  if (!isNewerVersion(latest, localVersion)) return;
  const latestLabel = versionDisplayLabel(latest);
  document.querySelectorAll('[data-app-version-host]').forEach((host) => {
    const badge = host.querySelector('.version-update');
    if (badge) badge.hidden = false;
    host.classList.add('has-update');
    host.title = `发现新版本 ${latestLabel}，点击查看`;
    host.setAttribute('aria-label', `应用版本 ${versionDisplayLabel(localVersion)}，发现新版本 ${latestLabel}，点击查看`);
  });
}

async function checkForAppUpdate(localVersion) {
  if (!localVersion || typeof fetch !== 'function') return;
  let release = null;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 6000) : 0;
  try {
    const response = await fetch(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!response.ok) return;
    release = await response.json();
  } catch {
    // Offline, rate-limited, and unsupported environments simply stay quiet.
    return;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
  if (!release) return;
  state.latestAppRelease = release;
  showVersionUpdate(release, localVersion);
}

function openReleasePage() {
  if (
    window.VersoMarkAndroid &&
    typeof window.VersoMarkAndroid.openExternalUrl === 'function'
  ) {
    window.VersoMarkAndroid.openExternalUrl(RELEASES_URL);
    return;
  }
  if (isTauriDesktopApp()) {
    window.__TAURI_INTERNALS__
      .invoke('open_release_page', {})
      .catch((error) => {
        console.warn('无法打开发布页面', error);
        showToast('无法打开外部链接', 'error', 3200);
      });
    return;
  }
  window.open(RELEASES_URL, '_blank', 'noopener,noreferrer');
}

function openExternalUrl(url) {
  const target = String(url || '').trim();
  if (!/^https:\/\//i.test(target)) return;
  if (
    window.VersoMarkAndroid &&
    typeof window.VersoMarkAndroid.openExternalUrl === 'function'
  ) {
    window.VersoMarkAndroid.openExternalUrl(target);
    return;
  }
  window.open(target, '_blank', 'noopener,noreferrer');
}

function prefersReducedMotion() {
  return Boolean(
    typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
}

function systemPrefersDark(systemDarkOverride) {
  if (typeof systemDarkOverride === 'boolean') return systemDarkOverride;
  try {
    const bridge = window.VersoMarkAndroid;
    if (bridge && typeof bridge.isSystemDark === 'function') {
      return Boolean(bridge.isSystemDark());
    }
  } catch {
    /* Fall back to the media query below. */
  }
  return Boolean(
    typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
}

function applyThemePreference(
  preference,
  { persist = true, systemDarkOverride = null } = {},
) {
  const nextPreference = THEME_PREFERENCES.includes(preference) ? preference : 'auto';
  state.themePreference = nextPreference;
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextPreference);
    } catch {
      /* Storage can be unavailable in private mode. */
    }
  }
  const systemDark = systemPrefersDark(systemDarkOverride);
  const resolved = nextPreference === 'auto' ? (systemDark ? 'dark' : 'light') : nextPreference;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themePreference = nextPreference;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute('content', resolved === 'dark' ? '#0E1410' : '#F0F2E7');
  try {
    const bridge = window.VersoMarkAndroid;
    if (bridge && typeof bridge.setThemeState === 'function') {
      bridge.setThemeState(resolved === 'dark', nextPreference);
    } else if (bridge && typeof bridge.setUiTheme === 'function') {
      bridge.setUiTheme(resolved === 'dark');
    }
  } catch {
    /* The native shell may not expose this bridge on every version. */
  }
}

function settingsModalState() {
  const browserCanDownload = !ANDROID_APP && !isTauriDesktopApp();
  return {
    themePreference: state.themePreference,
    animationMode: effectiveAnimationPerformanceMode(),
    shutterSoundMode: state.shutterSoundPreference || 'normal',
    syncEncodeMode: effectiveSyncEncodeMode(),
    canChooseDownload: browserCanDownload && supportsFolderExport(),
    canChooseZip: browserCanDownload,
    preferDownload: state.exportFallback.preferDownload,
    preferZip: state.exportFallback.preferZip,
  };
}

function openSettingsModal() {
  if (state.exporting) return;
  const html = buildSettingsModalHtml(settingsModalState());
  if (!html) return;
  openModal(html, { type: 'settings' });
}

function refreshSettingsModal() {
  if (state.modal?.type !== 'settings') return;
  replaceTopModal(buildSettingsModalHtml(settingsModalState()), { type: 'settings' });
}

function registerSystemThemeBridge() {
  window.__versomarkApplySystemTheme = (dark) => {
    if (state.themePreference !== 'auto') return;
    applyThemePreference('auto', { persist: false, systemDarkOverride: Boolean(dark) });
  };
}

function initTheme() {
  registerSystemThemeBridge();
  let preference = 'auto';
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (THEME_PREFERENCES.includes(stored)) preference = stored;
  } catch {
    /* Storage can be unavailable in private mode. */
  }
  applyThemePreference(preference, { persist: false });
  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    state.themeMedia = media;
    const onSystemThemeChange = () => {
      if (state.themePreference === 'auto') applyThemePreference('auto', { persist: false });
    };
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onSystemThemeChange);
    } else if (typeof media.addListener === 'function') {
      media.addListener(onSystemThemeChange);
    }
  }
}

/**
 * Reads the installed version from the host on Android and desktop. The web
 * build carries its version and source revision from Vite's build metadata.
 */
async function initAppVersion() {
  let version = '';
  try {
    if (
      ANDROID_APP &&
      window.VersoMarkAndroid &&
      typeof window.VersoMarkAndroid.getVersionName === 'function'
    ) {
      version = String(window.VersoMarkAndroid.getVersionName() || '').trim();
    } else if (isTauriDesktopApp()) {
      version = String(
        (await window.__TAURI_INTERNALS__.invoke('app_version')) || '',
      ).trim();
    }
  } catch (error) {
    console.warn('无法读取应用版本号', error);
  }
  const localVersion = version || WEB_BUILD_VERSION;
  state.appVersion = localVersion;
  const label = versionDisplayLabel(localVersion);
  document.querySelectorAll('[data-app-version]').forEach((element) => {
    element.textContent = label;
    element.hidden = !label;
    if (label) element.title = `应用版本 ${label}`;
    const host = element.closest('[data-app-version-host]');
    if (host) {
      host.hidden = !label;
      if (label) {
        host.title = `应用版本 ${label}，点击查看发布页面`;
        host.setAttribute('aria-label', `应用版本 ${label}，点击查看发布页面`);
      }
    }
  });
  // The public web page must not poll GitHub releases. Only the installed
  // Android / desktop shells perform update detection.
  if (localVersion && (ANDROID_APP || isTauriDesktopApp())) {
    void checkForAppUpdate(localVersion);
  }
}

function setupWebRepoLink() {
  if (!ANDROID_APP && !isTauriDesktopApp()) return;
  const brand = document.querySelector('.site-header .brand');
  if (!brand) return;
  brand.removeAttribute('href');
  brand.removeAttribute('target');
  brand.removeAttribute('rel');
  brand.removeAttribute('title');
  brand.setAttribute('aria-label', 'VersoMark');
}

function setupSourceRepoLinks() {
  const androidLink = document.getElementById('androidSourceRepo');
  const desktopLink = document.getElementById('desktopSourceRepo');
  if (androidLink) androidLink.hidden = !ANDROID_APP;
  // Web and desktop both use the landing-page text link; Android has its own
  // home-card link.
  if (desktopLink) desktopLink.hidden = ANDROID_APP;
  const downloadLink = document.getElementById('webDownloadApp');
  if (downloadLink) downloadLink.hidden = ANDROID_APP || isTauriDesktopApp();
  scheduleHeaderFolderLayout();
}

function openSourceRepository() {
  if (
    window.VersoMarkAndroid &&
    typeof window.VersoMarkAndroid.openExternalUrl === 'function'
  ) {
    window.VersoMarkAndroid.openExternalUrl(SOURCE_REPO_URL);
    return;
  }
  if (isTauriDesktopApp()) {
    window.__TAURI_INTERNALS__
      .invoke('open_source_repo', {})
      .catch((error) => {
        console.warn('无法打开源码仓库', error);
        showToast('无法打开外部链接', 'error', 3200);
      });
    return;
  }
  window.open(SOURCE_REPO_URL, '_blank', 'noopener,noreferrer');
}

function chooseAndroidExportFolder() {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      delete window.__versomarkAndroidExportFolderResult;
      resolve(result);
    };
    window.__versomarkAndroidExportFolderResult = finish;
    try {
      window.VersoMarkAndroid.chooseExportFolder();
    } catch (error) {
      console.warn('Android export folder picker unavailable.', error);
      finish('fallback');
    }
  });
}

function isAndroidSaveBridgeAvailable() {
  return Boolean(
    window.VersoMarkAndroid &&
      typeof window.VersoMarkAndroid.saveFile === 'function',
  );
}

function isAndroidFolderPickerAvailable() {
  return Boolean(
    isAndroidSaveBridgeAvailable() &&
      typeof window.VersoMarkAndroid.chooseExportFolder === 'function',
  );
}

function androidHasSavedExportFolder() {
  const bridge = window.VersoMarkAndroid;
  if (bridge && typeof bridge.hasExportFolder === 'function') {
    try {
      return Boolean(bridge.hasExportFolder());
    } catch {
      /* fall back to the in-memory hint below */
    }
  }
  return state.exportFolder?.type === 'android';
}

function setExportFolder(target) {
  state.exportFolder = target || null;
  renderExportFolderControl();
}

function exportFolderName(target) {
  return target?.folderName || target?.directory?.name || '';
}

function renderExportFolderControl() {
  const control = dom.exportFolderReset;
  if (!control) return;
  const target = state.exportFolder;
  control.hidden = !target;
  control.disabled = state.exporting;
  if (!target) return;
  const name = exportFolderName(target);
  control.title = name
    ? `当前导出目录：${name}（点击重新选择）`
    : '重新选择默认导出目录';
  scheduleHeaderFolderLayout();
}

async function ensureDirectoryWritePermission(directory) {
  if (!directory || typeof directory.queryPermission !== 'function') return true;
  const options = { mode: 'readwrite' };
  try {
    let permission = await directory.queryPermission(options);
    if (permission === 'granted') return true;
    if (permission === 'prompt' && typeof directory.requestPermission === 'function') {
      permission = await directory.requestPermission(options);
    }
    return permission === 'granted';
  } catch {
    return false;
  }
}

async function rememberWebExportFolder(directory) {
  clearExportDownloadPreference();
  const target = {
    type: 'folder',
    directory,
    folderName: directory?.name || '',
  };
  setExportFolder(target);
  await saveExportDirectoryHandle(directory);
  return target;
}

async function loadStoredWebExportFolder() {
  const directory = await loadExportDirectoryHandle();
  if (!directory) return null;
  const target = {
    type: 'folder',
    directory,
    folderName: directory.name || '',
  };
  setExportFolder(target);
  return target;
}

async function loadTauriExportFolder() {
  const folderName = await window.__TAURI_INTERNALS__.invoke('current_export_folder', {});
  if (!folderName) {
    if (state.exportFolder?.type === 'tauri-folder') setExportFolder(null);
    return null;
  }
  const target = { type: 'tauri-folder', folderName: String(folderName) };
  setExportFolder(target);
  return target;
}

async function pickTauriExportFolder() {
  const folderName = await window.__TAURI_INTERNALS__.invoke('choose_export_folder', {});
  if (!folderName) return null;
  const target = { type: 'tauri-folder', folderName: String(folderName) };
  setExportFolder(target);
  return target;
}

async function pickWebExportFolder() {
  const directory = await window.showDirectoryPicker({ mode: 'readwrite' });
  return rememberWebExportFolder(directory);
}

async function initExportFolder() {
  try {
    if (isAndroidFolderPickerAvailable()) {
      if (androidHasSavedExportFolder()) setExportFolder({ type: 'android' });
    } else if (isTauriDesktopApp()) {
      await loadTauriExportFolder();
    } else if (supportsFolderExport()) {
      await loadStoredWebExportFolder();
    }
  } catch (error) {
    // A missing native command or an unavailable handle must not block startup.
    console.warn('无法读取默认导出目录', error);
  }
  renderExportFolderControl();
}

const SHUTTER_SOUND_KEY = 'versomark-shutter-sound';
const SHUTTER_SOUND_CHOICE_KEY = 'versomark-shutter-sound-choice-v2';
const SHUTTER_BURST_INTERVAL_MS = 120;
const SHUTTER_AUDIO_POOL_SIZE = 4;
let shutterAudioPool = [];
let shutterAudioCursor = 0;
let shutterBurstTimer = 0;
let shutterSoundPromptQueued = false;
let shutterSoundRepromptPending = false;

function readShutterSoundPreference() {
  try {
    const raw = localStorage.getItem(SHUTTER_SOUND_KEY);
    if (raw === '2') return 'burst';
    if (raw === '1') return 'normal';
    if (raw === '0') return 'off';
  } catch {
    /* Storage unavailable: keep the default and ask after the next success. */
  }
  return null;
}

function writeShutterSoundPreference(mode) {
  const value = mode === 'burst' ? '2' : mode === 'normal' ? '1' : '0';
  try {
    localStorage.setItem(SHUTTER_SOUND_KEY, value);
    localStorage.setItem(SHUTTER_SOUND_CHOICE_KEY, '2');
  } catch {
    /* Keep the in-memory choice for this session. */
  }
}

function setShutterSoundPreferenceMode(mode) {
  const nextMode = mode === 'burst' || mode === 'normal' ? mode : 'off';
  stopShutterBurst();
  state.shutterSoundPreference = nextMode;
  shutterSoundRepromptPending = false;
  writeShutterSoundPreference(nextMode);
  return nextMode;
}

function ensureShutterAudioPool() {
  if (shutterAudioPool.length) return;
  if (typeof Audio !== 'function') return null;
  const source = new URL('./shutter.wav', document.baseURI).href;
  for (let index = 0; index < SHUTTER_AUDIO_POOL_SIZE; index += 1) {
    const audio = new Audio(source);
    audio.preload = 'auto';
    audio.volume = 0.5;
    shutterAudioPool.push(audio);
  }
}

function getShutterAudio() {
  ensureShutterAudioPool();
  if (!shutterAudioPool.length) return null;
  const audio = shutterAudioPool[shutterAudioCursor % shutterAudioPool.length];
  shutterAudioCursor = (shutterAudioCursor + 1) % shutterAudioPool.length;
  return audio;
}

function playShutterSound() {
  if (state.shutterSoundPreference === 'off') return;
  try {
    const audio = getShutterAudio();
    if (!audio) return;
    try {
      audio.currentTime = 0;
    } catch {
      /* Metadata may still be loading; start playback anyway. */
    }
    const playback = audio.play();
    if (playback && typeof playback.catch === 'function') {
      playback.catch(() => {
        /* Autoplay policies can reject; the export itself should continue. */
      });
    }
  } catch {
    /* Audio is an enhancement, never block the export. */
  }
}

function stopShutterBurst() {
  if (!shutterBurstTimer) return;
  window.clearTimeout(shutterBurstTimer);
  shutterBurstTimer = 0;
}

function playShutterBurst(count) {
  stopShutterBurst();
  let remaining = Math.max(1, Math.floor(Number(count) || 0));
  const playNext = () => {
    shutterBurstTimer = 0;
    if (state.shutterSoundPreference === 'off') return;
    playShutterSound();
    remaining -= 1;
    if (remaining > 0) {
      shutterBurstTimer = window.setTimeout(playNext, SHUTTER_BURST_INTERVAL_MS);
    }
  };
  playNext();
}

function playExportShutterSound(items) {
  stopShutterBurst();
  const list = Array.isArray(items) ? items : [];
  const imageCount = list.filter((item) => item?.kind !== 'video').length;
  if (state.shutterSoundPreference === 'burst' && list.length > 1 && imageCount > 0) {
    playShutterBurst(imageCount);
    return;
  }
  playShutterSound();
}

function loadShutterSoundPreference() {
  const preference = readShutterSoundPreference();
  state.shutterSoundPreference = preference;
  shutterSoundRepromptPending = false;
  if (preference !== null) {
    try {
      shutterSoundRepromptPending = localStorage.getItem(SHUTTER_SOUND_CHOICE_KEY) !== '2';
    } catch {
      shutterSoundRepromptPending = true;
    }
  }
  if (preference !== 'off') ensureShutterAudioPool();
}

function shouldAskShutterSoundPreference() {
  return state.shutterSoundPreference === null || shutterSoundRepromptPending;
}

function openShutterSoundPrompt() {
  if (!shouldAskShutterSoundPreference()) return;
  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="shutterSoundTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">SHUTTER</div>
            <h2 id="shutterSoundTitle">导出快门声</h2>
            <p>以后点击导出时，快门声如何播放？</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">连拍快门会在批量导出时按照片数量连续播放。选择后会自动生效；点叉号不选择，下次导出成功后仍会询问。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="confirm-shutter-sound" data-value="0" title="导出时不播放快门声">关闭</button>
            <button type="button" class="btn btn-soft-dark" data-action="confirm-shutter-sound" data-value="1" title="每次导出播放一次快门声">单次快门</button>
            <button type="button" class="btn btn-primary" data-action="confirm-shutter-sound" data-value="2" title="批量导出时按照片数量连续播放快门声">连拍快门</button>
          </div>
        </div>
      </div>
    </div>`, { type: 'shutter-sound' });
}

function queueShutterSoundPreferencePrompt() {
  if (!shouldAskShutterSoundPreference() || shutterSoundPromptQueued) return;
  shutterSoundPromptQueued = true;
  const openWhenReady = () => {
    if (state.exporting) {
      window.setTimeout(openWhenReady, 120);
      return;
    }
    shutterSoundPromptQueued = false;
    if (!shouldAskShutterSoundPreference()) return;
    openShutterSoundPrompt();
  };
  window.setTimeout(openWhenReady, 220);
}

const EXPORT_PREFER_DOWNLOAD_KEY = 'versomark-export-prefer-download';
const EXPORT_PREFER_ZIP_KEY = 'versomark-export-prefer-zip';
const EXPORT_FALLBACK_REMINDER_KEY = 'versomark-export-fallback-reminder';
const EXPORT_FALLBACK_CANCEL_COUNT_KEY = 'versomark-export-fallback-cancel-count';
const EXPORT_FALLBACK_REPROMPT_CANCELS = 3;

function readExportFallbackFlag(key) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function readExportFallbackCount() {
  try {
    const value = Number(localStorage.getItem(EXPORT_FALLBACK_CANCEL_COUNT_KEY) || 0);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

function writeExportFallbackPreferences() {
  try {
    localStorage.setItem(
      EXPORT_PREFER_DOWNLOAD_KEY,
      state.exportFallback.preferDownload ? '1' : '0',
    );
    localStorage.setItem(
      EXPORT_PREFER_ZIP_KEY,
      state.exportFallback.preferZip ? '1' : '0',
    );
    localStorage.setItem(
      EXPORT_FALLBACK_REMINDER_KEY,
      state.exportFallback.reminderShown ? '1' : '0',
    );
    localStorage.setItem(
      EXPORT_FALLBACK_CANCEL_COUNT_KEY,
      String(state.exportFallback.cancelCount),
    );
  } catch {
    /* Private mode or a locked profile: keep the in-memory values for this session. */
  }
}

function loadExportFallbackPreferences() {
  state.exportFallback.preferDownload = readExportFallbackFlag(EXPORT_PREFER_DOWNLOAD_KEY);
  state.exportFallback.preferZip = readExportFallbackFlag(EXPORT_PREFER_ZIP_KEY);
  state.exportFallback.reminderShown = readExportFallbackFlag(EXPORT_FALLBACK_REMINDER_KEY);
  state.exportFallback.cancelCount = readExportFallbackCount();
}

function rememberExportDestinationChosen() {
  if (!state.exportFallback.cancelCount) return;
  state.exportFallback.cancelCount = 0;
  writeExportFallbackPreferences();
}

function clearExportDownloadPreference() {
  if (!state.exportFallback.preferDownload) return;
  state.exportFallback.preferDownload = false;
  writeExportFallbackPreferences();
}

function openFolderDownloadFallbackPrompt() {
  let settle;
  let settled = false;
  const result = new Promise((resolve) => {
    settle = resolve;
  });
  const finish = (value) => {
    if (settled) return;
    settled = true;
    settle(value);
  };
  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="exportFallbackTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">EXPORT</div>
            <h2 id="exportFallbackTitle">改用下载方式导出？</h2>
            <p>没有选择文件夹，导出已取消。是否遇到了无法选择文件夹的问题？可以改用“下载”的方式导出。</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">改用下载后，之后的导出会直接使用下载。若你误触了取消，仍可以连续取消导出三次来重新唤起这个弹窗。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-primary" data-action="confirm-folder-fallback">改用下载</button>
          </div>
        </div>
      </div>
    </div>`, {
    type: 'folder-download-fallback',
    confirm: () => finish(true),
    onClose: () => finish(false),
  });
  return result;
}

let multiDownloadReminderAcknowledged = false;

async function automaticDownloadPermissionState() {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return 'unknown';
  }
  try {
    const status = await navigator.permissions.query({ name: 'automatic-downloads' });
    return status?.state || 'unknown';
  } catch {
    // Most browsers expose automatic downloads only as a site setting, not
    // through the Permissions API. The preflight reminder below covers it.
    return 'unknown';
  }
}

function openMultiDownloadReminderModal(permissionState, count) {
  let settle;
  let settled = false;
  const result = new Promise((resolve) => {
    settle = resolve;
  });
  const finish = (value) => {
    if (settled) return;
    settled = true;
    settle(value);
  };
  const denied = permissionState === 'denied';
  openModal(`
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal modal-narrow" role="dialog" aria-modal="true" aria-labelledby="multiDownloadTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">MULTI DOWNLOAD</div>
            <h2 id="multiDownloadTitle">${denied ? '自动下载已被禁止' : '即将下载多个文件'}</h2>
            <p>${
              denied
                ? `当前浏览器已禁止自动下载，直接导出 ${count} 个文件时可能只会下载第一个。请先在网站设置中允许“自动下载”，再重新导出。`
                : `接下来会直接下载 ${count} 个文件。如果浏览器询问是否允许自动下载，请选择允许；否则可能只会下载第一个文件。`
            }</p>
          </div>
          ${modalCloseButton()}
        </div>
        <div class="modal-footer">
          <span class="modal-footer-note">选择“改用压缩包”后，之后的批量下载也会默认打包为 ZIP。如果已经禁止自动下载，可在浏览器网站权限中重新开启。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-quiet" data-action="confirm-multi-download-zip">改用压缩包</button>
            <button type="button" class="btn btn-primary" data-action="confirm-multi-download">${denied ? '仍然继续' : '继续导出'}</button>
          </div>
        </div>
      </div>
    </div>`, {
    type: 'multi-download-reminder',
    key: String(count),
    confirm: (value) => finish(value === 'zip' ? 'zip' : 'download'),
    onClose: () => finish(null),
  });
  return result;
}

async function confirmMultiDownloadExport(count) {
  const permissionState = await automaticDownloadPermissionState();
  if (permissionState === 'granted') return 'download';
  if (permissionState !== 'denied' && multiDownloadReminderAcknowledged) return 'download';
  const choice = await openMultiDownloadReminderModal(permissionState, count);
  if (choice === 'download' && permissionState !== 'denied') {
    multiDownloadReminderAcknowledged = true;
  }
  if (choice === 'zip') {
    state.exportFallback.preferZip = true;
    writeExportFallbackPreferences();
    showToast('以后批量下载将默认打包为 ZIP', 'info', 3200);
  }
  return choice;
}

async function handleWebFolderSelectionCancelled() {
  const fallback = state.exportFallback;
  if (!fallback.reminderShown) {
    const useDownload = await openFolderDownloadFallbackPrompt();
    if (useDownload) {
      fallback.preferDownload = true;
      writeExportFallbackPreferences();
      return { type: 'download' };
    }
    fallback.reminderShown = true;
    fallback.cancelCount = 0;
    writeExportFallbackPreferences();
    return { type: 'cancelled' };
  }

  fallback.cancelCount = Math.min(
    EXPORT_FALLBACK_REPROMPT_CANCELS,
    fallback.cancelCount + 1,
  );
  if (fallback.cancelCount < EXPORT_FALLBACK_REPROMPT_CANCELS) {
    writeExportFallbackPreferences();
    return { type: 'cancelled' };
  }
  writeExportFallbackPreferences();

  const useDownload = await openFolderDownloadFallbackPrompt();
  if (useDownload) {
    fallback.preferDownload = true;
    fallback.cancelCount = 0;
    writeExportFallbackPreferences();
    return { type: 'download' };
  }
  fallback.cancelCount = 0;
  writeExportFallbackPreferences();
  return { type: 'cancelled' };
}

async function prepareExportDestinationCore() {
  if (
    !ANDROID_APP &&
    !isTauriDesktopApp() &&
    state.exportFallback.preferDownload
  ) {
    return { type: 'download' };
  }
  if (isAndroidFolderPickerAvailable()) {
    const hasFolder = androidHasSavedExportFolder();
    if (hasFolder) {
      setExportFolder({ type: 'android' });
    } else {
      if (state.exportFolder?.type === 'android') setExportFolder(null);
      const result = await chooseAndroidExportFolder();
      if (result === 'cancelled') return { type: 'cancelled' };
      if (result === 'folder') setExportFolder({ type: 'android' });
    }
    // "fallback" means the picker itself is unavailable; the native save path
    // then writes to 下载/VersoMark/ without a remembered directory.
    return { type: 'android' };
  }
  if (isAndroidSaveBridgeAvailable()) {
    return { type: 'android' };
  }
  if (isTauriDesktopApp()) {
    try {
      const current = await loadTauriExportFolder();
      if (current) return current;
    } catch (error) {
      console.warn('Desktop export folder state unavailable.', error);
    }
    try {
      const selected = await pickTauriExportFolder();
      if (!selected) return { type: 'cancelled' };
      return selected;
    } catch (error) {
      // A desktop without a usable native dialog still exports to Downloads
      // through the Rust download handler.
      console.warn('Desktop folder picker unavailable, falling back to download.', error);
      return { type: 'download' };
    }
  }
  if (!supportsFolderExport()) {
    return { type: 'download' };
  }
  let directory = state.exportFolder?.type === 'folder'
    ? state.exportFolder.directory
    : null;
  if (!directory) {
    const stored = await loadStoredWebExportFolder();
    directory = stored?.directory || null;
  }
  if (directory && (await ensureDirectoryWritePermission(directory))) {
    // Reuse the remembered handle. Browsers may renew its permission prompt
    // here, but they do not make the user choose the folder again.
    return { type: 'folder', directory };
  }
  try {
    const target = await pickWebExportFolder();
    return target;
  } catch (error) {
    if (error && error.name === 'AbortError') {
      return handleWebFolderSelectionCancelled();
    }
    // The API exists but this browser/context cannot open a writable folder.
    console.warn('Folder saving is unavailable, falling back to download.', error);
    return { type: 'download' };
  }
}

async function prepareExportDestination() {
  const destination = await prepareExportDestinationCore();
  if (destination.type !== 'cancelled') rememberExportDestinationChosen();
  return destination;
}

async function reselectExportFolder() {
  if (state.exporting) return;
  try {
    if (isAndroidFolderPickerAvailable()) {
      const result = await chooseAndroidExportFolder();
      if (result === 'folder') {
        clearExportDownloadPreference();
        setExportFolder({ type: 'android' });
        showToast('导出目录已更新', 'success', 2600);
      } else if (result === 'cancelled') {
        if (state.exportFolder) {
          showToast('已取消，继续使用原目录', 'info', 2600);
        }
      } else {
        showToast('无法打开目录选择器', 'info', 3000);
      }
      return;
    }
    if (isTauriDesktopApp()) {
      const target = await pickTauriExportFolder();
      if (target) {
        clearExportDownloadPreference();
        const name = exportFolderName(target);
        showToast(name ? `导出目录已设为「${name}」` : '导出目录已更新', 'success', 2600);
      } else if (state.exportFolder) {
        showToast('已取消，继续使用原目录', 'info', 2600);
      }
      return;
    }
    if (supportsFolderExport()) {
      try {
        const target = await pickWebExportFolder();
        const name = exportFolderName(target);
        showToast(name ? `导出目录已设为「${name}」` : '导出目录已更新', 'success', 2600);
      } catch (error) {
        if (error && error.name === 'AbortError') {
          if (state.exportFolder) {
            showToast('已取消，继续使用原目录', 'info', 2600);
          }
          return;
        }
        throw error;
      }
      return;
    }
    showToast('当前环境不支持选择导出目录', 'info', 3000);
  } catch (error) {
    console.error('重新选择目录失败', error);
    showToast(`重新选择目录失败：${error.message || '请重试'}`, 'error', 4200);
  }
}

async function writeBlobToFolder(directory, blob, filename, signal = null) {
  throwIfExportAborted(signal);
  const fileHandle = await directory.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  try {
    await writable.write(blob);
    throwIfExportAborted(signal);
    await writable.close();
  } catch (error) {
    try {
      await writable.abort();
    } catch {
      /* ignore */
    }
    throw error;
  }
}

function setAndroidKeepScreenOn(active) {
  const bridge = window.VersoMarkAndroid;
  if (!bridge || typeof bridge.setExportActive !== 'function') return false;
  try {
    bridge.setExportActive(Boolean(active));
    return true;
  } catch (error) {
    console.warn('无法切换 Android 屏幕常亮', error);
    return false;
  }
}

function releaseWakeLockSentinel(sentinel) {
  try {
    const result = sentinel?.release?.();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {
    /* ignore */
  }
}

function requestExportWakeLock() {
  if (!exportKeepAlive.active || exportKeepAlive.native) return;
  if (document.visibilityState !== 'visible') return;
  if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
  if (exportKeepAlive.wakeLock || exportKeepAlive.pending) return;
  let request;
  try {
    request = navigator.wakeLock.request('screen');
  } catch (error) {
    console.warn('无法保持屏幕常亮', error);
    return;
  }
  if (!request || typeof request.then !== 'function') return;
  exportKeepAlive.pending = request;
  request
    .then((sentinel) => {
      if (exportKeepAlive.pending === request) exportKeepAlive.pending = null;
      if (!exportKeepAlive.active || exportKeepAlive.native) {
        releaseWakeLockSentinel(sentinel);
        return;
      }
      exportKeepAlive.wakeLock = sentinel;
      sentinel?.addEventListener?.(
        'release',
        () => {
          if (exportKeepAlive.wakeLock === sentinel) exportKeepAlive.wakeLock = null;
          if (
            exportKeepAlive.active &&
            !exportKeepAlive.native &&
            document.visibilityState === 'visible'
          ) {
            requestExportWakeLock();
          }
        },
        { once: true },
      );
    })
    .catch((error) => {
      if (exportKeepAlive.pending === request) exportKeepAlive.pending = null;
      console.warn('无法保持屏幕常亮', error);
    });
}

function beginExportKeepAlive() {
  if (exportKeepAlive.active) return;
  exportKeepAlive.active = true;
  exportKeepAlive.native = setAndroidKeepScreenOn(true);
  if (!exportKeepAlive.native) requestExportWakeLock();
}

function endExportKeepAlive() {
  if (!exportKeepAlive.active) return;
  exportKeepAlive.active = false;
  if (exportKeepAlive.native) setAndroidKeepScreenOn(false);
  exportKeepAlive.native = false;
  const lock = exportKeepAlive.wakeLock;
  exportKeepAlive.wakeLock = null;
  releaseWakeLockSentinel(lock);
}

async function triggerDownload(blob, filename, destination = null, signal = null) {
  throwIfExportAborted(signal);
  let target = destination;
  if (!target) {
    target = window.VersoMarkAndroid && typeof window.VersoMarkAndroid.saveFile === 'function'
      ? { type: 'android' }
      : { type: 'download' };
  }

  if (target.type === 'android') {
    const androidBridge = window.VersoMarkAndroid;
    const chunked = await saveBlobToAndroidChunked(
      blob,
      filename,
      blob.type || (/\.mp4$/i.test(filename) ? 'video/mp4' : 'application/octet-stream'),
      signal,
    );
    if (chunked === true) return { status: 'android' };
    if (chunked === false && androidBridge?.beginStreamFile) {
      throwIfExportAborted(signal);
      throw new Error('保存到下载目录失败');
    }
    if (androidBridge && typeof androidBridge.saveFile === 'function') {
      throwIfExportAborted(signal);
      const dataUrl = await readBlobAsDataUrl(blob);
      throwIfExportAborted(signal);
      const comma = dataUrl.indexOf(',');
      const payload = comma >= 0 ? dataUrl.slice(comma + 1) : '';
      if (!payload) throw new Error('导出文件为空');
      const saved = androidBridge.saveFile(
        filename,
        blob.type || 'application/octet-stream',
        payload,
      );
      if (saved === false) throw new Error('保存到下载目录失败');
      return { status: 'android' };
    }
  }

  if (target.type === 'folder') {
    try {
      throwIfExportAborted(signal);
      await writeBlobToFolder(target.directory, blob, filename, signal);
      return {
        status: 'folder',
        folderName: target.directory?.name || '所选文件夹',
      };
    } catch (error) {
      if (isExportAbortedError(error) || signal?.aborted) throw error;
      // The browser exposed the API but writing failed; keep the export usable.
      console.warn('Saving to the selected folder failed, falling back to download.', error);
    }
  }

  if (target.type === 'cancelled') {
    return { status: 'cancelled' };
  }

  if (isTauriDesktopApp()) {
    throwIfExportAborted(signal);
    const saved = await saveBlobToTauriChunked(blob, filename, target, signal);
    if (saved) {
      return target.type === 'tauri-folder'
        ? { status: 'folder', folderName: target.folderName || '所选文件夹' }
        : { status: 'download' };
    }
  }

  throwIfExportAborted(signal);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  if (target.type === 'tauri-folder') {
    return {
      status: 'folder',
      folderName: target.folderName || '所选文件夹',
    };
  }
  return { status: 'download' };
}

function scheduleExportCleanup(cleanup, delay = 300000) {
  if (typeof cleanup !== 'function') return;
  window.setTimeout(() => {
    try {
      Promise.resolve(cleanup()).catch(() => {});
    } catch {
      /* ignore */
    }
  }, delay);
}

function showExportProgress(text, done, total) {
  hideExportLoadingToast();
  dom.exportProgress.hidden = false;
  dom.exportProgressText.textContent = text;
  dom.exportProgressCount.textContent = total > 0 ? `${done} / ${total}` : '';
  dom.exportProgressBar.style.width = `${total > 0 ? clamp((done / total) * 100, 0, 100) : 0}%`;
}

function hideExportProgress() {
  dom.exportProgress.hidden = true;
  dom.exportProgressBar.style.width = '0%';
}

function stampForFile(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function guardExportAvailable() {
  if (state.exporting) return false;
  if (anyLoading()) {
    showToast('文件仍在读取中，请稍候再导出', 'info');
    return false;
  }
  return true;
}

function isSyncSingleImageExport(items) {
  if (!shouldUseSyncEncode()) return false;
  const list = (Array.isArray(items) ? items : [items]).filter(Boolean);
  return list.length === 1 && list[0].kind !== 'video';
}

async function exportCurrent() {
  if (!guardExportAvailable()) return;
  const item = getSelected();
  if (!item || item.status !== 'ready') {
    showToast('请先选择一个已读取的文件', 'info');
    return;
  }
  const maskOnly = state.config.output.maskOnly === true;
  stopShutterBurst();
  playShutterSound();
  const exportStartedAt = performance.now();
  let destination;
  try {
    destination = await prepareExportDestination();
  } catch (error) {
    console.error('准备导出失败', error);
    showToast(`导出失败：${error.message || '请重试'}`, 'error', 4800);
    return;
  }
  const destinationMs = performance.now() - exportStartedAt;
  if (destination.type === 'cancelled') {
    showToast('已取消保存', 'info', 2400);
    return;
  }
  const abortController = new AbortController();
  const signal = abortController.signal;
  state.exportAbort = abortController;
  state.exportCancelable = !isSyncSingleImageExport(item);
  state.exporting = true;
  let cleanup = null;
  let slowSyncOffer = null;
  beginExportKeepAlive();
  renderStageChrome();
  renderExportControls();
  showExportLoadingToast('处理中');
  try {
    throwIfExportAborted(signal);
    if (item.kind === 'video') {
      showExportProgress(maskOnly ? '正在提取视频第一帧…' : '正在解析视频…', 0, 0);
    }
    const mediaStartedAt = performance.now();
    const exported = await exportMediaItem(item, {
      signal,
      maskOnly,
      onProgress: (done, total) => {
        if (!signal.aborted) showExportProgress('正在为视频加水印', done, total);
      },
    });
    cleanup = exported.cleanup;
    const mediaEnd = performance.now();
    throwIfExportAborted(signal);
    const result = await triggerDownload(exported.blob, exported.filename, destination, signal);
    const saveMs = performance.now() - mediaEnd;
    scheduleExportCleanup(cleanup, result.status === 'android' ? 0 : 300000);
    cleanup = null;
    showToast(
      result.status === 'folder'
        ? `已保存到「${result.folderName}」`
        : `已导出 ${exported.filename}`,
      'success',
    );
    if (exported.warning) showToast(exported.warning, 'info', 5200);
    showExportTiming(performance.now() - exportStartedAt, {
      ...(exported.timings || {}),
      destinationMs,
      saveMs,
    });
    if (item.kind === 'image') {
      const processingMs = mediaEnd - mediaStartedAt;
      if (processingMs > SLOW_SINGLE_IMAGE_EXPORT_MS) {
        slowSyncOffer = {
          item,
          maskOnly,
          processingMs,
          encodeMs: exported.timings?.encodeMs,
        };
      }
    }
  } catch (error) {
    if (isExportAbortedError(error) || signal.aborted) {
      console.info('导出已取消');
      showToast('已取消导出', 'info', 2400);
    } else {
      console.error('导出失败', error);
      showToast(`导出失败：${error.message || '请尝试其他格式或更小的文件'}`, 'error', 4800);
    }
  } finally {
    if (cleanup) scheduleExportCleanup(cleanup, 0);
    if (state.exportAbort === abortController) state.exportAbort = null;
    endExportKeepAlive();
    hideExportProgress();
    hideExportLoadingToast();
    state.exporting = false;
    state.exportCancelable = true;
    renderStageChrome();
    renderExportControls();
  }
  if (slowSyncOffer) maybeOfferSlowSyncEncode(slowSyncOffer);
  maybeAskLowAnimationPreference();
}

async function exportAll() {
  if (!guardExportAvailable()) return;
  const readyItems = state.images.filter((item) => item.status === 'ready');
  if (!readyItems.length) {
    showToast('还没有可导出的文件', 'info');
    return;
  }
  const maskOnly = state.config.output.maskOnly === true;
  playExportShutterSound(readyItems);
  const exportStartedAt = performance.now();
  let destination;
  try {
    destination = await prepareExportDestination();
  } catch (error) {
    stopShutterBurst();
    console.error('准备批量导出失败', error);
    showToast(`批量导出失败：${error.message || '请重试'}`, 'error', 5000);
    return;
  }
  const destinationMs = performance.now() - exportStartedAt;
  if (destination.type === 'cancelled') {
    stopShutterBurst();
    showToast('已取消保存', 'info', 2400);
    return;
  }
  let forceZipDownload =
    destination.type === 'download' && state.exportFallback.preferZip;
  if (
    !forceZipDownload &&
    readyItems.length > 1 &&
    destination.type === 'download' &&
    !ANDROID_APP &&
    !isTauriDesktopApp() &&
    browserSupportsMultipleDownloads()
  ) {
    const choice = await confirmMultiDownloadExport(readyItems.length);
    if (!choice) {
      stopShutterBurst();
      showToast('已取消导出', 'info', 2400);
      return;
    }
    forceZipDownload = choice === 'zip';
  }
  const abortController = new AbortController();
  const signal = abortController.signal;
  state.exportAbort = abortController;
  state.exportCancelable = !isSyncSingleImageExport(readyItems);
  state.exporting = true;
  let singleCleanup = null;
  let slowSyncOffer = null;
  beginExportKeepAlive();
  renderStageChrome();
  renderExportControls();
  showExportLoadingToast('处理中');
  let entries = [];
  let failures = [];
  try {
    throwIfExportAborted(signal);
    if (readyItems.length === 1) {
      if (readyItems[0].kind === 'video') {
        showExportProgress(maskOnly ? '正在提取视频第一帧…' : '正在解析视频…', 0, 0);
      }
      const mediaStartedAt = performance.now();
      const exported = await exportMediaItem(readyItems[0], {
        signal,
        maskOnly,
        onProgress: (done, total) => {
          if (!signal.aborted) showExportProgress('正在为视频加水印', done, total);
        },
      });
      singleCleanup = exported.cleanup;
      const mediaEnd = performance.now();
      throwIfExportAborted(signal);
      const saved = await triggerDownload(
        exported.blob,
        exported.filename,
        destination,
        signal,
      );
      const saveMs = performance.now() - mediaEnd;
      scheduleExportCleanup(singleCleanup, saved.status === 'android' ? 0 : 300000);
      singleCleanup = null;
      showToast(
        saved.status === 'folder'
          ? `已保存到「${saved.folderName}」`
          : `已导出 ${exported.filename}`,
        'success',
      );
      if (exported.warning) showToast(exported.warning, 'info', 5200);
      showExportTiming(performance.now() - exportStartedAt, {
        ...(exported.timings || {}),
        destinationMs,
        saveMs,
      });
      if (readyItems[0].kind === 'image') {
        const processingMs = mediaEnd - mediaStartedAt;
        if (processingMs > SLOW_SINGLE_IMAGE_EXPORT_MS) {
          slowSyncOffer = {
            item: readyItems[0],
            maskOnly,
            processingMs,
            encodeMs: exported.timings?.encodeMs,
          };
        }
      }
    } else {
      const used = new Set();
      const warnings = new Set();
      const directFiles =
        !forceZipDownload && exportDestinationSupportsMultipleFiles(destination);
      let directSaved = 0;
      let directSaveMs = 0;
      let directFolderName = '';
      let directAllToFolder = directFiles;
      const batchTimings = {
        decodeMs: 0,
        prepareMs: 0,
        renderMs: 0,
        probeMs: 0,
        encodeMs: 0,
        metadataMs: 0,
      };
      for (let index = 0; index < readyItems.length; index += 1) {
        if (index > 0) {
          // WebView image encoding is synchronous per image. Yield between
          // images so a pending cancel click can abort the rest of the batch.
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
        throwIfExportAborted(signal);
        const item = readyItems[index];
        showExportProgress(`正在导出 ${index + 1} / ${readyItems.length}`, index, readyItems.length);
        try {
          const exported = await exportMediaItem(item, {
            signal,
            maskOnly,
            onProgress: (done, total) => {
              if (!signal.aborted) showExportProgress('正在为视频加水印', done, total);
            },
          });
          if (signal.aborted) {
            scheduleExportCleanup(exported.cleanup, 0);
            throw createExportAbortError();
          }
          if (exported.warning) warnings.add(exported.warning);
          if (exported.timings) {
            Object.keys(batchTimings).forEach((key) => {
              batchTimings[key] += Number(exported.timings[key]) || 0;
            });
          }
          const name = uniqueEntryName(exported.filename, used);
          if (directFiles) {
            const saveStartedAt = performance.now();
            let saved = null;
            try {
              saved = await triggerDownload(exported.blob, name, destination, signal);
            } catch (error) {
              scheduleExportCleanup(exported.cleanup, 0);
              throw error;
            }
            directSaveMs += performance.now() - saveStartedAt;
            directSaved += 1;
            if (saved.status === 'folder') {
              if (!directFolderName) directFolderName = saved.folderName || '';
            } else {
              directAllToFolder = false;
            }
            scheduleExportCleanup(
              exported.cleanup,
              saved.status === 'android' ? 0 : 300000,
            );
          } else {
            entries.push({ name, blob: exported.blob });
            scheduleExportCleanup(exported.cleanup, 300000);
          }
        } catch (error) {
          if (isExportAbortedError(error) || signal.aborted) throw createExportAbortError();
          console.error('单个素材导出失败', item.name, error);
          failures.push(item.name);
        }
        throwIfExportAborted(signal);
        showExportProgress(
          `正在导出 ${index + 1} / ${readyItems.length}`,
          index + 1,
          readyItems.length,
        );
      }
      throwIfExportAborted(signal);
      if (directFiles) {
        if (!directSaved) throw new Error('没有素材成功导出');
        if (failures.length) {
          showToast(
            `已导出 ${directSaved} 个，${failures.length} 个失败：${failures.slice(0, 2).join('、')}${failures.length > 2 ? '…' : ''}`,
            'info',
            5200,
          );
        } else {
          showToast(
            directAllToFolder && directFolderName
              ? `已将 ${directSaved} 个素材保存到「${directFolderName}」`
              : `已导出 ${directSaved} 个素材`,
            'success',
            4200,
          );
        }
        if (warnings.size) showToast([...warnings].join('；'), 'info', 5200);
        showExportTiming(performance.now() - exportStartedAt, {
          ...batchTimings,
          destinationMs,
          saveMs: directSaveMs,
        });
        return;
      }
      if (!entries.length) throw new Error('没有素材成功导出');
      showExportProgress('正在生成 ZIP 压缩包', readyItems.length, readyItems.length);
      const zipStartedAt = performance.now();
      const zip = await makeZipFromBlobs(entries, { signal });
      const zipMs = performance.now() - zipStartedAt;
      throwIfExportAborted(signal);
      const saveStartedAt = performance.now();
      const savedZip = await triggerDownload(
        zip,
        `VersoMark-${maskOnly ? 'watermark-mask' : 'watermark'}-${stampForFile()}.zip`,
        destination,
        signal,
      );
      const saveMs = performance.now() - saveStartedAt;
      if (failures.length) {
        showToast(
          `已导出 ${entries.length} 个，${failures.length} 个失败：${failures.slice(0, 2).join('、')}${failures.length > 2 ? '…' : ''}`,
          'info',
          5200,
        );
      } else {
        showToast(
          savedZip.status === 'folder'
            ? `已将 ${entries.length} 个素材打包并保存到「${savedZip.folderName}」`
            : `已将 ${entries.length} 个素材打包为 ZIP`,
          'success',
          4200,
        );
      }
      if (warnings.size) showToast([...warnings].join('；'), 'info', 5200);
      showExportTiming(performance.now() - exportStartedAt, {
        ...batchTimings,
        destinationMs,
        zipMs,
        saveMs,
      });
    }
  } catch (error) {
    stopShutterBurst();
    if (isExportAbortedError(error) || signal.aborted) {
      console.info('批量导出已取消');
      showToast('已取消导出', 'info', 2400);
    } else {
      console.error('批量导出失败', error);
      showToast(`批量导出失败：${error.message || '请重试'}`, 'error', 5000);
    }
  } finally {
    if (singleCleanup) scheduleExportCleanup(singleCleanup, 0);
    if (state.exportAbort === abortController) state.exportAbort = null;
    endExportKeepAlive();
    hideExportProgress();
    hideExportLoadingToast();
    state.exporting = false;
    state.exportCancelable = true;
    renderStageChrome();
    renderExportControls();
  }
  if (slowSyncOffer) maybeOfferSlowSyncEncode(slowSyncOffer);
  maybeAskLowAnimationPreference();
}

/* ------------------------------------------------------------------ */
/* Landing specimens and sample loading                                */
/* ------------------------------------------------------------------ */

function getSampleFile(sample) {
  let promise = state.sampleCache.get(sample.key);
  if (!promise) {
    promise = fetch(sample.url)
      .then((response) => {
        if (!response.ok) throw new Error('示例照片加载失败');
        return response.blob();
      })
      .then((blob) => new File([blob], sample.name, { type: blob.type || 'image/jpeg' }));
    state.sampleCache.set(sample.key, promise);
    promise.catch(() => state.sampleCache.delete(sample.key));
  }
  return promise;
}

async function renderLandingSpecimens() {
  if (ANDROID_APP) return;
  for (const sample of SAMPLES) {
    try {
      const file = await getSampleFile(sample);
      const handle = await decodeImageFile(file);
      try {
        const meta = await extractMetadata(file, handle.width, handle.height);
        const isMain = sample.key === 'lake';
        const config = effectiveConfigForImage(
          handle.drawable,
          meta,
          isMain ? SPECIMEN_MAIN_CONFIG : SPECIMEN_FOREST_CONFIG,
        );
        const canvas = isMain ? dom.specimenMain : dom.specimenSmall;
        const logo = await loadLogoAsset(meta, config);
        renderPreviewCanvas(canvas, handle.drawable, meta, config, logo, { maxEdge: 1100 });
      } finally {
        safeClose(handle);
      }
    } catch (error) {
      console.warn('示例照片渲染失败', error);
    }
  }
}

function syncSampleButtons() {
  dom.heroSample.disabled = state.sampleLoading;
  dom.headerSample.disabled = state.sampleLoading;
  const label = dom.heroSample.querySelector('span:first-child');
  if (label) label.textContent = state.sampleLoading ? '正在载入示例…' : '先看看示例';
}

async function loadSamplesIntoApp() {
  if (ANDROID_APP || isTauriDesktopApp()) return;
  if (state.sampleLoading || state.exporting) return;
  state.sampleLoading = true;
  syncSampleButtons();
  try {
    const files = await Promise.all(SAMPLES.map((sample) => getSampleFile(sample)));
    addFiles(files, { sample: true });
  } catch (error) {
    console.error('示例照片加载失败', error);
    showToast('示例照片加载失败，请稍后重试或直接选择自己的照片或视频', 'error', 4200);
  } finally {
    state.sampleLoading = false;
    syncSampleButtons();
  }
}

/* ------------------------------------------------------------------ */
/* Zoom, compare, drag mode actions                                    */
/* ------------------------------------------------------------------ */

function changeZoom(direction) {
  let next;
  if (direction > 0) {
    next = ZOOM_STEPS.find((step) => step > state.zoom + 0.001) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
  } else {
    next = [...ZOOM_STEPS].reverse().find((step) => step < state.zoom - 0.001) ?? 1;
  }
  state.zoom = next;
  applyStageScale();
}

function resetZoom() {
  state.zoom = 1;
  dom.stageViewport.scrollTo?.({ top: 0, left: 0 });
  applyStageScale();
}

function toggleZoomPercentButton() {
  if (Math.abs(state.zoom - 1) < 0.001) {
    const rect = dom.previewCanvas.getBoundingClientRect();
    if (!state.preview || !rect.width || !rect.height) return;
    zoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return;
  }
  resetZoom();
}

function zoomAtPoint(clientX, clientY) {
  if (state.exporting) return false;
  const canvas = dom.previewCanvas;
  const before = canvas.getBoundingClientRect();
  if (!before.width || !before.height) return false;
  // Double-click / double-tap toggles between the fitted view and a 300%
  // close-up: the first gesture zooms to 300%, the next restores 100%.
  if (state.zoom >= 3 - 0.001) {
    resetZoom();
    return true;
  }
  const next = ZOOM_STEPS[ZOOM_STEPS.length - 1];
  const fx = clamp((clientX - before.left) / before.width, 0, 1);
  const fy = clamp((clientY - before.top) / before.height, 0, 1);
  state.zoom = next;
  applyStageScale();
  const viewport = dom.stageViewport;
  const after = canvas.getBoundingClientRect();
  const pointX = after.left + fx * after.width;
  const pointY = after.top + fy * after.height;
  // Keep the clicked image point under the cursor after the canvas grows.
  viewport.scrollLeft += pointX - clientX;
  viewport.scrollTop += pointY - clientY;
  return true;
}

function handleCanvasDoubleClick(event) {
  if (performance.now() - state.lastTouchZoomAt < 500) return;
  event.preventDefault();
  zoomAtPoint(event.clientX, event.clientY);
}

function handleCanvasTouchTapStart(event) {
  if (event.pointerType !== 'touch' || state.exporting) return;
  state.touchTap = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    startedAt: performance.now(),
    moved: false,
  };
}

function handleCanvasTouchTapMove(event) {
  const tap = state.touchTap;
  if (!tap || event.pointerId !== tap.pointerId || tap.moved) return;
  if (Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 10) tap.moved = true;
}

function handleCanvasTouchTapEnd(event) {
  const tap = state.touchTap;
  if (!tap || event.pointerId !== tap.pointerId) return;
  state.touchTap = null;
  if (tap.moved || performance.now() - tap.startedAt > 360) {
    state.lastTouchTap = null;
    return;
  }
  const now = performance.now();
  const previous = state.lastTouchTap;
  if (
    previous &&
    now - previous.time <= 340 &&
    Math.hypot(tap.x - previous.x, tap.y - previous.y) <= 36
  ) {
    state.lastTouchTap = null;
    if (zoomAtPoint(tap.x, tap.y)) state.lastTouchZoomAt = now;
    return;
  }
  state.lastTouchTap = { x: tap.x, y: tap.y, time: now };
}

function handleCanvasTouchTapCancel(event) {
  const tap = state.touchTap;
  if (!tap || event.pointerId !== tap.pointerId) return;
  state.touchTap = null;
  state.lastTouchTap = null;
}

function canUseLightDesktopMotion() {
  if (!window.matchMedia('(min-width: 1141px)').matches) return false;
  refreshWebviewRuntimeClass();
  return document.documentElement.classList.contains('low-animation');
}

function canFadePreviewForLightSidebars() {
  return (
    canUseLightDesktopMotion() &&
    Boolean(dom.previewFrame) &&
    !dom.previewFrame.hidden &&
    !prefersReducedMotion()
  );
}

async function animateLightSidebars() {
  if (lightSidebarAnimating) return;
  lightSidebarAnimating = true;
  const frame = dom.previewFrame;
  const fadePreview = canFadePreviewForLightSidebars();
  try {
    if (fadePreview) {
      frame.classList.add('is-sheet-fading');
      await new Promise((resolve) =>
        window.setTimeout(resolve, INSPECTOR_PREVIEW_FADE_OUT_MS),
      );
      frame.classList.add('is-sheet-hidden');
    }
    toggleSidebarsNow();
    applyStageScale();
    if (fadePreview) {
      await new Promise((resolve) =>
        window.setTimeout(resolve, INSPECTOR_SHEET_SWAP_MS),
      );
      applyStageScale();
      frame.classList.remove('is-sheet-hidden');
      frame.classList.remove('is-sheet-fading');
    }
  } finally {
    if (fadePreview) {
      frame.classList.remove('is-sheet-hidden');
      frame.classList.remove('is-sheet-fading');
    }
    lightSidebarAnimating = false;
  }
}

function setSidebarsHidden(hidden) {
  state.sidebarsHidden = hidden === true;
  dom.workspace.classList.toggle('is-sidebars-hidden', state.sidebarsHidden);
  scheduleStageScale();
  const button = dom.sidebarsToggle;
  if (button) {
    button.setAttribute('aria-expanded', String(!state.sidebarsHidden));
    button.title = state.sidebarsHidden ? '显示两侧菜单' : '隐藏两侧菜单';
    button.setAttribute('aria-label', button.title);
  }
}

function toggleSidebarsNow() {
  setSidebarsHidden(!state.sidebarsHidden);
}

function toggleSidebars() {
  if (canUseLightDesktopMotion()) {
    void animateLightSidebars();
    return;
  }
  toggleSidebarsNow();
}

function toggleCompare() {
  if (state.exporting) return;
  const item = getSelected();
  if (!item || item.status !== 'ready') return;
  state.compare = !state.compare;
  dom.compareBtn.setAttribute('aria-pressed', String(state.compare));
  syncDragUi();
  schedulePreviewIfReady();
}

/* ------------------------------------------------------------------ */
/* Global events                                                       */
/* ------------------------------------------------------------------ */

function hasFiles(event) {
  return Array.from(event.dataTransfer?.types || []).includes('Files');
}

function supportsFolderSelection() {
  return typeof document !== 'undefined' && 'webkitdirectory' in document.createElement('input');
}

const TAURI_IMPORT_CHUNK_SIZE = 2 * 1024 * 1024;
const TAURI_IMPORT_MIME_BY_EXT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mov: 'video/quicktime',
};

function importMimeForName(name) {
  const match = /\\.([^.]+)$/.exec(String(name || ''));
  return match ? TAURI_IMPORT_MIME_BY_EXT[match[1].toLowerCase()] || '' : '';
}

async function readTauriImportFile(path, name) {
  const parts = [];
  let offset = 0;
  for (;;) {
    const result = await window.__TAURI_INTERNALS__.invoke('read_import_file_chunk', {
      path,
      offset,
      size: TAURI_IMPORT_CHUNK_SIZE,
    });
    if (!Array.isArray(result) || result.length < 2) {
      throw new Error('素材读取结果无效');
    }
    const [data, eof] = result;
    if (data) {
      const binary = atob(data);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      parts.push(bytes);
      offset += bytes.length;
    }
    if (eof) break;
    if (!data) throw new Error('素材读取中断');
  }
  return new Blob(parts, { type: importMimeForName(name) });
}

async function readTauriImportEntries(entries) {
  const files = [];
  let failed = 0;
  for (const entry of entries) {
    const [name, path, relativePath] = Array.isArray(entry)
      ? entry
      : [entry?.name, entry?.path, entry?.relativePath];
    if (!name || !path) {
      failed += 1;
      continue;
    }
    try {
      const blob = await readTauriImportFile(path, name);
      const type = importMimeForName(name);
      const file = new File([blob], name, { type });
      if (relativePath) {
        Object.defineProperty(file, 'webkitRelativePath', {
          value: relativePath,
          configurable: true,
        });
      }
      files.push(file);
    } catch (error) {
      failed += 1;
      console.warn('读取素材文件失败', name, error);
    }
  }
  return { files, failed };
}

async function openTauriFilePicker() {
  if (state.exporting) {
    showToast('正在导出，请稍候再添加文件', 'info');
    return;
  }
  if (state.tauriImportLoading) return;
  state.tauriImportLoading = true;
  try {
    const entries = await window.__TAURI_INTERNALS__.invoke('choose_import_files', {});
    if (entries == null) return;
    if (!Array.isArray(entries) || !entries.length) {
      showToast('没有可用的照片或视频', 'info');
      return;
    }
    showToast('正在读取素材…', 'info', 4000);
    const { files, failed } = await readTauriImportEntries(entries);
    if (!files.length) {
      showToast('素材读取失败，请重试', 'error', 3200);
      return;
    }
    addFiles(files);
    if (failed) {
      showToast(`有 ${failed} 个文件读取失败`, 'info', 3200);
    }
  } catch (error) {
    console.error('选择素材失败', error);
    showToast('素材读取失败，请重试', 'error', 3200);
  } finally {
    state.tauriImportLoading = false;
  }
}

async function openTauriFolderPicker() {
  if (state.exporting) {
    showToast('正在导出，请稍候再添加文件', 'info');
    return;
  }
  if (state.tauriImportLoading) return;
  state.tauriImportLoading = true;
  try {
    const entries = await window.__TAURI_INTERNALS__.invoke('choose_import_folder', {});
    if (entries == null) return;
    if (!Array.isArray(entries) || !entries.length) {
      showToast('文件夹里没有可用的照片或视频', 'info');
      return;
    }
    showToast('正在读取文件夹…', 'info', 4000);
    const { files, failed } = await readTauriImportEntries(entries);
    if (!files.length) {
      showToast('文件夹读取失败，请重试', 'error', 3200);
      return;
    }
    addFolderFiles(files);
    if (failed) {
      showToast(`有 ${failed} 个文件读取失败`, 'info', 3200);
    }
  } catch (error) {
    console.error('选择素材文件夹失败', error);
    showToast('文件夹读取失败，请重试', 'error', 3200);
  } finally {
    state.tauriImportLoading = false;
  }
}

function isMobileWebPlatform() {
  if (ANDROID_APP) return true;
  const userAgent = String(navigator.userAgent || '');
  const platform = String(navigator.userAgentData?.platform || '');
  const iPadDesktopUA = /Macintosh/i.test(userAgent) && Number(navigator.maxTouchPoints) > 1;
  return (
    iPadDesktopUA ||
    /Android|iPhone|iPad|iPod/i.test(userAgent) ||
    /Android|iOS/i.test(platform)
  );
}

function setAndroidMediaPickerMode(mode) {
  if (!ANDROID_APP) return false;
  const bridge = window.VersoMarkAndroid;
  if (!bridge || typeof bridge.setMediaPickerMode !== 'function') return false;
  try {
    bridge.setMediaPickerMode(mode);
  } catch {
    return false;
  }
  window.setTimeout(() => {
    try {
      bridge.setMediaPickerMode?.('');
    } catch {
      /* The picker has already consumed the mode. */
    }
  }, 3000);
  return true;
}

function openMediaPickerWithSource(source) {
  const mode = source === 'files' ? 'files' : 'gallery';
  setAndroidMediaPickerMode(mode);
  const input = mode === 'files' ? dom.mediaFileInput : dom.fileInput;
  input?.click();
}

function openMediaPicker() {
  if (state.exporting) {
    showToast('正在导出，请稍候再添加文件', 'info');
    return;
  }
  if (isTauriDesktopApp()) {
    void openTauriFilePicker();
    return;
  }
  if (setAndroidMediaPickerMode('auto')) {
    dom.fileInput.click();
    return;
  }
  if (isMobileWebPlatform()) {
    openModal(buildMediaSourceModalHtml(), { type: 'media-source' });
    return;
  }
  dom.fileInput.click();
}

function openFolderPicker() {
  if (state.exporting) {
    showToast('正在导出，请稍候再添加文件', 'info');
    return;
  }
  if (isTauriDesktopApp()) {
    void openTauriFolderPicker();
    return;
  }
  if (ANDROID_APP && typeof window.VersoMarkAndroid?.chooseFolder === 'function') {
    window.VersoMarkAndroid.chooseFolder();
    return;
  }
  dom.folderInput?.click();
}

function isEditableTarget(target) {
  return (
    target instanceof Element &&
    Boolean(target.closest('input, textarea, [contenteditable="true"]'))
  );
}

function setupZoomGuards() {
  for (const name of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(
      name,
      (event) => {
        event.preventDefault();
      },
      { passive: false },
    );
  }
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches?.length > 1) event.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) event.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener('keydown', (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    if (['+', '=', '-', '_', '0'].includes(event.key)) event.preventDefault();
  });
}

function setupContentProtection() {
  document.addEventListener('contextmenu', (event) => {
    if (isEditableTarget(event.target)) return;
    event.preventDefault();
  });

  document.addEventListener('dragstart', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('img, canvas, svg, a')) event.preventDefault();
  });

  document.addEventListener('selectstart', (event) => {
    if (isEditableTarget(event.target)) return;
    event.preventDefault();
  });

  document.addEventListener('copy', (event) => {
    if (isEditableTarget(event.target)) return;
    event.preventDefault();
  });
}

function bindEvents() {
  dom.heroUpload.addEventListener('click', openMediaPicker);
  dom.headerUploadDesktop?.addEventListener('click', openMediaPicker);
  dom.androidPick?.addEventListener('click', openMediaPicker);
  dom.railAdd.addEventListener('click', openMediaPicker);
  dom.heroFolder?.addEventListener('click', openFolderPicker);
  dom.railFolder?.addEventListener('click', openFolderPicker);
  dom.androidPickFolder?.addEventListener('click', openFolderPicker);
  dom.heroSample.addEventListener('click', loadSamplesIntoApp);
  dom.headerSample.addEventListener('click', loadSamplesIntoApp);
  dom.exportAllBtn.addEventListener('click', () => {
    if (state.exporting) {
      if (state.exportCancelable !== false) cancelExport();
      return;
    }
    exportAll();
  });
  dom.exportFloatingCancel?.addEventListener('click', cancelExport);
  dom.exportFolderReset?.addEventListener('click', () => {
    void reselectExportFolder();
  });
  dom.railManage?.addEventListener('click', () => setImageMultiSelect(true));
  dom.railBulkDone?.addEventListener('click', () => setImageMultiSelect(false));
  dom.railSelectAll?.addEventListener('click', toggleSelectAllImages);
  dom.railBulkDelete?.addEventListener('click', () => {
    if (!state.imageMultiSelect) return;
    requestRemoveImages([...state.imageBulkSelection]);
  });
  document.querySelectorAll('[data-app-version-host]').forEach((host) => {
    host.addEventListener('click', openReleasePage);
  });
  dom.presetInput?.addEventListener('change', () => {
    const files = Array.from(dom.presetInput.files || []);
    dom.presetInput.value = '';
    if (files.length) void importUserPresetsFromFiles(files);
  });
  dom.brandMappingInput?.addEventListener('change', () => {
    const file = dom.brandMappingInput.files?.[0];
    dom.brandMappingInput.value = '';
    if (file) void importBrandMappingsFromFile(file);
  });
  document.querySelectorAll('.source-repo-link').forEach((button) => {
    button.addEventListener('click', openSourceRepository);
  });

  dom.fileInput.addEventListener('change', () => {
    const files = Array.from(dom.fileInput.files || []);
    dom.fileInput.value = '';
    addFiles(files);
  });

  dom.mediaFileInput?.addEventListener('change', () => {
    const files = Array.from(dom.mediaFileInput.files || []);
    dom.mediaFileInput.value = '';
    addFiles(files);
  });

  dom.folderInput?.addEventListener('change', () => {
    const files = Array.from(dom.folderInput.files || []);
    dom.folderInput.value = '';
    addFolderFiles(files);
  });

  dom.logoInput.addEventListener('change', () => {
    const file = dom.logoInput.files?.[0];
    dom.logoInput.value = '';
    if (file) handleLogoFile(file);
  });

  dom.patternInput.addEventListener('change', () => {
    const files = Array.from(dom.patternInput.files || []);
    dom.patternInput.value = '';
    if (files.length) void handlePatternFiles(files);
  });

  dom.fontInput.addEventListener('change', () => {
    const file = dom.fontInput.files?.[0];
    dom.fontInput.value = '';
    if (file) handleFontFile(file);
  });

  dom.imageList.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const id = target.dataset.id;
    if (target.dataset.action === 'select-image') {
      if (state.imageMultiSelect) toggleImageBulkSelection(id);
      else selectImage(id);
    } else if (target.dataset.action === 'toggle-image-select') {
      toggleImageBulkSelection(id);
    } else if (target.dataset.action === 'remove-image') {
      requestRemoveImages([id]);
    }
  });

  dom.inspectorContent.addEventListener('click', handleInspectorClick);
  dom.inspectorContent.addEventListener('input', handleInspectorInput);
  dom.inspectorContent.addEventListener('pointerdown', handlePreviewRangePointerDown);
  dom.inspectorContent.addEventListener('click', handlePercentLabelClick);
  dom.inspectorContent.addEventListener('pointerdown', handleGrayPercentSliderPointerDown, true);
  dom.inspectorContent.addEventListener('input', handleLockedPercentSliderInput, true);
  dom.inspectorContent.addEventListener('change', handleLockedPercentSliderInput, true);
  dom.inspectorContent.addEventListener('keydown', handleLockedPercentSliderKeydown, true);
  window.addEventListener('pointerup', finishPreviewInteraction);
  window.addEventListener('pointercancel', finishPreviewInteraction);
  dom.inspectorContent.addEventListener('change', handleInspectorChange);
  dom.inspectorContent.addEventListener('focusout', () => {
    window.setTimeout(flushInspectorTextRefresh, 180);
  });

  dom.settingsToggle.addEventListener('click', () => {
    if (state.exporting) return;
    if (state.inspectorOpen) closeInspectorDrawer();
    else openInspectorDrawer();
  });
  dom.drawerScrim.addEventListener('click', closeInspectorDrawer);

  dom.exifBtn.addEventListener('click', openExifModal);
  dom.compareBtn.addEventListener('click', toggleCompare);
  document.querySelectorAll('[data-settings-open]').forEach((button) => {
    button.addEventListener('click', openSettingsModal);
  });
  dom.sidebarsToggle?.addEventListener('click', toggleSidebars);
  dom.zoomIn.addEventListener('click', () => changeZoom(1));
  dom.zoomOut.addEventListener('click', () => changeZoom(-1));
  dom.zoomReset.addEventListener('click', toggleZoomPercentButton);

  attachPreviewCanvasEvents(dom.previewCanvas);
  window.addEventListener('pointermove', handleDragMove, { passive: false });
  window.addEventListener('pointermove', handleCanvasTouchTapMove, { passive: true });
  window.addEventListener('pointerup', handleDragEnd);
  window.addEventListener('pointercancel', handleDragEnd);
  window.addEventListener('pointerup', handleCanvasTouchTapEnd);
  window.addEventListener('pointercancel', handleCanvasTouchTapCancel);
  dom.inspectorContent.addEventListener('pointerdown', handleTokenDragStart);
  dom.inspectorContent.addEventListener('pointerdown', handleLayoutDragStart);
  window.addEventListener('pointermove', handleLayoutDragMove, { passive: false });
  window.addEventListener('pointerup', handleLayoutDragEnd);
  window.addEventListener('pointercancel', handleLayoutDragEnd);
  dom.inspectorContent.addEventListener('pointerdown', handleGroupScalePointerDown);
  window.addEventListener('pointermove', handleTokenDragMove, { passive: false });
  window.addEventListener('pointerup', handleTokenDragEnd);
  window.addEventListener('pointercancel', handleTokenDragEnd);
  window.addEventListener('pointerup', finishGroupScaleDrag);
  window.addEventListener('pointercancel', finishGroupScaleDrag);

  dom.modalRoot.addEventListener('click', handleModalClick);
  dom.modalRoot.addEventListener('dblclick', handleModalDoubleClick);
  dom.modalRoot.addEventListener('input', handleModalInput);
  dom.modalRoot.addEventListener('change', handleModalChange);
  dom.modalRoot.addEventListener('focusin', handleModalFocusIn);
  dom.modalRoot.addEventListener('focusout', handleModalFocusOut);
  dom.modalRoot.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target?.id === 'presetNameInput') {
      event.preventDefault();
      void saveCurrentPreset();
    } else if (event.key === 'Enter' && event.target?.id === 'presetRenameInput') {
      event.preventDefault();
      void renamePresetFromModal(event.target.dataset.presetId);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (state.exporting || state.viewTransition) return;
    if (state.modal) {
      if (event.key === 'Escape' && state.canvasColorPick) {
        event.preventDefault();
        cancelCanvasColorPick();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal();
      } else {
        trapModalFocus(event);
      }
      return;
    }
    if (event.key === 'Escape' && state.inspectorOpen) {
      closeInspectorDrawer();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'e') {
      if (dom.app.dataset.view === 'workspace') {
        event.preventDefault();
        exportCurrent();
      }
    }
  });

  window.addEventListener('dragenter', (event) => {
    if (state.exporting || state.viewTransition || !hasFiles(event)) return;
    event.preventDefault();
    dragDepth += 1;
    dom.dropOverlay.hidden = false;
  });
  window.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) return;
    if (state.viewTransition) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    if (!state.exporting) dom.dropOverlay.hidden = false;
  });
  window.addEventListener('dragleave', (event) => {
    if (!hasFiles(event)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dom.dropOverlay.hidden = true;
  });
  window.addEventListener('drop', (event) => {
    if (!hasFiles(event)) return;
    if (state.viewTransition) return;
    event.preventDefault();
    dragDepth = 0;
    dom.dropOverlay.hidden = true;
    if (state.exporting) return;
    addFiles(event.dataTransfer.files);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      window.clearTimeout(previewRecoveryTimer);
      previewRecoveryTimer = 0;
      saveConfigNow();
      return;
    }
    requestExportWakeLock();
    schedulePreviewRecovery('visible');
  });
  window.addEventListener('focus', () => {
    schedulePreviewRecovery('focus');
  });
  window.addEventListener('pagehide', () => {
    saveConfigNow();
    endExportKeepAlive();
  });
  window.addEventListener('pageshow', () => {
    if (state.exporting) beginExportKeepAlive();
    schedulePreviewRecovery('pageshow');
  });
  // Android WebView and the desktop shell call this explicitly on resume so
  // canvas recovery does not depend on the host firing visibilitychange.
  window.__versomarkRefreshCanvas = () => schedulePreviewRecovery('native-resume');
}

function scheduleStageScale() {
  if (stageScaleRaf) return;
  stageScaleRaf = requestAnimationFrame(() => {
    stageScaleRaf = 0;
    applyStageScale();
  });
}

function setupResizeObserver() {
  if (typeof ResizeObserver !== 'undefined') {
    // Observe the stable stage container. Observing the scrollable viewport
    // makes canvas-induced scrollbar changes feed back into applyStageScale().
    const observer = new ResizeObserver(scheduleStageScale);
    observer.observe(dom.stage);
  }
  window.addEventListener('resize', () => {
    scheduleStageScale();
    scheduleHeaderFolderLayout();
    persistImplicitLowAnimationPreference();
  });
}

function setupAndroidFolderImport() {
  if (!ANDROID_APP) return;

  window.__versomarkAndroidFolderPicked = async (payload) => {
    let entries;
    try {
      entries = typeof payload === 'string' ? JSON.parse(payload) : payload;
    } catch {
      showToast('文件夹读取失败', 'error', 3200);
      return;
    }
    if (!Array.isArray(entries) || !entries.length) {
      showToast('文件夹里没有可用的照片或视频', 'info');
      return;
    }

    entries = entries
      .slice()
      .sort((a, b) =>
        String(a.path || a.name || '').localeCompare(
          String(b.path || b.name || ''),
          undefined,
          { numeric: true },
        ),
      );

    showToast('正在读取文件夹…', 'info', 2200);
    const files = [];
    let skipped = 0;
    for (const entry of entries) {
      try {
        const response = await fetch(entry.url);
        if (!response.ok) {
          skipped += 1;
          continue;
        }
        const blob = await response.blob();
        const file = new File([blob], entry.name || 'photo.jpg', {
          type: entry.mime || blob.type || 'image/jpeg',
        });
        if (!isSupportedFile(file)) {
          skipped += 1;
          continue;
        }
        files.push(file);
      } catch {
        skipped += 1;
      }
    }

    if (!files.length) {
      showToast('文件夹读取失败，请重试', 'error', 3200);
      return;
    }

    addFiles(files);
    showToast(
      skipped > 0
        ? `已添加 ${files.length} 个素材，跳过 ${skipped} 个文件`
        : `已添加 ${files.length} 个素材`,
      'success',
      3200,
    );
  };
}

function setupAndroidExitConfirmation() {
  if (!ANDROID_APP) return;

  const overlay = document.createElement('div');
  overlay.className = 'android-exit';
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="android-exit-card" role="dialog" aria-modal="true" aria-labelledby="androidExitTitle">
      <div class="android-exit-mark" aria-hidden="true">
        <span class="brand-glyph">V</span>
        <span class="brand-period"></span>
      </div>
      <h2 id="androidExitTitle">确定要退出？</h2>
      <div class="android-exit-actions">
        <button type="button" class="btn btn-quiet" data-exit-action="cancel">取消</button>
        <button type="button" class="btn btn-accent" data-exit-action="confirm">退出</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const cancelBtn = overlay.querySelector('[data-exit-action="cancel"]');
  const confirmBtn = overlay.querySelector('[data-exit-action="confirm"]');
  let allowExit = false;
  let hideTimer = 0;

  const hide = () => {
    if (overlay.hidden || overlay.classList.contains('is-closing')) return;
    const finish = () => {
      hideTimer = 0;
      overlay.hidden = true;
      overlay.classList.remove('is-closing');
    };
    overlay.classList.add('is-closing');
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(finish, prefersReducedMotion() ? 0 : 180);
  };
  const arm = () => {
    try {
      history.pushState({ versomarkExitGuard: Date.now() }, '', location.href);
    } catch {
      // Some embedded WebViews do not expose the History API.
    }
  };
  const show = () => {
    if (allowExit) return;
    window.clearTimeout(hideTimer);
    hideTimer = 0;
    overlay.classList.remove('is-closing');
    overlay.hidden = false;
    cancelBtn?.focus({ preventScroll: true });
  };
  const tryExit = () => {
    allowExit = true;
    hide();
    const bridges = [
      () => window.VersoMarkAndroid?.exitApp?.(),
      () => window.Android?.exitApp?.(),
      () => window.Android?.exit?.(),
      () => window.Android?.finish?.(),
      () => window.Android?.close?.(),
      () => window.Android?.closeApp?.(),
      () => window.android?.exitApp?.(),
      () => window.android?.finish?.(),
      () => window.AndroidBridge?.exitApp?.(),
      () => window.Capacitor?.Plugins?.App?.exitApp?.(),
      () => navigator.app?.exitApp?.(),
    ];
    for (const bridge of bridges) {
      try {
        bridge();
      } catch {
        // Try the next common WebView exit bridge.
      }
    }
    try {
      window.close();
    } catch {
      // Fall through to the browser default/next hardware back.
    }
    // If the host lets the next hardware back finish the activity, this is
    // only a gentle fallback and disappears if window.close/bridge succeeded.
    window.setTimeout(() => {
      if (!allowExit || document.hidden) return;
      showToast('若应用没有退出，请再按一次返回键', 'info', 3200);
    }, 450);
  };

  cancelBtn?.addEventListener('click', hide);
  confirmBtn?.addEventListener('click', tryExit);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) hide();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !overlay.hidden) hide();
  });
  // Called by the native Activity's back handler. This works even when the
  // page has no history entry yet (for example immediately after launch).
  window.__versomarkRequestExit = () => {
    if (state.exporting) return true;
    if (allowExit) return false;
    show();
    return true;
  };

  window.addEventListener('popstate', () => {
    if (allowExit || state.exporting) return;
    show();
    arm();
  });
  window.addEventListener('beforeunload', (event) => {
    if (allowExit) return;
    event.preventDefault();
    event.returnValue = '';
  });
  arm();
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

function readStoredBoolean(key) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeStoredBoolean(key, enabled) {
  try {
    if (enabled) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    /* Storage is optional; the current session still gets the class. */
  }
}

function readStoredTriState(key) {
  try {
    const value = localStorage.getItem(key);
    if (value === '1') return true;
    if (value === '0') return false;
  } catch {
    /* Fall through to unanswered. */
  }
  return null;
}

const STANDALONE_ANDROID_BRAND =
  /(?:Google Chrome|Microsoft Edge|Samsung Internet|Opera(?: Mobile)?|Brave|Vivaldi|Yandex|DuckDuckGo|Firefox|UC Browser|Mi Browser|MiuiBrowser|XiaoMiBrowser|HuaweiBrowser|SogouMobileBrowser|QQBrowser|Quark)/i;
const STANDALONE_ANDROID_UA =
  /(?:SamsungBrowser|EdgA|EdgiOS|OPR|Opera|Firefox|Focus|Brave|Vivaldi|YaBrowser|DuckDuckGo|UCBrowser|MiuiBrowser|XiaoMiBrowser|HuaweiBrowser|SogouMobileBrowser|MQQBrowser|Quark|KiwiBrowser|Ecosia)\//i;
const DESKTOP_USER_AGENT =
  /(?:Windows NT|Macintosh|X11; Linux (?:x86_64|i686)|CrOS)/i;

function isAndroidBrowserRuntime(userAgent, clientPlatform) {
  if (/Android/i.test(userAgent) || /Android/i.test(clientPlatform)) return true;
  // Chrome and WebView desktop modes keep the real ARM platform even when
  // the advertised user agent claims a desktop OS.
  const platform = String(navigator.platform || '');
  const touchPoints = Number(navigator.maxTouchPoints) || 0;
  return /Linux (?:arm|aarch64)/i.test(platform) && touchPoints > 0;
}

function isLikelyWebviewBrowserForSync() {
  if (typeof navigator === 'undefined') return false;
  const userAgent = String(navigator.userAgent || '');
  const clientPlatform = String(navigator.userAgentData?.platform || '');
  if (!isAndroidBrowserRuntime(userAgent, clientPlatform)) return false;
  // A desktop UA on an Android device is commonly a WebView browser's
  // desktop mode.  Browser hints are often unavailable there, so prefer the
  // safe encoder rather than mistaking it for a desktop browser and falling
  // back to the slow toBlob path.
  if (DESKTOP_USER_AGENT.test(userAgent)) return true;
  const brands = Array.isArray(navigator.userAgentData?.brands)
    ? navigator.userAgentData.brands
        .map((brand) => String(brand?.brand || ''))
        .filter(Boolean)
    : [];
  if (brands.some((brand) => STANDALONE_ANDROID_BRAND.test(brand))) return false;
  // Unknown Android browsers and bare Chromium builds are usually WebView
  // shells whose user agent hides the `wv` marker.  Prefer the safe encoder
  // there; recognized standalone browsers above keep their async default.
  if (brands.length) return true;
  return !STANDALONE_ANDROID_UA.test(userAgent);
}

function writeStoredTriState(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value ? '1' : '0');
  } catch {
    /* Storage is optional; the answer still applies to this page. */
  }
}

function detectWebviewRuntimeSignals() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const userAgent = String(navigator.userAgent || '');
  const clientPlatform = String(navigator.userAgentData?.platform || '');
  const androidPlatform = /Android/i.test(userAgent) || /Android/i.test(clientPlatform);
  const hasAndroidHost =
    window.__VERSOMARK_ANDROID__ === true ||
    Boolean(window.VersoMarkAndroid) ||
    Boolean(document.documentElement?.classList.contains('android-app'));
  const webviewBrand =
    Array.isArray(navigator.userAgentData?.brands) &&
    navigator.userAgentData.brands.some((brand) =>
      /Android WebView/i.test(String(brand?.brand || '')),
    );
  const webviewNamed = /WebView/i.test(userAgent);
  return Boolean(
    ANDROID_APP ||
      hasAndroidHost ||
      webviewBrand ||
      webviewNamed ||
      (androidPlatform &&
        (/\bwv\b/i.test(userAgent) || /Version\/4\.0/i.test(userAgent))),
  );
}

function refreshWebviewRuntimeClass() {
  if (typeof document === 'undefined') return false;
  let active = detectWebviewRuntimeSignals();
  if (active) writeStoredBoolean(WEBVIEW_SYNC_MARKER_KEY, true);
  else active = readStoredBoolean(WEBVIEW_SYNC_MARKER_KEY);
  document.documentElement.classList.toggle('webview-runtime', active);
  syncLowAnimationPreferenceClass();
  return active;
}

function readSyncEncodePreference() {
  return readStoredBoolean(SYNC_ENCODE_PREFERENCE_KEY);
}

function writeSyncEncodePreference(preferred) {
  writeStoredBoolean(SYNC_ENCODE_PREFERENCE_KEY, preferred);
}

function readSyncEncodeDefaultMode() {
  try {
    const value = localStorage.getItem(SYNC_ENCODE_DEFAULT_KEY);
    if (value === 'sync' || value === 'async') return value;
  } catch {
    /* Storage unavailable: keep using the current environment default. */
  }
  return null;
}

function writeSyncEncodeDefaultMode(mode) {
  try {
    if (mode === 'sync' || mode === 'async') {
      localStorage.setItem(SYNC_ENCODE_DEFAULT_KEY, mode);
    } else {
      localStorage.removeItem(SYNC_ENCODE_DEFAULT_KEY);
    }
  } catch {
    /* Storage optional. */
  }
}

function readSyncEncodeMode() {
  if (readSyncEncodePreference()) return 'sync';
  if (isSyncEncodePromptDisabled()) return 'async';
  const defaultMode = readSyncEncodeDefaultMode();
  if (defaultMode) return defaultMode;
  return 'auto';
}

function defaultsToSyncEncode() {
  if (refreshWebviewRuntimeClass()) return true;
  return isLikelyWebviewBrowserForSync();
}

function effectiveSyncEncodeMode() {
  const mode = readSyncEncodeMode();
  if (mode !== 'auto') return mode;
  return defaultsToSyncEncode() ? 'sync' : 'async';
}

function persistSyncEncodeDefaultMode() {
  if (readSyncEncodePreference() || isSyncEncodePromptDisabled()) return;
  if (readSyncEncodeDefaultMode()) return;
  // Freeze the first environment-derived choice as the global setting so a
  // later mobile/desktop UA switch does not silently change export encoding.
  writeSyncEncodeDefaultMode(defaultsToSyncEncode() ? 'sync' : 'async');
}

function writeSyncEncodeMode(mode) {
  if (mode === 'sync') {
    writeSyncEncodePreference(true);
    return;
  }
  writeSyncEncodePreference(false);
  if (mode === 'async') disableSyncEncodePrompt();
  else writeStoredBoolean(SYNC_PROMPT_DISABLED_KEY, false);
}

function isSyncEncodePromptDisabled() {
  return readStoredBoolean(SYNC_PROMPT_DISABLED_KEY);
}

function disableSyncEncodePrompt() {
  writeStoredBoolean(SYNC_PROMPT_DISABLED_KEY, true);
}

function shouldUseSyncEncode(forceSyncEncode = false) {
  if (forceSyncEncode) return true;
  const mode = readSyncEncodeMode();
  if (mode === 'sync') return true;
  if (mode === 'async') return false;
  return defaultsToSyncEncode();
}

function readLowAnimationPreference() {
  return readStoredTriState(LOW_ANIMATION_PREFERENCE_KEY);
}

function writeLowAnimationPreference(value) {
  writeStoredTriState(LOW_ANIMATION_PREFERENCE_KEY, value);
}

function writeAnimationPerformanceMode(mode) {
  writeLowAnimationPreference(mode === 'high' ? false : mode === 'low' ? true : null);
  syncLowAnimationPreferenceClass();
  scheduleStageScale();
  scheduleHeaderFolderLayout();
}

function effectiveAnimationPerformanceMode() {
  const preference = readLowAnimationPreference();
  if (preference === true) return 'low';
  if (preference === false) return 'high';
  if (isMobileAnimationRuntime()) return 'low';
  return document.documentElement.classList.contains('low-animation') ? 'low' : 'high';
}

function syncLowAnimationPreferenceClass() {
  if (typeof document === 'undefined') return;
  const webviewRuntime = document.documentElement.classList.contains('webview-runtime');
  const mobileRuntime = isMobileAnimationRuntime();
  const preference = readLowAnimationPreference();
  document.documentElement.classList.toggle('motion-high', preference === false);
  document.documentElement.classList.toggle(
    'low-animation',
    preference === true || (preference === null && (webviewRuntime || mobileRuntime)),
  );
}

function isMobileAnimationRuntime() {
  if (isMobileSheetLayout()) return true;
  if (typeof navigator === 'undefined') return false;
  const userAgent = String(navigator.userAgent || '');
  const clientPlatform = String(navigator.userAgentData?.platform || '');
  if (isAndroidBrowserRuntime(userAgent, clientPlatform)) return true;
  if (/iPhone|iPad|iPod/i.test(userAgent) || clientPlatform === 'iOS') return true;
  const platform = String(navigator.platform || '');
  return platform === 'MacIntel' && Number(navigator.maxTouchPoints) > 1;
}

function persistImplicitLowAnimationPreference() {
  if (readLowAnimationPreference() !== null) return;
  if (
    !isMobileAnimationRuntime() &&
    !document.documentElement.classList.contains('low-animation')
  ) {
    return;
  }
  // Once the mobile/WebView default has been used, remember it as the
  // global animation setting so switching to a desktop UA keeps the same
  // low-performance mode instead of silently returning to high performance.
  writeLowAnimationPreference(true);
  syncLowAnimationPreferenceClass();
}

function init() {
  if (ANDROID_APP) document.documentElement.classList.add('android-app');
  // Android WebView 147+ can starve idle tasks while a static page waits for
  // canvas.toBlob(), so mark WebViews for the synchronous export encoder.
  // This is re-evaluated at export time because some WebView-based browsers
  // (notably Via) switch user-agent modes without reloading the page.
  refreshWebviewRuntimeClass();
  syncLowAnimationPreferenceClass();
  persistImplicitLowAnimationPreference();
  persistSyncEncodeDefaultMode();
  if (isTauriDesktopApp()) {
    document.documentElement.classList.add('desktop-app');
    if (dom.headerUploadDesktop) dom.headerUploadDesktop.hidden = false;
  }
  if (!ANDROID_APP && !supportsFolderSelection()) {
    if (dom.heroFolder) dom.heroFolder.hidden = true;
    if (dom.railFolder) dom.railFolder.hidden = true;
  }
  hydrateIcons();
  initTheme();
  void initAppVersion();
  setupWebRepoLink();
  setupSourceRepoLinks();
  setupContentProtection();
  setupZoomGuards();
  dom.settingsToggle.setAttribute('aria-pressed', 'false');
  bindEvents();
  initSegmentedControls();
  setupAndroidFolderImport();
  setupAndroidExitConfirmation();
  setGpsLocationChangeHandler(handleGpsLocationChange);
  updateView();
  renderExportControls();
  setupResizeObserver();
  initUserLogo();
  void initExportFolder();
  initUserFonts();
  initUserPatterns();
  initUserPresets();
  initConfigHistory();
  loadExportFallbackPreferences();
  loadShutterSoundPreference();
  renderLandingSpecimens();
  void initBrandMappings().finally(() => {
    restoreUserPhotos();
  });
  scheduleHeaderFolderLayout();
  if (document.fonts?.ready) {
    document.fonts.ready.then(scheduleHeaderFolderLayout).catch(() => {});
  }
  window.setTimeout(() => maybeAskLowAnimationPreference(), 700);
}

init();
