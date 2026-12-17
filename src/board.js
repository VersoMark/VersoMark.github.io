export const BOARD_PORTRAIT_RATIOS = ['4:5', '3:4', '2:3', '9:16'];
export const BOARD_LANDSCAPE_RATIOS = ['3:2', '16:9'];

export function boardEqualAllowed(ratio) {
  return ratio === 'original';
}

export function allowedBoardZones(ratio) {
  if (BOARD_PORTRAIT_RATIOS.includes(ratio)) return ['top', 'bottom'];
  if (BOARD_LANDSCAPE_RATIOS.includes(ratio)) return ['left', 'right'];
  // Original orientation and square boards can use any side.
  return ['top', 'right', 'bottom', 'left'];
}

export function normalizeBoardZone(zone, ratio) {
  const allowed = allowedBoardZones(ratio);
  if (allowed.includes(zone)) return zone;
  if (allowed.length === 2) {
    const [first, second] = allowed;
    // Rotate the invalid axis into the nearest allowed pair.
    if (zone === 'top') return first === 'left' ? second : first;
    if (zone === 'bottom') return first === 'left' ? first : second;
    if (zone === 'left') return first === 'top' ? first : second;
    if (zone === 'right') return first === 'top' ? second : first;
  }
  return allowed[0];
}
