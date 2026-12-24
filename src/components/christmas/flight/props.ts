import * as THREE from 'three';
import type { SectorId } from '@/lib/flight/levels';
import { seededRandom } from '@/lib/paper-tear';
import { add, block, body, join, plate, tube, type Point } from './build';

/** Things that pass on the left and the right. `y` 0 is the ground. */

const matte = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.05 });
const steel = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.5 });
const lamp = (color: string) => new THREE.MeshBasicMaterial({ color });

/** The flight deck of an aircraft carrier. The top of the deck is at y 0. */
export function createCarrier() {
  const ship = new THREE.Group();
  const [hull, deck, white, yellow] = [steel('#59646e'), matte('#343a40'), matte('#e6eaec'), matte('#e2b93b')];
  const outline: Point[] = [[-9, -62], [7, -62], [8, -40], [12, -18], [12, 26], [9, 40], [-11, 40], [-14, 20], [-14, -8], [-9, -34]];
  add(ship, plate(outline, 0.7, 0.05), deck, [0, -0.35, 0]);
  add(ship, plate(outline, 7, 0.4).scale(0.86, 1, 0.97), hull, [0, -4.1, 0]);
  add(ship, new THREE.BoxGeometry(0.18, 0.02, 92), white, [-3.4, 0.02, -14]);
  add(ship, new THREE.BoxGeometry(0.18, 0.02, 92), white, [3.4, 0.02, -14]);
  for (let z = -58; z < 34; z += 6) add(ship, new THREE.BoxGeometry(0.22, 0.02, 3), yellow, [0, 0.02, z]);
  add(ship, new THREE.BoxGeometry(0.12, 0.03, 60), steel('#151a1e'), [0.9, 0.02, -30]);
  for (let z = -60; z < 38; z += 5) for (const x of [-3.9, 3.9]) add(ship, new THREE.SphereGeometry(0.09, 10, 8), lamp('#8fd0ff'), [x, 0.08, z]);
  // The tower
  add(ship, block(3, 4.6, 10, 0.15), hull, [9.4, 2.3, 4]);
  add(ship, block(3.6, 1.5, 6.4, 0.12), hull, [9.2, 5.2, 3]);
  add(ship, new THREE.BoxGeometry(3.7, 0.5, 6.5), new THREE.MeshStandardMaterial({ color: '#0e161c', roughness: 0.1, metalness: 1 }), [9.2, 5.35, 3]);
  add(ship, new THREE.CylinderGeometry(0.14, 0.22, 6, 12), hull, [9.4, 8.6, 4.6]);
  add(ship, new THREE.BoxGeometry(2.6, 0.9, 0.16), hull, [9.4, 9.6, 4.6]);
  add(ship, new THREE.SphereGeometry(0.7, 24, 16), white, [9.4, 6.8, 6.8]);
  return join(ship);
}

function warship() {
  const ship = new THREE.Group();
  const gray = steel('#76828c');
  add(ship, plate([[0, -17], [2.6, -8], [2.7, 13], [0, 14], [-2.7, 13], [-2.6, -8]], 3, 0.3), gray, [0, 1, 0]);
  add(ship, block(3.6, 2.6, 7, 0.2), gray, [0, 3.6, -1]);
  add(ship, block(2.6, 1.8, 3.4, 0.15), gray, [0, 5.6, -1.6]);
  add(ship, new THREE.CylinderGeometry(0.1, 0.26, 6, 10), gray, [0, 9, 0]);
  add(ship, block(1.8, 1.2, 2, 0.15), gray, [0, 3, -9]);
  add(ship, tube(0.12, 0.16, 3, 12), gray, [0, 3.2, -11]);
  add(ship, block(2, 2.2, 2.4, 0.2), gray, [0, 3.4, 5.6]);
  return ship;
}

