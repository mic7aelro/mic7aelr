import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SectorId } from '@/lib/flight/levels';
import { campaignOf, type AwardShip, type ShipId } from '@/lib/flight/save';
import { findTarget, isEnemy, isLow, type Entity, type FlightState } from '@/lib/flight/sim';
import { shadowType } from './build';
import { PARTY_COLORS, SHOT_COLORS, TRAILS, createEnemy, createMissile, createRepair, createShip, glowTexture, type EnemyKind } from './models';
import { createCarrier } from './props';
import { hotDog } from './recliner';
import { surface, wrapSides } from './surfaces';
import { createCeremony, createTrophyRoom } from './trophy-room';
import { createWorld } from './worlds';

const PARTICLES = 420;
const STREAKS = 420;
const TRAIL_LENGTH = 34;
const DECK_Y = -0.95;
/** The dark blue of hyperspace */
const LEAVE_FOG = new THREE.Color(0.0012, 0.0052, 0.0273);
/** Seconds of the scene after a win. */
export const OUTRO_SECONDS = 3.4;

const ramp = (value: number, from: number, to: number) => Math.max(0, Math.min(1, (value - from) / (to - from)));

function disposeTree(root: THREE.Object3D) {
  root.traverse((item) => {
    const mesh = item as THREE.Mesh;
    mesh.geometry?.dispose();
    for (const mat of [mesh.material].flat()) {
      const painted = mat as THREE.MeshStandardMaterial | undefined;
      for (const map of [painted?.map, painted?.bumpMap, painted?.roughnessMap]) map?.dispose();
      mat?.dispose();
    }
  });
}

