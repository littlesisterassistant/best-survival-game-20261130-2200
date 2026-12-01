/** Emberwild — survive the night. Game state, the loop, gathering, building, wolves.
 *  One day lasts 120 seconds: morning to dusk, then a night when the wolves come.
 *  Gather by day, build a fire and a shelter, eat berries, live to see dawn.
 */

import { generateWorld, growDawnNodes, nearestNode, clampToWorld } from './world.mjs';
import { makeInput } from './input.mjs';
import { drawScene } from './render.mjs';
import { seedFrom } from './random.mjs';

const DAY_SECONDS = 120;
const PLAYER_SPEED = 175;
const GATHER_REACH = 84;
const GATHER_COOLDOWN = 0.9;
const WOLF_SPEED = 148;
const FIRE_RADIUS = 150;
const SHELTER_RADIUS = 95;
const HUNGER_DRAIN = 100 / 300; // 100 hunger over 5 minutes
const FIRE_COST = { wood: 5, stone: 3 };
const SHELTER_COST = { wood: 8, stone: 4 };

const $ = (id) => document.getElementById(id);

/** Read the page's query: seed and the screenshot preset, if any. */
function readQuery() {
  const q = new URLSearchParams(location.search);
  return { seed: q.get('seed') ?? '1', shot: q.get('shot') ?? '' };
}

function freshState(seed) {
  const world = generateWorld(seed);
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({ x: Math.random(), y: Math.random(), tw: Math.random() * 6 });
  }
  return {
    seed,
    world,
    stars,
    day: 1,
    dayT: 0.04, // just after dawn
    phase: 'day',
    player: {
      x: world.spawn.x, y: world.spawn.y, face: -Math.PI / 2,
      hp: 100, hunger: 100, swingT: 0, swingCd: 0, moving: false,
    },
    inventory: { wood: 0, stone: 0, berry: 0 },
    structures: [],
    wolves: [],
    wolvesRepelled: 0,
    gathered: { wood: 0, stone: 0, berry: 0 },
    gatherCd: 0,
    toast: '',
    toastT: 0,
    gameOver: false,
    moveTarget: null,
    cam: { x: 0, y: 0 },
    lightCanvas: document.createElement('canvas'),
    shotMode: '',
    time: 0,
  };
}

