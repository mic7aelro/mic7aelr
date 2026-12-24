import { describe, expect, it } from 'vitest';
import { CHRISTMAS_PRESENTS } from '@/data/christmas';
import { findByName, hashName } from './christmas-names';

// These names are examples. The real names are not in this repository.
const presents = [
  { id: 'one', names: ['Zoë', 'Zo'].map(hashName) },
  { id: 'two', names: ['Ana', 'Bea'].map(hashName) },
];
const find = (text: string) => {
  const match = findByName(presents, text);
  return match && [match.present.id, match.called];
};

describe('findByName', () => {
  it('ignores capital letters, accents, spaces and marks', () => {
    for (const text of ['zoe', ' ZOË ', 'Zoe!', 'zo\u0065\u0308']) expect(find(text)).toEqual(['one', 'Zoe']);
  });
  it('finds a first name in a longer text', () => {
    expect(find('Zo Smith')).toEqual(['one', 'Zo']);
    expect(find('it is Bea')).toEqual(['two', 'Bea']);
  });
  it('shows each name when two people share a present', () => {
    expect(find('ana and bea')).toEqual(['two', 'Ana and Bea']);
    expect(find('Ana, ana')).toEqual(['two', 'Ana']);
  });
  it('finds nothing for another name or no name', () => {
    for (const text of ['', '  ', '123', 'Zoey', 'anabea']) expect(find(text)).toBeNull();
  });
});

describe('the names of the presents', () => {
  const all = CHRISTMAS_PRESENTS.flatMap(({ names }) => names);
  it('gives each present a name, and no two presents share one', () => {
    expect(CHRISTMAS_PRESENTS.every(({ names }) => names.length > 0)).toBe(true);
    expect(new Set(all).size).toBe(all.length);
  });
  it('holds only hashes', () => expect(all.every((name) => /^[a-z0-9]{11}$/.test(name))).toBe(true));
});
