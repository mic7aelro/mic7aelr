import * as THREE from 'three';
import type { ShipId } from '@/lib/flight/save';
import { seededRandom } from '@/lib/paper-tear';
import { add, block, body, fin, glass, join, label, mirror, paint, plate, tube, type Point } from './build';
import { recliner } from './recliner';
import { fit, loft, turned } from './surfaces';

/** Every model points toward -z. All models come from simple shapes, so the game loads no files. */

/** A flame that fades to nothing at its end. */
function flame(color: string, radius: number, length: number) {
  const geometry = new THREE.CylinderGeometry(0.02, radius, length, 24, 10, true).rotateX(Math.PI / 2).translate(0, 0, length / 2);
  const place = geometry.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const tint = new THREE.Color(color);
  for (let i = 0; i < place.count; i += 1) {
    const heat = Math.max(0, 1 - place.getZ(i) / length) ** 1.7;
    colors.set([tint.r * heat, tint.g * heat, tint.b * heat], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  }));
}

let glowImage: HTMLCanvasElement | null = null;

/**
 * A round light with a soft edge. Use it only with additive blending. The image has a black background and no
 * transparent parts, because Safari shows colored dots in parts that are almost transparent.
 */
export function glowTexture() {
  if (!glowImage) {
    glowImage = document.createElement('canvas');
    glowImage.width = 128;
    glowImage.height = 128;
    const ctx = glowImage.getContext('2d');
    if (ctx) {
      const soft = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [at, light] of [[0, 255], [0.18, 178], [0.45, 46], [0.7, 12], [1, 0]]) soft.addColorStop(at, `rgb(${light}, ${light}, ${light})`);
      ctx.fillStyle = soft;
      ctx.fillRect(0, 0, 128, 128);
    }
  }
  return new THREE.CanvasTexture(glowImage);
}

export function engine(group: THREE.Object3D, color: string, x: number, y: number, z: number, radius: number, length: number) {
  const fire = new THREE.Group();
  fire.name = 'flame';
  fire.position.set(x, y, z);
  fire.add(flame(color, radius * 0.92, length), flame('#ffe2bd', radius * 0.5, length * 0.5));
  group.add(fire);
  // The hot inside of the engine
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.02, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), fog: false }));
  disc.position.set(x, y, z - 0.12);
  disc.name = 'light';
  const core = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffe9cc', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  );
  core.position.set(x, y, z - 0.1);
  core.name = 'light';
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.setScalar(radius * 6.5);
  halo.position.set(x, y, z + radius * 0.5);
  halo.name = 'halo';
  group.add(disc, core, halo);
}

const nozzleMetal = new THREE.MeshStandardMaterial({ color: '#4a4643', roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide });
const petalMetal = new THREE.MeshStandardMaterial({ color: '#2b2927', roughness: 0.5, metalness: 0.7 });

/** An exhaust with metal petals. */
export function nozzle(group: THREE.Object3D, x: number, y: number, z: number, radius: number, length: number) {
  add(group, tube(radius * 1.08, radius * 0.86, length, 40, true), nozzleMetal, [x, y, z]);
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    add(group, new THREE.BoxGeometry(0.018, 0.02, length * 0.96), petalMetal, [x + Math.cos(angle) * radius * 0.99, y + Math.sin(angle) * radius * 0.99, z], [0, 0, angle]);
  }
}

function sidewinder(group: THREE.Object3D, x: number, y: number, z: number) {
  const [white, dark] = [paint('#e4e8ea', { panels: 0 }), paint('#4a525a', { panels: 0 })];
  add(group, body([[-0.95, 0], [-0.88, 0.05], [-0.7, 0.062], [0.85, 0.062], [0.9, 0.03]], { sides: 16 }), white, [x, y, z]);
  add(group, body([[-0.96, 0], [-0.9, 0.048], [-0.82, 0.06]], { sides: 16, grow: 0.003 }), dark, [x, y, z]);
  for (const angle of [Math.PI / 4, -Math.PI / 4]) {
    add(group, new THREE.BoxGeometry(0.42, 0.012, 0.2), white, [x, y, z + 0.72], [0, 0, angle]);
    add(group, new THREE.BoxGeometry(0.34, 0.012, 0.12), dark, [x, y, z - 0.6], [0, 0, angle]);
  }
}

/** The paint of a jet */
interface Coat {
  light: string;
  dark: string;
  fin: string;
  fire: string;
  text?: string;
}

const DAD_COAT: Coat = { light: '#8b959c', dark: '#5e6971', fin: '#8f1f1c', fire: '#ff8a3c', text: 'DAD' };
/** The enemy jets are dark, so the pilot can see at once who is who. */
const HUNTER_COAT: Coat = { light: '#5d5548', dark: '#30352f', fin: '#c4681e', fire: '#ff4a2a' };
const HEAVY_COAT: Coat = { light: '#3f4a55', dark: '#23292f', fin: '#a3201d', fire: '#ff4a2a' };

