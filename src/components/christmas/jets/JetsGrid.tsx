'use client';

import { SpeakerHigh, SpeakerSlash, X } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { JETS_MESSAGE } from '@/data/christmas';
import { cheerSound, groanSound } from '@/lib/crowd-synth';
import { PLAYERS, answersFor, checkAnswer, dailyGrid, dayNumber, findPlayers, makeGrid, pointsFor, type Clue, type Grid } from '@/lib/jets-grid';
import { throwConfetti } from '../unwrap-effects';
import { useBrowserColor } from '../useBrowserColor';
import { createStadium } from './stadium';
import styles from './JetsGrid.module.css';

const SAVE_KEY = 'jets-grid';
const GUESSES = 9;
const COLORS = ['#1f8a5c', '#ffffff', '#0f4a35'];

interface Round {
  /** The number of a day, or `free` for an extra grid */
  day: number | 'free';
  seed: number;
  /** The id of the player in each square */
  cells: (number | null)[];
  left: number;
}

interface Saved {
  round: Round | null;
  sound: boolean;
  best: number;
  perfect: number;
}

const newRound = (day: number | 'free', seed: number): Round => ({ day, seed, cells: new Array<number | null>(9).fill(null), left: GUESSES });
const gridOf = ({ day, seed }: Round): Grid => (day === 'free' ? makeGrid(seed) : dailyGrid(day));

function readSaved(): Saved {
  const base: Saved = { round: null, sound: true, best: 0, perfect: 0 };
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as Partial<Saved>;
    const round = data.round;
    const good = round && Array.isArray(round.cells) && round.cells.length === 9 && round.cells.every((id) => id === null || Boolean(PLAYERS[id])) && Number.isInteger(round.left) && Number.isFinite(round.seed);
    return { round: good ? round : null, sound: data.sound !== false, best: Number(data.best) || 0, perfect: Number(data.perfect) || 0 };
  } catch {
    return base;
  }
}

/**
 * The logo of a team. The image comes from the public image server of ESPN, so this repository holds no logos.
 * If the image does not load, only the name shows.
 */
