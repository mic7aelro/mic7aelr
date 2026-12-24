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

/** A strip of paper with one fold. The two halves catch the light in different ways. */
export function drawNote(ctx: Context, x: number, y: number, angle: number, size: number, [light, dark]: string[]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(-19, -9);
  ctx.lineTo(1, -6);
  ctx.lineTo(1, 11);
  ctx.lineTo(-19, 8);
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(1, -6);
  ctx.lineTo(19, -10);
  ctx.lineTo(19, 7);
  ctx.lineTo(1, 11);
  ctx.fill();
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

  // Back of the glass. The sides are thicker than the middle, so they hold more light.
  ctx.save();
  traceGlass(ctx);
  ctx.closePath();
  const body = ctx.createLinearGradient(-WALL, 0, WALL, 0);
  for (const [stop, alpha] of [[0, 0.2], [0.12, 0.05], [0.5, 0.02], [0.86, 0.06], [1, 0.24]]) {
    body.addColorStop(stop, `rgba(${glass}, ${alpha})`);
  }
  ctx.fillStyle = body;
  ctx.fill();
  ctx.restore();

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
  ctx.strokeStyle = `rgba(${glass}, 0.55)`;
  ctx.lineWidth = 1.1;
  traceGlass(ctx);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, NECK, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 5, NECK + 1, 9, 0, 0.12, Math.PI - 0.12);
  ctx.strokeStyle = `rgba(${glass}, 0.28)`;
  ctx.stroke();

  const shine = ctx.createLinearGradient(0, 70, 0, 270);
  shine.addColorStop(0, `rgba(${glass}, 0)`);
  shine.addColorStop(0.3, `rgba(${glass}, 0.4)`);
  shine.addColorStop(1, `rgba(${glass}, 0)`);
  ctx.strokeStyle = shine;
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-WALL + 10, 72);
  ctx.lineTo(-WALL + 10, 270);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(WALL - 7, 84);
  ctx.lineTo(WALL - 7, 260);
  ctx.stroke();
  ctx.restore();

  if (jar.exit > 0) {
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    const note = chosenNoteOnScreen(jar, view, target);
    drawNote(ctx, note.x, note.y, note.angle, note.size, CHOSEN_COLORS);
  }
}
