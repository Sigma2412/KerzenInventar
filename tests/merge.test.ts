import { describe, expect, it } from 'vitest';
import type { Category, InventoryNode, Item, PriceCategory } from '../src/domain/model';
import { mergeInventories, sameInventory, type Side } from '../src/domain/merge';
import { buildIndex, getPath } from '../src/domain/tree';

const T = '2026-01-01T00:00:00.000Z';
const base0 = { sortIndex: 0, updatedAt: T };

const price = (id: string, priceCents: number): PriceCategory => ({
  ...base0, id, type: 'price', parentId: null, priceCents,
});
const category = (id: string, parentId: string): Category => ({
  ...base0, id, type: 'category', parentId, name: id,
});
const item = (id: string, parentId: string, extra: Partial<Item> = {}): Item => ({
  ...base0, id, type: 'item', parentId, name: id, target: 5, actual: 5, discontinued: false, ...extra,
});

const base: InventoryNode[] = [
  price('p2', 200),
  price('p3', 300),
  category('tiere', 'p2'),
  category('blumen', 'p2'),
  item('hase', 'tiere'),
];

/** Kopie von `nodes` mit geänderten Feldern */
function edit(nodes: InventoryNode[], id: string, changes: object): InventoryNode[] {
  return nodes.map((n) => (n.id === id ? ({ ...n, ...changes } as InventoryNode) : n));
}
const find = (nodes: InventoryNode[], id: string) => nodes.find((n) => n.id === id);

/** Löst alle Konflikte (auch Folgekonflikte) zugunsten einer Seite auf */
function mergeAll(b: InventoryNode[], l: InventoryNode[], r: InventoryNode[], pick: () => Side) {
  const resolutions = new Map<string, Side>();
  for (let i = 0; i < 30; i++) {
    const result = mergeInventories(b, l, r, resolutions);
    if (result.conflicts.length === 0) return result.nodes;
    for (const c of result.conflicts) resolutions.set(c.key, pick());
  }
  throw new Error('Konflikte lassen sich nicht auflösen');
}

describe('automatisches Zusammenführen', () => {
  it('übernimmt einseitige Änderungen von beiden Seiten', () => {
    const { nodes, conflicts } = mergeInventories(
      base,
      edit(base, 'hase', { actual: 3 }),
      [...edit(base, 'blumen', { name: 'Rosen' }), item('igel', 'tiere')],
    );
    expect(conflicts).toEqual([]);
    expect(find(nodes, 'hase')).toMatchObject({ actual: 3 });
    expect(find(nodes, 'blumen')).toMatchObject({ name: 'Rosen' });
    expect(find(nodes, 'igel')).toBeDefined();
  });

  it('führt verschiedene Felder desselben Items zusammen', () => {
    const { nodes, conflicts } = mergeInventories(
      base,
      edit(base, 'hase', { actual: 3, updatedAt: '2026-01-02' }),
      edit(base, 'hase', { target: 8, size: 'Groß', updatedAt: '2026-01-03' }),
    );
    expect(conflicts).toEqual([]);
    expect(find(nodes, 'hase')).toMatchObject({ actual: 3, target: 8, size: 'Groß', updatedAt: '2026-01-03' });
  });

  it('erkennt gleiche Änderungen nicht als Konflikt', () => {
    const changed = edit(base, 'hase', { actual: 1 });
    expect(mergeInventories(base, changed, changed).conflicts).toEqual([]);
  });

  it('übernimmt Löschungen, wenn die andere Seite nichts geändert hat', () => {
    const gone = edit(base, 'hase', { deleted: true });
    expect(find(mergeInventories(base, base, gone).nodes, 'hase')?.deleted).toBe(true);
    expect(find(mergeInventories(base, gone, base).nodes, 'hase')?.deleted).toBe(true);
  });

  it('behält lokale Daten, wenn die Tabelle geleert wurde', () => {
    expect(sameInventory(mergeInventories(base, base, []).nodes, base)).toBe(true);
  });

  it('legt gleiche Preise zusammen, die beide unabhängig angelegt haben', () => {
    const local = [...base, price('b', 250), item('l', 'b')];
    const remote = [...base, price('a', 250), item('r', 'a')];
    for (const [x, y] of [[local, remote], [remote, local]] as const) {
      const { nodes, conflicts } = mergeInventories(base, x, y);
      expect(conflicts).toEqual([]);
      expect(find(nodes, 'b')?.deleted).toBe(true);
      expect(find(nodes, 'l')?.parentId).toBe('a');
      expect(find(nodes, 'r')?.parentId).toBe('a');
    }
  });
});

