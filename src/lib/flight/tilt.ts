/** Turns the angles of the phone into steering. */

const RADIANS = Math.PI / 180;
/** The phone gives full steering at this angle. */
const FULL_TILT = 20 * RADIANS;
const DEAD_ZONE = 0.05;

export interface TiltPose {
  roll: number;
  pitch: number;
}

/** `beta` and `gamma` come from the browser. `screenAngle` is the rotation of the screen. */
export function readPose(beta: number, gamma: number, screenAngle: number): TiltPose {
  const [b, g] = [beta * RADIANS, gamma * RADIANS];
  // The direction of gravity in the axes of the phone
  const [x, y, z] = [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
  const turn = screenAngle * RADIANS;
  const right = x * Math.cos(turn) - y * Math.sin(turn);
  const up = x * Math.sin(turn) + y * Math.cos(turn);
  return { roll: Math.asin(Math.max(-1, Math.min(1, right))), pitch: Math.atan2(-up, -z) };
}

function shape(angle: number) {
  const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle)) / FULL_TILT;
  const size = Math.max(0, Math.abs(wrapped) - DEAD_ZONE) / (1 - DEAD_ZONE);
  return Math.sign(wrapped) * Math.min(1, size);
}

/** Steering from the difference between the pose now and the comfortable pose at the start. */
export const steerFromPose = (now: TiltPose, start: TiltPose, invert: boolean) => ({
  x: shape(now.roll - start.roll),
  // Pull the top of the phone toward you to climb, like a control stick.
  y: shape(now.pitch - start.pitch) * (invert ? -1 : 1),
});
