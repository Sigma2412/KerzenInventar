<script lang="ts">
  import { stockStatus } from '../../domain/tree';

  let {
    actual,
    target,
    muted = false,
  }: { actual: number; target: number; muted?: boolean } = $props();

  const status = $derived(stockStatus(actual, target));
</script>

<span
  class={['badge', status, { muted }]}
  title={`Haben ${actual} von Soll ${target}`}
  aria-label={`Haben ${actual} von Soll ${target}`}
>
  {actual}/{target}
</span>

<style>
  .badge {
    flex: none;
    min-width: 3.2rem;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    text-align: center;
    color: #fff;
  }

  .empty {
    background: var(--color-stock-empty);
  }

  .partial {
    background: var(--color-stock-partial);
    color: #2b2118;
  }

  .full {
    background: var(--color-stock-full);
  }

  .none {
    background: var(--color-border);
    color: var(--color-text-muted);
  }

  .muted {
    background: var(--color-border);
    color: var(--color-text-muted);
  }
</style>
