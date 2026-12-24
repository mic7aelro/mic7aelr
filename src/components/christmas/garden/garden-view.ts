import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GARDEN_NOTES, type PlantId } from '@/data/garden';
import { flowersFor } from '@/lib/garden-save';
import { seededRandom } from '@/lib/paper-tear';
import { shadowType } from '../flight/build';
import { glowTexture } from '../flight/models';
import { createMeadow } from './meadow';
import { createPlant } from './plants';

/** Draws the garden. The plants stand in a circle, and the camera looks at one plant at a time. */

interface DayLook {
  top: string;
  horizon: string;
  hill: string;
  light: string;
  power: number;
  air: number;
  night: number;
}

const DAY: Record<'dawn' | 'day' | 'dusk' | 'night', DayLook> = {
  dawn: { top: '#7ea7cb', horizon: '#f8cfa6', hill: '#8c9c86', light: '#ffdcb2', power: 2.5, air: 0.85, night: 0 },
  day: { top: '#4d90cc', horizon: '#d3e8ee', hill: '#8fb09a', light: '#fff2da', power: 2.9, air: 1, night: 0 },
  dusk: { top: '#3f4c88', horizon: '#f39f70', hill: '#6d6470', light: '#ffc08c', power: 2.4, air: 0.75, night: 0.35 },
  night: { top: '#0b1433', horizon: '#2c3f68', hill: '#1a2640', light: '#c4d4ff', power: 1.5, air: 0.5, night: 1 },
};

/** The garden has the same light as the real sky. */
export function dayPart(hour: number): keyof typeof DAY {
  if (hour >= 5 && hour < 9) return 'dawn';
  if (hour >= 9 && hour < 17) return 'day';
  return hour >= 17 && hour < 20 ? 'dusk' : 'night';
}

/** The middle of each plant, and how far the camera stands from it. `shoot` is the same for the small shoot. */
const VIEWS: Record<PlantId, { middle: number; far: number; shoot?: [middle: number, far: number] }> = {
  orchid: { middle: 1.2, far: 7.6 }, sunflower: { middle: 1.5, far: 8.6 }, lily: { middle: 1.25, far: 7.4 }, jasmine: { middle: 1.35, far: 8.4, shoot: [1.3, 5.2] }, cactus: { middle: 1.3, far: 8.7 },
  avocado: { middle: 1.9, far: 11 }, olive: { middle: 1.75, far: 11.2 }, mango: { middle: 2.15, far: 12.4 },
};
const CIRCLE = 5.6;
const BLADES = 56000;
/** A slow phone draws less grass before it draws fewer pixels. */
const FEWER_BLADES = 26000;
const LIGHTS = 130;
/** The shortest time in which a plant can grow */
const GROW_SECONDS = 6.5;
/** A plant that waits for its voice is a small shoot. */
export const SHOOT = 0.03;

const skyVertex = 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const skyFragment = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uHorizon; uniform float uNight; uniform float uTime; varying vec3 vWay;
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec3 way = normalize(vWay);
    float up = clamp(way.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uTop, pow(up * 1.5, 0.62) * step(0.0, way.y) - max(0.0, up * 1.5 - 1.0) * 0.0);
    vec2 place = way.xz / (up + 0.22) * 1.3 + uTime * 0.004;
    float cloud = smoothstep(0.52, 0.9, noise(place) * 0.55 + noise(place * 2.3 + 4.0) * 0.28 + noise(place * 5.1) * 0.17) * smoothstep(0.03, 0.3, up);
    color = mix(color, mix(uHorizon, vec3(1.0), 0.55 * (1.0 - uNight)), cloud * mix(0.62, 0.14, uNight));
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;

