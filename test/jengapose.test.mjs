// #141: online Jenga pose packets, clock offset and interpolation (net/jengapose.js). Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JPOSE, encodeJengaPose, parseJengaPose, clockOffset, pushSnap, poseAt } from '../net/jengapose.js';

const block = (x = 1, y = 2, z = 3) => ({ x, y, z, qx: 0, qy: 0, qz: 0, qw: 1 });
const snap = (seq, ms, blocks = [block()]) => ({ seq, ms, held: -1, blocks });
const close = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('encode_Parse_RoundTrip54', () => {
  const blocks = Array.from({ length: 54 }, (_, i) => ({ x: i, y: i / 2, z: -6, qx: 0, qy: Math.SQRT1_2, qz: 0, qw: Math.SQRT1_2 }));
  const buf = encodeJengaPose({ seq: 7, ms: 123456, held: 12, blocks });
  assert.equal(buf.byteLength, JPOSE.header + 54 * JPOSE.stride);
  assert.equal(buf.byteLength, 1528);
  const p = parseJengaPose(buf, 54);
  assert.equal(p.seq, 7); assert.equal(p.ms, 123456); assert.equal(p.held, 12);
  close(p.blocks[53].x, 53); close(p.blocks[10].qy, Math.SQRT1_2);
});
test('parse_Rejects', () => {
  const ok = encodeJengaPose({ seq: 1, ms: 1, held: -1, blocks: [block(), block()] });
  assert.ok(parseJengaPose(ok, 2));
  assert.equal(parseJengaPose(ok, 3), null);                         // count mismatch
  assert.equal(parseJengaPose(ok.slice(0, ok.byteLength - 1), 2), null);
  assert.equal(parseJengaPose(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0]).buffer, 2), null);   // a JPEG frame
  assert.equal(parseJengaPose('JG', 2), null);
  const bad = (edit) => { const b = ok.slice(0); edit(new DataView(b)); return parseJengaPose(b, 2); };
  assert.equal(bad((v) => v.setUint8(0, 0x4b)), null);               // magic
  assert.equal(bad((v) => v.setUint8(2, 2)), null);                  // version
  assert.equal(bad((v) => v.setInt16(12, 2, true)), null);           // held out of range
  assert.equal(bad((v) => v.setFloat32(16, NaN, true)), null);       // x
  assert.equal(bad((v) => v.setFloat32(20, 501, true)), null);       // y too far
  assert.equal(bad((v) => { for (let k = 0; k < 4; k++) v.setFloat32(28 + 4 * k, 0, true); }), null);   // zero quaternion
  const big = encodeJengaPose({ seq: 1, ms: 1, held: -1, blocks: [{ ...block(), qw: 1.2 }] });
  close(parseJengaPose(big, 1).blocks[0].qw, 1);                    // normalised on the way in
});
test('clockOffset_KeepsTheSmallest_pushSnap_OrderedKeep', () => {
  assert.equal(clockOffset(null, 5000, 1000), 4000);
  assert.equal(clockOffset(4000, 5100, 1000), 4000);
  assert.equal(clockOffset(4000, 4990, 1000), 3990);
  let s = [];
  for (const q of [1, 3, 2, 3, 4, 5, 6]) s = pushSnap(s, snap(q, q * 50), 4);
  assert.deepEqual(s.map((x) => x.seq), [3, 4, 5, 6]);               // 2 came after 3: late, dropped
});
test('poseAt_BeforeBetweenAfter', () => {
  const s = [snap(1, 100, [block(0, 0, 0)]), snap(2, 150, [block(10, 0, 0)])];
  assert.equal(poseAt([], 120), null);
  close(poseAt(s, 50)[0].x, 0);
  close(poseAt(s, 125)[0].x, 5);
  close(poseAt(s, 999)[0].x, 10);
});
test('poseAt_QuaternionShortestWay', () => {
  const a = { ...block(), qw: 1 }, b = { ...block(), qw: -1 };       // the same rotation
  const q = poseAt([snap(1, 0, [a]), snap(2, 100, [b])], 50)[0];
  close(Math.abs(q.qw), 1);
});
