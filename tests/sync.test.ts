import { beforeEach, describe, expect, it } from 'vitest';
import type { Side } from '../src/domain/merge';
import type { InventoryNode, Item } from '../src/domain/model';
import { sameInventory } from '../src/domain/merge';
import {
  SyncError,
  createScriptClient,
  normalizeScriptUrl,
  type SyncClient,
} from '../src/sync/scriptClient';
import { synchronize } from '../src/sync/syncService';
import { createFakeAppsScript } from './fakeAppsScript';

const T = '2026-01-01T00:00:00.000Z';
const start: InventoryNode[] = [
  { id: 'p', type: 'price', parentId: null, priceCents: 250, sortIndex: 0, updatedAt: T },
  ...['hase', 'igel', '=1+1'].map((id): Item => ({
    id, type: 'item', parentId: 'p', name: id, target: 5, actual: 5, discontinued: false, sortIndex: 0, updatedAt: T,
  })),
];

let script: ReturnType<typeof createFakeAppsScript>;

function client(secret = script.getSecret()): SyncClient {
  const fakeFetch = (async (_url: unknown, init?: RequestInit) =>
    new Response(script.post(String(init?.body)))) as typeof fetch;
  return createScriptClient({ url: 'https://script.google.com/macros/s/x/exec', secret }, fakeFetch);
}

/** Ein Gerät mit eigenem Stand und eigener Basis */
class Device {
  base: InventoryNode[] = [];
  constructor(public nodes: InventoryNode[] = []) {}
  edit(id: string, changes: Partial<Item>) {
    this.nodes = this.nodes.map((n) => (n.id === id ? ({ ...n, ...changes } as InventoryNode) : n));
  }
  item(id: string) {
    return this.nodes.find((n) => n.id === id) as Item;
  }
  async sync(resolutions?: Map<string, Side>, c = client()) {
    const result = await synchronize(c, this.base, this.nodes, resolutions);
    if (result.kind === 'synced') this.base = this.nodes = result.nodes;
    return result;
  }
}

beforeEach(() => {
  script = createFakeAppsScript();
  script.einrichten();
});

describe('Sync zwischen zwei Geräten über Code.gs', () => {
  it('überträgt den Stand auf ein leeres zweites Gerät', async () => {
    const a = new Device(start);
    const b = new Device();
    await a.sync();
    await b.sync();
    expect(sameInventory(b.nodes, start)).toBe(true);
    expect(b.item('=1+1').name).toBe('=1+1');
  });

  it('führt Änderungen beider Geräte zusammen', async () => {
    const a = new Device(start);
    const b = new Device();
    await a.sync();
    await b.sync();
    a.edit('hase', { actual: 1 });
    b.edit('igel', { target: 9 });
    await a.sync();
    await b.sync();
    await a.sync();
    expect(sameInventory(a.nodes, b.nodes)).toBe(true);
    expect(a.item('hase').actual).toBe(1);
    expect(a.item('igel').target).toBe(9);
  });

  it('lädt bei Konflikten nichts hoch und übernimmt danach die Entscheidung', async () => {
    const a = new Device(start);
    const b = new Device();
    await a.sync();
    await b.sync();
    a.edit('hase', { actual: 1 });
    b.edit('hase', { actual: 2 });
    await a.sync();
    const before = JSON.stringify(script.cells);
    const result = await b.sync();
    if (result.kind !== 'conflicts') throw new Error('Konflikt erwartet');
    expect(JSON.stringify(script.cells)).toBe(before);
    expect(b.item('hase').actual).toBe(2);

    await b.sync(new Map([[result.conflicts[0]!.key, 'local']]));
    await a.sync();
    expect(a.item('hase').actual).toBe(2);
  });

  it('führt neu zusammen, wenn ein anderes Gerät zwischen Holen und Hochladen schreibt', async () => {
    const a = new Device(start);
    const b = new Device();
    await a.sync();
    await b.sync();
    a.edit('hase', { actual: 1 });
    b.edit('igel', { actual: 0 });
    const real = client();
    let first = true;
    const racing: SyncClient = {
      pull: () => real.pull(),
      push: async (revision, nodes) => {
        if (first) {
          first = false;
          await b.sync();
        }
        return real.push(revision, nodes);
      },
    };
    await a.sync(undefined, racing);
    expect(a.item('igel').actual).toBe(0);
    await b.sync();
    expect(b.item('hase').actual).toBe(1);
  });

  it('schreibt nicht, wenn sich nichts geändert hat', async () => {
    const a = new Device(start);
    await a.sync();
    const before = JSON.stringify(script.cells);
    await a.sync();
    expect(JSON.stringify(script.cells)).toBe(before);
  });

  it('entfernt überzählige Zeilen, wenn der neue Stand kürzer ist', async () => {
    const c = client();
    await c.push('', start);
    await c.push((await c.pull()).revision, start.slice(0, 2));
    expect((await c.pull()).nodes).toHaveLength(2);
    expect(script.cells.filter((row) => row.length > 0)).toHaveLength(3);
  });
});

describe('Zugang', () => {
  it('lehnt einen falschen Schlüssel ab', async () => {
    await expect(client('falsch').pull()).rejects.toThrow('Zugangsschlüssel');
  });

  it('meldet ein nicht eingerichtetes Script', async () => {
    script = createFakeAppsScript();
    await expect(client('').pull()).rejects.toThrow('einrichten');
  });

  it('behält den Schlüssel bei erneutem Einrichten', () => {
    const secret = script.getSecret();
    script.einrichten();
    expect(script.getSecret()).toBe(secret);
    expect(script.log.filter((line) => line.includes(secret))).toHaveLength(2);
  });

  it('erklärt eine Antwort, die kein JSON ist (z. B. Google-Anmeldeseite)', async () => {
    const c = createScriptClient(
      { url: 'https://script.google.com/macros/s/x/exec', secret: 'x' },
      (async () => new Response('<html>')) as typeof fetch,
    );
    await expect(c.pull()).rejects.toThrow('Jeder');
  });

  it('akzeptiert nur Apps-Script-Adressen', () => {
    const url = 'https://script.google.com/macros/s/abc/exec';
    expect(normalizeScriptUrl(` ${url}?x=1 `)).toBe(url);
    for (const bad of ['abc', 'http://script.google.com/macros/s/a/exec', 'https://script.google.com.evil.de/exec', 'https://script.google.com/macros/s/a/dev', 'http://localhost/exec']) {
      expect(() => normalizeScriptUrl(bad)).toThrow(SyncError);
    }
  });
});
