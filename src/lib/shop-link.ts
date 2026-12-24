/** Reads links and pages of shops for Marla's closet. The server and the page use this file. */

/** The shelves of the closet. The text helps Jev to choose a shelf. */
export const SHELVES = {
  dresses: { name: 'Dresses', about: 'A dress, a jumpsuit or a set that covers the top and the bottom.' },
  tops: { name: 'Tops', about: 'A shirt, a blouse, a sweater, a jacket or a coat.' },
  bottoms: { name: 'Bottoms', about: 'Pants, jeans, shorts or a skirt.' },
  shoes: { name: 'Shoes', about: 'Shoes, boots, sandals or sneakers.' },
  bags: { name: 'Bags', about: 'A handbag, a purse, a backpack or a wallet.' },
  extras: { name: 'Extras', about: 'Jewelry, a hat, sunglasses, a belt, a scarf or something that fits no other shelf.' },
} as const;

export type Shelf = keyof typeof SHELVES;
export const isShelf = (value: unknown): value is Shelf => typeof value === 'string' && Object.hasOwn(SHELVES, value);

/** What the server gives for a link */
export interface ShopItem {
  title: string;
  shop: string;
  shelf: Shelf | null;
  /** A data address of a JPEG file */
  image: string;
}

/** Find the first web address in a text. A shop app often shares a sentence with a link. */
export function readShopLink(text: unknown): URL | null {
  if (typeof text !== 'string' || text.length > 4000) return null;
  const found = /https?:\/\/[^\s<>"']+/i.exec(text)?.[0] ?? (/^(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S*$/i.test(text.trim()) ? `https://${text.trim()}` : null);
  if (!found) return null;
  try {
    const url = new URL(found.replace(/^http:/i, 'https:'));
    // A shop has a normal name. A number address, a port or a password is not a shop.
    if (url.username || url.password || url.port || !/\.[a-z][a-z0-9-]*$/i.test(url.hostname)) return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

const COUNTRY = /^(?:www\d?|us|uk|ca|m|shop|store|en)\./;
/** A short name for a shop, for example Zara */
export function shopName(url: URL, given = '') {
  // A page can give the correct name of its shop.
  if (given.length > 1 && given.length <= 24) return given;
  let host = url.hostname.toLowerCase();
  while (COUNTRY.test(host) && host.split('.').length > 2) host = host.replace(COUNTRY, '');
  const [name] = host.split('.');
  return name.length <= 3 ? name.toUpperCase() : name[0].toUpperCase() + name.slice(1);
}

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const decode = (text: string) => text.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]+));/gi, (all, ten?: string, sixteen?: string, name?: string) => {
  if (name) return ENTITIES[name.toLowerCase()] ?? all;
  const code = ten ? Number(ten) : parseInt(sixteen ?? '', 16);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
});

function metaTags(html: string) {
  const tags: [string, string][] = [];
  for (const [tag] of html.matchAll(/<meta\s[^>]{0,3000}>/gi)) {
    const name = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (name && content) tags.push([name.toLowerCase(), decode(content[1] ?? content[2] ?? '').trim()]);
  }
  return tags;
}

/** Find the products in the structured data of a page. */
function findProducts(node: unknown, found: Record<string, unknown>[] = [], depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return found;
  if (Array.isArray(node)) {
    for (const item of node.slice(0, 60)) findProducts(item, found, depth + 1);
    return found;
  }
  const item = node as Record<string, unknown>;
  if ([item['@type']].flat().some((type) => type === 'Product' || type === 'ProductGroup')) found.push(item);
  for (const key of ['@graph', 'mainEntity', 'hasVariant']) findProducts(item[key], found, depth + 1);
  return found;
}

const imagesOf = (value: unknown): string[] => [value].flat().flatMap((image) => {
  if (typeof image === 'string') return [image];
  const item = image as { url?: unknown; contentUrl?: unknown } | null;
  const address = item && typeof item === 'object' ? item.contentUrl ?? item.url : null;
  return typeof address === 'string' ? [address] : [];
});

/** Find the name and the pictures of the product on a shop page. */
export function readShopPage(html: string, page: URL, most = 6) {
  const meta = metaTags(html);
  const products = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].flatMap(([, text]) => {
    try {
      return findProducts(JSON.parse(text));
    } catch {
      return [];
    }
  });
  const shared = meta.filter(([name]) => name === 'og:image' || name === 'og:image:secure_url' || name === 'twitter:image').map(([, content]) => content);
  const pictures = new Map<string, URL>();
  for (const address of [...shared, ...products.flatMap(({ image }) => imagesOf(image))]) {
    try {
      const url = new URL(address.replace(/^http:/i, 'https:'), page);
      // The same picture often has two sizes. The path is the same for both.
      if (url.protocol === 'https:' && !/\.(svg|gif)$/i.test(url.pathname) && !pictures.has(url.pathname)) pictures.set(url.pathname, url);
    } catch {
      // This address is not correct. Use the other addresses.
    }
  }
  const named = products.find(({ name }) => typeof name === 'string')?.name as string | undefined;
  const title = decode(named ?? meta.find(([name]) => name === 'og:title')?.[1] ?? /<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? '').replace(/\s+/g, ' ').trim().slice(0, 90);
  const site = meta.find(([name]) => name === 'og:site_name')?.[1] ?? '';
  return { title, site, pictures: [...pictures.values()].slice(0, most) };
}
