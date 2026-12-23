import {
  SCHEMA_VERSION,
  SIZES,
  WICKS,
  unknownFields,
  type InventoryFile,
  type InventoryNode,
  type ProductionData,
  type Size,
  type Wick,
} from './model';
import { DomainError } from './tree';

/** Erzeugt den Inhalt einer Backup-Datei (inkl. Grabsteine, damit der Sync später konsistent bleibt). */
export function createBackup(nodes: readonly InventoryNode[], now = new Date().toISOString()): InventoryFile {
  return { schemaVersion: SCHEMA_VERSION, exportedAt: now, nodes: [...nodes] };
}

export function serializeBackup(file: InventoryFile): string {
  return JSON.stringify(file, null, 2);
}

/** Dateiname wie "kerzen-inventar-backup-2026-12-20.json" (lokales Datum) */
export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `kerzen-inventar-backup-${day}.json`;
}

// ---------------------------------------------------------------------------
// Einlesen mit Prüfung
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;

function isObject(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(index: number, message: string): never {
  throw new DomainError(`Ungültige Datei: Eintrag ${index + 1}: ${message}`);
}

function readString(raw: Raw, key: string, index: number): string {
  const value = raw[key];
  if (typeof value !== 'string' || value === '') fail(index, `„${key}“ fehlt oder ist kein Text.`);
  return value;
}

function readCount(raw: Raw, key: string, index: number): number {
  const value = raw[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    fail(index, `„${key}“ muss eine ganze Zahl ab 0 sein.`);
  }
  return value;
}

function readProduction(raw: Raw, index: number): ProductionData {
  const result: ProductionData = {};
  if (raw.weightGrams !== undefined) {
    if (typeof raw.weightGrams !== 'number' || !(raw.weightGrams > 0)) {
      fail(index, '„weightGrams“ muss eine Zahl größer als 0 sein.');
    }
    result.weightGrams = raw.weightGrams;
  }
  if (raw.costCents !== undefined) result.costCents = readCount(raw, 'costCents', index);
  if (raw.moldCount !== undefined) result.moldCount = readCount(raw, 'moldCount', index);
  if (raw.wick !== undefined) {
    if (!WICKS.includes(raw.wick as Wick)) fail(index, 'ungültiger Docht.');
    result.wick = raw.wick as Wick;
  }
  return result;
}

function readNode(raw: unknown, index: number): InventoryNode {
  if (!isObject(raw)) fail(index, 'kein Objekt.');
  const node = readKnownFields(raw, index);
  const unknown = unknownFields({ ...raw, type: node.type }).map((key) => [key, raw[key]]);
  return { ...Object.fromEntries(unknown), ...node };
}

function readKnownFields(raw: Raw, index: number): InventoryNode {
  const base = {
    id: readString(raw, 'id', index),
    sortIndex: typeof raw.sortIndex === 'number' ? raw.sortIndex : 0,
    updatedAt: readString(raw, 'updatedAt', index),
    ...(raw.deleted === true ? { deleted: true } : {}),
  };

  switch (raw.type) {
    case 'price':
      if (raw.parentId !== null) fail(index, 'Preis-Kategorien müssen auf oberster Ebene liegen.');
      return { ...base, type: 'price', parentId: null, priceCents: readCount(raw, 'priceCents', index) };

    case 'category':
      return {
        ...base,
        type: 'category',
        parentId: readString(raw, 'parentId', index),
        name: readString(raw, 'name', index),
      };

    case 'item': {
      if (raw.size !== undefined && !SIZES.includes(raw.size as Size)) fail(index, 'ungültige Größe.');
      if (typeof raw.discontinued !== 'boolean') fail(index, '„discontinued“ muss true/false sein.');
      if (raw.imageFileId !== undefined && typeof raw.imageFileId !== 'string') {
        fail(index, '„imageFileId“ muss Text sein.');
      }
      if (raw.notes !== undefined && typeof raw.notes !== 'string') fail(index, '„notes“ muss Text sein.');
      return {
        ...base,
        type: 'item',
        parentId: readString(raw, 'parentId', index),
        name: readString(raw, 'name', index),
        target: readCount(raw, 'target', index),
        actual: readCount(raw, 'actual', index),
        discontinued: raw.discontinued,
        ...(raw.size !== undefined ? { size: raw.size as Size } : {}),
        ...(raw.imageFileId !== undefined ? { imageFileId: raw.imageFileId as string } : {}),
        ...readProduction(raw, index),
        ...(raw.notes ? { notes: raw.notes as string } : {}),
      };
    }

    default:
      fail(index, `unbekannter Typ „${String(raw.type)}“.`);
  }
}

/** Liest und prüft eine Backup-Datei. Wirft einen DomainError mit verständlicher Meldung. */
export function parseBackup(text: string): InventoryFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new DomainError('Die Datei ist keine gültige JSON-Datei.');
  }
  return parseInventoryData(data);
}

/** Prüft bereits eingelesene Daten (Backup-Datei oder Antwort des Sync-Scripts). */
export function parseInventoryData(data: unknown): InventoryFile {
  if (!isObject(data) || !Array.isArray(data.nodes)) {
    throw new DomainError('Die Datei ist kein KerzenInventar-Backup.');
  }
  if (data.schemaVersion !== SCHEMA_VERSION) {
    throw new DomainError(
      `Die Datei hat das Format ${String(data.schemaVersion)}, diese App-Version kennt nur Format ${SCHEMA_VERSION}. ` +
        'Bitte die App aktualisieren.',
    );
  }

  const nodes = data.nodes.map(readNode);
  const ids = new Set<string>();
  nodes.forEach((node, i) => {
    if (ids.has(node.id)) fail(i, `doppelte ID ${node.id}.`);
    ids.add(node.id);
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    ...(typeof data.exportedAt === 'string' ? { exportedAt: data.exportedAt } : {}),
    nodes,
  };
}

/** Kennzahlen für die Bestätigung vor dem Import */
export function describeNodes(nodes: readonly InventoryNode[]): {
  prices: number;
  categories: number;
  items: number;
} {
  const active = nodes.filter((n) => !n.deleted);
  return {
    prices: active.filter((n) => n.type === 'price').length,
    categories: active.filter((n) => n.type === 'category').length,
    items: active.filter((n) => n.type === 'item').length,
  };
}
