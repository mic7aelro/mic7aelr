/** The presents on /christmas, in page order. To add a real gift, change `gift` for that person. */

export type PaperPattern = 'hearts' | 'flowers' | 'stars' | 'stripes' | 'plaid' | 'confetti';

export interface ChristmasPresent {
  /** Also the address of the present. Example: /christmas/mom */
  id: string;
  label: string;
  /** The heading and the link preview of the person's own page. */
  greeting: string;
  pattern: PaperPattern;
  /** Seed for the torn edge. Each present tears in its own way. */
  seed: number;
  /** `link` opens the gift on its own page. */
  gift: { title: string; link?: { href: string; label: string } };
}

const VERSE_JAR = { title: 'A verse jar', link: { href: '/christmas/verse-jar', label: 'Open the jar' } };

const FLIGHT_DECK = { title: 'Your own flight deck', link: { href: '/christmas/flight-deck', label: 'Climb in' } };

export const CHRISTMAS_PRESENTS: ChristmasPresent[] = [
  { id: 'marla', label: 'Marla', greeting: 'Merry Christmas, Marla', pattern: 'hearts', seed: 29, gift: { title: 'The gift' } },
  { id: 'mom', label: 'Mom', greeting: 'Merry Christmas, Mom', pattern: 'flowers', seed: 11, gift: VERSE_JAR },
  { id: 'dad', label: 'Dad', greeting: 'Merry Christmas, Dad', pattern: 'stars', seed: 61, gift: FLIGHT_DECK },
  { id: 'mel', label: 'Mel', greeting: 'Merry Christmas, Mel', pattern: 'stripes', seed: 17, gift: VERSE_JAR },
  { id: 'robby', label: 'Robby', greeting: 'Merry Christmas, Robby', pattern: 'plaid', seed: 47, gift: { title: 'The gift' } },
  { id: 'nieces', label: 'My nieces', greeting: 'Merry Christmas', pattern: 'confetti', seed: 83, gift: { title: 'The gift' } },
];

/**
 * Messages from Michael in Dad's flight game. The number is the mission. The message shows after Dad finishes
 * the mission. Example: jets: { 1: 'Good flying, Dad.' }
 */
export const FLIGHT_MESSAGES: Record<'jets' | 'space', Partial<Record<number, string>>> = { jets: {}, space: {} };