/** Short grass for the ground that is far away. The picture repeats. */
function lawnPicture() {
  const image = document.createElement('canvas');
  image.width = 1024;
  image.height = 1024;
  const ctx = image.getContext('2d');
  if (ctx) {
    const random = seededRandom(91);
    ctx.fillStyle = '#c3ccb4';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 15000; i += 1) {
      const [x, y, long, lean] = [random() * 1024, random() * 1024, 10 + random() * 26, (random() - 0.5) * 16];
      const shade = 130 + random() * 125;
      ctx.strokeStyle = `rgb(${shade * (0.86 + random() * 0.16)}, ${shade}, ${shade * 0.72})`;
      ctx.lineWidth = 1 + random() * 1.8;
      // Draw each blade again on the other side, so no edge shows.
      for (const dx of [0, x > 990 ? -1024 : x < 34 ? 1024 : 0]) for (const dy of [0, y < 40 ? 1024 : 0]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y + dy);
        ctx.lineTo(x + lean + dx, y - long + dy);
        ctx.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(image);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(30, 30);
  map.anisotropy = 8;
  return map;
}

export function createGardenView(canvas: HTMLCanvasElement, hour: number) {
  const look = DAY[dayPart(hour)];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = shadowType();
  let sharpness = Math.min(window.devicePixelRatio || 1, 3);
  let slow = 0;
  let size = { width: 1, height: 1 };

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(look.horizon, 24, 62);
  const maker = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = maker.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.42 * look.air;
  room.dispose();
  maker.dispose();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const random = seededRandom(77);
  const time = { value: 0 };

  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, vertexShader: skyVertex, fragmentShader: skyFragment,
    uniforms: { uTop: { value: new THREE.Color(look.top) }, uHorizon: { value: new THREE.Color(look.horizon) }, uNight: { value: look.night }, uTime: time },
  }));
  scene.add(sky);
  if (look.night) {
    const places = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i += 1) places.set(new THREE.Vector3().setFromSphericalCoords(84, Math.acos(0.08 + random() * 0.9), random() * 6.283).toArray(), i * 3);
    scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(places, 3)), new THREE.PointsMaterial({
      map: glowTexture(), size: 4, sizeAttenuation: false, transparent: true, opacity: look.night * 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    })));
  }

  // Rows of hills with trees on them. The far rows are pale, and each row has fog at its foot.
  for (const [far, high, mix, trees] of [[62, 11, 0.78, 0.1], [54, 7.4, 0.55, 0.16], [46, 4.6, 0.32, 0.3], [39, 2.6, 0.12, 0.42]] as const) {
    const shape = new THREE.CylinderGeometry(far, far, 1, 2400, 2, true).translate(0, 0.5, 0);
    const place = shape.getAttribute('position');
    const [top, foot] = [new THREE.Color(look.hill).lerp(new THREE.Color(look.horizon), mix), new THREE.Color(look.hill).lerp(new THREE.Color(look.horizon), mix + (1 - mix) * 0.45)];
    const tints = new Float32Array(place.count * 3);
    for (let i = 0; i < place.count; i += 1) {
      const angle = Math.atan2(place.getZ(i), place.getX(i));
      const level = place.getY(i);
      const ridge = high * (0.6 + 0.22 * Math.sin(angle * 5 + far) + 0.14 * Math.sin(angle * 11 + far * 2) + 0.05 * Math.sin(angle * 29 + far) + 0.025 * Math.sin(angle * 67 + far));
      // The round tops of trees. Some parts of a hill have no trees.
      const crowns = Math.abs(Math.sin(angle * 131 + far)) * 0.6 + Math.abs(Math.sin(angle * 217 + far * 3)) * 0.4 + Math.abs(Math.sin(angle * 389)) * 0.2;
      const wood = Math.max(0, Math.min(1, Math.sin(angle * 7 + far * 5) * 1.6 + 0.7));
      place.setY(i, level > 0.9 ? ridge + crowns * wood * trees : level > 0.1 ? ridge * 0.55 : -2);
      const tint = level > 0.9 ? top : foot;
      tints.set([tint.r, tint.g, tint.b], i * 3);
    }
    shape.setAttribute('color', new THREE.BufferAttribute(tints, 3));
    scene.add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  }

  const rise = (x: number, z: number) => Math.sin(x * 0.42 + 1) * Math.cos(z * 0.37) * 0.09 * Math.min(1, Math.hypot(x, z) / 9) - Math.max(0, Math.hypot(x, z) - 9) * 0.02;
  const ground = new THREE.PlaneGeometry(86, 86, 120, 120).rotateX(-Math.PI / 2);
  const soil = ground.getAttribute('position');
  for (let i = 0; i < soil.count; i += 1) soil.setY(i, rise(soil.getX(i), soil.getZ(i)));
  ground.computeVertexNormals();
  const shades = new Float32Array(soil.count * 3);
  for (let i = 0; i < soil.count; i += 1) {
    const [x, z] = [soil.getX(i), soil.getZ(i)];
    // The ground is dark between the blades of grass.
    const deep = 0.6 + 0.4 * Math.max(0, Math.min(1, (Math.hypot(x, z) - 8.2) / 3.2));
    const shade = (0.88 + 0.12 * Math.sin(x * 0.7 + Math.sin(z * 0.5) * 2) * Math.cos(z * 0.6) + random() * 0.08) * deep;
    shades.set([shade, shade, shade], i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const lawn = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ color: '#5d8a3e', map: lawnPicture(), vertexColors: true, roughness: 1, envMapIntensity: 0.3 }));
  lawn.receiveShadow = true;
  scene.add(lawn);

  // Grass that moves in the wind
  const blade = new THREE.PlaneGeometry(0.024, 0.26, 1, 3).translate(0, 0.13, 0);
  const tip = blade.getAttribute('position');
  for (let i = 0; i < tip.count; i += 1) {
    const at = tip.getY(i) / 0.26;
    tip.setX(i, tip.getX(i) * (1 - at * 0.92));
    tip.setZ(i, at * at * 0.07);
  }
  const normals = blade.getAttribute('normal');
  for (let i = 0; i < normals.count; i += 1) normals.setXYZ(i, 0, 1, 0);
  const grassSkin = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  grassSkin.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying float vTip;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTip = position.y / 0.26;
        vec2 root = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float wind = sin(uTime * 1.3 + root.x * 0.9 + root.y * 0.6) + 0.5 * sin(uTime * 2.7 + root.x * 2.1);
        transformed.x += wind * 0.028 * vTip * vTip;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTip;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.3 + vTip * 1.05;');
  };
  const grass = new THREE.InstancedMesh(blade, grassSkin, BLADES);
  const pose = new THREE.Object3D();
  const [green, warm] = [new THREE.Color('#5f8f3c'), new THREE.Color('#a9b957')];
  for (let i = 0; i < BLADES; i += 1) {
    const [angle, far] = [random() * 6.283, Math.sqrt(random()) * 11.5];
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    pose.position.set(x, rise(x, z) - 0.01, z);
    pose.rotation.set(0, random() * 6.283, 0);
    // The grass gets short near the end of the garden, so no edge shows.
    // It is also short around each plant, so Mom can find a small shoot.
    const gap = Math.min(...GARDEN_NOTES.map((_, n) => {
      const turn = (n / GARDEN_NOTES.length) * Math.PI * 2;
      return Math.hypot(x - Math.sin(turn) * CIRCLE, z + Math.cos(turn) * CIRCLE);
    }));
    const open = 0.3 + 0.7 * Math.max(0, Math.min(1, (gap - 0.3) / 0.6));
    pose.scale.set(1, (0.55 + random() * 0.85) * Math.min(1, 0.08 + (11.5 - far) / 4) * open, 1);
    pose.updateMatrix();
    grass.setMatrixAt(i, pose.matrix);
    grass.setColorAt(i, green.clone().lerp(warm, random() ** 2 * 0.8));
  }
  grass.instanceMatrix.needsUpdate = true;
  grass.frustumCulled = false;
  grass.receiveShadow = true;
  scene.add(grass);

  const plants = GARDEN_NOTES.map(({ plant: id }, i) => {
    const angle = (i / GARDEN_NOTES.length) * Math.PI * 2;
    const [x, z] = [Math.sin(angle) * CIRCLE, -Math.cos(angle) * CIRCLE];
    const plant = createPlant(id);
    const place = new THREE.Group();
    place.position.set(x, rise(x, z), z);
    // The front of each plant looks at the middle of the garden.
    place.rotation.y = Math.atan2(-x, -z);
    place.add(plant.group);
    place.traverse((item) => {
      const mesh = item as THREE.Mesh;
      if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
    });
    scene.add(place);
    plant.grow(SHOOT);
    // A soft light shows the place of a plant that did not grow yet.
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffe9a0', transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false }));
    glow.position.set(x, 0.45, z);
    scene.add(glow);
    return { ...VIEWS[id], place, plant, angle, glow, amount: SHOOT, target: SHOOT };
  });

  const meadow = createMeadow(plants.map(({ place }, i) => ({ id: GARDEN_NOTES[i].plant, x: place.position.x, z: place.position.z })), rise, time);
  scene.add(meadow.group);

  scene.add(new THREE.HemisphereLight(look.top, '#5f7340', 0.75 * look.air + 0.25));
  const sun = new THREE.DirectionalLight(look.light, look.power);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);

  // Pollen in the day and fireflies at night
  const lightPlaces = new Float32Array(LIGHTS * 3);
  const seeds = Array.from({ length: LIGHTS }, () => ({ a: random() * 6.283, b: random() * 6.283, far: 1 + random() * 8, high: 0.3 + random() * 2.6, speed: 0.3 + random() * 0.6 }));
  const lights = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(lightPlaces, 3)), new THREE.PointsMaterial({
    map: glowTexture(), color: look.night ? '#ffe58a' : '#fff6d8', size: look.night ? 0.16 : 0.07, transparent: true, opacity: look.night ? 0.95 : 0.7, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  lights.frustumCulled = false;
  scene.add(lights);

  let active: number | null = null;
  let strength = 0;
  const [eye, aim, wide, deep] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  /** The camera is near a small shoot and goes back while the plant grows. */
  function frameOf({ middle, far, amount, shoot: [low, near] = [0.3, 3.6] }: { middle: number; far: number; amount: number; shoot?: [number, number] }) {
    const t = Math.max(0, Math.min(1, (amount - SHOOT) / 0.5));
    const ease = t * t * (3 - 2 * t);
    return { middle: low + (middle - low) * ease, far: near + (far - near) * ease };
  }

  /** The camera for one plant. `angle` can be between two plants. */
  function stand(angle: number, middle: number, far: number) {
    const [x, z] = [Math.sin(angle), -Math.cos(angle)];
    // A wide screen shows more at the sides, so the camera can come nearer.
    const near = far * (camera.aspect > 0.8 ? 0.8 : camera.aspect < 0.5 ? 1.08 : 1);
    eye.set(x * (CIRCLE - near), middle + 0.12 + near * 0.08, z * (CIRCLE - near));
    // The text is in the lower part of the screen, so the plant goes up.
    aim.set(x * CIRCLE, middle - near * 0.115, z * CIRCLE);
  }

  return {
    resize(width: number, height: number) {
      size = { width, height };
      renderer.setPixelRatio(sharpness);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
    },
    /** `heard` is 0 for a shoot and 1 for a plant in bloom. After 1, wildflowers grow around the plant. */
    setGrowth(index: number, heard: number, now = false) {
      const plant = plants[index];
      meadow.setFlowers(index, flowersFor(heard), now);
      plant.target = SHOOT + (1 - SHOOT) * Math.min(1, heard);
      if (now) {
        plant.amount = plant.target;
        plant.plant.grow(plant.amount);
      }
    },
    /** The plant whose voice plays now */
    setActive(index: number | null) { active = index; },

    /** `page` 0 is the full garden. Each next page is one plant. The page can be between two numbers. */
    draw(seconds: number, dt: number, page: number) {
      time.value = calm ? 0 : seconds;
      for (const item of plants) {
        const gap = item.target - item.amount;
        if (Math.abs(gap) > 0.0004) {
          // A short note can end in two seconds. The plant still needs time to grow.
          item.amount += Math.sign(gap) * Math.min(Math.abs(gap) * Math.min(1, dt * 1.5), dt / GROW_SECONDS);
          item.plant.grow(item.amount);
        }
        if (!calm) item.plant.sway(seconds + item.angle * 3);
        const young = Math.max(0, 1 - (item.amount - SHOOT) * 2.2);
        // In daylight and near the camera, a strong light would hide the shoot.
        item.glow.material.opacity = young * (look.night ? 1 : 0.55) * (1 - Math.min(1, page) * 0.5) * (0.34 + (calm ? 0 : Math.sin(seconds * 1.6 + item.angle * 5) * 0.1));
        item.glow.scale.setScalar(1.7 + (1 - Math.min(1, page)) * 2.2);
      }

      meadow.grow(dt);

      const last = plants.length - 1;
      const at = Math.max(0, Math.min(last, page - 1));
      const [low, high] = [plants[Math.floor(at)], plants[Math.min(last, Math.floor(at) + 1)]];
      const part = at % 1;
      const step = part * part * (3 - 2 * part);
      const angle = low.angle + (high.angle - low.angle) * step;
      const [a, b] = [frameOf(low), frameOf(high)];
      stand(angle, a.middle + (b.middle - a.middle) * step, a.far + (b.far - a.far) * step);
      const enter = Math.max(0, Math.min(1, page));
      const close = enter * enter * (3 - 2 * enter);
      const turn = calm ? 0.35 : seconds * 0.035;
      const away = camera.aspect > 0.8 ? 18 : 28;
      // On a wide screen, the camera is low, so the hills and the sky show.
      const isLow = camera.aspect > 1.05;
      wide.set(Math.sin(turn) * away, isLow ? 5.2 : camera.aspect > 0.8 ? 9 : 10, Math.cos(turn) * away);
      deep.set(0, isLow ? 0.35 : camera.aspect > 0.8 ? -1.6 : -6, 0);
      // The plants on the other side of the circle would be in front of the camera.
      for (const item of plants) {
        item.place.visible = close < 0.6 || Math.cos(item.angle - angle) > -0.5;
        item.glow.visible = item.place.visible;
      }
      camera.position.copy(wide).lerp(eye, close);
      camera.lookAt(deep.lerp(aim, close));
      const fov = 40 + (34 - 40) * close;
      if (camera.fov !== fov) camera.fov = fov;
      camera.updateProjectionMatrix();

      // The light comes from behind the left shoulder of the camera, so each plant looks good.
      const back = new THREE.Vector3().subVectors(camera.position, deep).setY(0).normalize();
      sun.target.position.set(deep.x, 0.8, deep.z);
      sun.position.copy(sun.target.position).addScaledVector(back, 6).add(new THREE.Vector3(-back.z * -5.5, 9, back.x * -5.5));
      const reach = 9 - close * 5.6;
      const box = sun.shadow.camera;
      Object.assign(box, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 30 });
      box.updateProjectionMatrix();

      strength += ((active === null ? 0 : 1) - strength) * Math.min(1, dt * 1.2);
      const center = active === null ? null : plants[active];
      seeds.forEach(({ a, b, far, high: up, speed }, i) => {
        const t = calm ? 0 : seconds * speed;
        let [x, y, z] = [Math.cos(a + t * 0.2) * far, up + Math.sin(b + t) * 0.35, Math.sin(a + t * 0.2) * far];
        // While a voice plays, half of the lights fly around its plant.
        if (center && i % 2) {
          const [cx, cz] = [Math.sin(center.angle) * CIRCLE, -Math.cos(center.angle) * CIRCLE];
          const round = 0.6 + (far / 9) * 1.4;
          const lift = ((b / 6.283) * 3.4 + t * 0.55) % 3.4;
          x += (cx + Math.cos(a + t * 0.9) * round - x) * strength;
          z += (cz + Math.sin(a + t * 0.9) * round - z) * strength;
          y += (lift - y) * strength;
        }
        lightPlaces.set([x, y, z], i * 3);
      });
      lights.geometry.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
      // A phone in Low Power Mode draws 30 pictures each second. That is not slow, so keep the garden sharp.
      slow = dt > 0.042 && dt < 0.1 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && (grass.count > FEWER_BLADES || sharpness > 1.5)) {
        slow = 0;
        if (grass.count > FEWER_BLADES) {
          grass.count = FEWER_BLADES;
          return;
        }
        sharpness = Math.max(1.5, sharpness * 0.8);
        renderer.setPixelRatio(sharpness);
        renderer.setSize(size.width, size.height, false);
      }
    },

    dispose() {
      scene.traverse((item) => {
        const mesh = item as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const mat of [mesh.material].flat()) {
          const painted = mat as THREE.MeshStandardMaterial | undefined;
          painted?.map?.dispose();
          painted?.bumpMap?.dispose();
          mat?.dispose();
        }
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}

export type GardenView = ReturnType<typeof createGardenView>;
