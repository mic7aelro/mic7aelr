#!/usr/bin/env node
/**
 * Put the songs for Dad's flight game in the private database bucket.
 *
 * Usage:
 *   node scripts/upload-flight-music.mjs ~/Music/dad            # list the songs, write nothing
 *   node scripts/upload-flight-music.mjs ~/Music/dad --apply    # upload the songs
 *
 * The file name becomes the title. A song with the same file name replaces the old song.
 * The script reads MONGODB_URI and MONGODB_DB from .env.local, or from the environment.
 * Keep the song files outside this repository, because the repository is public.
 */

import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { GridFSBucket, MongoClient } from 'mongodb';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const folder = args.find((arg) => !arg.startsWith('--'));
if (!folder) {
  console.error('Give the folder that holds the MP3 files.');
  process.exit(1);
}

function readEnvFile() {
  try {
    const text = readFileSync(resolve(process.cwd(), '.env.local'), 'utf8');
    return Object.fromEntries(text.split('\n').filter((line) => line.includes('=')).map((line) => {
      const at = line.indexOf('=');
      return [line.slice(0, at).trim(), line.slice(at + 1).trim().replace(/^["']|["']$/g, '')];
    }));
  } catch {
    return {};
  }
}

const songs = readdirSync(folder).filter((name) => /\.mp3$/i.test(name)).sort();
for (const name of songs) console.log(`${name} (${(statSync(join(folder, name)).size / 1e6).toFixed(1)} MB)`);
if (!songs.length) console.log('The folder has no MP3 files.');
if (!apply || !songs.length) {
  console.log('Nothing was uploaded. Add --apply to upload.');
  process.exit(0);
}

const env = { ...readEnvFile(), ...process.env };
if (!env.MONGODB_URI) {
  console.error('MONGODB_URI is not set.');
  process.exit(1);
}
const client = await new MongoClient(env.MONGODB_URI).connect();
try {
  const bucket = new GridFSBucket(client.db(env.MONGODB_DB || 'portfolio'), { bucketName: 'christmas_music' });
  for (const name of songs) {
    const old = await bucket.find({ filename: name }).toArray();
    const title = basename(name).replace(/\.mp3$/i, '').replace(/^\d+[\s._-]+/, '');
    await pipeline(createReadStream(join(folder, name)), bucket.openUploadStream(name, { metadata: { title } }));
    for (const file of old) await bucket.delete(file._id);
    console.log(`Uploaded ${title}`);
  }
} finally {
  await client.close();
}