function f16(coat = DAD_COAT) {
  const ship = new THREE.Group();
  const [light, dark, black] = [paint(coat.light, { soot: 1 }), paint(coat.dark, { soot: 1 }), paint('#1b2024', { panels: 0 })];
  const hull: Point[] = [[-3.2, 0], [-3, 0.07], [-2.5, 0.2], [-1.8, 0.33], [-1, 0.4], [0, 0.45], [1, 0.45], [1.8, 0.4], [2.2, 0.33]];
  add(ship, body(hull, { flat: 0.92 }), light);
  add(ship, body(hull.slice(0, 3), { flat: 0.92, grow: 0.004 }), dark);
  add(ship, tube(0.008, 0.02, 0.6, 10), black, [0, 0, -3.45]);
  // The spine and the canopy
  add(ship, body([[-0.7, 0.12], [0, 0.2], [1.2, 0.17], [2, 0.04]], { flat: 1.1 }), light, [0, 0.33, 0]);
  add(ship, body([[-2.2, 0], [-2, 0.12], [-1.6, 0.23], [-1.15, 0.27], [-0.7, 0.22], [-0.2, 0.08], [0, 0]], { flat: 1.15 }), glass('#5b4a26'), [0, 0.29, 0]);
  add(ship, new THREE.TorusGeometry(0.243, 0.014, 8, 32, Math.PI).scale(1, 1.15, 1), dark, [0, 0.3, -0.72]);
  // The air intake
  add(ship, body([[-1.05, 0.3], [-0.9, 0.34], [0, 0.34], [1.4, 0.2], [1.9, 0.05]], { flat: 0.72 }), light, [0, -0.32, 0]);
  add(ship, new THREE.CircleGeometry(0.275, 32).rotateY(Math.PI).scale(1, 0.7, 1), black, [0, -0.32, -1.052]);

  const wing: Point[] = [[0.3, -0.85], [2.05, 0.7], [2.05, 1.12], [0.3, 1.28]];
  const strake: Point[] = [[0.12, -1.95], [0.3, -1.6], [0.62, -0.55], [0.4, 0.4], [0.1, 0.4]];
  const tail: Point[] = [[0.3, 1.5], [1.22, 2.1], [1.22, 2.42], [0.3, 2.35]];
  for (const side of [wing, mirror(wing)]) add(ship, plate(side, 0.085), light);
  for (const side of [strake, mirror(strake)]) add(ship, plate(side, 0.09), dark);
  for (const side of [tail, mirror(tail)]) add(ship, plate(side, 0.06), dark, [0, -0.03, 0]);
  // Flap lines
  for (const side of [1, -1]) {
    add(ship, new THREE.BoxGeometry(1.25, 0.09, 0.012), black, [side * 1.05, 0, 0.98], [0, side * 0.04, 0]);
    sidewinder(ship, side * 2.12, 0, 0.55);
    add(ship, block(0.05, 0.14, 0.7, 0.015), dark, [side * 1.35, -0.1, 0.55]);
    sidewinder(ship, side * 1.35, -0.22, 0.5);
    add(ship, fin([[1.35, 0], [1.6, -0.36], [1.95, -0.36], [2, 0]], 0.04), dark, [side * 0.26, -0.28, 0], [0, 0, side * 0.25]);
    add(ship, new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: side > 0 ? '#54ff8a' : '#ff4545' }), [side * 2.08, 0.05, 0.75]);
  }
  add(ship, fin([[0.75, 0.42], [1.55, 1.62], [2.12, 1.62], [2.18, 0.4]], 0.075), light);
  add(ship, fin([[1.36, 1.35], [1.55, 1.64], [2.13, 1.64], [2.14, 1.35]], 0.082), paint(coat.fin, { panels: 0 }));
  for (const side of coat.text ? [1, -1] : []) {
    const text = label(coat.text ?? '', '#1c2328', 0.72);
    text.position.set(side * 0.046, 0.98, 1.72);
    text.rotation.y = (side * Math.PI) / 2;
    text.name = 'label';
    ship.add(text);
  }
  nozzle(ship, 0, 0, 2.38, 0.33, 0.42);
  engine(ship, coat.fire, 0, 0, 2.5, 0.27, 2.1);
  return join(ship);
}

