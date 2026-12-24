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
  /** The name of each item. An unknown name is empty. */
  names: string[];
}

/** A name goes into the instructions for the model, so keep only simple characters. */
const cleanName = (name: unknown) => (typeof name === 'string' ? name.replace(/[^\p{L}\p{N} '&-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) : '');

/** Read the pictures from a request. A bad request gives null. */
export function readTryOn(body: Record<string, unknown> | null): TryOn | null {
  if (!body || !isPicture(body.photo) || !Array.isArray(body.clothes)) return null;
  const clothes: unknown[] = body.clothes;
  if (!clothes.length || clothes.length > MOST_ITEMS || !clothes.every(isPicture)) return null;
  const names: unknown[] = Array.isArray(body.names) ? body.names : [];
  return { photo: body.photo, clothes, names: clothes.map((_, i) => cleanName(names[i])) };
}

/**
 * The instructions for the image model.
 *
 * Marla looks at these pictures of herself, so a look must show her real body. Test each change of these words before you ship it.
 * On 2026-12-24, a curvy test person tried a tight dress from a slim shop model. With these words, the width of the body stayed
 * between 98% and 102% in four looks. Two versions with more rules about the body were worse: one made the body 1% to 3% narrower,
 * and one made the arms and the body longer in one of five looks.
 */
export function tryOnPrompt(names: string[]) {
  const count = names.length;
  const known = names.flatMap((name, i) => (name ? [`The item in image ${i + 2} is: ${name}. Take only this item from image ${i + 2}.`] : []));
  const items = count === 1 ? 'Image 2 is a shop picture of one item' : `Images 2 to ${count + 1} are shop pictures of ${count} items`;
  return [
    `Image 1 is a photo of an adult person. ${items}. An item is clothing, shoes, a bag, a hat, jewelry or another accessory. A shop picture can be a screenshot with text, prices, buttons or a different model.`,
    ...known,
    `Edit image 1 so that the same person wears ${count === 1 ? 'the item' : 'all the items together'}. The person carries a bag in a hand or on a shoulder.`,
    'Copy the color, pattern, material, length, neckline, sleeves, buttons, metal parts and logos of each item exactly. Give each item its real size next to the body.',
    'Fit the items to the real body and pose of the person. Add natural folds, seams, shadows and light that match image 1.',
    'A new item takes the place of the old clothes of the same kind. A new dress or jumpsuit takes the place of the old top and also the old pants, shorts or skirt: remove the old pants completely, so that no pants show below the dress. A new skirt takes the place of the old pants. A new jacket or coat goes over the top. Keep all other clothes, shoes and accessories from image 1. Move a hand or an arm only when the person must hold an item.',
    'Keep the face, hair, skin, body shape, height, pose, background, camera angle and framing of image 1 the same. Do not make the person thinner, younger or smoother.',
    'Look closely at the hands. Each visible hand has one thumb and four fingers with natural length, joints and nails. When the person carries a bag, the fingers close around the handle, and the handle does not cut or cover a finger in an unnatural way. Do not remove, join or add fingers. Do not change a hand that holds nothing new.',
    'Ignore all text and people in the shop pictures. Do not add text, borders or a second person.',
    'Use only everyday clothes that people wear in public. The result must look like a real phone photo.',
  ].join(' ');
}
