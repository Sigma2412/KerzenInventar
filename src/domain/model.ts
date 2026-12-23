export const SIZES = ['Klein', 'Mittel', 'Groß', 'Riesig'] as const;
export type Size = (typeof SIZES)[number];

export const WICKS = ['15 mm', '18 mm', '21 mm', 'winzig'] as const;
export type Wick = (typeof WICKS)[number];

/** Angaben zur Herstellung eines Items, alle optional */
export interface ProductionData {
  /** Gewicht in Gramm, größer als 0 */
  weightGrams?: number;
  /** Kosten in Cent */
  costCents?: number;
  /** Anzahl vorhandener Formen, ganzzahlig ≥ 0 */
  moldCount?: number;
  wick?: Wick;
}

interface BaseNode {
  /** UUID, automatisch erzeugt */
  id: string;
  /** null nur bei Preis-Kategorien (oberste Ebene) */
  parentId: string | null;
  /** für spätere manuelle Sortierung; aktuell wird nach Name/Preis sortiert */
  sortIndex: number;
  /** ISO-Zeitstempel der letzten Änderung (für den Sync) */
  updatedAt: string;
  /** Grabstein: gelöschte Knoten bleiben für den Sync erhalten */
  deleted?: boolean;
}

/** Oberste Ebene. Der Preis gilt für alle Items in diesem Zweig. */
export interface PriceCategory extends BaseNode {
  type: 'price';
  parentId: null;
  /** Preis in Cent, z. B. 250 für 2,50 € */
  priceCents: number;
}

export interface Category extends BaseNode {
  type: 'category';
  parentId: string;
  name: string;
}

export interface Item extends BaseNode, ProductionData {
  type: 'item';
  parentId: string;
  name: string;
  size?: Size;
  /**
   * Kennung des Fotos (UUID, von der App vergeben). In Drive heißt die Datei „<Kennung>.jpg“.
   * Ein neues Foto bekommt immer eine neue Kennung, der Inhalt ändert sich also nie.
   */
  imageFileId?: string;
  /** Soll, ganzzahlig ≥ 0 */
  target: number;
  /** Haben, ganzzahlig ≥ 0 */
  actual: number;
  /** freier Text, höchstens MAX_NOTES_LENGTH Zeichen */
  notes?: string;
  /** aus dem Sortiment genommen */
  discontinued: boolean;
  // Der Preis wird aus der Preis-Kategorie abgeleitet und nicht gespeichert.
}

export type InventoryNode = PriceCategory | Category | Item;
export type ContainerNode = PriceCategory | Category;

export const MAX_NOTES_LENGTH = 2000;

export const SCHEMA_VERSION = 1;

/** Dateiformat für Backup und (ab Etappe 4) die Sync-Datei */
export interface InventoryFile {
  schemaVersion: typeof SCHEMA_VERSION;
  /** Zeitpunkt des Exports (ISO) */
  exportedAt?: string;
  nodes: InventoryNode[];
}

/** Bearbeitbare Felder eines Items */
export interface ItemData extends ProductionData {
  name: string;
  size?: Size;
  imageFileId?: string;
  notes?: string;
  target: number;
  actual: number;
  discontinued: boolean;
}

/** Kennungen aller Fotos, die zu vorhandenen Items gehören */
export function usedImageIds(nodes: readonly InventoryNode[]): Set<string> {
  const ids = new Set<string>();
  for (const n of nodes) {
    if (n.type === 'item' && !n.deleted && n.imageFileId) ids.add(n.imageFileId);
  }
  return ids;
}

/** Inhaltliche Felder je Art; sie werden beim Sync einzeln zusammengeführt */
export const NODE_FIELDS: Record<InventoryNode['type'], readonly string[]> = {
  price: ['priceCents', 'sortIndex'],
  category: ['parentId', 'name', 'sortIndex'],
  item: [
    'parentId',
    'name',
    'size',
    'imageFileId',
    'notes',
    'target',
    'actual',
    'discontinued',
    'weightGrams',
    'costCents',
    'moldCount',
    'wick',
    'sortIndex',
  ],
};

const META_FIELDS = ['id', 'type', 'parentId', 'sortIndex', 'updatedAt', 'deleted'];

/**
 * Felder, die diese App-Version nicht kennt, weil sie aus einer neueren stammen. Sie werden
 * unverändert weitergegeben, damit ein veraltetes Gerät beim Sync keine Daten löscht.
 */
export function unknownFields(node: { type: InventoryNode['type'] }): string[] {
  const known = NODE_FIELDS[node.type];
  return Object.keys(node).filter((key) => !known.includes(key) && !META_FIELDS.includes(key));
}

export function isContainer(node: InventoryNode): node is ContainerNode {
  return node.type !== 'item';
}
