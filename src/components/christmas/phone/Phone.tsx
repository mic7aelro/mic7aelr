'use client';

import { Phone as PhoneIcon, SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import { CONTACTS, START_SECONDS, pictureOf, type Contact } from '@/data/phone';
import { BackLink } from '../BackLink';
import { useBrowserColor } from '../useBrowserColor';
import { contactOf, createOwnPlayer, keepVideo, readVideos, removeVideos, type OwnVideos } from './own-videos';
import { createRinger } from './ringer';
import { STATE, loadYouTube, type Player } from './youtube';
import styles from './Phone.module.css';

type Stage = 'contacts' | 'ringing' | 'talking' | 'ended';

/** The end of a call stays on the screen for this time. */
const ENDED_MS = 1500;
/** Some browsers do not start a video by themselves. After this time, the phone asks for a tap. */
const HELP_MS = 3500;

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The face of a contact. It is a part of the picture of the video. */
function Face({ contact }: { contact: Contact }) {
  const { x, y, half } = contact.face;
  const place = {
    '--color': contact.color,
    backgroundImage: `url(${pictureOf(contact)})`,
    backgroundSize: `${(1280 / (half * 2)) * 100}% auto`,
    backgroundPosition: `${((x - half) / (1280 - half * 2)) * 100}% ${((y - half) / (720 - half * 2)) * 100}%`,
  } as CSSProperties;
  return <span className={styles.face} aria-hidden="true"><b>{contact.name[0]}</b><i style={place} /></span>;
}

export function Phone() {
  const [stage, setStage] = useState<Stage>('contacts');
  const [contact, setContact] = useState<Contact | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [help, setHelp] = useState(false);
  const [muted, setMuted] = useState(false);
  const [problem, setProblem] = useState(false);
  const [own, setOwn] = useState<OwnVideos>({});
  const [note, setNote] = useState<string | null>(null);
  const videoRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<Player | null>(null);
  const readyRef = useRef(false);
  const answeredRef = useRef(false);
  const ringerRef = useRef<ReturnType<typeof createRinger> | null>(null);
  /** Each call has a number, so a late answer from an old call does nothing. */
  const callRef = useRef(0);
  const answerRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLButtonElement>(null);
  const lastRowRef = useRef<HTMLButtonElement | null>(null);

  useBrowserColor(stage === 'contacts' ? '#f2f2f7' : '#101418');

  const closePlayer = useCallback(() => {
    callRef.current += 1;
    try {
      playerRef.current?.destroy();
    } catch {
      // The player can already be gone.
    }
    playerRef.current = null;
    readyRef.current = false;
    answeredRef.current = false;
    videoRef.current?.replaceChildren();
  }, []);

  useEffect(() => {
    // Load the player early, so the first call starts fast.
    loadYouTube().catch(() => undefined);
    readVideos().then(setOwn).catch(() => undefined);
    return () => {
      closePlayer();
      ringerRef.current?.close();
      ringerRef.current = null;
    };
  }, [closePlayer]);

  const hangUp = useCallback((failed = false) => {
    closePlayer();
    try { ringerRef.current?.hangUp(); } catch { /* The call also ends without sound. */ }
    setProblem(failed);
    setStage('ended');
  }, [closePlayer]);

  function follow({ data }: { data: number }) {
    if (data === STATE.playing) { setStarted(true); setHelp(false); }
    if (data === STATE.paused && answeredRef.current) setHelp(true);
    if (data === STATE.ended) hangUp();
  }

  /** Keep the chosen files in this browser. */
  async function addVideos(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (!files.length) return;
    setNote('One moment.');
    let missed = 0;
    for (const file of files) {
      const owner = await contactOf(file);
      if (!owner) {
        missed += 1;
        continue;
      }
      try {
        await keepVideo(owner.id, file);
        setOwn((old) => ({ ...old, [owner.id]: file }));
      } catch {
        setNote('This phone has no space for the videos.');
        return;
      }
    }
    setNote(missed ? `${missed === 1 ? 'One file does' : `${missed} files do`} not match a friend. Put the name of the friend in the name of the file.` : null);
  }

  function call(next: Contact, row: HTMLButtonElement) {
    lastRowRef.current = row;
    closePlayer();
    const number = callRef.current;
    setContact(next);
    setSeconds(0);
    setStarted(false);
    setHelp(false);
    setMuted(false);
    setProblem(false);
    setStage('ringing');
    try {
      ringerRef.current ??= createRinger();
      ringerRef.current.ring();
    } catch {
      // The phone also works without its ringtone.
    }
    const file = own[next.id];
    if (file && videoRef.current) {
      const mine = () => callRef.current === number;
      playerRef.current = createOwnPlayer(videoRef.current, file, next.own, { onStateChange: (event) => { if (mine()) follow(event); }, onError: () => { if (mine()) hangUp(true); } });
      readyRef.current = true;
      return;
    }
    loadYouTube().then((youtube) => {
      const holder = videoRef.current;
      if (!holder || callRef.current !== number) return;
      // The player replaces this element.
      const spot = document.createElement('div');
      holder.replaceChildren(spot);
      const mine = () => callRef.current === number;
      playerRef.current = new youtube.Player(spot, {
        host: 'https://www.youtube-nocookie.com',
        videoId: next.video,
        width: '100%',
        height: '100%',
        playerVars: { start: START_SECONDS, playsinline: 1, controls: 0, rel: 0, fs: 0, disablekb: 1, iv_load_policy: 3 },
        events: {
          onReady: () => {
            if (!mine()) return;
            readyRef.current = true;
            if (answeredRef.current) playerRef.current?.playVideo();
          },
          onStateChange: (event) => { if (mine()) follow(event); },
          onError: () => { if (mine()) hangUp(true); },
        },
      });
    }).catch(() => { if (callRef.current === number) hangUp(true); });
  }

  function answer() {
    ringerRef.current?.stop();
    answeredRef.current = true;
    // Start the video inside this tap. A phone permits its sound only then.
    if (readyRef.current) playerRef.current?.playVideo();
    setStage('talking');
  }

  const look = contact && own[contact.id] ? contact.own.look : 'player';
  const from = contact && look !== 'player' ? contact.own.start : START_SECONDS;
  const owned = Object.keys(own).length;

  // The clock of the call follows the video.
  useEffect(() => {
    if (stage !== 'talking') return;
    const timer = setInterval(() => {
      if (readyRef.current) setSeconds(Math.max(0, (playerRef.current?.getCurrentTime() ?? 0) - from));
    }, 400);
    const helper = started ? undefined : setTimeout(() => setHelp(true), HELP_MS);
    return () => { clearInterval(timer); clearTimeout(helper); };
  }, [stage, started, from]);

  useEffect(() => {
    if (stage === 'ringing') answerRef.current?.focus({ preventScroll: true });
    if (stage === 'talking') endRef.current?.focus({ preventScroll: true });
    if (stage === 'contacts') lastRowRef.current?.focus({ preventScroll: true });
    if (stage !== 'ended') return;
    const timer = setTimeout(() => setStage('contacts'), problem ? ENDED_MS * 2 : ENDED_MS);
    return () => clearTimeout(timer);
  }, [stage, problem]);

  const status = stage === 'ringing' ? 'is calling you'
    : stage === 'ended' ? (problem ? 'The call did not connect. Check the internet and call again.' : 'Call ended')
      : help ? 'Tap the picture to talk' : started ? clock(seconds) : 'Connecting';

  return (
    <div className={styles.phone}>
      <div className={styles.contacts} inert={stage !== 'contacts'}>
        <BackLink />
        <h1>Contacts</h1>
        <p>Who do you want to talk to?</p>
        <ul>
          {CONTACTS.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={(event) => call(item, event.currentTarget)} aria-label={`Call ${item.name}`}>
                <Face contact={item} />
                <span className={styles.who}><strong>{item.name}</strong><span>{item.place}</span></span>
                <span className={styles.callIcon}><PhoneIcon weight="fill" aria-hidden="true" /></span>
              </button>
            </li>
          ))}
        </ul>
        <div className={styles.grownUp}>
          <p role="status">{note ?? (owned ? `${owned} of ${CONTACTS.length} call videos are on this phone.` : 'For a grown-up: the call videos can also stay on this phone.')}</p>
          <label>
            {owned ? 'Change the videos' : 'Choose the videos'}
            <input type="file" accept="video/*" multiple onChange={(event) => void addVideos(event)} />
          </label>
          {owned > 0 && <button type="button" onClick={() => { void removeVideos().catch(() => undefined); setOwn({}); setNote(null); }}>Remove them</button>}
        </div>
      </div>

      <div className={styles.call} data-stage={stage} data-look={look} inert={stage === 'contacts'} role="dialog" aria-label={contact ? `Call with ${contact.name}` : 'Call'}>
        {contact && <div key={contact.id} className={styles.wall} style={{ backgroundColor: contact.color, backgroundImage: `url(${pictureOf(contact)})` }} aria-hidden="true" />}
        <header role="status">
          <h2>{contact?.name}</h2>
          <p>{status}</p>
        </header>
        <div className={styles.middle}>
          {/* The player of YouTube stays fully visible. While the friend talks, a tap on it does nothing, so a child does not go to other videos. */}
          <div ref={videoRef} className={styles.video} data-tap={stage === 'talking' && (help || !started)} />
          {contact && (stage !== 'talking' || look === 'voice') && <div className={styles.portrait}><Face contact={contact} /></div>}
        </div>
        <div className={styles.controls}>
          {stage === 'ringing' && (
            <>
              <button type="button" onClick={() => hangUp()}><span className={styles.red}><PhoneIcon weight="fill" aria-hidden="true" /></span>Decline</button>
              <button ref={answerRef} type="button" onClick={answer}><span className={styles.green}><PhoneIcon weight="fill" aria-hidden="true" /></span>Accept</button>
            </>
          )}
          {stage === 'talking' && (
            <>
              <button
                type="button"
                aria-pressed={muted}
                onClick={() => {
                  if (muted) playerRef.current?.unMute();
                  else playerRef.current?.mute();
                  setMuted(!muted);
                }}
              >
                <span className={styles.glass}>{muted ? <SpeakerSlash weight="fill" aria-hidden="true" /> : <SpeakerHigh weight="fill" aria-hidden="true" />}</span>
                {muted ? 'Sound on' : 'Sound off'}
              </button>
              <button ref={endRef} type="button" onClick={() => hangUp()}><span className={styles.red}><PhoneIcon weight="fill" aria-hidden="true" /></span>End</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
