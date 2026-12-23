<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Modal from '../common/Modal.svelte';
  import CountInput from './CountInput.svelte';
  import ImageInput, { type PreparedImage } from './ImageInput.svelte';
  import { images } from '../../app/images.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import { view } from '../../app/view.svelte';
  import {
    MAX_NOTES_LENGTH,
    SIZES,
    WICKS,
    type Item,
    type ItemData,
    type Size,
    type Wick,
  } from '../../domain/model';
  import {
    formatPrice,
    nodeLabel,
    parsePrice,
    parseWeight,
    priceToInput,
    weightToInput,
  } from '../../domain/format';
  import { createItem, getPath, priceOf, updateItem } from '../../domain/tree';
  import { errorMessage } from './errors';

  let { parentId, editId }: { parentId?: string; editId?: string } = $props();

  const existing = untrack(() => {
    const node = editId ? inventory.index.byId.get(editId) : undefined;
    return node?.type === 'item' ? node : undefined;
  });
  const targetParentId = untrack(() => existing?.parentId ?? parentId);

  const location = $derived(
    targetParentId ? getPath(inventory.index, targetParentId).map(nodeLabel).join(' › ') : '',
  );
  const price = $derived(targetParentId ? priceOf(inventory.index, targetParentId) : undefined);

  let name = $state(existing?.name ?? '');
  let size = $state<Size | ''>(existing?.size ?? '');
  let target = $state<number | null>(existing?.target ?? 0);
  let actual = $state<number | null>(existing?.actual ?? 0);
  let discontinued = $state(existing?.discontinued ?? false);
  let notes = $state(existing?.notes ?? '');
  let weight = $state(existing?.weightGrams === undefined ? '' : weightToInput(existing.weightGrams));
  let cost = $state(existing?.costCents === undefined ? '' : priceToInput(existing.costCents));
  let moldCount = $state<number | null>(existing?.moldCount ?? null);
  let wick = $state<Wick | ''>(existing?.wick ?? '');

  const TABS = { general: 'Allgemein', production: 'Herstellung' } as const;
  type Tab = keyof typeof TABS;
  let tab = $state<Tab>('general');
  let form: HTMLFormElement;

  let imageId = $state(existing?.imageFileId);
  let addedImage = $state.raw<PreparedImage | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);

  /**
   * Hat ein Sync das Item geändert, während das Formular offen war, gelten für alle hier nicht
   * bearbeiteten Felder die neuen Werte statt der beim Öffnen geladenen.
   */
  function keepSyncedChanges(data: ItemData, opened: Item) {
    const latest = inventory.index.byId.get(opened.id);
    if (latest?.type !== 'item') return;
    if (data.name === opened.name) data.name = latest.name;
    if (data.target === opened.target) data.target = latest.target;
    if (data.actual === opened.actual) data.actual = latest.actual;
    if (data.discontinued === opened.discontinued) data.discontinued = latest.discontinued;
    if (data.size === opened.size) data.size = latest.size;
    if ((data.notes ?? '') === (opened.notes ?? '')) data.notes = latest.notes;
    if (data.weightGrams === opened.weightGrams) data.weightGrams = latest.weightGrams;
    if (data.costCents === opened.costCents) data.costCents = latest.costCents;
    if (data.moldCount === opened.moldCount) data.moldCount = latest.moldCount;
    if (data.wick === opened.wick) data.wick = latest.wick;
    if (data.imageFileId === opened.imageFileId) data.imageFileId = latest.imageFileId;
  }

  /** Der Browser kann ein ungültiges Feld nur im sichtbaren Tab melden, daher erst dorthin wechseln */
  async function showInvalid(invalidTab: Tab) {
    if (tab === invalidTab) return;
    tab = invalidTab;
    await tick();
    form.reportValidity();
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    const weightGrams = weight.trim() ? parseWeight(weight) : undefined;
    const costCents = cost.trim() ? parsePrice(cost) : undefined;
    if (weightGrams === null || costCents === null) {
      tab = 'production';
      error =
        weightGrams === null
          ? 'Bitte ein Gewicht in Gramm wie 85 oder 12,5 eingeben.'
          : 'Bitte Kosten in Euro wie 1,20 eingeben.';
      return;
    }
    busy = true;
    const data: ItemData = {
      name,
      target: target ?? Number.NaN,
      actual: actual ?? Number.NaN,
      discontinued,
    };
    if (size) data.size = size;
    if (notes.trim()) data.notes = notes.trim();
    if (weightGrams !== undefined) data.weightGrams = weightGrams;
    if (costCents !== undefined) data.costCents = costCents;
    if (moldCount !== null) data.moldCount = moldCount;
    if (wick) data.wick = wick;
    try {
      if (addedImage) {
        imageId = await images.add(addedImage);
        addedImage = null; // bei einem erneuten Speichern nicht noch einmal ablegen
      }
      data.imageFileId = imageId;
      if (existing) {
        keepSyncedChanges(data, existing);
        await inventory.commit([updateItem(inventory.index, existing.id, data)]);
      } else {
        if (!targetParentId) return;
        await inventory.commit([createItem(inventory.index, targetParentId, data)]);
        view.reset(); // sonst wäre der neue Eintrag bei aktiver Suche evtl. unsichtbar
        ui.expand(...getPath(inventory.index, targetParentId).map((n) => n.id));
      }
      ui.close();
    } catch (e) {
      error = errorMessage(e);
    } finally {
      busy = false;
    }
  }
