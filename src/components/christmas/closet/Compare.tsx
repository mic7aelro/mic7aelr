'use client';

import gsap from 'gsap';
import { ArrowsHorizontal } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import styles from './Compare.module.css';

/** The old photo is on the left of the line, and the new look is on the right. A finger moves the line. */
export function Compare({ before, after, rest, ready }: {
  before: string; after: string;
  /** The place of the line after the first move, from 0 (all new) to 100 (all old) */
  rest: number;
  /** False while the curtain hides the mirror */
  ready: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const placeRef = useRef({ at: 100 });
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  const show = useCallback(() => {
    const at = Math.round(placeRef.current.at * 10) / 10;
    rootRef.current?.style.setProperty('--at', `${at}%`);
    rootRef.current?.setAttribute('aria-valuenow', String(Math.round(at)));
  }, []);

  const moveTo = useCallback((at: number, seconds: number, delay = 0) => {
    tweenRef.current?.kill();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    tweenRef.current = gsap.to(placeRef.current, { at: Math.max(0, Math.min(100, at)), duration: calm ? 0 : seconds, delay: calm ? 0 : delay, ease: 'power2.inOut', onUpdate: show, onComplete: show });
  }, [show]);

  // First the old photo shows. Then the new look comes in from the right.
  useEffect(() => {
    if (!ready) return;
    placeRef.current.at = 100;
    show();
    moveTo(rest, 1.7, 0.9);
    return () => { tweenRef.current?.kill(); };
  }, [after, rest, ready, moveTo, show]);

  function follow(event: PointerEvent<HTMLDivElement>, seconds: number) {
    const box = event.currentTarget.getBoundingClientRect();
    moveTo(((event.clientX - box.left) / box.width) * 100, seconds);
  }

  function onKeyDown(event: KeyboardEvent) {
    const change = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, Home: -100, End: 100 }[event.key];
    if (!change) return;
    event.preventDefault();
    moveTo(placeRef.current.at + change, 0.15);
  }

  return (
    <div
      ref={rootRef}
      className={styles.compare}
      role="slider"
      tabIndex={0}
      aria-label="Move the line between before and after"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={100}
      onPointerDown={(event) => {
        if (!event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        follow(event, 0.25);
      }}
      onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event, 0.06); }}
      onKeyDown={onKeyDown}
    >
      <img src={after} alt="You in the new look" draggable={false} />
      <img className={styles.old} src={before} alt="You before" draggable={false} />
      <span className={styles.line} aria-hidden="true" />
      <i className={styles.grip} aria-hidden="true"><ArrowsHorizontal weight="bold" /></i>
      <b className={styles.oldName} aria-hidden="true">Before</b>
      <b className={styles.newName} aria-hidden="true">After</b>
    </div>
  );
}
