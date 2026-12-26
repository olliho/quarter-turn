// The trainer page: connects the lessons, the 3D view and the controls.
import { FACES, invertMove, isMove } from "./engine.js";
import { CubeView } from "./cube-view.js";
import { holding, toEngine, toLearner } from "./hold.js";
import { ALONE, Drill, LESSONS, matters, piecesFor, prepare, stage } from "./lessons.js";
import { $, SIDE_NAME, formatTime, freeArea, makeClock, noPicture, pretty, say, store, wait } from "./shared.js";

const progress = LESSONS.map((_, i) => {
  const { guided, alone, best } = store.get("learn", [])[i] ?? {};
  return { guided: guided || 0, alone: alone || 0, best: best || null };
});
let lesson = 0;
let drill;
let view;
let level; // "arrows", "letters", "alone" or "learned": how this cube is played
let help = false; // the visitor asked for the arrow
let watched = false; // the page made a turn on this cube
let playing = false;
let first = true;
let ending = null; // what to say when the cube is done
let held = null; // the step for which the cube was last turned to the front
let front = LESSONS[0].front; // used when there is no picture

const clock = makeClock(() => say("time", formatTime(clock.ms)));
const flipped = () => LESSONS[lesson].flipped;
const hold = () => holding(flipped(), view?.front ?? front);
const showsArrow = () => help || level === "arrows";
const showsLetters = () => showsArrow() || level === "letters";

// ---- What the page shows ---------------------------------------------------

const LEVEL_TEXT = {
  arrows: "follow the arrow",
  letters: "follow the letters",
  learned: "learned, now faster",
};

function show() {
  const { title, goal } = LESSONS[lesson];
  const advice = drill.advice;
  const visible = advice && showsLetters();
  if (visible && drill.steps[0] !== held) {
    held = drill.steps[0];
    if (advice.front) turnCube(advice.front);
  }
  const { alone, best } = progress[lesson];
  if (ending) {
    say("step", ending.step);
    say("title", ending.title);
    say("text", ending.text);
  } else {
    const how = level === "alone" ? `from memory, ${alone} of ${ALONE} done` : LEVEL_TEXT[level];
    say("step", `Lesson ${lesson + 1} of ${LESSONS.length}: ${how}`);
    say("title", title);
    const away = visible && advice.front && advice.front !== hold().F;
    say("text", away ? `For this step, hold the cube with the ${SIDE_NAME[advice.front]} side in front.`
      : visible ? advice.text : goal);
  }
  say("count", String(drill.turns.length));
  say("count-word", drill.turns.length === 1 ? "move" : "moves");
  say("best", best ? `Best ${formatTime(best, true)}` : "");

  say("main", ending ? ending.button : playing ? "Pause" : showsArrow() ? "Do this step" : "Show me");
  $("back").disabled = !drill.turns.length || Boolean(ending);
  $("new").hidden = ending?.button === "Next cube";
  view?.setArrow(advice && showsArrow() && !playing ? drill.next : null);
  showPad(advice && showsArrow() ? drill.next : null);
  showSequence(visible ? advice : null);
  showLessons();
}

function showPad(next) {
  const map = hold();
  for (const button of $("pad").children) {
    const { letter } = button.dataset;
    const face = map[letter[0]];
    const how = letter.length === 1 ? "clockwise" : "anticlockwise";
    button.dataset.face = face;
    button.title = `${SIDE_NAME[face]} side, ${how}`;
    button.setAttribute("aria-label", `${letter}: ${SIDE_NAME[face]} side, ${how}`);
    const move = toEngine(letter, map);
    button.classList.toggle("next", Boolean(next)
      && (move === next || (next.endsWith("2") && move === next[0])));
  }
}

