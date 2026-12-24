import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GARDEN_NOTES, type PlantId } from '@/data/garden';
import { seededRandom } from '@/lib/paper-tear';
import { shadowType } from '../flight/build';
import { glowTexture } from '../flight/models';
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
const BLADES = 22000;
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

export function createGardenView(canvas: HTMLCanvasElement, hour: number) {
  const look = DAY[dayPart(hour)];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = shadowType();
  let sharpness = Math.min(window.devicePixelRatio || 1, 2.5);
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

  // Rows of hills. The far rows are pale.
  for (const [far, high, mix] of [[62, 11, 0.78], [54, 7.4, 0.55], [46, 4.6, 0.32], [39, 2.6, 0.12]] as const) {
    const shape = new THREE.CylinderGeometry(far, far, 1, 320, 1, true).translate(0, 0.5, 0);
    const place = shape.getAttribute('position');
    for (let i = 0; i < place.count; i += 1) {
      const angle = Math.atan2(place.getZ(i), place.getX(i));
      if (place.getY(i) > 0.5) place.setY(i, high * (0.6 + 0.22 * Math.sin(angle * 5 + far) + 0.14 * Math.sin(angle * 11 + far * 2) + 0.05 * Math.sin(angle * 29 + far) + 0.025 * Math.sin(angle * 67 + far)));
      else place.setY(i, -2);
    }
    scene.add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: new THREE.Color(look.hill).lerp(new THREE.Color(look.horizon), mix), side: THREE.BackSide, fog: false })));
  }

  const rise = (x: number, z: number) => Math.sin(x * 0.42 + 1) * Math.cos(z * 0.37) * 0.09 * Math.min(1, Math.hypot(x, z) / 9) - Math.max(0, Math.hypot(x, z) - 9) * 0.02;
  const ground = new THREE.PlaneGeometry(86, 86, 120, 120).rotateX(-Math.PI / 2);
  const soil = ground.getAttribute('position');
  for (let i = 0; i < soil.count; i += 1) soil.setY(i, rise(soil.getX(i), soil.getZ(i)));
  ground.computeVertexNormals();
  const shades = new Float32Array(soil.count * 3);
  for (let i = 0; i < soil.count; i += 1) {
    const [x, z] = [soil.getX(i), soil.getZ(i)];
    const shade = 0.88 + 0.12 * Math.sin(x * 0.7 + Math.sin(z * 0.5) * 2) * Math.cos(z * 0.6) + random() * 0.08;
    shades.set([shade, shade, shade], i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const lawn = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ color: '#4d7233', vertexColors: true, roughness: 1, envMapIntensity: 0.3 }));
  lawn.receiveShadow = true;
  scene.add(lawn);

  // Grass that moves in the wind
  const blade = new THREE.PlaneGeometry(0.035, 0.26, 1, 3).translate(0, 0.13, 0);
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
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.55 + vTip * 0.75;');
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
    pose.scale.set(1, (0.55 + random() * 0.85) * Math.min(1, 0.08 + (11.5 - far) / 4), 1);
    pose.updateMatrix();
    grass.setMatrixAt(i, pose.matrix);
    grass.setColorAt(i, green.clone().lerp(warm, random() ** 2 * 0.8));
  }
  grass.frustumCulled = false;
  grass.receiveShadow = true;
  scene.add(grass);

  // Small daisies between the plants
  const petals = new THREE.CircleGeometry(0.05, 9).rotateX(-1.2);
  const daisies = new THREE.InstancedMesh(petals, new THREE.MeshStandardMaterial({ color: '#fffaf0', side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.08 }), 150);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshStandardMaterial({ color: '#f0bf3a' }), 150);
  for (let i = 0; i < 150; i += 1) {
    const [angle, far] = [random() * 6.283, 2 + random() * 8];
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    pose.position.set(x, rise(x, z) + 0.17 + random() * 0.08, z);
    pose.rotation.set(0, random() * 6.283, 0);
    pose.scale.setScalar(0.7 + random() * 0.6);
    pose.updateMatrix();
    daisies.setMatrixAt(i, pose.matrix);
    pose.position.y += 0.012;
    pose.updateMatrix();
    hearts.setMatrixAt(i, pose.matrix);
  }
  scene.add(daisies, hearts);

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

  scene.add(new THREE.HemisphereLight(look.top, '#5f7340', 0.75 * look.air + 0.25));
  const sun = new THREE.DirectionalLight(look.light, look.power);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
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
    /** `amount` is 0 for a shoot and 1 for a plant in bloom. */
    setGrowth(index: number, amount: number, now = false) {
      const plant = plants[index];
      plant.target = SHOOT + (1 - SHOOT) * amount;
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
      slow = dt > 0.03 && dt < 0.1 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && sharpness > 1) {
        sharpness = Math.max(1, sharpness * 0.8);
        slow = 0;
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
