import { AREA, SPAWN_DISTANCE, type Level, type SpawnKind } from './levels';
import { SHIPS, type FlightSave } from './save';

/** The rules of the flight. This file draws nothing, so a test can fly a mission without a screen. */

export type EntityKind = SpawnKind | 'shot' | 'missile' | 'bolt';

export interface Entity {
  id: number;
  kind: EntityKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  health: number;
  maxHealth: number;
  /** Seconds since the start of this object. */
  age: number;
  reload: number;
  /** The place that an enemy flies around. */
  homeX: number;
  homeY: number;
  target: number;
  dead: boolean;
}

export type FlightEvent =
  | { type: 'shoot' | 'missile' | 'enemyShoot' | 'hurt' | 'ring' | 'missed' | 'repair' }
  | { type: 'hit' | 'explode' | 'splash'; x: number; y: number; z: number; size: number };

export interface FlightInput {
  /** -1 to 1. Positive `x` is right and positive `y` is up. */
  x: number;
  y: number;
  fire: boolean;
  missile: boolean;
}

export interface FlightState {
  level: Level;
  time: number;
  player: { x: number; y: number; vx: number; vy: number; hull: number; maxHull: number; missiles: number; reload: number; safe: number };
  entities: Entity[];
  /** Rings passed or enemies destroyed. */
  score: number;
  credits: number;
  nextSpawn: number;
  nextId: number;
  damage: number;
  agility: number;
  status: 'flying' | 'won' | 'lost';
  /** True after the ship hits the water. */
  crashed: boolean;
  events: FlightEvent[];
}

export interface FlightResult {
  won: boolean;
  stars: number;
  credits: number;
  score: number;
  crashed: boolean;
}

const SHOT_SPEED = 230;
const BOLT_SPEED = 62;
const GUN_RANGE = 92;
const FIRE_TIME = 0.13;
const HOLD_DISTANCE = 62;
const MAX_SPEED = 15;
/** The ship cannot reach the water in the first seconds, because it leaves the carrier. */
const LAUNCH_SECONDS = 2;
/** The height of the ground in a world without water. The ship cannot go so low. */
const LAND_LEVEL = -8.5;
/** Below this height above the water, the pilot gets a warning. */
export const LOW_HEIGHT = 2;

const HEALTH: Partial<Record<SpawnKind, number>> = { drone: 1.6, hunter: 3, heavy: 7, boss: 75, rock: 2.4 };
const REWARD: Partial<Record<SpawnKind, number>> = { drone: 8, hunter: 14, heavy: 26, boss: 160, rock: 3, ring: 7 };
const RADIUS: Partial<Record<SpawnKind, number>> = { drone: 1.3, hunter: 1.4, heavy: 2.1, boss: 6, repair: 1.5 };

export const isEnemy = (kind: EntityKind) => kind === 'drone' || kind === 'hunter' || kind === 'heavy' || kind === 'boss';
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** Each loss in a row adds armor to the next try, so the pilot never gets stuck. */
export function createFlight(level: Level, save: Pick<FlightSave, 'ship' | 'ranks'>, losses = 0): FlightState {
  const ship = SHIPS.find(({ id }) => id === save.ship) ?? SHIPS[0];
  const maxHull = Math.round((ship.hull + save.ranks.hull * 28) * (1 + Math.min(losses, 5) * 0.12));
  return {
    level,
    time: 0,
    player: { x: 0, y: 0, vx: 0, vy: 0, hull: maxHull, maxHull, missiles: (save.ship === 'recliner' ? 8 : 2) + save.ranks.missiles, reload: 0, safe: 0 },
    entities: [],
    score: 0,
    credits: 0,
    nextSpawn: 0,
    nextId: 1,
    damage: ship.damage * (1 + save.ranks.guns * 0.42),
    agility: ship.speed * (1 + save.ranks.engine * 0.07),
    status: 'flying',
    crashed: false,
    events: [],
  };
}

