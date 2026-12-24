import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '@/lib/paper-tear';
import { groundAt } from './snow';

/** The small world in the globe: a mother who walks to a chapel with her children, and some trees. The figures are white porcelain, and they look away, so they can be any family. */

/** The number of children who hold the hands of the mother */
const CHILDREN = 2;

const lathe = (points: [number, number][], parts = 40) => new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(36), parts);

/** One person. The height is about 1, and the feet are at 0. */
function person(child: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn: [number, number, number] = [0, 0, 0], size: [number, number, number] = [1, 1, 1]) => {
    const plain = geometry.index ? geometry.toNonIndexed() : geometry;
    parts.push(plain.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size))));
  };
  if (child) {
    // A short coat, two boots and a hat with a ball
    add(lathe([[0.001, 0.2], [0.2, 0.19], [0.235, 0.22], [0.2, 0.36], [0.15, 0.52], [0.105, 0.6], [0.07, 0.63], [0.001, 0.64]]));
    for (const side of [-1, 1]) add(new THREE.CapsuleGeometry(0.058, 0.15, 6, 14), side * 0.082, 0.1, 0.01);
    add(new THREE.SphereGeometry(0.155, 30, 22), 0, 0.76, 0, [0, 0, 0], [1, 1.04, 0.98]);
    add(new THREE.SphereGeometry(0.17, 30, 16, 0, Math.PI * 2, 0, Math.PI * 0.46), 0, 0.78, -0.012, [-0.18, 0, 0]);
    add(new THREE.TorusGeometry(0.158, 0.03, 10, 30), 0, 0.795, -0.012, [Math.PI / 2 - 0.18, 0, 0]);
    add(new THREE.SphereGeometry(0.052, 16, 12), 0, 0.975, -0.05);
    add(new THREE.TorusGeometry(0.088, 0.036, 10, 26), 0, 0.625, 0, [Math.PI / 2, 0, 0]);
  } else {
    // A long coat with soft folds, a scarf and a hat
    const coat = lathe([[0.001, 0.015], [0.24, 0.0], [0.262, 0.03], [0.225, 0.2], [0.165, 0.4], [0.115, 0.56], [0.122, 0.66], [0.128, 0.73], [0.09, 0.79], [0.045, 0.81], [0.001, 0.815]], 64);
    const place = coat.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < place.count; i += 1) {
      const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
      const fold = 1 + 0.055 * Math.sin(Math.atan2(z, x) * 9) * Math.max(0, 1 - y / 0.55);
      place.setXYZ(i, x * fold, y, z * fold);
    }
    coat.computeVertexNormals();
    add(coat);
    add(new THREE.CylinderGeometry(0.036, 0.044, 0.08, 18), 0, 0.825, 0);
    add(new THREE.SphereGeometry(0.083, 30, 24), 0, 0.905, 0.008, [0, 0, 0], [0.92, 1.12, 1]);
    // Her hair comes out below the hat.
    add(new THREE.SphereGeometry(0.086, 28, 20), 0, 0.888, -0.022, [0, 0, 0], [1.04, 0.98, 0.94]);
    add(new THREE.SphereGeometry(0.096, 30, 16, 0, Math.PI * 2, 0, Math.PI * 0.47), 0, 0.93, -0.008, [-0.2, 0, 0], [1, 1.08, 1]);
    add(new THREE.TorusGeometry(0.0915, 0.0165, 10, 34), 0, 0.936, -0.01, [Math.PI / 2 - 0.2, 0, 0]);
    add(new THREE.SphereGeometry(0.031, 18, 14), 0, 1.05, -0.034);
    add(new THREE.TorusGeometry(0.062, 0.027, 10, 30), 0, 0.8, 0.004, [Math.PI / 2 - 0.12, 0, 0]);
    add(new THREE.CapsuleGeometry(0.025, 0.19, 5, 12), 0.05, 0.7, 0.112, [0.16, 0, 0.1], [1, 1, 0.6]);
  }
  return mergeGeometries(parts.map((part) => { part.deleteAttribute('uv'); return part; }));
}

