import type {
  Category,
  ContainerNode,
  InventoryNode,
  Item,
  ItemData,
  PriceCategory,
} from './model';
import { MAX_NOTES_LENGTH, SIZES, WICKS } from './model';
import { formatPrice } from './format';

/** Fachlicher Fehler mit verständlicher Meldung für die Oberfläche */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}

// ---------------------------------------------------------------------------
// Index / Lesen
// ---------------------------------------------------------------------------

export interface TreeIndex {
  /** alle nicht gelöschten Knoten */
  byId: Map<string, InventoryNode>;
  /** Kinder je Eltern-ID (null = oberste Ebene), bereits sortiert */
  children: Map<string | null, InventoryNode[]>;
}

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });

/** Sortierung: Preise aufsteigend; Kategorien vor Items; dann alphabetisch */
export function compareNodes(a: InventoryNode, b: InventoryNode): number {
  if (a.type === 'price' && b.type === 'price') return a.priceCents - b.priceCents;
  const rank = (n: InventoryNode) => (n.type === 'item' ? 1 : 0);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  const nameA = a.type === 'price' ? '' : a.name;
  const nameB = b.type === 'price' ? '' : b.name;
  return collator.compare(nameA, nameB);
}

export function buildIndex(nodes: readonly InventoryNode[]): TreeIndex {
  const byId = new Map<string, InventoryNode>();
  for (const node of nodes) {
    if (!node.deleted) byId.set(node.id, node);
  }
  const children = new Map<string | null, InventoryNode[]>();
  for (const node of byId.values()) {
    // Knoten, deren Eltern fehlen (z. B. nach einem fehlerhaften Sync), werden nicht angezeigt.
    if (node.parentId !== null && !byId.has(node.parentId)) continue;
    const list = children.get(node.parentId);
    if (list) list.push(node);
    else children.set(node.parentId, [node]);
  }
  for (const list of children.values()) list.sort(compareNodes);
  return { byId, children };
}

export function getNode(index: TreeIndex, id: string): InventoryNode {
  const node = index.byId.get(id);
  if (!node) throw new DomainError('Eintrag nicht gefunden.');
  return node;
}

export function getChildren(index: TreeIndex, parentId: string | null): InventoryNode[] {
  return index.children.get(parentId) ?? [];
}

/** Pfad von der obersten Ebene bis einschließlich des Knotens */
export function getPath(index: TreeIndex, id: string): InventoryNode[] {
  const path: InventoryNode[] = [];
  let current = index.byId.get(id);
  while (current) {
    path.unshift(current);
    current = current.parentId === null ? undefined : index.byId.get(current.parentId);
  }
  return path;
}

export function getPriceRoot(index: TreeIndex, id: string): PriceCategory | undefined {
  const root = getPath(index, id)[0];
  return root?.type === 'price' ? root : undefined;
}

/** Preis eines Knotens in Cent – abgeleitet aus seiner Preis-Kategorie */
export function priceOf(index: TreeIndex, id: string): number | undefined {
  return getPriceRoot(index, id)?.priceCents;
}

/** true, wenn `ancestorId` ein Vorfahre von `id` ist (oder derselbe Knoten) */
export function isSelfOrAncestor(index: TreeIndex, ancestorId: string, id: string): boolean {
  return getPath(index, id).some((n) => n.id === ancestorId);
}

/** Alle Nachfahren eines Knotens (ohne den Knoten selbst) */
export function getDescendants(index: TreeIndex, id: string): InventoryNode[] {
  const result: InventoryNode[] = [];
  const stack = [...getChildren(index, id)];
  while (stack.length > 0) {
    const node = stack.pop()!;
    result.push(node);
    stack.push(...getChildren(index, node.id));
  }
  return result;
}

// ---------------------------------------------------------------------------
// Bestände
// ---------------------------------------------------------------------------

export type StockStatus = 'none' | 'empty' | 'partial' | 'full';

export interface StockSummary {
  actual: number;
  target: number;
}

/**
 * rot (empty): nichts da, obwohl etwas da sein soll
 * gelb (partial): angebrochen
 * grün (full): vollständig
 * neutral (none): weder Soll noch Haben
 */
export function stockStatus(actual: number, target: number): StockStatus {
  if (target === 0) return actual > 0 ? 'full' : 'none';
  if (actual === 0) return 'empty';
  if (actual < target) return 'partial';
  return 'full';
}

