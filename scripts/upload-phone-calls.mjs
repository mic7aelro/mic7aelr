#!/usr/bin/env node
/**
 * Put the calls of the pretend phone in the private database bucket.
 *
 * Usage:
 *   node scripts/upload-phone-calls.mjs <folder>            # list the calls, write nothing
 *   node scripts/upload-phone-calls.mjs <folder> --apply    # upload the calls
 *
 * Each file name must be the id of a contact in src/data/phone.ts, for example mickey.mp4 or bluey.m4a. A new file replaces the old one.
 * Keep the files outside this repository, because the repository is public.
 */

import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { GridFSBucket, MongoClient } from 'mongodb';

const args = process.argv.slice(2);
const folder = args.find((arg) => !arg.startsWith('--'));
if (!folder) {
  console.error('Give the folder that holds the calls.');
  process.exit(1);
}
const ids = [...readFileSync(resolve(import.meta.dirname, '../src/data/phone.ts'), 'utf8').matchAll(/\bid: '([a-z-]+)'/g)].map(([, id]) => id);
const idOf = (name) => name.replace(/\.\w+$/, '');
const files = readdirSync(folder).filter((name) => /\.(mp4|m4a)$/.test(name) && ids.includes(idOf(name)));
for (const name of files) console.log(`${name} (${(statSync(join(folder, name)).size / 1e6).toFixed(1)} MB)`);
for (const id of ids) if (!files.some((name) => idOf(name) === id)) console.log(`${id} has no file in this folder.`);
if (!args.includes('--apply') || !files.length) {
  console.log('Nothing was uploaded. Add --apply to upload.');
  process.exit(0);
}
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is not set. Run: node --env-file=.env.local scripts/upload-phone-calls.mjs <folder> --apply');
  process.exit(1);
}

const client = await new MongoClient(process.env.MONGODB_URI).connect();
try {
  const bucket = new GridFSBucket(client.db(process.env.MONGODB_DB || 'portfolio'), { bucketName: 'christmas_phone' });
  for (const name of files) {
    const old = (await bucket.find({}).toArray()).filter(({ filename }) => idOf(filename) === idOf(name));
    await pipeline(createReadStream(join(folder, name)), bucket.openUploadStream(name));
    for (const file of old) await bucket.delete(file._id);
    console.log(`Uploaded ${name}`);
  }
} finally {
  await client.close();
}
