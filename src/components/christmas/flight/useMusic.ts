import { useCallback, useEffect, useRef, useState } from 'react';
import { songsForMenu, type Song } from '@/lib/flight/playlist';

const addressOf = (id: string) => `/api/christmas/music/${id}`;

/** Get a whole song. The server sends it in parts. */
async function downloadSong(id: string, signal: AbortSignal): Promise<Blob> {
  const parts: Blob[] = [];
  let [start, length] = [0, Infinity];
  while (start < length) {
    const response = await fetch(addressOf(id), { headers: { Range: `bytes=${start}-` }, signal });
    const range = /^bytes \d+-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '');
    if (!response.ok || !range) throw new Error('The song did not arrive.');
    parts.push(await response.blob());
    start = Number(range[1]) + 1;
    length = Number(range[2]);
  }
  return new Blob(parts, { type: 'audio/mpeg' });
}

/**
 * Plays the songs. `choose` gives the songs for this moment, and the first one starts. A song continues from the
 * place where it stopped. If the server has a passcode, the browser gets the songs only after the passcode.
 */
export function useMusic(choose: (all: Song[]) => Song[], on: boolean) {
  const [status, setStatus] = useState<'none' | 'locked' | 'open'>('none');
  const [songs, setSongs] = useState<Song[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** The songs that play in turn. */
  const queueRef = useRef<Song[]>([]);
  const currentRef = useRef<string | null>(null);
  /** The place in each song, in seconds */
  const placesRef = useRef(new Map<string, number>());
  /** Songs that the browser already has. They start at once. */
  const readyRef = useRef(new Map<string, string>());

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/christmas/music');
      const data = (await response.json()) as { status?: 'none' | 'locked' | 'open'; songs?: Song[] };
      setSongs(data.songs ?? []);
      setStatus(data.status ?? 'none');
    } catch {
      setStatus('none');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const start = useCallback((id: string) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (currentRef.current !== id) {
      if (currentRef.current) placesRef.current.set(currentRef.current, audio.ended ? 0 : audio.currentTime);
      currentRef.current = id;
      audio.src = readyRef.current.get(id) ?? addressOf(id);
      const place = placesRef.current.get(id) ?? 0;
      if (place) audio.addEventListener('loadedmetadata', () => { if (currentRef.current === id) audio.currentTime = place; }, { once: true });
    }
    // The browser refuses sound before the first tap. The next tap tries again.
    void audio.play().catch(() => {});
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.volume = 0.75;
    audioRef.current = audio;
    const onEnd = () => {
      const list = queueRef.current;
      const next = list[(list.findIndex(({ id }) => id === currentRef.current) + 1) % list.length];
      if (next) start(next.id);
    };
    const onTap = () => {
      if (audio.paused && queueRef.current.length) start(currentRef.current ?? queueRef.current[0].id);
    };
    audio.addEventListener('ended', onEnd);
    window.addEventListener('click', onTap);
    window.addEventListener('keydown', onTap);
    return () => {
      window.removeEventListener('click', onTap);
      window.removeEventListener('keydown', onTap);
      audio.removeEventListener('ended', onEnd);
      audio.pause();
      audioRef.current = null;
      currentRef.current = null;
    };
  }, [start]);

  useEffect(() => {
    const list = on ? choose(songs) : [];
    queueRef.current = list;
    if (!list.length) audioRef.current?.pause();
    else if (currentRef.current !== list[0].id || audioRef.current?.paused) start(list[0].id);
  }, [choose, on, songs, start]);

  // Get the songs before the pilot needs them, one at a time. The song of the menu comes first.
  useEffect(() => {
    if (!on) return;
    const stop = new AbortController();
    const ready = readyRef.current;
    void (async () => {
      for (const { id } of new Set([...songsForMenu(songs), ...songs])) {
        if (ready.has(id)) continue;
        try {
          const blob = await downloadSong(id, stop.signal);
          if (stop.signal.aborted) return;
          ready.set(id, URL.createObjectURL(blob));
        } catch {
          // The browser can still play the song from the server.
          if (stop.signal.aborted) return;
        }
      }
    })();
    return () => stop.abort();
  }, [on, songs]);

  useEffect(() => {
    const ready = readyRef.current;
    return () => {
      for (const address of ready.values()) URL.revokeObjectURL(address);
      ready.clear();
    };
  }, []);

  /** Play the song of this moment from its start. */
  const restart = useCallback(() => {
    placesRef.current.clear();
    if (audioRef.current) audioRef.current.currentTime = 0;
  }, []);

  const unlock = useCallback(async (passcode: string): Promise<string | null> => {
    try {
      const response = await fetch('/api/christmas/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      if (!response.ok) return ((await response.json()) as { error?: string }).error ?? 'Could not open the music.';
      await load();
      return null;
    } catch {
      return 'Could not open the music. Check the connection.';
    }
  }, [load]);

  return { status, unlock, restart };
}
