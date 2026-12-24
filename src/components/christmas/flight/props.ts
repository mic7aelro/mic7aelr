import * as THREE from 'three';
import type { SectorId } from '@/lib/flight/levels';
import { seededRandom } from '@/lib/paper-tear';
import { add, block, body, glass, join, label, paint, plate, tube, type Point } from './build';
import { createShip } from './models';
import { card, fit, loft, surface, turned, wrapSides } from './surfaces';

/** Things that pass on the left and the right. `y` 0 is the ground. */

type Spot = [number, number, number];

const lamp = (color: string) => new THREE.MeshBasicMaterial({ color });
/** Painted steel for large things */
const steel = (color: string) => surface('hull', color, 9, { roughness: 0.62, metalness: 0.25, bumpScale: 1.2, envMapIntensity: 0.8 });
/** The skin of a machine, with many small panels */
const plated = (color: string, panels: number) => paint(color, { panels, metalness: 0.2 });
const post = (radius: number, height: number, sides = 10) => fit(new THREE.CylinderGeometry(radius, radius, height, sides));

/** A beam between two places. */
function beam(group: THREE.Object3D, mat: THREE.Material, from: Spot, to: Spot, width = 0.08) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, a.distanceTo(b), width), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  group.add(mesh);
}

/** A tower of thin beams, such as a crane or a radio mast. */
function lattice(group: THREE.Object3D, mat: THREE.Material, [x, y, z]: Spot, height: number, bottom: number, top: number, steps: number, width = 0.09) {
  const corner = (i: number, at: number): Spot => {
    const half = bottom + (top - bottom) * at;
    return [x + (i === 0 || i === 3 ? half : -half), y + height * at, z + (i < 2 ? half : -half)];
  };
  for (let i = 0; i < 4; i += 1) {
    beam(group, mat, corner(i, 0), corner(i, 1), width * 1.5);
    for (let n = 0; n < steps; n += 1) {
      const [low, high] = [n / steps, (n + 1) / steps];
      beam(group, mat, corner(i, low), corner((i + 1) % 4, high), width);
      beam(group, mat, corner(i, high), corner((i + 1) % 4, high), width);
    }
  }
}

/** Posts and two lines along the edge of a deck. */
function railing(group: THREE.Object3D, mat: THREE.Material, path: Point[], y: number, gap = 1.3, height = 0.5) {
  for (let i = 0; i + 1 < path.length; i += 1) {
    const [[x1, z1], [x2, z2]] = [path[i], path[i + 1]];
    const count = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / gap));
    for (let n = 0; n <= count; n += 1) add(group, new THREE.BoxGeometry(0.035, height, 0.035), mat, [x1 + ((x2 - x1) * n) / count, y + height / 2, z1 + ((z2 - z1) * n) / count]);
    for (const at of [0.55, 1]) beam(group, mat, [x1, y + height * at, z1], [x2, y + height * at, z2], 0.028);
  }
}

/** A row of windows with thin frames. It faces +z before the turn. */
function windows(group: THREE.Object3D, glassy: THREE.Material, frame: THREE.Material, [x, y, z]: Spot, width: number, height: number, count: number, turn = 0) {
  const row = new THREE.Group();
  add(row, new THREE.BoxGeometry(width, height, 0.05), glassy);
  for (let i = 0; i <= count; i += 1) add(row, new THREE.BoxGeometry(0.06, height * 1.12, 0.12), frame, [(i / count - 0.5) * width, 0, 0]);
  for (const side of [-1, 1]) add(row, new THREE.BoxGeometry(width + 0.1, 0.07, 0.14), frame, [0, (side * height) / 2, 0]);
  row.position.set(x, y, z);
  row.rotation.y = turn;
  group.add(row);
}

/** A radar with a curved grid. */
function radar(group: THREE.Object3D, mat: THREE.Material, [x, y, z]: Spot, width: number, turn: number) {
  const dish = new THREE.Group();
  for (let i = 0; i < 5; i += 1) beam(dish, mat, [-width / 2, (i - 2) * 0.16, Math.abs(i - 2) * 0.05], [width / 2, (i - 2) * 0.16, Math.abs(i - 2) * 0.05], 0.045);
  for (let i = 0; i <= 10; i += 1) beam(dish, mat, [(i / 10 - 0.5) * width, -0.34, 0.1], [(i / 10 - 0.5) * width, 0.34, 0.1], 0.03);
  beam(dish, mat, [0, 0, 0], [0, 0, 0.7], 0.05);
  add(dish, block(0.4, 0.3, 0.4, 0.04), mat, [0, -0.45, -0.05]);
  dish.position.set(x, y, z);
  dish.rotation.y = turn;
  group.add(dish);
}

/** A parked aircraft with cold engines. */
function parked(group: THREE.Object3D, id: 'f16' | 'f14', spots: [Spot, number][]) {
  const jet = createShip(id);
  for (const item of [...jet.children]) if (['flame', 'halo', 'light'].includes(item.name)) item.removeFromParent();
  for (const item of jet.children) item.name = '';
  const gear = paint('#d5dadd', { panels: 0 });
  for (const [gx, gz] of [[0, -1.7], [-0.75, 0.9], [0.75, 0.9]]) {
    add(jet, post(0.035, 0.6), gear, [gx, -0.62, gz]);
    add(jet, new THREE.CylinderGeometry(0.13, 0.13, 0.09, 20).rotateZ(Math.PI / 2), paint('#15181a', { panels: 0 }), [gx, -0.88, gz]);
  }
  for (const [[x, y, z], turn] of spots) {
    const copy = jet.clone();
    copy.position.set(x, y + 1.01, z);
    copy.rotation.y = turn;
    group.add(copy);
  }
}

