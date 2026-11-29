// Tumbleworks — the physics engine, written from scratch.
// Circles and oriented boxes, impulse collisions with friction and
// restitution, rod / rope / spring joints, sleeping bodies, bombs and fans.
// Fixed 1/60 s steps, no dependencies.

export function makeBody(spec) {
  const b = {
    id: spec.id,
    kind: spec.kind, // 'circle' | 'box'
    x: spec.x,
    y: spec.y,
    vx: spec.vx || 0,
    vy: spec.vy || 0,
    angle: spec.angle || 0,
    va: spec.va || 0,
    w: spec.w || 0,
    h: spec.h || 0,
    r: spec.r || 0,
    mass: spec.mass || 1,
    rest: spec.rest ?? 0.25,
    fric: spec.fric ?? 0.55,
    stat: !!spec.stat, // static: never moves, infinite mass
    tag: spec.tag || '', // 'crown' | 'wheel' | 'bomb' | 'fan' | ''
    color: spec.color || '#9aa3ad',
    dead: false,
    sleep: false,
    sleepTimer: 0,
    fuse: spec.fuse ?? -1, // bomb countdown in seconds, -1 = none
  };
  b.invMass = b.stat ? 0 : 1 / b.mass;
  b.inertia =
    b.stat || b.mass === 0
      ? 0
      : b.kind === 'circle'
        ? 0.5 * b.mass * b.r * b.r
        : (b.mass * (b.w * b.w + b.h * b.h)) / 12;
  b.invInertia = b.inertia === 0 ? 0 : 1 / b.inertia;
  return b;
}

export function makeWorld() {
  return {
    bodies: [],
    joints: [], // {a, b, ax, ay, bx, by, type: 'rod'|'rope'|'spring', rest, k, damp}
    particles: [],
    gravity: 980,
    time: 0,
    nextId: 1,
    shake: 0,
  };
}

export function addBody(world, spec) {
  spec.id = world.nextId++;
  const b = makeBody(spec);
  world.bodies.push(b);
  return b;
}

export function addJoint(world, j) {
  world.joints.push(j);
  return j;
}

export function wake(b) {
  b.sleep = false;
  b.sleepTimer = 0;
}

function bodyPoint(b, lx, ly) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function boxCorners(b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  return [
    bodyPoint(b, -hw, -hh),
    bodyPoint(b, hw, -hh),
    bodyPoint(b, hw, hh),
    bodyPoint(b, -hw, hh),
  ];
}

function projectOnto(corners, ax, ay) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  return { lo, hi };
}

