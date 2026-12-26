"""Play with the cube in a terminal: python python/cli.py"""
import time

from rubiks_cube import RubiksCube
from solution import PHASES, solve_in_phases

HELP = """Commands:
  scramble     turn the cube 20 times at random
  solve        solve it and show the moves of each phase
  watch        solve it turn by turn
  reset        back to the solved cube
  U R2 F' ...  turn faces (U D F B L R, ' = anticlockwise, 2 = half a turn)
  quit"""


def parse_moves(text):
    """Returns the moves in `text`, or None if one of them is unknown."""
    moves = text.upper().replace(",", " ").split()
    return moves if moves and all(map(RubiksCube.is_move, moves)) else None


def show_solution(cube, watch=False):
    phases = solve_in_phases(cube)
    for name, moves in zip(PHASES, phases):
        print(f"{name}: {' '.join(moves) or 'already done'}")
        for move in moves:
            cube.step(move)
            if watch:
                print(f"\n{move}\n{cube.render_text()}", flush=True)
                time.sleep(0.2)
    print(f"Solved in {sum(map(len, phases))} moves.")


def main():
    cube = RubiksCube()
    print(HELP)
    print(cube.render_text())
    while True:
        try:
            text = input("\n> ").strip()
        except EOFError:
            break
        command = text.lower()
        if command in ("quit", "exit"):
            break
        if command == "scramble":
            print("Scrambled with", " ".join(cube.scramble()))
        elif command in ("solve", "watch"):
            show_solution(cube, watch=command == "watch")
        elif command == "reset":
            cube.reset()
        elif parse_moves(text):
            for move in parse_moves(text):
                cube.step(move)
        else:
            print(HELP)
            continue
        print(cube.render_text())


if __name__ == "__main__":
    main()
