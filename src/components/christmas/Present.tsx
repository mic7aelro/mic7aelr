'use client';

import { ArrowCounterClockwise } from '@phosphor-icons/react';
import gsap from 'gsap';
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { PresentBox } from '@/data/christmas';
import { createTear, growTear, tearTo, tornFraction, type Tear } from '@/lib/paper-tear';
import {
  BLEED, createPaper, createScraps, createTornEdge, drawPieces, drawWrapped, scrapColors, type PaperSize,
} from './paper';
import { clearEffects, playLongRip, playRibbon, playRip, playSurprise, throwConfetti, throwScraps, wakeSound } from './unwrap-effects';
import { useBrowserColor } from './useBrowserColor';
import { readVisit, saveVisit } from './visit';
import styles from './Christmas.module.css';

type Stage = 'wrapped' | 'opening' | 'open';

/** Movement in pixels before a press becomes a drag. */
const DRAG_START = 8;
/** The present opens when the finger tears this much of the width. */
const OPEN_AT = 0.7;
/** The present also opens when the finger lifts after this much. */
const OPEN_ON_LIFT = 0.3;
/** An up or down swipe tears this much of the width when the finger moves one full width. */
const TEAR_PER_WIDTH = 0.9;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** `name` tells a screen reader which present this is. */
export function Present({ present, name }: { present: PresentBox; name: string }) {
  const { pattern, seed, gift } = present;
  const [stage, setStage] = useState<Stage>('wrapped');
  const [ready, setReady] = useState(false);
  /** True when the person opened this box earlier and then came back. */
  const [again, setAgain] = useState(false);
  const box = `${pattern}-${seed}`;

  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const giftRef = useRef<HTMLDivElement>(null);
  const paperButtonRef = useRef<HTMLButtonElement>(null);
  const focusPaperRef = useRef(false);

  const tearRef = useRef<Tear>(createTear());
  const paperRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<PaperSize>({ width: 0, height: 0, scale: 1 });
  const edgeRef = useRef(createTornEdge(seed));
  const scrapsRef = useRef(createScraps(pattern, seed));
  const flightRef = useRef({ time: 0 });
  /** 0 is a tied bow. 1 is no ribbon. */
  const tieRef = useRef({ undone: 0 });
  const tieTweenRef = useRef<gsap.core.Tween | null>(null);
  const tweenRef = useRef<gsap.core.Animation | null>(null);
  const pressRef = useRef<{ pointer: number; x: number; y: number; lastX: number; lastY: number; travel: number; dragged: boolean } | null>(null);
  const skipClickRef = useRef(false);

  useBrowserColor('#10241e');

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    const paper = paperRef.current;
    if (!ctx || !paper) return;
    const frame = { ctx, paper, size: sizeRef.current, tear: tearRef.current, edge: edgeRef.current };
    const { time } = flightRef.current;
    if (time > 0) drawPieces(frame, scrapsRef.current, time);
    else drawWrapped(frame, pattern, tieRef.current.undone);
  }, [pattern]);

  // The server cannot read the visit, so an open box opens again before the first paint.
  useLayoutEffect(() => {
    if (!readVisit().open.includes(box)) return;
    tieRef.current.undone = 1;
    flightRef.current.time = 1;
    setAgain(true);
    setStage('open');
  }, [box]);

  // Draw the paper again when the size of the present changes. The tear stays.
  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;

    const observer = new ResizeObserver(() => {
      const width = box.clientWidth;
      const height = box.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      sizeRef.current = { width, height, scale };
      const paper = createPaper(pattern, seed, sizeRef.current);
      paperRef.current = paper;
      canvas.width = paper.width;
      canvas.height = paper.height;
      draw();
      setReady(true);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [draw, pattern, seed]);

  useEffect(() => () => {
    tweenRef.current?.kill();
    tieTweenRef.current?.kill();
    clearEffects();
  }, []);

  // The pressed control goes away on each change, so move the focus to its replacement.
  useEffect(() => {
    if (stage === 'open') {
      giftRef.current?.focus({ preventScroll: true });
      const { open: boxes } = readVisit();
      if (!boxes.includes(box)) saveVisit({ open: [...boxes, box] });
    }
    if (stage === 'wrapped' && focusPaperRef.current) {
      focusPaperRef.current = false;
      paperButtonRef.current?.focus({ preventScroll: true });
    }
  }, [box, stage]);

  /** Open the bow. The first touch of the paper starts this. */
  function untie() {
    if (tieTweenRef.current || tieRef.current.undone >= 1) return;
    playRibbon();
    tieTweenRef.current = gsap.to(tieRef.current, { undone: 1, duration: 0.7, ease: 'power1.inOut', onUpdate: draw });
  }

  /** Small pieces of paper jump from the tear. */
  function scrapsAt(x: number, y: number, count: number) {
    const box = boxRef.current?.getBoundingClientRect();
    if (box) throwScraps(box.left + x * box.width, box.top + y * box.height, scrapColors(pattern), count);
  }

  /** Tear the rest of the paper, then let the pieces go. */
  function open() {
    if (stage !== 'wrapped' || !paperRef.current) return;
    setStage('opening');
    navigator.vibrate?.(18);

    const flight = flightRef.current;
    if (prefersReducedMotion()) {
      tieRef.current.undone = 1;
      flight.time = 1;
      draw();
      setStage('open');
      playSurprise();
      return;
    }

    // After a tap, the bow opens before the paper tears.
    const tapped = tornFraction(tearRef.current) === 0;
    untie();
    const tear = tearRef.current;
    if (tear.first < 0) tearTo(tear, 0, 0.5);
    const { first, last } = tear;
    const start = { left: first / (tear.heights.length - 1), right: last / (tear.heights.length - 1) };
    const [leftHeight, rightHeight] = [tear.heights[first], tear.heights[last]];
    const rest = { amount: 0 };
    let scraps = 0;

    tweenRef.current = gsap.timeline({ onComplete: () => setStage('open') })
      .call(playLongRip, undefined, tapped ? 0.5 : 0)
      .to(rest, {
        amount: 1,
        duration: 0.12 + (1 - tornFraction(tear)) * 0.5,
        ease: 'power1.in',
        onUpdate: () => {
          const wave = Math.sin(rest.amount * 9) * 0.035;
          tearTo(tear, start.right + (1 - start.right) * rest.amount, rightHeight + wave);
          tearTo(tear, start.left * (1 - rest.amount), leftHeight - wave);
          scraps += 1;
          if (scraps % 2) scrapsAt(start.right + (1 - start.right) * rest.amount, rightHeight + wave, 2);
          draw();
        },
      }, tapped ? 0.5 : 0)
      .call(() => {
        const box = boxRef.current?.getBoundingClientRect();
        if (box) throwConfetti(box, scrapColors(pattern));
        playSurprise();
        navigator.vibrate?.([20, 40, 60]);
      })
      .to(flight, { time: 1, duration: 0.95, ease: 'power1.out', onUpdate: draw });
  }

  function wrapAgain() {
    tweenRef.current?.kill();
    tearRef.current = createTear();
    flightRef.current.time = 0;
    tieTweenRef.current?.kill();
    tieTweenRef.current = null;
    tieRef.current.undone = 0;
    focusPaperRef.current = true;
    saveVisit({ open: readVisit().open.filter((item) => item !== box) });
    setAgain(false);
    draw();
    setStage('wrapped');
  }

  function toPaper(event: PointerEvent) {
    // The button is larger than the paper, so measure the box.
    const box = (boxRef.current ?? event.currentTarget).getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height] as const;
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    wakeSound();
    const [x, y] = toPaper(event);
    pressRef.current = { pointer: event.pointerId, x, y, lastX: x, lastY: y, travel: 0, dragged: false };
    skipClickRef.current = false;
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const press = pressRef.current;
    if (!press || press.pointer !== event.pointerId || stage !== 'wrapped') return;
    const [x, y] = toPaper(event);
    const { width, height } = sizeRef.current;

    if (!press.dragged) {
      if (Math.hypot((x - press.x) * width, (y - press.y) * height) < DRAG_START) return;
      press.dragged = true;
      skipClickRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      tearTo(tearRef.current, press.x, press.y);
      untie();
    }

    const before = tornFraction(tearRef.current);
    tearTo(tearRef.current, x, y);
    press.travel += Math.hypot(x - press.lastX, ((y - press.lastY) * height) / width);
    [press.lastX, press.lastY] = [x, y];
    growTear(tearRef.current, press.travel * TEAR_PER_WIDTH, y);
    const more = tornFraction(tearRef.current) - before;
    if (more > 0) {
      playRip(Math.min(1, more * 14));
      if (!prefersReducedMotion()) scrapsAt(x, y, Math.min(4, 1 + Math.round(more * 40)));
      navigator.vibrate?.(6);
    }
    draw();
    if (tornFraction(tearRef.current) >= OPEN_AT) {
      pressRef.current = null;
      open();
    }
  }

  function onPointerEnd() {
    const press = pressRef.current;
    pressRef.current = null;
    if (press?.dragged && tornFraction(tearRef.current) >= OPEN_ON_LIFT) open();
  }

  function onClick() {
    // A drag also sends a click. Only a tap or a key opens the present here.
    wakeSound();
    if (skipClickRef.current) {
      skipClickRef.current = false;
      return;
    }
    open();
  }

  return (
    <div className={styles[pattern]}>
      <div ref={boxRef} className={styles.box} data-ready={ready} data-stage={stage} data-again={again}>
        <div ref={giftRef} className={styles.gift} tabIndex={-1} inert={stage !== 'open'}>
          <p>{gift.title}</p>
          {gift.link && <Link className={styles.giftLink} href={gift.link.href} onClick={() => saveVisit({ home: window.location.pathname })}>{gift.link.label}</Link>}
        </div>
        <canvas
          ref={canvasRef}
          className={styles.paper}
          style={{
            top: -BLEED.top,
            left: -BLEED.side,
            width: `calc(100% + ${BLEED.side * 2}px)`,
            height: `calc(100% + ${BLEED.top + BLEED.bottom}px)`,
          }}
          aria-hidden="true"
        />
        {stage !== 'open' && (
          <button
            ref={paperButtonRef}
            type="button"
            className={styles.paperButton}
            aria-label={`Open ${name}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onClick={onClick}
          />
        )}
      </div>
      {/* This row keeps its height, so the page does not move when a present opens. */}
      <div className={styles.actions}>
        {stage === 'open' && (
          <button type="button" className={styles.wrapAgain} onClick={wrapAgain}>
            <ArrowCounterClockwise aria-hidden="true" />
            Wrap again
          </button>
        )}
      </div>
    </div>
  );
}
