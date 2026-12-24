'use client';

import gsap from 'gsap';
import {
  useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent,
} from 'react';
import { VERSES, type VerseReference } from '@/data/verses';
import { createShakeMeter, gravityOnScreen } from '@/lib/shake';
import { SUGGESTED_WORDS, findVerses, needsHelpLine, nextVerse } from '@/lib/verse-match';
import {
  JAR_SIZE, advance, createJar, dropLetters, drawScene, kick, removeLetters, returnChosenNote, type JarState, type Scene,
} from './jar';
import { BackLink } from './BackLink';
import { useBrowserColor } from './useBrowserColor';
import { useInputWithoutUndo } from './useInputWithoutUndo';
import styles from './VerseJar.module.css';

/** iOS asks the person before a page can read the motion of the phone. */
type MotionEventWithPermission = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };

/** Every iPhone browser uses WebKit, and WebKit reports the opposite sign for gravity. */
const isApple = () => navigator.vendor.startsWith('Apple');

async function allowMotion(): Promise<boolean> {
  if (typeof DeviceMotionEvent === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return false;
  // Some Chrome versions also have this question.
  const motionEvent = DeviceMotionEvent as MotionEventWithPermission;
  if (typeof motionEvent.requestPermission !== 'function') return true;
  try {
    return (await motionEvent.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const limit = (value: number, size: number) => Math.max(-size, Math.min(size, value));

/** Long verses need smaller type. */
const verseSize = (text: string) => (text.length < 75 ? 'short' : text.length < 135 ? 'medium' : text.length < 235 ? 'long' : 'full');

export function VerseJar() {
  const [text, setText] = useState('');
  /** The word in the jar. The value is null before the person drops a word. */
  const [word, setWord] = useState<string | null>(null);
  const [verse, setVerse] = useState<VerseReference | null>(null);
  const [motion, setMotion] = useState(false);
  const [busy, setBusy] = useState(false);
  const [helpLine, setHelpLine] = useState(false);

  const sceneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const jarButtonRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const jarRef = useRef<JarState | null>(null);
  const layoutRef = useRef<Scene | null>(null);
  const versesRef = useRef<readonly VerseReference[]>([]);
  const seenRef = useRef<VerseReference[]>([]);
  const meterRef = useRef(createShakeMeter());
  const frameRef = useRef(0);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const dragRef = useRef<{ x: number; startX: number; moved: boolean } | null>(null);
  const skipClickRef = useRef(false);
  const busyRef = useRef(false);

  useBrowserColor(verse ? '#b3243b' : '#0d1f1a');
  useInputWithoutUndo(inputRef, setText, word === null);

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && jarRef.current && layoutRef.current) drawScene(ctx, jarRef.current, layoutRef.current);
  }, []);

  /** Run frames only while the notes move. */
  const wake = useCallback(() => {
    if (frameRef.current) return;
    let last = performance.now();
    const frame = (now: number) => {
      const jar = jarRef.current;
      if (!jar) return;
      const moving = advance(jar, (now - last) / 1000);
      last = now;
      draw();
      frameRef.current = moving || busyRef.current || dragRef.current ? requestAnimationFrame(frame) : 0;
    };
    frameRef.current = requestAnimationFrame(frame);
  }, [draw]);

  useEffect(() => {
    const [scene, canvas] = [sceneRef.current, canvasRef.current];
    if (!scene || !canvas) return;
    jarRef.current ??= createJar();

    const observer = new ResizeObserver(() => {
      const [width, height] = [scene.clientWidth, scene.clientHeight];
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      const area = jarButtonRef.current;
      if (!area) return;
      const scale = Math.min(area.clientWidth / JAR_SIZE.width, area.clientHeight / JAR_SIZE.height);
      const css = getComputedStyle(scene);
      layoutRef.current = {
        pixelRatio,
        view: {
          scale,
          x: area.offsetLeft + area.clientWidth / 2,
          y: area.offsetTop + area.clientHeight - (JAR_SIZE.height - 4) * scale,
        },
        target: { x: width / 2, y: height * 0.4 },
        glass: css.getPropertyValue('--jar-glass'),
        font: css.getPropertyValue('--font-cormorant') || 'serif',
      };
      draw();
    });
    observer.observe(scene);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      timelineRef.current?.kill();
      busyRef.current = false;
    };
  }, [draw]);

  /** The red note leaves the jar. Then it opens and shows a verse. */
  const releaseNote = useCallback((selfShake: boolean) => {
    const jar = jarRef.current;
    if (!jar || busyRef.current || !versesRef.current.length) return;

    const show = () => {
      const next = nextVerse(versesRef.current, seenRef.current);
      seenRef.current.push(next);
      busyRef.current = false;
      setBusy(false);
      setVerse(next);
      if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(24);
    };
    if (prefersReducedMotion()) {
      show();
      return;
    }

    busyRef.current = true;
    setBusy(true);
    const timeline = gsap.timeline({ onComplete: show });
    if (selfShake) {
      for (let i = 0; i < 7; i += 1) {
        const side = i % 2 ? 1 : -1;
        timeline
          .call(() => kick(jar, side * 300, 330))
          .to(jar, { offset: side * 14, duration: 0.11, ease: 'sine.inOut' });
      }
    }
    timeline
      .to(jar, { offset: 0, duration: 0.12 })
      .to(jar, { exit: 1, duration: 0.95, ease: 'power2.inOut' });
    timelineRef.current = timeline;
    wake();
  }, [wake]);

  // The note opens from its place on the screen until it fills the screen.
  useLayoutEffect(() => {
    const [paper, layout] = [paperRef.current, layoutRef.current];
    if (!verse || !paper || !layout) return;
    paper.focus({ preventScroll: true });
    if (prefersReducedMotion()) return;
    const { x, y } = layout.target;
    const [halfWidth, halfHeight] = [44 * layout.view.scale, 20 * layout.view.scale];
    const start = `inset(${y - halfHeight}px ${paper.clientWidth - x - halfWidth}px ${paper.clientHeight - y - halfHeight}px ${x - halfWidth}px)`;
    const tween = gsap.fromTo(paper, { clipPath: start }, { clipPath: 'inset(0px 0px 0px 0px)', duration: 0.85, ease: 'expo.inOut' });
    return () => {
      tween.kill();
    };
  }, [verse]);

  /** Fold the verse away. Then do the next step. */
  const closeVerse = useCallback((then: () => void) => {
    const [paper, jar] = [paperRef.current, jarRef.current];
    const finish = () => {
      if (jar) returnChosenNote(jar);
      busyRef.current = false;
      setVerse(null);
      wake();
      then();
    };
    if (!paper || prefersReducedMotion()) {
      finish();
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;
    gsap.to(paper, { clipPath: 'inset(0px 0px 100% 0px)', duration: 0.55, ease: 'expo.inOut', onComplete: finish });
  }, [wake]);

  const showNext = useCallback(() => {
    closeVerse(() => {
      headingRef.current?.focus({ preventScroll: true });
      releaseNote(true);
    });
  }, [closeVerse, releaseNote]);

  // Read the motion of the phone after the person allows it.
  useEffect(() => {
    if (!motion || word === null) return;
    const apple = isApple();
    const onMotion = ({ acceleration, accelerationIncludingGravity }: DeviceMotionEvent) => {
      const jar = jarRef.current;
      if (!jar) return;

      if (accelerationIncludingGravity && !prefersReducedMotion()) {
        const { x, y } = accelerationIncludingGravity;
        const next = gravityOnScreen(x ?? 0, y ?? 0, apple, window.screen.orientation?.angle ?? 0);
        const changed = Math.hypot(next.x - jar.gravity.x, next.y - jar.gravity.y) > 0.12;
        if (changed) {
          jar.gravity = next;
          wake();
        }
      }
      if (!acceleration) return;
      const strength = Math.hypot(acceleration.x ?? 0, acceleration.y ?? 0, acceleration.z ?? 0);
      if (strength > 5 && !verse && !prefersReducedMotion()) {
        kick(jar, limit((acceleration.x ?? 0) * 22, 420), Math.min(strength * 16, 420));
        wake();
      }
      if (!meterRef.current.add(strength, performance.now())) return;
      if (verse) showNext();
      else releaseNote(false);
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [motion, releaseNote, showNext, verse, wake, word]);

  /** Copy each letter from the field to its place in the scene. */
  function lettersOnScreen(value: string) {
    const [input, scene, ctx] = [inputRef.current, sceneRef.current, canvasRef.current?.getContext('2d')];
    if (!input || !scene || !ctx) return [];
    const css = getComputedStyle(input);
    const size = Number.parseFloat(css.fontSize);
    const box = input.getBoundingClientRect();
    const origin = scene.getBoundingClientRect();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `${css.fontWeight} ${size}px ${css.fontFamily}`;
    let x = box.left - origin.left;
    const letters = [...value].map((letter) => {
      const width = ctx.measureText(letter).width;
      const place = { letter, x: Math.min(x + width / 2, scene.clientWidth - 16), y: box.top - origin.top + box.height / 2, size };
      x += width;
      return place;
    });
    ctx.restore();
    return letters.filter(({ letter }) => letter.trim()).slice(0, 24);
  }

  async function drop(value: string) {
    const clean = value.trim();
    if (!clean) {
      inputRef.current?.focus();
      return;
    }
    const [jar, layout] = [jarRef.current, layoutRef.current];
    if (jar && layout && !prefersReducedMotion()) {
      dropLetters(jar, layout.view, lettersOnScreen(clean));
      wake();
    }
    // Close the keyboard. On iOS this call must also start the permission question.
    inputRef.current?.blur();
    const permission = allowMotion();
    versesRef.current = findVerses(clean);
    seenRef.current = [];
    setHelpLine(needsHelpLine(clean));
    setWord(clean);
    setMotion(await permission);
  }

  // The field goes away, so move the focus to the instruction.
  useEffect(() => {
    if (word !== null) headingRef.current?.focus({ preventScroll: true });
  }, [word]);

  function newWord() {
    timelineRef.current?.kill();
    setBusy(false);
    closeVerse(() => {
      if (jarRef.current) {
        removeLetters(jarRef.current);
        jarRef.current.offset = 0;
      }
      setText('');
      setWord(null);
      requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
    });
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    skipClickRef.current = false;
    if (word === null || !event.isPrimary) return;
    dragRef.current = { x: event.clientX, startX: event.clientX, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const [drag, jar] = [dragRef.current, jarRef.current];
    if (!drag || !jar || busyRef.current) return;
    const change = event.clientX - drag.x;
    drag.x = event.clientX;
    if (Math.abs(event.clientX - drag.startX) > 8) drag.moved = true;
    if (!drag.moved) return;
    skipClickRef.current = true;
    const strength = Math.abs(change) * 2.2;
    jar.offset = limit((event.clientX - drag.startX) * 0.4, 20);
    if (strength > 5 && !prefersReducedMotion()) kick(jar, limit(change * 22, 420), Math.min(strength * 16, 420));
    wake();
    if (meterRef.current.add(strength, performance.now())) releaseNote(false);
  }

  function onPointerEnd() {
    if (dragRef.current && jarRef.current && !busyRef.current) gsap.to(jarRef.current, { offset: 0, duration: 0.25, onUpdate: draw });
    dragRef.current = null;
  }

  return (
    <div ref={sceneRef} className={styles.scene} data-stage={word === null ? 'ask' : 'jar'}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

      <BackLink className={styles.home} />

      <div className={styles.top} inert={verse !== null}>
        {word === null ? (
          <form
            className={styles.ask}
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              void drop(text);
            }}
          >
            <h1><label htmlFor="word">What is on your heart?</label></h1>
            <input
              ref={inputRef}
              id="word"
              className={styles.word}
              style={{ '--letters': Math.max(8, Math.min(text.length, 20)) } as CSSProperties}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="any word"
              maxLength={120}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
            />
            {text.trim() ? (
              <button type="submit" className={styles.textButton}>Drop it in the jar</button>
            ) : (
              <ul className={styles.suggestions} aria-label="Examples">
                {SUGGESTED_WORDS.map((example) => (
                  <li key={example}>
                    <button type="button" className={styles.textButton} onClick={() => void drop(example)}>{example}</button>
                  </li>
                ))}
              </ul>
            )}
          </form>
        ) : (
          <div className={styles.invite} data-busy={busy}>
            <h1 ref={headingRef} tabIndex={-1}>{motion ? 'Shake your phone' : 'Tap the jar'}</h1>
            {helpLine ? (
              <p className={styles.help}>
                You matter, and you are not alone. Call or text <a href="tel:988">988</a> at any time to talk with a person.
              </p>
            ) : (
              <button type="button" className={styles.textButton} onClick={newWord} disabled={busy}>Change the word</button>
            )}
          </div>
        )}
      </div>

      <button
        ref={jarButtonRef}
        type="button"
        className={styles.jar}
        aria-label="Shake the jar"
        disabled={word === null}
        inert={verse !== null}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={() => {
          if (!skipClickRef.current) releaseNote(true);
          skipClickRef.current = false;
        }}
      />

      {verse && (
        <div key={verse} ref={paperRef} className={styles.paper} tabIndex={-1}>
          <figure className={styles.verse} data-size={verseSize(VERSES[verse])}>
            <blockquote aria-label={VERSES[verse]}>
              {VERSES[verse].split(' ').map((part, i) => (
                <span key={i} aria-hidden="true" style={{ '--i': i } as CSSProperties}>{part} </span>
              ))}
            </blockquote>
            <figcaption>{verse}</figcaption>
          </figure>
          <div className={styles.paperActions}>
            <button type="button" className={styles.textButton} onClick={showNext}>Another verse</button>
            <button type="button" className={styles.textButton} onClick={newWord}>New word</button>
          </div>
        </div>
      )}
    </div>
  );
}
