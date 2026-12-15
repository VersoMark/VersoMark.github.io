import piexif from 'piexifjs';

const POINTER_TAGS = [34665, 34853, 40965];
const Z = piexif.ImageIFD;
const E = piexif.ExifIFD;

function bytesToBinaryString(bytes) {
  let result = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    result += String.fromCharCode.apply(null, bytes.subarray(offset, offset + chunkSize));
  }
  return result;
}

async function blobToBinaryString(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return bytesToBinaryString(bytes);
}

function binaryStringToBlob(binary) {
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index) & 0xff;
  }
  return new Blob([bytes], { type: 'image/jpeg' });
}

function readUInt32BE(bytes, offset) {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function readUInt32LE(bytes, offset) {
  return (
    bytes[offset] +
    (bytes[offset + 1] << 8) +
    (bytes[offset + 2] << 16) +
    ((bytes[offset + 3] << 24) >>> 0)
  );
}

function asciiAt(bytes, offset, length) {
  let text = '';
  for (let index = 0; index < length; index += 1) {
    text += String.fromCharCode(bytes[offset + index] || 0);
  }
  return text;
}

function findPngExif(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 12 || signature.some((byte, index) => bytes[index] !== byte)) {
    return null;
  }
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = readUInt32BE(bytes, offset);
    const type = asciiAt(bytes, offset + 4, 4);
    const dataStart = offset + 8;
    if (dataStart + length > bytes.length) break;
    if (type === 'eXIf') return bytes.subarray(dataStart, dataStart + length);
    if (type === 'IEND') break;
    offset = dataStart + length + 4;
  }
  return null;
}

function findWebpExif(bytes) {
  if (
    bytes.length < 16 ||
    asciiAt(bytes, 0, 4) !== 'RIFF' ||
    asciiAt(bytes, 8, 4) !== 'WEBP'
  ) {
    return null;
  }
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const fourcc = asciiAt(bytes, offset, 4);
    const size = readUInt32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    if (dataStart + size > bytes.length) break;
    if (fourcc === 'EXIF') return bytes.subarray(dataStart, dataStart + size);
    offset = dataStart + size + (size % 2);
  }
  return null;
}

/** Loads raw TIFF/EXIF bytes (from a PNG eXIf or WebP EXIF chunk) via piexif. */
function loadTiffExif(tiffBytes) {
  const binary = bytesToBinaryString(tiffBytes);
  if (binary.startsWith('Exif\0\0')) return piexif.load(binary);
  return piexif.load(`Exif\0\0${binary}`);
}

/**
 * Reads the EXIF block from JPEG / PNG / WebP sources. Other container formats
 * (HEIC, AVIF) are not currently parsed for metadata write-back.
 */
async function readSourceExif(sourceFile) {
  const bytes = new Uint8Array(await sourceFile.arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return piexif.load(bytesToBinaryString(bytes));
  }
  const pngExif = findPngExif(bytes);
  if (pngExif) return loadTiffExif(pngExif);
  const webpExif = findWebpExif(bytes);
  if (webpExif) return loadTiffExif(webpExif);
  throw new Error('No readable EXIF block');
}

function stripPointers(zeroth) {
  for (const pointer of POINTER_TAGS) delete zeroth[pointer];
  return zeroth;
}


function binaryStringToBytes(binary) {
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index) & 0xff;
  }
  return bytes;
}

function concatBytes(...parts) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function writeUInt32BE(bytes, offset, value) {
  bytes[offset] = (value >>> 24) & 0xff;
  bytes[offset + 1] = (value >>> 16) & 0xff;
  bytes[offset + 2] = (value >>> 8) & 0xff;
  bytes[offset + 3] = value & 0xff;
}

function writeUInt32LE(bytes, offset, value) {
  bytes[offset] = value & 0xff;
  bytes[offset + 1] = (value >>> 8) & 0xff;
  bytes[offset + 2] = (value >>> 16) & 0xff;
  bytes[offset + 3] = (value >>> 24) & 0xff;
}

