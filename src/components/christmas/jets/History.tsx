'use client';

import { CaretDown } from '@phosphor-icons/react';
import { useState } from 'react';
import { TIERS, rankOf, shareText } from '@/lib/jets-rarity';
import { PLAYERS, answersFor } from '@/lib/jets-grid';
import { cardsOf, countCards, filledOf, gridOf, scoreOf, type Entry } from '@/lib/jets-save';
import { ClueLabel } from './ClueLabel';
import { SquareCard } from './SquareCard';
import styles from './JetsGrid.module.css';
import tiers from './Tiers.module.css';

const dayText = (day: number, today: number) => {
  if (day === today) return 'Today';
  if (day === today - 1) return 'Yesterday';
  const date = new Date(day * 86_400_000);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

/** One finished grid with its clues and its cards. An empty square shows two players who fit. */
function PastGrid({ entry }: { entry: Entry }) {
  const { rows, columns } = gridOf(entry);
  const cards = cardsOf(entry);
  return (
    <table className={styles.board} data-past="true">
      <thead>
        <tr>
          <th aria-label="Clues" />
          {columns.map((clue) => <th key={clue.id} scope="col"><ClueLabel clue={clue} /></th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, y) => (
          <tr key={row.id}>
            <th scope="row"><ClueLabel clue={row} /></th>
            {columns.map((column, x) => {
              const id = entry.cells[y * 3 + x];
              const card = cards[y * 3 + x];
              return (
                <td key={column.id} className={card ? tiers[card.tier.id] : undefined} data-filled={Boolean(card)}>
                  {card && id !== null
                    ? <SquareCard player={PLAYERS[id]} card={card} />
                    : <p className={styles.missed}>{answersFor(row, column).sort((a, b) => b.known - a.known).slice(0, 2).map(({ name }) => name).join(', ')}</p>}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The list shows this many grids. The counts use all grids. */
const LONGEST_LIST = 60;

/** The cards and the finished grids of Robby */
export function History({ history, today }: { history: Entry[]; today: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const counts = countCards(history);
  // The best card is the answer that the fewest fans would choose.
  let best: { name: string; share: number; tier: string; overall: number } | null = null;
  for (const entry of history) {
    for (const [i, card] of cardsOf(entry).entries()) {
      const id = entry.cells[i];
      if (card && id !== null && (!best || card.share < best.share)) best = { name: PLAYERS[id].name, share: card.share, tier: card.tier.name, overall: card.overall };
    }
  }

  return (
    <div className={styles.history}>
      <section>
        <h2>Your cards</h2>
        <ul className={styles.cards}>
          {[...TIERS].reverse().map(({ id, name, overall: [low, high] }) => (
            <li key={id} className={tiers[id]} data-none={counts[rankOf(id)] === 0}>
              <strong>{counts[rankOf(id)]}</strong>
              <span>{name}</span>
              <small>{low === high ? low : `${low} to ${high}`}</small>
            </li>
          ))}
        </ul>
        {best && <p>Your best pull is {best.name}, {best.overall} overall, {best.tier}. {shareText(best.share)} of fans would think of that answer.</p>}
        <p>The game estimates how many fans would think of each answer. It uses the career of the player, the seasons as a Jet, and the other answers that fit the square. Fewer fans means a higher overall. The overall is also the points, so a full grid of GOAT cards gives 900.</p>
      </section>
      <section>
        <h2>Your grids</h2>
        {history.length ? (
          <ol className={styles.entries}>
            {history.slice(0, LONGEST_LIST).map((entry) => {
              const key = `${entry.mode}-${entry.seed}`;
              return (
                <li key={key}>
                  <button type="button" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>
                    <span className={styles.mini} aria-hidden="true">
                      {cardsOf(entry).map((card, i) => <i key={i} className={card ? tiers[card.tier.id] : undefined} />)}
                    </span>
                    <span className={styles.day}>
                      <strong>{dayText(entry.day, today)}</strong>
                      <span>{entry.mode === 'daily' ? 'Daily grid' : 'Unlimited grid'}, {filledOf(entry.cells)} of 9</span>
                    </span>
                    <b className={styles.total}>{scoreOf(entry)}</b>
                    <CaretDown weight="bold" aria-hidden="true" />
                  </button>
                  {open === key && <PastGrid entry={entry} />}
                </li>
              );
            })}
          </ol>
        ) : <p>Finish a grid, and it shows here. Your history stays in this browser.</p>}
      </section>
    </div>
  );
}
