"""The cube: 6 faces with 3 x 3 stickers, and the 18 turns.

`state[face, row, column]` holds a colour from 0 to 5. Every face is stored as
seen from outside, in this unfolded layout (faces in the order U D F B L R):

        U
      L F R B
        D
"""
import random

import numpy as np


class RubiksCube:
    U, D, F, B, L, R = 0, 1, 2, 3, 4, 5
    COLORS = {0: "W", 1: "Y", 2: "G", 3: "B", 4: "O", 5: "R"}
    MOVES = ["U", "D", "F", "B", "L", "R"]
    OPPOSITE = {"U": "D", "D": "U", "F": "B", "B": "F", "L": "R", "R": "L"}
    QUARTER_TURNS = {"": 1, "2": 2, "'": 3}

    def __init__(self):
        self.reset()

    def reset(self):
        self.state = np.zeros((6, 3, 3), dtype=int)
        for face in range(6):
            self.state[face] = face

    def is_solved(self):
        return all(np.all(self.state[face] == face) for face in range(6))

    @classmethod
    def is_move(cls, move):
        return move[:1] in cls.MOVES and move[1:] in cls.QUARTER_TURNS

    def step(self, move):
        """Turns a face: "R" clockwise, "R'" anticlockwise, "R2" half a turn."""
        if not self.is_move(move):
            raise ValueError(f"Unknown move: {move!r}")
        for _ in range(self.QUARTER_TURNS[move[1:]]):
            self._rotate_face(move[0])

    def _rotate_face(self, face):
        s = self.state
        U, D, F, B, L, R = self.U, self.D, self.F, self.B, self.L, self.R
        index = self.MOVES.index(face)
        s[index] = np.rot90(s[index], k=-1)

        if face == "U":  # top rows: F -> L -> B -> R -> F
            temp = s[F, 0, :].copy()
            s[F, 0, :] = s[R, 0, :]
            s[R, 0, :] = s[B, 0, :]
            s[B, 0, :] = s[L, 0, :]
            s[L, 0, :] = temp
        elif face == "D":  # bottom rows: F -> R -> B -> L -> F
            temp = s[F, 2, :].copy()
            s[F, 2, :] = s[L, 2, :]
            s[L, 2, :] = s[B, 2, :]
            s[B, 2, :] = s[R, 2, :]
            s[R, 2, :] = temp
        elif face == "F":  # U -> R -> D -> L -> U
            temp = s[U, 2, :].copy()
            s[U, 2, :] = np.flip(s[L, :, 2])
            s[L, :, 2] = s[D, 0, :]
            s[D, 0, :] = np.flip(s[R, :, 0])
            s[R, :, 0] = temp
        elif face == "B":  # U -> L -> D -> R -> U
            temp = s[U, 0, :].copy()
            s[U, 0, :] = s[R, :, 2]
            s[R, :, 2] = np.flip(s[D, 2, :])
            s[D, 2, :] = s[L, :, 0]
            s[L, :, 0] = np.flip(temp)
        elif face == "L":  # U -> F -> D -> B -> U
            temp = s[U, :, 0].copy()
            s[U, :, 0] = np.flip(s[B, :, 2])
            s[B, :, 2] = np.flip(s[D, :, 0])
            s[D, :, 0] = s[F, :, 0]
            s[F, :, 0] = temp
        elif face == "R":  # U -> B -> D -> F -> U
            temp = s[U, :, 2].copy()
            s[U, :, 2] = s[F, :, 2]
            s[F, :, 2] = s[D, :, 2]
            s[D, :, 2] = np.flip(s[B, :, 0])
            s[B, :, 0] = np.flip(temp)

    def scramble(self, moves=20, rng=random):
        """Turns random faces and returns the moves.

        A turn that would only undo or repeat an earlier one is never drawn:
        no face twice in a row, and no "R L R", because R and L do not touch.
        """
        done = []
        for _ in range(moves):
            faces = [f for f in self.MOVES if not self._is_wasted(f, done)]
            move = rng.choice(faces) + rng.choice(["", "'", "2"])
            self.step(move)
            done.append(move)
        return done

    @classmethod
    def _is_wasted(cls, face, done):
        if done and done[-1][0] == face:
            return True
        return (len(done) > 1 and done[-1][0] == cls.OPPOSITE[face]
                and done[-2][0] == face)

    def render_text(self):
        def row(face, r):
            return "".join(self.COLORS[int(c)] for c in self.state[face, r])

        middle = [self.L, self.F, self.R, self.B]
        lines = [f"    {row(self.U, r)}" for r in range(3)]
        lines += [" ".join(row(face, r) for face in middle) for r in range(3)]
        lines += [f"    {row(self.D, r)}" for r in range(3)]
        return "\n".join(lines)
