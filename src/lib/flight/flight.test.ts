import { describe, expect, it } from 'vitest';
import { AREA, CAMPAIGNS, LEVEL_COUNT, WATER_LEVEL, createLevel, type CampaignId } from './levels';
import { AWARDS, GIANT_MISSIONS, MAX_RANK, SHIPS, buyUpgrade, hasAward, hasEveryAward, openShips, finishLevel, newSave, parseSave, upgradeCost, type FlightSave, type UpgradeId } from './save';
import { altitudeOf, createFlight, findTarget, flightResult, isEnemy, isLow, stepFlight, type FlightInput, type FlightState } from './sim';
import { songsForMenu, songsForMission } from './playlist';
import { MAX_PART, readRange } from './range';
import { explosion, gunSounds } from './synth';
import { createTiltFilter, findTurn, poseFromGravity, readGravity, readPose, steerFromPose } from './tilt';

/** A test pilot. It sees like a person, reacts late and does not aim perfectly. */
const SKILL = Number(process.env.PILOT_SKILL ?? 0.5);

function createPilot(skill: number) {
  let input: FlightInput = { x: 0, y: 0, fire: true, missile: false };
  let wait = 0;
  return (state: FlightState, dt: number): FlightInput => {
    wait -= dt;
    if (wait > 0) return { ...input, missile: false };
    wait = 0.42 - skill * 0.3;
    const { player, level } = state;
    // The pilot sees the warning and climbs.
    if (isLow(state)) return (input = { ...input, y: 1, missile: false });
    let [goalX, goalY] = [0, 0.5];
    const near = [...state.entities].filter(({ z }) => z < -2).sort((a, b) => b.z - a.z);
    const goal = near.find(({ kind }) => kind === 'ring') ?? near.find(({ kind }) => kind === 'repair')
      ?? near.find(({ kind }) => isEnemy(kind));
    if (goal) [goalX, goalY] = [goal.x, goal.y];
    let [pushX, pushY] = [0, 0];
    for (const danger of near) {
      if (danger.kind !== 'rock' && danger.kind !== 'bolt' && danger.kind !== 'drone') continue;
      const arrival = -danger.z / danger.vz;
      if (arrival > 0.35 + skill * 0.5) continue;
      const [dx, dy] = [player.x - (danger.x + danger.vx * arrival), player.y - (danger.y + danger.vy * arrival)];
      const distance = Math.hypot(dx, dy) || 0.1;
      const room = danger.radius + 1.7 - distance;
      if (room > 0) { pushX += (dx / distance) * room * 2.2; pushY += (dy / distance) * room * 2.2; }
    }
    const error = (1 - skill) * 2.4;
    input = {
      x: Math.max(-1, Math.min(1, (goalX - player.x) * 0.45 + pushX + Math.sin(state.time * 3) * error * 0.3)),
      y: Math.max(-1, Math.min(1, (goalY - player.y) * 0.5 + pushY + Math.cos(state.time * 2.3) * error * 0.3)),
      fire: true,
      missile: level.goal !== 'rocks' && player.missiles > 0 && Boolean(findTarget(state, 10)) && state.time % 4 < 0.3,
    };
    return input;
  };
}

function fly(campaign: CampaignId, number: number, save: FlightSave, skill: number, losses = 0) {
  const state = createFlight(createLevel(campaign, number), save, losses);
  const pilot = createPilot(skill);
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 240 && state.status === 'flying'; i += 1) {
    stepFlight(state, pilot(state, dt), dt);
    state.events = [];
  }
  return state;
}

function shop(save: FlightSave): FlightSave {
  const order = (Object.keys(save.ranks) as UpgradeId[]).sort((a, b) => save.ranks[a] - save.ranks[b]);
  for (const id of order) {
    const next = buyUpgrade(save, id);
    if (next !== save) return shop(next);
  }
  return save;
}