function f14(coat: Coat = { ...DAD_COAT, light: '#949da2', dark: '#646f77' }) {
  const ship = new THREE.Group();
  const [light, dark, black] = [paint(coat.light, { soot: 1 }), paint(coat.dark, { soot: 1 }), paint('#16191c', { panels: 0.3 })];
  const nose: Point[] = [[-3.7, 0], [-3.45, 0.08], [-2.9, 0.22], [-2.2, 0.33], [-1.3, 0.4], [-0.3, 0.4], [0.8, 0.28], [1.7, 0.1]];
  add(ship, body(nose, { flat: 1.02 }), light, [0, 0.1, 0]);
  add(ship, body(nose.slice(0, 3), { flat: 1.02, grow: 0.005 }), black, [0, 0.1, 0]);
  add(ship, body([[-2.85, 0], [-2.6, 0.13], [-2.1, 0.24], [-1.5, 0.28], [-0.9, 0.24], [-0.3, 0.1], [0, 0]], { flat: 1.15 }), glass(), [0, 0.38, 0]);
  for (const z of [-2.15, -1.45, -0.85]) add(ship, new THREE.TorusGeometry(0.262, 0.014, 8, 32, Math.PI).scale(1, 1.1, 1), dark, [0, 0.39, z]);

  const deck: Point[] = [[0, -1.7], [0.5, -1.3], [1.05, -0.35], [1.2, 0.5], [1.08, 1.9], [0.4, 2.2], [0, 2.1]];
  for (const side of [deck, mirror(deck)]) add(ship, plate(side, 0.26, 0.1), light, [0, 0.03, 0]);
  add(ship, block(0.5, 0.05, 1.2, 0.02), dark, [0, -0.13, 1.4]);
  for (const x of [0.68, -0.68]) {
    const side = Math.sign(x);
    // The intakes lean back.
    const intake = add(ship, block(0.56, 0.6, 1.7, 0.06), light, [x, -0.2, -0.25]);
    intake.rotation.x = 0.03;
    add(ship, new THREE.PlaneGeometry(0.45, 0.48).rotateY(Math.PI), black, [x, -0.225, -1.108]);
    add(ship, body([[0.3, 0.3], [0.8, 0.35], [1.8, 0.33], [2.35, 0.29]], {}), light, [x, -0.16, 0]);
    add(ship, fin([[1, 0.05], [1.62, 1.42], [2.3, 1.42], [2.35, 0.05]], 0.07), black, [x * 1.12, 0.05, 0], [0, 0, -side * 0.1]);
    add(ship, fin([[1.25, 0], [1.5, -0.32], [2, -0.32], [2.1, 0]], 0.04), dark, [x * 1.08, -0.4, 0], [0, 0, side * 0.18]);
    if (coat.text) {
      const text = label(coat.text, '#f2f5f6', 0.74);
      text.position.set(x * 1.12 + side * 0.13, 0.82, 1.92);
      text.rotation.set(0, (side * Math.PI) / 2, 0);
      text.rotateX(-0.1);
      text.name = 'label';
      ship.add(text);
    } else {
      add(ship, fin([[1.52, 1.15], [1.62, 1.43], [2.31, 1.43], [2.32, 1.15]], 0.08), paint(coat.fin, { panels: 0 }), [x * 1.12, 0.05, 0], [0, 0, -side * 0.1]);
    }
    nozzle(ship, x, -0.16, 2.5, 0.28, 0.4);
    engine(ship, coat.fire, x, -0.16, 2.62, 0.23, 2.2);
    sidewinder(ship, x * 0.42, -0.35, 0.2);
  }
  // The wings turn on a pivot. The view moves them when the ship turns hard.
  const wing: Point[] = [[-0.25, -0.3], [2.35, 0.42], [2.42, 0.74], [-0.25, 0.72]];
  for (const side of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.name = side > 0 ? 'sweepRight' : 'sweepLeft';
    pivot.position.set(side * 0.95, 0.06, 0);
    add(pivot, plate(side > 0 ? wing : mirror(wing), 0.08), light);
    add(pivot, new THREE.BoxGeometry(2.1, 0.084, 0.012), black, [side * 1.2, 0, 0.56], [0, -side * 0.02, 0]);
    add(pivot, new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: side > 0 ? '#54ff8a' : '#ff4545' }), [side * 2.38, 0, 0.55]);
    ship.add(pivot);
  }
  const tail: Point[] = [[0.95, 1.75], [1.95, 2.45], [1.95, 2.78], [0.95, 2.6]];
  for (const side of [tail, mirror(tail)]) add(ship, plate(side, 0.06), dark, [0, -0.1, 0]);
  return join(ship);
}

function awing() {
  const ship = new THREE.Group();
  const [white, red, dark] = [
    paint('#c9c4b6', { soot: 1 }), paint('#8a2420', { soot: 1 }), paint('#3b4045', { soot: 0.5 }),
  ];
  // The hull is a wide flat wedge.
  const hull: Point[] = [[-3.1, 0], [-3, 0.26], [-2.5, 0.62], [-1.5, 1.08], [-0.4, 1.45], [0.6, 1.62], [1.25, 1.55], [1.5, 1.3], [1.55, 0.001]];
  const flat = 0.27;
  add(ship, body(hull, { flat, sides: 72 }), white);
  add(ship, body(hull, { flat, sides: 72, grow: 0.012 }).scale(1.02, 0.4, 0.99), dark);
  // Red areas on the upper skin
  for (const start of [Math.PI * 0.62, Math.PI * 1.22]) {
    const red1: Point[] = [[-2.35, 0.71], [-1.5, 1.08], [-0.4, 1.45], [0.2, 1.57]];
    add(ship, body(red1, { flat, sides: 20, slice: [start, Math.PI * 0.16], grow: 0.014 }), red);
  }
  add(ship, body([[-3.11, 0], [-3.01, 0.26], [-2.72, 0.48]], { flat, sides: 48, grow: 0.012 }), red);
  // The cockpit
  add(ship, body([[-1.15, 0.05], [-0.7, 0.32], [0, 0.43], [0.8, 0.4], [1.35, 0.3]], { flat: 0.95 }), white, [0, 0.22, 0]);
  add(ship, body([[-0.95, 0], [-0.75, 0.17], [-0.3, 0.33], [0.2, 0.35], [0.55, 0.24], [0.75, 0]], { flat: 1.02 }), glass(), [0, 0.42, 0]);
  for (const z of [-0.42, 0.12]) add(ship, new THREE.TorusGeometry(z < 0 ? 0.315 : 0.362, 0.018, 8, 36, Math.PI), white, [0, 0.42, z]);
  add(ship, block(0.05, 0.05, 1.3, 0.015), white, [0, 0.765, -0.1]);

  for (const side of [1, -1]) {
    const x = side * 0.88;
    // The engines
    add(ship, body([[-0.2, 0.22], [0.2, 0.4], [0.8, 0.46], [1.6, 0.46], [2, 0.42]], {}), white, [x, 0.06, 0]);
    for (const z of [0.95, 1.75]) add(ship, new THREE.TorusGeometry(0.463, 0.028, 10, 48), z > 1 ? red : dark, [x, 0.06, z]);
    for (let i = 0; i < 9; i += 1) {
      const angle = (i / 9) * Math.PI * 2;
      add(ship, block(0.07, 0.05, 0.55, 0.015), dark, [x + Math.cos(angle) * 0.46, 0.06 + Math.sin(angle) * 0.46, 1.35], [0, 0, angle + Math.PI / 2]);
    }
    nozzle(ship, x, 0.06, 2.12, 0.38, 0.32);
    engine(ship, '#ff6a4a', x, 0.06, 2.2, 0.32, 1.7);
    // The fins
    add(ship, fin([[0.75, 0.4], [1.55, 1.12], [2.1, 1.12], [2.05, 0.4]], 0.08), white, [x, 0, 0], [0, 0, -side * 0.12]);
    add(ship, fin([[1.3, 0.86], [1.55, 1.13], [2.11, 1.13], [2.09, 0.86]], 0.09), red, [x, 0, 0], [0, 0, -side * 0.12]);
    add(ship, fin([[0.9, -0.3], [1.55, -0.78], [2, -0.78], [2, -0.3]], 0.07), white, [x, 0, 0], [0, 0, side * 0.12]);
    // The side guns
    add(ship, tube(0.13, 0.13, 0.8, 24), dark, [side * 1.68, 0, 0.5]);
    add(ship, new THREE.TorusGeometry(0.133, 0.02, 8, 24), white, [side * 1.68, 0, 0.2]);
    add(ship, tube(0.032, 0.05, 1.5, 16), dark, [side * 1.68, 0, -0.55]);
    add(ship, tube(0.05, 0.05, 0.16, 16), white, [side * 1.68, 0, -1.2]);
  }
  return join(ship);
}

