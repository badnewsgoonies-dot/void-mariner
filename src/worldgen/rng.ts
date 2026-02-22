/**
 * Seeded pseudo-random number generator using the mulberry32 algorithm.
 * Produces deterministic sequences of floats in [0, 1).
 */

/**
 * Creates a seeded PRNG function using the mulberry32 algorithm.
 * @param seed - The integer seed value
 * @returns A function that returns deterministic floats in [0, 1)
 */
export function createRng(seed: number): () => number {
  let state = seed | 0;
  return (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
