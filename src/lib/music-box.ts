/** The music box in the base of the snow globe. It plays "Silent Night" (1818), one phrase for each shake. */

const TURN = Math.PI * 2;
/** The length of an eighth note in seconds */
const BEAT = 0.3;

/** Each note has its number on the piano (60 is the middle C) and its length in eighth notes. */
type Note = [pitch: number, length: number];
interface Phrase { tune: Note[]; low: Note[] }

const holy: Note[] = [[67, 3], [69, 1], [67, 2], [64, 6]];
const round: Note[] = [[69, 4], [69, 2], [72, 3], [71, 1], [69, 2], [67, 3], [69, 1], [67, 2], [64, 6]];
export const PHRASES: Phrase[] = [
  { tune: [...holy, ...holy], low: [[48, 6], [52, 6], [48, 6], [52, 6]] },
  { tune: [[74, 4], [74, 2], [71, 6], [72, 4], [72, 2], [67, 6]], low: [[43, 6], [50, 6], [48, 6], [52, 6]] },
  { tune: [...round, ...round], low: [[53, 6], [57, 6], [48, 6], [52, 6], [53, 6], [57, 6], [48, 6], [52, 6]] },
  { tune: [[74, 4], [74, 2], [77, 3], [74, 1], [71, 2], [72, 6], [76, 6], [72, 3], [67, 1], [64, 2], [67, 3], [65, 1], [62, 2], [60, 9]], low: [[43, 6], [50, 6], [48, 6], [52, 6], [48, 6], [43, 6], [48, 9]] },
];

export const phraseSeconds = ({ tune }: Phrase) => tune.reduce((sum, [, length]) => sum + length, 0) * BEAT + 2.4;

/** A steel tooth of a music box: a clear tone, two high parts that stop fast, and the click of the pin. */
export function musicBoxSound(rate: number, phrase: Phrase) {
  const samples = new Float32Array(Math.round(rate * phraseSeconds(phrase)));
  for (const [notes, up, volume] of [[phrase.tune, 12, 1], [phrase.low, 12, 0.42]] as const) {
    let start = 0.04;
    for (const [n, [pitch, length]] of notes.entries()) {
      const tone = 440 * 2 ** ((pitch + up - 69) / 12);
      // A small box does not keep perfect time.
      const from = Math.round((start + 0.012 * Math.sin(n * 2.7)) * rate);
      const parts = Math.min(samples.length - from, Math.round(rate * 2.3));
      for (let i = 0; i < parts; i += 1) {
        const age = i / rate;
        const body = Math.sin(TURN * tone * age) * Math.exp(-age * 2.4);
        const high = 0.3 * Math.sin(TURN * tone * 3.01 * age) * Math.exp(-age * 9) + 0.14 * Math.sin(TURN * tone * 6.2 * age) * Math.exp(-age * 24);
        samples[from + i] += (body + high) * Math.min(1, age * 700) * volume;
      }
      start += length * BEAT;
    }
  }
  const fade = Math.round(rate * 0.5);
  for (let i = 0; i < fade; i += 1) samples[samples.length - 1 - i] *= i / fade;
  const top = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 1e-6);
  return samples.map((value) => (value / top) * 0.8);
}
