import { describe, expect, it } from 'vitest';
import { LARGEST_PICTURE, MOST_ITEMS, readTryOn, tryOnPrompt } from './closet';

const picture = 'data:image/jpeg;base64,/9j/4AAQ';

describe('fitting room request', () => {
  it('reads a photo and clothes', () => {
    expect(readTryOn({ photo: picture, clothes: [picture] })).toEqual({ photo: picture, clothes: [picture] });
  });
  it('refuses bad requests', () => {
    const large = `data:image/jpeg;base64,${'A'.repeat(LARGEST_PICTURE)}`;
    for (const body of [null, {}, { photo: picture }, { photo: picture, clothes: [] }, { photo: picture, clothes: new Array(MOST_ITEMS + 1).fill(picture) },
      { photo: 'https://example.com/a.jpg', clothes: [picture] }, { photo: picture, clothes: ['data:image/svg+xml;base64,AAAA'] }, { photo: large, clothes: [picture] }, { photo: picture, clothes: [7] }]) {
      expect(readTryOn(body as Record<string, unknown> | null)).toBeNull();
    }
  });
  it('counts the pictures in the instructions', () => {
    expect(tryOnPrompt(1)).toContain('Image 2 is a shop picture of one item');
    expect(tryOnPrompt(3)).toContain('Images 2 to 4 are shop pictures of 3 items');
  });
});
