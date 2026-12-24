import { GARDEN_NOTES } from '@/data/garden';

/**
 * How much of each note Mom heard. 0.5 is half of the first time. 1 is one full time. 3.5 is three full times and a half.
 * The first time grows the plant. Each next time grows wildflowers around it.
 */
export type Heard = Record<string, number>;

/** The name of the save in the browser and of the cookie */
export const GARDEN_SAVE = 'garden';
/** New flowers for each full time after the first one */
export const FLOWERS_EACH_TIME = 12;
/** One plant has space for the flowers of this many times. */
export const MOST_TIMES = 60;

const LIMIT = 9999;

/** Read a save from outside. Values that are not correct become 0. */
export function readHeard(data: unknown): Heard {
  const values = data && typeof data === 'object' ? data as Record<string, unknown> : {};
  return Object.fromEntries(GARDEN_NOTES.map(({ id }) => {
    const value = Number(values[id]);
    return [id, Number.isFinite(value) ? Math.round(Math.max(0, Math.min(LIMIT, value)) * 1000) / 1000 : 0];
  }));
}

export function parseHeard(text: string | null | undefined): Heard {
  try {
    return readHeard(JSON.parse(text ?? ''));
  } catch {
    return readHeard(null);
  }
}

/** Two saves can be different. Keep the larger number for each note, so no flower goes away. */
export const mergeHeard = (one: Heard, two: Heard): Heard =>
  Object.fromEntries(GARDEN_NOTES.map(({ id }) => [id, Math.max(one[id] ?? 0, two[id] ?? 0)]));

/** The number of flowers around a plant. It can be between two numbers while a flower opens. */
export const flowersFor = (heard: number) => Math.max(0, Math.min(MOST_TIMES, heard - 1)) * FLOWERS_EACH_TIME;
