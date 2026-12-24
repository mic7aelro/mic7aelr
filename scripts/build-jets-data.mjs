#!/usr/bin/env node
/**
 * Make the player list for Robby's Jets grid from the public nflverse data (CC BY 4.0).
 *
 * Usage:
 *   node scripts/build-jets-data.mjs <folder>
 *
 * The folder needs these files from https://github.com/nflverse/nflverse-data/releases:
 *   roster_1960.csv and later, stats_player_reg_1999.csv and later, draft_picks.csv
 */

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const folder = process.argv[2];
if (!folder) {
  console.error('Give the folder that holds the CSV files.');
  process.exit(1);
}

/** Read a CSV file. A value in quotes can hold a comma. */
function readCsv(name) {
  const rows = [];
  let [row, value, quoted] = [[], '', false];
  const text = readFileSync(join(folder, name), 'utf8');
  for (let i = 0; i < text.length; i += 1) {
    const letter = text[i];
    if (quoted) {
      if (letter === '"' && text[i + 1] === '"') { value += '"'; i += 1; } else if (letter === '"') quoted = false;
      else value += letter;
    } else if (letter === '"') quoted = true;
    else if (letter === ',') { row.push(value); value = ''; } else if (letter === '\n') { row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = ''; } else value += letter;
  }
  if (value || row.length) rows.push([...row, value]);
  const [head, ...body] = rows;
  return body.filter((cells) => cells.length === head.length).map((cells) => Object.fromEntries(head.map((key, i) => [key, cells[i]])));
}

/** A team keeps its history when it moves to another city. */
function franchise(code, year) {
  if (code === 'HOU' || code === 'HST') return year >= 2002 ? 'HOU' : 'TEN';
  if (code === 'BAL' || code === 'BLT') return year >= 1996 ? 'BAL' : 'IND';
  if (code === 'STL' || code === 'SL') return year >= 1995 ? 'LAR' : 'ARI';
  const same = {
    NYT: 'NYJ', BOS: 'NE', NWE: 'NE', TEX: 'KC', KAN: 'KC', CHR: 'LAC', SD: 'LAC', SDG: 'LAC', COW: 'DAL', RAM: 'LAR', LA: 'LAR', OAK: 'LV', RAI: 'LV', LVR: 'LV',
    PHO: 'ARI', ARZ: 'ARI', CLV: 'CLE', GNB: 'GB', TAM: 'TB', SFO: 'SF', NOR: 'NO',
  };
  return same[code] ?? code;
}

const years = (prefix) => readdirSync(folder).map((name) => new RegExp(`^${prefix}(\\d{4})\\.csv$`).exec(name)?.[1]).filter(Boolean).map(Number).sort();

const stats = new Map();
for (const year of years('stats_player_reg_')) for (const row of readCsv(`stats_player_reg_${year}.csv`)) stats.set(`${row.player_id}-${year}`, row);

// One person can have two spellings. The birth date, the family name and the first letter join them.
const people = [];
const byKey = new Map();
const LINE = new Set(['C', 'G', 'T', 'OT', 'OG', 'OL', 'LS']);
const PLAYED = new Set(['ACT', 'RES', 'INA', 'PUP', 'SUS', 'RET', 'TRD', 'TRT', 'TRC']);
for (const year of years('roster_')) {
  for (const row of readCsv(`roster_${year}.csv`)) {
    const keys = [];
    if (row.gsis_id) keys.push(row.gsis_id);
    if (row.birth_date) keys.push(`${row.last_name.toLowerCase().replace(/[^a-z]/g, '')}-${row.first_name[0]?.toLowerCase()}-${row.birth_date}`, `${row.full_name.toLowerCase()}-${row.birth_date}`);
    if (!keys.length) continue;
    const team = franchise(row.team, year);
    const season = stats.get(`${row.gsis_id}-${year}`);
    // A practice squad or a summer camp is not enough. The status of a player who left during the season is CUT.
    const played = PLAYED.has(row.status) || (row.status === 'CUT' && ((season && franchise(season.recent_team, year) === team) || (LINE.has(row.position) && row.pfr_id && year < 2016)));
    if (!played) continue;
    const found = [...new Set(keys.map((key) => byKey.get(key)).filter(Boolean))];
    const person = found[0] ?? { names: new Map(), ids: new Set(), pfr: new Set(), seasons: new Map(), positions: new Map(), height: 0, weight: 0 };
    if (!found.length) people.push(person);
    for (const other of found.slice(1)) {
      other.names.forEach((count, name) => person.names.set(name, (person.names.get(name) ?? 0) + count));
      other.positions.forEach((count, name) => person.positions.set(name, (person.positions.get(name) ?? 0) + count));
      other.seasons.forEach((teams, at) => person.seasons.set(at, new Set([...(person.seasons.get(at) ?? []), ...teams])));
      other.ids.forEach((id) => person.ids.add(id));
      other.pfr.forEach((id) => person.pfr.add(id));
      people.splice(people.indexOf(other), 1);
      byKey.forEach((value, key) => { if (value === other) byKey.set(key, person); });
    }
    for (const key of keys) byKey.set(key, person);
    person.names.set(row.full_name, (person.names.get(row.full_name) ?? 0) + 1);
    if (row.gsis_id) person.ids.add(row.gsis_id);
    if (row.pfr_id) person.pfr.add(row.pfr_id);
    person.seasons.set(year, new Set([...(person.seasons.get(year) ?? []), team]));
    const position = row.depth_chart_position || row.position;
    if (team === 'NYJ' || !person.positions.size) person.positions.set(position, (person.positions.get(position) ?? 0) + (team === 'NYJ' ? 3 : 1));
    person.height = Math.max(person.height, Number(row.height) || 0);
    person.weight = Math.max(person.weight, Number(row.weight) || 0);
  }
}

