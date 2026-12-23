'use client';

import type { Comic } from '@/data/comics';
import styles from './ComicsHub.module.css';

/** A stable number from a string, so each spine keeps its size between renders. */
function hash(value: string) {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) result = (result * 31 + value.charCodeAt(index)) >>> 0;
  return result;
}

type ComicShelfProps = {
  comics: Comic[];
  onSelect: (comic: Comic) => void;
};

/** The books as spines on a shelf. Select a spine to open the book details. */
export function ComicShelf({ comics, onSelect }: ComicShelfProps) {
  return (
    <div className={styles.shelfWrap}>
      <ul className={styles.shelfLegend} aria-label="Shelf key">
        <li><i className={styles.keyRead} />Read</li>
        <li><i className={styles.keyUnread} />Unread</li>
        <li><i className={styles.keyWishlist} />Wishlist</li>
      </ul>
      <div className={styles.shelf}>
        {comics.map((comic) => {
          const seed = hash(comic.id);
          const width = 34 + (seed % 22);
          const height = 82 + ((seed >> 5) % 19);
          const cover = comic.cover || `/images/comics/${comic.id}.jpg`;
          const classes = [
            styles.spine,
            comic.read ? styles.spineRead : styles.spineUnread,
            comic.status === 'wishlist' ? styles.spineWishlist : '',
          ].filter(Boolean).join(' ');
          return (
            <div className={styles.spineSlot} key={comic.id}>
              <button
                type="button"
                className={classes}
                style={{ width, height: `${height}%`, backgroundImage: `url("${cover}")` }}
                onClick={() => onSelect(comic)}
                aria-label={`Open details for ${comic.title}. ${comic.read ? 'Read' : 'Unread'}. ${comic.status === 'wishlist' ? 'Wishlist' : 'Owned'}.`}
                title={comic.title}
              >
                <span>{comic.title}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
