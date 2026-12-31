import data from '@/data/jets-players.json';
import { seededRandom } from './paper-tear';

/** The rules of Robby's Jets grid. Each answer is a player who fits the clue of the row and the clue of the column. */

export interface GridPlayer {
  id: number;
  name: string;
  /** The first and the last season of the career */
  career: [first: number, last: number];
  /** The seasons with the Jets. The list is empty for a player who was never a Jet. */
  jetYears: number[];
  teams: string[];
  group: string;
  marks: string[];
  /** How well fans know the player, from 0 to 9 */
  known: number;
}

const expand = (ranges: string) => ranges.split(' ').flatMap((range) => {
  const [from, to = from] = range.split('-').map(Number);
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
});
const words = (text: string) => text.split(' ').filter(Boolean);

const jets: GridPlayer[] = data.jets.map((line, id) => {
  const [name, seasons, teams, group, marks, known, first, last] = line.split('|');
  return { id, name, career: [Number(first), Number(last)], jetYears: expand(seasons), teams: words(teams), group, marks: words(marks), known: Number(known) };
});
/** The search also shows these players, so a name in the list does not prove that the player was a Jet. */
const others: GridPlayer[] = data.others.map((line, i) => {
  const [name, first, last] = line.split('|');
  return { id: jets.length + i, name, career: [Number(first), Number(last)], jetYears: [], teams: [], group: '', marks: [], known: 0 };
});
export const PLAYERS = [...jets, ...others];

type Kind = 'team' | 'decade' | 'position' | 'mark' | 'time';

export interface Clue {
  id: string;
  kind: Kind;
  label: string;
  fits: (player: GridPlayer) => boolean;
}

const TEAMS: Record<string, string> = {
  ARI: 'Cardinals', ATL: 'Falcons', BAL: 'Ravens', BUF: 'Bills', CAR: 'Panthers', CHI: 'Bears', CIN: 'Bengals', CLE: 'Browns', DAL: 'Cowboys', DEN: 'Broncos', DET: 'Lions', GB: 'Packers',
  HOU: 'Texans', IND: 'Colts', JAX: 'Jaguars', KC: 'Chiefs', LAC: 'Chargers', LAR: 'Rams', LV: 'Raiders', MIA: 'Dolphins', MIN: 'Vikings', NE: 'Patriots', NO: 'Saints', NYG: 'Giants',
  PHI: 'Eagles', PIT: 'Steelers', SEA: 'Seahawks', SF: '49ers', TB: 'Buccaneers', TEN: 'Titans or Oilers', WAS: 'Washington',
};
export const GROUPS: Record<string, string> = {
  QB: 'Quarterback', RB: 'Running back', WR: 'Wide receiver', TE: 'Tight end', OL: 'Offensive line', DL: 'Defensive line', LB: 'Linebacker', DB: 'Defensive back', K: 'Kicker or punter',
};
/** The draft data starts in 1980, and the season data starts in 1999. The clues say so. */
const MARKS: Record<string, string> = {
  round1: 'First-round pick since 1980', late: 'Picked in round 5 or later since 1980', drafted: 'Drafted by the Jets since 1980', tall: '6 foot 6 or taller', heavy: '300 pounds or more',
  sack8: '8 sacks in a season since 1999', int4: '4 interceptions in a season since 1999', td8: '8 touchdowns in a season since 1999',
};

/**
 * The number of the clue list. The game saves only the seed of a grid, so a change of the list changes the saved grids.
 * - No number: each decade since the 1960s, and 5 seasons for a long time as a Jet.
 * - 2: decades since the 2000s, and 3 seasons.
 * - 3: an easier game. It has no clue about the weight, the offensive line or the number of seasons, and each square has more known players.
 */
export const RULES = 3;
export type Rules = 2 | typeof RULES | undefined;

const makeClues = (decades: number[], longTime: number): Clue[] => [
  ...Object.entries(TEAMS).map(([id, label]): Clue => ({ id, kind: 'team', label, fits: ({ teams }) => teams.includes(id) })),
  ...decades.map((from): Clue => ({ id: `${from}s`, kind: 'decade', label: `Jet in the ${from}s`, fits: ({ jetYears }) => jetYears.some((year) => year >= from && year < from + 10) })),
  ...Object.entries(GROUPS).map(([id, label]): Clue => ({ id, kind: 'position', label, fits: ({ group }) => group === id })),
  ...Object.entries(MARKS).map(([id, label]): Clue => ({ id, kind: 'mark', label, fits: ({ marks }) => marks.includes(id) })),
  { id: 'long', kind: 'time', label: `${longTime} or more seasons as a Jet`, fits: ({ jetYears }) => jetYears.length >= longTime },
  { id: 'once', kind: 'time', label: 'Only one season as a Jet', fits: ({ jetYears }) => jetYears.length === 1 },
  { id: 'travel', kind: 'time', label: 'Played for 4 or more teams', fits: ({ teams }) => teams.length >= 3 },
];
const SECOND_CLUES = makeClues([2000, 2010, 2020], 3);
const FIRST_CLUES = makeClues([1960, 1970, 1980, 1990, 2000, 2010, 2020], 5);
const HARD_CLUES = ['heavy', 'OL', 'long', 'once'];
/** Only one clue about time is left, so it joins the marks. If not, almost every grid has it. */
export const CLUES = SECOND_CLUES.filter(({ id }) => !HARD_CLUES.includes(id)).map((clue): Clue => (clue.kind === 'time' ? { ...clue, kind: 'mark' } : clue));

