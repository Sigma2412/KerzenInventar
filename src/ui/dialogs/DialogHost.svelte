<script lang="ts">
  import { ui } from '../../app/ui.svelte';
  import ActionsDialog from './ActionsDialog.svelte';
  import CategoryForm from './CategoryForm.svelte';
  import DeleteDialog from './DeleteDialog.svelte';
  import ItemForm from './ItemForm.svelte';
  import MoveDialog from './MoveDialog.svelte';
  import PriceForm from './PriceForm.svelte';
</script>

<!-- Jeder neue Dialog-Zustand erzeugt den Dialog neu (key), damit Formulare frisch starten. -->
{#if ui.dialog}
  {#key ui.dialog}
    {@const d = ui.dialog}
    {#if d.kind === 'actions'}
      <ActionsDialog id={d.id} />
    {:else if d.kind === 'price-form'}
      <PriceForm editId={d.editId} />
    {:else if d.kind === 'category-form'}
      <CategoryForm parentId={d.parentId} editId={d.editId} />
    {:else if d.kind === 'item-form'}
      <ItemForm parentId={d.parentId} editId={d.editId} />
    {:else if d.kind === 'move'}
      <MoveDialog id={d.id} />
    {:else if d.kind === 'delete'}
      <DeleteDialog id={d.id} />
    {/if}
  {/key}
{/if}
