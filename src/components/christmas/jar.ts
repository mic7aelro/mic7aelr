import { clamp, seededRandom } from '@/lib/paper-tear';

/**
 * The jar has its own units. `x` 0 is the middle of the jar and `y` 0 is the rim.
 * A `View` puts the jar on the screen.
 */
export const JAR_SIZE = { width: 250, height: 330 };

export interface View {
  scale: number;
  /** Screen position of the middle of the rim, in CSS pixels. */
  x: number;
  y: number;
}

const WALL = 112;
const NECK = 78;
const CEILING = 34;
const FLOOR = 318;
const CORNER = 46;
const RADIUS = 13;
const NOTE_COUNT = 44;
const GRAVITY = 1500;
const STEP = 1 / 120;

const PAPERS = [['#ffffff', '#d3dedb'], ['#e9f0ee', '#bccbc6'], ['#f6faf9', '#c8d5d1']];
export const CHOSEN_COLORS = ['#b3243b', '#8d1a2d'];

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  colors: string[];
  /** A letter of the word that the person typed. */
  letter?: string;
  /** Letter height in jar units. The letter becomes smaller while it falls. */
  size: number;
  /** Seconds before the letter starts to fall. */
  delay: number;
  /** True until the letter is inside the jar. */
  entering: boolean;
}

export interface JarState {
  /** The first body is the chosen note. */
  bodies: Body[];
  gravity: { x: number; y: number };
  /** Sideways offset of the jar while it shakes. */
  offset: number;
  /** The chosen note leaves the jar. 0 is in the jar and 1 is out. */
  exit: number;
  carry: number;
}

export function createJar(): JarState {
  const random = seededRandom(5);
  const bodies = Array.from({ length: NOTE_COUNT }, (_, i): Body => ({
    // The chosen note starts last, so it comes to rest near the top.
    x: i === 0 ? 14 : (random() - 0.5) * 160,
    y: i === 0 ? 60 : FLOOR - 20 - Math.floor(i / 8) * 24,
    vx: 0,
    vy: 0,
    angle: random() * Math.PI,
    spin: 0,
    colors: i === 0 ? CHOSEN_COLORS : PAPERS[i % PAPERS.length],
    size: 1,
    delay: 0,
    entering: false,
  }));
  const jar: JarState = { bodies, gravity: { x: 0, y: 1 }, offset: 0, exit: 0, carry: 0 };
  // Let the notes fall into place before the first frame.
  for (let i = 0; i < 300; i += 1) step(jar);
  return jar;
}

/** Add letters at their places on the screen. Then they fall into the jar one by one. */
export function dropLetters(jar: JarState, view: View, letters: { letter: string; x: number; y: number; size: number }[]) {
  removeLetters(jar);
  letters.forEach(({ letter, x, y, size }, i) => {
    jar.bodies.push({
      x: (x - view.x) / view.scale,
      y: (y - view.y) / view.scale,
      vx: 0,
      vy: 0,
      angle: 0,
      spin: (Math.random() - 0.5) * 3,
      colors: PAPERS[0],
      letter,
      size: size / view.scale,
      delay: 0.12 + i * 0.07,
      entering: true,
    });
  });
}

export function removeLetters(jar: JarState) {
  jar.bodies = jar.bodies.filter((body) => !body.letter);
}

/** Push every note. `x` and `y` are speeds in jar units for each second. */
export function kick(jar: JarState, x: number, y: number) {
  for (const body of jar.bodies) {
    if (body.entering) continue;
    body.vx = clamp(body.vx + x * (0.5 + Math.random()), -900, 900);
    body.vy = clamp(body.vy - y * (0.3 + Math.random()), -900, 900);
    body.spin += (Math.random() - 0.5) * 16;
  }
}

function keepInside(body: Body) {
  const wall = WALL - RADIUS;
  if (body.x < -wall) { body.x = -wall; body.vx = Math.abs(body.vx) * 0.4; }
  if (body.x > wall) { body.x = wall; body.vx = -Math.abs(body.vx) * 0.4; }
  if (body.y < CEILING + RADIUS) { body.y = CEILING + RADIUS; body.vy = Math.abs(body.vy) * 0.3; }
  if (body.y > FLOOR - RADIUS) { body.y = FLOOR - RADIUS; body.vy = -Math.abs(body.vy) * 0.25; body.vx *= 0.9; }

  // The bottom corners of the jar are round.
  const cornerY = FLOOR - CORNER;
  if (Math.abs(body.x) < WALL - CORNER || body.y < cornerY) return;
  const cornerX = Math.sign(body.x) * (WALL - CORNER);
  const [dx, dy] = [body.x - cornerX, body.y - cornerY];
  const distance = Math.hypot(dx, dy);
  const limit = CORNER - RADIUS;
  if (distance <= limit || distance === 0) return;
  const [nx, ny] = [dx / distance, dy / distance];
  body.x = cornerX + nx * limit;
  body.y = cornerY + ny * limit;
  const speed = body.vx * nx + body.vy * ny;
  if (speed > 0) { body.vx -= speed * 1.2 * nx; body.vy -= speed * 1.2 * ny; }
}

