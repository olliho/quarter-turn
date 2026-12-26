// How the visitor holds the cube. The engine names faces by colour (U is the
// white side, wherever it is). Learners need the usual meaning instead: F is
// the side in front of them, U the side on top. This file translates.
import { FACES } from "./engine.js";

export const SIDES = ["F", "R", "B", "L"]; // clockwise, seen from the white side
export const YAW = 0.672; // from here the front face is on the left, the right on the right
// Where each side points after the cube has been flipped over: see FLIP_AXIS
// in cube-view.js. Number of quarter turns away from the front.
const AWAY = { false: { F: 0, R: 1, B: 2, L: 3 }, true: { L: 0, B: 1, R: 2, F: 3 } };

/** For each letter of the learner the face of the engine. */
export function holding(flipped, front) {
  const step = flipped ? 3 : 1;
  const side = (n) => SIDES[(SIDES.indexOf(front) + n * step) % 4];
  const [F, R, B, L] = [0, 1, 2, 3].map(side);
  return flipped ? { U: "D", D: "U", F, B, L, R } : { U: "U", D: "D", F, B, L, R };
}

export const toEngine = (move, hold) => hold[move[0]] + move.slice(1);

export const toLearner = (move, hold) =>
  FACES.find((letter) => hold[letter] === move[0]) + move.slice(1);

/** The side that is in front when the camera stands at the angle `theta`. */
export function frontAt(flipped, theta) {
  const n = ((Math.round((theta - YAW) / (Math.PI / 2)) % 4) + 4) % 4;
  return SIDES.find((side) => AWAY[flipped][side] === n);
}

/** The camera angle for a front side, the shortest way from `theta`. */
export function thetaFor(flipped, front, theta = YAW) {
  const goal = YAW + (AWAY[flipped][front] * Math.PI) / 2;
  return goal + 2 * Math.PI * Math.round((theta - goal) / (2 * Math.PI));
}
