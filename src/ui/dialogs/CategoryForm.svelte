<script lang="ts">
  import { untrack } from 'svelte';
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import { view } from '../../app/view.svelte';
  import { nodeLabel } from '../../domain/format';
  import { createCategory, getPath, renameCategory } from '../../domain/tree';
  import { errorMessage } from './errors';

  let { parentId, editId }: { parentId?: string; editId?: string } = $props();

  const existing = untrack(() => {
    const node = editId ? inventory.index.byId.get(editId) : undefined;
    return node?.type === 'category' ? node : undefined;
  });
  const targetParentId = untrack(() => existing?.parentId ?? parentId);
  const location = $derived(
    targetParentId ? getPath(inventory.index, targetParentId).map(nodeLabel).join(' › ') : '',
  );

  let name = $state(existing?.name ?? '');
  let error = $state<string | null>(null);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    try {
      if (existing) {
        await inventory.commit([renameCategory(inventory.index, existing.id, name)]);
      } else {
        if (!targetParentId) return;
        const created = createCategory(inventory.index, targetParentId, name);
        await inventory.commit([created]);
        view.reset();
        ui.expand(...getPath(inventory.index, targetParentId).map((n) => n.id));
      }
      ui.close();
    } catch (e) {
      error = errorMessage(e);
    }
  }
</script>

<Modal title={existing ? 'Kategorie umbenennen' : 'Neue Unterkategorie'} onclose={() => ui.close()}>
  <form class="form" onsubmit={submit}>
    {#if location}<p class="form-info">In: {location}</p>{/if}
    <label class="field">
      <span>Name</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input bind:value={name} placeholder="z. B. Tiere" autocomplete="off" autofocus required />
    </label>
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    <div class="form-actions">
      <button type="button" class="btn" onclick={() => ui.close()}>Abbrechen</button>
      <button type="submit" class="btn btn-primary">Speichern</button>
    </div>
  </form>
</Modal>