/** Guide a falling letter through the neck. */
function enter(body: Body) {
  if (body.delay > 0) return;
  const neck = NECK - RADIUS - 6;
  const target = clamp(body.x, -neck, neck);
  body.x += (target - body.x) * 0.05;
  body.size += (30 - body.size) * 0.022;
  if (body.y < CEILING + RADIUS + 4) return;
  body.x = clamp(body.x, -WALL + RADIUS, WALL - RADIUS);
  body.entering = false;
}

function step({ bodies, gravity }: JarState) {
  for (const body of bodies) {
    if (body.delay > 0) {
      body.delay -= STEP;
      continue;
    }
    body.vx += (body.entering ? 0 : gravity.x) * GRAVITY * STEP;
    body.vy += (body.entering ? 1 : gravity.y) * GRAVITY * STEP;
    body.vx *= 0.995;
    body.spin *= 0.965;
    body.x += body.vx * STEP;
    body.y += body.vy * STEP;
    body.angle += body.spin * STEP;
  }
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const [a, b] = [bodies[i], bodies[j]];
      if (a.entering || b.entering) continue;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const distance = Math.hypot(dx, dy);
      if (distance >= RADIUS * 2 || distance === 0) continue;
      const [nx, ny] = [dx / distance, dy / distance];
      const push = (RADIUS * 2 - distance) * 0.4;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (speed >= 0) continue;
      const change = speed * 0.56;
      a.vx += change * nx; a.vy += change * ny;
      b.vx -= change * nx; b.vy -= change * ny;
    }
  }
  for (const body of bodies) {
    if (body.entering) enter(body);
    else keepInside(body);
  }
}

/** Move the notes forward by `seconds`. The result is true while the notes still move. */
export function advance(jar: JarState, seconds: number): boolean {
  jar.carry = Math.min(jar.carry + seconds, STEP * 8);
  while (jar.carry >= STEP) {
    step(jar);
    jar.carry -= STEP;
  }
  return jar.bodies.some((body) => body.entering || Math.hypot(body.vx, body.vy) > 34 || Math.abs(body.spin) > 0.4);
}

/** Put the chosen note back above the pile. */
export function returnChosenNote(jar: JarState) {
  Object.assign(jar.bodies[0], { x: (Math.random() - 0.5) * 90, y: CEILING + 20, vx: 0, vy: 0, spin: 5 });
  jar.exit = 0;
}

type Context = CanvasRenderingContext2D;

/** The fold and the soft lines of writing on a note. All notes copy this picture, so the jar moves fast. */
const sprites = new Map<string, HTMLCanvasElement>();
const SPRITE = 7;

function noteSprite([light, dark]: string[]) {
  const key = light + dark;
  const old = sprites.get(key);
  if (old) return old;
  const canvas = document.createElement('canvas');
  canvas.width = 52 * SPRITE;
  canvas.height = 36 * SPRITE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(SPRITE, SPRITE);
  ctx.translate(26, 17);
  const left = new Path2D('M-19 -9 Q-9 -8.6 1 -6 L1 11 Q-9 8.8 -19 8 Z');
  const right = new Path2D('M1 -6 Q10 -9.2 19 -10 L19 7 Q10 8 1 11 Z');
  ctx.save();
  ctx.shadowColor = 'rgba(4, 16, 12, 0.6)';
  ctx.shadowBlur = 3.4 * SPRITE;
  ctx.shadowOffsetY = 1.5 * SPRITE;
  ctx.fillStyle = dark;
  ctx.fill(left);
  ctx.fill(right);
  ctx.restore();
  const chosen = light === CHOSEN_COLORS[0];
  const front = ctx.createLinearGradient(-19, -6, 1, 5);
  front.addColorStop(0, light);
  front.addColorStop(0.75, light);
  front.addColorStop(1, dark);
  ctx.fillStyle = front;
  ctx.fill(left);
  const back = ctx.createLinearGradient(1, 0, 19, -4);
  back.addColorStop(0, chosen ? '#74131f' : '#a5b7b0');
  back.addColorStop(0.35, dark);
  back.addColorStop(1, dark);
  ctx.fillStyle = back;
  ctx.fill(right);
  // The paper has a thin bright edge.
  ctx.strokeStyle = chosen ? 'rgba(255, 190, 198, 0.55)' : 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 0.35;
  ctx.stroke(left);
  // The writing shines through the paper.
  ctx.strokeStyle = chosen ? 'rgba(255, 220, 224, 0.2)' : 'rgba(40, 66, 58, 0.17)';
  ctx.lineWidth = 0.8;
  for (const y of [-4, -0.4, 3.2]) ctx.stroke(new Path2D(`M-16 ${y - 1} Q-9 ${y - 0.4} -3 ${y + 1.2}`));
  sprites.set(key, canvas);
  return canvas;
}