/** The flight deck of an aircraft carrier. The top of the deck is at y 0. */
export function createCarrier() {
  const ship = new THREE.Group();
  const [hull, deck, white, yellow, dark, glassy] = [
    steel('#66727c'), surface('deck', '#4b5258', 13, { roughness: 0.96 }), surface('deck', '#f2f5f6', 13), surface('deck', '#e8b52e', 13), steel('#23292e'), glass('#0c151c'),
  ];
  const outline: Point[] = [[-9, -62], [7, -62], [8, -40], [12, -18], [12, 26], [9, 40], [-11, 40], [-14, 20], [-14, -8], [-9, -34]];
  add(ship, plate(outline, 0.7, 0.05), deck, [0, -0.35, 0]);
  add(ship, plate(outline, 7, 0.4).scale(0.86, 1, 0.97), hull, [0, -4.1, 0]);
  // Walkways and nets hang below the edge of the deck.
  const edge: Point[] = [[12.5, 26], [12.5, -18], [8.5, -40], [7.5, -61]];
  railing(ship, hull, edge, -0.9, 1.6, 0.8);
  railing(ship, hull, [[-14.5, 20], [-14.5, -8], [-9.5, -34], [-9.4, -61]], -0.9, 1.6, 0.8);
  for (let z = -56; z < 26; z += 4.5) add(ship, block(0.9, 0.12, 3.6, 0.03), dark, [z < -34 ? 8.1 : 12.4, -0.95, z]);

  const line = (x: number, z: number, width: number, long: number, mat: THREE.Material, turn = 0) => add(ship, wrapSides(new THREE.BoxGeometry(width, 0.02, long)), mat, [x, 0.015, z], [0, turn, 0]);
  for (const x of [-3.4, 3.4]) line(x, -14, 0.2, 92, white);
  for (let z = -58; z < 34; z += 6) line(0, z, 0.24, 3, yellow);
  for (const x of [-7.6, 6.2]) line(x, 6, 0.14, 60, yellow, 0.06);
  // The catapult and its slot
  for (const x of [0.82, 0.98]) add(ship, new THREE.BoxGeometry(0.05, 0.03, 62), dark, [x, 0.02, -30]);
  add(ship, new THREE.BoxGeometry(0.1, 0.035, 62), new THREE.MeshStandardMaterial({ color: '#0a0c0e', roughness: 1 }), [0.9, 0.01, -30]);
  add(ship, block(0.42, 0.14, 0.7, 0.03), dark, [0.9, 0.07, -2.6]);
  // The wall that stops the hot air of the engines
  for (const x of [-1.6, 0, 1.6]) {
    add(ship, block(1.5, 0.08, 2.2, 0.02), dark, [x, 0.62, 7.2], [-0.62, 0, 0]);
    for (const side of [-0.5, 0.5]) beam(ship, hull, [x + side, 0.02, 8.3], [x + side, 1, 7.8], 0.08);
  }
  // Elevators for aircraft
  for (const [x, z, w, l] of [[9.2, -9, 4.6, 7], [9.2, 17, 4.6, 7], [-10.8, 14, 5, 7]]) {
    for (const side of [-1, 1]) { line(x + (side * w) / 2, z, 0.1, l, yellow); line(x, z + (side * l) / 2, l * 0.66, 0.1, yellow); }
  }
  for (let z = 14; z <= 26; z += 4) { beam(ship, dark, [-7, 0.06, z], [7, 0.06, z], 0.05); for (const x of [-7, 7]) add(ship, block(0.5, 0.12, 0.4, 0.03), dark, [x, 0.06, z]); }
  for (let z = -60; z < 38; z += 5) {
    for (const x of [-3.9, 3.9]) {
      add(ship, new THREE.CylinderGeometry(0.13, 0.17, 0.05, 16), dark, [x, 0.03, z]);
      add(ship, new THREE.SphereGeometry(0.08, 14, 10), lamp('#8fd0ff'), [x, 0.08, z]);
    }
  }
  const number = label('76', '#e9eef0', 5.4);
  number.rotation.set(-Math.PI / 2, 0, 0);
  number.position.set(-6.3, 0.03, -52);
  ship.add(number);

  // The tower
  add(ship, block(3, 3, 11, 0.12), hull, [9.6, 1.5, 4]);
  add(ship, block(2.7, 1.7, 8.6, 0.1), hull, [9.6, 3.8, 3.6]);
  add(ship, block(3.5, 1.3, 6.6, 0.1), hull, [9.5, 5.3, 2.8]);
  add(ship, block(3, 1.2, 4.6, 0.1), hull, [9.5, 6.6, 2.6]);
  add(ship, block(3.7, 0.12, 6.9, 0.03), dark, [9.5, 5.98, 2.8]);
  for (const [y, z, long, count] of [[5.45, 2.8, 6.1, 12], [6.75, 2.6, 4.2, 8]] as const) windows(ship, glassy, hull, [y > 6 ? 8 : 7.74, y, z], long, 0.5, count, Math.PI / 2);
  windows(ship, glassy, hull, [9.5, 5.45, -0.52], 3.1, 0.5, 7);
  windows(ship, glassy, hull, [9.5, 6.75, 0.28], 2.6, 0.5, 6);
  for (let i = 0; i < 9; i += 1) add(ship, block(0.05, 1, 0.55, 0.02), i % 3 ? dark : glassy, [8.08, i % 2 ? 1.2 : 2.3, i * 1.15 - 0.6]);
  for (let i = 0; i < 4; i += 1) add(ship, new THREE.CapsuleGeometry(0.28, 0.9, 8, 18).rotateX(Math.PI / 2), white, [7.95, 3.5, i * 1.6 + 1]);
  railing(ship, hull, [[7.9, -0.8], [7.9, 6.4]], 4.66, 0.8, 0.45);
  railing(ship, hull, [[7.9, 0.2], [7.9, 5]], 7.2, 0.8, 0.45);
  add(ship, block(1.7, 2, 2.4, 0.15), hull, [9.9, 7.2, 6.6], [0.12, 0, 0]);
  add(ship, block(1.4, 0.3, 2, 0.05), dark, [9.9, 8.3, 6.8], [0.12, 0, 0]);
  lattice(ship, hull, [9.5, 7.2, 3.2], 6.6, 0.75, 0.22, 6, 0.07);
  for (const [y, wide] of [[9.4, 2.4], [11, 1.8], [12.6, 1.2]]) beam(ship, hull, [9.5 - wide, y, 3.2], [9.5 + wide, y, 3.2], 0.09);
  radar(ship, hull, [9.5, 14.2, 3.2], 3, 0.5);
  radar(ship, hull, [9.5, 8.3, 0.9], 2, -0.4);
  for (const [x, y, z, r] of [[8.6, 7.7, 4.6, 0.5], [10.6, 7.8, 1.2, 0.62], [7.8, 9.75, 3.2, 0.24], [11.2, 9.75, 3.2, 0.24]]) add(ship, fit(new THREE.SphereGeometry(r, 32, 22)), white, [x, y, z]);
  const badge = label('76', '#f3f6f7', 2.6);
  badge.rotation.y = -Math.PI / 2;
  badge.position.set(8.05, 2.5, 8);
  ship.add(badge);

  parked(ship, 'f14', [[[-10.4, 0, -4], 2.2], [[9.6, 0, -13.4], -2.3]]);
  parked(ship, 'f16', [[[-10.8, 0, 4.4], 2.1], [[9.3, 0, -21], -2.2]]);
  // Small trucks
  for (const [x, z] of [[-6.6, 8.6], [7, -7.6]]) {
    add(ship, block(0.9, 0.5, 1.7, 0.08), yellow, [x, 0.45, z]);
    add(ship, block(0.7, 0.32, 0.5, 0.06), dark, [x, 0.82, z + 0.3]);
    for (const wx of [-0.4, 0.4]) for (const wz of [-0.55, 0.55]) add(ship, new THREE.CylinderGeometry(0.2, 0.2, 0.14, 20).rotateZ(Math.PI / 2), dark, [x + wx, 0.2, z + wz]);
  }
  return join(ship);
}

const WARSHIP: [number, number, number][] = [[-17.5, 0.06, 0.02], [-16, 0.8, 0.2], [-13, 1.65, 0.75], [-9, 2.35, 1.5], [-4, 2.72, 2.2], [3, 2.8, 2.45], [10, 2.75, 2.35], [14, 2.55, 2.1]];

