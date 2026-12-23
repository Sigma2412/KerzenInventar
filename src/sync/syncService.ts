import { mergeInventories, sameInventory, type Conflict, type Resolutions } from '../domain/merge';
import type { InventoryNode } from '../domain/model';
import { SyncError, type SyncClient } from './scriptClient';

export type SyncOutcome =
  /** `remote`: Stand der anderen Geräte vor dem Zusammenführen */
  | { kind: 'synced'; nodes: InventoryNode[]; remote: InventoryNode[] }
  | { kind: 'conflicts'; conflicts: Conflict[]; remote: InventoryNode[] };

const MAX_ATTEMPTS = 4;

/**
 * Ein Sync-Durchlauf: holen, zusammenführen, hochladen. Hat ein anderes Gerät zwischendurch
 * geschrieben, wird mit dessen Stand neu zusammengeführt. Bei Konflikten wird nichts hochgeladen.
 */
export async function synchronize(
  client: SyncClient,
  base: readonly InventoryNode[],
  local: readonly InventoryNode[],
  resolutions: Resolutions = new Map(),
): Promise<SyncOutcome> {
  let remote = await client.pull();
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { nodes, conflicts } = mergeInventories(base, local, remote.nodes, resolutions);
    if (conflicts.length > 0) return { kind: 'conflicts', conflicts, remote: remote.nodes };
    if (sameInventory(nodes, remote.nodes)) return { kind: 'synced', nodes, remote: remote.nodes };

    const result = await client.push(remote.revision, nodes);
    if (result.ok) return { kind: 'synced', nodes, remote: remote.nodes };
    remote = result.current;
  }
  throw new SyncError('Ein anderes Gerät ändert gerade laufend Daten. Bitte gleich noch einmal versuchen.');
}
