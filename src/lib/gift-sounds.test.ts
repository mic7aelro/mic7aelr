import { describe, expect, it } from 'vitest';
import { cheerSound, groanSound } from './crowd-synth';
import { revealSound, riseSound } from './pack-synth';
import { RING_SECONDS, hangUpSound, ringSound } from './ringtone-synth';

describe('sounds of the gifts', () => {
  const rate = 8000;
  it('makes clean sounds that start and end quietly', () => {
    for (const samples of [cheerSound(rate, 1), groanSound(rate), riseSound(rate, 1), revealSound(rate), ringSound(rate), hangUpSound(rate)]) {
      const top = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
      expect(samples.every(Number.isFinite)).toBe(true);
      expect(top).toBeGreaterThan(0.2);
      expect(top).toBeLessThanOrEqual(0.86);
      expect(Math.abs(samples[0])).toBeLessThan(0.02);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.02);
    }
  });
  it('has quiet time between two rings', () => {
    const ring = ringSound(rate);
    expect(ring.length).toBe(rate * RING_SECONDS);
    expect(ring.slice(rate * 3.4).every((value) => Math.abs(value) < 0.02)).toBe(true);
  });
});
