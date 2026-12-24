/** Private audio files in the database. Use this file on the server only. */

import { Readable } from 'node:stream';
import { GridFSBucket, ObjectId } from 'mongodb';
import { readRange } from '@/lib/flight/range';
import { getChristmasDatabase } from '@/lib/mongodb';

export type AudioBucket = 'christmas_music' | 'christmas_garden';

export async function getAudioBucket(name: AudioBucket) {
  return new GridFSBucket(await getChristmasDatabase(), { bucketName: name });
}

/** Send one part of a file. The browser then asks for the next part. */
export async function sendAudio(name: AudioBucket, id: string, request: Request): Promise<Response> {
  if (!/^[a-f0-9]{24}$/.test(id)) return new Response('Not found.', { status: 404 });
  const bucket = await getAudioBucket(name);
  const key = new ObjectId(id);
  const [file] = await bucket.find({ _id: key }).toArray();
  if (!file) return new Response('Not found.', { status: 404 });

  const range = readRange(request.headers.get('range'), file.length);
  if (!range) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${file.length}` } });

  const stream = bucket.openDownloadStream(key, { start: range.start, end: range.end + 1 });
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: 206,
    headers: {
      'Content-Type': file.filename.endsWith('.m4a') ? 'audio/mp4' : 'audio/mpeg',
      'Content-Length': String(range.end - range.start + 1),
      'Content-Range': `bytes ${range.start}-${range.end}/${file.length}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=86400',
      'X-Robots-Tag': 'noindex',
    },
  });
}
