import { PLAYERS, RULES, dailyGrid, makeGrid, type Grid, type Rules } from './jets-grid';
import { TIERS, cardOf, rankOf } from './jets-rarity';

/** The saved game of Robby. It stays in the browser. */

export const GUESSES = 9;
const MOST_ENTRIES = 3000;

export type Mode = 'daily' | 'free';

export interface Round {
  mode: Mode;
  /** The number of the day for a daily grid. A random number for an unlimited grid. */
  seed: number;
  /** The clue list of the grid. An old grid has no number. */
  rules?: Rules;
  /** The id of the player in each square */
  cells: (number | null)[];
  left: number;
}

/** A finished grid */
export interface Entry {
  mode: Mode;
  seed: number;
  /** The clue list of the grid. An old grid has no number. */
  rules?: Rules;
  /** The number of the day when the grid ended */
  day: number;
  cells: (number | null)[];
  score: number;
}

export interface Saved {
  daily: Round | null;
  free: Round | null;
  sound: boolean;
  /** The newest entry is first. */
  history: Entry[];
}

export const newRound = (mode: Mode, seed: number): Round => ({ mode, seed, rules: RULES, cells: new Array<number | null>(9).fill(null), left: GUESSES });
export const gridOf = ({ mode, seed, rules }: Pick<Round, 'mode' | 'seed' | 'rules'>): Grid => (mode === 'free' ? makeGrid(seed, rules) : dailyGrid(seed, rules));
export const filledOf = (cells: Round['cells']) => cells.filter((id) => id !== null).length;
export const isOver = ({ cells, left }: Round) => left <= 0 || filledOf(cells) === 9;

/** The card in each square. An empty square gives null. */
export function cardsOf(round: Pick<Round, 'mode' | 'seed' | 'rules' | 'cells'>) {
  const { rows, columns } = gridOf(round);
  return round.cells.map((id, i) => (id === null ? null : cardOf(PLAYERS[id], rows[Math.floor(i / 3)], columns[i % 3])));
}

export const scoreOf = (round: Pick<Round, 'mode' | 'seed' | 'rules' | 'cells'>) => cardsOf(round).reduce((sum, card) => sum + (card?.overall ?? 0), 0);

/** Put a grid in the history. A grid without a guess does not count. */
export function record(saved: Saved, round: Round, day: number): Saved {
  if (round.left === GUESSES || saved.history.some(({ mode, seed }) => mode === round.mode && seed === round.seed)) return saved;
  const entry: Entry = { mode: round.mode, seed: round.seed, rules: round.rules, day, cells: round.cells, score: scoreOf(round) };
  return { ...saved, history: [entry, ...saved.history].slice(0, MOST_ENTRIES) };
}

/** A grid with old rules stays only when it has guesses. */
const stays = (round: Round | null): round is Round => round !== null && (round.rules === RULES || round.left < GUESSES);

/** Give the grid of today. An old daily grid that has guesses goes to the history of its own day. */
export function openDay(saved: Saved, today: number, seed: number): Saved {
  const { daily, free } = saved;
  const next = daily && daily.seed !== today ? record(saved, daily, daily.seed) : saved;
  const keep = stays(daily) && daily.seed === today;
  if (keep && stays(free)) return saved;
  return { ...next, daily: keep ? daily : newRound('daily', today), free: stays(free) ? free : newRound('free', seed) };
}

const goodCells = (cells: unknown): cells is (number | null)[] => Array.isArray(cells) && cells.length === 9 && cells.every((id) => id === null || (Number.isInteger(id) && Boolean(PLAYERS[id as number]?.jetYears.length)));

function readRound(value: unknown, mode: Mode): Round | null {
  const round = value as Partial<Round> | null | undefined;
  if (!round || !Number.isInteger(round.seed) || !goodCells(round.cells) || !Number.isInteger(round.left)) return null;
  return { mode, seed: round.seed as number, rules: round.rules === RULES ? RULES : undefined, cells: round.cells, left: Math.max(0, Math.min(GUESSES, round.left as number)) };
}

/** Read the text from the browser. Bad parts do not count. */
export function readSaved(text: string | null): Saved {
  let data: Partial<Record<keyof Saved, unknown>> = {};
  try {
    data = (JSON.parse(text ?? '{}') as typeof data | null) ?? {};
  } catch {
    // A new game starts.
  }
  const history = (Array.isArray(data.history) ? data.history as Partial<Entry>[] : []).filter((entry): entry is Entry => (
    Boolean(entry) && (entry.mode === 'daily' || entry.mode === 'free') && Number.isInteger(entry.seed) && Number.isInteger(entry.day) && Number.isFinite(entry.score) && goodCells(entry.cells)
  ));
  return { daily: readRound(data.daily, 'daily'), free: readRound(data.free, 'free'), sound: data.sound !== false, history };
}

/** The number of days in a row with a daily grid. Today can still be open. */
export function streakOf(history: Entry[], today: number) {
  const days = new Set(history.filter(({ mode }) => mode === 'daily').map(({ seed }) => seed));
  let day = days.has(today) ? today : today - 1;
  let count = 0;
  while (days.has(day)) {
    count += 1;
    day -= 1;
  }
  return count;
}

/** The number of cards of each rarity in the history */
export function countCards(history: Entry[]) {
  const counts = TIERS.map(() => 0);
  for (const entry of history) for (const card of cardsOf(entry)) if (card) counts[rankOf(card.tier.id)] += 1;
  return counts;
}
