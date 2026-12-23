import { nodeLabel } from './format';
import { SIZES, type InventoryNode, type Item } from './model';
import { compareNodes, getChildren, type TreeIndex } from './tree';

export type StockFilter = 'all' | 'missing' | 'empty' | 'complete';
export type SortMode = 'name' | 'size' | 'missing';

export interface FilterOptions {
  query: string;
  stock: StockFilter;
  showDiscontinued: boolean;
}

export interface FilterResult {
  /** passende Einträge samt den Kategorien darüber */
  visible: Set<string>;
  /** Anzahl passender Items */
  items: number;
  /** passende Items, die nur wegen „ausgelistet“ nicht gezeigt werden */
  hiddenDiscontinued: number;
}

/** Klein geschrieben und ohne Akzente, damit „vogel“ auch „Vögel“ findet */
function normalize(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss');
}

export function missingCount(item: Item): number {
  return Math.max(0, item.target - item.actual);
}

function matchesStock(item: Item, filter: StockFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'missing':
      return item.actual < item.target;
    case 'empty':
      return item.actual === 0 && item.target > 0;
    case 'complete':
      return item.target > 0 && item.actual >= item.target;
  }
}

export function isFilterActive(options: Pick<FilterOptions, 'query' | 'stock'>): boolean {
  return options.query.trim() !== '' || options.stock !== 'all';
}

/**
 * Jedes Suchwort muss vorkommen: im Namen, in Größe oder Notiz oder in einer Kategorie darüber.
 * Wer eine Kategorie sucht, bekommt so auch ihren Inhalt.
 */
export function filterTree(index: TreeIndex, options: FilterOptions): FilterResult {
  const words = normalize(options.query).split(/\s+/).filter(Boolean);
  const result: FilterResult = { visible: new Set(), items: 0, hiddenDiscontinued: 0 };

  const visit = (node: InventoryNode, path: string): boolean => {
    const own = node.type === 'item' ? [node.name, node.size, node.notes] : [nodeLabel(node)];
    const text = `${path} ${normalize(own.filter(Boolean).join(' '))}`;
    const matches = words.every((word) => text.includes(word));
    let visible: boolean;
    if (node.type === 'item') {
      visible = matches && matchesStock(node, options.stock);
      if (visible && node.discontinued && !options.showDiscontinued) {
        result.hiddenDiscontinued++;
        visible = false;
      }
      if (visible) result.items++;
    } else {
      // Mit Bestandsfilter sind nur Kategorien mit passenden Items interessant
      visible = matches && options.stock === 'all';
      for (const child of getChildren(index, node.id)) {
        if (visit(child, text)) visible = true;
      }
    }
    if (visible) result.visible.add(node.id);
    return visible;
  };
  for (const root of getChildren(index, null)) visit(root, '');
  return result;
}

/** Sortiert die Items einer Ebene. Kategorien stehen immer alphabetisch davor. */
export function sortNodes(nodes: readonly InventoryNode[], mode: SortMode): InventoryNode[] {
  if (mode === 'name') return [...nodes]; // so liefert sie bereits der Index
  const rank = (item: Item) =>
    mode === 'missing'
      ? -missingCount(item)
      : item.size
        ? SIZES.indexOf(item.size)
        : SIZES.length; // ohne Größe ans Ende
  return [...nodes].sort((a, b) =>
    a.type === 'item' && b.type === 'item'
      ? rank(a) - rank(b) || compareNodes(a, b)
      : compareNodes(a, b),
  );
}
