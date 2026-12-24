import * as THREE from 'three';
import type { ShipId } from '@/lib/flight/save';
import { add, block, body, fin, glass, join, label, mirror, paint, plate, tube, type Point } from './build';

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

/** A round light with a soft edge. */
export function glowTexture() {
  if (!glowImage) {
    glowImage = document.createElement('canvas');
    glowImage.width = 128;
    glowImage.height = 128;
    const ctx = glowImage.getContext('2d');
    if (ctx) {
      const soft = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      soft.addColorStop(0, 'rgba(255, 255, 255, 1)');
      soft.addColorStop(0.18, 'rgba(255, 255, 255, 0.7)');
      soft.addColorStop(0.45, 'rgba(255, 255, 255, 0.18)');
      soft.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = soft;
      ctx.fillRect(0, 0, 128, 128);
    }
  }
  return new THREE.CanvasTexture(glowImage);
}

function engine(group: THREE.Object3D, color: string, x: number, y: number, z: number, radius: number, length: number) {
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

/** An exhaust with metal petals. */
function nozzle(group: THREE.Object3D, x: number, y: number, z: number, radius: number, length: number) {
  const metal = new THREE.MeshStandardMaterial({ color: '#4a4643', roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide });
  add(group, tube(radius * 1.08, radius * 0.86, length, 40, true), metal, [x, y, z]);
  const petal = new THREE.MeshStandardMaterial({ color: '#2b2927', roughness: 0.5, metalness: 0.7 });
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    add(group, new THREE.BoxGeometry(0.018, 0.02, length * 0.96), petal, [x + Math.cos(angle) * radius * 0.99, y + Math.sin(angle) * radius * 0.99, z], [0, 0, angle]);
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

function f16() {
  const ship = new THREE.Group();
  const [light, dark, black] = [paint('#8b959c', { soot: 1 }), paint('#5e6971', { soot: 1 }), paint('#1b2024', { panels: 0 })];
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
  add(ship, fin([[1.36, 1.35], [1.55, 1.64], [2.13, 1.64], [2.14, 1.35]], 0.082), paint('#8f1f1c', { panels: 0 }));
  for (const side of [1, -1]) {
    const text = label('DAD', '#1c2328', 0.72);
    text.position.set(side * 0.046, 0.98, 1.72);
    text.rotation.y = (side * Math.PI) / 2;
    text.name = 'label';
    ship.add(text);
  }
  nozzle(ship, 0, 0, 2.38, 0.33, 0.42);
  engine(ship, '#ff8a3c', 0, 0, 2.5, 0.27, 2.1);
  return join(ship);
}

function f14() {
  const ship = new THREE.Group();
  const [light, dark, black] = [paint('#949da2', { soot: 1 }), paint('#646f77', { soot: 1 }), paint('#16191c', { panels: 0.3 })];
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
    const text = label('DAD', '#f2f5f6', 0.74);
    text.position.set(x * 1.12 + side * 0.13, 0.82, 1.92);
    text.rotation.set(0, (side * Math.PI) / 2, 0);
    text.rotateX(-0.1);
    text.name = 'label';
    ship.add(text);
    nozzle(ship, x, -0.16, 2.5, 0.28, 0.4);
    engine(ship, '#ff8a3c', x, -0.16, 2.62, 0.23, 2.2);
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

const BUILDERS: Record<ShipId, () => THREE.Group> = { f16, f14, awing, tie };
export const createShip = (id: ShipId) => BUILDERS[id]();

/** Color of the shots of each ship. */
export const SHOT_COLORS: Record<ShipId, string> = { f16: '#ffc36b', f14: '#ffc36b', awing: '#ff4d4d', tie: '#5dff70' };

export type EnemyKind = 'drone' | 'hunter' | 'heavy' | 'boss';

/** An enemy faces the pilot, so it points toward +z. */
export function createEnemy(kind: EnemyKind, rival: ShipId | null) {
  const enemy = new THREE.Group();
  const [shell, edge] = [paint('#3c4652', { metalness: 0.6 }), paint('#828d98')];
  const light = new THREE.MeshBasicMaterial({ color: '#ff5a3c' });

  if (kind === 'drone') {
    add(enemy, new THREE.SphereGeometry(0.62, 32, 20).scale(1, 0.75, 1.15), shell);
    add(enemy, new THREE.TorusGeometry(1.12, 0.09, 12, 48), edge);
    for (let i = 0; i < 3; i += 1) add(enemy, block(0.12, 1.1, 0.16, 0.03), edge, [Math.sin(i * 2.094) * 0.6, Math.cos(i * 2.094) * 0.6, 0], [0, 0, -i * 2.094]);
    add(enemy, new THREE.SphereGeometry(0.24, 20, 14), light, [0, 0, 0.62]);
    return join(enemy);
  }

  if (kind === 'boss') {
    if (rival) {
      // A star cruiser
      const hull: Point[] = [[0.3, 9], [7, -3.4], [4.8, -5], [0, -4.4]];
      for (const side of [hull, mirror(hull)]) { add(enemy, plate(side, 1, 0.2), edge); add(enemy, plate(side, 0.35, 0.05).scale(1.03, 1, 1.02), shell); }
      const upper: Point[] = [[0, 4.6], [3.7, -2.8], [0, -3.8]];
      for (const side of [upper, mirror(upper)]) { add(enemy, plate(side, 0.8, 0.2), edge, [0, 0.75, 0]); add(enemy, plate(side, 0.7, 0.2).scale(0.66, 1, 0.66), edge, [0, 1.35, -0.8]); }
      add(enemy, block(0.9, 1.3, 1, 0.1), shell, [0, 2.1, -2.4]);
      add(enemy, block(2.6, 0.55, 0.8, 0.1), edge, [0, 2.9, -2.4]);
      for (const x of [-0.9, 0.9]) add(enemy, new THREE.SphereGeometry(0.32, 24, 16), edge, [x, 3.4, -2.4]);
      add(enemy, new THREE.BoxGeometry(2.1, 0.07, 0.02), light, [0, 2.92, -1.98]);
    } else {
      // A large flying wing without a crew
      const wing: Point[] = [[0, 3.4], [7.6, -2.6], [6.9, -3.4], [4.4, -1.9], [2.6, -3.3], [1, -2], [0, -2.7]];
      for (const side of [wing, mirror(wing)]) add(enemy, plate(side, 0.6, 0.35), shell);
      add(enemy, body([[-2.6, 0], [-1.4, 0.8], [0.6, 1.25], [2.2, 0.85], [3.3, 0]], { flat: 0.62 }), shell, [0, 0.25, 0]);
      for (const x of [-2.4, 2.4]) add(enemy, body([[-2, 0], [-1, 0.6], [0.7, 0.62], [1, 0.5]], { flat: 0.6 }), edge, [x, 0.3, 0]);
      for (const x of [-2.4, 2.4]) add(enemy, new THREE.CircleGeometry(0.48, 32).scale(1, 0.6, 1), paint('#101418', { panels: 0 }), [x, 0.3, 1.02]);
    }
    for (const x of [-3.6, -1.2, 1.2, 3.6]) add(enemy, new THREE.SphereGeometry(0.34, 20, 14), light, [x, -0.3, rival ? 1.4 : 0.6]);
    return join(enemy);
  }

  const heavy = kind === 'heavy';
  if (rival) {
    const ship = createShip(rival);
    ship.rotation.y = Math.PI;
    ship.scale.setScalar(heavy ? 0.92 : 0.66);
    enemy.add(ship);
    return enemy;
  }
  // A jet without a crew
  const blade: Point[] = [[0.25, 1.1], [2.3, -1], [2.2, -1.5], [0.25, -0.75]];
  for (const side of [blade, mirror(blade)]) add(enemy, plate(side, 0.1), edge);
  if (heavy) for (const side of [blade, mirror(blade)]) add(enemy, plate(side, 0.08).scale(0.55, 1, 0.55), shell, [0, 0.02, 1.7]);
  add(enemy, body([[-1.7, 0.12], [-1, 0.36], [0.5, 0.42], [1.5, 0.3], [2.1, 0]], { flat: 0.85 }), shell);
  add(enemy, body([[0.2, 0], [0.7, 0.26], [1.3, 0.24], [1.8, 0]], { flat: 0.9 }), edge, [0, 0.16, 0]);
  for (const side of [1, -1]) add(enemy, fin([[-0.7, 0], [-1.5, 0.85], [-1.8, 0.85], [-1.6, 0]], 0.05), edge, [side * 0.35, 0.2, 0], [0, 0, -side * 0.5]);
  add(enemy, new THREE.SphereGeometry(0.17, 20, 14), light, [0, 0, 1.98]);
  if (heavy) enemy.scale.setScalar(1.2);
  return join(enemy);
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
};
