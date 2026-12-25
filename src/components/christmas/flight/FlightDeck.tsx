'use client';

import {
  CaretLeft, CaretRight, DeviceRotate, LockSimple, MusicNotes, Pause, Star, Trophy,
} from '@phosphor-icons/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react';
import { CEREMONY_MESSAGE, FLIGHT_MESSAGES } from '@/data/christmas';
import { AREA, CAMPAIGNS, LEVELS_PER_SECTOR, LEVEL_COUNT, createLevel, goalText, type CampaignId } from '@/lib/flight/levels';
import {
  AWARDS, GIANT_MISSIONS, MAX_RANK, SHIPS, UPGRADES, buyUpgrade, campaignOf, finishLevel, hasAward, hasEveryAward, newSave, openShips, parseSave,
  upgradeCost, type FlightSave,
} from '@/lib/flight/save';
import { songsForMenu, songsForMission, type Song } from '@/lib/flight/playlist';
import { LOW_HEIGHT, altitudeOf, createFlight, flightResult, isLow, stepFlight, type FlightResult, type FlightState } from '@/lib/flight/sim';
import { createTiltFilter, findTurn, poseFromGravity, readGravity, steerFromPose, type Gravity, type TiltPose } from '@/lib/flight/tilt';
import { BackLink } from '../BackLink';
import { useBrowserColor } from '../useBrowserColor';
import { createSound, type Sound } from './sound';
import { useMusic } from './useMusic';
import { OUTRO_SECONDS, createFlightView, type FlightView } from './view';
import styles from './FlightDeck.module.css';

type Screen = 'hangar' | 'missions' | 'upgrades' | 'options' | 'ready' | 'count' | 'flying' | 'paused' | 'result' | 'trophies' | 'ceremony';

const SAVE_KEY = 'flight-deck';
/** The longest step of the rules, in seconds */
const STEP = 1 / 60;
const COUNT_SECONDS = 3;

interface Hud {
  hull: number;
  score: number;
  missiles: number;
  seconds: number;
  boss: number | null;
  /** True when the ship is too near to the water */
  low: boolean;
  /** True after the mission ends. The screen then shows only the scene. */
  done: boolean;
}

type OrientationWithPermission = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

