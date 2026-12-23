<script lang="ts">
  import { useRegisterSW } from 'virtual:pwa-register/svelte';

  const CHECK_INTERVAL = 60 * 60_000;

  const { needRefresh, offlineReady, updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Eine installierte App wird oft tagelang nur fortgesetzt statt neu geladen. Der Browser
      // sucht dann nicht von selbst nach einer neuen Version.
      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || !navigator.onLine) return;
        if (Date.now() - lastCheck < CHECK_INTERVAL) return;
        lastCheck = Date.now();
        registration.update().catch(() => {}); // nächster Versuch beim nächsten Öffnen
      });
    },
  });

  function close() {
    needRefresh.set(false);
    offlineReady.set(false);
  }
</script>

{#if $needRefresh || $offlineReady}
  <div class="banner" role="status">
    {#if $needRefresh}
      <span>Eine neue Version ist verfügbar.</span>
      <button class="primary" onclick={() => updateServiceWorker(true)}>Aktualisieren</button>
      <button onclick={close}>Später</button>
    {:else}
      <span>Die App ist jetzt auch offline nutzbar.</span>
      <button onclick={close}>OK</button>
    {/if}
  </div>
{/if}

<style>
  .banner {
    position: fixed;
    left: 1rem;
    right: 1rem;
    bottom: calc(env(safe-area-inset-bottom) + 1rem);
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background: var(--color-surface);
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
  }

  span {
    flex: 1 1 12rem;
  }

  button {
    padding: 0.4rem 0.9rem;
    border: 1px solid var(--color-border);
    border-radius: 8px;
    background: transparent;
    cursor: pointer;
  }

  .primary {
    border-color: var(--color-primary);
    background: var(--color-primary);
    color: var(--color-on-primary);
  }
</style>
