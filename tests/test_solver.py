import os
import random
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pytest
from helpers import cube_from, decode, encode, load, state_text
from make_fixtures import make
from rubiks_cube import RubiksCube
from solution import (PHASES, invert, merge_turns, shorten_repeats, simplify,
                      solve, solve_in_phases)
from solver_heuristic import HeuristicSolver


def test_solved_cube_needs_no_moves():
    assert HeuristicSolver(RubiksCube()).solve() == []
    assert solve(RubiksCube()) == []


@pytest.mark.parametrize("scramble, solution", load("original_solutions.json"))
def test_rules_still_give_the_original_moves(scramble, solution):
    """The network was trained on these moves, so they must stay the same."""
    cube = cube_from(decode(scramble))
    assert encode(HeuristicSolver(cube).solve()) == solution
    assert cube.is_solved()


def test_merge_turns():
    assert merge_turns(["D", "D"]) == ["D2"]
    assert merge_turns(["R", "L", "R'"]) == ["L"]
    assert merge_turns(["R", "U", "R'"]) == ["R", "U", "R'"]


def test_repeated_corner_trick_is_replaced():
    trick = ["R'", "D'", "R", "D"]
    assert shorten_repeats(trick * 6) == []
    assert shorten_repeats(trick * 5) == invert(trick)
    assert shorten_repeats(trick * 3) == trick * 3
    # With a half turn the trick has another order, so it is left alone.
    assert shorten_repeats(["R", "D2", "R'", "D2"] * 5) == ["R", "D2", "R'", "D2"] * 5


def test_simplify_keeps_the_result():
    rng = random.Random(3)
    for _ in range(300):
        moves = [rng.choice("UDFBLR") + rng.choice(["", "'", "2"]) for _ in range(40)]
        moves += moves[:4] * rng.randint(0, 6)
        assert np.array_equal(cube_from(moves).state, cube_from(simplify(moves)).state)


def test_every_phase_reaches_its_goal():
    rng = random.Random(4)
    for _ in range(10):
        cube = RubiksCube()
        cube.scramble(25, rng)
        before = state_text(cube)
        phases = solve_in_phases(cube)
        assert state_text(cube) == before, "the given cube must not change"
        checker = HeuristicSolver(cube)
        for i, moves in enumerate(phases):
            for move in moves:
                cube.step(move)
            assert checker._check_stage(checker.STAGES[i]), PHASES[i]
        assert cube.is_solved()


def test_1000_cubes():
    """Solves the 1,000 shared cubes again and compares with the file that the
    JavaScript tests use as well."""
    expected = load("cubes.json")
    assert len(expected) == 1000
    with ProcessPoolExecutor(os.cpu_count()) as pool:
        for row, again in zip(expected, pool.map(make, range(1000), chunksize=20)):
            assert row == again
    for scramble, state, solution in expected:
        cube = cube_from(decode(scramble))
        assert state_text(cube) == state
        for move in decode(solution.replace("|", "")):
            cube.step(move)
        assert cube.is_solved()
