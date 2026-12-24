import { Readable } from 'node:stream';
import { ObjectId } from 'mongodb';
import { canPlayMusic, getMusicBucket, musicIsConfigured } from '@/lib/flight/music-server';
import { readRange } from '@/lib/flight/range';

export async function GET(request: Request, { params }: { params: Promise<{ song: string }> }) {
  if (!musicIsConfigured() || !(await canPlayMusic())) return new Response('Enter the passcode first.', { status: 401 });
  const { song } = await params;
  if (!/^[a-f0-9]{24}$/.test(song)) return new Response('Not found.', { status: 404 });

  const bucket = await getMusicBucket();
  const id = new ObjectId(song);
  const [file] = await bucket.find({ _id: id }).toArray();
  if (!file) return new Response('Not found.', { status: 404 });

  const range = readRange(request.headers.get('range'), file.length);
  if (!range) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${file.length}` } });

  const stream = bucket.openDownloadStream(id, { start: range.start, end: range.end + 1 });
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: 206,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(range.end - range.start + 1),
      'Content-Range': `bytes ${range.start}-${range.end}/${file.length}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=86400',
      'X-Robots-Tag': 'noindex',
    },
  });
}
