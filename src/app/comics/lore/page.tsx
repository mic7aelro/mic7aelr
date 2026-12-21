import type { Metadata } from 'next';
import Link from 'next/link';
import { ComicsShell } from '@/components/ComicsShell';
import styles from '@/components/ComicsHub.module.css';
import { loreEntries, loreKindLabels, type LoreKind } from '@/data/comicLore';
import { getComics } from '@/lib/comics-data';

export const metadata: Metadata = {
  title: 'Comics lore | Michael Rodriguez',
  description: 'Short guides to the characters, teams, and events behind the comics collection.',
};

const kinds: LoreKind[] = ['character', 'team', 'event', 'setting'];
const universes = [
  { id: 'dc' as const, label: 'DC' },
  { id: 'marvel' as const, label: 'Marvel' },
];

export const dynamic = 'force-dynamic';

export default async function ComicsLorePage() {
  const ids = new Set((await getComics()).map((comic) => comic.id));
  // Count only the books that the library holds.
  const bookCount = (bookIds: string[]) => bookIds.filter((id) => ids.has(id)).length;
  return (
    <ComicsShell
      eyebrow="The lore"
      title="Who and what."
      intro={<p>Short guides to the characters, teams, and events in the collection. Each guide lists the books to read, in order.</p>}
    >
      {universes.map((universe) => (
        <section key={universe.id} className={styles.pathUniverse} aria-labelledby={`lore-${universe.id}`}>
          <h2 id={`lore-${universe.id}`} className={styles.sectionHeading}>{universe.label}</h2>
          {kinds.map((kind) => {
            const entries = loreEntries.filter((entry) => entry.universe === universe.id && entry.kind === kind);
            if (!entries.length) return null;
            return (
              <div key={kind} className={styles.loreGroup}>
                <h3 className={styles.loreKind}>{loreKindLabels[kind]}s</h3>
                <ul className={styles.loreGrid}>
                  {entries.map((entry) => (
                    <li key={entry.slug}>
                      <Link href={`/comics/lore/${entry.slug}`} className={styles.loreCard}>
                        <strong>{entry.name}</strong>
                        <p>{entry.tagline}</p>
                        <small>{bookCount(entry.bookIds)} {bookCount(entry.bookIds) === 1 ? 'book' : 'books'}</small>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      ))}
    </ComicsShell>
  );
}
