import * as THREE from 'three';
import type { PlantId } from '@/data/garden';
import { seededRandom } from '@/lib/paper-tear';
import { add, body, join, tube, type Point } from '../flight/build';
import { card, fit, surface, turned } from '../flight/surfaces';

/** The plants of the garden. Each one grows from 0 (a small shoot) to 1 (in full bloom). */

type Spot = [number, number, number];
const spot = ([x, y, z]: Spot) => new THREE.Vector3(x, y, z);
const clamp = (value: number) => Math.max(0, Math.min(1, value));
/** Go a little too far and come back, as a flower does when it opens. */
export const spring = (t: number) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;
const soft = (t: number) => t * t * (3 - 2 * t);

export interface Plant {
  group: THREE.Group;
  grow(amount: number): void;
  /** The wind moves the plant. */
  sway(time: number): void;
}

/** Collects the parts of a plant. Each part has its own time to grow. */
class Builder {
  readonly group = new THREE.Group();
  private readonly parts: { from: number; span: number; set: (t: number) => void }[] = [];

  /** A part that opens at one place */
  pop(item: THREE.Object3D, from: number, span = 0.12, parent: THREE.Object3D = this.group) {
    const size = item.scale.clone();
    parent.add(item);
    this.parts.push({ from, span, set: (t) => { item.visible = t > 0; item.scale.copy(size).multiplyScalar(Math.max(0.001, spring(t))); } });
    return item;
  }

  /** A stem that grows along its path */
  vine(shape: THREE.TubeGeometry, mat: THREE.Material, from: number, span: number, parent: THREE.Object3D = this.group) {
    const mesh = new THREE.Mesh(shape, mat);
    const total = shape.index?.count ?? 0;
    const ring = shape.parameters.radialSegments * 6;
    parent.add(mesh);
    this.parts.push({ from, span, set: (t) => { mesh.visible = t > 0; shape.setDrawRange(0, Math.ceil((total * soft(t)) / ring) * ring); } });
    return mesh;
  }

  move(from: number, span: number, set: (t: number) => void) {
    this.parts.push({ from, span, set });
  }

  finish(wind: number): Plant {
    const { group, parts } = this;
    const grow = (amount: number) => { for (const { from, span, set } of parts) set(clamp((amount - from) / span)); };
    grow(1);
    return {
      group,
      grow,
      sway(time) {
        group.rotation.z = (Math.sin(time * 0.8) + Math.sin(time * 1.37 + 1) * 0.5) * wind;
        group.rotation.x = Math.sin(time * 0.63 + 2) * wind * 0.6;
      },
    };
  }
}

/** A tube that gets thin toward its end */
export function taper(points: Spot[], thick: number, thin: number, steps = 40, sides = 12, lump?: (at: number, angle: number) => number) {
  const curve = new THREE.CatmullRomCurve3(points.map(spot));
  const shape = new THREE.TubeGeometry(curve, steps, 1, sides);
  const [place, uv] = [shape.getAttribute('position'), shape.getAttribute('uv')];
  const long = curve.getLength();
  const middle = new THREE.Vector3();
  for (let row = 0; row <= steps; row += 1) {
    curve.getPointAt(row / steps, middle);
    for (let n = 0; n <= sides; n += 1) {
      const i = row * (sides + 1) + n;
      const size = (thick + (thin - thick) * (row / steps)) * (lump?.(row / steps, (n / sides) * Math.PI * 2) ?? 1);
      place.setXYZ(i, middle.x + (place.getX(i) - middle.x) * size, middle.y + (place.getY(i) - middle.y) * size, middle.z + (place.getZ(i) - middle.z) * size);
      uv.setXY(i, (n / sides) * thick * 6.28, (row / steps) * long);
    }
  }
  shape.computeVertexNormals();
  return { shape, curve };
}

interface PetalLook {
  long: number;
  wide: number;
  /** The place of the widest part, from 0 to 1 */
  belly?: number;
  /** How far the end bends back */
  curl?: number;
  /** How far the sides bend up */
  cup?: number;
  wave?: number;
  colors: [base: string, middle: string, end: string];
  /** Darker lines along the petal */
  vein?: number;
  /** The number of parts along the petal */
  detail?: number;
}

