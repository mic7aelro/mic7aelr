import { useCallback, useEffect, useRef, useState } from 'react';
import { GARDEN_NOTES } from '@/data/garden';

const SAVE_KEY = 'garden';

const readSaved = (): Record<string, number> => {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(GARDEN_NOTES.map(({ id }) => [id, Math.max(0, Math.min(1, Number(data?.[id]) || 0))]));
  } catch {
    return {};
  }
};

export interface PlayingVoice {
  id: string;
  paused: boolean;
  time: number;
  length: number;
}

/** Plays the voice notes. `grown` is how much of each note Mom heard, from 0 to 1. */
export function useVoices() {
  const [files, setFiles] = useState<Record<string, string> | null>(null);
  const [voice, setVoice] = useState<PlayingVoice | null>(null);
  const [grown, setGrown] = useState<Record<string, number>>({});
  const [problem, setProblem] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef<string | null>(null);

  useEffect(() => {
    // The server cannot read the saved garden, so the page reads it after the first draw.
    setGrown(readSaved());
    fetch('/api/christmas/garden')
      .then((response) => response.json())
      .then((data: { notes?: { id: string; file: string }[] }) => setFiles(Object.fromEntries((data.notes ?? []).map(({ id, file }) => [id, file]))))
      .catch(() => setFiles({}));
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;
    const report = () => {
      const id = currentRef.current;
      if (!id) return;
      const length = Number.isFinite(audio.duration) ? audio.duration : 0;
      setVoice({ id, paused: audio.paused, time: audio.currentTime, length });
      const heard = audio.ended ? 1 : length ? audio.currentTime / length : 0;
      setGrown((old) => {
        if (heard <= (old[id] ?? 0)) return old;
        const next = { ...old, [id]: heard };
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify(next));
        } catch {
          // The garden still works without storage.
        }
        return next;
      });
    };
    const events = ['timeupdate', 'play', 'pause', 'ended', 'loadedmetadata'];
    for (const name of events) audio.addEventListener(name, report);
    return () => {
      for (const name of events) audio.removeEventListener(name, report);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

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

  return { files, voice, grown, problem, toggle };
}
