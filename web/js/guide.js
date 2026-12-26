// The way from a real, mixed-up cube to a solved one, as a list of small
// steps for somebody who holds the cube in both hands:
//   hold  take the whole cube differently
//   turn  one turn of one side
//   check a lesson is finished, time to compare cube and picture
import { applyAll, invert, isSolved } from "./engine.js";
import { SIDES, holding, toLearner } from "./hold.js";
import { LESSONS, advise, reached } from "./lessons.js";

const SIDE_NAME = { U: "white", D: "yellow", F: "green", B: "blue", L: "orange", R: "red" };

/** What the hands do, in words. Seen by somebody who looks at the front. */
const WORDS = {
  U: "Turn the top to the left", "U'": "Turn the top to the right", U2: "Turn the top halfway round",
  D: "Turn the bottom to the right", "D'": "Turn the bottom to the left", D2: "Turn the bottom halfway round",
  R: "Turn the right side up", "R'": "Turn the right side down", R2: "Turn the right side halfway round",
  L: "Turn the left side down", "L'": "Turn the left side up", L2: "Turn the left side halfway round",
  F: "Turn the front clockwise", "F'": "Turn the front anticlockwise", F2: "Turn the front halfway round",
  B: "Turn the back to the left", "B'": "Turn the back to the right", B2: "Turn the back halfway round",
};
export const inWords = (letter) => WORDS[letter];

const key = (moves) => moves.join(" ");

/** The corner sequence four or five times is the same as once or twice backwards. */
function shorten(steps) {
  const out = [];
  for (let i = 0; i < steps.length;) {
    let n = 1;
    while (steps[i + n] && steps[i].moves.length === 4 && key(steps[i + n].moves) === key(steps[i].moves)) n++;
    if (n < 4) out.push(...steps.slice(i, i + n));
    else {
      const back = { ...steps[i], moves: invert(steps[i].moves), text: "The corner is below its place. This brings it in, white up." };
      for (let k = 6 - n; k > 0; k--) out.push(back);
    }
    i += n;
  }
  return out;
}

function holdStep(lesson, flipped, front, from) {
  const top = flipped ? "yellow" : "white";
  const text = `Now ${SIDE_NAME[front]} is in front and ${top} is on top.`;
  let title = "Hold the cube like this";
  if (from && from.flipped !== flipped) title = "Turn the cube over";
  else if (from) {
    const map = holding(flipped, from.front);
    title = { R: "Turn the whole cube to the left", L: "Turn the whole cube to the right", B: "Turn the whole cube halfway round" }[
      ["R", "L", "B"].find((letter) => map[letter] === front)];
  }
  return { type: "hold", lesson, title, text };
}

/** All steps for a cube. Each one knows how the cube is held during it. */
export function guide(start) {
  let state = start;
  let held = null;
  const steps = [];
  const hold = (lesson, flipped, front) => {
    if (held && held.flipped === flipped && held.front === front) return;
    const step = holdStep(lesson, flipped, front, held);
    held = { flipped, front };
    steps.push({ ...step, ...held });
  };
  LESSONS.forEach(({ flipped }, lesson) => {
    if (isSolved(state)) return;
    const begin = steps.length;
    while (!reached(state, lesson)) {
      for (const { moves, front, text } of shorten(advise(state, lesson))) {
        // Setting up the yellow layer looks the same from every side, but
        // the texts of lessons 4 to 6 speak of front, left and back.
        const anySide = moves.every((m) => m[0] === "D") && ![3, 4, 5].includes(lesson);
        const keep = anySide && held?.flipped === flipped;
        if (!keep) hold(lesson, flipped, SIDES.includes(front) ? front : "F");
        const map = holding(held.flipped, held.front);
        const letters = moves.map((m) => toLearner(m, map));
        moves.forEach((move, at) => steps.push({
          type: "turn", lesson, move, letters, at, text, title: inWords(letters[at]), ...held,
        }));
        state = applyAll(state, moves);
      }
    }
    if (steps.length > begin && !isSolved(state)) {
      steps.push({
        type: "check", lesson, ...held, title: `${LESSONS[lesson].title} finished`,
        text: "Does your cube look like the picture? Then go on.",
      });
    }
  });
  return steps;
}
