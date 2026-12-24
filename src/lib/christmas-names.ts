/** Finds the present for a name. This repository is public, so the data holds a hash of each name, not the name. */

export interface NamedPresent {
  /** Hashes from `hashName` */
  names: string[];
}

/** Split the text into plain lowercase words. Capital letters, accents and marks do not matter. */
export const readWords = (text: string): string[] => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/\p{L}+/gu) ?? [];

/** A short hash (cyrb53). It hides the names from a reader of the code. It is not a password. */
export function hashName(name: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (const letter of `christmas:${readWords(name).join('')}`) {
    const code = letter.codePointAt(0) ?? 0;
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
}

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

/** The first word that is a known name decides the present. `called` is the name to show. */
export function findByName<T extends NamedPresent>(presents: T[], text: string): { present: T; called: string } | null {
  const words = readWords(text);
  const present = words.map((word) => presents.find(({ names }) => names.includes(hashName(word)))).find(Boolean);
  if (!present) return null;
  const known = words.filter((word, i) => present.names.includes(hashName(word)) && words.indexOf(word) === i);
  return { present, called: known.map(capital).join(' and ') };
}
