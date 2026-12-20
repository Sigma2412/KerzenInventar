import { describe, expect, it } from 'vitest';
import type { InventoryNode } from '../src/domain/model';
import {
  backupFileName,
  createBackup,
  describeNodes,
  parseBackup,
  serializeBackup,
} from '../src/domain/backup';
import { DomainError } from '../src/domain/tree';

const T = '2026-01-01T00:00:00.000Z';

const nodes: InventoryNode[] = [
  { id: 'p', type: 'price', parentId: null, priceCents: 250, sortIndex: 0, updatedAt: T },
  { id: 'c', type: 'category', parentId: 'p', name: 'Tiere', sortIndex: 0, updatedAt: T },
  {
    id: 'i',
    type: 'item',
    parentId: 'c',
    name: 'Hase',
    size: 'Klein',
    target: 3,
    actual: 1,
    discontinued: false,
    sortIndex: 0,
    updatedAt: T,
  },
  { id: 'x', type: 'category', parentId: 'p', name: 'Alt', sortIndex: 0, updatedAt: T, deleted: true },
];

function withNode(node: unknown): string {
  return JSON.stringify({ schemaVersion: 1, nodes: [node] });
}

describe('Backup', () => {
  it('übersteht Export und Import unverändert', () => {
    const text = serializeBackup(createBackup(nodes, T));
    const file = parseBackup(text);
    expect(file.exportedAt).toBe(T);
    expect(file.nodes).toEqual(nodes);
  });

  it('zählt nur nicht gelöschte Einträge', () => {
    expect(describeNodes(nodes)).toEqual({ prices: 1, categories: 1, items: 1 });
  });

  it('erzeugt einen Dateinamen mit Datum', () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe('kerzen-inventar-backup-2026-12-05.json');
  });

  it.each([
    ['kein JSON', 'hallo'],
    ['falsche Struktur', '{"foo": 1}'],
    ['unbekannte Version', '{"schemaVersion": 99, "nodes": []}'],
    ['unbekannter Typ', withNode({ id: 'a', type: 'vase', updatedAt: T })],
    ['Preis nicht oben', withNode({ id: 'a', type: 'price', parentId: 'b', priceCents: 1, updatedAt: T })],
    ['negativer Bestand', withNode({ id: 'a', type: 'item', parentId: 'b', name: 'X', target: -1, actual: 0, discontinued: false, updatedAt: T })],
    ['ungültige Größe', withNode({ id: 'a', type: 'item', parentId: 'b', name: 'X', target: 1, actual: 0, discontinued: false, size: 'XXL', updatedAt: T })],
    ['fehlender Name', withNode({ id: 'a', type: 'category', parentId: 'b', updatedAt: T })],
    [
      'doppelte ID',
      JSON.stringify({
        schemaVersion: 1,
        nodes: [nodes[0], nodes[0]],
      }),
    ],
  ])('lehnt ab: %s', (_label, text) => {
    expect(() => parseBackup(text)).toThrow(DomainError);
  });

  it('ignoriert unbekannte Zusatzfelder', () => {
    const file = parseBackup(withNode({ ...nodes[1], extra: 'egal' }));
    expect(file.nodes[0]).toEqual(nodes[1]);
  });
});
