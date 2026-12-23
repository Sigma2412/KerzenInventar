import { NODE_FIELDS, unknownFields, type InventoryNode } from './model';

/**
 * Drei-Wege-Merge wie in Git: Basis (zuletzt synchronisierter Stand), lokaler Stand und
 * Stand der anderen Geräte (remote).
 *
 * Die Funktion ist zustandslos: Offene Konflikte werden zurückgegeben, die Oberfläche sammelt
 * Entscheidungen und ruft den Merge damit erneut auf, bis keine Konflikte mehr übrig sind.
 */

export type Side = 'local' | 'remote';

/** Entscheidungen des Nutzers, Schlüssel = Conflict.key */
export type Resolutions = ReadonlyMap<string, Side>;

interface ConflictBase {
  /** Enthält auch die Werte beider Seiten: Ändert sich eine davon, gilt die Entscheidung nicht mehr. */
  key: string;
  id: string;
}

export type Conflict =
  /** dasselbe Feld wurde auf beiden Seiten unterschiedlich geändert */
  | (ConflictBase & { kind: 'field'; field: string; local: InventoryNode; remote: InventoryNode })
  /** auf einer Seite gelöscht, auf der anderen geändert */
  | (ConflictBase & { kind: 'delete'; deletedBy: Side; local: InventoryNode; remote: InventoryNode })
  /** Kategorie auf einer Seite gelöscht, auf der anderen kamen Einträge hinzu */
  | (ConflictBase & { kind: 'orphan'; deletedBy: Side; node: InventoryNode; children: InventoryNode[] })
  /** Kategorien wurden gegenseitig ineinander verschoben */
  | (ConflictBase & { kind: 'cycle'; nodes: InventoryNode[] });

export interface MergeResult {
  /** zusammengeführter Stand; bei offenen Konflikten vorläufig mit der lokalen Version */
  nodes: InventoryNode[];
  conflicts: Conflict[];
}

type NodeMap = Map<string, InventoryNode>;

function get(node: InventoryNode, field: string): unknown {
  return (node as unknown as Record<string, unknown>)[field];
}

/** Alle inhaltlichen Felder beider Versionen, auch solche aus neueren App-Versionen */
function fieldsOf(a: InventoryNode, b: InventoryNode = a): string[] {
  return [...new Set([...NODE_FIELDS[a.type], ...unknownFields(a), ...unknownFields(b)])];
}

/** Bekannte Felder sind einfache Werte; unbekannte könnten auch Listen oder Objekte sein */
function sameValue(a: unknown, b: unknown): boolean {
  return a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));
}

function toMap(nodes: readonly InventoryNode[]): NodeMap {
  return new Map(nodes.map((n) => [n.id, n]));
}

function later(a: string, b: string): string {
  return a > b ? a : b;
}

/** Gleicher Inhalt, ohne den Zeitstempel zu beachten */
export function sameContent(a: InventoryNode, b: InventoryNode): boolean {
  if (a.type !== b.type || !!a.deleted !== !!b.deleted) return false;
  return a.deleted === true || fieldsOf(a, b).every((f) => sameValue(get(a, f), get(b, f)));
}

/** true, wenn beide Stände inhaltlich gleich sind (Reihenfolge und Zeitstempel egal) */
export function sameInventory(a: readonly InventoryNode[], b: readonly InventoryNode[]): boolean {
  if (a.length !== b.length) return false;
  const other = toMap(b);
  return a.every((node) => {
    const match = other.get(node.id);
    return match !== undefined && sameContent(node, match);
  });
}

