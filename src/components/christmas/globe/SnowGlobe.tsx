'use client';

import { Heart, SpeakerHigh, SpeakerSlash, X } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { Affirmation } from '@/data/affirmations';
import { allowMotion, isApple } from '@/lib/motion-permission';
import { PHRASES, musicBoxSound } from '@/lib/music-box';
import { createShakeMeter, gravityOnScreen } from '@/lib/shake';
import { keptWords, nextAffirmation, readGlobe, toggleKept, type GlobeSave } from '@/lib/snow-globe-save';
import { BackLink } from '../BackLink';
import { useBrowserColor } from '../useBrowserColor';
import type { GlobeView } from './globe-view';
import styles from './SnowGlobe.module.css';

const SAVE_KEY = 'snow-globe';
/** The words come after the snow starts to fall. */
const WORDS_MS = 1900;

type Stage = 'start' | 'snow' | 'words';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The music box. The browser permits sound only after a tap. */
function createMusic() {
  const context = new AudioContext();
  let [phrase, playing]: [number, { source: AudioBufferSourceNode; gain: GainNode } | null] = [0, null];
  const stop = () => {
    if (!playing) return;
    const { source, gain } = playing;
    gain.gain.setTargetAtTime(0, context.currentTime, 0.12);
    source.stop(context.currentTime + 0.7);
    playing = null;
  };
  return {
    ready: () => void context.resume(),
    play() {
      void context.resume();
      stop();
      const samples = musicBoxSound(context.sampleRate, PHRASES[phrase]);
      phrase = (phrase + 1) % PHRASES.length;
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.getChannelData(0).set(samples);
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = 0.34;
      source.connect(gain).connect(context.destination);
      source.start(context.currentTime + 0.5);
      playing = { source, gain };
    },
    stop,
    close: () => void context.close(),
  };
}

