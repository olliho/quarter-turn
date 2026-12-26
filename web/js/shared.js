// Small things that the play page and the trainer have in common.
export const $ = (id) => document.getElementById(id);
export const SIDE_NAME = { U: "white", D: "yellow", F: "green", B: "blue", L: "orange", R: "red" };
export const pretty = (move) => move.replace("'", "′");
export const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export const store = {
  get(name, fallback) {
    try { return JSON.parse(localStorage.getItem(`quarter-turn.${name}`)) ?? fallback; } catch { return fallback; }
  },
  set(name, value) {
    try { localStorage.setItem(`quarter-turn.${name}`, JSON.stringify(value)); } catch { /* private mode */ }
  },
};

export function makeClock(show) {
  return {
    before: 0,
    since: null,
    timer: 0,
    get ms() { return this.before + (this.since === null ? 0 : performance.now() - this.since); },
    start() {
      if (this.since !== null) return;
      this.since = performance.now();
      this.timer = setInterval(show, 200);
    },
    stop() {
      this.before = this.ms;
      this.since = null;
      clearInterval(this.timer);
      show();
    },
    reset() {
      this.stop();
      this.before = 0;
      show();
    },
  };
}

export function formatTime(ms, tenths = false) {
  const s = tenths ? Math.floor(ms / 100) / 10 : Math.floor(ms / 1000);
  const rest = tenths ? (s % 60).toFixed(1).padStart(4, "0") : String(s % 60).padStart(2, "0");
  return `${Math.floor(s / 60)}:${rest}`;
}

/** Changes text only when needed, so that screen readers do not repeat it. */
export function say(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

/** The part of the screen that is free for the cube, in CSS pixels. */
export function freeArea() {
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

export function noPicture(error) {
  console.error(error);
  const p = $("stage").appendChild(document.createElement("p"));
  p.textContent = "This browser cannot draw the 3D cube (WebGL is switched off or missing).";
}
