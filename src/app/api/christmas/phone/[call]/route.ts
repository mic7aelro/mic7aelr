import { CONTACTS } from '@/data/phone';
import { getAudioBucket, sendAudio } from '@/lib/christmas-files';
import { phoneIsOpen } from '@/lib/phone-gate';

/** One call of the pretend phone. The address has the id of the friend. */
export async function GET(request: Request, { params }: { params: Promise<{ call: string }> }) {
  if (!(await phoneIsOpen())) return new Response('Enter your name first.', { status: 401 });
  const { call } = await params;
  if (!CONTACTS.some(({ id }) => id === call)) return new Response('Not found.', { status: 404 });
  const files = await (await getAudioBucket('christmas_phone')).find({ filename: { $in: [`${call}.mp4`, `${call}.m4a`] } }).toArray();
  return files.length ? sendAudio('christmas_phone', files[0]._id.toString(), request) : new Response('Not found.', { status: 404 });
}
