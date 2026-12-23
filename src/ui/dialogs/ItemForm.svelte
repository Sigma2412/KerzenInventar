<script lang="ts">
  import { untrack } from 'svelte';
  import Modal from '../common/Modal.svelte';
  import CountInput from './CountInput.svelte';
  import ImageInput, { type PreparedImage } from './ImageInput.svelte';
  import { images } from '../../app/images.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import { view } from '../../app/view.svelte';
  import { MAX_NOTES_LENGTH, SIZES, type Item, type ItemData, type Size } from '../../domain/model';
  import { formatPrice, nodeLabel } from '../../domain/format';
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
    if (data.imageFileId === opened.imageFileId) data.imageFileId = latest.imageFileId;
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const data: ItemData = {
      name,
      target: target ?? Number.NaN,
      actual: actual ?? Number.NaN,
      discontinued,
    };
    if (size) data.size = size;
    if (notes.trim()) data.notes = notes.trim();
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
  <form class="form" onsubmit={submit}>
    <p class="form-info">
      In: {location}
      {#if price !== undefined}<br />Preis: <strong>{formatPrice(price)}</strong>{/if}
    </p>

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

    {#if error}<p class="form-error" role="alert">{error}</p>{/if}

    <div class="form-actions">
      <button type="button" class="btn" onclick={() => ui.close()}>Abbrechen</button>
      <button type="submit" class="btn btn-primary" disabled={busy}>Speichern</button>
    </div>
  </form>
</Modal>

<style>
  .counts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }
</style>
