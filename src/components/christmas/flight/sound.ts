import type { ShipId } from '@/lib/flight/save';
import { explosion, gunSounds, type GunId } from '@/lib/flight/synth';

interface ShipSound {
  gun: GunId;
  /** The guns of the enemies that this ship meets */
  enemyGun: GunId;
  /** Volume of one shot */
  volume: number;
  /** The guns play these notes in turn. */
  tune?: number[];
  engine: { notes: [number, number]; tone: number; air: number; cut: number; focus: number; whine: number; shake: number };
}

const JET = { gun: 'cannon', enemyGun: 'cannon', volume: 0.3 } as const;
const SHIP_SOUNDS: Record<ShipId, ShipSound> = {
  f16: { ...JET, engine: { notes: [58, 87], tone: 0.05, air: 0.34, cut: 420, focus: 0.7, whine: 3100, shake: 0 } },
  f14: { ...JET, volume: 0.32, engine: { notes: [47, 71], tone: 0.07, air: 0.38, cut: 330, focus: 0.7, whine: 2500, shake: 0 } },
  awing: { gun: 'blaster', enemyGun: 'howler', volume: 0.2, engine: { notes: [92, 138.6], tone: 0.09, air: 0.2, cut: 760, focus: 1.6, whine: 0, shake: 3 } },
  // The two notes do not fit together, so this engine howls.
  tie: { gun: 'howler', enemyGun: 'blaster', volume: 0.22, engine: { notes: [196, 277], tone: 0.1, air: 0.3, cut: 980, focus: 4.5, whine: 0, shake: 22 } },
  recliner: { gun: 'blaster', enemyGun: 'howler', volume: 0.2, tune: [0.75, 0.945, 1.125, 1.5, 1.125, 0.945], engine: { notes: [55, 82.5], tone: 0.1, air: 0.42, cut: 380, focus: 0.7, whine: 2100, shake: 6 } },
};

export type SoundName = 'shoot' | 'missile' | 'enemyShoot' | 'hurt' | 'ring' | 'missed' | 'repair' | 'explode' | 'boom' | 'win' | 'count' | 'jump' | 'climb' | 'splash' | 'low';