async function buildExifPayload(
  sourceFile,
  { keepExif = false, keepGps = false, width = 0, height = 0 } = {},
) {
  if ((!keepExif && !keepGps) || !sourceFile) return null;

  let sourceExif;
  try {
    sourceExif = await readSourceExif(sourceFile);
  } catch {
    return null;
  }

  const coreSource = {
    '0th': sourceExif['0th'] && typeof sourceExif['0th'] === 'object' ? sourceExif['0th'] : {},
    Exif: sourceExif.Exif && typeof sourceExif.Exif === 'object' ? sourceExif.Exif : {},
    Interop: sourceExif.Interop && typeof sourceExif.Interop === 'object' ? sourceExif.Interop : {},
  };
  const hasCore = Boolean(
    Object.keys(coreSource['0th']).length ||
      Object.keys(coreSource.Exif).length ||
      Object.keys(coreSource.Interop).length,
  );
  const gpsSource =
    sourceExif.GPS && typeof sourceExif.GPS === 'object' ? sourceExif.GPS : {};
  const hasGps = Object.keys(gpsSource).length > 0;
  const keepCore = Boolean(keepExif && hasCore);
  const keepGpsData = Boolean(keepGps && hasGps);
  if (!keepCore && !keepGpsData) return null;

  const zeroth = keepCore ? { ...coreSource['0th'] } : {};
  const exif = keepCore ? { ...coreSource.Exif } : {};
  if (keepCore) {
    stripPointers(zeroth);
    // The canvas image is already physically oriented; keeping the original
    // Orientation tag would make viewers rotate it a second time.
    if (zeroth[Z.Orientation] !== undefined) zeroth[Z.Orientation] = 1;
    if (zeroth[Z.ImageWidth] !== undefined && width > 0) zeroth[Z.ImageWidth] = width;
    if (zeroth[Z.ImageLength] !== undefined && height > 0) zeroth[Z.ImageLength] = height;
    // Pixel dimensions may change when a border is added, so keep them in
    // sync with the actual exported canvas.
    if (width > 0) exif[E.PixelXDimension] = width;
    if (height > 0) exif[E.PixelYDimension] = height;
  }

  try {
    const exifBytes = piexif.dump({
      '0th': zeroth,
      Exif: exif,
      GPS: keepGpsData ? { ...gpsSource } : {},
      Interop: keepCore ? { ...coreSource.Interop } : {},
      '1st': {},
    });
    return { exifBytes, keptExif: keepCore, keptGps: keepGpsData };
  } catch (error) {
    console.warn('无法读取或构造原始元数据', error);
    return null;
  }
}

/** EXIF payload without the JPEG "Exif\0\0" marker, for PNG/WebP chunks. */
function tiffBytesFromExifPayload(exifBytes) {
  const bytes = binaryStringToBytes(exifBytes);
  const hasPrefix =
    bytes.length >= 6 &&
    bytes[0] === 0x45 &&
    bytes[1] === 0x78 &&
    bytes[2] === 0x69 &&
    bytes[3] === 0x66 &&
    bytes[4] === 0 &&
    bytes[5] === 0;
  return hasPrefix ? bytes.subarray(6) : bytes;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function asciiBytes(text) {
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  writeUInt32BE(out, 0, data.length);
  out.set(asciiBytes(type), 4);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  writeUInt32BE(out, 8 + data.length, crc);
  return out;
}

function insertPngExif(pngBytes, tiffBytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (pngBytes.length < 20 || signature.some((byte, index) => pngBytes[index] !== byte)) {
    return null;
  }
  const chunks = [];
  let offset = 8;
  let sawIhdr = false;
  let inserted = false;
  while (offset + 12 <= pngBytes.length) {
    const length = readUInt32BE(pngBytes, offset);
    const type = asciiAt(pngBytes, offset + 4, 4);
    const end = offset + 12 + length;
    if (end > pngBytes.length) return null;
    if (type !== 'eXIf') {
      if (type === 'IHDR') sawIhdr = true;
      chunks.push(pngBytes.subarray(offset, end));
      if (type === 'IHDR' && !inserted) {
        chunks.push(pngChunk('eXIf', tiffBytes));
        inserted = true;
      }
    }
    offset = end;
  }
  if (!sawIhdr || !inserted) return null;
  return concatBytes(pngBytes.subarray(0, 8), ...chunks);
}

function webpChunk(fourcc, data) {
  const padding = data.length % 2;
  const out = new Uint8Array(8 + data.length + padding);
  out.set(asciiBytes(fourcc), 0);
  writeUInt32LE(out, 4, data.length);
  out.set(data, 8);
  return out;
}

function readWebpChunks(bytes) {
  if (
    bytes.length < 16 ||
    asciiAt(bytes, 0, 4) !== 'RIFF' ||
    asciiAt(bytes, 8, 4) !== 'WEBP'
  ) {
    return null;
  }
  const chunks = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const fourcc = asciiAt(bytes, offset, 4);
    const size = readUInt32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const end = dataStart + size;
    if (end > bytes.length) return null;
    chunks.push({ fourcc, data: bytes.subarray(dataStart, end) });
    offset = end + (size % 2);
  }
  if (!chunks.length) return null;
  return chunks;
}

function vp8xData(flags, width, height) {
  const data = new Uint8Array(10);
  data[0] = flags;
  const safeWidth = Math.max(1, Math.min(0xffffff + 1, Math.round(width)));
  const safeHeight = Math.max(1, Math.min(0xffffff + 1, Math.round(height)));
  data[4] = (safeWidth - 1) & 0xff;
  data[5] = ((safeWidth - 1) >>> 8) & 0xff;
  data[6] = ((safeWidth - 1) >>> 16) & 0xff;
  data[7] = (safeHeight - 1) & 0xff;
  data[8] = ((safeHeight - 1) >>> 8) & 0xff;
  data[9] = ((safeHeight - 1) >>> 16) & 0xff;
  return data;
}

