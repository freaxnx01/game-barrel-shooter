// Pure layout module for the barrel wall (#170): 7 columns of 10 short steel drums standing side
// by side on the ground, every other level with a yellow-and-black hazard band. Base units, the
// ground at y = 0, every centre at z = zC; index.html scales by TSCALE 2 (a drum is then 0.9 m
// across and 0.55 m high, the oil drum's diameter at half its height).
// Body: an upright cylinder of the rim radius. Mesh: one lathe of drumProfile(); three.js maps the
// lathe's texture v by profile point (v = j / (n - 1)), so sideV() and hazardBandV() say which rows
// of the canvas texture land on the side wall and on the band.
// Spec: docs/superpowers/specs/2026-12-05-issue-170-barrel-wall-design.md

export const DRUM = {
  radius: 0.225,       // rim = body radius; 0.45 m in the world like BARREL_R
  wallRadius: 0.216,   // side wall between the rims
  height: 0.275,       // 0.55 m in the world
  rim: 0.012,          // rolled rim (chime) at top and bottom
  lidInset: 0.01,      // the lid meets the rim this far inside it
  sideSteps: 8,        // side wall in 8 equal rings, so the texture band is not squeezed
  mass: 4,
};
export const WALL = { columns: 7, levels: 10, gap: 0.004, zC: -6, looks: ['hazard', 'plain'] };
// band = share of the side wall height; stripes = black/yellow pairs around the drum
export const HAZARD = { band: [0.3, 0.7], stripes: 8, texWidth: 512 };
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function drumPitch() { return 2 * DRUM.radius + WALL.gap; }
export function drumLook(level) { return WALL.looks[level % WALL.looks.length]; }

export function barrelWallLayout() {
  const { columns, levels, zC } = WALL, pitch = drumPitch(), out = [];
  for (let column = 0; column < columns; column++) {
    for (let level = 0; level < levels; level++) {
      const index = out.length;
      out.push({ index, column, level, x: (column - (columns - 1) / 2) * pitch, y: DRUM.height / 2 + level * DRUM.height, z: zC, yaw: index * GOLDEN_ANGLE, look: drumLook(level) });
    }
  }
  return out;
}

export function wallSize() {
  return { width: (WALL.columns - 1) * drumPitch() + 2 * DRUM.radius, height: WALL.levels * DRUM.height, depth: 2 * DRUM.radius };
}

// [radius, y] around the drum centre: bottom lid, bottom rim, side wall, top rim, top lid
const SIDE_FIRST = 4;   // index of the first side wall point
export function drumProfile() {
  const { radius: R, wallRadius: W, height: H, rim, lidInset, sideSteps } = DRUM, h = H / 2;
  const lo = -h + 2 * rim, hi = h - 2 * rim;
  const side = Array.from({ length: sideSteps + 1 }, (_, i) => [W, lo + (i * (hi - lo)) / sideSteps]);
  return [[0, -h], [R - lidInset, -h], [R, -h + rim / 2], [R, -h + rim], ...side, [R, h - rim], [R, h - rim / 2], [R - lidInset, h], [0, h]];
}
export function sideV() {
  const n = 9 + DRUM.sideSteps - 1;
  return [SIDE_FIRST / n, (SIDE_FIRST + DRUM.sideSteps) / n];
}
export function hazardBandV() {
  const [v0, v1] = sideV();
  return HAZARD.band.map(f => v0 + f * (v1 - v0));
}
