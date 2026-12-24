import { describe, expect, it } from 'vitest';
import { CLUES, PLAYERS, answersFor, checkAnswer, dailyGrid, dayNumber, findPlayers, pointsFor } from './jets-grid';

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
    expect(check('Brett Favre', 'once', 'GB')).toBe('right');
    expect(check('Darrelle Revis', 'round1', 'TB')).toBe('right');
    expect(check('John Riggins', '1970s', 'WAS')).toBe('right');
    expect(check('Ronnie Lott', '1990s', 'SF')).toBe('right');
    expect(check('Vinny Testaverde', 'travel', 'DAL')).toBe('right');
    expect(check('Don Maynard', '1960s', 'NYG')).toBe('right');
  });
  it('refuses a wrong answer', () => {
    expect(check('Wayne Chrebet', 'WR', 'NE')).toBe('wrong');
    expect(check('Joe Namath', '1990s', 'LAR')).toBe('wrong');
    const never = PLAYERS.find(({ jetYears }) => !jetYears.length);
    expect(never && checkAnswer(never, clue('QB'), clue('NE'))).toBe('wrong');
  });
  it('does not call an answer wrong when the data cannot show it', () => {
    const early = PLAYERS.find(({ career, jetYears, teams }) => career[0] === 1960 && jetYears.includes(1960) && !teams.includes('CHI'));
    expect(early && checkAnswer(early, clue('1960s'), clue('CHI'))).toBe('unknown');
    expect(early && checkAnswer(early, clue('2010s'), clue('CHI'))).toBe('wrong');
  });
  it('gives more points for a player whom few fans remember', () => {
    expect(pointsFor(player('Joe Namath'))).toBeLessThan(40);
    expect(Math.max(...PLAYERS.map(pointsFor))).toBe(100);
  });
});

describe('daily grid', () => {
  it('gives a fair grid each day for a year', () => {
    const start = dayNumber(new Date(2026, 11, 25));
    const seen = new Set<string>();
    for (let day = start; day < start + 365; day += 1) {
      const { rows, columns } = dailyGrid(day);
      expect(new Set([...rows, ...columns].map(({ id }) => id)).size).toBe(6);
      for (const row of rows) for (const column of columns) expect(answersFor(row, column).length).toBeGreaterThanOrEqual(5);
      seen.add([...rows, ...columns].map(({ id }) => id).join());
    }
    expect(seen.size).toBeGreaterThan(360);
    expect(dailyGrid(start)).toEqual(dailyGrid(start));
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
