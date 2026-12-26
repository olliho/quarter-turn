"""Solves the cube with fixed rules, layer by layer (the beginner's method).

No search and no learning: every step looks for one piece and applies the turns
that bring it home. `solution.py` makes the result shorter.
"""
import numpy as np

from rubiks_cube import RubiksCube


class SolverStageError(Exception):
    """Raised when a phase ends without reaching its goal."""


class HeuristicSolver:
    """Turns the given cube until it is solved and records the moves."""

    STAGES = ["Cross", "Corners", "Middle", "Yellow Cross", "Yellow OLL",
              "Yellow Corners PLL", "Yellow Edges PLL"]

    def __init__(self, cube, verbose=False):
        self.cube = cube
        self.moves = []
        self.verbose = verbose

    def solve(self):
        """Solves the cube and returns the list of moves."""
        self.moves = []
        if self.cube.is_solved():
            return self.moves
        for phase in range(len(self.STAGES)):
            self.solve_phase(phase)
        return self.moves

    def solve_phase(self, phase, order=range(4)):
        """Runs one of the seven phases; the phases before it must be done.

        `order` says in which order the four pieces of a layer are solved.
        """
        steps = [self._solve_white_cross, self._solve_white_corners,
                 self._solve_middle_layer, self._solve_yellow_cross,
                 self._solve_yellow_corners_oll, self._solve_yellow_corners_pll,
                 self._solve_yellow_edges_pll]
        if phase < 3:
            steps[phase](order)
        else:
            steps[phase]()
        stage = self.STAGES[phase]
        if not self._check_stage(stage):
            raise SolverStageError(f"Phase {stage!r} did not reach its goal.")
        if self.verbose:
            print(f"{stage}: done after {len(self.moves)} moves")

    def _step(self, move):
        self.cube.step(move)
        self.moves.append(move)

    def _check_stage(self, stage):
        """Checks if a specific stage is solved."""
        if stage == "Cross":
            # Check 4 U edges (White=0)
            # Map: U-pos, U-color, Side-pos, Side-color
            checks = [
                ((0, 2, 1), 0, (2, 0, 1), 2), # U-F (Green)
                ((0, 1, 2), 0, (5, 0, 1), 5), # U-R (Red)
                ((0, 0, 1), 0, (3, 0, 1), 3), # U-B (Blue)
                ((0, 1, 0), 0, (4, 0, 1), 4)  # U-L (Orange)
            ]
            for u, uc, s, sc in checks:
                if self.cube.state[u] != uc or self.cube.state[s] != sc: return False
            return True

        elif stage == "Corners":
            if not self._check_stage("Cross"): return False
            # Check 4 U corners. Format: List of positions, Set of colors
            checks = [
                ([(0, 2, 2), (2, 0, 2), (5, 0, 0)], {0, 2, 5}), # UFR
                ([(0, 0, 2), (5, 0, 2), (3, 0, 0)], {0, 5, 3}), # URB
                ([(0, 0, 0), (3, 0, 2), (4, 0, 0)], {0, 3, 4}), # UBL
                ([(0, 2, 0), (4, 0, 2), (2, 0, 0)], {0, 4, 2})  # ULF
            ]
            for pos_list, colors in checks:
                current = {self.cube.state[p] for p in pos_list}
                if current != colors: return False
                # Check orientation (White on U face, which is pos_list[0])
                if self.cube.state[pos_list[0]] != 0: return False
            return True

        elif stage == "Middle":
            if not self._check_stage("Corners"): return False
            # Check 4 middle edges
            checks = [
                ((2, 1, 2), 2, (5, 1, 0), 5), # FR
                ((5, 1, 2), 5, (3, 1, 0), 3), # RB
                ((3, 1, 2), 3, (4, 1, 0), 4), # BL
                ((4, 1, 2), 4, (2, 1, 0), 2)  # LF
            ]
            for f1, c1, f2, c2 in checks:
                if self.cube.state[f1] != c1 or self.cube.state[f2] != c2: return False
            return True

        elif stage == "Yellow Cross":
            # Check D face (1) edges: (0,1), (1,0), (1,2), (2,1)
            d = self.cube.state[1]
            return d[0,1] == 1 and d[1,0] == 1 and d[1,2] == 1 and d[2,1] == 1

        elif stage == "Yellow OLL":
            # Check D face is all Yellow (1)
            return np.all(self.cube.state[1] == 1)

        elif stage == "Yellow Corners PLL":
            # Check headlights on all 4 sides (Row 2 of F, R, B, L)
            for f in [2, 3, 4, 5]:
                if self.cube.state[f][2,0] != self.cube.state[f][2,2]: return False
            return True

        elif stage == "Yellow Edges PLL":
            return self.cube.is_solved()

        return False

    def _find_edge(self, c1, c2):
        """Locates an edge piece with colors c1 and c2."""
        edges_map = [
            ((0, 2, 1), (2, 0, 1)), ((0, 1, 0), (4, 0, 1)),
            ((0, 0, 1), (3, 0, 1)), ((0, 1, 2), (5, 0, 1)),
            ((1, 0, 1), (2, 2, 1)), ((1, 1, 0), (4, 2, 1)),
            ((1, 2, 1), (3, 2, 1)), ((1, 1, 2), (5, 2, 1)),
            ((2, 1, 0), (4, 1, 2)), ((2, 1, 2), (5, 1, 0)),
            ((3, 1, 2), (4, 1, 0)), ((3, 1, 0), (5, 1, 2))
        ]
        for p1, p2 in edges_map:
            val1 = self.cube.state[p1]
            val2 = self.cube.state[p2]
            if val1 == c1 and val2 == c2: return p1, p2
            if val1 == c2 and val2 == c1: return p2, p1
        return None, None

    def _find_corner(self, c1, c2, c3):
        """Locates a corner piece with colors c1, c2, c3."""
        corners_map = [
            [(0, 2, 2), (2, 0, 2), (5, 0, 0)], # UFR
            [(0, 0, 2), (5, 0, 2), (3, 0, 0)], # URB
            [(0, 0, 0), (3, 0, 2), (4, 0, 0)], # UBL
            [(0, 2, 0), (4, 0, 2), (2, 0, 0)], # ULF
            [(1, 0, 2), (2, 2, 2), (5, 2, 0)], # DFR
            [(1, 2, 2), (5, 2, 2), (3, 2, 0)], # DRB
            [(1, 2, 0), (3, 2, 2), (4, 2, 0)], # DBL
            [(1, 0, 0), (4, 2, 2), (2, 2, 0)]  # DLF
        ]
        target_colors = sorted([c1, c2, c3])
        for corner in corners_map:
            current_vals = [self.cube.state[p] for p in corner]
            if sorted(current_vals) == target_colors:
                faces = [p[0] for p in corner]
                return faces, corner, current_vals
        return None, None, None

    def _solve_white_cross(self, order):
        """Solves the White Cross (Edges)."""
        # Order: Green(2), Red(5), Blue(3), Orange(4)
        targets = [(2, 'F'), (5, 'R'), (3, 'B'), (4, 'L')]
        for i in order:
            color, face_char = targets[i]
            self._solve_edge(0, color, face_char)

    def _solve_edge(self, c1, c2, side_face_char):
        """Moves edge (c1, c2) to U face aligned with side_face_char."""
        face_map = {'F': 2, 'R': 5, 'B': 3, 'L': 4}
        target_side_idx = face_map[side_face_char]
        face_chars = {2:'F', 5:'R', 3:'B', 4:'L'}
        right_neighbor = {2: 5, 5: 3, 3: 4, 4: 2} # F->R->B->L

        for _ in range(20): # Retry limit
            (wf, wr, wc), (cf, cr, cc) = self._find_edge(c1, c2)

            # 1. Solved?
            if wf == 0 and cf == target_side_idx: return

            # 2. On U Layer (White on U or Side-Top)
            if wf == 0 or (wf in face_map.values() and wr == 0):
                # Move to D
                s_idx = cf if wf == 0 else wf
                s_char = face_chars[s_idx]
                self._step(f"{s_char}2")
                self._step("D")
                self._step(f"{s_char}2")
                continue

            # 3. On Middle Layer (Side-Middle)
            if wf in face_map.values() and wr == 1:
                # Move to D
                f_char = face_chars[wf]
                if wc == 2: # Right side of face
                    self._step(f_char)
                    self._step("D")
                    self._step(f"{f_char}'")
                else: # Left side of face
                    self._step(f"{f_char}'")
                    self._step("D")
                    self._step(f_char)
                continue

            # 4. On D Layer (White on D or Side-Bottom)
            # First, align with target side
            curr_side = cf if wf == 1 else wf
            order = [2, 5, 3, 4] # F, R, B, L
            try:
                curr_idx = order.index(curr_side)
                tgt_idx = order.index(target_side_idx)
                diff = (tgt_idx - curr_idx) % 4

                if diff != 0:
                    if diff == 1: self._step("D")
                    elif diff == 2: self._step("D2")
                    elif diff == 3: self._step("D'")
                    continue
            except ValueError:
                self._step("D")
                continue

            # Now aligned under target
            if wf == 1: # White on D
                self._step(f"{side_face_char}2")
                return
            else: # White on Side (Inverted)
                # Algo: D R F' R' (relative to Face)
                r_idx = right_neighbor[target_side_idx]
                r_char = face_chars[r_idx]
                f_char = side_face_char

                self._step("D")
                self._step(r_char)
                self._step(f"{f_char}'")
                self._step(f"{r_char}'")
                return

    def _solve_white_corners(self, order):
        """Solves the 4 White Corners."""
        # Targets: White(0) + Side1 + Side2.
        # We define the target slot by the colors and the 'Right' face for the algorithm.
        targets = [
            ([0, 2, 5], 'R'), # UFR (Green-Red)
            ([0, 5, 3], 'B'), # URB (Red-Blue)
            ([0, 3, 4], 'L'), # UBL (Blue-Orange)
            ([0, 4, 2], 'F')  # ULF (Orange-Green)
        ]
        for i in order:
            self._solve_corner(*targets[i])

    def _solve_corner(self, colors, r_face_char):
        """
        Moves the corner defined by `colors` to its target slot.
        Uses the 'Right' face of the slot (r_face_char) to apply R' D' R D.
        """
        target_faces = set(colors) # e.g. {0, 2, 5}

        for _ in range(20): # Loop limit
            faces, coords, vals = self._find_corner(*colors)
            faces_set = set(faces)

            # 1. Check if Solved (Correct slot AND White is on U)
            if faces_set == target_faces:
                # Find value on U face (0)
                u_val = -1
                for i in range(3):
                    if coords[i][0] == 0: u_val = vals[i]

                if u_val == 0: return # Solved

                # Correct slot, wrong orientation: Apply Algo
                self._apply_corner_algo(r_face_char)
                continue

            # 2. If in U layer (Wrong slot): Bring to D
            if 0 in faces_set:
                # Use the R-face of the *current* slot to bring it down
                wrong_r = self._get_r_face_for_slot(faces_set)
                self._step(f"{wrong_r}'")
                self._step("D'")
                self._step(wrong_r)
                continue

            # 3. If in D layer
            if 1 in faces_set:
                # Check if under target slot
                # Target faces: {0, A, B}. Current faces: {1, X, Y}.
                # It is under target if {X, Y} == {A, B}.
                target_sides = target_faces - {0}
                current_sides = faces_set - {1}

                if target_sides == current_sides:
                    # Aligned under target: Apply Algo to insert
                    self._apply_corner_algo(r_face_char)
                else:
                    # Not aligned: Rotate D
                    self._step("D")
                continue

    def _get_r_face_for_slot(self, faces_set):
        """Returns the 'Right' face character for a given corner slot."""
        if faces_set == {0, 2, 5}: return 'R' # UFR
        if faces_set == {0, 5, 3}: return 'B' # URB
        if faces_set == {0, 3, 4}: return 'L' # UBL
        if faces_set == {0, 4, 2}: return 'F' # ULF
        return 'R'

    def _apply_corner_algo(self, r_face):
        """Applies R' D' R D using the specified Right face."""
        self._step(f"{r_face}'")
        self._step("D'")
        self._step(r_face)
        self._step("D")

    def _solve_middle_layer(self, order):
        """Solves the Middle Layer (Second Layer) edges."""
        # Edges: (Front, Right), (Right, Back), (Back, Left), (Left, Front)
        # Colors: Green(2), Red(5), Blue(3), Orange(4)
        targets = [(2, 5), (5, 3), (3, 4), (4, 2)]

        for i in order:
            self._solve_middle_edge_inverted(*targets[i])

    def _solve_middle_edge_inverted(self, c1, c2):
        """Moves edge (c1, c2) from D layer to its correct middle slot."""
        for _ in range(40):
            p1, p2 = self._find_edge(c1, c2)

            # 1. Check if solved (Colors match the faces they are on)
            if self.cube.state[p1] == p1[0] and self.cube.state[p2] == p2[0]:
                return

            # 2. Check if stuck in Middle Layer (Row 1 of side faces)
            if p1[0] in [2,3,4,5] and p2[0] in [2,3,4,5]:
                # Pop it out using the Right Algo on p1's face
                rel = self._get_relation(p1[0], p2[0])
                if rel == 'right': self._middle_algo_right_inverted(p1[0], p2[0])
                else: self._middle_algo_left_inverted(p1[0], p2[0])
                continue

            # 3. Edge is in Bottom Layer (D) - treating as Top
            if p1[0] == 1: u_part, side_part = p1, p2
            elif p2[0] == 1: u_part, side_part = p2, p1
            else:
                # Should not happen if logic is correct
                continue

            side_color = self.cube.state[side_part]
            u_color = self.cube.state[u_part] # Color on D face

            # Align side part with its center
            align_limit = 0
            while side_part[0] != side_color and align_limit < 4:
                self._step('D')
                p1, p2 = self._find_edge(c1, c2)
                if p1[0] == 1: u_part, side_part = p1, p2
                else: u_part, side_part = p2, p1
                align_limit += 1

            # Apply algorithm based on direction of target slot
            rel = self._get_relation(side_color, u_color)
            if rel == 'right': self._middle_algo_right_inverted(side_color, u_color)
            elif rel == 'left': self._middle_algo_left_inverted(side_color, u_color)

    def _get_relation(self, face, neighbor):
        """Returns 'right' or 'left' if neighbor is adjacent to face."""
        adj = {
            2: (4, 5), # F: L, R
            5: (2, 3), # R: F, B
            3: (5, 4), # B: R, L
            4: (3, 2)  # L: B, F
        }
        l, r = adj[face]
        if neighbor == r: return 'right'
        if neighbor == l: return 'left'
        return None

    def _middle_algo_right_inverted(self, front, right):
        """Applies D' R' D R D F D' F' (Inverted U->D)"""
        f, r = RubiksCube.MOVES[front], RubiksCube.MOVES[right]
        self._step("D'")
        self._step(f"{r}'")
        self._step('D')
        self._step(r)
        self._step('D')
        self._step(f)
        self._step("D'")
        self._step(f"{f}'")

    def _middle_algo_left_inverted(self, front, left):
        """Applies D L D' L' D' F' D F (Inverted U->D)"""
        f, l = RubiksCube.MOVES[front], RubiksCube.MOVES[left]
        self._step('D')
        self._step(l)
        self._step("D'")
        self._step(f"{l}'")
        self._step("D'")
        self._step(f"{f}'")
        self._step('D')
        self._step(f)

    def _step_mapped(self, move):
        """Executes a move mapped from U-layer perspective to D-layer."""
        # Mapping: U->D', D->U', F->B, B->F, L->L, R->R
        # U and D are inverted because x2 rotation flips the normal.

        base = move[0]
        mod = move[1:] if len(move) > 1 else ""

        mapping = {'F': 'B', 'B': 'F', 'L': 'L', 'R': 'R'}

        if base in mapping:
            self._step(mapping[base] + mod)
        elif base == 'U':
            # U -> D
            new_base = 'D'
            self._step(new_base + mod)
        elif base == 'D':
            # D -> U
            new_base = 'U'
            self._step(new_base + mod)

    def _apply_mapped_algo(self, algo):
        for move in algo.split():
            self._step_mapped(move)

    def _solve_yellow_cross(self):
        """Orients Yellow edges on D."""
        # Virtual positions on D face (1):
        # Back(0,1), Left(1,0), Front(2,1), Right(1,2)

        def get_edges():
            s = self.cube.state[1]
            # [Virtual Front, Virtual Left, Virtual Back, Virtual Right]
            # Virtual Front = Physical Back (Row 2) -> s[2,1]
            # Virtual Left = Physical Left (Col 0) -> s[1,0]
            # Virtual Back = Physical Front (Row 0) -> s[0,1]
            # Virtual Right = Physical Right (Col 2) -> s[1,2]
            return [s[2,1]==1, s[1,0]==1, s[0,1]==1, s[1,2]==1]

        for _ in range(20):
            edges = get_edges()
            if all(edges): return

            edge_count = sum(edges)

            if edge_count == 0:
                # Dot: Apply algo to get L-shape
                self._apply_mapped_algo("F R U R' U' F'")
                continue

            if edge_count == 2:
                # Check for Line (Opposite)
                if (edges[0] and edges[2]) or (edges[1] and edges[3]):
                    # Align Horizontal (Left-Right i.e. 1 and 3)
                    if edges[0] and edges[2]:
                        self._step_mapped("U") # Rotate Front/Back -> Left/Right
                    self._apply_mapped_algo("F R U R' U' F'")
                    continue

                # Check for L-shape (Adjacent)
                # Target: Back-Left (Indices 2 and 1)
                indices = [i for i, e in enumerate(edges) if e]
                p1, p2 = indices

                # Find rotation to map {p1, p2} to {1, 2}
                for rot in range(4):
                    if {(p1 + rot) % 4, (p2 + rot) % 4} == {1, 2}:
                        for _ in range(rot): self._step_mapped("U")
                        self._apply_mapped_algo("F R U R' U' F'")
                        break
                continue

            # Fallback
            self._apply_mapped_algo("F R U R' U' F'")

    def _solve_yellow_corners_oll(self):
        """Orients all yellow corners to face D."""
        # Sune Algo: R U R' U R U2 R'
        algo = "R U R' U R U2 R'"

        for _ in range(100):
            # Count oriented corners (Yellow on D)
            # D indices: (0,0), (0,2), (2,0), (2,2)
            corners = [self.cube.state[1][0,0], self.cube.state[1][0,2],
                       self.cube.state[1][2,0], self.cube.state[1][2,2]]
            oriented_count = corners.count(1)

            if oriented_count == 4: return

            if oriented_count == 1:
                # Fish shape: Put oriented corner at Virtual Front-Left
                # Virtual Front is Physical Back (Row 2).
                # Virtual Left is Physical Left (Col 0).
                # Target: D[2,0] (Intersection of Row 2 and Col 0)
                limit = 0
                while self.cube.state[1][2,0] != 1 and limit < 4:
                    self._step_mapped("U")
                    limit += 1
                self._apply_mapped_algo(algo)
            else:
                # 0 or 2 corners oriented.
                # Heuristic: Align so that the Virtual Front-Left corner has Yellow on the Virtual Left face.
                # Virtual Left face is Physical Left (4).
                # The sticker at Virtual Front-Left on Face 4 is state[4][2,0].

                for _ in range(4):
                    if self.cube.state[4][2,0] == 1:
                        break
                    self._step_mapped("U")

                self._apply_mapped_algo(algo)

    def _solve_yellow_corners_pll(self):
        """Permutes corners so they match on the sides."""
        # Headlights Algo (A-perm): R' F R' B2 R F' R' B2 R2
        # Note: Mapped F->B, B->F.
        algo = "R' F R' B2 R F' R' B2 R2"

        def has_headlights(face_idx):
            # Row 2, Col 0 and 2
            return self.cube.state[face_idx][2,0] == self.cube.state[face_idx][2,2]

        for _ in range(10):
            # Check if all sides have matching corners
            sides = [2, 5, 3, 4] # F, R, B, L
            if all(has_headlights(f) for f in sides):
                break

            # Find a side with headlights
            found_face = None
            for f in sides:
                if has_headlights(f):
                    found_face = f
                    break

            if found_face:
                # Rotate D (Virtual U) to put headlights at Virtual Back (Physical Front, 2)
                limit = 0
                while not has_headlights(2) and limit < 4:
                    self._step_mapped("U")
                    limit += 1
                self._apply_mapped_algo(algo)
            else:
                # No headlights, apply algo from anywhere
                self._apply_mapped_algo(algo)

    def _solve_yellow_edges_pll(self):
        """Permutes edges to solve the cube."""
        # U-perm: R U' R U R U R U' R' U' R2
        algo = "R U' R U R U R U' R' U' R2"

        # 1. Align corners to centers
        # Check Face 2 (Front). Corner at [2,0] should match Center [1,1]
        limit = 0
        while self.cube.state[2][2,0] != self.cube.state[2][1,1] and limit < 4:
            self._step_mapped("U")
            limit += 1

        for _ in range(10):
            if self.cube.is_solved(): return

            # Find solved side (bar)
            # Check Row 2 of sides 2, 5, 3, 4
            sides = [2, 5, 3, 4]
            solved_face = None
            for f in sides:
                row = self.cube.state[f][2,:] # [c0, c1, c2]
                if row[0] == row[1] == row[2]:
                    solved_face = f
                    break

            if solved_face:
                # Map physical face to rotation index k
                # Solved at 2 (F): k=0
                # Solved at 5 (R): k=3
                # Solved at 3 (B): k=2
                # Solved at 4 (L): k=1
                k_map = {2: 0, 5: 3, 3: 2, 4: 1}
                self._apply_mapped_algo_rotated(algo, k_map[solved_face])
            else:
                # No solved bar, apply from anywhere
                self._apply_mapped_algo(algo)

    def _apply_mapped_algo_rotated(self, algo, k):
        """Applies mapped algo with a perspective rotation of k * 90 degrees."""
        faces = ['F', 'R', 'B', 'L']
        for move in algo.split():
            base = move[0]
            mod = move[1:]
            if base in faces:
                idx = faces.index(base)
                new_base = faces[(idx + k) % 4]
                self._step_mapped(new_base + mod)
            else:
                self._step_mapped(move)