function warship() {
  const ship = new THREE.Group();
  const [gray, dark, deck, glassy, white] = [steel('#87939c'), steel('#39424a'), surface('deck', '#5a636a', 9), glass('#0c151c'), paint('#e8ecee', { panels: 0.3 })];
  const skin = (grow: number, low: number, high: number) => loft(WARSHIP.map(([z, top, bottom]) => {
    const half = (y: number) => Math.max(0.02, bottom + (top - bottom) * ((y + 1) / 3.9) ** 0.7 + grow);
    // The bow is higher than the stern.
    const lift = Math.max(0, (-z - 6) / 11) ** 2 * 1.1;
    const rows = [low, low + (high - low) * 0.33, low + (high - low) * 0.66, high];
    const right = rows.map((y): Point => [half(y), y > 2 ? y + lift : y]);
    return [z, [...right, ...right.map(([x, y]): Point => [-x, y]).reverse()]];
  }), 0.7);
  add(ship, skin(0, -1, 2.9), gray);
  add(ship, skin(0.02, -1, 0.32), dark);
  add(ship, plate([[0, -8], [2.2, -8], [2.62, -3], [2.68, 10], [2.45, 13.9], [-2.45, 13.9], [-2.68, 10], [-2.62, -3], [-2.2, -8]], 0.08, 0.02), deck, [0, 2.93, 0]);
  const side: Point[] = [[2.5, 13.7], [2.7, 9], [2.7, 2], [2.62, -3], [2.2, -8.6], [1.4, -13]];
  for (const way of [1, -1]) railing(ship, gray, side.map(([x, z]): Point => [x * way, z]), 2.95, 0.9, 0.42);

  // The gun
  add(ship, turned([[0.95, 0], [0.95, 0.25], [0.8, 0.3]], 36), dark, [0, 3.2, -10.2]);
  add(ship, loft([[-1.05, [[0.42, 0], [0.34, 0.62], [-0.34, 0.62], [-0.42, 0]]], [-0.2, [[0.74, 0], [0.56, 1.05], [-0.56, 1.05], [-0.74, 0]]], [0.95, [[0.72, 0], [0.55, 1], [-0.55, 1], [-0.72, 0]]]], 0.3), gray, [0, 3.5, -10.2]);
  add(ship, tube(0.08, 0.13, 2.9, 20), gray, [0, 4.1, -12.4], [0.12, 0, 0]);
  add(ship, tube(0.15, 0.15, 0.7, 20), dark, [0, 3.98, -11.4], [0.12, 0, 0]);
  // Doors of the missile tubes
  for (let x = 0; x < 4; x += 1) for (let z = 0; z < 6; z += 1) add(ship, block(0.4, 0.07, 0.4, 0.02), x % 2 === z % 2 ? gray : dark, [(x - 1.5) * 0.48, 3, z * 0.48 - 8.1]);

  // The bridge. Its walls lean inward.
  const tier = (z1: number, z2: number, y: number, height: number, wide: number, lean = 0.22) => add(ship, loft([
    [z1, [[wide - lean, 0], [wide - lean * 2, height], [-wide + lean * 2, height], [-wide + lean, 0]]],
    [z1 + 0.6, [[wide, 0], [wide - lean, height], [-wide + lean, height], [-wide, 0]]],
    [z2, [[wide, 0], [wide - lean, height], [-wide + lean, height], [-wide, 0]]],
  ], 0.2), gray, [0, y, 0]);
  tier(-4.8, 1.6, 2.9, 1.7, 2.45);
  tier(-4.3, 0.6, 4.6, 1.3, 2.1);
  tier(-3.9, -0.6, 5.9, 1.15, 1.85, 0.12);
  windows(ship, glassy, gray, [0, 6.55, -3.93], 2.9, 0.48, 8, Math.PI);
  for (const way of [1, -1]) {
    windows(ship, glassy, gray, [way * 1.8, 6.55, -2.1], 2.4, 0.46, 6, (way * Math.PI) / 2);
    add(ship, block(0.9, 0.1, 1.2, 0.03), gray, [way * 2.2, 5.92, -2.6]);
    railing(ship, gray, [[way * 1.8, -3.2], [way * 2.62, -3.2], [way * 2.62, -2], [way * 1.8, -2]], 5.96, 0.5, 0.4);
    // Flat radar panels
    add(ship, new THREE.CylinderGeometry(0.62, 0.62, 0.06, 8).rotateX(Math.PI / 2), white, [way * 1.55, 5.3, -4.06], [0, way * -0.55, 0]);
    for (let i = 0; i < 6; i += 1) add(ship, new THREE.TorusGeometry(0.11, 0.025, 8, 20).rotateY(Math.PI / 2), dark, [way * 2.36, 3.9, i * 0.85 - 3.4]);
    add(ship, block(0.05, 1.05, 0.55, 0.02), dark, [way * 2.36, 3.5, 1.1]);
    // Boats and life rafts
    add(ship, body([[-1.1, 0.02], [-0.7, 0.28], [0.5, 0.34], [1, 0.26], [1.05, 0]], { flat: 0.7, sides: 24 }), paint('#c4502a', { panels: 0.3 }), [way * 2.35, 3.75, 4]);
    for (const z of [3.2, 4.8]) { beam(ship, gray, [way * 1.9, 2.95, z], [way * 2.3, 4.7, z], 0.09); beam(ship, gray, [way * 2.3, 4.7, z], [way * 2.8, 4.5, z], 0.08); }
    for (let i = 0; i < 4; i += 1) add(ship, new THREE.CapsuleGeometry(0.2, 0.5, 8, 16).rotateX(Math.PI / 2), white, [way * 2.35, 3.25, 6.3 + i * 0.95]);
  }
  // The mast
  lattice(ship, gray, [0, 7, -1.7], 5.2, 0.62, 0.16, 6, 0.06);
  for (const [y, wide] of [[8.8, 1.7], [10, 1.25], [11.2, 0.8]]) {
    beam(ship, gray, [-wide, y, -1.7], [wide, y, -1.7], 0.08);
    for (const way of [-1, 1]) add(ship, new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), gray, [way * wide, y + 0.35, -1.7]);
  }
  radar(ship, gray, [0, 12.6, -1.7], 1.7, 0.7);
  add(ship, new THREE.CylinderGeometry(0.025, 0.04, 2.4, 8), gray, [0, 13.6, -1.7]);
  for (const [x, y, z, r] of [[0, 7.55, -3.1, 0.42], [1.1, 7.35, -1, 0.34], [-1.1, 7.35, -1, 0.34], [0, 6.35, 7.1, 0.4]]) add(ship, fit(new THREE.SphereGeometry(r, 28, 20)), white, [x, y, z]);
  // Two funnels
  for (const z of [2.6, 6.2]) {
    add(ship, loft([[-1.2, [[0.95, 0], [0.62, 2.5], [-0.62, 2.5], [-0.95, 0]]], [1.1, [[1, 0], [0.7, 2.7], [-0.7, 2.7], [-1, 0]]]], 0.3), gray, [0, 2.95, z]);
    for (let i = 0; i < 4; i += 1) for (const way of [1, -1]) add(ship, new THREE.BoxGeometry(0.06, 0.07, 1.4), dark, [way * (0.93 - i * 0.032), 3.9 + i * 0.2, z], [0, 0, way * 0.12]);
    for (const x of [-0.33, 0.33]) add(ship, new THREE.CylinderGeometry(0.24, 0.27, 0.6, 24, 1, true), dark, [x, 5.8, z]);
  }
  // The hangar and the landing place
  add(ship, block(4.3, 2.3, 2.6, 0.1), gray, [0, 4.1, 8.6]);
  for (const x of [-1.05, 1.05]) { add(ship, block(1.7, 1.7, 0.08, 0.02), dark, [x, 3.85, 9.92]); for (let i = 0; i < 5; i += 1) add(ship, new THREE.BoxGeometry(1.7, 0.04, 0.04), gray, [x, 3.2 + i * 0.33, 9.98]); }
  add(ship, new THREE.TorusGeometry(1.45, 0.05, 6, 56).rotateX(Math.PI / 2).scale(1, 0.3, 1), white, [0, 2.99, 11.9]);
  for (const x of [-0.4, 0.4]) add(ship, new THREE.BoxGeometry(0.12, 0.02, 1.2), white, [x, 2.995, 11.9]);
  add(ship, new THREE.BoxGeometry(0.7, 0.02, 0.12), white, [0, 2.995, 11.9]);
  // A small gun with a white dome
  add(ship, fit(new THREE.CylinderGeometry(0.3, 0.36, 0.7, 24)), white, [0, 5.6, 8.4]);
  add(ship, fit(new THREE.SphereGeometry(0.3, 24, 16)), white, [0, 5.98, 8.4]);
  add(ship, tube(0.05, 0.05, 1, 12), dark, [0, 5.6, 7.7]);

  for (const way of [1, -1]) {
    const text = label('51', '#f1f4f5', 2);
    text.rotation.set(0, (way * Math.PI) / 2 + way * 0.17, 0);
    text.position.set(way * 1.72, 2.1, -12.2);
    ship.add(text);
  }
  add(ship, new THREE.PlaneGeometry(12, 44).rotateX(-Math.PI / 2), card('wake'), [0, 0.35, 3.6]);
  return ship;
}

