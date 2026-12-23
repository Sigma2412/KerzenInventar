<script lang="ts">
  import { onlineState } from '../../app/online.svelte';
  import { sync, type SyncStatus } from '../../app/sync.svelte';
  import { ui } from '../../app/ui.svelte';

  const LABELS: Record<Exclude<SyncStatus, 'off'>, string> = {
    running: '⟳ Sync …',
    conflicts: '⚠ Konflikte',
    offline: 'Offline',
    error: '⚠ Sync-Fehler',
    pending: '● Ausstehend',
    synced: '✓ Synchron',
  };

  const label = $derived(
    sync.status === 'off' ? (onlineState.online ? 'Online' : 'Offline') : LABELS[sync.status],
  );
  const warn = $derived(
    sync.status === 'conflicts' ||
      sync.status === 'error' ||
      sync.status === 'offline' ||
      !onlineState.online,
  );
</script>

<button
  class={['status', { warn }]}
  title="Synchronisation"
  onclick={() => ui.open({ kind: sync.status === 'conflicts' ? 'conflicts' : 'sync' })}
>
  <span aria-live="polite">{label}</span>
</button>

<style>
  .status {
    min-height: 2.75rem;
    padding: 0;
    border: none;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  span {
    display: block;
    padding: 0.15rem 0.6rem;
    border-radius: 999px;
    font-size: 0.8rem;
    white-space: nowrap;
    background: rgb(255 255 255 / 0.18);
  }

  .warn span {
    background: #fff3cd;
    color: #6b4e00;
  }
</style>
