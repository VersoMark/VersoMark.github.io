export const VIDEO_RESOLUTION_OPTIONS = [
  { id: 'original', label: '原始尺寸' },
  { id: '4k', label: '4K', shortEdge: 2160 },
  { id: '2k', label: '2K', shortEdge: 1440 },
  { id: '1080p', label: '1080p', shortEdge: 1080 },
  { id: '720p', label: '720p', shortEdge: 720 },
  { id: 'custom', label: '自定义' },
];

export const VIDEO_BITRATE_MIN = 0.5;
export const VIDEO_BITRATE_MAX = 100;

export function normalizeVideoResolution(value) {
  return VIDEO_RESOLUTION_OPTIONS.some((option) => option.id === value)
    ? value
    : 'original';
}

export function videoResolutionLabel(value) {
  return (
    VIDEO_RESOLUTION_OPTIONS.find(
      (option) => option.id === normalizeVideoResolution(value),
    )?.label || '原始尺寸'
  );
}

function evenDimension(value) {
  const number = Math.max(2, Math.round(Number(value) || 0));
  return number + (number % 2);
}

/**
 * Resolve the requested output size from the composed frame dimensions.
 * Presets use the short edge (1080p keeps the short side at 1080); custom
 * uses the long edge. Both keep the source aspect instead of stretching.
 */
export function resolveVideoOutputResolution(width, height, output = {}) {
  const baseWidth = Math.max(1, Number(width) || 1);
  const baseHeight = Math.max(1, Number(height) || 1);
  const mode = normalizeVideoResolution(output.videoResolution);
  if (mode === 'original') {
    return {
      width: evenDimension(baseWidth),
      height: evenDimension(baseHeight),
    };
  }
  const option = VIDEO_RESOLUTION_OPTIONS.find((entry) => entry.id === mode);
  const custom = Number(output.videoLongEdge);
  if (mode === 'custom') {
    const longEdge = Math.max(
      240,
      Math.min(7680, Math.round(Number.isFinite(custom) && custom > 0 ? custom : 1920)),
    );
    if (baseWidth >= baseHeight) {
      return {
        width: evenDimension(longEdge),
        height: evenDimension((longEdge * baseHeight) / baseWidth),
      };
    }
    return {
      width: evenDimension((longEdge * baseWidth) / baseHeight),
      height: evenDimension(longEdge),
    };
  }
  const shortEdge = option?.shortEdge || 1080;
  if (baseWidth >= baseHeight) {
    return {
      width: evenDimension((shortEdge * baseWidth) / baseHeight),
      height: evenDimension(shortEdge),
    };
  }
  return {
    width: evenDimension(shortEdge),
    height: evenDimension((shortEdge * baseHeight) / baseWidth),
  };
}
