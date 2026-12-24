import { useCallback, useEffect, useRef, useState } from 'react';
import { songsForMission, type Song } from '@/lib/flight/playlist';

/** Plays the songs. If the server has a passcode, the browser gets the songs only after the passcode. */
export function useMusic() {
  const [status, setStatus] = useState<'none' | 'locked' | 'open'>('none');
  const [songs, setSongs] = useState<Song[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const songsRef = useRef<Song[]>([]);
  /** The songs that play in turn. */
  const queueRef = useRef<Song[]>([]);
  const currentRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/christmas/music');
      const data = (await response.json()) as { status?: 'none' | 'locked' | 'open'; songs?: Song[] };
      songsRef.current = data.songs ?? [];
      setSongs(songsRef.current);
      setStatus(data.status ?? 'none');
    } catch {
      setStatus('none');
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, [load]);

  const start = useCallback((id: string) => {
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.volume = 0.75;
      audio.addEventListener('ended', () => {
        const list = queueRef.current;
        const next = list[(list.findIndex((song) => song.id === currentRef.current) + 1) % list.length];
        if (next) start(next.id);
      });
      audioRef.current = audio;
    }
    if (currentRef.current !== id) audio.src = `/api/christmas/music/${id}`;
    currentRef.current = id;
    void audio.play().then(() => setPlaying(id)).catch(() => setPlaying(null));
  }, []);

  /** Play one song from the list. The other songs follow it. */
  const play = useCallback((id: string) => {
    queueRef.current = songsRef.current;
    start(id);
  }, [start]);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    setPlaying(null);
  }, []);

  /** Start a song for a mission. */
  const playForMission = useCallback((campaign: string, sector: string) => {
    const all = songsRef.current;
    if (!all.length) return;
    const list = songsForMission(all, campaign, sector);
    queueRef.current = list;
    const current = list.find(({ id }) => id === currentRef.current);
    if (current && audioRef.current?.paused === false) return;
    start((current ?? list[Math.floor(Math.random() * list.length)]).id);
  }, [start]);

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

  return { status, songs, playing, play, stop, playForMission, unlock };
}
