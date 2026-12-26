// The trainer: every prepared cube fits its lesson, and the advice always
// leads to the goal in moves that a learner can find in any tutorial.
import * as E from "../../web/js/engine.js";
import { SIDES, frontAt, holding, thetaFor, toEngine, toLearner } from "../../web/js/hold.js";
import { ALONE, Drill, LESSONS, advise, intact, matters, missing, piecesFor, prepare, reached, stage } from "../../web/js/lessons.js";
import { equal, ok, seeded, test } from "./tests.js";

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test("holding: the letters fit a real cube in all eight positions", () => {
  for (const flipped of [false, true]) {
    for (const front of SIDES) {
      const hold = holding(flipped, front);
      equal(hold.U, flipped ? "D" : "U");
      equal(hold.F, front);
      equal(E.FACES.map((f) => hold[f]).sort(), [...E.FACES].sort());
      const axis = (letter) => E.AXIS[hold[letter]].map((v) => v + 0);
      equal(cross(axis("U"), axis("F")).map((v) => v + 0), axis("R"), "right is right");
      equal(axis("B"), axis("F").map((v) => 0 - v));
      equal(axis("L"), axis("R").map((v) => 0 - v));
      for (const m of ["R", "U'", "F2"]) equal(toLearner(toEngine(m, hold), hold), m);
    }
  }
});

test("holding: the camera shows the front that the letters mean", () => {
  // The same flip as in cube-view.js: half a turn about (1, 0, -1).
  const flip = ([x, y, z]) => [0 - z, 0 - y, 0 - x];
  for (const flipped of [false, true]) {
    for (const front of SIDES) {
      for (const from of [0.6, -9, 14]) {
        const theta = thetaFor(flipped, front, from);
        equal(frontAt(flipped, theta), front);
        ok(Math.abs(theta - from) <= Math.PI + 1e-9, "takes the short way");
        const look = [Math.sin(theta), 0, Math.cos(theta)];
        const seen = (letter) => {
          const a = E.AXIS[holding(flipped, front)[letter]];
          return (flipped ? flip(a) : a).reduce((s, v, i) => s + v * look[i], 0);
        };
        ok(seen("F") > 0.7 && seen("R") > 0.5, "front and right are visible");
      }
    }
  }
});

const KNOWN = [
  ["F2", "F2 D F2", "F D F'", "F' D F", "D R F' R'"],
  ["R' D' R D", "R' D' R"],
  ["U' L' U L U F U' F'", "U R U' R' U' F' U F"],
  ["F R U R' U' F'"],
  ["R U R' U R U2 R'"],
  ["R' F R' B2 R F' R' B2 R2"],
  ["R U' R U R U R U' R' U' R2"],
];

LESSONS.forEach(({ title, flipped }, lesson) => {
  test(`trainer: ${title.toLowerCase()}, 150 cubes`, () => {
    const random = seeded(500 + lesson);
    for (let n = 0; n < 150; n++) {
      const pieces = 1 + (n % 4);
      const drill = new Drill(lesson, prepare(lesson, pieces, random));
      ok(intact(drill.state, lesson) && !drill.done, "fits the lesson");
      if (lesson < 3) equal(missing(drill.state, lesson).length, pieces);
      let texts = 0;
      while (!drill.done) {
        const { moves, front, text, at } = drill.advice;
        ok(SIDES.includes(front) && text.length > 20 && !text.includes("undefined"), text);
        const shown = moves.map((m) => toLearner(m, holding(flipped, front))).join(" ");
        if (at === 0) {
          ok(KNOWN[lesson].includes(shown) || /^[UD]['2]?$/.test(shown), `${shown} is a known sequence`);
          ok(++texts < 60, "comes to an end");
        }
        drill.turn(moves[at]);
      }
      ok(reached(drill.state, lesson));
    }
  });
});

test("trainer: wrong turns are found and taken back", () => {
  const random = seeded(77);
  for (let n = 0; n < 140; n++) {
    const lesson = n % 7;
    const drill = new Drill(lesson, prepare(lesson, 2, random));
    for (let i = 0; i < 400 && !drill.done; i++) {
      const wrong = random() < 0.12;
      drill.turn(wrong ? E.scramble(1, random)[0] : drill.next);
    }
    while (!drill.done) drill.turn(drill.next);
    let count = drill.turns.length;
    while (drill.back()) count--;
    equal([count, drill.state], [0, drill.start]);
    ok(drill.next, "advice from the start again");
  }
});

test("trainer: a half turn in two parts, and undo inside a sequence", () => {
  const drill = new Drill(3, prepare(3, 4, seeded(5)));
  while (drill.advice.moves.length < 6) drill.turn(drill.next);
  const [first, second] = drill.advice.moves;
  drill.turn(first);
  equal([drill.advice.at, drill.next], [1, second]);
  drill.turn(E.invertMove(second)); // the wrong way round: a half turn is left
  equal(drill.next, `${second[0]}2`);
  drill.turn(second);
  equal(drill.next, second);
  drill.back();
  drill.back();
  equal(drill.advice.at, 1);
  while (!drill.done) drill.turn(drill.next);
});

test("trainer: learning goes from arrows to alone", () => {
  equal([{}, { guided: 1 }, { guided: 2 }, { guided: 2, alone: ALONE }].map(stage),
    ["arrows", "letters", "alone", "learned"]);
  equal([{}, { guided: 1 }, { guided: 2 }, { guided: 2, alone: 2 }, { guided: 2, alone: 3 }].map(piecesFor), [1, 1, 1, 3, 4]);
  ok(matters(0, ["U", "F"], "F") && !matters(0, ["D", "F"], "F"));
  ok(matters(3, ["D", "F"], "D") && !matters(3, ["D", "F"], "F"));
  ok(advise(E.solved(), 0).length === 0);
});
