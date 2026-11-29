// Tumbleworks — the three goals and how they are scored.
// Goal 1: Knock the Tower — the golden crown reaches the ground: +500.
// Goal 2: Rover Launch — the rover's best flight distance, in metres.
// Goal 3: Free Build — no score, just the joy of building.

import { WORLD, GOALS } from './config.js';

export function makeGoals() {
  return {
    tower: { done: false, points: 0, label: GOALS.tower.label },
    rover: { best: 0, points: 0, label: GOALS.rover.label },
    free: { placed: 0, label: GOALS.free.label },
    total: 0,
    banner: null, // {text, sub, until}
  };
}

export function crownStartX() {
  return 320; // the tower's base x
}

export function updateGoals(goals, world, crown, rover, now) {
  // Tower: crown on the ground. The threshold is generous on purpose:
  // after a blast the crown usually lands on the rubble, a block or
  // two above the floor — it is clearly down from its perch, and
  // waiting for it to roll off the pile would leave the goal
  // unreachable in most real collapses.
  if (!goals.tower.done && crown && !crown.dead) {
    if (crown.y > WORLD.groundY - 70) {
      goals.tower.done = true;
      goals.tower.points = GOALS.tower.points;
      goals.total += GOALS.tower.points;
      goals.banner = {
        text: 'TOWER DOWN!',
        sub: `The crown hit the ground — +${GOALS.tower.points}`,
        until: now + 3.5,
      };
    }
  }
  // Rover: track the best distance past the ramp lip.
  if (rover && rover.chassis && !rover.chassis.dead) {
    const lipX = 1470;
    const dist = Math.max(0, Math.floor((rover.chassis.x - lipX) / WORLD.meter));
    if (dist > goals.rover.best) {
      goals.rover.best = dist;
      goals.rover.points = dist * 5;
      goals.total = goals.tower.points + goals.rover.points;
      if (dist >= 10 && dist % 10 === 0) {
        goals.banner = {
          text: `${dist} m!`,
          sub: 'New best rover flight',
          until: now + 2.2,
        };
      }
    }
  }
}

export function celebrateGoal(goals, text, sub, now) {
  goals.banner = { text, sub, until: now + 3.5 };
}
