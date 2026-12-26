import random

import numpy as np
import pytest
from helpers import cube_from
from rubiks_cube import RubiksCube

ALL_MOVES = [f + s for f in RubiksCube.MOVES for s in ("", "'", "2")]
U, D, F, B, L, R = range(6)
# The three stickers of each corner, clockwise when seen from outside.
CORNERS = [
    [(U, 2, 2), (R, 0, 0), (F, 0, 2)], [(U, 2, 0), (F, 0, 0), (L, 0, 2)],
    [(U, 0, 0), (L, 0, 0), (B, 0, 2)], [(U, 0, 2), (B, 0, 0), (R, 0, 2)],
    [(D, 0, 2), (F, 2, 2), (R, 2, 0)], [(D, 0, 0), (L, 2, 2), (F, 2, 0)],
    [(D, 2, 0), (B, 2, 2), (L, 2, 0)], [(D, 2, 2), (R, 2, 2), (B, 2, 0)],
]


def corner_colours(cube):
    """Every corner as a colour triple, turned so that the lowest is first."""
    out = []
    for places in CORNERS:
        c = [int(cube.state[p]) for p in places]
        i = c.index(min(c))
        out.append(tuple(c[i:] + c[:i]))
    return out


def test_new_cube_is_solved():
    assert RubiksCube().is_solved()


@pytest.mark.parametrize("face", RubiksCube.MOVES)
def test_four_quarter_turns_do_nothing(face):
    cube = cube_from([face])
    assert not cube.is_solved()
    for _ in range(3):
        cube.step(face)
    assert cube.is_solved()


@pytest.mark.parametrize("face", RubiksCube.MOVES)
def test_prime_and_double(face):
    assert cube_from([face, face + "'"]).is_solved()
    assert np.array_equal(cube_from([face + "2"]).state, cube_from([face] * 2).state)


def test_known_sequence_has_order_six():
    assert cube_from(["R", "U", "R'", "U'"] * 6).is_solved()
    assert not cube_from(["R", "U", "R'", "U'"] * 3).is_solved()


@pytest.mark.parametrize("move, front_top_row", [("U", R), ("U'", L), ("U2", B)])
def test_top_turns_the_right_way(move, front_top_row):
    assert list(cube_from([move]).state[F, 0]) == [front_top_row] * 3


def test_corners_stay_real_corners():
    """No scramble may create a corner that a real cube does not have."""
    real = sorted(corner_colours(RubiksCube()))
    rng = random.Random(1)
    for _ in range(200):
        cube = RubiksCube()
        cube.scramble(25, rng)
        assert sorted(corner_colours(cube)) == real


@pytest.mark.parametrize("move", ["", "X", "R3", "r", "RU", "R''"])
def test_unknown_moves_are_refused(move):
    with pytest.raises(ValueError):
        RubiksCube().step(move)


def test_scramble_wastes_no_turn():
    rng = random.Random(2)
    seen = set()
    for _ in range(500):
        cube = RubiksCube()
        moves = cube.scramble(30, rng)
        assert len(moves) == 30
        assert np.array_equal(cube.state, cube_from(moves).state)
        seen.update(moves)
        faces = [m[0] for m in moves]
        for i in range(1, 30):
            assert faces[i] != faces[i - 1]
            if i > 1 and faces[i - 1] == RubiksCube.OPPOSITE[faces[i]]:
                assert faces[i] != faces[i - 2]
    assert seen == set(ALL_MOVES)
