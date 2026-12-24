import { describe, expect, it } from 'vitest';
import { FLOWERS_EACH_TIME, flowersFor, mergeHeard, MOST_TIMES, parseHeard, readHeard } from './garden-save';

describe('the save of the garden', () => {
  it('keeps an old save, where 1 is a full plant', () => {
    expect(parseHeard('{"encouragement":1,"proverbs":0.4}')).toMatchObject({ encouragement: 1, proverbs: 0.4, abuelo: 0 });
  });
  it('ignores values that are not correct', () => {
    for (const text of [null, '', 'x', '[]', '7', 'null']) expect(parseHeard(text).encouragement).toBe(0);
    const heard = readHeard({ encouragement: 'NaN', proverbs: -4, abuelo: 1e99, other: 3 });
    expect(heard).toMatchObject({ encouragement: 0, proverbs: 0, abuelo: 9999 });
    expect(heard).not.toHaveProperty('other');
  });
  it('never loses a flower when two saves are different', () => {
    expect(mergeHeard(readHeard({ encouragement: 3, proverbs: 1 }), readHeard({ encouragement: 1, proverbs: 2.5 }))).toMatchObject({ encouragement: 3, proverbs: 2.5 });
  });
});

describe('the wildflowers', () => {
  it('start after the first full time', () => {
    expect([0, 0.7, 1].map(flowersFor)).toEqual([0, 0, 0]);
    expect(flowersFor(2)).toBe(FLOWERS_EACH_TIME);
    expect(flowersFor(3.5)).toBe(2.5 * FLOWERS_EACH_TIME);
  });
  it('stop when the place is full', () => {
    expect(flowersFor(5000)).toBe(MOST_TIMES * FLOWERS_EACH_TIME);
  });
});
