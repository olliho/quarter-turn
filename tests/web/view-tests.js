// The 3D view must always show what the engine says.
import * as E from "../../web/js/engine.js";
import { Game } from "../../web/js/game.js";
import { Pieces, turnAngle } from "../../web/js/pieces.js";
import { equal, ok, seeded, test } from "./tests.js";

test("view: colours on the pieces equal the engine after every turn", () => {
  const random = seeded(11);
  for (let n = 0; n < 40; n++) {
    const pieces = new Pieces();
    equal(pieces.all.length, 26);
    let state = E.solved();
    for (const move of E.scramble(25, random)) {
      pieces.turn(move);
      state = E.apply(state, move);
      equal(pieces.colours(), state, move);
    }
  }
});

test("view: each of the 18 animations ends where the engine says", () => {
  const before = E.scramble(25, seeded(12));
  for (const face of E.FACES) {
    for (const move of [face, `${face}'`, `${face}2`]) {
      const pieces = new Pieces();
      before.forEach((m) => pieces.turn(m));
      pieces.begin(move[0]);
      for (let i = 0; i <= 10; i++) pieces.pose((turnAngle(move) * i) / 10);
      equal(pieces.colours(), E.applyAll(E.solved(), [...before, move]), move);
      ok(Math.abs(turnAngle(move)) <= Math.PI, "takes the short way");
    }
  }
});

const newGame = (seed) => new Game(E.scramble(20, seeded(seed)));

test("game: undo and redo", () => {
  const game = newGame(21);
  const start = game.state;
  ["R", "U'", "F2"].forEach((m) => game.turn(m));
  const end = game.state;
  equal([game.back(), game.back(), game.back(), game.back()], ["F2", "U", "R'", null]);
  equal(game.state, start);
  equal([game.forward(), game.forward(), game.forward(), game.forward()], ["R", "U'", "F2", null]);
  equal(game.state, end);
  game.back();
  game.turn("L");
  equal(game.movesDone, ["R", "U'", "L"], "a new turn replaces the undone one");
  equal(game.timeline.length, 3);
});

test("game: the plan leads to a solved cube", () => {
  for (let seed = 0; seed < 30; seed++) {
    const game = newGame(100 + seed);
    game.turn("R");
    game.plan();
    ok(game.planned && !game.solved);
    let last = 0;
    while (game.forward()) {
      ok(game.phase >= last, "phases go forward");
      last = game.phase;
    }
    ok(game.solved);
    ok(game.progress().every((p) => p.share === 1));
  }
});

test("game: turns that fit the plan keep it, others end it", () => {
  const game = newGame(31);
  game.plan();
  for (let n = 0; n < 60; n++) {
    // Turn the right face, but not always as far as the plan says.
    game.turn(game.next[0] + ["", "'", "2"][n % 3]);
    ok(game.planned);
  }
  while (game.forward());
  ok(game.solved, "the rest of the plan still fits");
  game.jump(5);
  const wrong = E.FACES.find((f) => f !== game.next[0]);
  game.turn(wrong);
  ok(!game.planned);
  equal(game.timeline.length, 6);
  game.jump(0);
  equal(game.state, game.start);
});