/** A strip of paper with one fold. The two halves catch the light in different ways. */
export function drawNote(ctx: Context, x: number, y: number, angle: number, size: number, colors: string[]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.drawImage(noteSprite(colors), -26, -17, 52, 36);
  ctx.restore();
}

function traceGlass(ctx: Context) {
  const wall = WALL + 5;
  const floor = FLOOR + 6;
  const corner = CORNER + 4;
  ctx.beginPath();
  ctx.moveTo(-NECK, 0);
  ctx.bezierCurveTo(-NECK, 26, -wall, 24, -wall, 66);
  ctx.lineTo(-wall, floor - corner);
  ctx.quadraticCurveTo(-wall, floor, -wall + corner, floor);
  ctx.lineTo(wall - corner, floor);
  ctx.quadraticCurveTo(wall, floor, wall, floor - corner);
  ctx.lineTo(wall, 66);
  ctx.bezierCurveTo(wall, 24, NECK, 26, NECK, 0);
}

/** The place of the chosen note on the screen, in CSS pixels. */
export function chosenNoteOnScreen(jar: JarState, view: View, target: { x: number; y: number }) {
  const [note] = jar.bodies;
  const t = jar.exit;
  const from = { x: view.x + note.x * view.scale, y: view.y + note.y * view.scale };
  // Leave through the middle of the neck, then go to the target.
  const via = { x: view.x, y: view.y - 20 };
  const mix = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;
  return {
    x: mix(from.x, via.x, target.x),
    y: mix(from.y, via.y, target.y),
    angle: note.angle * (1 - t) ** 2,
    size: view.scale * (1 + t * 1.3),
  };
}

export interface Scene {
  view: View;
  pixelRatio: number;
  /** The end of the path of the chosen note, in CSS pixels. */
  target: { x: number; y: number };
  glass: string;
  font: string;
}

