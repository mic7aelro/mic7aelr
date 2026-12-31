import { describe, expect, it } from 'vitest';
import { CLUES, PLAYERS, RULES, answersFor, dailyGrid } from './jets-grid';
import { TIERS, cardOf, fameOf, isPackCard, overallOf, percentText, shareOf, shareText, tierOf } from './jets-rarity';
import { GUESSES, cardsOf, countCards, newRound, openDay, readSaved, record, scoreOf, streakOf, type Round, type Saved } from './jets-save';

const TODAY = 20812;
const empty: Saved = { daily: null, free: null, sound: true, history: [] };
const clue = (id: string) => CLUES.find((item) => item.id === id) ?? CLUES[0];

/** Fill the first squares with correct answers. */
function played(mode: Round['mode'], seed: number, count: number): Round {
  const { rows, columns } = dailyGrid(seed, RULES);
  const used = new Set<number>();
  const cells = newRound(mode, seed).cells.map((_, i) => {
    if (i >= count) return null;
    const found = answersFor(rows[Math.floor(i / 3)], columns[i % 3]).find(({ id }) => !used.has(id));
    if (!found) return null;
    used.add(found.id);
    return found.id;
  });
  return { mode, seed, rules: RULES, cells, left: GUESSES - count };
}

describe('rarity', () => {
  it('gives a rare card for a player whom few fans remember', () => {
    const [row, column] = [clue('RB'), clue('NE')];
    const answers = answersFor(row, column).sort((a, b) => fameOf(b) - fameOf(a));
    expect(answers[0].name).toBe('Curtis Martin');
    expect(cardOf(answers[0], row, column).tier.id).toBe('gold');
    expect(cardOf(answers[answers.length - 1], row, column).overall).toBeGreaterThan(94);
    expect(answers.reduce((sum, player) => sum + shareOf(player, row, column), 0)).toBeCloseTo(1);
  });
  it('has eight tiers in order', () => {
    expect(TIERS.map(({ below }) => below)).toEqual([...TIERS.map(({ below }) => below)].sort((a, b) => b - a));
    expect([0.5, 0.1, 0.05, 0.03, 0.015, 0.006, 0.002, 0.0005].map((share) => tierOf(share).id)).toEqual(['gold', 'amethyst', 'diamond', 'pink', 'opal', 'dark', 'invincible', 'goat']);
    expect(TIERS.filter(isPackCard).map(({ id }) => id)).toEqual(['pink', 'opal', 'dark', 'invincible', 'goat']);
  });
  it('gives a higher overall for a rarer answer', () => {
    const numbers = Array.from({ length: 1001 }, (_, i) => overallOf(1 - i / 1000));
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    expect([1, 0.2, 0.19, 0.0015, 0.001, 0].map(overallOf)).toEqual([70, 84, 85, 99, 100, 100]);
    for (const { overall: [low, high], below } of TIERS) expect(overallOf(Math.min(1, below) - 1e-9)).toBeGreaterThanOrEqual(low), expect(high).toBeLessThanOrEqual(100);
  });
  it('writes the percent in a short form', () => {
    expect([0.42, 0.034, 0.03, 0.0004].map(percentText)).toEqual(['42%', '3.4%', '3%', '<0.1%']);
    expect([0.03, 0.0004].map(shareText)).toEqual(['About 3%', 'Less than 0.1%']);
  });
});

describe('history', () => {
  it('keeps each grid one time', () => {
    const round = played('daily', TODAY, 4);
    const once = record(empty, round, TODAY);
    expect(once.history).toHaveLength(1);
    expect(once.history[0].score).toBe(scoreOf(round));
    expect(record(once, round, TODAY)).toBe(once);
    expect(record(empty, newRound('free', 5), TODAY)).toBe(empty);
    expect(countCards(once.history).reduce((a, b) => a + b)).toBe(4);
    expect(cardsOf(round).filter(Boolean)).toHaveLength(4);
  });
  it('moves an old daily grid to its own day', () => {
    const old = { ...empty, daily: played('daily', TODAY - 1, 3) };
    const next = openDay(old, TODAY, 77);
    expect(next.daily).toEqual(newRound('daily', TODAY));
    expect(next.free?.seed).toBe(77);
    expect(next.history[0].day).toBe(TODAY - 1);
    expect(openDay(next, TODAY, 99)).toBe(next);
  });
  it('keeps an old grid only when it has guesses', () => {
    const old = (mode: Round['mode'], left: number): Round => ({ ...newRound(mode, mode === 'daily' ? TODAY : 7), rules: undefined, left });
    const started = { ...empty, daily: old('daily', 8), free: old('free', 8) };
    expect(openDay(started, TODAY, 77)).toBe(started);
    const fresh = openDay({ ...empty, daily: old('daily', GUESSES), free: old('free', GUESSES) }, TODAY, 77);
    expect(fresh).toEqual({ ...empty, daily: newRound('daily', TODAY), free: newRound('free', 77) });
    expect(record(empty, started.daily, TODAY).history[0].rules).toBeUndefined();
    expect(readSaved(JSON.stringify(started))).toEqual(started);
    // A grid from the second list of clues also stays the same.
    const second: Saved = { ...empty, daily: { ...started.daily, rules: 2 }, free: { ...started.free, rules: 2 } };
    expect(openDay(second, TODAY, 77)).toBe(second);
    expect(readSaved(JSON.stringify(second))).toEqual(second);
  });
  it('counts the days in a row', () => {
    const on = (day: number, mode: Round['mode'] = 'daily') => ({ mode, seed: day, day, cells: newRound(mode, day).cells, score: 0 });
    expect(streakOf([], TODAY)).toBe(0);
    expect(streakOf([on(TODAY), on(TODAY - 1), on(TODAY - 3)], TODAY)).toBe(2);
    expect(streakOf([on(TODAY - 1), on(TODAY - 2)], TODAY)).toBe(2);
    expect(streakOf([on(TODAY - 2)], TODAY)).toBe(0);
    expect(streakOf([on(TODAY, 'free')], TODAY)).toBe(0);
  });
  it('reads its own text and refuses bad text', () => {
    const saved = record({ ...empty, daily: played('daily', TODAY, 9), free: newRound('free', 3) }, played('daily', TODAY, 9), TODAY);
    expect(readSaved(JSON.stringify(saved))).toEqual(saved);
    for (const text of [null, 'x', 'null', '[]', '{"history":[null,{"mode":"daily"}],"daily":{"seed":1,"cells":[1],"left":2}}']) expect(readSaved(text)).toEqual(empty);
    const never = PLAYERS.find(({ jetYears }) => !jetYears.length);
    expect(readSaved(JSON.stringify({ daily: { ...newRound('daily', 1), cells: new Array(9).fill(never?.id) } })).daily).toBeNull();
  });
});
