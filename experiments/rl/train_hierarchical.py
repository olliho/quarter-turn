"""Attempt 3: one agent for each phase. See the note in hierarchical_env.py.

    cd experiments
    python -m rl.train_hierarchical
"""
import torch
import numpy as np
from tqdm import tqdm
from rl import CHECKPOINTS
from rl.hierarchical_env import HierarchicalCubeEnv, detect_phase
from rl.dqn_agent import DQNAgent

def train_phase_agent(phase, episodes=5000, scramble_moves=10, prev_agents=None):
    """Train agent for specific phase"""
    env = HierarchicalCubeEnv(target_phase=phase, max_steps=30, prev_phase_agents=prev_agents)
    agent = DQNAgent(state_dim=54, action_dim=12, lr=1e-3, epsilon_decay=0.998)

    phase_names = {
        1: "White Cross",
        2: "White Corners",
        3: "Middle Layer",
        4: "Yellow Cross",
        5: "Yellow Face",
        6: "Final Layer"
    }

    print(f"\n{'='*60}")
    print(f"Training Phase {phase}: {phase_names[phase]}")
    print(f"{'='*60}\n")

    episode_rewards = []
    phase_complete_count = 0

    for episode in tqdm(range(episodes), desc=f"Phase {phase}"):
        state = env.reset(scramble_moves=scramble_moves)
        episode_reward = 0

        for step in range(env.max_steps):
            action = agent.select_action(state, training=True)
            next_state, reward, done, info = env.step(action)

            agent.memory.push(state, action, reward, next_state, done)
            agent.train_step(batch_size=128)

            state = next_state
            episode_reward += reward

            if done:
                if info['phase_complete']:
                    phase_complete_count += 1
                break

        episode_rewards.append(episode_reward)
        agent.decay_epsilon()

        if episode % 10 == 0:
            agent.update_target_network()

        if episode % 500 == 0 and episode > 0:
            avg_reward = np.mean(episode_rewards[-500:])
            success_rate = phase_complete_count / 500
            print(f"\nEpisode {episode}")
            print(f"  Avg Reward: {avg_reward:.2f}")
            print(f"  Success Rate: {success_rate:.1%}")
            print(f"  Epsilon: {agent.epsilon:.3f}")
            phase_complete_count = 0

    agent.save(CHECKPOINTS / f'phase_{phase}_agent.pth')
    print(f"\nPhase {phase} training complete!")
    return agent

def test_phase_agent(agent, phase, num_tests=100, prev_agents=None):
    """Test agent on specific phase"""
    env = HierarchicalCubeEnv(target_phase=phase, max_steps=30, prev_phase_agents=prev_agents)
    success = 0

    for _ in range(num_tests):
        state = env.reset(scramble_moves=10)

        for step in range(30):
            action = agent.select_action(state, training=False)
            state, reward, done, info = env.step(action)

            if done:
                if info['phase_complete']:
                    success += 1
                break

    return success / num_tests

def train_all_phases():
    """Train agents for all phases sequentially"""
    CHECKPOINTS.mkdir(exist_ok=True)

    agents = {}

    for phase in range(1, 7):
        # Pass previously trained agents
        prev_agents = {p: agents[p] for p in range(1, phase) if p in agents}
        agent = train_phase_agent(phase, episodes=5000, scramble_moves=10, prev_agents=prev_agents)
        agents[phase] = agent

        # Test
        prev_agents_for_test = {p: agents[p] for p in range(1, phase) if p in agents}
        success_rate = test_phase_agent(agent, phase, num_tests=100, prev_agents=prev_agents_for_test)
        print(f"Phase {phase} Test Success Rate: {success_rate:.1%}\n")

    return agents

if __name__ == '__main__':
    agents = train_all_phases()
