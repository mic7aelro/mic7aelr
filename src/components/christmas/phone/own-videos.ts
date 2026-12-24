import { CONTACTS, type Contact } from '@/data/phone';
import { STATE, type Player } from './youtube';

/** Keeps the call videos in this browser. The page never sends them to a server. */

export type OwnVideos = Partial<Record<string, Blob>>;

const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('pretend-phone', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('videos');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error ?? new Error('The browser did not open the storage.'));
});

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction('videos', mode);
      const request = work(transaction.objectStore('videos'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error ?? new Error('The browser did not keep the video.'));
      transaction.onabort = transaction.onerror;
    });
  } finally {
    database.close();
  }
}

export async function readVideos(): Promise<OwnVideos> {
  const found = await Promise.all(CONTACTS.map(async ({ id }) => [id, await run<Blob | undefined>('readonly', (store) => store.get(id))] as const));
  return Object.fromEntries(found.filter(([, video]) => video));
}

export async function keepVideo(id: string, video: Blob) {
  await run('readwrite', (store) => store.put(video, id));
  void navigator.storage?.persist?.().catch(() => false);
}

export const removeVideos = () => run('readwrite', (store) => store.clear());

const lengthOf = (file: Blob) => new Promise<number>((resolve) => {
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  const end = (seconds: number) => { clearTimeout(timer); URL.revokeObjectURL(url); video.removeAttribute('src'); resolve(seconds); };
  const timer = setTimeout(() => end(0), 6000);
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;
  video.onloadedmetadata = () => end(video.duration);
  video.onerror = () => end(0);
  video.src = url;
  video.load();
});

/** Find the contact of a file. The Photos app of a phone can change the name of a file, so the length also counts. */
export async function contactOf(file: File): Promise<Contact | undefined> {
  const byName = CONTACTS.find(({ own }) => file.name.toLowerCase().includes(own.word));
  if (byName) return byName;
  const seconds = await lengthOf(file);
  return CONTACTS.find(({ own }) => Math.abs(own.length - seconds) < 1);
}

/** Play a video of this browser. It has the same controls as the player of YouTube. */
export function createOwnPlayer(holder: HTMLElement, file: Blob, { start, end }: Contact['own'], events: { onStateChange: (event: { data: number }) => void; onError: () => void }): Player {
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  let over = false;
  const toStart = () => { if (video.currentTime < start) video.currentTime = start; };
  const tell = (data: number) => { if (!over) events.onStateChange({ data }); };
  const finish = () => {
    if (over) return;
    tell(STATE.ended);
    over = true;
  };
  video.playsInline = true;
  video.preload = 'auto';
  video.addEventListener('loadedmetadata', toStart);
  video.addEventListener('playing', () => tell(STATE.playing));
  video.addEventListener('pause', () => tell(STATE.paused));
  video.addEventListener('ended', finish);
  video.addEventListener('timeupdate', () => { if (video.currentTime >= end) finish(); });
  video.addEventListener('error', () => { if (!over) events.onError(); });
  video.src = url;
  holder.replaceChildren(video);
  video.load();
  const play = () => { video.play().catch(() => tell(STATE.paused)); };
  // If the browser stopped the start, a tap on the picture starts the call.
  video.addEventListener('click', () => { if (video.paused) play(); });
  return {
    playVideo: play,
    mute: () => { video.muted = true; },
    unMute: () => { video.muted = false; },
    getCurrentTime: () => video.currentTime,
    destroy: () => {
      over = true;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    },
  };
}
