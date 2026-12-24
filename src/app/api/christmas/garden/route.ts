import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { GARDEN_NOTES } from '@/data/garden';
import { getAudioBucket } from '@/lib/christmas-files';
import { GARDEN_SAVE, parseHeard, readHeard } from '@/lib/garden-save';
import { isChristmasConfigured } from '@/lib/mongodb';
import { readJsonBody } from '@/lib/read-json-body';

export const dynamic = 'force-dynamic';

/** The voice notes that Michael recorded, and the garden of this browser. `file` is the address of the sound. */
export async function GET() {
  const heard = parseHeard((await cookies()).get(GARDEN_SAVE)?.value);
  if (!isChristmasConfigured()) return NextResponse.json({ notes: [], heard });
  try {
    const files = await (await getAudioBucket('christmas_garden')).find({}).toArray();
    const notes = GARDEN_NOTES.flatMap(({ id }) => {
      const file = files.find(({ filename }) => filename.replace(/\.\w+$/, '') === id);
      return file ? [{ id, file: file._id.toString() }] : [];
    });
    return NextResponse.json({ notes, heard });
  } catch {
    return NextResponse.json({ error: 'Could not read the notes.', heard }, { status: 503 });
  }
}

/**
 * Keep the garden in a cookie of the server. Safari can delete the storage of a page after seven days without a visit.
 * It keeps a cookie that a server made. The server itself saves nothing.
 */
export async function POST(request: Request) {
  const heard = readHeard((await readJsonBody(request))?.heard);
  (await cookies()).set(GARDEN_SAVE, JSON.stringify(heard), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/api/christmas/garden', maxAge: 400 * 24 * 60 * 60,
  });
  return new NextResponse(null, { status: 204 });
}
