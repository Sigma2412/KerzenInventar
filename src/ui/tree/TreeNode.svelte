<script lang="ts">
  import TreeNode from './TreeNode.svelte';
  import ItemImage from '../common/ItemImage.svelte';
  import StockBadge from '../common/StockBadge.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import { view } from '../../app/view.svelte';
  import type { InventoryNode } from '../../domain/model';
  import { getChildren, priceOf } from '../../domain/tree';
  import { formatPrice, nodeLabel } from '../../domain/format';
  import { formatWeightRange, weightRange } from '../../domain/weight';

  let { node, depth }: { node: InventoryNode; depth: number } = $props();

  const label = $derived(nodeLabel(node));
  const price = $derived(priceOf(inventory.index, node.id));
  const expanded = $derived(view.isExpanded(node.id));
  const summary = $derived(inventory.summaries.get(node.id) ?? { actual: 0, target: 0 });
  const children = $derived(view.children(node.id));
  const hiddenCount = $derived(getChildren(inventory.index, node.id).length - children.length);

  const weights = $derived(node.type === 'price' ? weightRange(inventory.index, node.id) : undefined);

  const itemMeta = $derived.by(() => {
    if (node.type !== 'item') return '';
    const parts: string[] = [];
    if (node.size) parts.push(node.size);
    if (price !== undefined) parts.push(formatPrice(price));
    if (node.discontinued) parts.push('ausgelistet');
    if (node.notes) parts.push(`📝 ${node.notes.replace(/\s+/g, ' ')}`);
    return parts.join(' · ');
  });
</script>

<li role="treeitem" aria-selected="false" aria-expanded={node.type === 'item' ? undefined : expanded}>
  {#if node.type === 'item'}
    <div class={['row', 'item', { discontinued: node.discontinued }]} style:--depth={depth}>
      <button class="main" onclick={() => ui.open({ kind: 'item-form', editId: node.id })}>
        {#if node.imageFileId}
          <ItemImage id={node.imageFileId} size="thumb" />
        {:else}
          <span class="bullet" aria-hidden="true">•</span>
        {/if}
        <span class="text">
          <span class="name">{node.name}</span>
          {#if itemMeta}<span class="meta">{itemMeta}</span>{/if}
        </span>
      </button>
      <StockBadge actual={node.actual} target={node.target} muted={node.discontinued} />
      <button class="kebab" aria-label={`Aktionen für ${label}`} onclick={() => ui.open({ kind: 'actions', id: node.id })}>⋮</button>
    </div>
  {:else}
    <div class={['row', node.type]} style:--depth={depth}>
      <button class="main" onclick={() => view.toggle(node.id)}>
        <span class={['chevron', { open: expanded }]} aria-hidden="true">▸</span>
        <span class="text">
          <span class="name">{label}</span>
          {#if weights}<span class="meta">{formatWeightRange(weights)}</span>{/if}
        </span>
      </button>
      <StockBadge actual={summary.actual} target={summary.target} />
      <button class="kebab" aria-label={`Aktionen für ${label}`} onclick={() => ui.open({ kind: 'actions', id: node.id })}>⋮</button>
    </div>
    {#if expanded}
      <ul role="group">
        {#each children as child (child.id)}
          <TreeNode node={child} depth={depth + 1} />
        {:else}
          <li>
            <button
              class="empty"
              style:--depth={depth + 1}
              onclick={() => ui.open({ kind: 'actions', id: node.id, addOnly: true })}
            >
              {#if hiddenCount > 0}{hiddenCount} ausgelistete(s) Item(s) ausgeblendet<br />{:else}Leer –&nbsp;{/if}<span
                class="add">+ Eintrag hinzufügen</span
              >
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</li>

<style>
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    min-height: 3rem;
    padding-left: calc(var(--depth) * var(--indent));
    padding-right: 0.25rem;
    border-bottom: 1px solid var(--color-border);
  }

  .row.price {
    background: #f6efe5;
    font-weight: 600;
  }

  .main {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    min-height: 3rem;
    padding: 0.25rem 0.5rem;
    border: none;
    background: transparent;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .name {
    /* bis zu zwei Zeilen, damit lange Namen auch in tiefen Ebenen lesbar bleiben */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
    hyphens: auto;
    line-height: 1.25;
  }

  .meta {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.8rem;
    font-weight: 400;
    color: var(--color-text-muted);
  }

  .chevron {
    display: inline-block;
    flex: none;
    width: 1rem;
    transition: transform 0.15s;
    color: var(--color-text-muted);
  }

  .chevron.open {
    transform: rotate(90deg);
  }

  .bullet {
    flex: none;
    width: 1rem;
    text-align: center;
    color: var(--color-text-muted);
  }

  .discontinued .name,
  .discontinued .bullet {
    color: var(--color-text-muted);
    text-decoration: line-through;
  }

  .kebab {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--color-text-muted);
    font-size: 1.3rem;
    cursor: pointer;
  }

  .empty:hover,
  .kebab:hover,
  .main:hover {
    background: rgb(0 0 0 / 0.04);
  }

  .empty {
    padding: 0.6rem 0.5rem 0.6rem calc(var(--depth) * var(--indent) + 1.9rem);
    display: block;
    width: 100%;
    min-height: 2.75rem;
    border: none;
    border-bottom: 1px solid var(--color-border);
    background: transparent;
    font-size: 0.85rem;
    text-align: left;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .add {
    font-weight: 600;
    color: var(--color-primary);
  }
</style>
