export function boardEqualAllowed(ratio) {
  return ratio === 'original';
}

export function allowedBoardZones() {
  // The board canvas always keeps the selected export ratio. The information
  // band can therefore sit on any edge, regardless of the image orientation.
  return ['top', 'right', 'bottom', 'left'];
}

export function normalizeBoardZone(zone, _ratio) {
  return ['top', 'right', 'bottom', 'left'].includes(zone) ? zone : 'bottom';
}
