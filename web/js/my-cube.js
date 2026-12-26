// "My cube": somebody taps in the colours of a real cube and is then guided
// to the solved cube, one turn at a time.
import { FACES, applyAll, invert, invertMove, scramble, solved } from "./engine.js";
import { NAMES, SIDES, check, isCentre } from "./colours.js";
import { CubeView } from "./cube-view.js";
import { guide } from "./guide.js";
import { LESSONS } from "./lessons.js";
import { $, freeArea, noPicture, pretty, say, store, wait } from "./shared.js";
import { solveInPhases } from "./solution.js";

const app = document.querySelector(".app");
const place = (index, i) => FACES.indexOf(SIDES[index].side) * 9 + i;
const blank = () => Array.from({ length: 54 }, (_, i) => (isCentre(i) ? Math.floor(i / 9) : null));

let colours = blank();
let current = 0; // the side that is being entered
let cursor = 0; // the sticker that gets the next colour, 0-8 or null
let problem = null;

let steps = null; // the guide, or null while colours are entered
let at = 0;
let lost = false; // cube and picture look different
let busy = false;
let solvedAt = 0; // so that a tap too many does not wipe the solved cube away
let asked = 0; // when "New colours" was tapped for the first time
let view;

// ---- Entering the colours --------------------------------------------------

function paint(colour) {
  if (cursor === null) return;
  colours[place(current, cursor)] = colour;
  if (problem) problem.places = problem.places.filter((p) => p !== place(current, cursor));
  cursor = [...Array(9).keys()].find((i) => i > cursor && !isCentre(i)
    && (colours[place(current, i)] === null || problem?.places.includes(place(current, i)))) ?? firstEmpty();
  showEntry();
}

const firstEmpty = () => [...Array(9).keys()].find((i) => colours[place(current, i)] === null) ?? null;

function goTo(index) {
  current = index;
  const marked = [...Array(9).keys()].find((i) => problem?.places.includes(place(index, i)));
  cursor = marked ?? firstEmpty();
  showEntry();
}

/** Takes the last colour of this side away. */
function erase() {
  const last = [...Array(9).keys()].reverse()
    .find((i) => !isCentre(i) && i < (cursor ?? 9) && colours[place(current, i)] !== null);
  if (last === undefined) {
    if (current) goTo(current - 1);
    return;
  }
  colours[place(current, last)] = null;
  cursor = last;
  showEntry();
}

function nextSide() {
  const open = SIDES.findIndex((_, k) => [...Array(9).keys()].some((i) => colours[place(k, i)] === null));
  if (open >= 0) {
    goTo(open);
    return;
  }
  const result = check(colours);
  if (result.ok) {
    begin(0);
    return;
  }
  problem = result;
  const where = SIDES.findIndex((_, k) => [...Array(9).keys()].some((i) => result.places.includes(place(k, i))));
  goTo(where < 0 ? current : where);
}

