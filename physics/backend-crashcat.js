// PhysicsBackend facade over crashcat.
// createCrashcatBackend(cc): wraps crashcat, where `cc` is the module namespace
// from `import('https://esm.sh/crashcat@0.0.5')`. Game code talks only to the
// returned handle.

import { contactFor, DEFAULT_CONTACT } from './materials.js';
import { spheroidPoints } from './spheroid.js';
import { ringBoxes } from './ring.js';

// Half-extent of the ground box: large enough to act like an infinite plane.
const GROUND_HALF = 1000;

export function createCrashcatBackend(cc) {
  cc.registerAll();

  const settings = cc.createWorldSettings();
  settings.gravity = [0, -9.82, 0];
  // Leave up to 10 cm of overlap uncorrected: the Eiffel struts interlock at their nodes by
  // design, and the default 2 cm slop pries them apart until the lattice collapses (#9).
  settings.solver.penetrationSlop = 0.1;
  const BP_MOVING = cc.addBroadphaseLayer(settings);
  const BP_STATIC = cc.addBroadphaseLayer(settings);
  const LAYER_MOVING = cc.addObjectLayer(settings, BP_MOVING);
  const LAYER_STATIC = cc.addObjectLayer(settings, BP_STATIC);
  cc.enableCollision(settings, LAYER_MOVING, LAYER_STATIC);
  cc.enableCollision(settings, LAYER_MOVING, LAYER_MOVING);

  const world = cc.createWorld(settings);

  const handles = new Set();        // PBody handles
  const byId = new Map();           // engine body.id → handle (for listener lookup)
  const collideCbs = new Map();      // handle → onCollide callback
  const joints = new Set();          // joint wrappers { raw, kind }
  const pendingCollisions = [];      // collide events queued during updateWorld
  const pendingForces = new Map();   // handle → [fx, fy, fz]; crashcat clears forces after every updateWorld, so step() re-applies these per substep

  function makeShape(spec) {
    if (spec.kind === 'box') return cc.box.create({ halfExtents: spec.halfExtents });
    if (spec.kind === 'sphere') return cc.sphere.create({ radius: spec.radius });
    if (spec.kind === 'cylinder') return cc.cylinder.create({ halfHeight: spec.height / 2, radius: spec.radiusTop });
    // prolate spheroid (football), long axis along local Y: a convex hull, so it rolls and hops like an egg (#45)
    if (spec.kind === 'spheroid') return cc.convexHull.create({ positions: spheroidPoints(spec.halfLength, spec.radius) });
    // any convex shape from its surface points (flat x,y,z list) around the body origin; halfExtents is its bounding box
    if (spec.kind === 'hull') return cc.convexHull.create({ positions: spec.points });
    // hollow ring (a tyre lying flat), axis along local Y: a compound of boxes, so things fall through the middle
    if (spec.kind === 'ring') {
      const children = ringBoxes(spec.radius, spec.innerRadius, spec.height, spec.segments)
        .map(b => ({ shape: cc.box.create({ halfExtents: b.halfExtents }), position: b.position, quaternion: b.quaternion }));
      return cc.compound.create({ children });
    }
    if (spec.kind === 'ground') return cc.box.create({ halfExtents: [GROUND_HALF, 0.5, GROUND_HALF] });
    if (spec.kind === 'none') return cc.emptyShape.create();
    throw new Error('unknown shape kind: ' + spec.kind);
  }

  // The ground's top surface sits at spec.position.y.
  function bodyPosition(spec) {
    const p = spec.position;
    return spec.shape.kind === 'ground' ? [p.x, p.y - 0.5, p.z] : [p.x, p.y, p.z];
  }

  function addBody(spec) {
    const isStatic = spec.isStatic || spec.mass === 0;
    const motionType = isStatic ? cc.MotionType.STATIC : cc.MotionType.DYNAMIC;
    const objectLayer = isStatic ? LAYER_STATIC : LAYER_MOVING;
    const opts = {
      shape: makeShape(spec.shape),
      motionType,
      objectLayer,
      position: bodyPosition(spec),
      userData: null, // holds the handle (see below); game userData lives on the handle
    };
    if (spec.mass > 0) opts.mass = spec.mass;
    if (!isStatic) {
      if (spec.linearDamping != null) opts.linearDamping = spec.linearDamping;
      if (spec.angularDamping != null) opts.angularDamping = spec.angularDamping;
    }
    if (spec.fast) opts.motionQuality = cc.MotionQuality.LINEAR_CAST;
    if (spec.gravityFactor != null) opts.gravityFactor = spec.gravityFactor;
    if (spec.friction != null) opts.friction = spec.friction;
    if (spec.restitution != null) opts.restitution = spec.restitution;
    const body = cc.rigidBody.create(world, opts);
    if (spec.quaternion) {
      cc.rigidBody.setQuaternion(world, body, [spec.quaternion.x, spec.quaternion.y, spec.quaternion.z, spec.quaternion.w], false);
    }
    const handle = {
      raw: body,
      material: spec.material,
      mass: isStatic ? 0 : spec.mass,
      userData: spec.userData,
      shape: spec.shape,             // the shape spec, read by the heavy net cloth for collision proxies (#70)
      frictionOverride: null,
      collisionMask0: body.collisionMask ?? 0xffffffff,   // restored by resumeColliding (#143)
      _pos: { x: spec.position.x, y: spec.position.y, z: spec.position.z },
      _quat: { x: 0, y: 0, z: 0, w: 1 },
      get position() { syncTransform(this); return this._pos; },
      get quaternion() { syncTransform(this); return this._quat; },
    };
    body.userData = handle;
    byId.set(body.id, handle);
    handles.add(handle);
    if (spec.startAsleep) cc.rigidBody.sleep(world, body);
    return handle;
  }

  function syncTransform(h) {
    const p = h.raw.position;
    h._pos.x = p[0]; h._pos.y = p[1]; h._pos.z = p[2];
    const q = h.raw.quaternion;
    h._quat.x = q[0]; h._quat.y = q[1]; h._quat.z = q[2]; h._quat.w = q[3];
  }

  function removeBody(h) {
    if (!h || !handles.has(h)) return;
    handles.delete(h);
    collideCbs.delete(h);
    pendingForces.delete(h);
    byId.delete(h.raw.id);
    cc.rigidBody.remove(world, h.raw);
  }

  function bodies() { return [...handles]; }
  function bodyCount() { return handles.size; }
  function jointCount() { return joints.size; }   // live joints, so a reset can be checked for leaks (#116)

  // crashcat wakes a sleeping body only when something touches it, so a piece whose support
  // is knocked away would hang in the air. Every moving body wakes whatever sleeps within
  // WAKE_MARGIN of it (Jolt's ActivateBodiesInAABox pattern); the margin covers the build
  // gaps between rows (#9).
  const WAKE_MARGIN = 0.15;
  const WAKE_SPEED = 0.2;
  const wakeBox = [0, 0, 0, 0, 0, 0];
  function wakeAroundMovers() {
    for (const h of handles) {
      const b = h.raw;
      if (b.sleeping || b.motionType !== cc.MotionType.DYNAMIC) continue;
      const v = b.motionProperties.linearVelocity, w = b.motionProperties.angularVelocity;
      if (Math.hypot(v[0], v[1], v[2]) < WAKE_SPEED && Math.hypot(w[0], w[1], w[2]) < WAKE_SPEED) continue;
      for (let i = 0; i < 3; i++) {
        wakeBox[i] = b.aabb[i] - WAKE_MARGIN;
        wakeBox[i + 3] = b.aabb[i + 3] + WAKE_MARGIN;
      }
      cc.rigidBody.wakeInAABB(world, wakeBox);
    }
  }

  let accumulator = 0;
  const FIXED = 1 / 240;
  function step(dt) {
    accumulator += dt;
    let n = 0;
    while (accumulator >= FIXED && n < 10) {
      for (const [h, f] of pendingForces) cc.rigidBody.addForce(world, h.raw, f, true);
      cc.updateWorld(world, listener, FIXED);
      flushCollisions();
      wakeAroundMovers();
      accumulator -= FIXED;
      n++;
    }
    if (n === 10) accumulator = 0;
    if (n > 0) pendingForces.clear(); // a step with no substep keeps them for the next one
  }

  function getVelocity(h) { const v = h.raw.motionProperties.linearVelocity; return { x: v[0], y: v[1], z: v[2] }; }
  function setVelocity(h, x, y, z) { cc.rigidBody.setLinearVelocity(world, h.raw, [x, y, z]); }
  function getAngularVelocity(h) { const v = h.raw.motionProperties.angularVelocity; return { x: v[0], y: v[1], z: v[2] }; }
  function setAngularVelocity(h, x, y, z) { cc.rigidBody.setAngularVelocity(world, h.raw, [x, y, z]); }

  function setPosition(h, x, y, z) { cc.rigidBody.setPosition(world, h.raw, [x, y, z], false); }
  function setQuaternion(h, x, y, z, w) { cc.rigidBody.setQuaternion(world, h.raw, [x, y, z, w], false); }

  function applyImpulse(h, x, y, z) {
    cc.rigidBody.wake(world, h.raw);
    cc.rigidBody.addImpulse(world, h.raw, [x, y, z]);
  }
  function applyForce(h, x, y, z) {
    cc.rigidBody.wake(world, h.raw);
    const f = pendingForces.get(h);
    if (f) { f[0] += x; f[1] += y; f[2] += z; } else pendingForces.set(h, [x, y, z]);
  }

  // Contact friction for every contact of h until restoreFriction(h); applied by the
  // listener on the next substep, also to contacts that already persist.
  function setFriction(h, f) { h.frictionOverride = f; }
  function restoreFriction(h) { h.frictionOverride = null; }

  function wake(h) { cc.rigidBody.wake(world, h.raw); }
  function isSleeping(h) { return !!h.raw.sleeping; }
  // Wakes the body: a hovering zero-gravity body falls asleep and would ignore the new factor.
  function setGravityFactor(h, factor) {
    h.raw.motionProperties.gravityFactor = factor;
    wake(h);
  }

  function onCollide(h, cb) { collideCbs.set(h, cb); }

  // A body that collides with nothing (a stuck charge, #78): crashcat filters every pair by
  // (groupsA & maskB) && (groupsB & maskA) on each step, so a zero mask drops all its contacts.
  function stopColliding(h) { h.raw.collisionMask = 0; }
  // the inverse (#143): the mask the body was created with, then wake it so the contacts return
  function resumeColliding(h) { h.raw.collisionMask = h.collisionMask0; wake(h); }

  // ---- listener: material pairs + queued contact events ----
  // crashcat keeps using the bodies after the listener returns, so the game's
  // collide callbacks (which remove bodies / add joints) must not run inside
  // updateWorld: contacts are queued here and dispatched by flushCollisions().
  // A body with a friction override (setFriction) caps the pair friction at that value.
  function applyPairMaterial(ha, hb, settings) {
    const c = (ha && hb) ? contactFor(ha.material, hb.material) : DEFAULT_CONTACT;
    settings.combinedFriction = Math.min(c.friction, frictionOverride(ha), frictionOverride(hb));
    settings.combinedRestitution = c.restitution;
  }
  function frictionOverride(h) {
    return h && h.frictionOverride != null ? h.frictionOverride : Infinity;
  }

  function impactSpeedOf(bodyA, bodyB, manifold) {
    const n = manifold.worldSpaceNormal; // [x,y,z], points A→B
    const va = bodyA.motionProperties.linearVelocity;
    const vb = bodyB.motionProperties.linearVelocity;
    return Math.abs((va[0] - vb[0]) * n[0] + (va[1] - vb[1]) * n[1] + (va[2] - vb[2]) * n[2]);
  }

  const listener = {
    onContactAdded(bodyA, bodyB, manifold, settings) {
      const ha = byId.get(bodyA.id);
      const hb = byId.get(bodyB.id);
      applyPairMaterial(ha, hb, settings);
      if (!ha || !hb) return;
      if (!collideCbs.has(ha) && !collideCbs.has(hb)) return;
      pendingCollisions.push({ ha, hb, impactSpeed: impactSpeedOf(bodyA, bodyB, manifold) });
    },
    onContactPersisted(bodyA, bodyB, manifold, settings) {
      applyPairMaterial(byId.get(bodyA.id), byId.get(bodyB.id), settings);
    },
  };

  function dispatchCollision(self, other, impactSpeed) {
    if (!handles.has(self) || !handles.has(other)) return;
    const cb = collideCbs.get(self);
    if (cb) cb(other, impactSpeed);
  }

  function flushCollisions() {
    const events = pendingCollisions.splice(0);
    for (const e of events) {
      dispatchCollision(e.ha, e.hb, e.impactSpeed);
      dispatchCollision(e.hb, e.ha, e.impactSpeed);
    }
  }

  function addDistanceJoint(a, b, length) {
    const pa = [a.position.x, a.position.y, a.position.z];
    const pb = [b.position.x, b.position.y, b.position.z];
    const j = cc.distanceConstraint.create(world, {
      bodyIdA: a.raw.id, bodyIdB: b.raw.id,
      pointA: pa, pointB: pb,
      minDistance: length, maxDistance: length,
      space: cc.ConstraintSpace.WORLD,
    });
    const joint = { raw: j, kind: 'distance' };
    joints.add(joint);
    return joint;
  }
  // A rope between two world points (#116): slack below maxLength, pulls above it. The optional
  // spring { frequency, damping } softens the limit so a catch is spread over a few substeps
  // instead of one impulse spike (the bridge hangers break on that force).
  function addRopeJoint(a, b, pointA, pointB, maxLength, spring) {
    const j = cc.distanceConstraint.create(world, {
      bodyIdA: a.raw.id, bodyIdB: b.raw.id,
      pointA: [pointA.x, pointA.y, pointA.z], pointB: [pointB.x, pointB.y, pointB.z],
      minDistance: 0, maxDistance: maxLength,
      space: cc.ConstraintSpace.WORLD,
      springSettings: spring ? { mode: cc.SpringMode.FREQUENCY_AND_DAMPING, frequencyOrStiffness: spring.frequency, damping: spring.damping } : undefined,
    });
    const joint = { raw: j, kind: 'distance' };
    joints.add(joint);
    return joint;
  }
  // Tension of a distance joint in the last substep, in N: crashcat's total lambda is the impulse
  // applied over one FIXED step; 0 while the rope is slack.
  function jointForce(j) {
    if (!j || j.kind !== 'distance' || !joints.has(j)) return 0;
    return Math.abs(cc.distanceConstraint.getTotalLambda(j.raw)) / FIXED;
  }
  function addFixedJoint(a, b) {
    // one shared world point: crashcat stores each point relative to its own body's centre, so
    // a's and b's own positions would pull the two centres together (#78)
    const pa = [a.position.x, a.position.y, a.position.z];
    const j = cc.fixedConstraint.create(world, {
      bodyIdA: a.raw.id, bodyIdB: b.raw.id,
      point1: pa, point2: pa,
      axisX1: [1, 0, 0], axisY1: [0, 1, 0],
      axisX2: [1, 0, 0], axisY2: [0, 1, 0],
      space: cc.ConstraintSpace.WORLD,
    });
    const joint = { raw: j, kind: 'fixed' };
    joints.add(joint);
    return joint;
  }
  function removeJoint(j) {
    if (!j) return;
    joints.delete(j);
    const mod = j.kind === 'distance' ? cc.distanceConstraint : cc.fixedConstraint;
    mod.remove(world, j.raw);
  }

  function destroy() {
    for (const j of [...joints]) removeJoint(j);
    for (const h of [...handles]) removeBody(h);
    pendingCollisions.length = 0;
    pendingForces.clear();
    accumulator = 0;
  }

  return {
    addBody, removeBody, bodies, bodyCount,
    step,
    getVelocity, setVelocity, getAngularVelocity, setAngularVelocity,
    setPosition, setQuaternion,
    applyImpulse, applyForce,
    setFriction, restoreFriction,
    wake, isSleeping, setGravityFactor,
    onCollide, stopColliding, resumeColliding,
    addDistanceJoint, addFixedJoint, removeJoint,
    addRopeJoint, jointForce, jointCount,
    destroy,
  };
}
