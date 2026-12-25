import * as THREE from 'three';
import type { SectorId } from '@/lib/flight/levels';
import { seededRandom } from '@/lib/paper-tear';
import { glowTexture } from './models';
import { createProps } from './props';
import { createBody, type BodyKind } from './sky-bodies';

interface WorldStyle {
  top: string;
  horizon: string;
  light: string;
  lightPower: number;
  /** Where the fog starts and ends. */
  fog: [number, number];
  /** The ground. The value is null in open space. `y` is its height. The water is high, so the pilot sees a crash. */
  ground: { low: string; high: string; roll: number; walls: number; kind: 'land' | 'water' | 'blocks'; y?: number } | null;
  rock: string;
  stars: number;
  /** 0 is a clear sky and 1 is a closed sky. */
  clouds: number;
  /** The suns, the moons and the planets. The first one gives the direction of the light in the sky. */
  discs: { x: number; y: number; size: number; kind: BodyKind; color: string; second?: string; ring?: boolean }[];
}

export const WORLDS: Record<SectorId, WorldStyle> = {
  pacific: {
    top: '#1c4f86', horizon: '#eab583', light: '#fff0d8', lightPower: 2.8, fog: [110, 260], rock: '#6d7a80', stars: 0, clouds: 0.62,
    ground: { low: '#062a42', high: '#2a7391', roll: 0.9, walls: 0, kind: 'water', y: -6.2 }, discs: [{ x: 60, y: 22, size: 13, kind: 'sun', color: '#fff0cf' }],
  },
  gulf: {
    top: '#152a4d', horizon: '#e07f45', light: '#ffd0a0', lightPower: 2.7, fog: [100, 250], rock: '#7a6a5a', stars: 60, clouds: 0.45,
    ground: { low: '#0a2c3a', high: '#3f7f8a', roll: 0.7, walls: 0, kind: 'water', y: -6.1 }, discs: [{ x: -22, y: 16, size: 19, kind: 'sun', color: '#ffcf8c' }],
  },
  desert: {
    top: '#2a66a3', horizon: '#dfb982', light: '#fff1d6', lightPower: 3, fog: [90, 250], rock: '#a87d53', stars: 0, clouds: 0.22,
    ground: { low: '#8a6440', high: '#d6ae7c', roll: 3.2, walls: 3, kind: 'land' }, discs: [{ x: 48, y: 74, size: 9, kind: 'sun', color: '#fff8e2' }],
  },
  mountains: {
    top: '#214b85', horizon: '#b3c4d2', light: '#fff6e6', lightPower: 2.8, fog: [100, 250], rock: '#7d6d60', stars: 0, clouds: 0.55,
    ground: { low: '#43462f', high: '#8f7b5d', roll: 3.4, walls: 17, kind: 'land' }, discs: [{ x: -52, y: 64, size: 8, kind: 'sun', color: '#fffaf0' }],
  },
  storm: {
    top: '#0b1219', horizon: '#41525f', light: '#b7cbda', lightPower: 1.9, fog: [60, 210], rock: '#4a555d', stars: 0, clouds: 1,
    ground: { low: '#0b1e29', high: '#41626f', roll: 2.6, walls: 0, kind: 'water', y: -7.2 }, discs: [],
  },
  tatooine: {
    top: '#2b5b90', horizon: '#e3a262', light: '#ffe3b8', lightPower: 2.9, fog: [95, 250], rock: '#b07a4c', stars: 0, clouds: 0.18,
    ground: { low: '#8e6140', high: '#d9a873', roll: 2.6, walls: 5, kind: 'land' },
    discs: [{ x: -26, y: 31, size: 13, kind: 'sun', color: '#fff0c4' }, { x: 7, y: 20, size: 9, kind: 'sun', color: '#ff9a4e' }],
  },
  hoth: {
    top: '#3f759f', horizon: '#c6dbe6', light: '#ffffff', lightPower: 2.2, fog: [70, 235], rock: '#bcd6e0', stars: 0, clouds: 0.5,
    ground: { low: '#7299b3', high: '#dcebf3', roll: 3, walls: 11, kind: 'land' }, discs: [{ x: 44, y: 46, size: 7, kind: 'sun', color: '#f4fbff' }],
  },
  endor: {
    top: '#4d7f8c', horizon: '#aebf93', light: '#fff2c4', lightPower: 2.4, fog: [55, 200], rock: '#5d5a4a', stars: 0, clouds: 0.4,
    ground: { low: '#1f3319', high: '#56702f', roll: 2, walls: 6, kind: 'land' }, discs: [{ x: 44, y: 78, size: 30, kind: 'dayGiant', color: '#c9d8c4', second: '#7f9a94' }],
  },
  asteroids: {
    top: '#03050b', horizon: '#131d30', light: '#ffe6c9', lightPower: 3.2, fog: [140, 260], rock: '#7b7068', stars: 1600, clouds: 0, ground: null,
    discs: [{ x: 82, y: 34, size: 44, kind: 'giant', color: '#d9a878', second: '#8a4a2c', ring: true }, { x: -90, y: 62, size: 9, kind: 'moon', color: '#a9aeb2' }],
  },
  deathstar: {
    top: '#020308', horizon: '#1b222c', light: '#dbe6ff', lightPower: 2.6, fog: [80, 230], rock: '#66717c', stars: 1100, clouds: 0,
    ground: { low: '#2d343d', high: '#7b8690', roll: 1.5, walls: 10, kind: 'blocks' }, discs: [{ x: -92, y: 74, size: 46, kind: 'living', color: '#5f9a6b' }],
  },
};

