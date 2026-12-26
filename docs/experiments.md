# The experiments: rules against AI

Three players tried to solve scrambled cubes: fixed rules, a neural network that copied the
rules, and agents that learned by trial and error. This page says what was done, what came
out, what went wrong and which older figures could not be confirmed.

The experiments date from January to March 2026. In December 2026 the saved networks were
measured again with one script, [`experiments/compare.py`](../experiments/compare.py). All
results below come from that run
([`comparison.json`](../experiments/results/comparison.json)) unless the text says otherwise.

## The result

1,000 cubes, each scrambled with 20 random moves, the same cubes for every player:

| Player | Solved in the old exam | Solved in the fair exam |
| --- | ---: | ---: |
| Fixed rules | 1 | 1,000 |
| Neural network | 0 | 948 |
| Best reinforcement learning agent | 0 | 0 |

**The old exam** was the test in the first version of the project. A cube counted as failed as
soon as any position came back, or after 150 quarter turns.

**The fair exam** allows 600 quarter turns. A learned player always gives the same answer in the
same situation, so it is stopped early only when a situation comes back: then it can never
get out again.

For months the conclusion was "99.9 % accuracy, but it hardly solves anything". That was wrong.
The rules themselves return to an earlier position on 995 of 1,000 cubes, and 932 cubes take
them more than 150 quarter turns. The exam failed the teacher as well; nobody had tried it.

## 1. The rules

[`python/solver_heuristic.py`](../python/solver_heuristic.py) follows the method that
beginners learn: white cross, white corners, middle layer, yellow cross, yellow face, last
corners, last edges. It needs 187 quarter turns on average.

The website and the command line use a shorter version of the same solutions
([`python/solution.py`](../python/solution.py)): it joins neighbouring turns, replaces long
repetitions and picks the best order of pieces. The networks learned from the long version,
so the experiments use the long one.

## 2. The network that copies the rules

- **Task:** see a position, name the next move of the rules. There are 12 possible moves.
- **Input:** 380 numbers: the colours of the 54 stickers, the last move and 44 hand-made
  hints, for example which edges are in place.
- **Networks:** six, one for each stage of the solution, 12.6 million weights in total.
- **Training data:** positions on the way of the rules from a scrambled to a solved cube.

On new cubes the network picks the move of the rules in 98.3 % of 46,415 decisions:

| Stage | Same move as the rules |
| --- | ---: |
| White cross | 97.7 % |
| White corners | 99.9 % |
| Middle layer | 98.2 % |
| Yellow face | 99.9 % |
| Last corners | 100 % |
| Last edges | 100 % |

It solves 948 of 1,000 cubes. The other 52 end in an endless loop.

The old explanation was that small errors add up until everything is lost. If every deviation
were fatal, 98.3 % per move would leave only about 4 % of the cubes solved. But a deviation is
rarely fatal: the network looks at the new position and goes on from there.

**What does not hold up**

- *"99.9 % accuracy"* was measured during training, on the same examples the network had just
  learned from. The training data was not kept, so it cannot be checked. The fair figure is
  the 98.3 % above.
- *"Solves 10 to 30 % of the cubes"* could not be repeated. With the old exam the saved
  networks solve none of the 1,000 cubes.
- The old notes also named 60 to 70 %, 85 to 95 % and 95 to 99 %. Those were expectations
  written before the training, never results.

## 3. Learning by trial and error

Here nobody shows the right move. An agent (a deep Q-network, DQN) turns the cube and gets
100 points when it is solved and loses 0.1 points for every other move.

### Attempt 1: straight ahead

10,000 rounds on cubes with 5 to 14 scrambling moves. The best saved agent
(`dqn_ep6500`, the best of the saved ones in a smaller test) solves:

| Scrambling moves | 1 | 2 | 3 | 5 | 10 | 20 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cubes solved | 100 % | 95 % | 68 % | 13 % | 0 % | 0 % |

It did learn something, but only close to the goal. From far away it almost never reached the
solved cube, and so it almost never saw the reward.

### Attempt 2: from easy to hard, with points for progress

The notes say the agent fell from 15 % to 0 % and call it "catastrophic forgetting". The saved
agent indeed solves nothing. The 15 % at the start cannot be checked, because no log was kept.

The code has a simpler problem. To measure progress it compares the colours on the cube
(0 to 5) with the numbers of the stickers (0 to 53). For a solved cube it counts 1 of 54
stickers as right. The points for progress were noise. This probably explains the collapse
better than forgetting, but nobody has trained it again to prove it.

### Attempt 3: one agent for each stage

The notes say "0 % in all stages, even single stages are too hard". That does not follow. The
code looks for white under number 4 and for yellow under number 13, while they are 0 and 1 in
this project. It never recognised a finished stage, not even on a solved cube, so no agent was
ever rewarded. This attempt says nothing about the idea.

### Attempt 4: copy the rules first

A script for a small copying network existed, but no result and no saved network. It silently
skipped every example whose first move was a half turn. It was removed and is not evaluated
here.

The mistakes in attempts 2 and 3 are still in the code, with a note at the top of each file,
because the saved agents were trained that way.

### It can be done

Researchers at the University of California, Irvine solved the cube with reinforcement
learning, first in [2018](https://arxiv.org/abs/1805.07470) and then with a
[learned estimate combined with a search](https://doi.org/10.1038/s42256-019-0070-z) in 2019.
Both work backwards from the solved cube, so the learner always starts where it can succeed.

## What stays

1. Let the teacher take the exam first. If a method that always works scores zero, the exam is
   broken.
2. Measure on new cubes, not on the training examples.
3. Test the reward on a solved cube before training for hours.
4. Keep the logs. Three figures in this story can no longer be checked.
5. When good rules exist, use them. A few hundred lines solve every cube; 12.6 million
   weights miss one in twenty.

## Run it yourself

The six copying networks are a separate download (47 MB). Get `quarter-turn-networks.zip` from the
[release page](https://github.com/olliho/quarter-turn/releases/tag/networks-v1) and unpack it into
`experiments/supervised/models`. Its SHA-256 checksum is
`e06596e5124a6c49a9d4e3bd011efd0bf5872762f45b612c2555127ff63d41f4`.
Then:

```
pip install -r experiments/requirements.txt
cd experiments
python compare.py
```

This takes a few minutes and writes `results/comparison.json`. The scrambles are fixed, so the
numbers should come out the same. The reinforcement learning agents are not published
(230 MB). With a checkpoint of your own, add `--dqn path/to/file.pth`; without one the DQN
lines are left out.

To train again (hours, better with a graphics card):

```
python -m supervised.train
python -m rl.train_dqn
python -m rl.train_improved
python -m rl.train_hierarchical
```

The training scripts were tidied up and only tried with a handful of rounds, not run in full.
