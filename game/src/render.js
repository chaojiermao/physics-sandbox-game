// Tumbleworks — everything the player sees: sky, yard, materials,
// joints, particles and goal banners, all drawn on one canvas.

import { WORLD, PALETTE } from './config.js';

function bodyPoint(b, lx, ly) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function speckle(seed) {
  // Deterministic pseudo-random in [0, 1) from an integer seed.
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawBox(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  ctx.fillStyle = b.color;
  ctx.fillRect(-hw, -hh, b.w, b.h);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw, -hh, b.w, b.h);
  if (b.color === PALETTE.wood || b.color === PALETTE.woodDark) {
    ctx.strokeStyle = 'rgba(120,70,20,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 4, 0);
    ctx.lineTo(hw - 4, 0);
    ctx.moveTo(0, -hh + 4);
    ctx.lineTo(0, hh - 4);
    ctx.stroke();
  } else if (b.color === PALETTE.stone) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 4; i++) {
      const sx = -hw + 8 + speckle(b.id * 7 + i) * (b.w - 16);
      const sy = -hh + 8 + speckle(b.id * 13 + i) * (b.h - 16);
      ctx.fillRect(sx, sy, 3, 3);
    }
  } else if (b.tag === 'fan') {
    ctx.fillStyle = '#2b6f96';
    ctx.fillRect(-hw + 6, -hh + 6, b.w - 12, b.h - 12);
    ctx.fillStyle = '#cfe8f5';
    const t = performance.now() / 240;
    for (let i = 0; i < 3; i++) {
      const a = t + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 14, a, a + 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#22303c';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.tag === 'rover') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-hw + 10, -hh + 6, 26, 12);
    ctx.fillStyle = '#22303c';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROVER', 0, 6);
  }
  ctx.restore();
}

function drawCircle(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.tag === 'crown') {
    ctx.rotate(Math.sin(performance.now() / 300) * 0.12);
    const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, b.r + 4);
    g.addColorStop(0, '#ffe98a');
    g.addColorStop(1, PALETTE.crownDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.crown;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const a2 = a + Math.PI / 5;
      ctx.lineTo(Math.cos(a) * (b.r + 5), Math.sin(a) * (b.r + 5));
      ctx.lineTo(Math.cos(a2) * (b.r - 2), Math.sin(a2) * (b.r - 2));
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(0, 1, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.tag === 'bomb') {
    ctx.fillStyle = PALETTE.bomb;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6b4f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -b.r);
    ctx.quadraticCurveTo(8, -b.r - 10, 14, -b.r - 8);
    ctx.stroke();
    const flick = 3 + Math.sin(performance.now() / 40) * 2;
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(14, -b.r - 8, flick, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.tag === 'wheel') {
    ctx.fillStyle = PALETTE.rubber;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#57657a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(b.angle);
    ctx.strokeStyle = '#c8d0da';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (b.r - 4), Math.sin(a) * (b.r - 4));
      ctx.stroke();
    }
    ctx.fillStyle = '#e8edf2';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const g = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
    g.addColorStop(0, '#aeb9c6');
    g.addColorStop(1, b.color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawJoint(ctx, j) {
  const a = bodyPoint(j.a, j.ax, j.ay);
  const b = bodyPoint(j.b, j.bx, j.by);
  if (j.type === 'spring') {
    ctx.strokeStyle = PALETTE.spring;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const segs = 8;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t + (i % 2 === 0 ? 0 : 7) * (i > 0 && i < segs ? 1 : 0);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (j.type === 'rope') {
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, Math.max(a.y, b.y) + 8, b.x, b.y);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#3c4a57';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#22303c';
  ctx.beginPath();
  ctx.arc(a.x, a.y, 3, 0, Math.PI * 2);
  ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWorld(ctx, world, goals, inputState, now) {
  const W = WORLD.width;
  const H = WORLD.height;
  const gy = WORLD.groundY;
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.65, PALETTE.skyBottom);
  sky.addColorStop(1, '#f6e8c8');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  // Sun and clouds.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1420, 110, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[260, 120, 1], [700, 80, 0.7], [1080, 160, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40 * s, cy + 8, 50 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, gy);
  ctx.quadraticCurveTo(400, gy - 120, 800, gy - 20);
  ctx.quadraticCurveTo(1200, gy - 110, W, gy - 30);
  ctx.lineTo(W, gy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, gy);
  ctx.quadraticCurveTo(300, gy - 55, 650, gy - 8);
  ctx.quadraticCurveTo(1050, gy - 70, W, gy - 12);
  ctx.lineTo(W, gy);
  ctx.closePath();
  ctx.fill();
  // Ground slab.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(-20, gy, W + 40, H - gy + 20);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(-20, gy, W + 40, 10);
  ctx.fillStyle = '#6f9e57';
  for (let x = 30; x < W; x += 90) {
    ctx.fillRect(x, gy - 6, 4, 7);
    ctx.fillRect(x + 8, gy - 4, 4, 5);
  }
  // Rover distance markers, every 10 m past the ramp lip.
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  for (let m = 0; m <= 90; m += 10) {
    const x = 1470 + m * WORLD.meter;
    if (x > W - 10) break;
    ctx.strokeStyle = 'rgba(34,48,60,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x, gy - 16);
    ctx.stroke();
    ctx.fillStyle = 'rgba(34,48,60,0.75)';
    ctx.fillText(`${m}m`, x, gy - 22);
  }
  // Zone labels.
  ctx.fillStyle = 'rgba(34,48,60,0.8)';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOWER', 320, gy - 330);
  ctx.fillText('RAMP', 1290, 640);
  // Joints under bodies.
  for (const j of world.joints) drawJoint(ctx, j);
  // Bodies.
  for (const b of world.bodies) {
    if (b.dead) continue;
    if (b.tag === 'ground' || b.tag === 'wall') continue;
    if (b.kind === 'box') drawBox(ctx, b);
    else drawCircle(ctx, b);
  }
  // Particles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  // Drag preview.
  if (inputState.down && (inputState.tool === 'block' || inputState.tool === 'plank')) {
    const x0 = Math.min(inputState.startX, inputState.curX);
    const y0 = Math.min(inputState.startY, inputState.curY);
    const w = Math.abs(inputState.curX - inputState.startX);
    const h = Math.abs(inputState.curY - inputState.startY);
    ctx.strokeStyle = 'rgba(34,48,60,0.7)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, Math.max(w, 4), Math.max(h, 4));
    ctx.setLineDash([]);
  }
  if (inputState.linkFrom) {
    ctx.strokeStyle = inputState.tool === 'spring' ? PALETTE.spring : PALETTE.rope;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(inputState.linkFrom.x, inputState.linkFrom.y);
    ctx.lineTo(inputState.curX, inputState.curY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (inputState.grabJoint) {
    ctx.strokeStyle = 'rgba(34,48,60,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(inputState.grabJoint.mouse.x, inputState.grabJoint.mouse.y);
    ctx.lineTo(inputState.grabbed.x, inputState.grabbed.y);
    ctx.stroke();
  }
  // Goal banner.
  if (goals.banner && now < goals.banner.until) {
    const cx = W / 2;
    ctx.save();
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = 'rgba(34,48,60,0.85)';
    const tw = 560;
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2, 150, tw, 96, 16);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(goals.banner.text, cx, 196);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText(goals.banner.sub, cx, 228);
    ctx.restore();
  }
  ctx.restore();
}
