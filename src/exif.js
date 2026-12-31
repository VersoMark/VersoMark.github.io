import exifr from 'exifr';
import ExifReader from 'exifreader';
import { detectBrand, inferVendorName } from './logos.js';
import {
  builtinModelDisplayNameForModel,
  customModelDisplayNameForModel,
} from './brand-mappings.js';

const SONY_NAMES = {
  'ILCE-7M4': 'Sony α7 IV',
  'ILCE-7M3': 'Sony α7 III',
  'ILCE-7RM5': 'Sony α7R V',
  'ILCE-7RM4': 'Sony α7R IV',
  'ILCE-7CM2': 'Sony α7C II',
  'ILCE-7SM3': 'Sony α7S III',
  'ILCE-1': 'Sony α1',
  'ILCE-9M3': 'Sony α9 III',
  'ILCE-6400': 'Sony α6400',
  'ILCE-6700': 'Sony α6700',
};

const EXIF_OPTIONS = {
  tiff: true,
  ifd0: true,
  exif: true,
  gps: true,
  interop: false,
  makerNote: false,
  userComment: false,
  xmp: false,
  icc: false,
  iptc: false,
  jfif: false,
  ihdr: false,
  reviveValues: true,
  translateValues: true,
  translateKeys: true,
  mergeOutput: true,
};

function cleanText(value) {
  if (value === undefined || value === null) return '';
  if (value instanceof Date) return '';
  if (typeof value === 'object') return '';
  return String(value)
    .replace(/\0/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function trimNumber(value, digits = 1) {
  if (!Number.isFinite(value)) return '';
  const rounded = Number(value.toFixed(digits));
  return String(rounded);
}

function normalizeRaw(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const cleaned = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined || value === null) continue;
    if (value instanceof Uint8Array || value instanceof ArrayBuffer) continue;
    cleaned[key] = value;
  }
  return Object.keys(cleaned).length ? cleaned : null;
}

const EXTRA_INCLUDE_TAGS = {
  exif: true,
  makerNotes: true,
  canon: true,
  pentax: true,
};

// Pointer/container/binary tags are useful while parsing but should not show
// up as watermarkable fields. GPS tags are allowed through when ExifReader
// exposes them with the EXIF group so they can be added explicitly; they are
// never inserted into a watermark automatically.
const EXTRA_EXIF_EXCLUDE = new Set([
  'MakerNote',
  'MakerNoteSafety',
  'ApplicationNotes',
  'XMP',
  'IPTC-NAA',
  'ICC_Profile',
  'ImageSourceData',
  'PhotoshopSettings',
  'PrintIM',
  'JPEGInterchangeFormat',
  'JPEGInterchangeFormatLength',
  'InteropOffset',
  'Exif IFD Pointer',
  'GPS Info IFD Pointer',
  'Thumbnail Offset',
  'Thumbnail Length',
]);

/**
 * Reads extra EXIF tags plus whatever vendor MakerNote blocks ExifReader can
 * decode (currently Canon and Pentax). This is best-effort: a failure here
 * never affects the core metadata or the photo itself.
 */
async function readExtraGroups(file) {
  try {
    const tags = await ExifReader.load(file, {
      expanded: true,
      includeTags: EXTRA_INCLUDE_TAGS,
    });
    const groups = {};
    if (tags.exif && typeof tags.exif === 'object') {
      const exif = {};
      for (const [key, value] of Object.entries(tags.exif)) {
        if (EXTRA_EXIF_EXCLUDE.has(key)) continue;
        exif[key] = value;
      }
      if (Object.keys(exif).length) groups.exif = exif;
    }
    const makerNotes = {};
    for (const groupName of ['makerNotes', 'canon', 'pentax']) {
      const group = tags[groupName];
      if (!group || typeof group !== 'object') continue;
      for (const [key, value] of Object.entries(group)) {
        if (key in makerNotes) continue;
        makerNotes[key] = value;
      }
    }
    if (Object.keys(makerNotes).length) groups.makerNotes = makerNotes;
    return groups;
  } catch {
    return {};
  }
}

export function formatExposureTime(seconds) {
  if (typeof seconds === 'string') {
    const text = cleanText(seconds);
    if (/^\d+\/\d+$/.test(text)) return `1/${text.split('/')[1]}s`;
    if (/^\d+(\.\d+)?s$/i.test(text)) return text.replace(/s$/i, 's');
    const parsed = Number(text);
    if (!Number.isFinite(parsed)) return text;
    seconds = parsed;
  }
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds >= 1) return `${trimNumber(seconds, 1)}s`;
  const rawDenominator = 1 / seconds;
  const denominator = Math.round(rawDenominator);
  if (denominator >= 2 && Math.abs(rawDenominator - denominator) / rawDenominator < 0.03) {
    return `1/${denominator}s`;
  }
  return `${trimNumber(seconds, 1)}s`;
}

function parseDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (match) {
    const date = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      Number(match[6]),
    );
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseExposureSeconds(value) {
  if (typeof value === 'number') return value > 0 ? value : null;
  if (typeof value !== 'string') return null;
  const text = value.trim().replace(/s$/i, '');
  const fraction = text.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator > 0 ? Number(fraction[1]) / denominator : null;
  }
  const number = Number(text);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function getIso(raw) {
  const value = raw.ISO ?? raw.ISOSpeedRatings ?? raw.RecommendedExposureIndex;
  if (Array.isArray(value)) return Number(value[0]) || null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function cleanLens(raw) {
  const lens = cleanText(raw.LensModel || raw.Lens || '');
  if (!lens) return '';
  if (/^(unknown|undefined|null|none|n\/a|-+|\?+)$/i.test(lens)) return '';
  if (/^[\x00-\x1f]+$/.test(lens)) return '';
  return lens;
}

function cleanModel(make, rawModel, brandId) {
  let model = cleanText(rawModel);
  if (!model) return '';
  if (brandId === 'sony') {
    const mapped = SONY_NAMES[model.toUpperCase()];
    if (mapped) return mapped;
  }
  model = model
    .replace(/^NIKON(?:\s+CORPORATION)?\s+/i, 'Nikon ')
    .replace(/^FUJIFILM\s+/i, 'Fujifilm ')
    .replace(/^SONY\s+/i, 'Sony ')
    .replace(/^CANON\s+/i, 'Canon ')
    .replace(/^HUAWEI\s+/i, 'HUAWEI ');
  // Some bodies report the make inside the model twice.
  const makePrefix = cleanText(make).split(' ')[0];
  if (model.toLowerCase().startsWith(`${makePrefix.toLowerCase()} ${makePrefix.toLowerCase()} `)) {
    model = model.slice(makePrefix.length + 1);
  }
  return model;
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(bytes > 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

export function formatKeyFromMime(mime, fileName = '') {
  const type = String(mime || '').toLowerCase();
  if (type === 'image/jpeg' || type === 'image/jpg') return 'jpeg';
  if (type === 'image/png') return 'png';
  if (type === 'image/webp') return 'webp';
  const extension = String(fileName || '').split('.').pop().toLowerCase();
  if (extension === 'jpg' || extension === 'jpeg') return 'jpeg';
  if (extension === 'png') return 'png';
  if (extension === 'webp') return 'webp';
  return '';
}

export function formatLabelFromMime(mime, fileName = '') {
  const map = {
    'image/jpeg': 'JPEG',
    'image/png': 'PNG',
    'image/webp': 'WebP',
    'image/avif': 'AVIF',
    'image/heic': 'HEIC',
    'image/heif': 'HEIF',
    'image/tiff': 'TIFF',
  };
  if (map[mime]) return map[mime];
  const extension = fileName.split('.').pop();
  return extension && extension.length <= 5 ? extension.toUpperCase() : 'IMAGE';
}

function normalizeGps(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const latitude = Number(raw.latitude ?? raw.GPSLatitude);
  const longitude = Number(raw.longitude ?? raw.GPSLongitude);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }
  return { latitude, longitude };
}

/**
 * Turn raw EXIF into the normalized metadata consumed by the watermark
 * renderer and the EXIF inspector.
 */
export function buildMetadata(
  rawInput,
  width,
  height,
  fileName = '',
  mime = '',
  size = 0,
  extraGroupsInput = null,
) {
  const raw = normalizeRaw(rawInput) || {};
  const make = cleanText(raw.Make);
  const rawModel = cleanText(raw.Model);
  const brand = detectBrand(make, rawModel);
  const vendorName = inferVendorName(make, rawModel);
  const brandId = brand?.id || null;
  const baseModel = cleanModel(make, rawModel, brandId);
  const mappedModel =
    customModelDisplayNameForModel(
      make,
      rawModel,
      baseModel,
      brand?.name || '',
      brand?.id || '',
    ) || builtinModelDisplayNameForModel(make, rawModel, baseModel);
  const model = mappedModel || baseModel;
  const lens = cleanLens(raw);

  const focalNumber = Number(raw.FocalLength);
  const focal = Number.isFinite(focalNumber) && focalNumber > 0 ? focalNumber : null;
  const focal35Number = Number(raw.FocalLengthIn35mmFormat ?? raw.FocalLengthIn35mmFilm);
  const focal35 = Number.isFinite(focal35Number) && focal35Number > 0 ? focal35Number : null;
  const aperture = Number(raw.FNumber);
  const fNumber = Number.isFinite(aperture) && aperture > 0 ? aperture : null;
  const exposureSeconds = parseExposureSeconds(raw.ExposureTime);
  const iso = getIso(raw);
  const dateValue = raw.DateTimeOriginal || raw.CreateDate || raw.ModifyDate || null;
  const dateObj = parseDate(dateValue);
  const gps = normalizeGps(raw);

  const dateText = dateObj
    ? `${dateObj.getFullYear()}.${String(dateObj.getMonth() + 1).padStart(2, '0')}.${String(dateObj.getDate()).padStart(2, '0')}`
    : '';
  const dateTimeText = dateObj
    ? `${dateText} ${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`
    : '';

  const exposureText = formatExposureTime(exposureSeconds);
  const apertureText = fNumber ? `f/${trimNumber(fNumber, 1)}` : '';
  const focalText = focal ? `${trimNumber(focal, 1)}mm` : '';
  const focal35Text = focal35 ? `${trimNumber(focal35, 0)}mm` : '';
  const isoText = iso ? `ISO ${trimNumber(iso, 0)}` : '';

  const exposureTokens = [focalText, apertureText, exposureText, isoText].filter(Boolean);
  const exposureLine = exposureTokens.join(' · ');

  const biasNumber = Number(raw.ExposureCompensation);
  let exposureBiasText = '';
  if (Number.isFinite(biasNumber)) {
    if (Math.abs(biasNumber) < 0.001) exposureBiasText = '0 EV';
    else exposureBiasText = `${biasNumber > 0 ? '+' : '−'}${trimNumber(Math.abs(biasNumber), 1)} EV`;
  }

  const exposureProgram = cleanText(raw.ExposureProgram);
  const meteringMode = cleanText(raw.MeteringMode);
  const whiteBalance = cleanText(raw.WhiteBalance);
  const flash = cleanText(raw.Flash);
  const software = cleanText(raw.Software);
  const artist = cleanText(raw.Artist);
  const copyright = cleanText(raw.Copyright);
  const description = cleanText(raw.ImageDescription);
  const orientation = cleanText(raw.Orientation);
  const colorSpace = cleanText(raw.ColorSpace);

  const extraGroups =
    extraGroupsInput && typeof extraGroupsInput === 'object' ? extraGroupsInput : {};
  const hasExtraGroups = Object.keys(extraGroups).some(
    (groupName) => extraGroups[groupName] && Object.keys(extraGroups[groupName]).length > 0,
  );
  const hasExif = Boolean(
    make ||
      rawModel ||
      lens ||
      fNumber ||
      exposureSeconds ||
      iso ||
      focal ||
      dateText ||
      software ||
      gps ||
      hasExtraGroups,
  );

  return {
    width,
    height,
    fileName,
    mime,
    mimeLabel: formatLabelFromMime(mime, fileName),
    size,
    sizeText: formatFileSize(size),
    hasExif,
    make,
    rawModel,
    brandId,
    brandName: brand?.name || '',
    vendorName: vendorName || brand?.name || '',
    baseModel,
    model,
    lens,
    focal,
    focal35,
    focalText,
    focal35Text,
    fNumber,
    apertureText,
    exposureSeconds,
    exposureText,
    iso,
    isoText,
    exposureLine,
    exposureTokens,
    date: dateObj ? dateObj.toISOString() : '',
    dateText,
    dateTimeText,
    gps,
    exposureBiasText,
    exposureProgram,
    meteringMode,
    whiteBalance,
    flash,
    software,
    artist,
    copyright,
    description,
    orientation,
    colorSpace,
    raw,
    extraGroups,
  };
}

/**
 * Reads core EXIF (including GPS coordinates), then normalizes it. Additional
 * vendor/private tags and any GPS tags ExifReader exposes are read in parallel
 * for the optional extra-field list. Any parsing failure degrades
 * gracefully to a photo with fewer metadata fields.
 */
export async function extractMetadata(file, width, height) {
  let raw = null;
  let extraGroups = {};
  try {
    const [core, extras] = await Promise.all([
      exifr.parse(file, EXIF_OPTIONS).catch(() => null),
      readExtraGroups(file),
    ]);
    raw = core || null;
    extraGroups = extras || {};
  } catch {
    raw = null;
    extraGroups = {};
  }
  return buildMetadata(
    raw,
    width,
    height,
    file.name || '',
    file.type || '',
    file.size || 0,
    extraGroups,
  );
}