export function drawScene(ctx: Context, jar: JarState, { view, pixelRatio, target, glass, font }: Scene) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const scale = view.scale * pixelRatio;
  ctx.setTransform(scale, 0, 0, scale, (view.x + jar.offset) * pixelRatio, view.y * pixelRatio);

  // The table under the jar: a dark contact shadow and the light that comes through the glass
  ctx.save();
  ctx.translate(0, FLOOR + 9);
  ctx.scale(1, 0.11);
  const pool = ctx.createRadialGradient(24, 60, 0, 24, 60, 215);
  pool.addColorStop(0, `rgba(${glass}, 0.2)`);
  pool.addColorStop(0.5, `rgba(${glass}, 0.06)`);
  pool.addColorStop(1, `rgba(${glass}, 0)`);
  ctx.fillStyle = pool;
  ctx.fillRect(-230, -200, 480, 560);
  const contact = ctx.createRadialGradient(0, 0, 40, 0, 0, 150);
  contact.addColorStop(0, 'rgba(2, 9, 7, 0.85)');
  contact.addColorStop(0.62, 'rgba(2, 9, 7, 0.5)');
  contact.addColorStop(1, 'rgba(2, 9, 7, 0)');
  ctx.fillStyle = contact;
  ctx.fillRect(-160, -160, 320, 320);
  ctx.restore();

  // Back of the glass. The sides are thicker than the middle, so they hold more light.
  ctx.save();
  traceGlass(ctx);
  ctx.closePath();
  const body = ctx.createLinearGradient(-WALL - 5, 0, WALL + 5, 0);
  for (const [stop, alpha] of [[0, 0.34], [0.025, 0.1], [0.05, 0.24], [0.13, 0.06], [0.5, 0.025], [0.86, 0.06], [0.95, 0.2], [0.975, 0.08], [1, 0.36]]) {
    body.addColorStop(stop, `rgba(${glass}, ${alpha})`);
  }
  ctx.fillStyle = body;
  ctx.fill();
  ctx.clip();
  // The floor of the jar is thick glass. It bends the light into bright curves.
  const base = ctx.createLinearGradient(0, FLOOR - 26, 0, FLOOR + 6);
  base.addColorStop(0, `rgba(${glass}, 0)`);
  base.addColorStop(0.62, `rgba(${glass}, 0.1)`);
  base.addColorStop(0.86, `rgba(${glass}, 0.34)`);
  base.addColorStop(1, `rgba(${glass}, 0.12)`);
  ctx.fillStyle = base;
  ctx.fillRect(-WALL - 6, FLOOR - 26, WALL * 2 + 12, 34);
  ctx.restore();
  // The back of the rim shows through the front.
  ctx.strokeStyle = `rgba(${glass}, 0.3)`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 1, NECK - 3, 7.6, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  jar.bodies.forEach((note, i) => {
    if (i === 0 && jar.exit > 0) return;
    if (!note.letter) {
      drawNote(ctx, note.x, note.y, note.angle, 1, note.colors);
      return;
    }
    ctx.save();
    ctx.translate(note.x, note.y);
    ctx.rotate(note.angle);
    ctx.font = `500 ${note.size}px ${font}`;
    ctx.fillStyle = `rgb(${glass})`;
    // A soft dark edge keeps the letter clear on white paper.
    if (!note.entering) {
      ctx.strokeStyle = 'rgba(13, 31, 26, 0.7)';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.6;
      ctx.shadowColor = 'rgba(13, 31, 26, 0.9)';
      ctx.shadowBlur = 9;
      ctx.strokeText(note.letter, 0, 0);
      ctx.shadowBlur = 0;
    }
    ctx.fillText(note.letter, 0, 0);
    ctx.restore();
  });

  // Front of the glass
  ctx.save();
  traceGlass(ctx);
  ctx.save();
  ctx.closePath();
  ctx.clip();
  // The glass makes the notes at its sides darker.
  const depth = ctx.createLinearGradient(-WALL - 5, 0, WALL + 5, 0);
  for (const [stop, alpha] of [[0, 0.62], [0.1, 0.2], [0.24, 0], [0.76, 0], [0.9, 0.22], [1, 0.66]]) depth.addColorStop(stop, `rgba(7, 24, 18, ${alpha})`);
  ctx.fillStyle = depth;
  ctx.fillRect(-WALL - 6, 20, WALL * 2 + 12, FLOOR);

  // A window of the room shines on the left side. The round glass bends it.
  const pane = (x: number, top: number, wide: number, tall: number, strength: number) => {
    const light = ctx.createLinearGradient(x, top, x + wide, top + tall);
    light.addColorStop(0, `rgba(255, 255, 255, ${strength})`);
    light.addColorStop(0.55, `rgba(255, 255, 255, ${strength * 0.42})`);
    light.addColorStop(1, `rgba(255, 255, 255, ${strength * 0.1})`);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(x, top + 5);
    ctx.quadraticCurveTo(x + wide * 0.5, top - 3, x + wide, top);
    ctx.lineTo(x + wide * 0.97, top + tall);
    ctx.quadraticCurveTo(x + wide * 0.45, top + tall + 5, x + 1, top + tall + 3);
    ctx.closePath();
    ctx.fill();
  };
  pane(-WALL + 9, 74, 10, 62, 0.46);
  pane(-WALL + 9, 143, 10, 74, 0.32);
  pane(-WALL + 22, 71, 17, 64, 0.26);
  pane(-WALL + 22, 142, 17, 76, 0.17);
  pane(WALL - 13, 88, 5, 146, 0.34);

  // Warm light from the tree on the right
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, color] of [[62, 96, 9, '255, 196, 112'], [76, 126, 6, '255, 214, 150'], [54, 141, 5, '232, 84, 74'], [70, 158, 8, '255, 196, 112']] as const) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `rgba(${color}, 0.24)`);
    glow.addColorStop(0.8, `rgba(${color}, 0.16)`);
    glow.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();

  // The outer wall has a bright line, a dark line and a second bright line.
  for (const [color, wide] of [[`rgba(${glass}, 0.2)`, 6.5], ['rgba(7, 24, 18, 0.5)', 3.2], [`rgba(${glass}, 0.78)`, 1.1]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    traceGlass(ctx);
    ctx.stroke();
  }
  // The thread for a lid, and the round lip
  ctx.lineCap = 'round';
  for (const [y, strength] of [[10, 0.34], [16.5, 0.26]]) {
    ctx.strokeStyle = 'rgba(7, 24, 18, 0.42)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(0, y + 1.6, NECK - 0.5, 9, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${glass}, ${strength})`;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(0, y, NECK - 0.5, 9, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  const lip = ctx.createLinearGradient(-NECK, 0, NECK, 0);
  for (const [stop, alpha] of [[0, 0.9], [0.14, 0.4], [0.3, 0.98], [0.42, 0.36], [0.72, 0.3], [0.88, 0.8], [1, 0.6]]) lip.addColorStop(stop, `rgba(${glass}, ${alpha})`);
  ctx.strokeStyle = 'rgba(7, 24, 18, 0.45)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, 0.5, NECK, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = lip;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, NECK, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (jar.exit > 0) {
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    const note = chosenNoteOnScreen(jar, view, target);
    drawNote(ctx, note.x, note.y, note.angle, note.size, CHOSEN_COLORS);
  }
}
