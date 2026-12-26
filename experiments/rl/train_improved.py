"""Attempt 2: start with easy scrambles and reward progress.

Kept as it was run in March 2026. Known mistake: `count_solved_pieces` compares
colours (0-5) with sticker numbers (0-53). A solved cube counts as 1 of 54
right, so the "progress" that was rewarded was not progress.

    cd experiments
    python -m rl.train_improved
"""
import torch
import numpy as np
from tqdm import tqdm
from rl import CHECKPOINTS
from rl.cube_env import CubeEnv
from rl.dqn_agent import DQNAgent
import copy
from rubiks_cube import RubiksCube

def count_solved_pieces(state):
    """Meant to count the stickers in the right place; see the note above."""
    solved_state = np.arange(54).reshape(6, 3, 3)
    return np.sum(state == solved_state)

def compute_dense_reward(cube, solved):
    """Dense reward based on progress"""
    if solved:
        return 100.0

    # Reward for correct pieces
    correct_pieces = count_solved_pieces(cube.state)
    return (correct_pieces / 54.0) - 0.1  # Normalize to [-0.1, 1.0]

class ImprovedCubeEnv(CubeEnv):
    def __init__(self, max_steps=50, use_dense_reward=True):
        super().__init__(max_steps)
        self.use_dense_reward = use_dense_reward
        self.prev_correct = 0

    def reset(self, scramble_moves=None):
        state = super().reset(scramble_moves)
        self.prev_correct = count_solved_pieces(self.cube.state)
        return state

    def step(self, action):
        from rl.cube_env import MOVES
        move = MOVES[action]
        self.cube.step(move)
        self.steps += 1

        state = self._get_state()
        solved = self.cube.is_solved()
        done = solved or self.steps >= self.max_steps

        if self.use_dense_reward:
            if solved:
                reward = 100.0
            else:
                current_correct = count_solved_pieces(self.cube.state)
                # Reward improvement, penalize regression
                reward = (current_correct - self.prev_correct) * 0.5 - 0.1
                self.prev_correct = current_correct
        else:
            reward = 100.0 if solved else -0.1

        info = {'solved': solved, 'steps': self.steps}
        return state, reward, done, info

def train_with_curriculum(episodes=50000, start_difficulty=3, max_difficulty=15):
    """Train with curriculum learning - start easy, increase difficulty"""
    env = ImprovedCubeEnv(max_steps=50, use_dense_reward=True)
    agent = DQNAgent(state_dim=54, action_dim=12, lr=3e-4)

    print(f"Device: {agent.device}")
    print(f"Training with curriculum learning\n")

    episode_rewards = []
    solved_count = 0
    current_difficulty = start_difficulty

    for episode in tqdm(range(episodes), desc="Training"):
        state = env.reset(scramble_moves=current_difficulty)
        episode_reward = 0

        for step in range(env.max_steps):
            action = agent.select_action(state, training=True)
            next_state, reward, done, info = env.step(action)

            agent.memory.push(state, action, reward, next_state, done)
            agent.train_step(batch_size=256)

            state = next_state
            episode_reward += reward

            if done:
                if info['solved']:
                    solved_count += 1
                break

        episode_rewards.append(episode_reward)
        agent.decay_epsilon()

        if episode % 10 == 0:
            agent.update_target_network()

        # Curriculum: increase difficulty when solving well
        if episode % 500 == 0 and episode > 0:
            solve_rate = solved_count / 500
            if solve_rate > 0.7 and current_difficulty < max_difficulty:
                current_difficulty += 1
                print(f"\nIncreased difficulty to {current_difficulty} moves")

            avg_reward = np.mean(episode_rewards[-500:])
            print(f"\nEpisode {episode}")
            print(f"  Difficulty: {current_difficulty} moves")
            print(f"  Avg Reward: {avg_reward:.2f}")
            print(f"  Solve Rate: {solve_rate:.1%}")
            print(f"  Epsilon: {agent.epsilon:.3f}")

            solved_count = 0

            if episode % 2500 == 0:
                agent.save(CHECKPOINTS / f'curriculum_ep{episode}.pth')

    agent.save(CHECKPOINTS / 'curriculum_final.pth')
    print("\nTraining complete!")
    return agent

if __name__ == '__main__':
    CHECKPOINTS.mkdir(exist_ok=True)
    agent = train_with_curriculum(episodes=50000)