export function SnowGlobe() {
  const [stage, setStage] = useState<Stage>('start');
  const [words, setWords] = useState<Affirmation | null>(null);
  const [save, setSave] = useState<GlobeSave | null>(null);
  const [motion, setMotion] = useState(false);
  const [flat, setFlat] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const globeRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDialogElement>(null);
  const viewRef = useRef<GlobeView | null>(null);
  const saveRef = useRef<GlobeSave | null>(null);
  const musicRef = useRef<ReturnType<typeof createMusic> | null>(null);
  const meterRef = useRef(createShakeMeter());
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const askedRef = useRef(false);
  const dragRef = useRef<{ x: number; y: number; startX: number; moved: boolean } | null>(null);
  const skipClickRef = useRef(false);

  useBrowserColor('#0b1530');

  const keep = useCallback((next: GlobeSave) => {
    saveRef.current = next;
    setSave(next);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      // The globe also works without storage.
    }
  }, []);

  useEffect(() => {
    let text: string | null = null;
    try { text = localStorage.getItem(SAVE_KEY); } catch { /* The globe also works without storage. */ }
    saveRef.current = readGlobe(text);
    setSave(saveRef.current);
    return () => {
      clearTimeout(timerRef.current);
      musicRef.current?.close();
      musicRef.current = null;
    };
  }, []);

  useEffect(() => {
    const [scene, canvas, area] = [sceneRef.current, canvasRef.current, globeRef.current];
    if (!scene || !canvas || !area) return;
    let closed = false;
    let observer: ResizeObserver | undefined;
    const onShow = () => viewRef.current?.show(!document.hidden);
    void Promise.all([import('./globe-view'), document.fonts.ready]).then(([{ createGlobe }]) => {
      if (closed) return;
      const view = createGlobe(canvas, 'Mel', getComputedStyle(scene).getPropertyValue('--font-cormorant') || 'serif');
      viewRef.current = view;
      observer = new ResizeObserver(() => view.resize(scene.clientWidth, scene.clientHeight, { x: area.offsetLeft, y: area.offsetTop, width: area.clientWidth, height: area.clientHeight }));
      observer.observe(scene);
      observer.observe(area);
      canvas.dataset.ready = 'true';
      document.addEventListener('visibilitychange', onShow);
    }).catch(() => { if (!closed) setFlat(true); });
    return () => {
      closed = true;
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onShow);
      viewRef.current?.close();
      viewRef.current = null;
    };
  }, []);

  /** The snow flies, the music plays, and new words come. */
  const letItSnow = useCallback((byItself: boolean) => {
    const old = saveRef.current;
    if (!old) return;
    if (byItself) {
      if (calm()) viewRef.current?.push(0, 0, 0.35);
      else viewRef.current?.shake();
    }
    if (old.sound) {
      try {
        musicRef.current ??= createMusic();
        musicRef.current.play();
      } catch {
        // The globe also works without music.
      }
    }
    clearTimeout(timerRef.current);
    setStage('snow');
    timerRef.current = setTimeout(() => {
      const result = nextAffirmation(saveRef.current ?? old, Math.random);
      keep(result.save);
      setWords(result.next);
      setStage('words');
      if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(18);
    }, WORDS_MS);
  }, [keep]);

  // Read the motion of the phone after she allows it.
  useEffect(() => {
    if (!motion) return;
    const apple = isApple();
    const onMotion = ({ acceleration, accelerationIncludingGravity }: DeviceMotionEvent) => {
      const view = viewRef.current;
      if (listRef.current?.open) return;
      if (accelerationIncludingGravity && !calm()) {
        const { x, y } = gravityOnScreen(accelerationIncludingGravity.x ?? 0, accelerationIncludingGravity.y ?? 0, apple, window.screen.orientation?.angle ?? 0);
        view?.tilt(-x * 1.4, (0.8 - y) * 0.9);
      }
      if (!acceleration) return;
      const [x, y] = [acceleration.x ?? 0, acceleration.y ?? 0];
      const strength = Math.hypot(x, y, acceleration.z ?? 0);
      if (strength > 6) view?.push(Math.sign(x) * (apple ? -1 : 1), Math.abs(y) / 20, Math.min(0.5, strength / 55) * (calm() ? 0.4 : 1));
      if (meterRef.current.add(strength, performance.now())) letItSnow(false);
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [motion, letItSnow]);

  async function tapGlobe() {
    if (!askedRef.current) {
      askedRef.current = true;
      // iOS permits sound and the question about motion only inside this tap.
      if (saveRef.current?.sound) try { (musicRef.current ??= createMusic()).ready(); } catch { /* The globe also works without music. */ }
      // The question covers the globe, so the snow waits for the answer.
      setMotion(await allowMotion());
    }
    letItSnow(true);
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    skipClickRef.current = false;
    if (!event.isPrimary) return;
    dragRef.current = { x: event.clientX, y: event.clientY, startX: event.clientX, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag) {
      if (event.pointerType === 'mouse' && !calm()) viewRef.current?.tilt((event.clientX / window.innerWidth - 0.5) * 1.2, (event.clientY / window.innerHeight - 0.5) * 0.8);
      return;
    }
    const change = event.clientX - drag.x;
    [drag.x, drag.y] = [event.clientX, event.clientY];
    if (Math.abs(event.clientX - drag.startX) > 8) drag.moved = true;
    if (!drag.moved) return;
    skipClickRef.current = true;
    const strength = Math.abs(change) * 2.2;
    if (strength > 5) viewRef.current?.push(Math.sign(change), 0.3, Math.min(0.42, strength / 90) * (calm() ? 0.4 : 1));
    if (meterRef.current.add(strength, performance.now())) letItSnow(false);
  }

  const isKept = Boolean(words && save?.kept.includes(words.id));
  const kept = save ? keptWords(save) : [];

  return (
    <div ref={sceneRef} className={styles.scene} data-stage={stage} data-flat={flat}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <div className={styles.bar} inert={listOpen}>
        <BackLink />
        <div>
          {kept.length > 0 && <button type="button" className={styles.keptButton} onClick={() => { setListOpen(true); listRef.current?.showModal(); }}><Heart weight="fill" aria-hidden="true" />{kept.length} kept</button>}
          <button
            type="button"
            className={styles.icon}
            aria-label={save?.sound === false ? 'Turn the music on' : 'Turn the music off'}
            onClick={() => {
              if (!save) return;
              if (save.sound) musicRef.current?.stop();
              keep({ ...save, sound: !save.sound });
            }}
          >
            {save?.sound === false ? <SpeakerSlash aria-hidden="true" /> : <SpeakerHigh aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className={styles.words} aria-live="polite">
        {stage === 'start' && <h1>Shake it, Mel</h1>}
        {stage === 'words' && words && (
          <figure key={words.id} data-long={words.text.length > 58}>
            <blockquote aria-label={words.text}>
              {words.text.split(' ').map((part, i) => <span key={i} aria-hidden="true" style={{ '--i': i } as CSSProperties}>{part} </span>)}
            </blockquote>
            <figcaption>{words.verse}</figcaption>
          </figure>
        )}
      </div>

      <button
        ref={globeRef}
        type="button"
        className={styles.globe}
        aria-label="Shake the snow globe"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerCancel={() => { dragRef.current = null; }}
        onClick={() => {
          if (!skipClickRef.current) void tapGlobe();
          skipClickRef.current = false;
        }}
      />

      <div className={styles.actions}>
        {stage === 'words' && words && save
          ? <button type="button" aria-pressed={isKept} onClick={() => keep(toggleKept(save, words.id))}><Heart weight={isKept ? 'fill' : 'regular'} aria-hidden="true" />{isKept ? 'Kept' : 'Keep this one'}</button>
          : stage === 'start' && <p>Tap the globe to wake the snow.</p>}
      </div>

      <dialog ref={listRef} className={styles.list} aria-label="The words I kept" onClose={() => setListOpen(false)} data-lenis-prevent>
        <header>
          <h2>Kept close</h2>
          <button type="button" className={styles.icon} aria-label="Close" onClick={() => listRef.current?.close()}><X aria-hidden="true" /></button>
        </header>
        {kept.length ? (
          <ul>
            {kept.map(({ id, text, verse }) => (
              <li key={id}>
                <p>{text}<small>{verse}</small></p>
                <button type="button" className={styles.icon} aria-label={`Let this one go: ${text}`} onClick={() => save && keep(toggleKept(save, id))}><Heart weight="fill" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        ) : <p className={styles.empty}>Shake the globe and keep the words that you love.</p>}
      </dialog>
    </div>
  );
}
