// The play page: connects the game, the 3D view and the controls.
import { FACES, decode, encode, invertMove, isMove, scramble } from "./engine.js";
import { Game } from "./game.js";
import { PHASE_COUNT } from "./solution.js";
import { CubeView } from "./cube-view.js";

const $ = (id) => document.getElementById(id);
const PHASES = [
  ["White cross", "Bring the four white edges home, so that the white side shows a plus."],
  ["White corners", "Drop the four white corners in between. That finishes the first layer."],
  ["Middle layer", "Slide four edges in from below, one at a time, and leave the white side intact."],
  ["Yellow cross", "Now the yellow side. Flip its edges until a yellow plus appears."],
  ["Yellow face", "Twist the last corners until the whole side is yellow."],
  ["Last corners", "Swap the corners so that each one sits between its own two colours."],
  ["Last edges", "Move the last edges round into place. Then every side is done."],
];
const YELLOW_FROM = 3; // from this phase on, the cube is shown yellow side up
const SPEEDS = [0.5, 1, 2, 4];
const FULL_SCRAMBLE = 15; // shorter scrambles do not count for best times
const pretty = (move) => move.replace("'", "′");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const store = {
  get(name, fallback) {
    try { return JSON.parse(localStorage.getItem(`quarter-turn.${name}`)) ?? fallback; } catch { return fallback; }
  },
  set(name, value) {
    try { localStorage.setItem(`quarter-turn.${name}`, JSON.stringify(value)); } catch { /* private mode */ }
  },
};

let game;
let view;
let playing = false;
let paused = false; // stopped in the middle of a solution
let tips = false;
let finished = false; // the visitor's own result has been shown
let ending = null; // text of the solved panel
let speed = SPEEDS.includes(store.get("speed", 1)) ? store.get("speed", 1) : 1;
let shared = false;

// ---- Clock -----------------------------------------------------------------

const clock = {
  before: 0,
  since: null,
  timer: 0,
  get ms() { return this.before + (this.since === null ? 0 : performance.now() - this.since); },
  start() {
    if (this.since !== null) return;
    this.since = performance.now();
    this.timer = setInterval(showTime, 200);
  },
  stop() {
    this.before = this.ms;
    this.since = null;
    clearInterval(this.timer);
    showTime();
  },
  reset() {
    this.stop();
    this.before = 0;
    showTime();
  },
};

function formatTime(ms, tenths = false) {
  const s = tenths ? Math.floor(ms / 100) / 10 : Math.floor(ms / 1000);
  const rest = tenths ? (s % 60).toFixed(1).padStart(4, "0") : String(s % 60).padStart(2, "0");
  return `${Math.floor(s / 60)}:${rest}`;
}

function showTime() {
  $("time").textContent = formatTime(clock.ms);
}

const bestTimes = () => store.get("best", []).filter((b) => Number.isFinite(b?.ms));

// ---- What the page shows ---------------------------------------------------