function platform() {
  const rig = new THREE.Group();
  const [metal, orange, deck, dark, glassy] = [steel('#b9a27a'), steel('#c25c2f'), surface('deck', '#6b7074', 9), steel('#3b3f42'), glass('#0c151c')];
  for (const x of [-4, 4]) for (const z of [-4, 4]) {
    add(rig, fit(new THREE.CylinderGeometry(0.55, 0.7, 11, 28)), orange, [x, 2, z]);
    for (const y of [1.2, 3.6]) add(rig, new THREE.TorusGeometry(0.64, 0.09, 10, 32).rotateX(Math.PI / 2), dark, [x, y, z]);
  }
  for (const [a, b] of [[[-4, -4], [4, -4]], [[4, -4], [4, 4]], [[4, 4], [-4, 4]], [[-4, 4], [-4, -4]]]) {
    beam(rig, orange, [a[0], 1.2, a[1]], [b[0], 6.6, b[1]], 0.26);
    beam(rig, orange, [b[0], 1.2, b[1]], [a[0], 6.6, a[1]], 0.26);
    beam(rig, orange, [a[0], 1.2, a[1]], [b[0], 1.2, b[1]], 0.22);
  }
  const square: Point[] = [[-6, -6], [6, -6], [6, 6], [-6, 6], [-6, -6]];
  for (const y of [7, 9.4]) {
    add(rig, block(12, 0.5, 12, 0.05), metal, [0, y, 0]);
    add(rig, block(11.8, 0.06, 11.8, 0.01), deck, [0, y + 0.27, 0]);
    railing(rig, orange, square, y + 0.3, 1, 0.7);
    for (let i = -5; i <= 5; i += 2) beam(rig, dark, [i, y - 0.35, -5.8], [i, y - 0.35, 5.8], 0.16);
  }
  for (const x of [-5, 5]) for (const z of [-5, 5]) add(rig, post(0.18, 2.4, 16), metal, [x, 8.3, z]);
  // Rooms, tanks and pipes
  for (let i = 0; i < 3; i += 1) {
    add(rig, block(4.6, 1.5, 3.2, 0.06), i % 2 ? metal : steel('#dcdfe0'), [-3.2, 10.5 + i * 1.55, 3.6]);
    windows(rig, glassy, metal, [-3.2, 10.6 + i * 1.55, 5.23], 3.8, 0.5, 6);
    windows(rig, glassy, metal, [-5.53, 10.6 + i * 1.55, 3.6], 2.4, 0.5, 4, Math.PI / 2);
  }
  for (const z of [-4.4, -2.9]) { add(rig, fit(new THREE.CapsuleGeometry(0.6, 2.4, 14, 32)).rotateZ(Math.PI / 2), metal, [-3.4, 10.4, z]); for (const x of [-4.2, -2.6]) add(rig, new THREE.TorusGeometry(0.62, 0.05, 8, 32).rotateY(Math.PI / 2), dark, [x, 10.4, z]); }
  for (let i = 0; i < 7; i += 1) beam(rig, i % 2 ? orange : dark, [-1 + i * 0.32, 9.8, -5.4], [-1 + i * 0.32, 9.8, 5.4], 0.13);
  // The drill tower, the crane and the flame
  lattice(rig, orange, [2.8, 9.6, 0], 13, 1.7, 0.5, 9, 0.1);
  add(rig, block(1.4, 0.7, 1.4, 0.05), dark, [2.8, 22.9, 0]);
  add(rig, post(0.12, 11, 14), dark, [2.8, 15, 0]);
  add(rig, fit(new THREE.CylinderGeometry(0.5, 0.6, 2, 28)), orange, [5, 10.6, -4.6]);
  add(rig, block(1.3, 1.1, 1.5, 0.08), metal, [5, 12, -4.6]);
  for (const side of [-0.3, 0.3]) for (const lift of [0, 0.5]) beam(rig, orange, [5, 12.2 + lift, -4.6 + side], [13, 17, -4.6 + side * 0.3], 0.09);
  for (let i = 0; i < 9; i += 1) beam(rig, orange, [5 + i * 0.9, 12.2 + i * 0.53, -4.9], [5.9 + i * 0.9, 13.2 + i * 0.5, -4.3], 0.06);
  beam(rig, dark, [12.9, 17, -4.6], [12.9, 10, -4.6], 0.04);
  for (const side of [-0.35, 0.35]) beam(rig, metal, [-5.8, 9.6, -5 + side], [-12, 15.4, -5 + side * 0.4], 0.1);
  for (let i = 0; i < 8; i += 1) beam(rig, metal, [-5.8 - i * 0.77, 9.6 + i * 0.72, -5.3], [-6.5 - i * 0.77, 10.3 + i * 0.72, -4.7], 0.06);
  add(rig, turned([[0.02, 0], [0.42, 0.4], [0.62, 1.1], [0.4, 2.1], [0.16, 3], [0.01, 3.7]], 28), lamp('#ffb45a'), [-12.2, 15.5, -5]);
  add(rig, turned([[0.02, 0.1], [0.24, 0.5], [0.3, 1], [0.12, 1.9], [0.01, 2.3]], 24), lamp('#fff2cf'), [-12.2, 15.5, -4.75]);
  // The landing place for a helicopter
  add(rig, fit(new THREE.CylinderGeometry(3, 3, 0.25, 8)), deck, [-6.6, 15.4, 3.6]);
  add(rig, new THREE.TorusGeometry(2.1, 0.09, 8, 56).rotateX(Math.PI / 2).scale(1, 0.3, 1), lamp('#d9b33c'), [-6.6, 15.54, 3.6]);
  for (const x of [-0.5, 0.5]) add(rig, new THREE.BoxGeometry(0.2, 0.03, 1.7), lamp('#dfe4e6'), [-6.6 + x, 15.55, 3.6]);
  add(rig, new THREE.BoxGeometry(1, 0.03, 0.2), lamp('#dfe4e6'), [-6.6, 15.55, 3.6]);
  return rig;
}

function pumpJack() {
  const pump = new THREE.Group();
  const [metal, red, dark, base] = [steel('#6d5a45'), steel('#8f3b27'), steel('#2c2a28'), surface('plaster', '#b3a28a', 5)];
  add(pump, block(2.6, 0.45, 8, 0.05), base, [0, 0.2, 0]);
  for (const x of [-0.75, 0.75]) add(pump, block(0.22, 0.4, 7.4, 0.03), metal, [x, 0.6, 0]);
  for (const x of [-0.85, 0.85]) {
    beam(pump, metal, [x, 0.7, -1.1], [x * 0.25, 5, 0], 0.2);
    beam(pump, metal, [x, 0.7, 1.1], [x * 0.25, 5, 0], 0.2);
    for (const y of [1.8, 3]) beam(pump, metal, [x * (1 - y * 0.14), y, -1.1 + y * 0.23], [x * (1 - y * 0.14), y, 1.1 - y * 0.23], 0.1);
  }
  const top = new THREE.Group();
  add(top, block(0.42, 0.62, 7, 0.04), red);
  for (const y of [0.32, -0.32]) add(top, block(0.62, 0.08, 7, 0.02), red, [0, y, 0]);
  // The curved head
  const head = new THREE.Shape();
  head.moveTo(0, -1.4); head.absarc(-0.9, 0, 1.67, -0.98, 0.98); head.lineTo(-0.7, 0.5); head.lineTo(-0.7, -0.5);
  add(top, new THREE.ExtrudeGeometry(head, { depth: 0.36, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 28 }).translate(0, 0, -0.18).rotateY(Math.PI / 2), red, [0, 0, -3.5]);
  top.position.set(0, 5.1, 0);
  top.rotation.x = 0.2;
  pump.add(top);
  for (const x of [-0.07, 0.07]) beam(pump, dark, [x, 6.3, -4.2], [x, 1.3, -4.2], 0.035);
  add(pump, post(0.16, 1.3, 18), dark, [0, 0.8, -4.2]);
  for (const x of [-0.62, 0.62]) {
    beam(pump, metal, [x, 4.2, 3.2], [x, 1.9, 2.6], 0.13);
    add(pump, block(0.18, 2.3, 0.7, 0.05), dark, [x, 1.9, 2.4], [0.5, 0, 0]);
    add(pump, fit(new THREE.CylinderGeometry(0.72, 0.72, 0.26, 32)).rotateZ(Math.PI / 2), red, [x * 1.1, 1.35, 2]);
  }
  add(pump, block(1, 1.1, 1.5, 0.1), metal, [0, 1.35, 2.4]);
  add(pump, fit(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 28)).rotateZ(Math.PI / 2), red, [0, 1.1, 3.6]);
  for (let i = 0; i < 9; i += 1) beam(pump, metal, [-0.5 + i * 0.02, 0.9 + i * 0.44, 1.15 - i * 0.1], [0.5 - i * 0.02, 0.9 + i * 0.44, 1.15 - i * 0.1], 0.05);
  return pump;
}

