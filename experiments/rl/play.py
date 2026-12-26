"""Plays with a trained DQN agent, without any random moves."""
import torch

from rl.cube_env import MOVES
from rl.dqn_model import DuelingDQN


class DqnPlayer:
    def __init__(self, checkpoint):
        saved = torch.load(checkpoint, map_location="cpu", weights_only=False)
        self.net = DuelingDQN()
        self.net.load_state_dict(saved["policy_net"])
        self.net.eval()

    @torch.no_grad()
    def move(self, state, last_move=None):
        x = torch.tensor(state.flatten(), dtype=torch.float32)[None]
        return MOVES[self.net(x).argmax(1).item()]
