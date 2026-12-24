/** Finds a deliberate shake. One bump or a step does not count. */

const MIN_JOLT = 11;
const JOLTS_NEEDED = 5;
const MIN_SPACE = 70;
const WINDOW = 1300;
const REST = 2200;

export function createShakeMeter() {
  let jolts: number[] = [];
  let restUntil = 0;
  return {
    /** Add one movement. The unit of `strength` is m/s². The unit of `time` is ms. True means a full shake. */
    add(strength: number, time: number): boolean {
      if (strength < MIN_JOLT || time < restUntil) return false;
      if (jolts.length && time - jolts[jolts.length - 1] < MIN_SPACE) return false;
      jolts = [...jolts.filter((jolt) => time - jolt < WINDOW), time];
      if (jolts.length < JOLTS_NEEDED) return false;
      jolts = [];
      restUntil = time + REST;
      return true;
    },
  };
}

/**
 * The direction of gravity on the screen. The result is 1 for the full force of gravity.
 * iOS and Android report opposite signs, so the caller says which one it is.
 */
export function gravityOnScreen(x: number, y: number, isApple: boolean, screenAngle: number) {
  const sign = isApple ? 1 : -1;
  const right = (sign * x) / 9.81;
  const down = (-sign * y) / 9.81;
  const turn = (screenAngle * Math.PI) / 180;
  const rotated = {
    x: right * Math.cos(turn) - down * Math.sin(turn),
    y: right * Math.sin(turn) + down * Math.cos(turn),
  };
  // On a flat phone almost no gravity points along the screen. Keep the notes at the bottom.
  return { x: Math.max(-1, Math.min(1, rotated.x)), y: Math.max(0.35, Math.min(1, rotated.y)) };
}
