import { seededRandom } from '@/lib/paper-tear';

/** Draws one velvet curtain. Light catches the edge of each fold, and the middle of a fold stays dark. */
export function drawVelvet(canvas: HTMLCanvasElement, width: number, height: number, seed: number) {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const [w, h] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
  const context = canvas.getContext('2d');
  if (!context) return;
  canvas.width = w;
  canvas.height = h;
  const random = seededRandom(seed);
  const folds = Math.max(5, Math.round(width / 26));
  const wave = Array.from({ length: folds + 2 }, () => ({ wide: 0.7 + random() * 0.6, deep: 0.55 + random() * 0.45, lean: random() * 2 - 1 }));
  const total = wave.reduce((sum, { wide }) => sum + wide, 0);
  const edges: number[] = [0];
  for (const { wide } of wave) edges.push(edges[edges.length - 1] + wide / total);

  // Work on a small picture first. The soft folds do not need more points.
  const [sw, sh] = [Math.min(w, 420), Math.min(h, 420)];
  const small = document.createElement('canvas');
  [small.width, small.height] = [sw, sh];
  const ink = small.getContext('2d');
  if (!ink) return;
  const picture = ink.createImageData(sw, sh);
  for (let y = 0; y < sh; y += 1) {
    const down = y / sh;
    for (let x = 0; x < sw; x += 1) {
      // Each fold moves a little to the side as it falls.
      const across = Math.min(0.9999, Math.max(0, x / sw + Math.sin(down * 3.1 + (x / sw) * 9) * 0.006 * down));
      let i = 0;
      while (i < wave.length - 1 && across > edges[i + 1]) i += 1;
      const { deep, lean } = wave[i];
      const at = (across - edges[i]) / (edges[i + 1] - edges[i]);
      const angle = Math.sin(at * Math.PI * 2 + lean * 0.35 * down);
      const top = Math.cos((at - 0.5) * Math.PI);
      // Velvet is bright where the cloth turns away, not where it faces the light.
      const rim = Math.abs(angle) ** 2.6 * (angle > 0 ? 0.5 : 0.17);
      const light = (0.17 + 0.2 * top * deep + rim * deep) * (1.08 - 0.42 * down) * (0.62 + 0.38 * Math.min(1, down * 9));
      const grain = 1 + (random() - 0.5) * 0.13;
      const at4 = (y * sw + x) * 4;
      picture.data[at4] = Math.min(255, (light * 262 + rim * 62) * grain);
      picture.data[at4 + 1] = Math.min(255, (light * 34 + rim * 36) * grain);
      picture.data[at4 + 2] = Math.min(255, (light * 58 + rim * 46) * grain);
      picture.data[at4 + 3] = 255;
    }
  }
  ink.putImageData(picture, 0, 0);
  context.imageSmoothingQuality = 'high';
  context.drawImage(small, 0, 0, w, h);

  // The hem has a gold cord and a dark line of shadow.
  const hem = Math.max(10, h * 0.022);
  const gold = context.createLinearGradient(0, h - hem, 0, h);
  gold.addColorStop(0, '#5f3f12');
  gold.addColorStop(0.35, '#e6bd6a');
  gold.addColorStop(0.6, '#a9762a');
  gold.addColorStop(1, '#3f270a');
  context.fillStyle = gold;
  context.fillRect(0, h - hem, w, hem);
  context.strokeStyle = 'rgb(60 36 8 / 0.55)';
  context.lineWidth = Math.max(1, scale);
  for (let x = -hem; x < w; x += hem * 0.42) {
    context.beginPath();
    context.moveTo(x, h);
    context.lineTo(x + hem * 0.8, h - hem);
    context.stroke();
  }
}