/** Fly the full game in order. The pilot buys upgrades and tries again after a loss. */
function flyCampaign(campaign: CampaignId, skill: number) {
  let save: FlightSave = { ...newSave(), ship: campaign === 'jets' ? 'f16' : 'awing' };
  const tries: number[] = [];
  const hulls: number[] = [];
  for (let number = 1; number <= LEVEL_COUNT; number += 1) {
    let count = 0;
    let won = false;
    while (!won && count < 12) {
      count += 1;
      const flown = fly(campaign, number, save, Math.min(1, skill + count * 0.03), count - 1);
      const result = flightResult(flown);
      won = result.won;
      if (won) hulls.push(Math.round((flown.player.hull / flown.player.maxHull) * 100));
      save = shop(finishLevel(save, campaign, number, result.stars, result.credits));
    }
    tries.push(won ? count : Infinity);
  }
  return { save, tries, hulls };
}

describe.each(Object.keys(CAMPAIGNS) as CampaignId[])('missions: %s', (campaign) => {
  it('has 45 missions, and each one is the same every time', () => {
    expect(LEVEL_COUNT).toBe(45);
    for (let n = 1; n <= LEVEL_COUNT; n += 1) expect(createLevel(campaign, n)).toEqual(createLevel(campaign, n));
  });

  it('puts every ring inside the area that the pilot can reach', () => {
    for (let n = 1; n <= LEVEL_COUNT; n += 1) {
      for (const { kind, x, y } of createLevel(campaign, n).spawns) {
        if (kind !== 'ring') continue;
        expect(Math.abs(x)).toBeLessThanOrEqual(AREA.x);
        expect(y).toBeGreaterThanOrEqual(AREA.bottom);
        expect(y).toBeLessThanOrEqual(AREA.top);
      }
    }
  });

  it('gets faster, and the enemies get stronger', () => {
    for (let n = 2; n <= LEVEL_COUNT; n += 1) {
      const [before, now] = [createLevel(campaign, n - 1), createLevel(campaign, n)];
      expect(now.speed).toBeGreaterThan(before.speed);
      expect(now.enemyHealth).toBeGreaterThan(before.enemyHealth);
    }
  });

  it('lets an average pilot finish the game', () => {
    const { tries, hulls, save } = flyCampaign(campaign, SKILL);
    const report = tries.map((count, i) => `${i + 1}:${count}`).join(' ');
    if (process.env.PILOT_SKILL) console.log('tries', campaign, report, 'hull', hulls.join(' '), JSON.stringify(save.ranks));
    expect(tries.every(Number.isFinite), report).toBe(true);
    // The first missions are easy.
    expect(tries.slice(0, 4), report).toEqual([1, 1, 1, 1]);
  });

  it('ends a ring mission when the pilot has enough rings, or cannot get enough', () => {
    const level = createLevel(campaign, 1);
    const won = fly(campaign, 1, newSave(), 1);
    expect([won.status, won.score]).toEqual(['won', level.target]);
    expect(won.time).toBeLessThan(level.duration - 5);
    // This pilot flies into a corner and gets no ring there.
    const state = createFlight(level, newSave());
    while (state.status === 'flying') stepFlight(state, { x: 1, y: 1, fire: false, missile: false }, 1 / 60);
    expect(state.status).toBe('lost');
    expect(state.time).toBeLessThan(level.duration);
  });

  it('needs upgrades at the end', () => {
    const lost = [36, 40, 43, 45].filter((n) => fly(campaign, n, newSave(), 0.45).status !== 'won');
    expect(lost.length).toBeGreaterThanOrEqual(3);
  });
});

