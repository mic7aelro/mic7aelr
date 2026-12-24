import type { PaperPattern } from '@/data/christmas';
import { COLUMNS, clamp, gapAt, seededRandom, type Tear } from '@/lib/paper-tear';

const BERRY = '#b3243b';
const BERRY_DARK = '#8d1a2d';
const PINE = '#1f5a47';
const PINE_DARK = '#17483a';
const SNOW = '#f3f7f6';

/** Extra canvas around the paper, in CSS pixels. The bow and the loose paper use this space. */
export const BLEED = { top: 190, side: 72, bottom: 190 };

export interface PaperSize {
  width: number;
  height: number;
  scale: number;
}

interface PaperStyle {
  base: string;
  ribbon: [string, string];
  scraps: string[];
}

const STYLES: Record<PaperPattern, PaperStyle> = {
  flowers: { base: SNOW, ribbon: [BERRY, BERRY_DARK], scraps: [BERRY, SNOW, PINE] },
  stars: { base: '#143229', ribbon: [SNOW, '#cfdbd8'], scraps: [PINE_DARK, SNOW] },
  stripes: { base: SNOW, ribbon: [PINE, PINE_DARK], scraps: [BERRY, SNOW] },
  hearts: { base: BERRY, ribbon: [SNOW, '#cfdbd8'], scraps: [BERRY, SNOW] },
  plaid: { base: PINE, ribbon: [BERRY, BERRY_DARK], scraps: [PINE, SNOW] },
  confetti: { base: '#dfeae7', ribbon: [BERRY, BERRY_DARK], scraps: [BERRY, PINE, SNOW] },
};

type Context = CanvasRenderingContext2D;

function drawHeart(ctx: Context, x: number, y: number, size: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, 0.45);
  ctx.bezierCurveTo(-0.9, -0.1, -0.5, -0.75, 0, -0.3);
  ctx.bezierCurveTo(0.5, -0.75, 0.9, -0.1, 0, 0.45);
  ctx.fill();
  ctx.restore();
}

function drawFlower(ctx: Context, x: number, y: number, size: number, angle: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = PINE;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * size * 1.25, size * 0.95, size * 0.62, size * 0.26, side * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  for (let petal = 0; petal < 5; petal += 1) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.62, size * 0.4, size * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = SNOW;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A star with four points. */
function drawStar(ctx: Context, x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x, y, x + size, y);
  ctx.quadraticCurveTo(x, y, x, y + size);
  ctx.quadraticCurveTo(x, y, x - size, y);
  ctx.quadraticCurveTo(x, y, x, y - size);
  ctx.fill();
}

