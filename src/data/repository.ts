import type { InventoryNode } from '../domain/model';
import type { SyncSettings } from '../sync/scriptClient';
import { getDb } from './db';

export async function loadNodes(): Promise<InventoryNode[]> {
  const db = await getDb();
  return db.getAll('nodes');
}

export async function saveNodes(nodes: readonly InventoryNode[]): Promise<void> {
  if (nodes.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('nodes', 'readwrite');
  await Promise.all([...nodes.map((n) => tx.store.put(n)), tx.done]);
}

/**
 * Ersetzt den gesamten lokalen Stand in einer Transaktion. Nach einem Sync wird die neue Basis
 * (zuletzt synchronisierter Stand) mitgespeichert, damit beides immer zusammenpasst.
 */
export async function replaceNodes(
  nodes: readonly InventoryNode[],
  base?: readonly InventoryNode[],
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['nodes', 'meta'], 'readwrite');
  const store = tx.objectStore('nodes');
  await Promise.all([
    store.clear(),
    ...nodes.map((n) => store.put(n)),
    ...(base ? [tx.objectStore('meta').put(base, 'syncBase')] : []),
    tx.done,
  ]);
}

export async function loadBase(): Promise<InventoryNode[]> {
  const db = await getDb();
  return ((await db.get('meta', 'syncBase')) as InventoryNode[] | undefined) ?? [];
}

export async function saveBase(base: readonly InventoryNode[]): Promise<void> {
  const db = await getDb();
  await db.put('meta', base, 'syncBase');
}

/** Zugangsdaten für den Sync; bleiben auf dem Gerät und sind nicht Teil von Backups */
export async function loadSyncSettings(): Promise<SyncSettings | null> {
  const db = await getDb();
  return ((await db.get('meta', 'syncSettings')) as SyncSettings | undefined) ?? null;
}

export async function saveSyncSettings(settings: SyncSettings | null): Promise<void> {
  const db = await getDb();
  await db.put('meta', settings, 'syncSettings');
}

export async function loadLastSync(): Promise<string | null> {
  const db = await getDb();
  return ((await db.get('meta', 'lastSync')) as string | undefined) ?? null;
}

export async function saveLastSync(time: string | null): Promise<void> {
  const db = await getDb();
  await db.put('meta', time, 'lastSync');
}

/**
 * Bittet den Browser, die Daten dauerhaft zu speichern (nicht bei Speicherknappheit zu löschen).
 * Wird nicht von allen Browsern unterstützt; Fehler werden ignoriert.
 */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // ohne dauerhafte Speicherung funktioniert die App trotzdem
  }
}