function showSequence(advice) {
  const list = $("sequence");
  if (!advice) {
    const note = document.createElement("li");
    note.className = "note";
    note.textContent = ending ? `${drill.turns.length} moves${watched ? "" : ` in ${formatTime(clock.ms, true)} min`}` : "No hints now. “Show me” helps.";
    list.replaceChildren(note);
    return;
  }
  const map = hold();
  list.replaceChildren(...advice.moves.map((move, i) => {
    const li = document.createElement("li");
    li.textContent = pretty(toLearner(move, map));
    if (i < advice.at) li.className = "done";
    if (i === advice.at) {
      li.className = "now";
      li.setAttribute("aria-current", "step");
    }
    return li;
  }));
}

function showLessons() {
  [...$("lessons").children].forEach((li, i) => {
    const { guided, alone } = progress[i];
    const button = li.firstChild;
    const full = Math.min(guided, 2) + Math.min(alone, ALONE);
    [...button.lastChild.children].forEach((part, k) => { part.className = k < full ? "full" : ""; });
    button.setAttribute("aria-label", `Lesson ${i + 1}: ${LESSONS[i].title}, ${full} of ${2 + ALONE} parts done`);
    if (i === lesson) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
}

// ---- Actions ---------------------------------------------------------------

function turnCube(side, now = false) {
  front = side;
  view?.hold(flipped(), side, now);
}

/** Turns the whole cube a quarter: 1 brings the right side to the front. */
function spin(step) {
  turnCube(hold()[step > 0 ? "R" : "L"]);
  show();
}

function open(index) {
  lesson = index;
  history.replaceState(null, "", `#${index + 1}`);
  view?.focus((faces, face) => matters(lesson, faces, face));
  newCube();
}

function newCube() {
  level = stage(progress[lesson]);
  drill = new Drill(lesson, prepare(lesson, piecesFor(progress[lesson])));
  begin();
}

function begin() {
  playing = false;
  help = false;
  watched = false;
  ending = null;
  held = null;
  clock.reset();
  view?.show(drill.setUp);
  // The first cube of a visit is simply there, later ones turn into place.
  turnCube(LESSONS[lesson].front, first);
  if (first && showsLetters()) turnCube(drill.advice.front, true);
  first = false;
  show();
}

function turn(move, seen = false) {
  if (ending) {
    // The cube is done, but playing on is allowed.
    if (seen) drill.turn(move);
    return;
  }
  playing = false;
  clock.start();
  drill.turn(move);
  if (!seen) view?.turn(move, 170);
  if (drill.done) finish();
  show();
}

function finish() {
  clock.stop();
  playing = false;
  const mine = progress[lesson];
  const number = `Lesson ${lesson + 1} of ${LESSONS.length}`;
  const counts = !watched && !help;
  ending = { step: number, title: "Done", button: "Next cube" };
  if (!counts) {
    ending.text = watched ? "Now try the next one yourself." : "That was with help. The next one counts again.";
  } else if (level === "arrows") {
    mine.guided = 1;
    ending.text = "The next cube shows only the letters, without an arrow.";
  } else if (level === "letters") {
    mine.guided = 2;
    ending.text = `Now from memory. ${ALONE} cubes without help, and this lesson is learned.`;
  } else if (level === "alone") {
    mine.alone++;
    const left = ALONE - mine.alone;
    if (left) ending.text = `All by yourself. ${left} more ${left === 1 ? "cube" : "cubes"} to go.`;
    else learned();
  } else {
    const old = mine.best;
    if (!old || clock.ms < old) mine.best = Math.round(clock.ms);
    ending.text = !old ? "Your first time for this lesson. Now beat it."
      : clock.ms < old ? `A new best time. Before it was ${formatTime(old, true)}.` : `Your best time is ${formatTime(old, true)}.`;
  }
  store.set("learn", progress);
  if (counts) view?.celebrate();
}

function learned() {
  ending.title = "Learned";
  const open = LESSONS.map((_, i) => (lesson + i) % LESSONS.length)
    .find((i) => stage(progress[i]) !== "learned");
  if (open === undefined) {
    ending.text = "You know all seven steps. Now solve a whole cube on your own.";
    ending.button = "Play";
  } else {
    ending.text = `You can do this step without help. Lesson ${open + 1} is waiting: ${LESSONS[open].title.toLowerCase()}.`;
    ending.button = "Next lesson";
    ending.next = open;
  }
}

function main() {
  if (ending) {
    if (ending.button === "Play") location.href = "./";
    else if (ending.next !== undefined) open(ending.next);
    else newCube();
  } else if (playing) {
    playing = false;
    show();
  } else if (showsArrow()) {
    playStep();
  } else {
    help = true;
    held = null;
    show();
  }
}

/** Makes the turns of the current step while the visitor watches. */
async function playStep() {
  playing = true;
  watched = true;
  const thisDrill = drill;
  const step = drill.advice && drill.steps[0];
  while (playing && drill === thisDrill && !drill.done && drill.steps?.[0] === step) {
    const move = drill.next;
    drill.turn(move);
    show();
    await (view?.turn(move, 420) ?? wait(420));
    await wait(view && !view.calm.matches ? 120 : 650);
  }
  if (drill !== thisDrill || ending) return;
  playing = false;
  if (drill.done) finish();
  show();
}

function back() {
  if (ending) return;
  playing = false;
  const move = drill.back();
  if (move) view?.turn(move, 170);
  show();
}

// ---- Controls --------------------------------------------------------------

for (const letter of FACES.flatMap((face) => [face, `${face}'`])) {
  const b = $("pad").appendChild(document.createElement("button"));
  b.type = "button";
  b.dataset.letter = letter;
  b.textContent = pretty(letter);
}
LESSONS.forEach(({ title }, i) => {
  const button = $("lessons").appendChild(document.createElement("li")).appendChild(document.createElement("button"));
  button.type = "button";
  button.title = title;
  button.append(String(i + 1));
  button.appendChild(document.createElement("span")).textContent = ` ${title}`;
  const bar = button.appendChild(document.createElement("i"));
  for (let k = 0; k < 2 + ALONE; k++) bar.append(document.createElement("b"));
  button.addEventListener("click", () => open(i));
});
for (const id of ["left", "right", "restart"]) $(id).title = $(id).textContent.trim();

$("pad").addEventListener("click", (e) => {
  const letter = e.target.closest("button")?.dataset.letter;
  if (letter) turn(toEngine(letter, hold()));
});
$("main").addEventListener("click", main);
$("back").addEventListener("click", back);
$("new").addEventListener("click", newCube);
$("left").addEventListener("click", () => spin(1));
$("right").addEventListener("click", () => spin(-1));
$("restart").addEventListener("click", () => {
  drill.restart();
  begin();
});

window.addEventListener("keydown", (e) => {
  if (e.altKey) return;
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key !== "z") return;
    back();
  } else if (isMove(key.toUpperCase())) {
    const letter = key.toUpperCase();
    turn(toEngine(e.shiftKey ? invertMove(letter) : letter, hold()));
  } else if (key === "arrowleft") spin(1);
  else if (key === "arrowright") spin(-1);
  else if (key === "arrowup") view?.moveLook(0, -0.2);
  else if (key === "arrowdown") view?.moveLook(0, 0.2);
  else if (key === " " && !document.activeElement?.closest("button, a")) main();
  else if (key === "z") back();
  else if (key === "n") newCube();
  else return;
  e.preventDefault();
});

// ---- Start -----------------------------------------------------------------

try {
  view = new CubeView($("stage"), {
    area: freeArea,
    onGrab: () => { playing = false; },
    onTurn: (move) => turn(move, true),
    onLook: () => { if (drill) show(); },
  });
} catch (error) {
  noPicture(error);
}
const wanted = Number(location.hash.slice(1)) - 1;
const firstOpen = progress.findIndex((p) => stage(p) !== "learned");
open(LESSONS[wanted] ? wanted : Math.max(firstOpen, 0));
document.fonts?.ready.then(() => view?.resize());
