import type { InventoryNode } from '../domain/model';
import { buildIndex, computeSummaries } from '../domain/tree';
import {
  loadNodes,
  replaceNodes,
  requestPersistentStorage,
  saveNodes,
} from '../data/repository';

/**
 * Zentraler Zustand des Inventars.
 * Änderungen werden in der Domain-Schicht berechnet (src/domain/tree.ts) und hier über
 * `commit` übernommen und gespeichert.
 */
class InventoryStore {
  /** alle Knoten inkl. Grabsteine; wird immer als Ganzes ersetzt */
  nodes = $state.raw<InventoryNode[]>([]);
  status = $state<'loading' | 'ready' | 'error'>('loading');
  errorMessage = $state<string | null>(null);

  index = $derived(buildIndex(this.nodes));
  summaries = $derived(computeSummaries(this.index));

  async load(): Promise<void> {
    try {
      this.nodes = await loadNodes();
      this.status = 'ready';
      void requestPersistentStorage();
    } catch (e) {
      this.status = 'error';
      this.errorMessage = `Daten konnten nicht geladen werden: ${String(e)}`;
    }
  }

  /** Übernimmt geänderte Knoten in den Zustand und speichert sie lokal. */
  async commit(changed: readonly InventoryNode[]): Promise<void> {
    const byId = new Map(this.nodes.map((n) => [n.id, n]));
    for (const node of changed) byId.set(node.id, node);
    this.nodes = [...byId.values()];
    try {
      await saveNodes(changed);
    } catch (e) {
      this.errorMessage = `Änderung konnte nicht gespeichert werden: ${String(e)}`;
    }
  }

  /** Ersetzt den kompletten Stand (Backup-Import). Wirft bei Speicherfehlern, damit der Dialog sie anzeigt. */
  async replaceAll(nodes: readonly InventoryNode[]): Promise<void> {
    await replaceNodes(nodes);
    this.nodes = [...nodes];
  }
}

export const inventory = new InventoryStore();
