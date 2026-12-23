import { SvelteSet } from 'svelte/reactivity';
import type { SortMode } from '../domain/filter';

/** Welcher Dialog gerade offen ist */
export type DialogState =
  /** `addOnly`: nur die Aktionen zum Anlegen zeigen */
  | { kind: 'actions'; id: string; addOnly?: boolean }
  | { kind: 'price-form'; editId?: string }
  | { kind: 'category-form'; parentId?: string; editId?: string }
  | { kind: 'item-form'; parentId?: string; editId?: string }
  | { kind: 'move'; id: string }
  | { kind: 'delete'; id: string }
  | { kind: 'app-menu' }
  | { kind: 'shortages' }
  | { kind: 'backup-export' }
  | { kind: 'backup-import' }
  | { kind: 'sync' }
  | { kind: 'conflicts' };

const EXPANDED_KEY = 'kerzen-inventar:expanded';
const SHOW_DISCONTINUED_KEY = 'kerzen-inventar:showDiscontinued';

const SORT_KEY = 'kerzen-inventar:sort';

function readJson<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : (JSON.parse(value) as T);
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // reine Komfortfunktion, Fehler ignorieren
  }
}

/** Zustand der Oberfläche (nicht Teil der Inventardaten, wird nicht synchronisiert) */
class UiState {
  dialog = $state<DialogState | null>(null);
  showDiscontinued = $state(readJson(SHOW_DISCONTINUED_KEY, false));
  sort = $state(readJson<SortMode>(SORT_KEY, 'name'));
  expanded = new SvelteSet<string>(readJson<string[]>(EXPANDED_KEY, []));

  open(dialog: DialogState): void {
    this.dialog = dialog;
  }

  close(): void {
    this.dialog = null;
  }

  isExpanded(id: string): boolean {
    return this.expanded.has(id);
  }

  toggleExpanded(id: string): void {
    if (this.expanded.has(id)) this.expanded.delete(id);
    else this.expanded.add(id);
    writeJson(EXPANDED_KEY, [...this.expanded]);
  }

  /** Klappt die angegebenen Knoten auf (z. B. den Pfad zu einem neuen Eintrag) */
  expand(...ids: string[]): void {
    for (const id of ids) this.expanded.add(id);
    writeJson(EXPANDED_KEY, [...this.expanded]);
  }

  collapseAll(): void {
    this.expanded.clear();
    writeJson(EXPANDED_KEY, []);
  }

  setSort(value: SortMode): void {
    this.sort = value;
    writeJson(SORT_KEY, value);
  }

  setShowDiscontinued(value: boolean): void {
    this.showDiscontinued = value;
    writeJson(SHOW_DISCONTINUED_KEY, value);
  }
}

export const ui = new UiState();
