import type { Tally } from '@/lib/comics-stats';
import styles from './ComicsHub.module.css';

type ComicsBarsProps = {
  title: string;
  rows: Tally[];
  /** Show the read part of each bar. Turn this off for counts with no read state. */
  showRead?: boolean;
  empty?: string;
};

/** A list of labelled horizontal bars. Each row shows its values as text. */
export function ComicsBars({ title, rows, showRead = true, empty }: ComicsBarsProps) {
  const largest = Math.max(1, ...rows.map((row) => row.total));
  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>{title}</h2>
      {rows.length === 0 ? (
        <p className={styles.panelEmpty}>{empty ?? 'No data yet.'}</p>
      ) : (
        <ul className={styles.bars}>
          {rows.map((row) => (
            <li key={row.label} title={showRead ? `${row.label}: ${row.read} of ${row.total} read` : `${row.label}: ${row.total}`}>
              <span className={styles.barLabel}>{row.label}</span>
              <span className={styles.barTrack} aria-hidden="true">
                <span className={styles.barTotal} style={{ width: `${(row.total / largest) * 100}%` }}>
                  {showRead && (
                    <span className={styles.barRead} style={{ width: `${row.total ? (row.read / row.total) * 100 : 0}%` }} />
                  )}
                </span>
              </span>
              <span className={styles.barValue}>
                {showRead ? `${row.read}/${row.total}` : row.total}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