function platform() {
  const rig = new THREE.Group();
  const [metal, orange] = [steel('#8a6b3a'), steel('#b9562e')];
  for (const x of [-4, 4]) for (const z of [-4, 4]) add(rig, new THREE.CylinderGeometry(0.6, 0.7, 9, 16), metal, [x, 3, z]);
  add(rig, block(12, 1.4, 12, 0.1), orange, [0, 7.6, 0]);
  add(rig, block(4, 3, 4, 0.1), metal, [-3, 9.8, 2]);
  for (let i = 0; i < 4; i += 1) add(rig, new THREE.CylinderGeometry(0.1, 0.1, 11, 8), metal, [2.5 + (i % 2 ? 0.9 : -0.9), 13, i < 2 ? -0.9 : 0.9], [i < 2 ? 0.08 : -0.08, 0, i % 2 ? 0.08 : -0.08]);
  add(rig, new THREE.CylinderGeometry(0.16, 0.16, 6, 8), metal, [-5.5, 10, -4], [0, 0, 0.5]);
  add(rig, new THREE.ConeGeometry(0.6, 2.4, 14), lamp('#ffae4a'), [-7, 13.4, -4]);
  return rig;
}

function pumpJack() {
  const pump = new THREE.Group();
  const metal = steel('#5e4a36');
  add(pump, block(1.6, 0.5, 6, 0.05), metal, [0, 0.3, 0]);
  for (const x of [-0.6, 0.6]) add(pump, new THREE.CylinderGeometry(0.1, 0.16, 4.4, 10), metal, [x, 2.4, 0], [0, 0, x * 0.35]);
  add(pump, block(0.4, 0.5, 6.4, 0.05), metal, [0, 4.7, 0], [0.18, 0, 0]);
  add(pump, new THREE.SphereGeometry(0.7, 20, 14).scale(0.4, 1.3, 0.8), metal, [0, 5.2, -3.2]);
  add(pump, block(0.6, 1.4, 1, 0.06), metal, [0, 3.6, 2.9]);
  return pump;
}

function palm(random: () => number) {
  const tree = new THREE.Group();
  const [trunk, leaf] = [matte('#7a5c3e'), new THREE.MeshStandardMaterial({ color: '#5d7440', roughness: 0.8, side: THREE.DoubleSide })];
  const height = 4.5 + random() * 2.5;
  add(tree, new THREE.CylinderGeometry(0.16, 0.28, height, 10), trunk, [0, height / 2, 0], [0, 0, 0.05]);
  for (let i = 0; i < 9; i += 1) {
    const frond = new THREE.ConeGeometry(0.34, 2.8, 4, 1).scale(1, 1, 0.16).translate(0, 1.4, 0);
    add(tree, frond, leaf, [-height * 0.05, height, 0], [1.9 + (i % 2) * 0.3, (i / 9) * Math.PI * 2, 0]).rotation.order = 'YXZ';
  }
  return tree;
}

function mesa(random: () => number, color: string, snow?: string) {
  const rock = new THREE.Group();
  const [width, height] = snow ? [17 + random() * 9, 22 + random() * 13] : [5 + random() * 7, 7 + random() * 13];
  const shape = snow ? new THREE.ConeGeometry(width * 1.5, height * 1.5, 40, 16) : new THREE.CylinderGeometry(width * 0.74, width * 1.25, height, 40, 18);
  const place = shape.getAttribute('position');
  for (let i = 0; i < place.count; i += 1) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const angle = Math.atan2(z, x);
    // Rock layers make small steps. Rain cuts long lines into the sides.
    const layer = (Math.floor((y + height) / 1.6) % 2) * 0.05;
    const bump = 1 + layer + 0.1 * Math.sin(angle * 5 + height) + 0.05 * Math.sin(angle * 11 + width + y * 0.2);
    place.setX(i, x * bump);
    place.setZ(i, z * bump);
  }
  shape.computeVertexNormals();
  const skin = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95 });
  const [stone, dark, white] = [new THREE.Color(color), new THREE.Color(color).multiplyScalar(0.62), new THREE.Color(snow ?? color)];
  const colors = new Float32Array(place.count * 3);
  const mixed = new THREE.Color();
  for (let i = 0; i < place.count; i += 1) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const angle = Math.atan2(z, x);
    const rough = 0.5 + 0.5 * Math.sin(angle * 7 + y * 1.7 + width) * Math.sin(angle * 13 - y * 0.6);
    mixed.copy(stone).lerp(dark, rough * 0.8);
    // Snow stays on the high part. Its lower edge is not even.
    if (snow) mixed.lerp(white, THREE.MathUtils.smoothstep(y / height + rough * 0.3 - 0.15, 0.08, 0.26));
    colors.set([mixed.r, mixed.g, mixed.b], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  add(rock, shape, skin, [0, height * (snow ? 0.7 : 0.46), 0]);
  return rock;
}

