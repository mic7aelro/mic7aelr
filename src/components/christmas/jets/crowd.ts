import { cheerSound, groanSound } from '@/lib/crowd-synth';
import { boomSound, lampSound, revealSound, riseSound, tickSound } from '@/lib/pack-synth';
import { ripSound } from '@/lib/unwrap-synth';

/** The time in seconds before the pack rips */
export const SHAKE_SECONDS = 1.5;

const MAKERS = {
  cheer: { make: (rate: number) => cheerSound(rate), volume: 0.4 },
  roar: { make: (rate: number) => cheerSound(rate, 4.2), volume: 0.4 },
  groan: { make: groanSound, volume: 0.3 },
  rise: { make: (rate: number) => riseSound(rate, SHAKE_SECONDS), volume: 0.4 },
  rip: { make: (rate: number) => ripSound(rate, 0.5, 7), volume: 0.5 },
  reveal: { make: revealSound, volume: 0.5 },
  lamp: { make: lampSound, volume: 0.42 },
  tick: { make: tickSound, volume: 0.16 },
  boom: { make: boomSound, volume: 0.6 },
};
export type CrowdSound = keyof typeof MAKERS;

/** The sounds of the stadium. The browser permits sound only after a tap. */
export function createCrowd() {
  const context = new AudioContext();
  const buffers = new Map<CrowdSound, AudioBuffer>();
  const load = (name: CrowdSound) => {
    const old = buffers.get(name);
    if (old) return old;
    const samples = MAKERS[name].make(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    buffers.set(name, buffer);
    return buffer;
  };
  return {
    /** Make a sound before the game needs it, so an animation does not wait. */
    load,
    play(name: CrowdSound) {
      void context.resume();
      const source = context.createBufferSource();
      source.buffer = load(name);
      const gain = context.createGain();
      gain.gain.value = MAKERS[name].volume;
      source.connect(gain).connect(context.destination);
      source.start();
      return () => { try { source.stop(); } catch { /* The sound already ended. */ } };
    },
    close: () => void context.close(),
  };
}
