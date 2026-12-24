import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '@/lib/paper-tear';

/** Tools that build models from simple shapes. */

/** Safari draws soft shadows as one dark area, so Apple devices use the simple type. */
export const shadowType = () => (navigator.vendor.startsWith('Apple') ? THREE.BasicShadowMap : THREE.PCFShadowMap);

export type Point = [number, number];

export function add(group: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  group.add(mesh);
  return mesh;
}

export const mirror = (points: Point[]): Point[] => points.map(([x, z]) => [-x, z] as Point).reverse();

/** A wing with a round edge. The points are on the x and z axes. */
export function plate(points: Point[], thickness: number, edge = Math.min(0.09, thickness * 0.9)) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  const depth = thickness * 0.3;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: (thickness - depth) / 2, bevelSize: edge, bevelOffset: -edge, bevelSegments: 3,
  });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, depth / 2, 0);
  return geometry;
}

/** An upright fin. The points are on the z and y axes. */
export function fin(points: Point[], thickness: number) {
  const geometry = plate(points.map(([z, y]) => [y, z] as Point), thickness);
  geometry.rotateZ(Math.PI / 2);
  return geometry;
}

/** A smooth body along the z axis. Each point is [z, radius]. A `slice` makes only a part of the skin. */
export function body(profile: Point[], options: { flat?: number; sides?: number; sharp?: boolean; slice?: [number, number]; grow?: number } = {}) {
  const { flat = 1, sides = 48, sharp = false, slice, grow = 0 } = options;
  let points = profile.map(([z, radius]) => new THREE.Vector2(Math.max(radius + grow, 0.001), z));
  if (!sharp) {
    const curve = new THREE.CatmullRomCurve3(points.map(({ x, y }) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
    points = curve.getPoints(profile.length * 9).map(({ x, y }) => new THREE.Vector2(Math.max(x, 0.001), y));
  }
  const geometry = new THREE.LatheGeometry(points, sides, slice?.[0] ?? 0, slice?.[1] ?? Math.PI * 2);
  const reach = Math.max(...profile.map(([, radius]) => radius));
  sizeTexture(geometry, Math.PI * 2 * reach * ((slice?.[1] ?? Math.PI * 2) / (Math.PI * 2)), profile[profile.length - 1][0] - profile[0][0]);
  geometry.rotateX(Math.PI / 2);
  geometry.scale(1, flat, 1);
  geometry.computeVertexNormals();
  if (!slice) joinSeam(geometry, points.length, sides);
  return geometry;
}

/** Give every shape the same texture size, so the panels match across the ship. */
function sizeTexture(geometry: THREE.BufferGeometry, across: number, along: number) {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * across, uv.getY(i) * along);
}

/** Make the first and the last row of a full body share one direction, so no line shows. */
function joinSeam(geometry: THREE.BufferGeometry, rows: number, sides: number) {
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < rows; i += 1) {
    const last = sides * rows + i;
    const sum = new THREE.Vector3(normal.getX(i) + normal.getX(last), normal.getY(i) + normal.getY(last), normal.getZ(i) + normal.getZ(last)).normalize();
    normal.setXYZ(i, sum.x, sum.y, sum.z);
    normal.setXYZ(last, sum.x, sum.y, sum.z);
  }
}

export function tube(front: number, back: number, length: number, sides = 32, open = false) {
  const geometry = new THREE.CylinderGeometry(back, front, length, sides, 1, open);
  sizeTexture(geometry, Math.PI * 2 * Math.max(front, back), length);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

/** A box with small round edges. */
export function block(width: number, height: number, length: number, edge = 0.05) {
  const [w, h] = [width / 2 - edge, height / 2 - edge];
  const shape = new THREE.Shape([new THREE.Vector2(-w, -h), new THREE.Vector2(w, -h), new THREE.Vector2(w, h), new THREE.Vector2(-w, h)]);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: length - edge * 2, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: 2 });
  geometry.translate(0, 0, -length / 2 + edge);
  return geometry;
}

interface PanelImages {
  color: HTMLCanvasElement;
  /** Height of the surface. Dark lines are grooves. */
  height: HTMLCanvasElement;
  /** Green holds the roughness and blue holds the bare metal. */
  rough: HTMLCanvasElement;
}

let panelImages: PanelImages | null = null;