/** The clock reading for a day fraction: 06:00 at t=0, 06:00 again at t=1. */
export function clockOf(dayT) {
  const minutes = Math.floor(360 + dayT * 1440) % 1440;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function phaseOf(dayT) {
  if (dayT < 0.58) return 'day';
  if (dayT < 0.7) return 'dusk';
  return 'night';
}

/** Set the scene for a screenshot preset. The game is frozen there. */
function applyShot(state, shot) {
  state.shotMode = shot;
  const p = state.player;
  if (shot === 'start') {
    state.dayT = 0.1;
    state.inventory = { wood: 2, stone: 1, berry: 1 };
    state.toast = 'Day 1 — gather wood and stone before dark';
    state.toastT = 99;
  } else if (shot === 'play') {
    state.day = 2;
    state.dayT = 0.8;
    state.phase = 'night';
    p.hp = 78;
    p.hunger = 55;
    state.inventory = { wood: 6, stone: 4, berry: 3 };
    const fx = p.x + 130;
    const fy = p.y + 40;
    state.structures.push({ kind: 'fire', x: fx, y: fy });
    state.structures.push({ kind: 'shelter', x: p.x - 150, y: p.y - 60 });
    state.wolves.push(
      { x: p.x + 320, y: p.y - 160, face: Math.atan2(p.y - (p.y - 160), p.x - (p.x + 320)), hp: 2, hitT: 0, attackCd: 0 },
      { x: p.x + 260, y: p.y + 220, face: Math.atan2(p.y - (p.y + 220), p.x - (p.x + 260)), hp: 2, hitT: 0, attackCd: 0 },
      { x: p.x - 300, y: p.y + 120, face: Math.atan2(p.y - (p.y + 120), p.x - (p.x - 300)), hp: 2, hitT: 0, attackCd: 0 },
    );
    state.toast = 'Night 2 — the wolves are here. Stay by the fire!';
    state.toastT = 99;
  } else if (shot === 'end') {
    state.day = 3;
    state.dayT = 0.85;
    state.phase = 'night';
    p.hp = 0;
    p.hunger = 12;
    state.inventory = { wood: 1, stone: 0, berry: 0 };
    state.gathered = { wood: 9, stone: 5, berry: 4 };
    state.wolvesRepelled = 2;
    state.structures.push({ kind: 'fire', x: p.x + 120, y: p.y + 60 });
    state.wolves.push(
      { x: p.x + 90, y: p.y - 80, face: Math.atan2(80, -90), hp: 2, hitT: 0, attackCd: 0 },
      { x: p.x - 110, y: p.y + 70, face: Math.atan2(-70, 110), hp: 2, hitT: 0, attackCd: 0 },
    );
    state.gameOver = true;
  }
  state.phase = phaseOf(state.dayT);
  if (shot === 'end') state.phase = 'night';
}

/** A line of help text under the game, for a moment. */
function say(state, text) {
  state.toast = text;
  state.toastT = 3.2;
}

function nearFire(state, x, y) {
  return state.structures.some((s) => s.kind === 'fire' && (s.x - x) ** 2 + (s.y - y) ** 2 < FIRE_RADIUS * FIRE_RADIUS);
}

function insideShelter(state, x, y) {
  return state.structures.some((s) => s.kind === 'shelter' && (s.x - x) ** 2 + (s.y - y) ** 2 < SHELTER_RADIUS * SHELTER_RADIUS);
}

function tryGather(state) {
  if (state.gatherCd > 0 || state.gameOver) return;
  const p = state.player;
  const node = nearestNode(state.world, p.x, p.y, GATHER_REACH);
  if (!node) {
    say(state, 'Move closer to a tree, rock or berry bush to gather');
    return;
  }
  state.gatherCd = GATHER_COOLDOWN;
  node.gathers -= 1;
  node.wobble = 1;
  node.wobbleT = 0;
  if (node.type === 'tree') {
    state.inventory.wood += 1;
    state.gathered.wood += 1;
    say(state, '+1 Wood' + (node.gathers <= 0 ? ' — the pine is spent' : ''));
  } else if (node.type === 'rock') {
    state.inventory.stone += 1;
    state.gathered.stone += 1;
    say(state, '+1 Stone' + (node.gathers <= 0 ? ' — the rock is bare' : ''));
  } else {
    state.inventory.berry += 1;
    state.gathered.berry += 1;
    say(state, '+1 Berry — press Q to eat one (+25 hunger)');
  }
}

function tryEat(state) {
  const p = state.player;
  if (state.gameOver) return;
  if (state.inventory.berry <= 0) {
    say(state, 'No berries — gather from a berry bush first');
    return;
  }
  if (p.hunger >= 100) {
    say(state, 'Already full — save the berries for the night');
    return;
  }
  state.inventory.berry -= 1;
  p.hunger = Math.min(100, p.hunger + 25);
  say(state, 'Ate a berry (+25 hunger)');
}

function tryBuild(state, kind) {
  const p = state.player;
  if (state.gameOver) return;
  const cost = kind === 'fire' ? FIRE_COST : SHELTER_COST;
  const name = kind === 'fire' ? 'Campfire' : 'Shelter';
  if (state.inventory.wood < cost.wood || state.inventory.stone < cost.stone) {
    say(state, `${name} needs ${cost.wood} wood and ${cost.stone} stone — you have ${state.inventory.wood} wood, ${state.inventory.stone} stone`);
    return;
  }
  if (state.structures.some((s) => s.kind === kind)) {
    say(state, `You already have a ${name.toLowerCase()} — one is enough`);
    return;
  }
  state.inventory.wood -= cost.wood;
  state.inventory.stone -= cost.stone;
  const bx = p.x + Math.cos(p.face) * 52;
  const by = p.y + Math.sin(p.face) * 52;
  const at = clampToWorld(bx, by, 50);
  state.structures.push({ kind, x: at.x, y: at.y });
  say(state, kind === 'fire'
    ? 'Campfire lit! Its light keeps the wolves back — stand near it to heal'
    : 'Shelter raised! Sleep the night inside it to slow your hunger');
}

function trySwing(state) {
  const p = state.player;
  if (state.gameOver || p.swingCd > 0) return;
  p.swingCd = 0.55;
  p.swingT = 0.22;
  let hitAny = false;
  for (const w of state.wolves) {
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 64) continue;
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - p.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.0) continue;
    w.hp -= 1;
    w.hitT = 0.3;
    const kb = 150;
    w.x += (dx / (d || 1)) * kb;
    w.y += (dy / (d || 1)) * kb;
    hitAny = true;
    if (w.hp <= 0) {
      state.wolvesRepelled += 1;
      state.inventory.berry += 1;
      say(state, 'Wolf driven off! It dropped a berry (+1)');
    }
  }
  if (!hitAny) say(state, 'Swung at the dark — no wolf in reach');
}

