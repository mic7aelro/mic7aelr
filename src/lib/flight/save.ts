import { LEVELS_PER_SECTOR, LEVEL_COUNT, type CampaignId } from './levels';

export const SHIPS = [
  { id: 'f16', name: 'F-16', campaign: 'jets', speed: 1.12, damage: 1, hull: 95 },
  { id: 'f14', name: 'F-14', campaign: 'jets', speed: 1, damage: 1.12, hull: 112 },
  { id: 'awing', name: 'A-wing', campaign: 'space', speed: 1.18, damage: 1, hull: 92 },
  { id: 'tie', name: 'TIE fighter', campaign: 'space', speed: 1.1, damage: 1.12, hull: 90 },
  // The secret ship. It opens after the ceremony.
  { id: 'recliner', name: 'The Recliner', campaign: 'space', speed: 1.2, damage: 1.5, hull: 150 },
] as const satisfies readonly { id: string; name: string; campaign: CampaignId; speed: number; damage: number; hull: number }[];
export type ShipId = (typeof SHIPS)[number]['id'];

/** Each of these ships has an award. The pilot gets it after a win against the giant of every world with that ship. */
export const AWARDS = [
  { ship: 'f16', name: 'Viper Award' },
  { ship: 'f14', name: 'Tomcat Award' },
  { ship: 'awing', name: 'A-wing Award' },
  { ship: 'tie', name: 'TIE Award' },
] as const satisfies readonly { ship: ShipId; name: string }[];
export type AwardShip = (typeof AWARDS)[number]['ship'];

/** The last mission of each world has a giant. */
export const GIANT_MISSIONS = Array.from({ length: LEVEL_COUNT / LEVELS_PER_SECTOR }, (_, i) => (i + 1) * LEVELS_PER_SECTOR);

export const UPGRADES = [
  { id: 'guns', name: 'Guns', effect: 'More damage' },
  { id: 'hull', name: 'Armor', effect: 'Take more hits' },
  { id: 'engine', name: 'Engine', effect: 'Turn faster' },
  { id: 'missiles', name: 'Missiles', effect: 'Carry one more' },
] as const;
export type UpgradeId = (typeof UPGRADES)[number]['id'];
export const MAX_RANK = 6;

export interface FlightSave {
  ship: ShipId;
  /** The highest mission that the pilot can fly in each campaign. */
  unlocked: Record<CampaignId, number>;
  credits: number;
  ranks: Record<UpgradeId, number>;
  /** Stars for each finished mission of each campaign. */
  stars: Record<CampaignId, Record<number, number>>;
  /** The missions with a giant that each ship won */
  giants: Record<AwardShip, number[]>;
  /** True after the pilot saw the ceremony. */
  ceremony: boolean;
  steering: 'tilt' | 'touch';
  invert: boolean;
  sound: boolean;
  music: boolean;
}

export const newSave = (): FlightSave => ({
  ship: 'f16',
  unlocked: { jets: 1, space: 1 },
  credits: 0,
  ranks: { guns: 0, hull: 0, engine: 0, missiles: 0 },
  stars: { jets: {}, space: {} },
  giants: { f16: [], f14: [], awing: [], tie: [] },
  ceremony: false,
  steering: 'tilt',
  invert: false,
  sound: true,
  music: true,
});

export const hasAward = (save: FlightSave, ship: AwardShip) => GIANT_MISSIONS.every((mission) => save.giants[ship].includes(mission));
export const hasEveryAward = (save: FlightSave) => AWARDS.every(({ ship }) => hasAward(save, ship));
/** The ships that the pilot can fly now */
export const openShips = (save: FlightSave) => SHIPS.filter(({ id }) => id !== 'recliner' || (save.ceremony && hasEveryAward(save)));

export const upgradeCost = (rank: number) => Math.round((130 * (rank + 1) ** 1.6) / 10) * 10;

export const campaignOf = (id: ShipId): CampaignId => SHIPS.find((ship) => ship.id === id)?.campaign ?? 'jets';

export function buyUpgrade(save: FlightSave, id: UpgradeId): FlightSave {
  const rank = save.ranks[id];
  const cost = upgradeCost(rank);
  if (rank >= MAX_RANK || save.credits < cost) return save;
  return { ...save, credits: save.credits - cost, ranks: { ...save.ranks, [id]: rank + 1 } };
}

/** Save the result of a mission. The ship in `save` flew the mission. */
export function finishLevel(save: FlightSave, campaign: CampaignId, level: number, stars: number, credits: number): FlightSave {
  const paid = { ...save, credits: save.credits + credits };
  if (stars <= 0) return paid;
  const done = save.stars[campaign];
  const flown = AWARDS.find(({ ship }) => ship === save.ship)?.ship;
  const giants = flown && GIANT_MISSIONS.includes(level) && !save.giants[flown].includes(level)
    ? { ...save.giants, [flown]: [...save.giants[flown], level] } : save.giants;
  return {
    ...paid,
    giants,
    unlocked: { ...save.unlocked, [campaign]: Math.max(save.unlocked[campaign], Math.min(LEVEL_COUNT, level + 1)) },
    stars: { ...save.stars, [campaign]: { ...done, [level]: Math.max(done[level] ?? 0, stars) } },
  };
}

const whole = (value: unknown, low: number, high: number) =>
  (typeof value === 'number' && Number.isFinite(value) ? Math.max(low, Math.min(high, Math.floor(value))) : low);

const readStars = (stars: unknown): Record<number, number> => Object.fromEntries(
  Object.entries(stars && typeof stars === 'object' ? stars : {})
    .filter(([level]) => whole(Number(level), 0, LEVEL_COUNT) >= 1)
    .map(([level, count]) => [Number(level), whole(count, 1, 3)]),
);

const readGiants = (giants: unknown): FlightSave['giants'] => Object.fromEntries(AWARDS.map(({ ship }) => {
  const won = giants && typeof giants === 'object' ? (giants as Record<string, unknown>)[ship] : null;
  return [ship, Array.isArray(won) ? GIANT_MISSIONS.filter((mission) => won.includes(mission)) : []];
})) as FlightSave['giants'];

/** Read a saved game. Damaged data gives safe values. */
export function parseSave(text: string | null): FlightSave {
  const base = newSave();
  if (!text) return base;
  try {
    const data = JSON.parse(text) as Partial<FlightSave>;
    const saved: FlightSave = {
      ship: SHIPS.find(({ id }) => id === data.ship)?.id ?? base.ship,
      unlocked: { jets: whole(data.unlocked?.jets, 1, LEVEL_COUNT), space: whole(data.unlocked?.space, 1, LEVEL_COUNT) },
      credits: whole(data.credits, 0, 1e7),
      ranks: Object.fromEntries(UPGRADES.map(({ id }) => [id, whole(data.ranks?.[id], 0, MAX_RANK)])) as FlightSave['ranks'],
      stars: { jets: readStars(data.stars?.jets), space: readStars(data.stars?.space) },
      giants: readGiants(data.giants),
      ceremony: data.ceremony === true,
      steering: data.steering === 'touch' ? 'touch' : 'tilt',
      invert: data.invert === true,
      sound: data.sound !== false,
      music: data.music !== false,
    };
    return openShips(saved).some(({ id }) => id === saved.ship) ? saved : { ...saved, ship: base.ship };
  } catch {
    return base;
  }
}
