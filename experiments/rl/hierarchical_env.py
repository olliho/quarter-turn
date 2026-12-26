"""Attempt 3: one agent for each phase.

Kept as it was run in March 2026. Known mistake: the checks below look for
white = 4 and yellow = 13, but in this project white is 0 and yellow is 1. So
no phase was ever recognised as done, not even on a solved cube, and the
agents were never rewarded.
"""
import numpy as np
from rubiks_cube import RubiksCube
from rl.cube_env import MOVES

def check_white_cross(state):
    """Check if white cross is complete"""
    white_face = state[0]  # White is face 0
    yellow_face = state[5]  # Yellow opposite

    # White center and edges must be white
    if white_face[1, 1] != 4:  # Center
        return False
    edges = [(0, 1), (1, 0), (1, 2), (2, 1)]
    for r, c in edges:
        if white_face[r, c] != 4:
            return False

    # Edge pieces on adjacent faces must match their center
    # This is simplified - just check white edges are in place
    return True

def check_white_corners(state):
    """Check if white corners are complete (assumes white cross done)"""
    if not check_white_cross(state):
        return False

    white_face = state[0]
    corners = [(0, 0), (0, 2), (2, 0), (2, 2)]
    for r, c in corners:
        if white_face[r, c] != 4:
            return False
    return True

def check_middle_layer(state):
    """Check if middle layer is complete (assumes white face done)"""
    if not check_white_corners(state):
        return False

    # Check middle edges on all side faces (1,2,3,4)
    for face_idx in [1, 2, 3, 4]:
        face = state[face_idx]
        # Middle row edges
        if face[1, 0] != face[1, 1] or face[1, 2] != face[1, 1]:
            return False
    return True

def check_yellow_cross(state):
    """Check if yellow cross is complete (assumes middle layer done)"""
    if not check_middle_layer(state):
        return False

    yellow_face = state[5]
    if yellow_face[1, 1] != 13:  # Yellow center
        return False
    edges = [(0, 1), (1, 0), (1, 2), (2, 1)]
    for r, c in edges:
        if yellow_face[r, c] != 13:
            return False
    return True

def check_yellow_face(state):
    """Check if entire yellow face is complete"""
    if not check_yellow_cross(state):
        return False

    yellow_face = state[5]
    return np.all(yellow_face == 13)

def detect_phase(state):
    """Detect current solving phase (0=solved, 1-6=phases)"""
    if check_yellow_face(state):
        # Check if fully solved
        solved_state = np.arange(54).reshape(6, 3, 3)
        if np.array_equal(state, solved_state):
            return 0  # Solved
        return 6  # Yellow face done, need to solve last layer
    if check_yellow_cross(state):
        return 5  # Yellow cross done, need to complete yellow face
    if check_middle_layer(state):
        return 4  # Middle layer done, need yellow cross
    if check_white_corners(state):
        return 3  # White corners done, need middle layer
    if check_white_cross(state):
        return 2  # White cross done, need white corners
    return 1  # Need white cross

class HierarchicalCubeEnv:
    """Environment that rewards phase completion without destroying previous phases"""

    def __init__(self, target_phase=1, max_steps=30, prev_phase_agents=None):
        self.cube = RubiksCube()
        self.target_phase = target_phase
        self.max_steps = max_steps
        self.steps = 0
        self.prev_phase_agents = prev_phase_agents or {}

    def reset(self, scramble_moves=10):
        """Reset, scramble, then complete previous phases"""
        self.cube = RubiksCube()
        self.cube.scramble(moves=scramble_moves)

        # Use previous phase agents to reach target_phase-1
        if self.target_phase > 1 and self.prev_phase_agents:
            for phase in range(1, self.target_phase):
                if phase not in self.prev_phase_agents:
                    continue

                agent = self.prev_phase_agents[phase]
                for _ in range(30):
                    current_phase = detect_phase(self.cube.state)
                    if current_phase >= phase:
                        break

                    state = self.cube.state.flatten()
                    action = agent.select_action(state, training=False)
                    self.cube.step(MOVES[action])

        self.steps = 0
        return self.cube.state.flatten()

    def step(self, action):
        """Execute action with phase-aware rewards"""
        move = MOVES[action]
        prev_phase = detect_phase(self.cube.state)

        self.cube.step(move)
        self.steps += 1

        current_phase = detect_phase(self.cube.state)
        state = self.cube.state.flatten()
        done = False

        # Reward structure
        if current_phase == 0:
            # Fully solved!
            reward = 100.0
            done = True
        elif current_phase > prev_phase:
            # Progressed to next phase
            reward = 50.0
            if current_phase >= self.target_phase:
                done = True
        elif current_phase == prev_phase and current_phase == self.target_phase:
            # Maintaining target phase (good)
            reward = 0.0
        elif current_phase < prev_phase:
            # Regressed (destroyed previous work) - BAD
            reward = -10.0
        else:
            # No progress
            reward = -0.1

        if self.steps >= self.max_steps:
            done = True

        info = {
            'phase': current_phase,
            'target_phase': self.target_phase,
            'phase_complete': current_phase >= self.target_phase
        }

        return state, reward, done, info
