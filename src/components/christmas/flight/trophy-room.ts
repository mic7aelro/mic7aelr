import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AWARDS, SHIPS, type AwardShip, type ShipId } from '@/lib/flight/save';
import { seededRandom } from '@/lib/paper-tear';
import { add, block, join, label, paint } from './build';
import { createShip, glowTexture } from './models';
import { surface, turned, wrapSides } from './surfaces';

/** The trophy case, and the ceremony after the fourth award. */

/** Text that stays clear in every light */
function sign(text: string, color: string, width: number) {
  const mesh = label(text, color, width);
  const { map } = mesh.material;
  mesh.material.dispose();
  return new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
}

const gold = () => new THREE.MeshStandardMaterial({ color: '#e0ab3e', roughness: 0.24, metalness: 1, envMapIntensity: 1.5 });

/** Remove the fire and the lights of a ship, and give every part one material. */
function cast(id: ShipId, material: THREE.Material) {
  const ship = createShip(id);
  for (const item of [...ship.children]) if (['flame', 'halo', 'light', 'label'].includes(item.name)) item.removeFromParent();
  ship.traverse((item) => {
    const mesh = item as THREE.Mesh;
    if (mesh.isMesh) mesh.material = material;
  });
  return ship;
}

function reflections(renderer: THREE.WebGLRenderer) {
  const maker = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const { texture } = maker.fromScene(room, 0.03);
  room.dispose();
  maker.dispose();
  return texture;
}

/** A row of four trophies. Each one stands above a quarter of the screen. */
export function createTrophyRoom(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c1613');
  scene.environment = reflections(renderer);
  scene.environmentIntensity = 0.62;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const [wood, green, brass, stone] = [
    surface('bark', '#7a4c2b', 5, { roughness: 0.42, bumpScale: 0.7 }), surface('leather', '#1f4437', 3, { roughness: 0.9 }), gold(), surface('rock', '#3c4146', 3.4, { roughness: 0.3, bumpScale: 0.6 }),
  ];
  const wall = new THREE.Group();
  add(wall, wrapSides(new THREE.PlaneGeometry(60, 16)), green, [0, 2, -2.4]);
  add(wall, block(60, 0.42, 4.2, 0.05), wood, [0, -1.5, -0.4]);
  add(wall, block(60, 0.4, 0.06, 0.02), paint('#2f1c10', { panels: 0 }), [0, -1.5, 1.72]);
  add(wall, block(60, 0.06, 0.05, 0.02), brass, [0, -1.36, 1.76]);
  add(wall, block(60, 0.5, 0.3, 0.06), wood, [0, 4.4, -2.2]);
  scene.add(join(wall));
  scene.add(new THREE.HemisphereLight('#ffe9c9', '#1a120b', 0.5));
  const front = new THREE.DirectionalLight('#fff1d6', 1.3);
  front.position.set(-4, 6, 9);
  scene.add(front);

  const ghost = new THREE.MeshStandardMaterial({ color: '#1b2622', roughness: 0.75, metalness: 0.2, envMapIntensity: 0.35 });
  const places = AWARDS.map(({ ship }) => {
    const place = new THREE.Group();
    const stand = new THREE.Group();
    add(stand, turned([[1.05, 0], [1.05, 0.12], [0.94, 0.18], [0.94, 0.5], [0.99, 0.55], [0.99, 0.64], [0.001, 0.65]], 72), stone);
    for (const [y, size] of [[0.14, 1.03], [0.6, 1.0]]) add(stand, new THREE.TorusGeometry(size, 0.028, 12, 90).rotateX(Math.PI / 2), brass, [0, y, 0]);
    add(stand, turned([[0.34, 0.64], [0.2, 0.76], [0.09, 0.95], [0.07, 1.25], [0.12, 1.36], [0.05, 1.42]], 40), brass);
    const plaque = new THREE.Group();
    add(plaque, block(1.12, 0.36, 0.05, 0.02), brass);
    add(plaque, block(1.04, 0.28, 0.06, 0.02), paint('#15100a', { panels: 0 }));
    const name = sign(SHIPS.find(({ id }) => id === ship)?.name.replace(' fighter', '') ?? '', '#ffd98a', 0.86);
    name.position.z = 0.036;
    plaque.add(name);
    plaque.position.set(0, 0.34, 0.95);
    stand.add(plaque);
    place.add(join(stand));
    const [won, locked] = [cast(ship, gold()), cast(ship, ghost)];
    for (const model of [won, locked]) {
      model.rotation.set(0.42, 0, 0);
      model.position.y = 1.95;
      model.scale.setScalar(0.4);
    }
    const spin = new THREE.Group();
    spin.add(won, locked);
    place.add(spin);
    const lamp = new THREE.SpotLight('#ffe2ad', 0, 14, 0.42, 0.7, 1.2);
    lamp.position.set(0, 5.6, 2.4);
    lamp.target.position.set(0, 1, 0);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffcf7a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, 1.9, -1.9);
    halo.scale.setScalar(5.4);
    place.add(lamp, lamp.target, halo);
    place.position.y = -1.29;
    scene.add(place);
    return { ship, place, spin, won, locked, lamp, halo };
  });

  return {
    scene,
    camera,
    resize(width: number, height: number) {
      camera.aspect = width / height;
      camera.position.set(0, 1.5, 15.5);
      camera.lookAt(0, -0.5, 0);
      camera.updateProjectionMatrix();
      const across = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 15.6 * camera.aspect;
      places.forEach(({ place }, i) => {
        place.position.x = ((i - 1.5) * across) / 4;
        place.scale.setScalar(Math.min(1.12, across / 4 / 2.75));
      });
    },
    draw(time: number, earned: AwardShip[], calm: boolean) {
      places.forEach(({ ship, spin, won, locked, lamp, halo }, i) => {
        const has = earned.includes(ship);
        won.visible = has;
        locked.visible = !has;
        spin.rotation.y = 2.5 + (calm ? 0 : time * (has ? 0.5 : 0.12) + i);
        lamp.intensity = has ? 120 : 16;
        halo.material.opacity = has ? 0.34 + (calm ? 0 : Math.sin(time * 1.7 + i) * 0.05) : 0;
      });
    },
  };
}

