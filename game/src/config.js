// Tumbleworks — world constants, palette and tool list.
// One job: every number the rest of the game agrees on lives here.

export const WORLD = {
  width: 1600,
  height: 900,
  groundY: 820, // top edge of the ground slab
  gravity: 980, // px / s^2, at the 1.0 slider setting
  meter: 14, // px per metre, used by the rover distance markers
  maxBodies: 140,
  maxParticles: 420,
};

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyBottom: '#dff3ff',
  hillFar: '#9ccb8e',
  hillNear: '#7fb069',
  ground: '#8a6b4f',
  groundTop: '#a8875f',
  wood: '#c98f4e',
  woodDark: '#a96f33',
  stone: '#9aa3ad',
  stoneDark: '#6f7a85',
  metal: '#7d8aa0',
  metalDark: '#57657a',
  rubber: '#2e3138',
  crown: '#f2c230',
  crownDark: '#c9971a',
  bomb: '#26262b',
  spring: '#e4572e',
  rope: '#d9c08a',
  fan: '#4da3d8',
  accent: '#e4572e',
  ink: '#22303c',
  panel: 'rgba(255,255,255,0.92)',
};

export const TOOLS = [
  { id: 'block', label: 'Block', key: '1', hint: 'drag to size' },
  { id: 'ball', label: 'Ball', key: '2', hint: 'click to drop' },
  { id: 'plank', label: 'Plank', key: '3', hint: 'drag to size' },
  { id: 'wheel', label: 'Wheel', key: '4', hint: 'click to drop' },
  { id: 'spring', label: 'Spring', key: '5', hint: 'drag body to body' },
  { id: 'rope', label: 'Rope', key: '6', hint: 'drag body to body' },
  { id: 'bomb', label: 'Bomb', key: '7', hint: 'click to plant' },
  { id: 'fan', label: 'Fan', key: '8', hint: 'click to place' },
  { id: 'grab', label: 'Grab', key: '9', hint: 'drag bodies' },
  { id: 'eraser', label: 'Eraser', key: '0', hint: 'click to remove' },
];

export const GOALS = {
  tower: { points: 500, label: 'Knock the Tower' },
  rover: { points: 0, label: 'Rover Launch' }, // distance-based, points = metres * 5
  free: { points: 0, label: 'Free Build' },
};