function showEntry() {
  app.className = "app enter";
  const { side, above, text } = SIDES[current];
  const own = FACES.indexOf(side);
  const full = colours.every((c) => c !== null);
  say("step", problem ? "Something does not fit" : `Side ${current + 1} of 6`);
  say("title", problem ? "Look again" : `The ${NAMES[own]} side`);
  say("text", problem ? `${problem.text}${problem.places.length ? ` This is the ${NAMES[own]} side, with ${NAMES[above]} on top.` : ""}` : text);
  say("above", `${NAMES[above]} on top`);
  $("above").className = `c${above}`;
  say("left-over", "");
  [...$("stickers").children].forEach((b, i) => {
    const colour = colours[place(current, i)];
    b.className = [colour === null ? "empty" : `c${colour}`, i === cursor && "here",
      problem?.places.includes(place(current, i)) && "wrong"].filter(Boolean).join(" ");
    b.setAttribute("aria-label", `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${colour === null ? "no colour yet" : NAMES[colour]}`);
    b.setAttribute("aria-pressed", i === cursor);
  });
  [...$("sides").children].forEach((li, k) => {
    const button = li.firstChild;
    [...button.children].forEach((dot, i) => {
      const colour = colours[place(k, i)];
      dot.className = colour === null ? "empty" : `c${colour}`;
    });
    button.classList.toggle("wrong", Boolean(problem) && [...Array(9).keys()].some((i) => problem.places.includes(place(k, i))));
    if (k === current) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  say("main", full ? "Check my cube" : "Next side");
  $("main").disabled = !full && firstEmpty() !== null;
  say("other", "Try an example");
  $("other").hidden = colours.some((c, i) => c !== null && !isCentre(i));
  $("back").disabled = !current && colours.slice(18, 27).every((c, i) => c === null || i === 4);
  document.querySelector(".keys").textContent = "Keys: W, Y, G, B, O and R enter a colour, Backspace takes it away, Enter goes on.";
}

function example() {
  colours = [...applyAll(solved(), scramble(20))];
  nextSide();
}

function startOver() {
  steps = null;
  busy = false;
  asked = 0;
  lost = false;
  problem = null;
  colours = blank();
  store.set("mine", null);
  goTo(0);
}

// ---- The guide -------------------------------------------------------------

/** Starts the guide, or goes on after `from` steps. */
function begin(from) {
  problem = null;
  steps = guide(colours);
  at = Math.min(from, steps.length);
  lost = false;
  app.className = "app guide";
  const way = invert(solveInPhases(colours).flat());
  view?.resize();
  view?.show([...way, ...steps.slice(0, at).filter((s) => s.move).map((s) => s.move)]);
  const step = steps[at] ?? steps.at(-1);
  if (step) view?.hold(step.flipped, step.front, true);
  save();
  stayAwake();
  showGuide();
}

function save() {
  store.set("mine", { colours: colours.join(""), at });
}

function showGuide() {
  const step = steps[at];
  const turns = steps.slice(at).filter((s) => s.type === "turn").length;
  say("left-over", step ? `${turns} ${turns === 1 ? "turn" : "turns"} to go` : "");
  if (!step) {
    say("step", steps.length ? `${steps.filter((s) => s.move).length} turns` : "Nothing to do");
    say("title", "Solved!");
    say("text", steps.length ? "You did it. Every side has one colour now. Want to learn it by heart? The lessons are waiting." : "This cube is solved already. Mix it up and come back.");
  } else if (lost) {
    say("step", "No problem");
    say("title", "Go back a little");
    say("text", "Step back with the arrow button until the picture looks like your cube. Then go on from there.");
  } else {
    say("step", `Step ${step.lesson + 1} of ${LESSONS.length}: ${LESSONS[step.lesson].title}`);
    say("title", step.title);
    say("text", step.text);
  }
  if (step) view?.hold(step.flipped, step.front);
  view?.setArrow(step?.move && !lost ? step.move : null);
  say("main", !step ? "Another cube" : lost ? "It matches, go on" : step.type === "check" ? "Looks the same" : "Done");
  $("main").disabled = false;
  $("other").hidden = !step;
  say("other", lost ? "New colours" : "Looks different");
  $("back").disabled = !at;
  document.querySelector(".keys").textContent = "Keys: Space or right arrow after each turn, left arrow goes back. Drag to look around the cube.";
  showLetters(step);
  LESSONS.forEach((_, i) => {
    const mine = steps.map((s, k) => [s, k]).filter(([s]) => s.lesson === i);
    const li = $("phases").children[i];
    li.style.flexGrow = mine.length;
    li.style.setProperty("--share", mine.length ? mine.filter(([, k]) => k < at).length / mine.length : 1);
    li.className = step?.lesson === i ? "on" : "";
  });
}

function showLetters(step) {
  const items = step?.type === "turn" && !lost ? step.letters : [];
  $("sequence").replaceChildren(...items.map((letter, i) => {
    const li = document.createElement("li");
    li.textContent = pretty(letter);
    li.className = i < step.at ? "done" : i === step.at ? "now" : "";
    if (i === step.at) li.setAttribute("aria-current", "step");
    return li;
  }));
}

/** One step forward (1) or back (-1). A second tap while turning is ignored. */
async function go(direction) {
  if (busy) return;
  const step = steps[direction > 0 ? at : at - 1];
  if (!step) return;
  busy = true;
  at += direction;
  save();
  if (step.move) {
    view?.setArrow(null);
    await (view?.turn(direction > 0 ? step.move : invertMove(step.move), 320) ?? wait(100));
  }
  busy = false;
  if (!steps) return;
  showGuide();
  if (at === steps.length) {
    solvedAt = Date.now();
    view?.celebrate();
  }
}

/** The hands are at the cube, so the screen should not go dark. */
async function stayAwake() {
  try { await navigator.wakeLock?.request("screen"); } catch { /* not allowed now */ }
}

// ---- Controls --------------------------------------------------------------

for (let i = 0; i < 9; i++) {
  const b = $("stickers").appendChild(document.createElement("button"));
  b.type = "button";
  b.disabled = isCentre(i);
  b.addEventListener("click", () => {
    cursor = i;
    showEntry();
  });
}
NAMES.forEach((name, colour) => {
  const b = $("palette").appendChild(document.createElement("button"));
  b.type = "button";
  b.appendChild(document.createElement("i")).className = `c${colour}`;
  b.append(name);
  b.addEventListener("click", () => paint(colour));
});
SIDES.forEach(({ side }, k) => {
  const b = $("sides").appendChild(document.createElement("li")).appendChild(document.createElement("button"));
  b.type = "button";
  b.setAttribute("aria-label", `The ${NAMES[FACES.indexOf(side)]} side`);
  for (let i = 0; i < 9; i++) b.append(document.createElement("i"));
  b.addEventListener("click", () => goTo(k));
});
LESSONS.forEach(({ title }) => { $("phases").appendChild(document.createElement("li")).title = title; });
$("restart").title = $("restart").textContent.trim();

function main() {
  if (!steps) {
    if (!$("main").disabled) nextSide();
  } else if (busy) return;
  else if (at === steps.length) {
    if (Date.now() - solvedAt > 1500) startOver();
  } else if (lost) {
    lost = false;
    showGuide();
  } else go(1);
}

$("main").addEventListener("click", main);
$("back").addEventListener("click", () => (steps ? go(-1) : erase()));
// One tap by mistake would cost all the colours, so this needs two.
function askStartOver() {
  if (at < steps.length && Date.now() - asked > 4000) {
    asked = Date.now();
    say("text", "Tap that button again to enter new colours. This picture will be gone.");
  } else startOver();
}
$("restart").addEventListener("click", askStartOver);
$("other").addEventListener("click", () => {
  if (!steps) example();
  else if (lost) askStartOver();
  else {
    lost = true;
    showGuide();
  }
});

window.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const key = e.key.toLowerCase();
  const onButton = document.activeElement?.closest("button, a");
  if (steps) {
    if (key === "arrowleft") go(-1);
    else if (key === "arrowright" || (key === " " && !onButton)) main();
    else return;
  } else if ("wygbor".includes(key) && key.length === 1) paint("wygbor".indexOf(key));
  else if (key === "backspace") erase();
  else if (key === "enter" && !onButton) main();
  else return;
  e.preventDefault();
});
document.addEventListener("visibilitychange", () => {
  if (steps && document.visibilityState === "visible") stayAwake();
});

// ---- Start -----------------------------------------------------------------

app.classList.add("guide"); // the picture needs its size for a moment
try {
  view = new CubeView($("stage"), { area: freeArea });
} catch (error) {
  noPicture(error);
}
const saved = store.get("mine", null);
const known = /^[0-5]{54}$/.test(saved?.colours) ? [...saved.colours].map(Number) : null;
if (known && check(known).ok) {
  colours = known;
  begin(Number.isInteger(saved.at) && saved.at > 0 ? saved.at : 0);
} else {
  goTo(0);
}
document.fonts?.ready.then(() => view?.resize());