function add(state: FlightState, kind: EntityKind, values: Partial<Entity>): Entity {
  const entity: Entity = {
    id: state.nextId, kind, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, radius: 1, health: 1, maxHealth: 1, age: 0, reload: 0,
    homeX: values.x ?? 0, homeY: values.y ?? 0, target: 0, dead: false, ...values,
  };
  state.nextId += 1;
  state.entities.push(entity);
  return entity;
}

function hurt(state: FlightState, amount: number) {
  const { player } = state;
  if (player.safe > 0) return;
  player.hull = Math.max(0, player.hull - amount);
  player.safe = 0.45;
  state.events.push({ type: 'hurt' });
  if (player.hull === 0) {
    state.status = 'lost';
    state.events.push({ type: 'explode', x: player.x, y: player.y, z: 0, size: 3 });
  }
}

/** The water ends the mission, also for a ship with full armor. */
function crash(state: FlightState) {
  const { player } = state;
  player.hull = 0;
  state.status = 'lost';
  state.crashed = true;
  for (const type of ['explode', 'splash'] as const) state.events.push({ type, x: player.x, y: player.y, z: 0, size: 3 });
}

/** True when the ship is so low that the pilot must climb now. */
export const isLow = ({ level, player, status }: FlightState) => status === 'flying' && level.water !== null && player.y < level.water + LOW_HEIGHT;

/** The height above the water or the ground, in feet */
export const altitudeOf = ({ level, player }: FlightState) => Math.max(0, Math.round((player.y - (level.water ?? LAND_LEVEL)) * 5) * 10);

function damageEntity(state: FlightState, entity: Entity, amount: number) {
  entity.health -= amount;
  state.events.push({ type: 'hit', x: entity.x, y: entity.y, z: entity.z + entity.radius, size: 0.5 });
  if (entity.health > 0) return;
  entity.dead = true;
  state.credits += REWARD[entity.kind as SpawnKind] ?? 0;
  state.events.push({ type: 'explode', x: entity.x, y: entity.y, z: entity.z, size: entity.radius });
  if (!isEnemy(entity.kind)) return;
  if (state.level.goal === 'fight' || entity.kind === 'boss') state.score += 1;
}

/** The enemy nearest to the line of fire. The guns help the pilot when the aim is close. */
export function findTarget(state: FlightState, width: number, range = GUN_RANGE): Entity | null {
  const { player } = state;
  let best: Entity | null = null;
  let bestDistance = width;
  for (const entity of state.entities) {
    if (entity.dead || entity.z > -8 || entity.z < -range || !isEnemy(entity.kind)) continue;
    const distance = Math.hypot(entity.x - player.x, entity.y - player.y) - entity.radius;
    if (distance < bestDistance) {
      best = entity;
      bestDistance = distance;
    }
  }
  return best;
}

function fire(state: FlightState) {
  const { player } = state;
  player.reload = FIRE_TIME;
  const target = findTarget(state, 2.4);
  const shot = { x: player.x, y: player.y, z: -2, vx: 0, vy: 0, vz: -SHOT_SPEED, radius: 0.55 };
  if (target) {
    const flight = -target.z / (SHOT_SPEED + target.vz);
    shot.vx = (target.x + target.vx * flight - player.x) / flight;
    shot.vy = (target.y + target.vy * flight - player.y) / flight;
  }
  add(state, 'shot', shot);
  state.events.push({ type: 'shoot' });
}

