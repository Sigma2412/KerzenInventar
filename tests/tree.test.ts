import { describe, expect, it } from 'vitest';
import type { InventoryNode, ItemData } from '../src/domain/model';
import {
  DomainError,
  buildIndex,
  checkDeletion,
  computeSummaries,
  createCategory,
  createItem,
  createPriceCategory,
  deleteNode,
  getChildren,
  moveBlockedReason,
  moveNode,
  priceOf,
  renameCategory,
  stockStatus,
  updateItem,
  updatePriceCategory,
} from '../src/domain/tree';

const T = '2026-01-01T00:00:00.000Z';
const T2 = '2026-01-02T00:00:00.000Z';

function item(id: string, parentId: string, extra: Partial<ItemData> = {}): InventoryNode {
  return {
    id,
    type: 'item',
    parentId,
    sortIndex: 0,
    updatedAt: T,
    name: id,
    target: 0,
    actual: 0,
    discontinued: false,
    ...extra,
  };
}

function category(id: string, parentId: string, name = id): InventoryNode {
  return { id, type: 'category', parentId, name, sortIndex: 0, updatedAt: T };
}

function price(id: string, priceCents: number): InventoryNode {
  return { id, type: 'price', parentId: null, priceCents, sortIndex: 0, updatedAt: T };
}

/**
 * p2 (2,00 €)
 *   tiere
 *     voegel
 *       spatz (Soll 5, Haben 2)
 *     hase (Soll 3, Haben 10)  ← Überbestand
 *     alt (ausgelistet)
 *   rose (Soll 4, Haben 0)
 * p3 (3,00 €)
 */
function sample(): InventoryNode[] {
  return [
    price('p3', 300),
    price('p2', 200),
    category('tiere', 'p2', 'Tiere'),
    category('voegel', 'tiere', 'Vögel'),
    item('spatz', 'voegel', { target: 5, actual: 2 }),
    item('hase', 'tiere', { target: 3, actual: 10 }),
    item('alt', 'tiere', { target: 2, actual: 0, discontinued: true }),
    item('rose', 'p2', { target: 4, actual: 0 }),
  ];
}

describe('buildIndex', () => {
  it('sortiert Preise aufsteigend und Kategorien vor Items', () => {
    const index = buildIndex(sample());
    expect(getChildren(index, null).map((n) => n.id)).toEqual(['p2', 'p3']);
    expect(getChildren(index, 'p2').map((n) => n.id)).toEqual(['tiere', 'rose']);
  });

  it('blendet gelöschte Knoten und deren verwaiste Kinder aus', () => {
    const nodes = sample().map((n) => (n.id === 'voegel' ? { ...n, deleted: true } : n));
    const index = buildIndex(nodes);
    expect(index.byId.has('voegel')).toBe(false);
    expect(getChildren(index, 'tiere').map((n) => n.id)).not.toContain('voegel');
  });
});

describe('Preis', () => {
  it('wird aus der Preis-Kategorie abgeleitet', () => {
    const index = buildIndex(sample());
    expect(priceOf(index, 'spatz')).toBe(200);
    expect(priceOf(index, 'p3')).toBe(300);
  });

  it('ändert sich beim Verschieben in einen anderen Preis-Zweig', () => {
    const nodes = sample();
    const moved = moveNode(buildIndex(nodes), 'tiere', 'p3', T2);
    const index = buildIndex(nodes.map((n) => (n.id === moved.id ? moved : n)));
    expect(priceOf(index, 'spatz')).toBe(300);
  });

  it('lehnt doppelte Preis-Kategorien ab', () => {
    const index = buildIndex(sample());
    expect(() => createPriceCategory(index, 200)).toThrow(DomainError);
    expect(() => updatePriceCategory(index, 'p3', 200)).toThrow(DomainError);
    expect(updatePriceCategory(index, 'p3', 300, T2).priceCents).toBe(300);
  });
});

describe('Bestände', () => {
  it('bestimmt den Status eines Items', () => {
    expect(stockStatus(0, 5)).toBe('empty');
    expect(stockStatus(2, 5)).toBe('partial');
    expect(stockStatus(5, 5)).toBe('full');
    expect(stockStatus(7, 5)).toBe('full');
    expect(stockStatus(0, 0)).toBe('none');
  });

  it('summiert gedeckelt und ohne ausgelistete Items', () => {
    const summaries = computeSummaries(buildIndex(sample()));
    // spatz 2/5 + hase min(10,3)=3/3 ; alt ausgelistet
    expect(summaries.get('tiere')).toEqual({ actual: 5, target: 8 });
    // + rose 0/4
    expect(summaries.get('p2')).toEqual({ actual: 5, target: 12 });
    expect(summaries.get('p3')).toEqual({ actual: 0, target: 0 });
  });
});

