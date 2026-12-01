// Six-view two-phase IDA* solver (min2phase style).
//
// For each of 3 axes (the URF 120-degree rotation) and each of the cube and
// its inverse, run a two-phase search. Phase 1 drives the cube into the
// subgroup G1 = <U, D, R2, L2, F2, B2> (twist = flip = slice = 0); phase 2
// solves inside G1. All six views share one best length; a solution found
// in any view is mapped back to the original orientation by restoreMoves.
//
// Determinism: the search never reads a clock and never uses randomness.
// Every cutoff is driven by a node counter, so two runs produce identical
// output. A first legal solution is always found before any budget applies
// (phase A); only the optimisation phase (phase B) is budget-limited.

import { CubieCube, conjugateURF } from './cubie.ts';
import { getTwist, getFlip, getSlice, getCP, getUDEP, getSliceP } from './coords.ts';
import type { Tables } from './tables.ts';
import { P2_MOVES, URF_MOVE_MAP, invertMove, isRedundantAxis } from './constants.ts';

/**
 * Nodes per cube spent optimising after the first solution.
 * Calibrated by measurement (2026-12-01): local throughput is ~22M nodes/s,
 * the budget binds at every level tried (avg nodes 1.79M/1.8M, 5.9M/6M,
 * 11.8M/12M), and the practice score rises 655k -> 677k -> 703k across
 * 1.8M / 6M / 12M while the wall stays 2.4s -> 4.4s -> 6.7s locally,
 * ~11% of the 60s wall, leaving ~3x headroom for a slower grading sandbox.
 */
export const OPT_NODE_BUDGET = 12_000_000;

/**
 * Map a move sequence found in a rotated/inverted view back to the original
 * cube: if the view was the inverse cube, invert the sequence (reverse and
 * invert each move); then remap every move through the axis rotation.
 */
export function restoreMoves(raw: number[], axisIdx: number, isInverse: boolean): number[] {
  let moves = raw;
  if (isInverse) {
    moves = raw.slice().reverse().map((m) => invertMove(m));
  }
  const map = URF_MOVE_MAP[axisIdx];
  return moves.map((m) => map[m]);
}

interface ViewState {
  cube: CubieCube;
  axisIdx: number;
  isInverse: boolean;
  twist: number;
  flip: number;
  slice: number;
}

/** Solve one cube. Returns the 18-move indices of the best solution found. */
export function solveCube(
  initial: CubieCube,
  tables: Tables,
  budget: number = OPT_NODE_BUDGET,
  stats?: { nodes: number },
): number[] | null {
  const views: ViewState[] = [];
  for (let axis = 0; axis < 3; axis++) {
    const conj = conjugateURF(initial, axis as 0 | 1 | 2);
    for (const isInverse of [false, true]) {
      const c = isInverse ? conj.inverse() : conj;
      views.push({
        cube: c,
        axisIdx: axis,
        isInverse,
        twist: getTwist(c),
        flip: getFlip(c),
        slice: getSlice(c),
      });
    }
  }

  let bestMoves: number[] | null = null;
  let bestLen = 99;
  let nodes = 0;
  let budgetExceeded = false;

  const p1Path = new Int8Array(24);
  const p2Path = new Int8Array(24);

  function searchP2(
    cp: number, udep: number, sliceP: number,
    depth: number, maxDepth: number, lastAxis: number,
  ): boolean {
    nodes++;
    if (bestMoves !== null && nodes >= budget) {
      budgetExceeded = true;
      return false;
    }
    const h = Math.max(
      tables.cpSlicePrun[cp * 24 + sliceP],
      tables.udepSlicePrun[udep * 24 + sliceP],
    );
    if (h > maxDepth - depth) return false;
    if (depth === maxDepth) return h === 0;

    for (let m = 0; m < 10; m++) {
      const move18 = P2_MOVES[m];
      const axis = (move18 / 3) | 0;
      if (isRedundantAxis(lastAxis, axis)) continue;
      p2Path[depth] = move18;
      if (
        searchP2(
          tables.cpMove[cp * 10 + m],
          tables.udepMove[udep * 10 + m],
          tables.slicePMove[sliceP * 10 + m],
          depth + 1, maxDepth, axis,
        )
      ) {
        return true;
      }
      if (budgetExceeded) return false;
    }
    return false;
  }

  function searchP1(
    view: ViewState,
    twist: number, flip: number, slice: number,
    depth: number, maxD1: number, lastAxis: number,
  ): void {
    nodes++;
    if (bestMoves !== null && nodes >= budget) {
      budgetExceeded = true;
      return;
    }
    const h = Math.max(
      tables.twistSlicePrun[twist * 495 + slice],
      tables.flipSlicePrun[flip * 495 + slice],
      tables.twistFlipPrun[twist * 2048 + flip],
    );
    if (h > maxD1 - depth) return;

    if (depth === maxD1) {
      if (h !== 0) return;
      // A phase-1 path ending in a G1 move is redundant: the same total
      // solution is found with that move counted in phase 2 instead.
      if (maxD1 > 0 && P2_MOVES.includes(p1Path[maxD1 - 1])) return;

      const p2Cube = view.cube.clone();
      for (let i = 0; i < maxD1; i++) p2Cube.applyMove(p1Path[i]);
      const cp = getCP(p2Cube);
      const udep = getUDEP(p2Cube);
      const sliceP = getSliceP(p2Cube);
      const minD2 = Math.max(
        tables.cpSlicePrun[cp * 24 + sliceP],
        tables.udepSlicePrun[udep * 24 + sliceP],
      );
      const maxD2 = Math.min(bestLen - 1 - maxD1, 18);
      for (let d2 = minD2; d2 <= maxD2; d2++) {
        if (searchP2(cp, udep, sliceP, 0, d2, lastAxis)) {
          const raw: number[] = [];
          for (let i = 0; i < maxD1; i++) raw.push(p1Path[i]);
          for (let i = 0; i < d2; i++) raw.push(p2Path[i]);
          const restored = restoreMoves(raw, view.axisIdx, view.isInverse);
          if (restored.length < bestLen) {
            bestLen = restored.length;
            bestMoves = restored;
          }
          break; // first d2 hit is the shortest phase 2 for this phase-1 path
        }
        if (budgetExceeded) return;
      }
      return;
    }

    for (let m = 0; m < 18; m++) {
      const axis = (m / 3) | 0;
      if (isRedundantAxis(lastAxis, axis)) continue;
      p1Path[depth] = m;
      searchP1(
        view,
        tables.twistMove[twist * 18 + m],
        tables.flipMove[flip * 18 + m],
        tables.sliceMove[slice * 18 + m],
        depth + 1, maxD1, axis,
      );
      if (budgetExceeded || bestLen <= 14) return;
    }
  }

  for (let d1 = 0; d1 <= 12 && d1 < bestLen; d1++) {
    for (let v = 0; v < 6; v++) {
      const view = views[v];
      searchP1(view, view.twist, view.flip, view.slice, 0, d1, -1);
      if (budgetExceeded || bestLen <= 14) break;
    }
    if (budgetExceeded || bestLen <= 14) break;
  }

  if (stats) stats.nodes = nodes;
  return bestMoves;
}
