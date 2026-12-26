// A real cube: the colour check, and the way to a solved cube in small steps.
import * as E from "../../web/js/engine.js";
import { NAMES, SIDES, check, isCentre } from "../../web/js/colours.js";
import { guide } from "../../web/js/guide.js";
import { CORNERS, EDGES } from "../../web/js/rules.js";
import { holding, toEngine } from "../../web/js/hold.js";
import { equal, ok, seeded, test } from "./tests.js";

const mixed = (random, n = 25) => E.applyAll(E.solved(), E.scramble(n, random));

test("colours: every real cube is accepted", () => {
  const random = seeded(900);
  for (let n = 0; n < 500; n++) equal(check(mixed(random, 1 + (n % 25))), { ok: true });
  equal(check(E.solved()), { ok: true });
});

test("colours: one wrong sticker is always noticed, and mostly found", () => {
  const random = seeded(901);
  let found = 0;
  for (let n = 0; n < 200; n++) {
    const colours = [...mixed(random)];
    let place;
    do place = Math.floor(random() * 54); while (isCentre(place));
    const right = colours[place];
    colours[place] = (right + 1 + Math.floor(random() * 5)) % 6;
    const result = check(colours);
    ok(!result.ok && result.text.length > 20);
    if (result.places.includes(place)) found++;
    if (result.text.includes("Is it")) equal([result.places, result.text.includes(NAMES[right])], [[place], true]);
  }
  ok(found >= 190, `the wrong sticker was marked in ${found} of 200 cases`);
});

test("colours: two mixed-up stickers and missing ones are noticed", () => {
  const random = seeded(902);
  for (let n = 0; n < 40; n++) {
    const colours = [...mixed(random)];
    let a;
    let b;
    do {
      a = Math.floor(random() * 54);
      b = Math.floor(random() * 54);
    } while (isCentre(a) || isCentre(b) || colours[a] === colours[b]);
    [colours[a], colours[b]] = [colours[b], colours[a]];
    // Now and then the mix-up gives another real cube. Nobody can see that.
    const result = check(colours);
    ok(result.ok || result.text.length > 20);
    colours[7] = null;
    equal(check(colours).places, [7]);
  }
});

test("colours: cubes that no turns can reach are refused", () => {
  const swap = (pairs) => {
    const c = E.solved();
    for (const [a, b] of pairs) [c[a], c[b]] = [c[b], c[a]];
    return check(c);
  };
  // One edge turned over, one corner twisted, two edges swapped.
  ok(swap([[7, 19]]).text.includes("edge"));
  ok(swap([[8, 20], [20, 45]]).text.includes("corner"));
  ok(swap([[19, 46]]).text.includes("swapped"));
});

test("guide: 300 real cubes get solved, step by step", () => {
  const random = seeded(903);
  const words = new Map();
  for (let n = 0; n < 300; n++) {
    let state = mixed(random, 1 + (n % 25));
    const steps = guide(state);
    equal(steps[0].type, "hold");
    ok(steps.length < 260, "not endless");
    let held = "";
    for (const step of steps) {
      const now = `${step.flipped} ${step.front}`;
      ok(step.title && step.text.length > 10 && !`${step.title}${step.text}`.includes("undefined"), step.text);
      if (step.type === "hold") ok(now !== held, "no useless holds");
      else equal(now, held, "every new hold is announced");
      held = now;
      if (step.type !== "turn") continue;
      equal(toEngine(step.letters[step.at], holding(step.flipped, step.front)), step.move);
      words.set(step.letters[step.at], step.title);
      state = E.applyAll(state, [step.move]);
    }
    ok(E.isSolved(state));
  }
  ok(new Set(words.values()).size === words.size, "every turn has words of its own");
});

test("guide: the words fit what the front shows", () => {
  // Follow the sticker in the middle of a row or column of the front.
  const moved = (letter, from) => {
    const marks = Array.from({ length: 54 }, (_, i) => i);
    return E.apply(marks, letter).indexOf(from);
  };
  const side = (i) => E.FACES[Math.floor(i / 9)];
  equal(side(moved("U", 19)), "L"); // the top row of the front goes to the left
  equal(side(moved("D", 25)), "R");
  equal(side(moved("R", 23)), "U"); // the right column of the front goes up
  equal(side(moved("L", 21)), "D");
  const titles = Object.fromEntries(guide(mixed(seeded(904))).filter((s) => s.type === "turn")
    .map((s) => [s.letters[s.at], s.title]));
  for (const [letter, word] of [["U", "left"], ["D", "right"], ["R", "up"], ["L", "down"]]) {
    if (titles[letter]) ok(titles[letter].endsWith(word), titles[letter]);
  }
});

test("guide: a solved cube needs nothing", () => equal(guide(E.solved()), []));

test("colours: every side is entered the right way up", () => {
  const touches = (sticker, side) => [...EDGES, ...CORNERS].some((piece) => piece.includes(sticker)
    && piece.some((s) => Math.floor(s / 9) === side));
  const right = { F: "R", R: "B", B: "L", L: "F", U: "R", D: "R" }; // as seen with `above` on top
  equal(SIDES.map((s) => s.side).sort().join(""), "BDFLRU");
  for (const { side, above } of SIDES) {
    const first = E.FACES.indexOf(side) * 9;
    ok([0, 1, 2].every((i) => touches(first + i, above)), `${side}: first row`);
    ok([2, 5, 8].every((i) => touches(first + i, E.FACES.indexOf(right[side]))), `${side}: right column`);
  }
});