describe('water', () => {
  const dive = (campaign: CampaignId, number: number, until = Infinity) => {
    const state = createFlight(createLevel(campaign, number), newSave());
    let warned = Infinity;
    while (state.status === 'flying' && state.time < 12) {
      if (isLow(state)) warned = Math.min(warned, state.time);
      stepFlight(state, { x: 0, y: state.time < 2.5 ? 0 : state.time - warned > until ? 1 : -1, fire: false, missile: false }, 1 / 60);
    }
    return { state, warned };
  };
  it('is only in the worlds with a sea', () => {
    const wet = (campaign: CampaignId) => Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1).filter((n) => createLevel(campaign, n).water !== null);
    expect(wet('jets')).toEqual([...Array(18).keys(), ...Array.from({ length: 9 }, (_, i) => i + 36)].map((i) => i + 1));
    expect(wet('space')).toEqual([]);
  });
  it('ends the mission when the ship hits it', () => {
    const { state, warned } = dive('jets', 1);
    expect([state.status, state.crashed, state.player.hull, altitudeOf(state)]).toEqual(['lost', true, 0, 0]);
    expect(state.events.map(({ type }) => type)).toContain('splash');
    expect(flightResult(state)).toMatchObject({ won: false, stars: 0, crashed: true });
    // The warning comes early enough for a person.
    expect(state.time - warned).toBeGreaterThan(0.7);
  });
  it('lets the pilot climb after the warning', () => expect(dive('jets', 1, 0.5).state.crashed).toBe(false));
  it('is not in reach during the start from the carrier', () => {
    const state = createFlight(createLevel('jets', 1), newSave());
    while (state.time < 1.9) stepFlight(state, { x: 0, y: -1, fire: false, missile: false }, 1 / 60);
    expect([state.status, state.player.y]).toEqual(['flying', AREA.bottom]);
  });
  it('does not end a mission over land', () => expect(dive('jets', 20).state.crashed).toBe(false));
  it('is below each ring, and no ring gives a warning', () => {
    for (let n = 1; n <= LEVEL_COUNT; n += 1) for (const { kind, y } of createLevel('jets', n).spawns) if (kind === 'ring') expect(y).toBeGreaterThan(WATER_LEVEL + 2);
  });
});

describe('save', () => {
  it('buys an upgrade only with enough credits', () => {
    const poor = newSave();
    expect(buyUpgrade(poor, 'guns')).toBe(poor);
    const rich = { ...poor, credits: upgradeCost(0) };
    expect(buyUpgrade(rich, 'guns')).toMatchObject({ credits: 0, ranks: { guns: 1 } });
    const full = { ...poor, credits: 1e6, ranks: { ...poor.ranks, guns: MAX_RANK } };
    expect(buyUpgrade(full, 'guns')).toBe(full);
  });

  it('opens the next mission after a win, not after a loss', () => {
    expect(finishLevel(newSave(), 'jets', 1, 0, 20)).toMatchObject({ unlocked: { jets: 1, space: 1 }, credits: 20 });
    expect(finishLevel(newSave(), 'space', 1, 2, 20)).toMatchObject({ unlocked: { jets: 1, space: 2 }, stars: { jets: {}, space: { 1: 2 } } });
  });

  it('survives damaged data and keeps good data', () => {
    for (const bad of [null, '', '{', '[]', 'null', '{"unlocked":"x","ranks":3,"stars":7,"ship":"zeppelin"}']) {
      expect(parseSave(bad)).toEqual(newSave());
    }
    const good = finishLevel(newSave(), 'jets', 1, 3, 200);
    expect(parseSave(JSON.stringify(good))).toEqual(good);
  });
});

describe('awards', () => {
  const beat = (save: FlightSave, ship: FlightSave['ship'], missions = GIANT_MISSIONS) => missions.reduce(
    (saved, mission) => finishLevel(saved, ship === 'f16' || ship === 'f14' ? 'jets' : 'space', mission, 2, 10), { ...save, ship },
  );
  it('has a giant at the end of each world', () => {
    expect(GIANT_MISSIONS).toEqual([9, 18, 27, 36, 45]);
    for (const mission of GIANT_MISSIONS) expect(createLevel('space', mission).goal).toBe('boss');
  });
  it('gives an award for all five giants with the same ship', () => {
    const almost = beat(newSave(), 'f16', [9, 18, 27, 36, 36, 44]);
    expect(almost.giants.f16).toEqual([9, 18, 27, 36]);
    expect(hasAward(almost, 'f16')).toBe(false);
    const done = beat(almost, 'f16', [45]);
    expect([hasAward(done, 'f16'), hasAward(done, 'f14'), hasEveryAward(done)]).toEqual([true, false, false]);
  });
  it('gives nothing for a lost mission', () => {
    expect(finishLevel(newSave(), 'jets', 9, 0, 10).giants.f16).toEqual([]);
  });
  it('opens the secret ship after four awards and the ceremony', () => {
    const all = AWARDS.reduce((save, { ship }) => beat(save, ship), newSave());
    expect(hasEveryAward(all)).toBe(true);
    expect(openShips(all).map(({ id }) => id)).not.toContain('recliner');
    const winner = { ...all, ceremony: true, ship: 'recliner' as const };
    expect(openShips(winner)).toHaveLength(5);
    expect(parseSave(JSON.stringify(winner))).toEqual(winner);
    // A changed file cannot open the ship early.
    expect(parseSave(JSON.stringify({ ...newSave(), ceremony: true, ship: 'recliner' })).ship).toBe('f16');
    expect(parseSave(JSON.stringify({ giants: { f16: [9, 9, 'x', 12], tie: 4 } })).giants).toEqual({ f16: [9], f14: [], awing: [], tie: [] });
  });
});

