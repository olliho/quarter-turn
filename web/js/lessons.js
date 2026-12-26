// The trainer: seven lessons, cubes to practise each of them on, and advice
// for any position. The advice comes from the same rules that solve the cube
// on the play page, cut into the pieces that a learner remembers.
import { FACES, applyAll, invert, invertMove, quarters, scramble, solved, toMove } from "./engine.js";
import { SIDES } from "./hold.js";
import { CORNER_TARGETS, CROSS, GOALS, MIDDLE, RuleSolver } from "./rules.js";
import { mergeTurns } from "./solution.js";

const COLOUR = ["white", "yellow", "green", "blue", "orange", "red"];
const name = (faces) => faces.map((f) => COLOUR[f]);
const before = (side) => SIDES[(SIDES.indexOf(side) + 3) % 4];
/** Cubes in a row without help until a lesson counts as learned. */
export const ALONE = 3;

export const LESSONS = [
  { title: "White cross", flipped: false, front: "F",
    goal: "Put the white edges around the white centre. Each one must also match the centre on its side." },
  { title: "White corners", flipped: false, front: "F",
    goal: "Fill the corners of the white side. Bring a corner below its place, then repeat one short sequence." },
  { title: "Middle layer", flipped: true, front: "L",
    goal: "White is at the bottom now. Move the edges without yellow from the top into the middle layer." },
  { title: "Yellow cross", flipped: true, front: "B",
    goal: "Make a yellow plus on top. Only the yellow stickers on top count for now." },
  { title: "Yellow face", flipped: true, front: "B",
    goal: "Turn the whole top yellow. The sides may still be wrong." },
  { title: "Last corners", flipped: true, front: "B",
    goal: "Put the corners in order: on every side, the two top corners must show the same colour." },
  { title: "Last edges", flipped: true, front: "B",
    goal: "Move the last edges into place. Then the cube is solved." },
];

/** Which stickers matter in a lesson. `faces` are those of the piece. */
export function matters(lesson, faces, face) {
  if (faces.length === 1) return true;
  const white = faces.includes("U");
  const yellow = faces.includes("D");
  if (lesson === 0) return white && faces.length === 2;
  if (lesson === 1) return white;
  if (lesson === 2) return !yellow;
  if (lesson < 5) return !yellow || face === "D";
  if (lesson === 5) return !(yellow && faces.length === 2) || face === "D";
  return true;
}

/** The pieces that lessons 1 to 3 put in place one by one. */
const PIECES = [
  CROSS.map((side) => ({ faces: [0, side], solve: (s) => s.crossEdge(side) })),
  CORNER_TARGETS.map(([faces, r]) => ({ faces, solve: (s) => s.corner(faces, r) })),
  MIDDLE.map((faces) => ({ faces, solve: (s) => s.middleEdge(...faces) })),
];

/** Remembers which turns belong together. */
class Coach extends RuleSolver {
  groups = [];
  turn(...moves) {
    super.turn(...moves);
    this.groups.push(moves);
  }
  /** The sequences for the yellow side arrive turn by turn. */
  turned(...sequence) {
    const { groups } = this;
    this.groups = [];
    super.turned(...sequence);
    this.groups = [...groups, this.groups.flat()];
  }
}

function solvePiece(state, piece) {
  const coach = new Coach(state);
  piece.solve(coach);
  return coach;
}

/** The pieces of a lesson that are not in place yet. */
export function missing(state, lesson) {
  return PIECES[lesson].filter((piece) => solvePiece(state, piece).moves.length);
}

/** True while the work of the earlier lessons is still in place. */
export const intact = (state, lesson) => GOALS.slice(0, lesson).every((goal) => goal(state));
export const reached = (state, lesson) => intact(state, lesson) && GOALS[lesson](state);

/** Joins turns of the yellow layer that follow each other. */
function join(groups) {
  const out = [];
  for (const group of groups) {
    const setUp = group.every((m) => m[0] === "D");
    if (setUp && out.at(-1)?.setUp) out.at(-1).moves = mergeTurns([...out.at(-1).moves, ...group]);
    else out.push({ moves: [...group], setUp });
  }
  return out.filter(({ moves }) => moves.length);
}

const yellowOnTop = (state) => [16, 12, 10, 14].filter((i) => state[i] === 1).length;

