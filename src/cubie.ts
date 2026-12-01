// Cubie model of the 3x3x3 cube, written from the kit's cube specification
// (Kociemba facelet order U,R,F,D,L,B; corners URF,UFL,ULB,UBR,DFR,DLF,DBL,DRB;
// edges UR,UF,UL,UB,DR,DF,DL,DB,FR,FL,BL,BR).
//
// A cube is (cp, co, ep, eo). Multiplying a * b means "do a, then do b":
//   (a*b).cp[to] = a.cp[b.cp[to]], (a*b).co[to] = (a.co[b.cp[to]] + b.co[to]) % 3
// and likewise for edges with mod 2. A move string solves a scramble when
// scramble * solution = identity.

export const FACES = 'URFDLB';

export const SOLVED_FACELET =
  'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

// Corner positions: URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB.
// Edge positions: UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR.

export const CORNER_FACELET: number[][] = [
  [8, 9, 20], // URF: U9, R1, F3
  [6, 18, 38], // UFL: U7, F1, L3
  [0, 36, 47], // ULB: U1, L1, B3
  [2, 45, 11], // UBR: U3, B1, R3
  [29, 26, 15], // DFR: D3, F9, R7
  [27, 44, 24], // DLF: D1, L9, F7
  [33, 53, 42], // DBL: D7, B9, L7
  [35, 17, 51], // DRB: D9, R9, B7
];

export const EDGE_FACELET: number[][] = [
  [5, 10], // UR: U6, R2
  [7, 19], // UF: U8, F2
  [3, 37], // UL: U4, L2
  [1, 46], // UB: U2, B2
  [32, 16], // DR: D6, R8
  [28, 25], // DF: D2, F8
  [30, 43], // DL: D4, L8
  [34, 52], // DB: D8, B8
  [23, 12], // FR: F6, R4
  [21, 41], // FL: F4, L6
  [50, 39], // BL: B6, L4
  [48, 14], // BR: B4, R6
];

export const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** The six clockwise quarter turns as cubie cubes, in U,R,F,D,L,B order. */
const BASIC_DATA: { cp: number[]; co: number[]; ep: number[]; eo: number[] }[] = [
  { // U
    cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // R
    cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // F
    cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  },
  { // D
    cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // L
    cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // B
    cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
  },
];

export class CubieCube {
  cp: Int8Array;
  co: Int8Array;
  ep: Int8Array;
  eo: Int8Array;

  constructor() {
    this.cp = new Int8Array(8);
    this.co = new Int8Array(8);
    this.ep = new Int8Array(12);
    this.eo = new Int8Array(12);
    for (let i = 0; i < 8; i++) this.cp[i] = i;
    for (let i = 0; i < 12; i++) this.ep[i] = i;
  }

  clone(): CubieCube {
    const c = new CubieCube();
    c.cp.set(this.cp);
    c.co.set(this.co);
    c.ep.set(this.ep);
    c.eo.set(this.eo);
    return c;
  }

  /** this = this * b (do this, then do b). */
  multiply(b: CubieCube): void {
    const ncp = new Int8Array(8);
    const nco = new Int8Array(8);
    for (let i = 0; i < 8; i++) {
      ncp[i] = this.cp[b.cp[i]];
      nco[i] = (this.co[b.cp[i]] + b.co[i]) % 3;
    }
    const nep = new Int8Array(12);
    const neo = new Int8Array(12);
    for (let i = 0; i < 12; i++) {
      nep[i] = this.ep[b.ep[i]];
      neo[i] = (this.eo[b.ep[i]] + b.eo[i]) & 1;
    }
    this.cp = ncp;
    this.co = nco;
    this.ep = nep;
    this.eo = neo;
  }

  inverse(): CubieCube {
    const inv = new CubieCube();
    for (let i = 0; i < 8; i++) {
      inv.cp[this.cp[i]] = i;
      inv.co[this.cp[i]] = (3 - this.co[i]) % 3;
    }
    for (let i = 0; i < 12; i++) {
      inv.ep[this.ep[i]] = i;
      inv.eo[this.ep[i]] = this.eo[i];
    }
    return inv;
  }

  /** Apply 18-move m (face * 3 + power). */
  applyMove(m: number): void {
    const face = (m / 3) | 0;
    const times = (m % 3) + 1;
    const b = BASIC[face];
    for (let k = 0; k < times; k++) this.multiply(b);
  }

  isSolved(): boolean {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  toFacelets(): string {
    const out: string[] = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) {
      for (let n = 0; n < 3; n++) {
        out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNER_COLOR[this.cp[i]][n];
      }
    }
    for (let i = 0; i < 12; i++) {
      for (let n = 0; n < 2; n++) {
        out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGE_COLOR[this.ep[i]][n];
      }
    }
    return out.join('');
  }

  static fromFacelets(s: string): CubieCube | null {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new CubieCube();
    const seenC = new Set<number>();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
      const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
      const j = CORNER_COLOR.findIndex(
        (cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2,
      );
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j);
      c.cp[i] = j;
      c.co[i] = ori;
    }
    const seenE = new Set<number>();
    for (let i = 0; i < 12; i++) {
      const a = s[EDGE_FACELET[i][0]];
      const b = s[EDGE_FACELET[i][1]];
      let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
      let o = 0;
      if (j < 0) {
        j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
        o = 1;
      }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j);
      c.ep[i] = j;
      c.eo[i] = o;
    }
    if (c.toFacelets() !== s) return null;
    return c;
  }
}

export const BASIC: CubieCube[] = BASIC_DATA.map((d) => {
  const c = new CubieCube();
  c.cp.set(d.cp);
  c.co.set(d.co);
  c.ep.set(d.ep);
  c.eo.set(d.eo);
  return c;
});

