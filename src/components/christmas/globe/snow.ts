import { seededRandom } from '@/lib/paper-tear';

/** The snow in the globe. The radius of the glass is 1. The flakes fall slowly, because the globe holds water. */

export const FLAKES = 1250;
const WALL = 0.87;
const STEP = 1 / 60;

/** The height of the snow on the ground. The middle is a low hill. */
export function groundAt(x: number, z: number) {
  const far = Math.hypot(x, z);
  return -0.53 + 0.05 * Math.cos(far * 3.4) + 0.012 * Math.sin(x * 9 + z * 4) + 0.01 * Math.sin(z * 11 - x * 3);
}

export interface Snow {
  /** Three numbers for each flake */
  places: Float32Array;
  speeds: Float32Array;
  resting: Uint8Array;
  sizes: Float32Array;
  /** How much the water moves, from 0 to 1 */
  stir: number;
  /** The direction in which the water turns */
  turn: number;
  time: number;
  carry: number;
}

export function createSnow(): Snow {
  const random = seededRandom(24);
  const snow: Snow = {
    places: new Float32Array(FLAKES * 3), speeds: new Float32Array(FLAKES * 3), resting: new Uint8Array(FLAKES), sizes: new Float32Array(FLAKES), stir: 0, turn: 1, time: 0, carry: 0,
  };
  for (let i = 0; i < FLAKES; i += 1) {
    const [far, angle] = [Math.sqrt(random()) * 0.8, random() * Math.PI * 2];
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    snow.sizes[i] = 0.0036 + 0.0066 * random() ** 2.2;
    snow.places.set([x, groundAt(x, z) + snow.sizes[i] * 0.4, z], i * 3);
    snow.resting[i] = 1;
  }
  return snow;
}

/** Move the globe. `x` and `y` are the direction, and `strength` goes from 0 to 1. */
export function stirSnow(snow: Snow, x: number, y: number, strength: number) {
  snow.stir = Math.min(1, snow.stir + strength);
  if (Math.abs(x) > 0.1) snow.turn = Math.sign(x);
  for (let i = 0; i < FLAKES; i += 1) {
    if (Math.random() > strength * 1.6) continue;
    snow.resting[i] = 0;
    const push = strength * (0.5 + Math.random() * 1.3);
    snow.speeds[i * 3] += x * push * 1.3 + (Math.random() - 0.5) * push;
    snow.speeds[i * 3 + 1] += (0.15 + Math.random() * 1.75 + Math.abs(y) * 0.5) * push;
    snow.speeds[i * 3 + 2] += (Math.random() - 0.5) * push * 1.4;
  }
}

function step(snow: Snow) {
  const { places, speeds, resting, sizes } = snow;
  snow.time += STEP;
  snow.stir *= 0.9915;
  const { stir, time, turn } = snow;
  for (let i = 0; i < FLAKES; i += 1) {
    if (resting[i]) continue;
    const at = i * 3;
    let [x, y, z] = [places[at], places[at + 1], places[at + 2]];
    // The water turns around the middle, and small swirls move the flakes apart.
    const swirl = stir * 1.15;
    const flowX = -z * swirl * turn + stir * 0.42 * Math.sin(y * 5.1 + time * 1.3 + i * 0.01);
    const flowY = stir * 0.62 * Math.sin(x * 4.3 - z * 3.1 + time * 1.7) + stir * 0.06;
    const flowZ = x * swirl * turn + stir * 0.42 * Math.cos(y * 4.7 - time * 1.1 + i * 0.013);
    // A large flake falls faster.
    const fall = 0.075 + sizes[i] * 11;
    speeds[at] += (flowX + 0.022 * Math.sin(time * 1.9 + i) - speeds[at]) * 0.05;
    speeds[at + 1] += (flowY - fall - speeds[at + 1]) * 0.05;
    speeds[at + 2] += (flowZ + 0.022 * Math.cos(time * 1.6 + i * 2) - speeds[at + 2]) * 0.05;
    x += speeds[at] * STEP;
    y += speeds[at + 1] * STEP;
    z += speeds[at + 2] * STEP;
    const far = Math.hypot(x, y, z);
    if (far > WALL) {
      const [nx, ny, nz] = [x / far, y / far, z / far];
      const out = speeds[at] * nx + speeds[at + 1] * ny + speeds[at + 2] * nz;
      if (out > 0) { speeds[at] -= out * 1.3 * nx; speeds[at + 1] -= out * 1.3 * ny; speeds[at + 2] -= out * 1.3 * nz; }
      [x, y, z] = [nx * WALL, ny * WALL, nz * WALL];
    }
    const ground = groundAt(x, z) + sizes[i] * 0.4;
    if (y < ground) {
      y = ground;
      if (stir < 0.32) resting[i] = 1;
      else speeds[at + 1] = Math.abs(speeds[at + 1]) * 0.4 + stir * 0.35;
    }
    places[at] = x; places[at + 1] = y; places[at + 2] = z;
  }
}

/** Move the snow forward. The result is true while a flake still falls. */
export function moveSnow(snow: Snow, seconds: number) {
  snow.carry = Math.min(snow.carry + seconds, STEP * 5);
  while (snow.carry >= STEP) {
    step(snow);
    snow.carry -= STEP;
  }
  return snow.resting.includes(0);
}