const draft = new Map();
for (const row of readCsv('draft_picks.csv')) for (const id of [row.gsis_id, row.pfr_player_id]) if (id) draft.set(id, row);

const GROUPS = {
  QB: ['QB'], RB: ['RB', 'FB', 'HB'], WR: ['WR', 'FL', 'SE'], TE: ['TE'], OL: ['C', 'G', 'T', 'OT', 'OG', 'OL', 'LS'], DL: ['DE', 'DT', 'NT', 'DL', 'DG', 'EDGE'],
  LB: ['LB', 'OLB', 'ILB', 'MLB'], DB: ['DB', 'CB', 'S', 'SAF', 'FS', 'SS'], K: ['K', 'P', 'PK'],
};
const groupOf = (position) => Object.keys(GROUPS).find((group) => GROUPS[group].includes(position)) ?? '';
const top = (counts) => [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';

/** Season marks since 1999, with any team */
const MARKS = {
  rush1000: (row) => Number(row.rushing_yards) >= 1000, rec1000: (row) => Number(row.receiving_yards) >= 1000, pass20: (row) => Number(row.passing_tds) >= 20,
  sack8: (row) => Number(row.def_sacks) >= 8, int4: (row) => Number(row.def_interceptions) >= 4, td8: (row) => Number(row.rushing_tds) + Number(row.receiving_tds) >= 8,
};

const jets = [];
const others = [];
for (const person of people) {
  const played = [...person.seasons.keys()].sort((a, b) => a - b);
  const jetYears = played.filter((year) => person.seasons.get(year).has('NYJ'));
  const teams = [...new Set(played.flatMap((year) => [...person.seasons.get(year)]))].filter((team) => team !== 'NYJ').sort();
  const pick = [...person.ids, ...person.pfr].map((id) => draft.get(id)).find(Boolean);
  const name = top(person.names);
  // How much the player did in the full career. A star has more than 60.
  const value = Number(pick?.w_av) || 0;
  if (!jetYears.length) {
    if (played.length >= 9 && (value >= 55 || pick?.hof === 'TRUE' || (played[0] < 1978 && played.length >= 12))) others.push([name, played[0], played.at(-1)]);
    continue;
  }
  const marks = Object.keys(MARKS).filter((mark) => played.some((year) => [...person.ids].some((id) => { const row = stats.get(`${id}-${year}`); return row && MARKS[mark](row); })));
  if (pick && Number(pick.round) === 1) marks.push('round1');
  if (pick && Number(pick.round) >= 5) marks.push('late');
  if (pick && franchise(pick.team, Number(pick.season)) === 'NYJ') marks.push('drafted');
  if (person.height >= 78) marks.push('tall');
  if (person.weight >= 300) marks.push('heavy');
  // How well fans know the player, from 0 to 9. A player whom few fans remember gives more points.
  const star = Number(pick?.probowls) > 0 || pick?.hof === 'TRUE' ? 2 : 0;
  const known = Math.min(9, Math.round(Math.min(4, (jetYears.length - 1) * 0.75) + Math.min(2, value / 40) + star + Math.max(0, (jetYears.at(-1) - 1990) / 36) * 1.6));
  jets.push([name, jetYears, teams, groupOf(top(person.positions)), marks, known, played[0], played.at(-1)]);
}

// Rob Moore came to the Jets in the first round of the 1990 supplemental draft. The draft file has no such picks.
const moore = jets.find(([name, seasons]) => name === 'Rob Moore' && seasons.includes(1990));
if (moore) for (const mark of ['round1', 'drafted']) if (!moore[4].includes(mark)) moore[4].push(mark);

// Every fan knows these players, so they give few points.
const ICONS = [
  'Joe Namath', 'Don Maynard', 'Curtis Martin', 'Darrelle Revis', 'Joe Klecko', 'Mark Gastineau', 'Wayne Chrebet', 'Vinny Testaverde', 'Nick Mangold', 'Chad Pennington',
  'Mark Sanchez', 'Sam Darnold', 'Zach Wilson', 'Geno Smith', 'Aaron Rodgers', 'Brett Favre', 'Tim Tebow', 'LaDainian Tomlinson', 'Keyshawn Johnson', 'Sauce Gardner', 'Garrett Wilson', 'Breece Hall',
];
for (const row of jets) if (ICONS.includes(row[0])) row[5] = Math.max(row[5], 8);
// The files start in 1960. Don Maynard played for the Giants before that.
const maynard = jets.find(([name]) => name === 'Don Maynard');
if (maynard && !maynard[2].includes('NYG')) maynard[2].push('NYG');

jets.sort((a, b) => a[0].localeCompare(b[0]) || a[1][0] - b[1][0]);
others.sort((a, b) => a[0].localeCompare(b[0]));
/** Years as ranges, for example "1965-1976". */
const ranges = (list) => {
  const parts = [];
  for (const year of list) {
    if (parts.length && parts.at(-1)[1] === year - 1) parts.at(-1)[1] = year; else parts.push([year, year]);
  }
  return parts.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(' ');
};
const lines = jets.map(([name, seasons, teams, group, marks, known, first, last]) => [name, ranges(seasons), teams.join(' '), group, marks.join(' '), known, first, last].join('|'));
const file = resolve(import.meta.dirname, '../src/data/jets-players.json');
writeFileSync(file, `${JSON.stringify({ source: 'nflverse (CC BY 4.0)', jets: lines, others: others.map((row) => row.join('|')) }, null, 0).replaceAll('","', '",\n"')}\n`);
console.log(`${jets.length} Jets and ${others.length} other players. Newest season: ${Math.max(...jets.flatMap(([, seasons]) => seasons))}`);
