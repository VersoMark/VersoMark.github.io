/**
 * One-shot aspect helpers for full-frame "信息侧加宽". The information side
 * determines the orientation: top/bottom is landscape, left/right is portrait.
 * Ratio numbers are therefore flipped for a portrait frame.
 */
export const FRAME_FULL_THIN_MIN = 4;
export const FRAME_FULL_THIN_MAX = 11.5;
export const FRAME_FULL_INFO_MIN = 8;
export const FRAME_FULL_INFO_MAX = FRAME_FULL_THIN_MAX * 2;

export const FRAME_FIT_RATIOS = [
  { id: '1:1', landscape: [1, 1], portrait: [1, 1] },
  { id: '4:3', landscape: [4, 3], portrait: [3, 4] },
  { id: '5:4', landscape: [5, 4], portrait: [4, 5] },
  { id: '3:2', landscape: [3, 2], portrait: [2, 3] },
  { id: '16:9', landscape: [16, 9], portrait: [9, 16] },
];

export function frameFitSpec(ratioId, zone) {
  const entry = FRAME_FIT_RATIOS.find((candidate) => candidate.id === ratioId);
  if (!entry) return null;
  const portrait = zone === 'left' || zone === 'right';
  const [width, height] = portrait ? entry.portrait : entry.landscape;
  return {
    id: entry.id,
    width,
    height,
    label: `${width}:${height}`,
    orientation: portrait ? 'portrait' : 'landscape',
  };
}

/**
 * Given the current equal width of the three non-information borders, returns
 * the information-band thickness that makes the overall canvas match the
 * selected ratio. Returns valid:false when the result would be narrower than
 * the information side can be (the information side must remain the wide side).
 */
export function solveFrameFitInfo({
  width,
  height,
  zone,
  ratioId,
  otherWidth,
  artworkInset = 0,
}) {
  const spec = frameFitSpec(ratioId, zone);
  if (!spec || !(width > 0) || !(height > 0) || !(otherWidth >= 0)) {
    return { valid: false, spec };
  }
  const S = Math.min(width, height);
  const target = spec.width / spec.height;
  const inset = Math.max(0, Number(artworkInset) || 0);
  let infoWidth;
  if (zone === 'top' || zone === 'bottom') {
    infoWidth =
      (width + otherWidth * 2 + inset * 2) / target -
      height -
      otherWidth -
      inset * 2;
  } else {
    infoWidth =
      target * (height + otherWidth * 2 + inset * 2) -
      width -
      otherWidth -
      inset * 2;
  }
  const infoMin = Math.max(S * 0.08, otherWidth + Math.max(12, S * 0.025));
  const infoPercent = (infoWidth / S) * 100;
  const valid =
    Number.isFinite(infoWidth) &&
    infoWidth >= infoMin &&
    infoPercent >= 8 &&
    infoPercent <= 400;
  return { valid, spec, infoWidth, infoMin, infoPercent };
}
