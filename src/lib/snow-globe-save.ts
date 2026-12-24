import { AFFIRMATIONS, type Affirmation } from '@/data/affirmations';

/** What Mel's snow globe remembers. It stays in the browser. */

export interface GlobeSave {
  /** The words that she kept. The newest is first. */
  kept: string[];
  /** The words that the globe already gave. Each one comes one time before any of them comes again. */
  seen: string[];
  sound: boolean;
}

const known = new Map(AFFIRMATIONS.map((item) => [item.id, item]));
const idsOf = (value: unknown) => [...new Set((Array.isArray(value) ? value : []).filter((id): id is string => known.has(id as string)))];

/** Read the text from the browser. Bad parts do not count. */
export function readGlobe(text: string | null): GlobeSave {
  let data: Partial<Record<keyof GlobeSave, unknown>> = {};
  try {
    data = (JSON.parse(text ?? '{}') as typeof data | null) ?? {};
  } catch {
    // The globe starts fresh.
  }
  return { kept: idsOf(data.kept), seen: idsOf(data.seen), sound: data.sound !== false };
}

/** The first words are always about Christmas. After that, choose words that she did not see. `random` gives a number from 0 to 1. */
export function nextAffirmation(save: GlobeSave, random: () => number): { next: Affirmation; save: GlobeSave } {
  let left = save.seen.length ? AFFIRMATIONS.filter(({ id }) => !save.seen.includes(id)) : AFFIRMATIONS.slice(0, 1);
  let seen = save.seen;
  if (!left.length) {
    // All words were out. Start again, but not with the last one.
    seen = save.seen.slice(-1);
    left = AFFIRMATIONS.filter(({ id }) => !seen.includes(id));
  }
  const next = left[Math.min(left.length - 1, Math.floor(random() * left.length))];
  return { next, save: { ...save, seen: [...seen, next.id] } };
}

export const toggleKept = (save: GlobeSave, id: string): GlobeSave => ({ ...save, kept: save.kept.includes(id) ? save.kept.filter((other) => other !== id) : [id, ...save.kept] });
export const keptWords = ({ kept }: GlobeSave) => kept.flatMap((id) => known.get(id) ?? []);