// One contact: normal (from A to B), penetration, contact point.
function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d2 = dx * dx + dy * dy;
    const rr = a.r + b.r;
    if (d2 >= rr * rr || d2 === 0) return null;
    const d = Math.sqrt(d2);
    return [{ nx: dx / d, ny: dy / d, pen: rr - d, px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r }];
  }
  if (a.kind === 'box' && b.kind === 'circle') {
    const c = collideCircleBox(b, a);
    if (!c) return null;
    // collideCircleBox's normal already points from the box (A) toward
    // the circle (B): the A-to-B convention, no flip.
    return [{ nx: c.nx, ny: c.ny, pen: c.pen, px: c.px, py: c.py }];
  }
  if (a.kind === 'circle' && b.kind === 'box') {
    const c = collideCircleBox(a, b);
    if (!c) return null;
    // collideCircleBox's normal points from the box toward the circle,
    // i.e. from B to A here, so flip it to the A-to-B convention.
    return [{ nx: -c.nx, ny: -c.ny, pen: c.pen, px: c.px, py: c.py }];
  }
  // box-box: separating axis test over both bodies' axes, then a clipped
  // face manifold (up to two contact points inside the overlap region).
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const [body, sign] of [[a, 0], [b, 1]]) {
    axes.push({ x: Math.cos(body.angle), y: Math.sin(body.angle), from: sign });
    axes.push({ x: -Math.sin(body.angle), y: Math.cos(body.angle), from: sign });
  }
  let best = null;
  for (const ax of axes) {
    const pa = projectOnto(ca, ax.x, ax.y);
    const pb = projectOnto(cb, ax.x, ax.y);
    const overlap = Math.min(pa.hi, pb.hi) - Math.max(pa.lo, pb.lo);
    if (overlap <= 0) return null;
    if (!best || overlap < best.overlap) best = { overlap, ax };
  }
  let nx = best.ax.x;
  let ny = best.ax.y;
  const toB = { x: b.x - a.x, y: b.y - a.y };
  if (nx * toB.x + ny * toB.y < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Reference face: the face of the body that contributed the min axis,
  // on the side facing the other body. Incident face: the face of the
  // other body most opposed to it. Clip the incident segment against
  // the reference face's side planes; kept points are the contacts.
  const ref = best.ax.from === 0 ? a : b;
  const inc = best.ax.from === 0 ? b : a;
  const refN = best.ax.from === 0 ? { x: nx, y: ny } : { x: -nx, y: -ny };
  const cA = Math.cos(ref.angle);
  const sA = Math.sin(ref.angle);
  // Reference face: pick the local axis (x or y) most aligned with refN.
  const dotX = Math.abs(cA * refN.x + sA * refN.y);
  const dotY = Math.abs(-sA * refN.x + cA * refN.y);
  const refAlongX = dotX >= dotY;
  const halfAlong = refAlongX ? ref.w / 2 : ref.h / 2;
  const halfTangent = refAlongX ? ref.h / 2 : ref.w / 2;
  const faceDir = refAlongX ? { x: cA, y: sA } : { x: -sA, y: cA };
  const faceSign = (faceDir.x * refN.x + faceDir.y * refN.y) >= 0 ? 1 : -1;
  const faceCenter = {
    x: ref.x + faceDir.x * halfAlong * faceSign,
    y: ref.y + faceDir.y * halfAlong * faceSign,
  };
  const tangent = { x: -refN.y, y: refN.x };
  // Incident face of the other body: the face whose outward normal is
  // most aligned with -refN.
  const cB = Math.cos(inc.angle);
  const sB = Math.sin(inc.angle);
  const incNormals = [
    { x: cB, y: sB, half: inc.w / 2, other: inc.h / 2 },
    { x: -cB, y: -sB, half: inc.w / 2, other: inc.h / 2 },
    { x: -sB, y: cB, half: inc.h / 2, other: inc.w / 2 },
    { x: sB, y: -cB, half: inc.h / 2, other: inc.w / 2 },
  ];
  let incFace = incNormals[0];
  let incDot = -Infinity;
  for (const n of incNormals) {
    const d = -(n.x * refN.x + n.y * refN.y);
    if (d > incDot) {
      incDot = d;
      incFace = n;
    }
  }
  const incCenter = {
    x: inc.x + incFace.x * incFace.half,
    y: inc.y + incFace.y * incFace.half,
  };
  const incTangent = { x: -incFace.y, y: incFace.x };
  const seg = [
    {
      x: incCenter.x + incTangent.x * incFace.other,
      y: incCenter.y + incTangent.y * incFace.other,
    },
    {
      x: incCenter.x - incTangent.x * incFace.other,
      y: incCenter.y - incTangent.y * incFace.other,
    },
  ];
  // Clip against the reference face's two side planes.
  const clipped = [];
  for (const p of seg) {
    const t = (p.x - faceCenter.x) * tangent.x + (p.y - faceCenter.y) * tangent.y;
    if (Math.abs(t) <= halfTangent + 0.5) clipped.push(p);
  }
  if (clipped.length === 0) {
    // Fall back to the midpoint of the overlap along the tangent.
    const midA = { x: (ca[0].x + ca[2].x) / 2, y: (ca[0].y + ca[2].y) / 2 };
    const midB = { x: (cb[0].x + cb[2].x) / 2, y: (cb[0].y + cb[2].y) / 2 };
    const px = (midA.x + midB.x) / 2;
    const py = (midA.y + midB.y) / 2;
    return [{ nx, ny, pen: best.overlap, px, py }];
  }
  const contacts = [];
  for (const p of clipped) {
    const sep = (p.x - faceCenter.x) * refN.x + (p.y - faceCenter.y) * refN.y;
    if (sep > 0.5) continue; // above the reference face: not in contact
    contacts.push({ nx, ny, pen: best.overlap - Math.max(0, sep), px: p.x, py: p.y });
  }
  if (contacts.length === 0) {
    // Fall back to the midpoint of the overlap along the tangent.
    const midA = { x: (ca[0].x + ca[2].x) / 2, y: (ca[0].y + ca[2].y) / 2 };
    const midB = { x: (cb[0].x + cb[2].x) / 2, y: (cb[0].y + cb[2].y) / 2 };
    return [{ nx, ny, pen: best.overlap, px: (midA.x + midB.x) / 2, py: (midA.y + midB.y) / 2 }];
  }
  // One contact at the centre of the manifold: solving two contacts of
  // one pair one after another feeds each other's rotation back into
  // the next impulse and makes stacks rock and topple. A single centre
  // contact keeps a stack of aligned blocks still.
  const px = contacts.reduce((s, c) => s + c.px, 0) / contacts.length;
  const py = contacts.reduce((s, c) => s + c.py, 0) / contacts.length;
  const pen = Math.min(...contacts.map((c) => c.pen));
  return [{ nx, ny, pen, px, py }];
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const qx = Math.max(-hw, Math.min(hw, lx));
  const qy = Math.max(-hh, Math.min(hh, ly));
  const ox = lx - qx;
  const oy = ly - qy;
  const d2 = ox * ox + oy * oy;
  if (d2 >= circle.r * circle.r) return null;
  let nx;
  let ny;
  let pen;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    nx = ox / d;
    ny = oy / d;
    pen = circle.r - d;
  } else {
    // Centre inside the box: push out along the least-penetration face.
    const px = hw - Math.abs(lx);
    const py = hh - Math.abs(ly);
    if (px < py) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
      pen = circle.r + px;
    } else {
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
      pen = circle.r + py;
    }
  }
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  const wx = nx * wc - ny * ws;
  const wy = nx * ws + ny * wc;
  return { nx: wx, ny: wy, pen, px: box.x + qx * wc - qy * ws, py: box.y + qx * ws + qy * wc };
}

