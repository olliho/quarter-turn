# Quarter Turn

A 3D puzzle cube for the browser that you can play with, that shows you the next move, and that
can solve itself.

<!-- After the first deployment, put the link to the live site here. -->

![A scrambled cube is solved in the last steps](docs/solving.gif)

## The story

Fixed rules, the ones beginners learn, solve every cube.
A neural network copied them and picks the same move 98.3 % of the time.
Still it seemed to solve nothing, and the project was filed as a failure.
Then the rules took the same test, and they failed too: the test was broken.
In a fair test the network solves 948 of 1,000 cubes, and the rules solve all of them.

[The full write-up](docs/experiments.md) covers all experiments, including reinforcement
learning, which got nowhere, and the mistakes on the way.

## What the site does

- Turn layers by dragging, with buttons or with the keyboard. Undo and redo.
- "Solve it for me" goes through seven steps, about 116 turns for a full scramble. You can
  pause, step back and change the speed.
- "Show move" draws the next move on the cube as an arrow.
- A trainer teaches the solution in seven lessons. Every cube is prepared for one step: first
  you follow arrows, then letters, then you do it from memory. The letters fit the way you hold
  the cube, so you can use them on a real one.
- "My cube" helps with a real cube. Tap in the colours of its six sides, and the page guides you
  to the solved cube one turn at a time, about 140 turns for a well mixed one. It notices colours
  that cannot be right and often says which sticker to look at. It needs a cube with the usual
  colours: white opposite yellow, green opposite blue, orange opposite red.
- A clock, best times and lesson progress that stay in your browser, and links that share a scramble.
- No server, no cookies, no tracking.

## Run it

The site needs no build step. Python 3.10 or newer is enough to serve it:

```
python serve.py
```

Then open <http://localhost:8000/web/>.

The cube in the terminal:

```
pip install -r requirements.txt
python python/cli.py
```

The tests:

```
pip install -r requirements-dev.txt
python -m pytest
npm test
```

`npm test` needs Node but installs nothing. Without Node, open
<http://localhost:8000/tests/web/> to run the same tests in the browser.

## What is where

| Folder | Content |
| --- | --- |
| `web/` | The site: plain JavaScript modules, three.js for the picture |
| `python/` | The cube, the rule solver and the command line. This is the reference |
| `tests/` | Tests for both. 1,000 shared cubes prove that Python and JavaScript agree |
| `experiments/` | The neural networks, the reinforcement learning and the comparison |
| `docs/` | The write-up and an [idea that was not built](docs/product-idea.md) |

## Ideas

Not planned, just worth trying: keep a running game when the page is closed, turn the middle
layers by dragging, put a time to beat into the shared link, read the colours of a real cube with
the camera,
train the reinforcement learning again with a correct reward.

## Licence

[MIT](LICENSE). The site also contains [three.js](web/vendor/three-LICENSE.txt) (MIT) and the
typeface [Archivo](web/fonts/Archivo-OFL.txt) (SIL Open Font License 1.1).

This is a hobby project. It is not affiliated with or endorsed by the owners of the Rubik's
brand.