/**
 * Summen je Kategorie über alle Items im Sortiment.
 * Pro Item zählt höchstens das Soll, damit ein Überbestand keine Lücke an anderer Stelle verdeckt.
 */
export function computeSummaries(index: TreeIndex): Map<string, StockSummary> {
  const summaries = new Map<string, StockSummary>();
  const visit = (id: string): StockSummary => {
    const sum: StockSummary = { actual: 0, target: 0 };
    for (const child of getChildren(index, id)) {
      if (child.type === 'item') {
        if (child.discontinued) continue;
        sum.actual += Math.min(child.actual, child.target);
        sum.target += child.target;
      } else {
        const sub = visit(child.id);
        sum.actual += sub.actual;
        sum.target += sub.target;
      }
    }
    summaries.set(id, sum);
    return sum;
  };
  for (const root of getChildren(index, null)) visit(root.id);
  return summaries;
}

// ---------------------------------------------------------------------------
// Löschen
// ---------------------------------------------------------------------------

export interface DeletionCheck {
  allowed: boolean;
  /** Items im Sortiment, die das Löschen verhindern */
  activeItems: number;
  /** ausgelistete Items, die mitgelöscht werden */
  discontinuedItems: number;
  /** Unterkategorien, die mitgelöscht werden */
  subcategories: number;
}

export function checkDeletion(index: TreeIndex, id: string): DeletionCheck {
  const node = getNode(index, id);
  if (node.type === 'item') {
    return { allowed: true, activeItems: 0, discontinuedItems: 0, subcategories: 0 };
  }
  let activeItems = 0;
  let discontinuedItems = 0;
  let subcategories = 0;
  for (const d of getDescendants(index, id)) {
    if (d.type === 'item') {
      if (d.discontinued) discontinuedItems++;
      else activeItems++;
    } else {
      subcategories++;
    }
  }
  return { allowed: activeItems === 0, activeItems, discontinuedItems, subcategories };
}

/** Löscht einen Knoten samt Inhalt (als Grabsteine). Gibt alle geänderten Knoten zurück. */
export function deleteNode(index: TreeIndex, id: string, now = timestamp()): InventoryNode[] {
  const check = checkDeletion(index, id);
  if (!check.allowed) {
    throw new DomainError(
      `Löschen nicht möglich: enthält noch ${check.activeItems} Item(s) im Sortiment.`,
    );
  }
  const node = getNode(index, id);
  return [node, ...getDescendants(index, id)].map((n) => ({ ...n, deleted: true, updatedAt: now }));
}

// ---------------------------------------------------------------------------
// Anlegen / Ändern / Verschieben
// ---------------------------------------------------------------------------

export function timestamp(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}

function validatePrice(index: TreeIndex, priceCents: number, ownId?: string): void {
  if (!Number.isInteger(priceCents) || priceCents < 0) {
    throw new DomainError('Bitte einen gültigen Preis angeben.');
  }
  const duplicate = getChildren(index, null).some(
    (n) => n.type === 'price' && n.priceCents === priceCents && n.id !== ownId,
  );
  if (duplicate) {
    throw new DomainError(`Die Preis-Kategorie ${formatPrice(priceCents)} gibt es schon.`);
  }
}

function validateName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new DomainError('Bitte einen Namen angeben.');
  return trimmed;
}

function validateCount(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new DomainError(`${label} muss eine ganze Zahl ab 0 sein.`);
  }
}

function getContainer(index: TreeIndex, id: string): ContainerNode {
  const node = getNode(index, id);
  if (node.type === 'item') throw new DomainError('Ein Item kann nichts enthalten.');
  return node;
}

