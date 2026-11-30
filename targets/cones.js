// Pure layout module for the traffic cone target: a 4-3-2-1 triangle of single cones with
// its apex toward the camera, and behind it four towers of four nested cones. A tower is one
// rigid body, the way nested cones stick together and fall as one. No THREE, no DOM.
// Entries: { kind: 'single' | 'tower', count, x, z } in base units, the ground at y = 0;
// index.html scales by TSCALE 2 like the bowling pins.
// Body shape: a convex hull (backend kind 'hull') of the square base plate and the cone,
// centred on the body origin, so the mesh and the body share one frame.

export const CONE = {
  height: 0.75,        // one cone, base plate included
  baseHalf: 0.21,      // square base plate, half its width
  baseHeight: 0.04,
  radiusBottom: 0.16,  // cone body where it meets the plate
  radiusTop: 0.025,
  nestStep: 0.1,       // each nested cone sticks out this much above the one below
  perTower: 4,
  mass: 1.0,           // per cone; a tower weighs perTower times this
  spacing: 0.62,       // triangle, like the bowling pins
  rowGap: 0.58,
  towerGap: 0.75,
  towerBack: 0.8,      // tower row behind the triangle's back row
  zFront: -5.2,
};

export function coneLayout() {
  const { spacing, rowGap, towerGap, towerBack, zFront, perTower } = CONE;
  const out = [];
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i <= r; i++) out.push({ kind: 'single', count: 1, x: (i - r / 2) * spacing, z: zFront - r * rowGap });
  }
  const zTowers = zFront - 3 * rowGap - towerBack;
  for (let i = 0; i < 4; i++) out.push({ kind: 'tower', count: perTower, x: (i - 1.5) * towerGap, z: zTowers });
  return out;
}

export function coneHeight(count) {
  return CONE.height + (count - 1) * CONE.nestStep;
}

// radius of one cone's body at height y above its own plate bottom
export function coneRadiusAt(y) {
  const { baseHeight, height, radiusBottom, radiusTop } = CONE;
  const t = (y - baseHeight) / (height - baseHeight);
  return radiusBottom + (radiusTop - radiusBottom) * t;
}

export function coneHalfExtents(count) {
  return [CONE.baseHalf, coneHeight(count) / 2, CONE.baseHalf];
}

// Hull of `count` nested cones: the plates (stacked nestStep apart) form one square block,
// the top cone's body rises from the top plate to the tip.
export function coneHullPoints(count, segments = 12) {
  const { baseHalf, baseHeight, nestStep, radiusBottom, radiusTop } = CONE;
  const half = coneHeight(count) / 2;
  const plateTop = (count - 1) * nestStep + baseHeight;
  const out = [];
  for (const y of [0, plateTop]) {
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) out.push(sx * baseHalf, y - half, sz * baseHalf);
  }
  for (let j = 0; j < segments; j++) {
    const a = (2 * Math.PI * j) / segments;
    out.push(radiusBottom * Math.cos(a), plateTop - half, radiusBottom * Math.sin(a));
    out.push(radiusTop * Math.cos(a), half, radiusTop * Math.sin(a));
  }
  return out;
}