function applyImpulse(a, b, c) {
  const rx1 = c.px - a.x;
  const ry1 = c.py - a.y;
  const rx2 = c.px - b.x;
  const ry2 = c.py - b.y;
  const v1x = a.vx - a.va * ry1;
  const v1y = a.vy + a.va * rx1;
  const v2x = b.vx - b.va * ry2;
  const v2y = b.vy + b.va * rx2;
  const rvx = v2x - v1x;
  const rvy = v2y - v1y;
  const vn = rvx * c.nx + rvy * c.ny;
  if (vn > 0) return; // separating
  const e = Math.min(a.rest, b.rest);
  const rn1 = rx1 * c.ny - ry1 * c.nx;
  const rn2 = rx2 * c.ny - ry2 * c.nx;
  const kn =
    a.invMass + b.invMass + a.invInertia * rn1 * rn1 + b.invInertia * rn2 * rn2;
  if (kn === 0) return;
  const jn = (-(1 + e) * vn) / kn;
  // A hard hit wakes a sleeping body; a gentle touch does not.
  if (Math.abs(jn) > 60) {
    if (a.sleep) wake(a);
    if (b.sleep) wake(b);
  }
  // A body still asleep counts as static: it neither moves nor
  // spins from the hit — it just holds the other body up.
  const im1 = a.sleep ? 0 : a.invMass;
  const im2 = b.sleep ? 0 : b.invMass;
  const ii1 = a.sleep ? 0 : a.invInertia;
  const ii2 = b.sleep ? 0 : b.invInertia;
  const ix = jn * c.nx;
  const iy = jn * c.ny;
  a.vx -= ix * im1;
  a.vy -= iy * im1;
  a.va -= ii1 * (rx1 * iy - ry1 * ix);
  b.vx += ix * im2;
  b.vy += iy * im2;
  b.va += ii2 * (rx2 * iy - ry2 * ix);
  // Friction, clamped by the normal impulse. Recompute the relative
  // velocity AFTER the normal impulse: the slip the friction must
  // oppose is the one the normal impulse leaves behind, not the one
  // it found (using the stale value injects lateral drift).
  const v1x2 = a.vx - a.va * ry1;
  const v1y2 = a.vy + a.va * rx1;
  const v2x2 = b.vx - b.va * ry2;
  const v2y2 = b.vy + b.va * rx2;
  const rvx2 = v2x2 - v1x2;
  const rvy2 = v2y2 - v1y2;
  const tx = -c.ny;
  const ty = c.nx;
  const vt = rvx2 * tx + rvy2 * ty;
  const mu = Math.sqrt(a.fric * b.fric);
  const rt1 = rx1 * ty - ry1 * tx;
  const rt2 = rx2 * ty - ry2 * tx;
  const kt =
    im1 + im2 + ii1 * rt1 * rt1 + ii2 * rt2 * rt2;
  if (kt === 0) return;
  let jt = -vt / kt;
  jt = Math.max(-mu * Math.abs(jn), Math.min(mu * Math.abs(jn), jt));
  const fx = jt * tx;
  const fy = jt * ty;
  a.vx -= fx * im1;
  a.vy -= fy * im1;
  a.va -= ii1 * (rx1 * fy - ry1 * fx);
  b.vx += fx * im2;
  b.vy += fy * im2;
  b.va += ii2 * (rx2 * fy - ry2 * fx);
}

