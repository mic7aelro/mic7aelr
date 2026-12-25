'use client';

import { SpeakerHigh, SpeakerSlash, X } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { JETS_MESSAGE } from '@/data/christmas';
import { PLAYERS, answersFor, checkAnswer, dayNumber, findPlayers, type GridPlayer } from '@/lib/jets-grid';
import { cardOf, isPackCard, shareText, type Card } from '@/lib/jets-rarity';
import { GUESSES, cardsOf, filledOf, gridOf, isOver, newRound, openDay, readSaved, record, streakOf, type Mode, type Saved } from '@/lib/jets-save';
import { BackLink } from '../BackLink';
import { faceOf } from '@/lib/jets-faces';
import { throwConfetti } from '../unwrap-effects';
import { useBrowserColor } from '../useBrowserColor';
import { ClueLabel } from './ClueLabel';
import { createCrowd, type CrowdSound } from './crowd';
import { History } from './History';
import { Logo } from './Logo';
import { LARGE_FACE, PackRip } from './PackRip';
import { SMALL_FACE, SquareCard } from './SquareCard';
import { createStadium } from './stadium';
import styles from './JetsGrid.module.css';
import tiers from './Tiers.module.css';

const SAVE_KEY = 'jets-grid';
const COLORS = ['#1f8a5c', '#ffffff', '#0f4a35'];
/** The confetti of a card that turns in its square */
const SHINE: Record<string, string> = { gold: '#ffd76a', amethyst: '#c9a2ff', diamond: '#a9e4ff', pink: '#ffb3da', opal: '#b7f5ec' };

const TABS = [['daily', 'Today'], ['free', 'Unlimited'], ['history', 'History']] as const;
type Tab = (typeof TABS)[number][0];

const randomSeed = () => Math.floor(Math.random() * 1e9);