describe('Konflikte', () => {
  it('meldet unterschiedliche Werte im selben Feld und wendet die Entscheidung an', () => {
    const local = edit(base, 'hase', { actual: 3 });
    const remote = edit(base, 'hase', { actual: 4 });
    const { conflicts } = mergeInventories(base, local, remote);
    expect(conflicts).toMatchObject([{ kind: 'field', field: 'actual', id: 'hase' }]);
    const key = conflicts[0]!.key;
    const mine = mergeInventories(base, local, remote, new Map([[key, 'local']]));
    const theirs = mergeInventories(base, local, remote, new Map([[key, 'remote']]));
    expect(mine.conflicts).toEqual([]);
    expect(find(mine.nodes, 'hase')).toMatchObject({ actual: 3 });
    expect(find(theirs.nodes, 'hase')).toMatchObject({ actual: 4 });
  });

  it('verwirft eine Entscheidung, wenn sich der Wert inzwischen geändert hat', () => {
    const local = edit(base, 'hase', { actual: 3 });
    const key = mergeInventories(base, local, edit(base, 'hase', { actual: 4 })).conflicts[0]!.key;
    const again = mergeInventories(base, local, edit(base, 'hase', { actual: 1 }), new Map([[key, 'remote']]));
    expect(again.conflicts).toHaveLength(1);
  });

  it('meldet gelöscht gegen geändert', () => {
    const local = edit(base, 'hase', { deleted: true });
    const remote = edit(base, 'hase', { actual: 1 });
    const { conflicts } = mergeInventories(base, local, remote);
    expect(conflicts).toMatchObject([{ kind: 'delete', deletedBy: 'local' }]);
    expect(find(mergeAll(base, local, remote, () => 'local'), 'hase')?.deleted).toBe(true);
    expect(find(mergeAll(base, local, remote, () => 'remote'), 'hase')).toMatchObject({ actual: 1 });
  });

  it('meldet neue Einträge in einer gelöschten Kategorie', () => {
    const local = edit(base, 'blumen', { deleted: true });
    const remote = [...base, item('rose', 'blumen')];
    const { conflicts } = mergeInventories(base, local, remote);
    expect(conflicts).toMatchObject([{ kind: 'orphan', id: 'blumen', deletedBy: 'local' }]);
    expect(find(mergeAll(base, local, remote, () => 'local'), 'rose')?.deleted).toBe(true);
    const kept = mergeAll(base, local, remote, () => 'remote');
    expect(getPath(buildIndex(kept), 'rose').map((n) => n.id)).toEqual(['p2', 'blumen', 'rose']);
  });

  it('stellt die Kategorie ohne Rückfrage wieder her, wenn ihr Item behalten wird', () => {
    const local = edit(edit(base, 'tiere', { deleted: true }), 'hase', { deleted: true });
    const remote = edit(base, 'hase', { actual: 1 });
    const { conflicts } = mergeInventories(base, local, remote);
    expect(conflicts).toHaveLength(1);
    const result = mergeInventories(base, local, remote, new Map([[conflicts[0]!.key, 'remote']]));
    expect(result.conflicts).toEqual([]);
    expect(find(result.nodes, 'tiere')?.deleted).toBeUndefined();
  });

  it('meldet gegenseitig ineinander verschobene Kategorien', () => {
    const local = edit(base, 'tiere', { parentId: 'blumen' });
    const remote = edit(base, 'blumen', { parentId: 'tiere' });
    expect(mergeInventories(base, local, remote).conflicts).toMatchObject([{ kind: 'cycle' }]);
    const mine = mergeAll(base, local, remote, () => 'local');
    expect(find(mine, 'tiere')?.parentId).toBe('blumen');
    expect(find(mine, 'blumen')?.parentId).toBe('p2');
  });
});

it('hinterlässt bei zufälligen Änderungen immer einen gültigen Baum', () => {
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  const start: InventoryNode[] = [
    price('p0', 100), price('p1', 200),
    ...Array.from({ length: 8 }, (_, i) => category(`c${i}`, i < 2 ? `p${i}` : `c${i - 2}`)),
    ...Array.from({ length: 8 }, (_, i) => item(`i${i}`, `c${i}`)),
  ];
  const mutate = (nodes: InventoryNode[], who: string) => {
    let result = nodes;
    for (let step = 0; step < 6; step++) {
      const index = buildIndex(result);
      const all = [...index.byId.values()];
      const node = all[random(all.length)]!;
      const containers = all.filter((n) => n.type !== 'item');
      const target = containers[random(containers.length)]!;
      const cyclic = getPath(index, target.id).some((n) => n.id === node.id);
      switch (random(5)) {
        case 0:
          if (node.type !== 'price' && !cyclic) result = edit(result, node.id, { parentId: target.id });
          break;
        case 1:
          if (node.type === 'item') result = edit(result, node.id, { actual: random(4) });
          break;
        case 2:
          for (const n of all) {
            if (node.type !== 'price' && getPath(index, n.id).some((p) => p.id === node.id)) {
              result = edit(result, n.id, { deleted: true });
            }
          }
          break;
        case 3:
          result = [...result, item(`${who}-${step}`, target.id)];
          break;
        case 4: {
          const cents = 100 * (3 + random(3));
          if (!all.some((n) => n.type === 'price' && n.priceCents === cents)) {
            result = [...result, price(`${who}-p${step}`, cents), item(`${who}-pi${step}`, `${who}-p${step}`)];
          }
        }
      }
    }
    return result;
  };

  for (let run = 0; run < 1000; run++) {
    const merged = mergeAll(start, mutate(start, 'l'), mutate(start, 'r'), () => (random(2) ? 'local' : 'remote'));
    const index = buildIndex(merged);
    for (const node of index.byId.values()) {
      const seen = new Set<string>();
      let current: InventoryNode | undefined = node;
      while (current && current.parentId !== null) {
        expect(seen.has(current.id)).toBe(false);
        seen.add(current.id);
        current = index.byId.get(current.parentId);
      }
      expect(current?.type).toBe('price');
    }
    const prices = [...index.byId.values()].flatMap((n) => (n.type === 'price' ? [n.priceCents] : []));
    expect(new Set(prices).size).toBe(prices.length);
  }
});
