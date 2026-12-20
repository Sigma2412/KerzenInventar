<script lang="ts">
  import { onlineState } from '../../app/online.svelte';
</script>

<span class={['status', { offline: !onlineState.online }]} aria-live="polite">
  {onlineState.online ? 'Online' : 'Offline'}
</span>

<style>
  .status {
    padding: 0.15rem 0.6rem;
    border-radius: 999px;
    font-size: 0.8rem;
    background: rgb(255 255 255 / 0.18);
  }

  .offline {
    background: #fff3cd;
    color: #6b4e00;
  }
</style>
