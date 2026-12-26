"""Writes tests/fixtures/cubes.json: 1,000 cubes that Python and JavaScript
must treat in exactly the same way. Run it after a change of the solver:

    python tests/make_fixtures.py
"""
import json
import random
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))

from helpers import FIXTURES, encode, state_text  # noqa: E402
from rubiks_cube import RubiksCube  # noqa: E402
from solution import solve_in_phases  # noqa: E402


def make(seed):
    rng = random.Random(seed)
    cube = RubiksCube()
    # Mostly full scrambles; every tenth cube is only a few turns away.
    scramble = cube.scramble(rng.randint(1, 8) if seed % 10 == 0 else 25, rng)
    phases = solve_in_phases(cube)
    return [encode(scramble), state_text(cube), "|".join(map(encode, phases))]


if __name__ == "__main__":
    with ProcessPoolExecutor() as pool:
        cubes = list(pool.map(make, range(1000), chunksize=20))
    rows = ",\n".join(json.dumps(row) for row in cubes)
    about = ("Scramble, stickers after the scramble (faces U D F B L R, row by "
             "row), solution in seven phases. Lower case = anticlockwise.")
    (FIXTURES / "cubes.json").write_text(
        f'{{"about": {json.dumps(about)},\n"cubes": [\n{rows}\n]}}\n',
        encoding="utf-8", newline="\n")
    lengths = [len(row[2].replace("|", "").replace("2", "")) for row in cubes]
    full = [n for i, n in enumerate(lengths) if i % 10]
    print(f"{len(cubes)} cubes; {len(full)} full scrambles: "
          f"{sum(full) / len(full):.1f} moves on average, {min(full)}-{max(full)}")
