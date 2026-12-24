import { hangUpSound, ringSound } from '@/lib/ringtone-synth';

/** Plays our ringtone. The browser permits sound only after a tap. */
export function createRinger() {
  // Without this, the silent switch of an iPhone also stops the ringtone.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  const context = new AudioContext();
  const load = (samples: Float32Array) => {
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  };
  const [ring, hangUp] = [load(ringSound(context.sampleRate)), load(hangUpSound(context.sampleRate))];
  let source: AudioBufferSourceNode | null = null;
  let buzz: ReturnType<typeof setInterval> | undefined;
  const play = (buffer: AudioBuffer, volume: number, loop: boolean) => {
    void context.resume();
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.loop = loop;
    const gain = context.createGain();
    gain.gain.value = volume;
    node.connect(gain).connect(context.destination);
    node.start();
    return node;
  };
  const stop = () => {
    clearInterval(buzz);
    navigator.vibrate?.(0);
    source?.stop();
    source = null;
  };
  return {
    ring() {
      stop();
      source = play(ring, 0.5, true);
      const shake = () => navigator.vibrate?.([400, 200, 400]);
      shake();
      buzz = setInterval(shake, ring.duration * 1000);
    },
    stop,
    hangUp() {
      stop();
      play(hangUp, 0.35, false);
    },
    close() {
      stop();
      void context.close();
    },
  };
}
