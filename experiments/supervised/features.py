"""What the network sees: 380 numbers per position.

324 for the colours (54 stickers x 6), 12 for the last move and 44 hand-made
ones. The saved networks depend on every detail here, so do not change it.
"""
import numpy as np

MOVES = ["U", "U'", "D", "D'", "L", "L'", "R", "R'", "F", "F'", "B", "B'"]
MOVE_TO_IDX = {move: i for i, move in enumerate(MOVES)}
INPUT_SIZE = 380

U, D, F, B, L, R = range(6)
CROSS = [((U, 2, 1), (F, 0, 1)), ((U, 1, 2), (R, 0, 1)),
         ((U, 0, 1), (B, 0, 1)), ((U, 1, 0), (L, 0, 1))]
EDGES = CROSS + [((D, 0, 1), (F, 2, 1)), ((D, 1, 0), (L, 2, 1)),
                 ((D, 2, 1), (B, 2, 1)), ((D, 1, 2), (R, 2, 1)),
                 ((F, 1, 0), (L, 1, 2)), ((F, 1, 2), (R, 1, 0)),
                 ((B, 1, 2), (L, 1, 0)), ((B, 1, 0), (R, 1, 2))]
CORNERS = [[(U, 2, 2), (F, 0, 2), (R, 0, 0)], [(U, 0, 2), (R, 0, 2), (B, 0, 0)],
           [(U, 0, 0), (B, 0, 2), (L, 0, 0)], [(U, 2, 0), (L, 0, 2), (F, 0, 0)],
           [(D, 0, 2), (F, 2, 2), (R, 2, 0)], [(D, 2, 2), (R, 2, 2), (B, 2, 0)],
           [(D, 2, 0), (B, 2, 2), (L, 2, 0)], [(D, 0, 0), (L, 2, 2), (F, 2, 0)]]


def detect_phase(state):
    """Which of the six networks is asked (0 = solved).

    6 white cross, 1 white corners, 2 middle layer, 3 yellow cross present,
    4 last corners, 5 last edges. "Yellow cross" is checked before the white
    side, so it can also be met by chance early on; the networks were trained
    with this quirk.
    """
    if all(np.all(state[i] == i) for i in range(6)):
        return 0
    if np.all(state[D] == D):
        pairs = all(state[f][2, 0] == state[f][2, 2] for f in (F, R, B, L))
        return 5 if pairs else 4
    d = state[D]
    if d[0, 1] == D and d[1, 0] == D and d[1, 2] == D and d[2, 1] == D:
        return 3
    if np.all(state[U] == U):
        return 2
    if all(state[p] == p[0] and state[q] == q[0] for p, q in CROSS):
        return 1
    return 6


def hand_made_features(state):
    share_right = [np.sum(state[f] == f) / 9.0 for f in range(6)]
    edges = [float(state[p] == p[0] and state[q] == q[0]) for p, q in EDGES]
    corners = [float({state[p] for p in c} == {p[0] for p in c}) for c in CORNERS]
    disorder = []
    for f in range(6):
        share = np.unique(state[f], return_counts=True)[1] / 9.0
        disorder.append(-np.sum(share * np.log2(share + 1e-10)) / 3.17)
    phase = detect_phase(state)
    phases = [float(phase == p) for p in range(1, 7)]
    centres = [float(state[f][1, 1] == f) for f in range(6)]
    return np.array(share_right + edges + corners + disorder + phases + centres,
                    dtype=np.float32)


def network_input(state, last_move=None):
    """`last_move` is an index into MOVES or None."""
    colours = np.zeros((54, 6), dtype=np.float32)
    colours[np.arange(54), state.flatten()] = 1
    last = np.zeros(12, dtype=np.float32)
    if last_move is not None:
        last[last_move] = 1
    return np.concatenate([colours.flatten(), last, hand_made_features(state)])
