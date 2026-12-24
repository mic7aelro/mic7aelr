import type { CSSProperties } from 'react';
import { Logo } from './Logo';
import styles from './Walkout.module.css';

/** The arches of the tunnel. The first one is far away. */
const ARCHES = Array.from({ length: 8 }, (_, i) => 0.15 * 1.42 ** i);

/** The tunnel of the stadium. `PackRip` moves its parts. The light stays white until the end, so it does not show the rarity. */
export function Walkout({ clues, tier, photo, onPhotoError }: { clues: string[]; tier: string; photo: string | null; onPhotoError: () => void }) {
  return (
    <div className={styles.walkout} data-part="walkout" aria-hidden="true">
      <div className={styles.tunnel}>
        <div className={styles.end} data-part="end" />
        {ARCHES.map((size) => <i key={size} data-part="arch" style={{ '--size': size } as CSSProperties} />)}
      </div>
      <div className={styles.floor} data-part="floor" />
      <div className={styles.smoke} data-part="smoke"><i /><i /><i /></div>
      <div className={styles.player} data-part="player">
        {photo ? <img src={photo} alt="" referrerPolicy="no-referrer" onError={onPhotoError} /> : <span><Logo team="NYJ" /></span>}
      </div>
      {clues.map((clue) => <strong key={clue} className={styles.clue} data-part="clue">{clue}</strong>)}
      <em className={styles.tier} data-part="tier">{tier}</em>
      <div className={styles.number} data-part="number">70</div>
      <small className={styles.skip} data-part="skip">Tap to skip</small>
    </div>
  );
}
