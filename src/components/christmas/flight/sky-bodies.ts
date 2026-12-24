import * as THREE from 'three';
import { glowTexture } from './models';

/** The suns, the moons and the planets. Shaders draw them, so they are sharp at every size. */

export type BodyKind = 'sun' | 'living' | 'giant' | 'dayGiant' | 'moon';

const bodyVertex = /* glsl */ `
  varying vec3 vSurface; varying vec3 vNormalWorld; varying vec3 vToEye;
  void main() {
    vSurface = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vToEye = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const bodyNoise = /* glsl */ `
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
const livingFragment = /* glsl */ `
  uniform float uTime; uniform vec3 uSun; varying vec3 vSurface; varying vec3 vNormalWorld; varying vec3 vToEye;
  ${bodyNoise}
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

/** A sun: a very bright middle, a darker edge and hot gas that moves. */
const sunFragment = /* glsl */ `
  uniform float uTime; uniform float uFade; uniform vec3 uColor; varying vec3 vSurface; varying vec3 vNormalWorld; varying vec3 vToEye;
  ${bodyNoise}
  void main() {
    float facing = max(dot(normalize(vNormalWorld), normalize(vToEye)), 0.0);
    vec3 p = vSurface * 5.0 + vec3(0.0, uTime * 0.03, 0.0);
    float cells = layers(p * 2.6 + layers(p + 3.1) * 1.4);
    float spots = smoothstep(0.66, 0.74, layers(vSurface * 2.7 + 9.0));
    // The middle is almost white. The color shows near the edge.
    vec3 edge = mix(uColor, vec3(1.0, 0.93, 0.78), 0.4) * vec3(1.05, 0.99, 0.9);
    // Only a warm sun gets golden light. A pale sun stays white.
    float warm = smoothstep(0.02, 0.22, uColor.r - uColor.b);
    vec3 golden = mix(uColor * vec3(1.0, 0.92, 0.7), vec3(1.0, 0.95, 0.8), 0.55) * 1.14;
    vec3 middle = mix(mix(uColor, vec3(1.0), 0.8) * 1.14, golden, warm);
    edge = mix(mix(uColor, vec3(1.0), 0.6) * 1.08, edge * 1.08, warm);
    vec3 color = mix(edge, middle, smoothstep(0.0, 0.85, facing));
    color *= 1.0 + (cells - 0.47) * 0.2 * (1.2 - facing);
    color *= 1.0 - spots * 0.05;
    // The thick air near the ground makes the lower part more red.
    color *= mix(mix(vec3(1.0), vec3(1.0, 0.88, 0.7), warm), vec3(1.0), smoothstep(-1.0, 0.35, normalize(vNormalWorld).y));
    gl_FragColor = vec4(color, smoothstep(0.0, 0.5, facing) * uFade);
    #include <colorspace_fragment>
  }`;

/** A large planet of gas: bands, storms and thin haze. */
const giantFragment = /* glsl */ `
  uniform float uTime; uniform vec3 uSun; uniform vec3 uColor; uniform vec3 uSecond; varying vec3 vSurface; varying vec3 vNormalWorld; varying vec3 vToEye;
  ${bodyNoise}
  void main() {
    vec3 normal = normalize(vNormalWorld);
    vec3 toEye = normalize(vToEye);
    float turn = uTime * 0.004;
    vec3 p = vSurface; p.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xz;
    // Fast winds pull the edges of the bands into small waves.
    float wind = layers(vec3(p.x * 3.0, p.y * 10.0, p.z * 3.0));
    float curl = layers(vec3(p.x * 9.0 + wind * 3.0, p.y * 26.0, p.z * 9.0));
    float height = p.y + (wind - 0.47) * 0.1 + (curl - 0.47) * 0.028;
    // A great storm bends the bands around it.
    vec3 storm = normalize(vec3(-0.35, -0.3, 0.88));
    vec3 away = p - storm;
    float ring = length(vec3(away.x, away.y * 2.1, away.z)) / 0.27;
    height += exp(-ring * ring) * 0.09 * sign(p.y - storm.y);
    float bands = 0.5 + 0.5 * sin(height * 21.0 + sin(height * 8.0) * 2.2);
    float fine = 0.5 + 0.5 * sin(height * 74.0 + 1.3);
    float thin = layers(vec3(4.0, height * 46.0, 2.0));
    vec3 color = mix(uSecond, uColor, smoothstep(0.12, 0.88, bands));
    color = mix(color, uColor * 1.35 + 0.05, smoothstep(0.55, 0.95, thin) * 0.55);
    color = mix(color, uSecond * 0.6, fine * 0.2 * (1.0 - bands));
    color *= 0.74 + curl * 0.55;
    float eye = smoothstep(1.0, 0.45, ring);
    float swirl = 0.5 + 0.5 * sin(ring * 15.0 + atan(away.y * 2.1, away.x) * 2.0 + curl * 3.0);
    color = mix(color, mix(uSecond * vec3(1.25, 0.7, 0.5), uColor * 1.15, swirl * 0.6), eye * 0.85);
    color = mix(color, uSecond * 0.85, smoothstep(0.72, 0.98, abs(p.y)) * 0.6);
    float sunlight = dot(normal, uSun);
    float day = smoothstep(-0.16, 0.75, sunlight);
    vec3 lit = color * color * day * vec3(2.0, 1.9, 1.75);
    lit *= mix(vec3(1.4, 0.7, 0.45), vec3(1.0), smoothstep(-0.05, 0.35, sunlight));
    float rim = pow(1.0 - max(dot(normal, toEye), 0.0), 3.0);
    lit = mix(lit, (uColor * 0.75 + 0.12) * day, rim * 0.6);
    lit += color * vec3(0.004, 0.006, 0.012);
    #ifdef DAYLIGHT
      // In daylight, the sky covers the dark side and makes the colors pale.
      gl_FragColor = vec4(mix(color * color, vec3(0.62, 0.7, 0.66), 0.42) * 1.15, smoothstep(-0.25, 0.8, sunlight) * 0.62 * (1.0 - rim * 0.5));
    #else
      gl_FragColor = vec4(lit, 1.0);
    #endif
    #include <colorspace_fragment>
  }`;

/** A moon with craters. */
const moonFragment = /* glsl */ `
  uniform vec3 uSun; uniform vec3 uColor; varying vec3 vSurface; varying vec3 vNormalWorld; varying vec3 vToEye;
  ${bodyNoise}
  /** The height of a layer of craters: a flat floor and a high edge */
  float craters(vec3 p) {
    vec3 cell = floor(p); float sum = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 at = cell + vec3(x, y, z);
      vec3 middle = at + 0.2 + 0.6 * vec3(hash(at + 1.7), hash(at + 5.1), hash(at + 9.4));
      float size = 0.18 + 0.3 * hash(at + 3.3);
      float d = length(p - middle) / size;
      sum += smoothstep(1.35, 1.0, d) * 0.5 - smoothstep(1.0, 0.72, d) * 1.1;
    }
    return sum;
  }
  float ground(vec3 p) { return craters(p * 3.2) * 0.05 + craters(p * 7.5 + 4.0) * 0.022 + craters(p * 17.0 + 9.0) * 0.009 + layers(p * 5.0) * 0.07 + layers(p * 26.0) * 0.012; }
  void main() {
    vec3 p = vSurface;
    float here = ground(p);
    vec3 side = normalize(cross(p, vec3(0.31, 0.9, 0.2))), up = cross(p, side);
    vec3 bump = side * (ground(p + side * 0.006) - here) + up * (ground(p + up * 0.006) - here);
    vec3 normal = normalize(normalize(vNormalWorld) - bump * 62.0 * 0.5);
    float dark = smoothstep(0.46, 0.58, layers(p * 1.9 + 7.0));
    vec3 color = uColor * uColor * mix(1.0, 0.5, dark) * (0.75 + layers(p * 13.0) * 0.55);
    float light = max(dot(normal, uSun), 0.0) * smoothstep(-0.08, 0.12, dot(normalize(vNormalWorld), uSun));
    gl_FragColor = vec4(color * (light * 2.3 + 0.006), 1.0);
    #include <colorspace_fragment>
  }`;

const ringVertex = /* glsl */ `
  varying vec2 vFlat; varying vec3 vOut;
  void main() { vFlat = position.xy; vOut = mat3(modelMatrix) * position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Rings of ice and dust. The planet throws its shadow on them. */
const ringFragment = /* glsl */ `
  uniform vec3 uSun; uniform vec3 uColor; uniform float uSize; varying vec2 vFlat; varying vec3 vOut;
  ${bodyNoise}
  void main() {
    float far = length(vFlat) / uSize;
    float bands = layers(vec3(far * 26.0, 1.0, 2.0)) * 0.8 + noise(vec3(far * 70.0, 3.0, 1.0)) * 0.2;
    float gap = smoothstep(0.0, 0.012, abs(far - 1.93) - 0.022);
    float alpha = smoothstep(1.3, 1.42, far) * smoothstep(2.32, 2.22, far) * (0.25 + 0.75 * smoothstep(0.3, 0.62, bands)) * gap;
    float along = dot(vOut, uSun);
    float beside = length(vOut - uSun * along) / uSize;
    float shadow = along < 0.0 ? smoothstep(0.93, 1.05, beside) : 1.0;
    gl_FragColor = vec4(uColor * uColor * (0.55 + bands * 0.9) * (0.04 + shadow), alpha * 0.86);
    #include <colorspace_fragment>
  }`;

const AIR = 1.09;
/** The light comes from the upper right, so one side of a planet is dark. */
const SUN_WAY = new THREE.Vector3(0.86, 0.36, 0.2).normalize();

const FRAGMENTS: Record<BodyKind, string> = { sun: sunFragment, living: livingFragment, giant: giantFragment, dayGiant: giantFragment, moon: moonFragment };

interface BodyLook {
  size: number;
  kind: BodyKind;
  color: string;
  /** The color of the dark bands */
  second?: string;
  ring?: boolean;
}

/** Make a sun, a moon or a planet. `fade` hides a sun. */
export function createBody({ size, kind, color, second = color, ring }: BodyLook, haze: THREE.Color) {
  const group = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 }, uFade: { value: 1 }, uSun: { value: SUN_WAY }, uColor: { value: new THREE.Color(color).convertLinearToSRGB() },
    uSecond: { value: new THREE.Color(second).convertLinearToSRGB() }, uSize: { value: size },
  };
  const day = kind === 'dayGiant';
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(size, 128, 96),
    new THREE.ShaderMaterial({
      vertexShader: bodyVertex, fragmentShader: FRAGMENTS[kind], uniforms, transparent: kind === 'sun' || day,
      ...(day ? { depthWrite: false, defines: { DAYLIGHT: 1 } } : {}),
    }),
  );
  ball.rotation.set(0.35, 0.6, kind === 'giant' || day ? 0.32 : 0.28);
  group.add(ball);
  const glows: { mat: THREE.SpriteMaterial; opacity: number }[] = [];

  if (kind === 'sun') {
    // The bright air around the sun: a small strong light and a wide soft light
    // The air takes away green and blue, so the light around the sun is more orange than the sun.
    const warm = new THREE.Color(color).lerp(haze, 0.35);
    warm.g *= 0.8;
    warm.b *= 0.55;
    for (const [scale, opacity, tint] of [[2.7, 0.34, warm], [7, 0.13, warm], [20, 0.12, warm]] as const) {
      const mat = new THREE.SpriteMaterial({ map: glowTexture(), color: tint, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
      const glow = new THREE.Sprite(mat);
      glow.scale.setScalar(size * scale);
      glow.position.z = -size * 0.2;
      glow.renderOrder = -1;
      group.add(glow);
      glows.push({ mat, opacity });
    }
  }
  if (kind === 'living') {
    group.add(new THREE.Mesh(
      new THREE.SphereGeometry(size * AIR, 96, 64),
      new THREE.ShaderMaterial({
        vertexShader: bodyVertex, fragmentShader: airFragment, uniforms, side: THREE.BackSide,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        // The glow reaches full strength where the planet starts.
        defines: { AIR_EDGE: Math.sqrt(1 - 1 / AIR ** 2).toFixed(4) },
      }),
    ));
  }
  if (ring) {
    const rings = new THREE.Mesh(
      new THREE.RingGeometry(size * 1.28, size * 2.34, 220, 1),
      new THREE.ShaderMaterial({ vertexShader: ringVertex, fragmentShader: ringFragment, uniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    rings.rotation.set(-1.22, 0.24, 0);
    group.add(rings);
  }

  return {
    group,
    uTime: uniforms.uTime,
    fade(amount: number) {
      uniforms.uFade.value = amount;
      for (const { mat, opacity } of glows) mat.opacity = opacity * amount;
    },
  };
}
