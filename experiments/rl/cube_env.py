"""The cube as a game for reinforcement learning: +100 for a solved cube,
-0.1 for every other move."""
import numpy as np
from rubiks_cube import RubiksCube

MOVES = ['U', 'U\'', 'D', 'D\'', 'L', 'L\'', 'R', 'R\'', 'F', 'F\'', 'B', 'B\'']

class CubeEnv:
    def __init__(self, max_steps=100):
        self.cube = RubiksCube()
        self.max_steps = max_steps
        self.steps = 0
        self.action_space = len(MOVES)
        self.state_dim = 54  # 6 faces * 9 stickers

    def reset(self, scramble_moves=None):
        """Reset cube and scramble"""
        self.cube = RubiksCube()
        if scramble_moves is None:
            scramble_moves = np.random.randint(10, 20)
        self.cube.scramble(moves=scramble_moves)
        self.steps = 0
        return self._get_state()

    def step(self, action):
        """Execute action and return (state, reward, done, info)"""
        move = MOVES[action]
        self.cube.step(move)
        self.steps += 1

        state = self._get_state()
        reward = self._compute_reward()
        done = self.cube.is_solved() or self.steps >= self.max_steps
        info = {'solved': self.cube.is_solved(), 'steps': self.steps}

        return state, reward, done, info

    def _get_state(self):
        """Convert cube state to flat vector"""
        return self.cube.state.flatten()

    def _compute_reward(self):
        """Reward function"""
        if self.cube.is_solved():
            return 100.0  # Large reward for solving

        # Sparse reward: small penalty per step
        return -0.1
