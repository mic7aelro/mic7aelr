import { NextResponse } from 'next/server';
import { canPlayMusic, getMusicBucket, getMusicPasscode, musicIsConfigured, openMusicSession } from '@/lib/flight/music-server';
import { verifyPonderPassword } from '@/lib/ponder-auth';
import { clientAddress, createRateLimiter } from '@/lib/rate-limit';
import { readJsonBody } from '@/lib/read-json-body';

// Slow down anyone who guesses the passcode.
const isRateLimited = createRateLimiter(10, 10 * 60_000);

export async function GET() {
  if (!musicIsConfigured()) return NextResponse.json({ status: 'none', songs: [] });
  if (!(await canPlayMusic())) return NextResponse.json({ status: 'locked', songs: [] });
  try {
    const files = await (await getMusicBucket()).find({}, { sort: { filename: 1 } }).toArray();
    const songs = files.map((file) => ({ id: file._id.toString(), title: String(file.metadata?.title ?? file.filename) }));
    return NextResponse.json({ status: 'open', songs });
  } catch {
    return NextResponse.json({ error: 'Could not read the songs.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!musicIsConfigured()) return NextResponse.json({ error: 'The music is not ready yet.' }, { status: 503 });
  if (!getMusicPasscode()) return NextResponse.json({ status: 'open' });
  if (isRateLimited(clientAddress(request))) {
    return NextResponse.json({ error: 'Too many tries. Wait a few minutes and try again.' }, { status: 429 });
  }
  const body = await readJsonBody(request);
  const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
  if (!verifyPonderPassword(passcode, getMusicPasscode())) {
    return NextResponse.json({ error: 'That passcode is not correct.' }, { status: 401 });
  }
  await openMusicSession();
  return NextResponse.json({ status: 'open' });
}
