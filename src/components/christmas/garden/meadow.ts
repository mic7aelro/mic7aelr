import * as THREE from 'three';
import type { PlantId } from '@/data/garden';
import { FLOWERS_EACH_TIME, MOST_TIMES } from '@/lib/garden-save';
import { seededRandom } from '@/lib/paper-tear';
import { add, join } from '../flight/build';
import { petal, spring, taper } from './plants';

/** The wildflowers. Each time that Mom plays a note again, more flowers grow around its plant. */

interface Wildflower {
  petals: number;
  long: number;
  wide: number;
  colors: [base: string, middle: string, end: string];
  heart: string;
  /** The size of the middle */
  round: number;
  tall: number;
  /** How far the petals bend up */
  open?: number;
}

const DAISY: Wildflower = { petals: 13, long: 0.062, wide: 0.021, colors: ['#e9ecc8', '#ffffff', '#ffffff'], heart: '#f0b92c', round: 0.02, tall: 0.27 };

/** Each plant has its own flower. */
const FLOWERS: Record<PlantId, Wildflower> = {
  orchid: { petals: 8, long: 0.085, wide: 0.06, colors: ['#c43f86', '#ef8fc0', '#fbc6de'], heart: '#f1c13b', round: 0.019, tall: 0.42 },
  sunflower: { petals: 12, long: 0.085, wide: 0.034, colors: ['#c9620c', '#f8b312', '#ffd43c'], heart: '#3a2110', round: 0.032, tall: 0.42 },
  lily: { petals: 13, long: 0.075, wide: 0.026, colors: ['#e4ecc4', '#ffffff', '#ffffff'], heart: '#f0b92c', round: 0.024, tall: 0.38 },
  avocado: { petals: 11, long: 0.07, wide: 0.034, colors: ['#3c3aa0', '#4f74e0', '#86a8ff'], heart: '#4a2f86', round: 0.022, tall: 0.42, open: 0.35 },
  olive: { petals: 7, long: 0.066, wide: 0.05, colors: ['#5f3a94', '#9a72d0', '#cdb2f0'], heart: '#f3dc7a', round: 0.016, tall: 0.4 },
  cactus: { petals: 6, long: 0.09, wide: 0.1, colors: ['#4a0f18', '#e0283a', '#ff5a4e'], heart: '#241318', round: 0.022, tall: 0.44, open: 0.55 },
  mango: { petals: 6, long: 0.09, wide: 0.094, colors: ['#d9540a', '#ff8a1c', '#ffb648'], heart: '#ffe08a', round: 0.016, tall: 0.4, open: 0.5 },
  jasmine: { petals: 5, long: 0.056, wide: 0.05, colors: ['#ffffff', '#8cc4f4', '#b5dcff'], heart: '#ffd95e', round: 0.013, tall: 0.36 },
};

export const FLOWERS_PER_PLANT = FLOWERS_EACH_TIME * MOST_TIMES;

/** One flower with its stem. It looks up and to the front. */
function shapeOf({ petals, long, wide, colors, heart, round, tall, open = 0.12 }: Wildflower) {
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const paint = (shape: THREE.BufferGeometry, color: string) => {
    const { r, g, b } = new THREE.Color(color);
    const count = shape.getAttribute('position').count;
    return shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => [r, g, b][i % 3]), 3));
  };
  const flower = new THREE.Group();
  const head = new THREE.Group();
  for (let i = 0; i < petals; i += 1) {
    const turn = new THREE.Group();
    turn.rotation.z = (i / petals) * Math.PI * 2;
    // The petals lie a little over each other, so they do not share one flat place.
    add(turn, petal({ long, wide, belly: 0.62, curl: 0.12, cup: 0.12, colors, vein: 0.1, detail: wide > 0.055 ? 7 : 4 }), skin, [0, round * 0.6, (i % 2) * 0.003], [open, 0, 0]);
    head.add(turn);
  }
  add(head, paint(new THREE.SphereGeometry(round, 9, 6).scale(1, 1, 0.65), heart), skin, [0, 0, 0.004]);
  head.position.y = tall;
  head.rotation.x = -0.72;
  flower.add(head);
  add(flower, paint(taper([[0, 0, -0.03], [0.012, tall * 0.5, -0.02], [0, tall, -0.004]], 0.0055, 0.004, 4, 4).shape, '#5b8a3c'), skin);
  for (const side of [1, -1]) add(flower, petal({ long: 0.13, wide: 0.024, curl: 0.5, colors: ['#3f6e2e', '#5f9440', '#86b85a'], detail: 3 }), skin, [0, tall * 0.2, -0.02], [0.5, side * 1.4, 0]).rotation.order = 'YXZ';
  skin.dispose();
  // The empty groups stay after the join, so look for the shape.
  const shape = join(flower).children.find((item): item is THREE.Mesh => (item as THREE.Mesh).isMesh)?.geometry;
  if (!shape) throw new Error('The wildflower has no shape.');
  return shape;
}

