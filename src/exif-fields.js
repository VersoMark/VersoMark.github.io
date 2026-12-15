/**
 * Extra watermarkable EXIF fields.
 *
 * Core fields (camera, lens, exposure, date) have dedicated controls. This
 * module exposes everything else ExifReader could read — including MakerNote
 * fields for vendors it decodes — as stable `source:key` entries that can be
 * saved in the watermark template and resolved again for every other photo.
 */

const BASE_EXIF_EXCLUDE = new Set([
  'Make',
  'Model',
  'LensModel',
  'FNumber',
  'ExposureTime',
  'ISOSpeedRatings',
  'ISOSpeed',
  'ISO',
  'FocalLength',
  'DateTimeOriginal',
  'DateTimeDigitized',
  'DateTime',
  'CreateDate',
  'ModifyDate',
  'Exif IFD Pointer',
  'GPS Info IFD Pointer',
  'InteropOffset',
]);

const TAG_LABELS = {
  ExposureProgram: '曝光程序',
  MeteringMode: '测光模式',
  WhiteBalance: '白平衡',
  ExposureBiasValue: '曝光补偿',
  Flash: '闪光灯',
  FocalLengthIn35mmFilm: '等效焦距',
  FocalLengthIn35mmFormat: '等效焦距',
  LensMake: '镜头厂商',
  CameraOwnerName: '相机所有者',
  BodySerialNumber: '机身序列号',
  LensSerialNumber: '镜头序列号',
  ImageDescription: '图片描述',
  Artist: '作者',
  Copyright: '版权',
  Software: '处理软件',
  ColorSpace: '色彩空间',
  Orientation: '方向',
  LightSource: '光源',
  MaxApertureValue: '最大光圈',
  DigitalZoomRatio: '数码变焦',
  SceneCaptureType: '场景模式',
  ExposureMode: '曝光模式',
  SubjectDistance: '拍摄距离',
  CustomRendered: '自定义处理',
  Contrast: '对比度',
  Saturation: '饱和度',
  Sharpness: '锐度',
  WhiteBalanceMode: '白平衡模式',
  ExposureIndex: '曝光指数',
  SensingMethod: '感光方式',
  FileSource: '文件来源',
  SceneType: '场景类型',
  SubjectArea: '主体区域',
  FlashEnergy: '闪光能量',
  FocalPlaneResolutionUnit: '焦平面分辨率单位',
  FocalPlaneXResolution: '焦平面水平分辨率',
  FocalPlaneYResolution: '焦平面垂直分辨率',
  ExposureTime: '曝光时间',
  BrightnessValue: '亮度值',
  'makerNotes.LensModel': '厂商镜头型号',
  'makerNotes.AutoRotate': '自动旋转',
  'makerNotes.LensType': '镜头类型',
  'makerNotes.SerialNumber': '机身序列号',
  'makerNotes.ShutterCount': '快门次数',
  'makerNotes.Quality': '图像质量',
  'makerNotes.WhiteBalance': '厂商白平衡',
  'makerNotes.ColorTemperature': '色温',
  'makerNotes.PictureStyle': '照片风格',
  'makerNotes.AFMode': '对焦模式',
  'makerNotes.OwnerName': '相机所有者',
  'makerNotes.CameraTemperature': '相机温度',
  'makerNotes.RollAngle': '横滚角',
  'makerNotes.PitchAngle': '俯仰角',
  'makerNotes.CameraOrientation': '相机方向',
  'makerNotes.PentaxModelID': '宾得机型 ID',
};

/** Common fields offered even when the current photo does not contain them. */
const COMMON_EXTRA_FIELDS = [
  { source: 'exif', key: 'ExposureProgram', label: '曝光程序' },
  { source: 'exif', key: 'MeteringMode', label: '测光模式' },
  { source: 'exif', key: 'WhiteBalance', label: '白平衡' },
  { source: 'exif', key: 'ExposureBiasValue', label: '曝光补偿' },
  { source: 'exif', key: 'Flash', label: '闪光灯' },
  { source: 'exif', key: 'FocalLengthIn35mmFilm', label: '等效焦距' },
  { source: 'exif', key: 'LensMake', label: '镜头厂商' },
  { source: 'exif', key: 'CameraOwnerName', label: '相机所有者' },
  { source: 'exif', key: 'BodySerialNumber', label: '机身序列号' },
  { source: 'exif', key: 'LensSerialNumber', label: '镜头序列号' },
  { source: 'exif', key: 'ImageDescription', label: '图片描述' },
  { source: 'exif', key: 'Artist', label: '作者' },
  { source: 'exif', key: 'Copyright', label: '版权' },
  { source: 'exif', key: 'Software', label: '处理软件' },
  { source: 'exif', key: 'ColorSpace', label: '色彩空间' },
  { source: 'exif', key: 'Orientation', label: '方向' },
  { source: 'exif', key: 'LightSource', label: '光源' },
  { source: 'exif', key: 'MaxApertureValue', label: '最大光圈' },
  { source: 'exif', key: 'DigitalZoomRatio', label: '数码变焦' },
  { source: 'exif', key: 'SceneCaptureType', label: '场景模式' },
  { source: 'exif', key: 'ExposureMode', label: '曝光模式' },
  { source: 'exif', key: 'SubjectDistance', label: '拍摄距离' },
  { source: 'exif', key: 'Contrast', label: '对比度' },
  { source: 'exif', key: 'Saturation', label: '饱和度' },
];

