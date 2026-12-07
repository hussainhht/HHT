export const starSeed = 4829104;
export const orbitTilt = -0.35;
export const memberCount = 24;
export const orbitRadius = 2.72;
export const memberLinks = [[0, 2], [3, 6], [8, 10], [12, 15], [17, 19], [21, 23]] as const;

export function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
