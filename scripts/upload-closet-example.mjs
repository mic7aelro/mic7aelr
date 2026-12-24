#!/usr/bin/env node
/**
 * Put the example of the fitting room in the private database bucket.
 *
 * Usage:
 *   node scripts/upload-closet-example.mjs <folder>            # list the pictures, write nothing
 *   node scripts/upload-closet-example.mjs <folder> --apply    # upload the pictures
 *
 * The folder needs me.jpg (Marla before), birkin.jpg (the bag) and look.jpg (Marla with the bag). A new file replaces the old one.
 * Keep the pictures outside this repository, because the repository is public.
 */

import { createReadStream, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { GridFSBucket, MongoClient } from 'mongodb';

const args = process.argv.slice(2);
const folder = args.find((arg) => !arg.startsWith('--'));
const names = ['me.jpg', 'birkin.jpg', 'look.jpg'];
if (!folder || !names.every((name) => existsSync(join(folder, name)))) {
  console.error(`Give a folder that holds ${names.join(', ')}.`);
  process.exit(1);
}
for (const name of names) console.log(`${name} (${Math.round(statSync(join(folder, name)).size / 1000)} kB)`);
if (!args.includes('--apply')) {
  console.log('Nothing was uploaded. Add --apply to upload.');
  process.exit(0);
}
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is not set. Run: node --env-file=.env.local scripts/upload-closet-example.mjs <folder> --apply');
  process.exit(1);
}

const client = await new MongoClient(process.env.MONGODB_URI).connect();
try {
  const bucket = new GridFSBucket(client.db(process.env.MONGODB_DB || 'portfolio'), { bucketName: 'christmas_closet' });
  for (const name of names) {
    const old = await bucket.find({ filename: name }).toArray();
    await pipeline(createReadStream(join(folder, name)), bucket.openUploadStream(name));
    for (const file of old) await bucket.delete(file._id);
    console.log(`Uploaded ${name}`);
  }
} finally {
  await client.close();
}