const GROUND_Y = -8.5;
const CELL = 5;

const groundVertex = /* glsl */ `
  uniform float uOffset; uniform float uRoll; uniform float uWalls; uniform float uKind; uniform float uTime;
  varying vec3 vView; varying vec3 vNormalView; varying vec2 vPlace; varying float vHeight; varying float vDepth;
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float height(vec2 p) {
    if (uKind > 1.5) {
      float block = floor(hash(floor(p / 10.0)) * 4.0) / 4.0;
      return block * uRoll * 0.6 + smoothstep(12.0, 14.0, abs(p.x)) * uWalls;
    }
    if (uKind > 0.5) {
      return (sin(p.x * 0.23 + uTime * 1.1 + p.y * 0.09) + sin(p.y * 0.19 - uTime * 1.4 + p.x * 0.07) + 2.0 * noise(p * 0.21 + uTime * 0.25)) * 0.25 * uRoll;
    }
    float n = noise(p / 13.0) * 0.66 + noise(p / 5.2) * 0.24 + noise(p / 2.6) * 0.1;
    float wall = smoothstep(11.0, 46.0, abs(p.x) + noise(p / 19.0) * 7.0) * uWalls;
    return n * uRoll + wall * (0.55 + n * 0.8);
  }
  void main() {
    vec3 p = position;
    vec2 place = vec2(p.x, p.z - uOffset);
    float h = height(place);
    float e = 1.1;
    vec3 n = normalize(vec3(h - height(place + vec2(e, 0.0)), e, h - height(place + vec2(0.0, e))));
    p.y += h;
    vHeight = clamp(h / (uRoll + uWalls * 0.8 + 0.01), 0.0, 1.0);
    vPlace = place;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vView = view.xyz; vDepth = -view.z; vNormalView = normalize(normalMatrix * n);
    gl_Position = projectionMatrix * view;
  }`;

