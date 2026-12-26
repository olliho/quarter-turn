"""Puts the rules, the network and the best DQN agent through the same exams.

    cd experiments
    python compare.py --dqn path/to/dqn_ep6500.pth

The six networks are a separate download, see docs/experiments.md.

Every player gets the same 1,000 cubes, scrambled with 20 random moves. Moves
are counted in quarter turns. There are two exams:

old   A cube counts as failed as soon as a position comes back, or after 150
      turns. This was the test in the first version of the project.
fair  600 turns. A player that always answers the same way is stopped only when
      it is in a real endless loop.

The result is written to results/comparison.json.
"""
import argparse
import json
import random
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import supervised  # noqa: E402,F401  (adds python/ to the path)
from rubiks_cube import RubiksCube  # noqa: E402
from solver_heuristic import HeuristicSolver  # noqa: E402

RESULTS = Path(__file__).resolve().parent / "results" / "comparison.json"
OLD_LIMIT, FAIR_LIMIT = 150, 600
SHORT_SCRAMBLES = [1, 2, 3, 5, 10, 20]


def scrambled(seed, length=20):
    cube = RubiksCube()
    cube.scramble(length, random.Random(seed))
    return cube


def quarter_turns(moves):
    return [m for move in moves
            for m in ([move[0]] * 2 if move.endswith("2") else [move])]


class RulePlayer:
    """Replays the original solution of the rules, turn by turn."""

    def __init__(self, cube):
        copy = RubiksCube()
        copy.state = cube.state.copy()
        self.moves = iter(quarter_turns(HeuristicSolver(copy).solve()))

    def move(self, state, last_move=None):
        return next(self.moves)


def exam(player, cube, limit=FAIR_LIMIT, loops=True):
    """Plays until solved, looped or out of turns.

    Returns the turns needed (None = failed), the turn at which a position
    came back for the first time (None = never) and whether it was a loop.
    """
    positions = {cube.state.tobytes()}
    situations = set()
    repeated = None
    last = None
    for turn in range(limit + 1):
        if cube.is_solved():
            return turn, repeated, False
        if loops:
            # A player without memory answers the same in the same situation.
            memory = last if getattr(player, "uses_last_move", False) else None
            situation = (cube.state.tobytes(), memory)
            if situation in situations:
                return None, repeated, True
            situations.add(situation)
        if turn == limit:
            break
        last = player.move(cube.state, last)
        cube.step(last)
        if repeated is None and cube.state.tobytes() in positions:
            repeated = turn + 1
        positions.add(cube.state.tobytes())
    return None, repeated, False


def passed_old(turns, repeated, _loop):
    return (turns is not None and turns <= OLD_LIMIT
            and (repeated is None or repeated > turns))


def accuracy(player, cube, hits, asked):
    """How often the network picks the move of the rules, on their path."""
    from supervised.features import detect_phase
    last = None
    for move in quarter_turns(HeuristicSolver(copy_of(cube)).solve()):
        phase = detect_phase(cube.state)
        if phase == 0:  # solved in passing; the rules turn on
            break
        asked[phase] += 1
        hits[phase] += player.move(cube.state, last) == move
        cube.step(move)
        last = move


def copy_of(cube):
    copy = RubiksCube()
    copy.state = cube.state.copy()
    return copy


def work(job):
    seeds, dqn = job
    import torch
    torch.set_num_threads(1)
    from supervised.network import NetworkPlayer
    network = NetworkPlayer()
    out = {"rules": [], "network": [], "dqn": [], "short": Counter()}
    hits, asked = Counter(), Counter()
    for seed in seeds:
        cube = scrambled(seed)
        out["rules"].append(exam(RulePlayer(cube), cube, loops=False))
        out["network"].append(exam(network, scrambled(seed)))
        if seed % 4 == 0:
            accuracy(network, scrambled(seed), hits, asked)
        if dqn:
            agent = load_dqn(dqn)
            for length in SHORT_SCRAMBLES:
                result = exam(agent, scrambled(seed, length))
                out["short"][length] += result[0] is not None
                if length == 20:
                    out["dqn"].append(result)
    return out, hits, asked


_agents = {}


def load_dqn(path):
    if path not in _agents:
        from rl.play import DqnPlayer
        _agents[path] = DqnPlayer(path)
    return _agents[path]


def summary(results):
    solved = [r[0] for r in results if r[0] is not None]
    return {
        "cubes": len(results),
        "solved_fair": len(solved),
        "solved_old": sum(passed_old(*r) for r in results),
        "position_came_back": sum(r[1] is not None for r in results),
        "over_150_turns": sum(r[0] is None or r[0] > OLD_LIMIT for r in results),
        "endless_loops": sum(r[2] for r in results),
        "mean_quarter_turns": round(sum(solved) / len(solved), 1) if solved else None,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--dqn", help="checkpoint of a DQN agent (not in the repository)")
    parser.add_argument("--cubes", type=int, default=1000)
    parser.add_argument("--workers", type=int, default=8)
    parser.add_argument("--out", type=Path, default=RESULTS)
    args = parser.parse_args()

    from supervised.network import check_models
    check_models()
    jobs = [(range(i, args.cubes, args.workers), args.dqn) for i in range(args.workers)]
    with ProcessPoolExecutor(args.workers) as pool:
        parts = list(pool.map(work, jobs))
    hits = sum((p[1] for p in parts), Counter())
    asked = sum((p[2] for p in parts), Counter())
    names = {6: "white cross", 1: "white corners", 2: "middle layer",
             3: "yellow face", 4: "last corners", 5: "last edges"}
    result = {
        "about": "Written by experiments/compare.py. Scrambles: 20 random moves.",
        "players": {name: summary(sum((p[0][name] for p in parts), []))
                    for name in ("rules", "network", "dqn") if name != "dqn" or args.dqn},
        "network_accuracy_on_new_cubes": {
            "all": round(sum(hits.values()) / sum(asked.values()), 4),
            "decisions": sum(asked.values()),
            **{names[p]: round(hits[p] / asked[p], 4) for p in names},
        },
    }
    if args.dqn:
        short = sum((p[0]["short"] for p in parts), Counter())
        result["dqn_checkpoint"] = Path(args.dqn).name
        result["dqn_solved_by_scramble_length"] = {
            str(n): round(short[n] / args.cubes, 3) for n in SHORT_SCRAMBLES}
    args.out.parent.mkdir(exist_ok=True)
    text = json.dumps(result, indent=2) + "\n"
    args.out.write_text(text, encoding="utf-8", newline="\n")
    print(text)


if __name__ == "__main__":
    main()