function moveEnemy(state: FlightState, enemy: Entity, dt: number) {
  const { level, player } = state;
  const boss = enemy.kind === 'boss';
  const stay = boss ? Infinity : enemy.kind === 'heavy' ? 11 : 8;
  const hold = boss ? HOLD_DISTANCE + 14 : HOLD_DISTANCE;

  if (enemy.kind === 'drone') enemy.vz = level.speed * 0.8;
  else if (enemy.z < -hold) enemy.vz = level.speed * 1.5;
  else enemy.vz = enemy.age > stay ? level.speed * 0.9 : 0;

  const wide = boss ? 4.5 : enemy.kind === 'heavy' ? 1.6 : 2.6;
  const pace = boss ? 0.55 : enemy.kind === 'heavy' ? 0.9 : 1.35;
  const goalX = clamp(enemy.homeX + Math.sin(enemy.age * pace + enemy.id) * wide, -AREA.x, AREA.x);
  const goalY = clamp(enemy.homeY + Math.cos(enemy.age * pace * 0.8 + enemy.id) * wide * 0.55, AREA.bottom + 1, AREA.top);
  enemy.vx = clamp((goalX - enemy.x) * 3, -10, 10);
  enemy.vy = clamp((goalY - enemy.y) * 3, -10, 10);

  enemy.reload -= dt;
  if (enemy.reload > 0 || enemy.z > -24 || enemy.z < -130 || enemy.kind === 'drone') return;
  enemy.reload = level.enemyReload * (boss ? 0.62 : enemy.kind === 'heavy' ? 0.85 : 1);
  const spread = boss ? [-2.6, 0, 2.6] : [0];
  for (const offset of spread) {
    const flight = -enemy.z / BOLT_SPEED;
    // Better enemies aim at the place where the pilot will be.
    const lead = level.enemyLead * flight * 0.5;
    const aimX = clamp(player.x + player.vx * lead, -AREA.x, AREA.x);
    const aimY = clamp(player.y + player.vy * lead, level.water ?? AREA.bottom, AREA.top);
    add(state, 'bolt', {
      x: enemy.x, y: enemy.y, z: enemy.z + 2, radius: 0.5,
      vx: (aimX + offset - enemy.x) / flight, vy: (aimY - enemy.y) / flight, vz: BOLT_SPEED,
    });
  }
  state.events.push({ type: 'enemyShoot' });
}

