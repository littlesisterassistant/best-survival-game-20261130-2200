/** Drawing for Emberwild: sky, world, creatures and night light, all on one canvas. */

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.mjs';

const VIEW_W = 1280;
const VIEW_H = 800;
// The top strip of the screen is sky; the world is drawn below it.
const SKY_H = 150;

// Sky colours by phase of day.
const SKY = {
  day: ['#7ec3ee', '#cfeefb'],
  dusk: ['#e8906a', '#7a5a8f'],
  night: ['#0a1030', '#1d2a55'],
};

/** Where the sun or moon sits on its arc for a day fraction t (0 = 06:00, 1 = next 06:00). */
export function skyBody(dayT) {
  const isDay = dayT < 0.62;
  const span = isDay ? dayT / 0.62 : (dayT - 0.7) / 0.3;
  const a = Math.PI * (1 - Math.max(0, Math.min(1, span)));
  // The arc stays in the middle of the sky strip, clear of the HUD panels at the sides.
  const progress = (1 - Math.cos(a)) / 2;
  return {
    kind: isDay ? 'sun' : 'moon',
    x: VIEW_W * (0.25 + 0.5 * progress),
    y: 122 - Math.sin(a) * 48,
    hidden: isDay ? dayT > 0.62 : dayT < 0.7 || dayT > 1,
  };
}

