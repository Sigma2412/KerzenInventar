<script lang="ts">
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui, type DialogState } from '../../app/ui.svelte';
  import { nodeLabel } from '../../domain/format';

  let { id }: { id: string } = $props();

  const node = $derived(inventory.index.byId.get(id));

  interface Action {
    label: string;
    icon: string;
    dialog: DialogState;
    danger?: boolean;
  }

  const actions = $derived.by((): Action[] => {
    if (!node) return [];
    switch (node.type) {
      case 'price':
        return [
          { label: 'Unterkategorie anlegen', icon: '📁', dialog: { kind: 'category-form', parentId: id } },
          { label: 'Item anlegen', icon: '🕯️', dialog: { kind: 'item-form', parentId: id } },
          { label: 'Preis ändern', icon: '✏️', dialog: { kind: 'price-form', editId: id } },
          { label: 'Löschen', icon: '🗑️', dialog: { kind: 'delete', id }, danger: true },
        ];
      case 'category':
        return [
          { label: 'Unterkategorie anlegen', icon: '📁', dialog: { kind: 'category-form', parentId: id } },
          { label: 'Item anlegen', icon: '🕯️', dialog: { kind: 'item-form', parentId: id } },
          { label: 'Umbenennen', icon: '✏️', dialog: { kind: 'category-form', editId: id } },
          { label: 'Verschieben', icon: '↪️', dialog: { kind: 'move', id } },
          { label: 'Löschen', icon: '🗑️', dialog: { kind: 'delete', id }, danger: true },
        ];
      case 'item':
        return [
          { label: 'Bearbeiten', icon: '✏️', dialog: { kind: 'item-form', editId: id } },
          { label: 'Verschieben', icon: '↪️', dialog: { kind: 'move', id } },
          { label: 'Löschen', icon: '🗑️', dialog: { kind: 'delete', id }, danger: true },
        ];
    }
  });
</script>

<Modal title={node ? nodeLabel(node) : 'Aktionen'} onclose={() => ui.close()}>
  <ul class="actions">
    {#each actions as action (action.label)}
      <li>
        <button class={['action', { danger: action.danger }]} onclick={() => ui.open(action.dialog)}>
          <span class="icon" aria-hidden="true">{action.icon}</span>
          {action.label}
        </button>
      </li>
    {/each}
  </ul>
</Modal>

<style>
  .actions {
    margin: -0.5rem -1rem;
    padding: 0;
    list-style: none;
  }

  .action {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    min-height: 3.25rem;
    padding: 0.5rem 1rem;
    border: none;
    background: transparent;
    color: var(--color-text);
    text-align: left;
    cursor: pointer;
  }

  .action:hover {
    background: rgb(0 0 0 / 0.04);
  }

  .danger {
    color: var(--color-stock-empty);
  }

  .icon {
    width: 1.5rem;
    text-align: center;
  }
</style>
