import { answersFor, type Clue, type GridPlayer } from './jets-grid';

/** The rarity of an answer. Each answer becomes a card. A card is rare when few fans would think of that player. */

export type TierId = 'gold' | 'amethyst' | 'diamond' | 'pink' | 'opal' | 'dark' | 'invincible' | 'goat';

export interface Tier {
  id: TierId;
  name: string;
  points: number;
  /** The card has this rarity when the part of the fans is below this number. */
  below: number;
}

/** From the most common to the most rare */
export const TIERS: Tier[] = [
  { id: 'gold', name: 'Gold', points: 30, below: Infinity },
  { id: 'amethyst', name: 'Amethyst', points: 40, below: 0.2 },
  { id: 'diamond', name: 'Diamond', points: 50, below: 0.08 },
  { id: 'pink', name: 'Pink Diamond', points: 60, below: 0.04 },
  { id: 'opal', name: 'Galaxy Opal', points: 70, below: 0.02 },
  { id: 'dark', name: 'Dark Matter', points: 80, below: 0.01 },
  { id: 'invincible', name: 'Invincible', points: 90, below: 0.004 },
  { id: 'goat', name: 'GOAT', points: 100, below: 0.0015 },
];

const LAST_SEASON = 2026;

/** How easily a fan thinks of a player. Fame, more seasons as a Jet and recent seasons make this number larger. */
export const fameOf = ({ known, jetYears }: GridPlayer) => (jetYears.length
  ? Math.exp(0.62 * known) * Math.sqrt(jetYears.length) * Math.exp((jetYears[jetYears.length - 1] - LAST_SEASON) / 28) : 0);

/** The part of the fans who would choose this player for this square, from 0 to 1. The game estimates this number. */
export function shareOf(player: GridPlayer, row: Clue, column: Clue) {
  const all = answersFor(row, column).reduce((sum, other) => sum + fameOf(other), 0);
  return all > 0 ? Math.min(1, fameOf(player) / all) : 1;
}

export const tierOf = (share: number): Tier => TIERS.reduce((best, tier) => (share < tier.below ? tier : best), TIERS[0]);

export interface Card {
  tier: Tier;
  share: number;
}

export function cardOf(player: GridPlayer, row: Clue, column: Clue): Card {
  const share = shareOf(player, row, column);
  return { tier: tierOf(share), share };
}

export const rankOf = (id: TierId) => TIERS.findIndex((tier) => tier.id === id);
/** These cards come out of a pack. */
export const isPackCard = ({ id }: Tier) => rankOf(id) >= rankOf('dark');

/** The part of the fans as text. Example: "3%" or "<0.1%" */
export function percentText(share: number) {
  const percent = share * 100;
  if (percent < 0.1) return '<0.1%';
  return `${percent < 10 ? Number(percent.toFixed(1)) : Math.round(percent)}%`;
}

/** The same text for the start of a sentence */
export const shareText = (share: number) => (share < 0.001 ? 'Less than 0.1%' : `About ${percentText(share)}`);