export function stepFlight(state: FlightState, input: FlightInput, dt: number) {
  if (state.status !== 'flying') return;
  const { level, player } = state;
  state.time += dt;

  // The pilot
  const speed = MAX_SPEED * state.agility;
  const response = Math.min(1, 7.5 * state.agility * dt);
  player.vx += (clamp(input.x, -1, 1) * speed - player.vx) * response;
  player.vy += (clamp(input.y, -1, 1) * speed * 0.85 - player.vy) * response;
  player.x = clamp(player.x + player.vx * dt, -AREA.x, AREA.x);
  // Near the water, the ship goes down more slowly. The pilot has time to see the warning and climb.
  if (level.water !== null) player.vy = Math.max(player.vy, -0.8 - 2.2 * (player.y - level.water));
  const bottom = level.water !== null && state.time > LAUNCH_SECONDS ? level.water : AREA.bottom;
  player.y = clamp(player.y + player.vy * dt, bottom, AREA.top);
  if (level.water !== null && player.y <= level.water) {
    crash(state);
    return;
  }
  player.safe = Math.max(0, player.safe - dt);
  player.reload = Math.max(0, player.reload - dt);
  if (input.fire && player.reload === 0) fire(state);
  if (input.missile && player.missiles > 0) {
    const target = findTarget(state, 14, 170);
    if (target && isEnemy(target.kind)) {
      player.missiles -= 1;
      add(state, 'missile', { x: player.x, y: player.y - 0.4, z: -2, vz: -70, radius: 0.9, target: target.id });
      state.events.push({ type: 'missile' });
    }
  }

  while (state.nextSpawn < level.spawns.length && level.spawns[state.nextSpawn].time <= state.time) {
    const { kind, x, y, size } = level.spawns[state.nextSpawn];
    const health = kind === 'rock' ? (HEALTH.rock ?? 1) * size * (1 + level.enemyHealth * 0.45) : (HEALTH[kind] ?? 1) * level.enemyHealth;
    add(state, kind, {
      x, y, z: -SPAWN_DISTANCE, vz: level.speed, radius: RADIUS[kind] ?? size, health, maxHealth: health, reload: 0.8,
    });
    state.nextSpawn += 1;
  }

  for (const entity of state.entities) {
    if (entity.dead) continue;
    const before = entity.z;
    entity.age += dt;
    if (isEnemy(entity.kind)) moveEnemy(state, entity, dt);
    if (entity.kind === 'missile') {
      const target = state.entities.find(({ id, dead }) => id === entity.target && !dead);
      entity.vz = Math.max(-190, entity.vz - 260 * dt);
      if (target) {
        const flight = Math.max(0.05, (entity.z - target.z) / (target.vz - entity.vz));
        entity.vx = (target.x - entity.x) / flight;
        entity.vy = (target.y - entity.y) / flight;
      }
    }
    entity.x += entity.vx * dt;
    entity.y += entity.vy * dt;
    entity.z += entity.vz * dt;

    if (entity.kind === 'shot' || entity.kind === 'missile') {
      for (const other of state.entities) {
        if (other.dead || !(isEnemy(other.kind) || other.kind === 'rock')) continue;
        if (other.z + other.radius < entity.z || other.z - other.radius > before) continue;
        if (Math.hypot(other.x - entity.x, other.y - entity.y) > other.radius + entity.radius) continue;
        entity.dead = true;
        damageEntity(state, other, entity.kind === 'missile' ? 13 * state.damage : state.damage);
        break;
      }
      if (entity.z < (entity.kind === 'shot' ? -GUN_RANGE - 8 : -200)) entity.dead = true;
      continue;
    }

    // Everything else can reach the pilot.
    const distance = Math.hypot(entity.x - player.x, entity.y - player.y);
    const passes = before < 0 && entity.z >= 0;
    if (entity.kind === 'ring') {
      if (!passes) continue;
      entity.dead = true;
      if (distance <= entity.radius + 0.55) {
        state.score += level.goal === 'rings' ? 1 : 0;
        state.credits += REWARD.ring ?? 0;
        state.events.push({ type: 'ring' });
      } else state.events.push({ type: 'missed' });
    } else if (entity.kind === 'repair') {
      if (passes && distance <= entity.radius + 0.9) {
        entity.dead = true;
        player.hull = Math.min(player.maxHull, player.hull + player.maxHull * 0.22);
        state.events.push({ type: 'repair' });
      }
    } else if (entity.kind === 'bolt') {
      if (passes && distance <= entity.radius + 0.75) {
        entity.dead = true;
        hurt(state, level.enemyDamage);
      }
    } else if (passes && distance <= entity.radius * 0.85 + 0.7) {
      hurt(state, entity.kind === 'rock' ? 16 + level.enemyDamage : 14 + level.enemyDamage);
      if (entity.kind !== 'boss') damageEntity(state, entity, 999);
    }
    if (entity.z > 14) entity.dead = true;
  }
  state.entities = state.entities.filter(({ dead }) => !dead);

  if (state.status !== 'flying') return;
  if (level.goal === 'fight' || level.goal === 'boss') {
    if (state.score >= level.target) state.status = 'won';
    else if (state.nextSpawn >= level.spawns.length && !state.entities.some(({ kind }) => isEnemy(kind))) state.status = 'lost';
  } else if (level.goal === 'rings') {
    // The mission ends when the pilot has enough rings, or when too few rings are left.
    const isRing = ({ kind }: { kind: string }) => kind === 'ring';
    const left = level.spawns.slice(state.nextSpawn).filter(isRing).length + state.entities.filter(isRing).length;
    if (state.score >= level.target) state.status = 'won';
    else if (state.score + left < level.target) state.status = 'lost';
  } else if (state.time >= level.duration) {
    state.status = 'won';
  }
}

export function flightResult(state: FlightState): FlightResult {
  const won = state.status === 'won';
  const hull = state.player.hull / state.player.maxHull;
  const stars = !won ? 0 : hull >= 0.8 ? 3 : hull >= 0.45 ? 2 : 1;
  const bonus = won ? 50 + state.level.number * 9 + stars * 15 : 0;
  // A lost mission also gives credits, so the next try is easier.
  return { won, stars, credits: Math.round(state.credits + bonus), score: state.score, crashed: state.crashed };
}