function palm(random: () => number) {
  const tree = new THREE.Group();
  const [trunk, leaf, dry] = [surface('bark', '#a5835c', 2.4), card('palm', '#a9ad82'), card('palm', '#a58a62')];
  const height = 5 + random() * 2.6;
  const lean = (random() - 0.5) * 1.6;
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(lean * 0.15, height * 0.4, 0), new THREE.Vector3(lean, height, 0)]);
  const stem = new THREE.TubeGeometry(curve, 44, 0.2, 14);
  const [place, uv] = [stem.getAttribute('position'), stem.getAttribute('uv')];
  // Old leaves leave rings on the trunk.
  for (let i = 0; i < place.count; i += 1) {
    const row = Math.floor(i / 15);
    const middle = curve.getPointAt(row / 44);
    const wide = (row % 2 ? 1.14 : 0.92) * (1.25 - (row / 44) * 0.5) * (row < 3 ? 1.35 : 1);
    place.setXYZ(i, middle.x + (place.getX(i) - middle.x) * wide, place.getY(i), middle.z + (place.getZ(i) - middle.z) * wide);
    uv.setXY(i, uv.getY(i) * 1.4, uv.getX(i) * height);
  }
  stem.computeVertexNormals();
  add(tree, stem, trunk);
  for (let i = 0; i < 26; i += 1) {
    const old = i > 21;
    const long = 2.7 + random() * 1.1;
    const frond = new THREE.PlaneGeometry(1.5, long, 2, 9).translate(0, long / 2, 0);
    const bend = frond.getAttribute('position');
    const droop = 0.075 + random() * 0.07;
    for (let n = 0; n < bend.count; n += 1) {
      const y = bend.getY(n);
      bend.setXYZ(n, bend.getX(n), y, -(y ** 2) * droop - Math.abs(bend.getX(n)) * 0.22);
    }
    frond.computeVertexNormals();
    add(tree, frond, old ? dry : leaf, [lean, height, 0], [old ? 2.5 : 0.35 + (i % 5) * 0.36 + random() * 0.15, (i / 26) * Math.PI * 2 * 2.6, 0]).rotation.order = 'YXZ';
  }
  for (let i = 0; i < 5; i += 1) add(tree, new THREE.SphereGeometry(0.13, 16, 12), trunk, [lean + Math.cos(i * 1.3) * 0.24, height - 0.25, Math.sin(i * 1.3) * 0.24]);
  return tree;
}

function mesa(random: () => number, color: string, snow?: string) {
  const rock = new THREE.Group();
  const [width, height] = snow ? [17 + random() * 9, 22 + random() * 13] : [5 + random() * 7, 7 + random() * 13];
  const shape = snow ? new THREE.ConeGeometry(width * 1.5, height * 1.5, 110, 54) : new THREE.CylinderGeometry(width * 0.74, width * 1.25, height, 88, 44);
  const place = shape.getAttribute('position');
  const wave = (x: number, y: number, z: number, size: number) => Math.sin(x * size + y * size * 0.7) * Math.cos(z * size - y * size * 0.4 + 1.3);
  for (let i = 0; i < place.count; i += 1) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const angle = Math.atan2(z, x);
    // Rock layers make small steps. Rain cuts long lines into the sides.
    const row = (y + height) / (snow ? 2.6 : 1.5);
    const step = Math.floor(row) + THREE.MathUtils.smoothstep(row % 1, 0.7, 1);
    const layer = snow ? 0 : Math.sin(step * 2.4 + width) * 0.055;
    const cut = -Math.max(0, Math.sin(angle * 9 + Math.sin(y * 0.35 + width) * 0.9) - 0.55) * (snow ? 0.24 : 0.15);
    const rough = snow
      ? wave(x, y, z, 0.13) * 0.2 + wave(z, y, x, 0.31) * 0.11 + wave(x, y, z, 0.7) * 0.05 + wave(z, y, x, 1.6) * 0.02
      : wave(x, y, z, 1.1) * 0.03 + wave(x, y, z, 2.7) * 0.016 + wave(z, y, x, 6.1) * 0.007;
    const bump = 1 + layer + cut + rough + 0.1 * Math.sin(angle * 5 + height) + 0.05 * Math.sin(angle * 11 + width + y * 0.2);
    place.setXYZ(i, x * bump, y + (snow ? wave(x, 0, z, 0.22) * 2.6 + wave(z, 0, x, 0.6) * 0.9 : wave(x, 0, z, 0.9) * 0.22), z * bump);
  }
  shape.computeVertexNormals();
  const normal = shape.getAttribute('normal');
  const skin = surface(snow ? 'plaster' : 'rock', '#ffffff', snow ? 26 : 9, { vertexColors: true, bumpScale: 4 });
  const [stone, dark, white] = [new THREE.Color(color).multiplyScalar(1.25), new THREE.Color(color).multiplyScalar(0.66), new THREE.Color(snow ?? color).multiplyScalar(1.18)];
  const colors = new Float32Array(place.count * 3);
  const mixed = new THREE.Color();
  for (let i = 0; i < place.count; i += 1) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const shade = 0.5 + 0.5 * wave(x, y * 2, z, 0.8);
    mixed.copy(stone).lerp(dark, shade * 0.75);
    // Snow stays on the high and flat parts. Its lower edge is not even.
    if (snow) mixed.lerp(white, THREE.MathUtils.smoothstep(y / height + shade * 0.22 - 0.14 + normal.getY(i) * 0.24, 0.12, 0.3));
    colors.set([mixed.r, mixed.g, mixed.b], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  add(rock, wrapSides(shape), skin, [0, height * (snow ? 0.7 : 0.46), 0]);
  if (!snow) {
    for (let i = 0; i < 9; i += 1) {
      const angle = random() * 6.28;
      const size = 0.3 + random() * 1.1;
      const stoneShape = new THREE.IcosahedronGeometry(size, 3);
      const spot = stoneShape.getAttribute('position');
      for (let n = 0; n < spot.count; n += 1) {
        const [x, y, z] = [spot.getX(n), spot.getY(n), spot.getZ(n)];
        const bump = 1 + wave(x + i, y, z, 2.4 / size) * 0.16 + wave(z, y + i, x, 5 / size) * 0.05;
        spot.setXYZ(n, x * bump, y * bump * 0.7, z * bump);
      }
      stoneShape.computeVertexNormals();
      stoneShape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(spot.count * 3).map((_, n) => [stone.r, stone.g, stone.b][n % 3] * 0.85), 3));
      add(rock, wrapSides(stoneShape), skin, [Math.cos(angle) * width * 1.45, size * 0.3, Math.sin(angle) * width * 1.45]);
    }
  }
  return rock;
}

/** A machine that takes water from the dry air. */
function waterMachine(group: THREE.Object3D, x: number, z: number, metal: THREE.Material, dark: THREE.Material) {
  add(group, turned([[0.5, 0], [0.5, 0.3], [0.32, 0.45], [0.2, 1.4], [0.2, 2.2], [0.34, 2.3], [0.34, 3.3], [0.17, 3.4], [0.17, 4.6], [0.26, 4.7], [0.26, 5.3], [0.09, 5.45], [0.07, 6.6], [0.001, 6.7]], 22), metal, [x, 0, z]);
  for (const y of [2.5, 2.7, 2.9, 3.1, 4.8, 5, 5.2]) add(group, new THREE.TorusGeometry(y > 4 ? 0.27 : 0.35, 0.03, 5, 22).rotateX(Math.PI / 2), dark, [x, y, z]);
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    add(group, block(0.07, 1.5, 0.42, 0.02), metal, [x + Math.cos(angle) * 0.38, 1.5, z + Math.sin(angle) * 0.38], [0, -angle + Math.PI / 2, 0]);
    beam(group, dark, [x, 3.9, z], [x + Math.cos(angle) * 0.75, 4.15, z + Math.sin(angle) * 0.75], 0.05);
  }
  add(group, block(0.42, 0.55, 0.3, 0.04), dark, [x + 0.3, 0.8, z + 0.2]);
}

