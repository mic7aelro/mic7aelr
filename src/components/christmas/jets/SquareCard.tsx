'use client';

import { useState, type CSSProperties } from 'react';
import { faceOf } from '@/lib/jets-faces';
import { type GridPlayer } from '@/lib/jets-grid';
import { isPackCard, type Card } from '@/lib/jets-rarity';
import styles from './SquareCard.module.css';

/** The width of the photo file for a square of the grid */
export const SMALL_FACE = 360;

/** The front of a card in the grid. If the player has no photo, the overall is large. */
export function SquareCard({ player, card }: { player: GridPlayer; card: Card }) {
  const [failed, setFailed] = useState(false);
  const face = failed ? null : faceOf(player, SMALL_FACE);
  const [first, ...rest] = player.name.split(' ');
  const last = rest.join(' ') || first;
  return (
    <div className={styles.card} data-face={Boolean(face)} data-great={isPackCard(card.tier)} style={{ '--letters': Math.max(7, last.length) } as CSSProperties}>
      <b>{card.overall}</b>
      {face && <img src={face} alt={first} referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
      <p>{!face && rest.length > 0 && <small>{first}</small>}<strong>{last}</strong><span>{card.tier.name}</span></p>
    </div>
  );
}
