import type { Comic } from '@/data/comics';

export type Tally = { label: string; total: number; read: number };

/** Split a credit line such as "Paul Dini, Alan Burnett & Ty Templeton". */
export function splitNames(credit?: string) {
  if (!credit) return [];
  return credit
    .split(/,|&|\band\b/)
    .map((name) => name.trim())
    .filter((name) => name && !/^others$/i.test(name));
}

function tally(comics: Comic[], keys: (comic: Comic) => string[]) {
  const counts = new Map<string, Tally>();
  for (const comic of comics) {
    for (const key of new Set(keys(comic))) {
      const entry = counts.get(key) ?? { label: key, total: 0, read: 0 };
      entry.total += 1;
      if (comic.read) entry.read += 1;
      counts.set(key, entry);
    }
  }
  return [...counts.values()].sort((left, right) => right.total - left.total || left.label.localeCompare(right.label));
}

/** The first four-digit year in a value such as "1996–1997". */
export function firstYear(year?: string) {
  const match = year?.match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

export function comicStats(comics: Comic[]) {
  const read = comics.filter((comic) => comic.read);
  const rated = comics.filter((comic) => typeof comic.rating === 'number');
  const ratingTotal = rated.reduce((sum, comic) => sum + (comic.rating ?? 0), 0);

  return {
    total: comics.length,
    read: read.length,
    owned: comics.filter((comic) => comic.status === 'owned').length,
    wishlist: comics.filter((comic) => comic.status === 'wishlist').length,
    rated: rated.length,
    averageRating: rated.length ? ratingTotal / rated.length : null,
    ratings: [5, 4, 3, 2, 1].map((value) => ({
      label: `${value} of 5`,
      total: rated.filter((comic) => comic.rating === value).length,
      read: rated.filter((comic) => comic.rating === value).length,
    })),
    publishers: tally(comics, (comic) => [comic.universe === 'marvel' ? 'Marvel' : 'DC']),
    writers: tally(comics, (comic) => splitNames(comic.writers)).slice(0, 10),
    // Only the books with a read date count here. The date exists from the
    // time the owner marks a book as read on the comics page.
    readByYear: tally(read.filter((comic) => comic.readAt), (comic) => [comic.readAt!.slice(0, 4)])
      .sort((left, right) => right.label.localeCompare(left.label)),
    decades: tally(comics, (comic) => {
      const year = firstYear(comic.year);
      return year ? [`${Math.floor(year / 10) * 10}s`] : [];
    }).sort((left, right) => left.label.localeCompare(right.label)),
    categories: tally(comics, (comic) => [comic.category]),
  };
}
