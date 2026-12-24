import { NextResponse } from 'next/server';
import { readTryOn, tryOnPrompt } from '@/lib/closet';
import { getChristmasDatabase, isChristmasConfigured } from '@/lib/mongodb';
import { clientAddress, createRateLimiter } from '@/lib/rate-limit';
import { readJsonBody } from '@/lib/read-json-body';

/** One look can take more than a minute. */
export const maxDuration = 180;

/** These models accept many pictures, and their companies do not train on them. The second one works when the first one fails. */
const MODELS = ['bytedance/seedream-5.0-pro', 'bytedance/seedream-4.5'];
/** The most looks in one day for all visitors. This limit protects the monthly credit. */
const LOOKS_PER_DAY = 40;

const isRateLimited = createRateLimiter(8, 5 * 60_000);
const problem = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Vercel gives each request a short-lived token for the AI Gateway, so the project needs no key. */
const getToken = (request: Request) => request.headers.get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN || '';

/** Count one look. The value is false when the day has no looks left. */
async function takeLook() {
  const days = (await getChristmasDatabase()).collection<{ _id: string; looks: number }>('christmas_closet_days');
  const day = await days.findOneAndUpdate({ _id: new Date().toISOString().slice(0, 10) }, { $inc: { looks: 1 } }, { upsert: true, returnDocument: 'after' });
  return (day?.looks ?? 1) <= LOOKS_PER_DAY;
}

async function makeLook(token: string, model: string, prompt: string, pictures: string[], signal: AbortSignal) {
  const response = await fetch(`${process.env.AI_GATEWAY_URL ?? 'https://ai-gateway.vercel.sh/v1'}/images/edits`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, prompt, n: 1, response_format: 'b64_json', images: pictures.map((image_url) => ({ image_url })),
      providerOptions: { gateway: { disallowPromptTraining: true }, bytedance: { watermark: false } },
    }),
    signal,
  });
  const data = await response.json().catch(() => null) as { data?: { b64_json?: string }[]; error?: { type?: string } | string } | null;
  const type = typeof data?.error === 'object' ? data.error?.type : undefined;
  return { status: response.status, type, image: data?.data?.[0]?.b64_json };
}

/** Find the kind of a picture from its first bytes. */
const kindOf = (bytes: Buffer) => (bytes[0] === 0x89 ? 'image/png' : bytes.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : 'image/jpeg');

export async function POST(request: Request) {
  // Another site cannot use this route from a browser.
  if (request.headers.get('sec-fetch-site') === 'cross-site') return problem('Open the fitting room and try again.', 403);
  const token = getToken(request);
  if (!token || !isChristmasConfigured()) return problem('The fitting room is not ready yet. Ask Michael.', 503);
  if (isRateLimited(clientAddress(request))) return problem('That was many looks. Wait five minutes and try again.', 429);
  const pictures = readTryOn(await readJsonBody(request));
  if (!pictures) return problem('Add a photo and one to three items.', 400);

  try {
    if (!(await takeLook())) return problem('The fitting room is closed for today. Come back tomorrow.', 429);
  } catch {
    return problem('The fitting room did not open. Try again in a minute.', 503);
  }

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(170_000)]);
  const prompt = tryOnPrompt(pictures.clothes.length);
  for (const model of MODELS) {
    try {
      const { status, type, image } = await makeLook(token, model, prompt, [pictures.photo, ...pictures.clothes], signal);
      if (image) {
        const bytes = Buffer.from(image, 'base64');
        // A stream can be larger than a normal answer of a function.
        const body = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(bytes)); controller.close(); } });
        return new Response(body, { headers: { 'Content-Type': kindOf(bytes), 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      }
      console.error('The fitting room got no picture.', { model, status, type });
      // The next model cannot solve a problem with the account.
      if (status === 401 || status === 402 || status === 403) return problem('The fitting room has no AI credit now. Ask Michael.', 503);
    } catch (error) {
      if (signal.aborted) return problem('This look took too long. Try again.', 504);
      console.error('The fitting room did not reach the AI service.', { model, name: error instanceof Error ? error.name : 'unknown' });
    }
  }
  return problem('The AI could not make this look. Use a clear photo and one item for each screenshot.', 502);
}
