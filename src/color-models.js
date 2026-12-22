/** Pure sRGB colour conversions used by the custom colour palette. */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function normalizeHex(value, fallback = '#000000') {
  const raw = String(value || '').trim();
  let hex = raw.startsWith('#') ? raw.slice(1) : raw;
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    hex = hex
      .split('')
      .map((part) => part + part)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return fallback.toUpperCase();
  return `#${hex.toUpperCase()}`;
}

export function hexToRgb(value) {
  const hex = normalizeHex(value);
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

export function rgbToHex(rgb) {
  const channel = (value) =>
    clamp(Math.round(Number(value) || 0), 0, 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${channel(rgb?.r)}${channel(rgb?.g)}${channel(rgb?.b)}`;
}

function rgbNormalized(rgb) {
  return {
    r: clamp(Number(rgb?.r) || 0, 0, 255) / 255,
    g: clamp(Number(rgb?.g) || 0, 0, 255) / 255,
    b: clamp(Number(rgb?.b) || 0, 0, 255) / 255,
  };
}

function fromNormalized({ r, g, b }) {
  return {
    r: Math.round(clamp(r, 0, 1) * 255),
    g: Math.round(clamp(g, 0, 1) * 255),
    b: Math.round(clamp(b, 0, 1) * 255),
  };
}

export function rgbToHsv(rgb) {
  const { r, g, b } = rgbNormalized(rgb);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 0.00001) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return {
    h,
    s: max === 0 ? 0 : delta / max,
    v: max,
  };
}

export function hsvToRgb(h, s, v) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const saturation = clamp(Number(s) || 0, 0, 1);
  const value = clamp(Number(v) || 0, 0, 1);
  const c = value * saturation;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = value - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hue < 60) [rp, gp, bp] = [c, x, 0];
  else if (hue < 120) [rp, gp, bp] = [x, c, 0];
  else if (hue < 180) [rp, gp, bp] = [0, c, x];
  else if (hue < 240) [rp, gp, bp] = [0, x, c];
  else if (hue < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return fromNormalized({ r: rp + m, g: gp + m, b: bp + m });
}

export function rgbToHsl(rgb) {
  const { r, g, b } = rgbNormalized(rgb);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta < 0.00001) {
    return { h: 0, s: 0, l: lightness * 100 };
  }
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let h;
  if (max === r) h = ((g - b) / delta) % 6;
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: saturation * 100, l: lightness * 100 };
}

export function hslToRgb(h, s, l) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const saturation = clamp(Number(s) || 0, 0, 100) / 100;
  const lightness = clamp(Number(l) || 0, 0, 100) / 100;
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hue < 60) [rp, gp, bp] = [c, x, 0];
  else if (hue < 120) [rp, gp, bp] = [x, c, 0];
  else if (hue < 180) [rp, gp, bp] = [0, c, x];
  else if (hue < 240) [rp, gp, bp] = [0, x, c];
  else if (hue < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return fromNormalized({ r: rp + m, g: gp + m, b: bp + m });
}

export function rgbToHwb(rgb) {
  const hsv = rgbToHsv(rgb);
  const { r, g, b } = rgbNormalized(rgb);
  const white = Math.min(r, g, b) * 100;
  const black = (1 - Math.max(r, g, b)) * 100;
  return { h: hsv.h, w: white, b: black };
}

export function hwbToRgb(h, w, b) {
  const white = clamp(Number(w) || 0, 0, 100) / 100;
  const black = clamp(Number(b) || 0, 0, 100) / 100;
  if (white + black >= 1) {
    const gray = white / (white + black);
    return fromNormalized({ r: gray, g: gray, b: gray });
  }
  const pure = hsvToRgb(h, 1, 1);
  const factor = 1 - white - black;
  return fromNormalized({
    r: pure.r / 255 * factor + white,
    g: pure.g / 255 * factor + white,
    b: pure.b / 255 * factor + white,
  });
}

function srgbToLinear(value) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(value) {
  return value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
}

function rgbToXyz(rgb) {
  const { r: rn, g: gn, b: bn } = rgbNormalized(rgb);
  const r = srgbToLinear(rn);
  const g = srgbToLinear(gn);
  const b = srgbToLinear(bn);
  return {
    x: 0.4124564 * r + 0.3575761 * g + 0.1804375 * b,
    y: 0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    z: 0.0193339 * r + 0.119192 * g + 0.9503041 * b,
  };
}

function xyzToRgb(xyz) {
  const r = 3.2404542 * xyz.x - 1.5371385 * xyz.y - 0.4985314 * xyz.z;
  const g = -0.969266 * xyz.x + 1.8760108 * xyz.y + 0.041556 * xyz.z;
  const b = 0.0556434 * xyz.x - 0.2040259 * xyz.y + 1.0572252 * xyz.z;
  return fromNormalized({
    r: linearToSrgb(clamp(r, -1, 1)),
    g: linearToSrgb(clamp(g, -1, 1)),
    b: linearToSrgb(clamp(b, -1, 1)),
  });
}

function labF(value) {
  return value > 0.008856 ? Math.cbrt(value) : 7.787 * value + 16 / 116;
}

function labFInverse(value) {
  const cube = value ** 3;
  return cube > 0.008856 ? cube : (value - 16 / 116) / 7.787;
}

export function rgbToLab(rgb) {
  const xyz = rgbToXyz(rgb);
  const xr = xyz.x / 0.95047;
  const yr = xyz.y / 1.0;
  const zr = xyz.z / 1.08883;
  const fx = labF(xr);
  const fy = labF(yr);
  const fz = labF(zr);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function labToRgb(l, a, b) {
  const fy = (Number(l) + 16) / 116;
  const fx = fy + Number(a) / 500;
  const fz = fy - Number(b) / 200;
  return xyzToRgb({
    x: labFInverse(fx) * 0.95047,
    y: labFInverse(fy),
    z: labFInverse(fz) * 1.08883,
  });
}

export function labToLch({ l, a, b }) {
  const c = Math.sqrt(a * a + b * b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l, c, h: c < 0.00001 ? 0 : h };
}

export function lchToLab(l, c, h) {
  const angle = (Number(h) * Math.PI) / 180;
  return {
    l: Number(l),
    a: Number(c) * Math.cos(angle),
    b: Number(c) * Math.sin(angle),
  };
}

export function rgbToLch(rgb) {
  return labToLch(rgbToLab(rgb));
}

export function lchToRgb(l, c, h) {
  const lab = lchToLab(l, c, h);
  return labToRgb(lab.l, lab.a, lab.b);
}

export function rgbToOklab(rgb) {
  const { r: rn, g: gn, b: bn } = rgbNormalized(rgb);
  const r = srgbToLinear(rn);
  const g = srgbToLinear(gn);
  const b = srgbToLinear(bn);
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return {
    l: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToRgb(l, a, b) {
  const L = Number(l);
  const A = Number(a);
  const B = Number(b);
  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.291485548 * B;
  const l3 = l_ ** 3;
  const m3 = m_ ** 3;
  const s3 = s_ ** 3;
  return fromNormalized({
    r: linearToSrgb(clamp(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3, -1, 1)),
    g: linearToSrgb(clamp(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3, -1, 1)),
    b: linearToSrgb(clamp(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3, -1, 1)),
  });
}

export function oklabToOklch({ l, a, b }) {
  const c = Math.sqrt(a * a + b * b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l, c, h: c < 0.00001 ? 0 : h };
}

export function oklchToOklab(l, c, h) {
  const angle = (Number(h) * Math.PI) / 180;
  return {
    l: Number(l),
    a: Number(c) * Math.cos(angle),
    b: Number(c) * Math.sin(angle),
  };
}

export function rgbToOklch(rgb) {
  return oklabToOklch(rgbToOklab(rgb));
}

export function oklchToRgb(l, c, h) {
  const lab = oklchToOklab(l, c, h);
  return oklabToRgb(lab.l, lab.a, lab.b);
}

export const COLOR_MODEL_DEFINITIONS = [
  { id: 'hex', label: 'HEX', fields: [{ key: 'hex', label: 'HEX', text: true }] },
  {
    id: 'rgb',
    label: 'RGB',
    fields: [
      { key: 'r', label: 'R', min: 0, max: 255, step: 1, digits: 0 },
      { key: 'g', label: 'G', min: 0, max: 255, step: 1, digits: 0 },
      { key: 'b', label: 'B', min: 0, max: 255, step: 1, digits: 0 },
    ],
  },
  {
    id: 'hsl',
    label: 'HSL',
    fields: [
      { key: 'h', label: 'H', min: 0, max: 360, step: 1, digits: 0, suffix: '°' },
      { key: 's', label: 'S', min: 0, max: 100, step: 0.5, digits: 1, suffix: '%' },
      { key: 'l', label: 'L', min: 0, max: 100, step: 0.5, digits: 1, suffix: '%' },
    ],
  },
  {
    id: 'hwb',
    label: 'HWB',
    fields: [
      { key: 'h', label: 'H', min: 0, max: 360, step: 1, digits: 0, suffix: '°' },
      { key: 'w', label: 'W', min: 0, max: 100, step: 0.5, digits: 1, suffix: '%' },
      { key: 'b', label: 'B', min: 0, max: 100, step: 0.5, digits: 1, suffix: '%' },
    ],
  },
  {
    id: 'lab',
    label: 'LAB',
    fields: [
      { key: 'l', label: 'L', min: 0, max: 100, step: 0.1, digits: 1 },
      { key: 'a', label: 'a', min: -125, max: 125, step: 0.1, digits: 1 },
      { key: 'b', label: 'b', min: -125, max: 125, step: 0.1, digits: 1 },
    ],
  },
  {
    id: 'lch',
    label: 'LCH',
    fields: [
      { key: 'l', label: 'L', min: 0, max: 100, step: 0.1, digits: 1 },
      { key: 'c', label: 'C', min: 0, max: 150, step: 0.1, digits: 1 },
      { key: 'h', label: 'H', min: 0, max: 360, step: 1, digits: 0, suffix: '°' },
    ],
  },
  {
    id: 'oklab',
    label: 'OKLAB',
    fields: [
      { key: 'l', label: 'L', min: 0, max: 1, step: 0.005, digits: 3 },
      { key: 'a', label: 'a', min: -0.4, max: 0.4, step: 0.001, digits: 3 },
      { key: 'b', label: 'b', min: -0.4, max: 0.4, step: 0.001, digits: 3 },
    ],
  },
  {
    id: 'oklch',
    label: 'OKLCH',
    fields: [
      { key: 'l', label: 'L', min: 0, max: 1, step: 0.005, digits: 3 },
      { key: 'c', label: 'C', min: 0, max: 0.4, step: 0.001, digits: 3 },
      { key: 'h', label: 'H', min: 0, max: 360, step: 1, digits: 0, suffix: '°' },
    ],
  },
];

export function colorModelDefinition(id) {
  return COLOR_MODEL_DEFINITIONS.find((entry) => entry.id === id) || COLOR_MODEL_DEFINITIONS[0];
}

export function rgbToModelValues(modelId, rgb) {
  switch (modelId) {
    case 'hex':
      return { hex: rgbToHex(rgb) };
    case 'rgb':
      return { r: Math.round(rgb.r), g: Math.round(rgb.g), b: Math.round(rgb.b) };
    case 'hsl':
      return rgbToHsl(rgb);
    case 'hwb':
      return rgbToHwb(rgb);
    case 'lab':
      return rgbToLab(rgb);
    case 'lch':
      return rgbToLch(rgb);
    case 'oklab':
      return rgbToOklab(rgb);
    case 'oklch':
      return rgbToOklch(rgb);
    default:
      return { hex: rgbToHex(rgb) };
  }
}

export function modelValuesToRgb(modelId, values) {
  switch (modelId) {
    case 'hex':
      return hexToRgb(values.hex);
    case 'rgb':
      return { r: Number(values.r), g: Number(values.g), b: Number(values.b) };
    case 'hsl':
      return hslToRgb(values.h, values.s, values.l);
    case 'hwb':
      return hwbToRgb(values.h, values.w, values.b);
    case 'lab':
      return labToRgb(values.l, values.a, values.b);
    case 'lch':
      return lchToRgb(values.l, values.c, values.h);
    case 'oklab':
      return oklabToRgb(values.l, values.a, values.b);
    case 'oklch':
      return oklchToRgb(values.l, values.c, values.h);
    default:
      return hexToRgb(values.hex);
  }
}
