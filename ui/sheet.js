// Which sheet is open: null, 'ammo', 'target', 'settings', 'privacy' or 'help' (#61, #114, #123, #129).
export function sheetAfter(open, event) {
  switch (event) {
    case 'open-ammo': return 'ammo';
    case 'open-target': return 'target';
    case 'open-settings': return 'settings';
    case 'open-privacy': return 'privacy';
    case 'open-help': return 'help';
    case 'toggle-help': return open === 'help' ? null : 'help';
    case 'close':
    case 'backdrop':
    case 'pick':
    case 'escape':
    case 'layout-change': return null;
    case 'pick-keep-open': return open;   // paintball: the swatches stay in view (#81)
    default: return open;
  }
}