function spawnNightWolves(state) {
  const count = Math.min(1 + state.day, 5);
  for (let i = 0; i < count; i++) {
    const side = i % 4;
    const t = Math.random();
    let x;
    let y;
    if (side === 0) { x = 60 + t * (1600 - 120); y = 60; }
    else if (side === 1) { x = 60 + t * (1600 - 120); y = 1200 - 60; }
    else if (side === 2) { x = 60; y = 60 + t * (1200 - 120); }
    else { x = 1600 - 60; y = 60 + t * (1200 - 120); }
    state.wolves.push({ x, y, face: 0, hp: 2, hitT: 0, attackCd: 0 });
  }
  say(state, `Night ${state.day} — ${count} ${count === 1 ? 'wolf' : 'wolves'} come out of the dark!`);
}

function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.hitT > 0) w.hitT -= dt;
    if (w.attackCd > 0) w.attackCd -= dt;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    w.face = Math.atan2(dy, dx);
    // Wolves will not step into a campfire's light.
    const fire = state.structures.find((s) => s.kind === 'fire');
    let tx = p.x;
    let ty = p.y;
    if (fire) {
      const fdx = w.x - fire.x;
      const fdy = w.y - fire.y;
      const fd = Math.hypot(fdx, fdy);
      if (fd < FIRE_RADIUS + 30) {
        tx = fire.x + (fdx / (fd || 1)) * (FIRE_RADIUS + 30);
        ty = fire.y + (fdy / (fd || 1)) * (FIRE_RADIUS + 30);
      }
    }
    const tdx = tx - w.x;
    const tdy = ty - w.y;
    const td = Math.hypot(tdx, tdy);
    if (td > 30) {
      w.x += (tdx / td) * WOLF_SPEED * dt;
      w.y += (tdy / td) * WOLF_SPEED * dt;
    }
    if (d < 30 && w.attackCd <= 0) {
      w.attackCd = 1.0;
      p.hp -= 8;
      say(state, 'A wolf bites you! (-8 health)');
      if (p.hp <= 0) {
        p.hp = 0;
        state.gameOver = true;
      }
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
}

