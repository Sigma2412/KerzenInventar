import type { InventoryNode } from '../domain/model';
import { mergeInventories, sameInventory } from '../domain/merge';
import { buildIndex, computeSummaries, timestamp } from '../domain/tree';
import {
  loadBase,
  loadNodes,
  replaceNodes,
  requestPersistentStorage,
  saveBase,
  saveNodes,
} from '../data/repository';

/** Hält mehrere offene Fenster der App auf demselben Stand */
const channel = new BroadcastChannel('kerzen-inventar');

/**
 * Zentraler Zustand des Inventars.
 * Änderungen werden in der Domain-Schicht berechnet (src/domain/tree.ts) und hier über
 * `commit` übernommen und gespeichert.
 */
class InventoryStore {
  /** alle Knoten inkl. Grabsteine; wird immer als Ganzes ersetzt */
  nodes = $state.raw<InventoryNode[]>([]);
  /** zuletzt synchronisierter Stand, Grundlage für den Drei-Wege-Merge */
  base = $state.raw<InventoryNode[]>([]);
  status = $state<'loading' | 'ready' | 'error'>('loading');
  errorMessage = $state<string | null>(null);

  index = $derived(buildIndex(this.nodes));
  summaries = $derived(computeSummaries(this.index));
  /** gibt es Änderungen, die noch nicht synchronisiert sind? */
  hasChanges = $derived(!sameInventory(this.nodes, this.base));

  async load(): Promise<void> {
    try {
      await this.#read();
      this.status = 'ready';
      channel.onmessage = () => void this.#read();
      void requestPersistentStorage();
    } catch (e) {
      this.status = 'error';
      this.errorMessage = `Daten konnten nicht geladen werden: ${String(e)}`;
    }
  }

  async #read(): Promise<void> {
    const [nodes, base] = await Promise.all([loadNodes(), loadBase()]);
    this.nodes = nodes;
    this.base = base;
  }

  /** Übernimmt geänderte Knoten in den Zustand und speichert sie lokal. */
  async commit(changed: readonly InventoryNode[]): Promise<void> {
    const byId = new Map(this.nodes.map((n) => [n.id, n]));
    for (const node of changed) byId.set(node.id, node);
    this.nodes = [...byId.values()];
    try {
      await saveNodes(changed);
      channel.postMessage('changed');
    } catch (e) {
      this.errorMessage = `Änderung konnte nicht gespeichert werden: ${String(e)}`;
    }
  }

  /**
   * Ersetzt den kompletten Stand (Backup-Import). Einträge, die im Backup fehlen, werden als
   * gelöscht markiert, damit der nächste Sync sie nicht wieder zurückholt.
   * Wirft bei Speicherfehlern, damit der Dialog sie anzeigt.
   */
  async replaceAll(nodes: readonly InventoryNode[]): Promise<void> {
    const ids = new Set(nodes.map((n) => n.id));
    const now = timestamp();
    const removed = this.nodes
      .filter((n) => !ids.has(n.id))
      .map((n) => (n.deleted ? n : { ...n, deleted: true, updatedAt: now }));
    const next = [...nodes, ...removed];
    await replaceNodes(next);
    this.nodes = next;
    channel.postMessage('changed');
  }

  /**
   * Übernimmt das Ergebnis eines Syncs. `snapshot` ist der Stand, mit dem der Sync gestartet
   * wurde: Was seitdem hier geändert wurde, bleibt erhalten und geht beim nächsten Sync mit.
   */
  async applySync(snapshot: InventoryNode[], synced: InventoryNode[]): Promise<void> {
    const nodes =
      this.nodes === snapshot ? synced : mergeInventories(snapshot, this.nodes, synced).nodes;
    this.nodes = nodes;
    this.base = synced;
    await replaceNodes(nodes, synced);
    channel.postMessage('changed');
  }

  /** Vergisst den letzten Sync-Stand (beim Verbinden mit einer anderen Tabelle) */
  async resetBase(): Promise<void> {
    this.base = [];
    await saveBase([]);
  }
}

export const inventory = new InventoryStore();