function positionalCorrection(a, b, c) {
  // A sleeping body counts as static: the correction moves only the
  // awake partner, so a parked body is never shoved around silently.
  const im1 = a.sleep ? 0 : a.invMass;
  const im2 = b.sleep ? 0 : b.invMass;
  const total = im1 + im2;
  if (total === 0) return;
  const percent = 0.8;
  const slop = 0.2;
  const push = (Math.max(c.pen - slop, 0) / total) * percent;
  a.x -= c.nx * push * im1;
  a.y -= c.ny * push * im1;
  b.x += c.nx * push * im2;
  b.y += c.ny * push * im2;
}

function solveJoints(world, dt) {
  for (const j of world.joints) {
    const a = j.a;
    const b = j.b;
    if (a.dead || b.dead) continue;
    if (a.sleep && b.sleep) continue; // parked assembly: leave it alone
    // A joint with one sleeping end wakes it when the assembly is
    // actually pulled apart, so a grabbed chassis drags its wheels
    // instead of stretching the rods forever.
    const pa0 = bodyPoint(a, j.ax, j.ay);
    const pb0 = bodyPoint(b, j.bx, j.by);
    const d0 = Math.hypot(pb0.x - pa0.x, pb0.y - pa0.y);
    if (Math.abs(d0 - j.rest) > 1) {
      if (a.sleep) wake(a);
      if (b.sleep) wake(b);
    }
    const pa = bodyPoint(a, j.ax, j.ay);
    const pb = bodyPoint(b, j.bx, j.by);
    let dx = pb.x - pa.x;
    let dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    dx /= dist;
    dy /= dist;
    if (j.type === 'spring') {
      const stretch = dist - j.rest;
      let f = -j.k * stretch;
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      f += -j.damp * (rvx * dx + rvy * dy);
      f = Math.max(-j.cap, Math.min(j.cap, f));
      a.vx -= f * dx * a.invMass * dt;
      a.vy -= f * dy * a.invMass * dt;
      b.vx += f * dx * b.invMass * dt;
      b.vy += f * dy * b.invMass * dt;
      wake(a);
      wake(b);
    } else if (j.type === 'rod') {
      const err = dist - j.rest;
      // A sleeping end counts as static; the awake end takes the
      // whole correction (the >1 px wake above handles real pulls).
      const im1 = a.sleep ? 0 : a.invMass;
      const im2 = b.sleep ? 0 : b.invMass;
      const total = im1 + im2;
      if (total === 0) continue;
      const push = err / total;
      a.x += dx * push * im1;
      a.y += dy * push * im1;
      b.x -= dx * push * im2;
      b.y -= dy * push * im2;
    } else if (j.type === 'rope') {
      if (dist <= j.rest) continue;
      const err = dist - j.rest;
      const im1 = a.sleep ? 0 : a.invMass;
      const im2 = b.sleep ? 0 : b.invMass;
      const total = im1 + im2;
      if (total === 0) continue;
      const push = err / total;
      a.x += dx * push * im1;
      a.y += dy * push * im1;
      b.x -= dx * push * im2;
      b.y -= dy * push * im2;
    }
  }
}

export function explode(world, x, y, radius, power, onBoom) {
  world.shake = Math.max(world.shake, 14);
  for (const b of world.bodies) {
    if (b.stat || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius * 1.6) continue;
    wake(b); // neighbours of a blast wake up even if the kick misses them
    if (d > radius || d < 1) continue;
    const fall = 1 - d / radius;
    const kick = power * fall;
    b.vx += (dx / d) * kick;
    b.vy += (dy / d) * kick - kick * 0.35;
    b.va += (dx > 0 ? 1 : -1) * kick * 0.004;
    wake(b);
  }
  for (let i = 0; i < 26 && world.particles.length < 420; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 420;
    world.particles.push({
      x,
      y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 120,
      life: 0.5 + Math.random() * 0.5,
      age: 0,
      size: 3 + Math.random() * 6,
      color: ['#ff9f1c', '#e4572e', '#5b5b66', '#ffd166'][i % 4],
    });
  }
  if (onBoom) onBoom(x, y);
}

