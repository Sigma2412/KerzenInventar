<script lang="ts">
  import { ui } from '../../app/ui.svelte';
  import ActionsDialog from './ActionsDialog.svelte';
  import AppMenuDialog from './AppMenuDialog.svelte';
  import BackupExportDialog from './BackupExportDialog.svelte';
  import BackupImportDialog from './BackupImportDialog.svelte';
  import ConflictDialog from './ConflictDialog.svelte';
  import SyncDialog from './SyncDialog.svelte';
  import ShortageDialog from './ShortageDialog.svelte';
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
      <ActionsDialog id={d.id} addOnly={d.addOnly} />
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
    {:else if d.kind === 'app-menu'}
      <AppMenuDialog />
    {:else if d.kind === 'shortages'}
      <ShortageDialog />
    {:else if d.kind === 'backup-export'}
      <BackupExportDialog />
    {:else if d.kind === 'backup-import'}
      <BackupImportDialog />
    {:else if d.kind === 'sync'}
      <SyncDialog />
    {:else if d.kind === 'conflicts'}
      <ConflictDialog />
    {/if}
  {/key}
{/if}
