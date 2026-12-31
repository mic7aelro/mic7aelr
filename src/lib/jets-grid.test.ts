import { describe, expect, it } from 'vitest';
import { CLUES, EASY_ANSWERS, PLAYERS, RULES, isEasy, answersFor, checkAnswer, dailyGrid, dayNumber, findPlayers, makeGrid, type Grid } from './jets-grid';

const player = (name: string, from?: number) => {
  const found = PLAYERS.find((item) => item.name === name && (!from || item.career[0] === from));
  if (!found) throw new Error(name);
  return found;
};
const clue = (id: string) => CLUES.find((item) => item.id === id) ?? CLUES[0];
const check = (name: string, row: string, column: string) => checkAnswer(player(name), clue(row), clue(column));

describe('answers', () => {
  it('knows the history of the Jets', () => {
    expect(check('Joe Namath', 'QB', 'LAR')).toBe('right');
    expect(check('Curtis Martin', 'RB', 'NE')).toBe('right');
    expect(check('Brett Favre', '2000s', 'GB')).toBe('right');
    expect(check('Darrelle Revis', 'round1', 'TB')).toBe('right');
    expect(check('John Riggins', 'RB', 'WAS')).toBe('right');
    expect(check('Santonio Holmes', '2010s', 'PIT')).toBe('right');
    expect(check('Vinny Testaverde', 'travel', 'DAL')).toBe('right');
    expect(check('Don Maynard', 'WR', 'NYG')).toBe('right');
  });
  it('refuses a wrong answer', () => {
    expect(check('Wayne Chrebet', 'WR', 'NE')).toBe('wrong');
    expect(check('Joe Namath', '2000s', 'LAR')).toBe('wrong');
    const never = PLAYERS.find(({ jetYears }) => !jetYears.length);
    expect(never && checkAnswer(never, clue('QB'), clue('NE'))).toBe('wrong');
  });
  it('does not call an answer wrong when the data cannot show it', () => {
    const early = PLAYERS.find(({ career, jetYears, teams }) => career[0] === 1960 && jetYears.includes(1960) && !teams.includes('CHI'));
    expect(early && checkAnswer(early, clue(early.group), clue('CHI'))).toBe('unknown');
    expect(early && checkAnswer(early, clue('2010s'), clue('CHI'))).toBe('wrong');
  });
});

describe('clues', () => {
  it('asks only for decades since 2000 and has no hard clue', () => {
    expect(CLUES.filter(({ kind }) => kind === 'decade').map(({ id }) => id)).toEqual(['2000s', '2010s', '2020s']);
    for (const hard of ['heavy', 'OL', 'long', 'once']) expect(CLUES.map(({ id }) => id)).not.toContain(hard);
  });
  it('keeps the clues of the old grids', () => {
    // These grids come from the game before the change of the clues.
    const ids = ({ rows, columns }: Grid) => [...rows, ...columns].map(({ id }) => id).join(' ');
    expect(ids(dailyGrid(20812, undefined))).toBe('1990s once OL BAL LAC LAR');
    expect(ids(dailyGrid(20811, undefined))).toBe('2020s 2000s long ARI NO CLE');
    expect(ids(makeGrid(5, undefined))).toBe('1960s 1970s drafted BUF DEN LAR');
    expect(ids(makeGrid(77, undefined))).toBe('DB NE OL IND CLE DET');
    expect(ids(dailyGrid(20812, 2))).toBe('2010s once OL BAL LAC LAR');
    expect(ids(makeGrid(5, 2))).toBe('2010s travel DET CLE CHI SEA');
    expect(ids(makeGrid(77, 2))).toBe('WR DL 2000s ARI PIT LAC');
    expect(ids(makeGrid(123456, undefined))).toBe('1990s 2000s WR GB PHI WAS');
  });
});

describe('daily grid', () => {
  it('gives a fair grid each day for a year', () => {
    const start = dayNumber(new Date(2026, 11, 25));
    const seen = new Set<string>();
    for (let day = start; day < start + 365; day += 1) {
      const { rows, columns } = dailyGrid(day, RULES);
      expect(new Set([...rows, ...columns].map(({ id }) => id)).size).toBe(6);
      for (const row of rows) for (const column of columns) {
        expect(answersFor(row, column).length).toBeGreaterThanOrEqual(5);
        expect(answersFor(row, column).filter(isEasy).length).toBeGreaterThanOrEqual(EASY_ANSWERS);
      }
      seen.add([...rows, ...columns].map(({ id }) => id).join());
    }
    expect(seen.size).toBeGreaterThan(360);
    expect(dailyGrid(start, RULES)).toEqual(dailyGrid(start, RULES));
  });
});

describe('search', () => {
  const names = (text: string) => findPlayers(text).map(({ name }) => name);
  it('finds a player from a few letters', () => {
    expect(names('nama')).toContain('Joe Namath');
    expect(names('chreb')).toEqual(['Wayne Chrebet']);
    expect(names('J NAM')).toContain('Joe Namath');
    expect(names('dbrickashaw')).toContain("D'Brickashaw Ferguson");
    expect(names('x')).toEqual([]);
  });
  it('has famous players who were never Jets', () => {
    expect(PLAYERS.filter(({ jetYears }) => !jetYears.length).length).toBeGreaterThan(300);
  });
});