/** Changes text only when needed, so that screen readers do not repeat it. */
function say(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

function show() {
  const { phase, solved } = game;
  if (solved && ending) {
    say("step", ending.step);
    say("title", "Solved");
    say("text", ending.text);
  } else if (!game.position && !game.planned) {
    say("step", shared ? "A cube somebody shared with you" : `${game.scramble.length} random turns`);
    say("title", "Your turn");
    say("text", "Drag a row of the cube to turn it. Drag beside the cube to look around.");
  } else {
    const at = Math.min(phase, PHASE_COUNT - 1);
    say("step", solved ? "All seven steps done" : `Step ${at + 1} of ${PHASE_COUNT}`);
    say("title", solved ? "Solved" : PHASES[at][0]);
    say("text", solved ? "Take a new scramble, or go back through the moves." : PHASES[at][1]);
  }
  say("count", String(game.position));
  say("count-word", game.position === 1 ? "move" : "moves");
  const [best] = bestTimes();
  say("best", best ? `Best ${formatTime(best.ms)}` : "");

  const next = game.next;
  const pointing = tips && game.planned && !playing && next;
  view?.setArrow(pointing ? next : null);
  for (const button of $("pad").children) {
    const { move } = button.dataset;
    button.classList.toggle("next", Boolean(pointing)
      && (move === next || (next.endsWith("2") && move === next[0])));
  }
  if (game.planned && next) view?.setFlipped(phase >= YELLOW_FROM);
  if (solved) view?.setFlipped(false);

  const label = playing ? "Pause" : solved ? "New scramble" : paused && game.planned ? "Go on" : null;
  $("play").innerHTML = label ?? 'Solve it<span class="wide">&nbsp;for me</span>';
  $("back").disabled = !game.position;
  $("forward").disabled = solved && !next;
  $("forward").setAttribute("aria-label", next && !game.planned ? "Redo" : "Next move");
  $("tip").setAttribute("aria-pressed", tips);
  $("speed").textContent = `${speed === 0.5 ? "½" : speed}×`;
  $("speed").setAttribute("aria-label", `Speed: ${speed}`);
  showMoves();
  showPhases(solved ? -1 : phase);
}

function showMoves() {
  const list = $("moves");
  const focused = list.contains(document.activeElement);
  const { timeline, position } = game;
  while (list.children.length > timeline.length) list.lastChild.remove();
  timeline.forEach(({ move, phase }, i) => {
    let b = list.children[i];
    if (!b) {
      b = list.appendChild(document.createElement("button"));
      b.type = "button";
    }
    if (b.dataset.move !== move) {
      b.dataset.move = move;
      b.textContent = pretty(move);
    }
    const isNow = i === Math.min(position, timeline.length - 1);
    b.className = [i < position && "done", isNow && "now",
      i > 0 && phase !== timeline[i - 1].phase && "new"].filter(Boolean).join(" ");
    b.tabIndex = isNow ? 0 : -1;
    b.setAttribute("aria-label", `Move ${i + 1}: ${move}`);
    if (isNow) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
  });
  const now = list.querySelector(".now");
  if (!now) return;
  if (focused) now.focus({ preventScroll: true });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  list.scrollTo({
    left: now.offsetLeft - list.offsetLeft - (list.clientWidth - now.offsetWidth) / 2,
    behavior: calm || (playing && speed > 1) ? "auto" : "smooth",
  });
}

function showPhases(phase) {
  game.progress().forEach(({ turns, share }, i) => {
    const li = $("phases").children[i];
    li.style.flexGrow = turns;
    li.style.setProperty("--share", share);
    li.className = i === phase ? "on" : "";
  });
}

let toastTimer = 0;
function toast(text, ms = 2600) {
  $("toast").textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").textContent = ""; }, ms);
}

// ---- Actions ---------------------------------------------------------------

function load(moves, isShared = false) {
  playing = false;
  shared = isShared;
  game = new Game(moves);
  begin();
  // Show how the cube gets mixed up: the first look tells the whole idea.
  view?.show([]);
  view?.setFlipped(false);
  moves.forEach((move) => view?.turn(move, 110));
}

function begin() {
  playing = false;
  paused = false;
  finished = false;
  ending = null;
  clock.reset();
  if (tips) makePlan();
  show();
}

function makePlan() {
  if (game.solved) return;
  game.plan();
  game.helped = true;
}

/** One turn by the visitor. `seen` is true when the drag has shown it. */
function turn(move, seen = false) {
  playing = false;
  if (!finished) clock.start();
  game.turn(move);
  if (!seen) view?.turn(move, 170);
  if (tips) makePlan();
  if (game.solved) finish();
  show();
}

function finish() {
  clock.stop();
  if (finished) return;
  finished = true;
  const moves = `${game.position} ${game.position === 1 ? "move" : "moves"}`;
  const time = formatTime(clock.ms, true);
  if (game.helped) {
    ending = { step: `${moves}, with help`, text: "The rules lent a hand, so this one does not count as a best time. Try one alone?" };
  } else if (game.scramble.length < FULL_SCRAMBLE) {
    ending = { step: `${time} min, ${moves}`, text: "Well done. This was a short scramble, so it does not count as a best time." };
  } else {
    const old = bestTimes();
    const times = [...old, { ms: Math.round(clock.ms), moves: game.position, day: new Date().toLocaleDateString("sv") }]
      .sort((a, b) => a.ms - b.ms).slice(0, 5);
    store.set("best", times);
    const record = !old.length || clock.ms < old[0].ms;
    ending = {
      step: `${time} min, ${moves}`,
      text: record ? (old.length ? `A new best time. Before it was ${formatTime(old[0].ms, true)}.` : "Your first time on the board. Now beat it.")
        : `Your best times: ${times.slice(0, 3).map((b) => formatTime(b.ms, true)).join(", ")}.`,
    };
  }
  view?.celebrate();
}

async function play() {
  if (playing) {
    playing = false;
    paused = true;
    show();
    return;
  }
  if (game.solved) {
    newGame();
    return;
  }
  makePlan();
  clock.stop();
  playing = true;
  const thisGame = game;
  show();
  while (playing && game === thisGame && game.next) {
    await stepForward(300 / speed);
    if (!playing || game !== thisGame) return;
    await wait(view && !view.calm.matches ? 80 / speed : 550 / speed);
  }
}

function stepForward(ms) {
  const byRules = game.planned;
  const move = game.forward();
  if (!move) return null;
  if (byRules) game.helped = true;
  if (game.solved) {
    playing = false;
    clock.stop();
    if (!finished) {
      finished = true;
      ending = {
        step: `${game.position} moves in all`,
        text: "Seven steps, no guessing. The same rules solve every cube.",
      };
      view?.celebrate();
    }
  }
  show();
  return view?.turn(move, ms) ?? wait(ms);
}

function forward() {
  playing = false;
  if (!game.next) makePlan();
  stepForward(220);
}

function back() {
  playing = false;
  const move = game.back();
  if (move) view?.turn(move, 170);
  show();
}

function jump(position) {
  playing = false;
  if (position > game.position && game.planned) game.helped = true;
  game.jump(position);
  if (game.solved && !finished) finish();
  view?.show([...game.scramble, ...game.movesDone]);
  show();
}

function toggleTips() {
  tips = !tips;
  playing = false;
  if (tips) makePlan();
  show();
}

function newGame() {
  history.replaceState(null, "", location.pathname + location.search);
  load(scramble(20));
}

async function share() {
  const link = `${location.origin}${location.pathname}#s=${encode(game.scramble)}`;
  try {
    await navigator.clipboard.writeText(link);
    toast("Link copied. It opens the same scramble.");
  } catch {
    toast(link, 12000);
  }
}

/** Reads "#s=RuF2..." from the address. */
function scrambleFromLink() {
  const match = /^#s=(.*)$/.exec(location.hash);
  if (!match) return null;
  const moves = decode(match[1]);
  if (moves?.length && moves.length <= 60) return moves;
  toast("This link is damaged, so here is a new scramble.");
  return null;
}

function openLink() {
  const moves = scrambleFromLink();
  if (moves) load(moves, true);
  else newGame();
}

// ---- Controls --------------------------------------------------------------

const SIDE = { U: "white", D: "yellow", F: "green", B: "blue", L: "orange", R: "red" };
for (const face of FACES) {
  for (const move of [face, `${face}'`]) {
    const b = $("pad").appendChild(document.createElement("button"));
    b.type = "button";
    b.dataset.move = move;
    b.textContent = pretty(move);
    b.setAttribute("aria-label", `${move}: ${SIDE[face]} side, ${move === face ? "clockwise" : "anticlockwise"}`);
    b.title = `${SIDE[face]} side, ${move === face ? "clockwise" : "anticlockwise"}`;
  }
}
for (const [name] of PHASES) {
  const li = $("phases").appendChild(document.createElement("li"));
  li.title = name;
}
for (const id of ["new", "restart", "share"]) $(id).title = $(id).textContent.trim();

$("pad").addEventListener("click", (e) => {
  const move = e.target.closest("button")?.dataset.move;
  if (move) turn(move);
});
$("moves").addEventListener("click", (e) => {
  const i = [...$("moves").children].indexOf(e.target.closest("button"));
  if (i >= 0) jump(i);
});
$("play").addEventListener("click", play);
$("back").addEventListener("click", back);
$("forward").addEventListener("click", forward);
$("tip").addEventListener("click", toggleTips);
$("new").addEventListener("click", newGame);
$("share").addEventListener("click", share);
$("restart").addEventListener("click", () => {
  game.restart();
  begin();
  view?.show(game.scramble);
  view?.setFlipped(false);
});
$("speed").addEventListener("click", () => {
  speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  store.set("speed", speed);
  show();
});

window.addEventListener("keydown", (e) => {
  if (e.altKey) return;
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key === "z") (e.shiftKey ? redo : back)();
    else if (key === "y") redo();
    else return;
    e.preventDefault();
    return;
  }
  const face = key.toUpperCase();
  if (isMove(face)) {
    turn(e.shiftKey ? invertMove(face) : face);
  } else if (key.startsWith("arrow")) {
    const x = { arrowleft: -1, arrowright: 1 }[key] ?? 0;
    const y = { arrowup: -1, arrowdown: 1 }[key] ?? 0;
    if (x && $("moves").contains(document.activeElement)) (x > 0 ? forward : back)();
    else view?.moveLook(x * 0.2, y * 0.2);
  } else if (key === " " && !document.activeElement?.closest("button, a")) play();
  else if (key === "z") back();
  else if (key === "y") redo();
  else if (key === "t") toggleTips();
  else if (key === "n") newGame();
  else return;
  e.preventDefault();
});

function redo() {
  if (game.next) forward();
}

window.addEventListener("hashchange", () => { if (location.hash) openLink(); });

// ---- Start -----------------------------------------------------------------

/** The part of the screen that is free for the cube, in CSS pixels. */
function area() {
  const box = (selector) => document.querySelector(selector).getBoundingClientRect();
  const stage = box("#stage");
  const narrow = innerWidth <= 820 && innerHeight > 480;
  return {
    top: (narrow ? box(".say").bottom : box(".top").bottom) - stage.top,
    bottom: box(".bar").top - stage.top,
    width: narrow ? stage.width : stage.width * 0.52,
    units: narrow ? 5.2 : 5.3,
  };
}

try {
  view = new CubeView($("stage"), {
    area,
    onGrab: () => { playing = false; },
    onTurn: (move) => turn(move, true),
  });
} catch (error) {
  console.error(error);
  const p = $("stage").appendChild(document.createElement("p"));
  p.textContent = "This browser cannot draw the 3D cube (WebGL is switched off or missing).";
}
openLink();
document.fonts?.ready.then(() => view?.resize());
