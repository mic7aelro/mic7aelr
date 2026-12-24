import { seededRandom } from './paper-tear';

/** Makes the sound of a crowd in a stadium. */

const TURN = Math.PI * 2;

function crowd(rate: number, seconds: number, seed: number, shape: (at: number) => number, tone: (at: number) => number, voices: number) {
  const random = seededRandom(seed);
  const samples = new Float32Array(Math.round(rate * seconds));
  let [low, high] = [0, 0];
  // Many single voices are over the noise. Each one has its own note and time.
  const people = Array.from({ length: voices }, () => ({ note: 240 + random() * 460, start: random() * 0.35, wave: random() * 6, speed: 4 + random() * 5, level: 0.3 + random() * 0.7 }));
  for (let i = 0; i < samples.length; i += 1) {
    const [at, time] = [i / samples.length, i / rate];
    const noise = random() * 2 - 1;
    low += (noise - low) * (1 - Math.exp((-TURN * tone(at) * 1.9) / rate));
    high += (low - high) * (1 - Math.exp((-TURN * tone(at) * 0.42) / rate));
    let sum = 0;
    for (const { note, start, wave, speed, level } of people) {
      if (at < start) continue;
      const pitch = note * (tone(at) / tone(0.3));
      sum += Math.sin(TURN * pitch * time + Math.sin(time * speed + wave) * 2.2) * level * (0.6 + 0.4 * Math.sin(time * speed * 1.7 + wave));
    }
    samples[i] = ((low - high) * 1.7 + (sum / voices) * 0.4) * shape(at);
  }
  const top = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 1e-6);
  return samples.map((value) => (value / top) * 0.85);
}

/** The crowd shouts for a good answer. */
export const cheerSound = (rate: number, seconds = 1.9) => crowd(rate, seconds, 8, (at) => Math.min(1, at * 9) * (1 - at) ** 1.3, (at) => 1150 + 500 * Math.sin(Math.min(1, at * 3) * Math.PI * 0.5), 26);
/** The crowd is sad about a wrong answer. */
export const groanSound = (rate: number) => crowd(rate, 1.15, 21, (at) => Math.sin(Math.PI * Math.min(1, at * 1.02)) ** 1.2, (at) => 620 - 330 * at, 22);
