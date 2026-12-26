"""Shared by the tests and by make_fixtures.py."""
import json
import re
from pathlib import Path

from rubiks_cube import RubiksCube

FIXTURES = Path(__file__).resolve().parent / "fixtures"


def encode(moves):
    """["R", "U'", "F2"] -> "RuF2". The website uses the same short form."""
    return "".join(m[0].lower() if m.endswith("'") else m for m in moves)


def decode(text):
    return [m.upper() + "'" if m.islower() else m
            for m in re.findall(r"[UDFBLR]2?|[udfblr]", text)]


def cube_from(moves):
    cube = RubiksCube()
    for move in moves:
        cube.step(move)
    return cube


def state_text(cube):
    return "".join(map(str, cube.state.flatten()))


def load(name):
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))["cubes"]