function Logo({ team }: { team: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const file = team === 'WAS' ? 'wsh' : team.toLowerCase();
  return (
    <img
      className={styles.logo}
      src={`https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500-dark/${file}.png&w=144&h=144`}
      alt=""
      width={72}
      height={72}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

const ClueLabel = ({ clue }: { clue?: Clue }) => (clue ? <>{clue.kind === 'team' && <Logo key={clue.id} team={clue.id} />}{clue.label}</> : null);

/** The crowd. The browser permits sound only after a tap. */
function createCrowd() {
  const context = new AudioContext();
  const load = (samples: Float32Array) => {
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  };
  const [cheer, roar, groan] = [load(cheerSound(context.sampleRate)), load(cheerSound(context.sampleRate, 4.2)), load(groanSound(context.sampleRate))];
  return {
    play(name: 'cheer' | 'roar' | 'groan') {
      void context.resume();
      const source = context.createBufferSource();
      source.buffer = name === 'cheer' ? cheer : name === 'roar' ? roar : groan;
      const gain = context.createGain();
      gain.gain.value = name === 'groan' ? 0.3 : 0.4;
      source.connect(gain).connect(context.destination);
      source.start();
    },
    close: () => void context.close(),
  };
}

export function JetsGrid() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const [answers, setAnswers] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLTableElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLElement>(null);
  const stadiumRef = useRef<ReturnType<typeof createStadium> | null>(null);
  const crowdRef = useRef<ReturnType<typeof createCrowd> | null>(null);

  useBrowserColor('#04100c');

  // The server does not know the day of the player or the saved game.
  useEffect(() => {
    const data = readSaved();
    const today = dayNumber(new Date());
    const keep = data.round && (data.round.day === 'free' || data.round.day === today);
    setSaved({ ...data, round: keep ? data.round : newRound(today, 0) });
    return () => { crowdRef.current?.close(); crowdRef.current = null; };
  }, []);

  useEffect(() => {
    if (!saved) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    } catch {
      // The game still works without storage.
    }
  }, [saved]);

  useEffect(() => {
    const [canvas, root] = [canvasRef.current, rootRef.current];
    if (!canvas || !root) return;
    const stadium = createStadium(canvas);
    stadiumRef.current = stadium;
    const observer = new ResizeObserver(() => stadium.resize(root.clientWidth, Math.max(window.innerHeight, 560)));
    observer.observe(root);
    let [frame, last] = [0, performance.now()];
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      stadium.draw(now / 1000, Math.min(0.1, (now - last) / 1000));
      last = now;
    };
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, []);

  const round = saved?.round ?? null;
  const [day, seed] = [round?.day, round?.seed];
  const grid = useMemo(() => (day === undefined || seed === undefined ? null : gridOf({ day, seed, cells: [], left: 0 })), [day, seed]);
  const score = round ? round.cells.reduce<number>((sum, id) => sum + (id === null ? 0 : pointsFor(PLAYERS[id])), 0) : 0;
  const filled = round ? round.cells.filter((id) => id !== null).length : 0;
  const over = Boolean(round) && (round?.left === 0 || filled === 9);
  // The result is below the board, so the page goes there after the party.
  const wasOver = useRef(true);
  useEffect(() => {
    if (!round) return;
    const now = over && !wasOver.current;
    wasOver.current = over;
    if (!now) return;
    const timer = setTimeout(() => endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 1500);
    return () => clearTimeout(timer);
  }, [over, round]);
  const found = useMemo(() => findPlayers(text), [text]);
  const clueOf = (cell: number) => (grid ? [grid.rows[Math.floor(cell / 3)], grid.columns[cell % 3]] as const : null);
  const openClues = open === null ? null : clueOf(open);

  function sound(name: 'cheer' | 'roar' | 'groan') {
    if (!saved?.sound) return;
    try {
      crowdRef.current ??= createCrowd();
      crowdRef.current.play(name);
    } catch {
      // The game also works without sound.
    }
  }

  function openCell(cell: number) {
    if (over || !round || round.cells[cell] !== null) return;
    setOpen(cell);
    setText('');
    setNote(null);
    dialogRef.current?.showModal();
    inputRef.current?.focus();
  }

  function answer(id: number) {
    const clues = openClues;
    if (!round || !saved || open === null || !clues) return;
    const player = PLAYERS[id];
    if (round.cells.includes(id)) {
      setNote(`You already used ${player.name}. Each player can fill one square.`);
      return;
    }
    const verdict = checkAnswer(player, ...clues);
    if (verdict === 'unknown') {
      setNote(`The data starts in 1960, so it cannot check the early teams of ${player.name}. This guess is free.`);
      return;
    }
    const left = round.left - 1;
    const cells = verdict === 'right' ? round.cells.map((old, i) => (i === open ? id : old)) : round.cells;
    const total = cells.reduce<number>((sum, cell) => sum + (cell === null ? 0 : pointsFor(PLAYERS[cell])), 0);
    const all = cells.every((cell) => cell !== null);
    const done = all || left === 0;
    setSaved({ ...saved, round: { ...round, cells, left }, best: done ? Math.max(saved.best, total) : saved.best, perfect: saved.perfect + (all ? 1 : 0) });
    const square = boardRef.current?.querySelectorAll('td')[open];
    dialogRef.current?.close();
    if (verdict === 'right') {
      stadiumRef.current?.cheer(all ? 1.6 : 1);
      sound(all ? 'roar' : 'cheer');
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (square && !calm) throwConfetti((all ? boardRef.current ?? square : square).getBoundingClientRect(), COLORS);
      if (all && !calm) for (const wait of [700, 1500]) setTimeout(() => { if (boardRef.current) throwConfetti(boardRef.current.getBoundingClientRect(), COLORS); }, wait);
    } else {
      sound('groan');
      navigator.vibrate?.(80);
      setWrong(open);
      setTimeout(() => setWrong(null), 700);
      setNote(player.jetYears.length ? `${player.name} does not fit both clues.` : `${player.name} never played for the Jets.`);
    }
  }

  function play(next: Round) {
    if (!saved) return;
    setAnswers(false);
    setCopied(false);
    setNote(null);
    setSaved({ ...saved, round: next });
    window.scrollTo({ top: 0 });
  }

  async function copyResult() {
    if (!round) return;
    const squares = [0, 3, 6].map((at) => round.cells.slice(at, at + 3).map((id) => (id === null ? '⬜' : '🟩')).join('')).join('\n');
    try {
      await navigator.clipboard.writeText(`Jets grid: ${score} points, ${filled} of 9\n${squares}`);
      setCopied(true);
    } catch {
      setNote('The browser did not permit the copy.');
    }
  }

  const today = dayNumber(new Date());

  return (
    <div ref={rootRef} className={styles.stadium}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <div className={styles.game}>
        <header className={styles.top}>
          <h1><Logo team="NYJ" />Robby&rsquo;s Jets grid</h1>
          <button
            type="button"
            className={styles.icon}
            onClick={() => saved && setSaved({ ...saved, sound: !saved.sound })}
            aria-label={saved?.sound === false ? 'Turn the crowd on' : 'Turn the crowd off'}
          >
            {saved?.sound === false ? <SpeakerSlash /> : <SpeakerHigh />}
          </button>
        </header>
        <dl className={styles.scoreboard}>
          <div><dt>Score</dt><dd>{score}</dd></div>
          <div><dt>Guesses</dt><dd>{round?.left ?? GUESSES}</dd></div>
          <div><dt>Best</dt><dd>{saved?.best ?? 0}</dd></div>
        </dl>

        <table ref={boardRef} className={styles.board} data-ready={Boolean(grid)}>
          <caption>Every answer must be a Jet, from 1960 to now.</caption>
          <thead>
            <tr>
              <th aria-label="Clues" />
              {[0, 1, 2].map((i) => <th key={i} scope="col"><ClueLabel clue={grid?.columns[i]} /></th>)}
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2].map((row) => (
              <tr key={row}>
                <th scope="row"><ClueLabel clue={grid?.rows[row]} /></th>
                {[0, 1, 2].map((column) => {
                  const cell = row * 3 + column;
                  const id = round?.cells[cell] ?? null;
                  const player = id === null ? null : PLAYERS[id];
                  const clues = clueOf(cell);
                  return (
                    <td key={column} data-filled={Boolean(player)} data-wrong={wrong === cell}>
                      {player ? (
                        <p style={{ '--letters': Math.max(...player.name.split(' ').map((word) => word.length)) } as CSSProperties}><strong>{player.name}</strong><span>{pointsFor(player)}</span></p>
                      ) : over && answers && clues ? (
                        <p className={styles.missed}>{answersFor(...clues).sort((a, b) => b.known - a.known).slice(0, 2).map(({ name }) => name).join(', ')}</p>
                      ) : (
                        <button type="button" disabled={over || !grid} onClick={() => openCell(cell)} aria-label={clues ? `${clues[0].label} and ${clues[1].label}` : 'Loading'} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <p className={styles.note} role="status">{note ?? (over ? '' : 'Tap a square. A player whom few fans remember gives more points.')}</p>

        {over && round && (
          <section ref={endRef} className={styles.end}>
            <h2>{filled === 9 ? 'A perfect grid' : filled >= 6 ? 'Good game, Robby' : filled >= 3 ? 'A hard game' : 'Same old Jets'}</h2>
            <p>You filled {filled} of 9 squares for {score} points.{saved && saved.perfect > 0 ? ` Perfect grids: ${saved.perfect}.` : ''}</p>
            {filled === 9 && JETS_MESSAGE && <blockquote>{JETS_MESSAGE}</blockquote>}
            <div className={styles.buttons}>
              <button type="button" className={styles.primary} onClick={() => play(newRound('free', Math.floor(Math.random() * 1e9)))}>Play another grid</button>
              {filled < 9 && <button type="button" className={styles.secondary} onClick={() => setAnswers(!answers)}>{answers ? 'Hide the answers' : 'Show the answers'}</button>}
              <button type="button" className={styles.secondary} onClick={() => void copyResult()}>{copied ? 'Copied' : 'Copy my result'}</button>
            </div>
          </section>
        )}
        <footer className={styles.foot}>
          {round?.day === 'free' ? <button type="button" onClick={() => play(newRound(today, 0))}>Go to today&rsquo;s grid</button> : <p>A new grid comes every day.</p>}
          <p>Player data: <a href="https://github.com/nflverse/nflverse-data" target="_blank" rel="noreferrer">nflverse</a>, CC BY 4.0. The logos belong to the teams. A fan made this game. The Jets and the NFL did not.</p>
        </footer>
      </div>

      <dialog ref={dialogRef} className={styles.dialog} onClose={() => setOpen(null)} aria-label="Name a Jet" data-lenis-prevent>
        <form onSubmit={(event: FormEvent) => { event.preventDefault(); if (found.length === 1) answer(found[0].id); }}>
          <header>
            <h2>{openClues ? <>{openClues[0].label} <span>and</span> {openClues[1].label}</> : ''}</h2>
            <button type="button" className={styles.icon} onClick={() => dialogRef.current?.close()} aria-label="Close"><X /></button>
          </header>
          <label htmlFor="jet">Name a Jet</label>
          <input
            ref={inputRef}
            id="jet"
            value={text}
            onChange={(event) => { setText(event.target.value); setNote(null); }}
            autoComplete="off"
            autoCapitalize="words"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {note && <p className={styles.problem} role="alert">{note}</p>}
          <ul>
            {found.map(({ id, name, career }) => (
              <li key={id}><button type="button" onClick={() => answer(id)}><strong>{name}</strong><span>{career[0] === career[1] ? career[0] : `${career[0]} to ${career[1]}`}</span></button></li>
            ))}
          </ul>
          {text.trim().length > 1 && !found.length && <p>No player has that name.</p>}
        </form>
      </dialog>
    </div>
  );
}
