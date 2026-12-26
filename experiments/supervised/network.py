"""The network and a player that solves cubes with it."""
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn

from supervised.features import INPUT_SIZE, MOVES, detect_phase, network_input

MODELS = Path(__file__).resolve().parent / "models"


def check_models(folder=MODELS):
    missing = [p for p in range(1, 7) if not (folder / f"phase_{p}.pth").exists()]
    if missing:
        raise SystemExit(f"The trained networks are missing in {folder}.\n"
                         "docs/experiments.md says where to download them.")


class LargeNet(nn.Module):
    def __init__(self, input_size=INPUT_SIZE):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(input_size, 1024), nn.ReLU(), nn.Dropout(0.2),
            nn.Linear(1024, 1024), nn.ReLU(), nn.Dropout(0.2),
            nn.Linear(1024, 512), nn.ReLU(), nn.Dropout(0.2),
            nn.Linear(512, 256), nn.ReLU(), nn.Dropout(0.1),
            nn.Linear(256, 12),
        )
        for m in self.modules():
            if isinstance(m, nn.Linear):
                nn.init.xavier_normal_(m.weight)
                nn.init.constant_(m.bias, 0)

    def forward(self, x):
        return self.net(x)


class NetworkPlayer:
    """Always plays the move that the network of the current phase likes best."""

    uses_last_move = True

    def __init__(self, folder=MODELS):
        stats = np.load(folder / "phase_stats.npz")
        self.stats = {p: (stats[f"mean_{p}"], stats[f"std_{p}"]) for p in range(1, 7)}
        self.nets = {}
        for phase in range(1, 7):
            net = LargeNet()
            net.load_state_dict(torch.load(folder / f"phase_{phase}.pth",
                                           map_location="cpu", weights_only=True))
            self.nets[phase] = net.eval()

    @torch.no_grad()
    def move(self, state, last_move=None):
        phase = detect_phase(state)
        mean, std = self.stats[phase]
        last = None if last_move is None else MOVES.index(last_move)
        x = (network_input(state, last) - mean) / std
        return MOVES[self.nets[phase](torch.from_numpy(x)[None]).argmax(1).item()]
