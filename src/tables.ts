// Move tables and pruning tables for the two-phase solver. Everything is
// generated at runtime from the cubie model, so the repository stays small
// (pure source, no binary tables).
//
// Move tables are built by construction: decode a coordinate to a cubie cube
// (identity elsewhere), apply the move, encode the result. Pruning tables
// are breadth-first distances in the (coordinate, coordinate) product space
// from the solved pair, which is a valid lower bound on the moves still
// needed in that phase.

import { CubieCube } from './cubie.ts';
import {
  getTwist, getFlip, getSlice, getCP, getUDEP, getSliceP,
  cubeFromTwist, cubeFromFlip, cubeFromSlice,
  cubeFromCP, cubeFromUDEP, cubeFromSliceP,
} from './coords.ts';
import { P2_MOVES } from './constants.ts';

export interface Tables {
  twistMove: Uint16Array; // 2187 * 18
  flipMove: Uint16Array; // 2048 * 18
  sliceMove: Uint16Array; // 495 * 18
  cpMove: Uint16Array; // 40320 * 10 (phase-2 moves)
  udepMove: Uint16Array; // 40320 * 10
  slicePMove: Uint8Array; // 24 * 10
  twistSlicePrun: Uint8Array; // 2187 * 495
  flipSlicePrun: Uint8Array; // 2048 * 495
  twistFlipPrun: Uint8Array; // 2187 * 2048 (phase-1 third bound)
  cpSlicePrun: Uint8Array; // 40320 * 24
  udepSlicePrun: Uint8Array; // 40320 * 24
}

/** Queue-based BFS distances in a product coordinate space. */
function buildPrunTable(
  sizeA: number,
  sizeB: number,
  moveA: Uint16Array | Uint8Array,
  moveB: Uint16Array | Uint8Array,
  numMoves: number,
): Uint8Array {
  const total = sizeA * sizeB;
  const table = new Uint8Array(total);
  table.fill(255);
  table[0] = 0;
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const idx = queue[head++];
    const d = table[idx];
    const a = (idx / sizeB) | 0;
    const b = idx - a * sizeB;
    const baseA = a * numMoves;
    const baseB = b * numMoves;
    for (let m = 0; m < numMoves; m++) {
      const next = moveA[baseA + m] * sizeB + moveB[baseB + m];
      if (table[next] === 255) {
        table[next] = d + 1;
        queue[tail++] = next;
      }
    }
  }
  return table;
}

export function initTables(): Tables {
  // --- Phase-1 move tables (18 moves) ---
  const twistMove = new Uint16Array(2187 * 18);
  for (let t = 0; t < 2187; t++) {
    for (let m = 0; m < 18; m++) {
      const c = cubeFromTwist(t);
      c.applyMove(m);
      twistMove[t * 18 + m] = getTwist(c);
    }
  }
  const flipMove = new Uint16Array(2048 * 18);
  for (let f = 0; f < 2048; f++) {
    for (let m = 0; m < 18; m++) {
      const c = cubeFromFlip(f);
      c.applyMove(m);
      flipMove[f * 18 + m] = getFlip(c);
    }
  }
  const sliceMove = new Uint16Array(495 * 18);
  for (let s = 0; s < 495; s++) {
    for (let m = 0; m < 18; m++) {
      const c = cubeFromSlice(s);
      c.applyMove(m);
      sliceMove[s * 18 + m] = getSlice(c);
    }
  }

  // --- Phase-2 move tables (10 moves) ---
  const cpMove = new Uint16Array(40320 * 10);
  for (let p = 0; p < 40320; p++) {
    for (let m = 0; m < 10; m++) {
      const c = cubeFromCP(p);
      c.applyMove(P2_MOVES[m]);
      cpMove[p * 10 + m] = getCP(c);
    }
  }
  const udepMove = new Uint16Array(40320 * 10);
  for (let p = 0; p < 40320; p++) {
    for (let m = 0; m < 10; m++) {
      const c = cubeFromUDEP(p);
      c.applyMove(P2_MOVES[m]);
      udepMove[p * 10 + m] = getUDEP(c);
    }
  }
  const slicePMove = new Uint8Array(24 * 10);
  for (let p = 0; p < 24; p++) {
    for (let m = 0; m < 10; m++) {
      const c = cubeFromSliceP(p);
      c.applyMove(P2_MOVES[m]);
      slicePMove[p * 10 + m] = getSliceP(c);
    }
  }

  // --- Pruning tables (BFS distances from solved) ---
  const twistSlicePrun = buildPrunTable(2187, 495, twistMove, sliceMove, 18);
  const flipSlicePrun = buildPrunTable(2048, 495, flipMove, sliceMove, 18);
  // Third phase-1 bound: (twist, flip) pair distance. It prunes phase 1
  // markedly better than the two slice tables alone, at ~4.5 MB and ~1 s
  // of one-time BFS build shared by all ten cubes.
  const twistFlipPrun = buildPrunTable(2187, 2048, twistMove, flipMove, 18);
  const cpSlicePrun = buildPrunTable(40320, 24, cpMove, slicePMove, 10);
  const udepSlicePrun = buildPrunTable(40320, 24, udepMove, slicePMove, 10);

  return {
    twistMove, flipMove, sliceMove,
    cpMove, udepMove, slicePMove,
    twistSlicePrun, flipSlicePrun, twistFlipPrun, cpSlicePrun, udepSlicePrun,
  };
}
