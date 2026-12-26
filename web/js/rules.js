// The beginner's method as fixed rules. A line-by-line port of
// python/solver_heuristic.py: both must give exactly the same moves.
import { FACES, applyAll, isSolved } from "./engine.js";

const [U, D, F, B, L, R] = [0, 1, 2, 3, 4, 5];
const at = (face, row, col) => face * 9 + row * 3 + col;
const faceOf = (i) => Math.floor(i / 9);
const rowOf = (i) => Math.floor((i % 9) / 3);
const colOf = (i) => i % 3;
const SIDES = [F, R, B, L]; // clockwise, seen from above

export const EDGES = [
  [at(U, 2, 1), at(F, 0, 1)], [at(U, 1, 0), at(L, 0, 1)],
  [at(U, 0, 1), at(B, 0, 1)], [at(U, 1, 2), at(R, 0, 1)],
  [at(D, 0, 1), at(F, 2, 1)], [at(D, 1, 0), at(L, 2, 1)],
  [at(D, 2, 1), at(B, 2, 1)], [at(D, 1, 2), at(R, 2, 1)],
  [at(F, 1, 0), at(L, 1, 2)], [at(F, 1, 2), at(R, 1, 0)],
  [at(B, 1, 2), at(L, 1, 0)], [at(B, 1, 0), at(R, 1, 2)],
];
export const CORNERS = [
  [at(U, 2, 2), at(F, 0, 2), at(R, 0, 0)], [at(U, 0, 2), at(R, 0, 2), at(B, 0, 0)],
  [at(U, 0, 0), at(B, 0, 2), at(L, 0, 0)], [at(U, 2, 0), at(L, 0, 2), at(F, 0, 0)],
  [at(D, 0, 2), at(F, 2, 2), at(R, 2, 0)], [at(D, 2, 2), at(R, 2, 2), at(B, 2, 0)],
  [at(D, 2, 0), at(B, 2, 2), at(L, 2, 0)], [at(D, 0, 0), at(L, 2, 2), at(F, 2, 0)],
];
// Per layer: the four pieces in their normal order.
export const CROSS = [F, R, B, L];
export const CORNER_TARGETS = [[[U, F, R], "R"], [[U, R, B], "B"], [[U, B, L], "L"], [[U, L, F], "F"]];
export const MIDDLE = [[F, R], [R, B], [B, L], [L, F]];

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const prime = (face) => `${face}'`;

/** The goal of each phase: what must be true when it is done. */
export const GOALS = [
  (s) => CROSS.every((side, i) =>
    s[[at(U, 2, 1), at(U, 1, 2), at(U, 0, 1), at(U, 1, 0)][i]] === U && s[at(side, 0, 1)] === side),
  (s) => GOALS[0](s) && CORNERS.slice(0, 4).every((places) =>
    s[places[0]] === U && places.every((p) => s[p] === faceOf(p))),
  (s) => GOALS[1](s) && SIDES.every((side) =>
    s[at(side, 1, 0)] === side && s[at(side, 1, 2)] === side),
  (s) => [at(D, 0, 1), at(D, 1, 0), at(D, 1, 2), at(D, 2, 1)].every((p) => s[p] === D),
  (s) => s.slice(9, 18).every((colour) => colour === D),
  (s) => SIDES.every((side) => s[at(side, 2, 0)] === s[at(side, 2, 2)]),
  isSolved,
];

export class RuleSolver {
  constructor(state) {
    this.state = state;
    this.moves = [];
  }

  /** Runs one of the seven phases (0-6); the phases before it must be done. */
  solvePhase(phase, order = [0, 1, 2, 3]) {
    [
      () => order.forEach((i) => this.crossEdge(CROSS[i])),
      () => order.forEach((i) => this.corner(...CORNER_TARGETS[i])),
      () => order.forEach((i) => this.middleEdge(...MIDDLE[i])),
      () => this.yellowCross(),
      () => this.yellowFace(),
      () => this.lastCorners(),
      () => this.lastEdges(),
    ][phase]();
    if (!GOALS[phase](this.state)) throw new Error(`Phase ${phase} did not reach its goal`);
  }

  solve() {
    if (!isSolved(this.state)) for (let phase = 0; phase < 7; phase++) this.solvePhase(phase);
    return this.moves;
  }

  turn(...moves) {
    this.state = applyAll(this.state, moves);
    this.moves.push(...moves);
  }

  /** Places of an edge piece: first the sticker of colour a, then of b. */
  findEdge(a, b) {
    for (const [p, q] of EDGES) {
      if (this.state[p] === a && this.state[q] === b) return [p, q];
      if (this.state[p] === b && this.state[q] === a) return [q, p];
    }
    throw new Error("Edge not found: this is not a real cube");
  }

  findCorner(colours) {
    const places = CORNERS.find((c) => sameSet(c.map((p) => this.state[p]), colours));
    if (!places) throw new Error("Corner not found: this is not a real cube");
    return places;
  }

