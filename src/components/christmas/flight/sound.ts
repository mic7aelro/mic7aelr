/** Sound effects from the Web Audio API. The game loads no sound files. */
export function createSound() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.5;
  master.connect(context.destination);

  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;

  // The engine is a low filtered noise.
  const engine = context.createBufferSource();
  engine.buffer = noise;
  engine.loop = true;
  const engineFilter = context.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 170;
  const engineGain = context.createGain();
  engineGain.gain.value = 0;
  engine.connect(engineFilter).connect(engineGain).connect(master);
  engine.start();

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
    source.start(start, Math.random() * 0.5);
    source.stop(start + seconds);
  }

  return {
    resume: () => void context.resume(),
    setOn(on: boolean) { master.gain.setTargetAtTime(on ? 0.5 : 0, context.currentTime, 0.02); },
    setEngine(level: number) {
      engineGain.gain.setTargetAtTime(level * 0.32, context.currentTime, 0.2);
      engineFilter.frequency.setTargetAtTime(130 + level * 160, context.currentTime, 0.2);
    },
    play(name: 'shoot' | 'missile' | 'enemyShoot' | 'hurt' | 'ring' | 'missed' | 'repair' | 'explode' | 'boom' | 'win' | 'count' | 'jump' | 'climb') {
      if (name === 'shoot') tone('square', 880, 190, 0.09, 0.055);
      if (name === 'enemyShoot') tone('sawtooth', 320, 110, 0.18, 0.05);
      if (name === 'missile') { rumble(0.7, 2400, 0.35); tone('sawtooth', 180, 700, 0.5, 0.05); }
      if (name === 'hurt') { rumble(0.35, 900, 0.6); tone('square', 150, 60, 0.25, 0.14); }
      if (name === 'explode') rumble(0.6, 1500, 0.55);
      if (name === 'boom') { rumble(1.6, 1900, 0.9); tone('sine', 110, 32, 1.2, 0.5); }
      if (name === 'ring') { tone('sine', 740, 740, 0.12, 0.16); tone('sine', 1110, 1110, 0.24, 0.16, 0.07); }
      if (name === 'missed') tone('sine', 300, 210, 0.2, 0.1);
      if (name === 'repair') [520, 660, 880].forEach((note, i) => tone('triangle', note, note, 0.18, 0.15, i * 0.07));
      if (name === 'win') [392, 523, 659, 784].forEach((note, i) => tone('triangle', note, note, 0.45, 0.17, i * 0.13));
      if (name === 'jump') {
        tone('sawtooth', 70, 900, 1.5, 0.1);
        tone('sine', 140, 1800, 1.5, 0.12);
        setTimeout(() => { if (context.state === 'running') { rumble(1.4, 3200, 0.9); tone('sine', 240, 40, 1.1, 0.4); } }, 1500);
      }
      if (name === 'climb') rumble(2.8, 2600, 0.8);
      if (name === 'count') tone('sine', 600, 600, 0.1, 0.14);
    },
    close: () => void context.close(),
  };
}

export type Sound = ReturnType<typeof createSound>;
