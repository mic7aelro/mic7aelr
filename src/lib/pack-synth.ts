import { seededRandom } from './paper-tear';

/** Makes the sounds of a card pack. */

const TURN = Math.PI * 2;

function finish(samples: Float32Array, rate: number) {
  const fade = Math.round(rate * 0.01);
  for (let i = 0; i < fade; i += 1) {
    samples[i] *= i / fade;
    samples[samples.length - 1 - i] *= i / fade;
  }
  const top = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 1e-6);
  return samples.map((value) => (value / top) * 0.85);
}

/** Air and a low note that go up while the pack shakes */
export function riseSound(rate: number, seconds: number) {
  const random = seededRandom(17);
  const samples = new Float32Array(Math.round(rate * seconds));
  let [low, high, phase] = [0, 0, 0];
  for (let i = 0; i < samples.length; i += 1) {
    const at = i / samples.length;
    const noise = random() * 2 - 1;
    low += (noise - low) * (1 - Math.exp((-TURN * (300 + 5200 * at * at)) / rate));
    high += (low - high) * (1 - Math.exp((-TURN * (120 + 1500 * at * at)) / rate));
    phase += (TURN * (55 + 165 * at * at)) / rate;
    const beat = 0.65 + 0.35 * Math.sin(TURN * (6 * at + 9 * at * at) * seconds);
    samples[i] = ((low - high) * 1.5 + (Math.sin(phase) + 0.4 * Math.sin(phase * 2.01)) * 0.35) * at ** 1.4 * beat;
  }
  return finish(samples, rate);
}

/** A deep hit, then a wide major chord with small bells */
export function revealSound(rate: number) {
  const samples = new Float32Array(Math.round(rate * 2.8));
  const chord = [130.8, 196, 261.6, 329.6, 392, 523.3];
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate;
    let value = Math.sin(TURN * (46 * time + 5 * (1 - Math.exp(-time * 14)))) * Math.exp(-time * 3.6) * 1.5;
    for (const [n, note] of chord.entries()) {
      const slow = 1 + Math.sin(time * 5 + n) * 0.0012;
      value += (Math.sin(TURN * note * slow * time) + 0.35 * Math.sin(TURN * note * 2 * time) + 0.16 * Math.sin(TURN * note * 3 * time)) * Math.min(1, time * 40) * Math.exp(-time * 1.5) * 0.22;
    }
    for (const [start, note] of [[0.12, 1568], [0.22, 2093], [0.34, 2637], [0.5, 3136]]) {
      const age = time - start;
      if (age > 0) value += Math.sin(TURN * note * age) * Math.min(1, age * 400) * Math.exp(-age * 4.5) * 0.2;
    }
    samples[i] = value;
  }
  return finish(samples, rate);
}