/** Draws the hangar and the flight. The rules are in `src/lib/flight/sim.ts`. */
export function createFlightView(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Start sharp. If the phone cannot draw fast enough, the view lowers the sharpness.
  let sharpness = Math.min(window.devicePixelRatio || 1, 2.5);
  let slowFrames = 0;
  let size = { width: 1, height: 1 };
  renderer.setPixelRatio(sharpness);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 900);

  // The ship makes shadows on itself.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = shadowType();

  // The paint and the glass reflect the sky and the ground of the world.
  const environment = new THREE.PMREMGenerator(renderer);
  let reflections: THREE.WebGLRenderTarget | null = null;
  function reflectWorld() {
    const room = new THREE.Scene();
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(400, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(world.groundColor).lerp(world.fog, 0.3), fog: false }),
    );
    floor.position.y = -12;
    // Two soft lamps give clear highlights, also in dark space.
    const lampMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 5), fog: false, side: THREE.DoubleSide });
    const lamps = [[-90, 120, 60, 80], [140, 60, 40, 26]].map(([x, y, z, wide]) => {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 0.5), lampMaterial);
      lamp.position.set(x, y, z);
      lamp.lookAt(0, 0, 0);
      return lamp;
    });
    room.add(world.sky, floor, ...lamps);
    const next = environment.fromScene(room, 0.015, 1, 900);
    world.group.add(world.sky);
    floor.geometry.dispose();
    floor.material.dispose();
    lamps.forEach((lamp) => lamp.geometry.dispose());
    lampMaterial.dispose();
    reflections?.dispose();
    reflections = next;
    scene.environment = next.texture;
    scene.environmentIntensity = 0.9;

    const { sun } = world;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.025;
    Object.assign(sun.shadow.camera, { left: -4.4, right: 4.4, top: 4.4, bottom: -4.4, near: 1, far: 60 });
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun.target);
  }

  /** The sun follows the ship, so its small shadow area always covers the ship. */
  function moveSun() {
    world.sun.target.position.copy(ship.position);
    world.sun.position.set(ship.position.x - 11, ship.position.y + 19, ship.position.z + 7);
  }

  let world = createWorld('pacific');
  let sector: SectorId = 'pacific';
  let outro = 0;
  let deckAt = 0;
  let ship = new THREE.Group();
  let shipId: ShipId | null = null;
  let distance = 0;
  let shake = 0;
  let bank = 0;
  let nose = 0;
  scene.add(world.group, ship);

  const carrier = createCarrier();
  carrier.visible = false;
  scene.add(carrier);

  // The star lines of hyperspace
  const streakPlaces = new Float32Array(STREAKS * 6);
  const streakSeeds = Array.from({ length: STREAKS }, () => {
    const angle = Math.random() * Math.PI * 2;
    const radius = 5 + Math.random() ** 0.6 * 60;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: Math.random() * 320, speed: 0.7 + Math.random() * 0.6 };
  });
  const streakShape = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(streakPlaces, 3));
  const streakMaterial = new THREE.LineBasicMaterial({ color: '#bcd9ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const streaks = new THREE.LineSegments(streakShape, streakMaterial);
  streaks.frustumCulled = false;
  streaks.visible = false;
  // The end of the tunnel has a wide blue light without an edge. A small round light looks like a planet.
  const tunnel = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vWay; void main() {
        float ahead = max(-normalize(vWay).z, 0.0);
        gl_FragColor = vec4(vec3(0.0012, 0.0052, 0.0273) + vec3(0.03, 0.13, 0.42) * pow(ahead, 9.0) * 0.55, 1.0);
        #include <colorspace_fragment>
      }`,
    }),
  );
  tunnel.visible = false;
  const flash = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({ color: '#e8f2ff', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false }),
  );
  flash.position.z = -0.5;
  flash.renderOrder = 10;
  camera.add(flash);
  scene.add(camera, streaks, tunnel);

  /** Draw the star lines. `pull` makes them longer, from 0 to 1. */
  function moveStreaks(time: number, pull: number, travel: number) {
    streakSeeds.forEach(({ x, y, z, speed }, i) => {
      const near = ((z + travel * speed) % 320) - 300;
      const length = 0.4 + pull * 70 * speed;
      streakPlaces.set([x, y, near, x, y, near - length], i * 6);
    });
    streakShape.attributes.position.needsUpdate = true;
    streakMaterial.opacity = Math.min(1, 0.25 + pull);
    streakMaterial.color.setHSL(0.6, 1, 0.8 - pull * 0.1 + Math.sin(time * 9) * 0.03);
  }

  // A light behind the camera keeps the ship clear in the dark worlds.
  const shipLight = new THREE.DirectionalLight('#cfe0ff', 0.55);
  shipLight.position.set(9, 3, 12);
  scene.add(shipLight);

  // The engines and the guns throw light on the ship.
  const engineLight = new THREE.PointLight('#ff9a55', 0, 6, 1.6);
  const gunLight = new THREE.PointLight('#ffd08a', 0, 9, 1.5);
  const muzzle = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  muzzle.scale.setScalar(1.7);
  let gunFlash = 0;
  scene.add(engineLight, gunLight, muzzle);

  // A trail is a thin band that starts at the ship and moves back with the air.
  const trailMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const trails = [0, 1].map(() => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_LENGTH * 6), 3));
    shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_LENGTH * 8), 4));
    const index: number[] = [];
    for (let i = 0; i < TRAIL_LENGTH - 1; i += 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    shape.setIndex(index);
    const mesh = new THREE.Mesh(shape, trailMaterial);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, spots: [] as { x: number; y: number; z: number; strength: number }[] };
  });
  const trailPlace = new THREE.Vector3();
  const trailColor = new THREE.Color();

  function moveTrails(dt: number, speed: number, turn: number) {
    const style = TRAILS[shipId ?? 'f16'];
    trailColor.set(style.color);
    trails.forEach(({ mesh, spots }, side) => {
      if (dt > 0) {
        for (const spot of spots) {
          spot.z += speed * dt * 0.55;
          spot.strength -= dt * (style.vapor ? 0.7 : 1.9);
        }
        ship.localToWorld(trailPlace.set(...style.points[side]));
        spots.unshift({ x: trailPlace.x, y: trailPlace.y, z: trailPlace.z, strength: style.vapor ? ramp(turn, 6, 14) * 0.3 : 0.24 });
        spots.length = Math.min(spots.length, TRAIL_LENGTH);
      }
      const [place, color] = [mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('color')];
      for (let i = 0; i < TRAIL_LENGTH; i += 1) {
        const spot = spots[Math.min(i, spots.length - 1)];
        if (!spot) continue;
        const wide = style.width * (style.vapor ? 0.4 + i * 0.02 : 1 - i / TRAIL_LENGTH);
        place.setXYZ(i * 2, spot.x - wide, spot.y, spot.z);
        place.setXYZ(i * 2 + 1, spot.x + wide, spot.y + wide * 0.4, spot.z);
        const alpha = i >= spots.length ? 0 : Math.max(0, spot.strength);
        for (const n of [i * 2, i * 2 + 1]) color.setXYZW(n, trailColor.r, trailColor.g, trailColor.b, alpha);
      }
      place.needsUpdate = true;
      color.needsUpdate = true;
      mesh.visible = ship.visible && spots.length > 1;
    });
  }

  function clearTrails() {
    for (const trail of trails) {
      trail.spots = [];
      trail.mesh.visible = false;
    }
  }

  /** `power` is the strength of the engines, from 0 to 1. */
  function lightShip(dt: number, time: number, power: number) {
    const [, , back] = TRAILS[shipId ?? 'f16'].points[0];
    engineLight.position.set(ship.position.x, ship.position.y + 0.3, ship.position.z + Math.max(back, 1.6) + 1);
    if (['f16', 'f14'].includes(shipId ?? '')) engineLight.position.z += 0.6;
    engineLight.intensity = ship.visible ? power * (5 + (calm ? 0 : Math.sin(time * 40) * 1.2)) : 0;
    gunFlash = Math.max(0, gunFlash - dt * 14);
    gunLight.position.set(ship.position.x, ship.position.y + 0.5, ship.position.z - 3.6);
    gunLight.intensity = gunFlash * 16;
    gunLight.color.set(SHOT_COLORS[shipId ?? 'f16']);
    muzzle.position.set(ship.position.x, ship.position.y, ship.position.z - 3.7);
    muzzle.material.color.copy(gunLight.color);
    muzzle.material.opacity = gunFlash * 0.9;
  }

  // Shared shapes. The view uses them again for every object of the same kind.
  // A shot of the pilot has a bright core and a colored glow.
  const shotShape = new THREE.CapsuleGeometry(0.035, 3.2, 6, 14).rotateX(Math.PI / 2);
  const shotGlowShape = new THREE.CapsuleGeometry(0.1, 3.5, 8, 18).rotateX(Math.PI / 2);
  const shotCore = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, toneMapped: false });
  // An enemy laser has a white core and a bright glow. It points along its path.
  const boltShape = new THREE.CapsuleGeometry(0.055, 13, 6, 12).rotateX(Math.PI / 2);
  const boltGlowShape = new THREE.CapsuleGeometry(0.15, 13.4, 8, 16).rotateX(Math.PI / 2);
  const boltMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, toneMapped: false });
  const boltGlow = new THREE.MeshBasicMaterial({
    color: '#ff5a1f', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  });
  const boltColor = new THREE.MeshBasicMaterial({ color: '#ff5a1f', transparent: true, opacity: 0.5, depthWrite: false, fog: false, toneMapped: false });
  const shotMaterials = Object.fromEntries(
    Object.entries(SHOT_COLORS).map(([id, color]) => [id, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.62, depthWrite: false, fog: false, toneMapped: false })]),
  ) as Record<ShipId, THREE.MeshBasicMaterial>;
  const partyMaterials = PARTY_COLORS.map((color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, fog: false, toneMapped: false }));
  const missileModel = createMissile();
  const snackModel = hotDog();
  const ringShape = new THREE.TorusGeometry(1, 0.05, 14, 80);
  const ringMaterial = new THREE.MeshBasicMaterial({ color: '#ffd27a' });
  const nextRingMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const repairModel = createRepair();
  const rockShapes = [1, 2, 3].map((seed) => {
    const shape = mergeVertices(new THREE.IcosahedronGeometry(1, 14).deleteAttribute('normal').deleteAttribute('uv'));
    const place = shape.getAttribute('position');
    const point = new THREE.Vector3();
    for (let i = 0; i < place.count; i += 1) {
      point.fromBufferAttribute(place, i);
      const large = 0.24 * Math.sin(point.x * 3.1 + seed * 2) * Math.cos(point.y * 2.7 + seed) + 0.12 * Math.sin(point.z * 5 + seed * 3);
      const small = 0.045 * Math.sin(point.x * 13 + seed) * Math.sin(point.y * 11) * Math.sin(point.z * 12);
      const crater = Math.max(0, 0.42 - point.distanceTo(new THREE.Vector3(Math.sin(seed), Math.cos(seed * 2), 0.5).normalize())) * -0.7;
      point.multiplyScalar(0.92 + large + small + crater);
      place.setXYZ(i, point.x, point.y, point.z);
    }
    shape.computeVertexNormals();
    return wrapSides(shape);
  });
  const rockMaterial = surface('rock', '#ffffff', 1.5, { envMapIntensity: 0.25, bumpScale: 5 });
  rockMaterial.color.set(world.rock).multiplyScalar(1.3);
  let rival: ShipId | null = null;
  let enemyModels = new Map<EnemyKind, THREE.Group>();
  /** Jets meet machines without a crew. The A-wing meets TIE fighters, and the TIE fighter meets A-wings. */
  function enemyModel(kind: EnemyKind) {
    let model = enemyModels.get(kind);
    if (!model) {
      model = createEnemy(kind, rival);
      enemyModels.set(kind, model);
    }
    return model.clone();
  }

  // The aim marker
  const aim = new THREE.Group();
  const aimMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthTest: false, fog: false });
  aim.add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 6, 4).rotateZ(Math.PI / 4), aimMaterial));
  const farAim = new THREE.Mesh(new THREE.TorusGeometry(2, 0.09, 6, 4).rotateZ(Math.PI / 4), aimMaterial);
  scene.add(aim, farAim);

  const particlePlaces = new Float32Array(PARTICLES * 3).fill(9999);
  const particleColors = new Float32Array(PARTICLES * 3);
  const particles = Array.from({ length: PARTICLES }, () => ({ vx: 0, vy: 0, vz: 0, life: 0, wet: false }));
  let nextParticle = 0;
  const particleShape = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(particlePlaces, 3))
    .setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
  const sparks = new THREE.Points(particleShape, new THREE.PointsMaterial({
    size: 1.5, map: glowTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sparks.frustumCulled = false;
  scene.add(sparks);

  function burst(x: number, y: number, z: number, size: number) {
    const count = Math.min(70, Math.round(10 + size * 13));
    for (let i = 0; i < count; i += 1) {
      const n = nextParticle;
      nextParticle = (nextParticle + 1) % PARTICLES;
      const direction = new THREE.Vector3().randomDirection().multiplyScalar((3 + Math.random() * 13) * Math.sqrt(size));
      Object.assign(particles[n], { vx: direction.x, vy: direction.y, vz: direction.z, life: 0.4 + Math.random() * 0.6, wet: false });
      particlePlaces.set([x, y, z], n * 3);
    }
  }

  /** Drops of water go up and fall down again. `force` is the speed of the highest drops. */
  function spray(x: number, y: number, z: number, count: number, wide: number, force: number) {
    for (let i = 0; i < count; i += 1) {
      const n = nextParticle;
      nextParticle = (nextParticle + 1) % PARTICLES;
      const [angle, out] = [Math.random() * Math.PI * 2, Math.random()];
      Object.assign(particles[n], {
        vx: Math.cos(angle) * out * force * 0.4, vy: force * (1 - out * 0.6) * (0.5 + Math.random() * 0.5), vz: Math.sin(angle) * out * force * 0.4,
        life: 0.5 + Math.random() * 0.9, wet: true,
      });
      particlePlaces.set([x + Math.cos(angle) * wide * Math.random(), y, z + Math.sin(angle) * wide * Math.random()], n * 3);
    }
  }

  function moveParticles(dt: number, speed: number) {
    particles.forEach((particle, n) => {
      if (particle.life <= 0) return;
      particle.life -= dt;
      const i = n * 3;
      if (particle.life <= 0) {
        particlePlaces[i] = 9999;
        return;
      }
      if (particle.wet) particle.vy -= 20 * dt;
      particlePlaces[i] += particle.vx * dt;
      particlePlaces[i + 1] += particle.vy * dt;
      particlePlaces[i + 2] += (particle.vz + speed * 0.4) * dt;
      const heat = Math.min(1, particle.life * 1.6);
      if (particle.wet) particleColors.set([heat * 0.62, heat * 0.74, heat * 0.8], i);
      else particleColors.set([heat, heat * heat * 0.65, heat ** 4 * 0.5], i);
    });
    particleShape.attributes.position.needsUpdate = true;
    particleShape.attributes.color.needsUpdate = true;
  }

  const models = new Map<number, THREE.Object3D>();
  function modelFor(entity: Entity): THREE.Object3D {
    const { kind } = entity;
    if (kind === 'drone' || kind === 'hunter' || kind === 'heavy' || kind === 'boss') return enemyModel(kind);
    if (kind === 'shot') {
      const shot = new THREE.Group();
      shot.add(new THREE.Mesh(shotShape, shotCore), new THREE.Mesh(shotGlowShape, shipId === 'recliner' ? partyMaterials[entity.id % partyMaterials.length] : shotMaterials[shipId ?? 'f16']));
      return shot;
    }
    if (kind === 'bolt') {
      const bolt = new THREE.Group();
      // The solid color keeps the laser clear in a bright sky. The glow shows in the dark.
      bolt.add(new THREE.Mesh(boltShape, boltMaterial), new THREE.Mesh(boltGlowShape, boltColor), new THREE.Mesh(boltGlowShape, boltGlow));
      return bolt;
    }
    if (kind === 'missile') return (shipId === 'recliner' ? snackModel : missileModel).clone();
    const mesh = kind === 'ring' ? new THREE.Mesh(ringShape, ringMaterial)
      : kind === 'repair' ? repairModel.clone()
        : new THREE.Mesh(rockShapes[entity.id % rockShapes.length], rockMaterial);
    if (kind !== 'repair') mesh.scale.setScalar(entity.radius);
    return mesh;
  }

  function clearModels() {
    for (const model of models.values()) scene.remove(model);
    models.clear();
  }

  function setWorld(next: SectorId) {
    if (next === sector && reflections) return;
    if (next !== sector) {
      scene.remove(world.sun.target);
      scene.remove(world.group);
      disposeTree(world.group);
      world = createWorld(next);
      sector = next;
      scene.add(world.group);
      rockMaterial.color.set(world.rock).multiplyScalar(1.3);
    }
    scene.fog = new THREE.Fog(world.fog, ...world.fogRange);
    reflectWorld();
  }
  setWorld('pacific');

  function moveFlames(root: THREE.Object3D, time: number) {
    root.traverse((item) => {
      if (item.name === 'halo') (item as THREE.Sprite).material.opacity = 0.5 + (calm ? 0 : Math.sin(time * 38 + item.position.x) * 0.07);
      if (item.name === 'flame') item.scale.z = 0.85 + Math.sin(time * 47 + item.position.x * 9) * 0.1 + (calm ? 0 : Math.random() * 0.12);
    });
  }

  function setSize(width: number, height: number) {
    size = { width, height };
    renderer.setPixelRatio(sharpness);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect > 1.5 ? 54 : 62;
    camera.updateProjectionMatrix();
    trophyRoom?.resize(width, height);
    ceremony?.resize(width, height);
  }

  // The view builds these rooms only when the pilot opens them.
  let trophyRoom: ReturnType<typeof createTrophyRoom> | null = null;
  let ceremony: ReturnType<typeof createCeremony> | null = null;

  function render(dt: number, room?: { scene: THREE.Scene; camera: THREE.Camera }) {
    if (!room) moveSun();
    renderer.render(room?.scene ?? scene, room?.camera ?? camera);
    // About 38 pictures each second is the limit for smooth flight.
    slowFrames = dt > 0.026 && dt < 0.09 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 45 && sharpness > 1) {
      sharpness = Math.max(1, sharpness * 0.8);
      slowFrames = 0;
      setSize(size.width, size.height);
    }
  }

  function hideOutro() {
    outro = 0;
    streaks.visible = false;
    tunnel.visible = false;
    world.group.visible = true;
    world.leave(0);
    const fog = scene.fog as THREE.Fog | null;
    fog?.color.copy(world.fog);
    if (fog) [fog.near, fog.far] = world.fogRange;
    (flash.material as THREE.MeshBasicMaterial).opacity = 0;
  }

  return {
    resize: setSize,
    setWorld,

    setShip(id: ShipId) {
      if (id === shipId) return;
      scene.remove(ship);
      disposeTree(ship);
      ship = createShip(id);
      ship.traverse((item) => {
        const mesh = item as THREE.Mesh;
        const lit = mesh.isMesh && (mesh.material as THREE.Material).type === 'MeshStandardMaterial';
        mesh.castShadow = lit && item.name !== 'label';
        mesh.receiveShadow = lit;
      });
      shipId = id;
      scene.add(ship);
      const nextRival = campaignOf(id) === 'jets' ? null : id === 'tie' ? 'awing' : 'tie';
      if (nextRival !== rival) {
        clearModels();
        for (const model of enemyModels.values()) disposeTree(model);
        enemyModels = new Map();
        rival = nextRival;
        const laser = rival === 'tie' ? '#35ff4d' : rival === 'awing' ? '#ff2f2f' : '#ff5a1f';
        boltGlow.color.set(laser);
        boltColor.color.set(laser);
      }
    },

    /** Prepare the view for a new mission. */
    begin(level: { sector: SectorId }) {
      clearModels();
      clearTrails();
      hideOutro();
      setWorld(level.sector);
      deckAt = 0;
      bank = 0;
      nose = 0;
      carrier.visible = ['pacific', 'gulf', 'storm'].includes(level.sector);
    },

    drawTrophies(time: number, dt: number, earned: AwardShip[]) {
      if (!trophyRoom) {
        trophyRoom = createTrophyRoom(renderer);
        trophyRoom.resize(size.width, size.height);
      }
      trophyRoom.draw(time, earned, calm);
      render(dt, trophyRoom);
    },

    /** `time` and `gift` are seconds since the ceremony and the reward started. */
    drawCeremony(time: number, dt: number, gift: number | null) {
      if (!ceremony) {
        ceremony = createCeremony(renderer);
        ceremony.resize(size.width, size.height);
      }
      ceremony.draw(time, gift, calm);
      render(dt, ceremony);
    },

    drawHangar(time: number, dt: number) {
      clearModels();
      hideOutro();
      aim.visible = false;
      farAim.visible = false;
      carrier.visible = false;
      distance += dt * 22;
      world.move(distance, time);
      moveParticles(dt, 0);
      ship.visible = true;
      // The ship is on the left. The text is on the right.
      ship.position.set(camera.aspect > 1.3 ? -2.5 : 0, camera.aspect > 1.3 ? 0.4 : 1.5, 0);
      if (!calm) ship.position.y += Math.sin(time * 1.1) * 0.1;
      ship.rotation.set(0.1, time * (calm ? 0 : 0.32) + 2.5, Math.sin(time * 0.8) * 0.05);
      moveFlames(ship, time);
      clearTrails();
      gunFlash = 0;
      lightShip(dt, time, 0.75);
      camera.position.set(0, 2.1, camera.aspect > 1.3 ? 8.4 : 11);
      camera.lookAt(0, 0.35, 0);
      render(dt);
    },

    drawFlight(state: FlightState, dt: number, waiting: boolean) {
      const { player, level } = state;
      for (const event of state.events) {
        if (event.type === 'explode') {
          burst(event.x, event.y, event.z, event.size);
          if (event.size > 2.5) shake = 0.7;
        }
        if (event.type === 'splash') spray(event.x, event.y - 0.6, event.z, 230, 1.8, 19);
        if (event.type === 'hit') burst(event.x, event.y, event.z, 0.1);
        if (event.type === 'hurt') shake = 0.55;
        if (event.type === 'shoot' && !calm) gunFlash = 1;
      }
      const won = state.status === 'won';
      if (won) outro += dt;
      const jump = won && level.campaign === 'space';
      const climb = won && !jump ? ramp(outro, 0.2, OUTRO_SECONDS) ** 2 : 0;

      // The carrier moves slowly. The jet leaves it at full speed.
      const leaving = jump ? ramp(outro, 0.25, 1.5) : 0;
      const travel = state.crashed ? 0 : level.speed * dt * (waiting && carrier.visible ? 0.12 : 1 + leaving * 5);
      distance += travel;
      world.move(distance, state.time + distance * 0.01);
      if (carrier.visible) {
        if (!waiting) deckAt += travel;
        carrier.position.set(0, DECK_Y, deckAt - 4);
        if (deckAt > 90) carrier.visible = false;
      }
      // The air behind a low ship lifts the water.
      if (dt > 0 && !calm && !waiting && isLow(state) && level.water !== null) spray(player.x, level.water - 0.6, 2.5, 2, 1, 5);
      // After a crash, the water stays in front of the pilot.
      moveParticles(dt, state.crashed ? 0 : level.speed);

      const rush = jump ? ramp(outro, 1.9, 2.25) ** 2 : 0;
      ship.visible = state.status !== 'lost' && rush < 1;
      ship.position.set(player.x, player.y + climb * 30, -climb * 70 - rush * 260);
      const ease = Math.min(1, dt * 9);
      bank += ((won ? 0 : -player.vx * 0.056) - bank) * ease;
      nose += ((won ? climb * 0.9 : player.vy * 0.03) - nose) * ease;
      ship.rotation.set(nose, won ? 0 : -player.vx * 0.012, bank + (calm ? 0 : climb * Math.PI * 2));
      const sweep = won ? 0.85 : waiting ? 0.05 : Math.min(0.75, 0.16 + Math.abs(player.vx) * 0.045);
      const [right, left] = [ship.getObjectByName('sweepRight'), ship.getObjectByName('sweepLeft')];
      if (right && left) {
        right.rotation.y += (-sweep - right.rotation.y) * ease;
        left.rotation.y = -right.rotation.y;
      }
      moveFlames(ship, distance * 0.05);
      ship.updateMatrixWorld();
      moveTrails(dt, level.speed, won ? 12 * climb : Math.hypot(player.vx, player.vy));
      lightShip(dt, distance * 0.05, waiting ? 0.7 : 1);

      const alive = new Set<number>();
      let nextRing: Entity | null = null;
      for (const entity of state.entities) if (entity.kind === 'ring' && (!nextRing || entity.z > nextRing.z)) nextRing = entity;
      for (const entity of state.entities) {
        alive.add(entity.id);
        let model = models.get(entity.id);
        if (!model) {
          model = modelFor(entity);
          models.set(entity.id, model);
          scene.add(model);
        }
        model.visible = !won;
        model.position.set(entity.x, entity.y, entity.z);
        if (entity.kind === 'rock') model.rotation.set(entity.age * 0.7 + entity.id, entity.age * 0.5, 0);
        else if (entity.kind === 'repair') model.rotation.set(0, entity.age * 2.4, 0);
        else if (isEnemy(entity.kind)) model.rotation.set(-entity.vy * 0.03, 0, -entity.vx * (entity.kind === 'boss' ? 0.02 : 0.09));
        else if (entity.kind === 'bolt') model.lookAt(entity.x + entity.vx, entity.y + entity.vy, entity.z + entity.vz);
        else if (entity.kind === 'shot') model.rotation.set(-entity.vy / entity.vz, entity.vx / entity.vz, 0);
        else if (entity.kind === 'ring') (model as THREE.Mesh).material = entity === nextRing ? nextRingMaterial : ringMaterial;
      }
      for (const [id, model] of models) {
        if (alive.has(id)) continue;
        scene.remove(model);
        models.delete(id);
      }

      const target = findTarget(state, 2.4);
      aim.visible = state.status === 'flying' && !waiting;
      farAim.visible = aim.visible;
      aim.position.set(player.x, player.y, -22);
      if (target) farAim.position.set(target.x, target.y, target.z);
      else farAim.position.set(player.x, player.y, -58);
      aimMaterial.color.set(target ? '#ff6b5e' : '#ffffff');

      shake = Math.max(0, shake - dt * 1.6);
      const jolt = calm ? 0 : shake * shake;
      camera.position.set(
        player.x * 0.82 + (Math.random() - 0.5) * jolt * 2,
        player.y * 0.78 + 1.9 + (Math.random() - 0.5) * jolt * 2,
        camera.aspect > 1.5 ? 9 : 10.5,
      );
      camera.lookAt(player.x * 0.9, player.y * 0.88 + 0.5 + climb * 9, -26);
      if (!won) camera.rotation.z += -player.vx * 0.006;

      if (jump) {
        // The stars become long lines, then the ship goes into the tunnel.
        const pull = ramp(outro, 0.5, 1.5) ** 2;
        const inside = outro > 1.5;
        streaks.visible = outro > 0.3;
        streaks.position.set(player.x, player.y, 0);
        moveStreaks(outro, pull, calm ? 0 : outro * 40 + (inside ? (outro - 1.5) * 620 : 0));
        tunnel.visible = inside;
        world.group.visible = !inside;
        if (!inside) world.leave(leaving);
        const fog = scene.fog as THREE.Fog;
        fog.color.copy(world.fog).lerp(LEAVE_FOG, Math.min(1, leaving * 1.5));
        fog.near = THREE.MathUtils.lerp(world.fogRange[0], 14, leaving);
        fog.far = THREE.MathUtils.lerp(world.fogRange[1], 60, leaving);
        const light = calm ? 0 : outro < 1.5 ? ramp(outro, 1.2, 1.5) * 0.95 : 0.95 * (1 - ramp(outro, 1.5, 2.1)) + ramp(outro, 2.2, 2.3) * 0.7 * (1 - ramp(outro, 2.3, 2.9));
        (flash.material as THREE.MeshBasicMaterial).opacity = light;
      }
      render(dt);
    },

    dispose() {
      clearModels();
      disposeTree(scene);
      for (const room of [trophyRoom, ceremony]) {
        if (!room) continue;
        disposeTree(room.scene);
        room.scene.environment?.dispose();
      }
      for (const model of enemyModels.values()) disposeTree(model);
      for (const item of [
        shotShape, shotGlowShape, shotCore, boltShape, boltGlowShape, boltGlow, boltColor, ringShape, ...rockShapes, boltMaterial, ringMaterial,
        nextRingMaterial, rockMaterial.map, rockMaterial.bumpMap, rockMaterial, ...Object.values(shotMaterials), ...partyMaterials,
      ]) item?.dispose();
      disposeTree(repairModel);
      disposeTree(missileModel);
      disposeTree(snackModel);
      reflections?.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}

export type FlightView = ReturnType<typeof createFlightView>;
