/** One response has at most this many bytes. The browser then asks for the next part. */
export const MAX_PART = 1024 * 1024;

/** Read a Range header. `end` is the last byte. The result is null when the range is not valid. */
export function readRange(header: string | null, length: number): { start: number; end: number } | null {
  if (length <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? 'bytes=0-');
  if (!match || (!match[1] && !match[2])) return null;
  let start = Number(match[1]);
  let end = match[2] ? Number(match[2]) : length - 1;
  if (!match[1]) {
    start = Math.max(0, length - Number(match[2]));
    end = length - 1;
  }
  if (start >= length || end < start) return null;
  return { start, end: Math.min(end, length - 1, start + MAX_PART - 1) };
}
