import { SvelteSet } from 'svelte/reactivity';
import {
  filterTree,
  isFilterActive,
  sortNodes,
  type FilterResult,
  type StockFilter,
} from '../domain/filter';
import { isContainer, type InventoryNode } from '../domain/model';
import { getChildren } from '../domain/tree';
import { inventory } from './inventory.svelte';
import { ui } from './ui.svelte';

/** Was der Baum gerade zeigt: Suche, Bestandsfilter, Sortierung und aufgeklappte Kategorien */
class ViewState {
  query = $state('');
  stock = $state<StockFilter>('all');
  /** Während einer Suche ist alles aufgeklappt, außer was hier steht */
  #collapsed = new SvelteSet<string>();

  active = $derived(isFilterActive({ query: this.query, stock: this.stock }));
  result = $derived.by((): FilterResult | null =>
    this.active
      ? filterTree(inventory.index, {
          query: this.query,
          stock: this.stock,
          showDiscontinued: ui.showDiscontinued,
        })
      : null,
  );

  setQuery(query: string): void {
    this.query = query;
    this.#collapsed.clear();
  }

  setStock(stock: StockFilter): void {
    this.stock = stock;
    this.#collapsed.clear();
  }

  reset(): void {
    this.setQuery('');
    this.stock = 'all';
  }

  /** sichtbare Einträge einer Ebene in der gewählten Reihenfolge */
  children(parentId: string | null): InventoryNode[] {
    const result = this.result;
    const nodes = getChildren(inventory.index, parentId).filter((n) =>
      result ? result.visible.has(n.id) : n.type !== 'item' || !n.discontinued || ui.showDiscontinued,
    );
    return sortNodes(nodes, ui.sort);
  }

  isExpanded(id: string): boolean {
    return this.active ? !this.#collapsed.has(id) : ui.isExpanded(id);
  }

  toggle(id: string): void {
    if (!this.active) ui.toggleExpanded(id);
    else if (!this.#collapsed.delete(id)) this.#collapsed.add(id);
  }

  expandAll(): void {
    if (this.active) this.#collapsed.clear();
    else ui.expand(...this.#containerIds());
  }

  collapseAll(): void {
    if (!this.active) ui.collapseAll();
    else for (const id of this.#containerIds()) this.#collapsed.add(id);
  }

  #containerIds(): string[] {
    return [...inventory.index.byId.values()].filter(isContainer).map((n) => n.id);
  }
}

export const view = new ViewState();
