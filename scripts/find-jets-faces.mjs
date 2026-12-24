#!/usr/bin/env node
/**
 * Find the public photo of each Jet for Robby's Jets grid. The result holds only the ids of the photos, not the photos.
 *
 * Usage:
 *   node scripts/find-jets-faces.mjs <folder>
 *
 * The folder needs the same roster files as build-jets-data.mjs. Run that script first.
 * The script asks the servers of the NFL and ESPN for the size of each photo. It needs about two minutes.
 */

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const folder = process.argv[2];
if (!folder) {
  console.error('Give the folder that holds the roster files.');
  process.exit(1);
}

/** The NFL uses one picture of a helmet for each player without a photo. This is its size in bytes. */
const HELMET = 382225;

const cellsOf = (line) => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(([, quoted, plain]) => (quoted ?? plain).replaceAll('""', '"'));
const links = new Map();
for (const name of readdirSync(folder).filter((file) => /^roster_\d{4}\.csv$/.test(file)).sort()) {
  const year = Number(name.slice(7, 11));
  const [head, ...lines] = readFileSync(join(folder, name), 'utf8').split(/\r?\n/).map(cellsOf);
  const [team, full, espn, nfl] = ['team', 'full_name', 'espn_id', 'headshot_url'].map((key) => head.indexOf(key));
  for (const row of lines) if (row[team] === 'NYJ' || row[team] === 'NYT') links.set(`${row[full]}|${year}`, { espn: row[espn], nfl: row[nfl] });
}

const sizeOf = async (address) => {
  const answer = await fetch(address, { method: 'HEAD', headers: { Accept: 'image/png' } });
  if (answer.status !== 200 && answer.status !== 404) throw new Error(`${address} gave the status ${answer.status}.`);
  return answer.status === 200 ? Number(answer.headers.get('content-length')) : 0;
};

/** An NFL photo gives "p/<id>" or "u/<id>". An ESPN photo gives only the number of the player. */
async function faceOf(name, seasons) {
  const years = seasons.split(' ').flatMap((range) => { const [from, to = from] = range.split('-').map(Number); return Array.from({ length: to - from + 1 }, (_, i) => from + i); });
  const found = years.map((year) => links.get(`${name}|${year}`)).filter(Boolean).reverse();
  const nfl = found.find((link) => link.nfl)?.nfl;
  if (nfl) {
    const size = await sizeOf(nfl);
    if (size && size !== HELMET) return nfl.replace(/.*\/image\/(\w)\w+\/.*\/league\//, '$1/');
  }
  for (const id of new Set(found.map(({ espn }) => espn).filter(Boolean))) if (await sizeOf(`https://a.espncdn.com/i/headshots/nfl/players/full/${id}.png`)) return id;
  return null;
}

const data = resolve(import.meta.dirname, '../src/data');
const jets = JSON.parse(readFileSync(join(data, 'jets-players.json'), 'utf8')).jets.map((line) => line.split('|').slice(0, 2));
const faces = new Map();
let next = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (next < jets.length) {
    const [name, seasons] = jets[next];
    next += 1;
    const face = await faceOf(name, seasons);
    if (face) faces.set(`${name}|${seasons}`, face);
  }
}));
const sorted = Object.fromEntries(jets.map(([name, seasons]) => `${name}|${seasons}`).filter((key) => faces.has(key)).map((key) => [key, faces.get(key)]));
writeFileSync(join(data, 'jets-faces.json'), `${JSON.stringify(sorted, null, 0).replaceAll('","', '",\n"')}\n`);
console.log(`${faces.size} of ${jets.length} Jets have a photo.`);
