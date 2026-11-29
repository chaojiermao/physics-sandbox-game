// Tumbleworks — the parts a player can place, and the two set pieces
// the yard starts with: the tower with its golden crown, and the rover
// on its launch ramp.

import { WORLD, PALETTE } from './config.js';
import { addBody, addJoint } from './physics.js';

export function groundAndWalls(world) {
  const g = WORLD.groundY;
  addBody(world, {
    kind: 'box', x: WORLD.width / 2, y: g + 40, w: WORLD.width + 400, h: 80,
    stat: true, color: PALETTE.ground, tag: 'ground',
  });
  addBody(world, { kind: 'box', x: -30, y: 450, w: 60, h: 900, stat: true, color: PALETTE.stone, tag: 'wall' });
  addBody(world, { kind: 'box', x: WORLD.width + 30, y: 450, w: 60, h: 900, stat: true, color: PALETTE.stone, tag: 'wall' });
  return g;
}

// A launch ramp on the right: a tilted slab the rover drives up.
export function launchRamp(world) {
  const ramp = addBody(world, {
    kind: 'box', x: 1290, y: 742, w: 320, h: 26, angle: -0.42,
    stat: true, color: PALETTE.metal, tag: 'ramp',
  });
  const lip = addBody(world, {
    kind: 'box', x: 1440, y: 690, w: 60, h: 18, angle: -0.42,
    stat: true, color: PALETTE.metalDark, tag: 'ramp',
  });
  return { ramp, lip };
}

// The tower: six storeys of blocks in three aligned columns, with a
// golden crown resting on top. Aligned columns keep every block on
// exactly one support, so the tower stands still until the player
// knocks it — a bridging layout rocks on this solver and falls alone.
export function buildTower(world, rand) {
  const baseX = 320;
  const gy = WORLD.groundY;
  const blocks = [];
  const rows = 6;
  for (let row = 0; row < rows; row++) {
    const y = gy - 23 - row * 46;
    for (let i = 0; i < 3; i++) {
      const x = baseX - 50 + i * 50;
      const b = addBody(world, {
        kind: 'box',
        x,
        y,
        w: 50,
        h: 46,
        angle: 0,
        mass: 2.2,
        rest: 0.08,
        fric: 0.7,
        color: row % 2 === 0 ? PALETTE.wood : PALETTE.stone,
        tag: 'tower',
      });
      blocks.push(b);
    }
  }
  const crown = addBody(world, {
    kind: 'circle',
    x: baseX,
    y: gy - 23 - (rows - 1) * 46 - 23 - 16,
    r: 16,
    mass: 0.6,
    rest: 0.35,
    fric: 0.4,
    color: PALETTE.crown,
    tag: 'crown',
  });
  // The tower is a set piece: spawn it asleep so it stands exactly
  // as built — a tall stack of resting bodies otherwise sags and
  // breathes forever on this solver. A real hit wakes it (impacts
  // over the wake threshold, blasts, or the eraser wake their
  // neighbours), and then it tumbles for real.
  for (const b of blocks) {
    b.sleep = true;
    b.sleepTimer = 1;
  }
  crown.sleep = true;
  crown.sleepTimer = 1;
  void rand;
  return { blocks, crown };
}

// The rover: a chassis box on two wheels, held by rod axles.
export function buildRover(world) {
  const gy = WORLD.groundY;
  const chassis = addBody(world, {
    kind: 'box', x: 1150, y: gy - 58, w: 110, h: 34,
    mass: 5, rest: 0.1, fric: 0.6, color: PALETTE.accent, tag: 'rover',
  });
  const wheelL = addBody(world, {
    kind: 'circle', x: 1118, y: gy - 24, r: 24,
    mass: 1.6, rest: 0.2, fric: 0.9, color: PALETTE.rubber, tag: 'wheel',
  });
  const wheelR = addBody(world, {
    kind: 'circle', x: 1182, y: gy - 24, r: 24,
    mass: 1.6, rest: 0.2, fric: 0.9, color: PALETTE.rubber, tag: 'wheel',
  });
  // Axles above the chassis centre: the body hangs below its axles
  // like a pendulum, so it stays level instead of tipping over.
  // Anchor and wheel share x, so the rest length is the vertical gap.
  const axle = 46;
  addJoint(world, { a: chassis, b: wheelL, ax: -32, ay: -12, bx: 0, by: 0, type: 'rod', rest: axle });
  addJoint(world, { a: chassis, b: wheelR, ax: 32, ay: -12, bx: 0, by: 0, type: 'rod', rest: axle });
  // Parked asleep, like the tower: it stays put until the player
  // drives it, grabs it, or something hits it.
  for (const b of [chassis, wheelL, wheelR]) {
    b.sleep = true;
    b.sleepTimer = 1;
  }
  return { chassis, wheelL, wheelR };
}

// Spawn one player part at (x, y); size comes from a drag (w, h).
export function spawnPart(world, tool, x, y, w, h) {
  const gy = WORLD.groundY;
  const cy = Math.min(y, gy - 20);
  switch (tool) {
    case 'block':
      return addBody(world, {
        kind: 'box', x, y: cy, w: Math.max(30, w), h: Math.max(30, h),
        mass: 2, rest: 0.15, fric: 0.65, color: PALETTE.wood, tag: 'part',
      });
    case 'ball':
      return addBody(world, {
        kind: 'circle', x, y: cy, r: Math.max(14, Math.min(60, (w || 40) / 2)),
        mass: 1.6, rest: 0.55, fric: 0.5, color: PALETTE.metal, tag: 'part',
      });
    case 'plank':
      return addBody(world, {
        kind: 'box', x, y: cy, w: Math.max(60, w), h: 18,
        mass: 1.4, rest: 0.15, fric: 0.6, color: PALETTE.woodDark, tag: 'part',
      });
    case 'wheel':
      return addBody(world, {
        kind: 'circle', x, y: cy, r: 26,
        mass: 1.8, rest: 0.3, fric: 0.95, color: PALETTE.rubber, tag: 'part',
      });
    case 'bomb':
      return addBody(world, {
        kind: 'circle', x, y: cy, r: 18,
        mass: 1.2, rest: 0.2, fric: 0.6, color: PALETTE.bomb, tag: 'bomb', fuse: 0.6,
      });
    case 'fan':
      return addBody(world, {
        kind: 'box', x, y: gy - 22, w: 64, h: 44,
        mass: 3, rest: 0.1, fric: 0.8, color: PALETTE.fan, tag: 'fan',
      });
    default:
      return null;
  }
}

// Link two bodies with a spring or a rope, anchored at the given points.
export function linkBodies(world, type, a, pa, b, pb) {
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  const toLocal = (body, p) => {
    const dx = p.x - body.x;
    const dy = p.y - body.y;
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  };
  const la = toLocal(a, pa);
  const lb = toLocal(b, pb);
  return addJoint(world, {
    a, b,
    ax: la.x, ay: la.y, bx: lb.x, by: lb.y,
    type,
    rest: type === 'rope' ? rest : rest,
    k: 9000,
    damp: 220,
    cap: 2600,
  });
}
