<script lang="ts">
  import OnlineStatus from '../ui/common/OnlineStatus.svelte';
  import UpdateBanner from '../ui/common/UpdateBanner.svelte';
</script>

<header class="app-header">
  <h1>KerzenInventar</h1>
  <OnlineStatus />
</header>

<main class="app-main">
  <section class="empty-state">
    <p>Noch keine Einträge.</p>
    <p class="hint">Die Inventar-Ansicht folgt in Etappe 2.</p>
  </section>
</main>

<UpdateBanner />

<style>
  .app-header {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: calc(env(safe-area-inset-top) + 0.75rem) 1rem 0.75rem;
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  h1 {
    margin: 0;
    font-size: 1.2rem;
    font-weight: 600;
  }

  .app-main {
    padding: 1rem;
    padding-bottom: calc(env(safe-area-inset-bottom) + 1rem);
  }

  .empty-state {
    margin-top: 3rem;
    text-align: center;
    color: var(--color-text-muted);
  }

  .empty-state p {
    margin: 0.25rem 0;
  }

  .hint {
    font-size: 0.9rem;
  }
</style>
