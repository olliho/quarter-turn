// Checks the colours that somebody has entered for a real cube. A real cube
// has 12 edges and 8 corners, and by turning alone only one in twelve ways to
// put them together can be reached.
import { CORNERS, EDGES } from "./rules.js";

export const NAMES = ["white", "yellow", "green", "blue", "orange", "red"];
export const isCentre = (place) => place % 9 === 4;
const home = (place) => Math.floor(place / 9);

// The order in which the sides are entered, and how to get from one to the
// next. `above` is the colour on top while that side is in front.
export const SIDES = [
  { side: "F", above: 0, text: "Hold the cube so that the green centre looks at you and the white centre is on top." },
  { side: "R", above: 0, text: "Turn the whole cube to the left. Now red looks at you, and white is still on top." },
  { side: "B", above: 0, text: "Turn the whole cube to the left again. Now blue looks at you." },
  { side: "L", above: 0, text: "And once more to the left. Now orange looks at you." },
  { side: "U", above: 3, text: "Turn it left once more, back to green. Then tip the top towards you: white looks at you, blue is on top." },
  { side: "D", above: 2, text: "Tip it back to green, and then the bottom towards you: yellow looks at you, green is on top." },
];

/** Corners with their stickers clockwise; white or yellow place first. */
const CLOCKWISE = CORNERS.map(([a, b, c]) => (home(a) === 0 ? [a, c, b] : [a, b, c]));

/** For each place: which piece sits there and how far it is turned. */
function pieces(colours, places) {
  const homes = places.map((p) => p.map(home));
  return places.map((spots) => {
    const seen = spots.map((p) => colours[p]);
    for (let piece = 0; piece < homes.length; piece++) {
      for (let turn = 0; turn < spots.length; turn++) {
        if (homes[piece].every((c, i) => seen[(i + turn) % spots.length] === c)) return { piece, turn };
      }
    }
    return null;
  });
}

function oddPermutation(order) {
  let swaps = 0;
  const seen = new Set();
  order.forEach((_, start) => {
    for (let i = start, n = 0; !seen.has(i); i = order[i], n++) {
      seen.add(i);
      if (n) swaps++;
    }
  });
  return swaps % 2 === 1;
}

/** null when turns can lead to this cube, otherwise what is wrong and where. */
function fault(colours) {
  const corners = pieces(colours, CLOCKWISE);
  const edges = pieces(colours, EDGES);
  const all = [...corners.map((found, i) => ({ found, spots: CLOCKWISE[i], kind: "corner" })),
    ...edges.map((found, i) => ({ found, spots: EDGES[i], kind: "edge" }))];
  const unknown = all.filter(({ found }) => !found);
  if (unknown.length) return { kind: "unknown", places: unknown.flatMap(({ spots }) => spots) };
  const twice = all.filter((a) => all.some((b) => a !== b && a.kind === b.kind && a.found.piece === b.found.piece));
  if (twice.length) return { kind: "twice", places: twice.flatMap(({ spots }) => spots) };
  const sum = (list) => list.reduce((n, { turn }) => n + turn, 0);
  if (sum(corners) % 3) return { kind: "corner", places: [] };
  if (sum(edges) % 2) return { kind: "edge", places: [] };
  if (oddPermutation(corners.map((c) => c.piece)) !== oddPermutation(edges.map((e) => e.piece))) {
    return { kind: "swap", places: [] };
  }
  return null;
}

const counts = (colours) => NAMES.map((_, c) => colours.filter((x) => x === c).length);

/** Single mistakes, or two mixed-up stickers, that would explain the fault. */
function repairs(colours) {
  const n = counts(colours);
  const found = [];
  const attempt = (changes) => {
    const other = [...colours];
    for (const [place, colour] of changes) other[place] = colour;
    if (!fault(other)) found.push(changes);
  };
  const free = colours.map((_, i) => i).filter((i) => !isCentre(i));
  const many = n.findIndex((x) => x > 9);
  if (many >= 0) {
    const few = n.findIndex((x) => x < 9);
    if (n[many] === 10 && n[few] === 8) {
      free.filter((i) => colours[i] === many).forEach((i) => attempt([[i, few]]));
    }
  } else {
    free.forEach((a, k) => free.slice(k + 1).forEach((b) => {
      if (colours[a] !== colours[b]) attempt([[a, colours[b]], [b, colours[a]]]);
    }));
  }
  return found;
}

/**
 * Looks at 54 colours (0-5, or null where nothing is entered yet).
 * Returns { ok: true } or { ok: false, text, places }.
 */
export function check(colours) {
  const empty = colours.map((c, i) => (c === null ? i : -1)).filter((i) => i >= 0);
  if (empty.length) {
    return { ok: false, places: empty, text: `${empty.length} ${empty.length === 1 ? "sticker has" : "stickers have"} no colour yet.` };
  }
  const wrong = fault(colours);
  if (!wrong) return { ok: true };
  const ways = repairs(colours);
  if (ways.length === 1) {
    const [way] = ways;
    const places = way.map(([place]) => place);
    return { ok: false, places, text: way.length === 1
      ? `Look at the marked sticker again. Is it ${NAMES[way[0][1]]}?`
      : `Look at the two marked stickers again. Are ${NAMES[colours[places[0]]]} and ${NAMES[colours[places[1]]]} mixed up?` };
  }
  if (ways.length > 1 && ways.length <= 4) {
    return { ok: false, places: [...new Set(ways.flat().map(([place]) => place))], text: "One of the marked stickers has a wrong colour. Look at them again." };
  }
  const n = counts(colours);
  const many = n.findIndex((x) => x > 9);
  if (many >= 0) {
    const few = n.findIndex((x) => x < 9);
    return { ok: false, places: wrong.places, text: `There are ${n[many]} ${NAMES[many]} stickers and ${n[few]} ${NAMES[few]} ones. Each colour must be there nine times.` };
  }
  if (wrong.places.length) {
    return { ok: false, places: wrong.places, text: "The marked stickers do not fit together. Did you hold the cube as shown for every side?" };
  }
  const why = {
    corner: "One corner is twisted. That happens when a cube falls down. Twist a corner back by hand, or check the colours again.",
    edge: "One edge is the wrong way round. Somebody may have taken the cube apart, or two colours got mixed up.",
    swap: "Two pieces are swapped. Somebody may have taken the cube apart, or some colours got mixed up.",
  };
  return { ok: false, places: [], text: `No turns can lead to this cube. ${why[wrong.kind]}` };
}
