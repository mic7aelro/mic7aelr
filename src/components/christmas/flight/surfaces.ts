import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '@/lib/paper-tear';
import { type Point } from './build';

/** Detailed surfaces for the world: stone, plaster, decks, bark and leaves. The game draws every image itself. */

type Kind = 'plaster' | 'rock' | 'deck' | 'hull' | 'bark' | 'ice' | 'leather';
type Card = 'pine' | 'palm' | 'fern' | 'wake' | 'mango' | 'avocado' | 'olive' | 'jasmine';

const SIZE = 1024;

function canvas(width: number, height = width) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image;
}

const grains = new Map<string, HTMLCanvasElement>();

/** Small random dots. A larger copy of them makes soft clouds. */
function grain(cells: number, seed: number) {
  const key = `${cells}-${seed}`;
  const known = grains.get(key);
  if (known) return known;
  const image = canvas(cells);
  const ctx = image.getContext('2d');
  if (ctx) {
    const random = seededRandom(seed);
    const data = ctx.createImageData(cells, cells);
    for (let i = 0; i < data.data.length; i += 4) data.data.set([0, 0, 0, random() * 255], i);
    ctx.putImageData(data, 0, 0);
  }
  grains.set(key, image);
  return image;
}

/** Put soft spots of one color on an image. The left edge fits the right edge. */
function cloud(ctx: CanvasRenderingContext2D, cells: number, seed: number, color: string, alpha: number, stretch = 1) {
  const tint = canvas(cells);
  const inner = tint.getContext('2d');
  if (!inner) return;
  inner.drawImage(grain(cells, seed), 0, 0);
  inner.globalCompositeOperation = 'source-in';
  inner.fillStyle = color;
  inner.fillRect(0, 0, cells, cells);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingQuality = 'high';
  const pattern = ctx.createPattern(tint, 'repeat');
  if (pattern) {
    ctx.scale(SIZE / cells, (SIZE / cells) * stretch);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, cells, cells / stretch);
  }
  ctx.restore();
}

/** Thin broken lines, such as cracks. */
function cracks(contexts: [CanvasRenderingContext2D, string][], count: number, random: () => number, { length = 26, step = 11, width = 1.6, down = false } = {}) {
  for (let i = 0; i < count; i += 1) {
    let [x, y, angle] = [random() * SIZE, random() * SIZE, down ? Math.PI / 2 : random() * Math.PI * 2];
    const points: Point[] = [[x, y]];
    const steps = length * (0.3 + random());
    for (let n = 0; n < steps; n += 1) {
      angle += (random() - 0.5) * (down ? 0.5 : 1.1);
      if (down) angle += (Math.PI / 2 - angle) * 0.3;
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step;
      points.push([x, y]);
    }
    for (const [ctx, color] of contexts) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * (0.5 + random());
      // Draw each line again on the other side, so the image repeats without an edge.
      for (const [dx, dy] of [[0, 0], [SIZE, 0], [-SIZE, 0], [0, SIZE], [0, -SIZE]]) {
        ctx.beginPath();
        points.forEach(([px, py], n) => (n ? ctx.lineTo(px + dx, py + dy) : ctx.moveTo(px + dx, py + dy)));
        ctx.stroke();
      }
    }
  }
}

type Pair = { color: HTMLCanvasElement; height: HTMLCanvasElement };
type Draw = (c: CanvasRenderingContext2D, h: CanvasRenderingContext2D, random: () => number) => void;

