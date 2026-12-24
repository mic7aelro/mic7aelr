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
import { Walkout } from './Walkout';
import styles from './PackRip.module.css';

/** The torn edge at the top of the pack. The two pieces use the same line. */
const EDGE = (() => {
  const random = seededRandom(5);
  return Array.from({ length: 25 }, (_, i) => `${(i / 24) * 100}% ${15 + random() * 3.5}%`);
})();
const TOP_PIECE = `polygon(0 0, 100% 0, ${[...EDGE].reverse().join(', ')})`;
const LOWER_PIECE = `polygon(${EDGE.join(', ')}, 100% 100%, 0 100%)`;

/** The width of the photo file for the large card */
export const LARGE_FACE = 720;

/** A better rarity has a longer walk and a slower count. The numbers are seconds. */
const WALK: Record<string, { clue: number; walk: number; count: number }> = {
  pink: { clue: 0.6, walk: 1.2, count: 0.9 }, opal: { clue: 0.64, walk: 1.4, count: 1.1 }, dark: { clue: 0.7, walk: 1.6, count: 1.3 }, invincible: { clue: 0.78, walk: 1.9, count: 1.6 }, goat: { clue: 0.88, walk: 2.2, count: 1.9 },
};

const CONFETTI: Record<string, string[]> = { pink: ['#ff9fd0', '#c0478a', '#ffffff'], opal: ['#b7f5ec', '#7d6be0', '#e58ccb'], dark: ['#8f5bff', '#4b1d9e', '#d9c6ff'], invincible: ['#ff4d3d', '#ffb199', '#8e130c'], goat: ['#ffd76a', '#fff3cf', '#c98f1b'] };

const yearsText = ({ jetYears }: GridPlayer) => (jetYears.length === 1 ? `Jet in ${jetYears[0]}` : `Jet from ${jetYears[0]} to ${jetYears[jetYears.length - 1]}`);

