import { sendAudio } from '@/lib/christmas-files';
import { canPlayMusic, musicIsConfigured } from '@/lib/flight/music-server';

export async function GET(request: Request, { params }: { params: Promise<{ song: string }> }) {
  if (!musicIsConfigured() || !(await canPlayMusic())) return new Response('Enter the passcode first.', { status: 401 });
  return sendAudio('christmas_music', (await params).song, request);
}