/** Which side to hold in front, and one sentence about the coming turns. */
function explain(lesson, { moves, setUp }, following, state, piece) {
  const colours = piece && name(piece.faces);
  if (lesson === 0) {
    const edge = `the white and ${colours[1]} edge`;
    const target = FACES[piece.faces[1]];
    if (setUp) return [target, `Turn the bottom until ${edge} is below the ${colours[1]} centre.`];
    if (moves.length === 1) return [target, `Now ${edge} is below its place, white down. A half turn brings it up.`];
    if (moves.length === 4) return [moves[2][0], `${cap(edge)} is below its place, but white looks at you. This turns it over and brings it up.`];
    if (quarters(moves[0]) === 2) return [moves[0][0], `${cap(edge)} is on top, but wrong. Bring it down first.`];
    return [moves[0][0], `${cap(edge)} is in the middle layer. Bring it down first.`];
  }
  if (lesson === 1) {
    const corner = `the ${colours.join("-")} corner`;
    if (setUp) return [before(following?.moves[0][0] ?? "R"), `Turn the bottom until ${corner} is below its place.`];
    const front = before(moves[0][0]);
    if (moves.length === 3) return [front, `${cap(corner)} is on top, but in the wrong place. Take it out.`];
    return [front, `The front right corner is the place for ${corner}. Repeat this until it sits there with white on top.`];
  }
  if (lesson === 2) {
    const edge = `the ${colours.join("-")} edge`;
    if (setUp) return [following.moves[5][0], `Turn the top until the side of ${edge} matches the centre below it.`];
    const front = moves[5][0];
    if (solvePiece(applyAll(state, moves), piece).moves.length) return [front, `${cap(edge)} is stuck in the wrong place. This takes it out.`];
    const left = moves[0] === "D'";
    return [front, `The side of ${edge} matches the front. It has to go down to the ${left ? "left" : "right"}, so start by turning it away.`];
  }
  if (lesson === 3) {
    const n = yellowOnTop(state);
    if (setUp) return ["B", following && n === 2 && isLine(state)
      ? "Turn the top until the yellow line lies across, from left to right."
      : "Turn the top until the two yellow edges are at the back and on the left."];
    return ["B", n === 0 ? "No yellow edge on top yet. This sequence makes the first two."
      : isLine(state) ? "A yellow line from left to right. The same sequence finishes the plus."
        : "Two yellow edges, at the back and on the left. This turns them into a line."];
  }
  if (lesson === 4) {
    const one = [9, 11, 15, 17].filter((i) => state[i] === 1).length === 1;
    if (setUp) return ["B", one ? "One corner is yellow on top. Turn the top until it is at the front left."
      : "Turn the top until the front left corner shows yellow on its left side."];
    return ["B", one ? "The yellow corner is at the front left. Now this sequence."
      : "The front left corner shows yellow on its left side. Now this sequence."];
  }
  if (lesson === 5) {
    const some = SIDES.some((side) => pair(state, side));
    if (setUp) return ["B", "One side has two equal corners. Turn the top until that side is at the back."];
    return ["B", some ? "The two equal corners are at the back. This swaps the other two."
      : "No side has two equal corners. This sequence makes one."];
  }
  if (setUp) return ["B", "Turn the top until the corners match the centres below them."];
  const done = SIDES.some((side) => pair(state, side) && state[start(side) + 7] === state[start(side) + 6]);
  return [frontOfLast(moves), done ? "One side is finished. Hold it at the back. This sends the other three edges round."
    : "No side is finished yet. This sequence finishes one."];
}

const cap = (text) => text[0].toUpperCase() + text.slice(1);
const start = (side) => FACES.indexOf(side) * 9;
const pair = (state, side) => state[start(side) + 6] === state[start(side) + 8];
const isLine = (state) => (state[10] === 1 && state[16] === 1) || (state[12] === 1 && state[14] === 1);
/** The last sequence begins with a turn of the right side. */
const frontOfLast = (moves) => SIDES[(SIDES.indexOf(moves[0][0]) + 1) % 4];

/**
 * What to do next in a lesson: a list of steps { moves, front, text }.
 * The work of the earlier lessons must be in place.
 */
