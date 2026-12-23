<script lang="ts">
  import { inventory } from '../../app/inventory.svelte';
  import { sync } from '../../app/sync.svelte';
  import { ui } from '../../app/ui.svelte';
  import { view } from '../../app/view.svelte';
  import TreeNode from './TreeNode.svelte';

  const roots = $derived(view.children(null));
</script>

{#if view.active && roots.length === 0 && inventory.index.byId.size > 0}
  <p class="empty-state">Nichts gefunden.</p>
{:else if roots.length === 0}
  <section class="empty-state">
    <p>Noch keine Einträge.</p>
    <p class="hint">Lege zuerst eine Preis-Kategorie an, z. B. „2,50&nbsp;€“.</p>
    <button class="btn btn-primary" onclick={() => ui.open({ kind: 'price-form' })}>
      + Preis-Kategorie
    </button>
    {#if !sync.settings}
      <p class="hint connect">Gibt es schon ein gemeinsames Inventar auf einem anderen Gerät?</p>
      <button class="btn" onclick={() => ui.open({ kind: 'sync' })}>Damit verbinden</button>
    {/if}
  </section>
{:else}
  <ul class="tree" role="tree" aria-label="Inventar">
    {#each roots as node (node.id)}
      <TreeNode {node} depth={0} />
    {/each}
  </ul>
{/if}

<style>
  .tree {
    margin: 0;
    padding: 0;
    list-style: none;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background: var(--color-surface);
    overflow: hidden;
  }

  .empty-state {
    margin-top: 3rem;
    text-align: center;
    color: var(--color-text-muted);
  }

  .empty-state p {
    margin: 0.25rem 0;
  }

  .connect {
    margin-top: 2rem !important;
  }

  .hint {
    margin-bottom: 1rem !important;
    font-size: 0.9rem;
  }
</style>
