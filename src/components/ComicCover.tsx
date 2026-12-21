'use client';

import { useEffect, useRef, useState } from 'react';
import type { Comic } from '@/data/comics';
import styles from './ComicsHub.module.css';

/** A book cover that shows the title in its place when the image fails to load. */
export function ComicCover({ comic }: { comic: Comic }) {
  const [failed, setFailed] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  // An image can fail before React attaches onError. Check the image once after load.
  useEffect(() => {
    const element = image.current;
    if (element?.complete && element.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return <span className={styles.loreFallback}>{comic.title}</span>;
  return (
    <img
      ref={image}
      src={comic.cover || `/images/comics/${comic.id}.jpg`}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
