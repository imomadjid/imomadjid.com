// Seeded randomness, so a draw repeats: the postmarks' designs survive reloads and server
// rendering, and a test's failing draw reproduces from its seed.

/** FNV-1a: a string's 32-bit hash, to seed a generator from a name. */
export function hash(text: string) {
  let value = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}

/** mulberry32: a small generator of uniform numbers in [0, 1), from a 32-bit seed. */
export function generator(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A source of uniform numbers in [0, 1), as `Math.random` is; tests pass a seeded one. */
export type Random = () => number

export function randomBetween(min: number, max: number, random: Random = Math.random) {
  return min + random() * (max - min)
}
