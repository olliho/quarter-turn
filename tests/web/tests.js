// The same tests run in the browser (tests/web/index.html) and in Node
// (node tests/web/run.mjs). `load` reads a file from tests/fixtures.
import * as E from "../../web/js/engine.js";
import { RuleSolver } from "../../web/js/rules.js";
import { PHASE_COUNT, mergeTurns, phasesDone, shortenRepeats, simplify, solveInPhases } from "../../web/js/solution.js";

export const tests = [];
export const test = (name, run) => tests.push({ name, run });
export function equal(actual, expected, what = "") {
  const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== b) throw new Error(`${what} expected ${b}, got ${a}`.slice(0, 400));
}
export const ok = (value, what) => { if (!value) throw new Error(what ?? "not true"); };
/** Repeatable random numbers (mulberry32). */
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const text = (state) => state.join("");
const from = (moves) => E.applyAll(E.solved(), moves);

test("four quarter turns do nothing", () => {
  for (const f of E.FACES) {
    ok(!E.isSolved(from([f])));
    ok(E.isSolved(from([f, f, f, f])));
    ok(E.isSolved(from([f, `${f}'`])));
    equal(from([`${f}2`]), from([f, f]));
  }
});

test("unknown moves are refused", () => {
  for (const m of ["", "X", "R3", "r", "RU", "R''", undefined]) {
    let refused = false;
    try { E.apply(E.solved(), m); } catch { refused = true; }
    ok(refused, `accepted ${m}`);
  }
});

test("scrambles waste no turn", () => {
  const random = seeded(1);
  for (let n = 0; n < 500; n++) {
    const faces = E.scramble(30, random).map((m) => m[0]);
    equal(faces.length, 30);
    faces.forEach((f, i) => {
      ok(f !== faces[i - 1], "same face twice");
      ok(!(E.OPPOSITE[f] === faces[i - 1] && f === faces[i - 2]), "R L R");
    });
  }
});

test("links: encode and decode", () => {
  const moves = E.scramble(40, seeded(2));
  equal(E.decode(E.encode(moves)), moves);
  equal(E.decode("RuF2"), ["R", "U'", "F2"]);
  for (const bad of ["Rx", "r2", "2R", "R22", "<b>"]) equal(E.decode(bad), null, bad);
});

test("every corner and edge shows colours of a real cube", () => {
  const random = seeded(3);
  // Stickers on the same piece, as sorted colours; 26 pieces in total.
  const pieces = (state) => {
    const map = {};
    E.STICKERS.forEach((s, i) => (map[s.piece] ??= []).push(state[i]));
    return Object.values(map).map((c) => c.sort().join("")).sort();
  };
  const real = pieces(E.solved());
  equal(real.length, 26);
  for (let n = 0; n < 200; n++) equal(pieces(from(E.scramble(25, random))), real);
});

test("savings keep the result", () => {
  const random = seeded(4);
  for (let n = 0; n < 300; n++) {
    const moves = E.scramble(30, random);
    for (let k = Math.floor(random() * 7); k > 0; k--) moves.push("R'", "D'", "R", "D");
    equal(from(simplify(moves)), from(moves));
  }
  equal(mergeTurns(["R", "L", "R'"]), ["L"]);
  equal(shortenRepeats(Array(5).fill(["R'", "D'", "R", "D"]).flat()), ["D'", "R'", "D", "R"]);
});

test("rules give the moves of the original Python solver", async (load) => {
  for (const [scramble, solution] of (await load("original_solutions.json")).cubes) {
    equal(E.encode(new RuleSolver(from(E.decode(scramble))).solve()), solution);
  }
});

test("1,000 cubes: same states and same solutions as Python, all solved", async (load) => {
  const { cubes } = await load("cubes.json");
  equal(cubes.length, 1000);
  for (const [scramble, state, solution] of cubes) {
    const cube = from(E.decode(scramble));
    equal(text(cube), state, scramble);
    const phases = solveInPhases(cube);
    equal(phases.map(E.encode).join("|"), solution, scramble);
    ok(E.isSolved(E.applyAll(cube, phases.flat())), `not solved: ${scramble}`);
  }
});

test("phases are reached one after the other", () => {
  const random = seeded(5);
  for (let n = 0; n < 50; n++) {
    let state = from(E.scramble(25, random));
    solveInPhases(state).forEach((moves, i) => {
      state = E.applyAll(state, moves);
      ok(phasesDone(state) >= Math.min(i + 1, PHASE_COUNT), `phase ${i}`);
    });
  }
  equal(phasesDone(E.solved()), PHASE_COUNT);
});
