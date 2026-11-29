// Tumbleworks — bootstrap, the fixed-step loop, the HUD and the rover's
// drive controls. Played with mouse and keyboard, in the browser.

import { WORLD, TOOLS } from './config.js';
import { mulberry32 } from './random.js';
import { makeWorld, stepWorld, wake } from './physics.js';
import { groundAndWalls, launchRamp, buildTower, buildRover } from './parts.js';
import { makeGoals, updateGoals } from './goals.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { drawWorld } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const isShot = params.has('shot');

canvas.width = WORLD.width;
canvas.height = WORLD.height;

let scene;
if (isShot) {
  scene = applyShot(window.location.search);
} else {
  const rand = mulberry32(20261129);
  const world = makeWorld();
  groundAndWalls(world);
  launchRamp(world);
  const tower = buildTower(world, rand);
  const rover = buildRover(world);
  const goals = makeGoals();
  scene = { world, tower, rover, goals, rand };
}

const { world, goals } = scene;
let tower = scene.tower;
let rover = scene.rover;
const audio = makeAudio();
const undoStack = [];
let paused = false;
let gravityScale = 1;
// The flight shot is a frozen instant: the rover mid-air. If the
// loop kept stepping, it would land and roll away before the
// screenshot, so hold it still. The other shots keep running so
// debris settles and goals fire.
if (isShot && params.get('shot') === 'flight') {
  paused = true;
  document.getElementById('pause').textContent = '▶ Play';
}
let driving = 0; // -1 left, +1 right
let lastImpact = 0;

const input = makeInput(world, {
  onUndoPush(snapshot) {
    undoStack.push(snapshot);
    if (undoStack.length > 20) undoStack.shift();
  },
  onGrab() {
    audio.unlock();
    audio.click();
  },
  onRelease() {},
  onPlace(tool) {
    audio.pop();
    goals.free.placed++;
    refreshHud();
  },
  onLink(tool) {
    if (tool === 'spring') audio.boing();
    else audio.click();
  },
  onErase() {
    audio.click();
  },
  onTool(id) {
    document.querySelectorAll('.tool').forEach((el) => {
      el.classList.toggle('active', el.dataset.tool === id);
    });
    document.getElementById('hint').textContent =
      TOOLS.find((t) => t.id === id)?.hint || '';
  },
  onUndo() {
    refreshHud();
  },
});

// --- HUD ---
const scoreEl = document.getElementById('score');
const towerEl = document.getElementById('goal-tower');
const roverEl = document.getElementById('goal-rover');
const freeEl = document.getElementById('goal-free');

function refreshHud() {
  scoreEl.textContent = `Score ${goals.total}`;
  towerEl.textContent = goals.tower.done
    ? `Tower: DOWN +${goals.tower.points}`
    : 'Tower: crown still up';
  towerEl.classList.toggle('done', goals.tower.done);
  roverEl.textContent = `Rover: best ${goals.rover.best} m (+${goals.rover.points})`;
  freeEl.textContent = `Free Build: ${goals.free.placed} parts placed`;
}

document.querySelectorAll('.tool').forEach((el) => {
  el.addEventListener('click', () => input.setTool(el.dataset.tool));
});

document.getElementById('pause').addEventListener('click', () => {
  paused = !paused;
  document.getElementById('pause').textContent = paused ? '▶ Play' : '⏸ Pause';
});
document.getElementById('reset').addEventListener('click', () => resetYard());
document.getElementById('undo').addEventListener('click', () => {
  if (input.undo(undoStack)) refreshHud();
});
document.getElementById('sound').addEventListener('click', (e) => {
  const on = audio.toggle();
  e.target.textContent = on ? '🔊 Sound' : '🔇 Muted';
});
document.getElementById('gravity').addEventListener('input', (e) => {
  gravityScale = Number(e.target.value);
  document.getElementById('gravity-label').textContent = `Gravity ${gravityScale.toFixed(1)}×`;
});

