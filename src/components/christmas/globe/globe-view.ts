import * as THREE from 'three';
import { seededRandom } from '@/lib/paper-tear';
import { createWorld } from './figures';
import { FLAKES, createSnow, moveSnow, stirSnow } from './snow';

/** Draws the snow globe with three.js. The radius of the glass is 1, and the middle of the glass is at 0. */

/** The part of the screen for the globe, in CSS pixels */
export interface Region { x: number; y: number; width: number; height: number }

const TOP = 1.02;
const FLOOR = -1.31;
const DUSK = { high: '#0b1328', low: '#2b3d60', table: '#0e1830' };

const paint = (width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

/** The room behind the globe: blue dusk, and the lights of a tree without focus */
const roomTexture = () => paint(1024, 1024, (ctx) => {
  const sky = ctx.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0, DUSK.high);
  sky.addColorStop(0.62, DUSK.low);
  sky.addColorStop(0.7, '#1b2a48');
  sky.addColorStop(1, DUSK.table);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 1024);
  const random = seededRandom(71);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 95; i += 1) {
    // The tree is on the right. Few lights are on the left, because a wide screen has the words there.
    const left = i % 7 === 0;
    const x = 1024 * (left ? 0.1 + random() * 0.34 : 0.45 + random() * 0.5);
    // The words are above the globe, so the bright lights stay lower.
    const y = 1024 * (0.49 + random() * 0.19);
    const size = 5 + random() * 13;
    const color = ['255, 150, 44', '255, 176, 74', '255, 128, 36', '120, 160, 235'][Math.floor(random() * 4)];
    const strength = (0.1 + random() * 0.32) * (left ? 0.5 : 1);
    const spot = ctx.createRadialGradient(x, y, 0, x, y, size);
    spot.addColorStop(0, `rgba(${color}, ${strength * 0.72})`);
    spot.addColorStop(0.8, `rgba(${color}, ${strength})`);
    spot.addColorStop(0.93, `rgba(${color}, ${strength * 0.5})`);
    spot.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = spot;
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
  }
});

/** The things that shine in the glass: a tall window on the left, a soft light above, and the tree on the right */
function reflections(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#0a1224');
  const add = (color: string, power: number, size: [number, number], place: [number, number, number]) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    pane.position.set(...place);
    pane.lookAt(0, 0, 0);
    room.add(pane);
  };
  for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add('#dbe8ff', 9, [1.75, 2.5], [-6.4 + x * 0.72, 2.6 + y * 1.4, 4.4 + x * 0.72]);
  add('#b9cdf5', 1.7, [9, 5], [0, 8, 1]);
  add('#c3d0ea', 0.7, [16, 5], [0, 0.5, 9]);
  add('#31456f', 0.7, [18, 9], [0, 1, -9]);
  add('#141f38', 1, [20, 20], [0, -6, 0]);
  const random = seededRandom(9);
  for (let i = 0; i < 26; i += 1) add('#ffc27a', 11, [0.2, 0.2], [5.6 + random() * 1.8, -1.2 + random() * 5.4, -2.5 + random() * 6.5]);
  const maker = new THREE.PMREMGenerator(renderer);
  const map = maker.fromScene(room, 0.012).texture;
  maker.dispose();
  room.traverse((item) => { if (item instanceof THREE.Mesh) { item.geometry.dispose(); (item.material as THREE.Material).dispose(); } });
  return map;
}