function drawPattern(ctx: Context, pattern: PaperPattern, width: number, height: number, seed: number) {
  const random = seededRandom(seed);
  ctx.fillStyle = STYLES[pattern].base;
  ctx.fillRect(0, 0, width, height);

  if (pattern === 'stripes') {
    // Each wide berry stripe has one thin stripe next to it, like a candy cane.
    ctx.save();
    ctx.rotate(-Math.PI / 5);
    ctx.fillStyle = BERRY;
    for (let x = -height; x < width + height; x += 58) {
      ctx.fillRect(x, -height, 26, (width + height) * 2);
      ctx.fillRect(x + 36, -height, 4, (width + height) * 2);
    }
    ctx.restore();
  }

  if (pattern === 'hearts') {
    ctx.fillStyle = SNOW;
    for (let row = 0, y = 18; y < height + 20; row += 1, y += 38) {
      for (let x = row % 2 ? 0 : 24; x < width + 24; x += 48) {
        drawHeart(ctx, x, y, row % 2 ? 11 : 17, (random() - 0.5) * 0.5);
      }
    }
  }

  if (pattern === 'flowers') {
    for (let row = 0, y = 26; y < height + 30; row += 1, y += 46) {
      for (let x = row % 2 ? 2 : 32; x < width + 30; x += 60) {
        const small = random() > 0.6;
        drawFlower(ctx, x + (random() - 0.5) * 8, y, small ? 9 : 14, random() * Math.PI, small ? '#d8707f' : BERRY);
      }
    }
  }

  if (pattern === 'stars') {
    ctx.fillStyle = SNOW;
    for (let y = 12; y < height + 20; y += 27) {
      for (let x = 12; x < width + 20; x += 27) {
        const [px, py, kind] = [x + (random() - 0.5) * 22, y + (random() - 0.5) * 22, random()];
        if (kind > 0.8) {
          drawStar(ctx, px, py, 9 + random() * 9);
        } else {
          ctx.globalAlpha = 0.45 + random() * 0.55;
          ctx.beginPath();
          ctx.arc(px, py, 0.8 + random() * 1.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  if (pattern === 'plaid') {
    ctx.fillStyle = 'rgba(8, 34, 27, 0.42)';
    for (let x = 14; x < width; x += 72) ctx.fillRect(x, 0, 30, height);
    for (let y = 14; y < height; y += 72) ctx.fillRect(0, y, width, 30);
    ctx.fillStyle = 'rgba(243, 247, 246, 0.72)';
    for (let x = 62; x < width; x += 72) ctx.fillRect(x, 0, 2.5, height);
    for (let y = 62; y < height; y += 72) ctx.fillRect(0, y, width, 2.5);
  }

  if (pattern === 'confetti') {
    const colors = [BERRY, PINE, '#ffffff'];
    for (let y = 16; y < height + 20; y += 32) {
      for (let x = 16; x < width + 20; x += 32) {
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        ctx.beginPath();
        ctx.arc(x + (random() - 0.5) * 18, y + (random() - 0.5) * 18, 4 + random() * 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/**
 * Real paper has small creases. This picture holds the light on them: gray is flat paper, a light point faces the lamp
 * and a dark point turns away.
 */
function createCreases(width: number, height: number, seed: number) {
  const random = seededRandom(seed * 31 + 7);
  const [w, h] = [Math.max(2, Math.round(width / 1.5)), Math.max(2, Math.round(height / 1.5))];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Each crease is a line. The paper is a little higher on the line and falls on the two sides.
  const creases = Array.from({ length: 17 }, (_, i) => {
    // Some creases start at a corner of the box, where a person folds the paper.
    const corner = i < 8;
    const x = corner ? (i % 2) * w : random() * w;
    const y = corner ? (i % 4 < 2 ? 0 : 1) * h : random() * h;
    const angle = corner ? Math.atan2(h / 2 - y, w / 2 - x) + (random() - 0.5) * 1.1 : random() * Math.PI * 2;
    return { x, y, dx: Math.cos(angle), dy: Math.sin(angle), long: (corner ? 0.24 : 0.12) * w * (0.5 + random()), wide: 2 + random() * 6, high: (random() - 0.35) * (corner ? 1.5 : 0.9) };
  });
  const waves = Array.from({ length: 5 }, () => ({ x: (random() - 0.5) * 0.07, y: (random() - 0.5) * 0.07, start: random() * 7, high: 0.5 + random() * 0.9 }));
  const heights = new Float32Array((w + 1) * (h + 1));
  for (let y = 0; y <= h; y += 1) {
    for (let x = 0; x <= w; x += 1) {
      let high = 0;
      for (const wave of waves) high += Math.sin(x * wave.x + y * wave.y + wave.start) * wave.high;
      for (const crease of creases) {
        const [ax, ay] = [x - crease.x, y - crease.y];
        const along = ax * crease.dx + ay * crease.dy;
        if (along < -crease.long * 0.2 || along > crease.long * 1.3) continue;
        const away = Math.abs(ax * crease.dy - ay * crease.dx + Math.sin(along * 0.09) * 1.4);
        const end = clamp(1 - Math.max(0, along - crease.long * 0.5) / (crease.long * 0.8), 0, 1) * clamp(1 + along / (crease.long * 0.2), 0, 1);
        high += Math.exp(-away / crease.wide) * crease.high * end * 2.6;
      }
      heights[y * (w + 1) + x] = high;
    }
  }
  const picture = ctx.createImageData(w, h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const at = y * (w + 1) + x;
      const slope = (heights[at] - heights[at + 1]) * -0.62 + (heights[at] - heights[at + w + 1]) * -0.78;
      const light = 128 + clamp(slope * 74, -62, 70) + (random() - 0.5) * 5;
      const to = (y * w + x) * 4;
      picture.data[to] = light;
      picture.data[to + 1] = light;
      picture.data[to + 2] = light;
      picture.data[to + 3] = 255;
    }
  }
  ctx.putImageData(picture, 0, 0);
  return canvas;
}

/** The light in the room, the creases and the round edges of the box */
function drawFolds(ctx: Context, width: number, height: number, seed: number) {
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.globalCompositeOperation = 'hard-light';
  ctx.globalAlpha = 0.72;
  ctx.drawImage(createCreases(width, height, seed), 0, 0, width, height);
  ctx.restore();

  const light = ctx.createLinearGradient(0, 0, width, height);
  light.addColorStop(0, 'rgba(255, 246, 224, 0.17)');
  light.addColorStop(0.38, 'rgba(255, 246, 224, 0)');
  light.addColorStop(1, 'rgba(6, 26, 20, 0.4)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  // A soft shine goes across the coated paper.
  const shine = ctx.createLinearGradient(0, height * 0.1, width, height * 0.75);
  shine.addColorStop(0.2, 'rgba(255, 255, 255, 0)');
  shine.addColorStop(0.31, 'rgba(255, 255, 255, 0.17)');
  shine.addColorStop(0.36, 'rgba(255, 255, 255, 0.06)');
  shine.addColorStop(0.46, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, width, height);

  const edge = (x0: number, y0: number, x1: number, y1: number, color: string, strength: number) => {
    const fold = ctx.createLinearGradient(x0, y0, x1, y1);
    fold.addColorStop(0, `rgba(${color}, ${strength})`);
    fold.addColorStop(0.35, `rgba(${color}, ${strength * 0.35})`);
    fold.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = fold;
    ctx.fillRect(0, 0, width, height);
  };
  edge(0, 0, 20, 0, '6, 26, 20', 0.3);
  edge(width, 0, width - 26, 0, '6, 26, 20', 0.46);
  edge(0, height, 0, height - 30, '6, 26, 20', 0.5);
  // The lamp is above, so the upper edge is bright.
  edge(0, 0, 0, 7, '255, 250, 236', 0.6);
}

type Satin = { color: string; dark: string; light: string };

const satinOf = ([color, dark]: [string, string]): Satin => ({ color, dark, light: color === SNOW ? '#ffffff' : color === BERRY ? '#ee7484' : '#58a088' });

/** Thin threads go across a satin ribbon. */
function drawThreads(ctx: Context, x: number, y: number, width: number, height: number) {
  for (let i = 0; i < height; i += 1.5) {
    ctx.fillStyle = 'rgba(20, 4, 10, 0.045)';
    ctx.fillRect(x, y + i, width, 0.5);
  }
}

/** A large present has a larger ribbon. */
const ribbonScale = ({ width, height }: Pick<PaperSize, 'width' | 'height'>) => clamp(Math.min(width, height * 1.25) / 310, 1, 1.6);

function drawRibbon(ctx: Context, x: number, height: number, pair: [string, string], size: number) {
  const { color, dark, light } = satinOf(pair);
  const wide = 34 * size;
  const left = x - wide / 2;
  const shadow = ctx.createLinearGradient(left - 9, 0, left + wide + 13, 0);
  shadow.addColorStop(0, 'rgba(6, 26, 20, 0)');
  shadow.addColorStop(0.25, 'rgba(6, 26, 20, 0.32)');
  shadow.addColorStop(0.75, 'rgba(6, 26, 20, 0.42)');
  shadow.addColorStop(1, 'rgba(6, 26, 20, 0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(left - 9, 0, wide + 22, height);
  const across = ctx.createLinearGradient(left, 0, left + wide, 0);
  across.addColorStop(0, dark);
  across.addColorStop(0.07, light);
  across.addColorStop(0.13, color);
  across.addColorStop(0.5, color);
  across.addColorStop(0.88, color);
  across.addColorStop(0.94, light);
  across.addColorStop(1, dark);
  ctx.fillStyle = across;
  ctx.fillRect(left, 0, wide, height);
  // Satin has wide bands of light and shade along its length.
  const down = ctx.createLinearGradient(0, 0, 0, height);
  for (const [at, tone, strength] of [[0, 0, 0.42], [0.12, 0, 0.05], [0.24, 255, 0.34], [0.36, 255, 0.04], [0.55, 0, 0.16], [0.7, 255, 0.2], [0.82, 0, 0.06], [1, 0, 0.5]]) {
    down.addColorStop(at, tone ? `rgba(255, 255, 255, ${strength})` : `rgba(20, 4, 10, ${strength})`);
  }
  ctx.fillStyle = down;
  ctx.fillRect(left, 0, wide, height);
  drawThreads(ctx, left, 0, wide, height);
}

/** One loop of the bow, from the knot to the right. `size` is 1 for the front loop. */
function drawLoop(ctx: Context, { color, dark, light }: Satin, size: number) {
  ctx.save();
  ctx.scale(size, size);
  const outside = new Path2D('M0 -3 C14 -46 60 -62 69 -35 C76 -9 32 9 0 3 Z');
  const inside = new Path2D('M13 -10 C24 -34 54 -47 58 -32 C60 -17 32 -6 13 -7 Z');
  const satin = ctx.createLinearGradient(12, -52, 40, 8);
  satin.addColorStop(0, dark);
  satin.addColorStop(0.2, color);
  satin.addColorStop(0.38, light);
  satin.addColorStop(0.52, color);
  satin.addColorStop(0.8, color);
  satin.addColorStop(1, dark);
  ctx.fillStyle = satin;
  ctx.fill(outside);

  // The hollow side of the loop is in the shade.
  const hollow = ctx.createLinearGradient(14, 0, 60, -26);
  hollow.addColorStop(0, 'rgba(24, 4, 12, 0.72)');
  hollow.addColorStop(0.6, 'rgba(24, 4, 12, 0.42)');
  hollow.addColorStop(1, 'rgba(24, 4, 12, 0.16)');
  ctx.fillStyle = dark;
  ctx.fill(inside);
  ctx.fillStyle = hollow;
  ctx.fill(inside);

  // Small folds come together at the knot.
  ctx.save();
  ctx.clip(outside);
  ctx.lineCap = 'round';
  for (const [x, y, bend, tone, wide] of [[46, -52, -15, 0, 2.6], [57, -50, -12, 1, 1.6], [54, 4, 3, 0, 2.4], [62, -4, 5, 1, 1.5], [34, 8, 5, 0, 1.6]]) {
    const fold = ctx.createLinearGradient(0, 0, x, y);
    const ink = tone ? '255, 255, 255' : '24, 4, 12';
    fold.addColorStop(0, `rgba(${ink}, 0.5)`);
    fold.addColorStop(1, `rgba(${ink}, 0)`);
    ctx.strokeStyle = fold;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(4, y < 0 ? -3 : 1);
    ctx.quadraticCurveTo(x * 0.4, y * 0.3 + bend, x, y);
    ctx.stroke();
  }
  // The upper edge catches the lamp. Only the inner half of this line shows.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2.2;
  ctx.stroke(outside);
  ctx.restore();
  ctx.restore();
}

function drawTail(ctx: Context, { color, dark, light }: Satin) {
  const tail = new Path2D('M2 -4 C22 0 27 18 41 43 L29 38 L21 50 C15 30 15 12 -1 5 Z');
  const satin = ctx.createLinearGradient(4, 0, 34, 46);
  satin.addColorStop(0, dark);
  satin.addColorStop(0.3, color);
  satin.addColorStop(0.46, light);
  satin.addColorStop(0.6, color);
  satin.addColorStop(1, dark);
  ctx.fillStyle = satin;
  ctx.fill(tail);
  ctx.strokeStyle = 'rgba(24, 4, 12, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke(new Path2D('M4 1 C18 10 20 24 28 38'));
}

/** `loose` goes from 0 (a tied bow) to 1 (an open ribbon). The loops get small and the tails get long. */
function drawBow(ctx: Context, x: number, pair: [string, string], size: number, loose = 0) {
  const satin = satinOf(pair);
  const scale = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) * size;
  const [loop, tail] = [Math.max(0.04, 1 - loose * 1.05), 1 + loose * 0.95];
  /** A shadow falls down and to the right of each part. */
  const shade = (far: number, strength: number) => {
    ctx.shadowColor = `rgba(4, 16, 12, ${strength})`;
    ctx.shadowBlur = far * 2.2 * scale;
    ctx.shadowOffsetX = far * 0.4 * scale;
    ctx.shadowOffsetY = far * scale;
  };
  const onSides = (draw: () => void) => {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      draw();
      ctx.restore();
    }
  };
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(size, size);
  onSides(() => {
    shade(5, 0.5);
    ctx.scale(1 - loose * 0.45, tail);
    drawTail(ctx, satin);
  });
  // The two loops at the back look out from under the front loops.
  onSides(() => {
    shade(5, 0.42);
    ctx.rotate(0.5 + loose * 0.5);
    ctx.scale(loop, loop);
    drawLoop(ctx, { ...satin, light: satin.color }, 0.8);
  });
  onSides(() => {
    shade(6, 0.5);
    ctx.rotate(loose * 0.5);
    ctx.scale(loop, loop);
    drawLoop(ctx, satin, 1);
  });
  shade(4, 0.55);
  const knot = 1 - loose * 0.5;
  ctx.scale(knot, knot);
  const round = ctx.createLinearGradient(-13, -14, 13, 10);
  round.addColorStop(0, satin.color);
  round.addColorStop(0.3, satin.light);
  round.addColorStop(0.55, satin.color);
  round.addColorStop(1, satin.dark);
  ctx.fillStyle = round;
  ctx.fill(new Path2D('M-11 -15 C-4 -19 5 -19 11 -15 C15 -7 15 1 11 9 C4 13 -5 13 -11 9 C-15 1 -15 -7 -11 -15 Z'));
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(24, 4, 12, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke(new Path2D('M-5 -15 C-7 -6 -6 3 -4 9 M4 -16 C7 -7 6 2 5 10'));
  ctx.restore();
}

/** Draw the paper one time. Each frame then copies this image. The pile also shows the ribbon in the image. */
export function createPaper(pattern: PaperPattern, seed: number, size: PaperSize, ribbon = false): HTMLCanvasElement {
  const { width, height, scale } = size;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((width + BLEED.side * 2) * scale);
  canvas.height = Math.round((height + BLEED.top + BLEED.bottom) * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);
  ctx.translate(BLEED.side, BLEED.top);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  drawPattern(ctx, pattern, width, height, seed);
  drawFolds(ctx, width, height, seed);
  if (ribbon) drawRibbon(ctx, width * 0.5, height, STYLES[pattern].ribbon, ribbonScale(size));
  ctx.restore();
  if (ribbon) drawBow(ctx, width * 0.5, STYLES[pattern].ribbon, ribbonScale(size));
  return canvas;
}

export const scrapColors = (pattern: PaperPattern) => STYLES[pattern].scraps;

/** `undone` goes from 0 to 1. First the bow opens. Then the ribbon slides up and away. */
function drawTie({ ctx, size }: Frame, pattern: PaperPattern, undone: number) {
  if (undone >= 1) return;
  const { ribbon } = STYLES[pattern];
  const loose = clamp(undone / 0.55, 0, 1);
  const away = clamp((undone - 0.4) / 0.6, 0, 1) ** 2;
  const x = size.width * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size.width, size.height);
  ctx.clip();
  ctx.translate(Math.sin(away * 7) * 9 * away, -away * size.height * 1.08);
  drawRibbon(ctx, x, size.height, ribbon, ribbonScale(size));
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = clamp((1 - away) / 0.35, 0, 1);
  ctx.translate(x + Math.sin(away * 5) * 26, -away * 150);
  ctx.rotate(Math.sin(loose * Math.PI) * 0.12 + away * 0.7);
  ctx.translate(-x, 0);
  drawBow(ctx, x, ribbon, ribbonScale(size), loose);
  ctx.restore();
}

export interface TornEdge {
  /** Offsets of the torn line, in CSS pixels. */
  jag: number[];
  /** Width of the white paper core that shows along the upper and lower edges. */
  upperCore: number[];
  lowerCore: number[];
}

export function createTornEdge(seed: number): TornEdge {
  const random = seededRandom(seed);
  const points = (low: number, high: number) => Array.from({ length: COLUMNS + 1 }, () => low + random() * (high - low));
  return { jag: points(-3.5, 3.5), upperCore: points(1, 5), lowerCore: points(2, 9) };
}

export interface Scrap {
  x: number;
  y: number;
  driftX: number;
  driftY: number;
  size: number;
  spin: number;
  color: string;
}

export function createScraps(pattern: PaperPattern, seed: number): Scrap[] {
  const random = seededRandom(seed + 1);
  const colors = STYLES[pattern].scraps;
  return Array.from({ length: 22 }, (_, index) => ({
    x: random(),
    y: (random() - 0.5) * 0.12,
    driftX: (random() - 0.5) * 170,
    driftY: -40 - random() * 150,
    size: 5 + random() * 10,
    spin: (random() - 0.5) * 14,
    color: colors[index % colors.length],
  }));
}

interface Frame {
  ctx: Context;
  paper: HTMLCanvasElement;
  size: PaperSize;
  tear: Tear;
  edge: TornEdge;
}

type Side = 'upper' | 'lower';

/** Height of one torn edge, in CSS pixels. `core` moves the edge back to show the white paper. */
function edgeY({ tear, edge, size }: Frame, side: Side, column: number, core: boolean) {
  const middle = tear.heights[column] * size.height + edge.jag[column];
  const gap = gapAt(tear, column) * size.height;
  // The core is thin at the end of the tear, so the tear ends in a point.
  const open = clamp(gap / 8, 0, 1);
  if (side === 'upper') return middle - gap - (core ? edge.upperCore[column] * open : 0);
  return middle + gap + (core ? edge.lowerCore[column] * open : 0);
}

function traceHole(frame: Frame, core: boolean) {
  const { ctx, tear, size } = frame;
  const step = size.width / COLUMNS;
  // The hole continues past the side of the paper, so no thin line of paper stays there.
  const x = (column: number) => (column === 0 ? -2 : column === COLUMNS ? size.width + 2 : column * step);
  ctx.beginPath();
  for (let i = tear.first; i <= tear.last; i += 1) ctx.lineTo(x(i), edgeY(frame, 'upper', i, core));
  for (let i = tear.last; i >= tear.first; i -= 1) ctx.lineTo(x(i), edgeY(frame, 'lower', i, core));
  ctx.closePath();
}

function clear({ ctx, paper }: Frame) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, paper.width, paper.height);
}

function setCssPixels({ ctx, size }: Frame) {
  ctx.setTransform(size.scale, 0, 0, size.scale, BLEED.side * size.scale, BLEED.top * size.scale);
}

function drawPaper({ ctx, paper, size }: Frame) {
  ctx.drawImage(paper, -BLEED.side, -BLEED.top, paper.width / size.scale, paper.height / size.scale);
}

/** Shade the gift below the paper. The shade makes the opening easy to see on white paper. */
function drawShade({ ctx, size }: Frame, strength: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  // The box is dark near its sides, where the paper is close to the gift.
  const [middleX, middleY] = [size.width / 2, size.height / 2];
  const shade = ctx.createRadialGradient(middleX, middleY, 0, middleX, middleY, Math.hypot(middleX, middleY));
  shade.addColorStop(0, `rgba(6, 26, 20, ${0.24 * strength})`);
  shade.addColorStop(1, `rgba(6, 26, 20, ${0.6 * strength})`);
  ctx.fillStyle = shade;
  ctx.fillRect(1, 1, size.width - 2, size.height - 2);
  ctx.restore();
}

/** Draw the present while the paper is whole or partly torn. */
export function drawWrapped(frame: Frame, pattern: PaperPattern, undone: number) {
  const { ctx, tear } = frame;
  clear(frame);
  setCssPixels(frame);
  drawPaper(frame);
  if (tear.last <= tear.first) {
    drawTie(frame, pattern, undone);
    return;
  }

  // `source-atop` keeps the white core on the paper.
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = '#ffffff';
  traceHole(frame, true);
  ctx.fill();
  // The torn lip bends up. It has a dark line on the print and a soft shade on the white core.
  ctx.lineJoin = 'round';
  for (const [wide, color] of [[9, 'rgba(6, 26, 20, 0.1)'], [4.5, 'rgba(6, 26, 20, 0.16)'], [1.2, 'rgba(6, 26, 20, 0.34)']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    traceHole(frame, true);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'destination-out';
  traceHole(frame, false);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  drawShade(frame, 1);
  drawTie(frame, pattern, undone);
}

function drawPiece(frame: Frame, side: Side, time: number) {
  const { ctx, size } = frame;
  const step = size.width / COLUMNS;
  const far = side === 'upper' ? -BLEED.top : size.height + 4;

  const trace = (core: boolean) => {
    ctx.beginPath();
    ctx.moveTo(-BLEED.side, far);
    for (let i = 0; i <= COLUMNS; i += 1) ctx.lineTo(i * step, edgeY(frame, side, i, core));
    ctx.lineTo(size.width + BLEED.side, far);
    ctx.closePath();
  };

  // The upper piece lifts and turns. The lower piece falls.
  const lift = side === 'upper' ? -size.height * 0.42 * time : size.height * 0.5 * time * time;
  const turn = side === 'upper' ? -0.32 * time : 0.2 * time * time;
  const slide = side === 'upper' ? -size.width * 0.1 * time : size.width * 0.06 * time;

  ctx.save();
  ctx.globalAlpha = clamp((1 - time) / 0.45, 0, 1);
  ctx.translate(size.width / 2 + slide, size.height / 2 + lift);
  ctx.rotate(turn);
  ctx.translate(-size.width / 2, -size.height / 2);

  // White paper core first, then the printed paper on top of it.
  ctx.save();
  trace(false);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();
  trace(true);
  ctx.clip();
  drawPaper(frame);
  ctx.restore();
}

/** Draw the two pieces as they leave. `time` goes from 0 to 1. */
export function drawPieces(frame: Frame, scraps: Scrap[], time: number) {
  const { ctx, size, tear } = frame;
  clear(frame);
  if (time >= 1) return;
  setCssPixels(frame);
  drawPiece(frame, 'lower', time);
  drawPiece(frame, 'upper', time);

  for (const scrap of scraps) {
    const height = tear.heights[Math.round(scrap.x * COLUMNS)] + scrap.y;
    ctx.save();
    ctx.globalAlpha = clamp((1 - time) / 0.35, 0, 1);
    ctx.translate(
      scrap.x * size.width + scrap.driftX * time,
      height * size.height + scrap.driftY * time + size.height * 0.9 * time * time,
    );
    ctx.rotate(scrap.spin * time);
    ctx.fillStyle = scrap.color;
    ctx.beginPath();
    ctx.moveTo(-scrap.size, -scrap.size * 0.4);
    ctx.lineTo(scrap.size * 0.7, -scrap.size * 0.6);
    ctx.lineTo(scrap.size, scrap.size * 0.5);
    ctx.lineTo(-scrap.size * 0.5, scrap.size * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (time < 0.4) drawShade(frame, 1 - time / 0.4);
}
