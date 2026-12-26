// Shorter solutions from the same rules; port of python/solution.py.
import { OPPOSITE, invert, invertMove, isSolved, quarters, toMove } from "./engine.js";
import { GOALS, RuleSolver } from "./rules.js";

export const PHASE_COUNT = 7;

/** Joins turns of one face, also across a turn of the opposite face. */
export function mergeTurns(moves) {
  const out = [];
  for (const move of moves) {
    let i = out.length - 1;
    if (i >= 0 && out[i][0] === OPPOSITE[move[0]]) i--;
    if (i >= 0 && out[i][0] === move[0]) {
      const joined = toMove(move[0], quarters(out[i]) + quarters(move));
      if (joined) out[i] = joined;
      else out.splice(i, 1);
    } else {
      out.push(move);
    }
  }
  return out;
}

/** X Y X' Y' six times does nothing, so 4 or 5 times = 2 or 1 backwards. */
export function shortenRepeats(moves) {
  const out = [];
  const same = (a, b) => a.length === b.length && a.every((m, i) => m === b[i]);
  for (let i = 0; i < moves.length;) {
    const block = moves.slice(i, i + 4);
    const [x, y, x2, y2] = block;
    if (block.length === 4 && quarters(x) !== 2 && quarters(y) !== 2
        && x2 === invertMove(x) && y2 === invertMove(y)) {
      let repeats = 1;
      while (same(moves.slice(i + 4 * repeats, i + 4 * repeats + 4), block)) repeats++;
      const left = repeats % 6;
      const unit = left <= 3 ? block : invert(block);
      for (let k = left <= 3 ? left : 6 - left; k > 0; k--) out.push(...unit);
      i += 4 * repeats;
    } else {
      out.push(moves[i++]);
    }
  }
  return out;
}

export function simplify(moves) {
  let now = shortenRepeats(moves);
  for (;;) {
    const shorter = mergeTurns(now);
    if (shorter.length === now.length) return shorter;
    now = shorter;
  }
}

const ORDERS = [0, 1, 2, 3].flatMap((a) => [0, 1, 2, 3].flatMap((b) =>
  [0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((d) => [a, b, c, d]))))
  .filter((order) => new Set(order).size === 4);

/** Seven lists of moves, one per phase. */
export function solveInPhases(start) {
  let state = start;
  const phases = [];
  for (let phase = 0; phase < PHASE_COUNT; phase++) {
    let best = null;
    for (const order of phase < 3 ? ORDERS : ORDERS.slice(0, 1)) {
      const solver = new RuleSolver(state);
      solver.solvePhase(phase, order);
      const moves = simplify(solver.moves);
      if (!best || moves.length < best.moves.length) best = { moves, state: solver.state };
    }
    state = best.state;
    let { moves } = best;
    // A turn of the yellow side never spoils a finished phase, so it can wait
    // and be joined with the first turns of the next one.
    const before = phases.at(-1);
    if (before?.at(-1)?.[0] === "D") moves = simplify([before.pop(), ...moves]);
    phases.push(moves);
  }
  return phases;
}

/** How many phases are done, counted from the first one (0-7). */
export function phasesDone(state) {
  if (isSolved(state)) return PHASE_COUNT;
  const open = GOALS.findIndex((goal) => !goal(state));
  return Math.min(open < 0 ? PHASE_COUNT : open, PHASE_COUNT - 1);
}
