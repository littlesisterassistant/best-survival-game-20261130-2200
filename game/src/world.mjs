/** The world of Emberwild: its size, its resource nodes and its decoration.
 *  generate(seed) is a pure function — the same seed always grows the same world. */

import { makeRng, range, int, pick } from './random.mjs';

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 1200;
const MARGIN = 70;

// How many of each node a fresh world grows.
const COUNTS = { tree: 26, rock: 16, bush: 14, grass: 90, flower: 36 };

/** One resource node: a tree, a rock or a berry bush. */
export function makeNode(rng, type, x, y) {
  const base = { type, x, y, wobble: 0, wobbleT: 0 };
  if (type === 'tree') return { ...base, gathers: 3, maxGathers: 3, label: 'Pine' };
  if (type === 'rock') return { ...base, gathers: 2, maxGathers: 2, label: 'Rock' };
  return { ...base, gathers: 3, maxGathers: 3, label: 'Berry bush' };
}

/** Grow the whole world from a seed. */
export function generateWorld(seed) {
  const rng = makeRng(seed);
  const nodes = [];
  const decor = [];
  const placed = [];

  // Keep nodes apart and away from the centre clearing where the player starts.
  function freeSpot(minGap) {
    for (let tries = 0; tries < 60; tries++) {
      const x = range(rng, MARGIN, WORLD_WIDTH - MARGIN);
      const y = range(rng, MARGIN, WORLD_HEIGHT - MARGIN);
      const cx = x - WORLD_WIDTH / 2;
      const cy = y - WORLD_HEIGHT / 2;
      if (cx * cx + cy * cy < 110 * 110) continue;
      let ok = true;
      for (const p of placed) {
        const dx = p.x - x;
        const dy = p.y - y;
        if (dx * dx + dy * dy < minGap * minGap) {
          ok = false;
          break;
        }
      }
      if (ok) {
        placed.push({ x, y });
        return { x, y };
      }
    }
    return { x: range(rng, MARGIN, WORLD_WIDTH - MARGIN), y: range(rng, MARGIN, WORLD_HEIGHT - MARGIN) };
  }

  for (const type of ['tree', 'rock', 'bush']) {
    for (let i = 0; i < COUNTS[type]; i++) {
      const spot = freeSpot(56);
      nodes.push(makeNode(rng, type, spot.x, spot.y));
    }
  }
  for (let i = 0; i < COUNTS.grass; i++) {
    decor.push({ kind: 'grass', x: range(rng, 30, WORLD_WIDTH - 30), y: range(rng, 30, WORLD_HEIGHT - 30), s: range(rng, 0.7, 1.3) });
  }
  for (let i = 0; i < COUNTS.flower; i++) {
    decor.push({ kind: 'flower', x: range(rng, 30, WORLD_WIDTH - 30), y: range(rng, 30, WORLD_HEIGHT - 30), c: pick(rng, ['#e86a8a', '#f2c14e', '#c9a7eb']) });
  }

  // The player's start: the centre clearing.
  const spawn = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  return { nodes, decor, spawn, seed };
}

/** Grow a few fresh nodes at dawn, so a new day always has something to gather. */
export function growDawnNodes(world, seed, day) {
  const rng = makeRng((seed ^ Math.imul(day + 1, 2654435761)) >>> 0);
  const fresh = [];
  for (let i = 0; i < 4; i++) {
    const type = pick(rng, ['tree', 'tree', 'rock', 'bush']);
    const x = range(rng, MARGIN, WORLD_WIDTH - MARGIN);
    const y = range(rng, MARGIN, WORLD_HEIGHT - MARGIN);
    fresh.push(makeNode(rng, type, x, y));
  }
  world.nodes.push(...fresh);
  return fresh;
}

/** The nearest node with gathers left inside `reach` of a point, or null. */
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach * reach;
  for (const n of world.nodes) {
    if (n.gathers <= 0) continue;
    const dx = n.x - x;
    const dy = n.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/** Clamp a point inside the world. */
export function clampToWorld(x, y, radius) {
  return {
    x: Math.max(radius, Math.min(WORLD_WIDTH - radius, x)),
    y: Math.max(radius, Math.min(WORLD_HEIGHT - radius, y)),
  };
}
