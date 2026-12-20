import type { InventoryNode } from '../domain/model';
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

/** Ersetzt den gesamten lokalen Stand (z. B. beim Import eines Backups) in einer Transaktion. */
export async function replaceNodes(nodes: readonly InventoryNode[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('nodes', 'readwrite');
  await tx.store.clear();
  await Promise.all([...nodes.map((n) => tx.store.put(n)), tx.done]);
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