function resetYard() {
  undoStack.length = 0;
  const rand = mulberry32(20261129 + Math.floor(Math.random() * 1000));
  world.bodies = [];
  world.joints = [];
  world.particles = [];
  world.nextId = 1;
  groundAndWalls(world);
  launchRamp(world);
  const t = buildTower(world, rand);
  const r = buildRover(world);
  tower = t;
  rover = r;
  goals.tower = { done: false, points: 0, label: goals.tower.label };
  goals.rover = { best: 0, points: 0, label: goals.rover.label };
  goals.free = { placed: 0, label: goals.free.label };
  goals.total = 0;
  goals.banner = null;
  refreshHud();
}

// --- Pointer and keyboard ---
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  canvas.setPointerCapture(e.pointerId);
  input.pointerDown(e, canvas);
});
canvas.addEventListener('pointermove', (e) => input.pointerMove(e, canvas));
canvas.addEventListener('pointerup', (e) => input.pointerUp(e, canvas));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.key === ' ') {
    e.preventDefault();
    paused = !paused;
    document.getElementById('pause').textContent = paused ? '▶ Play' : '⏸ Pause';
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') driving = 1;
  else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') driving = -1;
  else if (e.key === 'r' || e.key === 'R') resetYard();
  else if (e.key === 'u' || e.key === 'U') {
    if (input.undo(undoStack)) refreshHud();
  } else {
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) input.setTool(tool.id);
  }
});
window.addEventListener('keyup', (e) => {
  if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && driving === 1) driving = 0;
  if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && driving === -1) driving = 0;
});

// --- Grab: steer the grabbed body toward the pointer. ---
function applyGrab(dt) {
  const g = input.state.grabbed;
  const joint = input.state.grabJoint;
  if (!g || !joint) return;
  const tx = (joint.mouse.x - g.x) * 8;
  const ty = (joint.mouse.y - g.y) * 8;
  g.vx = g.vx * 0.6 + tx * 0.4;
  g.vy = g.vy * 0.6 + ty * 0.4;
  wake(g);
  void dt;
}

// --- Rover drive: spin the wheels while a key is held; friction
// with the ground turns spin into rolling. Capped so it can't run
// away. The rover parks asleep: driving wakes it, and a gyro torque
// keeps the chassis level while it rolls. Releasing the keys brakes
// the wheels so it stops where it is.
function applyDrive(dt) {
  if (!rover.wheelL || rover.wheelL.dead) return;
  if (driving !== 0) {
    wake(rover.chassis);
    wake(rover.wheelL);
    wake(rover.wheelR);
    for (const w of [rover.wheelL, rover.wheelR]) {
      w.va += driving * 0.35;
      if (w.va > 14) w.va = 14;
      if (w.va < -14) w.va = -14;
    }
  } else if (!rover.chassis.sleep) {
    for (const w of [rover.wheelL, rover.wheelR]) w.va *= 0.85;
  }
  if (!rover.chassis.sleep) {
    rover.chassis.va += (-rover.chassis.angle * 6 - rover.chassis.va * 3) * dt;
  }
}

// --- Main loop: fixed 1/60 s steps, render every frame. ---
let acc = 0;
let last = performance.now();
let chimePlayed = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!paused) {
    acc += dt;
    while (acc >= 1 / 60) {
      world.gravity = WORLD.gravity * gravityScale;
      applyGrab(1 / 60);
      applyDrive(1 / 60);
      stepWorld(world, 1 / 60, {
        onBoom() {
          audio.boom();
        },
        onImpact(a, b) {
          const v = Math.hypot(a.vx - b.vx, a.vy - b.vy);
          if (v > 320 && now - lastImpact > 120) {
            lastImpact = now;
            audio.thud(v / 300);
          }
        },
      });
      updateGoals(goals, world, tower.crown, rover, world.time);
      acc -= 1 / 60;
    }
  }
  if (goals.tower.done && !chimePlayed) {
    chimePlayed = true;
    audio.chime();
  }
  refreshHud();
  drawWorld(ctx, world, goals, input.state, world.time);
  requestAnimationFrame(frame);
}

refreshHud();
input.setTool('block');
requestAnimationFrame(frame);
