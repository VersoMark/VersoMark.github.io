import {
  builtinBrandDisplayNameForModel,
  builtinBrandNameForModel,
  customBrandNameForModel,
} from './brand-mappings.js';

const modules = import.meta.glob('../camera-svgs/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

const URL_BY_FILE = Object.fromEntries(
  Object.entries(modules).map(([path, url]) => [path.split('/').pop(), url]),
);

const RAW_MODULES = import.meta.glob('../camera-svgs/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const SVG_SOURCE_BY_FILE = Object.fromEntries(
  Object.entries(RAW_MODULES).map(([path, source]) => [path.split('/').pop(), source]),
);

// Intrinsic aspect ratio (width / height) of every bundled SVG. Keeping this
// explicit protects against browsers reporting a default 300×150 size for SVGs
// that only declare a viewBox.
const ASPECTS = {
  'Apple_Black.svg': 0.822,
  'Apple_White.svg': 0.822,
  'Canon_Black.svg': 4.9538,
  'Canon_Color.svg': 4.9538,
  'Canon_White.svg': 4.9538,
  'DJI_Black.svg': 1.75,
  'DJI_White.svg': 1.75,
  'Fujifilm_BLack.svg': 3.6,
  'Fujifilm_Color.svg': 3.6,
  'Fujifilm_White.svg': 3.6,
  'GoPro_Black.svg': 3,
  'GoPro_Color.svg': 3,
  'GoPro_White.svg': 3,
  'HONOR_White.svg': 4.4,
  'Huawei_Black.svg': 4.4443,
  'Huawei_Color.svg': 4.4443,
  'Huawei_White.svg': 4.4443,
  'IQOO.svg': 4.0786,
  'IQOO_Color.svg': 4.0786,
  'IQOO_White.svg': 4.0786,
  'Insta360_Black.svg': 7.2885,
  'Insta360_White.svg': 7.2885,
  'Leica_Black.svg': 1,
  'Leica_Color.svg': 1,
  'Leica_White.svg': 1,
  'Lumix_Black.svg': 3.654,
  'Lumix_White.svg': 3.654,
  'Meizu-Black.svg': 5.96,
  'Meizu-White.svg': 5.96,
  'Meizu_Color.svg': 5.96,
  'Nikon.svg': 1,
  'Nikon_Black.svg': 3.125,
  'Nikon_Color.svg': 3.125,
  'Nikon_White.svg': 3.2,
  'OPPO_Black.svg': 4.25,
  'OPPO_Color.svg': 4.25,
  'OPPO_White.svg': 4.25,
  'Oneplus_Black.svg': 4.2917,
  'Oneplus_Color.svg': 4.2917,
  'Oneplus_White.svg': 4.2917,
  'Osmo_Action_Black.svg': 9.5,
  'Osmo_Action_White.svg': 9.5,
  'Realme_Black.svg': 3.3333,
  'Realme_White.svg': 3.3333,
  'SONY_Black.svg': 5.6818,
  'SONY_White.svg': 5.6799,
  'SONYalpha_Black.svg': 1.096,
  'SONYalpha_White.svg': 1.096,
  'Samsung_White.svg': 3.75,
  'Samsung_black-1.svg': 3.75,
  'Samsung_black-2.svg': 3.75,
  'VIvo_Black.svg': 3.7755,
  'VIvo_Color.svg': 3.7755,
  'VIvo_White.svg': 3.7755,
  'Xiaomi.svg': 1,
  'Xiaomi_Black.svg': 1,
  'Xiaomi_White.svg': 1,
  'hasselblad-Black.svg': 13.1111,
  'hasselblad-White.svg': 13.1111,
  'honor.svg': 4.4,
  'phaseone.svg': 4.1098,
  'phaseone_Color.svg': 4.1098,
  'phaseone_White.svg': 4.1098,
};

export const LOGO_GROUPS = [
  { id: 'camera', label: '相机与镜头' },
  { id: 'action', label: '运动与航拍' },
  { id: 'phone', label: '手机品牌' },
];

/**
 * Each brand has a light-paper and a dark-paper wordmark. Color variants are
 * only used when they remain legible on warm paper.
 */
export const BRANDS = [
  {
    id: 'canon',
    name: 'Canon',
    group: 'camera',
    detect: /canon|佳能/i,
    files: {
      light: 'Canon_Color.svg',
      dark: 'Canon_White.svg',
      color: 'Canon_Color.svg',
      monoLight: 'Canon_Black.svg',
    },
  },
  {
    id: 'nikon',
    name: 'Nikon',
    group: 'camera',
    detect: /nikon|尼康/i,
    files: {
      light: 'Nikon_Black.svg',
      dark: 'Nikon_White.svg',
      color: 'Nikon_Color.svg',
      monoLight: 'Nikon_Black.svg',
    },
  },
  {
    id: 'nikonbadge',
    name: 'Nikon 徽标',
    group: 'camera',
    files: { color: 'Nikon.svg' },
  },
  {
    id: 'sony',
    name: 'Sony',
    group: 'camera',
    detect: /sony|索尼/i,
    files: { light: 'SONY_Black.svg', dark: 'SONY_White.svg' },
  },
  {
    id: 'sonyalpha',
    name: 'Sony α',
    group: 'camera',
    files: { light: 'SONYalpha_Black.svg', dark: 'SONYalpha_White.svg' },
  },
  {
    id: 'fujifilm',
    name: 'Fujifilm',
    group: 'camera',
    detect: /fujifilm|finepix|富士/i,
    files: {
      light: 'Fujifilm_Color.svg',
      dark: 'Fujifilm_White.svg',
      color: 'Fujifilm_Color.svg',
      monoLight: 'Fujifilm_BLack.svg',
    },
  },
  {
    id: 'leica',
    name: 'Leica',
    group: 'camera',
    detect: /leica|徕卡/i,
    files: {
      light: 'Leica_Color.svg',
      dark: 'Leica_White.svg',
      color: 'Leica_Color.svg',
      monoLight: 'Leica_Black.svg',
    },
  },
  {
    id: 'hasselblad',
    name: 'Hasselblad',
    group: 'camera',
    detect: /hasselblad|哈苏/i,
    files: { light: 'hasselblad-Black.svg', dark: 'hasselblad-White.svg' },
  },
  {
    id: 'phaseone',
    name: 'Phase One',
    group: 'camera',
    detect: /phase\s*one|飞思/i,
    files: {
      light: 'phaseone.svg',
      dark: 'phaseone_White.svg',
      color: 'phaseone_Color.svg',
      monoLight: 'phaseone.svg',
    },
  },
  {
    id: 'lumix',
    name: 'Lumix',
    group: 'camera',
    detect: /panasonic|lumix|松下/i,
    files: { light: 'Lumix_Black.svg', dark: 'Lumix_White.svg' },
  },
  {
    id: 'dji',
    name: 'DJI',
    group: 'action',
    detect: /dji|大疆/i,
    files: { light: 'DJI_Black.svg', dark: 'DJI_White.svg' },
  },
  {
    id: 'osmo',
    name: 'Osmo Action',
    group: 'action',
    detect: /osmo|灵眸/i,
    files: { light: 'Osmo_Action_Black.svg', dark: 'Osmo_Action_White.svg' },
  },
  {
    id: 'insta360',
    name: 'Insta360',
    group: 'action',
    detect: /insta360|影石/i,
    files: { light: 'Insta360_Black.svg', dark: 'Insta360_White.svg' },
  },
  {
    id: 'gopro',
    name: 'GoPro',
    group: 'action',
    detect: /gopro/i,
    files: {
      light: 'GoPro_Color.svg',
      dark: 'GoPro_White.svg',
      color: 'GoPro_Color.svg',
      monoLight: 'GoPro_Black.svg',
    },
  },
  {
    id: 'apple',
    name: 'Apple',
    group: 'phone',
    detect: /apple|iphone|ipad|苹果/i,
    files: { light: 'Apple_Black.svg', dark: 'Apple_White.svg' },
  },
  {
    id: 'xiaomi',
    name: 'Xiaomi',
    group: 'phone',
    detect: /xiaomi|redmi|poco|\bmi\b|小米/i,
    files: {
      light: 'Xiaomi_Black.svg',
      dark: 'Xiaomi_White.svg',
      color: 'Xiaomi.svg',
      monoLight: 'Xiaomi_Black.svg',
    },
  },
  {
    id: 'huawei',
    name: 'HUAWEI',
    group: 'phone',
    detect: /huawei|华为/i,
    files: {
      light: 'Huawei_Color.svg',
      dark: 'Huawei_White.svg',
      color: 'Huawei_Color.svg',
      monoLight: 'Huawei_Black.svg',
    },
  },
  {
    id: 'honor',
    name: 'HONOR',
    group: 'phone',
    detect: /honor|荣耀/i,
    files: { light: 'honor.svg', dark: 'HONOR_White.svg' },
  },
  {
    id: 'oppo',
    name: 'OPPO',
    group: 'phone',
    detect: /oppo/i,
    files: {
      light: 'OPPO_Color.svg',
      dark: 'OPPO_White.svg',
      color: 'OPPO_Color.svg',
      monoLight: 'OPPO_Black.svg',
    },
  },
  {
    id: 'vivo',
    name: 'vivo',
    group: 'phone',
    detect: /vivo/i,
    files: {
      light: 'VIvo_Color.svg',
      dark: 'VIvo_White.svg',
      color: 'VIvo_Color.svg',
      monoLight: 'VIvo_Black.svg',
    },
  },
  {
    id: 'oneplus',
    name: 'OnePlus',
    group: 'phone',
    detect: /oneplus|一加/i,
    files: {
      light: 'Oneplus_Color.svg',
      dark: 'Oneplus_White.svg',
      color: 'Oneplus_Color.svg',
      monoLight: 'Oneplus_Black.svg',
    },
  },
  {
    id: 'realme',
    name: 'realme',
    group: 'phone',
    detect: /realme|真我/i,
    files: { light: 'Realme_Black.svg', dark: 'Realme_White.svg' },
  },
  {
    id: 'samsung',
    name: 'Samsung',
    group: 'phone',
    detect: /samsung|galaxy|三星/i,
    files: {
      light: 'Samsung_black-1.svg',
      dark: 'Samsung_White.svg',
      color: 'Samsung_black-2.svg',
    },
  },
  {
    id: 'meizu',
    name: 'MEIZU',
    group: 'phone',
    detect: /meizu|魅族/i,
    files: {
      light: 'Meizu_Color.svg',
      dark: 'Meizu-White.svg',
      color: 'Meizu_Color.svg',
      monoLight: 'Meizu-Black.svg',
    },
  },
  {
    id: 'iqoo',
    name: 'iQOO',
    group: 'phone',
    detect: /iqoo/i,
    files: {
      light: 'IQOO_Color.svg',
      dark: 'IQOO_White.svg',
      color: 'IQOO_Color.svg',
      monoLight: 'IQOO.svg',
    },
  },
];

// More specific names are checked first, but the camera make gets priority over
// a co-branded model name (e.g. a Xiaomi phone with "Leica" in its model).
const DETECTION_ORDER = [
  'osmo',
  'dji',
  'insta360',
  'gopro',
  'hasselblad',
  'phaseone',
  'leica',
  'fujifilm',
  'canon',
  'nikon',
  'sony',
  'lumix',
  'apple',
  'honor',
  'huawei',
  'iqoo',
  'oneplus',
  'realme',
  'samsung',
  'meizu',
  'xiaomi',
  'oppo',
  'vivo',
];

const ORDERED_BRANDS = DETECTION_ORDER.map((id) => BRANDS.find((brand) => brand.id === id)).filter(Boolean);
const BRAND_MAP = new Map(BRANDS.map((brand) => [brand.id, brand]));
export const BRAND_MAPPING_OPTIONS = ORDERED_BRANDS.map(({ id, name, group }) => ({
  id,
  name,
  group,
}));

const FALLBACK_VENDORS = [
  { name: 'Google', detect: /google|pixel/i },
  { name: 'Pentax', detect: /pentax|ricoh/i },
  { name: 'Olympus', detect: /om digital|olympus/i },
  { name: 'Sigma', detect: /sigma/i },
  { name: 'Kodak', detect: /kodak/i },
  { name: 'Nothing', detect: /nothing/i },
  { name: 'Motorola', detect: /motorola|moto/i },
  { name: 'ZTE', detect: /zte|nubia/i },
];

function cleanText(value) {
  return String(value ?? '')
    .replace(/\0/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchBrand(text) {
  if (!text) return null;
  return ORDERED_BRANDS.find((brand) => brand.detect.test(text)) || null;
}

function resolveMappedBrand(name) {
  const text = cleanText(name);
  if (!text) return null;
  const byId = BRAND_MAP.get(text.toLowerCase());
  if (byId) return byId;
  const lower = text.toLowerCase();
  return BRANDS.find((brand) => brand.name.toLowerCase() === lower) || null;
}

function mappedBrandObject(name) {
  const resolved = resolveMappedBrand(name);
  if (resolved) return resolved;
  const label = cleanText(name);
  if (!label) return null;
  return { id: null, name: label, group: 'camera', files: {} };
}

/**
 * Identifies a brand using the camera make first and the model second.
 * Custom mappings can target any brand name; known built-in brands resolve
 * to their logo assets, while other names remain displayable brand labels.
 * @param {string} make
 * @param {string} model
 * @returns {object|null}
 */
export function detectBrand(make = '', model = '') {
  const makeText = cleanText(make);
  const modelText = cleanText(model);
  // User mappings deliberately override Make-based detection.
  const customBrandName = customBrandNameForModel(makeText, modelText);
  if (customBrandName) {
    const customBrand = mappedBrandObject(customBrandName);
    if (customBrand) return customBrand;
  }
  if (/dji|大疆/i.test(makeText) && /osmo|灵眸/i.test(modelText)) {
    return BRAND_MAP.get('osmo') || null;
  }
  const makeBrand = matchBrand(makeText);
  if (makeBrand) return makeBrand;
  // User-facing manufacturer/brand display aliases come next.
  const builtinDisplayName = builtinBrandDisplayNameForModel(makeText, modelText);
  if (builtinDisplayName) {
    const displayBrand = resolveMappedBrand(builtinDisplayName);
    if (displayBrand) return displayBrand;
  }
  // Model-to-brand data is an internal fallback for missing/generic Make data.
  const mappedBrandName = builtinBrandNameForModel(makeText, modelText);
  if (mappedBrandName) {
    const mappedBrand = resolveMappedBrand(mappedBrandName);
    if (mappedBrand) return mappedBrand;
  }
  return matchBrand(modelText);
}

/**
 * A human-friendly vendor name, including brands that do not ship a bundled
 * logo (Google, Pentax, Olympus…).
 */
export function inferVendorName(make = '', model = '') {
  const brand = detectBrand(make, model);
  if (brand) return brand.name;
  const text = `${cleanText(make)} ${cleanText(model)}`;
  const fallback = FALLBACK_VENDORS.find((vendor) => vendor.detect.test(text));
  if (fallback) return fallback.name;
  let name = cleanText(make)
    .replace(/\b(CORPORATION|CORP\.?|COMPANY|CO\.,?\s*LTD\.?|LTD\.?|INC\.?|LIMITED|AG|GMBH)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Strip trailing punctuation left behind by legal suffixes.
  name = name.replace(/[,\-\s]+$/g, '');
  if (!name) return '';
  if (name === name.toUpperCase() && /[A-Z]{2,}/.test(name)) {
    name = name.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  }
  return name;
}

/** Map an EXIF Make to a known camera brand, keeping unknown Makes verbatim. */
export function makeBrandName(make = '') {
  const text = cleanText(make);
  if (!text) return '';
  const brand = ORDERED_BRANDS.find((candidate) => candidate.detect.test(text));
  if (brand) return brand.name;
  const fallback = FALLBACK_VENDORS.find((vendor) => vendor.detect.test(text));
  if (fallback) return fallback.name;
  return text;
}

export function brandById(id) {
  return BRAND_MAP.get(id) || null;
}

export function logoFileUrl(file) {
  return URL_BY_FILE[file] || null;
}

export function logoAspect(file) {
  return ASPECTS[file] || 1;
}

function normalizeLogoColor(value, fallback = '#B2492F') {
  const text = String(value || '').trim();
  return /^#[0-9a-f]{6}$/i.test(text) ? text.toUpperCase() : fallback;
}

function isLightLogoColor(hex) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''));
  if (!match) return false;
  const channels = [match[1], match[2], match[3]].map((value) => {
    const channel = parseInt(value, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2] > 0.62;
}

function recolorSvg(svg, color) {
  if (!svg || typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') {
    return svg;
  }
  let doc;
  try {
    doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  } catch {
    return svg;
  }
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) {
    return svg;
  }
  const isRecolorable = (value) => {
    const text = String(value || '').trim().toLowerCase();
    return Boolean(text) && text !== 'none' && text !== 'transparent' && !text.startsWith('url(');
  };
  const isWhite = (value) =>
    /^(?:#fff(?:fff)?|white|rgb\(255,\s*255,\s*255\))$/i.test(String(value || '').trim());
  // White knockout details in badge marks (e.g. Xiaomi's "mi") need to stay
  // visible when the user picks a light custom colour.
  const knockOutColor = isLightLogoColor(color) ? '#000000' : '#FFFFFF';
  const recolorValue = (value) => {
    if (!isRecolorable(value)) return null;
    return isWhite(value) ? knockOutColor : color;
  };
  const nodes = [root, ...root.querySelectorAll('*')];
  for (const node of nodes) {
    for (const attr of ['fill', 'stroke', 'stop-color']) {
      const value = node.getAttribute(attr);
      const next = recolorValue(value);
      if (next) node.setAttribute(attr, next);
    }
    const style = node.getAttribute('style');
    if (style) {
      node.setAttribute(
        'style',
        style.replace(/(fill|stroke|stop-color)\s*:\s*([^;}]+)/gi, (match, prop, value) => {
          const next = recolorValue(value);
          return next ? `${prop}:${next}` : match;
        }),
      );
    }
    if (node.nodeName.toLowerCase() === 'style') {
      node.textContent = node.textContent.replace(
        /(fill|stroke|stop-color)\s*:\s*([^;}]+)/gi,
        (match, prop, value) => {
          const next = recolorValue(value);
          return next ? `${prop}:${next}` : match;
        },
      );
    }
  }
  root.setAttribute('fill', color);
  try {
    return new XMLSerializer().serializeToString(doc);
  } catch {
    return svg;
  }
}

function brandHasMono(brand) {
  return Boolean(brand?.files?.light || brand?.files?.monoLight || brand?.files?.dark);
}

function selectBrandLogoFile(brand, lightPaper, variant = 'auto') {
  const files = brand?.files;
  if (!files) return null;
  if (variant === 'mono') {
    return lightPaper
      ? files.monoLight || files.light || files.dark
      : files.dark || files.light;
  }
  if (variant === 'color') {
    if (files.color) return files.color;
    // Brands without a color wordmark keep their mono treatment.
    return lightPaper
      ? files.monoLight || files.light || files.dark
      : files.dark || files.light;
  }
  if (variant === 'custom') {
    // Custom colour always starts from the single-colour source.
    return files.monoLight || files.light || files.dark;
  }
  // Monochrome variants are preferred when they exist, but colour-only
  // brands (for example the Nikon badge) must still resolve to their colour
  // artwork on dark paper instead of becoming blank.
  return lightPaper
    ? files.light || files.color || files.dark
    : files.dark || files.color || files.light;
}

const CUSTOM_SVG_CACHE = new Map();

export function brandLogo(brand, lightPaper = true, variant = 'auto', customColor = null) {
  if (!brand) return null;
  let effectiveVariant = variant;
  if (effectiveVariant === 'custom' && !brandHasMono(brand)) effectiveVariant = 'auto';
  if (effectiveVariant === 'mono' && !brandHasMono(brand)) effectiveVariant = 'auto';
  if (effectiveVariant === 'color' && !brand?.files?.color) effectiveVariant = 'auto';
  const file = selectBrandLogoFile(brand, lightPaper, effectiveVariant);
  const url = logoFileUrl(file);
  if (!url) return null;
  if (effectiveVariant === 'custom') {
    const color = normalizeLogoColor(customColor);
    const source = SVG_SOURCE_BY_FILE[file];
    if (source) {
      const cacheKey = `${file}|${color}`;
      let url = CUSTOM_SVG_CACHE.get(cacheKey);
      if (!url) {
        const svg = recolorSvg(source, color);
        url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        CUSTOM_SVG_CACHE.set(cacheKey, url);
      }
      return {
        url,
        aspect: logoAspect(file),
        label: brand.name,
        brandId: brand.id,
        file,
        key: `custom:${file}:${color}`,
        source: 'builtin',
        customColor: color,
      };
    }
  }
  return {
    url,
    aspect: logoAspect(file),
    label: brand.name,
    brandId: brand.id,
    file,
    key: file,
    source: 'builtin',
  };
}

/**
 * Resolve the logo that should be drawn for a given image + configuration.
 * @param {object} logoConfig - config.logo
 * @param {object|null} meta - extracted photo metadata
 * @param {boolean} lightPaper
 * @param {object|null} userLogo - persisted custom upload {dataUrl, aspect, name}
 * @returns {{url:string, aspect:number, label:string, key:string, source:string, brandId?:string, file?:string}|null}
 */
export function resolveLogo(logoConfig, meta, lightPaper, userLogo) {
  if (!logoConfig || logoConfig.mode === 'none') return null;
  if (logoConfig.mode === 'upload') {
    if (!userLogo?.dataUrl) return null;
    return {
      url: userLogo.dataUrl,
      aspect: userLogo.aspect || 1,
      label: userLogo.name || '自定义标识',
      key: `upload:${userLogo.name || 'logo'}:${userLogo.aspect || 1}`,
      source: 'upload',
    };
  }
  const brandId = logoConfig.mode === 'library' ? logoConfig.brand : meta?.brandId;
  const brand = brandById(brandId);
  const logo = brandLogo(
    brand,
    lightPaper,
    logoConfig.variant || 'auto',
    logoConfig.customColor,
  );
  return logo ? { ...logo, label: brand.name } : null;
}
