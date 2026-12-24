import { describe, expect, it } from 'vitest';
import { COLUMNS, createTear, gapAt, growTear, seededRandom, tearTo, tornFraction } from './paper-tear';

describe('paper tear', () => {
  it('starts whole', () => {
    const tear = createTear();
    expect(tornFraction(tear)).toBe(0);
    expect(gapAt(tear, 10)).toBe(0);
  });

  it('tears fully in each direction', () => {
    for (const [from, to] of [[0.05, 1], [0.95, 0]]) {
      const tear = createTear();
      tearTo(tear, from, 0.5);
      tearTo(tear, to, 0.5);
      expect(tornFraction(tear)).toBe(1);
    }
  });

  it('follows the finger and fills the points that a fast drag skips', () => {
    const tear = createTear();
    tearTo(tear, 0, 0.4);
    tearTo(tear, 1, 0.6);
    expect(tear.heights[COLUMNS / 2]).toBeCloseTo(0.5);
  });

  it('keeps torn paper torn when the finger moves back', () => {
    const tear = createTear();
    tearTo(tear, 0, 0.5);
    tearTo(tear, 0.6, 0.5);
    tearTo(tear, 0.3, 0.8);
    expect(tornFraction(tear)).toBeCloseTo(0.6);
    expect(tear.heights[Math.round(COLUMNS * 0.3)]).toBeCloseTo(0.5);
  });

  it('continues from a second drag on the other side', () => {
    const tear = createTear();
    tearTo(tear, 0.4, 0.5);
    tearTo(tear, 0.6, 0.5);
    tearTo(tear, 0, 0.5);
    expect(tornFraction(tear)).toBeCloseTo(0.6);
  });

  it('opens fully from an up or down swipe', () => {
    for (const x of [0.02, 0.3, 0.5, 0.98]) {
      const tear = createTear();
      tearTo(tear, x, 0.2);
      for (let i = 1; i <= 20; i += 1) {
        tearTo(tear, x, 0.2 + i * 0.03);
        growTear(tear, i / 20, 0.2 + i * 0.03);
        expect(tornFraction(tear)).toBeGreaterThan(i / 20 - 0.03);
      }
      expect(tornFraction(tear)).toBe(1);
    }
    const whole = createTear();
    growTear(whole, 1, 0.5);
    expect(tornFraction(whole)).toBe(0);
  });

  it('closes at the end of the tear and opens at the side of the paper', () => {
    const tear = createTear();
    tearTo(tear, 0, 0.5);
    tearTo(tear, 0.5, 0.5);
    expect(gapAt(tear, tear.last)).toBe(0);
    expect(gapAt(tear, 0)).toBeGreaterThan(gapAt(tear, 30));
  });

  it('keeps the tear away from the top and the bottom', () => {
    const tear = createTear();
    tearTo(tear, 0, -3);
    tearTo(tear, 1, 4);
    expect(Math.min(...tear.heights)).toBeGreaterThan(0.1);
    expect(Math.max(...tear.heights)).toBeLessThan(0.9);
  });

  it('repeats the same random numbers for the same seed', () => {
    const [a, b] = [seededRandom(7), seededRandom(7)];
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
