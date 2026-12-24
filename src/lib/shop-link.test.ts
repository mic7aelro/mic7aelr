import { describe, expect, it } from 'vitest';
import { readShopLink, readShopPage, shopName, SHOPS } from './shop-link';
import { fetchPublic, isPublicAddress } from './public-fetch';

const page = new URL('https://shop.example.com/products/dress');

describe('shop links', () => {
  it('finds a link in a text', () => {
    expect(readShopLink('Look at this! http://www.zara.com/us/en/dress-p1.html?v1=2#top')?.href).toBe('https://www.zara.com/us/en/dress-p1.html?v1=2');
    expect(readShopLink('gap.com/browse/product.do?pid=1')?.href).toBe('https://gap.com/browse/product.do?pid=1');
  });
  it('refuses other addresses', () => {
    for (const text of [null, 7, '', 'hello', 'green dress.', 'https://localhost/a', 'https://10.0.0.1/a', 'https://[::1]/a', 'https://a:b@shop.com/', 'https://shop.com:8080/', 'file:///etc/passwd', 'https://2130706433/']) expect(readShopLink(text)).toBeNull();
  });
  it('names the shop', () => {
    expect(shopName(new URL('https://www.zara.com/x'))).toBe('Zara');
    expect(shopName(new URL('https://us.princesspolly.com/x'), 'Princess Polly')).toBe('Princess Polly');
    expect(shopName(new URL('https://www2.hm.com/x'))).toBe('HM');
    expect(shopName(new URL('https://www.nike.com/t/x'), 'Nike.com')).toBe('Nike');
    expect(shopName(new URL('https://oldnavy.gap.com/x'))).toBe('Old Navy');
    expect(new Set(SHOPS.map(({ host }) => host)).size).toBe(SHOPS.length);
  });
  it('reads the name and the photos of a product', () => {
    const html = `<title>Page</title><meta property="og:image" content="http://cdn.example.com/a.jpg?width=100&amp;v=2"><meta content='/b.jpg' property='og:image'><meta property="og:site_name" content="Shop">
      <script type="application/ld+json">{ broken</script>
      <script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Silk &amp; satin dress","image":["https://cdn.example.com/a.jpg?width=900",{"url":"https://cdn.example.com/c.png"},"https://cdn.example.com/logo.svg"]}]}</script>`;
    const found = readShopPage(html, page);
    expect(found.title).toBe('Silk & satin dress');
    expect(found.site).toBe('Shop');
    expect(found.pictures.map(String)).toEqual(['https://cdn.example.com/a.jpg?width=100&v=2', 'https://shop.example.com/b.jpg', 'https://cdn.example.com/c.png']);
    expect(readShopPage('<p>Nothing</p>', page)).toEqual({ title: '', site: '', pictures: [] });
  });
});

describe('public addresses', () => {
  it('separates public and private addresses', () => {
    for (const address of ['8.8.8.8', '151.101.1.1', '2606:4700::1111']) expect(isPublicAddress(address)).toBe(true);
    for (const address of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.100.1.1', '0.0.0.0', '255.255.255.255', '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '2002:7f00:1::', 'text']) expect(isPublicAddress(address)).toBe(false);
  });
  it('does not connect to a private address', async () => {
    const signal = AbortSignal.timeout(2000);
    await expect(fetchPublic(new URL('https://127.0.0.1/'), 1000, signal)).rejects.toThrow('not public');
    await expect(fetchPublic(new URL('https://[::1]/'), 1000, signal)).rejects.toThrow('not public');
    await expect(fetchPublic(new URL('https://localhost/'), 1000, signal)).rejects.toThrow('not public');
  });
});
