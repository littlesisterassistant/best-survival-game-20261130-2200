/** Seeded random numbers for Emberwild: one small generator, one job. */

// mulberry32: a tiny deterministic generator. Same seed, same stream, every run.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** A whole number in [min, max] (both ends included). */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One item from an array. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** A stable numeric seed from any string (so ?seed=ember works like ?seed=7). */
export function seedFrom(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value >>> 0;
  const text = String(value ?? '1');
  const n = Number(text);
  if (Number.isFinite(n)) return n >>> 0;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
