import { answersFor, type Clue, type GridPlayer } from './jets-grid';

/** The rarity of an answer. Each answer becomes a card. A card is rare when few fans would think of that player. */

export type TierId = 'gold' | 'amethyst' | 'diamond' | 'pink' | 'opal' | 'dark' | 'invincible' | 'goat';

export interface Tier {
  id: TierId;
  name: string;
  /** The lowest and the highest overall of this rarity. The overall is also the points of the card. */
  overall: [low: number, high: number];
  /** The card has this rarity when the part of the fans is below this number. */
  below: number;
}

/** From the most common to the most rare */
export const TIERS: Tier[] = [
  { id: 'gold', name: 'Gold', overall: [70, 84], below: Infinity },
  { id: 'amethyst', name: 'Amethyst', overall: [85, 91], below: 0.2 },
  { id: 'diamond', name: 'Diamond', overall: [92, 94], below: 0.08 },
  { id: 'pink', name: 'Pink Diamond', overall: [95, 96], below: 0.04 },
  { id: 'opal', name: 'Galaxy Opal', overall: [97, 98], below: 0.02 },
  { id: 'dark', name: 'Dark Matter', overall: [99, 99], below: 0.01 },
  { id: 'invincible', name: 'Invincible', overall: [99, 99], below: 0.004 },
  { id: 'goat', name: 'GOAT', overall: [100, 100], below: 0.0015 },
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

/** The overall of a card, from 70 to 100. Inside a rarity, an answer of fewer fans gets a higher number. Nine GOAT cards give 900 points. */
export function overallOf(share: number) {
  const { overall: [low, high], below } = tierOf(share);
  const top = Math.min(1, below);
  const next = TIERS[rankOf(tierOf(share).id) + 1]?.below ?? 0;
  return low + Math.min(high - low, Math.floor(((top - share) / (top - next)) * (high - low + 1)));
}

export interface Card {
  tier: Tier;
  overall: number;
  share: number;
}

export function cardOf(player: GridPlayer, row: Clue, column: Clue): Card {
  const share = shareOf(player, row, column);
  return { tier: tierOf(share), overall: overallOf(share), share };
}

export const rankOf = (id: TierId) => TIERS.findIndex((tier) => tier.id === id);
/** These cards come out of a pack, and the player walks out of the tunnel. The numbers of the rarities follow NBA 2K. */
export const isPackCard = ({ id }: Tier) => rankOf(id) >= rankOf('pink');

/** The part of the fans as text. Example: "3%" or "<0.1%" */
export function percentText(share: number) {
  const percent = share * 100;
  if (percent < 0.1) return '<0.1%';
  return `${percent < 10 ? Number(percent.toFixed(1)) : Math.round(percent)}%`;
}

/** The same text for the start of a sentence */
export const shareText = (share: number) => (share < 0.001 ? 'Less than 0.1%' : `About ${percentText(share)}`);
