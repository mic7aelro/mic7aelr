'use client';

import { useEffect, useRef } from 'react';
import { CHRISTMAS_PRESENTS } from '@/data/christmas';
import { BLEED, createPaper } from './paper';
import styles from './Christmas.module.css';

/** The wrapped presents at the bottom of the name page. They are only a picture. */
export function PresentPile() {
  const pileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const pile = pileRef.current;
    if (!pile) return;
    const boxes = [...pile.children] as HTMLElement[];
    const observer = new ResizeObserver(() => {
      // The pile has no size when it leaves the page.
      if (!pile.clientHeight) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      // A bow always has the same size. On a small screen, draw each present larger and then shrink it.
      const shrink = Math.min(1, pile.clientHeight / 200);
      boxes.forEach((box, i) => {
        const { pattern, seed } = CHRISTMAS_PRESENTS[i];
        const paper = createPaper(pattern, seed, {
          width: box.clientWidth / shrink, height: box.clientHeight / shrink, scale: scale * shrink,
        }, true);
        paper.className = styles.paper;
        Object.assign(paper.style, {
          top: `${-BLEED.top * shrink}px`, left: `${-BLEED.side * shrink}px`, width: `${paper.width / scale}px`, height: `${paper.height / scale}px`,
        });
        box.replaceChildren(paper);
      });
    });
    observer.observe(pile);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={pileRef} className={styles.pile} aria-hidden="true">
      {CHRISTMAS_PRESENTS.map(({ id, pattern }) => <div key={id} className={styles[pattern]} />)}
    </div>
  );
}
