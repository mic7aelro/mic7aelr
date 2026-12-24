import { NextResponse } from 'next/server';
import { GARDEN_NOTES } from '@/data/garden';
import { getAudioBucket } from '@/lib/christmas-files';
import { isChristmasConfigured } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

/** The voice notes that Michael recorded. `file` is the address of the sound. */
export async function GET() {
  if (!isChristmasConfigured()) return NextResponse.json({ notes: [] });
  try {
    const files = await (await getAudioBucket('christmas_garden')).find({}).toArray();
    const notes = GARDEN_NOTES.flatMap(({ id }) => {
      const file = files.find(({ filename }) => filename.replace(/\.\w+$/, '') === id);
      return file ? [{ id, file: file._id.toString() }] : [];
    });
    return NextResponse.json({ notes });
  } catch {
    return NextResponse.json({ error: 'Could not read the notes.' }, { status: 503 });
  }
}
