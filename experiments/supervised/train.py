"""Trains the six networks on moves of the rule solver.

    cd experiments
    python -m supervised.train --samples 500000

The networks in models/ come from an earlier version of this script (February
2026). How many samples they saw was not written down, so a new run will not
give exactly the same networks. The result goes to data/models, not models/.
"""
import argparse
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, TensorDataset
from tqdm import tqdm

from supervised.features import MOVE_TO_IDX, detect_phase, network_input
from supervised.network import LargeNet
from rubiks_cube import RubiksCube
from solver_heuristic import HeuristicSolver

DATA = Path(__file__).resolve().parent / "data"


def quarter_turns(moves):
    """The networks know no half turns: "R2" becomes "R R"."""
    return [m for move in moves
            for m in ([move[0]] * 2 if move.endswith("2") else [move])]


def generate(samples):
    X, y, phases = [], [], []
    with tqdm(total=samples, desc="Solving cubes") as bar:
        while len(X) < samples:
            cube = RubiksCube()
            cube.scramble(np.random.randint(15, 30))
            start = cube.state.copy()
            moves = quarter_turns(HeuristicSolver(cube).solve())
            cube.state = start
            last = None
            for move in moves[:samples - len(X)]:
                X.append(network_input(cube.state, last))
                last = MOVE_TO_IDX[move]
                y.append(last)
                phases.append(detect_phase(cube.state))
                cube.step(move)
                bar.update(1)
    return np.array(X), np.array(y, dtype=np.int64), np.array(phases)


def augment(X, y, phases):
    noise = np.random.normal(0, 0.01, X.shape).astype(np.float32)
    return np.vstack([X, X + noise]), np.tile(y, 2), np.tile(phases, 2)


def train_phase(X, y, epochs, path):
    """Trains one network; returns its accuracy on its own training data."""
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = LargeNet().to(device)
    counts = torch.bincount(y, minlength=12).float()
    weights = torch.where(counts > 0, 1 / counts, torch.zeros_like(counts))
    weights = weights / weights.sum() * 12
    big = len(X) > 50000
    loader = DataLoader(TensorDataset(X, y), shuffle=True,
                        batch_size=max(1, min(512, len(X) // 10)))
    criterion = nn.CrossEntropyLoss(weight=weights.to(device),
                                    label_smoothing=0.05 if big else 0.01)
    optimizer = optim.AdamW(model.parameters(), lr=0.001 if big else 0.0005,
                            weight_decay=0.01)
    scheduler = optim.lr_scheduler.CosineAnnealingWarmRestarts(optimizer, T_0=20, T_mult=2)
    best, waited = 0, 0
    for epoch in range(epochs):
        model.train()
        correct = 0
        for bX, by in loader:
            bX, by = bX.to(device), by.to(device)
            optimizer.zero_grad()
            criterion(model(bX), by).backward()
            nn.utils.clip_grad_norm_(model.parameters(), 0.5)
            optimizer.step()
            # Measured right after learning from the same examples: this is
            # why the number says little about new cubes.
            correct += model(bX).argmax(1).eq(by).sum().item()
        scheduler.step()
        accuracy = 100 * correct / len(X)
        if accuracy > best:
            best, waited = accuracy, 0
            torch.save(model.state_dict(), path)
        else:
            waited += 1
            if waited >= 20:
                break
    return best


def main():
    parser = argparse.ArgumentParser(description="Trains the six networks.")
    parser.add_argument("--samples", type=int, default=500000)
    parser.add_argument("--epochs", type=int, default=100)
    args = parser.parse_args()
    folder = DATA / "models"
    folder.mkdir(parents=True, exist_ok=True)

    X, y, phases = augment(*generate(args.samples))
    stats = {}
    for phase in range(1, 7):
        mask = phases == phase
        if mask.sum() < 100:
            print(f"Phase {phase}: only {mask.sum()} samples, skipped")
            continue
        X_phase = torch.tensor(X[mask])
        mean, std = X_phase.mean(0), X_phase.std(0) + 1e-8
        stats[f"mean_{phase}"], stats[f"std_{phase}"] = mean.numpy(), std.numpy()
        best = train_phase((X_phase - mean) / std, torch.tensor(y[mask]),
                           args.epochs, folder / f"phase_{phase}.pth")
        print(f"Phase {phase}: {mask.sum()} samples, training accuracy {best:.2f} %")
    np.savez(folder / "phase_stats.npz", **stats)


if __name__ == "__main__":
    main()