/** Fields derived from the decoded file, not from EXIF. */
export const SYSTEM_EXTRA_FIELDS = [
  { source: 'system', key: 'dimensions', label: '原图尺寸' },
  { source: 'system', key: 'megapixels', label: '原图像素（MP）' },
  { source: 'system', key: 'width', label: '原图宽度' },
  { source: 'system', key: 'height', label: '原图高度' },
  { source: 'system', key: 'longEdge', label: '长边像素' },
  { source: 'system', key: 'shortEdge', label: '短边像素' },
  { source: 'system', key: 'aspectRatio', label: '画幅比例' },
  { source: 'system', key: 'fileName', label: '文件名' },
  { source: 'system', key: 'fileSize', label: '文件大小' },
  { source: 'system', key: 'format', label: '图片格式' },
];

const GROUP_LABELS = { exif: 'EXIF', makerNotes: 'MakerNote' };

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isTagDescriptor(value) {
  if (!isPlainObject(value)) return false;
  return (
    Object.prototype.hasOwnProperty.call(value, 'description') ||
    (Object.prototype.hasOwnProperty.call(value, 'value') &&
      Object.prototype.hasOwnProperty.call(value, 'id'))
  );
}

function humanizeKey(key) {
  const tail = String(key).split('.').pop() || String(key);
  return tail
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function labelForExtraField(source, key, fallback) {
  if (fallback) return fallback;
  const sourceSpecific = TAG_LABELS[`${source}.${key}`];
  if (sourceSpecific) return sourceSpecific;
  const keyLabel = TAG_LABELS[key];
  if (keyLabel) return keyLabel;
  return humanizeKey(key);
}

/** Turns any EXIF value/descriptor from ExifReader into printable text. */
export function formatExtraValue(value) {
  if (value === undefined || value === null) return '';
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return '';
  if (typeof value === 'string') {
    return value.replace(/\0/g, '').replace(/\s+/g, ' ').trim();
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
  }
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    const pad = (number) => String(number).padStart(2, '0');
    return `${value.getFullYear()}.${pad(value.getMonth() + 1)}.${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}`;
  }
  if (Array.isArray(value)) {
    const parts = value
      .map((entry) => formatExtraValue(isTagDescriptor(entry) ? entry.description ?? entry.value : entry))
      .filter(Boolean);
    return parts.join(' / ');
  }
  return '';
}

function formatTag(value) {
  if (isTagDescriptor(value)) {
    const description = formatExtraValue(value.description);
    if (description) return description;
    return formatExtraValue(value.value);
  }
  return formatExtraValue(value);
}

function getByPath(root, path) {
  if (!root || typeof root !== 'object') return undefined;
  if (Object.prototype.hasOwnProperty.call(root, path)) return root[path];
  const parts = String(path).split('.');
  let cursor = root;
  for (const part of parts) {
    if (!cursor || typeof cursor !== 'object' || !(part in cursor)) return undefined;
    cursor = cursor[part];
  }
  return cursor;
}

function flattenGroup(group, source, prefix, out, depth = 0) {
  if (!isPlainObject(group) || depth > 5) return;
  for (const [key, value] of Object.entries(group)) {
    if (!key || key.startsWith('_')) continue;
    if (source === 'exif' && !prefix && BASE_EXIF_EXCLUDE.has(key)) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (isTagDescriptor(value)) {
      const text = formatTag(value);
      if (text) out.push({ key: path, value: text });
      continue;
    }
    if (isPlainObject(value)) {
      flattenGroup(value, source, path, out, depth + 1);
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length && value.every(isTagDescriptor)) {
        const text = formatExtraValue(value);
        if (text) out.push({ key: path, value: text });
      } else if (depth < 4 && value.length && value.every(isPlainObject)) {
        value.forEach((entry, index) => flattenGroup(entry, source, `${path}.${index}`, out, depth + 1));
      } else if (value.length) {
        const text = formatExtraValue(value);
        if (text) out.push({ key: path, value: text });
      }
      continue;
    }
    const text = formatExtraValue(value);
    if (text) out.push({ key: path, value: text });
  }
}

