// Boxes of a hollow ring (a tyre lying flat, axis along local Y) for the backend's 'ring'
// shape kind, which wraps them in a compound so things can fall through the middle.
// Box k sits at yaw angle k * 2π/segments, local x tangential, local z radial; its outer face
// is at `radius`, its inner face at `innerRadius`. With segments a multiple of 4 the faces
// point along ±x and ±z, so rings in a grid touch face to face. Pure module: no engine, no DOM.

export function ringBoxes(radius, innerRadius, height, segments = 12) {
  if (!(radius > innerRadius) || !(innerRadius > 0) || !(height > 0)) throw new Error('ring needs radius > innerRadius > 0 and a positive height');
  const step = (2 * Math.PI) / segments;
  const mid = (radius + innerRadius) / 2;
  const halfExtents = [radius * Math.tan(step / 2), height / 2, (radius - innerRadius) / 2];
  const out = [];
  for (let k = 0; k < segments; k++) {
    const a = k * step, yaw = Math.PI / 2 - a;
    out.push({
      halfExtents,
      position: [mid * Math.cos(a), 0, mid * Math.sin(a)],
      quaternion: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)],
    });
  }
  return out;
}
