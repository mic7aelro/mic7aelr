import type { CSSProperties } from 'react';
import { TIERS, rankOf, shareText } from '@/lib/jets-rarity';
import { PLAYERS } from '@/lib/jets-grid';
import { cardsOf, countCards, filledOf, type Entry } from '@/lib/jets-save';
import styles from './JetsGrid.module.css';
import tiers from './Tiers.module.css';

const dayText = (day: number, today: number) => {
  if (day === today) return 'Today';
  if (day === today - 1) return 'Yesterday';
  const date = new Date(day * 86_400_000);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

/** The list shows this many grids. The counts use all grids. */
const LONGEST_LIST = 60;

/** The cards and the finished grids of Robby */
export function History({ history, today }: { history: Entry[]; today: number }) {
  const counts = countCards(history);
  // The best card is the answer that the fewest fans would choose.
  let best: { name: string; share: number; tier: string } | null = null;
  for (const entry of history) {
    for (const [i, card] of cardsOf(entry).entries()) {
      const id = entry.cells[i];
      if (card && id !== null && (!best || card.share < best.share)) best = { name: PLAYERS[id].name, share: card.share, tier: card.tier.name };
    }
  }

  return (
    <div className={styles.history}>
      <section>
        <h2>Your cards</h2>
        <ul className={styles.cards}>
          {[...TIERS].reverse().map(({ id, name, points }) => (
            <li key={id} className={tiers[id]} data-none={counts[rankOf(id)] === 0}>
              <strong>{counts[rankOf(id)]}</strong>
              <span>{name}</span>
              <small>{points} points</small>
            </li>
          ))}
        </ul>
        {best && <p>Your best pull is {best.name}, {best.tier}. {shareText(best.share)} of fans would think of that answer.</p>}
        <p>The game estimates how many fans would think of each answer. It uses the career of the player, the seasons as a Jet, and the other answers that fit the square. Fewer fans means a better card.</p>
      </section>
      <section>
        <h2>Your grids</h2>
        {history.length ? (
          <ol className={styles.entries}>
            {history.slice(0, LONGEST_LIST).map((entry) => (
              <li key={`${entry.mode}-${entry.seed}`}>
                <span className={styles.mini} aria-hidden="true">
                  {cardsOf(entry).map((card, i) => <i key={i} className={card ? tiers[card.tier.id] : undefined} style={{ '--i': i } as CSSProperties} />)}
                </span>
                <div>
                  <strong>{dayText(entry.day, today)}</strong>
                  <span>{entry.mode === 'daily' ? 'Daily grid' : 'Unlimited grid'}, {filledOf(entry.cells)} of 9</span>
                </div>
                <b>{entry.score}</b>
              </li>
            ))}
          </ol>
        ) : <p>Finish a grid, and it shows here. Your history stays in this browser.</p>}
      </section>
    </div>
  );
}
