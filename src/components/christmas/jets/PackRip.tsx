'use client';

import gsap from 'gsap';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { faceOf } from '@/lib/jets-faces';
import { GROUPS, type GridPlayer } from '@/lib/jets-grid';
import { rankOf, shareText, type Card } from '@/lib/jets-rarity';
import { seededRandom } from '@/lib/paper-tear';
import { throwConfetti } from '../unwrap-effects';
import { Logo } from './Logo';
import { SHAKE_SECONDS, type CrowdSound } from './crowd';
import styles from './PackRip.module.css';

/** The torn edge at the top of the pack. The two pieces use the same line. */
const EDGE = (() => {
  const random = seededRandom(5);
  return Array.from({ length: 25 }, (_, i) => `${(i / 24) * 100}% ${15 + random() * 3.5}%`);
})();
const TOP_PIECE = `polygon(0 0, 100% 0, ${[...EDGE].reverse().join(', ')})`;
const LOWER_PIECE = `polygon(${EDGE.join(', ')}, 100% 100%, 0 100%)`;

const CONFETTI: Record<string, string[]> = { dark: ['#8f5bff', '#4b1d9e', '#d9c6ff'], invincible: ['#ff4d3d', '#ffb199', '#8e130c'], goat: ['#ffd76a', '#fff3cf', '#c98f1b'] };

const yearsText = ({ jetYears }: GridPlayer) => (jetYears.length === 1 ? `Jet in ${jetYears[0]}` : `Jet from ${jetYears[0]} to ${jetYears[jetYears.length - 1]}`);

