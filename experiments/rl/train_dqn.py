"""Attempt 1: a deep Q-network (DQN) on scrambles of 5 to 14 moves.

    cd experiments
    python -m rl.train_dqn
"""
import torch
import numpy as np
from tqdm import tqdm
from rl import CHECKPOINTS
from rl.cube_env import CubeEnv
from rl.dqn_agent import DQNAgent

def train_dqn(episodes=10000, max_steps=100, batch_size=128,
              target_update_freq=10, save_freq=100):
    """Train DQN agent"""
    env = CubeEnv(max_steps=max_steps)
    agent = DQNAgent(state_dim=54, action_dim=12)

    print(f"Device: {agent.device}")
    print(f"Training for {episodes} episodes\n")

    episode_rewards = []
    episode_lengths = []
    solved_count = 0

    for episode in tqdm(range(episodes), desc="Training"):
        state = env.reset(scramble_moves=np.random.randint(5, 15))
        episode_reward = 0

        for step in range(max_steps):
            action = agent.select_action(state, training=True)
            next_state, reward, done, info = env.step(action)

            agent.memory.push(state, action, reward, next_state, done)
            loss = agent.train_step(batch_size)

            state = next_state
            episode_reward += reward

            if done:
                if info['solved']:
                    solved_count += 1
                break

        episode_rewards.append(episode_reward)
        episode_lengths.append(step + 1)
        agent.decay_epsilon()

        # Update target network
        if episode % target_update_freq == 0:
            agent.update_target_network()

        # Logging
        if episode % 100 == 0 and episode > 0:
            avg_reward = np.mean(episode_rewards[-100:])
            avg_length = np.mean(episode_lengths[-100:])
            solve_rate = solved_count / 100
            print(f"\nEpisode {episode}")
            print(f"  Avg Reward: {avg_reward:.2f}")
            print(f"  Avg Length: {avg_length:.1f}")
            print(f"  Solve Rate: {solve_rate:.1%}")
            print(f"  Epsilon: {agent.epsilon:.3f}")
            print(f"  Buffer Size: {len(agent.memory)}")
            solved_count = 0

        # Save checkpoint
        if episode % save_freq == 0 and episode > 0:
            agent.save(CHECKPOINTS / f'dqn_ep{episode}.pth')

    # Final save
    agent.save(CHECKPOINTS / 'dqn_final.pth')
    print("\nTraining complete!")
    return agent

def test_agent(agent, num_tests=100, scramble_moves=15):
    """Test trained agent"""
    env = CubeEnv(max_steps=100)
    solved = 0
    total_steps = []

    for _ in tqdm(range(num_tests), desc="Testing"):
        state = env.reset(scramble_moves=scramble_moves)

        for step in range(100):
            action = agent.select_action(state, training=False)
            state, reward, done, info = env.step(action)

            if done:
                if info['solved']:
                    solved += 1
                    total_steps.append(step + 1)
                break

    print(f"\n{'='*60}")
    print(f"Test Results ({num_tests} cubes, {scramble_moves} scramble moves)")
    print(f"{'='*60}")
    print(f"Solved: {solved}/{num_tests} ({100*solved/num_tests:.1f}%)")
    if total_steps:
        print(f"Avg Steps: {np.mean(total_steps):.1f}")
        print(f"Range: {np.min(total_steps)}-{np.max(total_steps)}")

if __name__ == '__main__':
    CHECKPOINTS.mkdir(exist_ok=True)

    # Train
    agent = train_dqn(episodes=10000, max_steps=100)

    # Test
    test_agent(agent, num_tests=100, scramble_moves=10)