function mergeNode(
  base: InventoryNode | undefined,
  local: InventoryNode,
  remote: InventoryNode,
  resolutions: Resolutions,
  conflicts: Conflict[],
  kept: Set<string>,
): InventoryNode {
  const updatedAt = later(local.updatedAt, remote.updatedAt);
  if (local.type !== remote.type) return remote; // kommt bei UUIDs praktisch nicht vor

  if (!!local.deleted !== !!remote.deleted) {
    const deletedBy: Side = local.deleted ? 'local' : 'remote';
    const [gone, alive] = local.deleted ? [local, remote] : [remote, local];
    if (base?.deleted) return alive; // wiederhergestellt (z. B. durch Backup-Import)
    if (base && sameContent(base, alive)) return gone;

    const key = `delete:${local.id}:${deletedBy}:${JSON.stringify(fieldsOf(alive).map((f) => get(alive, f)))}`;
    const choice = resolutions.get(key);
    if (!choice) conflicts.push({ kind: 'delete', key, id: local.id, deletedBy, local, remote });
    const result = choice === 'remote' ? remote : local;
    if (choice && !result.deleted) kept.add(local.id);
    return { ...result, updatedAt };
  }
  if (local.deleted) return { ...local, updatedAt };

  const merged: Record<string, unknown> = { ...local, updatedAt };
  for (const field of fieldsOf(local, remote)) {
    const l = get(local, field);
    const r = get(remote, field);
    if (sameValue(l, r)) continue;
    let value: unknown;
    if (base && sameValue(get(base, field), l)) value = r;
    else if (base && sameValue(get(base, field), r)) value = l;
    else {
      const key = `field:${local.id}:${field}:${JSON.stringify([l ?? null, r ?? null])}`;
      const choice = resolutions.get(key);
      if (!choice) conflicts.push({ kind: 'field', key, id: local.id, field, local, remote });
      value = choice === 'remote' ? r : l;
    }
    if (value === undefined) delete merged[field];
    else merged[field] = value;
  }
  return merged as unknown as InventoryNode;
}

/**
 * Legt Preis-Kategorien mit gleichem Preis zusammen (z. B. wenn beide offline „2,50 €“ angelegt
 * haben). Die kleinste ID gewinnt, damit alle Geräte zum selben Ergebnis kommen.
 */
