// Kociemba coordinates for the two-phase solver. Every function is a pure
// function of the cubie cube; encode/decode pairs are exact inverses
// (verified by the self-test). Conventions:
//   twist:  base-3 digits of co[0..6] (co[7] is determined), 0..2186
//   flip:   base-2 bits of eo[0..10] (eo[11] is determined), 0..2047
//   slice:  colex combination index of the 4 middle-slice edges (FR,FL,BL,BR
//           = edges 8..11) among the 12 edge positions, 0..494; solved = 0
//   cp:     Lehmer code of the corner permutation, 0..40319
//   udep:   Lehmer code of ep[0..7] (the 8 UD-layer edges), 0..40319
//   sliceP: Lehmer code of ep[8..11] minus 8, 0..23

import { CubieCube } from './cubie.ts';
import { FACT, cnk } from './constants.ts';

const POW3 = [1, 3, 9, 27, 81, 243, 729];

export function getTwist(c: CubieCube): number {
  let t = 0;
  for (let i = 0; i < 7; i++) t += c.co[i] * POW3[6 - i];
  return t;
}

export function cubeFromTwist(t: number): CubieCube {
  const c = new CubieCube();
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const d = Math.floor(t / POW3[6 - i]) % 3;
    c.co[i] = d;
    sum += d;
  }
  c.co[7] = (3 - (sum % 3)) % 3;
  return c;
}

export function getFlip(c: CubieCube): number {
  let f = 0;
  for (let i = 0; i < 11; i++) f += c.eo[i] * (1 << (10 - i));
  return f;
}

export function cubeFromFlip(f: number): CubieCube {
  const c = new CubieCube();
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    const b = (f >> (10 - i)) & 1;
    c.eo[i] = b;
    sum += b;
  }
  c.eo[11] = sum & 1;
  return c;
}

export function getSlice(c: CubieCube): number {
  let a = 0;
  let x = 1;
  for (let j = 11; j >= 0; j--) {
    if (c.ep[j] >= 8) {
      a += cnk(11 - j, x);
      x++;
    }
  }
  return a;
}

export function cubeFromSlice(s: number): CubieCube {
  // Decode the colex rank: rank = C(a1,1) + C(a2,2) + C(a3,3) + C(a4,4)
  // with a1 < a2 < a3 < a4; slice-edge positions are p_i = 11 - a_{5-i}.
  const a: number[] = [0, 0, 0, 0];
  let rem = s;
  for (let k = 4; k >= 1; k--) {
    let n = 0;
    while (cnk(n + 1, k) <= rem) n++;
    a[k - 1] = n;
    rem -= cnk(n, k);
  }
  const pos: number[] = [11 - a[3], 11 - a[2], 11 - a[1], 11 - a[0]];
  const c = new CubieCube();
  const isSlicePos = new Array(12).fill(false);
  for (let i = 0; i < 4; i++) isSlicePos[pos[i]] = true;
  let sliceEdge = 8;
  let plainEdge = 0;
  for (let j = 0; j < 12; j++) {
    if (isSlicePos[j]) {
      c.ep[j] = sliceEdge;
      sliceEdge++;
    } else {
      c.ep[j] = plainEdge;
      plainEdge++;
    }
  }
  return c;
}

function lehmerEncode(perm: Int8Array, n: number): number {
  let p = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (perm[j] < perm[i]) smaller++;
    p += smaller * FACT[n - 1 - i];
  }
  return p;
}

function lehmerDecode(p: number, n: number): Int8Array {
  const used = new Array(n).fill(false);
  const perm = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const d = Math.floor(p / f);
    p %= f;
    let count = -1;
    for (let v = 0; v < n; v++) {
      if (!used[v]) {
        count++;
        if (count === d) {
          perm[i] = v;
          used[v] = true;
          break;
        }
      }
    }
  }
  return perm;
}

export function getCP(c: CubieCube): number {
  return lehmerEncode(c.cp, 8);
}

export function cubeFromCP(p: number): CubieCube {
  const c = new CubieCube();
  c.cp.set(lehmerDecode(p, 8));
  return c;
}

export function getUDEP(c: CubieCube): number {
  const sub = new Int8Array(8);
  for (let i = 0; i < 8; i++) sub[i] = c.ep[i];
  return lehmerEncode(sub, 8);
}

export function cubeFromUDEP(p: number): CubieCube {
  const c = new CubieCube();
  const sub = lehmerDecode(p, 8);
  for (let i = 0; i < 8; i++) c.ep[i] = sub[i];
  return c;
}

export function getSliceP(c: CubieCube): number {
  const sub = new Int8Array(4);
  for (let i = 0; i < 4; i++) sub[i] = c.ep[8 + i] - 8;
  return lehmerEncode(sub, 4);
}

export function cubeFromSliceP(p: number): CubieCube {
  const c = new CubieCube();
  const sub = lehmerDecode(p, 4);
  for (let i = 0; i < 4; i++) c.ep[8 + i] = sub[i] + 8;
  return c;
}