/** The same height as in `groundVertex`, for the things that stand on the ground. */
function groundHeight(ground: NonNullable<WorldStyle['ground']>, x: number, z: number) {
  const part = (value: number) => value - Math.floor(value);
  const hash = (a: number, b: number) => {
    const [p, q] = [part(a * 0.1031), part(b * 0.103)];
    const dot = p * (q + 33.33) + q * (p + 33.33);
    return part((p + dot + q + dot) * (p + dot) * 7.31);
  };
  const noise = (a: number, b: number) => {
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const [f, g] = [a - i, b - j].map((value) => value * value * (3 - 2 * value));
    const low = hash(i, j) * (1 - f) + hash(i + 1, j) * f;
    return low * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g;
  };
  const step = THREE.MathUtils.smoothstep;
  if (ground.kind === 'water') return 0;
  if (ground.kind === 'blocks') return (Math.floor(hash(Math.floor(x / 10), Math.floor(z / 10)) * 4) / 4) * ground.roll * 0.6 + step(Math.abs(x), 12, 14) * ground.walls;
  const n = noise(x / 13, z / 13) * 0.66 + noise(x / 5.2, z / 5.2) * 0.24 + noise(x / 2.6, z / 2.6) * 0.1;
  return n * ground.roll + step(Math.abs(x) + noise(x / 19, z / 19) * 7, 11, 46) * ground.walls * (0.55 + n * 0.8);
}

const groundFragment = /* glsl */ `
  uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uFog; uniform vec3 uLight; uniform vec2 uFogRange; uniform float uKind; uniform float uTime; uniform float uLeave;
  varying vec3 vView; varying vec3 vNormalView; varying vec2 vPlace; varying float vHeight; varying float vDepth;
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float detail(vec2 p) {
    if (uKind > 0.5) return noise(p * 0.55 + uTime * 0.5) * 0.6 + noise(p * 1.4 - uTime * 0.7) * 0.28 + noise(p * 3.4 + uTime) * 0.12;
    // The wind makes long ripples in sand and snow.
    float ripple = sin((p.y + noise(p * 0.22) * 9.0) * 1.5 + p.x * 0.35) * 0.5 + 0.5;
    return ripple * 0.3 + noise(p * 0.9) * 0.42 + noise(p * 2.7) * 0.2 + noise(p * 8.0) * 0.08;
  }
  void main() {
    float near = 1.0 - smoothstep(25.0, 130.0, vDepth);
    vec3 sun = normalize(vec3(-0.62, 0.5, 0.25));
    vec3 toEye = normalize(-vView);
    vec3 normal = uKind > 1.5 ? normalize(cross(dFdx(vView), dFdy(vView))) : normalize(vNormalView);
    float d = 0.5;
    if (uKind < 1.5) {
      d = detail(vPlace);
      float e = 0.14;
      vec2 slope = vec2(d - detail(vPlace + vec2(e, 0.0)), d - detail(vPlace + vec2(0.0, e))) / e;
      normal = normalize(normal + vec3(slope.x, 0.0, slope.y) * (uKind > 0.5 ? 0.62 : 0.4) * near);
    }
    float sunlight = max(dot(normal, sun), 0.0);
    vec3 base = mix(uLow, uHigh, smoothstep(0.05, 0.95, vHeight + (d - 0.5) * 0.35));
    // The low places get less light. Steep places show darker rock.
    float open = 0.62 + 0.38 * smoothstep(0.0, 0.5, vHeight);
    float steep = 1.0 - smoothstep(0.55, 0.85, normal.y);
    if (uKind < 0.5) base = mix(base, base * vec3(0.55, 0.5, 0.5), steep * 0.75);
    vec3 shade = uFog * 0.34 + vec3(0.1);
    vec3 color = base * (shade * open + uLight * sunlight * 1.35);
    if (uKind > 1.5) {
      vec2 grid = abs(fract(vPlace / 2.5) - 0.5);
      vec2 fine = abs(fract(vPlace / 0.62) - 0.5);
      float plateShade = hash(floor(vPlace / 2.5));
      color *= 0.72 + plateShade * 0.5;
      color *= 1.0 - 0.55 * near * step(0.47, max(grid.x, grid.y));
      color *= 1.0 - 0.2 * near * step(0.44, max(fine.x, fine.y)) * step(0.55, plateShade);
      color += vec3(1.0, 0.86, 0.6) * step(0.993, hash(floor(vPlace / 0.3))) * near * 0.9;
    } else if (uKind > 0.5) {
      float edge = pow(1.0 - max(dot(normal, toEye), 0.0), 4.0);
      color = mix(color, uFog * 0.95, edge * 0.6);
      float glint = max(dot(reflect(-sun, normal), toEye), 0.0);
      color += uLight * (pow(glint, 90.0) * 1.3 + pow(glint, 12.0) * 0.12);
      color += vec3(0.75) * smoothstep(0.7, 0.86, d) * smoothstep(0.55, 0.85, vHeight) * near;
    } else {
      color += uLight * pow(max(dot(reflect(-sun, normal), toEye), 0.0), 18.0) * 0.1;
    }
    float gray = dot(color, vec3(0.3, 0.59, 0.11));
    color = max(mix(vec3(gray), color, 1.04), 0.0);
    color = color / (color * 0.28 + 0.8);
    // The ground fades into the sky while the ship leaves.
    gl_FragColor = vec4(mix(mix(color, uFog, smoothstep(uFogRange.x * 0.55, uFogRange.y, vDepth)), mix(uFog, vec3(0.0012, 0.0052, 0.0273), uLeave), smoothstep(0.08, 0.6, uLeave)), 1.0);
    #include <colorspace_fragment>
  }`;