/** A desert home with thick round walls. */
function domeHouse(random: () => number) {
  const house = new THREE.Group();
  const [wall, sand, metal, dark, black] = [
    surface('plaster', '#e2c197', 5), surface('plaster', '#cf9f6b', 7, { bumpScale: 1 }), steel('#9a917f'), steel('#51493f'), new THREE.MeshStandardMaterial({ color: '#0f0b08', roughness: 1 }),
  ];
  /** An opening with a round top */
  const arch = (wide: number, tall: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-wide / 2, 0);
    shape.lineTo(-wide / 2, tall - wide / 2);
    shape.absarc(0, tall - wide / 2, wide / 2, Math.PI, 0, true);
    shape.lineTo(wide / 2, 0);
    return shape;
  };
  const solid = (shape: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 12 });
  const places: [number, number, number][] = [];
  for (let i = 0; i < 3; i += 1) {
    const size = [2.7, 1.9, 1.5][i] * (0.9 + random() * 0.25);
    const angle = i * 2.3 + random() * 0.6;
    const [x, z] = i ? [Math.cos(angle) * 5, Math.sin(angle) * 5] : [0, 0];
    places.push([x, z, size]);
    const home = new THREE.Group();
    home.position.set(x, 0, z);
    home.rotation.y = random() * 6.28;
    // The wall gets thinner toward the roof. The roof has an edge.
    const dome = Array.from({ length: 10 }, (_, n): Point => [Math.cos((n / 9) * Math.PI * 0.5) * size * 0.93, size * 1.02 + Math.sin((n / 9) * Math.PI * 0.5) * size * 0.74]);
    add(home, turned([[size * 1.16, -0.5], [size * 1.12, 0.15], [size * 1.04, size * 0.4], [size, size * 0.88], [size * 1.05, size * 0.9], [size * 1.05, size * 0.99], [size * 0.98, size * 1.02], ...dome], 48), wall);
    // The door is deep in a thick frame.
    const [wide, tall] = [size * 0.46, Math.min(1.75, size * 0.72)];
    const frame = arch(wide + 0.42, tall + 0.22);
    frame.holes.push(arch(wide, tall));
    add(home, solid(frame, 0.55), wall, [0, 0, size * 0.84]);
    add(home, new THREE.ShapeGeometry(arch(wide, tall), 24), black, [0, 0, size * 1.075]);
    add(home, solid(arch(wide * 0.94, tall * 0.97), 0.06), dark, [0, 0, size * 1.08]);
    for (const y of [0.3, 0.62]) add(home, new THREE.BoxGeometry(wide * 0.8, 0.05, 0.05), metal, [0, tall * y, size * 1.08 + 0.13]);
    add(home, new THREE.BoxGeometry(0.03, tall * 0.8, 0.05), black, [0, tall * 0.42, size * 1.08 + 0.115]);
    add(home, block(0.13, 0.22, 0.08, 0.02), metal, [wide * 0.5 + 0.12, tall * 0.55, size * 1.08 + 0.36]);
    add(home, new THREE.SphereGeometry(0.03, 10, 8), lamp('#ff8a4a'), [wide * 0.5 + 0.12, tall * 0.58, size * 1.08 + 0.42]);
    for (let n = 0; n < 2; n += 1) add(home, block(wide + 0.8 - n * 0.3, 0.12, 0.7 - n * 0.25, 0.04), wall, [0, 0.05 + n * 0.12, size * 1.35 - n * 0.08]);
    // Small windows
    for (const turn of [1.15, 1.9, -1.3, -2.1]) {
      const opening = new THREE.Group();
      const hole = arch(0.3, 0.5);
      const rim = arch(0.52, 0.68);
      rim.holes.push(hole);
      add(opening, solid(rim, 0.2), wall, [0, 0, -0.12]);
      add(opening, new THREE.ShapeGeometry(hole, 16), turn > 1.5 ? lamp('#e8a35a') : black, [0, 0, 0.01]);
      add(opening, new THREE.BoxGeometry(0.03, 0.5, 0.03), dark, [0, 0.25, 0.04]);
      opening.position.set(Math.sin(turn) * size * 1.02, size * 0.42, Math.cos(turn) * size * 1.02);
      opening.rotation.y = turn;
      home.add(opening);
    }
    // Supports, pipes and a vent on the roof
    for (let n = 0; n < 5; n += 1) {
      const turn = 0.7 + n * 1.2;
      const support = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.62, 0), new THREE.Vector2(0.16, size * 0.78), new THREE.Vector2(0, size * 0.78)]);
      add(home, solid(support, 0.26).translate(0, 0, -0.13), wall, [Math.sin(turn) * size * 0.98, 0, Math.cos(turn) * size * 0.98], [0, turn - Math.PI / 2, 0]);
    }
    add(home, turned([[size * 0.24, 0], [size * 0.24, 0.16], [size * 0.3, 0.18], [size * 0.3, 0.3], [size * 0.18, 0.4], [0.001, 0.42]], 32), wall, [0, size * 1.72, 0]);
    for (let n = 0; n < 3; n += 1) add(home, post(0.05, 0.5 + n * 0.3), metal, [size * 0.5, size * 1.6 + 0.15, n * 0.2 - 0.2]);
    beam(home, metal, [size * 1.08, 0.1, -size * 0.35], [size * 1.0, size * 0.95, -size * 0.35], 0.08);
    beam(home, metal, [size * 1.12, 0.1, -size * 0.2], [size * 1.0, size * 0.95, -size * 0.2], 0.05);
    // The wind puts sand against the wall.
    add(home, fit(new THREE.SphereGeometry(size * 1.5, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2)).scale(1.15, 0.16, 0.95), sand, [-size * 0.35, -0.08, -size * 0.5]);
    house.add(home);
  }
  // Covered ways join the homes.
  for (const [x, z, size] of places.slice(1)) {
    const long = Math.hypot(x, z) - size * 0.5 - places[0][2] * 0.5;
    const way = new THREE.CylinderGeometry(0.75, 0.82, long, 32, 1, false).rotateX(Math.PI / 2);
    add(house, fit(way), wall, [x / 2, 0.42, z / 2], [0, Math.atan2(x, z), 0]);
  }
  // A low wall, boxes and barrels
  for (let i = 0; i < 9; i += 1) {
    const angle = 3.4 + i * 0.24;
    add(house, block(1.75, 0.8 + (i % 3) * 0.12, 0.34, 0.08), wall, [Math.cos(angle) * 7.2, 0.35, Math.sin(angle) * 7.2], [0, -angle + Math.PI / 2, 0]);
  }
  for (let i = 0; i < 5; i += 1) {
    const [x, z] = [3.4 + random() * 1.6, -2.6 + i * 0.95];
    if (i % 2) add(house, block(0.6, 0.55, 0.75, 0.05), dark, [x, 0.27, z], [0, random(), 0]);
    else add(house, turned([[0.26, 0], [0.29, 0.06], [0.26, 0.12], [0.26, 0.62], [0.29, 0.68], [0.26, 0.76], [0.001, 0.76]], 28), metal, [x, 0, z]);
  }
  waterMachine(house, 6.4, 1.6, metal, dark);
  waterMachine(house, -5.6, 5.4, metal, dark);
  return house;
}

