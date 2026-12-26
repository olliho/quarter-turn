"""Three attempts with reinforcement learning. Needs torch (experiments/requirements.txt)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "python"))

CHECKPOINTS = Path(__file__).resolve().parent / "checkpoints"