const skyVertex = /* glsl */ `varying vec3 vPlace; void main() { vPlace = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const skyFragment = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunColor; uniform float uClouds; uniform float uLeave; varying vec3 vPlace;
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float layers(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 3.7) * 0.27 + noise(p * 4.3 + 9.1) * 0.15 + noise(p * 8.9) * 0.08; }
  void main() {
    vec3 way = normalize(vPlace);
    float up = clamp(way.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uTop, pow(clamp(up * 1.75, 0.0, 1.0), 0.55));
    float facing = max(dot(way, uSun), 0.0);
    color += uSunColor * (pow(facing, 9.0) * 0.17 + pow(facing, 60.0) * 0.2);
    if (uClouds > 0.0) {
      // Clouds get flat and thin near the horizon.
      vec2 place = way.xz / (up + 0.16) * vec2(0.9, 1.5);
      float thick = layers(place * 1.25);
      float cloud = smoothstep(0.62 - uClouds * 0.32, 0.86, thick) * smoothstep(0.015, 0.16, up);
      float lit = clamp((layers(place * 1.25 + uSun.xz * 0.22) - thick) * -2.6 + 0.55, 0.0, 1.0);
      vec3 cloudColor = mix(mix(uTop, uHorizon, 0.42) * 0.72, mix(uHorizon, vec3(1.0), 0.45) + uSunColor * 0.12, lit);
      color = mix(color, cloudColor, cloud * min(0.9, 0.55 + uClouds * 0.35));
    }
    // The ship leaves the world, so the sky becomes the dark blue of hyperspace.
    gl_FragColor = vec4(mix(color, vec3(0.0012, 0.0052, 0.0273), uLeave), 1.0);
    #include <colorspace_fragment>
  }`;