/** Paint the sky, sun or moon and the stars. */
export function drawSky(ctx, phase, dayT, stars) {
  const [top, bottom] = SKY[phase];
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (phase === 'night') {
    ctx.fillStyle = '#ffffff';
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s.tw + dayT * 40));
      ctx.fillRect(s.x * VIEW_W, s.y * 160, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  const body = skyBody(dayT);
  if (!body.hidden) {
    if (body.kind === 'sun') {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(body.x, body.y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
      ctx.beginPath();
      ctx.arc(body.x, body.y, 52, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#e8ecf7';
      ctx.beginPath();
      ctx.arc(body.x, body.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9d2e8';
      ctx.beginPath();
      ctx.arc(body.x - 8, body.y - 5, 6, 0, Math.PI * 2);
      ctx.arc(body.x + 7, body.y + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Paint the ground inside the camera view. */
function drawGround(ctx, cam, phase) {
  const x0 = Math.max(0, Math.floor(cam.x / 80) * 80);
  const y0 = Math.max(0, Math.floor(cam.y / 80) * 80);
  const x1 = Math.min(WORLD_WIDTH, cam.x + VIEW_W);
  const y1 = Math.min(WORLD_HEIGHT, cam.y + VIEW_H);
  for (let y = y0; y < y1; y += 80) {
    for (let x = x0; x < x1; x += 80) {
      const odd = ((x / 80 + y / 80) | 0) % 2 === 0;
      ctx.fillStyle = phase === 'night' ? (odd ? '#2c4630' : '#2a4230') : (odd ? '#79b264' : '#74ad5f');
      ctx.fillRect(x - cam.x, y - cam.y + SKY_H, 80, 80);
    }
  }
  // The world's edge: a dark treeline border.
  ctx.strokeStyle = phase === 'night' ? '#1d2f22' : '#3d6b34';
  ctx.lineWidth = 26;
  ctx.strokeRect(13 - cam.x, 13 - cam.y + SKY_H, WORLD_WIDTH - 26, WORLD_HEIGHT - 26);
}

function drawTree(ctx, n, phase) {
  const shake = n.wobble > 0 ? Math.sin(n.wobbleT * 30) * 3 * n.wobble : 0;
  const x = n.x + shake;
  const y = n.y;
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(x - 4, y - 6, 8, 22);
  const green = phase === 'night' ? '#1e4d2a' : '#2e7d32';
  const dark = phase === 'night' ? '#173d21' : '#256b2a';
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.moveTo(x, y - 52);
  ctx.lineTo(x - 24, y - 8);
  ctx.lineTo(x + 24, y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x, y - 40);
  ctx.lineTo(x - 18, y - 4);
  ctx.lineTo(x + 18, y - 4);
  ctx.closePath();
  ctx.fill();
  if (n.gathers <= 0) {
    // A stump: this tree is spent.
    ctx.fillStyle = '#7a5a38';
    ctx.fillRect(x - 9, y - 4, 18, 8);
    ctx.fillStyle = '#a8845c';
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, n, phase) {
  ctx.fillStyle = phase === 'night' ? '#4a4d55' : '#8d929c';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y, 22, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = phase === 'night' ? '#5c6069' : '#a9adb6';
  ctx.beginPath();
  ctx.ellipse(n.x - 6, n.y - 5, 10, 6, -0.4, 0, Math.PI * 2);
  ctx.fill();
  if (n.gathers <= 0) {
    ctx.fillStyle = phase === 'night' ? '#3a3d44' : '#7c808a';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBush(ctx, n, phase) {
  ctx.fillStyle = phase === 'night' ? '#1d4a26' : '#3a8f3f';
  ctx.beginPath();
  ctx.arc(n.x - 10, n.y, 13, 0, Math.PI * 2);
  ctx.arc(n.x + 10, n.y, 13, 0, Math.PI * 2);
  ctx.arc(n.x, n.y - 9, 14, 0, Math.PI * 2);
  ctx.fill();
  if (n.gathers > 0) {
    ctx.fillStyle = '#e23b3b';
    for (let i = 0; i < n.gathers; i++) {
      ctx.beginPath();
      ctx.arc(n.x - 10 + i * 10, n.y - 4 + (i % 2) * 7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFire(ctx, s, time) {
  // Stone ring.
  ctx.fillStyle = '#8d929c';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 4);
  ctx.lineTo(s.x + 12, s.y - 4);
  ctx.moveTo(s.x - 12, s.y - 4);
  ctx.lineTo(s.x + 12, s.y + 4);
  ctx.stroke();
  // Flame, flickering with time.
  const f = 1 + Math.sin(time * 9 + s.x) * 0.12 + Math.sin(time * 23) * 0.06;
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 26 * f);
  ctx.quadraticCurveTo(s.x + 13, s.y - 6, s.x + 6, s.y + 4);
  ctx.quadraticCurveTo(s.x, s.y + 8, s.x - 6, s.y + 4);
  ctx.quadraticCurveTo(s.x - 13, s.y - 6, s.x, s.y - 26 * f);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 15 * f);
  ctx.quadraticCurveTo(s.x + 7, s.y - 2, s.x + 3, s.y + 4);
  ctx.quadraticCurveTo(s.x, s.y + 6, s.x - 3, s.y + 4);
  ctx.quadraticCurveTo(s.x - 7, s.y - 2, s.x, s.y - 15 * f);
  ctx.fill();
}

function drawShelter(ctx, s, phase) {
  // A lean-to: two posts, a slanted hide roof, a bedroll inside.
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(s.x - 34, s.y - 26, 6, 34);
  ctx.fillRect(s.x + 28, s.y - 26, 6, 34);
  ctx.fillStyle = phase === 'night' ? '#7a5a38' : '#a9804f';
  ctx.beginPath();
  ctx.moveTo(s.x - 42, s.y - 22);
  ctx.lineTo(s.x + 42, s.y - 22);
  ctx.lineTo(s.x + 30, s.y - 48);
  ctx.lineTo(s.x - 30, s.y - 48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x + i * 14 - 6, s.y - 48);
    ctx.lineTo(s.x + i * 14 + 6, s.y - 22);
    ctx.stroke();
  }
  ctx.fillStyle = '#b0413e';
  ctx.fillRect(s.x - 16, s.y - 6, 32, 8);
}

function drawWolf(ctx, w, phase) {
  const blink = w.hitT > 0 ? 0.5 + 0.5 * Math.sin(w.hitT * 40) : 1;
  ctx.globalAlpha = blink;
  ctx.fillStyle = phase === 'night' ? '#3a3f4d' : '#5a5f6e';
  // Body.
  ctx.beginPath();
  ctx.ellipse(w.x, w.y, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, turned toward the player.
  const hx = w.x + Math.cos(w.face) * 20;
  const hy = w.y + Math.sin(w.face) * 8;
  ctx.beginPath();
  ctx.arc(hx, hy, 10, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 7);
  ctx.lineTo(hx - 9, hy - 15);
  ctx.lineTo(hx - 1, hy - 9);
  ctx.moveTo(hx + 6, hy - 7);
  ctx.lineTo(hx + 9, hy - 15);
  ctx.lineTo(hx + 1, hy - 9);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = phase === 'night' ? '#3a3f4d' : '#5a5f6e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w.x - 20, w.y - 2);
  ctx.quadraticCurveTo(w.x - 32, w.y - 8, w.x - 30, w.y - 16);
  ctx.stroke();
  // Eyes: they glow at night.
  ctx.fillStyle = phase === 'night' ? '#ff4444' : '#1a1a1a';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(w.face) * 4 - 2, hy - 3, 2, 0, Math.PI * 2);
  ctx.arc(hx + Math.cos(w.face) * 4 + 3, hy - 3, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(time * 12) * 2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a hooded wanderer.
  ctx.fillStyle = '#c96a2e';
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8f4a1d';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 6 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  // Face, looking where the player faces.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 4, p.y - 6 + bob + Math.sin(p.face) * 3, 7, 0, Math.PI * 2);
  ctx.fill();
  // A walking stick.
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + 12, p.y + 10 + bob);
  ctx.lineTo(p.x + 16, p.y - 14 + bob);
  ctx.stroke();
  // Swing arc, while the player shoves.
  if (p.swingT > 0) {
    ctx.strokeStyle = 'rgba(255, 240, 180, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 52, p.face - 0.9, p.face + 0.9);
    ctx.stroke();
  }
}

/** Draw the whole scene for one frame. `state` is the game's live state (see main.mjs). */
export function drawScene(ctx, state, time) {
  const { cam, phase, dayT, stars } = state;
  drawSky(ctx, phase, dayT, stars);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, SKY_H, VIEW_W, VIEW_H - SKY_H);
  ctx.clip();
  drawGround(ctx, cam, phase);

  const world = state.world;
  for (const d of world.decor) {
    const sx = d.x - cam.x;
    const sy = d.y - cam.y + SKY_H;
    if (sx < -30 || sx > VIEW_W + 30 || sy < SKY_H - 20 || sy > VIEW_H + 30) continue;
    if (d.kind === 'grass') {
      ctx.strokeStyle = phase === 'night' ? '#2f5a34' : '#5da24a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 4, sy - 9 * d.s);
      ctx.moveTo(sx + 3, sy);
      ctx.lineTo(sx + 5, sy - 8 * d.s);
      ctx.stroke();
    } else {
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw in depth order: shelters and fires under creatures, nodes sorted by y.
  const drawables = [];
  for (const s of state.structures) drawables.push({ y: s.y, kind: s.kind, s });
  for (const n of world.nodes) drawables.push({ y: n.y, kind: 'node', n });
  for (const w of state.wolves) drawables.push({ y: w.y, kind: 'wolf', w });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) {
    const wx = d.s?.x ?? d.n?.x ?? d.w?.x;
    const wy = d.s?.y ?? d.n?.y ?? d.w?.y;
    const sx = wx - cam.x;
    const sy = wy - cam.y + SKY_H;
    if (sx < -80 || sx > VIEW_W + 80 || sy < SKY_H - 60 || sy > VIEW_H + 80) continue;
    if (d.kind === 'fire') drawFire(ctx, { x: sx, y: sy }, time);
    else if (d.kind === 'shelter') drawShelter(ctx, { x: sx, y: sy }, phase);
    else if (d.kind === 'wolf') drawWolf(ctx, { x: sx, y: sy, face: d.w.face, hitT: d.w.hitT }, phase);
    else if (d.n.type === 'tree') drawTree(ctx, { ...d.n, x: sx, y: sy }, phase);
    else if (d.n.type === 'rock') drawRock(ctx, { x: sx, y: sy, gathers: d.n.gathers }, phase);
    else drawBush(ctx, { x: sx, y: sy, gathers: d.n.gathers }, phase);
  }

  drawPlayer(ctx, { x: state.player.x - cam.x, y: state.player.y - cam.y + SKY_H, face: state.player.face, swingT: state.player.swingT, moving: state.player.moving }, time);
  ctx.restore();

  // Night darkness with light holes around the player and each campfire.
  if (phase !== 'day') {
    const dark = state.lightCanvas;
    const dctx = dark.getContext('2d');
    const alpha = phase === 'dusk' ? 0.45 : 0.82;
    dctx.clearRect(0, 0, VIEW_W, VIEW_H);
    dctx.fillStyle = `rgba(6, 10, 34, ${alpha})`;
    dctx.fillRect(0, 0, VIEW_W, VIEW_H);
    dctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = dctx.createRadialGradient(x, y, 8, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(x, y, r, 0, Math.PI * 2);
      dctx.fill();
    };
    hole(state.player.x - cam.x, state.player.y - cam.y + SKY_H, 150);
    for (const s of state.structures) {
      if (s.kind === 'fire') hole(s.x - cam.x, s.y - cam.y + SKY_H, 190);
      else hole(s.x - cam.x, s.y - cam.y + SKY_H, 85);
    }
    // Each wolf gets a small pool of moonlight, so the threat reads at night.
    for (const w of state.wolves) hole(w.x - cam.x, w.y - cam.y + SKY_H, 75);
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);

    // The wolves' eyes glow through the dark, so the threat is unmistakable.
    for (const w of state.wolves) {
      const sx = w.x - cam.x;
      const sy = w.y - cam.y + SKY_H;
      const ex = sx + Math.cos(w.face) * 24;
      const ey = sy + Math.sin(w.face) * 8 - 3;
      ctx.fillStyle = 'rgba(255, 68, 68, 0.3)';
      ctx.beginPath();
      ctx.arc(ex, ey, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff4444';
      ctx.beginPath();
      ctx.arc(ex - 3, ey, 2.5, 0, Math.PI * 2);
      ctx.arc(ex + 3, ey, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