function cleanItemData(data: ItemData): ItemData {
  validateCount(data.target, 'Soll');
  validateCount(data.actual, 'Haben');
  if (data.size !== undefined && !SIZES.includes(data.size)) {
    throw new DomainError('Ungültige Größe.');
  }
  const { weightGrams, costCents, moldCount, wick } = data;
  if (weightGrams !== undefined && !(Number.isFinite(weightGrams) && weightGrams > 0)) {
    throw new DomainError('Das Gewicht muss größer als 0 sein.');
  }
  if (costCents !== undefined) validateCount(costCents, 'Kosten (in Cent)');
  if (moldCount !== undefined) validateCount(moldCount, 'Anzahl Formen');
  if (wick !== undefined && !WICKS.includes(wick)) throw new DomainError('Ungültiger Docht.');
  const notes = data.notes?.trim();
  if (notes && notes.length > MAX_NOTES_LENGTH) {
    throw new DomainError(`Die Notiz darf höchstens ${MAX_NOTES_LENGTH} Zeichen lang sein.`);
  }
  const result: ItemData = {
    name: validateName(data.name),
    target: data.target,
    actual: data.actual,
    discontinued: data.discontinued,
  };
  if (data.size) result.size = data.size;
  if (weightGrams !== undefined) result.weightGrams = weightGrams;
  if (costCents !== undefined) result.costCents = costCents;
  if (moldCount !== undefined) result.moldCount = moldCount;
  if (wick) result.wick = wick;
  if (notes) result.notes = notes;
  if (data.imageFileId) result.imageFileId = data.imageFileId;
  return result;
}

export function createPriceCategory(
  index: TreeIndex,
  priceCents: number,
  now = timestamp(),
): PriceCategory {
  validatePrice(index, priceCents);
  return { id: newId(), type: 'price', parentId: null, priceCents, sortIndex: 0, updatedAt: now };
}

export function createCategory(
  index: TreeIndex,
  parentId: string,
  name: string,
  now = timestamp(),
): Category {
  getContainer(index, parentId);
  return {
    id: newId(),
    type: 'category',
    parentId,
    name: validateName(name),
    sortIndex: 0,
    updatedAt: now,
  };
}

export function createItem(
  index: TreeIndex,
  parentId: string,
  data: ItemData,
  now = timestamp(),
): Item {
  getContainer(index, parentId);
  return { id: newId(), type: 'item', parentId, sortIndex: 0, updatedAt: now, ...cleanItemData(data) };
}

export function updatePriceCategory(
  index: TreeIndex,
  id: string,
  priceCents: number,
  now = timestamp(),
): PriceCategory {
  const node = getNode(index, id);
  if (node.type !== 'price') throw new DomainError('Keine Preis-Kategorie.');
  validatePrice(index, priceCents, id);
  return { ...node, priceCents, updatedAt: now };
}

export function renameCategory(
  index: TreeIndex,
  id: string,
  name: string,
  now = timestamp(),
): Category {
  const node = getNode(index, id);
  if (node.type !== 'category') throw new DomainError('Keine Kategorie.');
  return { ...node, name: validateName(name), updatedAt: now };
}

export function updateItem(index: TreeIndex, id: string, data: ItemData, now = timestamp()): Item {
  const node = getNode(index, id);
  if (node.type !== 'item') throw new DomainError('Kein Item.');
  // Optionale Felder, die in `data` fehlen, sollen entfernt werden und nicht stehen bleiben
  const {
    size: _size,
    imageFileId: _image,
    notes: _notes,
    weightGrams: _weight,
    costCents: _cost,
    moldCount: _molds,
    wick: _wick,
    ...rest
  } = node;
  return { ...rest, ...cleanItemData(data), updatedAt: now };
}

/** Prüft, ob ein Knoten in den Ziel-Container verschoben werden darf. Gibt den Grund zurück, falls nicht. */
export function moveBlockedReason(
  index: TreeIndex,
  id: string,
  targetId: string | null,
): string | null {
  const node = getNode(index, id);
  if (node.type === 'price') return 'Preis-Kategorien bleiben auf oberster Ebene.';
  if (targetId === null) return 'Auf oberster Ebene sind nur Preis-Kategorien erlaubt.';
  const target = index.byId.get(targetId);
  if (!target) return 'Ziel nicht gefunden.';
  if (target.type === 'item') return 'Ein Item kann nichts enthalten.';
  if (node.parentId === targetId) return 'Der Eintrag liegt bereits hier.';
  if (isSelfOrAncestor(index, id, targetId)) {
    return 'Eine Kategorie kann nicht in sich selbst verschoben werden.';
  }
  return null;
}

export function moveNode(
  index: TreeIndex,
  id: string,
  targetId: string,
  now = timestamp(),
): Category | Item {
  const reason = moveBlockedReason(index, id, targetId);
  if (reason) throw new DomainError(reason);
  const node = getNode(index, id) as Category | Item;
  return { ...node, parentId: targetId, updatedAt: now };
}
