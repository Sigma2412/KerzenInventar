import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { InventoryNode } from '../domain/model';

export interface StoredImage {
  id: string;
  /** JPEG-Daten; als ArrayBuffer, weil das in allen Browsern zuverlässig gespeichert wird */
  full: ArrayBuffer;
  thumb: ArrayBuffer;
  savedAt: number;
  pending?: 1;
}

interface InventoryDB extends DBSchema {
  /** aktueller lokaler Stand aller Knoten (inkl. Grabsteine) */
  nodes: {
    key: string;
    value: InventoryNode;
  };
  /** Fotos samt Vorschaubild; `pending` ist nur gesetzt, wenn das Foto nicht in Drive liegt */
  images: {
    key: string;
    value: StoredImage;
    indexes: { pending: number };
  };
  /** sonstige Daten, z. B. später der zuletzt synchronisierte Stand */
  meta: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'kerzen-inventar';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<InventoryDB>> | undefined;

export function getDb(): Promise<IDBPDatabase<InventoryDB>> {
  dbPromise ??= openDB<InventoryDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('nodes', { keyPath: 'id' });
        db.createObjectStore('meta');
      }
      if (oldVersion < 2) {
        db.createObjectStore('images', { keyPath: 'id' }).createIndex('pending', 'pending');
      }
    },
  });
  return dbPromise;
}