export function JetsGrid() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [today, setToday] = useState(0);
  const [tab, setTab] = useState<Tab>('daily');
  const [pack, setPack] = useState<{ player: GridPlayer; card: Card; all: boolean } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  /** Right answers whose card is still face down. The score does not show them. */
  const [secret, setSecret] = useState<number[]>([]);
  const [turn, setTurn] = useState<{ cell: number; half: 'away' | 'back' } | null>(null);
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

  // The server does not know the day of the player or the saved game. A new day can also start while the page is open.
  useEffect(() => {
    const check = () => {
      if (document.hidden) return;
      const day = dayNumber(new Date());
      setToday(day);
      setSaved((old) => {
        let text: string | null = null;
        if (!old) try { text = localStorage.getItem(SAVE_KEY); } catch { /* The game still works without storage. */ }
        return openDay(old ?? readSaved(text), day, randomSeed());
      });
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
      crowdRef.current?.close();
      crowdRef.current = null;
    };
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

  const mode: Mode = tab === 'free' ? 'free' : 'daily';
  const round = saved?.[mode] ?? null;
  const seed = round?.seed;
  const rules = round?.rules;
  const grid = useMemo(() => (seed === undefined ? null : gridOf({ mode, seed, rules })), [mode, seed, rules]);
  const cards = useMemo(() => (round ? cardsOf(round) : []), [round]);
  const score = cards.reduce((sum, card, cell) => sum + (secret.includes(cell) ? 0 : card?.overall ?? 0), 0);
  const filled = round ? filledOf(round.cells) : 0;
  const over = Boolean(round && isOver(round));
  const history = saved?.history ?? [];
  // The best score does not show the points of a card that is still face down.
  const best = (over && secret.length ? history.slice(1) : history).reduce((most, entry) => Math.max(most, entry.score), 0);
  const perfect = history.filter(({ cells }) => filledOf(cells) === 9).length;

  // The result is below the board, so the page goes there after the party.
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (!finished || pack || secret.length) return;
    const timer = setTimeout(() => {
      endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
      setFinished(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, [finished, pack, secret]);
  const found = useMemo(() => findPlayers(text), [text]);
  const clueOf = (cell: number) => (grid ? [grid.rows[Math.floor(cell / 3)], grid.columns[cell % 3]] as const : null);
  const openClues = open === null ? null : clueOf(open);

  function sound(name: CrowdSound) {
    if (!saved?.sound) return undefined;
    try {
      crowdRef.current ??= createCrowd();
      return crowdRef.current.play(name);
    } catch {
      // The game also works without sound.
      return undefined;
    }
  }

  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The party after a full grid */
  function perfectParty() {
    stadiumRef.current?.cheer(1.6);
    sound('roar');
    if (calm()) return;
    for (const wait of [0, 700, 1500]) setTimeout(() => { if (boardRef.current) throwConfetti(boardRef.current.getBoundingClientRect(), COLORS); }, wait);
  }

  function closePack() {
    const all = pack?.all;
    setPack(null);
    if (all) perfectParty();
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
    const next = { ...round, cells, left };
    const kept: Saved = { ...saved, [mode]: next };
    setSaved(isOver(next) ? record(kept, next, today) : kept);
    if (isOver(next)) setFinished(true);
    dialogRef.current?.close();
    if (verdict === 'right') {
      setSecret([...secret, open]);
      // Load the photo now, so it is ready when the card turns.
      const face = faceOf(player, isPackCard(cardOf(player, ...clues).tier) ? LARGE_FACE : SMALL_FACE);
      if (face) Object.assign(new Image(), { referrerPolicy: 'no-referrer', src: face });
      setNote(isOver(next) ? 'Tap your cards to see your score.' : `${player.name} is right. Tap the card to see its rarity.`);
      stadiumRef.current?.cheer(0.6);
      sound('cheer');
    } else {
      sound('groan');
      navigator.vibrate?.(80);
      setWrong(open);
      setTimeout(() => setWrong(null), 700);
      setNote(`${player.name} ${player.jetYears.length ? 'does not fit both clues' : 'never played for the Jets'}.${isOver(next) && secret.length ? ' Tap your cards to see your score.' : ''}`);
    }
  }

  /** Turn a card over. A very rare card comes out of a pack. */
  function reveal(cell: number) {
    const id = round?.cells[cell];
    const card = cards[cell];
    if (turn?.half === 'away' || pack || typeof id !== 'number' || !card) return;
    const player = PLAYERS[id];
    const left = secret.filter((other) => other !== cell);
    const all = filled === 9 && !left.length;
    const turned = () => {
      setSecret(left);
      setNote(`${player.name} is ${String(card.overall).startsWith('8') ? 'an' : 'a'} ${card.overall} overall, ${card.tier.name}. ${shareText(card.share)} of fans would think of that answer.`);
    };
    if (isPackCard(card.tier)) {
      turned();
      setPack({ player, card, all });
      return;
    }
    const face = () => {
      turned();
      setTurn({ cell, half: 'back' });
      sound('reveal');
      navigator.vibrate?.(30);
      const square = boardRef.current?.querySelectorAll('td')[cell];
      if (all) perfectParty();
      else if (square && !calm()) throwConfetti(square.getBoundingClientRect(), [SHINE[card.tier.id] ?? '#ffffff', '#ffffff', '#1f8a5c']);
    };
    if (calm()) {
      face();
      return;
    }
    setTurn({ cell, half: 'away' });
    setTimeout(face, 170);
  }

  function show(next: Tab) {
    setSecret([]);
    setTurn(null);
    setAnswers(false);
    setCopied(false);
    setNote(null);
    setFinished(false);
    setTab(next);
    window.scrollTo({ top: 0 });
  }

  /** Start an unlimited grid. An open grid with guesses goes to the history first. */
  function playFree(fresh: boolean) {
    if (!saved) return;
    const { free } = saved;
    if (fresh || !free || isOver(free)) setSaved({ ...(free ? record(saved, free, today) : saved), free: newRound('free', randomSeed()) });
    show('free');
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

  return (
    <div ref={rootRef} className={styles.stadium}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <div className={styles.game} inert={Boolean(pack)}>
        <div className={styles.bar}>
          <BackLink />
          <button
            type="button"
            className={styles.icon}
            onClick={() => saved && setSaved({ ...saved, sound: !saved.sound })}
            aria-label={saved?.sound === false ? 'Turn the crowd on' : 'Turn the crowd off'}
          >
            {saved?.sound === false ? <SpeakerSlash /> : <SpeakerHigh />}
          </button>
        </div>
        <header className={styles.top}>
          <h1><Logo team="NYJ" />Robby&rsquo;s Jets grid</h1>
        </header>
        <nav className={styles.tabs} aria-label="Jets grid">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => (id === 'free' ? playFree(false) : show(id))}>{label}</button>
          ))}
        </nav>
        <dl className={styles.scoreboard}>
          {tab === 'history' ? (
            <>
              <div><dt>Day streak</dt><dd>{streakOf(history, today)}</dd></div>
              <div><dt>Best</dt><dd>{best}</dd></div>
              <div><dt>Perfect</dt><dd>{perfect}</dd></div>
            </>
          ) : (
            <>
              <div><dt>Score</dt><dd>{score}</dd></div>
              <div><dt>Guesses</dt><dd>{round?.left ?? GUESSES}</dd></div>
              <div><dt>Best</dt><dd>{best}</dd></div>
            </>
          )}
        </dl>

        {tab === 'history' ? <History history={history} today={today} /> : (
        <>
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
                  const card = cards[cell];
                  const clues = clueOf(cell);
                  const down = secret.includes(cell);
                  return (
                    <td key={column} className={card && !down ? tiers[card.tier.id] : undefined} data-filled={Boolean(player) && !down} data-down={down} data-turn={turn?.cell === cell ? turn.half : undefined} data-wrong={wrong === cell}>
                      {player && down ? (
                        <button type="button" className={styles.back} onClick={() => reveal(cell)} aria-label={`${player.name}. Tap to see the rarity.`}><Logo team="NYJ" /><span>Tap to reveal</span></button>
                      ) : player && card ? (
                        <SquareCard key={player.id} player={player} card={card} />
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

        <p className={styles.note} role="status">{note ?? (over ? (secret.length ? 'Tap your cards to see your score.' : '') : 'Tap a square. A rare answer gives a higher overall. The best score is 900.')}</p>

        {over && round && !secret.length && (
          <section ref={endRef} className={styles.end}>
            <h2>{filled === 9 ? 'A perfect grid' : filled >= 6 ? 'Good game, Robby' : filled >= 3 ? 'A hard game' : 'Same old Jets'}</h2>
            <p>You filled {filled} of 9 squares for {score} points.</p>
            {filled === 9 && JETS_MESSAGE && <blockquote>{JETS_MESSAGE}</blockquote>}
            <div className={styles.buttons}>
              <button type="button" className={styles.primary} onClick={() => playFree(mode === 'free')}>{mode === 'free' ? 'Play another grid' : 'Play an unlimited grid'}</button>
              {filled < 9 && <button type="button" className={styles.secondary} onClick={() => setAnswers(!answers)}>{answers ? 'Hide the answers' : 'Show the answers'}</button>}
              <button type="button" className={styles.secondary} onClick={() => void copyResult()}>{copied ? 'Copied' : 'Copy my result'}</button>
            </div>
          </section>
        )}
        </>
        )}
        <footer className={styles.foot}>
          {tab === 'free' && !over && <button type="button" onClick={() => playFree(true)}>Skip this grid</button>}
          {tab === 'daily' && <p>A new grid comes every day.</p>}
          <p>Player data: <a href="https://github.com/nflverse/nflverse-data" target="_blank" rel="noreferrer">nflverse</a>, CC BY 4.0. The logos and photos belong to the teams, the NFL and ESPN. A fan made this game. The Jets and the NFL did not.</p>
        </footer>
      </div>

      {pack && <PackRip player={pack.player} card={pack.card} play={sound} onClose={closePack} />}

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
