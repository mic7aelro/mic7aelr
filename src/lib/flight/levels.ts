import { seededRandom } from '@/lib/paper-tear';

/** The missions. A seed builds each mission, so a mission is the same each time. */

export type Goal = 'rings' | 'fight' | 'rocks' | 'boss';
export type CampaignId = 'jets' | 'space';
export type SectorId =
  | 'pacific' | 'gulf' | 'desert' | 'mountains' | 'storm'
  | 'tatooine' | 'hoth' | 'endor' | 'asteroids' | 'deathstar';
export type SpawnKind = 'ring' | 'rock' | 'drone' | 'hunter' | 'heavy' | 'boss' | 'repair';

export interface Spawn {
  /** Seconds after the start of the mission. */
  time: number;
  kind: SpawnKind;
  x: number;
  y: number;
  /** Radius of a ring or a rock. */
  size: number;
}

export interface Level {
  campaign: CampaignId;
  number: number;
  sector: SectorId;
  goal: Goal;
  /** The number of rings or enemies that the pilot needs. */
  target: number;
  /** Seconds until the last spawn has passed. */
  duration: number;
  speed: number;
  enemyHealth: number;
  /** Damage of one enemy shot. */
  enemyDamage: number;
  /** Seconds between the shots of one enemy. */
  enemyReload: number;
  /** How well the enemies predict the path of the pilot, from 0 to 1. */
  enemyLead: number;
  /** The height of the water. The ship crashes there. The value is null in a world without water. */
  water: number | null;
  spawns: Spawn[];
}

export const CAMPAIGNS: Record<CampaignId, { name: string; sectors: { id: SectorId; name: string }[] }> = {
  jets: {
    name: 'Fighter jets',
    sectors: [
      { id: 'pacific', name: 'Pacific carrier' },
      { id: 'gulf', name: 'Persian Gulf' },
      { id: 'desert', name: 'Iraqi desert' },
      { id: 'mountains', name: 'Zagros Mountains, Iran' },
      { id: 'storm', name: 'Storm at sea' },
    ],
  },
  space: {
    name: 'Star fighters',
    sectors: [
      { id: 'tatooine', name: 'Tatooine' },
      { id: 'hoth', name: 'Hoth' },
      { id: 'endor', name: 'Endor' },
      { id: 'asteroids', name: 'Asteroid field' },
      { id: 'deathstar', name: 'Death Star' },
    ],
  },
};

export const LEVELS_PER_SECTOR = 9;
/** Missions in one campaign. */
export const LEVEL_COUNT = 5 * LEVELS_PER_SECTOR;

const GOALS: Goal[] = ['rings', 'fight', 'rocks', 'fight', 'rings', 'rocks', 'fight', 'rocks', 'boss'];

/** The pilot can reach this area. */
export const AREA = { x: 8, bottom: -4, top: 5.5 };
/** The worlds with a sea, and the height of its waves. This is lower than each ring, rock and enemy. */
const WATER_WORLDS: SectorId[] = ['pacific', 'gulf', 'storm'];
export const WATER_LEVEL = -5.2;
/** New objects start this far in front of the pilot. */
export const SPAWN_DISTANCE = 240;

export function createLevel(campaign: CampaignId, number: number): Level {
  const index = number - 1;
  const random = seededRandom(number * 7919 + (campaign === 'space' ? 0 : 104729));
  const between = (low: number, high: number) => low + random() * (high - low);
  const goal = GOALS[index % LEVELS_PER_SECTOR];
  /** 0 on the first mission and 1 on the last mission. */
  const hard = index / (LEVEL_COUNT - 1);
  const speed = 46 + hard * 32;
  const spawns: Spawn[] = [];
  const add = (time: number, kind: SpawnKind, x: number, y: number, size = 1) => spawns.push({ time, kind, x, y, size });
  let target = 0;
  let time = 1;

  if (goal === 'rings') {
    const count = Math.round(12 + hard * 12);
    let [x, y] = [0, 0.5];
    for (let i = 0; i < count; i += 1) {
      add(time, 'ring', x, y, 2.5 - hard * 0.75);
      const reach = 3 + hard * 2.6;
      x = Math.max(-AREA.x + 1, Math.min(AREA.x - 1, x + between(-reach, reach)));
      y = Math.max(AREA.bottom + 1, Math.min(AREA.top - 1, y + between(-reach, reach) * 0.7));
      if (index > 4 && i % 3 === 2) add(time + 0.8, random() < 0.3 + hard * 0.4 ? 'hunter' : 'drone', between(-5, 5), between(-2, 4));
      if (index > 8 && i % 2) add(time + 0.7, 'rock', x > 0 ? between(-6, -2) : between(2, 6), between(-3, 4), between(1, 1.8));
      time += 2.2 - hard * 0.5;
    }
    target = Math.ceil(count * (0.55 + hard * 0.17));
  }

  if (goal === 'fight') {
    target = Math.round(7 + hard * 19);
    // More enemies come than the pilot needs, so one lost enemy does not end the mission.
    const count = Math.ceil(target * 1.8);
    for (let i = 0; i < count; i += 1) {
      const roll = random();
      const kind = roll < hard * 0.3 ? 'heavy' : roll < 0.25 + hard * 0.55 ? 'hunter' : 'drone';
      add(time, kind, between(-5.5, 5.5), between(-2.5, 4.5));
      if (index > 8 && i % 4 === 3) add(time + 0.6, 'rock', between(-6, 6), between(-3, 4), between(1, 2));
      if (i % 9 === 8) add(time + 0.4, 'repair', between(-4, 4), between(-2, 3));
      time += 2.1 - hard * 1.05;
    }
  }

  if (goal === 'rocks') {
    const length = 30 + hard * 22;
    const space = 0.6 - hard * 0.32;
    let next = 12;
    while (time < length) {
      add(time, 'rock', between(-7.5, 7.5), between(-3.5, 5), between(1, 1.7 + hard * 0.9));
      if (time > next) {
        add(time, random() < 0.5 ? 'repair' : 'drone', between(-4, 4), between(-2, 3));
        next += 9;
      }
      time += space * between(0.7, 1.3);
    }
  }

  if (goal === 'boss') {
    target = 1;
    add(1.5, 'boss', 0, 1.5);
    for (let i = 1; i <= 24; i += 1) {
      const at = 1.5 + i * (6 - hard * 1.6);
      if (i % 3 === 0) add(at, 'repair', between(-4, 4), between(-2, 3));
      else add(at, random() < hard ? 'hunter' : 'drone', between(-5, 5), between(-2, 4));
      if (index > 9) add(at + 1.7, 'rock', between(-6, 6), between(-3, 4), between(1, 2));
      time = at;
    }
  }

  const sector = CAMPAIGNS[campaign].sectors[Math.floor(index / LEVELS_PER_SECTOR)].id;
  return {
    campaign,
    number,
    sector,
    water: WATER_WORLDS.includes(sector) ? WATER_LEVEL : null,
    goal,
    target,
    duration: time + SPAWN_DISTANCE / speed + 1,
    speed,
    enemyHealth: 1 + hard * 7,
    enemyDamage: 8 + hard * 20,
    enemyLead: hard,
    enemyReload: 2.6 - hard * 1.45,
    spawns: spawns.sort((a, b) => a.time - b.time),
  };
}

export const goalText = ({ goal, target }: Pick<Level, 'goal' | 'target'>) => ({
  rings: `Fly through ${target} rings`,
  fight: `Shoot down ${target} enemies`,
  rocks: 'Get through alive',
  boss: 'Destroy the giant',
}[goal]);
