/** The presents on /christmas. To add a real gift, change `gift` for that person. */

export type PaperPattern = 'hearts' | 'flowers' | 'stars' | 'stripes' | 'plaid' | 'confetti';

/** One wrapped box */
export interface PresentBox {
  pattern: PaperPattern;
  /** Seed for the torn edge. Each present tears in its own way. */
  seed: number;
  /** `link` opens the gift on its own page. */
  gift: { title: string; link?: { href: string; label: string } };
}

export interface ChristmasPresent extends PresentBox {
  /** Also the address of the present. Example: /christmas/mom */
  id: string;
  label: string;
  /** Names that find this present on /christmas. Each one is a hash. The README shows how to add a name. */
  names: string[];
  /** The heading above the present. Without it, the heading uses the name that the person entered. */
  greeting?: string;
  /** Another box for the same person */
  second?: PresentBox;
}

const VERSE_JAR = { title: 'A verse jar', link: { href: '/christmas/verse-jar', label: 'Open the jar' } };

const SNOW_GLOBE = { title: 'A snow globe', link: { href: '/christmas/snow-globe', label: 'Shake it' } };

const GARDEN = { title: 'A garden that grows', link: { href: '/christmas/garden', label: 'Open the gate' } };

const JETS_GRID = { title: 'Your own Jets grid', link: { href: '/christmas/jets-grid', label: 'Take the field' } };

const PHONE = { title: 'Your own phone', link: { href: '/christmas/phone', label: 'Pick it up' } };

const FITTING_ROOM = { title: 'Your own fitting room', link: { href: '/christmas/fitting-room', label: 'Step inside' } };

const FLIGHT_DECK = { title: 'Your own flight deck', link: { href: '/christmas/flight-deck', label: 'Climb in' } };

export const CHRISTMAS_PRESENTS: ChristmasPresent[] = [
  {
    id: 'marla', label: 'Marla', greeting: 'Merry Christmas, Marla', pattern: 'hearts', seed: 29, gift: FITTING_ROOM,
    second: { pattern: 'plaid', seed: 57, gift: VERSE_JAR },
    names: ['1rnsfcqt3ne', '1zu313i42rs'],
  },
  {
    id: 'mom', label: 'Mom', greeting: 'Merry Christmas, Mom', pattern: 'flowers', seed: 11, gift: GARDEN,
    second: { pattern: 'hearts', seed: 73, gift: VERSE_JAR },
    names: ['09huhtbms0y', '19xjo4nnkig', '2gjn49b9ezb', '1tqsbr3rdbe', '1jjubmwuz13', '16sw777bury'],
  },
  {
    id: 'dad', label: 'Dad', greeting: 'Merry Christmas, Dad', pattern: 'stars', seed: 61, gift: FLIGHT_DECK,
    names: ['1uo4fh3xtcf', '14gitjp9dmm', '0b9liviryvy'],
  },
  {
    id: 'mel', label: 'Mel', greeting: 'Merry Christmas, Mel', pattern: 'stripes', seed: 17, gift: VERSE_JAR,
    second: { pattern: 'stars', seed: 39, gift: SNOW_GLOBE },
    names: ['0xsw7jq444e', '1uy7sg2mbsk'],
  },
  {
    id: 'robby', label: 'Robby', greeting: 'Merry Christmas, Robby', pattern: 'plaid', seed: 47, gift: JETS_GRID,
    names: ['1era4xrdf52', '1sbxskdtf0j', '0hhihwqbaaq', '1fkmg6aqlry'],
  },
  {
    id: 'nieces', label: 'My nieces', pattern: 'confetti', seed: 83, gift: PHONE,
    names: ['1hxblpr8sqi', '163vgvxl0ec'],
  },
];

/** A message from Michael for Robby. It shows after a perfect grid. An empty message does not show. */
export const JETS_MESSAGE = '';

/** A message from Michael for the ceremony, after Dad wins all four awards. An empty message does not show. */
export const CEREMONY_MESSAGE = '';

/**
 * Messages from Michael in Dad's flight game. The number is the mission. The message shows after Dad finishes
 * the mission. Example: jets: { 1: 'Good flying, Dad.' }
 */
export const FLIGHT_MESSAGES: Record<'jets' | 'space', Partial<Record<number, string>>> = { jets: {}, space: {} };
