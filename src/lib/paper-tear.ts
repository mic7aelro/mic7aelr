/**
 * The geometry of a paper tear. The tear is a line across the paper from left to right.
 * The line has COLUMNS + 1 points. Each point holds the height where the finger crossed it.
 * All heights are fractions of the paper height, so a resize does not change the tear.
 */

export const COLUMNS = 90;

/** The tear stays between these heights. This keeps the bow in one piece. */
const MIN_HEIGHT = 0.16;
const MAX_HEIGHT = 0.86;
/** A tear that starts this close to a side starts at that side. */
const SIDE_SNAP = 12;
const MAX_GAP = 0.13;
const GAP_PER_COLUMN = 0.0032;

export interface Tear {
  heights: number[];
  /** First and last torn points. `first` is -1 when the paper is whole. */
  first: number;
  last: number;
}

export const createTear = (): Tear => ({ heights: new Array<number>(COLUMNS + 1).fill(0.5), first: -1, last: -1 });

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const toColumn = (x: number) => clamp(Math.round(x * COLUMNS), 0, COLUMNS);

/** Start a tear at a point, or continue the tear to that point. Torn paper does not change again. */
export function tearTo(tear: Tear, x: number, y: number) {
  const height = clamp(y, MIN_HEIGHT, MAX_HEIGHT);
  let column = toColumn(x);

  if (tear.first < 0) {
    if (column <= SIDE_SNAP) column = 0;
    if (column >= COLUMNS - SIDE_SNAP) column = COLUMNS;
    tear.heights[column] = height;
    tear.first = column;
    tear.last = column;
    return;
  }

  if (column > tear.last) {
    const from = tear.last;
    const start = tear.heights[from];
    for (let i = from + 1; i <= column; i += 1) {
      tear.heights[i] = start + (height - start) * ((i - from) / (column - from));
    }
    tear.last = column;
  } else if (column < tear.first) {
    const from = tear.first;
    const start = tear.heights[from];
    for (let i = from - 1; i >= column; i -= 1) {
      tear.heights[i] = start + (height - start) * ((from - i) / (from - column));
    }
    tear.first = column;
  }
}

/** The torn part of the width, from 0 to 1. */
export const tornFraction = (tear: Tear) => (tear.first < 0 ? 0 : (tear.last - tear.first) / COLUMNS);

/**
 * Make the tear at least this wide. The tear grows to the two sides, so an up or down swipe also opens the paper.
 * The new ends move toward the height of the finger.
 */
export function growTear(tear: Tear, fraction: number, y: number) {
  if (tear.first < 0) return;
  const target = Math.min(1, fraction);
  const missing = () => target - tornFraction(tear);
  const toward = (column: number) => tear.heights[column] + (y - tear.heights[column]) * 0.4;
  if (missing() > 0) tearTo(tear, tear.last / COLUMNS + missing() / 2, toward(tear.last));
  if (missing() > 0) tearTo(tear, tear.first / COLUMNS - missing(), toward(tear.first));
  if (missing() > 0) tearTo(tear, tear.last / COLUMNS + missing(), toward(tear.last));
}

/** Half of the opening at a point. The opening is widest far from the end of the tear. */
export function gapAt(tear: Tear, column: number) {
  if (tear.first < 0 || column < tear.first || column > tear.last) return 0;
  const fromFirst = tear.first === 0 ? Infinity : column - tear.first;
  const fromLast = tear.last === COLUMNS ? Infinity : tear.last - column;
  return Math.min(MAX_GAP, Math.min(fromFirst, fromLast) * GAP_PER_COLUMN);
}

/** A repeatable random number source (mulberry32). */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
