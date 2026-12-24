export interface Song {
  id: string;
  title: string;
}

const isJetSong = ({ title }: Song) => /danger|mighty|top.?gun|anthem/i.test(title);
const isAsteroidSong = ({ title }: Song) => /asteroid/i.test(title);
const isMarch = ({ title }: Song) => /imperial/i.test(title);

/** Choose the songs for a mission. The songs repeat in this order until the mission ends. */
export function songsForMission(all: Song[], campaign: string, sector: string): Song[] {
  const wanted = campaign === 'jets' ? all.filter(isJetSong)
    : sector === 'asteroids' ? all.filter(isAsteroidSong)
      : sector === 'deathstar' ? all.filter(isMarch)
        : all.filter((song) => !isJetSong(song));
  return wanted.length ? wanted : all;
}
