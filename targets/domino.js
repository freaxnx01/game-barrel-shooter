// Pure layout module for the domino target (#111): a rainbow chain of giant dominoes laid out
// as a snake. A straight lead runs away from the camera, turns 90° left, then three rows run
// across the scene joined by a right and a left U-turn. One hit on the first tile (nearest the
// camera) topples the whole chain. No THREE, no DOM.
// Tiles: { index, x, y, z, ry, hx, hy, hz, color } in base units, the ground at y = 0, ry = yaw
// (three.js Y rotation: local +z, the tile's thin axis, points along the path).
// index.html scales by TSCALE 2. Spec: docs/superpowers/specs/2026-12-01-issue-111-domino-design.md

export const DOMINO = {
  height: 0.5,        // TSCALE 2 makes a tile 1.0 × 0.5 × 0.16 m
  width: 0.25,
  depth: 0.08,
  pitch: 0.3,         // along the path, tile centre to tile centre
  turnRadius: 0.9,    // the 90° turn and both U-turns
  lead: 1.2,          // straight start away from the camera
  row: 3.0,           // each of the three rows across
  zFront: -3,         // first tile
  mass: 1.0,
  hueEnd: 300,        // red (0°) at the first tile to violet (300°) at the last
};

// path segments from the first tile; turn > 0 turns left, < 0 right (radians)
export function dominoPathSegments() {
  const { lead, row, turnRadius: r } = DOMINO;
  return [
    { kind: 'line', length: lead },
    { kind: 'arc', radius: r, turn: Math.PI / 2 },
    { kind: 'line', length: row },
    { kind: 'arc', radius: r, turn: -Math.PI },
    { kind: 'line', length: row },
    { kind: 'arc', radius: r, turn: Math.PI },
    { kind: 'line', length: row },
  ];
}

export function segmentLength(seg) {
  return seg.kind === 'line' ? seg.length : seg.radius * Math.abs(seg.turn);
}

export function pathLength(segments = dominoPathSegments()) {
  return segments.reduce((sum, seg) => sum + segmentLength(seg), 0);
}

// rotate an xz direction by angle a; a > 0 turns left as seen from above
// (heading -z, away from the camera, turns toward -x)
function rotate(d, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: d.x * c + d.z * s, z: -d.x * s + d.z * c };
}

// point and unit tangent at arc length s, starting at the origin heading -z
export function pathPoint(s, segments = dominoPathSegments()) {
  let p = { x: 0, z: 0 }, d = { x: 0, z: -1 };
  for (const seg of segments) {
    const len = segmentLength(seg), t = Math.min(s, len);
    let q, dd = d;
    if (seg.kind === 'line') {
      q = { x: p.x + d.x * t, z: p.z + d.z * t };
    } else {
      const sg = Math.sign(seg.turn), n = rotate(d, Math.PI / 2);   // left normal
      const c = { x: p.x + sg * seg.radius * n.x, z: p.z + sg * seg.radius * n.z };
      dd = rotate(d, sg * t / seg.radius);
      const nn = rotate(dd, Math.PI / 2);
      q = { x: c.x - sg * seg.radius * nn.x, z: c.z - sg * seg.radius * nn.z };
    }
    if (s <= len + 1e-9) return { x: q.x, z: q.z, dx: dd.x, dz: dd.z };
    p = q; d = dd; s -= len;
  }
  throw new Error('domino path: s beyond the end');
}

export function dominoHue(i, n) {
  return n > 1 ? (DOMINO.hueEnd * i) / (n - 1) : 0;
}

// rainbow colour of tile i of n as '#rrggbb' (HSL with saturation 0.85, lightness 0.55)
export function dominoColor(i, n) {
  const h = dominoHue(i, n) / 30, s = 0.85, l = 0.55, a = s * Math.min(l, 1 - l);
  const f = (m) => { const k = (m + h) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  const hex = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
  return '#' + hex(f(0)) + hex(f(8)) + hex(f(4));
}

export function dominoLayout() {
  const { pitch, width, height, depth, zFront } = DOMINO;
  const n = Math.floor(pathLength() / pitch + 1e-9) + 1;
  const pts = [];
  for (let k = 0; k < n; k++) pts.push(pathPoint(k * pitch));
  const xs = pts.map(p => p.x), xShift = -(Math.min(...xs) + Math.max(...xs)) / 2;
  return pts.map((p, index) => ({
    index,
    x: p.x + xShift, y: height / 2, z: p.z + zFront,
    ry: Math.atan2(p.dx, p.dz),
    hx: width / 2, hy: height / 2, hz: depth / 2,
    color: dominoColor(index, n),
  }));
}
