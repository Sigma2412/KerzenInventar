import { getDb, type StoredImage } from './db';

const MAX_UNUSED_AGE = 30 * 24 * 60 * 60 * 1000;

export async function loadImage(id: string): Promise<StoredImage | undefined> {
  return (await getDb()).get('images', id);
}

export async function saveImage(image: StoredImage): Promise<void> {
  await (await getDb()).put('images', image);
}

export async function loadImageIds(): Promise<string[]> {
  return (await getDb()).getAllKeys('images');
}

export async function loadPendingIds(): Promise<string[]> {
  return (await getDb()).getAllKeysFromIndex('images', 'pending');
}

export async function markUploaded(id: string): Promise<void> {
  const tx = (await getDb()).transaction('images', 'readwrite');
  const image = await tx.store.get(id);
  if (image) {
    delete image.pending;
    await tx.store.put(image);
  }
  await tx.done;
}

/** Merkt alle Bilder zum Hochladen vor (beim Verbinden mit einem anderen Google Sheet) */
export async function markAllPending(): Promise<void> {
  const tx = (await getDb()).transaction('images', 'readwrite');
  for await (const cursor of tx.store) await cursor.update({ ...cursor.value, pending: 1 });
  await tx.done;
}

/** Löscht lokale Bilder, die seit längerem zu keinem Item mehr gehören. In Drive bleiben sie. */
export async function removeUnusedImages(used: ReadonlySet<string>, now = Date.now()): Promise<void> {
  const tx = (await getDb()).transaction('images', 'readwrite');
  for await (const cursor of tx.store) {
    if (!used.has(cursor.key) && now - cursor.value.savedAt > MAX_UNUSED_AGE) await cursor.delete();
  }
  await tx.done;
}