const HALL = { length: 86, side: 12, height: 26 };
const CONFETTI = 1100;
const SPARKS = 8 * 90;

/** A large hall. The camera moves along the carpet to a medal, and then the secret ship comes down. */
export function createCeremony(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0a0d1c');
  scene.fog = new THREE.Fog('#2a1c12', 40, 135);
  scene.environment = reflections(renderer);
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
  const random = seededRandom(451);
  const [stone, floor, carpet, brass, dark, banner] = [
    surface('plaster', '#d9bd8f', 9, { bumpScale: 1.6 }), surface('rock', '#7d6a50', 12, { roughness: 0.28, bumpScale: 0.4, envMapIntensity: 1 }),
    surface('leather', '#9d1a22', 3, { roughness: 0.95 }), gold(), surface('plaster', '#8f7350', 9), new THREE.MeshStandardMaterial({ color: '#1e5a46', roughness: 0.85, side: THREE.DoubleSide }),
  ];

  const hall = new THREE.Group();
  add(hall, wrapSides(new THREE.PlaneGeometry(44, 130).rotateX(-Math.PI / 2)), floor, [0, 0, -36]);
  add(hall, block(4.6, 0.06, 74, 0.02), carpet, [0, 0.03, -22]);
  for (const x of [-2.35, 2.35]) add(hall, block(0.14, 0.08, 74, 0.02), brass, [x, 0.04, -22]);
  for (const side of [1, -1]) {
    add(hall, wrapSides(new THREE.PlaneGeometry(120, HALL.height + 6).rotateY((-side * Math.PI) / 2)), dark, [side * 20, HALL.height / 2, -36]);
    for (let i = 0; i < 8; i += 1) {
      const z = 4 - i * 9.4;
      add(hall, turned([[1.7, 0], [1.7, 0.5], [1.4, 0.75], [1.16, 1], [1.02, HALL.height * 0.5], [0.95, HALL.height - 3], [1.3, HALL.height - 2.4], [1.7, HALL.height - 1.7], [1.7, HALL.height]], 30), stone, [side * HALL.side, 0, z]);
      for (let n = 0; n < 14; n += 1) add(hall, new THREE.BoxGeometry(0.09, HALL.height - 5, 0.09), dark, [side * HALL.side + Math.cos(n * 0.449) * 1.03, HALL.height / 2 - 0.4, z + Math.sin(n * 0.449) * 1.03]);
      for (const y of [1.05, HALL.height - 3]) add(hall, new THREE.TorusGeometry(1.16, 0.09, 10, 44).rotateX(Math.PI / 2), brass, [side * HALL.side, y, z]);
      const cloth = new THREE.PlaneGeometry(2.7, 11, 8, 20);
      const place = cloth.getAttribute('position');
      for (let n = 0; n < place.count; n += 1) place.setZ(n, Math.sin(place.getX(n) * 2.6 + i) * 0.16 + Math.sin(place.getY(n) * 0.7) * 0.1);
      cloth.computeVertexNormals();
      add(hall, cloth, banner, [side * (HALL.side + 2.6), 15, z - 4.7], [0, (-side * Math.PI) / 2 + side * 0.75, 0]);
    }
    add(hall, block(2.8, 1.6, 86, 0.1), stone, [side * HALL.side, HALL.height + 0.6, -32]);
  }
  for (let i = 0; i < 7; i += 1) add(hall, block(17 - i * 1.5, 0.42, 14 - i * 1.5, 0.05), i % 2 ? stone : dark, [0, 0.21 + i * 0.42, -66]);
  for (let i = 0; i < 7; i += 1) add(hall, block(4.4, 0.05, 1.5, 0.02), carpet, [0, 0.45 + i * 0.42, -59.7 - i * 0.75]);
  // The frame of the window behind the stage
  for (let i = -3; i <= 3; i += 1) add(hall, block(0.7, 34, 0.9, 0.08), stone, [i * 5.4, 16, -80]);
  for (const y of [4, 13, 22, 31]) add(hall, block(40, 0.6, 0.8, 0.08), stone, [0, y, -80]);
  scene.add(join(hall));

  // Light comes in between the columns.
  const beamShape = new THREE.PlaneGeometry(6, 34, 10, 6).translate(0, -17, 0);
  const shade = new Float32Array(beamShape.getAttribute('position').count * 3);
  for (let i = 0; i < shade.length / 3; i += 1) {
    const [x, y] = [beamShape.getAttribute('position').getX(i), beamShape.getAttribute('position').getY(i)];
    shade.fill(0.05 * Math.cos((x / 6) * Math.PI) * (1 + y / 34), i * 3, i * 3 + 3);
  }
  beamShape.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const beamLight = new THREE.MeshBasicMaterial({ color: '#ffcf86', vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 7; i += 1) {
    for (const turn of [0, 0.5]) {
      const beam = new THREE.Mesh(beamShape, beamLight);
      beam.position.set(17, 26, -0.7 - i * 9.4);
      beam.rotation.set(0, turn, -0.62);
      scene.add(beam);
    }
  }

  // The guests stand in straight rows.
  const guest = mergeGuest();
  const guests = new THREE.InstancedMesh(guest, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 2 * 5 * 26);
  const seats: THREE.Vector3[] = [];
  const coats = ['#c9b48c', '#7b5a3a', '#46574b', '#9a8f7e', '#5b4a44'].map((color) => new THREE.Color(color));
  for (const side of [1, -1]) for (let row = 0; row < 5; row += 1) for (let i = 0; i < 26; i += 1) seats.push(new THREE.Vector3(side * (3.6 + row * 1.35) + (random() - 0.5) * 0.12, 0, 5 - i * 2.35 + (random() - 0.5) * 0.2));
  seats.forEach((_, i) => guests.setColorAt(i, coats[Math.floor(i / 26) % coats.length]));
  guests.frustumCulled = false;
  scene.add(guests);

  // The four gold ships
  const honor = gold();
  const ships = AWARDS.map(({ ship }, i) => {
    const model = cast(ship, honor);
    model.scale.setScalar(0.78);
    model.position.set((i % 2 ? 1 : -1) * (i > 1 ? 6.6 : 5.9), i > 1 ? 11.4 : 7.4, i > 1 ? -69 : -66);
    scene.add(model);
    return model;
  });

  const medal = new THREE.Group();
  const face = gold();
  add(medal, new THREE.CylinderGeometry(1.9, 1.9, 0.26, 120).rotateX(Math.PI / 2), face);
  for (const size of [1.9, 1.5]) for (const z of [0.13, -0.13]) add(medal, new THREE.TorusGeometry(size, 0.07, 14, 120), face, [0, 0, z]);
  const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin((i / 10) * Math.PI * 2) * (i % 2 ? 0.62 : 1.36), Math.cos((i / 10) * Math.PI * 2) * (i % 2 ? 0.62 : 1.36))));
  add(medal, new THREE.ExtrudeGeometry(star, { depth: 0.34, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3 }).translate(0, 0, -0.17), face);
  for (let i = 0; i < 48; i += 1) add(medal, new THREE.SphereGeometry(0.06, 14, 10), face, [Math.sin(i * 0.1309) * 1.7, Math.cos(i * 0.1309) * 1.7, 0.14]);
  for (const side of [1, -1]) {
    const text = sign('DAD', '#3b2203', 1.5);
    text.position.z = side * 0.25;
    if (side < 0) text.rotation.y = Math.PI;
    medal.add(text);
    add(medal, block(0.62, 3.6, 0.05, 0.01), paint(side > 0 ? '#1e5a46' : '#9d1a22', { panels: 0 }), [side * 0.95, 3.45, 0], [0, 0, side * -0.5]);
  }
  join(medal);
  scene.add(medal);

  const reward = createShip('recliner');
  reward.scale.setScalar(1.6);
  scene.add(reward);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd58a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.set(0, 8.4, -69);
  halo.scale.setScalar(20);
  scene.add(halo);

  scene.add(new THREE.HemisphereLight('#ffe3b5', '#3a2413', 0.9));
  const sun = new THREE.DirectionalLight('#ffd79a', 2.4);
  sun.position.set(20, 26, 6);
  scene.add(sun);
  const stage = new THREE.SpotLight('#fff0cf', 900, 50, 0.5, 0.6, 1.5);
  stage.position.set(0, 24, -48);
  stage.target.position.set(0, 7, -66);
  scene.add(stage, stage.target);

  const dots = (count: number, size: number) => {
    const [places, colors] = [new Float32Array(count * 3), new Float32Array(count * 3)];
    const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(places, 3)).setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return { places, colors, shape, size };
  };
  // Fireworks outside the window
  const sky = dots(SPARKS, 1.3);
  const skyPoints = new THREE.Points(sky.shape, new THREE.PointsMaterial({ size: 1.3, map: glowTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  skyPoints.frustumCulled = false;
  const ways = Array.from({ length: SPARKS }, () => new THREE.Vector3().setFromSphericalCoords(1, Math.acos(2 * random() - 1), random() * 6.283).multiplyScalar(0.75 + random() * 0.35));
  const fires = ['#ffd35c', '#ff5d5d', '#6fe3ff', '#8dff9a'].map((color) => new THREE.Color(color));
  scene.add(skyPoints);
  // Paper that falls in the hall
  const paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETTI);
  const colors = ['#ffd35c', '#fff1cc', '#b3243b', '#2f8a69'].map((color) => new THREE.Color(color));
  const flakes = Array.from({ length: CONFETTI }, (_, i) => {
    paper.setColorAt(i, colors[i % colors.length]);
    return { x: (random() - 0.5) * 24, y: random() * 22, z: random() * 34, speed: 1.1 + random() * 1.3, spin: 1 + random() * 4 };
  });
  paper.frustumCulled = false;
  scene.add(paper);

  const pose = new THREE.Object3D();
  const ease = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t); };

  return {
    scene,
    camera,
    resize(width: number, height: number) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    /** `time` starts at 0 with the ceremony. `gift` starts at 0 when the pilot asks for the reward. */
    draw(time: number, gift: number | null, calm: boolean) {
      const walk = calm ? 1 : ease(time / 11);
      const shown = gift === null ? 0 : calm ? 1 : ease(gift / 1.8);
      camera.position.set(calm ? 0 : Math.sin(time * 0.35) * 0.5 * (1 - walk * 0.4), 3 + walk * 4.6, 12 - walk * 63);
      camera.lookAt(0, 4 + walk * 3.6, -66);

      medal.visible = shown < 1;
      medal.position.set(0, 8.7 + shown * 16 + (calm ? 0 : Math.sin(time * 1.3) * 0.12), -64);
      medal.rotation.y = calm ? 0 : Math.sin(time * 0.7) * 0.6;
      reward.visible = shown > 0;
      reward.position.set(0, 9.7 + (1 - shown) * 17 + (calm ? 0 : Math.sin(time * 1.6) * 0.14), -62);
      reward.rotation.set(0.12, calm ? 2.6 : 2.6 + time * 0.55, 0);
      halo.material.opacity = 0.42 + shown * 0.25;
      ships.forEach((ship, i) => {
        ship.rotation.set(0.25, Math.PI + (i % 2 ? 0.55 : -0.55), (i % 2 ? -1 : 1) * 0.22);
        if (!calm) ship.position.y += Math.sin(time * 1.1 + i * 1.7) * 0.0022;
      });

      seats.forEach((seat, i) => {
        // The guests move a little when the reward comes.
        const jump = shown > 0 && !calm ? Math.max(0, Math.sin(time * 7 + i * 1.7)) * 0.16 : 0;
        pose.position.set(seat.x, jump, seat.z);
        pose.rotation.set(0, Math.PI, 0);
        pose.scale.setScalar(0.94 + ((i * 37) % 13) * 0.011);
        pose.updateMatrix();
        guests.setMatrixAt(i, pose.matrix);
      });
      guests.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < SPARKS; i += 1) {
        const burst = Math.floor(i / 90);
        const age = calm ? 0.9 : (time * 0.55 + burst * 0.37) % 2.4;
        const round = Math.floor((time * 0.55 + burst * 0.37) / 2.4);
        const [cx, cy] = [Math.sin((burst + 1) * 12.9 + round * 5.1) * 17, 17 + Math.sin(burst * 7.7 + round * 3.3) * 9];
        const far = (1 - Math.exp(-age * 2.6)) * 9;
        const way = ways[i];
        sky.places.set([cx + way.x * far, cy + way.y * far - age * age * 1.1, -92 + way.z * far], i * 3);
        const heat = Math.max(0, 1 - age / 2) ** 1.4 * 1.5;
        const { r, g, b } = fires[(burst + round) % fires.length];
        sky.colors.set([r * heat, g * heat, b * heat], i * 3);
      }
      sky.shape.attributes.position.needsUpdate = true;
      sky.shape.attributes.color.needsUpdate = true;

      paper.visible = calm || walk > 0.55 || shown > 0;
      const strong = Math.min(1, Math.max(0, (walk - 0.55) * 4) + shown);
      flakes.forEach(({ x, y, z, speed, spin }, i) => {
        const drop = calm ? y : (((y - time * speed) % 22) + 22) % 22;
        pose.position.set(x + Math.sin(time * 0.9 + i) * 0.5, drop, camera.position.z - 2 - z);
        pose.rotation.set(calm ? i : time * spin + i, i * 1.3, calm ? 0 : time * spin * 0.6);
        pose.scale.setScalar(i / CONFETTI < strong ? 1 : 0);
        pose.updateMatrix();
        paper.setMatrixAt(i, pose.matrix);
      });
      paper.instanceMatrix.needsUpdate = true;
    },
  };
}

