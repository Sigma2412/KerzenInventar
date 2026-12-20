import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { InventoryNode } from '../domain/model';

interface InventoryDB extends DBSchema {
  /** aktueller lokaler Stand aller Knoten (inkl. Grabsteine) */
  nodes: {
    key: string;
    value: InventoryNode;
  };
  /** sonstige Daten, z. B. später der zuletzt synchronisierte Stand */
  meta: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'kerzen-inventar';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<InventoryDB>> | undefined;

export function getDb(): Promise<IDBPDatabase<InventoryDB>> {
  dbPromise ??= openDB<InventoryDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      db.createObjectStore('nodes', { keyPath: 'id' });
      db.createObjectStore('meta');
    },
  });
  return dbPromise;
}
