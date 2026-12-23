import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, serializeBackup } from '../src/domain/backup';
import { mergeInventories, sameInventory } from '../src/domain/merge';
import type { InventoryNode, Item } from '../src/domain/model';
import { buildIndex, updateItem } from '../src/domain/tree';
import { createScriptClient } from '../src/sync/scriptClient';
import { synchronize } from '../src/sync/syncService';
import { createFakeAppsScript } from './fakeAppsScript';

const meta = { sortIndex: 0, updatedAt: '2026-01-01T00:00:00.000Z' };
const price: InventoryNode = { id: 'p', type: 'price', parentId: null, priceCents: 250, ...meta };
const item: Item = { id: 'a', type: 'item', parentId: 'p', name: 'Hase', target: 5, actual: 5, discontinued: false, ...meta };
/** Item, wie es eine künftige App-Version speichern könnte */
const newer = { ...item, duft: 'Vanille', farben: ['rot', 'gelb'] } as Item;
const withField = (changes: object) => ({ ...newer, ...changes }) as Item;

describe('Felder aus neueren App-Versionen', () => {
  it('bleiben im Backup bei allen Arten von Einträgen erhalten', () => {
    const nodes = [{ ...price, farbe: 'blau' }, newer] as InventoryNode[];
    expect(parseBackup(serializeBackup(createBackup(nodes))).nodes).toEqual(nodes);
  });

  it('bleiben beim Bearbeiten erhalten', () => {
    const data = { name: 'Neu', target: 1, actual: 1, discontinued: false };
    expect(updateItem(buildIndex([price, newer]), 'a', data)).toMatchObject({ name: 'Neu', duft: 'Vanille' });
  });

  it('gelten als Änderung und werden zusammengeführt', () => {
    expect(sameInventory([newer], [structuredClone(newer)])).toBe(true);
    expect(sameInventory([newer], [withField({ farben: ['rot'] })])).toBe(false);
    const { nodes, conflicts } = mergeInventories([newer], [withField({ actual: 1 })], [withField({ duft: 'Zimt' })]);
    expect(conflicts).toEqual([]);
    expect(nodes[0]).toMatchObject({ actual: 1, duft: 'Zimt', farben: ['rot', 'gelb'] });
  });

  it('melden Konflikte und lassen sich entfernen', () => {
    const local = withField({ duft: 'Rose' });
    const remote = withField({ duft: 'Zimt' });
    const { conflicts } = mergeInventories([newer], [local], [remote]);
    expect(conflicts).toMatchObject([{ field: 'duft' }]);
    const solved = mergeInventories([newer], [local], [remote], new Map([[conflicts[0]!.key, 'remote']]));
    expect(solved.nodes[0]).toMatchObject({ duft: 'Zimt' });
    const { duft: _d, ...without } = newer as Item & { duft: string };
    expect(mergeInventories([newer], [newer], [without]).nodes[0]).not.toHaveProperty('duft');
  });

  it('überstehen den Sync mit einem Gerät, das sie nicht kennt', async () => {
    const script = createFakeAppsScript();
    script.einrichten();
    const client = createScriptClient(
      { url: 'https://script.google.com/macros/s/x/exec', secret: script.getSecret() },
      (async (_u: unknown, init?: RequestInit) => new Response(script.post(String(init?.body)))) as typeof fetch,
    );
    await synchronize(client, [], [price, newer]);
    const first = await synchronize(client, [], []);
    if (first.kind !== 'synced') throw new Error('Konflikt');
    const edited = first.nodes.map((n) => (n.id === 'a' ? ({ ...n, actual: 2 } as InventoryNode) : n));
    await synchronize(client, first.nodes, edited);
    const stored = (await client.pull()).nodes.find((n) => n.id === 'a');
    expect(stored).toMatchObject({ actual: 2, duft: 'Vanille', farben: ['rot', 'gelb'] });
  });
});
