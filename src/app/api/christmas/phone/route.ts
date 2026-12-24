import { NextResponse } from 'next/server';
import { isChristmasConfigured } from '@/lib/mongodb';
import { openPhone, ownsPhone } from '@/lib/phone-gate';
import { clientAddress, createRateLimiter } from '@/lib/rate-limit';
import { readJsonBody } from '@/lib/read-json-body';

// Slow down anyone who tries many names.
const isRateLimited = createRateLimiter(12, 10 * 60_000);

/** Open the phone for a name. */
export async function POST(request: Request) {
  if (!isChristmasConfigured()) return NextResponse.json({ open: false }, { status: 503 });
  if (isRateLimited(clientAddress(request))) return NextResponse.json({ open: false }, { status: 429 });
  const name = (await readJsonBody(request))?.name;
  if (typeof name !== 'string' || name.length > 60 || !ownsPhone(name)) return NextResponse.json({ open: false }, { status: 401 });
  await openPhone();
  return NextResponse.json({ open: true });
}
