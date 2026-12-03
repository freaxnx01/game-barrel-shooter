// Pure layout module for the vases target (#127): a 4-3-2-1 pyramid of large porcelain vases
// with a wooden board between the rows (round shoulders cannot carry a vase, a board can).
// Base units, the ground at y = 0, every centre at z = zC; index.html scales by TSCALE 2.
// A vase body is the convex hull of 12-segment rings at every profile station, its origin the
// vase centre (the lathe in index.html is translated by -height/2 to match).
// Spec: docs/superpowers/specs/2026-12-03-issue-127-vases-design.md

export const VASE = {
  height: 0.5,                      // 1.0 m in the world
  // [radius, height above the foot]: foot, foot flare, belly, shoulder, neck, lip
  profile: [[0.08, 0], [0.11, 0.04], [0.15, 0.20], [0.13, 0.34], [0.065, 0.42], [0.08, 0.50]],
  segments: 12,                     // hull ring resolution; the lathe uses 24
  wall: 0.015,                      // shell thickness (shards, Part 2)
  mass: 2.0,
  pitch: 0.36,                      // vase centre to centre in a row (belly 0.30 + gap 0.06)
  rows: [4, 3, 2, 1],               // bottom up
  zC: -6,
  looks: ['ming', 'turquoise', 'terracotta'],
};
export const BOARD = { thickness: 0.03, depth: 0.4, margin: 0.08, mass: 1.5 };

export function lipRadius() { return VASE.profile[VASE.profile.length - 1][0]; }
export function maxRadius() { return Math.max(...VASE.profile.map(([r]) => r)); }
// bottom of row r: every row below it plus its board
export function rowBottom(r) { return r * (VASE.height + BOARD.thickness); }

export function vaseLayout() {
  const out = [];
  VASE.rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      out.push({ index: out.length, row, x: (i - (n - 1) / 2) * VASE.pitch, y: rowBottom(row) + VASE.height / 2, z: VASE.zC, look: VASE.looks[out.length % VASE.looks.length] });
    }
  });
  return out;
}

// board r (1..3) lies under row r on the lips of row r-1; long enough for every lip below and
// every foot above, plus a margin each side
export function boardLayout() {
  return VASE.rows.slice(1).map((n, i) => {
    const nBelow = VASE.rows[i];
    const length = (nBelow - 1) * VASE.pitch + 2 * lipRadius() + 2 * BOARD.margin;
    return { index: i, x: 0, y: rowBottom(i + 1) - BOARD.thickness / 2, z: VASE.zC, hx: length / 2, hy: BOARD.thickness / 2, hz: BOARD.depth / 2, ry: 0 };
  });
}

export function vaseHullPoints() {
  const out = [];
  for (const [r, y] of VASE.profile) {
    for (let j = 0; j < VASE.segments; j++) {
      const a = (2 * Math.PI * j) / VASE.segments;
      out.push(r * Math.cos(a), y - VASE.height / 2, r * Math.sin(a));
    }
  }
  return out;
}

export function vaseHalfExtents() { return [maxRadius(), VASE.height / 2, maxRadius()]; }

// ---- breaking (#127, part 2) ----
// A vase breaks when a contact is hard enough (speed = the contact's relative normal speed that
// the impact sounds use) or at once when the tool is one of these (Laser, Lightning and Disruptor
// push without a contact, the Spyglass tracer tags its body with userData.tool).
export const BREAK = { speed: 4.0, tools: ['sniper', 'laser', 'lightning', 'disruptor'] };
export function shouldShatter(speed, tool) {
  return BREAK.tools.includes(tool) || Math.abs(speed) >= BREAK.speed;
}

export const SHARD = {
  bands: [[0, 1, 2], [2, 3, 4, 5]],   // profile stations of the lower and the upper band
  sectors: 4, arcSamples: 5,          // 90° pieces, 5 samples across each
  perVase: 8, maxAlive: 30,
  life: 4, fade: 1,                   // seconds; fade over the last second
  burst: 2.5, lift: 1.0, spin: 6,     // m/s, m/s, rad/s
};
export function shardOpacity(age) { return Math.max(0, Math.min(1, (SHARD.life - age) / SHARD.fade)); }
export function shardsToRetire(alive, incoming, max = SHARD.maxAlive) { return Math.max(0, alive + incoming - max); }

function rng(seed) {   // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const station = (j, a, inset = 0) => { const [r, y] = VASE.profile[j]; return [(r - inset) * Math.cos(a), y - VASE.height / 2, (r - inset) * Math.sin(a)]; };

// 8 curved shell pieces: 2 bands × 4 sectors, the cuts turned by a seeded angle. points = convex
// hull samples of the outer and inner surface around the piece's centroid (the body), faces = the
// outer surface as triangles with lathe UVs (the mesh), both vase-local.
export function vaseShards(seed) {
  const offset = rng(seed)() * 2 * Math.PI, sweep = 2 * Math.PI / SHARD.sectors, nv = VASE.profile.length - 1;
  const out = [];
  SHARD.bands.forEach((stations, band) => {
    for (let sector = 0; sector < SHARD.sectors; sector++) {
      const angles = Array.from({ length: SHARD.arcSamples }, (_, k) => offset + sector * sweep + (k * sweep) / (SHARD.arcSamples - 1));
      const outer = stations.map(j => angles.map(a => station(j, a)));
      const flat = outer.flat();
      const center = { x: 0, y: 0, z: 0 };
      for (const p of flat) { center.x += p[0] / flat.length; center.y += p[1] / flat.length; center.z += p[2] / flat.length; }
      const rel = (p) => [p[0] - center.x, p[1] - center.y, p[2] - center.z];
      const points = [...flat, ...stations.flatMap(j => angles.map(a => station(j, a, VASE.wall)))].flatMap(rel);
      const positions = [], normals = [], uvs = [];
      const uv = (j, k) => [angles[k] / (2 * Math.PI), j / nv];   // u may pass 1: the map repeats, so no seam tears a shard
      for (let s = 0; s + 1 < stations.length; s++) {
        for (let k = 0; k + 1 < angles.length; k++) {
          const tri = (pa, pb, pc) => {
            const [a, b, c] = [pa, pb, pc].map(([p]) => rel(p));
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n) || 1;
            positions.push(...a, ...b, ...c);
            for (let i = 0; i < 3; i++) normals.push(n[0] / len, n[1] / len, n[2] / len);
            for (const [, j, kk] of [pa, pb, pc]) uvs.push(...uv(stations[j], kk));
          };
          const P = (j, k) => [outer[j][k], j, k];
          tri(P(s, k), P(s + 1, k), P(s + 1, k + 1));
          tri(P(s, k), P(s + 1, k + 1), P(s, k + 1));
        }
      }
      out.push({ band, sector, center, points, faces: { positions, normals, uvs }, mass: VASE.mass / SHARD.perVase });
    }
  });
  return out;
}
