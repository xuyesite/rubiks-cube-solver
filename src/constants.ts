// Shared constants for the Rubik's Cube two-phase solver.
// Move indexing: move = face * 3 + power, faces in U,R,F,D,L,B order,
// power 0 = quarter turn, 1 = half turn, 2 = counter-quarter turn.

export const FACE_NAMES = ['U', 'R', 'F', 'D', 'L', 'B'];

export const MOVE_NAMES: string[] = [];
for (let f = 0; f < 6; f++) {
  for (let p = 0; p < 3; p++) {
    MOVE_NAMES.push(FACE_NAMES[f] + ['', '2', "'"][p]);
  }
}

/** Phase-2 moves (the subgroup G1 = <U,D,R2,L2,F2,B2>) as 18-move indices. */
export const P2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];

/** Inverse of an 18-move: quarter <-> counter-quarter, half stays. */
export function invertMove(m: number): number {
  const f = (m / 3) | 0;
  const p = m % 3;
  return f * 3 + (p === 1 ? 1 : 2 - p);
}

/**
 * Search pruning: never turn the same face twice in a row, and for opposite
 * faces (U/D, R/L, F/B) only allow them in one order (U before D, R before L,
 * F before B), because opposite face turns commute.
 */
export function isRedundantAxis(prevAxis: number, currAxis: number): boolean {
  if (prevAxis === currAxis) return true;
  if (prevAxis - currAxis === 3) return true;
  return false;
}

export const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];

/** Binomial coefficient C(n, k), 0 when out of range. */
export function cnk(n: number, k: number): number {
  if (k < 0 || k > n || n < 0) return 0;
  if (k > n - k) k = n - k;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

/**
 * URF 120-degree rotation move maps. R is the whole-cube rotation cycling
 * faces U -> R -> F -> U and D -> L -> B -> D. Conjugating a move by R^k
 * maps it through URF_MOVE_MAP[k]; the restore step for a cube conjugated
 * by R^k uses the same table (verified algebraically: R^-1 * U * R is the R
 * move, R * U * R^-1 is the F move, and the end-to-end checker confirms it).
 */
export const URF_MOVE_MAP: number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
  [3, 4, 5, 6, 7, 8, 0, 1, 2, 12, 13, 14, 15, 16, 17, 9, 10, 11],
  [6, 7, 8, 0, 1, 2, 3, 4, 5, 15, 16, 17, 9, 10, 11, 12, 13, 14],
];
