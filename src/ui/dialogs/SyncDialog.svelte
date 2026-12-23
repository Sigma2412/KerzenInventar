<script lang="ts">
  import Modal from '../common/Modal.svelte';
  import { images } from '../../app/images.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { onlineState } from '../../app/online.svelte';
  import { sync } from '../../app/sync.svelte';
  import { ui } from '../../app/ui.svelte';

  let editing = $state(false);
  let confirmDisconnect = $state(false);
  let url = $state('');
  let secret = $state('');
  let busy = $state(false);
  let error = $state<string | null>(null);

  const lastSync = $derived(
    sync.lastSync
      ? new Date(sync.lastSync).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
      : 'noch nie',
  );

  function edit() {
    url = sync.settings?.url ?? '';
    secret = sync.settings?.secret ?? '';
    error = null;
    editing = true;
  }

  async function connect(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    error = null;
    try {
      await sync.connect(url, secret);
      editing = false;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  async function disconnect() {
    await sync.disconnect();
    confirmDisconnect = false;
    url = '';
    secret = '';
  }
</script>

<Modal title="Synchronisation" onclose={() => ui.close()}>
  {#if !sync.settings || editing}
    <form class="form" onsubmit={connect}>
      <label class="field">
        <span>Script-Adresse (Web-App-URL)</span>
        <input
          bind:value={url}
          type="url"
          placeholder="https://script.google.com/macros/s/…/exec"
          autocomplete="off"
          required
        />
      </label>
      <label class="field">
        <span>Zugangsschlüssel</span>
        <input bind:value={secret} autocomplete="off" autocapitalize="off" spellcheck="false" required />
      </label>
      <p class="form-info">
        Beides bleibt nur auf diesem Gerät. Beim Verbinden wird das Inventar auf diesem Gerät mit
        dem Stand im Google Sheet zusammengeführt.
      </p>
      {#if error}<p class="form-error" role="alert">{error}</p>{/if}
      <div class="form-actions">
        <button type="button" class="btn" onclick={() => (sync.settings ? (editing = false) : ui.close())}>
          Abbrechen
        </button>
        <button type="submit" class="btn btn-primary" disabled={busy}>
          {busy ? 'Verbinde …' : 'Verbinden'}
        </button>
      </div>
    </form>
  {:else}
    <div class="form">
      <p>
        Zuletzt synchronisiert: <strong>{lastSync}</strong><br />
        {inventory.hasChanges
          ? 'Auf diesem Gerät gibt es Änderungen, die noch nicht übertragen sind.'
          : 'Alle Änderungen dieses Geräts sind übertragen.'}
      </p>
      {#if !onlineState.online}
        <p class="form-info">Gerade offline. Sobald wieder Internet da ist, wird automatisch synchronisiert.</p>
      {/if}
      {#if images.waiting.length > 0}
        <p class="form-info">Noch nicht übertragene Fotos: {images.waiting.length}</p>
      {/if}
      {#if images.error && images.error !== sync.error}
        <p class="form-error" role="alert">Fotos: {images.error}</p>
      {/if}
      {#if images.cleanupError}
        <p class="form-info">
          Nicht mehr verwendete Fotos konnten noch nicht aus Google Drive entfernt werden: {images.cleanupError}
        </p>
      {/if}
      {#if sync.error}<p class="form-error" role="alert">{sync.error}</p>{/if}
      {#if sync.open}
        <button class="btn btn-primary" onclick={() => ui.open({ kind: 'conflicts' })}>Konflikte lösen</button>
      {/if}
      <button
        class={['btn', { 'btn-primary': !sync.open }]}
        disabled={sync.running || !onlineState.online}
        onclick={() => sync.run()}
      >
        {sync.running ? 'Synchronisiere …' : 'Jetzt synchronisieren'}
      </button>
      {#if confirmDisconnect}
        <p class="form-info">
          Verbindung trennen? Das Inventar bleibt auf diesem Gerät und im Google Sheet erhalten.
        </p>
        <div class="form-actions">
          <button class="btn" onclick={() => (confirmDisconnect = false)}>Abbrechen</button>
          <button class="btn btn-danger" onclick={disconnect}>Trennen</button>
        </div>
      {:else}
        <div class="form-actions">
          <button class="btn" onclick={edit}>Zugang ändern</button>
          <button class="btn" onclick={() => (confirmDisconnect = true)}>Verbindung trennen</button>
        </div>
      {/if}
    </div>
  {/if}
</Modal>

<style>
  p {
    margin: 0;
  }
</style>
