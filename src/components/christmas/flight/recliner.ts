import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { add, block, body, fin, join, label, mirror, paint, plate, tube, type Point } from './build';
import { engine, nozzle } from './models';
import { fit, surface, turned, wrapSides } from './surfaces';

const pillow = (width: number, height: number, depth: number, round = 0.14) => wrapSides(new RoundedBoxGeometry(width, height, depth, 6, round));

/** The secret ship: a soft chair with two rockets. It points toward -z. */
export function recliner() {
  const chair = new THREE.Group();
  const [leather, dark, wood, metal, red, gold] = [
    surface('leather', '#8a4f2c', 1.5, { roughness: 0.5, envMapIntensity: 0.9 }), surface('leather', '#5f3319', 1.5, { roughness: 0.55 }),
    surface('bark', '#7d5230', 2, { roughness: 0.45, bumpScale: 0.6 }), paint('#c3cad0', { panels: 0.6 }), paint('#a3201d', { panels: 0.5, soot: 0.5 }), paint('#d6a437', { panels: 0.5, metalness: 0.6 }),
  ];
  const [black, white, light] = [paint('#1b1f23', { panels: 0 }), paint('#f1f3f4', { panels: 0 }), new THREE.MeshBasicMaterial({ color: '#7dffb0' })];

  // The back leans toward the camera.
  const back = new THREE.Group();
  add(back, pillow(1.42, 1.72, 0.34, 0.16), leather, [0, 0.78, 0]);
  for (const x of [-0.45, 0, 0.45]) add(back, pillow(0.44, 1.12, 0.24, 0.11), leather, [x, 0.58, -0.2]);
  add(back, pillow(1.12, 0.44, 0.3, 0.14), dark, [0, 1.42, -0.22]);
  for (const side of [1, -1]) add(back, pillow(0.24, 0.62, 0.42, 0.1), leather, [side * 0.68, 1.3, -0.16], [0, side * 0.3, 0]);
  add(back, new THREE.TorusGeometry(0.62, 0.018, 8, 60).scale(1.02, 0.92, 1), dark, [0, 0.82, 0.172]);
  for (const x of [-0.42, 0, 0.42]) for (const y of [0.24, 1.42]) add(back, new THREE.SphereGeometry(0.035, 16, 12).scale(1, 1, 0.5), gold, [x, y, 0.175]);
  const name = label('DAD', '#ffe3a1', 1.02);
  name.position.set(0, 0.86, 0.178);
  back.add(name);
  back.position.set(0, -0.2, 0.62);
  back.rotation.x = 0.3;
  chair.add(back);

  add(chair, pillow(1.22, 0.42, 1.3), leather, [0, -0.12, -0.02]);
  for (const side of [1, -1]) {
    add(chair, pillow(0.34, 0.74, 1.5, 0.12), leather, [side * 0.8, -0.06, 0]);
    add(chair, pillow(0.42, 0.2, 1.56, 0.1), dark, [side * 0.8, 0.36, -0.02]);
    add(chair, new THREE.TorusGeometry(0.13, 0.025, 10, 32), gold, [side * 0.8, 0.12, -0.76]);
    // The metal arms of the footrest
    for (const [z, turn] of [[-0.8, 0.5], [-0.98, -0.5]]) add(chair, block(0.04, 0.05, 0.62, 0.012), metal, [side * 0.46, -0.3, z], [turn, 0, 0]);
  }
  add(chair, pillow(1.18, 0.2, 0.78, 0.09), leather, [0, -0.18, -1.36], [0.1, 0, 0]);
  add(chair, block(1.3, 0.16, 1.2, 0.04), wood, [0, -0.48, 0.02]);
  // The handle that opens the footrest
  add(chair, tube(0.035, 0.035, 0.4, 20), metal, [1, -0.1, -0.12], [0.6, 0, 0]);
  add(chair, new THREE.SphereGeometry(0.08, 24, 16), wood, [1, 0.03, -0.3]);

  // A cold drink, popcorn, the remote and the slippers
  add(chair, turned([[0.13, 0], [0.13, 0.1], [0.105, 0.1]], 32), black, [-0.8, 0.44, -0.46]);
  add(chair, turned([[0.075, 0], [0.09, 0.03], [0.09, 0.27], [0.07, 0.3], [0.001, 0.29]], 32), paint('#c1272d', { panels: 0 }), [-0.8, 0.46, -0.46]);
  add(chair, turned([[0.0915, 0.12], [0.0915, 0.18]], 32), white, [-0.8, 0.46, -0.46]);
  add(chair, tube(0.012, 0.012, 0.2, 10), white, [-0.78, 0.83, -0.46], [1.35, 0, 0]);
  add(chair, turned([[0.12, 0], [0.2, 0.18], [0.21, 0.2], [0.19, 0.2], [0.11, 0.03]], 36), red, [0.8, 0.45, 0.08]);
  for (let i = 0; i < 34; i += 1) {
    const [angle, far] = [i * 2.4, Math.sqrt(i / 34) * 0.17];
    add(chair, new THREE.IcosahedronGeometry(0.036, 1), paint(i % 4 ? '#fff3cf' : '#f3cf7a', { panels: 0 }), [0.8 + Math.cos(angle) * far, 0.65 + (0.17 - far) * 0.4, 0.08 + Math.sin(angle) * far]);
  }
  add(chair, block(0.12, 0.05, 0.42, 0.02), black, [0.8, 0.49, -0.46]);
  for (let i = 0; i < 9; i += 1) add(chair, new THREE.SphereGeometry(0.014, 10, 8), i ? white : light, [0.77 + (i % 3) * 0.03, 0.518, -0.6 + Math.floor(i / 3) * 0.09]);
  for (const x of [-0.24, 0.24]) {
    add(chair, body([[-0.24, 0.02], [-0.18, 0.1], [0, 0.13], [0.14, 0.1], [0.2, 0.02]], { flat: 0.75, sides: 28 }), paint('#31577f', { panels: 0 }), [x, 0, -1.42]);
    add(chair, new THREE.SphereGeometry(0.05, 18, 12), white, [x, 0.09, -1.58]);
  }

  // The rockets
  for (const side of [1, -1]) {
    const x = side * 1.34;
    add(chair, body([[-1.35, 0], [-1.2, 0.13], [-0.85, 0.25], [-0.3, 0.3], [0.8, 0.3], [1.15, 0.24]], { sides: 44 }), white, [x, -0.2, 0.1]);
    add(chair, body([[-1.36, 0], [-1.2, 0.13], [-0.85, 0.25], [-0.66, 0.275]], { sides: 44, grow: 0.008 }), red, [x, -0.2, 0.1]);
    for (const z of [-0.2, 0.62]) {
      add(chair, fit(new THREE.CylinderGeometry(0.312, 0.312, 0.12, 44, 1, true)).rotateX(Math.PI / 2), gold, [x, -0.2, z]);
      add(chair, block(0.44, 0.08, 0.1, 0.02), metal, [side * 1.06, -0.2, z]);
    }
    for (const turn of [0.5, -0.5, 1.57]) add(chair, fin([[0.62, 0.26], [1.12, 0.66], [1.36, 0.66], [1.28, 0.22]], 0.05), red, [x, -0.2, 0.1], [0, 0, side * -turn]);
    const wing: Point[] = [[0.2, -0.3], [1.12, 0.32], [1.12, 0.62], [0.2, 0.62]];
    add(chair, plate(side > 0 ? wing : mirror(wing), 0.07), gold, [x, -0.2, 0.1]);
    add(chair, new THREE.SphereGeometry(0.04, 14, 10), new THREE.MeshBasicMaterial({ color: side > 0 ? '#54ff8a' : '#ff4545' }), [side * 2.46, -0.2, 0.6]);
    nozzle(chair, x, -0.2, 1.38, 0.24, 0.32);
    engine(chair, '#ffb13d', x, -0.2, 1.48, 0.2, 2);
    // The guns are below the arms of the chair.
    add(chair, tube(0.045, 0.06, 0.9, 20), black, [side * 0.8, -0.34, -1]);
    add(chair, tube(0.075, 0.075, 0.14, 20), gold, [side * 0.8, -0.34, -1.42]);
  }
  // A small flag
  add(chair, new THREE.CylinderGeometry(0.012, 0.016, 0.9, 10), metal, [0.62, 1.55, 0.98]);
  add(chair, new THREE.SphereGeometry(0.03, 14, 10), gold, [0.62, 2.01, 0.98]);
  const cloth = new THREE.PlaneGeometry(0.62, 0.3, 14, 1);
  const place = cloth.getAttribute('position');
  for (let i = 0; i < place.count; i += 1) place.setZ(i, Math.sin(place.getX(i) * 11) * 0.03);
  cloth.computeVertexNormals();
  add(chair, cloth, new THREE.MeshStandardMaterial({ color: '#a3201d', side: THREE.DoubleSide, roughness: 0.8 }), [0.94, 1.82, 0.98]);
  const number = label('#1 DAD', '#ffe9b8', 0.56);
  number.position.set(0.94, 1.82, 1.02);
  chair.add(number);
  // The chair is low, so the pilot can see over it.
  for (const part of chair.children) {
    part.position.multiplyScalar(0.76);
    part.position.y -= 0.5;
    part.scale.multiplyScalar(0.76);
  }
  return join(chair);
}

/** The missile of the secret ship. It points toward -z. */
export function hotDog() {
  const snack = new THREE.Group();
  const [bun, sausage, mustard] = [surface('leather', '#d79a4e', 1.2, { roughness: 0.75, bumpScale: 0.5 }), paint('#a43c24', { panels: 0 }), paint('#f4c21f', { panels: 0 })];
  add(snack, new THREE.CapsuleGeometry(0.13, 1.35, 12, 28).rotateX(Math.PI / 2), sausage, [0, 0.05, 0]);
  for (const side of [1, -1]) add(snack, fit(new THREE.CapsuleGeometry(0.15, 0.95, 12, 28)).rotateX(Math.PI / 2), bun, [side * 0.12, -0.03, 0]);
  const wave = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => new THREE.Vector3(i % 2 ? 0.06 : -0.06, 0.18, (i / 14 - 0.5) * 1.15)));
  add(snack, new THREE.TubeGeometry(wave, 90, 0.022, 10), mustard);
  return join(snack);
}
