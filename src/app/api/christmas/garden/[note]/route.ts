import { sendAudio } from '@/lib/christmas-files';
import { isChristmasConfigured } from '@/lib/mongodb';

export async function GET(request: Request, { params }: { params: Promise<{ note: string }> }) {
  if (!isChristmasConfigured()) return new Response('Not found.', { status: 404 });
  return sendAudio('christmas_garden', (await params).note, request);
}
