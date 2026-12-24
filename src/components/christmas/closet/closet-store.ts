import type { Shelf } from '@/lib/shop-link';

/** Keeps the photo, the clothes and the looks of Marla in this browser. The server does not keep them. */

export interface Picture {
  id: string;
  kind: 'me' | 'item' | 'look';
  at: number;
  image: Blob;
  /** For a look: the photo without the new clothes */
  before?: Blob;
  /** For an item: its shelf in the closet. A new item has no shelf. */
  shelf?: Shelf;
  title?: string;
  shop?: string;
  /** The page of the item in its shop */
  link?: string;
}

/** Ask the browser to keep the closet when the phone needs space. */
export const holdCloset = () => navigator.storage?.persist?.().catch(() => false);

const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('fitting-room', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('pictures', { keyPath: 'id' });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error ?? new Error('The browser did not open the storage.'));
});

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction('pictures', mode);
      const request = work(transaction.objectStore('pictures'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error ?? new Error('The browser did not keep the picture.'));
      transaction.onabort = transaction.onerror;
    });
  } finally {
    database.close();
  }
}

export const readPictures = async () => (await run<Picture[]>('readonly', (store) => store.getAll())).sort((a, b) => b.at - a.at);
export const keepPicture = (picture: Picture) => run('readwrite', (store) => store.put(picture));
export const removePicture = (id: string) => run('readwrite', (store) => store.delete(id));

const EXAMPLE_KEY = 'fitting-room-example';
export const EXAMPLE_LOOK = 'example-look';

/** True until the example comes one time. After that, an empty closet stays empty. */
export function wantsExample() {
  try {
    return localStorage.getItem(EXAMPLE_KEY) === null;
  } catch {
    return false;
  }
}

/** Load the example: Marla, a Birkin, and Marla with the Birkin. */
export async function loadExample(): Promise<Picture[]> {
  const [me, bag, look] = await Promise.all(['me', 'birkin', 'look'].map(async (name) => {
    const response = await fetch(`/api/christmas/closet/example/${name}`);
    if (!response.ok) throw new Error('The example did not load.');
    return response.blob();
  }));
  const at = Date.now();
  try { localStorage.setItem(EXAMPLE_KEY, 'shown'); } catch { /* The example can come again. */ }
  return [
    { id: EXAMPLE_LOOK, kind: 'look', at, image: look, before: me, title: 'The Birkin look' },
    { id: 'example-bag', kind: 'item', at, image: bag, shelf: 'bags', title: 'Black Birkin', shop: 'Hermès' },
    { id: 'example-me', kind: 'me', at, image: me },
  ];
}

/** Make a picture smaller. The result is always a JPEG file. */
export async function shrink(file: Blob, longest: number, quality = 0.86): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, longest / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', quality));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const toDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error ?? new Error('The browser did not read the picture.'));
  reader.readAsDataURL(blob);
});
