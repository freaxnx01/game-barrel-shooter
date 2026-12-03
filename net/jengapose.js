// Online Jenga (#141): host block poses on netlink's `pose` channel, played back 100 ms late. Ours, pure.
// Spec: docs/superpowers/specs/2026-12-03-issue-141-online-jenga-design.md ("Pose stream")
export const JPOSE = Object.freeze({ magic0: 0x4a, magic1: 0x47, version: 1, maxBlocks: 64, header: 16, stride: 28,
  intervalMs: 50, delayMs: 100, keep: 4, maxCoord: 500 });
const KEYS = ['x', 'y', 'z', 'qx', 'qy', 'qz', 'qw'];

export function encodeJengaPose({ seq, ms, held, blocks }) {
  const buf = new ArrayBuffer(JPOSE.header + blocks.length * JPOSE.stride);
  const v = new DataView(buf);
  v.setUint8(0, JPOSE.magic0); v.setUint8(1, JPOSE.magic1); v.setUint8(2, JPOSE.version); v.setUint8(3, blocks.length);
  v.setUint32(4, seq >>> 0, true); v.setUint32(8, Math.floor(ms) >>> 0, true); v.setInt16(12, held, true);
  blocks.forEach((b, i) => KEYS.forEach((k, j) => v.setFloat32(JPOSE.header + i * JPOSE.stride + 4 * j, b[k], true)));
  return buf;
}

// a fresh snapshot, or null; never throws
export function parseJengaPose(buf, count) {
  if (!(buf instanceof ArrayBuffer) || !Number.isInteger(count) || count < 1 || count > JPOSE.maxBlocks) return null;
  if (buf.byteLength !== JPOSE.header + count * JPOSE.stride) return null;
  const v = new DataView(buf);
  if (v.getUint8(0) !== JPOSE.magic0 || v.getUint8(1) !== JPOSE.magic1 || v.getUint8(2) !== JPOSE.version || v.getUint8(3) !== count) return null;
  const held = v.getInt16(12, true);
  if (held < -1 || held >= count) return null;
  const blocks = [];
  for (let i = 0; i < count; i++) {
    const f = KEYS.map((_, j) => v.getFloat32(JPOSE.header + i * JPOSE.stride + 4 * j, true));
    if (!f.every(Number.isFinite) || f.slice(0, 3).some((c) => Math.abs(c) > JPOSE.maxCoord)) return null;
    const len = Math.hypot(f[3], f[4], f[5], f[6]);
    if (len < 0.5 || len > 1.5) return null;
    blocks.push({ x: f[0], y: f[1], z: f[2], qx: f[3] / len, qy: f[4] / len, qz: f[5] / len, qw: f[6] / len });
  }
  return { seq: v.getUint32(4, true), ms: v.getUint32(8, true), held, blocks };
}

// local time - host time, from the fastest packet seen (the smallest offset)
export function clockOffset(prev, arrival, ms) {
  const o = arrival - ms;
  return prev === null || o < prev ? o : prev;
}

// newest `keep` snapshots in seq order; late (seq ≤ the newest) and duplicate packets are dropped
export function pushSnap(snaps, snap, keep = JPOSE.keep) {
  if (snaps.length && snap.seq <= snaps[snaps.length - 1].seq) return snaps;
  return [...snaps, snap].slice(-keep);
}

function lerpBlock(a, b, u) {
  const dot = a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw, s = dot < 0 ? -1 : 1;
  const q = ['qx', 'qy', 'qz', 'qw'].map((k) => a[k] + (s * b[k] - a[k]) * u);
  const len = Math.hypot(...q) || 1;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u,
    qx: q[0] / len, qy: q[1] / len, qz: q[2] / len, qw: q[3] / len };
}

// the blocks at host time t: interpolated between the two snapshots around t, the nearest one outside
export function poseAt(snaps, t) {
  if (!snaps.length) return null;
  if (t <= snaps[0].ms) return snaps[0].blocks;
  for (let i = 1; i < snaps.length; i++) {
    const a = snaps[i - 1], b = snaps[i];
    if (t <= b.ms) { const u = (t - a.ms) / (b.ms - a.ms || 1); return a.blocks.map((p, j) => lerpBlock(p, b.blocks[j], u)); }
  }
  return snaps[snaps.length - 1].blocks;
}