/** One guest: a long coat and a head. */
function mergeGuest() {
  const person = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true });
  const tint = (shape: THREE.BufferGeometry, color: string) => {
    const { r, g, b } = new THREE.Color(color);
    const count = shape.getAttribute('position').count;
    return shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => [r, g, b][i % 3]), 3));
  };
  add(person, tint(turned([[0.3, 0], [0.31, 0.08], [0.25, 0.7], [0.23, 1], [0.29, 1.28], [0.24, 1.42], [0.09, 1.5], [0.08, 1.58]], 16), '#ffffff'), mat);
  add(person, tint(new THREE.SphereGeometry(0.13, 16, 12).scale(0.92, 1.12, 1), '#d9b394'), mat, [0, 1.69, 0]);
  add(person, tint(new THREE.SphereGeometry(0.138, 16, 10, 0, Math.PI * 2, 0, 1.75).scale(0.95, 1.1, 1.02), '#3a2c22'), mat, [0, 1.715, -0.012]);
  for (const side of [1, -1]) add(person, tint(new THREE.CapsuleGeometry(0.066, 0.5, 6, 10), '#e4e4e4'), mat, [side * 0.32, 1.05, 0.02], [0, 0, side * 0.09]);
  return (join(person).children[0] as THREE.Mesh).geometry;
}