/** A rare answer comes out of a card pack. A tap goes to the end of the animation. */
export function PackRip({ player, card, play, onClose }: {
  player: GridPlayer; card: Card; play: (sound: CrowdSound) => (() => void) | undefined; onClose: () => void;
}) {
  const { tier, share, overall } = card;
  const [shown, setShown] = useState(false);
  const [noPhoto, setNoPhoto] = useState(false);
  const photo = noPhoto ? null : faceOf(player, 720);
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const playRef = useRef(play);
  playRef.current = play;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.focus({ preventScroll: true });
    const part = gsap.utils.selector(root);
    let stopRise: (() => void) | undefined;
    const celebrate = () => {
      stopRise?.();
      setShown(true);
      playRef.current('reveal');
      playRef.current('roar');
      navigator.vibrate?.([30, 40, 90]);
    };
    const party = () => { if (cardRef.current) throwConfetti(cardRef.current.getBoundingClientRect(), CONFETTI[tier.id]); };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(part('[data-part=pack], [data-part=flash]'), { autoAlpha: 0 });
      celebrate();
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    const rare = rankOf(tier.id) - rankOf('dark');
    const timeline = gsap.timeline();
    timelineRef.current = timeline;
    timeline
      .set(part('[data-part=card]'), { autoAlpha: 0, scale: 0.72, rotationY: 180 })
      .set(part('[data-part=rays]'), { autoAlpha: 0, scale: 0.3 })
      .call(() => { stopRise = playRef.current('rise'); }, undefined, 0.02)
      .from(part('[data-part=pack]'), { y: '90vh', rotation: -14, duration: 0.55, ease: 'back.out(1.3)' }, 0)
      .to(part('[data-part=glow]'), { opacity: 1, scale: 1.25, duration: SHAKE_SECONDS - 0.4, ease: 'power2.in' }, 0.4)
      // The pack shakes harder each time.
      .to(part('[data-part=pack]'), {
        keyframes: Array.from({ length: 16 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (1 + i * 0.75), rotation: (i % 2 ? 1 : -1) * (0.3 + i * 0.22) })),
        duration: SHAKE_SECONDS - 0.6, ease: 'none',
      }, 0.55)
      .addLabel('rip', SHAKE_SECONDS)
      .call(() => { playRef.current('rip'); navigator.vibrate?.(40); }, undefined, 'rip')
      .to(part('[data-part=top]'), { x: '70%', y: '-120%', rotation: 38, duration: 0.55, ease: 'power2.in' }, 'rip')
      .to(part('[data-part=flash]'), { opacity: 1, duration: 0.28, ease: 'power2.in' }, 'rip+=0.12')
      .set(part('[data-part=card]'), { autoAlpha: 1 }, 'rip+=0.4')
      .call(celebrate, undefined, 'rip+=0.4')
      .to(part('[data-part=lower]'), { y: '120vh', rotation: -9, duration: 0.6, ease: 'power2.in' }, 'rip+=0.36')
      .to(part('[data-part=flash]'), { opacity: 0, duration: 0.7, ease: 'power2.out' }, 'rip+=0.42')
      .to(part('[data-part=card]'), { rotationY: 1080, scale: 1, duration: 1.35, ease: 'power3.out' }, 'rip+=0.4')
      .to(part('[data-part=rays]'), { autoAlpha: 1, scale: 1, duration: 0.9, ease: 'power2.out' }, 'rip+=0.45')
      .call(party, undefined, 'rip+=1.1')
      .from(part('[data-part=words] > *'), { opacity: 0, y: 24, duration: 0.45, stagger: 0.09, ease: 'power3.out' }, 'rip+=1.15')
      .call(() => { for (let i = 1; i <= rare; i += 1) timers.push(setTimeout(party, i * 650)); }, undefined, 'rip+=1.2');
    return () => {
      // React can start this effect again, so put every part back.
      timeline.revert();
      stopRise?.();
      timers.forEach(clearTimeout);
    };
  }, [tier]);

  useEffect(() => { if (shown) buttonRef.current?.focus({ preventScroll: true }); }, [shown]);

  /** Go to the last moment. The skipped steps must still show the card. */
  function skip() {
    const timeline = timelineRef.current;
    if (!timeline || shown) return;
    timeline.seek('rip+=0.39', true).play();
  }

  const last = player.name.split(' ').slice(1).join(' ') || player.name;
  return (
    <div
      ref={rootRef}
      className={`${styles.stage} ${styles[tier.id]}`}
      role="dialog"
      aria-modal="true"
      aria-label={shown ? `${tier.name}: ${player.name}, ${overall} overall` : 'A card pack opens'}
      tabIndex={-1}
      onPointerDown={skip}
      onKeyDown={(event) => { if (event.key === 'Escape') { if (shown) onClose(); else skip(); } }}
    >
      <div className={styles.rays} data-part="rays" aria-hidden="true" />
      <div className={styles.middle}>
        <div className={styles.pack} data-part="pack" aria-hidden="true">
          <div className={styles.glow} data-part="glow" />
          <div className={styles.foil} data-part="lower" style={{ clipPath: LOWER_PIECE }}><Logo team="NYJ" /></div>
          <div className={styles.foil} data-part="top" style={{ clipPath: TOP_PIECE }} />
        </div>
        <div ref={cardRef} className={styles.card} data-part="card">
          <div className={styles.face} data-photo={Boolean(photo)}>
            <p className={styles.rating}><b>{overall}</b><span>{tier.name}</span></p>
            {photo ? <img className={styles.photo} src={photo} alt="" referrerPolicy="no-referrer" onError={() => setNoPhoto(true)} /> : <Logo team="NYJ" />}
            <h2 style={{ '--letters': Math.max(6, last.length) } as CSSProperties}><span>{last === player.name ? '' : player.name.split(' ')[0]}</span>{last}</h2>
            <p className={styles.facts}>{GROUPS[player.group] ?? 'Jet'}<br />{yearsText(player)}</p>
          </div>
          <div className={styles.reverse} aria-hidden="true"><Logo team="NYJ" /></div>
        </div>
      </div>
      <div className={styles.words} data-part="words" inert={!shown}>
        <h3>{overall} overall</h3>
        <p>{shareText(share)} of fans would think of this answer. You get {overall} points.</p>
        <button ref={buttonRef} type="button" onClick={onClose}>Put it in my grid</button>
      </div>
      <div className={styles.flash} data-part="flash" aria-hidden="true" />
    </div>
  );
}
