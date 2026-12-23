<script lang="ts">
  import { untrack } from 'svelte';
  import { ui } from '../../app/ui.svelte';
  import { view } from '../../app/view.svelte';
  import type { SortMode, StockFilter } from '../../domain/filter';

  const STOCK: Record<StockFilter, string> = {
    all: 'Alle Items',
    missing: 'Es fehlt etwas',
    empty: 'Nichts vorhanden',
    complete: 'Vollständig',
  };
  const SORT: Record<SortMode, string> = {
    name: 'Name',
    size: 'Größe',
    missing: 'Fehlmenge',
  };

  let searchInput: HTMLInputElement;
  let text = $state(view.query);
  let showOptions = $state(view.stock !== 'all');

  function clearSearch() {
    text = '';
    view.setQuery('');
    searchInput.focus();
  }

  // Erst nach einer kurzen Tipp-Pause suchen, damit die Eingabe flüssig bleibt
  $effect(() => {
    const query = text;
    if (query === untrack(() => view.query)) return;
    const timer = setTimeout(() => view.setQuery(query), 150);
    return () => clearTimeout(timer);
  });

  // Die Suche kann auch von außen zurückgesetzt werden, z. B. nach dem Anlegen eines Eintrags
  $effect(() => {
    text = view.query;
  });
</script>

<div class="toolbar">
  <div class="line">
    <div class="search-box">
      <input
        class="search"
        type="search"
        placeholder="Suchen"
        aria-label="Suchen"
        autocomplete="off"
        enterkeyhint="search"
        bind:this={searchInput}
        bind:value={text}
        onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      {#if text}
        <button class="clear" aria-label="Suche leeren" onclick={clearSearch}>✕</button>
      {/if}
    </div>
    <button
      class={['btn small', { on: view.stock !== 'all' || ui.sort !== 'name' }]}
      aria-expanded={showOptions}
      onclick={() => (showOptions = !showOptions)}
    >
      Filter
    </button>
    <button class="btn btn-primary small" onclick={() => ui.open({ kind: 'price-form' })}>+ Preis</button>
  </div>

  {#if showOptions}
    <div class="options">
      <label class="field">
        <span>Bestand</span>
        <select
          value={view.stock}
          onchange={(e) => view.setStock(e.currentTarget.value as StockFilter)}
        >
          {#each Object.entries(STOCK) as [value, label] (value)}<option {value}>{label}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>Sortieren nach</span>
        <select value={ui.sort} onchange={(e) => ui.setSort(e.currentTarget.value as SortMode)}>
          {#each Object.entries(SORT) as [value, label] (value)}<option {value}>{label}</option>{/each}
        </select>
      </label>
      <label class="checkbox">
        <input
          type="checkbox"
          checked={ui.showDiscontinued}
          onchange={(e) => ui.setShowDiscontinued(e.currentTarget.checked)}
        />
        Ausgelistete anzeigen
      </label>
    </div>
  {/if}

  {#if view.result}
    <div class="line result">
      <span role="status">
        {view.result.items}
        {view.result.items === 1 ? 'Item' : 'Items'} gefunden
        {#if view.result.hiddenDiscontinued > 0}
          (+ {view.result.hiddenDiscontinued} ausgelistet)
        {/if}
      </span>
      <button class="btn small" onclick={() => view.reset()}>Zurücksetzen</button>
    </div>
  {/if}

  <div class="line fold">
    <button class="btn small" onclick={() => view.expandAll()}>Alle aufklappen</button>
    <button class="btn small" onclick={() => view.collapseAll()}>Alle einklappen</button>
  </div>
</div>

<style>
  .toolbar {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .line {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .search-box {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  .clear {
    position: absolute;
    top: 0;
    right: 0;
    width: 2.5rem;
    height: 100%;
    border: none;
    border-radius: 10px;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  /* Manche Browser zeigen ein eigenes X, andere keines: überall nur unseres */
  .search::-webkit-search-cancel-button {
    display: none;
  }

  .search {
    width: 100%;
    min-height: 2.5rem;
    padding: 0.3rem 2.5rem 0.3rem 0.75rem;
    border: 1px solid var(--color-border);
    border-radius: 10px;
    background: #fff;
    color: var(--color-text);
    /* verhindert das automatische Zoomen unter iOS */
    font-size: max(16px, 1rem);
  }

  .search:focus {
    outline: 2px solid var(--color-primary);
    outline-offset: 1px;
  }

  .small {
    min-height: 2.5rem;
    padding: 0.3rem 0.8rem;
    font-size: 0.9rem;
    white-space: nowrap;
  }

  .on {
    border-color: var(--color-primary);
    background: #f6efe5;
    font-weight: 600;
  }

  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.25rem 0.75rem;
    padding: 0.75rem 0.75rem 0.25rem;
    border: 1px solid var(--color-border);
    border-radius: 10px;
    background: var(--color-surface);
  }

  .options .checkbox {
    grid-column: 1 / -1;
    font-size: 0.9rem;
  }

  .result {
    justify-content: space-between;
    font-size: 0.9rem;
  }

  .fold .btn {
    flex: 1 1 auto;
  }
</style>
