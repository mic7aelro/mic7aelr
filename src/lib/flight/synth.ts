import { seededRandom } from '@/lib/paper-tear';

/** Makes the sounds of the guns and the explosions. The game loads no sound files. */

export type GunId = 'cannon' | 'blaster' | 'howler';

const TURN = Math.PI * 2;

/** Remove the click at the end, and give every sound the same peak. */
function finish(samples: Float32Array, rate: number, peak = 0.9) {
  const tail = Math.min(samples.length, Math.round(rate * 0.015));
  for (let i = 0; i < tail; i += 1) samples[samples.length - 1 - i] *= i / tail;
  const top = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 1e-6);
  return samples.map((value) => (value / top) * peak);
}

/** Add short echoes, as metal walls do. */
function echo(samples: Float32Array, rate: number, taps: [seconds: number, volume: number][]) {
  const wet = samples.slice();
  for (const [seconds, volume] of taps) {
    const shift = Math.round(seconds * rate);
    for (let i = shift; i < wet.length; i += 1) wet[i] += samples[i - shift] * volume;
  }
  return wet;
}

/** One pass of a low filter. `cut` gives the frequency for each moment. */
function soften(samples: Float32Array, rate: number, cut: (time: number) => number) {
  let value = 0;
  return samples.map((sample, i) => {
    value += (sample - value) * (1 - Math.exp((-TURN * cut(i / rate)) / rate));
    return value;
  });
}

/** A fast rotary cannon. Each sound holds many rounds, so the shots of the ship join into one long burst. */
function cannon(rate: number, seed: number) {
  const random = seededRandom(seed);
  const samples = new Float32Array(Math.round(rate * 0.24));
  const gap = 1 / 72;
  for (let round = 0; round * gap < 0.15; round += 1) {
    const at = Math.round((round * gap + random() * 0.0012) * rate);
    const [force, tone] = [0.75 + random() * 0.25, 128 + random() * 26];
    for (let i = 0; at + i < samples.length && i < rate * 0.09; i += 1) {
      const time = i / rate;
      const crack = (random() * 2 - 1) * Math.exp(-time * 210);
      const thump = Math.sin(TURN * tone * time) * Math.exp(-time * 46) * 0.95;
      const metal = Math.sin(TURN * 2350 * time) * Math.exp(-time * 320) * 0.22;
      samples[at + i] += (crack + thump + metal) * force;
    }
  }
  const warm = soften(samples, rate, () => 5200).map((value) => Math.tanh(value * 1.6));
  return finish(echo(warm, rate, [[0.041, 0.16], [0.083, 0.08]]), rate);
}

/** A bright laser. Its note falls very fast at first, like a hit on a long steel cable. */
function blaster(rate: number, seed: number) {
  const random = seededRandom(seed);
  const samples = new Float32Array(Math.round(rate * 0.42));
  const high = 3300 + random() * 500;
  let phase = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate;
    phase += (TURN * (250 + high * Math.exp(-time * 19))) / rate;
    const cable = Math.sin(phase + Math.sin(phase * 1.41) * 0.9 * Math.exp(-time * 9)) + 0.42 * Math.sin(phase * 2.02) + 0.18 * Math.sin(phase * 3.05);
    const crack = (random() * 2 - 1) * Math.exp(-time * 190) * 0.9;
    const body = Math.sin(TURN * 118 * time) * Math.exp(-time * 26) * 0.75;
    samples[i] = Math.tanh((cable * Math.exp(-time * 10.5) * (1 - Math.exp(-time * 1400)) + crack + body) * 1.15);
  }
  return finish(echo(samples, rate, [[0.034, 0.3], [0.067, 0.17], [0.113, 0.1]]), rate);
}

/** A rough double laser with a lower, buzzing note. */
function howler(rate: number, seed: number) {
  const random = seededRandom(seed);
  const samples = new Float32Array(Math.round(rate * 0.44));
  const high = 1950 + random() * 260;
  for (const [delay, volume, pitch] of [[0, 1, 1], [0.058, 0.8, 0.9]]) {
    let phase = 0;
    for (let i = Math.round(delay * rate); i < samples.length; i += 1) {
      const time = i / rate - delay;
      phase += (TURN * pitch * (175 + high * Math.exp(-time * 15))) / rate;
      const buzz = Math.tanh(Math.sin(phase) * 3.4 + Math.sin(phase * 0.5) * 1.1);
      const rough = 0.6 + 0.4 * Math.sin(TURN * 74 * time);
      const crack = (random() * 2 - 1) * Math.exp(-time * 120) * 0.8;
      samples[i] += (buzz * rough * Math.exp(-time * 9.5) * (1 - Math.exp(-time * 1100)) + crack) * volume;
    }
  }
  return finish(echo(soften(samples, rate, (time) => 1100 + 5200 * Math.exp(-time * 7)), rate, [[0.047, 0.22], [0.095, 0.12]]), rate);
}

/** An explosion: a hard crack, a deep hit, then a long tail with falling pieces. */
export function explosion(rate: number, seconds: number, seed: number) {
  const random = seededRandom(seed);
  const samples = new Float32Array(Math.round(rate * seconds));
  const speed = 3.6 / seconds;
  let [phase, piece] = [0, 0];
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate;
    if (random() < 0.0012 * Math.exp(-time * speed * 0.5)) piece = 0.7 * random();
    piece *= 0.9965;
    const noise = random() * 2 - 1;
    samples[i] = noise * (Math.exp(-time * speed) + piece * Math.min(1, time * 14));
  }
  const dark = soften(soften(samples, rate, (time) => 160 + 5200 * Math.exp(-time * speed * 1.7)), rate, (time) => 240 + 7000 * Math.exp(-time * speed * 1.4));
  for (let i = 0; i < dark.length; i += 1) {
    const time = i / rate;
    phase += (TURN * (30 + 85 * Math.exp(-time * 9))) / rate;
    dark[i] = Math.tanh(dark[i] * 4.2 + Math.sin(phase) * Math.exp(-time * speed * 0.9) * 1.15 + (random() * 2 - 1) * Math.exp(-time * 85) * 0.9);
  }
  return finish(echo(dark, rate, [[0.071, 0.2], [0.149, 0.12]]), rate);
}

const GUNS: Record<GunId, (rate: number, seed: number) => Float32Array> = { cannon, blaster, howler };

/** Four versions of one gun, so the shots do not sound like a machine. */
export const gunSounds = (gun: GunId, rate: number) => [11, 23, 37, 59].map((seed) => GUNS[gun](rate, seed));