/** Sound effects from the Web Audio API. The game loads no sound files. */
export function createSound() {
  const context = new AudioContext();
  const rate = context.sampleRate;
  const master = context.createGain();
  master.gain.value = 0.5;
  // The limiter keeps many sounds together from becoming rough.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  master.connect(limiter).connect(context.destination);

  const toBuffer = (samples: Float32Array) => {
    const buffer = context.createBuffer(1, samples.length, rate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  };
  const noise = toBuffer(Float32Array.from({ length: rate * 2 }, () => Math.random() * 2 - 1));
  const guns = new Map<GunId, AudioBuffer[]>();
  const gunBuffers = (gun: GunId) => {
    if (!guns.has(gun)) guns.set(gun, gunSounds(gun, rate).map(toBuffer));
    return guns.get(gun) ?? [];
  };
  const blasts = [3, 5, 8].map((seed) => toBuffer(explosion(rate, 1.1, seed)));
  const largeBlast = toBuffer(explosion(rate, 2.8, 13));

  let shipSound = SHIP_SOUNDS.f16;
  let shots = 0;

  /** Play a finished sound. `side` is -1 on the left and 1 on the right. */
  function hit(buffer: AudioBuffer, volume: number, { speed = 1, side = 0, cut = 0 } = {}) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    const gain = context.createGain();
    gain.gain.value = volume;
    const pan = context.createStereoPanner();
    pan.pan.value = side;
    let last: AudioNode = source;
    if (cut) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cut;
      last = last.connect(filter);
    }
    last.connect(gain).connect(pan).connect(master);
    source.start();
  }

  // The engine is moving air, two notes and a high turbine.
  const engineGain = context.createGain();
  engineGain.gain.value = 0;
  engineGain.connect(master);
  const air = context.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  const airFilter = context.createBiquadFilter();
  const airGain = context.createGain();
  air.connect(airFilter).connect(airGain).connect(engineGain);
  const toneFilter = context.createBiquadFilter();
  toneFilter.type = 'lowpass';
  const toneGain = context.createGain();
  toneFilter.connect(toneGain).connect(engineGain);
  const shake = context.createOscillator();
  shake.frequency.value = 5.3;
  const shakeGain = context.createGain();
  shake.connect(shakeGain);
  const notes = [0, 1].map(() => {
    const note = context.createOscillator();
    note.type = 'sawtooth';
    shakeGain.connect(note.detune);
    note.connect(toneFilter);
    return note;
  });
  const whine = context.createOscillator();
  const whineGain = context.createGain();
  whine.connect(whineGain).connect(engineGain);
  for (const source of [air, shake, whine, ...notes]) source.start();

  function tone(type: OscillatorType, from: number, to: number, seconds: number, volume: number, delay = 0) {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }

  function rumble(seconds: number, from: number, volume: number) {
    const start = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(50, start + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(start, Math.random());
    source.stop(start + seconds);
  }

  return {
    resume: () => void context.resume(),
    setOn(on: boolean) { master.gain.setTargetAtTime(on ? 0.5 : 0, context.currentTime, 0.02); },

    /** Each ship has its own guns and engine. */
    setShip(id: ShipId) {
      shipSound = SHIP_SOUNDS[id];
      const { engine } = shipSound;
      airFilter.type = engine.focus > 1 ? 'bandpass' : 'lowpass';
      airFilter.Q.value = engine.focus;
      airGain.gain.value = engine.air * (engine.focus > 1 ? 2.2 : 1);
      toneFilter.frequency.value = engine.cut * 1.6;
      toneGain.gain.value = engine.tone;
      shakeGain.gain.value = engine.shake;
      whineGain.gain.value = engine.whine ? 0.006 : 0;
      notes.forEach((note, i) => { note.frequency.value = engine.notes[i]; });
      gunBuffers(shipSound.gun);
      gunBuffers(shipSound.enemyGun);
    },

    /** `power` is from 0 to 1. `turn` is the speed of a turn, also from 0 to 1. The engine works harder in a turn. */
    setEngine(power: number, turn = 0) {
      const { engine } = shipSound;
      const now = context.currentTime;
      engineGain.gain.setTargetAtTime(power * (0.75 + turn * 0.35), now, 0.12);
      airFilter.frequency.setTargetAtTime(engine.cut * (0.7 + power * 0.4 + turn * 0.45), now, 0.12);
      whine.frequency.setTargetAtTime(Math.max(40, engine.whine * (0.85 + power * 0.2 + turn * 0.08)), now, 0.2);
      for (const note of notes) note.detune.setTargetAtTime(turn * (engine.shake > 10 ? 380 : 160), now, 0.12);
    },

    play(name: SoundName) {
      const change = 0.96 + Math.random() * 0.08;
      if (name === 'shoot') {
        const versions = gunBuffers(shipSound.gun);
        shots += 1;
        // The lasers fire from the left and the right in turn.
        const side = shipSound.gun === 'cannon' ? 0 : (shots % 2 ? 0.3 : -0.3);
        const speed = shipSound.tune?.[shots % shipSound.tune.length] ?? change;
        hit(versions[shots % versions.length], shipSound.volume, { speed, side });
      }
      if (name === 'enemyShoot') {
        const versions = gunBuffers(shipSound.enemyGun);
        hit(versions[Math.floor(Math.random() * versions.length)], 0.13, { speed: change * 0.86, side: Math.random() - 0.5, cut: 2600 });
      }
      if (name === 'missile') { rumble(1.1, 3800, 0.55); tone('sawtooth', 190, 620, 0.6, 0.05); }
      if (name === 'hurt') { hit(blasts[1], 0.5, { speed: 1.35 }); tone('square', 150, 60, 0.25, 0.1); }
      if (name === 'explode') hit(blasts[Math.floor(Math.random() * blasts.length)], 0.62, { speed: change, side: (Math.random() - 0.5) * 0.7 });
      if (name === 'boom') hit(largeBlast, 1.1, { speed: 0.9 });
      if (name === 'ring') { tone('sine', 740, 740, 0.12, 0.16); tone('sine', 1110, 1110, 0.24, 0.16, 0.07); }
      if (name === 'missed') tone('sine', 300, 210, 0.2, 0.1);
      if (name === 'repair') [520, 660, 880].forEach((note, i) => tone('triangle', note, note, 0.18, 0.15, i * 0.07));
      if (name === 'win') [392, 523, 659, 784].forEach((note, i) => tone('triangle', note, note, 0.45, 0.17, i * 0.13));
      if (name === 'jump') {
        tone('sawtooth', 70, 900, 1.5, 0.1);
        tone('sine', 140, 1800, 1.5, 0.12);
        setTimeout(() => { if (context.state === 'running') { hit(largeBlast, 0.9, { speed: 1.2 }); rumble(1.4, 3200, 0.7); } }, 1500);
      }
      if (name === 'climb') rumble(2.8, 2600, 0.8);
      if (name === 'splash') rumble(1.5, 5200, 1);
      if (name === 'low') [0, 0.11].forEach((delay) => tone('square', 880, 880, 0.08, 0.07, delay));
      if (name === 'count') tone('sine', 600, 600, 0.1, 0.14);
    },
    close: () => void context.close(),
  };
}

export type Sound = ReturnType<typeof createSound>;