describe('Löschen', () => {
  it('verhindert das Löschen von Kategorien mit Items im Sortiment', () => {
    const index = buildIndex(sample());
    expect(checkDeletion(index, 'tiere')).toMatchObject({ allowed: false, activeItems: 2 });
    expect(() => deleteNode(index, 'tiere')).toThrow(DomainError);
  });

  it('löscht Kategorien mit nur ausgelisteten Items samt Inhalt als Grabsteine', () => {
    const nodes = sample().filter((n) => n.id !== 'spatz' && n.id !== 'hase');
    const index = buildIndex(nodes);
    expect(checkDeletion(index, 'tiere')).toEqual({
      allowed: true,
      activeItems: 0,
      discontinuedItems: 1,
      subcategories: 1,
    });
    const changed = deleteNode(index, 'tiere', T2);
    expect(changed.map((n) => n.id).sort()).toEqual(['alt', 'tiere', 'voegel']);
    expect(changed.every((n) => n.deleted && n.updatedAt === T2)).toBe(true);
  });

  it('erlaubt das Löschen eines Items immer', () => {
    const changed = deleteNode(buildIndex(sample()), 'spatz', T2);
    expect(changed).toHaveLength(1);
    expect(changed[0]).toMatchObject({ id: 'spatz', deleted: true });
  });
});

describe('Verschieben', () => {
  const index = buildIndex(sample());

  it('erlaubt das Verschieben in eine andere Kategorie', () => {
    expect(moveBlockedReason(index, 'spatz', 'p3')).toBeNull();
    expect(moveNode(index, 'spatz', 'p3', T2)).toMatchObject({ parentId: 'p3', updatedAt: T2 });
  });

  it('verhindert ungültige Ziele', () => {
    expect(moveBlockedReason(index, 'p2', 'p3')).not.toBeNull(); // Preis-Kategorie
    expect(moveBlockedReason(index, 'spatz', null)).not.toBeNull(); // oberste Ebene
    expect(moveBlockedReason(index, 'tiere', 'voegel')).not.toBeNull(); // in sich selbst
    expect(moveBlockedReason(index, 'tiere', 'tiere')).not.toBeNull();
    expect(moveBlockedReason(index, 'spatz', 'rose')).not.toBeNull(); // in ein Item
    expect(moveBlockedReason(index, 'spatz', 'voegel')).not.toBeNull(); // liegt schon dort
    expect(() => moveNode(index, 'tiere', 'voegel')).toThrow(DomainError);
  });
});

describe('Anlegen und Ändern', () => {
  const index = buildIndex(sample());

  it('legt Kategorien und Items mit Zeitstempel und ID an', () => {
    const cat = createCategory(index, 'p2', '  Blumen ', T2);
    expect(cat).toMatchObject({ type: 'category', parentId: 'p2', name: 'Blumen', updatedAt: T2 });
    expect(cat.id).toMatch(/^[0-9a-f-]{36}$/);

    const igel = createItem(index, 'tiere', { name: 'Igel', target: 2, actual: 1, discontinued: false, size: 'Klein' }, T2);
    expect(igel).toMatchObject({ type: 'item', parentId: 'tiere', size: 'Klein', target: 2, actual: 1 });
  });

  it('prüft Eingaben', () => {
    const data: ItemData = { name: 'X', target: 1, actual: 1, discontinued: false };
    expect(() => createItem(index, 'tiere', { ...data, name: '  ' })).toThrow(DomainError);
    expect(() => createItem(index, 'tiere', { ...data, target: -1 })).toThrow(DomainError);
    expect(() => createItem(index, 'tiere', { ...data, actual: 1.5 })).toThrow(DomainError);
    expect(() => createItem(index, 'spatz', data)).toThrow(DomainError); // Item als Eltern
    expect(() => createCategory(index, 'tiere', '')).toThrow(DomainError);
    expect(() => renameCategory(index, 'p2', 'X')).toThrow(DomainError);
  });

  it('entfernt die Größe, wenn sie geleert wird', () => {
    const withSize = createItem(index, 'tiere', { name: 'A', target: 0, actual: 0, discontinued: false, size: 'Groß' });
    const idx = buildIndex([...sample(), withSize]);
    const updated = updateItem(idx, withSize.id, { name: 'A', target: 1, actual: 0, discontinued: true }, T2);
    expect(updated.size).toBeUndefined();
    expect(updated).toMatchObject({ target: 1, discontinued: true, updatedAt: T2 });
  });
});