function iceSpire(random: () => number) {
  const ice = new THREE.Group();
  const mat = surface('ice', '#ffffff', 5, { roughness: 0.22, metalness: 0.05, vertexColors: true, envMapIntensity: 1.2, bumpScale: 3 });
  const [deep, pale] = [new THREE.Color('#4c97bd'), new THREE.Color('#f2faff')];
  for (let i = 0; i < 7; i += 1) {
    const height = (i ? 2.5 : 8) + random() * (i ? 7 : 8);
    const wide = 0.7 + height * 0.13;
    const sides = 7;
    const cone = new THREE.ConeGeometry(wide, height, 42, 14);
    const place = cone.getAttribute('position');
    const colors = new Float32Array(place.count * 3);
    for (let n = 0; n < place.count; n += 1) {
      const [x, y, z] = [place.getX(n), place.getY(n), place.getZ(n)];
      const angle = Math.atan2(z, x);
      // Flat faces with sharp edges, as a crystal has
      const face = Math.cos(Math.PI / sides) / Math.cos(((angle + 7 + i + Math.sin(y * 0.5) * 0.12) % ((2 * Math.PI) / sides)) - Math.PI / sides);
      const chip = 1 + Math.sin(y * 3.1 + angle * 3 + i) * 0.035 + (Math.sin(y * 1.3 + i) > 0.6 ? -0.07 : 0);
      place.setXYZ(n, x * face * chip + y * y * 0.004, y, z * face * chip);
      const up = y / height + 0.5;
      const tint = deep.clone().lerp(pale, Math.min(1, 0.22 + up * 0.9 + Math.sin(angle * 5 + y) * 0.1));
      colors.set([tint.r, tint.g, tint.b], n * 3);
    }
    cone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    cone.computeVertexNormals();
    add(ice, wrapSides(cone), mat, [(random() - 0.5) * 7, height * 0.42, (random() - 0.5) * 7], [(random() - 0.5) * 0.36, random() * 3, (random() - 0.5) * 0.36]);
  }
  const snow = surface('ice', '#ffffff', 14, { bumpScale: 0.6, roughness: 0.8 });
  add(ice, fit(new THREE.SphereGeometry(5, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2)).scale(1.1, 0.16, 1), snow, [0, -0.1, 0]);
  return ice;
}

/** A tall walking machine in the snow. */
function walker() {
  const machine = new THREE.Group();
  const [light, dark, black] = [plated('#b4bdc4', 0.24), plated('#5f6a74', 0.32), new THREE.MeshStandardMaterial({ color: '#12171b', roughness: 0.4, metalness: 0.6 })];
  const slab = (z: number, wide: number, low: number, high: number): [number, Point[]] => [z, [[wide * 0.82, low], [wide, low + (high - low) * 0.32], [wide, high - 0.7], [wide * 0.7, high], [-wide * 0.7, high], [-wide, high - 0.7], [-wide, low + (high - low) * 0.32], [-wide * 0.82, low]]];
  add(machine, loft([slab(-4.4, 1.5, 10.8, 13.2), slab(-3.7, 2, 10.3, 13.8), slab(3.4, 2.05, 10.3, 13.9), slab(4.3, 1.4, 10.9, 13.3)], 0.35), light);
  add(machine, block(4.4, 0.9, 7.2, 0.15), dark, [0, 10.1, 0]);
  for (const side of [1, -1]) {
    for (let i = 0; i < 5; i += 1) add(machine, block(0.14, 1.9, 1.2, 0.05), i % 2 ? dark : light, [side * 2.06, 12, i * 1.42 - 2.9]);
    for (let i = 0; i < 6; i += 1) add(machine, block(0.12, 0.34, 0.5, 0.03), dark, [side * 2.1, 10.75, i * 1.15 - 2.9]);
    beam(machine, dark, [side * 1.5, 13.85, -3.4], [side * 1.5, 13.85, 3.2], 0.12);
  }
  for (let i = 0; i < 4; i += 1) add(machine, block(1.5, 0.16, 1.1, 0.04), i % 2 ? light : dark, [0, 13.92, i * 1.6 - 2.4]);
  // The neck and the head
  for (let i = 0; i < 6; i += 1) add(machine, tube(0.72, 0.72, 0.26, 32), i % 2 ? light : dark, [0, 12.2 - i * 0.05, 4.5 + i * 0.28]);
  const face = (z: number, wide: number, low: number, high: number): [number, Point[]] => [z, [[wide * 0.8, low], [wide, low + 0.6], [wide * 0.86, high], [-wide * 0.86, high], [-wide, low + 0.6], [-wide * 0.8, low]]];
  add(machine, loft([face(6, 0.95, 11.1, 13), face(6.5, 1.2, 10.9, 13.3), face(8.1, 1.15, 10.9, 13.1), face(9, 0.8, 11.1, 12.3)], 0.35), light);
  add(machine, block(1.5, 0.24, 0.2, 0.03), black, [0, 12.62, 8.62], [-0.72, 0, 0]);
  for (const side of [1, -1]) {
    add(machine, fit(new THREE.CylinderGeometry(0.42, 0.42, 0.4, 32)).rotateZ(Math.PI / 2), dark, [side * 1.25, 11.8, 7.2]);
    add(machine, tube(0.1, 0.13, 1.9, 20), dark, [side * 1.28, 11.75, 8.4]);
    add(machine, tube(0.14, 0.18, 2.3, 24), dark, [side * 0.36, 10.72, 8.9]);
    add(machine, tube(0.09, 0.09, 0.8, 20), light, [side * 0.36, 10.72, 10.4]);
  }
  for (const x of [-1.95, 1.95]) {
    const out = Math.sign(x);
    for (const z of [-3, 3]) {
      const step = z > 0 ? 0.5 : -0.4;
      add(machine, fit(new THREE.CylinderGeometry(1, 1, 0.75, 40)).rotateZ(Math.PI / 2), dark, [x, 10, z]);
      add(machine, new THREE.TorusGeometry(0.68, 0.09, 10, 40).rotateY(Math.PI / 2), light, [x + out * 0.38, 10, z]);
      add(machine, block(0.62, 5, 0.95, 0.1), light, [x, 7.6, z + step * 0.4], [-step * 0.17, 0, 0]);
      add(machine, block(0.2, 3.4, 0.5, 0.05), dark, [x + out * 0.33, 7.6, z + step * 0.4], [-step * 0.17, 0, 0]);
      add(machine, fit(new THREE.CylinderGeometry(0.72, 0.72, 0.86, 36)).rotateZ(Math.PI / 2), dark, [x, 5.1, z + step * 0.8]);
      add(machine, new THREE.TorusGeometry(0.46, 0.07, 10, 36).rotateY(Math.PI / 2), light, [x + out * 0.44, 5.1, z + step * 0.8]);
      add(machine, block(0.52, 4.6, 0.72, 0.1), light, [x, 2.8, z + step * 0.6], [step * 0.1, 0, 0]);
      for (const back of [-0.42, 0.42]) add(machine, post(0.08, 3.4, 14), dark, [x, 3, z + step * 0.6 + back]);
      add(machine, fit(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 36)), dark, [x, 0.85, z + step * 0.45]);
      add(machine, turned([[1.45, 0], [1.5, 0.14], [1.32, 0.42], [0.6, 0.66], [0.001, 0.68]], 48), light, [x, 0, z + step * 0.45]);
      for (const toe of [-0.6, 0, 0.6]) add(machine, block(0.44, 0.34, 0.8, 0.08), dark, [x + toe, 0.16, z + step * 0.45 + 1.35]);
    }
  }
  return machine;
}

function forestTree(random: () => number) {
  const tree = new THREE.Group();
  const [trunk, leaf, fern] = [surface('bark', '#8a6a4e', 5, { bumpScale: 4 }), card('pine', random() > 0.5 ? '#a9c596' : '#8fb08a'), card('fern', '#a8bd84')];
  const height = 28 + random() * 16;
  // The roots make the trunk wide at the ground.
  const stem = new THREE.CylinderGeometry(0.3, 1.5, height, 32, 20);
  const place = stem.getAttribute('position');
  for (let i = 0; i < place.count; i += 1) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const low = Math.max(0, 1 - (y + height / 2) / 4.5) ** 2;
    const angle = Math.atan2(z, x);
    const wide = 1 + low * (0.6 + 0.5 * Math.sin(angle * 5 + height)) + 0.06 * Math.sin(angle * 9 + y * 0.3) + 0.03 * Math.sin(angle * 17);
    place.setX(i, x * wide);
    place.setZ(i, z * wide);
  }
  stem.computeVertexNormals();
  add(tree, fit(stem), trunk, [0, height / 2 - 0.4, 0]);
  // The branches go around the trunk. High branches are short and point up.
  const count = 150;
  for (let i = 0; i < count; i += 1) {
    const at = ((i + random()) / count) ** 0.9;
    const long = (8.6 - at * 6.6) * (0.7 + random() * 0.5);
    const branch = new THREE.PlaneGeometry(long * 0.9, long, 2, 4).translate(0, long / 2, 0);
    const bend = branch.getAttribute('position');
    for (let n = 0; n < bend.count; n += 1) bend.setZ(n, -((bend.getY(n) / long) ** 2) * long * 0.22 - Math.abs(bend.getX(n)) * 0.2);
    branch.computeVertexNormals();
    add(tree, branch, leaf, [0, height * (0.3 + at * 0.68), 0], [1.62 - at * 0.85 + (random() - 0.5) * 0.4, i * 2.4 + random() * 0.5, (random() - 0.5) * 0.5]).rotation.order = 'YXZ';
  }
  for (let i = 0; i < 6; i += 1) {
    const [x, z, size] = [(random() - 0.5) * 11, (random() - 0.5) * 11, 2.2 + random() * 2];
    for (let n = 0; n < 3; n += 1) add(tree, new THREE.PlaneGeometry(size * 1.3, size).translate(0, size / 2 - 0.2, 0), fern, [x, 0, z], [0, n * 1.05 + i, 0]);
  }
  return tree;
}

