import { ribbonSound, ripSound, surpriseSound } from '@/lib/unwrap-synth';

/** The sounds and the flying paper of a present. All presents on a page share them. */

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  long: number;
  angle: number;
  spin: number;
  /** The paper turns around its long side, so it flashes. */
  flip: number;
  flipSpeed: number;
  drag: number;
  life: number;
  color: string;
  round: boolean;
}

let bits: Bit[] = [];
let stage: HTMLCanvasElement | null = null;
let frame = 0;
let last = 0;

function step(now: number) {
  const ctx = stage?.getContext('2d');
  if (!stage || !ctx) return;
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const [width, height] = [window.innerWidth, window.innerHeight];
  if (stage.width !== Math.round(width * scale) || stage.height !== Math.round(height * scale)) {
    stage.width = Math.round(width * scale);
    stage.height = Math.round(height * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  bits = bits.filter((bit) => bit.life > 0 && bit.y < height + 40);
  for (const bit of bits) {
    const slow = Math.exp(-bit.drag * dt);
    bit.vx = bit.vx * slow + Math.sin(bit.flip * 0.7) * 26 * dt;
    bit.vy = bit.vy * slow + 620 * dt;
    bit.x += bit.vx * dt;
    bit.y += bit.vy * dt;
    bit.angle += bit.spin * dt;
    bit.flip += bit.flipSpeed * dt;
    bit.life -= dt;
    ctx.save();
    ctx.globalAlpha = Math.min(1, bit.life * 2.2);
    ctx.translate(bit.x, bit.y);
    ctx.rotate(bit.angle);
    ctx.scale(1, bit.round ? 1 : Math.cos(bit.flip));
    ctx.fillStyle = bit.color;
    ctx.beginPath();
    if (bit.round) ctx.arc(0, 0, bit.size / 2, 0, Math.PI * 2);
    else ctx.rect(-bit.size / 2, -bit.long / 2, bit.size, bit.long);
    ctx.fill();
    ctx.restore();
  }
  if (bits.length) frame = requestAnimationFrame(step);
  else {
    stage.remove();
    stage = null;
    frame = 0;
  }
}

function start() {
  if (!stage) {
    stage = document.createElement('canvas');
    stage.setAttribute('aria-hidden', 'true');
    Object.assign(stage.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '20', pointerEvents: 'none' });
    document.body.append(stage);
  }
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(step);
  }
}

const between = (low: number, high: number) => low + Math.random() * (high - low);

/** Small pieces that jump from the tear. The place is in pixels of the window. */
export function throwScraps(x: number, y: number, colors: string[], count: number) {
  for (let i = 0; i < count; i += 1) {
    bits.push({
      x, y: y + between(-6, 6), vx: between(-130, 130), vy: between(-260, -60), size: between(4, 11), long: between(3, 8), angle: between(0, 6), spin: between(-9, 9),
      flip: between(0, 6), flipSpeed: between(4, 13), drag: 1.7, life: between(0.6, 1.2), color: Math.random() < 0.4 ? '#ffffff' : colors[i % colors.length], round: false,
    });
  }
  start();
}

/** Confetti from the middle of a box, up and to all sides */
export function throwConfetti(box: DOMRect, colors: string[]) {
  const all = [...colors, '#f2c14e', '#ffe7a3', '#ffffff'];
  for (let i = 0; i < 130; i += 1) {
    const angle = between(-Math.PI * 0.98, -Math.PI * 0.02);
    const power = between(260, 980);
    bits.push({
      x: box.left + box.width * between(0.3, 0.7), y: box.top + box.height * between(0.35, 0.65), vx: Math.cos(angle) * power, vy: Math.sin(angle) * power,
      size: between(5, 10), long: between(8, 17), angle: between(0, 6), spin: between(-7, 7), flip: between(0, 6), flipSpeed: between(5, 15), drag: between(1.5, 2.8),
      life: between(1.6, 3.1), color: all[i % all.length], round: i % 6 === 0,
    });
  }
  start();
}

/** Remove everything that still flies. */
export function clearEffects() {
  cancelAnimationFrame(frame);
  stage?.remove();
  [bits, stage, frame] = [[], null, 0];
}

interface Sounds {
  context: AudioContext;
  short: AudioBuffer[];
  long: AudioBuffer;
  ribbon: AudioBuffer;
  surprise: AudioBuffer;
}

let sounds: Sounds | null = null;
let lastRip = 0;

/** A browser permits sound only after a tap, so call this in a tap. */
export function wakeSound() {
  try {
    if (!sounds) {
      const context = new AudioContext();
      const rate = context.sampleRate;
      const load = (samples: Float32Array) => {
        const buffer = context.createBuffer(1, samples.length, rate);
        buffer.getChannelData(0).set(samples);
        return buffer;
      };
      sounds = {
        context, short: [5, 11, 19, 31].map((seed) => load(ripSound(rate, 0.13, seed))), long: load(ripSound(rate, 0.62, 7)),
        ribbon: load(ribbonSound(rate)), surprise: load(surpriseSound(rate)),
      };
    }
    void sounds.context.resume();
  } catch {
    // The present also opens without sound.
  }
}

function play(buffer: AudioBuffer, volume: number, speed = 1) {
  if (!sounds) return;
  const source = sounds.context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = speed;
  const gain = sounds.context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(sounds.context.destination);
  source.start();
}

/** One short rip. `speed` is the speed of the finger, from 0 to 1. */
export function playRip(speed: number) {
  const now = performance.now();
  if (!sounds || now - lastRip < 70) return;
  lastRip = now;
  play(sounds.short[Math.floor(Math.random() * sounds.short.length)], 0.12 + speed * 0.34, 0.85 + speed * 0.35);
}

export const playLongRip = () => { if (sounds) play(sounds.long, 0.5); };
export const playRibbon = () => { if (sounds) play(sounds.ribbon, 0.35); };
export const playSurprise = () => { if (sounds) play(sounds.surprise, 0.42); };
