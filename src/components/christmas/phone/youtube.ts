/** Loads the official player of YouTube. https://developers.google.com/youtube/iframe_api_reference */

export interface Player {
  playVideo(): void;
  mute(): void;
  unMute(): void;
  getCurrentTime(): number;
  destroy(): void;
}

interface PlayerOptions {
  host: string;
  videoId: string;
  width: string;
  height: string;
  playerVars: Record<string, string | number>;
  events: { onReady: () => void; onStateChange: (event: { data: number }) => void; onError: () => void };
}

interface YouTube {
  Player: new (element: HTMLElement, options: PlayerOptions) => Player;
}

declare global {
  interface Window {
    YT?: Partial<YouTube>;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const STATE = { ended: 0, playing: 1, paused: 2 };

let loading: Promise<YouTube> | null = null;

export function loadYouTube() {
  loading ??= new Promise<YouTube>((resolve, reject) => {
    const ready = () => resolve(window.YT as YouTube);
    if (window.YT?.Player) {
      ready();
      return;
    }
    window.onYouTubeIframeAPIReady = ready;
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      // The next call tries again.
      loading = null;
      script.remove();
      reject(new Error('YouTube did not load.'));
    };
    document.head.append(script);
  });
  return loading;
}