</script>

<Modal title={existing ? 'Item bearbeiten' : 'Neues Item'} onclose={() => ui.close()}>
  <form class="form" onsubmit={submit} bind:this={form}>
    <p class="form-info">
      In: {location}
      {#if price !== undefined}<br />Preis: <strong>{formatPrice(price)}</strong>{/if}
    </p>

    <div class="tabs" role="tablist">
      {#each Object.entries(TABS) as [key, title] (key)}
        <button
          type="button"
          role="tab"
          id={`tab-${key}`}
          aria-selected={tab === key}
          aria-controls={`panel-${key}`}
          onclick={() => (tab = key as Tab)}
        >
          {title}
        </button>
      {/each}
    </div>

    <div
      class="form"
      id="panel-general"
      role="tabpanel"
      aria-labelledby="tab-general"
      hidden={tab !== 'general'}
      oninvalidcapture={() => showInvalid('general')}
    >
      <label class="field">
        <span>Name</span>
        <!-- svelte-ignore a11y_autofocus -->
        <input bind:value={name} placeholder="z. B. Hase" autocomplete="off" autofocus={!existing} required />
      </label>

      <label class="field">
        <span>Größe (optional)</span>
        <select bind:value={size}>
          <option value="">– keine –</option>
          {#each SIZES as s (s)}
            <option value={s}>{s}</option>
          {/each}
        </select>
      </label>

      <div class="counts">
        <CountInput label="Soll" bind:value={target} />
        <CountInput label="Haben" bind:value={actual} />
      </div>

      <ImageInput bind:imageId bind:added={addedImage} bind:busy />

      <label class="field">
        <span>Notiz (optional)</span>
        <textarea bind:value={notes} rows="2" maxlength={MAX_NOTES_LENGTH}></textarea>
      </label>

      <label class="checkbox">
        <input type="checkbox" bind:checked={discontinued} />
        Aus dem Sortiment genommen
      </label>
    </div>

    <div
      class="form"
      id="panel-production"
      role="tabpanel"
      aria-labelledby="tab-production"
      hidden={tab !== 'production'}
      oninvalidcapture={() => showInvalid('production')}
    >
      <div class="counts">
        <label class="field">
          <span>Gewicht in g</span>
          <input bind:value={weight} inputmode="decimal" placeholder="z. B. 85" autocomplete="off" />
        </label>
        <label class="field">
          <span>Kosten in €</span>
          <input bind:value={cost} inputmode="decimal" placeholder="z. B. 1,20" autocomplete="off" />
        </label>
        <CountInput label="Anzahl Formen" bind:value={moldCount} />
        <label class="field">
          <span>Docht</span>
          <select bind:value={wick}>
            <option value="">– keine –</option>
            {#each WICKS as w (w)}
              <option value={w}>{w}</option>
            {/each}
          </select>
        </label>
      </div>
      <p class="form-info">Alle Angaben sind optional.</p>
    </div>

    {#if error}<p class="form-error" role="alert">{error}</p>{/if}

    <div class="form-actions">
      <button type="button" class="btn" onclick={() => ui.close()}>Abbrechen</button>
      <button type="submit" class="btn btn-primary" disabled={busy}>Speichern</button>
    </div>
  </form>
</Modal>

<style>
  .form[hidden] {
    display: none;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border-bottom: 1px solid var(--color-border);
  }

  .tabs button {
    min-height: 2.75rem;
    border: none;
    border-bottom: 3px solid transparent;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .tabs button[aria-selected='true'] {
    border-bottom-color: var(--color-primary);
    color: var(--color-text);
    font-weight: 600;
  }

  .counts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }
</style>