/** A great answer comes out of a card pack. The player walks out of the tunnel, and then the card comes. A tap goes to the card. */
export function PackRip({ player, card, play, onClose }: {
  player: GridPlayer; card: Card; play: (sound: CrowdSound) => (() => void) | undefined; onClose: () => void;
}) {
  const { tier, share, overall } = card;
  const [shown, setShown] = useState(false);
  const [noPhoto, setNoPhoto] = useState(false);
  const photo = noPhoto ? null : faceOf(player, LARGE_FACE);
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const playRef = useRef(play);
  playRef.current = play;
  const clues = [GROUPS[player.group] ?? 'Jet', yearsText(player), ...(rankOf(tier.id) >= rankOf('dark') ? [`${shareText(share)} of fans`] : [])];
  const clueCount = clues.length;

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
      gsap.set(part('[data-part=pack], [data-part=flash], [data-part=walkout]'), { autoAlpha: 0 });
      celebrate();
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    const rare = rankOf(tier.id) - rankOf('pink');
    const { clue, walk, count } = WALK[tier.id] ?? WALK.pink;
    const beam = getComputedStyle(root).getPropertyValue('--shine').trim();
    const number = root.querySelector<HTMLElement>('[data-part=number]');
    const counter = { value: 70 };
    let told = 70;
    const showNumber = () => {
      const now = Math.floor(counter.value + 0.001);
      if (now === told || !number) return;
      told = now;
      number.textContent = String(now);
      playRef.current('tick');
    };
    const hit = (sound: CrowdSound, buzz: number) => () => { playRef.current(sound); navigator.vibrate?.(buzz); };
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
      .to(part('[data-part=lower]'), { y: '120vh', rotation: -9, duration: 0.6, ease: 'power2.in' }, 'rip+=0.36')

      // The tunnel is dark. Then the lamps go on, from the far end to the front.
      .set(part('[data-part=walkout]'), { autoAlpha: 1 }, 'rip+=0.42')
      .to(part('[data-part=flash]'), { opacity: 0, duration: 0.5, ease: 'power2.out' }, 'rip+=0.46')
      .to(part('[data-part=skip]'), { opacity: 0.85, duration: 0.4 }, 'rip+=0.9')
      .addLabel('lamps', 'rip+=0.75');
    part('[data-part=arch]').forEach((arch, i) => {
      timeline.to(arch, { keyframes: [{ opacity: 0.95, duration: 0.05 }, { opacity: 0.3, duration: 0.05 }, { opacity: 0.8 - i * 0.03, duration: 0.12 }] }, `lamps+=${i * 0.08}`);
      if (i % 3 === 0) timeline.call(hit('lamp', 18), undefined, `lamps+=${i * 0.08}`);
    });
    timeline
      .to(part('[data-part=end]'), { opacity: 0.5, duration: 0.8 }, 'lamps')
      .to(part('[data-part=floor]'), { opacity: 0.32, duration: 0.8 }, 'lamps')
      .to(part('[data-part=smoke]'), { opacity: 0.55, duration: 1.2 }, 'lamps')
      .fromTo(part('[data-part=smoke] i'), { x: -60 }, { x: 60, duration: 6, ease: 'sine.inOut', stagger: 0.3 }, 'lamps');
    // The clues hit one after the other. The lamps get weaker for a moment, like a heartbeat.
    part('[data-part=clue]').forEach((line, i) => {
      const at = `lamps+=${0.7 + i * clue}`;
      timeline
        .call(hit('lamp', 24), undefined, at)
        .fromTo(line, { opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1, duration: 0.17, ease: 'power3.in' }, at)
        .fromTo(part('[data-part=arch]'), { filter: 'brightness(1.7)' }, { filter: 'brightness(0.75)', duration: clue * 0.8, ease: 'power2.out' }, at)
        .to(line, { opacity: 0, scale: 0.93, duration: 0.15 }, `lamps+=${0.7 + (i + 1) * clue - 0.14}`);
    });
    timeline
      // Now the lamps take the color of the rarity, and the player walks out.
      .addLabel('turn', `lamps+=${0.8 + clueCount * clue}`)
      .call(hit('boom', 70), undefined, 'turn')
      .set(part('[data-part=walkout]'), { '--beam': beam }, 'turn')
      .fromTo(part('[data-part=arch]'), { filter: 'brightness(3)' }, { filter: 'brightness(1)', duration: 0.9, ease: 'power2.out' }, 'turn')
      .to(part('[data-part=end]'), { opacity: 1, scale: 1.5, duration: 0.5, ease: 'power2.out' }, 'turn')
      .to(part('[data-part=floor]'), { opacity: 0.62, duration: 0.5 }, 'turn')
      .fromTo(part('[data-part=tier]'), { opacity: 0, scale: 2.1 }, { opacity: 1, scale: 1, duration: 0.24, ease: 'power3.in' }, 'turn+=0.05')
      .fromTo(part('[data-part=player]'), { opacity: 0, scale: 0.3, filter: 'brightness(0)' }, { opacity: 1, duration: 0.35 }, 'turn+=0.1')
      .to(part('[data-part=player]'), { scale: 1, duration: walk, ease: 'power1.in' }, 'turn+=0.1')
      // Each step moves the player a little.
      .fromTo(part('[data-part=player]'), { y: 0 }, { keyframes: Array.from({ length: 8 }, (_, i) => ({ y: i % 2 ? 0 : -9 - i, x: i === 7 ? 0 : (i % 4 < 2 ? 1 : -1) * (3 + i * 0.6) })), duration: walk, ease: 'sine.inOut' }, 'turn+=0.1')
      .addLabel('front', `turn+=${0.1 + walk}`)
      // The player stops, and the light falls on the face.
      .call(hit('lamp', 50), undefined, 'front')
      .to(part('[data-part=player]'), { filter: 'brightness(1.06)', duration: 0.32, ease: 'power2.out' }, 'front')
      .to(part('[data-part=number]'), { opacity: 1, duration: 0.15 }, `front-=${count * 0.45}`);
    timeline.addLabel('count', `front-=${count * 0.45}`);
    const small = overall === 100 ? 0.8 : 1;
    if (overall === 100) {
      // A GOAT stops at 99 first.
      timeline
        .to(counter, { value: 99, duration: count * 0.62, ease: 'power2.out', onUpdate: showNumber }, 'count')
        .to(part('[data-part=number]'), { keyframes: Array.from({ length: 9 }, (_, i) => ({ x: i === 8 ? 0 : (i % 2 ? 1 : -1) * (2 + i) })), duration: 0.8, ease: 'none' }, `count+=${count * 0.62}`)
        .addLabel('counted', `count+=${count * 0.62 + 0.8}`)
        .call(() => { counter.value = 100; showNumber(); hit('boom', 120)(); }, undefined, 'counted')
        .fromTo(part('[data-part=arch]'), { filter: 'brightness(3)' }, { filter: 'brightness(1)', duration: 0.8, ease: 'power2.out', immediateRender: false }, 'counted');
    } else {
      timeline
        .to(counter, { value: overall, duration: count, ease: 'power3.out', onUpdate: showNumber }, 'count')
        .addLabel('counted', `count+=${count}`);
    }
    timeline
      .fromTo(part('[data-part=number]'), { scale: small * 1.6 }, { scale: small, duration: 0.3, ease: 'power3.in', immediateRender: false }, 'counted')
      .addLabel('card', `counted+=${0.7 + rare * 0.12}`)
      // The second flash has the color of the rarity.
      .set(part('[data-part=flash]'), { '--flash': beam }, 'card-=0.22')
      .to(part('[data-part=flash]'), { opacity: 1, duration: 0.2, ease: 'power2.in' }, 'card-=0.2')
      .set(part('[data-part=walkout]'), { autoAlpha: 0 }, 'card')
      .set(part('[data-part=card]'), { autoAlpha: 1 }, 'card')
      .set(part('[data-part=glow]'), { opacity: 0 }, 'card')
      .call(celebrate, undefined, 'card')
      .to(part('[data-part=flash]'), { opacity: 0, duration: 0.7, ease: 'power2.out' }, 'card+=0.02')
      .to(part('[data-part=card]'), { rotationY: 1080, scale: 1, duration: 1.35, ease: 'power3.out' }, 'card')
      .to(part('[data-part=rays]'), { autoAlpha: 1, scale: 1, duration: 0.9, ease: 'power2.out' }, 'card+=0.05')
      .call(party, undefined, 'card+=0.7')
      .from(part('[data-part=words] > *'), { opacity: 0, y: 24, duration: 0.45, stagger: 0.09, ease: 'power3.out' }, 'card+=0.75')
      .call(() => { for (let i = 1; i <= rare; i += 1) timers.push(setTimeout(party, i * 650)); }, undefined, 'card+=0.8');
    return () => {
      // React can start this effect again, so put every part back.
      timeline.revert();
      stopRise?.();
      timers.forEach(clearTimeout);
    };
  }, [tier, overall, clueCount]);

  useEffect(() => { if (shown) buttonRef.current?.focus({ preventScroll: true }); }, [shown]);

  /** Go to the last moment. The skipped steps must still show the card. */
  function skip() {
    const timeline = timelineRef.current;
    if (!timeline || shown) return;
    timeline.seek('card-=0.01', true).play();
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
      <Walkout clues={clues} tier={tier.name} photo={photo} onPhotoError={() => setNoPhoto(true)} />
      <div className={styles.flash} data-part="flash" aria-hidden="true" />
    </div>
  );
}