/** The base: dark blue lacquer, two silver rings and a silver plate with a name */
function createBase(name: string, font: string) {
  const base = new THREE.Group();
  const lacquer = new THREE.MeshPhysicalMaterial({ color: '#101b38', roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 });
  const silver = new THREE.MeshStandardMaterial({ color: '#dfe5ee', metalness: 1, roughness: 0.2, envMapIntensity: 1.35 });
  const line = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 128);
  const curve = (points: [number, number][]) => new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(14).map(({ x, y }): [number, number] => [x, y]);
  base.add(new THREE.Mesh(line([[0.5, -0.72], ...curve([[0.7, -0.715], [0.745, -0.735], [0.765, -0.78], [0.77, -0.83]]), ...curve([[0.772, -1.09], [0.79, -1.13], [0.85, -1.165], [0.875, -1.2], [0.88, -1.24]]), ...curve([[0.88, -1.27], [0.872, -1.295], [0.85, -1.31]]), [0, FLOOR]].reverse() as [number, number][]), lacquer));
  for (const [radius, y, thick] of [[0.7, -0.713, 0.021], [0.779, -1.108, 0.011]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, thick, 18, 128).rotateX(Math.PI / 2), silver);
    ring.position.y = y;
    base.add(ring);
  }
  const engraving = (ground: string, ink: string, frame: boolean) => paint(768, 256, (ctx) => {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, 768, 256);
    ctx.fillStyle = ink;
    ctx.font = `600 italic 200px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 384, 132);
    if (!frame) return;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.strokeRect(22, 22, 724, 212);
  });
  const plate = silver.clone();
  Object.assign(plate, { map: engraving('#ffffff', '#33405f', true), bumpMap: engraving('#ffffff', '#000000', false), bumpScale: 0.5, roughness: 0.3, side: THREE.DoubleSide });
  const width = 0.74;
  const shape = new THREE.CylinderGeometry(0.784, 0.784, 0.215, 40, 1, true, -width / 2, width);
  const sign = new THREE.Mesh(shape, plate);
  sign.position.y = -0.965;
  base.add(sign);
  base.traverse((item) => { if (item instanceof THREE.Mesh) { item.castShadow = true; item.receiveShadow = true; } });
  return base;
}

export function createGlobe(canvas: HTMLCanvasElement, name: string, font: string) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.environment = reflections(renderer);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 40);

  const room = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: roomTexture(), color: new THREE.Color(1.5, 1.5, 1.5), depthWrite: false }));
  room.renderOrder = -2;
  scene.add(room);
  const table = new THREE.Mesh(new THREE.CircleGeometry(7, 64).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({
    color: '#13203f', roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35, envMapIntensity: 0.75, transparent: true,
    alphaMap: paint(256, 256, (ctx) => {
      const fade = ctx.createRadialGradient(128, 128, 14, 128, 128, 120);
      fade.addColorStop(0, '#ffffff');
      fade.addColorStop(0.35, '#c4c4c4');
      fade.addColorStop(1, '#000000');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, 256, 256);
    }),
  }));
  table.position.y = FLOOR - 0.002;
  scene.add(table);
  // A soft dark area where the base stands on the table
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, map: paint(256, 256, (ctx) => {
      const dark = ctx.createRadialGradient(128, 128, 60, 128, 128, 126);
      dark.addColorStop(0, 'rgba(2, 5, 14, 0.95)');
      dark.addColorStop(0.4, 'rgba(2, 5, 14, 0.45)');
      dark.addColorStop(1, 'rgba(2, 5, 14, 0)');
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, 256, 256);
    }),
  }));
  contact.position.y = FLOOR + 0.002;
  scene.add(contact);

  const globe = new THREE.Group();
  scene.add(globe);
  const { world, light, glow } = createWorld();
  // The snow goes down to the base, so nobody sees the space below the ground.
  const deep = new THREE.Mesh(new THREE.SphereGeometry(0.952, 64, 24, 0, Math.PI * 2, 2.13, Math.PI - 2.13), new THREE.MeshStandardMaterial({ color: '#f3f8ff', roughness: 1, emissive: '#a9c0ea', emissiveIntensity: 0.42 }));
  globe.add(world, deep, createBase(name, font));

  const flakes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, emissive: '#9db8e6', emissiveIntensity: 0.32 }), FLAKES);
  flakes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flakes.frustumCulled = false;
  globe.add(flakes);

  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 72), new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0, transmission: 1, ior: 1.17, thickness: 0.62, specularIntensity: 1, envMapIntensity: 1.25, attenuationColor: new THREE.Color('#dce9ff'), attenuationDistance: 9,
  }));
  globe.add(glass);
  // The edge of thick glass holds more light.
  const rim = new THREE.Mesh(new THREE.SphereGeometry(1.004, 96, 72), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n; varying vec3 v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n; varying vec3 v; void main() { float e = 1.0 - max(dot(normalize(n), normalize(v)), 0.0); float line = smoothstep(0.78, 0.97, e) * (1.0 - smoothstep(0.985, 1.0, e) * 0.5); gl_FragColor = vec4(mix(vec3(0.36, 0.5, 0.82), vec3(0.86, 0.93, 1.0), 0.5 + 0.5 * n.y) * line * 0.34, 1.0); }',
  }));
  globe.add(rim);

  const daylight = new THREE.DirectionalLight('#cfe0ff', 2.5);
  daylight.position.set(-3.2, 4, 3.6);
  daylight.castShadow = true;
  daylight.shadow.mapSize.set(1536, 1536);
  Object.assign(daylight.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 12 });
  daylight.shadow.radius = 5;
  daylight.shadow.bias = -0.0006;
  daylight.shadow.normalBias = 0.012;
  scene.add(daylight);
  const tree = new THREE.DirectionalLight('#ffbf80', 0.85);
  tree.position.set(4, 1.6, -1.2);
  scene.add(tree);
  // The glass and the flakes must not make the scene dark.
  for (const item of [glass, rim, flakes, deep]) item.castShadow = false;

  const snow = createSnow();
  const [matrix, dummyTurn, spot, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  const placeFlakes = () => {
    for (let i = 0; i < FLAKES; i += 1) {
      size.setScalar(snow.sizes[i]);
      flakes.setMatrixAt(i, matrix.compose(spot.fromArray(snow.places, i * 3), dummyTurn, size));
    }
    flakes.instanceMatrix.needsUpdate = true;
  };
  placeFlakes();

  /** The globe moves like a weight on a spring. */
  const move = { x: 0, y: 0, vx: 0, vy: 0, tiltX: 0, tiltY: 0, toX: 0, toY: 0, warm: 0 };
  let [frame, last, busyUntil, visible] = [0, 0, 0, true];

  function update(seconds: number, now: number) {
    move.vx += (-move.x * 190 - move.vx * 13) * seconds;
    move.vy += (-move.y * 190 - move.vy * 13) * seconds;
    move.x += move.vx * seconds;
    move.y += move.vy * seconds;
    const near = 1 - Math.exp(-seconds * 6);
    move.tiltX += (move.toX - move.tiltX) * near;
    move.tiltY += (move.toY - move.tiltY) * near;
    const falling = moveSnow(snow, seconds);
    move.warm += ((falling ? 1 : 0.35) - move.warm) * (1 - Math.exp(-seconds * 1.6));
    globe.position.set(move.x, Math.max(0, move.y), 0);
    globe.rotation.set(0, move.x * 0.25 + move.tiltX * 0.3, -move.x * 0.62);
    contact.material.opacity = 1 - Math.min(0.7, Math.max(0, move.y) * 2.4);
    contact.position.x = move.x;
    camera.position.x = move.tiltX * 0.42;
    camera.position.y = 0.42 - move.tiltY * 0.22;
    camera.lookAt(0, (TOP + FLOOR) / 2 + 0.02, 0);
    light.emissiveIntensity = 1.7 + move.warm * 1.9 + Math.sin(now / 210) * 0.07;
    glow.intensity = 0.3 + move.warm * 0.42;
    if (falling) placeFlakes();
    renderer.render(scene, camera);
    return falling || Math.abs(move.vx) + Math.abs(move.vy) + Math.abs(move.x) + Math.abs(move.y) > 0.004 || Math.abs(move.toX - move.tiltX) + Math.abs(move.toY - move.tiltY) > 0.003 || Math.abs((falling ? 1 : 0.35) - move.warm) > 0.01;
  }

  function wake() {
    if (frame || !visible) return;
    last = performance.now();
    const loop = (now: number) => {
      const active = update(Math.min(0.05, (now - last) / 1000), now) || now < busyUntil;
      last = now;
      frame = active && visible ? requestAnimationFrame(loop) : 0;
    };
    frame = requestAnimationFrame(loop);
  }

  return {
    resize(width: number, height: number, region: Region) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      const unit = Math.min(region.height / (TOP - FLOOR + 0.32), region.width / 2.14);
      const far = height / unit / (2 * Math.tan((camera.fov * Math.PI) / 360));
      camera.aspect = width / height;
      camera.position.z = far;
      // Put the middle of the globe in the middle of its part of the screen.
      camera.setViewOffset(width, height, width / 2 - (region.x + region.width / 2), height / 2 - (region.y + region.height / 2), width, height);
      const depth = far + 7;
      const tall = 2 * depth * Math.tan((camera.fov * Math.PI) / 360) * 2.1;
      room.position.set(0, tall * 0.08, -7);
      room.scale.set(Math.max(tall, tall * camera.aspect), Math.max(tall, tall * camera.aspect), 1);
      update(0, performance.now());
      wake();
    },
    /** Push the globe. `x` goes to the right and `y` goes up. `strength` goes from 0 to 1. */
    push(x: number, y: number, strength: number) {
      move.vx += x * strength * 3.4;
      move.vy += Math.max(0, y) * strength * 2.4;
      stirSnow(snow, x, y, strength);
      wake();
    },
    /** Shake the globe by itself. */
    shake() {
      busyUntil = performance.now() + 1400;
      for (let i = 0; i < 7; i += 1) setTimeout(() => this.push(i % 2 ? -1 : 1, 0.7, i < 5 ? 0.55 : 0.25), i * 115);
    },
    /** Look at the globe from another side. */
    tilt(x: number, y: number) {
      [move.toX, move.toY] = [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))];
      wake();
    },
    show(on: boolean) {
      visible = on;
      if (on) wake();
    },
    close() {
      cancelAnimationFrame(frame);
      visible = false;
      scene.traverse((item) => {
        if (!(item instanceof THREE.Mesh)) return;
        item.geometry.dispose();
        for (const material of [item.material].flat() as THREE.MeshStandardMaterial[]) { material.map?.dispose(); material.alphaMap?.dispose(); material.bumpMap?.dispose(); material.dispose(); }
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}

export type GlobeView = ReturnType<typeof createGlobe>;
