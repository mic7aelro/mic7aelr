'use client';

import { ArrowLeft, Pause, Plant, Play } from '@phosphor-icons/react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { GARDEN_NOTES } from '@/data/garden';
import { flowersFor } from '@/lib/garden-save';
import { BackLink } from '../BackLink';
import { useBrowserColor } from '../useBrowserColor';
import { createGardenView, type GardenView } from './garden-view';
import { useVoices } from './useVoices';
import styles from './Garden.module.css';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const RING = 2 * Math.PI * 34;

/** Mom's garden. Page 0 shows all the plants. Each next page shows one plant and its voice note. */
export function Garden() {
  const { files, voice, heard, problem, toggle } = useVoices();
  const [page, setPage] = useState(0);
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<GardenView | null>(null);
  const firstRef = useRef(true);

  useBrowserColor('#16241a');

  useEffect(() => {
    const [canvas, root, pages] = [canvasRef.current, rootRef.current, pagesRef.current];
    if (!canvas || !root || !pages) return;
    let view: GardenView;
    try {
      view = createGardenView(canvas, new Date().getHours());
    } catch {
      setFailed(true);
      return;
    }
    viewRef.current = view;
    const observer = new ResizeObserver(() => view.resize(root.clientWidth, root.clientHeight));
    observer.observe(root);
    let [frame, last] = [0, performance.now()];
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!document.hidden) view.draw(now / 1000, dt, pages.scrollLeft / Math.max(1, pages.clientWidth));
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      view.dispose();
      viewRef.current = null;
      firstRef.current = true;
    };
  }, []);

  // The plants that Mom already has are there at once. A new part grows slowly.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const first = firstRef.current && Object.keys(heard).length > 0;
    GARDEN_NOTES.forEach(({ id }, i) => view.setGrowth(i, heard[id] ?? 0, first));
    if (first) firstRef.current = false;
  }, [heard]);

  const playing = voice && !voice.paused ? voice.id : null;
  useEffect(() => {
    const index = GARDEN_NOTES.findIndex(({ id }) => id === playing);
    viewRef.current?.setActive(index < 0 ? null : index);
  }, [playing]);

  function goTo(next: number) {
    const pages = pagesRef.current;
    if (!pages) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The way from the first page to a far plant would pass every other plant, so start near it.
    if (!calm && Math.abs(next - pages.scrollLeft / pages.clientWidth) > 1.5) pages.scrollLeft = (next - Math.sign(next - page)) * pages.clientWidth;
    pages.scrollTo({ left: next * pages.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  }

  return (
    <div ref={rootRef} className={styles.garden}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      {page === 0 ? <BackLink className={styles.home} /> : (
        <button type="button" className={styles.back} onClick={() => goTo(0)}><ArrowLeft aria-hidden="true" /> All plants</button>
      )}
      <div
        ref={pagesRef}
        className={styles.pages}
        data-lenis-prevent
        onScroll={(event) => setPage(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}
      >
        <section className={styles.page} aria-label="All plants">
          <div className={styles.words}>
            <h1>Mom&rsquo;s garden</h1>
            <p>{failed ? 'This browser cannot draw the garden. You can still play each note.' : 'Each voice makes a plant grow. Play it again, and wildflowers grow.'}</p>
            <ol className={styles.list}>
              {GARDEN_NOTES.map(({ id, title }, i) => (
                <li key={id}>
                  <button type="button" onClick={() => goTo(i + 1)}>
                    <Plant weight={(heard[id] ?? 0) > 0.98 ? 'fill' : 'light'} aria-hidden="true" />
                    <span>{title.split('\n')[0]}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {GARDEN_NOTES.map(({ id, title, moment, plantName, link }, i) => {
          const now = voice?.id === id ? voice : null;
          const isPlaying = playing === id;
          const done = (heard[id] ?? 0) > 0.98;
          // After the end, the text tells Mom what has grown.
          const hasEnded = !!now?.paused && now.time >= now.length - 0.05;
          const flowers = Math.floor(flowersFor(heard[id] ?? 0));
          return (
            <section key={id} className={styles.page} aria-label={title.replace('\n', ' ')} inert={page !== i + 1}>
              <div className={styles.words}>
                <p>{moment}</p>
                <h2>{title}</h2>
                {files && !files[id] ? <p className={styles.soon}>This voice note comes soon.</p> : (
                  <div className={styles.player}>
                    <button type="button" onClick={() => toggle(id)} disabled={!files} aria-label={isPlaying ? 'Pause' : 'Play'}>
                      <svg viewBox="0 0 72 72" aria-hidden="true">
                        <circle cx="36" cy="36" r="34" />
                        <circle cx="36" cy="36" r="34" strokeDasharray={RING} strokeDashoffset={RING * (1 - (now?.length ? now.time / now.length : 0))} />
                      </svg>
                      {isPlaying ? <Pause weight="fill" aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />}
                    </button>
                    <p>
                      {problem && page === i + 1 ? 'The sound did not start. Tap again.'
                        : now?.length && !hasEnded ? `${clock(now.time)} of ${clock(now.length)}`
                          : flowers ? `${flowers} wildflowers grow around your ${plantName}`
                            : done ? `Your ${plantName} has grown. Play it again for wildflowers.` : `Play it to grow your ${plantName}`}
                    </p>
                  </div>
                )}
                {link && <Link href={link.href}>{link.label}</Link>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
