/** iOS asks the person before a page can read the motion of the phone. */
type MotionEventWithPermission = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };

/** Every iPhone browser uses WebKit, and WebKit reports the opposite sign for gravity. */
export const isApple = () => navigator.vendor.startsWith('Apple');

/** Ask for the motion of the phone. Call this inside a tap, or iOS refuses it. */
export async function allowMotion(): Promise<boolean> {
  if (typeof DeviceMotionEvent === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return false;
  // Some Chrome versions also have this question.
  const motionEvent = DeviceMotionEvent as MotionEventWithPermission;
  if (typeof motionEvent.requestPermission !== 'function') return true;
  try {
    return (await motionEvent.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}
