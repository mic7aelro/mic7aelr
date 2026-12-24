/** Turns the angles of the phone into steering. */

const RADIANS = Math.PI / 180;
/** The phone gives full steering at this angle. */
const FULL_TILT = 22 * RADIANS;
const DEAD_ZONE = 0.05;

export interface TiltPose {
  roll: number;
  pitch: number;
}

/** The direction of gravity in the axes of the phone */
export type Gravity = [x: number, y: number, z: number];

/** `beta` and `gamma` come from the browser. */
export function readGravity(beta: number, gamma: number): Gravity {
  const [b, g] = [beta * RADIANS, gamma * RADIANS];
  return [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
}

/** `degrees` is the rotation of the picture on the phone. */
export function poseFromGravity([x, y, z]: Gravity, degrees: number): TiltPose {
  const turn = degrees * RADIANS;
  const right = x * Math.cos(turn) - y * Math.sin(turn);
  const up = x * Math.sin(turn) + y * Math.cos(turn);
  return { roll: Math.asin(Math.max(-1, Math.min(1, right))), pitch: Math.atan2(-up, -z) };
}

/**
 * Find the rotation of the picture from gravity. A folding phone can report an angle of the screen that does not
 * fit the axes of its sensor. The pilot looks at the picture the right way up, so gravity points to its lower edge.
 * The result is null when the phone is almost flat, because gravity then points to no edge.
 */
export function findTurn([x, y]: Gravity, screenAngle: number): number | null {
  const size = Math.hypot(x, y);
  if (size < 0.25) return null;
  const down = (degrees: number) => -(x * Math.sin(degrees * RADIANS) + y * Math.cos(degrees * RADIANS)) / size;
  if (down(screenAngle) > 0.5) return screenAngle;
  return [0, 90, 180, 270].reduce((best, turn) => (down(turn) > down(best) ? turn : best));
}

export const readPose = (beta: number, gamma: number, screenAngle: number) => poseFromGravity(readGravity(beta, gamma), screenAngle);

const smoothing = (hertz: number, dt: number) => 1 - Math.exp(-2 * Math.PI * hertz * dt);

/**
 * Removes the shake of a hand and the noise of the sensor. A slow movement gets strong smoothing.
 * A fast movement gets little smoothing, so the ship still answers quickly. This is a "1 euro filter".
 */
export function createTiltFilter() {
  let value: Gravity | null = null;
  let last: Gravity | null = null;
  let rate: Gravity = [0, 0, 0];
  return (raw: Gravity, dt: number): Gravity => {
    if (!value || !last || dt <= 0) {
      value ??= raw;
      last ??= raw;
      return value;
    }
    const before = last;
    const ease = smoothing(1.5, dt);
    rate = rate.map((old, i) => old + ((raw[i] - before[i]) / dt - old) * ease) as Gravity;
    const follow = smoothing(1.3 + 5 * Math.hypot(...rate), dt);
    value = value.map((old, i) => old + (raw[i] - old) * follow) as Gravity;
    last = raw;
    return value;
  };
}

function shape(angle: number) {
  const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle)) / FULL_TILT;
  const size = Math.max(0, Math.abs(wrapped) - DEAD_ZONE) / (1 - DEAD_ZONE);
  // A small tilt gives gentle steering. A large tilt gives full steering.
  const tilt = Math.min(1, size);
  return Math.sign(wrapped) * (0.6 * tilt + 0.4 * tilt ** 3);
}

/** Steering from the difference between the pose now and the pose when the pilot pressed Start. */
export const steerFromPose = (now: TiltPose, start: TiltPose, invert: boolean) => ({
  x: shape(now.roll - start.roll),
  // Pull the top of the phone toward you to climb, like a control stick.
  y: shape(now.pitch - start.pitch) * (invert ? -1 : 1),
});
