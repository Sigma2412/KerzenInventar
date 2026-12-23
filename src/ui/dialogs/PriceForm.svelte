<script lang="ts">
  import { untrack } from 'svelte';
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import { view } from '../../app/view.svelte';
  import { parsePrice, priceToInput } from '../../domain/format';
  import { createPriceCategory, updatePriceCategory } from '../../domain/tree';
  import { errorMessage } from './errors';

  let { editId }: { editId?: string } = $props();

  // Der Dialog wird für jeden Aufruf neu erzeugt, daher reicht der Anfangswert.
  const existing = untrack(() => {
    const node = editId ? inventory.index.byId.get(editId) : undefined;
    return node?.type === 'price' ? node : undefined;
  });

  let value = $state(existing ? priceToInput(existing.priceCents) : '');
  let error = $state<string | null>(null);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const cents = parsePrice(value);
    if (cents === null) {
      error = 'Bitte einen Preis wie 2,50 eingeben.';
      return;
    }
    try {
      const node = existing
        ? updatePriceCategory(inventory.index, existing.id, cents)
        : createPriceCategory(inventory.index, cents);
      await inventory.commit([node]);
      if (!existing) view.reset();
      ui.close();
    } catch (e) {
      error = errorMessage(e);
    }
  }
</script>

<Modal title={existing ? 'Preis ändern' : 'Neue Preis-Kategorie'} onclose={() => ui.close()}>
  <form class="form" onsubmit={submit}>
    <label class="field">
      <span>Preis in €</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input bind:value inputmode="decimal" placeholder="z. B. 2,50" autocomplete="off" autofocus required />
    </label>
    {#if existing}
      <p class="form-info">Der neue Preis gilt für alle Items in dieser Kategorie.</p>
    {/if}
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    <div class="form-actions">
      <button type="button" class="btn" onclick={() => ui.close()}>Abbrechen</button>
      <button type="submit" class="btn btn-primary">Speichern</button>
    </div>
  </form>
</Modal>