function insertWebpExif(webpBytes, tiffBytes, width, height) {
  const chunks = readWebpChunks(webpBytes);
  if (!chunks) return null;
  const vp8x = chunks.find((chunk) => chunk.fourcc === 'VP8X');
  let flags = vp8x?.data?.[0] || 0;
  for (const chunk of chunks) {
    if (chunk.fourcc === 'ICCP') flags |= 0x20;
    else if (chunk.fourcc === 'ALPH') flags |= 0x10;
    else if (chunk.fourcc === 'EXIF') flags |= 0x08;
    else if (chunk.fourcc === 'XMP ') flags |= 0x04;
    else if (chunk.fourcc === 'ANIM') flags |= 0x02;
  }
  flags |= 0x08;

  const filtered = chunks.filter((chunk) => chunk.fourcc !== 'EXIF');
  if (vp8x) {
    const own = filtered.find((chunk) => chunk.fourcc === 'VP8X');
    const existing = own.data;
    const next = new Uint8Array(10);
    next[0] = flags;
    if (existing.length >= 10) next.set(existing.subarray(1, 10), 1);
    else {
      const dimensions = vp8xData(flags, width, height);
      next.set(dimensions.subarray(1), 1);
    }
    own.data = next;
  } else {
    const vp8xChunk = webpChunk('VP8X', vp8xData(flags, width, height));
    filtered.unshift({ fourcc: 'VP8X', data: vp8xChunk.subarray(8) });
  }
  filtered.push({ fourcc: 'EXIF', data: tiffBytes });

  const pieces = [];
  for (const chunk of filtered) pieces.push(webpChunk(chunk.fourcc, chunk.data));
  const body = concatBytes(...pieces);
  const header = new Uint8Array(12);
  header.set(asciiBytes('RIFF'), 0);
  writeUInt32LE(header, 4, 4 + body.length);
  header.set(asciiBytes('WEBP'), 8);
  return concatBytes(header, body);
}

/**
 * Copies EXIF / GPS from the original into a same-format export.
 * JPEG uses piexif's APP1 insertion; PNG and WebP get an EXIF chunk written
 * with their native container structures. Other container conversions are
 * intentionally not supported.
 */
export async function addJpegMetadata(
  renderedBlob,
  sourceFile,
  { keepExif = false, keepGps = false, width = 0, height = 0 } = {},
) {
  const prepared = await buildExifPayload(sourceFile, { keepExif, keepGps, width, height });
  if (!prepared) return { blob: renderedBlob, applied: false };
  try {
    const renderedBinary = await blobToBinaryString(renderedBlob);
    const withMetadata = piexif.insert(prepared.exifBytes, renderedBinary);
    return {
      blob: binaryStringToBlob(withMetadata),
      applied: true,
      keptExif: prepared.keptExif,
      keptGps: prepared.keptGps,
    };
  } catch (error) {
    console.warn('无法写入 JPEG 元数据，将按无元数据导出', error);
    return { blob: renderedBlob, applied: false };
  }
}

export async function addPngMetadata(
  renderedBlob,
  sourceFile,
  { keepExif = false, keepGps = false, width = 0, height = 0 } = {},
) {
  const prepared = await buildExifPayload(sourceFile, { keepExif, keepGps, width, height });
  if (!prepared) return { blob: renderedBlob, applied: false };
  try {
    const renderedBytes = new Uint8Array(await renderedBlob.arrayBuffer());
    const withMetadata = insertPngExif(
      renderedBytes,
      tiffBytesFromExifPayload(prepared.exifBytes),
    );
    if (!withMetadata) return { blob: renderedBlob, applied: false };
    return {
      blob: new Blob([withMetadata], { type: 'image/png' }),
      applied: true,
      keptExif: prepared.keptExif,
      keptGps: prepared.keptGps,
    };
  } catch (error) {
    console.warn('无法写入 PNG 元数据，将按无元数据导出', error);
    return { blob: renderedBlob, applied: false };
  }
}

export async function addWebpMetadata(
  renderedBlob,
  sourceFile,
  { keepExif = false, keepGps = false, width = 0, height = 0 } = {},
) {
  const prepared = await buildExifPayload(sourceFile, { keepExif, keepGps, width, height });
  if (!prepared) return { blob: renderedBlob, applied: false };
  try {
    const renderedBytes = new Uint8Array(await renderedBlob.arrayBuffer());
    const withMetadata = insertWebpExif(
      renderedBytes,
      tiffBytesFromExifPayload(prepared.exifBytes),
      width,
      height,
    );
    if (!withMetadata) return { blob: renderedBlob, applied: false };
    return {
      blob: new Blob([withMetadata], { type: 'image/webp' }),
      applied: true,
      keptExif: prepared.keptExif,
      keptGps: prepared.keptGps,
    };
  } catch (error) {
    console.warn('无法写入 WebP 元数据，将按无元数据导出', error);
    return { blob: renderedBlob, applied: false };
  }
}
