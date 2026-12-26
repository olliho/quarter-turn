// The cube as 54 stickers. Same layout as python/rubiks_cube.py: faces in the
// order U D F B L R, each read row by row as seen from outside.
//
// The turns are not typed in. They follow from where each sticker sits in
// space, and the 3D view uses the same positions, so picture and state agree.

export const FACES = ["U", "D", "F", "B", "L", "R"];
export const OPPOSITE = { U: "D", D: "U", F: "B", B: "F", L: "R", R: "L" };
export const AXIS = {
  U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1],
  B: [0, 0, -1], L: [-1, 0, 0], R: [1, 0, 0],
};
const QUARTERS = { "": 1, 2: 2, "'": 3 };
const SUFFIX = ["", "", "2", "'"];

/** Position (-1, 0 or 1 on each axis) of the piece that carries a sticker. */
const PLACE = {
  U: (r, c) => [c - 1, 1, r - 1],
  D: (r, c) => [c - 1, -1, 1 - r],
  F: (r, c) => [c - 1, 1 - r, 1],
  B: (r, c) => [1 - c, 1 - r, -1],
  L: (r, c) => [-1, 1 - r, c - 1],
  R: (r, c) => [1, 1 - r, 1 - c],
};

/** For each of the 54 stickers: the piece it is on and the way it faces. */
export const STICKERS = FACES.flatMap((face) =>
  Array.from({ length: 9 }, (_, i) => ({
    piece: PLACE[face](Math.floor(i / 3), i % 3),
    normal: AXIS[face],
  })));

const key = (piece, normal) => `${piece}|${normal}`;
const INDEX = new Map(STICKERS.map((s, i) => [key(s.piece, s.normal), i]));

/** Index of the sticker at a place, or undefined inside the cube. */
export const stickerIndex = (piece, normal) =>
  INDEX.get(key(piece.map((v) => v + 0), normal.map((v) => v + 0)));

/** One clockwise quarter turn of a point, seen from outside that face. */
function rotate([x, y, z], face) {
  switch (face) {
    case "U": return [-z, y, x];
    case "D": return [z, y, -x];
    case "F": return [y, -x, z];
    case "B": return [-y, x, z];
    case "L": return [x, -z, y];
    default: return [x, z, -y];
  }
}

const inLayer = (piece, face) =>
  piece.reduce((sum, v, i) => sum + v * AXIS[face][i], 0) === 1;

// SOURCE[face][i] = where the colour at place i comes from in a quarter turn.
const SOURCE = {};
for (const face of FACES) {
  const from = STICKERS.map((_, i) => i);
  STICKERS.forEach((s, i) => {
    if (inLayer(s.piece, face)) {
      from[stickerIndex(rotate(s.piece, face), rotate(s.normal, face))] = i;
    }
  });
  SOURCE[face] = from;
}

export const isMove = (move) =>
  typeof move === "string" && FACES.includes(move[0]) && Object.hasOwn(QUARTERS, move.slice(1));

export const quarters = (move) => QUARTERS[move.slice(1)];

/** The move for 0-3 clockwise quarter turns; null for none. */
export const toMove = (face, turns) => {
  const n = ((turns % 4) + 4) % 4;
  return n ? face + SUFFIX[n] : null;
};

export const invertMove = (move) => toMove(move[0], -quarters(move));
export const invert = (moves) => moves.map(invertMove).reverse();

export const solved = () => STICKERS.map((_, i) => Math.floor(i / 9));
export const isSolved = (state) => state.every((colour, i) => colour === Math.floor(i / 9));

export function apply(state, move) {
  if (!isMove(move)) throw new Error(`Unknown move: ${move}`);
  let out = state;
  for (let n = quarters(move); n > 0; n--) out = SOURCE[move[0]].map((from) => out[from]);
  return out;
}

export const applyAll = (state, moves) => moves.reduce(apply, state);

/** Random moves without wasted ones: no face twice in a row, no R L R. */
export function scramble(length = 20, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const moves = [];
  while (moves.length < length) {
    const face = pick(FACES);
    const last = moves.at(-1)?.[0];
    if (face === last || (OPPOSITE[face] === last && moves.at(-2)?.[0] === face)) continue;
    moves.push(face + pick(["", "'", "2"]));
  }
  return moves;
}

/** Short form for links: ["R", "U'", "F2"] <-> "RuF2". */
export const encode = (moves) =>
  moves.map((m) => (m.endsWith("'") ? m[0].toLowerCase() : m)).join("");

export function decode(text) {
  if (!/^([UDFBLR]2?|[udfblr])*$/.test(text)) return null;
  return (text.match(/[UDFBLR]2?|[udfblr]/g) ?? [])
    .map((m) => (m === m.toLowerCase() ? `${m.toUpperCase()}'` : m));
}