export function stepWorld(world, dt, hooks = {}) {
  const g = world.gravity;
  // Fans push bodies inside their cone.
  for (const fan of world.bodies) {
    if (fan.tag !== 'fan' || fan.dead) continue;
    for (const b of world.bodies) {
      if (b.stat || b.dead || b === fan) continue;
      const dx = b.x - fan.x;
      const dy = b.y - fan.y;
      if (dx > -70 && dx < 70 && dy < -10 && dy > -420) {
        b.vy -= 1500 * dt * (1 - Math.abs(dx) / 90);
        wake(b);
      }
    }
  }
  // Integrate.
  for (const b of world.bodies) {
    if (b.stat || b.dead || b.sleep) continue;
    b.vy += g * dt;
    b.vx *= 0.999;
    b.vy *= 0.999;
    b.va *= 0.995;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.va * dt;
    // Floor of the world: nothing falls out of the yard.
    if (b.y > 1200) {
      b.y = 1200;
      b.vy = 0;
      b.vx = 0;
    }
    if (b.x < -60) b.x = -60;
    if (b.x > 1660) b.x = 1660;
    // Sleeping: still and unpushed for a while. The threshold is
    // generous on purpose: a resting stack's velocity sawtooths
    // between 0 and one gravity step (~16 px/s) every frame.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 25 && Math.abs(b.va) < 0.15) {
      b.sleepTimer += dt;
      if (b.sleepTimer > 0.7) b.sleep = true;
    } else {
      b.sleepTimer = 0;
    }
  }
  // Bomb fuses.
  for (const b of world.bodies) {
    if (b.tag === 'bomb' && !b.dead && b.fuse > 0) {
      b.fuse -= dt;
      if (b.fuse <= 0) {
        b.dead = true;
        explode(world, b.x, b.y, 260, 900, hooks.onBoom);
      }
    }
  }
  // Collisions. Build the contact list once (geometry does not move
  // during the velocity solve), then iterate the impulses over it:
  // a tall stack needs many sweeps before its velocities converge —
  // one sweep per step merely averages each pair with its neighbour
  // and leaves the stack "flowing" downward. Finish with a single
  // position pass that pushes overlapping bodies apart.
  const list = world.bodies;
  const contacts = [];
  for (let i = 0; i < list.length; i++) {
    for (let k = i + 1; k < list.length; k++) {
      const a = list[i];
      const b = list[k];
      if (a.dead || b.dead) continue;
      if (a.stat && b.stat) continue;
      if (a.sleep && b.sleep) continue;
      const found = collide(a, b);
      if (!found) continue;
      for (const c of found) contacts.push([a, b, c]);
    }
  }
  for (let pass = 0; pass < 20; pass++) {
    const ordered = pass % 2 === 0 ? contacts : contacts.slice().reverse();
    for (const [a, b, c] of ordered) {
      if (a.dead || b.dead) continue;
      applyImpulse(a, b, c);
    }
  }
  for (const [a, b, c] of contacts) {
    if (a.dead || b.dead) continue;
    positionalCorrection(a, b, c);
  }
  if (hooks.onImpact) {
    for (const [a, b, c] of contacts) hooks.onImpact(a, b, c);
  }
  solveJoints(world, dt);
  solveJoints(world, dt);
  // Particles.
  for (const p of world.particles) {
    p.age += dt;
    p.vy += 700 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
  world.bodies = world.bodies.filter((b) => !b.dead);
  world.joints = world.joints.filter((j) => !j.a.dead && !j.b.dead);
  world.time += dt;
  world.shake = Math.max(0, world.shake - dt * 30);
}

export function serializeBodies(world) {
  return world.bodies
    .filter((b) => !b.stat)
    .map((b) => ({
      kind: b.kind,
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      angle: b.angle,
      va: b.va,
      w: b.w,
      h: b.h,
      r: b.r,
      mass: b.mass,
      rest: b.rest,
      fric: b.fric,
      tag: b.tag,
      color: b.color,
    }));
}

export function restoreBodies(world, snapshot) {
  world.bodies = world.bodies.filter((b) => b.stat);
  world.joints = [];
  world.particles = [];
  for (const s of snapshot) addBody(world, s);
}