/** An arm from a shoulder to a hand */
function arm(from: THREE.Vector3, to: THREE.Vector3, thick: number) {
  const middle = from.clone().lerp(to, 0.52).add(new THREE.Vector3(0, -0.02, 0.02));
  const curve = new THREE.CatmullRomCurve3([from, middle, to]);
  return [new THREE.TubeGeometry(curve, 16, thick, 12), new THREE.SphereGeometry(thick * 1.12, 14, 10).translate(to.x, to.y, to.z), new THREE.SphereGeometry(thick * 1.05, 14, 10).translate(from.x, from.y, from.z)];
}

function family(porcelain: THREE.Material) {
  const group = new THREE.Group();
  const [tall, front] = [0.7, 0.24];
  const place = (geometry: THREE.BufferGeometry, x: number, z: number, height: number, turn: number) => {
    const mesh = new THREE.Mesh(geometry, porcelain);
    mesh.position.set(x, groundAt(x, z) - 0.012, z);
    mesh.scale.setScalar(height);
    // They look at the chapel, so she sees them from behind.
    mesh.rotation.y = Math.PI + turn;
    group.add(mesh);
  };
  place(person(false), 0, front, tall, -0.22);
  const kids = [{ x: -0.27, z: front + 0.05, height: 0.5, turn: -0.3 }, { x: 0.255, z: front + 0.06, height: 0.42, turn: 0.12 }].slice(0, CHILDREN);
  const small = person(true);
  for (const kid of kids) {
    place(small, kid.x, kid.z, kid.height, kid.turn);
    const side = Math.sign(kid.x);
    const [mother, floor] = [groundAt(0, front), groundAt(kid.x, kid.z)];
    const hand = new THREE.Vector3(side * 0.152, mother + tall * 0.44, front + 0.05);
    const outer = kid.x + side * 0.105 * kid.height * 2;
    const arms = [
      ...arm(new THREE.Vector3(side * 0.078, mother + tall * 0.735, front + 0.004), hand, 0.026),
      ...arm(new THREE.Vector3(kid.x - side * 0.05 * (kid.height / 0.45), floor + kid.height * 0.555, kid.z + 0.01), hand, 0.021),
      ...arm(new THREE.Vector3(kid.x + side * 0.05 * (kid.height / 0.45), floor + kid.height * 0.555, kid.z), new THREE.Vector3(outer, floor + kid.height * 0.3, kid.z + 0.03), 0.021),
    ];
    for (const geometry of arms) group.add(new THREE.Mesh(geometry, porcelain));
  }
  return group;
}

/** A small chapel with snow on its roof and warm windows */
function chapel(porcelain: THREE.Material, snow: THREE.Material, light: THREE.Material) {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, turn = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.z = turn;
    group.add(mesh);
  };
  const [wide, high, deep, peak] = [0.36, 0.27, 0.46, 0.21];
  const front = new THREE.Shape([[-wide / 2, 0], [wide / 2, 0], [wide / 2, high], [0, high + peak], [-wide / 2, high]].map(([x, y]) => new THREE.Vector2(x, y)));
  add(new THREE.ExtrudeGeometry(front, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2), porcelain, 0, 0, 0);
  const slope = Math.hypot(wide / 2, peak);
  for (const side of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.024, slope, 5, 10), snow, side * wide * 0.27, high + peak * 0.5, deep / 2 + 0.012, side * Math.atan2(wide / 2, peak));
    add(new THREE.BoxGeometry(0.034, slope + 0.07, deep + 0.06, 2, 6, 6), snow, side * wide * 0.27, high + peak * 0.5, 0, side * Math.atan2(wide / 2, peak));
  }
  // The tower
  add(new THREE.BoxGeometry(0.13, 0.3, 0.13), porcelain, 0, high + peak + 0.02, deep / 2 - 0.08);
  add(new THREE.ConeGeometry(0.115, 0.27, 4).rotateY(Math.PI / 4), snow, 0, high + peak + 0.3, deep / 2 - 0.08);
  add(new THREE.BoxGeometry(0.014, 0.125, 0.014), porcelain, 0, high + peak + 0.48, deep / 2 - 0.08);
  add(new THREE.BoxGeometry(0.072, 0.014, 0.014), porcelain, 0, high + peak + 0.498, deep / 2 - 0.08);
  // Windows and a door with round tops
  const arch = (w: number, h: number) => {
    const shape = new THREE.Shape().moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, h - w / 2);
    shape.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    return new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false, curveSegments: 16 });
  };
  add(arch(0.1, 0.17), light, 0, 0, deep / 2);
  add(arch(0.05, 0.1), light, 0, high + 0.02, deep / 2);
  add(arch(0.046, 0.1), light, 0, high + peak + 0.01, deep / 2 - 0.013);
  for (const side of [-1, 1]) {
    add(arch(0.045, 0.12), light, side * 0.12, 0.08, deep / 2);
    for (const z of [-0.12, 0.04]) add(arch(0.07, 0.15).rotateY((side * Math.PI) / 2), light, side * (wide / 2 + 0.001) - (side < 0 ? 0 : 0.005), 0.08, z);
  }
  return group;
}

