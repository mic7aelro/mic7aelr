import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ComicsShell } from '@/components/ComicsShell';
import styles from '@/components/ComicsHub.module.css';
import { loreBySlug, loreEntries, loreKindLabels } from '@/data/comicLore';
import { verdictLabels, type Comic } from '@/data/comics';
import { getComics } from '@/lib/comics-data';

type LorePageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: LorePageProps): Promise<Metadata> {
  const entry = loreBySlug.get((await params).slug);
  if (!entry) return { title: 'Comics lore | Michael Rodriguez' };
  return {
    title: `${entry.name} | Comics lore | Michael Rodriguez`,
    description: entry.tagline,
  };
}

export function generateStaticParams() {
  return loreEntries.map((entry) => ({ slug: entry.slug }));
}

export default async function LoreEntryPage({ params }: LorePageProps) {
  const entry = loreBySlug.get((await params).slug);
  if (!entry) notFound();

  const library = await getComics();
  const byId = new Map(library.map((comic) => [comic.id, comic]));
  const books = entry.bookIds.map((id) => byId.get(id)).filter((comic): comic is Comic => Boolean(comic));
  const related = entry.related.map((slug) => loreBySlug.get(slug)).filter((item) => item !== undefined);
  const facts = [
    entry.firstAppearance && { label: 'First appearance', value: entry.firstAppearance },
    entry.published && { label: 'Published', value: entry.published },
    entry.createdBy && { label: 'Created by', value: entry.createdBy },
    { label: 'Publisher', value: entry.universe === 'marvel' ? 'Marvel' : 'DC' },
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact));

  return (
    <ComicsShell
      eyebrow={`Lore / ${loreKindLabels[entry.kind]}`}
      title={entry.name}
      intro={<p>{entry.tagline}</p>}
    >
      <div className={styles.loreBody}>
        <article className={styles.loreText}>
          {entry.summary.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </article>
        <dl className={styles.loreFacts}>
          {facts.map((fact) => (
            <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
          ))}
        </dl>
      </div>

      <section className={styles.loreSection} aria-labelledby="lore-books">
        <h2 id="lore-books" className={styles.sectionHeading}>What to read</h2>
        {books.length === 0 ? (
          <p className={styles.panelEmpty}>The collection does not hold a book for this entry yet.</p>
        ) : (
          <ol className={styles.loreBooks}>
            {books.map((comic, index) => (
              <li key={comic.id}>
                <Link href={`/comics?book=${comic.id}`}>
                  <span className={styles.loreCover}>
                    <img src={comic.cover || `/images/comics/${comic.id}.jpg`} alt="" loading="lazy" decoding="async" />
                    <em>{String(index + 1).padStart(2, '0')}</em>
                  </span>
                  <strong>{comic.title}</strong>
                  <small>
                    {comic.read ? 'Read' : comic.status === 'wishlist' ? 'Wishlist' : 'Unread'}
                    {comic.verdict ? ` · ${verdictLabels[comic.verdict]}` : ''}
                  </small>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      {related.length > 0 && (
        <section className={styles.loreSection} aria-labelledby="lore-related">
          <h2 id="lore-related" className={styles.sectionHeading}>Connected</h2>
          <ul className={styles.loreGrid}>
            {related.map((item) => (
              <li key={item.slug}>
                <Link href={`/comics/lore/${item.slug}`} className={styles.loreCard}>
                  <small>{loreKindLabels[item.kind]}</small>
                  <strong>{item.name}</strong>
                  <p>{item.tagline}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </ComicsShell>
  );
}