function domeHouse(random: () => number) {
  const house = new THREE.Group();
  const [wall, dark] = [matte('#d9b88a'), matte('#4a3626')];
  for (let i = 0; i < 3; i += 1) {
    const size = 1.6 + random() * 2;
    const [x, z] = [(random() - 0.5) * 9, (random() - 0.5) * 9];
    add(house, new THREE.CylinderGeometry(size, size * 1.08, size, 28), wall, [x, size / 2, z]);
    add(house, new THREE.SphereGeometry(size, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), wall, [x, size, z]);
    add(house, block(size * 0.5, size * 0.9, 0.3, 0.05), dark, [x, size * 0.45, z + size * 1.02]);
  }
  add(house, new THREE.CylinderGeometry(0.12, 0.22, 7, 12), steel('#8b8170'), [4.5, 3.5, 0]);
  for (const y of [3, 4.4, 5.8]) add(house, new THREE.TorusGeometry(0.5, 0.06, 8, 24).rotateX(Math.PI / 2), steel('#8b8170'), [4.5, y, 0]);
  return house;
}

function iceSpire(random: () => number) {
  const ice = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#cfe8f2', roughness: 0.18, metalness: 0.15, flatShading: true });
  for (let i = 0; i < 4; i += 1) {
    const height = 4 + random() * 12;
    add(ice, new THREE.ConeGeometry(0.9 + random() * 1.8, height, 6), mat, [(random() - 0.5) * 8, height * 0.42, (random() - 0.5) * 8], [(random() - 0.5) * 0.3, random() * 3, (random() - 0.5) * 0.3]);
  }
  return ice;
}

/** A tall walking machine in the snow. */
function walker() {
  const machine = new THREE.Group();
  const [light, dark] = [steel('#a3adb5'), steel('#5c6670')];
  add(machine, block(4, 3.6, 8.4, 0.5), light, [0, 12, 0]);
  add(machine, block(4.3, 0.8, 7, 0.2), dark, [0, 10.4, 0]);
  add(machine, tube(0.7, 0.7, 2, 20), dark, [0, 12.2, 4.8]);
  add(machine, block(2.2, 2, 3, 0.3), light, [0, 12.1, 6.8]);
  for (const x of [-1.2, 1.2]) add(machine, tube(0.12, 0.12, 2, 12), dark, [x, 11.4, 8.6]);
  for (const x of [-1.9, 1.9]) {
    for (const z of [-3, 3]) {
      add(machine, block(0.7, 5.4, 1, 0.12), light, [x, 7.6, z], [0.08, 0, 0]);
      add(machine, new THREE.CylinderGeometry(0.7, 0.7, 0.9, 24).rotateZ(Math.PI / 2), dark, [x, 5.1, z]);
      add(machine, block(0.6, 5, 0.8, 0.12), light, [x, 2.7, z], [-0.08, 0, 0]);
      add(machine, new THREE.CylinderGeometry(1.1, 1.3, 0.6, 24), dark, [x, 0.3, z]);
    }
  }
  return machine;
}

