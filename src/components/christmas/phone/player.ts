/** Plays a call. The file comes from the server of this site, part by part. */

export interface Player {
  play(): void;
  mute(muted: boolean): void;
  seconds(): number;
  close(): void;
}

export function createPlayer(holder: HTMLElement, address: string, events: { onPlay: () => void; onPause: () => void; onEnd: () => void; onError: () => void }): Player {
  const video = document.createElement('video');
  let over = false;
  const tell = (event: () => void) => () => { if (!over) event(); };
  video.playsInline = true;
  video.preload = 'auto';
  video.addEventListener('playing', tell(events.onPlay));
  video.addEventListener('pause', () => { if (!over && !video.ended) events.onPause(); });
  video.addEventListener('ended', tell(events.onEnd));
  video.addEventListener('error', tell(events.onError));
  video.src = address;
  holder.replaceChildren(video);
  video.load();
  const play = () => { video.play().catch(tell(events.onPause)); };
  // If the browser stopped the start, a tap on the picture starts the call.
  video.addEventListener('click', () => { if (video.paused) play(); });
  return {
    play,
    mute: (muted) => { video.muted = muted; },
    seconds: () => video.currentTime,
    close: () => {
      over = true;
      video.pause();
      video.removeAttribute('src');
      video.load();
    },
  };
}