/** Panel lines, rivets, paint shades and wear. The color of the material goes on top. */
function getPanelImages(): PanelImages {
  if (panelImages) return panelImages;
  const size = 2048;
  const [color, height, rough] = [0, 1, 2].map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    return canvas;
  });
  panelImages = { color, height, rough };
  const [c, h, r] = [color.getContext('2d'), height.getContext('2d'), rough.getContext('2d')];
  if (!c || !h || !r) return panelImages;
  const random = seededRandom(77);
  c.fillStyle = '#e6e6e6';
  h.fillStyle = '#b0b0b0';
  r.fillStyle = 'rgb(0, 205, 26)';
  for (const ctx of [c, h, r]) ctx.fillRect(0, 0, size, size);

  const chips: [number, number, number, number][] = [];
  const split = (x: number, y: number, w: number, tall: number, depth: number) => {
    if (depth === 0 || (depth < 3 && random() < 0.22)) {
      const shade = random() < 0.12 ? 168 + Math.floor(random() * 24) : 208 + Math.floor(random() * 44);
      c.fillStyle = `rgb(${shade}, ${shade}, ${shade + 2})`;
      c.fillRect(x, y, w, tall);
      // Dirt collects along the edges of a panel.
      const dirt = c.createLinearGradient(x, y, x, y + tall);
      dirt.addColorStop(0, 'rgba(26, 30, 34, 0.26)');
      dirt.addColorStop(0.16, 'rgba(26, 30, 34, 0)');
      dirt.addColorStop(0.88, 'rgba(26, 30, 34, 0)');
      dirt.addColorStop(1, 'rgba(26, 30, 34, 0.18)');
      c.fillStyle = dirt;
      c.fillRect(x, y, w, tall);
      c.strokeStyle = 'rgba(14, 18, 22, 0.85)';
      c.lineWidth = 3;
      c.strokeRect(x, y, w, tall);
      // The paint chips away along the edges and shows bare metal.
      for (let i = 0; i < 7; i += 1) {
        if (random() > 0.45) continue;
        const flat = random() > 0.5;
        const [cx, cy] = flat ? [x + random() * w, random() > 0.5 ? y + 3 : y + tall - 6] : [random() > 0.5 ? x + 3 : x + w - 6, y + random() * tall];
        const [cw, ch] = flat ? [4 + random() * 26, 2 + random() * 3] : [2 + random() * 3, 4 + random() * 26];
        c.fillStyle = 'rgba(255, 255, 255, 0.85)';
        c.fillRect(cx, cy, cw, ch);
        chips.push([cx, cy, cw, ch]);
      }
      h.strokeStyle = '#1c1c1c';
      h.lineWidth = 5;
      h.strokeRect(x, y, w, tall);
      r.fillStyle = `rgb(0, ${186 + Math.floor(random() * 50)}, ${14 + Math.floor(random() * 26)})`;
      r.fillRect(x, y, w, tall);
      for (let px = x + 14; px < x + w - 8; px += 22) {
        for (const py of [y + 12, y + tall - 14]) {
          c.fillStyle = 'rgba(20, 24, 28, 0.5)';
          c.fillRect(px, py, 3, 3);
          h.fillStyle = '#e8e8e8';
          h.fillRect(px, py, 3, 3);
        }
      }
      if (w > 150 && tall > 120 && random() < 0.4) {
        c.fillStyle = 'rgba(24, 28, 32, 0.6)';
        for (let i = 0; i < 4; i += 1) c.fillRect(x + w * 0.3, y + tall * 0.35 + i * 11, w * 0.4, 5);
        h.fillStyle = '#303030';
        for (let i = 0; i < 4; i += 1) h.fillRect(x + w * 0.3, y + tall * 0.35 + i * 11, w * 0.4, 5);
      }
      return;
    }
    const at = 0.3 + random() * 0.4;
    if (w > tall) { split(x, y, w * at, tall, depth - 1); split(x + w * at, y, w * (1 - at), tall, depth - 1); }
    else { split(x, y, w, tall * at, depth - 1); split(x, y + tall * at, w, tall * (1 - at), depth - 1); }
  };
  split(0, 0, size, size, 7);
  r.fillStyle = 'rgb(0, 92, 235)';
  for (const [x, y, w, tall] of chips) r.fillRect(x, y, w, tall);
  // Scuffs
  for (let i = 0; i < 260; i += 1) {
    c.strokeStyle = `rgba(${random() > 0.5 ? '255, 255, 255' : '24, 28, 32'}, ${0.08 + random() * 0.2})`;
    c.lineWidth = 1 + random() * 1.5;
    c.beginPath();
    const [x, y, angle, length] = [random() * size, random() * size, random() * 0.7 + 1.2, 20 + random() * 110];
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    c.stroke();
  }
  // Long marks from air and fuel
  for (let i = 0; i < 420; i += 1) {
    const [x, y, length] = [random() * size, random() * size, 40 + random() * 320];
    const mark = c.createLinearGradient(x, y, x, y + length);
    mark.addColorStop(0, `rgba(30, 32, 34, ${random() * 0.2})`);
    mark.addColorStop(1, 'rgba(30, 32, 34, 0)');
    c.fillStyle = mark;
    c.fillRect(x, y, 2 + random() * 9, length);
  }
  return panelImages;
}

