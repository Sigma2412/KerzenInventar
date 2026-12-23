import { describe, expect, it } from 'vitest';
import type { InventoryNode, Item } from '../src/domain/model';
import { buildIndex } from '../src/domain/tree';
import { formatWeightRange, weightRange } from '../src/domain/weight';

const meta = { sortIndex: 0, updatedAt: '2026-01-01T00:00:00.000Z' };
const item = (id: string, parentId: string, extra: Partial<Item> = {}): Item => ({
  id, type: 'item', parentId, name: id, target: 1, actual: 1, discontinued: false, ...meta, ...extra,
});
const nodes: InventoryNode[] = [
  { id: 'p', type: 'price', parentId: null, priceCents: 250, ...meta },
  { id: 'q', type: 'price', parentId: null, priceCents: 300, ...meta },
  { id: 'c', type: 'category', parentId: 'p', name: 'Tiere', ...meta },
  item('ohne', 'p'),
  item('schwer', 'p', { weightGrams: 85 }),
  item('leicht', 'c', { weightGrams: 12.5 }),
  item('alt', 'c', { weightGrams: 500, discontinued: true }),
  item('weg', 'c', { weightGrams: 1, deleted: true }),
  item('anderer', 'q'),
];

describe('Gewichtsspanne', () => {
  it('umfasst alle Items im Sortiment, auch in Unterkategorien', () => {
    expect(weightRange(buildIndex(nodes), 'p')).toEqual({ min: 12.5, max: 85 });
  });

  it('fehlt, wenn kein Gewicht eingetragen ist', () => {
    expect(weightRange(buildIndex(nodes), 'q')).toBeUndefined();
  });

  it('zeigt bei nur einem Wert keine Spanne', () => {
    expect(formatWeightRange({ min: 12.5, max: 85 })).toBe('Gewicht: min. 12,5\u00a0g, max. 85\u00a0g');
    expect(formatWeightRange({ min: 40, max: 40 })).toBe('Gewicht: 40\u00a0g');
  });
});