/** A petal or a leaf. It starts at 0 and points up. The front side is +z. */
export function petal({ long, wide, belly = 0.55, curl = 0.2, cup = 0.15, wave = 0, colors, vein = 0.12, detail = 22 }: PetalLook) {
  const shape = new THREE.PlaneGeometry(1, 1, Math.max(2, Math.round(detail * 0.6)), detail).translate(0, 0.5, 0);
  const place = shape.getAttribute('position');
  const tints = colors.map((color) => new THREE.Color(color));
  const paintwork = new Float32Array(place.count * 3);
  const tint = new THREE.Color();
  const power = Math.log(0.5) / Math.log(belly);
  for (let i = 0; i < place.count; i += 1) {
    const [u, v] = [place.getX(i) * 2, place.getY(i)];
    const half = (wide / 2) * Math.sin(Math.PI * Math.min(0.999, v) ** power) ** 0.72 + wide * 0.03 * (1 - v);
    const x = u * half;
    place.setXYZ(i, x, v * long * (1 - curl * 0.12 * v), cup * u * u * half * 1.6 - curl * long * v ** 2.4 + Math.sin(v * 17 + u * 2) * wave * Math.abs(u) ** 2);
    if (v < 0.5) tint.copy(tints[0]).lerp(tints[1], v * 2); else tint.copy(tints[1]).lerp(tints[2], v * 2 - 1);
    const line = 1 - vein * (Math.exp(-((u * 9) ** 2)) + 0.5 * (0.5 + 0.5 * Math.cos(u * 19)) * (1 - v));
    paintwork.set([tint.r * line, tint.g * line, tint.b * line], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(paintwork, 3));
  shape.computeVertexNormals();
  return shape;
}

/** Draw thin veins for each pixel, so they stay sharp near the camera. `s` goes from side to side, and vUv.y goes to the end. */
const VEINS = {
  petal: `float across = s * 10.0 + sin(vUv.y * 8.0 + s * 5.0) * 0.3;
    diffuseColor.rgb *= 1.0 - thin(across, 0.2) * 0.13 * (1.0 - vUv.y * 0.55);`,
  leaf: `diffuseColor.rgb *= 1.0 + thin(vUv.y * 11.0 - abs(s) * 2.4, 0.16) * 0.2 * (1.0 - abs(s) * 0.7);
    diffuseColor.rgb *= 1.0 - thin(s * 13.0 + sin(vUv.y * 60.0) * 0.12, 0.3) * 0.06;
    diffuseColor.rgb *= 1.0 + 0.35 * exp(-pow(s * 24.0, 2.0));`,
};

function veined<T extends THREE.MeshStandardMaterial>(material: T, kind: keyof typeof VEINS): T {
  material.defines = { ...material.defines, USE_UV: '' };
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        // A thin line at each full number. Far from the camera, the lines go away, so they do not flicker.
        float thin(float place, float wide) {
          float soft = fwidth(place);
          float line = 1.0 - smoothstep(0.0, wide + soft, abs(fract(place) - 0.5) * 2.0);
          return line * (1.0 - smoothstep(0.35, 0.9, soft));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float s = (vUv.x - 0.5) * 2.0;
        ${VEINS[kind]}`);
  };
  material.customProgramCacheKey = () => `veined-${kind}`;
  return material;
}

const petalSkin = () => veined(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.52, sheen: 0.5, sheenRoughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.045 }), 'petal');
const leafSkin = () => veined(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.42, envMapIntensity: 0.7 }), 'leaf');
/** Leaves on a flat picture. Both sides get the same light, so no leaf is black. */
function leafCard(kind: 'mango' | 'avocado' | 'olive' | 'jasmine', vertexColors = false) {
  const material = card(kind) as THREE.MeshStandardMaterial;
  material.vertexColors = vertexColors;
  material.color.set('#dfe6c8');
  material.roughness = 0.6;
  // The edge of each leaf is smooth, not made of squares.
  material.alphaToCoverage = true;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      // The leaves at the side of a tree were white, because they reflected the sky too much.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.3; material.specularColorBlended *= 0.3; material.specularF90 = 0.08;');
  };
  material.customProgramCacheKey = () => `leaf-${vertexColors}`;
  return material;
}

const plain = (color: string, roughness = 0.55) => new THREE.MeshStandardMaterial({ color, roughness });

/** The first small leaves. They show before Mom plays the note. */
function shoot(builder: Builder, color = '#6fae4a') {
  const skin = leafSkin();
  const young = new THREE.Group();
  for (const side of [1, -1]) add(young, petal({ long: 0.3, wide: 0.15, curl: 0.4, cup: 0.3, colors: ['#a9cf74', color, '#8dc45f'] }), skin, [0, 0.12, 0], [0.5, side * 1.5, 0]).rotation.order = 'YXZ';
  add(young, taper([[0, -0.05, 0], [0.01, 0.07, 0], [0, 0.14, 0]], 0.02, 0.014, 6, 8).shape, plain('#8fbf62'));
  const item = join(young);
  builder.group.add(item);
  // The shoot becomes part of the larger plant.
  builder.move(0.04, 0.1, (t) => { item.visible = t < 1; item.scale.setScalar(1 - t * 0.7); });
}

function orchid(): Plant {
  const plant = new Builder();
  const [skin, green, stalk] = [petalSkin(), leafSkin(), plain('#5d7d3a')];
  const random = seededRandom(5);
  shoot(plant);
  for (let i = 0; i < 7; i += 1) {
    const leaf = new THREE.Mesh(petal({ long: 0.95 + (i % 3) * 0.16, wide: 0.36, belly: 0.62, curl: 0.62, cup: 0.42, colors: ['#5c7a34', '#31602c', '#4f8a3c'], vein: 0.25 }), green);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.set(-0.85 - (i % 2) * 0.22, i * 2.4 + 0.5, 0);
    plant.pop(leaf, 0.06 + i * 0.02, 0.16);
  }
  const flower = () => {
    const bloom = new THREE.Group();
    const white: PetalLook['colors'] = ['#e9a5c8', '#fbe4ef', '#ffffff'];
    for (const turn of [0, 2.2, -2.2]) add(bloom, petal({ long: 0.31, wide: 0.17, belly: 0.55, curl: 0.12, colors: white, vein: 0.16 }), skin, [0, 0, -0.012], [0, 0, turn]);
    for (const side of [1, -1]) add(bloom, petal({ long: 0.34, wide: 0.36, belly: 0.62, curl: 0.1, cup: 0.08, wave: 0.008, colors: white, vein: 0.2 }), skin, [0, 0, 0.006], [0.06, 0, side * 1.28]);
    // The colored lip in the middle
    add(bloom, petal({ long: 0.17, wide: 0.14, belly: 0.5, curl: -0.75, cup: 0.5, colors: ['#f2c22f', '#c0286d', '#e25b98'], vein: 0.3 }), skin, [0, -0.01, 0.02], [0.5, 0, Math.PI]);
    for (const side of [1, -1]) add(bloom, petal({ long: 0.1, wide: 0.09, curl: -0.5, cup: 0.6, colors: ['#f2c22f', '#b81f63', '#d8427f'] }), skin, [0, -0.01, 0.02], [0.75, 0, Math.PI + side * 0.95]);
    add(bloom, new THREE.SphereGeometry(0.026, 16, 12).scale(1, 1.2, 1.5), plain('#fff3f8'), [0, 0.012, 0.035]);
    return join(bloom);
  };
  const stems: [Spot[], number, number][] = [
    [[[0, 0, 0], [-0.12, 0.8, 0.04], [0.02, 1.62, 0.08], [0.42, 2.12, 0.16], [0.92, 2.1, 0.26], [1.18, 1.86, 0.3]], 9, 0.16],
    [[[0.02, 0, -0.04], [0.1, 0.7, 0], [-0.06, 1.3, 0.05], [-0.44, 1.66, 0.14], [-0.86, 1.6, 0.22]], 7, 0.24],
  ];
  for (const [points, count, from] of stems) {
    const { shape, curve } = taper(points, 0.026, 0.012, 60, 10);
    plant.vine(shape, stalk, from, 0.3);
    for (let i = 0; i < count; i += 1) {
      const at = 0.46 + (i / (count - 1)) * 0.52;
      const place = curve.getPointAt(at);
      const bud = i > count - 3;
      const item = new THREE.Group();
      item.position.copy(place);
      const side = i % 2 ? 1 : -1;
      const hang = new THREE.Vector3(side * 0.05, -0.12, 0.13);
      add(item, taper([[0, 0, 0], [side * 0.03, -0.03, 0.08], [hang.x, hang.y, hang.z]], 0.009, 0.007, 8, 6).shape, stalk);
      if (bud) add(item, new THREE.SphereGeometry(0.052, 18, 14).scale(0.85, 1.25, 0.85), plain('#dcb3c6'), [hang.x, hang.y - 0.03, hang.z]);
      else {
        const bloom = flower();
        bloom.position.copy(hang).setZ(hang.z + 0.02);
        bloom.rotation.set(0.12 + random() * 0.16, side * 0.24 + (random() - 0.5) * 0.3, (random() - 0.5) * 0.3);
        bloom.scale.setScalar(1.02 - i * 0.03);
        item.add(bloom);
      }
      plant.pop(item, 0.46 + (i / count) * 0.42, 0.13);
    }
  }
  return plant.finish(0.014);
}

function sunflower(): Plant {
  const plant = new Builder();
  const [skin, green, stalk] = [petalSkin(), leafSkin(), plain('#6c9440', 0.7)];
  const random = seededRandom(29);
  shoot(plant);
  const head = (size: number) => {
    const bloom = new THREE.Group();
    for (let ring = 0; ring < 3; ring += 1) {
      const count = 19 - ring * 2;
      for (let i = 0; i < count; i += 1) {
        const turn = new THREE.Group();
        turn.rotation.z = (i / count) * 6.283 + ring * 0.17 + (random() - 0.5) * 0.09;
        add(turn, petal({
          long: 0.4 - ring * 0.045, wide: 0.13, belly: 0.5, curl: 0.16 + random() * 0.22, cup: 0.28, colors: ['#d9780f', '#f7b415', '#ffd23a'], vein: 0.22, detail: 14,
        }), skin, [0, 0.26, ring * 0.014], [0.14 + ring * 0.2 + (random() - 0.5) * 0.16, 0, 0]);
        bloom.add(turn);
      }
    }
    add(bloom, new THREE.SphereGeometry(0.3, 40, 20).scale(1, 1, 0.24), plain('#3d2413', 0.95));
    // The seeds follow the spiral that real sunflowers have.
    const seeds = [plain('#2e1a0e', 0.9), plain('#6b3d17', 0.9), plain('#b5761f', 0.85)];
    for (let i = 0; i < 330; i += 1) {
      const far = Math.sqrt(i / 330);
      const angle = i * 2.39996;
      add(bloom, new THREE.ConeGeometry(0.012, 0.045, 5).rotateX(Math.PI / 2), seeds[far > 0.82 ? 2 : far > 0.5 || far < 0.16 ? 1 : 0], [Math.cos(angle) * far * 0.285, Math.sin(angle) * far * 0.285, 0.024 + Math.sqrt(1 - (far * 0.95) ** 2) * 0.066]);
    }
    for (let i = 0; i < 13; i += 1) {
      const turn = new THREE.Group();
      turn.rotation.z = (i / 13) * 6.283;
      add(turn, petal({ long: 0.3, wide: 0.13, belly: 0.35, curl: 0.3, colors: ['#5d8a37', '#6f9d42', '#93b95a'], detail: 11 }), green, [0, 0.2, -0.05], [-0.15, 0, 0]);
      bloom.add(turn);
    }
    add(bloom, new THREE.SphereGeometry(0.17, 24, 14).scale(1, 1, 0.6), stalk, [0, 0, -0.07]);
    bloom.scale.setScalar(size);
    const holder = new THREE.Group();
    holder.add(join(bloom));
    return holder;
  };
  const stems: { points: Spot[]; thick: number; from: number; size: number; turn: [number, number] }[] = [
    { points: [[0, 0, 0], [0.04, 0.8, 0], [-0.03, 1.55, 0], [0, 2.1, 0.03], [0, 2.24, 0.14]], thick: 0.055, from: 0.06, size: 1.16, turn: [0.02, 0] },
    { points: [[-0.12, 0, 0.1], [-0.3, 0.55, 0.12], [-0.5, 1.05, 0.14], [-0.56, 1.32, 0.18], [-0.57, 1.4, 0.26]], thick: 0.036, from: 0.2, size: 0.7, turn: [0.05, -0.28] },
    { points: [[0.14, 0, 0.06], [0.34, 0.5, 0.1], [0.54, 0.86, 0.14], [0.6, 1.05, 0.18], [0.61, 1.11, 0.25]], thick: 0.032, from: 0.28, size: 0.56, turn: [0.05, 0.32] },
  ];
  stems.forEach(({ points, thick, from, size, turn }, n) => {
    const { shape, curve } = taper(points, thick, thick * 0.72, 40, 12);
    plant.vine(shape, stalk, from, 0.4);
    const count = n ? 4 : 8;
    for (let i = 0; i < count; i += 1) {
      const at = 0.16 + (i / count) * 0.66;
      const leaf = new THREE.Group();
      const long = (0.58 - at * 0.22) * (n ? 0.72 : 1);
      add(leaf, taper([[0, 0, 0], [0, 0.07, 0.05], [0, 0.12, 0.13]], 0.012, 0.008, 6, 6).shape, stalk);
      add(leaf, petal({ long, wide: long * 0.82, belly: 0.34, curl: 0.34, cup: 0.16, wave: 0.012, colors: ['#5c8a36', '#3f7a33', '#73a848'], vein: 0.3 }), green, [0, 0.12, 0.13], [1.25, 0, 0]);
      leaf.position.copy(curve.getPointAt(at));
      leaf.rotation.y = i * 2.4 + n * 1.3 + 0.6;
      plant.pop(join(leaf), from + 0.08 + at * 0.34, 0.14);
    }
    const bloom = head(size);
    bloom.position.copy(curve.getPointAt(1));
    bloom.rotation.set(turn[0], turn[1], 0, 'YXZ');
    plant.pop(bloom, 0.54 + n * 0.12, 0.22);
    // The flower looks down at first. Then it lifts its face.
    plant.move(0.6 + n * 0.12, 0.26, (t) => { bloom.rotation.x = turn[0] + (1 - soft(t)) * 0.75; });
  });
  return plant.finish(0.01);
}

function lily(): Plant {
  const plant = new Builder();
  const [skin, green, stalk] = [petalSkin(), leafSkin(), plain('#5f8a3c')];
  const [white, thread, dust] = [['#d8e6a8', '#fffdf6', '#ffffff'] as PetalLook['colors'], plain('#dfeab8'), plain('#c4631d', 0.9)];
  shoot(plant);
  const flower = () => {
    const bloom = new THREE.Group();
    for (let i = 0; i < 6; i += 1) {
      const inner = i % 2 === 0;
      const turn = new THREE.Group();
      turn.rotation.y = (i / 6) * Math.PI * 2;
      add(turn, petal({ long: 0.72, wide: inner ? 0.27 : 0.19, belly: 0.6, curl: 0.5, cup: 0.32, wave: 0.006, colors: white, vein: 0.13 }), skin, [0, 0, inner ? 0.03 : 0.022], [0.62, 0, 0]).rotation.y = Math.PI;
      bloom.add(turn);
      const [x, z] = [Math.sin(i * 1.047 + 0.5), Math.cos(i * 1.047 + 0.5)];
      add(bloom, taper([[0, 0.05, 0], [x * 0.05, 0.3, z * 0.05], [x * 0.15, 0.5, z * 0.15]], 0.007, 0.005, 10, 6).shape, thread);
      add(bloom, new THREE.CapsuleGeometry(0.014, 0.075, 6, 12).rotateZ(1.2), dust, [x * 0.15, 0.51, z * 0.15], [0, i, 0]);
    }
    add(bloom, taper([[0, 0, 0], [0.01, 0.3, 0], [0.02, 0.58, 0]], 0.013, 0.01, 10, 8).shape, thread);
    add(bloom, new THREE.SphereGeometry(0.026, 14, 10).scale(1, 0.7, 1), plain('#8fb35a'), [0.02, 0.585, 0]);
    return join(bloom);
  };
  const stems: [Spot[], number, number, number][] = [
    [[[0, 0, 0], [0.03, 0.75, 0], [0.0, 1.55, 0.05], [0.05, 1.86, 0.12]], 0.08, 0.95, 0.3],
    [[[-0.1, 0, 0.08], [-0.24, 0.6, 0.1], [-0.42, 1.2, 0.16], [-0.52, 1.42, 0.24]], 0.16, 1.12, -0.8],
    [[[0.12, 0, 0.06], [0.28, 0.5, 0.1], [0.46, 0.98, 0.18], [0.58, 1.14, 0.28]], 0.22, 1.12, 0.95],
    [[[0.04, 0, -0.1], [0.2, 0.8, -0.16], [0.4, 1.56, -0.2], [0.5, 1.78, -0.16]], 0.28, 0.6, 0.6],
  ];
  stems.forEach(([points, from, tilt, face], n) => {
    const { shape, curve } = taper(points, 0.028, 0.017, 40, 10);
    plant.vine(shape, stalk, from, 0.34);
    for (let i = 0; i < 15; i += 1) {
      const at = 0.1 + (i / 15) * 0.8;
      const leaf = new THREE.Mesh(petal({ long: 0.5 - at * 0.2, wide: 0.075, belly: 0.4, curl: 0.55, cup: 0.4, colors: ['#4c7a33', '#3c7a36', '#77ab4c'], vein: 0.3 }), green);
      leaf.position.copy(curve.getPointAt(at));
      leaf.rotation.order = 'YXZ';
      leaf.rotation.set(-0.95, i * 2.4 + n, 0);
      plant.pop(leaf, from + 0.04 + at * 0.3, 0.12);
    }
    const bloom = flower();
    bloom.position.copy(curve.getPointAt(1));
    bloom.rotation.order = 'YXZ';
    bloom.rotation.set(tilt, face, 0);
    bloom.scale.setScalar(n === 3 ? 0.78 : 0.95);
    plant.pop(bloom, 0.52 + n * 0.11, 0.2);
  });
  return plant.finish(0.012);
}

interface TreeLook {
  seed: number;
  height: number;
  trunk: number;
  bark: string;
  crown: { wide: number; tall: number };
  leaf: THREE.Material;
  leafSize: number;
  clusters: number;
  /** 0 is a straight trunk. 1 is an old bent trunk. */
  bend: number;
  fruit: (random: () => number) => THREE.Object3D;
  fruits: number;
}

function tree(look: TreeLook): Builder {
  const plant = new Builder();
  const random = seededRandom(look.seed);
  const bark = surface('bark', look.bark, 1.6, { bumpScale: 3 });
  shoot(plant);
  const { height, trunk, crown, bend } = look;
  const middle = new THREE.Vector3(0.1 * bend, height - crown.tall * 0.52, 0);
  const twist = (at: number, angle: number) => 1 + bend * 0.22 * Math.sin(angle * 3 + at * 9) + 0.07 * Math.sin(angle * 7 + at * 5) + Math.max(0, 1 - at * 7) ** 2 * (0.7 + 0.35 * Math.sin(angle * 5));
  const main = taper([[0, -0.15, 0], [-0.13 * bend, height * 0.16, 0.05 * bend], [0.16 * bend, height * 0.33, -0.05], [-0.02, height * 0.5, 0], [0.1 * bend, height * 0.74, 0]], trunk, trunk * 0.42, 56, 26, twist);
  plant.vine(main.shape, bark, 0.06, 0.32);

  const tips: THREE.Vector3[] = [];
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    const at = 0.5 + (i / count) * 0.48;
    const from = main.curve.getPointAt(at);
    const [angle, lift] = [i * 2.4 + 0.4, 0.05 + (i / count) * 0.85];
    const end = new THREE.Vector3(Math.cos(angle) * crown.wide * 0.78 * Math.sqrt(1 - lift * lift * 0.8), (lift - 0.3) * crown.tall * 0.62, Math.sin(angle) * crown.wide * 0.78 * Math.sqrt(1 - lift * lift * 0.8)).add(middle);
    const half = from.clone().lerp(end, 0.5).add(new THREE.Vector3((random() - 0.5) * 0.4 * bend, 0.16 + random() * 0.16, (random() - 0.5) * 0.4 * bend));
    const branch = taper([from.toArray(), half.toArray(), end.toArray()], trunk * 0.38, trunk * 0.12, 22, 10);
    plant.vine(branch.shape, bark, 0.24 + i * 0.015, 0.18);
    tips.push(end);
    for (let n = 0; n < 3; n += 1) {
      const start = branch.curve.getPointAt(0.45 + n * 0.2);
      const way = start.clone().sub(middle).setY(0).normalize().multiplyScalar(0.34 + random() * 0.3).add(new THREE.Vector3((random() - 0.5) * 0.7, 0.05 + random() * 0.46, (random() - 0.5) * 0.7));
      const twig = taper([start.toArray(), start.clone().addScaledVector(way, 0.5).add(new THREE.Vector3(0, 0.05, 0)).toArray(), start.clone().add(way).toArray()], trunk * 0.13, trunk * 0.05, 10, 6);
      plant.vine(twig.shape, bark, 0.36 + i * 0.012, 0.12);
      tips.push(start.clone().add(way));
    }
  }

  // The leaves open in small groups from the inside to the outside.
  const chunks = Array.from({ length: 14 }, () => new THREE.Group());
  for (let i = 0; i < look.clusters; i += 1) {
    const chunk = chunks[i % chunks.length];
    const near = tips[Math.floor(random() * tips.length)];
    const place = i % 2 ? near.clone() : middle.clone().add(new THREE.Vector3().setFromSphericalCoords(1, Math.acos(1 - random() * 1.45), random() * 6.283).multiply(new THREE.Vector3(crown.wide * 0.86, crown.tall * 0.47, crown.wide * 0.86)));
    place.add(new THREE.Vector3((random() - 0.5) * 0.3, (random() - 0.5) * 0.26, (random() - 0.5) * 0.3));
    const out = place.clone().sub(middle);
    for (let n = 0; n < 3; n += 1) {
      const size = look.leafSize * (0.75 + random() * 0.5);
      const leaf = new THREE.PlaneGeometry(size, size, 2, 4).translate(0, size * 0.5, 0);
      const flat = leaf.getAttribute('position');
      for (let k = 0; k < flat.count; k += 1) flat.setZ(k, -((flat.getY(k) / size) ** 2) * size * 0.28);
      leaf.applyMatrix4(new THREE.Matrix4().compose(place, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45 + random() * 1.55, Math.atan2(out.x, out.z) + (n - 1) * 1.1 + random() * 0.6, (random() - 0.5) * 0.6, 'YXZ')), new THREE.Vector3(1, 1, 1)));
      // The light follows the round shape of the tree, so the leaves look soft.
      const normal = leaf.getAttribute('normal');
      for (let k = 0; k < normal.count; k += 1) {
        const way = new THREE.Vector3(flat.getX(k), flat.getY(k), flat.getZ(k)).sub(middle).normalize().add(new THREE.Vector3(0, 0.35, 0)).normalize();
        normal.setXYZ(k, way.x, way.y, way.z);
      }
      // The inner leaves are darker. Each group has its own green.
      const depth = clamp(out.length() / (crown.wide * 0.9));
      const [shade, warm] = [(0.42 + depth * 0.62) * (0.86 + random() * 0.24), 0.92 + random() * 0.16];
      leaf.setAttribute('color', new THREE.BufferAttribute(new Float32Array(flat.count * 3).map((_, k) => shade * [warm, 1, 0.9][k % 3]), 3));
      add(chunk, leaf, look.leaf);
    }
  }
  chunks.forEach((chunk, i) => {
    const item = join(chunk);
    // Each group opens from the middle of the crown.
    const holder = new THREE.Group();
    holder.position.copy(middle);
    item.position.copy(middle).negate();
    holder.add(item);
    plant.pop(holder, 0.42 + i * 0.024, 0.2);
  });

  for (let i = 0; i < look.fruits; i += 1) {
    const [angle, lift] = [i * 2.4 + 0.9, -0.62 + (i / look.fruits) * 0.95];
    const wide = Math.sqrt(1 - lift * lift) * crown.wide * 0.98;
    const item = new THREE.Group();
    item.position.set(middle.x + Math.cos(angle) * wide, middle.y + lift * crown.tall * 0.5, middle.z + Math.sin(angle) * wide);
    add(item, taper([[0, 0.16, 0], [0.01, 0.06, 0], [0, 0, 0]], 0.009, 0.007, 6, 6).shape, plain('#7c7a45'));
    item.add(look.fruit(random));
    plant.pop(join(item), 0.8 + (i / look.fruits) * 0.1, 0.1);
  }
  return plant;
}

/** Color a round fruit from its top to its end. */
function blush(shape: THREE.BufferGeometry, colors: string[], side = 0) {
  const place = shape.getAttribute('position');
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox ?? new THREE.Box3();
  const tints = colors.map((color) => new THREE.Color(color));
  const data = new Float32Array(place.count * 3);
  for (let i = 0; i < place.count; i += 1) {
    const at = clamp((max.y - place.getY(i)) / (max.y - min.y) + side * place.getX(i) * 3) * (tints.length - 1.001);
    const tint = tints[Math.floor(at)].clone().lerp(tints[Math.floor(at) + 1], at % 1);
    data.set([tint.r, tint.g, tint.b], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return shape;
}

const PEAR: Point[] = [[0.001, 0], [0.028, -0.008], [0.05, -0.04], [0.066, -0.09], [0.088, -0.15], [0.105, -0.21], [0.1, -0.262], [0.072, -0.298], [0.036, -0.314], [0.001, -0.318]];

function avocado(): Plant {
  const skin = surface('leather', '#55783a', 0.35, { roughness: 0.5, bumpScale: 3 });
  const pear = () => new THREE.SplineCurve(PEAR.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(28).map(({ x, y }): Point => [x, y]);
  const plant = tree({
    seed: 21, height: 3.5, trunk: 0.17, bark: '#8a7157', crown: { wide: 1.28, tall: 2.3 }, leaf: leafCard('avocado', true), leafSize: 0.62, clusters: 190, bend: 0.35, fruits: 13,
    fruit: () => add(new THREE.Group(), turned(pear(), 30), skin),
  });
  // One avocado is open on the grass.
  const half = new THREE.Group();
  const outline = new THREE.Shape([...pear().map(([x, y]) => new THREE.Vector2(x, y)), ...pear().reverse().map(([x, y]) => new THREE.Vector2(-x, y))]);
  const face = new THREE.ShapeGeometry(outline, 1);
  add(half, new THREE.LatheGeometry(pear().map(([x, y]) => new THREE.Vector2(x, y)), 24, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#41612c', roughness: 0.5, side: THREE.DoubleSide }));
  add(half, face, plain('#b9c95f', 0.42), [0, 0, 0.001]);
  add(half, face.clone().scale(0.84, 0.9, 1), plain('#eee9a6', 0.42), [0, -0.017, 0.003]);
  add(half, new THREE.SphereGeometry(0.052, 28, 20), plain('#7a4522', 0.35), [0, -0.205, 0.008]);
  const lying = join(half);
  lying.position.set(0.62, 0.36, 1.05);
  lying.rotation.set(-0.62, -0.1, 0.35);
  lying.scale.setScalar(1.5);
  plant.pop(lying, 0.9, 0.1);
  return plant.finish(0.006);
}

function mango(): Plant {
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const fruit = (random: () => number) => {
    const shape = new THREE.SphereGeometry(0.125, 30, 22);
    const place = shape.getAttribute('position');
    for (let i = 0; i < place.count; i += 1) {
      const y = place.getY(i) / 0.125;
      place.setXYZ(i, place.getX(i) * (1 - y * 0.1) + (1 - y * y) * 0.018, place.getY(i) * 1.34 - 0.165, place.getZ(i) * 0.86);
    }
    shape.computeVertexNormals();
    return add(new THREE.Group(), blush(shape, ['#7f9c36', '#d9493a', '#f08a2c', '#f7c23e'], random() * 0.5), skin, [0, 0, 0], [0, random() * 6.28, 0]);
  };
  return tree({ seed: 8, height: 3.9, trunk: 0.2, bark: '#6f5a47', crown: { wide: 1.55, tall: 2.5 }, leaf: leafCard('mango', true), leafSize: 0.72, clusters: 210, bend: 0.25, fruits: 17, fruit }).finish(0.005);
}

function olive(): Plant {
  const skins = [plain('#59632f', 0.35), plain('#3d2f40', 0.3), plain('#7b8440', 0.35)];
  const fruit = (random: () => number) => {
    const bunch = new THREE.Group();
    for (let i = 0; i < 6; i += 1) add(bunch, new THREE.SphereGeometry(0.036, 18, 14).scale(0.82, 1.15, 0.82), skins[Math.floor(random() * 3)], [(random() - 0.5) * 0.15, -random() * 0.13, (random() - 0.5) * 0.15]);
    return bunch;
  };
  return tree({ seed: 33, height: 3, trunk: 0.3, bark: '#9a8d7c', crown: { wide: 1.45, tall: 1.75 }, leaf: leafCard('olive', true), leafSize: 0.52, clusters: 210, bend: 1, fruits: 24, fruit }).finish(0.007);
}

/** A cactus that holds a roll of toilet paper. It is an old family joke. */
function cactus(): Plant {
  const plant = new Builder();
  // Turn the cactus a little, so the side of the roll shows.
  plant.group.rotation.y = 0.5;
  const random = seededRandom(3);
  shoot(plant);
  const [skin, spine, wool] = [
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), plain('#f3ead0', 0.5), plain('#e9e2c4', 0.9),
  ];
  const RIBS = 13;
  const column = (points: Spot[], thick: number) => {
    const part = new THREE.Group();
    const round = (at: number) => Math.sqrt(Math.max(0.0004, 1 - (Math.max(0, at - 0.86) / 0.14) ** 2)) * (0.9 + 0.1 * Math.min(1, at * 9));
    const { shape, curve } = taper(points, thick, thick * 0.94, 70, RIBS * 8, (at, angle) => round(at) * (1 + 0.115 * (Math.abs(Math.cos((angle * RIBS) / 2)) ** 0.7 * 2 - 1)));
    const [place, count] = [shape.getAttribute('position'), RIBS * 8 + 1];
    const [deep, light] = [new THREE.Color('#2c5a35'), new THREE.Color('#6fa057')];
    const colors = new Float32Array(place.count * 3);
    const normals = shape.getAttribute('normal');
    const dots = new THREE.Group();
    for (let i = 0; i < place.count; i += 1) {
      const ridge = Math.abs(Math.cos((((i % count) / (count - 1)) * Math.PI * 2 * RIBS) / 2));
      const tint = deep.clone().lerp(light, ridge ** 1.6);
      colors.set([tint.r, tint.g, tint.b], i * 3);
      const row = Math.floor(i / count);
      if ((i % count) % 8 === 0 && i % count < count - 1 && row % 5 === 2 && row < 68) {
        const [at, out] = [new THREE.Vector3().fromBufferAttribute(place, i), new THREE.Vector3().fromBufferAttribute(normals, i)];
        add(dots, new THREE.SphereGeometry(0.014, 5, 4), wool, at.toArray());
        for (let n = 0; n < 4; n += 1) {
          const way = out.clone().add(new THREE.Vector3((random() - 0.5) * 1.5, (random() - 0.5) * 1.5, (random() - 0.5) * 1.5)).normalize();
          const needle = add(dots, new THREE.ConeGeometry(0.0045, 0.12, 4, 1, true).translate(0, 0.06, 0), spine, at.toArray());
          needle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
        }
      }
    }
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    add(part, shape, skin);
    part.add(...dots.children);
    return { part: join(part), curve };
  };
  const flower = () => {
    const bloom = new THREE.Group();
    const pink = petalSkin();
    for (let ring = 0; ring < 3; ring += 1) for (let i = 0; i < 9; i += 1) {
      const turn = new THREE.Group();
      turn.rotation.y = (i / 9) * 6.283 + ring * 0.35;
      add(turn, petal({ long: 0.2 - ring * 0.03, wide: 0.075, belly: 0.62, curl: 0.35, cup: 0.3, colors: ['#ffd9a0', '#ee4f8b', '#ff8fb8'], detail: 12 }), pink, [0, 0, 0], [0.95 - ring * 0.3, Math.PI, 0]);
      bloom.add(turn);
    }
    add(bloom, new THREE.SphereGeometry(0.03, 16, 12), plain('#f7cf4a'), [0, 0.045, 0]);
    return join(bloom);
  };

  const body_ = column([[0, -0.1, 0], [0.01, 0.8, 0], [0, 1.6, 0], [0.01, 2.35, 0]], 0.3);
  plant.group.add(body_.part);
  plant.move(0.06, 0.36, (t) => {
    body_.part.visible = t > 0;
    body_.part.scale.set(0.45 + 0.55 * soft(t), Math.max(0.001, soft(t)), 0.45 + 0.55 * soft(t));
  });
  const arms: [Spot[], Spot, number][] = [
    [[[0, 0, 0], [0.42, 0.03, 0.04], [0.78, 0.05, 0.05], [0.97, 0.22, 0.05], [1.0, 0.56, 0.05], [1.0, 0.98, 0.05]], [0.2, 0.95, 0.02], 0.36],
    [[[0, 0, 0], [-0.3, 0.02, 0.02], [-0.48, 0.18, 0.03], [-0.51, 0.45, 0.03], [-0.5, 0.72, 0.03]], [-0.2, 1.25, 0.02], 0.44],
  ];
  for (const [points, place, from] of arms) {
    const { part } = column(points, 0.17);
    part.position.set(...place);
    plant.pop(part, from, 0.2);
  }
  for (const [x, y, z, from] of [[0.01, 2.36, 0.02, 0.6], [-0.7, 1.98, 0.05, 0.66], [0.15, 2.3, 0.14, 0.7], [-0.14, 2.31, 0.1, 0.73]]) {
    const bloom = flower();
    bloom.position.set(x, y, z);
    bloom.rotation.set(z * 4, 0, -x * 0.7);
    plant.pop(bloom, from, 0.12);
  }

  // The roll hangs on the right arm. The paper rolls out at the end.
  const bumps = surface('leather', '#ffffff', 0.5).bumpMap;
  const paper = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, bumpMap: bumps, bumpScale: 0.7 });
  const roll = new THREE.Group();
  const core = new THREE.Group();
  add(core, turned([[0.2, -0.2], [0.37, -0.2], [0.378, -0.19], [0.378, 0.19], [0.37, 0.2], [0.2, 0.2]], 64), paper);
  for (let i = 0; i < 6; i += 1) for (const y of [0.2015, -0.2015]) add(core, new THREE.TorusGeometry(0.226 + i * 0.025, 0.0022, 4, 56).rotateX(Math.PI / 2), plain('#d6d6d1', 0.9), [0, y, 0]);
  add(core, new THREE.CylinderGeometry(0.202, 0.202, 0.404, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#b98f60', roughness: 0.9, side: THREE.DoubleSide }));
  core.rotation.z = Math.PI / 2;
  roll.add(join(core));
  const sheet = new THREE.Group();
  const LONG = 0.86;
  const sheetShape = new THREE.PlaneGeometry(0.39, LONG, 1, 30).translate(0, -LONG / 2, 0);
  const sheetPlace = sheetShape.getAttribute('position');
  for (let i = 0; i < sheetPlace.count; i += 1) sheetPlace.setZ(i, Math.sin(sheetPlace.getY(i) * 5.2) * 0.035);
  sheetShape.computeVertexNormals();
  add(sheet, sheetShape, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, side: THREE.DoubleSide }));
  for (const y of [-0.3, -0.6]) for (let i = 0; i < 13; i += 1) add(sheet, new THREE.BoxGeometry(0.016, 0.005, 0.004), plain('#c4c4be'), [(i - 6) * 0.029, y, Math.sin(y * 5.2) * 0.035 + 0.003]);
  const hanging = join(sheet);
  hanging.position.set(0, 0, 0.38);
  roll.add(hanging);
  roll.position.set(0.72, 0.99, 0.07);
  plant.pop(roll, 0.76, 0.12);
  plant.move(0.86, 0.14, (t) => {
    hanging.visible = t > 0;
    hanging.scale.y = Math.max(0.001, soft(t));
    roll.children[0].rotation.x = soft(t) * 3.2;
  });
  // Small stones
  const stone = surface('rock', '#b39b80', 0.9);
  for (let i = 0; i < 9; i += 1) add(plant.group, new THREE.IcosahedronGeometry(0.06 + random() * 0.09, 3).scale(1.2, 0.65, 1), stone, [Math.cos(i * 2.4) * (0.45 + random() * 0.4), 0.02, Math.sin(i * 2.4) * (0.45 + random() * 0.4)], [0, i, 0]);
  return plant.finish(0.004);
}

/** Jasmine in an old milk can */
function jasmine(): Plant {
  const plant = new Builder();
  const random = seededRandom(14);
  const can = new THREE.Group();
  const [metal, dark] = [new THREE.MeshStandardMaterial({ color: '#cdd3d6', roughness: 0.36, metalness: 0.78, envMapIntensity: 1.3 }), new THREE.MeshStandardMaterial({ color: '#6d7479', roughness: 0.45, metalness: 0.7 })];
  add(can, turned([[0.001, 0.02], [0.4, 0.02], [0.43, 0.05], [0.43, 0.1], [0.41, 0.12], [0.42, 0.86], [0.4, 0.95], [0.3, 1.12], [0.235, 1.2], [0.235, 1.36], [0.3, 1.42], [0.305, 1.45], [0.28, 1.455], [0.21, 1.38]], 72), metal);
  for (const [y, size] of [[0.1, 0.43], [0.84, 0.425], [1.21, 0.24], [1.45, 0.295]]) add(can, new THREE.TorusGeometry(size, 0.016, 12, 72).rotateX(Math.PI / 2), dark, [0, y, 0]);
  for (const side of [1, -1]) add(can, new THREE.TorusGeometry(0.105, 0.02, 12, 36, Math.PI * 1.15), dark, [side * 0.34, 1.12, 0], [0, 0, side > 0 ? -1.5 : 1.72]);
  add(can, new THREE.CircleGeometry(0.23, 40).rotateX(-Math.PI / 2), plain('#3b2b1e', 1), [0, 1.38, 0]);
  // A little cold milk ran down the side.
  const milk = new THREE.MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.18, clearcoat: 0.6 });
  add(can, body([[-0.04, 0.02], [0, 0.034], [0.2, 0.02], [0.42, 0.03], [0.47, 0]], { sides: 20 }).rotateX(Math.PI / 2), milk, [0.12, 0.86, 0.405], [0.02, 0, 0]);
  add(can, fit(new THREE.SphereGeometry(0.2, 36, 16)).scale(1.25, 0.09, 0.8), milk, [0.24, 0.03, 0.56]);
  // The lid leans on the can.
  add(can, turned([[0.001, 0.09], [0.12, 0.085], [0.25, 0.05], [0.29, 0.04], [0.3, 0], [0.27, -0.01], [0.001, 0.02]], 56), metal, [-0.58, 0.29, 0.22], [0.25, 0.4, 1.12]);
  add(can, tube(0.03, 0.03, 0.16, 16), dark, [-0.685, 0.335, 0.2], [0, 1.3, 0]);
  const pot = join(can);
  plant.group.add(pot);

  const young = new Builder();
  shoot(young);
  young.group.position.y = 1.38;
  plant.group.add(young.group);
  const first = young.finish(0);
  plant.move(0, 1, (t) => first.grow(t));

  const [stalk, leaf] = [plain('#69783f'), leafCard('jasmine')];
  const [white, yellow, blush_] = [petalSkin(), plain('#f4d265'), plain('#eab9c4')];
  const star = (() => {
    const bloom = new THREE.Group();
    for (let i = 0; i < 5; i += 1) add(bloom, petal({ long: 0.098, wide: 0.05, belly: 0.52, curl: 0.18, cup: 0.12, colors: ['#fff4d8', '#ffffff', '#ffffff'], vein: 0.05, detail: 8 }), white, [0, 0, 0], [0, 0, (i / 5) * 6.283]);
    add(bloom, new THREE.SphereGeometry(0.009, 6, 5), yellow, [0, 0, 0.006]);
    add(bloom, new THREE.CylinderGeometry(0.006, 0.008, 0.09, 5).rotateX(Math.PI / 2), blush_, [0, 0, -0.045]);
    return join(bloom);
  })();
  for (let i = 0; i < 13; i += 1) {
    const angle = i * 2.4;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const [reach, up] = [0.45 + random() * 0.4, 0.4 + random() * 0.55 + (i < 4 ? 0.35 : 0)];
    const fall = i < 4 ? 0.1 : 0.75 + random() * 0.7;
    const { shape, curve } = taper([[x * 0.08, 1.36, z * 0.08], [x * 0.2, 1.36 + up * 0.75, z * 0.2], [x * reach * 0.8, 1.38 + up, z * reach * 0.8], [x * reach * 1.2, 1.38 + up - fall * 0.5, z * reach * 1.2], [x * reach * 1.28, 1.38 + up - fall, z * reach * 1.28]], 0.014, 0.006, 44, 7);
    const from = 0.08 + i * 0.018;
    plant.vine(shape, stalk, from, 0.34);
    const [low, high] = [new THREE.Group(), new THREE.Group()];
    for (let n = 0; n < 15; n += 1) {
      const at = 0.2 + (n / 15) * 0.8;
      const place = curve.getPointAt(at);
      for (let k = 0; k < 2; k += 1) {
        const size = 0.26 + random() * 0.14;
        add(at < 0.6 ? low : high, new THREE.PlaneGeometry(size, size, 1, 3).translate(0, size / 2, 0), leaf, place.toArray(), [0.7 + random() * 1.3, angle + (k ? 1.4 : -1.2) + random(), 0]).rotation.order = 'YXZ';
      }
    }
    plant.pop(join(low), from + 0.16, 0.16);
    plant.pop(join(high), from + 0.28, 0.16);
    // The flowers open in groups of two.
    let pair = new THREE.Group();
    for (let n = 0; n < 6; n += 1) {
      const bloom = star.clone();
      bloom.position.copy(curve.getPointAt(0.42 + n * 0.11)).add(new THREE.Vector3(x * 0.08 + (random() - 0.5) * 0.14, 0.05 + random() * 0.07, z * 0.08 + (random() - 0.5) * 0.14));
      bloom.rotation.set((random() - 0.6) * 0.7, Math.atan2(x, z) * 0.55 + (random() - 0.5) * 0.7, random() * 6, 'YXZ');
      bloom.scale.setScalar(1.05 + random() * 0.5);
      pair.add(bloom);
      if (n % 2 === 0) continue;
      const holder = new THREE.Group();
      const center = pair.children[0].position.clone();
      const opened = join(pair);
      opened.position.copy(center).negate();
      holder.position.copy(center);
      holder.add(opened);
      plant.pop(holder, 0.56 + (((n * 13 + i * 7) % 78) / 78) * 0.36, 0.08);
      pair = new THREE.Group();
    }
  }
  return plant.finish(0.004);
}

const PLANTS: Record<PlantId, () => Plant> = { orchid, sunflower, lily, avocado, olive, cactus, mango, jasmine };
export const createPlant = (id: PlantId) => PLANTS[id]();
