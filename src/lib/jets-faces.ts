import faces from '@/data/jets-faces.json';
import data from '@/data/jets-players.json';
import type { GridPlayer } from './jets-grid';

/**
 * The public photos of the Jets. They stay on the servers of the NFL and ESPN, so this repository holds no photos.
 * Almost all Jets since 2010 have a photo. Few older Jets have one.
 */
const FACES: Partial<Record<string, string>> = faces;

/** The address of the photo of a player, or null. The background of the photo is clear. */
export function faceOf({ id }: Pick<GridPlayer, 'id'>, width: number) {
  const face = FACES[data.jets[id]?.split('|', 2).join('|') ?? ''];
  if (!face) return null;
  if (!face.includes('/')) return `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${face}.png&w=${width}&h=${Math.round(width * 0.727)}`;
  const [kind, name] = face.split('/');
  return `https://static.www.nfl.com/image/${kind === 'p' ? 'private' : 'upload'}/f_auto,q_auto,w_${width}/league/${name}`;
}
