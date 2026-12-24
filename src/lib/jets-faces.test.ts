import { describe, expect, it } from 'vitest';
import faces from '@/data/jets-faces.json';
import data from '@/data/jets-players.json';
import { faceOf } from './jets-faces';
import { PLAYERS } from './jets-grid';

const player = (name: string) => PLAYERS.find((other) => other.name === name) ?? PLAYERS[0];

describe('photos of the Jets', () => {
  it('uses the servers of the NFL and ESPN', () => {
    expect(faceOf(player('Joe Namath'), 360)).toMatch(/^https:\/\/static\.www\.nfl\.com\/image\/private\/f_auto,q_auto,w_360\/league\/\w+$/);
    expect(faceOf(player('Darrelle Revis'), 360)).toBe('https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/10458.png&w=360&h=262');
    expect(faceOf(player('Don Maynard'), 360)).toBeNull();
  });
  it('has a player for each photo', () => {
    const known = new Set(data.jets.map((line) => line.split('|', 2).join('|')));
    expect(Object.keys(faces).filter((key) => !known.has(key))).toEqual([]);
  });
});
