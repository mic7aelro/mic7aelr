import { lookup } from 'node:dns';
import { request } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';

/**
 * Loads a page or a picture from an address that a visitor gives.
 * It connects only to public servers, so a visitor cannot use it to reach a private network.
 */

const closed = new BlockList();
for (const [network, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]] as const) closed.addSubnet(network, bits);
const open6 = new BlockList();
open6.addSubnet('2000::', 3, 'ipv6');
const closed6 = new BlockList();
for (const [network, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]] as const) closed6.addSubnet(network, bits, 'ipv6');

export function isPublicAddress(address: string) {
  const kind = isIP(address);
  if (kind === 4) return !closed.check(address);
  return kind === 6 && open6.check(address, 'ipv6') && !closed6.check(address, 'ipv6');
}

/** The connection uses the address that this function checks. A second lookup cannot change it. */
const publicLookup: LookupFunction = (host, options, done) => {
  lookup(host, { ...options, all: true }, (error, found) => {
    const good = error ? [] : found.filter(({ address }) => isPublicAddress(address));
    if (!good.length) return done(error ?? Object.assign(new Error('This address is not public.'), { code: 'ENOTFOUND' }), '', 4);
    if (options.all) return done(null, good);
    return done(null, good[0].address, good[0].family);
  });
};

export interface PublicFile {
  status: number;
  type: string;
  body: Buffer;
  url: URL;
}

const UNPACK: Partial<Record<string, (data: Buffer, options: { maxOutputLength: number }) => Buffer>> = { gzip: gunzipSync, br: brotliDecompressSync, deflate: inflateSync };

function load(url: URL, limit: number, signal: AbortSignal) {
  return new Promise<PublicFile & { next: string | undefined }>((resolve, reject) => {
    // The connection does not call the lookup for a number address, so refuse it here.
    if (url.protocol !== 'https:' || url.port || isIP(url.hostname.replace(/^\[|\]$/g, ''))) return reject(new Error('This address is not public.'));
    const call = request(url, {
      lookup: publicLookup,
      signal,
      // The name is honest. A shop can refuse it.
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; fitting-room/1.0)', Accept: 'text/html,image/jpeg,image/png,image/webp;q=0.9,*/*;q=0.5', 'Accept-Encoding': 'gzip, br', 'Accept-Language': 'en-US,en' },
    }, (response) => {
      const parts: Buffer[] = [];
      let size = 0;
      response.on('data', (part: Buffer) => {
        size += part.length;
        if (size > limit) call.destroy(new Error('This file is too large.'));
        else parts.push(part);
      });
      response.on('error', reject);
      response.on('end', () => {
        try {
          const unpack = UNPACK[response.headers['content-encoding'] ?? ''];
          const data = Buffer.concat(parts);
          resolve({
            status: response.statusCode ?? 0, type: response.headers['content-type'] ?? '', url, next: response.headers.location,
            body: unpack && data.length ? unpack(data, { maxOutputLength: limit * 2 }) : data,
          });
        } catch (error) {
          reject(error);
        }
      });
    });
    call.on('error', reject);
    call.end();
  });
}

export async function fetchPublic(start: URL, limit: number, signal: AbortSignal): Promise<PublicFile> {
  let url = start;
  for (let hop = 0; hop < 5; hop += 1) {
    const { next, ...file } = await load(url, limit, signal);
    if (file.status < 300 || file.status >= 400 || !next) return file;
    url = new URL(next, url);
    if (url.protocol === 'http:') url.protocol = 'https:';
  }
  throw new Error('This address moves too many times.');
}