async function allowTilt(): Promise<boolean> {
  if (typeof DeviceOrientationEvent === 'undefined') return false;
  const event = DeviceOrientationEvent as OrientationWithPermission;
  if (typeof event.requestPermission !== 'function') return true;
  try {
    return (await event.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/** A full screen can stay sideways while the pilot tilts the phone. */
async function lockScreen(root: HTMLElement) {
  try {
    if (!document.fullscreenElement) await root.requestFullscreen?.({ navigationUI: 'hide' });
    const orientation = window.screen.orientation as ScreenOrientation & { lock?: (type: string) => Promise<void> };
    await orientation.lock?.('landscape');
  } catch {
    // iPhone and desktop browsers do not permit this. The game still works.
  }
}

const readScreenAngle = () => window.screen.orientation?.angle ?? 0;

function readHud(state: FlightState): Hud {
  const boss = state.entities.find(({ kind }) => kind === 'boss');
  return {
    hull: Math.ceil((state.player.hull / state.player.maxHull) * 100),
    score: state.score,
    missiles: state.player.missiles,
    seconds: Math.max(0, Math.ceil(state.level.duration - state.time)),
    boss: boss ? Math.ceil((boss.health / boss.maxHealth) * 100) : null,
    low: isLow(state),
    done: state.status !== 'flying',
  };
}

/** The lowest and the highest place of the ship on the altitude gauge */
const gaugeRange = (water: number | null) => ({ bottom: water ?? AREA.bottom, top: AREA.top });

const sameHud = (a: Hud | null, b: Hud) => a !== null && (Object.keys(b) as (keyof Hud)[]).every((key) => a[key] === b[key]);

export function FlightDeck() {
  const [screen, setScreen] = useState<Screen>('hangar');
  const [save, setSave] = useState<FlightSave>(newSave);
  /** False until the page has read the saved game */
  const [loaded, setLoaded] = useState(false);
  const [mission, setMission] = useState(1);
  const [count, setCount] = useState(COUNT_SECONDS);
  const [hud, setHud] = useState<Hud | null>(null);
  const [result, setResult] = useState<FlightResult | null>(null);
  /** The award that the pilot won in the last mission */
  const [newAward, setNewAward] = useState<string | null>(null);
  /** The steps of the ceremony: the walk, the words and the reward */
  const [ceremonyStep, setCeremonyStep] = useState<'walk' | 'words' | 'reward'>('walk');
  const [notice, setNotice] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [canLock, setCanLock] = useState(false);
  const campaign: CampaignId = campaignOf(save.ship);
  const inMission = screen === 'count' || screen === 'flying' || screen === 'paused';
  const { sector } = createLevel(campaign, mission);
  const chooseSongs = useCallback(
    (all: Song[]) => (inMission ? songsForMission(all, save.ship, sector) : songsForMenu(all)),
    [inMission, save.ship, sector],
  );
  const music = useMusic(chooseSongs, save.music);
  const nextMission = save.unlocked[campaign];

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<FlightView | null>(null);
  const soundRef = useRef<Sound | null>(null);
  const flightRef = useRef<FlightState | null>(null);
  const screenRef = useRef<Screen>('hangar');
  const saveRef = useRef(save);
  const lossesRef = useRef<Record<string, number>>({});
  /** The newest reading of the sensor, and the smooth one that steers */
  const rawTiltRef = useRef<Gravity | null>(null);
  const tiltRef = useRef<Gravity | null>(null);
  /** The pose that the pilot chose with Start. The ship flies straight in this pose. */
  const centerRef = useRef<{ pose: TiltPose; turn: number; screenAngle: number } | null>(null);
  /** The rotation of the picture that gravity showed last */
  const turnRef = useRef<number | null>(null);
  const pressRef = useRef<{ id: number; startX: number; startY: number; x: number; y: number } | null>(null);
  const ceremonyRef = useRef<{ start: number; gift: number | null }>({ start: 0, gift: null });
  const keysRef = useRef(new Set<string>());
  const missileRef = useRef(false);
  const gaugeRef = useRef<HTMLDivElement>(null);
  const feetRef = useRef<HTMLElement>(null);
  const endRef = useRef<(state: FlightState) => void>(() => {});

  useBrowserColor('#071526');

  const go = useCallback((next: Screen) => {
    screenRef.current = next;
    setScreen(next);
  }, []);

  const store = useCallback((next: FlightSave) => {
    saveRef.current = next;
    setSave(next);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      // The game still works without storage.
    }
  }, []);

  // The page must read the saved game before the first tap. If not, a tap starts mission 1 or writes over the progress.
  useLayoutEffect(() => {
    let text: string | null = null;
    try {
      text = localStorage.getItem(SAVE_KEY);
    } catch {
      // The browser blocks storage. Start a new game.
    }
    // Android can turn the screen when the page asks. iPhone cannot.
    setCanLock(Boolean(document.fullscreenEnabled) && 'lock' in (window.screen.orientation ?? {}) && window.matchMedia('(pointer: coarse)').matches);
    const saved = parseSave(text);
    saveRef.current = saved;
    // The server cannot read the saved game, so the page reads it after the first draw.
    setSave(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    endRef.current = (state) => {
      const next = flightResult(state);
      const { campaign: flown, number } = state.level;
      const key = `${flown}-${number}`;
      lossesRef.current[key] = next.won ? 0 : (lossesRef.current[key] ?? 0) + 1;
      const before = saveRef.current;
      store(finishLevel(before, flown, number, next.stars, next.credits));
      setNewAward(AWARDS.find(({ ship }) => !hasAward(before, ship) && hasAward(saveRef.current, ship))?.name ?? null);
      setResult(next);
      go('result');
      soundRef.current?.setEngine(0);
      if (next.won) soundRef.current?.play('win');
    };
  }, [go, store]);

  // The picture and the clock
  useEffect(() => {
    const [canvas, root] = [canvasRef.current, rootRef.current];
    if (!canvas || !root) return;
    let view: FlightView;
    try {
      view = createFlightView(canvas);
    } catch {
      setFailed(true);
      return;
    }
    viewRef.current = view;
    const observer = new ResizeObserver(() => view.resize(root.clientWidth, root.clientHeight));
    observer.observe(root);

    let frame = 0;
    let last = performance.now();
    const smooth = createTiltFilter();
    let hudWait = 0;
    let endWait = 0;
    let lowWait = 0;

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (rawTiltRef.current) {
        tiltRef.current = smooth(rawTiltRef.current, dt);
        if (screenRef.current !== 'flying') turnRef.current = findTurn(tiltRef.current, readScreenAngle()) ?? turnRef.current;
      }
      const state = flightRef.current;
      const current = screenRef.current;
      if (current === 'trophies') {
        view.drawTrophies(now / 1000, dt, AWARDS.flatMap(({ ship }) => (hasAward(saveRef.current, ship) ? [ship] : [])));
        return;
      }
      if (current === 'ceremony') {
        const { start, gift } = ceremonyRef.current;
        view.drawCeremony(Math.max(0, now - start) / 1000, dt, gift === null ? null : Math.max(0, now - gift) / 1000);
        return;
      }
      view.setShip(saveRef.current.ship);
      if (!state || ['hangar', 'missions', 'upgrades', 'options'].includes(current)) {
        // The hangar shows the world of the next mission.
        const flown = campaignOf(saveRef.current.ship);
        view.setWorld(CAMPAIGNS[flown].sectors[Math.floor((saveRef.current.unlocked[flown] - 1) / LEVELS_PER_SECTOR)].id);
        view.drawHangar(now / 1000, dt);
        return;
      }

      if (current === 'flying') {
        const input = readInput();
        const events: FlightState['events'] = [];
        // Each picture moves the game by the exact time that passed. A fixed step makes the ship jump.
        const steps = Math.max(1, Math.ceil(dt / STEP - 0.25));
        for (let i = 0; i < steps; i += 1) {
          state.events = [];
          stepFlight(state, { ...input, missile: missileRef.current }, dt / steps);
          missileRef.current = false;
          events.push(...state.events);
        }
        state.events = events;
        const sound = soundRef.current;
        for (const event of events) {
          if (event.type === 'explode') sound?.play(event.size > 2.5 ? 'boom' : 'explode');
          else if (event.type !== 'hit') sound?.play(event.type);
          if (event.type === 'hurt') navigator.vibrate?.(60);
        }
        // The gauge moves in each picture, so it does not wait for React.
        const { bottom, top } = gaugeRange(state.level.water);
        gaugeRef.current?.style.setProperty('--at', String((state.player.y - bottom) / (top - bottom)));
        if (feetRef.current) feetRef.current.textContent = `${altitudeOf(state)} ft`;
        lowWait = isLow(state) ? lowWait - dt : 0;
        if (lowWait < 0) {
          lowWait = 0.42;
          sound?.play('low');
          navigator.vibrate?.(30);
        }
        hudWait -= dt;
        if (hudWait <= 0) {
          hudWait = 0.1;
          if (state.status === 'flying') sound?.setEngine(0.7, Math.min(1, Math.hypot(state.player.vx, state.player.vy) / 14));
          const next = readHud(state);
          setHud((old) => (sameHud(old, next) ? old : next));
        }
        // Show the last explosion or the jump before the result.
        if (state.status === 'flying') endWait = OUTRO_SECONDS;
        else if (state.status === 'lost') endWait = Math.min(endWait, 1.4) - dt;
        else {
          if (endWait === OUTRO_SECONDS) sound?.play(state.level.campaign === 'space' ? 'jump' : 'climb');
          endWait -= dt;
        }
        if (state.status !== 'flying' && endWait <= 0) endRef.current(state);
      }
      const waiting = (current === 'ready' || current === 'count') && state.time === 0;
      if (waiting && current === 'count') {
        // The ship leans with the phone, so the pilot can feel the center before the flight.
        const { x, y } = readInput();
        state.player.vx = x * 4;
        state.player.vy = y * 3;
      }
      const still = current === 'paused' || (current === 'count' && state.time > 0);
      view.drawFlight(state, still ? 0 : dt, waiting);
      state.events = [];
    };
    frame = requestAnimationFrame(loop);

    function readInput() {
      const { steering, invert } = saveRef.current;
      const keys = keysRef.current;
      const press = pressRef.current;
      let [x, y] = [0, 0];
      const [tilt, center] = [tiltRef.current, centerRef.current];
      if (steering === 'tilt' && tilt && center) ({ x, y } = steerFromPose(poseFromGravity(tilt, center.turn), center.pose, invert));
      else if (press) {
        x = (press.x - press.startX) / 64;
        y = ((press.startY - press.y) / 64) * (invert ? -1 : 1);
      }
      x += Number(keys.has('ArrowRight') || keys.has('d')) - Number(keys.has('ArrowLeft') || keys.has('a'));
      y += Number(keys.has('ArrowUp') || keys.has('w')) - Number(keys.has('ArrowDown') || keys.has('s'));
      return { x, y, fire: Boolean(press) || keys.has(' '), missile: false };
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      view.dispose();
      viewRef.current = null;
      soundRef.current?.close();
      soundRef.current = null;
    };
  }, []);

  // Tilt, keys and leaving the page
  useEffect(() => {
    const onTilt = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null) return;
      rawTiltRef.current = readGravity(beta, gamma);
    };
    const onKey = (event: KeyboardEvent) => {
      if (screenRef.current !== 'flying') return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (event.type === 'keyup') keysRef.current.delete(key);
      else {
        keysRef.current.add(key);
        if (key === 'm' && !event.repeat) missileRef.current = true;
        if (key === 'Escape') go('paused');
      }
      if (key === ' ' || key.startsWith('Arrow')) event.preventDefault();
    };
    const onHide = () => {
      keysRef.current.clear();
      pressRef.current = null;
      if (document.hidden && (screenRef.current === 'flying' || screenRef.current === 'count')) go('paused');
    };
    const upright = window.matchMedia('(max-aspect-ratio: 1 / 1)');
    const onTurn = () => {
      if (upright.matches && (screenRef.current === 'flying' || screenRef.current === 'count')) go('paused');
    };
    // If the screen turns during a flight, the center is wrong. The pilot must set it again.
    const onScreenAngle = () => {
      turnRef.current = null;
      const center = centerRef.current;
      if (!center || center.screenAngle === readScreenAngle()) return;
      if (screenRef.current === 'flying' || screenRef.current === 'count') go('paused');
    };
    upright.addEventListener('change', onTurn);
    window.screen.orientation?.addEventListener('change', onScreenAngle);
    window.addEventListener('deviceorientation', onTilt);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('deviceorientation', onTilt);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      document.removeEventListener('visibilitychange', onHide);
      upright.removeEventListener('change', onTurn);
      window.screen.orientation?.removeEventListener('change', onScreenAngle);
    };
  }, [go]);

  // Count down.
  useEffect(() => {
    if (screen !== 'count') return;
    if (count === 0) {
      soundRef.current?.setEngine(0.7);
      go('flying');
      return;
    }
    soundRef.current?.play('count');
    const timer = setTimeout(() => setCount(count - 1), 750);
    return () => clearTimeout(timer);
  }, [count, go, screen]);

  // Keep the screen on during a flight.
  useEffect(() => {
    if (screen !== 'flying') return;
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    navigator.wakeLock?.request('screen').then((next) => {
      if (gone) void next.release();
      else lock = next;
    }).catch(() => {});
    return () => {
      gone = true;
      soundRef.current?.setEngine(0);
      void lock?.release().catch(() => {});
    };
  }, [screen]);

  // The words come after the walk to the stage.
  useEffect(() => {
    if (screen !== 'ceremony' || ceremonyStep !== 'walk') return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => setCeremonyStep('words'), calm ? 1200 : 10500);
    return () => clearTimeout(timer);
  }, [ceremonyStep, screen]);

  /** Start a mission. Without a number, this is the next mission of the saved game. */
  async function start(chosen?: number) {
    // These calls must start in the tap, or the browser refuses them.
    soundRef.current ??= createSound();
    soundRef.current.resume();
    soundRef.current.setOn(saveRef.current.sound);
    soundRef.current.setShip(saveRef.current.ship);
    const flown = campaignOf(saveRef.current.ship);
    const number = chosen ?? saveRef.current.unlocked[flown];
    const level = createLevel(flown, number);
    const tilt = saveRef.current.steering === 'tilt' ? allowTilt() : Promise.resolve(true);
    if (rootRef.current) void lockScreen(rootRef.current);
    const allowed = await tilt;
    // Wait for the first reading of the sensor.
    if (allowed && saveRef.current.steering === 'tilt' && !rawTiltRef.current) await new Promise((done) => setTimeout(done, 350));
    const noTilt = saveRef.current.steering === 'tilt' && !rawTiltRef.current;
    setNotice(noTilt ? 'Tilt is not available here. Drag to steer.' : null);

    setMission(number);
    viewRef.current?.begin(level);
    flightRef.current = createFlight(level, saveRef.current, lossesRef.current[`${flown}-${number}`]);
    setHud(readHud(flightRef.current));
    missileRef.current = false;
    pressRef.current = null;
    centerRef.current = null;
    if (saveRef.current.steering === 'tilt' && !noTilt) go('ready');
    else countDown();
  }

  /** The way the pilot holds the phone now becomes the center of the control stick. */
  function countDown() {
    const screenAngle = readScreenAngle();
    const tilt = saveRef.current.steering === 'tilt' ? tiltRef.current ?? rawTiltRef.current : null;
    const turn = turnRef.current ?? screenAngle;
    centerRef.current = tilt && { pose: poseFromGravity(tilt, turn), turn, screenAngle };
    setCount(COUNT_SECONDS);
    go('count');
  }

  function leave() {
    flightRef.current = null;
    go('hangar');
  }

  function turnShip(step: number) {
    const saved = saveRef.current;
    const ships = openShips(saved);
    const index = ships.findIndex(({ id }) => id === saved.ship);
    const next = ships[(index + step + ships.length) % ships.length];
    store({ ...saved, ship: next.id });
  }

  function startCeremony() {
    // The picture needs a moment to build the hall, so the walk starts a little later.
    ceremonyRef.current = { start: performance.now() + 900, gift: null };
    setCeremonyStep('walk');
    flightRef.current = null;
    music.restart();
    go('ceremony');
  }

  function openReward() {
    ceremonyRef.current.gift = performance.now();
    setCeremonyStep('reward');
    store({ ...saveRef.current, ceremony: true });
    soundRef.current?.play('win');
  }

  function onPress(event: PointerEvent<HTMLDivElement>) {
    if (screen !== 'flying' || pressRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pressRef.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY };
  }

  function onDrag(event: PointerEvent<HTMLDivElement>) {
    const press = pressRef.current;
    if (press?.id !== event.pointerId) return;
    press.x = event.clientX;
    press.y = event.clientY;
  }

  function onRelease(event: PointerEvent<HTMLDivElement>) {
    if (pressRef.current?.id === event.pointerId) pressRef.current = null;
  }

  const ship = SHIPS.find(({ id }) => id === save.ship) ?? SHIPS[0];
  const level = createLevel(campaign, mission);
  const inFlight = screen === 'flying' || screen === 'count';
  const award = AWARDS.find(({ ship: id }) => id === save.ship);
  const canContinue = Boolean(result?.won) && mission < LEVEL_COUNT;

  if (failed) {
    return <div className={styles.deck}><p className={styles.failed}>This browser cannot show 3D. Open the page in Chrome or Safari.</p></div>;
  }

  return (
    <div ref={rootRef} className={styles.deck} data-screen={screen}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

      {/* CSS shows this message only when the screen is taller than it is wide. */}
      <div className={styles.turn} role="alert">
        <DeviceRotate aria-hidden="true" />
        <h2>Turn your phone sideways</h2>
        <p>The game works only on a wide screen.</p>
        {canLock && <button type="button" className={styles.secondary} onClick={() => rootRef.current && void lockScreen(rootRef.current)}>Turn it for me</button>}
        <BackLink />
      </div>

      {screen === 'hangar' && (
        <div className={styles.hangar}>
          <header className={styles.title}>
            <BackLink className={styles.home} />
            <h1>Dad&rsquo;s Flight Deck</h1>
            {loaded && <p>{save.credits.toLocaleString('en-US')} credits</p>}
          </header>
          <div className={styles.controls}>
            <div className={styles.shipRow}>
              <button type="button" className={styles.iconButton} onClick={() => turnShip(-1)} aria-label="Previous ship"><CaretLeft /></button>
              <div aria-live="polite">
                <h2>{ship.name}</h2>
                <p>{CAMPAIGNS[campaign].sectors[Math.floor((nextMission - 1) / LEVELS_PER_SECTOR)].name}</p>
              </div>
              <button type="button" className={styles.iconButton} onClick={() => turnShip(1)} aria-label="Next ship"><CaretRight /></button>
            </div>
            <button type="button" className={styles.primary} onClick={() => void start()}>{loaded ? `Fly mission ${nextMission}` : 'Fly'}</button>
            <nav className={styles.links} aria-label="Flight deck">
              <button type="button" onClick={() => go('missions')}>Missions</button>
              <button type="button" onClick={() => go('upgrades')}>Upgrades</button>
              <button type="button" onClick={() => go('trophies')}>Trophies</button>
              <button type="button" onClick={() => go('options')}>Options</button>
            </nav>
          </div>
        </div>
      )}

      {screen === 'missions' && (
        <Panel title={`Missions for the ${ship.name}`} onClose={() => go('hangar')}>
          {CAMPAIGNS[campaign].sectors.map((sector, index) => (
            <section key={sector.id} className={styles.sector}>
              <h3>{sector.name}</h3>
              <ol>
                {Array.from({ length: LEVELS_PER_SECTOR }, (_, i) => index * LEVELS_PER_SECTOR + i + 1).map((number) => {
                  const stars = save.stars[campaign][number] ?? 0;
                  const open = number <= nextMission;
                  return (
                    <li key={number}>
                      <button
                        type="button"
                        disabled={!open}
                        onClick={() => void start(number)}
                        aria-label={`Mission ${number}. ${goalText(createLevel(campaign, number))}. ${open ? `${stars} of 3 stars` : 'Locked'}`}
                      >
                        {number}
                        <span aria-hidden="true">{open ? <Stars count={stars} /> : <LockSimple />}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </Panel>
      )}

      {screen === 'upgrades' && (
        <Panel title="Upgrades" onClose={() => go('hangar')}>
          <p className={styles.panelText}>You have {save.credits.toLocaleString('en-US')} credits. Upgrades work on every ship.</p>
          <ul className={styles.upgrades}>
            {UPGRADES.map(({ id, name, effect }) => {
              const rank = save.ranks[id];
              const cost = upgradeCost(rank);
              return (
                <li key={id}>
                  <div>
                    <h3>{name}</h3>
                    <p>{effect}. Rank {rank} of {MAX_RANK}</p>
                  </div>
                  <button
                    type="button"
                    className={styles.buy}
                    disabled={rank >= MAX_RANK || save.credits < cost}
                    onClick={() => store(buyUpgrade(save, id))}
                    aria-label={rank >= MAX_RANK ? `${name} is complete` : `Buy ${name} for ${cost} credits`}
                  >
                    {rank >= MAX_RANK ? 'Full' : cost}
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      {screen === 'trophies' && (
        <div className={styles.trophies}>
          <header>
            <button type="button" className={styles.iconButton} onClick={() => go('hangar')} aria-label="Back to the hangar"><CaretLeft /></button>
            <h2>Trophy case</h2>
            {hasEveryAward(save)
              ? <button type="button" className={styles.buy} onClick={startCeremony}>{save.ceremony ? 'Watch the ceremony' : 'Go to your ceremony'}</button>
              : <p>Win all four for a secret reward</p>}
          </header>
          <ul>
            {AWARDS.map(({ ship: id, name }) => {
              const count = save.giants[id].length;
              return (
                <li key={id} data-won={hasAward(save, id)}>
                  <h3>{name}</h3>
                  <p className={styles.giants} aria-hidden="true">{GIANT_MISSIONS.map((n) => <Trophy key={n} weight={save.giants[id].includes(n) ? 'fill' : 'regular'} />)}</p>
                  <p>{hasAward(save, id) ? 'All giants beaten' : `${count} of ${GIANT_MISSIONS.length} giants`}</p>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {screen === 'ceremony' && (
        <div className={styles.ceremony} data-step={ceremonyStep}>
          {ceremonyStep === 'words' && (
            <div role="status">
              <h2>You won all four awards, Dad</h2>
              {CEREMONY_MESSAGE && <blockquote>{CEREMONY_MESSAGE}</blockquote>}
              <button type="button" className={styles.primary} onClick={openReward}>Open your reward</button>
            </div>
          )}
          {ceremonyStep === 'reward' && (
            <div role="status">
              <h2>The Recliner is yours</h2>
              <p>Your secret ship shoots every color and launches hot dogs.</p>
              <button type="button" className={styles.primary} onClick={() => { store({ ...saveRef.current, ship: 'recliner' }); go('hangar'); }}>Take a seat</button>
            </div>
          )}
        </div>
      )}

      {screen === 'options' && (
        <Panel title="Options" onClose={() => go('hangar')}>
          <div className={styles.options}>
            <Choice label="Steer with" value={save.steering} options={[['tilt', 'Tilt'], ['touch', 'Drag']]} onChange={(steering) => store({ ...save, steering })} />
            <Choice
              label="Pull back to"
              value={save.invert ? 'dive' : 'climb'}
              options={[['climb', 'Climb'], ['dive', 'Dive']]}
              onChange={(value) => store({ ...save, invert: value === 'dive' })}
            />
            <Choice
              label="Sound effects"
              value={save.sound ? 'on' : 'off'}
              options={[['on', 'On'], ['off', 'Off']]}
              onChange={(value) => { store({ ...save, sound: value === 'on' }); soundRef.current?.setOn(value === 'on'); }}
            />
            {music.status === 'open' && (
              <Choice
                label="Music"
                value={save.music ? 'on' : 'off'}
                options={[['on', 'On'], ['off', 'Off']]}
                onChange={(value) => store({ ...save, music: value === 'on' })}
              />
            )}
          </div>
          {music.status === 'locked' && <MusicPasscode unlock={music.unlock} />}
        </Panel>
      )}

      {(screen === 'flying' || screen === 'paused') && hud && !hud.done && (
        <div className={styles.hud} aria-hidden={screen === 'paused'}>
          <p data-low={hud.hull <= 30}><span>Hull</span>{hud.hull}</p>
          {level.goal === 'boss' ? <p><span>Giant</span>{hud.boss ?? 100}</p>
            : level.goal === 'rocks' ? <p><span>Time</span>{hud.seconds}</p>
              : <p><span>{level.goal === 'rings' ? 'Rings' : 'Enemies'}</span>{hud.score}/{level.target}</p>}
        </div>
      )}

      {(screen === 'flying' || screen === 'paused') && hud && !hud.done && (
        <>
          <div
            ref={gaugeRef}
            className={styles.gauge}
            data-low={hud.low}
            style={{ '--danger': level.water === null ? 0 : LOW_HEIGHT / (AREA.top - level.water) } as CSSProperties}
            aria-hidden="true"
          >
            <span>Altitude</span>
            <div><i><b ref={feetRef} /></i></div>
          </div>
          {hud.low && screen === 'flying' && <p className={styles.pullUp} role="alert">Pull up</p>}
        </>
      )}

      {inFlight && !hud?.done && (
        <>
          <div
            className={styles.stick}
            onPointerDown={onPress}
            onPointerMove={onDrag}
            onPointerUp={onRelease}
            onPointerCancel={onRelease}
            onContextMenu={(event) => event.preventDefault()}
          />
          <button type="button" className={`${styles.iconButton} ${styles.pause}`} onClick={() => go('paused')} aria-label="Pause"><Pause weight="fill" /></button>
          <button
            type="button"
            className={styles.missile}
            disabled={!hud?.missiles}
            onPointerDown={() => { missileRef.current = true; }}
            aria-label={`Fire a missile. ${hud?.missiles ?? 0} left`}
          >
            Missile<span>{hud?.missiles ?? 0}</span>
          </button>
        </>
      )}

      {screen === 'count' && (
        <div className={styles.center} role="status">
          <h2>{goalText(level)}</h2>
          <p className={styles.count}>{count || 'Go'}</p>
          <p>{notice ?? (save.steering === 'tilt' ? 'Tilt to steer. Press to shoot.' : 'Drag to steer and shoot.')}{level.water !== null && ' Stay above the water.'}</p>
        </div>
      )}

      {screen === 'ready' && (
        <div className={styles.dialog} role="dialog" aria-label="Get ready">
          <h2>{goalText(level)}</h2>
          <p>Hold the phone the way you want to play. Press Start when you are ready.</p>
          <button type="button" className={styles.primary} onClick={countDown}>Start</button>
          <button type="button" className={styles.secondary} onClick={leave}>Hangar</button>
        </div>
      )}

      {screen === 'paused' && (
        <div className={styles.dialog} role="dialog" aria-label="Paused">
          <h2>Paused</h2>
          {save.steering === 'tilt' && !notice && <p>Hold the phone the way you want to play. Then press Continue.</p>}
          <button type="button" className={styles.primary} onClick={countDown}>Continue</button>
          <button type="button" className={styles.secondary} onClick={leave}>Leave the mission</button>
        </div>
      )}

      {screen === 'result' && result && (
        <div className={styles.dialog} role="dialog" aria-label="Mission result">
          <h2>{newAward ? `You won the ${newAward}` : result.won ? (mission === LEVEL_COUNT ? 'You finished the campaign' : 'Mission complete') : result.crashed ? 'You crashed in the water' : 'Try again'}</h2>
          {result.won && <p className={styles.stars} aria-label={`${result.stars} of 3 stars`}><Stars count={result.stars} /></p>}
          <p>{result.credits} credits earned{result.won ? '' : '. The next try has more armor'}.{result.crashed && ' Watch the altitude on the left.'}</p>
          {result.won && !newAward && award && GIANT_MISSIONS.includes(mission) && (
            <p>{save.giants[award.ship].length} of {GIANT_MISSIONS.length} giants beaten for the {award.name}</p>
          )}
          {newAward && (
            <button type="button" className={styles.primary} onClick={hasEveryAward(save) ? startCeremony : () => { leave(); go('trophies'); }}>
              {hasEveryAward(save) ? 'Go to your ceremony' : 'See your trophy'}
            </button>
          )}
          {result.won && FLIGHT_MESSAGES[campaign][mission] && <blockquote>{FLIGHT_MESSAGES[campaign][mission]}</blockquote>}
          <button type="button" className={newAward ? styles.secondary : styles.primary} onClick={() => void start(canContinue ? mission + 1 : mission)}>
            {canContinue ? `Fly mission ${mission + 1}` : 'Fly again'}
          </button>
          <button type="button" className={styles.secondary} onClick={leave}>Hangar</button>
        </div>
      )}
    </div>
  );
}

function Stars({ count }: { count: number }) {
  return <>{[1, 2, 3].map((n) => <Star key={n} weight={n <= count ? 'fill' : 'regular'} aria-hidden="true" />)}</>;
}

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className={styles.panel} data-lenis-prevent>
      <header>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Back to the hangar"><CaretLeft /></button>
        <h2>{title}</h2>
      </header>
      {children}
    </div>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: [T, string][]; onChange: (value: T) => void;
}) {
  return (
    <fieldset className={styles.choice}>
      <legend>{label}</legend>
      {options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>
      ))}
    </fieldset>
  );
}

function MusicPasscode({ unlock }: { unlock: ReturnType<typeof useMusic>['unlock'] }) {
  const [passcode, setPasscode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !passcode.trim()) return;
    setBusy(true);
    setProblem(await unlock(passcode));
    setBusy(false);
  }

  return (
    <section className={styles.music}>
      <h3><MusicNotes aria-hidden="true" /> Music</h3>
      <form onSubmit={(event) => void submit(event)}>
        <label htmlFor="music-passcode">Passcode from Michael</label>
        <div>
          <input id="music-passcode" value={passcode} onChange={(event) => setPasscode(event.target.value)} autoComplete="off" autoCapitalize="none" aria-describedby={problem ? 'music-problem' : undefined} />
          <button type="submit" className={styles.buy} disabled={busy}>Open</button>
        </div>
        {problem && <p id="music-problem" role="alert">{problem}</p>}
      </form>
    </section>
  );
}
