import { beforeEach, describe, expect, it, vi } from 'vitest';

const day = vi.hoisted(() => ({ looks: 1, broken: false }));
vi.mock('@/lib/mongodb', () => ({
  isChristmasConfigured: () => true,
  getChristmasDatabase: async () => {
    if (day.broken) throw new Error('No database');
    return { collection: () => ({ findOneAndUpdate: async () => ({ looks: day.looks }) }) };
  },
}));

const picture = 'data:image/jpeg;base64,/9j/4AAQ';
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
let visitor = 0;
const ask = (body: unknown = { photo: picture, clothes: [picture, picture] }, headers: Record<string, string> = { 'x-vercel-oidc-token': 'token' }) => new Request('http://localhost/api/christmas/closet', {
  method: 'POST', headers: { 'x-forwarded-for': `10.0.0.${visitor}`, ...headers }, body: JSON.stringify(body),
});
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe('fitting room route', async () => {
  const { POST } = await import('./route');
  const service = vi.fn<typeof fetch>();
  beforeEach(() => {
    visitor += 1;
    [day.looks, day.broken] = [1, false];
    service.mockReset();
    vi.stubGlobal('fetch', service);
    vi.stubEnv('VERCEL_OIDC_TOKEN', '');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('sends all pictures and returns the look', async () => {
    service.mockResolvedValue(answer(200, { data: [{ b64_json: jpeg.toString('base64') }] }));
    const response = await POST(ask());
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(Buffer.from(await response.arrayBuffer())).toEqual(jpeg);
    const sent = JSON.parse(String(service.mock.calls[0][1]?.body)) as { images: unknown[]; providerOptions: { gateway: unknown } };
    expect(sent.images).toHaveLength(3);
    expect(sent.providerOptions.gateway).toEqual({ disallowPromptTraining: true });
  });
  it('tries the second model', async () => {
    service.mockResolvedValueOnce(answer(500, {})).mockResolvedValueOnce(answer(200, { data: [{ b64_json: jpeg.toString('base64') }] }));
    expect((await POST(ask())).status).toBe(200);
    expect(service).toHaveBeenCalledTimes(2);
  });
  it('stops when the account has no credit', async () => {
    service.mockImplementation(async () => answer(403, { error: { type: 'customer_verification_required' } }));
    const response = await POST(ask());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'The fitting room has no AI credit now. Ask Michael.' });
    expect(service).toHaveBeenCalledTimes(1);
  });
  it('does not call the service for a bad request', async () => {
    expect((await POST(ask({ photo: picture, clothes: [] }))).status).toBe(400);
    expect((await POST(ask(undefined, {}))).status).toBe(503);
    expect((await POST(ask(undefined, { 'x-vercel-oidc-token': 'token', 'sec-fetch-site': 'cross-site' }))).status).toBe(403);
    day.looks = 41;
    expect((await POST(ask())).status).toBe(429);
    day.broken = true;
    expect((await POST(ask())).status).toBe(503);
    expect(service).not.toHaveBeenCalled();
  });
  it('limits one visitor', async () => {
    service.mockImplementation(async () => answer(200, { data: [{ b64_json: jpeg.toString('base64') }] }));
    const codes: number[] = [];
    for (let i = 0; i < 9; i += 1) codes.push((await POST(ask())).status);
    expect(codes).toEqual([...new Array<number>(8).fill(200), 429]);
  });
});
