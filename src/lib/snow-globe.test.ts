import { describe, expect, it } from 'vitest';
import { AFFIRMATIONS } from '@/data/affirmations';
import { PHRASES, musicBoxSound } from './music-box';
import { keptWords, nextAffirmation, readGlobe, toggleKept } from './snow-globe-save';

describe('snow globe', () => {
  it('has short words with their own ids', () => {
    expect(new Set(AFFIRMATIONS.map(({ id }) => id)).size).toBe(AFFIRMATIONS.length);
    expect(new Set(AFFIRMATIONS.map(({ text }) => text)).size).toBe(AFFIRMATIONS.length);
    for (const { text, verse } of AFFIRMATIONS) {
      expect(text.length).toBeLessThan(88);
      expect(text).toMatch(/[.]$/);
      expect(verse).toMatch(/^(\d )?[A-Z][a-z]+ \d+:\d+(-\d+)?$/);
    }
  });
  it('gives each one before it gives one again', () => {
    let save = readGlobe(null);
    const given: string[] = [];
    for (let i = 0; i < AFFIRMATIONS.length + 1; i += 1) {
      const result = nextAffirmation(save, () => 0.999999);
      save = result.save;
      given.push(result.next.id);
    }
    expect(given[0]).toBe('c1');
    expect(new Set(given.slice(0, -1)).size).toBe(AFFIRMATIONS.length);
    expect(given.at(-1)).not.toBe(given.at(-2));
  });
  it('keeps and removes words, and ignores bad saved text', () => {
    const save = toggleKept(toggleKept(readGlobe('{"kept":["s1","nothing",4],"seen":7}'), 't1'), 's1');
    expect(keptWords(save).map(({ id }) => id)).toEqual(['t1']);
    expect(readGlobe('broken')).toEqual({ kept: [], seen: [], sound: true });
  });
  it('plays clean music', () => {
    for (const phrase of PHRASES) {
      const total = (notes: [number, number][]) => notes.reduce((sum, [, length]) => sum + length, 0);
      expect(total(phrase.tune)).toBe(total(phrase.low));
      const samples = musicBoxSound(8000, phrase);
      expect(samples.every(Number.isFinite)).toBe(true);
      expect(samples.every((value) => Math.abs(value) <= 0.81)).toBe(true);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.01);
    }
  });
});
