// Rubik's Cube solver entry point.
//
// Reads every instance under $MAKEFUN_INPUT_DIR/<id>/cube.txt (a 54-letter
// Kociemba facelet string), solves it with a six-view two-phase search, and
// writes the move string to $MAKEFUN_OUTPUT_DIR/<id>/solution.txt.
//
// Strictly deterministic: no clocks, no randomness; every search cutoff is
// driven by a node counter, so two executions produce byte-identical output.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CubieCube } from './src/cubie.ts';
import { initTables } from './src/tables.ts';
import { solveCube, OPT_NODE_BUDGET } from './src/solver.ts';
import { MOVE_NAMES } from './src/constants.ts';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const tables = initTables();

for (const id of readdirSync(I).sort()) {
  const facelet = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = CubieCube.fromFacelets(facelet);
  if (cube === null) {
    console.error(`invalid cube.txt for ${id}`);
    mkdirSync(join(O, id), { recursive: true });
    writeFileSync(join(O, id, 'solution.txt'), '\n', 'utf8');
    continue;
  }
  const moves = solveCube(cube, tables, OPT_NODE_BUDGET);
  const solution = moves === null ? '' : moves.map((m) => MOVE_NAMES[m]).join(' ');
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), solution + '\n', 'utf8');
}
