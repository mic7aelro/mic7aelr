import { useCallback, useEffect, useRef, useState } from 'react';
import { GARDEN_NOTES } from '@/data/garden';
import { GARDEN_SAVE, mergeHeard, parseHeard, readHeard, type Heard } from '@/lib/garden-save';

const readSaved = (): Heard => {
  try {
    return parseHeard(localStorage.getItem(GARDEN_SAVE));
  } catch {
    return parseHeard(null);
  }
};

/** Give a copy of the garden to the server cookie, because Safari can delete the storage of the page. */
const keepCopy = (heard: Heard) => {
  fetch('/api/christmas/garden', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ heard }), keepalive: true }).catch(() => {});
};

export interface PlayingVoice {
  id: string;
  paused: boolean;
  time: number;
  length: number;
}

/** Plays the voice notes. `heard` is how many times Mom heard each note. */
export function useVoices() {
  const [files, setFiles] = useState<Record<string, string> | null>(null);
  const [voice, setVoice] = useState<PlayingVoice | null>(null);
  const [heard, setHeard] = useState<Heard>({});
  const [problem, setProblem] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef<string | null>(null);
  const heardRef = useRef<Heard>({});
  /** The full times before the note started */
  const timesRef = useRef(0);

  const save = useCallback((next: Heard) => {
    heardRef.current = next;
    setHeard(next);
    try {
      localStorage.setItem(GARDEN_SAVE, JSON.stringify(next));
    } catch {
      // The garden still works without storage.
    }
  }, []);

  useEffect(() => {
    // The server cannot read the saved garden, so the page reads it after the first draw.
    save(readSaved());
    fetch('/api/christmas/garden')
      .then((response) => response.json())
      .then((data: { notes?: { id: string; file: string }[]; heard?: unknown }) => {
        setFiles(Object.fromEntries((data.notes ?? []).map(({ id, file }) => [id, file])));
        const all = mergeHeard(heardRef.current, readHeard(data.heard));
        save(all);
        // Each visit also gives the cookie a new end date.
        if (Object.values(all).some((times) => times > 0)) keepCopy(all);
      })
      .catch(() => setFiles({}));
  }, [save]);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;
    const report = ({ type }: Event) => {
      const id = currentRef.current;
      if (!id) return;
      const length = Number.isFinite(audio.duration) ? audio.duration : 0;
      setVoice({ id, paused: audio.paused, time: audio.currentTime, length });
      const old = heardRef.current[id] ?? 0;
      // A new start counts from the last full time. The place in the sound is not correct yet, so do not count it.
      if (type === 'play') timesRef.current = Math.floor(old);
      if (type === 'timeupdate' || type === 'ended') {
        const part = type === 'ended' ? 1 : length ? Math.min(0.999, audio.currentTime / length) : 0;
        if (timesRef.current + part > old) save({ ...heardRef.current, [id]: timesRef.current + part });
      }
      if (type === 'pause' || type === 'ended') keepCopy(heardRef.current);
    };
    const events = ['timeupdate', 'play', 'pause', 'ended', 'loadedmetadata'];
    for (const name of events) audio.addEventListener(name, report);
    return () => {
      for (const name of events) audio.removeEventListener(name, report);
      audio.pause();
      audioRef.current = null;
    };
  }, [save]);

  const toggle = useCallback((id: string) => {
    const audio = audioRef.current;
    const file = files?.[id];
    if (!audio || !file) return;
    if (currentRef.current === id && !audio.paused) {
      audio.pause();
      return;
    }
    if (currentRef.current !== id) {
      currentRef.current = id;
      // The old note can still send an event, so set the full times of the new note first.
      timesRef.current = Math.floor(heardRef.current[id] ?? 0);
      audio.src = `/api/christmas/garden/${file}`;
    }
    setProblem(false);
    audio.play().catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setProblem(true);
    });
    // The lock screen of the phone shows the note, so Mom can walk with the screen off.
    if ('mediaSession' in navigator) {
      const note = GARDEN_NOTES.find((item) => item.id === id);
      navigator.mediaSession.metadata = new MediaMetadata({ title: note?.title.replace('\n', ' ') ?? '', artist: 'Michael', album: 'Mom’s garden' });
    }
  }, [files]);

  return { files, voice, heard, problem, toggle };
}
