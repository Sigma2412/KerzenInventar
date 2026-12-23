<script lang="ts">
  import { onMount } from 'svelte';
  import SyncStatus from '../ui/common/SyncStatus.svelte';
  import UpdateBanner from '../ui/common/UpdateBanner.svelte';
  import TreeView from '../ui/tree/TreeView.svelte';
  import DialogHost from '../ui/dialogs/DialogHost.svelte';
  import { isContainer } from '../domain/model';
  import { inventory } from './inventory.svelte';
  import { sync } from './sync.svelte';
  import { ui } from './ui.svelte';

  onMount(() => {
    void inventory.load().then(() => sync.load());
  });

  function expandAll() {
    ui.expand(...[...inventory.index.byId.values()].filter(isContainer).map((n) => n.id));
  }

  // Änderungen kurz nach der letzten Eingabe automatisch synchronisieren
  $effect(() => {
    void inventory.nodes;
    if (!sync.settings || !inventory.hasChanges) return;
    const timer = setTimeout(() => void sync.run(), 3000);
    return () => clearTimeout(timer);
  });

  // Bei geöffneter App regelmäßig Änderungen der anderen holen und Fehlgeschlagenes wiederholen
  $effect(() => {
    if (!sync.settings) return;
    const timer = setInterval(refresh, 2 * 60_000);
    return () => clearInterval(timer);
  });

  // Beim Zurückkehren in die App oder ins Netz den aktuellen Stand holen
  function refresh() {
    if (document.visibilityState === 'visible') void sync.run();
  }
</script>

<svelte:window ononline={refresh} />
<svelte:document onvisibilitychange={refresh} />

<header class="app-header">
  <h1>KerzenInventar <span class="beta">Beta</span></h1>
  <div class="header-actions">
    <SyncStatus />
    <button class="menu-button" aria-label="Menü" onclick={() => ui.open({ kind: 'app-menu' })}>⋮</button>
  </div>
</header>

<main class="app-main">
  {#if inventory.errorMessage}
    <p class="form-error" role="alert">
      {inventory.errorMessage}
      <button class="dismiss" onclick={() => (inventory.errorMessage = null)}>OK</button>
    </p>
  {/if}

  {#if inventory.status === 'loading'}
    <p class="loading">Lade Inventar …</p>
  {:else if inventory.status === 'ready'}
    {#if inventory.index.byId.size > 0}
      <div class="toolbar">
        <label class="checkbox toggle">
          <input
            type="checkbox"
            checked={ui.showDiscontinued}
            onchange={(e) => ui.setShowDiscontinued(e.currentTarget.checked)}
          />
          Ausgelistete anzeigen
        </label>
        <button class="btn btn-primary small" onclick={() => ui.open({ kind: 'price-form' })}>
          + Preis
        </button>
        <button class="btn small" onclick={expandAll}>Alle aufklappen</button>
        <button class="btn small" onclick={() => ui.collapseAll()}>Alle einklappen</button>
      </div>
    {/if}
    <TreeView />
  {/if}
</main>

<DialogHost />
<UpdateBanner />

<style>
  .app-header {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: calc(env(safe-area-inset-top) + 0.75rem) 1rem 0.75rem;
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .menu-button {
    width: 2.75rem;
    height: 2.75rem;
    margin-right: -0.5rem;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    font-size: 1.4rem;
    cursor: pointer;
  }

  .menu-button:hover {
    background: rgb(255 255 255 / 0.12);
  }

  h1 {
    margin: 0;
    font-size: 1.2rem;
    font-weight: 600;
  }

  .beta {
    margin-left: 0.15rem;
    padding: 0.1rem 0.4rem;
    border: 1px solid currentColor;
    border-radius: 6px;
    font-size: 0.65rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    vertical-align: middle;
    white-space: nowrap;
  }

  .app-main {
    max-width: 48rem;
    margin: 0 auto;
    padding: 0.75rem;
    padding-bottom: calc(env(safe-area-inset-bottom) + 5rem);
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .toggle {
    flex: 1 1 auto;
    font-size: 0.9rem;
  }

  .small {
    min-height: 2.5rem;
    padding: 0.3rem 0.8rem;
    font-size: 0.9rem;
  }

  @media (max-width: 26rem) {
    .app-header {
      gap: 0.5rem;
    }

    h1 {
      font-size: 1.05rem;
    }

    .toolbar .small:not(.btn-primary) {
      flex: 1 1 auto;
    }
  }

  .loading {
    text-align: center;
    color: var(--color-text-muted);
  }

  .form-error {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .dismiss {
    border: none;
    background: transparent;
    font-weight: 600;
    cursor: pointer;
  }
</style>