function forestTree(random: () => number) {
  const tree = new THREE.Group();
  const [trunk, leaf] = [matte('#4f3526'), matte(random() > 0.5 ? '#2f4f31' : '#3d5f38')];
  const height = 26 + random() * 16;
  add(tree, new THREE.CylinderGeometry(0.7, 1.7, height, 14), trunk, [0, height / 2, 0]);
  for (let i = 0; i < 6; i += 1) {
    add(tree, new THREE.ConeGeometry(4.6 - i * 0.5, 6, 11), leaf, [(random() - 0.5) * 0.9, height * 0.45 + i * height * 0.11, (random() - 0.5) * 0.9], [0, random() * 3, 0]);
  }
  for (let i = 0; i < 3; i += 1) add(tree, new THREE.SphereGeometry(1.4 + random() * 1.2, 14, 9).scale(1, 0.6, 1), leaf, [(random() - 0.5) * 9, 0.4, (random() - 0.5) * 9]);
  return tree;
}

function stationTower(random: () => number) {
  const tower = new THREE.Group();
  const [light, dark] = [steel('#7c8791'), steel('#454e57')];
  const height = 7 + random() * 11;
  // The tower goes below the surface, so no gap shows on a slope.
  add(tower, block(5 + random() * 4, height + 14, 6 + random() * 8, 0.12), random() > 0.5 ? light : dark, [0, height / 2 - 7, 0]);
  for (let i = 0; i < 12; i += 1) {
    const size = 0.6 + random() * 1.8;
    add(tower, block(size, 0.6 + random() * 1.4, size, 0.06), random() > 0.5 ? light : dark, [(random() - 0.5) * 7, height + 0.3, (random() - 0.5) * 9]);
  }
  for (let i = 0; i < 9; i += 1) add(tower, new THREE.BoxGeometry(0.09, 0.09, 0.35), lamp('#ffe7b8'), [random() > 0.5 ? -4.6 : 4.6, random() * height, (random() - 0.5) * 9]);
  if (random() > 0.5) {
    add(tower, new THREE.CylinderGeometry(1.1, 1.4, 1.2, 20), dark, [0, height + 1, 0]);
    add(tower, block(1.8, 1.2, 1.8, 0.15), light, [0, height + 2, 0]);
    for (const x of [-0.4, 0.4]) add(tower, tube(0.12, 0.12, 2.4, 12), dark, [x, height + 2.1, 1.8]);
  }
  return tower;
}

interface PropSet {
  /** Distance from the middle of the path. */
  near: number;
  far: number;
  count: number;
  models: ((random: () => number) => THREE.Group)[];
}

const PROPS: Partial<Record<SectorId, PropSet>> = {
  pacific: { near: 24, far: 75, count: 5, models: [warship, warship] },
  gulf: { near: 24, far: 80, count: 9, models: [platform, warship, platform] },
  desert: { near: 17, far: 75, count: 22, models: [pumpJack, palm, palm, (random) => mesa(random, '#b8895a'), palm] },
  mountains: { near: 72, far: 118, count: 12, models: [(random) => mesa(random, '#7b6a5c', '#eef2f4'), (random) => mesa(random, '#857262', '#eef2f4')] },
  storm: { near: 26, far: 80, count: 5, models: [warship] },
  tatooine: { near: 18, far: 80, count: 18, models: [domeHouse, (random) => mesa(random, '#c98f5c'), domeHouse, (random) => mesa(random, '#b67c4e')] },
  hoth: { near: 18, far: 75, count: 20, models: [iceSpire, iceSpire, walker, iceSpire] },
  endor: { near: 13, far: 62, count: 46, models: [forestTree, forestTree, forestTree] },
  deathstar: { near: 22, far: 60, count: 34, models: [stationTower, stationTower, stationTower, stationTower] },
};

const DEPTH = 250;

export function createProps(sector: SectorId, groundAt: number) {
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
    return { item, start: (i / set.count) * DEPTH + random() * 6 };
  });
  return {
    group,
    move(distance: number) {
      for (const { item, start } of items) item.position.z = ((start + distance) % DEPTH) - DEPTH + 18;
    },
  };
}
