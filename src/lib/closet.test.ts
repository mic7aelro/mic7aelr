import { describe, expect, it } from 'vitest';
import { LARGEST_PICTURE, MOST_ITEMS, readTryOn, tryOnPrompt } from './closet';

const picture = 'data:image/jpeg;base64,/9j/4AAQ';

describe('fitting room request', () => {
  it('reads a photo and clothes', () => {
    expect(readTryOn({ photo: picture, clothes: [picture] })).toEqual({ photo: picture, clothes: [picture], names: [''] });
    expect(readTryOn({ photo: picture, clothes: [picture, picture], names: ['Silk "shirt"\n{x}', 7] })?.names).toEqual(['Silk shirt x', '']);
  });
  it('refuses bad requests', () => {
    const large = `data:image/jpeg;base64,${'A'.repeat(LARGEST_PICTURE)}`;
    for (const body of [null, {}, { photo: picture }, { photo: picture, clothes: [] }, { photo: picture, clothes: new Array(MOST_ITEMS + 1).fill(picture) },
      { photo: 'https://example.com/a.jpg', clothes: [picture] }, { photo: picture, clothes: ['data:image/svg+xml;base64,AAAA'] }, { photo: large, clothes: [picture] }, { photo: picture, clothes: [7] }]) {
      expect(readTryOn(body as Record<string, unknown> | null)).toBeNull();
    }
  });
  it('protects the real body of the person', () => {
    const prompt = tryOnPrompt(['Silk shirt']);
    expect(prompt).toContain('Fit the items to the real body and pose of the person.');
    expect(prompt).toContain('Do not make the person thinner, younger or smoother.');
  });
  it('counts the pictures in the instructions', () => {
    expect(tryOnPrompt([''])).toContain('Image 2 is a shop picture of one item');
    expect(tryOnPrompt(['', 'Silk shirt', ''])).toContain('Images 2 to 4 are shop pictures of 3 items');
    expect(tryOnPrompt(['', 'Silk shirt'])).toContain('The item in image 3 is: Silk shirt. Take only this item from image 3.');
  });
});