function updateHud(state) {
  const p = state.player;
  $('dayLabel').textContent = `Day ${state.day}`;
  const body = state.phase === 'night' ? '☾' : '☀';
  $('clockLabel').textContent = `${body} ${clockOf(state.dayT)} · ${state.phase === 'day' ? 'Daylight' : state.phase === 'dusk' ? 'Dusk' : 'Night'}`;
  $('healthFill').style.width = `${p.hp}%`;
  $('healthNum').textContent = `${Math.ceil(p.hp)}`;
  $('hungerFill').style.width = `${p.hunger}%`;
  $('hungerNum').textContent = `${Math.ceil(p.hunger)}`;
  $('invWood').textContent = state.inventory.wood;
  $('invStone').textContent = state.inventory.stone;
  $('invBerry').textContent = state.inventory.berry;
  $('invFire').textContent = state.structures.some((s) => s.kind === 'fire') ? '✓' : '—';
  $('invShelter').textContent = state.structures.some((s) => s.kind === 'shelter') ? '✓' : '—';
  $('buildFireBtn').disabled = state.inventory.wood < FIRE_COST.wood || state.inventory.stone < FIRE_COST.stone || state.structures.some((s) => s.kind === 'fire');
  $('buildShelterBtn').disabled = state.inventory.wood < SHELTER_COST.wood || state.inventory.stone < SHELTER_COST.stone || state.structures.some((s) => s.kind === 'shelter');
  $('toast').textContent = state.toastT > 0 ? state.toast : '';
  $('toast').style.opacity = state.toastT > 0 ? '1' : '0';
  const over = $('gameover');
  if (state.gameOver) {
    over.classList.remove('hidden');
    $('overDays').textContent = String(state.day);
    $('overPlural').textContent = state.day === 1 ? '' : 's';
    $('overWolves').textContent = String(state.wolvesRepelled);
    $('overGathered').textContent = String(state.gathered.wood + state.gathered.stone + state.gathered.berry);
  } else {
    over.classList.add('hidden');
  }
}

function restart(state) {
  const seed = state.seed;
  const shot = state.shotMode;
  const next = freshState(seed);
  next.lightCanvas = state.lightCanvas;
  Object.assign(state, next);
  if (shot) applyShot(state, shot);
  state.cam.x = Math.max(0, Math.min(1600 - 1280, state.player.x - 640));
  state.cam.y = Math.max(0, Math.min(1200 - 650, state.player.y - 325));
}

