import { seededRandom } from './paper-tear';

/** Makes the sounds of a present: paper that rips, a ribbon and small bells. */

const TURN = Math.PI * 2;

function level(samples: Float32Array, peak: number, rate: number) {
  const fade = Math.min(samples.length, Math.round(rate * 0.012));
  for (let i = 0; i < fade; i += 1) {
    samples[samples.length - 1 - i] *= i / fade;
    samples[i] *= Math.min(1, i / (fade * 0.15));
  }
  const top = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 1e-6);
  return samples.map((value) => (value / top) * peak);
}

/** Paper breaks in many small cracks. Bright noise goes through between them. */
export function ripSound(rate: number, seconds: number, seed: number) {
  const random = seededRandom(seed);
  const samples = new Float32Array(Math.round(rate * seconds));
  let [crack, low, last] = [0, 0, 0];
  for (let i = 0; i < samples.length; i += 1) {
    const at = i / samples.length;
    if (random() < 420 / rate) crack = 0.45 + random() * 0.9;
    crack *= Math.exp(-900 / rate);
    const noise = random() * 2 - 1;
    // Take away the low part, so it sounds like dry paper.
    low += (noise - low) * (1 - Math.exp((-TURN * 1500) / rate));
    const bright = noise - low;
    last += (bright - last) * (1 - Math.exp((-TURN * (5200 + 2600 * at)) / rate));
    samples[i] = last * (0.2 + crack) * (0.7 + 0.3 * Math.sin(at * 34 + seed));
  }
  return level(samples, 0.85, rate);
}

/** A satin ribbon that slides away */
export function ribbonSound(rate: number) {
  const random = seededRandom(3);
  const samples = new Float32Array(Math.round(rate * 0.5));
  let [low, high] = [0, 0];
  for (let i = 0; i < samples.length; i += 1) {
    const at = i / samples.length;
    const noise = random() * 2 - 1;
    low += (noise - low) * (1 - Math.exp((-TURN * (900 + 4200 * at)) / rate));
    high += (low - high) * (1 - Math.exp((-TURN * (300 + 1600 * at)) / rate));
    samples[i] = (low - high) * Math.sin(Math.PI * at) ** 1.5;
  }
  return level(samples, 0.6, rate);
}

/** A soft pop, then small bells that go up */
export function surpriseSound(rate: number) {
  const samples = new Float32Array(Math.round(rate * 2.1));
  const bells = [[0.03, 1046.5], [0.12, 1318.5], [0.21, 1568], [0.31, 2093], [0.44, 2637]];
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate;
    let value = Math.sin(TURN * (150 * time + 9 * (1 - Math.exp(-time * 26)))) * Math.exp(-time * 24) * 0.9;
    for (const [start, note] of bells) {
      const age = time - start;
      if (age < 0) continue;
      // The upper parts of a bell are not in tune, and they stop first.
      value += (Math.sin(TURN * note * age) * Math.exp(-age * 3.4) + 0.4 * Math.sin(TURN * note * 2.76 * age) * Math.exp(-age * 8) + 0.2 * Math.sin(TURN * note * 5.4 * age) * Math.exp(-age * 16)) * 0.24;
    }
    samples[i] = value;
  }
  return level(samples, 0.8, rate);
}