function tie() {
  const ship = new THREE.Group();
  const [light, dark] = [paint('#7d8890', { soot: 0.6 }), paint('#474f57', { soot: 0.5 })];
  const solar = new THREE.MeshStandardMaterial({ color: '#10141a', roughness: 0.42, metalness: 0.6 });
  add(ship, new THREE.SphereGeometry(0.78, 56, 40), light);
  // The front window with its eight bars
  add(ship, new THREE.SphereGeometry(0.79, 40, 12, 0, Math.PI * 2, 0, 0.62).rotateX(-Math.PI / 2), glass(), [0, 0, -0.012]);
  add(ship, new THREE.TorusGeometry(0.46, 0.045, 12, 48), dark, [0, 0, -0.655]);
  add(ship, new THREE.TorusGeometry(0.17, 0.026, 10, 32), dark, [0, 0, -0.79]);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    add(ship, new THREE.BoxGeometry(0.29, 0.03, 0.03), dark, [Math.cos(angle) * 0.315, Math.sin(angle) * 0.315, -0.735], [0, 0, angle]).rotateY(0.42);
  }
  add(ship, new THREE.CylinderGeometry(0.27, 0.3, 0.06, 40), dark, [0, 0.765, 0.05]);
  for (const x of [-0.16, 0.16]) add(ship, tube(0.035, 0.035, 0.22, 16), dark, [x, -0.42, -0.68]);
  add(ship, new THREE.TorusGeometry(0.42, 0.04, 10, 48), dark, [0, 0, 0.67]);

  for (const side of [1, -1]) {
    // The arm
    const arm = body([[0.55, 0.42], [0.72, 0.3], [0.95, 0.19], [1.35, 0.17], [1.6, 0.25], [1.75, 0.36]], { sides: 32 }).rotateY(side > 0 ? Math.PI / 2 : -Math.PI / 2);
    add(ship, arm, light);
    for (const y of [0.13, -0.13]) add(ship, block(0.62, 0.05, 0.16, 0.015), dark, [side * 1.12, y, 0]);
    // The panel
    const x = side * 1.84;
    const [tall, long] = [1, 0.84];
    const hexagon = Array.from({ length: 6 }, (_, i): Point => {
      const angle = (i / 6) * Math.PI * 2;
      return [Math.sin(angle) * 1.95 * tall, Math.cos(angle) * 1.95 * long];
    });
    const sheet = plate(hexagon, 0.05, 0.02).rotateZ(Math.PI / 2);
    add(ship, sheet, solar, [x, 0, 0]);
    // Fine ribs hold the solar cells.
    for (let i = -9; i <= 9; i += 1) {
      const z = i * 0.165;
      const height = Math.min(1.688, (1.638 - Math.abs(z)) * 2.06) * tall;
      if (height > 0.12) add(ship, new THREE.BoxGeometry(0.064, height * 2, 0.012), dark, [x, 0, z]);
    }
    hexagon.forEach(([y, z], i) => {
      const [y2, z2] = hexagon[(i + 1) % 6];
      const size = Math.hypot(y2 - y, z2 - z);
      add(ship, block(0.13, 0.1, size + 0.06, 0.03), light, [x, (y + y2) / 2, (z + z2) / 2], [Math.atan2(-(y2 - y), z2 - z), 0, 0]);
      const reach = Math.hypot(y, z);
      add(ship, block(0.11, 0.09, reach, 0.025), light, [x, y / 2, z / 2], [Math.atan2(-y, z), 0, 0]);
    });
    add(ship, new THREE.CylinderGeometry(0.42, 0.42, 0.13, 6).rotateZ(Math.PI / 2), light, [x, 0, 0]);
    add(ship, new THREE.CylinderGeometry(0.22, 0.26, 0.2, 32).rotateZ(Math.PI / 2), dark, [x, 0, 0]);
  }
  for (const x of [-0.17, 0.17]) engine(ship, '#ff3b30', x, 0, 0.8, 0.085, 0.9);
  return join(ship);
}

const BUILDERS: Record<ShipId, () => THREE.Group> = { f16: () => f16(), f14: () => f14(), awing, tie, recliner: () => recliner() };
export const createShip = (id: ShipId) => BUILDERS[id]();

/** Color of the shots of each ship. */
export const SHOT_COLORS: Record<ShipId, string> = { f16: '#ffc36b', f14: '#ffc36b', awing: '#ff4d4d', tie: '#5dff70', recliner: '#ffd34d' };

/** The secret ship shoots every color. */
export const PARTY_COLORS = ['#ff4d4d', '#ffa62e', '#fff04d', '#5dff70', '#4dc3ff', '#c77dff'];

export type EnemyKind = 'drone' | 'hunter' | 'heavy' | 'boss';