function stationTower(random: () => number) {
  const tower = new THREE.Group();
  const [light, dark, deep] = [plated('#87929c', 0.18), plated('#4b555f', 0.24), plated('#2c343b', 0.3)];
  const lamps = [lamp('#ffe7b8'), lamp('#cfe4ff')];
  const height = 7 + random() * 11;
  const [wide, long] = [5 + random() * 4, 6 + random() * 8];
  const main = random() > 0.5 ? light : dark;
  // The tower goes below the surface, so no gap shows on a slope.
  add(tower, block(wide, height + 14, long, 0.12), main, [0, height / 2 - 7, 0]);
  add(tower, block(wide * 1.14, 0.7, long * 1.1, 0.08), deep, [0, height * 0.42, 0]);
  add(tower, block(wide * 0.78, 1.6, long * 0.74, 0.1), main === light ? dark : light, [0, height + 0.7, 0]);
  /** Put a part on a side of the tower. `u` goes along the side. */
  const onSide = (side: number, u: number, y: number, w: number, h: number, depth: number, mat: THREE.Material) => {
    const flat = side < 2;
    const way = side % 2 ? 1 : -1;
    const half = (flat ? wide : long) / 2;
    const [x, z] = flat ? [way * half, u * long * 0.46] : [u * wide * 0.44, way * half];
    add(tower, wrapSides(new THREE.BoxGeometry(flat ? depth : w, h, flat ? w : depth)), mat, [x, y, z]);
  };
  for (let i = 0; i < 74; i += 1) {
    const mat = [light, dark, deep][Math.floor(random() * 3)];
    onSide(i % 4, (random() - 0.5) * 2, random() * height, 0.4 + random() * 1.5, 0.25 + random() * 1.3, 0.16 + random() * 0.4, mat);
  }
  // Rows of small windows
  for (let side = 0; side < 4; side += 1) {
    for (let row = 0; row < height / 1.5; row += 1) {
      if (random() < 0.35) continue;
      for (let i = 0; i < 12; i += 1) if (random() < 0.55) onSide(side, (i / 11 - 0.5) * 1.85, 0.8 + row * 1.5, 0.2, 0.09, 0.05, lamps[random() < 0.8 ? 0 : 1]);
    }
  }
  for (let i = 0; i < 26; i += 1) {
    const size = 0.3 + random() * 1.1;
    add(tower, block(size, 0.3 + random() * 1.1, size * (0.6 + random()), 0.05), [light, dark, deep][Math.floor(random() * 3)], [(random() - 0.5) * wide * 0.85, height + 0.3 + random() * 0.4, (random() - 0.5) * long * 0.85]);
  }
  for (let i = 0; i < 5; i += 1) beam(tower, deep, [(random() - 0.5) * wide * 0.7, height + 1.4, (random() - 0.5) * long * 0.6], [(random() - 0.5) * wide * 0.7, height + 3 + random() * 2.4, (random() - 0.5) * long * 0.6], 0.07);
  if (random() > 0.4) {
    // A gun tower
    add(tower, turned([[1.7, 0], [1.7, 0.3], [1.35, 0.5], [1.25, 1.3], [1.4, 1.45], [1.4, 1.7], [0.001, 1.75]], 40), dark, [0, height + 1.4, 0]);
    add(tower, loft([[-1.1, [[0.95, 0], [0.8, 1.1], [-0.8, 1.1], [-0.95, 0]]], [0.6, [[1, 0], [0.85, 1.2], [-0.85, 1.2], [-1, 0]]], [1.3, [[0.8, 0.15], [0.7, 0.8], [-0.7, 0.8], [-0.8, 0.15]]]], 0.3), light, [0, height + 3.1, 0]);
    for (const x of [-0.42, 0.42]) {
      add(tower, tube(0.17, 0.19, 1.2, 24), deep, [x, height + 3.65, 1.8]);
      add(tower, tube(0.1, 0.12, 2.6, 20), dark, [x, height + 3.65, 3.2]);
      add(tower, tube(0.15, 0.15, 0.35, 20), deep, [x, height + 3.65, 4.5]);
    }
  }
  return tower;
}

interface PropSet {
  /** Distance from the middle of the path. */
  near: number;
  far: number;
  count: number;
  /** True for things that are too large to stand on one hill. */
  fixed?: boolean;
  models: ((random: () => number) => THREE.Group)[];
}

const PROPS: Partial<Record<SectorId, PropSet>> = {
  pacific: { near: 24, far: 75, count: 5, models: [warship, warship] },
  gulf: { near: 24, far: 80, count: 9, models: [platform, warship, platform] },
  desert: { near: 17, far: 75, count: 22, models: [pumpJack, palm, palm, (random) => mesa(random, '#b8895a'), palm] },
  mountains: { near: 72, far: 118, count: 12, fixed: true, models: [(random) => mesa(random, '#7b6a5c', '#eef2f4'), (random) => mesa(random, '#857262', '#eef2f4')] },
  storm: { near: 26, far: 80, count: 5, models: [warship] },
  tatooine: { near: 18, far: 80, count: 18, models: [domeHouse, (random) => mesa(random, '#c98f5c'), domeHouse, (random) => mesa(random, '#b67c4e')] },
  hoth: { near: 18, far: 75, count: 20, models: [iceSpire, iceSpire, walker, iceSpire] },
  endor: { near: 13, far: 62, count: 46, models: [forestTree, forestTree, forestTree] },
  deathstar: { near: 22, far: 60, count: 34, models: [stationTower, stationTower, stationTower, stationTower] },
};

const DEPTH = 250;

/** `heightAt` gives the height of the ground at a place that moves with the ground. */
export function createProps(sector: SectorId, groundAt: number, heightAt: (x: number, z: number) => number) {
  const group = new THREE.Group();
  const set = PROPS[sector];
  if (!set) return { group, move: () => {} };
  const random = seededRandom(sector.length * 31 + set.count);
  const models = set.models.map((model) => join(model(random)));
  const items = Array.from({ length: set.count }, (_, i) => {
    const item = models[i % models.length].clone();
    const side = i % 2 ? 1 : -1;
    item.position.set(side * (set.near + random() * (set.far - set.near)), groundAt, 0);
    item.rotation.y = random() * Math.PI * 2;
    group.add(item);
    return { item, start: (i / set.count) * DEPTH + random() * 6, round: NaN };
  });
  return {
    group,
    move(distance: number) {
      // The ground repeats after this distance. See `move` in worlds.ts.
      const repeat = Math.floor(distance / 6000);
      for (const place of items) {
        const { item, start } = place;
        const round = Math.floor((start + distance) / DEPTH);
        item.position.z = ((start + distance) % DEPTH) - DEPTH + 18;
        if (set.fixed || round + repeat * 1e6 === place.round) continue;
        place.round = round + repeat * 1e6;
        const [x, z] = [item.position.x, item.position.z - distance + repeat * 6000];
        const middle = heightAt(x, z);
        const low = Math.min(...[[3, 0], [-3, 0], [0, 3], [0, -3]].map(([dx, dz]) => heightAt(x + dx, z + dz)));
        // On a slope, the thing goes a little into the ground, so no gap shows.
        item.position.y = groundAt + Math.min(middle, (middle + low) / 2) - 0.1;
      }
    },
  };
}
