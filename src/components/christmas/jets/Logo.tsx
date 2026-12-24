'use client';

import { useState } from 'react';
import styles from './JetsGrid.module.css';

/**
 * The logo of a team. The image comes from the public image server of ESPN, so this repository holds no logos.
 * If the image does not load, only the name shows.
 */
export function Logo({ team }: { team: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const file = team === 'WAS' ? 'wsh' : team.toLowerCase();
  return (
    <img
      className={styles.logo}
      src={`https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500-dark/${file}.png&w=144&h=144`}
      alt=""
      width={72}
      height={72}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
