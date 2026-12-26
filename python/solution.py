"""Shorter solutions from the same rules.

`HeuristicSolver` applies the beginner's method literally. A person who writes
its moves down sees three easy savings, and this module makes them:

1. Turns of the same face that follow each other become one ("D D" -> "D2").
2. The corner trick R' D' R D, done six times, changes nothing. So four or five
   times in a row can be replaced by two or one time backwards.
3. Within a layer the four pieces can be solved in any order. All 24 orders are
   tried and the shortest is kept.
"""
from itertools import permutations

from rubiks_cube import RubiksCube
from solver_heuristic import HeuristicSolver

PHASES = ["White cross", "White corners", "Middle layer", "Yellow cross",
          "Yellow face", "Last corners", "Last edges"]

_SUFFIX = {1: "", 2: "2", 3: "'"}


def invert(moves):
    """The moves that undo `moves`."""
    swap = {"": "'", "'": "", "2": "2"}
    return [m[0] + swap[m[1:]] for m in reversed(moves)]


def merge_turns(moves):
    """Joins turns of one face, also across a turn of the opposite face."""
    out = []
    for move in moves:
        i = len(out) - 1
        if i >= 0 and out[i][0] == RubiksCube.OPPOSITE[move[0]]:
            i -= 1
        if i >= 0 and out[i][0] == move[0]:
            turns = (RubiksCube.QUARTER_TURNS[out[i][1:]]
                     + RubiksCube.QUARTER_TURNS[move[1:]]) % 4
            if turns:
                out[i] = move[0] + _SUFFIX[turns]
            else:
                del out[i]
        else:
            out.append(move)
    return out


def shorten_repeats(moves):
    """Replaces 4 or 5 repeats of X Y X' Y' by 2 or 1 of its inverse."""
    out = []
    i = 0
    while i < len(moves):
        block = moves[i:i + 4]
        if len(block) == 4 and block[2:] == invert(block[:2])[::-1] and "2" not in block[0] + block[1]:
            repeats = 1
            while moves[i + 4 * repeats:i + 4 * repeats + 4] == block:
                repeats += 1
            left = repeats % 6
            out += block * left if left <= 3 else invert(block) * (6 - left)
            i += 4 * repeats
        else:
            out.append(moves[i])
            i += 1
    return out


def simplify(moves):
    """Shortens a list of moves without changing what it does."""
    moves = shorten_repeats(moves)
    while True:
        shorter = merge_turns(moves)
        if shorter == moves:
            return moves
        moves = shorter


def _run_phase(state, phase, order):
    cube = RubiksCube()
    cube.state = state.copy()
    solver = HeuristicSolver(cube)
    solver.solve_phase(phase, order)
    return simplify(solver.moves), cube.state


def solve_in_phases(cube):
    """Returns seven lists of moves, one for each entry of PHASES.

    The cube itself is not changed.
    """
    state = cube.state
    phases = []
    for phase in range(len(PHASES)):
        orders = permutations(range(4)) if phase < 3 else [range(4)]
        moves, state = min((_run_phase(state, phase, order) for order in orders),
                           key=lambda result: len(result[0]))
        # A turn of the yellow side never spoils a finished phase, so it can
        # wait and be joined with the first turns of the next one.
        if phase and phases[-1] and phases[-1][-1][0] == "D":
            moves = simplify([phases[-1].pop()] + moves)
        phases.append(moves)
    return phases


def solve(cube):
    """Returns the whole solution as one list. The cube is not changed."""
    return [move for phase in solve_in_phases(cube) for move in phase]
