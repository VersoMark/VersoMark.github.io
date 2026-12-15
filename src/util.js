const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape any dynamic text before it enters an HTML template. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

export function formatSettingValue(format, value) {
  const number = Number(value);
  switch (format) {
    case 'percent1':
      return `${number.toFixed(1)}%`;
    case 'scale':
      return `${Math.round(number * 100)}%`;
    case 'quality':
      return `${Math.round(number * 100)}`;
    case 'int':
      return `${Math.round(number)}`;
    default:
      return String(value);
  }
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(bytes > 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

export function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl).split(',');
  const header = parts[0] || '';
  const meta = header.match(/^data:([^;]+);base64$/i);
  if (!meta || parts.length < 2) throw new Error('Unsupported data URL');
  const binary = atob(parts.slice(1).join(','));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: meta[1] });
}