const DRAW: Record<Kind, Draw> = {
  plaster(c, h, random) {
    c.fillStyle = '#ece6dc';
    c.fillRect(0, 0, SIZE, SIZE);
    cloud(c, 5, 3, '#8d7355', 0.42);
    cloud(c, 14, 4, '#fff9ec', 0.45);
    cloud(c, 50, 5, '#7b6248', 0.28);
    cloud(c, 256, 6, '#5f4a36', 0.24);
    cloud(h, 9, 7, '#ffffff', 0.35);
    cloud(h, 60, 8, '#000000', 0.45);
    cloud(h, 256, 6, '#000000', 0.5);
    // Old repairs
    for (let i = 0; i < 15; i += 1) {
      const [x, y, r] = [random() * SIZE, random() * SIZE, 30 + random() * 90];
      for (const [ctx, color] of [[c, `rgba(${random() > 0.5 ? '255, 246, 228' : '150, 120, 88'}, 0.22)`], [h, 'rgba(255, 255, 255, 0.2)']] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let n = 0; n <= 12; n += 1) ctx.lineTo(x + Math.cos((n / 12) * 6.283) * r * (0.7 + ((n * 7) % 5) * 0.09), y + Math.sin((n / 12) * 6.283) * r * (0.6 + ((n * 3) % 4) * 0.1));
        ctx.fill();
      }
    }
    // Water and sand leave marks that go down.
    for (let i = 0; i < 90; i += 1) {
      const [x, y, tall] = [random() * SIZE, random() * SIZE, 60 + random() * 260];
      const mark = c.createLinearGradient(0, y, 0, y + tall);
      mark.addColorStop(0, `rgba(96, 72, 48, ${0.08 + random() * 0.16})`);
      mark.addColorStop(1, 'rgba(96, 72, 48, 0)');
      c.fillStyle = mark;
      c.fillRect(x, y, 3 + random() * 16, tall);
    }
    cracks([[c, 'rgba(66, 48, 32, 0.62)'], [h, 'rgba(0, 0, 0, 0.95)']], 34, random);
    for (let i = 0; i < 900; i += 1) {
      const [x, y, r] = [random() * SIZE, random() * SIZE, 0.8 + random() * 2.6];
      c.fillStyle = 'rgba(80, 60, 42, 0.42)';
      c.fillRect(x, y, r, r);
      h.fillStyle = 'rgba(0, 0, 0, 0.8)';
      h.fillRect(x, y, r, r);
    }
  },
  rock(c, h, random) {
    c.fillStyle = '#e4ded6';
    c.fillRect(0, 0, SIZE, SIZE);
    // Layers of stone
    for (let y = 0; y < SIZE;) {
      const tall = 5 + random() * 40;
      const shade = Math.floor(random() * 255);
      c.fillStyle = `rgba(${shade}, ${Math.floor(shade * 0.9)}, ${Math.floor(shade * 0.78)}, ${0.1 + random() * 0.24})`;
      h.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.5)`;
      for (const ctx of [c, h]) {
        ctx.beginPath();
        for (let x = 0; x <= SIZE; x += 16) ctx.lineTo(x, y + Math.sin((x / SIZE) * 6.283 * 3 + y) * 5 + Math.sin((x / SIZE) * 6.283 * 11) * 2);
        ctx.lineTo(SIZE, y + tall + 8);
        ctx.lineTo(0, y + tall + 8);
        ctx.fill();
      }
      h.fillStyle = 'rgba(0, 0, 0, 0.55)';
      h.fillRect(0, y, SIZE, 2);
      y += tall;
    }
    cloud(c, 7, 13, '#5c4c3c', 0.4);
    cloud(c, 40, 14, '#fffaf0', 0.35);
    cloud(c, 180, 15, '#3c3026', 0.4);
    cloud(h, 30, 16, '#000000', 0.5);
    cloud(h, 150, 17, '#ffffff', 0.4);
    cloud(h, 256, 18, '#000000', 0.45);
    cracks([[c, 'rgba(38, 28, 20, 0.6)'], [h, 'rgba(0, 0, 0, 1)']], 70, random, { length: 34, width: 2.4, down: true });
    cracks([[c, 'rgba(38, 28, 20, 0.45)'], [h, 'rgba(0, 0, 0, 0.8)']], 60, random, { length: 12 });
  },
  deck(c, h, random) {
    c.fillStyle = '#cfd2d4';
    c.fillRect(0, 0, SIZE, SIZE);
    cloud(c, 6, 23, '#2a2e32', 0.4);
    cloud(c, 60, 24, '#ffffff', 0.2);
    cloud(c, 256, 25, '#101214', 0.5);
    cloud(h, 256, 25, '#ffffff', 0.9);
    // Marks of tires and oil
    for (let i = 0; i < 60; i += 1) {
      const [x, y, tall] = [random() * SIZE, random() * SIZE, 120 + random() * 560];
      c.fillStyle = `rgba(10, 12, 14, ${0.08 + random() * 0.22})`;
      c.fillRect(x, y, 4 + random() * 9, tall);
    }
    for (let i = 0; i < 26; i += 1) {
      const [x, y, r] = [random() * SIZE, random() * SIZE, 8 + random() * 44];
      const spot = c.createRadialGradient(x, y, 0, x, y, r);
      spot.addColorStop(0, 'rgba(14, 14, 16, 0.42)');
      spot.addColorStop(1, 'rgba(14, 14, 16, 0)');
      c.fillStyle = spot;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Steel plates and the points that hold the aircraft
    for (const ctx of [c, h]) {
      ctx.strokeStyle = 'rgba(8, 10, 12, 0.75)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i += 1) { ctx.strokeRect(i * 256, -10, 256, SIZE + 20); ctx.strokeRect(-10, i * 256 + 90, SIZE + 20, 256); }
      for (let x = 64; x < SIZE; x += 128) for (let y = 64; y < SIZE; y += 128) {
        ctx.fillStyle = 'rgba(8, 10, 12, 0.85)';
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, 6.283);
        ctx.fill();
        ctx.fillStyle = 'rgba(210, 216, 220, 0.7)';
        ctx.fillRect(x - 6, y - 1, 12, 2);
      }
    }
  },
  // Large painted steel plates with welded edges, rust and rows of bolts
  hull(c, h, random) {
    c.fillStyle = '#eceeef';
    c.fillRect(0, 0, SIZE, SIZE);
    cloud(c, 5, 53, '#59636b', 0.22);
    cloud(c, 34, 54, '#ffffff', 0.25);
    cloud(c, 200, 55, '#3a4248', 0.14);
    cloud(h, 20, 56, '#000000', 0.12);
    const rows = 6;
    for (let row = 0; row < rows; row += 1) {
      const [y, tall] = [(row * SIZE) / rows, SIZE / rows];
      for (let i = 0; i < 4; i += 1) {
        const [x, wide] = [((i + (row % 2) * 0.5) * SIZE) / 4, SIZE / 4];
        for (const shift of [0, -SIZE]) {
          c.fillStyle = `rgba(${row * i % 3 ? '20, 28, 34' : '255, 255, 255'}, ${0.02 + ((row * 7 + i * 5) % 4) * 0.018})`;
          c.fillRect(x + shift, y, wide, tall);
          c.strokeStyle = 'rgba(26, 32, 38, 0.42)';
          c.lineWidth = 1.6;
          c.strokeRect(x + shift, y, wide, tall);
          c.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          c.strokeRect(x + shift + 2, y + 2, wide, tall);
          h.strokeStyle = 'rgba(255, 255, 255, 0.75)';
          h.lineWidth = 3;
          h.strokeRect(x + shift, y, wide, tall);
        }
      }
    }
    for (let i = 0; i < 70; i += 1) {
      const [x, y, tall] = [random() * SIZE, Math.floor(random() * rows) * (SIZE / rows), 30 + random() * 150];
      const rust = c.createLinearGradient(0, y, 0, y + tall);
      rust.addColorStop(0, `rgba(112, 62, 34, ${0.16 + random() * 0.26})`);
      rust.addColorStop(1, 'rgba(112, 62, 34, 0)');
      c.fillStyle = rust;
      c.fillRect(x, y, 1.5 + random() * 6, tall);
    }
    for (let i = 0; i < 26; i += 1) {
      const [x, y] = [random() * SIZE, random() * SIZE];
      for (let n = 0; n < 9; n += 1) for (const ctx of [c, h]) { ctx.fillStyle = 'rgba(30, 36, 42, 0.5)'; ctx.fillRect(x + n * 11, y, 3, 3); }
    }
  },
  bark(c, h, random) {
    c.fillStyle = '#d8cdbf';
    c.fillRect(0, 0, SIZE, SIZE);
    cloud(c, 9, 33, '#4a3a2a', 0.5);
    for (let i = 0; i < 1500; i += 1) {
      const [x, y, tall, wide] = [random() * SIZE, random() * SIZE, 60 + random() * 300, 1.5 + random() * 7];
      const dark = random() > 0.45;
      c.fillStyle = dark ? `rgba(30, 20, 12, ${0.15 + random() * 0.4})` : `rgba(255, 244, 226, ${random() * 0.28})`;
      h.fillStyle = dark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(255, 255, 255, 0.35)';
      for (const ctx of [c, h]) ctx.fillRect(x, y, wide, tall);
    }
    cloud(c, 22, 34, '#5a7040', 0.26);
  },
  leather(c, h, random) {
    c.fillStyle = '#ece6e0';
    c.fillRect(0, 0, SIZE, SIZE);
    cloud(c, 5, 63, '#3a2012', 0.32);
    cloud(c, 26, 64, '#fff4e4', 0.22);
    cloud(c, 256, 65, '#2c1a10', 0.2);
    cloud(h, 150, 66, '#000000', 0.55);
    cloud(h, 256, 67, '#ffffff', 0.35);
    cracks([[c, 'rgba(48, 26, 14, 0.3)'], [h, 'rgba(0, 0, 0, 0.6)']], 90, random, { length: 9, step: 9, width: 1.4 });
  },
  ice(c, h, random) {
    c.fillStyle = '#f0f8fc';
    c.fillRect(0, 0, SIZE, SIZE);
    cloud(c, 6, 43, '#4d93b8', 0.55);
    cloud(c, 30, 44, '#ffffff', 0.6);
    cloud(c, 128, 45, '#7db4d0', 0.3);
    cloud(h, 12, 46, '#000000', 0.5);
    cloud(h, 90, 47, '#ffffff', 0.4);
    cracks([[c, 'rgba(255, 255, 255, 0.85)'], [h, 'rgba(0, 0, 0, 0.8)']], 80, random, { length: 30, step: 16, width: 2 });
    cracks([[c, 'rgba(40, 110, 150, 0.5)'], [h, 'rgba(0, 0, 0, 0.6)']], 46, random, { length: 22, width: 2.4, down: true });
  },
};

const pairs = new Map<Kind, Pair>();

function getPair(kind: Kind): Pair {
  const known = pairs.get(kind);
  if (known) return known;
  const pair = { color: canvas(SIZE), height: canvas(SIZE) };
  const [c, h] = [pair.color.getContext('2d'), pair.height.getContext('2d')];
  if (c && h) {
    h.fillStyle = '#b4b4b4';
    h.fillRect(0, 0, SIZE, SIZE);
    DRAW[kind](c, h, seededRandom(kind.length * 17 + kind.charCodeAt(0)));
  }
  pairs.set(kind, pair);
  return pair;
}

function repeated(image: HTMLCanvasElement, scale: number) {
  const map = new THREE.CanvasTexture(image);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(scale, scale);
  map.anisotropy = 16;
  return map;
}

/** A natural or rough surface. `span` is the size of one image in the world. */
export function surface(kind: Kind, color: string, span: number, options: THREE.MeshStandardMaterialParameters = {}) {
  const { color: image, height } = getPair(kind);
  const map = repeated(image, 1 / span);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ color, map, bumpMap: repeated(height, 1 / span), bumpScale: 2.4, roughness: 0.94, metalness: 0, envMapIntensity: 0.6, ...options });
}

const cards = new Map<Card, HTMLCanvasElement>();

/** A twig with leaves. The twig starts at the lower edge. */
function spray(ctx: CanvasRenderingContext2D, random: () => number, { count, long, wide, light, dark, twig }: {
  count: number; long: number; wide: number; light: [number, number, number]; dark: [number, number, number]; twig: string;
}) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = twig;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(256, 512);
  ctx.quadraticCurveTo(236, 300, 262, 70);
  ctx.stroke();
  for (let i = 0; i < count; i += 1) {
    const at = i / (count - 1);
    const [x, y] = [256 - Math.sin(at * Math.PI) * 13, 470 - at * 400];
    const side = i % 2 ? 1 : -1;
    const size = long * (0.72 + random() * 0.4) * (1 - at * 0.22);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i === count - 1 ? 0.05 : side * (0.62 + random() * 0.55));
    const tone = random();
    const color = (shade: number) => `rgb(${light.map((value, n) => Math.round((dark[n] + (value - dark[n]) * tone) * shade)).join(',')})`;
    const skin = ctx.createLinearGradient(-wide, 0, wide, 0);
    skin.addColorStop(0, color(0.72));
    skin.addColorStop(0.48, color(1));
    skin.addColorStop(0.52, color(0.8));
    skin.addColorStop(1, color(1.16));
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(wide, -size * 0.25, wide * 0.85, -size * 0.72, 0, -size);
    ctx.bezierCurveTo(-wide * 0.85, -size * 0.72, -wide, -size * 0.25, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 240, 190, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size * 0.94);
    for (let n = 1; n < 7; n += 1) for (const way of [-1, 1]) { ctx.moveTo(0, -size * n * 0.13); ctx.lineTo(way * wide * 0.62, -size * (n * 0.13 + 0.1)); }
    ctx.stroke();
    ctx.restore();
  }
}

const CARD: Record<Card, (ctx: CanvasRenderingContext2D, random: () => number) => void> = {
  // The branch starts at the lower edge.
  pine(ctx, random) {
    ctx.lineCap = 'round';
    const twig = (x: number, y: number, angle: number, length: number, depth: number) => {
      const [x2, y2] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
      ctx.strokeStyle = '#4b3a28';
      ctx.lineWidth = depth * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      const steps = Math.round(length / 5.5);
      for (let i = 0; i < steps; i += 1) {
        const at = i / steps;
        const [nx, ny] = [x + (x2 - x) * at, y + (y2 - y) * at];
        for (const side of [-1, 1]) {
          const lean = angle + side * (0.75 + random() * 0.4);
          const long = (17 + random() * 15) * (1 - at * 0.35);
          const shade = 92 + Math.floor(random() * 130);
          ctx.strokeStyle = `rgb(${Math.floor(shade * 0.7)}, ${shade}, ${Math.floor(shade * 0.6)})`;
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.moveTo(nx, ny);
          ctx.lineTo(nx + Math.cos(lean) * long, ny + Math.sin(lean) * long);
          ctx.stroke();
        }
        if (depth > 1 && i % 8 === 3) for (const side of [-1, 1]) twig(nx, ny, angle + side * (0.95 - at * 0.3), length * 0.46 * (1.05 - at) * (0.7 + random() * 0.5), depth - 1);
      }
    };
    twig(256, 508, -Math.PI / 2, 470, 3);
  },
  palm(ctx, random) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#a3a05c';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(256, 510);
    ctx.lineTo(256, 14);
    ctx.stroke();
    for (let i = 0; i < 62; i += 1) {
      const at = i / 62;
      const y = 470 - at * 440;
      const long = 190 * Math.sin(Math.PI * (0.16 + at * 0.8)) + 18;
      for (const side of [-1, 1]) {
        const shade = 105 + Math.floor(random() * 115);
        ctx.fillStyle = `rgb(${Math.floor(shade * 0.82)}, ${shade}, ${Math.floor(shade * 0.48)})`;
        const [tx, ty] = [256 + side * long, y - 58 - random() * 26];
        ctx.beginPath();
        ctx.moveTo(256, y + 5);
        ctx.quadraticCurveTo(256 + side * long * 0.5, y - 36, tx, ty);
        ctx.quadraticCurveTo(256 + side * long * 0.45, y - 14, 256, y - 5);
        ctx.fill();
      }
    }
  },
  fern(ctx, random) {
    ctx.lineCap = 'round';
    for (let stem = 0; stem < 9; stem += 1) {
      const lean = -Math.PI / 2 + (stem - 4) * 0.27;
      const length = 330 + random() * 140;
      for (let i = 0; i < 40; i += 1) {
        const at = i / 40;
        const [x, y] = [256 + Math.cos(lean) * length * at, 505 + Math.sin(lean) * length * at + at * at * 70];
        const long = 44 * Math.sin(Math.PI * (0.12 + at * 0.86));
        for (const side of [-1, 1]) {
          const shade = 88 + Math.floor(random() * 120);
          ctx.strokeStyle = `rgb(${Math.floor(shade * 0.66)}, ${shade}, ${Math.floor(shade * 0.45)})`;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(lean + side * 1.1) * long, y + Math.sin(lean + side * 1.1) * long);
          ctx.stroke();
        }
      }
    }
  },
  mango: (ctx, random) => spray(ctx, random, { count: 17, long: 215, wide: 27, light: [104, 146, 62], dark: [38, 78, 34], twig: '#6f5b3a' }),
  avocado: (ctx, random) => spray(ctx, random, { count: 14, long: 170, wide: 47, light: [96, 138, 58], dark: [34, 72, 32], twig: '#66603a' }),
  olive: (ctx, random) => spray(ctx, random, { count: 26, long: 122, wide: 14, light: [176, 188, 150], dark: [88, 108, 78], twig: '#857a62' }),
  jasmine: (ctx, random) => spray(ctx, random, { count: 19, long: 96, wide: 25, light: [98, 150, 74], dark: [36, 86, 42], twig: '#5e6b3c' }),
  // White water behind and beside a ship. The bow is at the upper edge.
  wake(ctx, random) {
    for (let i = 0; i < 2600; i += 1) {
      const at = random() ** 0.8;
      const side = random() > 0.5 ? 1 : -1;
      const spread = at < 0.72 ? 58 + at * 90 : (random() * 150);
      const [x, y] = [256 + side * (spread + (random() - 0.5) * 46 * (0.4 + at)), at * 505];
      const r = 2 + random() * 9;
      const spot = ctx.createRadialGradient(x, y, 0, x, y, r);
      spot.addColorStop(0, `rgba(255, 255, 255, ${0.5 * (1 - at * 0.75)})`);
      spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  },
};

/** A flat picture with holes, for leaves and water. */
export function card(kind: Card, color = '#ffffff') {
  let image = cards.get(kind);
  if (!image) {
    // The camera of the garden is near the leaves, so their pictures are larger.
    const large = ['mango', 'avocado', 'olive', 'jasmine'].includes(kind) ? 2 : 1;
    image = canvas(512 * large);
    const ctx = image.getContext('2d');
    ctx?.scale(large, large);
    if (ctx) CARD[kind](ctx, seededRandom(kind.charCodeAt(1)));
    cards.set(kind, image);
  }
  const map = new THREE.CanvasTexture(image);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  if (kind === 'wake') return new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false });
  return new THREE.MeshStandardMaterial({ map, color, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.5 });
}

/** Give a shape texture places in world units, so every surface shows the same amount of detail. */
export function fit<T extends THREE.BufferGeometry>(shape: T): T {
  const uv = shape.getAttribute('uv');
  const sizes = (shape as unknown as { parameters?: Record<string, number> }).parameters ?? {};
  const across: Partial<Record<string, [number, number]>> = {
    CylinderGeometry: [Math.PI * 2 * Math.max(sizes.radiusTop, sizes.radiusBottom), sizes.height],
    ConeGeometry: [Math.PI * 2 * sizes.radius, sizes.height],
    SphereGeometry: [Math.PI * 2 * sizes.radius, Math.PI * sizes.radius],
    TorusGeometry: [Math.PI * 2 * sizes.radius, Math.PI * 2 * sizes.tube],
  };
  const size = across[shape.type];
  if (size) for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * size[0], uv.getY(i) * size[1]);
  return shape;
}

/** Project the texture from the sides. This is good for rocks and boxes. */
export function wrapSides(shape: THREE.BufferGeometry) {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  const [place, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const uv = new Float32Array(place.count * 2);
  for (let i = 0; i < place.count; i += 3) {
    // One triangle uses one side.
    const sum = [0, 0, 0];
    for (let n = i; n < i + 3; n += 1) { sum[0] += Math.abs(normal.getX(n)); sum[1] += Math.abs(normal.getY(n)) * 0.8; sum[2] += Math.abs(normal.getZ(n)); }
    const side = sum.indexOf(Math.max(...sum));
    for (let n = i; n < i + 3; n += 1) {
      const [x, y, z] = [place.getX(n), place.getY(n), place.getZ(n)];
      uv.set(side === 0 ? [z, y] : side === 1 ? [x, z] : [x, y], n * 2);
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** A hull from cross sections. Each section has its place on the z axis and the same number of points, against the clock. */
export function loft(sections: [z: number, points: Point[]][], crease = 0.5) {
  const [places, uvs]: [number[], number[]] = [[], []];
  const rings = sections.map(([z, points]) => {
    let along = 0;
    return points.map(([x, y], i) => {
      if (i) along += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
      return { x, y, z, along };
    });
  });
  const push = (...corners: { x: number; y: number; z: number; along: number }[]) => {
    for (const { x, y, z, along } of corners) { places.push(x, y, z); uvs.push(z, along); }
  };
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let j = 0; j < rings[i].length; j += 1) {
      const next = (j + 1) % rings[i].length;
      const [a, b, c, d] = [rings[i][j], rings[i][next], rings[i + 1][j], rings[i + 1][next]];
      push(a, b, d, a, d, c);
    }
  }
  for (const [ring, front] of [[rings[0], false], [rings[rings.length - 1], true]] as const) {
    for (let j = 1; j + 1 < ring.length; j += 1) push(ring[0], ring[front ? j : j + 1], ring[front ? j + 1 : j]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return wrapSides(toCreasedNormals(geometry, crease));
}

/** A round shape around the y axis. Each point is [radius, y]. */
export function turned(points: Point[], sides = 44) {
  const geometry = new THREE.LatheGeometry(points.map(([radius, y]) => new THREE.Vector2(Math.max(radius, 0.001), y)), sides);
  const uv = geometry.getAttribute('uv');
  const reach = Math.max(...points.map(([radius]) => radius)) * Math.PI * 2;
  let along = 0;
  const lengths = points.map(([radius, y], i) => { if (i) along += Math.hypot(radius - points[i - 1][0], y - points[i - 1][1]); return along; });
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * reach, lengths[i % points.length]);
  return toCreasedNormals(geometry, 0.6);
}
