import type { Metadata } from 'next';
import Link from 'next/link';
import { ComicsShell } from '@/components/ComicsShell';
import styles from '@/components/ComicsHub.module.css';
import { readingTracks } from '@/data/comicOrder';
import { verdictLabels, type Comic } from '@/data/comics';
import { getComics } from '@/lib/comics-data';

export const metadata: Metadata = {
  title: 'Comics reading paths | Michael Rodriguez',
  description: 'Guided reading orders through the DC and Marvel books in the collection.',
};

export const dynamic = 'force-dynamic';

const universes = [
  { id: 'dc' as const, label: 'DC' },
  { id: 'marvel' as const, label: 'Marvel' },
];

export default async function ComicsPathsPage() {
  const library = await getComics();
  const byId = new Map(library.map((comic) => [comic.id, comic]));

  return (
    <ComicsShell
      eyebrow="Reading paths"
      title="Where to start."
      intro={<p>Each path is a run that reads in sequence. Start at step 1. The next unread book in each path shows as &ldquo;Up next&rdquo;. Select a book to open its details in the library.</p>}
    >
      {universes.map((universe) => (
        <section key={universe.id} className={styles.pathUniverse} aria-labelledby={`paths-${universe.id}`}>
          <h2 id={`paths-${universe.id}`} className={styles.sectionHeading}>{universe.label}</h2>
          <div className={styles.paths}>
            {readingTracks[universe.id].map((track) => {
              // Drop an id that the library does not hold, such as a book that
              // exists only in the database of another environment.
              const books = track.ids.map((id) => byId.get(id)).filter((comic): comic is Comic => Boolean(comic));
              if (!books.length) return null;
              const read = books.filter((comic) => comic.read).length;
              const next = books.find((comic) => !comic.read);
              return (
                <article key={track.name} className={styles.path}>
                  <header className={styles.pathHead}>
                    <div>
                      <h3>{track.name}</h3>
                      <p>{track.note}</p>
                    </div>
                    <div className={styles.pathProgress}>
                      <strong>{read} of {books.length}</strong>
                      <span
                        className={styles.pathTrack}
                        role="progressbar"
                        aria-valuenow={read}
                        aria-valuemin={0}
                        aria-valuemax={books.length}
                        aria-label={`${track.name}: ${read} of ${books.length} read`}
                      >
                        <span style={{ width: `${(read / books.length) * 100}%` }} />
                      </span>
                      <small>{next ? 'In progress' : 'Complete'}</small>
                    </div>
                  </header>
                  <ol className={styles.steps}>
                    {books.map((comic, index) => (
                      <li key={comic.id} className={comic === next ? styles.stepNext : comic.read ? styles.stepRead : undefined}>
                        <Link href={`/comics?book=${comic.id}`}>
                          <span className={styles.stepIndex}>{String(index + 1).padStart(2, '0')}</span>
                          <span className={styles.stepTitle}>
                            <strong>{comic.title}</strong>
                            <small>{[comic.year, comic.writers || comic.creators].filter(Boolean).join(' / ')}</small>
                          </span>
                          <span className={styles.stepState}>
                            {comic === next ? 'Up next' : comic.read ? 'Read' : comic.status === 'wishlist' ? 'Wishlist' : 'Unread'}
                            {comic.verdict ? ` · ${verdictLabels[comic.verdict]}` : ''}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </ComicsShell>
  );
}
