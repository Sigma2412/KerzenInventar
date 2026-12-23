<script lang="ts">
  import { untrack } from 'svelte';
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import { formatPrice, nodeLabel, parsePrice } from '../../domain/format';
  import {
    createCategory,
    createPriceCategory,
    getChildren,
    getPath,
    moveBlockedReason,
    moveNode,
    priceOf,
  } from '../../domain/tree';
  import { errorMessage } from './errors';

  let { id }: { id: string } = $props();

  const node = $derived(inventory.index.byId.get(id));
  const label = $derived(node ? nodeLabel(node) : '');

  /** aktuell angezeigte Ebene; null = oberste Ebene (Preise). Start: wo der Eintrag gerade liegt */
  let currentId = $state<string | null>(untrack(() => inventory.index.byId.get(id)?.parentId ?? null));

  const path = $derived(currentId ? getPath(inventory.index, currentId) : []);
  const options = $derived(
    getChildren(inventory.index, currentId).filter((n) => n.type !== 'item' && n.id !== id),
  );
  const blockedReason = $derived(
    // Der Eintrag kann währenddessen durch einen Sync gelöscht worden sein
    node ? moveBlockedReason(inventory.index, id, currentId) : 'Der Eintrag wurde inzwischen gelöscht.',
  );

  const oldPrice = $derived(priceOf(inventory.index, id));
  const newPrice = $derived(currentId ? priceOf(inventory.index, currentId) : undefined);

  let newName = $state('');
  let creating = $state(false);
  let error = $state<string | null>(null);

  function goTo(targetId: string | null) {
    currentId = targetId;
    creating = false;
    newName = '';
    error = null;
  }

  async function createHere(event: SubmitEvent) {
    event.preventDefault();
    try {
      let created;
      if (currentId === null) {
        const cents = parsePrice(newName);
        if (cents === null) {
          error = 'Bitte einen Preis wie 2,50 eingeben.';
          return;
        }
        created = createPriceCategory(inventory.index, cents);
      } else {
        created = createCategory(inventory.index, currentId, newName);
      }
      await inventory.commit([created]);
      goTo(created.id);
    } catch (e) {
      error = errorMessage(e);
    }
  }

  async function moveHere() {
    if (currentId === null) return;
    try {
      const target = currentId;
      await inventory.commit([moveNode(inventory.index, id, target)]);
      ui.expand(...getPath(inventory.index, target).map((n) => n.id));
      ui.close();
    } catch (e) {
      error = errorMessage(e);
    }
  }
</script>

<Modal title={`„${label}“ verschieben`} onclose={() => ui.close()}>
  <nav class="breadcrumb" aria-label="Aktuelle Ebene">
    <button class={{ current: currentId === null }} onclick={() => goTo(null)}>Übersicht</button>
    {#each path as step (step.id)}
      <span aria-hidden="true">›</span>
      <button class={{ current: step.id === currentId }} onclick={() => goTo(step.id)}>
        {nodeLabel(step)}
      </button>
    {/each}
  </nav>

  <ul class="options">
    {#each options as option (option.id)}
      <li>
        <button class="option" onclick={() => goTo(option.id)}>
          <span>{option.type === 'price' ? '💶' : '📁'} {nodeLabel(option)}</span>
          <span aria-hidden="true">›</span>
        </button>
      </li>
    {:else}
      <li class="no-options">Keine Unterkategorien</li>
    {/each}
  </ul>

  {#if creating}
    <form class="create" onsubmit={createHere}>
      <label class="field">
        <span>{currentId === null ? 'Neuer Preis in €' : 'Name der neuen Unterkategorie'}</span>
        <!-- svelte-ignore a11y_autofocus -->
        <input
          bind:value={newName}
          inputmode={currentId === null ? 'decimal' : 'text'}
          autocomplete="off"
          autofocus
          required
        />
      </label>
      <div class="form-actions">
        <button type="button" class="btn" onclick={() => (creating = false)}>Abbrechen</button>
        <button type="submit" class="btn">Anlegen</button>
      </div>
    </form>
  {:else}
    <button class="btn new" onclick={() => (creating = true)}>
      + {currentId === null ? 'Neue Preis-Kategorie' : 'Neue Unterkategorie hier'}
    </button>
  {/if}

  {#if !blockedReason && oldPrice !== newPrice && newPrice !== undefined && oldPrice !== undefined}
    <p class="form-info">
      Der Preis ändert sich von {formatPrice(oldPrice)} auf <strong>{formatPrice(newPrice)}</strong>.
    </p>
  {/if}
  {#if blockedReason && currentId !== null}
    <p class="hint">{blockedReason}</p>
  {/if}
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}

  <div class="form-actions">
    <button class="btn" onclick={() => ui.close()}>Abbrechen</button>
    <button class="btn btn-primary" disabled={blockedReason !== null} onclick={moveHere}>
      Hierher verschieben
    </button>
  </div>
</Modal>

<style>
  .breadcrumb {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem;
    margin-bottom: 0.75rem;
    color: var(--color-text-muted);
  }

  .breadcrumb button {
    padding: 0.25rem 0.5rem;
    border: none;
    border-radius: 6px;
    background: #f6efe5;
    color: var(--color-text);
    cursor: pointer;
  }

  .breadcrumb button.current {
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  .options {
    margin: 0 0 0.75rem;
    padding: 0;
    list-style: none;
    border: 1px solid var(--color-border);
    border-radius: 10px;
    overflow: hidden;
  }

  .options li + li {
    border-top: 1px solid var(--color-border);
  }

  .option {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    min-height: 3rem;
    padding: 0.5rem 0.75rem;
    border: none;
    background: transparent;
    color: var(--color-text);
    text-align: left;
    cursor: pointer;
  }

  .option:hover {
    background: rgb(0 0 0 / 0.04);
  }

  .no-options {
    padding: 0.75rem;
    color: var(--color-text-muted);
    font-size: 0.9rem;
  }

  .create {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .new {
    width: 100%;
    margin-bottom: 0.75rem;
    border-style: dashed;
  }

  .hint {
    margin: 0 0 0.5rem;
    font-size: 0.9rem;
    color: var(--color-text-muted);
  }

  .form-info,
  .form-error {
    margin-bottom: 0.5rem;
  }
</style>
