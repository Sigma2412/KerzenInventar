import { beforeEach, describe, expect, it } from 'vitest';
import { createItem, buildIndex, updateItem } from '../src/domain/tree';
import type { InventoryNode, ItemData } from '../src/domain/model';
import { MAX_DELETIONS, createScriptClient } from '../src/sync/scriptClient';
import { createFakeAppsScript } from './fakeAppsScript';

let script: ReturnType<typeof createFakeAppsScript>;

function client() {
  const fakeFetch = (async (_url: unknown, init?: RequestInit) =>
    new Response(script.post(String(init?.body)))) as typeof fetch;
  return createScriptClient(
    { url: 'https://script.google.com/macros/s/x/exec', secret: script.getSecret() },
    fakeFetch,
  );
}

/** größer als ein Umwandlungsstück und mit allen Byte-Werten */
const photo = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256).buffer;
const photos = () => [...script.files.values()].filter((f) => f.name.endsWith('.jpg'));

beforeEach(() => {
  script = createFakeAppsScript();
  script.einrichten();
});

describe('Fotos über Code.gs', () => {
  it('prüft den Zugriff beim Einrichten und räumt wieder auf', () => {
    expect(script.log.at(-1)).toContain('Test erfolgreich');
    expect(photos()).toHaveLength(0);
  });

  it('liefert ein hochgeladenes Foto unverändert zurück', async () => {
    await client().uploadImage('bild-1', photo);
    expect(new Uint8Array((await client().getImage('bild-1'))!)).toEqual(new Uint8Array(photo));
  });

  it('legt bei wiederholtem Hochladen keine zweite Datei an', async () => {
    await client().uploadImage('bild-1', photo);
    await client().uploadImage('bild-1', photo);
    expect(photos()).toHaveLength(1);
  });

  it('meldet ein fehlendes Foto als null', async () => {
    expect(await client().getImage('fehlt')).toBeNull();
  });

  it('verwendet einen umbenannten und verschobenen Ordner weiter', async () => {
    const [folder, entry] = [...script.files][0]!;
    entry.name = 'Fotos';
    entry.parents = ['eigener-ordner'];
    await client().uploadImage('bild-1', photo);
    expect(photos()[0]!.parents).toEqual([folder]);
    expect(script.log.at(-1)).toContain(folder);
  });

  it('legt den Ordner neu an, wenn er gelöscht wurde', async () => {
    const folder = [...script.files.keys()][0]!;
    script.files.get(folder)!.trashed = true;
    await client().uploadImage('bild-1', photo);
    const parent = photos()[0]!.parents![0]!;
    expect(parent).not.toBe(folder);
    expect(script.files.get(parent)?.trashed).toBe(false);
  });

  it('findet einen vorhandenen Ordner auch ohne gemerkte ID wieder', async () => {
    script.properties.delete('IMAGE_FOLDER_ID');
    await client().uploadImage('bild-1', photo);
    expect(script.files.size).toBe(2); // ein Ordner, ein Foto
  });

  it('legt bei einer Störung von Drive keinen zweiten Ordner an', async () => {
    script.drive.failing = true;
    await expect(client().uploadImage('bild-1', photo)).rejects.toThrow('Backend Error');
    expect(script.files.size).toBe(1);
    script.drive.failing = false;
    await client().uploadImage('bild-1', photo);
    expect(script.files.size).toBe(2);
  });

  it('legt nur unbenutzte Fotos in den Papierkorb', async () => {
    const c = client();
    for (const id of ['benutzt', 'geloescht', 'frei']) await c.uploadImage(id, photo);
    const meta = { parentId: 'p', target: 1, actual: 0, discontinued: false, sortIndex: 0, updatedAt: 'x' };
    await c.push('', [
      { id: 'p', type: 'price', parentId: null, priceCents: 1, sortIndex: 0, updatedAt: 'x' },
      { ...meta, id: 'a', type: 'item', name: 'A', imageFileId: 'benutzt' },
      { ...meta, id: 'b', type: 'item', name: 'B', imageFileId: 'geloescht', deleted: true },
    ]);
    expect(await c.deleteImages(['benutzt', 'geloescht', 'frei', 'fehlt'])).toEqual(['benutzt']);
    expect(photos().filter((f) => !f.trashed).map((f) => f.name)).toEqual(['benutzt.jpg']);
    expect(await c.getImage('frei')).toBeNull();
    // erneut gebraucht: lässt sich wieder hochladen
    await c.uploadImage('frei', photo);
    expect(await c.getImage('frei')).not.toBeNull();
  });

  it('begrenzt die Zahl der Löschungen je Aufruf', async () => {
    const ids = Array.from({ length: MAX_DELETIONS + 1 }, (_, i) => `b${i}`);
    await expect(client().deleteImages(ids)).rejects.toThrow();
    expect(await client().deleteImages(ids.slice(1))).toEqual([]);
  });

  it('lehnt unzulässige Kennungen ab', async () => {
    await expect(client().uploadImage("x' or name != '", photo)).rejects.toThrow();
    await expect(client().getImage("x' or name != '")).rejects.toThrow();
  });

  it('gleicht das Inventar auch ohne Bilder-Zugriff ab und erklärt den Fehler', async () => {
    script = createFakeAppsScript({ withImages: false });
    script.einrichten();
    expect((await client().pull()).nodes).toEqual([]);
    await expect(client().uploadImage('bild-1', photo)).rejects.toThrow('appsscript.json');
  });
});

describe('Foto am Item', () => {
  it('wird gesetzt und wieder entfernt', () => {
    const price: InventoryNode = { id: 'p', type: 'price', parentId: null, priceCents: 1, sortIndex: 0, updatedAt: '' };
    const data: ItemData = { name: 'A', target: 1, actual: 0, discontinued: false };
    const item = createItem(buildIndex([price]), 'p', { ...data, imageFileId: 'bild-1' });
    expect(item.imageFileId).toBe('bild-1');
    expect(updateItem(buildIndex([price, item]), item.id, data)).not.toHaveProperty('imageFileId');
  });
});