export function advise(state, lesson) {
  let groups;
  let piece = null;
  if (lesson < 3) {
    // The piece that needs the fewest turns comes first.
    const ways = missing(state, lesson).map((p) => ({ p, coach: solvePiece(state, p) }))
      .sort((a, b) => a.coach.moves.length - b.coach.moves.length);
    if (!ways.length) return [];
    piece = ways[0].p;
    groups = join(ways[0].coach.groups);
  } else {
    const coach = new Coach(state);
    coach.solvePhase(lesson);
    groups = join(coach.groups);
  }
  let now = state;
  return groups.map((group, i) => {
    const [front, text] = explain(lesson, group, groups[i + 1], now, piece);
    now = applyAll(now, group.moves);
    return { moves: group.moves, front, text };
  });
}

/** Turns that lead from a solved cube to one that fits the lesson. */
export function prepare(lesson, pieces = 4, random = Math.random) {
  for (;;) {
    const moves = scramble(20, random);
    const solver = new RuleSolver(applyAll(solved(), moves));
    for (let i = 0; i < lesson; i++) solver.solvePhase(i);
    if (lesson < 3) {
      const open = [...PIECES[lesson]].sort(() => random() - 0.5);
      open.slice(pieces).forEach((piece) => piece.solve(solver));
      if (missing(solver.state, lesson).length !== pieces) continue;
    } else if (!advise(solver.state, lesson).some((step) => step.moves.length > 2)) {
      continue; // nothing to learn here, turning the top is enough
    }
    return mergeTurns([...moves, ...solver.moves]);
  }
}

/** Learning goes from "follow the arrow" to "alone". */
export function stage({ guided = 0, alone = 0 } = {}) {
  if (alone >= ALONE) return "learned";
  return ["arrows", "letters"][guided] ?? "alone";
}

const PIECE_PLAN = { arrows: 1, letters: 1, learned: 4 };
export const piecesFor = (progress = {}) => PIECE_PLAN[stage(progress)] ?? 1 + (progress.alone ?? 0);

/** One prepared cube and what the learner does with it. */
export class Drill {
  constructor(lesson, setUp) {
    this.lesson = lesson;
    this.setUp = setUp;
    this.start = applyAll(solved(), setUp);
    this.restart();
  }

  restart() {
    this.state = this.start;
    this.turns = [];
    this.steps = null; // the advice, worked out when needed
    this.at = 0; // turns made in the first step of the advice
    this.helped = false;
  }

  get done() {
    return reached(this.state, this.lesson);
  }

  /** The current step: { moves, front, text, at }, or null when done. */
  get advice() {
    if (this.done) return null;
    this.steps ??= this.plan();
    return { ...this.steps[0], at: this.at };
  }

  get next() {
    const step = this.advice;
    return step ? step.moves[step.at] : null;
  }

  plan() {
    this.at = 0;
    if (intact(this.state, this.lesson)) return advise(this.state, this.lesson);
    // In the middle of nowhere: go back to where the cube was still in order.
    let state = this.state;
    let n = this.turns.length;
    do state = applyAll(state, [invertMove(this.turns[--n])]);
    while (!intact(state, this.lesson));
    const moves = mergeTurns(invert(this.turns.slice(n)));
    return [{ moves, front: null, text: "This left the path and took finished pieces apart. Turn back to where they were in place." }];
  }

  turn(move) {
    this.state = applyAll(this.state, [move]);
    this.turns.push(move);
    const step = this.steps?.[0];
    if (!step) return;
    const due = step.moves[this.at];
    if (due[0] !== move[0]) {
      this.steps = null;
      return;
    }
    const rest = toMove(due[0], quarters(due) - quarters(move));
    step.moves = [...step.moves.slice(0, this.at), move, ...(rest ? [rest] : []),
      ...step.moves.slice(this.at + 1)];
    if (++this.at < step.moves.length) return;
    this.at = 0;
    this.steps.shift();
    if (!this.steps.length) this.steps = null;
  }

  /** Takes the last turn back and returns the turn that does so. */
  back() {
    if (!this.turns.length) return null;
    const move = invertMove(this.turns.pop());
    this.state = applyAll(this.state, [move]);
    const step = this.steps?.[0];
    if (step && this.at > 0) this.at--;
    else this.steps = null;
    return move;
  }
}
