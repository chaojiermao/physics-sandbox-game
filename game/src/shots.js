// Tumbleworks — the ?shot= scenes: each one sets up the yard, steps the
// physics a fixed number of frames with a fixed seed, and leaves the
// canvas ready for a screenshot. No randomness outside the seed.

import { WORLD } from './config.js';
import { mulberry32 } from './random.js';
import { makeWorld, stepWorld, wake } from './physics.js';
import { groundAndWalls, launchRamp, buildTower, buildRover, spawnPart, linkBodies } from './parts.js';
import { makeGoals, updateGoals, celebrateGoal } from './goals.js';

function freshYard(seed) {
  const rand = mulberry32(seed);
  const world = makeWorld();
  groundAndWalls(world);
  launchRamp(world);
  const tower = buildTower(world, rand);
  const rover = buildRover(world);
  const goals = makeGoals();
  return { world, tower, rover, goals, rand };
}

function settle(world, goals, tower, rover, frames) {
  for (let i = 0; i < frames; i++) {
    stepWorld(world, 1 / 60, {});
    updateGoals(goals, world, tower.crown, rover, world.time);
  }
}

export function applyShot(query) {
  const params = new URLSearchParams(query);
  const shot = params.get('shot') || 'start';
  const seed = Number(params.get('seed') || 1);
  const scene = freshYard(seed);
  const { world, tower, rover, goals } = scene;

  if (shot === 'start') {
    // Cover: the yard at rest — tower standing, rover on the ramp.
    settle(world, goals, tower, rover, 90);
  } else if (shot === 'play') {
    // Built parts in motion: a plank bridge, balls rolling, a spring.
    settle(world, goals, tower, rover, 60);
    const plank = spawnPart(world, 'plank', 700, 700, 260, 18);
    const ballA = spawnPart(world, 'ball', 640, 620, 44, 44);
    const ballB = spawnPart(world, 'ball', 760, 560, 44, 44);
    const wheel = spawnPart(world, 'wheel', 900, 700, 40, 40);
    if (plank && ballA) linkBodies(world, 'spring', plank, { x: 620, y: 700 }, ballA, { x: 640, y: 620 });
    void wheel;
    settle(world, goals, tower, rover, 75);
  } else if (shot === 'collapse') {
    // A bomb at the tower's base, mid-collapse with debris in the air.
    settle(world, goals, tower, rover, 60);
    const bomb = spawnPart(world, 'bomb', 320, WORLD.groundY - 60, 40, 40);
    if (bomb) {
      bomb.fuse = 0.01;
      stepWorld(world, 1 / 60, {});
    }
    settle(world, goals, tower, rover, 55);
    // The goal fires during the settle; re-raise the banner here so
    // it is still up when the screenshot is taken.
    if (goals.tower.done) {
      celebrateGoal(goals, 'TOWER DOWN!', 'The crown hit the ground — +500', world.time);
    }
  } else if (shot === 'flight') {
    // The rover airborne between the ramp and the landing slope.
    // Move the whole assembly — chassis AND wheels — so the rods
    // start satisfied; moving only the chassis would yank the
    // wheels off the ground and drag the flight backwards.
    settle(world, goals, tower, rover, 60);
    wake(rover.chassis);
    wake(rover.wheelL);
    wake(rover.wheelR);
    rover.chassis.x = 1330;
    rover.chassis.y = 660;
    rover.wheelL.x = 1298;
    rover.wheelL.y = 694;
    rover.wheelR.x = 1362;
    rover.wheelR.y = 694;
    rover.chassis.vx = 520;
    rover.chassis.vy = -260;
    rover.chassis.va = 0.4;
    rover.wheelL.vx = 520;
    rover.wheelL.vy = -260;
    rover.wheelR.vx = 520;
    rover.wheelR.vy = -260;
    settle(world, goals, tower, rover, 28);
  } else if (shot === 'end') {
    // The win: tower down, crown on the ground, banner and confetti.
    settle(world, goals, tower, rover, 60);
    const bomb = spawnPart(world, 'bomb', 320, WORLD.groundY - 60, 40, 40);
    if (bomb) {
      bomb.fuse = 0.01;
      stepWorld(world, 1 / 60, {});
    }
    settle(world, goals, tower, rover, 150);
    tower.crown.y = WORLD.groundY - 16;
    tower.crown.vx = 0;
    tower.crown.vy = 0;
    updateGoals(goals, world, tower.crown, rover, world.time);
    celebrateGoal(goals, 'TOWER DOWN!', 'The crown hit the ground — +500', world.time);
    for (let i = 0; i < 60; i++) {
      world.particles.push({
        x: 200 + mulberry32(seed + i)() * 500,
        y: 200 + mulberry32(seed + i * 3)() * 200,
        vx: (mulberry32(seed + i * 7)() - 0.5) * 120,
        vy: 40 + mulberry32(seed + i * 11)() * 80,
        life: 3,
        age: 0,
        size: 5 + mulberry32(seed + i * 5)() * 5,
        color: ['#ff9f1c', '#e4572e', '#ffd94d', '#4da3d8', '#7fb069'][i % 5],
      });
    }
  }
  return scene;
}
