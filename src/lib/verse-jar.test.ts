import { describe, expect, it } from 'vitest';
import { ANY_DAY, THEMES, VERSES, type VerseReference } from '@/data/verses';
import { createShakeMeter, gravityOnScreen } from './shake';
import { SUGGESTED_WORDS, findVerses, isOneTypoAway, matchTheme, needsHelpLine, nextVerse } from './verse-match';

describe('matchTheme', () => {
  it.each([
    ['anxious', 'anxious'],
    ['I am SO stressed about work', 'anxious'],
    ['i miss grandma', 'mother'],
    ['not happy', 'sad'],
    ["I don't feel good", 'sad'],
    ['not sad, just tired', 'tired'],
    ['overwelmed', 'overwhelmed'],
    ['gratefull', 'grateful'],
    ['anxoius', 'anxious'],
    ['happy', 'joyful'],
    ['mountains', 'mountains'],
    ['a good friend', 'friends'],
    ['coffee', 'food'],
    ['football', 'courage'],
  ])('%s -> %s', (text, theme) => expect(matchTheme(text)).toBe(theme));

  it('matches every suggested word', () => {
    for (const word of SUGGESTED_WORDS) expect(matchTheme(word)).not.toBeNull();
  });
});

describe('findVerses', () => {
  it('searches the verses for a word that has no theme', () => {
    const found = findVerses('shepherd');
    expect(found.length).toBeGreaterThan(0);
    for (const reference of found) expect(VERSES[reference].toLowerCase()).toContain('shepherd');
  });

  it.each(['purple', 'xyzzy', '!!!', '123', 'día', '(.*'])('gives a verse for "%s"', (text) => {
    expect(findVerses(text)).toEqual(ANY_DAY);
  });
});

describe('isOneTypoAway', () => {
  it('accepts one change and rejects two', () => {
    expect(isOneTypoAway('angry', 'angri')).toBe(true);
    expect(isOneTypoAway('angry', 'agnry')).toBe(true);
    expect(isOneTypoAway('angry', 'hungry')).toBe(false);
  });
});

describe('needsHelpLine', () => {
  it('finds a person in danger, but not an everyday phrase', () => {
    expect(needsHelpLine('I want to die')).toBe(true);
    expect(needsHelpLine('feeling suicidal')).toBe(true);
    expect(needsHelpLine('I am dead tired')).toBe(false);
  });
});

describe('verses', () => {
  it('has at least three verses for each theme, and no markup in the text', () => {
    for (const { verses } of Object.values(THEMES)) expect(new Set(verses).size).toBeGreaterThanOrEqual(3);
    for (const text of Object.values(VERSES)) expect(text).toMatch(/^[A-Z][^<>]+$/);
  });

  it('shows every verse before it repeats one, and never repeats one immediately', () => {
    for (const { verses } of Object.values(THEMES)) {
      const seen: VerseReference[] = [];
      for (let i = 0; i < verses.length; i += 1) seen.push(nextVerse(verses, seen));
      expect(new Set(seen).size).toBe(verses.length);
      expect(nextVerse(verses, seen)).not.toBe(seen.at(-1));
    }
  });
});

describe('shake meter', () => {
  const shake = (meter: ReturnType<typeof createShakeMeter>, from: number, strength = 20) =>
    Array.from({ length: 6 }, (_, i) => meter.add(strength, from + i * 100)).filter(Boolean).length;

  it('finds a shake one time, then rests', () => {
    const meter = createShakeMeter();
    expect(shake(meter, 0)).toBe(1);
    expect(shake(meter, 800)).toBe(0);
    expect(shake(meter, 4000)).toBe(1);
  });

  it('ignores weak movement and slow bumps', () => {
    const meter = createShakeMeter();
    expect(shake(meter, 0, 5)).toBe(0);
    expect([0, 1, 2, 3, 4, 5, 6].some((i) => meter.add(30, i * 600))).toBe(false);
  });
});

describe('gravityOnScreen', () => {
  it('points down for an upright phone on iOS and Android', () => {
    expect(gravityOnScreen(0, -9.81, true, 0).y).toBeCloseTo(1);
    expect(gravityOnScreen(0, 9.81, false, 0).y).toBeCloseTo(1);
  });

  it('points to the lower side of a tilted phone', () => {
    expect(gravityOnScreen(5, -8, true, 0).x).toBeGreaterThan(0.4);
    expect(gravityOnScreen(-5, 8, false, 0).x).toBeGreaterThan(0.4);
  });

  it('keeps the notes at the bottom on a flat phone', () => {
    expect(gravityOnScreen(0, 0, true, 0).y).toBeGreaterThan(0.3);
  });
});
