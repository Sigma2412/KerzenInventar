<script lang="ts">
  import { untrack } from 'svelte';
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import { nodeLabel } from '../../domain/format';
  import { checkDeletion, deleteNode } from '../../domain/tree';
  import { errorMessage } from './errors';

  let { id }: { id: string } = $props();

  const node = untrack(() => inventory.index.byId.get(id));
  const check = untrack(() => (node ? checkDeletion(inventory.index, id) : undefined));
  const label = node ? nodeLabel(node) : '';
  const kind = node?.type === 'item' ? 'Item' : node?.type === 'price' ? 'Preis-Kategorie' : 'Kategorie';

  let error = $state<string | null>(null);

  async function confirmDelete() {
    try {
      await inventory.commit(deleteNode(inventory.index, id));
      ui.close();
    } catch (e) {
      error = errorMessage(e);
    }
  }
</script>

<Modal title={`${kind} löschen`} onclose={() => ui.close()}>
  {#if check && !check.allowed}
    <p class="form-error">
      „{label}“ kann nicht gelöscht werden: Sie enthält noch {check.activeItems}
      {check.activeItems === 1 ? 'Item' : 'Items'} im Sortiment.
    </p>
    <p>Verschiebe diese Items vorher oder markiere sie als „aus dem Sortiment genommen“.</p>
    <div class="form-actions">
      <button class="btn btn-primary" onclick={() => ui.close()}>OK</button>
    </div>
  {:else if check}
    <p>Soll „{label}“ wirklich gelöscht werden?</p>
    {#if check.subcategories > 0 || check.discontinuedItems > 0}
      <p class="form-info">
        Dabei werden auch gelöscht:
        {#if check.subcategories > 0}<br />• {check.subcategories} Unterkategorie(n){/if}
        {#if check.discontinuedItems > 0}<br />• {check.discontinuedItems} ausgelistete(s) Item(s){/if}
      </p>
    {/if}
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    <div class="form-actions">
      <button class="btn" onclick={() => ui.close()}>Abbrechen</button>
      <button class="btn btn-danger" onclick={confirmDelete}>Löschen</button>
    </div>
  {/if}
</Modal>

<style>
  p {
    margin: 0 0 0.75rem;
  }
</style>
