export interface Song {
  id: string;
  title: string;
}

/** The first song of each ship, then the other song of its campaign. */
const SHIP_SONGS: Record<string, RegExp[]> = {
  f16: [/danger/i, /mighty/i],
  f14: [/mighty/i, /danger/i],
  awing: [/asteroid/i, /imperial/i],
  tie: [/imperial/i, /asteroid/i],
  recliner: [/danger/i, /asteroid/i, /mighty/i, /imperial/i],
};
const SECTOR_SONGS: Record<string, RegExp[]> = { asteroids: [/asteroid/i], deathstar: [/imperial/i] };

const pick = (all: Song[], titles: RegExp[] = []) => titles.flatMap((title) => all.find((song) => title.test(song.title)) ?? []);

/** The only music outside a mission. */
export const songsForMenu = (all: Song[]): Song[] => pick(all, [/throne/i]);

/** The songs of a mission. They repeat in this order until the mission ends. */
export function songsForMission(all: Song[], ship: string, sector: string): Song[] {
  const own = pick(all, SECTOR_SONGS[sector]);
  return own.length ? own : pick(all, SHIP_SONGS[ship]);
}