function step(state, input, dt) {
  const p = state.player;
  state.time += dt;
  if (state.gameOver) {
    if (input.wasPressed('restart')) restart(state);
    return;
  }
  if (state.toastT > 0) state.toastT -= dt;
  if (state.gatherCd > 0) state.gatherCd -= dt;
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.swingT > 0) p.swingT -= dt;
  for (const n of state.world.nodes) {
    if (n.wobble > 0) {
      n.wobbleT += dt;
      if (n.wobbleT > 0.5) n.wobble = 0;
    }
  }

  // The day turns.
  const prevPhase = state.phase;
  state.dayT += dt / DAY_SECONDS;
  if (state.dayT >= 1) {
    state.dayT -= 1;
    state.day += 1;
    growDawnNodes(state.world, state.seed, state.day);
    say(state, `Dawn of day ${state.day} — fresh trees and bushes have grown`);
  }
  state.phase = phaseOf(state.dayT);
  if (state.phase === 'night' && prevPhase !== 'night') spawnNightWolves(state);
  if (state.phase === 'day' && prevPhase === 'night') {
    state.wolves = [];
    say(state, `You survived night ${state.day - 1}! The wolves melt back into the trees.`);
  }

  // Hunger, and what slows or feeds it.
  let drain = HUNGER_DRAIN;
  if (state.phase === 'night' && insideShelter(state, p.x, p.y)) drain *= 0.5;
  p.hunger -= drain * dt;
  if (p.hunger <= 0) {
    p.hunger = 0;
    p.hp -= 2 * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      state.gameOver = true;
      say(state, 'Starved in the wild...');
    }
  }
  // Warmth heals: near a fire, or inside a shelter at night.
  if (nearFire(state, p.x, p.y)) p.hp = Math.min(100, p.hp + 1.5 * dt);
  if (state.phase === 'night' && insideShelter(state, p.x, p.y)) p.hp = Math.min(100, p.hp + 1 * dt);

  // Movement: keys, or a clicked point on the ground.
  const mv = input.moveVector();
  if (mv.x !== 0 || mv.y !== 0) state.moveTarget = null;
  if (state.moveTarget) {
    const dx = state.moveTarget.x - p.x;
    const dy = state.moveTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) state.moveTarget = null;
    else {
      mv.x = dx / d;
      mv.y = dy / d;
    }
  }
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    p.face = Math.atan2(mv.y, mv.x);
    const next = clampToWorld(p.x + mv.x * PLAYER_SPEED * dt, p.y + mv.y * PLAYER_SPEED * dt, 18);
    p.x = next.x;
    p.y = next.y;
  }

  // Mouse: click a near node to gather it, click the ground to walk there.
  // Screen y = world y - cam.y + 150 (the sky strip), so the inverse is -150.
  if (input.mouse.clicked) {
    const wx = state.cam.x + input.mouse.x;
    const wy = state.cam.y - 150 + input.mouse.y;
    const node = nearestNode(state.world, wx, wy, 60);
    if (node && Math.hypot(node.x - p.x, node.y - p.y) < GATHER_REACH) {
      tryGather(state);
    } else if (wx > 0 && wx < 1600 && wy > 0 && wy < 1200) {
      state.moveTarget = { x: wx, y: wy };
    }
  }

  if (input.wasPressed('gather')) tryGather(state);
  if (input.wasPressed('eat')) tryEat(state);
  if (input.wasPressed('swing')) trySwing(state);
  if (input.wasPressed('buildFire')) tryBuild(state, 'fire');
  if (input.wasPressed('buildShelter')) tryBuild(state, 'shelter');

  updateWolves(state, dt);

  // Camera follows the player, centred in the ground strip below the sky.
  state.cam.x = Math.max(0, Math.min(1600 - 1280, p.x - 640));
  state.cam.y = Math.max(0, Math.min(1200 - 650, p.y - 325));
}

export function startGame() {
  const { seed, shot } = readQuery();
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const state = freshState(seedFrom(seed));
  state.lightCanvas.width = 1280;
  state.lightCanvas.height = 800;
  const input = makeInput(canvas);
  if (shot) applyShot(state, shot);
  // Centre the camera on the player from the first frame (shot scenes never run step()).
  state.cam.x = Math.max(0, Math.min(1600 - 1280, state.player.x - 640));
  state.cam.y = Math.max(0, Math.min(1200 - 650, state.player.y - 325));

  $('buildFireBtn').addEventListener('click', () => tryBuild(state, 'fire'));
  $('buildShelterBtn').addEventListener('click', () => tryBuild(state, 'shelter'));
  $('restartBtn').addEventListener('click', () => restart(state));
  $('eatBtn').addEventListener('click', () => tryEat(state));

  // A small handle for playtesting: state, and a few honest cheats for tests.
  window.__emberwild = {
    state,
    debug: {
      setDayT(t) { state.dayT = t; }, // phase is recomputed by step(), so the dusk->night transition still fires
      setHunger(n) { state.player.hunger = n; },
      give(item, n) { state.inventory[item] += n; },
      hurt(n) { state.player.hp = Math.max(0, state.player.hp - n); if (state.player.hp === 0) state.gameOver = true; },
      spawnWolves(n) { for (let i = 0; i < n; i++) state.wolves.push({ x: state.player.x + 200 + i * 40, y: state.player.y - 100, face: 0, hp: 2, hitT: 0, attackCd: 0 }); },
      gatherAll() { for (const n of state.world.nodes) n.gathers = 0; },
    },
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.shotMode) step(state, input, dt);
    drawScene(ctx, state, state.shotMode ? 4.2 : state.time);
    updateHud(state);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

startGame();