const plainPaints = new Map<string, THREE.MeshStandardMaterial>();

/** Painted metal with panel lines. */
export function paint(color: string, options: THREE.MeshStandardMaterialParameters & { panels?: number; soot?: number } = {}): THREE.MeshStandardMaterial {
  const { panels = 0.42, soot = 0, ...rest } = options;
  // Small parts share one plain paint, so the phone draws them together.
  if (panels === 0 && !soot && !Object.keys(rest).length) {
    const known = plainPaints.get(color) ?? new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.1, envMapIntensity: 0.7 });
    plainPaints.set(color, known);
    return known;
  }
  // Military paint is matte.
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.1, envMapIntensity: 0.7, ...rest });
  if (panels) {
    const images = getPanelImages();
    const texture = (image: HTMLCanvasElement) => {
      const map = new THREE.CanvasTexture(image);
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(panels, panels);
      map.anisotropy = 16;
      return map;
    };
    material.map = texture(images.color);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.bumpMap = texture(images.height);
    material.bumpScale = 1.1;
    material.roughnessMap = texture(images.rough);
    material.metalnessMap = material.roughnessMap;
    material.roughness = 1;
    material.metalness = 1;
  }
  if (soot) {
    // Soot gets thicker toward the engines. The lower side is darker, as on a real aircraft.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uSoot = { value: soot };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vShip; varying vec3 vShipNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShip = position; vShipNormal = normal;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vShip; varying vec3 vShipNormal; uniform float uSoot;
          float dirt(vec3 p) { return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.72))) * 43758.55); }
          float smoke(vec3 p) {
            vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f); vec3 i = floor(p);
            return mix(mix(mix(dirt(i), dirt(i + vec3(1, 0, 0)), f.x), mix(dirt(i + vec3(0, 1, 0)), dirt(i + vec3(1, 1, 0)), f.x), f.y),
              mix(mix(dirt(i + vec3(0, 0, 1)), dirt(i + vec3(1, 0, 1)), f.x), mix(dirt(i + vec3(0, 1, 1)), dirt(i + vec3(1, 1, 1)), f.x), f.y), f.z);
          }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float streak = smoke(vShip * vec3(7.0, 7.0, 1.3)) * 0.6 + smoke(vShip * vec3(19.0, 19.0, 3.0)) * 0.4;
          float burnt = smoothstep(0.7, 2.5, vShip.z + (streak - 0.5) * 1.5) * uSoot;
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.2, 0.18, 0.17), burnt * 0.8);
          diffuseColor.rgb *= 0.82 + 0.32 * streak;
          diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(-0.7, 0.35, vShipNormal.y));`);
    };
    material.customProgramCacheKey = () => 'soot';
  }
  return material;
}

export const glass = (color = '#16222c') => new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 1, envMapIntensity: 1.7 });

/** Short text on a flat sheet. */
export function label(text: string, color: string, width: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = color;
    ctx.font = '700 150px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 100, 500);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, (width * 192) / 512),
    new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
}

/** Join the parts that use the same material. The phone then draws the model in a few steps. Named parts stay apart. */
export function join(group: THREE.Group): THREE.Group {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const done: THREE.Mesh[] = [];

  const visit = (item: THREE.Object3D) => {
    if (item !== group && item.name) return;
    const mesh = item as THREE.Mesh;
    if (mesh.isMesh && !Array.isArray(mesh.material)) {
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
      for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'uv', ...(mesh.material.vertexColors ? ['color'] : [])].includes(name)) geometry.deleteAttribute(name);
      parts.set(mesh.material, [...(parts.get(mesh.material) ?? []), geometry]);
      done.push(mesh);
    }
    item.children.forEach(visit);
  };
  visit(group);

  for (const mesh of done) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  for (const [material, geometries] of parts) {
    const merged = mergeGeometries(geometries);
    geometries.forEach((geometry) => geometry.dispose());
    if (merged) group.add(new THREE.Mesh(merged, material));
  }
  return group;
}