/** One world: the sky, the light, the stars, the ground and the things on it. */
export function createWorld(sector: SectorId) {
  const style = WORLDS[sector];
  const groundY = style.ground?.y ?? GROUND_Y;
  const group = new THREE.Group();
  const fog = new THREE.Color(style.horizon);
  const random = seededRandom(9);
  const [mainDisc] = style.discs;
  const sunWay = new THREE.Vector3(mainDisc?.x ?? -60, mainDisc?.y ?? 90, -340).normalize();

  const sky = new THREE.Group();
  group.add(sky);
  const leave = { value: 0 };
  sky.add(new THREE.Mesh(
    new THREE.SphereGeometry(420, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, vertexShader: skyVertex, fragmentShader: skyFragment,
      uniforms: {
        uTop: { value: new THREE.Color(style.top) }, uHorizon: { value: fog }, uClouds: { value: style.clouds }, uLeave: leave,
        uSun: { value: sunWay }, // Only a world with daylight has a bright sky around the sun.
        uSunColor: { value: mainDisc && ['sun', 'dayGiant'].includes(mainDisc.kind) ? new THREE.Color(style.light) : new THREE.Color(0, 0, 0) },
      },
    }),
  ));

  let stars: THREE.PointsMaterial | null = null;
  if (style.stars) {
    const points = new Float32Array(style.stars * 3);
    for (let i = 0; i < style.stars; i += 1) {
      const angle = (random() - 0.5) * Math.PI * 1.7;
      const height = style.ground ? random() * 1.2 + 0.08 : (random() - 0.5) * 2.6;
      points.set([Math.sin(angle) * 380, height * 230, -Math.cos(angle) * 380], i * 3);
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(points, 3));
    stars = new THREE.PointsMaterial({ map: glowTexture(), color: '#ffffff', size: 5, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    group.add(new THREE.Points(geometry, stars));
  }

  const bodies = style.discs.map(({ x, y, size, ...look }) => {
    const item = createBody({ size, ...look }, fog);
    item.group.position.set(x, y, -340);
    group.add(item.group);
    return { ...item, x, y, isSun: look.kind === 'sun' };
  });

  const sun = new THREE.DirectionalLight(style.light, style.lightPower);
  sun.position.set(-40, 60, 40);
  group.add(sun, new THREE.HemisphereLight(style.horizon, style.ground?.low ?? '#1b2230', 0.75));

  let ground: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  if (style.ground) {
    const geometry = new THREE.PlaneGeometry(240, 300, 72, 90).rotateX(-Math.PI / 2);
    ground = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: groundVertex, fragmentShader: groundFragment,
      uniforms: {
        uOffset: { value: 0 }, uTime: { value: 0 }, uRoll: { value: style.ground.roll }, uWalls: { value: style.ground.walls },
        uKind: { value: { land: 0, water: 1, blocks: 2 }[style.ground.kind] }, uLow: { value: new THREE.Color(style.ground.low) },
        uHigh: { value: new THREE.Color(style.ground.high) }, uFog: { value: fog }, uLight: { value: new THREE.Color(style.light) },
        uFogRange: { value: new THREE.Vector2(...style.fog) }, uLeave: leave,
      },
    }));
    ground.position.set(0, groundY, -120);
    ground.frustumCulled = false;
    group.add(ground);
  }
  const props = createProps(sector, groundY + (style.ground?.kind === 'water' ? 0.2 : 0), (x, z) => (style.ground ? groundHeight(style.ground, x, z) : 0));
  group.add(props.group);

  return {
    group,
    sky,
    /** The light that makes the shadows on the ship. */
    sun,
    groundColor: style.ground?.low ?? '#0a0f18',
    fog,
    fogRange: style.fog,
    rock: style.rock,
    /** Leave the world for hyperspace, from 0 to 1. The planets fly past, the sky gets dark and the ground falls away. */
    leave(amount: number) {
      const near = amount ** 3;
      leave.value = Math.min(1, amount * 1.5);
      props.group.visible = amount < 0.6;
      for (const { group: item, x, y, isSun, fade } of bodies) {
        if (isSun) fade(Math.max(0, 1 - amount * 2.2));
        else item.position.set(x * (1 + near * 0.5), y * (1 + near * 0.5), -340 + near * 480);
      }
      if (stars) stars.opacity = 1 - amount;
      if (ground) ground.position.y = groundY - near * 260;
      props.group.position.y = -near * 260;
    },
    /** Move the ground. It moves by whole cells inside the shader, so the hills do not shake. */
    move(distance: number, time: number) {
      props.move(distance);
      for (const { uTime } of bodies) uTime.value = time;
      if (!ground) return;
      const whole = Math.floor(distance / CELL) * CELL;
      ground.position.z = -120 + (distance - whole);
      ground.material.uniforms.uOffset.value = (whole % 6000) + 120;
      ground.material.uniforms.uTime.value = time;
    },
  };
}