  // 1. White cross
  crossEdge(side) {
    const f = FACES[side];
    for (let n = 0; n < 20; n++) {
      const [w, c] = this.findEdge(U, side);
      if (faceOf(w) === U && faceOf(c) === side) return;

      if (faceOf(w) === U || (faceOf(w) !== D && rowOf(w) === 0)) {
        // In the top layer, but wrong: bring it down.
        const s = FACES[faceOf(w) === U ? faceOf(c) : faceOf(w)];
        this.turn(`${s}2`, "D", `${s}2`);
      } else if (faceOf(w) !== D && rowOf(w) === 1) {
        const s = FACES[faceOf(w)];
        if (colOf(w) === 2) this.turn(s, "D", prime(s));
        else this.turn(prime(s), "D", s);
      } else {
        // In the bottom layer: move below its place, then up.
        const now = faceOf(w) === D ? faceOf(c) : faceOf(w);
        const diff = (SIDES.indexOf(side) - SIDES.indexOf(now) + 4) % 4;
        if (diff) {
          this.turn(["", "D", "D2", "D'"][diff]);
        } else if (faceOf(w) === D) {
          this.turn(`${f}2`);
          return;
        } else {
          const r = FACES[SIDES[(SIDES.indexOf(side) + 1) % 4]];
          this.turn("D", r, prime(f), prime(r));
          return;
        }
      }
    }
  }

  // 2. White corners
  corner(colours, r) {
    const trick = () => this.turn(prime(r), "D'", r, "D");
    for (let n = 0; n < 20; n++) {
      const places = this.findCorner(colours);
      const faces = places.map(faceOf);
      if (sameSet(faces, colours)) {
        if (this.state[places.find((p) => faceOf(p) === U)] === U) return;
        trick();
      } else if (faces.includes(U)) {
        const wrong = CORNER_TARGETS.find(([slot]) => sameSet(slot, faces))[1];
        this.turn(prime(wrong), "D'", wrong);
      } else if (sameSet(faces.filter((x) => x !== D), colours.filter((x) => x !== U))) {
        trick();
      } else {
        this.turn("D");
      }
    }
  }

  // 3. Middle layer
  middleEdge(a, b) {
    for (let n = 0; n < 40; n++) {
      let [p, q] = this.findEdge(a, b);
      if (this.state[p] === faceOf(p) && this.state[q] === faceOf(q)) return;

      if (faceOf(p) !== D && faceOf(q) !== D) {
        this.insertEdge(faceOf(p), faceOf(q)); // wrong place: take it out
        continue;
      }
      let [down, side] = faceOf(p) === D ? [p, q] : [q, p];
      const sideColour = this.state[side];
      const downColour = this.state[down];
      for (let k = 0; k < 4 && faceOf(side) !== sideColour; k++) {
        this.turn("D");
        [p, q] = this.findEdge(a, b);
        [down, side] = faceOf(p) === D ? [p, q] : [q, p];
      }
      this.insertEdge(sideColour, downColour);
    }
  }

  insertEdge(front, neighbour) {
    const f = FACES[front];
    const s = FACES[neighbour];
    const isRight = SIDES[(SIDES.indexOf(front) + 1) % 4] === neighbour;
    if (isRight) this.turn("D'", prime(s), "D", s, "D", f, "D'", prime(f));
    else this.turn("D", s, "D'", prime(s), "D'", prime(f), "D", f);
  }

  // Phases 4-7 work on the yellow side. The well-known move sequences are
  // written for a cube with yellow on top, so U, F, B become D, B, F.
  turned(sequence, k = 0) {
    const sides = ["F", "R", "B", "L"];
    const flip = { U: "D", D: "U", F: "B", B: "F", L: "L", R: "R" };
    for (const move of sequence.split(" ")) {
      const i = sides.indexOf(move[0]);
      const face = i < 0 ? move[0] : sides[(i + k) % 4];
      this.turn(flip[face] + move.slice(1));
    }
  }

  // 4. Yellow cross
  yellowCross() {
    const sequence = "F R U R' U' F'";
    for (let n = 0; n < 20; n++) {
      const edges = [at(D, 2, 1), at(D, 1, 0), at(D, 0, 1), at(D, 1, 2)]
        .map((p) => this.state[p] === D);
      const done = [0, 1, 2, 3].filter((i) => edges[i]);
      if (done.length === 4) return;
      if (done.length === 2) {
        const [p, q] = done;
        if (q - p === 2) {
          if (p === 0) this.turned("U");
        } else {
          for (let k = 0; !sameSet([(p + k) % 4, (q + k) % 4], [1, 2]); k++) this.turned("U");
        }
      }
      this.turned(sequence);
    }
  }

  // 5. Yellow face
  yellowFace() {
    const corners = [at(D, 0, 0), at(D, 0, 2), at(D, 2, 0), at(D, 2, 2)];
    for (let n = 0; n < 100; n++) {
      const count = corners.filter((p) => this.state[p] === D).length;
      if (count === 4) return;
      const target = count === 1 ? at(D, 2, 0) : at(L, 2, 0);
      for (let k = 0; k < 4 && this.state[target] !== D; k++) this.turned("U");
      this.turned("R U R' U R U2 R'");
    }
  }

  // 6. Last corners
  lastCorners() {
    const pair = (side) => this.state[at(side, 2, 0)] === this.state[at(side, 2, 2)];
    for (let n = 0; n < 10 && !SIDES.every(pair); n++) {
      if (SIDES.some(pair)) for (let k = 0; k < 4 && !pair(F); k++) this.turned("U");
      this.turned("R' F R' B2 R F' R' B2 R2");
    }
  }

  // 7. Last edges
  lastEdges() {
    for (let k = 0; k < 4 && this.state[at(F, 2, 0)] !== F; k++) this.turned("U");
    for (let n = 0; n < 10 && !isSolved(this.state); n++) {
      const done = SIDES.find((side) =>
        this.state[at(side, 2, 0)] === this.state[at(side, 2, 1)]
        && this.state[at(side, 2, 1)] === this.state[at(side, 2, 2)]);
      this.turned("R U' R U R U R U' R' U' R2",
        done === undefined ? 0 : { [F]: 0, [R]: 3, [B]: 2, [L]: 1 }[done]);
    }
  }
}