type Ground = (x: number, z: number) => number;

export function createMeadow(plants: { id: PlantId; x: number; z: number }[], rise: Ground, time: { value: number }) {
  const group = new THREE.Group();
  const random = seededRandom(412);
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.6, emissive: '#ffffff', emissiveIntensity: 0.03 });
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 root = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float lift = position.y * position.y * 2.6;
        transformed.x += (sin(uTime * 1.3 + root.x * 0.9 + root.y * 0.6) + 0.5 * sin(uTime * 2.3 + root.x * 3.1)) * 0.05 * lift;
        transformed.z += sin(uTime * 1.1 + root.y * 2.3) * 0.03 * lift;`);
  };
  const pose = new THREE.Object3D();

  function field(look: Wildflower, count: number) {
    const mesh = new THREE.InstancedMesh(shapeOf(look), skin, count);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    const shade = new THREE.Color();
    for (let i = 0; i < count; i += 1) mesh.setColorAt(i, shade.setScalar(0.84 + random() * 0.2));
    return mesh;
  }

  // Daisies grow in the garden from the first day.
  const daisies = field(DAISY, 170);
  for (let i = 0; i < 170; i += 1) {
    const [angle, far] = [random() * 6.283, 2 + random() * 8];
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    pose.position.set(x, rise(x, z), z);
    pose.rotation.set((random() - 0.5) * 0.3, random() * 6.283, (random() - 0.5) * 0.3);
    pose.scale.setScalar(0.8 + random() * 0.5);
    pose.updateMatrix();
    daisies.setMatrixAt(i, pose.matrix);
  }

  const beds = plants.map(({ id, x: midX, z: midZ }) => {
    const mesh = field(FLOWERS[id], FLOWERS_PER_PLANT);
    mesh.count = 0;
    // The first flowers are near the plant. The next ones are farther away, and they fill the garden.
    const places = Array.from({ length: FLOWERS_PER_PLANT }, (_, i) => {
      const angle = i * 2.39996 + (random() - 0.5) * 0.9;
      const far = 0.62 + 3.7 * Math.sqrt((i + 0.5) / FLOWERS_PER_PLANT) + (random() - 0.35) * 0.42;
      const [x, z] = [midX + Math.cos(angle) * far, midZ + Math.sin(angle) * far];
      return { x, y: rise(x, z), z, lean: (random() - 0.5) * 0.3, turn: Math.atan2(-x, -z) + (random() - 0.5) * 2.2, size: 0.82 + random() * 0.45 };
    });
    return { mesh, places, shown: 0, target: 0 };
  });

  /** `shown` can be between two numbers. The last flowers are then still small. */
  function plantTo(index: number, shown: number) {
    const { mesh, places, shown: old } = beds[index];
    const last = Math.min(places.length, Math.ceil(shown));
    for (let i = Math.max(0, Math.floor(Math.min(old, shown)) - 3); i < last; i += 1) {
      const { x, y, z, lean, turn, size } = places[i];
      pose.position.set(x, y, z);
      pose.rotation.set(lean, turn, lean * 0.6, 'YXZ');
      pose.scale.setScalar(size * Math.max(0.001, spring(Math.min(1, (shown - i) / 2.5))));
      // The flowers of the finished times are always full.
      if (shown === beds[index].target && Number.isInteger(shown)) pose.scale.setScalar(size);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    mesh.count = last;
    mesh.instanceMatrix.needsUpdate = true;
    beds[index].shown = shown;
  }

  return {
    group,
    /** The number of flowers around one plant */
    setFlowers(index: number, count: number, now = false) {
      beds[index].target = count;
      if (now) plantTo(index, count);
    },
    grow(dt: number) {
      beds.forEach(({ shown, target }, i) => {
        if (shown === target) return;
        const step = Math.max(1.6, Math.abs(target - shown) * 0.5) * dt;
        plantTo(i, Math.abs(target - shown) <= step ? target : shown + Math.sign(target - shown) * step);
      });
    },
  };
}