describe('tilt', () => {
  const start = readPose(45, 0, 0);
  it('is still in the start pose', () => {
    expect(steerFromPose(start, start, false)).toEqual({ x: 0, y: 0 });
  });
  it('steers right, left, up and down', () => {
    expect(steerFromPose(readPose(45, 25, 0), start, false).x).toBeGreaterThan(0.6);
    expect(steerFromPose(readPose(45, -25, 0), start, false).x).toBeLessThan(-0.6);
    expect(steerFromPose(readPose(65, 0, 0), start, false).y).toBeGreaterThan(0.8);
    expect(steerFromPose(readPose(25, 0, 0), start, false).y).toBeLessThan(-0.8);
    expect(steerFromPose(readPose(65, 0, 0), start, true).y).toBeLessThan(-0.8);
  });
  it('works on a phone that points straight up or lies on its side', () => {
    const upright = readPose(90, 0, 0);
    expect(steerFromPose(readPose(75, 0, 0), upright, false).y).toBeLessThan(-0.45);
    // On its left side, the phone has gravity along its short axis.
    const side = readPose(0, -45, 90);
    expect(Math.abs(side.roll)).toBeLessThan(0.01);
    expect(steerFromPose(readPose(0, -65, 90), side, false).y).toBeGreaterThan(0.8);
  });
});

describe('rotation of the picture', () => {
  it('uses the angle of the screen when it fits gravity', () => {
    expect(findTurn(readGravity(50, 0), 0)).toBe(0);
    expect(findTurn(readGravity(0, -45), 90)).toBe(90);
    expect(findTurn(readGravity(0, 45), 270)).toBe(270);
    expect(findTurn(readGravity(12, -45), 90)).toBe(90);
  });
  it('corrects a folding phone that reports the wrong angle', () => {
    // The open phone stands upright, but the browser reports 270 degrees.
    const start = readGravity(50, 0);
    const turn = findTurn(start, 270) ?? 270;
    expect(turn).toBe(0);
    const right = steerFromPose(poseFromGravity(readGravity(50, 25), turn), poseFromGravity(start, turn), false);
    expect(right.x).toBeGreaterThan(0.4);
    expect(Math.abs(right.y)).toBeLessThan(0.2);
  });
  it('gives no answer when the phone is flat', () => expect(findTurn(readGravity(5, 4), 90)).toBeNull());
});

describe('tilt filter', () => {
  const center = readPose(0, -45, 90);
  /** Steer from the angles that `angles` gives for each moment. */
  function steer(angles: (time: number) => [beta: number, gamma: number], seconds: number, smooth: boolean, rate = 60) {
    const filter = createTiltFilter();
    return Array.from({ length: seconds * rate }, (_, i) => {
      const raw = readGravity(...angles(i / rate));
      return steerFromPose(poseFromGravity(smooth ? filter(raw, 1 / rate) : raw, 90), center, false);
    });
  }
  const jitter = (values: number[]) => values.slice(61).reduce((sum, value, i) => sum + Math.abs(value - values[i + 60]), 0);

  it('removes most of the shake of a hand', () => {
    for (const rate of [60, 120]) {
      // The hand holds a right turn and shakes nine times each second. The sensor adds noise.
      const shaky = (time: number): [number, number] => [
        9 + Math.sin(time * 57) * 0.5 + Math.sin(time * 911) * 0.15, -45 + Math.cos(time * 57) * 0.5 + Math.sin(time * 1301) * 0.15,
      ];
      const [before, after] = [false, true].map((smooth) => jitter(steer(shaky, 4, smooth, rate).map(({ x }) => x)));
      expect(after).toBeLessThan(before / 4);
    }
  });
  it('still follows a quick turn', () => {
    const quick = (time: number): [number, number] => [Math.min(1, Math.max(0, time - 0.5) / 0.2) * 25, -45];
    const [raw, smooth] = [false, true].map((on) => steer(quick, 2, on).map(({ x }) => Math.abs(x)));
    const reaches = (values: number[]) => values.findIndex((value) => value > 0.5) / 60;
    expect(raw.at(-1)).toBeGreaterThan(0.6);
    expect(smooth.at(-1)).toBeCloseTo(raw.at(-1) ?? 0, 2);
    expect(reaches(smooth) - reaches(raw)).toBeLessThan(0.12);
  });
});

