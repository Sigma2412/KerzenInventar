import { describe, expect, it } from 'vitest';
import type { InventoryNode, ItemData } from '../src/domain/model';
import {
  computeShortages,
  shortageFileName,
  shortagesToCsv,
  shortagesToText,
  totalMissing,
} from '../src/domain/shortageList';
import { buildIndex } from '../src/domain/tree';

const T = '2026-01-01T00:00:00.000Z';

const base = { sortIndex: 0, updatedAt: T };

function item(id: string, parentId: string, data: Partial<ItemData>): InventoryNode {
  return { ...base, id, type: 'item', parentId, name: id, target: 0, actual: 0, discontinued: false, ...data };
}

const nodes: InventoryNode[] = [
  { ...base, id: 'p3', type: 'price', parentId: null, priceCents: 300 },
  { ...base, id: 'p2', type: 'price', parentId: null, priceCents: 250 },
  { ...base, id: 'tiere', type: 'category', parentId: 'p2', name: 'Tiere' },
  { ...base, id: 'voegel', type: 'category', parentId: 'tiere', name: 'Vögel' },
  item('Spatz', 'voegel', { target: 5, actual: 2, size: 'Klein' }),
  item('Hase', 'tiere', { target: 3, actual: 3 }), // vollständig
  item('Igel', 'tiere', { target: 2, actual: 0, discontinued: true }), // ausgelistet
  item('Rose', 'p2', { target: 4, actual: 0 }),
  item('Stern; "groß"', 'p3', { target: 1, actual: 0 }),
];

describe('Fehlliste', () => {
  const list = computeShortages(buildIndex(nodes));

  it('enthält nur fehlende Items im Sortiment in Baum-Reihenfolge', () => {
    expect(list.map((s) => s.name)).toEqual(['Spatz', 'Rose', 'Stern; "groß"']);
    expect(list[0]).toMatchObject({ priceCents: 250, path: ['Tiere', 'Vögel'], missing: 3, size: 'Klein' });
    expect(totalMissing(list)).toBe(8);
  });

  it('erzeugt einen lesbaren Text gruppiert nach Preis', () => {
    const text = shortagesToText(list, new Date(2026, 11, 20));
    expect(text).toBe(
      [
        'Fehlliste vom 20.12.2026',
        '',
        '*2,50 €*',
        '• Tiere › Vögel: Spatz (Klein) – 3 fehlen (2/5)',
        '• Rose – 4 fehlen (0/4)',
        '',
        '*3,00 €*',
        '• Stern; "groß" – 1 fehlen (0/1)',
        '',
        'Gesamt: 3 Items, 8 Stück',
      ].join('\n'),
    );
  });

  it('meldet eine leere Liste verständlich', () => {
    expect(shortagesToText([], new Date(2026, 11, 20))).toContain('Es fehlt nichts.');
  });

  it('erzeugt CSV mit Semikolon, BOM und maskierten Feldern', () => {
    const lines = shortagesToCsv(list).split('\r\n');
    expect(lines[0]).toBe('\uFEFFPreis;Kategorie;Name;Größe;Soll;Haben;Fehlt');
    expect(lines[1]).toBe('2,50;Tiere › Vögel;Spatz;Klein;5;2;3');
    expect(lines[3]).toBe('3,00;;"Stern; ""groß""";;1;0;1');
  });

  it('erzeugt einen Dateinamen mit Datum', () => {
    expect(shortageFileName(new Date(2026, 0, 7))).toBe('fehlliste-2026-01-07.csv');
  });
});
