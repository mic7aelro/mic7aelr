import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { takeOne } from '@/lib/closet-days';
import { createJevDecider } from '@/lib/jev';
import { isChristmasConfigured } from '@/lib/mongodb';
import { fetchPublic } from '@/lib/public-fetch';
import { clientAddress, createRateLimiter } from '@/lib/rate-limit';
import { readJsonBody } from '@/lib/read-json-body';
import { isPhotoLink, isShelf, photosOfCode, readShopLink, readShopPage, SHELVES, shopName, type Shelf, type ShopItem } from '@/lib/shop-link';

export const maxDuration = 60;

const LINKS_PER_DAY = 150;
const LARGEST_PAGE = 6_000_000;
const LARGEST_PHOTO = 12_000_000;
/** Jev refuses a picture with a shorter side. */
const SHORTEST_SIDE = 280;

const isRateLimited = createRateLimiter(15, 5 * 60_000);
const problem = (error: string, status: number, more: object = {}) => NextResponse.json({ error, ...more }, { status });

const shrink = async (file: Buffer, longest: number, quality: number) => sharp(file).rotate().resize(longest, longest, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality }).toBuffer({ resolveWithObject: true });

/** Load one photo. A photo that does not load gives null. */
async function loadPhoto(url: URL, signal: AbortSignal) {
  try {
    const file = await fetchPublic(url, LARGEST_PHOTO, signal);
    return file.status === 200 ? await readPhoto(file.body) : null;
  } catch {
    return null;
  }
}

async function readPhoto(body: Buffer) {
  const small = await shrink(body, 768, 80);
  if (Math.min(small.info.width, small.info.height) < SHORTEST_SIDE) return null;
  return { full: (await shrink(body, 1100, 86)).data, small: small.data.toString('base64') };
}

/** Jev chooses the best photo and the shelf. Without Jev, the first photo is the choice. */
async function choose(title: string, photos: { small: string }[]): Promise<{ best: number; shelf: Shelf | null }> {
  const key = process.env.TYPESAFE_API_KEY;
  if (!key) return { best: 0, shelf: null };
  const names = photos.map(() => `photo-${crypto.randomUUID()}`);
  try {
    const answers = await createJevDecider(key)({
      stage: 'closet',
      state: { product: title || 'A product from a clothes shop', photos: names },
      images: Object.fromEntries(names.map((name, i) => [name, photos[i].small])),
      questions: {
        ...(photos.length > 1 && {
          best: {
            type: 'choice' as const,
            instructions: 'Which photo in `photos` is the best source for a virtual try-on of `product`? The best photo shows the complete item from the front, large, sharp and with its real color, and nothing hides it. A photo of only the item is better than a photo of a model. A close view of a detail, a back view, a cut-off item, a size chart or a photo of a different item is bad.',
            criteria: Object.fromEntries(names.map((_, i) => [`photo_${i}`, `The photo at \`photos[${i}]\``])),
          },
        }),
        shelf: { type: 'choice' as const, instructions: 'Which kind of item is `product`? Use its name first, then `photos`.', criteria: Object.fromEntries(Object.entries(SHELVES).map(([id, { about }]) => [id, about])) },
      },
    });
    const { best, shelf } = answers ?? {};
    const index = best?.type === 'choice' ? Number(best.choice.replace('photo_', '')) : 0;
    return { best: photos[index] ? index : 0, shelf: shelf?.type === 'choice' && isShelf(shelf.choice) ? shelf.choice : null };
  } catch (error) {
    console.error('Jev did not choose a photo.', { message: error instanceof Error ? error.message : 'unknown' });
    return { best: 0, shelf: null };
  }
}

export async function POST(request: Request) {
  // Another site cannot use this route from a browser.
  if (request.headers.get('sec-fetch-site') === 'cross-site') return problem('Open the fitting room and try again.', 403);
  if (!isChristmasConfigured()) return problem('The closet is not ready yet. Ask Michael.', 503);
  if (isRateLimited(clientAddress(request))) return problem('That was many links. Wait five minutes and try again.', 429);
  const link = readShopLink((await readJsonBody(request))?.link);
  if (!link) return problem('That is not a shop link. Copy the link of one item.', 400);
  try {
    if (!(await takeOne('links', LINKS_PER_DAY))) return problem('The closet read many links today. Add a screenshot, or try again tomorrow.', 429);
  } catch {
    return problem('The closet did not open. Try again in a minute.', 503);
  }

  const shop = shopName(link);
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(25_000)]);
  const help = isPhotoLink(link) ? null : {
    Zara: 'Zara shares its photos, but not its links. Open the item, hold its photo and tap Copy. Then tap Paste here.',
    Coach: 'Choose a color at Coach, then copy the link again. A screenshot also works.',
  }[shop];
  const refused = () => problem(help ?? `${shop} does not share its photos with this closet. Take a screenshot of the item and add it here.`, 422, { shop, link: link.href });
  try {
    const code = photosOfCode(link);
    const page = code ? null : await fetchPublic(link, LARGEST_PAGE, signal);
    if (page && page.status !== 200) return refused();
    const isPhoto = page?.type.startsWith('image/');
    const { title, site, pictures } = !page || isPhoto ? { title: '', site: '', pictures: [], ...code } : readShopPage(page.body.toString('utf8'), page.url);
    const photos = (page && isPhoto ? [await readPhoto(page.body)] : await Promise.all(pictures.map((url) => loadPhoto(url, signal)))).filter((photo) => photo !== null);
    if (!photos.length) return refused();
    const { best, shelf } = await choose(title, photos);
    const item: ShopItem = { title, shop: shopName(link, site), shelf, image: `data:image/jpeg;base64,${photos[best].full.toString('base64')}` };
    return NextResponse.json(item, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  } catch (error) {
    console.error('The closet did not read a link.', { shop, message: error instanceof Error ? error.message : 'unknown' });
    return refused();
  }
}
