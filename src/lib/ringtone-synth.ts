/** Makes our own ringtone for the pretend phone. It is a short happy song for a music box and a soft bass. */

const TURN = Math.PI * 2;
const BEAT = 0.16;
const note = (steps: number) => 523.25 * 2 ** (steps / 12);

/** Each item is a beat and a number of half steps above C. */
const SONG: [number, number][] = [
  [0, 7], [1, 12], [2, 16], [3, 12], [4, 19], [6, 16], [8, 17], [9, 14], [10, 21], [11, 17], [12, 19], [14, 24],
];
const BASS: [number, number][] = [[0, -24], [4, -17], [8, -19], [12, -17]];

/** One ring and the quiet time after it. The phone repeats this sound. */
export const RING_SECONDS = 3.6;

export function ringSound(rate: number) {
  const samples = new Float32Array(Math.round(rate * RING_SECONDS));
  const add = (start: number, seconds: number, wave: (age: number) => number) => {
    const first = Math.round(start * rate);
    const count = Math.min(samples.length - first, Math.round(seconds * rate));
    for (let i = 0; i < count; i += 1) {
      const age = i / rate;
      samples[first + i] += wave(age) * Math.min(1, age * 300) * Math.min(1, (count - i) / (rate * 0.03));
    }
  };
  for (const [beat, steps] of SONG) {
    const tone = note(steps);
    add(beat * BEAT, 0.9, (age) => (Math.sin(TURN * tone * age) + 0.45 * Math.sin(TURN * tone * 3.01 * age) * Math.exp(-age * 9) + 0.2 * Math.sin(TURN * tone * 5.8 * age) * Math.exp(-age * 24)) * Math.exp(-age * 5.5));
  }
  for (const [beat, steps] of BASS) add(beat * BEAT, 0.55, (age) => (Math.sin(TURN * note(steps) * age) + 0.3 * Math.sin(TURN * note(steps) * 2 * age)) * Math.exp(-age * 4.5) * 0.75);
  const top = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 1e-6);
  return samples.map((value) => (value / top) * 0.8);
}

/** Two short low tones at the end of a call */
export function hangUpSound(rate: number) {
  const samples = new Float32Array(Math.round(rate * 0.5));
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate;
    const age = time % 0.27;
    samples[i] = (Math.sin(TURN * 480 * time) + Math.sin(TURN * 620 * time)) * 0.25 * Math.max(0, Math.min(1, age * 200, (0.17 - age) * 200));
  }
  return samples;
}