/** Read the number of the rules from a saved game. */
export const readRules = (value: unknown): Rules => (value === 2 || value === RULES ? value : undefined);

/** True for a player whom many fans of today can name */
export const isEasy = ({ known, jetYears }: GridPlayer) => known >= 4 && jetYears[jetYears.length - 1] >= 2000;
/** Each square of an easy grid has at least this many easy answers. */
export const EASY_ANSWERS = 2;

export interface Grid {
  rows: Clue[];
  columns: Clue[];
}

export const answersFor = (row: Clue, column: Clue) => jets.filter((player) => row.fits(player) && column.fits(player));

const squares = new Map<Clue, Map<Clue, GridPlayer[]>>();
/** The same list as `answersFor`, but the game makes each list only one time. Do not change the list. */
function squareOf(row: Clue, column: Clue): readonly GridPlayer[] {
  const lists = squares.get(row) ?? new Map<Clue, GridPlayer[]>();
  squares.set(row, lists);
  const list = lists.get(column) ?? answersFor(row, column);
  lists.set(column, list);
  return list;
}

/** True when nine different players can fill the grid. */
function canFill(cells: (readonly GridPlayer[])[]) {
  const taken = new Map<number, number>();
  const place = (cell: number, seen: Set<number>): boolean => cells[cell].some(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    const owner = taken.get(id);
    if (owner !== undefined && !place(owner, seen)) return false;
    taken.set(id, cell);
    return true;
  });
  return cells.every((_, cell) => place(cell, new Set()));
}

/** Make a grid from a seed. The same seed and the same rules always give the same grid. */
export function makeGrid(seed: number, rules: Rules): Grid {
  const clues = rules === RULES ? CLUES : rules === 2 ? SECOND_CLUES : FIRST_CLUES;
  // Each square needs enough answers, and some of them must be players that a fan can remember.
  const isFair = (cell: readonly GridPlayer[]) => cell.length >= 5 && (rules === RULES
    ? cell.filter(isEasy).length >= EASY_ANSWERS : cell.filter(({ known }) => known >= 2).length >= 2);
  const kindsOfRows: Kind[] = rules === RULES ? ['decade', 'decade', 'position', 'position', 'mark', 'mark'] : ['team', 'decade', 'decade', 'position', 'position', 'mark', 'time'];
  const random = seededRandom(seed);
  const take = <T,>(list: T[], count: number) => {
    const rest = [...list];
    return Array.from({ length: count }, () => rest.splice(Math.floor(random() * rest.length), 1)[0]);
  };
  const of = (kind: Kind) => clues.filter((clue) => clue.kind === kind);
  for (;;) {
    const columns = take(of('team'), 3);
    const kinds = take(kindsOfRows, 3);
    const rows: Clue[] = [];
    for (const kind of kinds) rows.push(take(of(kind).filter((clue) => !rows.includes(clue) && !columns.includes(clue)), 1)[0]);
    const cells = rows.flatMap((row) => columns.map((column) => squareOf(row, column)));
    if (cells.every(isFair) && canFill(cells)) return { rows, columns };
  }
}

/** The number of a day, in the time zone of the player */
export const dayNumber = (date: Date) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
export const dailyGrid = (day: number, rules: Rules) => makeGrid(day * 7919 + 12, rules);

export type Verdict = 'right' | 'wrong' | 'unknown';

export function checkAnswer(player: GridPlayer, row: Clue, column: Clue): Verdict {
  if (!player.jetYears.length) return 'wrong';
  const missed = [row, column].filter((clue) => !clue.fits(player));
  if (!missed.length) return 'right';
  // The data starts in 1960. It cannot show the earlier teams of these players.
  return player.career[0] === 1960 && missed.every(({ kind, id }) => kind === 'team' || id === 'travel') ? 'unknown' : 'wrong';
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
const searchNames = PLAYERS.map((player) => ({ player, name: plain(player.name) }));

/** Find players by name. Each part of the text must be at the start of a word or in the name. */
export function findPlayers(text: string, limit = 7): GridPlayer[] {
  const query = plain(text).trim();
  if (query.length < 2) return [];
  const parts = query.split(/\s+/);
  const rank = (name: string) => {
    if (name.startsWith(query)) return 0;
    const pieces = name.split(' ');
    if (parts.every((part) => pieces.some((piece) => piece.startsWith(part)))) return 1;
    return name.includes(query) ? 2 : 3;
  };
  return searchNames.map(({ player, name }) => ({ player, at: rank(name) })).filter(({ at }) => at < 3)
    .sort((a, b) => a.at - b.at || a.player.name.localeCompare(b.player.name)).slice(0, limit).map(({ player }) => player);
}
