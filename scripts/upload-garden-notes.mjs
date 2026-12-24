#!/usr/bin/env node
/**
 * Put the voice notes for Mom's garden in the private database bucket.
 *
 * Usage:
 *   node scripts/upload-garden-notes.mjs ~/Downloads/garden            # list the notes, write nothing
 *   node scripts/upload-garden-notes.mjs ~/Downloads/garden --apply    # upload the notes
 *
 * Each file name must be the id of a note in src/data/garden.ts, for example meal-prayer.m4a.
 * The script accepts .m4a and .mp3 files. A new file replaces the old one.
 * Keep the recordings outside this repository, because the repository is public.
 */

import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { GridFSBucket, MongoClient } from 'mongodb';

const args = process.argv.slice(2);
const folder = args.find((arg) => !arg.startsWith('--'));
if (!folder) {
  console.error('Give the folder that holds the recordings.');
  process.exit(1);
}

const source = readFileSync(resolve(import.meta.dirname, '../src/data/garden.ts'), 'utf8');
const ids = [...source.matchAll(/\bid: '([a-z-]+)'/g)].map(([, id]) => id);
const idOf = (name) => name.replace(/\.\w+$/, '');
const files = readdirSync(folder).filter((name) => /\.(m4a|mp3)$/i.test(name));
const known = files.filter((name) => ids.includes(idOf(name)));
for (const name of known) console.log(`${name} (${(statSync(join(folder, name)).size / 1e6).toFixed(1)} MB)`);
for (const name of files) if (!known.includes(name)) console.log(`${name} does not match a note. Use one of: ${ids.join(', ')}`);
for (const id of ids) if (!known.some((name) => idOf(name) === id)) console.log(`${id} has no recording in this folder.`);
if (!args.includes('--apply') || !known.length) {
  console.log('Nothing was uploaded. Add --apply to upload.');
  process.exit(0);
}
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is not set. Run: node --env-file=.env.local scripts/upload-garden-notes.mjs <folder> --apply');
  process.exit(1);
}

const client = await new MongoClient(process.env.MONGODB_URI).connect();
try {
  const bucket = new GridFSBucket(client.db(process.env.MONGODB_DB || 'portfolio'), { bucketName: 'christmas_garden' });
  for (const name of known) {
    const old = (await bucket.find({}).toArray()).filter(({ filename }) => idOf(filename) === idOf(name));
    await pipeline(createReadStream(join(folder, name)), bucket.openUploadStream(name.toLowerCase()));
    for (const file of old) await bucket.delete(file._id);
    console.log(`Uploaded ${name}`);
  }
} finally {
  await client.close();
}
