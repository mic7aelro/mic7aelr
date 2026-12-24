import { describe, expect, it } from 'vitest';
import { ribbonSound, ripSound, surpriseSound } from './unwrap-synth';

describe('sounds of a present', () => {
  const rate = 16000;
  it('makes clean sounds that start and end quietly', () => {
    for (const samples of [ripSound(rate, 0.12, 4), ripSound(rate, 0.6, 9), ribbonSound(rate), surpriseSound(rate)]) {
      expect(samples.every(Number.isFinite)).toBe(true);
      expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(0.86);
      expect(Math.abs(samples[0])).toBeLessThan(0.01);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.01);
    }
  });
});