/** A pine: rings of needles that hang down, with snow on the upper side */
function pine(seed: number) {
  const random = seededRandom(seed);
  const [spots, colors]: [number[], number[]] = [[], []];
  const [green, frost] = [new THREE.Color('#20493f'), new THREE.Color('#eef5fb')];
  const rings = 15;
  for (let ring = 0; ring < rings; ring += 1) {
    const up = ring / rings;
    const wide = 0.33 * (1 - up) ** 0.86 + 0.018;
    const count = Math.round(20 + 34 * (1 - up));
    for (let n = 0; n < count; n += 1) {
      const angle = (n / count) * Math.PI * 2 + ring * 0.7 + random() * 0.2;
      const long = wide * (0.82 + random() * 0.32);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const base = 0.1 + up * 0.88;
      const drop = 0.075 + 0.06 * (1 - up);
      const half = 0.02 + 0.025 * (1 - up);
      const root = [cos * wide * 0.08, base + 0.045, sin * wide * 0.08];
      const tip = [cos * long, base - drop, sin * long];
      const [a, b] = [1, -1].map((side) => [cos * long * 0.6 - sin * half * side, base - drop * 0.36, sin * long * 0.6 + cos * half * side]);
      const white = Math.min(1, 0.3 + random() * 0.75);
      for (const [spot, snowy] of [[root, 0.25], [a, white], [tip, white * 0.85], [root, 0.25], [tip, white * 0.85], [b, white]] as const) {
        spots.push(...spot);
        const color = green.clone().lerp(frost, snowy);
        colors.push(color.r, color.g, color.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createWorld() {
  const world = new THREE.Group();
  const porcelain = new THREE.MeshPhysicalMaterial({ color: '#f6f3f1', roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.2, envMapIntensity: 0.85 });
  const snow = new THREE.MeshStandardMaterial({ color: '#f3f8ff', roughness: 0.95, envMapIntensity: 0.75 });
  const light = new THREE.MeshStandardMaterial({ color: '#1a0d04', emissive: '#ffa647', emissiveIntensity: 2.6 });

  // The snow on the ground
  const disk = new THREE.RingGeometry(0.0001, 0.905, 96, 40).rotateX(-Math.PI / 2);
  const place = disk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < place.count; i += 1) {
    const [x, z] = [place.getX(i), place.getZ(i)];
    const far = Math.hypot(x, z);
    // The edge follows the round glass.
    place.setY(i, Math.max(groundAt(x, z) - Math.max(0, far - 0.8) * 0.5, -Math.sqrt(Math.max(0, 0.95 ** 2 - far ** 2))));
  }
  disk.computeVertexNormals();
  world.add(new THREE.Mesh(disk, snow));

  world.add(family(porcelain));
  const church = chapel(porcelain, snow, light);
  church.position.set(0.3, groundAt(0.3, -0.42) - 0.02, -0.4);
  church.rotation.y = -0.42;
  church.scale.setScalar(0.92);
  world.add(church);
  const needles = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.7 });
  for (const [x, z, size, seed] of [[-0.4, -0.38, 0.95, 3], [-0.6, -0.1, 0.56, 8], [-0.13, -0.6, 0.78, 12], [0.63, -0.14, 0.44, 21]]) {
    const tree = new THREE.Mesh(pine(seed), needles);
    tree.position.set(x, groundAt(x, z) - 0.05, z);
    tree.scale.setScalar(size);
    tree.rotation.y = seed;
    world.add(tree);
  }
  world.traverse((item) => { if (item instanceof THREE.Mesh) { item.castShadow = item.material !== light; item.receiveShadow = true; } });

  const glow = new THREE.PointLight('#ff9d45', 0.55, 1.5, 1.8);
  glow.position.set(0.13, -0.28, 0.02);
  world.add(glow);
  return { world, light, glow };
}