/** Stable id for an extra field: `<source>:<key>`. */
export function extraFieldId(source, key) {
  return `${source}:${key}`;
}

function formatMegapixels(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return '';
  const megapixels = (width * height) / 1e6;
  if (megapixels >= 100) return `${megapixels.toFixed(0)} MP`;
  return `${megapixels.toFixed(1)} MP`;
}

function greatestCommonDivisor(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const rest = x % y;
    x = y;
    y = rest;
  }
  return x || 1;
}

/** Resolves the non-EXIF fields such as dimensions, MP, filename and format. */
export function resolveSystemFieldValue(key, meta) {
  if (!meta) return '';
  const width = Math.max(0, Math.round(Number(meta.width) || 0));
  const height = Math.max(0, Math.round(Number(meta.height) || 0));
  switch (key) {
    case 'dimensions':
      return width && height ? `${width} × ${height} px` : '';
    case 'megapixels':
      return formatMegapixels(width, height);
    case 'width':
      return width ? `${width} px` : '';
    case 'height':
      return height ? `${height} px` : '';
    case 'longEdge':
      return width && height ? `${Math.max(width, height)} px` : '';
    case 'shortEdge':
      return width && height ? `${Math.min(width, height)} px` : '';
    case 'aspectRatio': {
      if (!width || !height) return '';
      const divisor = greatestCommonDivisor(width, height);
      return `${Math.round(width / divisor)}:${Math.round(height / divisor)}`;
    }
    case 'fileName':
      return String(meta.fileName || '').trim();
    case 'fileSize':
      return String(meta.sizeText || '').trim();
    case 'format':
      return String(meta.mimeLabel || meta.mime || '').trim();
    default:
      return '';
  }
}

/**
 * Resolves the printable value for a saved extra field on a given photo.
 * Returns '' when this photo does not contain that field.
 */
export function resolveExtraFieldValue(field, meta) {
  if (!field) return '';
  if (field.source === 'system') return resolveSystemFieldValue(field.key, meta);
  if (!meta || !meta.extraGroups) return '';
  const source = field.source === 'makerNotes' ? 'makerNotes' : 'exif';
  const group = meta.extraGroups[source];
  if (!group) return '';
  return formatTag(getByPath(group, field.key));
}

/**
 * Builds the two sections of the "添加字段" picker:
 *  - presets:     curated common fields, always available
 *  - imageFields: every EXIF/MakerNote field actually read from this photo,
 *                 minus the presets and the five core watermark fields.
 * Image fields keep their native field name as their label so nothing is lost
 * behind a translation and advanced tags remain addable.
 */
export function listExtraFieldCandidates(meta) {
  const presetIds = new Set();
  const presets = [];
  for (const entry of COMMON_EXTRA_FIELDS) {
    const id = extraFieldId(entry.source, entry.key);
    if (presetIds.has(id)) continue;
    presetIds.add(id);
    const value = resolveExtraFieldValue(entry, meta);
    presets.push({
      id,
      source: entry.source,
      key: entry.key,
      label: entry.label,
      value,
      available: Boolean(value),
      group: 'preset',
    });
  }

  const imageFields = [];
  const seen = new Set();
  const groups = meta?.extraGroups || {};
  for (const source of ['exif', 'makerNotes']) {
    const group = groups[source];
    if (!group) continue;
    const leaves = [];
    flattenGroup(group, source, '', leaves);
    for (const leaf of leaves) {
      const id = extraFieldId(source, leaf.key);
      // Deduplicate against every preset above and against base/core fields
      // (already filtered while flattening the EXIF group).
      if (seen.has(id) || presetIds.has(id)) continue;
      seen.add(id);
      imageFields.push({
        id,
        source,
        key: leaf.key,
        label: leaf.key,
        value: leaf.value,
        available: true,
        group: 'image',
      });
    }
  }

  const system = SYSTEM_EXTRA_FIELDS.map((entry) => ({
    id: extraFieldId(entry.source, entry.key),
    source: entry.source,
    key: entry.key,
    label: entry.label,
    value: resolveSystemFieldValue(entry.key, meta),
    available: true,
    group: 'system',
  }));

  return { presets, system, imageFields };
}

export function groupLabelForExtraField(source) {
  return GROUP_LABELS[source] || 'EXIF';
}
