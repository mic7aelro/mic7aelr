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

/**
 * Shops that gave a photo to the live site on 2026-12-24. A shop can change this at any time.
 * The logos come from the public servers of the shops and of Wikimedia, so this repository holds no logos.
 * Revolve and Coach have no public logo file with a clear background, so their names show.
 * `ratio` is the width of the logo divided by its height.
 */
export const SHOPS = [
  { name: 'Gap', host: 'gap.com', logo: 'https://www.gap.com/Asset_Archive/GPWeb/content/0030/015/725/assets/logo/logo_gap--light.svg', ratio: 1.34 },
  { name: 'Reformation', host: 'thereformation.com', logo: 'https://www.thereformation.com/on/demandware.static/Sites-reformation-us-Site/-/default/dw58c35c8f/images/logo-footer.svg', ratio: 7.44 },
  { name: 'Revolve', host: 'revolve.com', logo: null, ratio: 1 },
  { name: 'Coach', host: 'coach.com', logo: null, ratio: 1 },
  { name: 'Nike', host: 'nike.com', logo: 'https://upload.wikimedia.org/wikipedia/commons/a/a6/Logo_NIKE.svg', ratio: 2.81 },
  { name: 'Steve Madden', host: 'stevemadden.com', logo: 'https://upload.wikimedia.org/wikipedia/commons/f/f9/Steve_Madden_logo.svg', ratio: 6.47 },
  { name: 'Alo Yoga', host: 'aloyoga.com', logo: 'https://upload.wikimedia.org/wikipedia/commons/2/29/Alo_Yoga_logo.svg', ratio: 1.47 },
  { name: 'Tory Burch', host: 'toryburch.com', logo: 'https://upload.wikimedia.org/wikipedia/commons/5/51/Tory_Burch_logo.svg', ratio: 4.56 },
  { name: 'Old Navy', host: 'oldnavy.gap.com', logo: 'https://upload.wikimedia.org/wikipedia/commons/8/8e/Old_Navy_logo.svg', ratio: 5.89 },
  { name: 'Lulus', host: 'lulus.com', logo: 'https://www.lulus.com/image/upload/v1783526140/prd/images/luluserv/logos/lulus-logo-30years.svg', ratio: 2.52 },
  { name: 'Shopbop', host: 'shopbop.com', logo: 'https://m.media-amazon.com/images/G/01/Shopbop/p/pcs/shopbop/media/3/images/logos/rebrand_shopbop_logo_2x_1-3.png', ratio: 4.02 },
  { name: 'Athleta', host: 'athleta.gap.com', logo: 'https://upload.wikimedia.org/wikipedia/commons/e/e9/Athleta_logo.svg', ratio: 6.56 },
  { name: 'Princess Polly', host: 'princesspolly.com', logo: 'https://us.princesspolly.com/cdn/shop/files/logo-2024_6.svg', ratio: 7.5 },
  { name: 'Edikted', host: 'edikted.com', logo: 'https://edikted.com/cdn/shop/files/logo_light.svg', ratio: 3.94 },
  { name: 'Forever 21', host: 'forever21.com', logo: 'https://upload.wikimedia.org/wikipedia/commons/a/ae/Forever_21_logo.svg', ratio: 5.98 },
  { name: 'Brandy Melville', host: 'brandymelvilleusa.com', logo: 'https://cdn.shopify.com/s/files/1/0455/9827/7796/files/Brandy_melville_US_logo.svg', ratio: 7.89 },
  { name: 'White Fox', host: 'whitefoxboutique.com', logo: 'https://cdn.shopify.com/s/files/1/0263/6018/4892/files/White-logo-whitefox.png', ratio: 9.3 },
  { name: "Rothy's", host: 'rothys.com', logo: 'https://rothys.com/cdn/shop/files/Rothy_s-Logo.svg', ratio: 6.92 },
] as const;

/** Zara refuses the server, but its photo server answers. On an iPhone, a copied photo gives its address. */
export const ZARA = { name: 'Zara', host: 'zara.com', logo: 'https://upload.wikimedia.org/wikipedia/commons/f/fd/Zara_Logo.svg', ratio: 2.38 } as const;

const PHOTO_SERVERS: Record<string, string> = { 'static.zara.net': 'Zara', 'coach.scene7.com': 'Coach', 'assets.michaelkors.com': 'Michael Kors', 'revolveassets.com': 'Revolve' };
const photoShop = ({ hostname }: URL) => Object.entries(PHOTO_SERVERS).find(([host]) => hostname === host || hostname.endsWith(`.${host}`))?.[1];
/** True when a link opens one photo and not the page of an item */
export const isPhotoLink = (url: URL) => Boolean(photoShop(url)) || /\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname);

const titleOf = (words: string) => (words ? words[0].toUpperCase() + words.slice(1).replace(/-/g, ' ') : '').slice(0, 90);
/**
 * Revolve and Coach refuse the server, but their photo servers answer. The address of a photo uses the code of the item, and the link holds this code.
 * A Coach link has the code of the color only after a person chooses a color.
 */
export function photosOfCode(url: URL): { title: string; pictures: URL[] } | null {
  const shop = shopName(url);
  if (shop === 'Revolve') {
    const [, title, code] = /\/([a-z0-9-]*)\/dp\/([A-Z0-9]+-[A-Z0-9]+)(?:\/|$)/.exec(url.pathname) ?? [];
    return code ? { title: titleOf(title), pictures: [1, 2, 3].map((view) => new URL(`https://is4.revolveassets.com/images/p4/n/z/${code}_V${view}.jpg`)) } : null;
  }
  if (shop === 'Coach') {
    const [, style, color] = /\/([A-Z0-9]+)-([A-Z0-9]+(?:%2F[A-Z0-9]+)?)\.html$/i.exec(url.pathname) ?? [];
    const title = /\/products\/([a-z0-9-]+)\//.exec(url.pathname)?.[1] ?? '';
    return color ? { title: titleOf(title), pictures: [new URL(`https://coach.scene7.com/is/image/Coach/${`${style}_${color.replace(/%2F/i, '')}`.toLowerCase()}_a0?wid=1100`)] } : null;
  }
  return null;
}

const COUNTRY = /^(?:www\d?|us|uk|ca|m|shop|store|en)\./;
/** A short name for a shop, for example Zara */
export function shopName(url: URL, given = '') {
  let host = url.hostname.toLowerCase();
  while (COUNTRY.test(host) && host.split('.').length > 2) host = host.replace(COUNTRY, '');
  const known = [...SHOPS, ZARA].find((shop) => shop.host === host)?.name ?? photoShop(url);
  if (known) return known;
  // A page can give the correct name of its shop.
  if (given.length > 1 && given.length <= 24) return given;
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
