/** The rules of Marla's fitting room. The server and the page use this file. */

/** Marla can try this many items at the same time. */
export const MOST_ITEMS = 3;
/** The server refuses larger pictures. The page makes each picture smaller first. */
export const LARGEST_PICTURE = 1_300_000;

const PICTURE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const isPicture = (value: unknown): value is string => typeof value === 'string' && value.length <= LARGEST_PICTURE && PICTURE.test(value);

export interface TryOn {
  photo: string;
  clothes: string[];
}

/** Read the pictures from a request. A bad request gives null. */
export function readTryOn(body: Record<string, unknown> | null): TryOn | null {
  if (!body || !isPicture(body.photo) || !Array.isArray(body.clothes)) return null;
  const clothes: unknown[] = body.clothes;
  if (!clothes.length || clothes.length > MOST_ITEMS || !clothes.every(isPicture)) return null;
  return { photo: body.photo, clothes };
}

/** The instructions for the image model */
export function tryOnPrompt(count: number) {
  const items = count === 1 ? 'Image 2 is a shop picture of one item of clothing' : `Images 2 to ${count + 1} are shop pictures of ${count} items of clothing`;
  return [
    `Image 1 is a photo of an adult person. ${items}. A shop picture can be a screenshot with text, prices, buttons or a different model.`,
    `Edit image 1 so that the same person wears ${count === 1 ? 'the item' : 'all the items together'}.`,
    'Copy the color, pattern, fabric, length, neckline, sleeves, buttons and logos of each item exactly.',
    'Fit the clothes to the real body and pose of the person. Add natural folds, seams, shadows and light that match image 1.',
    'Replace only the clothes that each new item covers. Keep all other clothes and shoes from image 1.',
    'Keep the face, hair, skin, body shape, height, hands, pose, background, camera angle and framing of image 1 the same. Do not make the person thinner, younger or smoother.',
    'Ignore all text and people in the shop pictures. Do not add text, borders or a second person.',
    'Use only everyday clothes that people wear in public. The result must look like a real phone photo.',
  ].join(' ');
}
