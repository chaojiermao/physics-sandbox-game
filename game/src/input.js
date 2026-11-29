// Tumbleworks — mouse, touch and keyboard input.
// Tools place parts, link bodies, grab and drag them, or erase them.
// Every placement pushes an undo snapshot first.

import { WORLD } from './config.js';
import { spawnPart, linkBodies } from './parts.js';
import { serializeBodies, restoreBodies, wake } from './physics.js';

export function makeInput(world, hooks) {
  const state = {
    tool: 'block',
    down: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    grabbed: null,
    grabJoint: null,
    linkFrom: null, // {body, x, y} while aiming a spring/rope
    hover: null,
  };

  function toWorld(e, canvas) {
    const r = canvas.getBoundingClientRect();
    const sx = WORLD.width / r.width;
    const sy = WORLD.height / r.height;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
  }

  function bodyAt(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const b of world.bodies) {
      if (b.stat || b.dead) continue;
      let d;
      if (b.kind === 'circle') d = Math.hypot(x - b.x, y - b.y) - b.r;
      else {
        const c = Math.cos(-b.angle);
        const s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        d = Math.max(Math.abs(lx) - b.w / 2, Math.abs(ly) - b.h / 2);
      }
      if (d < 12 && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    return best;
  }

  function pushUndo() {
    hooks.onUndoPush(serializeBodies(world));
  }

  function pointerDown(e, canvas) {
    const p = toWorld(e, canvas);
    state.down = true;
    state.startX = p.x;
    state.startY = p.y;
    state.curX = p.x;
    state.curY = p.y;
    const tool = state.tool;
    if (tool === 'grab') {
      const b = bodyAt(p.x, p.y);
      if (b) {
        state.grabbed = b;
        wake(b);
        state.grabJoint = { mouse: p };
        hooks.onGrab(b);
      }
      return;
    }
    if (tool === 'spring' || tool === 'rope') {
      const b = bodyAt(p.x, p.y);
      if (b) state.linkFrom = { body: b, x: p.x, y: p.y };
      return;
    }
    if (tool === 'eraser') {
      const b = bodyAt(p.x, p.y);
      if (b && b.tag !== 'crown') {
        pushUndo();
        b.dead = true;
        // Wake the neighbours: a sleeping body above the removed one
        // must fall instead of floating on nothing.
        for (const other of world.bodies) {
          if (!other.stat && !other.dead && Math.hypot(other.x - b.x, other.y - b.y) < 260) {
            wake(other);
          }
        }
        hooks.onErase(b);
      }
      return;
    }
    // Placement tools wait for pointerup (drag to size for block/plank).
  }

  function pointerMove(e, canvas) {
    const p = toWorld(e, canvas);
    state.curX = p.x;
    state.curY = p.y;
    state.hover = bodyAt(p.x, p.y);
    if (state.grabbed && state.grabJoint) {
      state.grabJoint.mouse = p;
    }
  }

  function pointerUp(e, canvas) {
    const p = toWorld(e, canvas);
    state.down = false;
    if (state.grabbed) {
      state.grabbed = null;
      state.grabJoint = null;
      hooks.onRelease();
      return;
    }
    if (state.linkFrom) {
      const target = bodyAt(p.x, p.y);
      if (target && target !== state.linkFrom.body) {
        pushUndo();
        linkBodies(world, state.tool, state.linkFrom.body, state.linkFrom, target, p);
        hooks.onLink(state.tool);
      }
      state.linkFrom = null;
      return;
    }
    const tool = state.tool;
    if (tool === 'block' || tool === 'plank' || tool === 'ball') {
      const w = Math.abs(p.x - state.startX);
      const h = Math.abs(p.y - state.startY);
      if (w < 8 && h < 8 && tool !== 'ball') return; // accidental click, no part
      pushUndo();
      const part = spawnPart(world, tool, (p.x + state.startX) / 2, (p.y + state.startY) / 2, w || 40, h || 40);
      if (part) hooks.onPlace(tool, part);
      return;
    }
    if (tool === 'wheel' || tool === 'bomb' || tool === 'fan') {
      pushUndo();
      const part = spawnPart(world, tool, p.x, p.y, 40, 40);
      if (part) hooks.onPlace(tool, part);
    }
  }

  function setTool(id) {
    state.tool = id;
    state.linkFrom = null;
    hooks.onTool(id);
  }

  function undo(stack) {
    if (stack.length === 0) return false;
    restoreBodies(world, stack.pop());
    hooks.onUndo();
    return true;
  }

  return { state, pointerDown, pointerMove, pointerUp, setTool, undo, bodyAt };
}
