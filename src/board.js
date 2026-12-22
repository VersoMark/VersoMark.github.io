export const BOARD_RATIO_OPTIONS = [
  ['original', '原始比例（默认）'],
  ['1:1', '1:1 方形'],
  ['4:5', '4:5 竖版'],
  ['3:4', '3:4 竖版'],
  ['2:3', '2:3 竖版'],
  ['3:2', '3:2 横版'],
  ['16:9', '16:9 宽幅'],
  ['9:16', '9:16 竖屏'],
];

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
