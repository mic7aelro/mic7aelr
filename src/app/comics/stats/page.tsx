import type { Metadata } from 'next';
import { ComicsBars } from '@/components/ComicsBars';
import { ComicsShell } from '@/components/ComicsShell';
import styles from '@/components/ComicsHub.module.css';
import { getComics } from '@/lib/comics-data';
import { comicStats } from '@/lib/comics-stats';

export const metadata: Metadata = {
  title: 'Comics stats | Michael Rodriguez',
  description: 'Numbers from the comics collection of Michael Rodriguez.',
};

export const dynamic = 'force-dynamic';

export default async function ComicsStatsPage() {
  const stats = comicStats(await getComics());
  const percent = stats.total ? Math.round((stats.read / stats.total) * 100) : 0;

  return (
    <ComicsShell
      eyebrow="By the numbers"
      title="The count."
      intro={<p>Numbers from the whole collection, DC and Marvel together. In each bar, the bright part shows the books that are read.</p>}
    >
      <dl className={styles.tiles}>
        <div><dt>Books</dt><dd>{stats.total}</dd></div>
        <div><dt>Read</dt><dd>{stats.read}<small>{percent}%</small></dd></div>
        <div><dt>Owned</dt><dd>{stats.owned}</dd></div>
        <div><dt>Wishlist</dt><dd>{stats.wishlist}</dd></div>
        <div>
          <dt>Average rating</dt>
          <dd>
            {stats.averageRating === null ? '—' : stats.averageRating.toFixed(1)}
            <small>{stats.rated} rated</small>
          </dd>
        </div>
      </dl>

      <div className={styles.panels}>
        <ComicsBars title="Publisher" rows={stats.publishers} />
        <ComicsBars
          title="Books read, by year"
          rows={stats.readByYear}
          showRead={false}
          empty="The count starts with the next book that is marked as read."
        />
        <ComicsBars title="Top writers" rows={stats.writers} />
        <ComicsBars title="Decade of first publication" rows={stats.decades} />
        <ComicsBars title="Category" rows={stats.categories} />
        <ComicsBars
          title="Ratings"
          rows={stats.rated ? stats.ratings : []}
          showRead={false}
          empty="No book has a rating yet. Sign in and edit a book to add one."
        />
      </div>
    </ComicsShell>
  );
}