/** An aircraft without a crew: long wings, a camera and a propeller. It points toward -z. */
function scout() {
  const plane = new THREE.Group();
  const [light, dark, black] = [paint('#7f878c', { soot: 0.5 }), paint('#4b5359', { soot: 0.6 }), paint('#15181b', { panels: 0 })];
  add(plane, body([[-1.5, 0], [-1.42, 0.13], [-1.15, 0.24], [-0.7, 0.24], [-0.3, 0.17], [0.7, 0.16], [1.2, 0.11], [1.35, 0.05]], { flat: 1.05 }), light);
  add(plane, body([[-1.44, 0.02], [-1.2, 0.16], [-0.8, 0.19], [-0.45, 0.08]], { flat: 0.9 }), light, [0, 0.12, 0]);
  const wing: Point[] = [[0.1, -0.28], [2.05, 0.08], [2.05, 0.22], [0.1, 0.24]];
  for (const side of [wing, mirror(wing)]) add(plane, plate(side, 0.06), light, [0, 0.03, 0]);
  for (const side of [1, -1]) {
    add(plane, new THREE.BoxGeometry(1.5, 0.062, 0.012), black, [side * 1.05, 0.03, 0.13], [0, side * 0.02, 0]);
    add(plane, fin([[0.85, 0], [1.1, 0.78], [1.34, 0.78], [1.32, 0]], 0.04), dark, [side * 0.05, 0.06, 0], [0, 0, -side * 0.72]);
    for (const x of [0.62, 1.08]) { add(plane, block(0.04, 0.12, 0.34, 0.012), dark, [side * x, -0.06, 0]); sidewinder(plane, side * x, -0.17, 0); }
    add(plane, new THREE.SphereGeometry(0.03, 12, 10), new THREE.MeshBasicMaterial({ color: side > 0 ? '#54ff8a' : '#ff4545' }), [side * 2.06, 0.03, 0.12]);
  }
  add(plane, fin([[0.95, -0.05], [1.12, -0.4], [1.3, -0.4], [1.3, -0.05]], 0.04), dark);
  // The camera below the nose
  add(plane, fit(new THREE.SphereGeometry(0.17, 36, 26)), dark, [0, -0.29, -1.05]);
  add(plane, new THREE.CylinderGeometry(0.1, 0.13, 0.1, 28), black, [0, -0.17, -1.05]);
  add(plane, new THREE.SphereGeometry(0.09, 28, 18), new THREE.MeshBasicMaterial({ color: '#ff4a2c' }), [0, -0.3, -1.155]);
  add(plane, new THREE.TorusGeometry(0.095, 0.018, 10, 32), black, [0, -0.3, -1.19]);
  add(plane, new THREE.CylinderGeometry(0.008, 0.012, 0.3, 8), black, [0, 0.38, -0.4]);
  // The propeller
  add(plane, body([[1.32, 0.07], [1.45, 0.06], [1.55, 0]], { sides: 24 }), black);
  for (let i = 0; i < 3; i += 1) add(plane, block(0.09, 0.62, 0.02, 0.006), black, [Math.sin(i * 2.094) * 0.3, Math.cos(i * 2.094) * 0.3, 1.42], [0, 0.4, -i * 2.094]);
  add(plane, new THREE.CircleGeometry(0.62, 48), new THREE.MeshBasicMaterial({ color: '#c8d2d8', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), [0, 0, 1.43]);
  return join(plane);
}

/** A floating robot with many eyes and thin arms. It points toward -z. */
function probe() {
  const robot = new THREE.Group();
  const [shell, dark, bare] = [paint('#4a545e', { panels: 0.7, metalness: 0.4 }), paint('#262c33', { panels: 0.8, metalness: 0.4 }), paint('#8d979f', { panels: 0.9, metalness: 0.5 })];
  const [eye, red] = [glass('#1a0d0c'), new THREE.MeshBasicMaterial({ color: '#ff5136' })];
  const random = seededRandom(19);
  const bowl = (high: number, low: number) => Array.from({ length: 9 }, (_, i): Point => [Math.sin((i / 8) * Math.PI * 0.5) * 0.69, low + Math.cos((i / 8) * Math.PI * 0.5) * high]);
  add(robot, turned(bowl(0.58, 0.13), 48), shell);
  add(robot, turned([[0.62, 0.12], [0.66, 0.1], [0.66, -0.08], [0.62, -0.1]], 56), dark);
  add(robot, turned(bowl(-0.52, -0.11).reverse(), 48), shell);
  for (const y of [0.13, -0.11]) add(robot, new THREE.TorusGeometry(0.69, 0.028, 12, 72).rotateX(Math.PI / 2), bare, [0, y, 0]);
  for (let i = 0; i < 26; i += 1) {
    const angle = (i / 26) * Math.PI * 2;
    add(robot, block(0.07, 0.05 + random() * 0.1, 0.06, 0.01), i % 3 ? bare : dark, [Math.sin(angle) * 0.67, 0.01, Math.cos(angle) * 0.67], [0, angle, 0]);
  }
  // The eyes
  for (const [x, y, z, size] of [[0, 0.3, -0.6, 0.2], [0.36, 0.26, -0.52, 0.11], [-0.34, 0.34, -0.48, 0.09], [0.16, -0.26, -0.6, 0.1], [-0.24, -0.22, -0.58, 0.07]]) {
    const turn = Math.atan2(-x, -z);
    add(robot, tube(size * 1.12, size * 1.25, 0.16, 36), dark, [x, y, z], [0, turn, 0]);
    add(robot, new THREE.TorusGeometry(size * 1.08, size * 0.13, 12, 40), bare, [x * 1.13, y, z * 1.13], [0, turn, 0]);
    add(robot, new THREE.SphereGeometry(size, 32, 22), eye, [x * 1.02, y, z * 1.02]);
    add(robot, new THREE.SphereGeometry(size * 0.42, 24, 16), red, [x * 1.02 - Math.sin(turn) * size * 0.72, y, z * 1.02 - Math.cos(turn) * size * 0.72]);
  }
  for (const [x, z, long] of [[0.18, 0.1, 0.62], [-0.2, 0.05, 0.42], [0.02, 0.3, 0.3]]) {
    add(robot, new THREE.CylinderGeometry(0.01, 0.022, long, 12), bare, [x, 0.62 + long / 2, z]);
    add(robot, new THREE.SphereGeometry(0.03, 14, 10), dark, [x, 0.62 + long, z]);
  }
  // Each arm has two joints.
  for (let i = 0; i < 5; i += 1) {
    const angle = i * 1.257 + 0.4;
    const [x, z] = [Math.sin(angle), Math.cos(angle)];
    const long = 0.55 + random() * 0.35;
    add(robot, new THREE.SphereGeometry(0.075, 20, 14), dark, [x * 0.38, -0.52, z * 0.38]);
    add(robot, new THREE.CylinderGeometry(0.03, 0.045, long, 16), bare, [x * 0.46, -0.5 - long / 2, z * 0.46], [-z * 0.28, 0, x * 0.28]);
    add(robot, new THREE.SphereGeometry(0.055, 18, 12), dark, [x * 0.54, -0.5 - long, z * 0.54]);
    add(robot, new THREE.CylinderGeometry(0.014, 0.028, long * 0.75, 14), bare, [x * 0.5, -0.5 - long * 1.36, z * 0.5], [z * 0.14, 0, -x * 0.14]);
    for (const side of [-1, 1]) add(robot, new THREE.ConeGeometry(0.016, 0.16, 10).rotateX(Math.PI), dark, [x * 0.46 + side * 0.03, -0.55 - long * 1.78, z * 0.46], [0, 0, side * 0.25]);
  }
  return join(robot);
}

/** Many small parts on the skin of a large ship. `place` gives the height of the skin, or null outside the ship. */
function cover(group: THREE.Object3D, mats: THREE.Material[], count: number, seed: number, [x1, x2, z1, z2]: [number, number, number, number], place: (x: number, z: number) => number | null, size = 0.3) {
  const random = seededRandom(seed);
  for (let i = 0; i < count; i += 1) {
    const [x, z] = [x1 + random() * (x2 - x1), z1 + random() * (z2 - z1)];
    const y = place(x, z);
    if (y === null) continue;
    const [w, h, l] = [size * (0.25 + random()), size * (0.12 + random() * 0.4), size * (0.3 + random() * 1.5)];
    for (const side of [1, -1]) add(group, block(w, h, l, 0.015), mats[i % mats.length], [side * x, y + h * 0.3, z]);
  }
}

/** A star cruiser. It points toward -z. */
function cruiser() {
  const ship = new THREE.Group();
  const [light, mid, dark] = [paint('#a3abb2', { panels: 0.3 }), paint('#78828b', { panels: 0.45 }), paint('#363e46', { panels: 0.5 })];
  const [glow, lamps] = [new THREE.MeshBasicMaterial({ color: '#ff5a3c' }), new THREE.MeshBasicMaterial({ color: '#ffe9bd' })];
  // Two wedges with a dark cut between them
  const wide = (z: number) => Math.max(0.05, ((z + 9.2) / 14) * 7.2);
  const wedge = (low: number, high: number, grow: number) => loft([-9.2, -6, -2, 2, 4.8].map((z): [number, Point[]] => {
    const x = wide(z) * grow;
    const middle = x * 0.25;
    return [z, low < 0 ? [[x, 0], [-x, 0], [-middle, low * (0.12 + (z + 9.2) * 0.075)], [middle, low * (0.12 + (z + 9.2) * 0.075)]] : [[x, 0], [middle, high * (0.12 + (z + 9.2) * 0.075)], [-middle, high * (0.12 + (z + 9.2) * 0.075)], [-x, 0]]];
  }), 0.3);
  add(ship, wedge(0, 1.35, 1), light, [0, 0.13, 0]);
  add(ship, wedge(-1.2, 0, 1), light, [0, -0.13, 0]);
  add(ship, plate([[0, -8.8], [6.9, 4.6], [-6.9, 4.6]], 0.3, 0.02), dark);
  const top = (x: number, z: number) => {
    const [edge, rise] = [wide(z), 1.35 * (0.12 + (z + 9.2) * 0.075)];
    return x > edge * 0.94 || z > 4.6 ? null : 0.13 + rise * Math.min(1, (edge - x) / (edge * 0.75));
  };
  cover(ship, [light, mid, light], 300, 5, [0, 6.6, -7.8, 4.5], top, 0.2);
  // Parts and lights in the dark cut along the edge
  const random = seededRandom(31);
  for (let i = 0; i < 120; i += 1) {
    const z = -8.4 + (i / 120) * 13;
    for (const side of [1, -1]) {
      add(ship, block(0.14 + random() * 0.24, 0.05 + random() * 0.16, 0.06 + random() * 0.14, 0.01), i % 3 ? mid : dark, [side * (wide(z) - 0.09), 0, z]);
      if (random() < 0.5) add(ship, new THREE.BoxGeometry(0.03, 0.025, 0.035), lamps, [side * (wide(z) + 0.02), (random() - 0.5) * 0.18, z]);
    }
  }
  // The city on the back of the ship
  const tiers: [number, number, number, number, number][] = [[3.4, 0.55, -2.6, 4.2, 1.25], [2.6, 0.5, -1.2, 4, 1.8], [1.8, 0.45, 0.3, 3.8, 2.3], [1.1, 0.4, 1.5, 3.6, 2.75]];
  for (const [w, h, z1, z2, y] of tiers) {
    add(ship, loft([[z1, [[w * 0.3, 0], [w * 0.22, h], [-w * 0.22, h], [-w * 0.3, 0]]], [z1 + 1.8, [[w, 0], [w * 0.9, h], [-w * 0.9, h], [-w, 0]]], [z2, [[w, 0], [w * 0.9, h], [-w * 0.9, h], [-w, 0]]]], 0.3), light, [0, y, 0]);
    cover(ship, [mid, light, dark], 46, Math.round(w * 10), [0.1, w * 0.86, z1 + 1.8, z2 - 0.2], () => y + h, 0.24);
    for (let i = 0; i < 34; i += 1) if (random() < 0.7) for (const side of [1, -1]) add(ship, new THREE.BoxGeometry(0.03, 0.025, 0.045), lamps, [side * w * 0.965, y + h * (0.3 + random() * 0.45), z1 + 1.9 + (i / 34) * (z2 - z1 - 2)]);
  }
  add(ship, block(0.8, 1.3, 0.9, 0.06), mid, [0, 3.7, 2.8]);
  add(ship, loft([[2.1, [[1.25, 0], [1.1, 0.42], [-1.1, 0.42], [-1.25, 0]]], [2.35, [[1.55, 0], [1.4, 0.55], [-1.4, 0.55], [-1.55, 0]]], [3.3, [[1.5, 0.05], [1.35, 0.5], [-1.35, 0.5], [-1.5, 0.05]]]], 0.3), light, [0, 4.25, 0]);
  for (let i = 0; i < 22; i += 1) add(ship, new THREE.BoxGeometry(0.055, 0.05, 0.03), lamps, [(i / 21 - 0.5) * 2.1, 4.47, 2.1]);
  cover(ship, [mid, dark], 14, 71, [0.1, 1.2, 2.5, 3.2], () => 4.75, 0.16);
  for (const side of [1, -1]) {
    add(ship, new THREE.IcosahedronGeometry(0.34, 3), mid, [side * 0.95, 5.16, 2.8]);
    add(ship, post(0.1, 0.3), dark, [side * 0.95, 4.86, 2.8]);
    // The large guns
    for (const z of [-1.6, 0.2, 1.8]) {
      const [x, y] = [wide(z) * 0.62, top(wide(z) * 0.62, z) ?? 0.8];
      add(ship, turned([[0.34, 0], [0.34, 0.1], [0.27, 0.24], [0.001, 0.28]], 32), mid, [side * x, y, z]);
      for (const gap of [-0.09, 0.09]) add(ship, tube(0.03, 0.045, 0.75, 16), dark, [side * x + gap, y + 0.2, z - 0.42]);
    }
  }
  add(ship, post(0.03, 1), dark, [0, 5.2, 2.9]);
  // The engines
  for (const [x, y, r] of [[0, 0.15, 0.62], [1.9, 0.15, 0.55], [-1.9, 0.15, 0.55], [3.6, 0.05, 0.36], [-3.6, 0.05, 0.36]]) {
    add(ship, tube(r * 0.9, r * 1.12, 0.7, 40, true), dark, [x, y, 5]);
    add(ship, new THREE.CircleGeometry(r * 0.88, 36), new THREE.MeshBasicMaterial({ color: '#9fd2ff' }), [x, y, 5.1]);
  }
  for (const x of [-3.6, -1.2, 1.2, 3.6]) {
    add(ship, turned([[0.44, 0], [0.4, 0.14], [0.3, 0.2]], 32).rotateX(-Math.PI / 2), dark, [x, -0.3, -1.3]);
    add(ship, new THREE.SphereGeometry(0.3, 30, 20), glow, [x, -0.3, -1.35]);
  }
  return join(ship);
}

const post = (radius: number, height: number) => new THREE.CylinderGeometry(radius, radius, height, 16);

/** A large flying wing without a crew. It points toward -z. */
function wingGiant() {
  const plane = new THREE.Group();
  const [skin, dark, black, bare] = [paint('#3d4752', { panels: 0.24, soot: 0.3 }), paint('#262d34', { panels: 0.36 }), paint('#0e1114', { panels: 0 }), paint('#7f8a93', { panels: 0.4 })];
  const glow = new THREE.MeshBasicMaterial({ color: '#ff5a3c' });
  const wing: Point[] = [[0, -3.5], [7.7, 2.5], [6.9, 3.4], [4.4, 1.9], [2.6, 3.3], [1, 2], [0, 2.7]];
  for (const side of [wing, mirror(wing)]) { add(plane, plate(side, 0.55, 0.32), skin); add(plane, plate(side, 0.2, 0.02).scale(1.012, 1, 1.012), dark); }
  add(plane, body([[-3.5, 0], [-2.7, 0.62], [-1.2, 1.12], [0.4, 1.25], [1.7, 0.9], [2.7, 0.1]], { flat: 0.62, sides: 80 }), skin, [0, 0.18, 0]);
  for (const x of [-2.4, 2.4]) {
    const side = Math.sign(x);
    add(plane, body([[-1.1, 0.5], [-0.8, 0.64], [0.7, 0.66], [2, 0.36], [2.5, 0.12]], { flat: 0.62 }), skin, [x, 0.28, 0]);
    add(plane, new THREE.CircleGeometry(0.5, 40).rotateY(Math.PI).scale(1, 0.62, 1), black, [x, 0.28, -1.09]);
    add(plane, new THREE.TorusGeometry(0.52, 0.05, 12, 48).scale(1, 0.62, 1), bare, [x, 0.28, -1.1]);
    for (let i = -2; i <= 2; i += 1) add(plane, block(0.03, 0.56, 0.1, 0.01), bare, [x + i * 0.18, 0.28, -1.04]);
    // Panels that move at the back edge
    add(plane, new THREE.BoxGeometry(1.7, 0.4, 0.02), black, [side * 5.6, 0, 2.35], [0, side * -0.55, 0]);
    add(plane, new THREE.BoxGeometry(1.7, 0.4, 0.02), black, [side * 3.3, 0, 2.35], [0, side * 0.62, 0]);
    for (const [px, pz] of [[1.5, -0.3], [3.6, 0.9], [5, 1.7]]) {
      add(plane, block(0.08, 0.3, 0.9, 0.02), dark, [side * px, -0.38, pz]);
      add(plane, body([[-1, 0], [-0.8, 0.12], [0.7, 0.13], [0.95, 0.07]], { sides: 24 }), bare, [side * px, -0.6, pz]);
      for (const turn of [0.78, -0.78]) add(plane, new THREE.BoxGeometry(0.62, 0.02, 0.24), dark, [side * px, -0.6, pz + 0.72], [0, 0, turn]);
    }
    add(plane, new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshBasicMaterial({ color: side > 0 ? '#54ff8a' : '#ff4545' }), [side * 7.5, 0.05, 2.65]);
  }
  add(plane, body([[-3.1, 0], [-2.7, 0.26], [-2, 0.42], [-1.2, 0.36], [-0.7, 0]], { flat: 0.7 }), glass('#2a1512'), [0, 0.62, 0]);
  add(plane, turned([[0.34, 0], [0.34, -0.12], [0.26, -0.3], [0.001, -0.4]], 40), dark, [0, -0.5, -2]);
  add(plane, new THREE.SphereGeometry(0.14, 24, 16), glow, [0, -0.7, -2.26]);
  add(plane, block(1.1, 0.06, 2.4, 0.02), dark, [0, -0.62, 0.2]);
  cover(plane, [dark, bare, skin], 34, 12, [0.4, 5.4, -0.4, 1.7], (x, z) => (z > -3.3 + x * 0.78 && z < 1.7 ? 0.26 : null), 0.2);
  for (const x of [-3.6, -1.2, 1.2, 3.6]) {
    const z = -3.1 + Math.abs(x) * 0.76;
    add(plane, turned([[0.36, 0], [0.33, 0.12], [0.24, 0.18]], 32).rotateX(-Math.PI / 2), dark, [x, -0.2, z]);
    add(plane, new THREE.SphereGeometry(0.25, 28, 18), glow, [x, -0.2, z - 0.06]);
  }
  return join(plane);
}

/** An enemy faces the pilot, so it points toward +z. */
export function createEnemy(kind: EnemyKind, rival: ShipId | null) {
  const enemy = new THREE.Group();
  const heavy = kind === 'heavy';
  const model = kind === 'boss' ? (rival ? cruiser() : wingGiant())
    : kind === 'drone' ? (rival ? probe() : scout())
      : rival ? createShip(rival) : heavy ? f14(HEAVY_COAT) : f16(HUNTER_COAT);
  model.rotation.y = Math.PI;
  if (kind === 'hunter' || heavy) model.scale.setScalar(heavy ? 0.92 : 0.66);
  enemy.add(model);
  return enemy;
}

/** Repairs the hull: a green cross inside a metal frame. */
export function createRepair() {
  const kit = new THREE.Group();
  const [metal, dark] = [paint('#b9c2c8', { panels: 0.6 }), paint('#3a434b', { panels: 0.6 })];
  const [light, haze] = [
    new THREE.MeshBasicMaterial({ color: '#5dffa0', fog: false }),
    new THREE.MeshBasicMaterial({ color: '#7dffb0', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  ];
  add(kit, block(0.24, 0.84, 0.2, 0.05), light);
  add(kit, block(0.84, 0.24, 0.2, 0.05), light);
  add(kit, new THREE.SphereGeometry(0.74, 40, 28), haze);
  for (const turn of [0, Math.PI / 2]) add(kit, new THREE.TorusGeometry(0.8, 0.055, 14, 72), metal, [0, 0, 0], [0, turn, 0]);
  add(kit, new THREE.TorusGeometry(0.8, 0.04, 14, 72).rotateX(Math.PI / 2), dark);
  for (const y of [1, -1]) add(kit, turned([[0.3, 0], [0.34, 0.06], [0.34, 0.2], [0.2, 0.28], [0.001, 0.3]], 36), dark, [0, y * 0.72, 0], [y > 0 ? 0 : Math.PI, 0, 0]);
  return join(kit);
}

/** A missile in flight. It points toward -z. */
export function createMissile() {
  const missile = new THREE.Group();
  sidewinder(missile, 0, 0, 0);
  const fire = flame('#ff9a4a', 0.055, 1.2);
  fire.position.z = 0.88;
  missile.add(fire);
  return join(missile);
}

export interface TrailStyle {
  /** The places on the ship where the trails start. */
  points: [number, number, number][];
  color: string;
  width: number;
  /** Vapor shows only in hard turns. An engine trail always shows. */
  vapor: boolean;
}

export const TRAILS: Record<ShipId, TrailStyle> = {
  f16: { points: [[-2.14, 0, 1.4], [2.14, 0, 1.4]], color: '#ffffff', width: 0.1, vapor: true },
  f14: { points: [[-2.9, 0.05, 1.5], [2.9, 0.05, 1.5]], color: '#ffffff', width: 0.11, vapor: true },
  awing: { points: [[-0.88, 0.06, 2.6], [0.88, 0.06, 2.6]], color: '#ff7a5c', width: 0.13, vapor: false },
  tie: { points: [[-0.17, 0, 1], [0.17, 0, 1]], color: '#ff5a4a', width: 0.06, vapor: false },
  recliner: { points: [[-1.02, -0.65, 1.4], [1.02, -0.65, 1.4]], color: '#ffc45a', width: 0.14, vapor: false },
};
