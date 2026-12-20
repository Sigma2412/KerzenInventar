import type { Size } from './model';
import { formatPrice, priceToInput } from './format';
import { getChildren, type TreeIndex } from './tree';

/** Ein Item im Sortiment, bei dem Haben < Soll ist */
export interface Shortage {
  id: string;
  priceCents: number;
  /** Kategorienamen zwischen Preis und Item, z. B. ["Tiere", "Vögel"] */
  path: string[];
  name: string;
  size?: Size;
  target: number;
  actual: number;
  missing: number;
}

/** Ermittelt alle fehlenden Items in Baum-Reihenfolge (Preis aufsteigend, dann wie in der Ansicht). */
export function computeShortages(index: TreeIndex): Shortage[] {
  const result: Shortage[] = [];
  const visit = (parentId: string, priceCents: number, path: string[]) => {
    for (const node of getChildren(index, parentId)) {
      if (node.type === 'category') {
        visit(node.id, priceCents, [...path, node.name]);
      } else if (node.type === 'item' && !node.discontinued && node.actual < node.target) {
        result.push({
          id: node.id,
          priceCents,
          path,
          name: node.name,
          ...(node.size ? { size: node.size } : {}),
          target: node.target,
          actual: node.actual,
          missing: node.target - node.actual,
        });
      }
    }
  };
  for (const root of getChildren(index, null)) {
    if (root.type === 'price') visit(root.id, root.priceCents, []);
  }
  return result;
}

export function totalMissing(list: readonly Shortage[]): number {
  return list.reduce((sum, s) => sum + s.missing, 0);
}

function itemLabel(s: Shortage): string {
  return s.size ? `${s.name} (${s.size})` : s.name;
}

/** Lesbare Textfassung, z. B. zum Teilen per Messenger */
export function shortagesToText(list: readonly Shortage[], date = new Date()): string {
  const heading = `Fehlliste vom ${date.toLocaleDateString('de-DE')}`;
  if (list.length === 0) return `${heading}\n\nEs fehlt nichts.`;

  const lines = [heading];
  let currentPrice: number | undefined;
  for (const s of list) {
    if (s.priceCents !== currentPrice) {
      currentPrice = s.priceCents;
      lines.push('', `*${formatPrice(s.priceCents)}*`);
    }
    const location = s.path.length > 0 ? `${s.path.join(' › ')}: ` : '';
    lines.push(`• ${location}${itemLabel(s)} – ${s.missing} fehlen (${s.actual}/${s.target})`);
  }
  lines.push('', `Gesamt: ${list.length} Items, ${totalMissing(list)} Stück`);
  // Intl verwendet geschützte Leerzeichen; für Messenger normale Leerzeichen verwenden
  return lines.join('\n').replace(/\u00a0/g, ' ');
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV mit Semikolon und BOM, damit Excel (deutsch) Umlaute und Spalten korrekt erkennt */
export function shortagesToCsv(list: readonly Shortage[]): string {
  const header = ['Preis', 'Kategorie', 'Name', 'Größe', 'Soll', 'Haben', 'Fehlt'];
  const rows = list.map((s) => [
    priceToInput(s.priceCents),
    s.path.join(' › '),
    s.name,
    s.size ?? '',
    s.target,
    s.actual,
    s.missing,
  ]);
  return '\uFEFF' + [header, ...rows].map((row) => row.map(csvField).join(';')).join('\r\n') + '\r\n';
}

/** Dateiname wie "fehlliste-2026-12-20.csv" */
export function shortageFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `fehlliste-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.csv`;
}
