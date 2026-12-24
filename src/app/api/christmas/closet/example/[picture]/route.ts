import { sendPicture } from '@/lib/christmas-files';
import { isChristmasConfigured } from '@/lib/mongodb';

/** The example of the fitting room: Marla, a bag, and Marla with the bag */
const PICTURES = ['me', 'birkin', 'look'];

export async function GET(request: Request, { params }: { params: Promise<{ picture: string }> }) {
  const { picture } = await params;
  // Another site cannot show these pictures.
  if (request.headers.get('sec-fetch-site') === 'cross-site' || !PICTURES.includes(picture) || !isChristmasConfigured()) return new Response('Not found.', { status: 404 });
  return sendPicture('christmas_closet', `${picture}.jpg`);
}