export function cubesEqual(a: CubieCube, b: CubieCube): boolean {
  for (let i = 0; i < 8; i++) if (a.cp[i] !== b.cp[i] || a.co[i] !== b.co[i]) return false;
  for (let i = 0; i < 12; i++) if (a.ep[i] !== b.ep[i] || a.eo[i] !== b.eo[i]) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Whole-cube 120-degree rotation about the URF-DBL diagonal.
//
// Built from 3D geometry, not from a hardcoded table: every facelet has a 3D
// position and outward normal; the rotation maps (x, y, z) -> (y, z, x),
// which cycles faces U -> R -> F -> U and D -> L -> B -> D. The rotated
// cube's facelet string is then parsed back into a CubieCube.
// ---------------------------------------------------------------------------

type Vec3 = [number, number, number];

function faceletGeometry(face: number, r: number, c: number): { pos: Vec3; n: Vec3 } {
  switch (face) {
    case 0: // U, F at the bottom of the picture
      return { pos: [c - 1, 1, r - 1], n: [0, 1, 0] };
    case 1: // R, U up
      return { pos: [1, 1 - r, 1 - c], n: [1, 0, 0] };
    case 2: // F, U up
      return { pos: [c - 1, 1 - r, 1], n: [0, 0, 1] };
    case 3: // D, F at the top of the picture
      return { pos: [c - 1, -1, 1 - r], n: [0, -1, 0] };
    case 4: // L, U up
      return { pos: [-1, 1 - r, c - 1], n: [-1, 0, 0] };
    default: // B, U up
      return { pos: [1 - c, 1 - r, -1], n: [0, 0, -1] };
  }
}

const ROT_KEY = (pos: Vec3, n: Vec3): string =>
  `${pos[0]},${pos[1]},${pos[2]}|${n[0]},${n[1]},${n[2]}`;

let ROT_CACHE: { r: CubieCube; r2: CubieCube; rInv: CubieCube; r2Inv: CubieCube } | null = null;

/**
 * The rotation cube R (120 deg about URF-DBL) and its powers/inverses.
 *
 * A whole-cube rotation is NOT a facelet string (it moves the centres, which
 * a facelet string holds fixed), so R is built directly as a cubie cube from
 * the facelet permutation: the sticker at facelet i moves to facelet P[i];
 * the colour now at a position's facelet is the solved cube's colour at
 * P^-1 of that facelet, and the piece / orientation there follow from those
 * colours exactly as the facelet parser derives them.
 */
export function rotationCubes(): { r: CubieCube; r2: CubieCube; rInv: CubieCube; r2Inv: CubieCube } {
  if (ROT_CACHE) return ROT_CACHE;
  // Index each facelet by its (position, normal).
  const byKey = new Map<string, number>();
  const geos: { pos: Vec3; n: Vec3 }[] = [];
  for (let f = 0; f < 6; f++) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const g = faceletGeometry(f, r, c);
        const idx = f * 9 + r * 3 + c;
        geos.push(g);
        byKey.set(ROT_KEY(g.pos, g.n), idx);
      }
    }
  }
  const rot = (v: Vec3): Vec3 => [v[1], v[2], v[0]];
  // Sticker at facelet i moves to facelet P[i]; invP[j] is where j came from.
  const p: number[] = new Array(54);
  for (let i = 0; i < 54; i++) {
    const g = geos[i];
    const j = byKey.get(ROT_KEY(rot(g.pos), rot(g.n)));
    if (j === undefined) throw new Error('rotation geometry mismatch');
    p[i] = j;
  }
  const invP: number[] = new Array(54);
  for (let i = 0; i < 54; i++) invP[p[i]] = i;
  // Colour of the sticker now at facelet j: the solved cube's colour at invP[j].
  const colourAt = (j: number): string => FACES[(invP[j] / 9) | 0];

  const r = new CubieCube();
  for (let pos = 0; pos < 8; pos++) {
    const cols = [
      colourAt(CORNER_FACELET[pos][0]),
      colourAt(CORNER_FACELET[pos][1]),
      colourAt(CORNER_FACELET[pos][2]),
    ];
    let ori = 0;
    while (ori < 3 && cols[ori] !== 'U' && cols[ori] !== 'D') ori++;
    if (ori === 3) throw new Error('rotation corner has no U/D sticker');
    const j = CORNER_COLOR.findIndex(
      (cc) => cc[0] === cols[ori] && cc[1] === cols[(ori + 1) % 3] && cc[2] === cols[(ori + 2) % 3],
    );
    if (j < 0) throw new Error('rotation corner piece not found');
    r.cp[pos] = j;
    r.co[pos] = ori;
  }
  for (let pos = 0; pos < 12; pos++) {
    const a = colourAt(EDGE_FACELET[pos][0]);
    const b = colourAt(EDGE_FACELET[pos][1]);
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) {
      j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
      o = 1;
    }
    if (j < 0) throw new Error('rotation edge piece not found');
    r.ep[pos] = j;
    r.eo[pos] = o;
  }
  const r2 = r.clone();
  r2.multiply(r);
  const rInv = r.inverse();
  const r2Inv = r2.inverse();
  ROT_CACHE = { r, r2, rInv, r2Inv };
  return ROT_CACHE;
}

/** Conjugate cube by R^k: R^k * cube * R^-k. */
export function conjugateURF(cube: CubieCube, k: 0 | 1 | 2): CubieCube {
  if (k === 0) return cube.clone();
  const { r, r2, rInv, r2Inv } = rotationCubes();
  const rk = k === 1 ? r : r2;
  const rkInv = k === 1 ? rInv : r2Inv;
  const out = rk.clone();
  out.multiply(cube);
  out.multiply(rkInv);
  return out;
}
