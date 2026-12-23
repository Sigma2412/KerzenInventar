import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, serializeBackup } from '../src/domain/backup';
import { formatWeight, parseWeight, weightToInput } from '../src/domain/format';
import { mergeInventories } from '../src/domain/merge';
import type { InventoryNode, Item, ItemData } from '../src/domain/model';
import { buildIndex, createItem, updateItem } from '../src/domain/tree';

const price: InventoryNode = {
  id: 'p', type: 'price', parentId: null, priceCents: 250, sortIndex: 0, updatedAt: '2026-01-01T00:00:00.000Z',
};
const plain: ItemData = { name: 'Hase', target: 1, actual: 0, discontinued: false };
const full: ItemData = { ...plain, weightGrams: 12.5, costCents: 120, moldCount: 0, wick: '18 mm' };
const create = (data: ItemData): Item => createItem(buildIndex([price]), 'p', data);

describe('Angaben zur Herstellung', () => {
  it('werden gespeichert (auch 0 Formen) und wieder entfernt', () => {
    const item = create(full);
    expect(item).toMatchObject(full);
    const cleared = updateItem(buildIndex([price, item]), item.id, plain);
    for (const key of ['weightGrams', 'costCents', 'moldCount', 'wick']) {
      expect(cleared).not.toHaveProperty(key);
    }
  });

  it('werden geprüft', () => {
    for (const bad of [{ weightGrams: 0 }, { weightGrams: Number.NaN }, { costCents: -1 }, { moldCount: 1.5 }, { wick: '99 mm' }]) {
      expect(() => create({ ...plain, ...bad } as ItemData)).toThrow();
      const raw = JSON.stringify(createBackup([price, { ...create(plain), ...bad } as InventoryNode]));
      expect(() => parseBackup(raw)).toThrow('Ungültige Datei');
    }
  });

  it('bleiben im Backup erhalten', () => {
    const nodes = [price, create(full)];
    expect(parseBackup(serializeBackup(createBackup(nodes))).nodes).toEqual(nodes);
  });

  it('werden feldweise zusammengeführt', () => {
    const base = create(full);
    const { wick: _w, ...withoutWick } = base;
    const merged = mergeInventories([base], [{ ...base, weightGrams: 20 }], [withoutWick]);
    expect(merged.conflicts).toEqual([]);
    expect(merged.nodes[0]).toMatchObject({ weightGrams: 20, costCents: 120 });
    expect(merged.nodes[0]).not.toHaveProperty('wick');
    const conflict = mergeInventories([base], [{ ...base, moldCount: 1 }], [{ ...base, moldCount: 2 }]);
    expect(conflict.conflicts).toMatchObject([{ kind: 'field', field: 'moldCount' }]);
  });

  it('liest und formatiert Gewichte', () => {
    expect(['85', ' 12,5 g', '12.5'].map(parseWeight)).toEqual([85, 12.5, 12.5]);
    for (const bad of ['', '0', '-3', 'abc', '1,25', '1.000,5']) expect(parseWeight(bad)).toBeNull();
    expect(formatWeight(1250.5)).toBe('1.250,5\u00a0g');
    expect(parseWeight(weightToInput(12.5))).toBe(12.5);
  });
});
