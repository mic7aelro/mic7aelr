import * as THREE from 'three';
import type { SectorId } from '@/lib/flight/levels';
import { seededRandom } from '@/lib/paper-tear';
import { glowTexture } from './models';
import { createProps } from './props';

interface WorldStyle {
  top: string;
  horizon: string;
  light: string;
  lightPower: number;
  /** Where the fog starts and ends. */
  fog: [number, number];
  /** The ground. The value is null in open space. */
  ground: { low: string; high: string; roll: number; walls: number; kind: 'land' | 'water' | 'blocks' } | null;
  rock: string;
  stars: number;
  /** 0 is a clear sky and 1 is a closed sky. */
  clouds: number;
  /** The sun, the moon or a planet. */
  discs: { x: number; y: number; size: number; color: string; planet?: boolean; living?: boolean }[];
}

export const WORLDS: Record<SectorId, WorldStyle> = {
  pacific: {
    top: '#1c4f86', horizon: '#eab583', light: '#fff0d8', lightPower: 2.8, fog: [110, 260], rock: '#6d7a80', stars: 0, clouds: 0.62,
    ground: { low: '#062a42', high: '#2a7391', roll: 0.9, walls: 0, kind: 'water' }, discs: [{ x: 60, y: 22, size: 13, color: '#fff4d9' }],
  },
  gulf: {
    top: '#152a4d', horizon: '#e07f45', light: '#ffd0a0', lightPower: 2.7, fog: [100, 250], rock: '#7a6a5a', stars: 60, clouds: 0.45,
    ground: { low: '#0a2c3a', high: '#3f7f8a', roll: 0.7, walls: 0, kind: 'water' }, discs: [{ x: -22, y: 16, size: 19, color: '#ffe2ad' }],
  },
  desert: {
    top: '#2a66a3', horizon: '#dfb982', light: '#fff1d6', lightPower: 3, fog: [90, 250], rock: '#a87d53', stars: 0, clouds: 0.22,
    ground: { low: '#8a6440', high: '#d6ae7c', roll: 3.2, walls: 3, kind: 'land' }, discs: [{ x: 48, y: 74, size: 9, color: '#fffbe9' }],
  },
  mountains: {
    top: '#214b85', horizon: '#b3c4d2', light: '#fff6e6', lightPower: 2.8, fog: [100, 250], rock: '#7d6d60', stars: 0, clouds: 0.55,
    ground: { low: '#43462f', high: '#8f7b5d', roll: 3.4, walls: 17, kind: 'land' }, discs: [{ x: -52, y: 64, size: 8, color: '#ffffff' }],
  },
  storm: {
    top: '#0b1219', horizon: '#41525f', light: '#b7cbda', lightPower: 1.9, fog: [60, 210], rock: '#4a555d', stars: 0, clouds: 1,
    ground: { low: '#0b1e29', high: '#41626f', roll: 2.6, walls: 0, kind: 'water' }, discs: [],
  },
  tatooine: {
    top: '#2b5b90', horizon: '#e3a262', light: '#ffe3b8', lightPower: 2.9, fog: [95, 250], rock: '#b07a4c', stars: 0, clouds: 0.18,
    ground: { low: '#8e6140', high: '#d9a873', roll: 2.6, walls: 5, kind: 'land' },
    discs: [{ x: -26, y: 30, size: 13, color: '#fff3d2' }, { x: 6, y: 21, size: 9, color: '#ffc890' }],
  },
  hoth: {
    top: '#3f759f', horizon: '#c6dbe6', light: '#ffffff', lightPower: 2.2, fog: [70, 235], rock: '#bcd6e0', stars: 0, clouds: 0.5,
    ground: { low: '#7299b3', high: '#dcebf3', roll: 3, walls: 11, kind: 'land' }, discs: [{ x: 44, y: 46, size: 7, color: '#ffffff' }],
  },
  endor: {
    top: '#4d7f8c', horizon: '#aebf93', light: '#fff2c4', lightPower: 2.4, fog: [55, 200], rock: '#5d5a4a', stars: 0, clouds: 0.4,
    ground: { low: '#1f3319', high: '#56702f', roll: 2, walls: 6, kind: 'land' }, discs: [{ x: 40, y: 92, size: 26, color: '#dfe6d5' }],
  },
  asteroids: {
    top: '#03050b', horizon: '#131d30', light: '#ffe6c9', lightPower: 3.2, fog: [140, 260], rock: '#7b7068', stars: 1600, clouds: 0, ground: null,
    discs: [{ x: 78, y: 26, size: 44, color: '#c98659', planet: true }, { x: -90, y: 62, size: 9, color: '#a9b4bd', planet: true }],
  },
  deathstar: {
    top: '#020308', horizon: '#1b222c', light: '#dbe6ff', lightPower: 2.6, fog: [80, 230], rock: '#66717c', stars: 1100, clouds: 0,
    ground: { low: '#2d343d', high: '#7b8690', roll: 1.5, walls: 10, kind: 'blocks' }, discs: [{ x: -92, y: 74, size: 46, color: '#5f9a6b', planet: true, living: true }],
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

const groundFragment = /* glsl */ `
  uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uFog; uniform vec3 uLight; uniform vec2 uFogRange; uniform float uKind; uniform float uTime;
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
    gl_FragColor = vec4(mix(color, uFog, smoothstep(uFogRange.x * 0.55, uFogRange.y, vDepth)), 1.0);
    #include <colorspace_fragment>
  }`;

const skyVertex = /* glsl */ `varying vec3 vPlace; void main() { vPlace = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const skyFragment = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunColor; uniform float uClouds; varying vec3 vPlace;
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
    color += uSunColor * (pow(facing, 9.0) * 0.2 + pow(facing, 70.0) * 0.5);
    if (uClouds > 0.0) {
      // Clouds get flat and thin near the horizon.
      vec2 place = way.xz / (up + 0.16) * vec2(0.9, 1.5);
      float thick = layers(place * 1.25);
      float cloud = smoothstep(0.62 - uClouds * 0.32, 0.86, thick) * smoothstep(0.015, 0.16, up);
      float lit = clamp((layers(place * 1.25 + uSun.xz * 0.22) - thick) * -2.6 + 0.55, 0.0, 1.0);
      vec3 cloudColor = mix(mix(uTop, uHorizon, 0.42) * 0.72, mix(uHorizon, vec3(1.0), 0.45) + uSunColor * 0.12, lit);
      color = mix(color, cloudColor, cloud * min(0.9, 0.55 + uClouds * 0.35));
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;

const planetVertex = /* glsl */ `
  varying vec3 vSurface; varying vec3 vNormalWorld; varying vec3 vToEye;
  void main() {
    vSurface = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vToEye = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const planetNoise = /* glsl */ `
  float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float layers(vec3 p) {
    float sum = 0.0, size = 0.5;
    for (int i = 0; i < 5; i++) { sum += noise(p) * size; p = p * 2.03 + 11.7; size *= 0.5; }
    return sum;
  }`;

/** A planet with sea, forest, mountains, ice and clouds. The far side is in the night. */
const planetFragment = /* glsl */ `
  uniform float uTime; uniform vec3 uSun; varying vec3 vSurface; varying vec3 vNormalWorld; varying vec3 vToEye;
  ${planetNoise}
  void main() {
    vec3 normal = normalize(vNormalWorld);
    vec3 toEye = normalize(vToEye);
    vec3 p = vSurface * 2.1 + 4.0;
    vec3 bend = vec3(noise(p * 1.6 + 1.7), noise(p * 1.6 + 8.3), noise(p * 1.6 + 5.1)) - 0.5;
    float height = layers(p + bend * 0.7) + 0.045;
    float land = smoothstep(0.495, 0.512, height);
    float ridge = layers(vSurface * 9.0 + bend * 2.0);

    vec3 sea = mix(vec3(0.004, 0.03, 0.05), vec3(0.02, 0.13, 0.13), smoothstep(0.42, 0.5, height));
    vec3 ground = mix(vec3(0.012, 0.055, 0.022), vec3(0.055, 0.125, 0.04), smoothstep(0.35, 0.65, ridge));
    ground = mix(ground, vec3(0.12, 0.13, 0.085), smoothstep(0.62, 0.74, height + (ridge - 0.5) * 0.12));
    ground *= 0.65 + ridge * 0.7;
    vec3 color = mix(sea, ground, land);
    float ice = smoothstep(0.86, 0.95, abs(vSurface.y) + (ridge - 0.5) * 0.22);
    color = mix(color, vec3(0.72, 0.8, 0.86), ice);

    // The clouds turn slowly. They also make soft shadows on the ground.
    float turn = uTime * 0.006;
    mat2 spin = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
    vec3 sky = vSurface; sky.xz = spin * sky.xz;
    vec3 swirl = vec3(noise(sky * 3.0 + 2.0), noise(sky * 3.0 + 7.0), noise(sky * 3.0 + 13.0)) - 0.5;
    vec3 place = sky * vec3(3.2, 5.2, 3.2) + swirl * 1.9;
    float cloud = smoothstep(0.5, 0.72, layers(place));
    float shadow = smoothstep(0.5, 0.72, layers(place + uSun * 0.09));
    color *= 1.0 - shadow * 0.5 * (1.0 - cloud);

    float sunlight = dot(normal, uSun);
    float day = smoothstep(-0.1, 0.5, sunlight);
    vec3 halfway = normalize(uSun + toEye);
    float glint = pow(max(dot(normal, halfway), 0.0), 42.0) * (1.0 - land) * (1.0 - ice) * (1.0 - cloud);
    color = mix(color, vec3(0.82, 0.86, 0.9), cloud * 0.92);
    vec3 lit = color * day * vec3(1.9, 1.82, 1.7) + vec3(1.0, 0.86, 0.66) * glint * 0.75 * day;
    // The light is orange where the day ends.
    lit *= mix(vec3(1.5, 0.72, 0.42), vec3(1.0), smoothstep(-0.02, 0.4, sunlight));
    lit += color * vec3(0.012, 0.018, 0.035);

    // The air is blue at the edge of the planet.
    float rim = pow(1.0 - max(dot(normal, toEye), 0.0), 2.6);
    lit = mix(lit, vec3(0.3, 0.62, 0.8) * day, rim * 0.75);
    gl_FragColor = vec4(lit, 1.0);
    #include <colorspace_fragment>
  }`;

/** The glow of the air around the planet. */
const airFragment = /* glsl */ `
  uniform vec3 uSun; varying vec3 vSurface; varying vec3 vNormalWorld; varying vec3 vToEye;
  void main() {
    // This is the back of a larger ball, so the normal points away from the camera.
    float facing = max(-dot(normalize(vNormalWorld), normalize(vToEye)), 0.0);
    float glow = pow(clamp(facing / AIR_EDGE, 0.0, 1.0), 3.5) * 0.6;
    float day = smoothstep(-0.25, 0.55, dot(normalize(vNormalWorld), uSun));
    gl_FragColor = vec4(vec3(0.28, 0.66, 0.85) * glow * day, 1.0);
    #include <colorspace_fragment>
  }`;

const AIR = 1.09;

function createLivingPlanet(size: number, at: THREE.Vector3) {
  // The light comes from the upper right, so one side of the planet is dark.
  const sun = new THREE.Vector3(0.86, 0.36, 0.2).normalize();
  const uniforms = { uTime: { value: 0 }, uSun: { value: sun } };
  const planet = new THREE.Group();
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(size, 128, 96),
    new THREE.ShaderMaterial({ vertexShader: planetVertex, fragmentShader: planetFragment, uniforms }),
  );
  ball.rotation.set(0.35, 0.6, 0.28);
  const air = new THREE.Mesh(
    new THREE.SphereGeometry(size * AIR, 96, 64),
    new THREE.ShaderMaterial({
      vertexShader: planetVertex, fragmentShader: airFragment, uniforms, side: THREE.BackSide,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      // The glow reaches full strength where the planet starts.
      defines: { AIR_EDGE: Math.sqrt(1 - 1 / AIR ** 2).toFixed(4) },
    }),
  );
  planet.add(ball, air);
  planet.position.copy(at);
  return { planet, uniforms };
}

/** Bands and storms for a planet. */
function planetTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const random = seededRandom(41);
    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 3 + random() * 14) {
      const shade = 130 + Math.floor(random() * 125);
      ctx.fillStyle = `rgba(${shade}, ${shade - 8}, ${shade - 18}, 0.6)`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const [wave, start] = [2 + random() * 5, random() * 6];
      for (let x = 0; x <= 1024; x += 16) ctx.lineTo(x, y + Math.sin((x / 1024) * Math.PI * 8 + start) * wave);
      ctx.lineTo(1024, y + 16);
      ctx.lineTo(0, y + 16);
      ctx.fill();
    }
    for (let i = 0; i < 26; i += 1) {
      ctx.fillStyle = `rgba(${random() > 0.5 ? '255, 250, 240' : '92, 74, 60'}, ${0.12 + random() * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(random() * 1024, random() * 512, 12 + random() * 60, 4 + random() * 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** One world: the sky, the light, the stars, the ground and the things on it. */
export function createWorld(sector: SectorId) {
  const style = WORLDS[sector];
  const group = new THREE.Group();
  const fog = new THREE.Color(style.horizon);
  const random = seededRandom(9);
  const [mainDisc] = style.discs;
  const sunWay = new THREE.Vector3(mainDisc?.x ?? -60, mainDisc?.y ?? 90, -340).normalize();

  const sky = new THREE.Group();
  group.add(sky);
  sky.add(new THREE.Mesh(
    new THREE.SphereGeometry(420, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, vertexShader: skyVertex, fragmentShader: skyFragment,
      uniforms: {
        uTop: { value: new THREE.Color(style.top) }, uHorizon: { value: fog }, uClouds: { value: style.clouds },
        uSun: { value: sunWay }, // A planet does not glow.
        uSunColor: { value: mainDisc && !mainDisc.planet ? new THREE.Color(style.light) : new THREE.Color(0, 0, 0) },
      },
    }),
  ));

  if (style.stars) {
    const points = new Float32Array(style.stars * 3);
    for (let i = 0; i < style.stars; i += 1) {
      const angle = (random() - 0.5) * Math.PI * 1.7;
      const height = style.ground ? random() * 1.2 + 0.08 : (random() - 0.5) * 2.6;
      points.set([Math.sin(angle) * 380, height * 230, -Math.cos(angle) * 380], i * 3);
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(points, 3));
    group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ map: glowTexture(), color: '#ffffff', size: 5, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  }

  let living: ReturnType<typeof createLivingPlanet> | null = null;
  for (const { x, y, size, color, planet, living: hasLife } of style.discs) {
    if (hasLife) {
      living = createLivingPlanet(size, new THREE.Vector3(x, y, -340));
      group.add(living.planet);
      continue;
    }
    const disc = new THREE.Mesh(
      new THREE.SphereGeometry(size, 96, 64),
      planet ? new THREE.MeshStandardMaterial({ color, map: planetTexture(), roughness: 1, fog: false, envMapIntensity: 0 }) : new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false }),
    );
    disc.position.set(x, y, -340);
    group.add(disc);
  }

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
        uFogRange: { value: new THREE.Vector2(...style.fog) },
      },
    }));
    ground.position.set(0, GROUND_Y, -120);
    ground.frustumCulled = false;
    group.add(ground);
  }
  const props = createProps(sector, GROUND_Y + (style.ground?.kind === 'water' ? 0.2 : 0.4));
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
    /** Move the ground. It moves by whole cells inside the shader, so the hills do not shake. */
    move(distance: number, time: number) {
      props.move(distance);
      if (living) living.uniforms.uTime.value = time;
      if (!ground) return;
      const whole = Math.floor(distance / CELL) * CELL;
      ground.position.z = -120 + (distance - whole);
      ground.material.uniforms.uOffset.value = (whole % 6000) + 120;
      ground.material.uniforms.uTime.value = time;
    },
  };
}