describe('frame rate', () => {
  it('does not change how the ship flies', () => {
    const [slow, normal, fast] = [40, 60, 120].map((rate) => {
      const state = createFlight(createLevel('jets', 1), newSave());
      for (let i = 0; i < rate * 0.75; i += 1) stepFlight(state, { x: 0.5, y: 0.3, fire: false, missile: false }, 1 / rate);
      return state.player;
    });
    for (const other of [slow, fast]) {
      expect(Math.abs(other.x / normal.x - 1)).toBeLessThan(0.04);
      expect(Math.abs(other.y / normal.y - 1)).toBeLessThan(0.04);
    }
  });
});

describe('songs', () => {
  const all = ['Danger Zone', 'Mighty Wings', 'The Asteroid Field', 'The Imperial March', 'The Throne Room'].map((title) => ({ id: title, title }));
  const titles = (ship: string, sector: string) => songsForMission(all, ship, sector).map(({ title }) => title);
  it('gives each ship its own first song', () => {
    expect(titles('f16', 'gulf')).toEqual(['Danger Zone', 'Mighty Wings']);
    expect(titles('f14', 'gulf')).toEqual(['Mighty Wings', 'Danger Zone']);
    expect(titles('awing', 'hoth')).toEqual(['The Asteroid Field', 'The Imperial March']);
    expect(titles('tie', 'hoth')).toEqual(['The Imperial March', 'The Asteroid Field']);
  });
  it('gives the asteroids and the Death Star one song each', () => {
    expect(titles('tie', 'asteroids')).toEqual(['The Asteroid Field']);
    expect(titles('awing', 'deathstar')).toEqual(['The Imperial March']);
  });
  it('plays The Throne Room outside missions, and only there', () => {
    expect(songsForMenu(all).map(({ title }) => title)).toEqual(['The Throne Room']);
    for (const { id } of SHIPS) for (const sector of ['gulf', 'hoth', 'asteroids', 'deathstar']) expect(titles(id, sector)).not.toContain('The Throne Room');
    expect(songsForMenu(all.slice(0, 4))).toEqual([]);
  });
});

describe('sounds', () => {
  const rate = 24000;
  it('makes clean sounds for each gun', () => {
    for (const gun of ['cannon', 'blaster', 'howler'] as const) {
      for (const samples of gunSounds(gun, rate)) {
        expect(samples.every(Number.isFinite)).toBe(true);
        expect(Math.max(...samples.map(Math.abs))).toBeCloseTo(0.9, 2);
        expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
      }
    }
  });
  it('makes an explosion that gets quiet', () => {
    const samples = explosion(rate, 1, 3);
    const power = (from: number) => samples.slice(from * rate, (from + 0.1) * rate).reduce((sum, value) => sum + value * value, 0);
    expect(power(0)).toBeGreaterThan(power(0.85) * 20);
  });
});

describe('song parts', () => {
  const size = MAX_PART * 3;
  it('sends one part at a time', () => {
    expect(readRange(null, size)).toEqual({ start: 0, end: MAX_PART - 1 });
    expect(readRange('bytes=0-', size)).toEqual({ start: 0, end: MAX_PART - 1 });
    expect(readRange('bytes=0-1', size)).toEqual({ start: 0, end: 1 });
    expect(readRange(`bytes=${size - 10}-`, size)).toEqual({ start: size - 10, end: size - 1 });
    expect(readRange('bytes=-5', size)).toEqual({ start: size - 5, end: size - 1 });
  });
  it('refuses a bad range', () => {
    for (const bad of ['bytes=-', 'x', `bytes=${size}-`, 'bytes=9-3', 'bytes=0-1,4-5']) expect(readRange(bad, size)).toBeNull();
  });
});
