// One game: the scramble, the turns made so far and, if asked for, the
// solution. No page code here, so it can be tested on its own.
import { applyAll, invertMove, isSolved, quarters, solved, toMove } from "./engine.js";
import { PHASE_COUNT, phasesDone, solveInPhases } from "./solution.js";

export class Game {
  constructor(scramble) {
    this.scramble = scramble;
    this.start = applyAll(solved(), scramble);
    this.restart();
  }

  restart() {
    this.timeline = []; // { move, phase }; phase is null for the visitor's turns
    this.position = 0; // turns made; the rest of the timeline lies ahead
    this.planned = false; // true while the timeline ends in a solved cube
    this.helped = false; // true once the rules have shown or made a turn
    this.state = this.start;
  }

  get solved() {
    return isSolved(this.state);
  }

  get movesDone() {
    return this.timeline.slice(0, this.position).map((entry) => entry.move);
  }

  /** The next turn on the timeline, or null. */
  get next() {
    return this.timeline[this.position]?.move ?? null;
  }

  /** The phase the cube is in: 0-6, or 7 when it is solved. */
  get phase() {
    if (this.solved) return PHASE_COUNT;
    return (this.planned ? this.timeline[this.position]?.phase : null) ?? phasesDone(this.state);
  }

  /** The visitor turns a face. A turn that fits the plan keeps the plan. */
  turn(move) {
    const ahead = this.timeline[this.position];
    if (this.planned && ahead?.move[0] === move[0]) {
      const rest = toMove(move[0], quarters(ahead.move) - quarters(move));
      this.timeline.splice(this.position, 1,
        { move, phase: ahead.phase }, ...(rest ? [{ move: rest, phase: ahead.phase }] : []));
    } else {
      this.timeline.length = this.position;
      this.timeline.push({ move, phase: null });
      this.planned = false;
    }
    this.forward();
  }

  forward() {
    const move = this.next;
    if (!move) return null;
    this.state = applyAll(this.state, [move]);
    this.position++;
    return move;
  }

  /** Takes the last turn back and returns the turn that does so. */
  back() {
    if (!this.position) return null;
    const move = invertMove(this.timeline[--this.position].move);
    this.state = applyAll(this.state, [move]);
    return move;
  }

  jump(position) {
    this.position = Math.max(0, Math.min(position, this.timeline.length));
    this.state = applyAll(this.start, this.movesDone);
  }

  /** Makes sure that the way to the solved cube lies ahead. */
  plan() {
    if (this.planned || this.solved) return;
    this.timeline.length = this.position;
    solveInPhases(this.state).forEach((moves, phase) =>
      moves.forEach((move) => this.timeline.push({ move, phase })));
    this.planned = true;
  }

  /** For each phase its number of turns (1 if unknown) and the done share. */
  progress() {
    const done = phasesDone(this.state);
    return Array.from({ length: PHASE_COUNT }, (_, phase) => {
      const entries = this.timeline.map((e, i) => [e, i]).filter(([e]) => e.phase === phase);
      if (!this.planned || !entries.length) {
        return { turns: this.planned ? 0 : 1, share: phase < done ? 1 : 0 };
      }
      return {
        turns: entries.length,
        share: entries.filter(([, i]) => i < this.position).length / entries.length,
      };
    });
  }
}
