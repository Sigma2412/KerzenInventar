import { describe, expect, it } from 'vitest';
import { filterTree, sortNodes, type FilterOptions } from '../src/domain/filter';
import { mergeInventories } from '../src/domain/merge';
import { createBackup, parseBackup, serializeBackup } from '../src/domain/backup';
import type { InventoryNode, Item } from '../src/domain/model';
import { buildIndex, getChildren, updateItem } from '../src/domain/tree';

const meta = { sortIndex: 0, updatedAt: '2026-01-01T00:00:00.000Z' };
const item = (id: string, parentId: string, extra: Partial<Item> = {}): Item => ({
  id, type: 'item', parentId, name: id, target: 5, actual: 5, discontinued: false, ...meta, ...extra,
});
const nodes: InventoryNode[] = [
  { id: 'p', type: 'price', parentId: null, priceCents: 250, ...meta },
  { id: 'voegel', type: 'category', parentId: 'p', name: 'Vögel', ...meta },
  { id: 'leer', type: 'category', parentId: 'p', name: 'Sterne', ...meta },
  item('Spatz', 'voegel', { actual: 0, size: 'Groß' }),
  item('Amsel', 'voegel', { actual: 3, notes: 'Docht prüfen' }),
  item('Rose', 'p'),
  item('Storch', 'voegel', { discontinued: true }),
];
const index = buildIndex(nodes);
const find = (options: Partial<FilterOptions>) => {
  const r = filterTree(index, { query: '', stock: 'all', showDiscontinued: false, ...options });
  return { ...r, visible: [...r.visible].sort() };
};

describe('Suche und Filter', () => {
  it('findet Items ohne Rücksicht auf Groß-/Kleinschreibung samt Kategorien darüber', () => {
    expect(find({ query: 'spatz' }).visible).toEqual(['Spatz', 'p', 'voegel']);
  });

  it('findet Kategorien mit Inhalt, auch ohne Umlaut getippt', () => {
    const r = find({ query: 'vogel' });
    expect(r.visible).toEqual(['Amsel', 'Spatz', 'p', 'voegel']);
    expect(r).toMatchObject({ items: 2, hiddenDiscontinued: 1 });
  });

  it('verknüpft mehrere Wörter und durchsucht Größe, Notiz und Preis', () => {
    expect(find({ query: 'vögel gross' }).items).toBe(1);
    expect(find({ query: 'docht' }).visible).toContain('Amsel');
    expect(find({ query: '2,50 rose' }).items).toBe(1);
    expect(find({ query: 'rose docht' }).visible).toEqual([]);
  });

  it('zeigt leere Kategorien nur bei passendem Namen', () => {
    expect(find({ query: 'stern' }).visible).toEqual(['leer', 'p']);
    expect(find({ query: 'stern', stock: 'missing' }).visible).toEqual([]);
  });

  it('filtert nach Bestand', () => {
    expect(find({ stock: 'missing' }).visible).toEqual(['Amsel', 'Spatz', 'p', 'voegel']);
    expect(find({ stock: 'empty' }).visible).toEqual(['Spatz', 'p', 'voegel']);
    expect(find({ stock: 'complete' }).visible).toEqual(['Rose', 'p']);
    expect(find({ stock: 'complete', showDiscontinued: true }).visible).toContain('Storch');
  });
});

describe('Sortierung', () => {
  const order = (parent: string, mode: 'name' | 'size' | 'missing') =>
    sortNodes(getChildren(index, parent), mode).map((n) => n.id);

  it('sortiert nach fehlender Menge und Größe, bei Gleichstand nach Name', () => {
    expect(order('voegel', 'name')).toEqual(['Amsel', 'Spatz', 'Storch']);
    expect(order('voegel', 'missing')).toEqual(['Spatz', 'Amsel', 'Storch']);
    expect(order('voegel', 'size')).toEqual(['Spatz', 'Amsel', 'Storch']);
  });

  it('lässt Kategorien vor Items', () => {
    expect(order('p', 'missing')).toEqual(['leer', 'voegel', 'Rose']);
  });
});

describe('Notizen', () => {
  const amsel = index.byId.get('Amsel') as Item;
  const { notes: _n, ...rest } = amsel;

  it('werden gekürzt gespeichert, entfernt und begrenzt', () => {
    expect(updateItem(index, 'Amsel', { ...rest, notes: '  neu ' }).notes).toBe('neu');
    expect(updateItem(index, 'Amsel', { ...rest, notes: '  ' })).not.toHaveProperty('notes');
    expect(() => updateItem(index, 'Amsel', { ...rest, notes: 'x'.repeat(2001) })).toThrow('Notiz');
  });

  it('bleiben im Backup erhalten', () => {
    expect(parseBackup(serializeBackup(createBackup(nodes))).nodes).toEqual(nodes);
  });

  it('werden zusammengeführt und melden Konflikte', () => {
    const a = { ...amsel, notes: 'A' };
    const b = { ...amsel, actual: 1 };
    expect(mergeInventories([amsel], [a], [b]).nodes[0]).toMatchObject({ notes: 'A', actual: 1 });
    expect(mergeInventories([amsel], [a], [{ ...amsel, notes: 'B' }]).conflicts).toHaveLength(1);
  });
});