function mergeDuplicatePrices(map: NodeMap): boolean {
  const winners = new Map<number, string>();
  const active = [...map.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  let changed = false;
  for (const node of active) {
    if (node.type !== 'price' || node.deleted) continue;
    if (!winners.has(node.priceCents)) {
      winners.set(node.priceCents, node.id);
    } else {
      map.set(node.id, { ...node, deleted: true });
      changed = true;
    }
  }
  // Auch Einträge umhängen, die später noch unter der weggefallenen Kategorie angelegt wurden
  for (const node of active) {
    if (node.deleted || node.type === 'price') continue;
    const parent = map.get(node.parentId);
    if (parent?.type !== 'price' || !parent.deleted) continue;
    const winner = winners.get(parent.priceCents);
    if (winner) {
      map.set(node.id, { ...node, parentId: winner });
      changed = true;
    }
  }
  return changed;
}

function activeDescendants(map: NodeMap, id: string): InventoryNode[] {
  const result: InventoryNode[] = [];
  const seen = new Set([id]);
  const queue = [id];
  while (queue.length > 0) {
    const parentId = queue.pop()!;
    for (const node of map.values()) {
      if (node.parentId === parentId && !node.deleted && !seen.has(node.id)) {
        seen.add(node.id);
        result.push(node);
        queue.push(node.id);
      }
    }
  }
  return result;
}

/** Aktive Einträge in gelöschten Kategorien. Gibt true zurück, wenn etwas geändert wurde. */
function resolveOrphans(
  map: NodeMap,
  local: NodeMap,
  remote: NodeMap,
  resolutions: Resolutions,
  conflicts: Conflict[],
  kept: Set<string>,
): boolean {
  const parents = new Map<string, InventoryNode[]>();
  for (const node of map.values()) {
    if (node.deleted || node.parentId === null) continue;
    if (!map.get(node.parentId)?.deleted) continue;
    const list = parents.get(node.parentId);
    if (list) list.push(node);
    else parents.set(node.parentId, [node]);
  }

  let changed = false;
  for (const [id, children] of parents) {
    const localNode = local.get(id);
    const remoteNode = remote.get(id);
    const alive = [localNode, remoteNode].find((n) => n && !n.deleted);
    const restore = () => {
      const { deleted: _deleted, ...node } = alive ?? map.get(id)!;
      map.set(id, node as InventoryNode);
      kept.add(id);
      changed = true;
    };

    // Wer einen Inhalt behalten will, braucht auch die Kategorie darüber.
    if (!alive || children.some((c) => kept.has(c.id))) {
      restore();
      continue;
    }

    const deletedBy: Side = localNode?.deleted ? 'local' : 'remote';
    const key = `orphan:${id}:${deletedBy}:${children.map((c) => c.id).sort().join(',')}`;
    const choice = resolutions.get(key);
    if (!choice) {
      conflicts.push({ kind: 'orphan', key, id, deletedBy, node: alive, children });
    } else if (choice === deletedBy) {
      for (const node of activeDescendants(map, id)) map.set(node.id, { ...node, deleted: true });
      changed = true;
    } else {
      restore();
    }
  }
  return changed;
}

function findCycle(map: NodeMap): string[] | null {
  const safe = new Set<string>();
  for (const start of map.values()) {
    const path: string[] = [];
    let current: InventoryNode | undefined = start;
    while (current && !safe.has(current.id)) {
      const index = path.indexOf(current.id);
      if (index >= 0) return path.slice(index).sort();
      path.push(current.id);
      current = current.parentId === null ? undefined : map.get(current.parentId);
    }
    path.forEach((id) => safe.add(id));
  }
  return null;
}

/** Gegenseitig ineinander verschobene Kategorien. Gibt true zurück, wenn etwas geändert wurde. */
function resolveCycle(
  map: NodeMap,
  local: NodeMap,
  remote: NodeMap,
  resolutions: Resolutions,
  conflicts: Conflict[],
): boolean {
  const ids = findCycle(map);
  if (!ids) return false;
  const parentsOf = (side: NodeMap) => ids.map((id) => side.get(id)?.parentId ?? null);
  const key = `cycle:${JSON.stringify([ids, parentsOf(local), parentsOf(remote)])}`;
  const choice = resolutions.get(key);
  if (!choice) {
    conflicts.push({ kind: 'cycle', key, id: ids[0]!, nodes: ids.map((id) => map.get(id)!) });
    return false;
  }
  const source = choice === 'local' ? local : remote;
  for (const id of ids) {
    const node = map.get(id)!;
    const parentId = source.get(id)?.parentId;
    if (node.type !== 'price' && parentId) map.set(id, { ...node, parentId });
  }
  return true;
}

export function mergeInventories(
  base: readonly InventoryNode[],
  local: readonly InventoryNode[],
  remote: readonly InventoryNode[],
  resolutions: Resolutions = new Map(),
): MergeResult {
  const baseMap = toMap(base);
  const localMap = toMap(local);
  const remoteMap = toMap(remote);
  const conflicts: Conflict[] = [];
  const kept = new Set<string>();
  const map: NodeMap = new Map();

  for (const id of new Set([...localMap.keys(), ...remoteMap.keys()])) {
    const l = localMap.get(id);
    const r = remoteMap.get(id);
    // Fehlt ein Knoten auf einer Seite ganz, ist er auf der anderen neu. Löschungen sind immer
    // Grabsteine; so gehen auch bei einer versehentlich geleerten Tabelle keine Daten verloren.
    map.set(id, l && r ? mergeNode(baseMap.get(id), l, r, resolutions, conflicts, kept) : (l ?? r)!);
  }

  // Struktur erst prüfen, wenn die einzelnen Einträge feststehen
  if (conflicts.length === 0) {
    for (let round = 0; round < 50; round++) {
      conflicts.length = 0;
      const changed =
        mergeDuplicatePrices(map) ||
        resolveCycle(map, localMap, remoteMap, resolutions, conflicts) ||
        resolveOrphans(map, localMap, remoteMap, resolutions, conflicts, kept);
      if (!changed) break;
    }
  }
  return { nodes: [...map.values()], conflicts };
}
