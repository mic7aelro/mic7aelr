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

/** Light and dark bands that make the flat pattern look like folded paper. */
function drawFolds(ctx: Context, width: number, height: number) {
  const light = ctx.createLinearGradient(0, 0, width, height);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
  light.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
  light.addColorStop(1, 'rgba(6, 26, 20, 0.24)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  for (const side of [0, 1]) {
    const start = side ? width : 0;
    const fold = ctx.createLinearGradient(start, 0, side ? width - 16 : 16, 0);
    fold.addColorStop(0, 'rgba(6, 26, 20, 0.24)');
    fold.addColorStop(1, 'rgba(6, 26, 20, 0)');
    ctx.fillStyle = fold;
    ctx.fillRect(side ? width - 16 : 0, 0, 16, height);
  }
}

function drawRibbon(ctx: Context, x: number, height: number, [color, dark]: [string, string]) {
  const ribbonWidth = 34;
  const left = x - ribbonWidth / 2;
  ctx.fillStyle = 'rgba(6, 26, 20, 0.2)';
  ctx.fillRect(left - 2, 0, ribbonWidth + 5, height);
  const satin = ctx.createLinearGradient(left, 0, left + ribbonWidth, 0);
  satin.addColorStop(0, dark);
  satin.addColorStop(0.3, color);
  satin.addColorStop(0.7, color);
  satin.addColorStop(1, dark);
  ctx.fillStyle = satin;
  ctx.fillRect(left, 0, ribbonWidth, height);
}

/** `loose` goes from 0 (a tied bow) to 1 (an open ribbon). The loops get small and the tails get long. */
function drawBow(ctx: Context, x: number, [color, dark]: [string, string], loose = 0) {
  const [loop, tail] = [Math.max(0.04, 1 - loose * 1.05), 1 + loose * 0.95];
  ctx.save();
  ctx.translate(x, 0);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.save();
    ctx.scale(1 - loose * 0.45, tail);

    // Tail
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.quadraticCurveTo(26, 6, 38, 38);
    ctx.lineTo(27, 32);
    ctx.lineTo(18, 42);
    ctx.quadraticCurveTo(14, 16, 0, 6);
    ctx.fill();
    ctx.restore();
    ctx.rotate(loose * 0.5);
    ctx.scale(loop, loop);

    // Loop
    const satin = ctx.createLinearGradient(0, -44, 0, 10);
    satin.addColorStop(0, color);
    satin.addColorStop(1, dark);
    ctx.fillStyle = satin;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.bezierCurveTo(16, -48, 66, -56, 66, -24);
    ctx.bezierCurveTo(66, 4, 26, 8, 0, 0);
    ctx.fill();

    // Inside of the loop
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.bezierCurveTo(26, -32, 52, -36, 52, -22);
    ctx.bezierCurveTo(52, -8, 30, -4, 14, -8);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  const knot = 1 - loose * 0.5;
  ctx.roundRect(-12 * knot, -17 * knot, 24 * knot, 24 * knot, 7 * knot);
  ctx.fill();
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
  drawFolds(ctx, width, height);
  if (ribbon) drawRibbon(ctx, width * 0.5, height, STYLES[pattern].ribbon);
  ctx.restore();
  if (ribbon) drawBow(ctx, width * 0.5, STYLES[pattern].ribbon);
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
  drawRibbon(ctx, x, size.height, ribbon);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = clamp((1 - away) / 0.35, 0, 1);
  ctx.translate(x + Math.sin(away * 5) * 26, -away * 150);
  ctx.rotate(Math.sin(loose * Math.PI) * 0.12 + away * 0.7);
  ctx.translate(-x, 0);
  drawBow(ctx, x, ribbon, loose);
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
  ctx.fillStyle = `rgba(6, 26, 20, ${0.34 * strength})`;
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
