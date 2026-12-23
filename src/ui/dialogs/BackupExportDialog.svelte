<script lang="ts">
  import { untrack } from 'svelte';
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import { backupFileName, createBackup, describeNodes, serializeBackup } from '../../domain/backup';
  import { canShareFile, downloadFile, shareFile } from '../common/files';

  const nodes = untrack(() => inventory.nodes);
  const counts = describeNodes(nodes);
  const file = new File([serializeBackup(createBackup(nodes))], backupFileName(), {
    type: 'application/json',
  });

  let message = $state<string | null>(null);
  let error = $state<string | null>(null);

  async function share() {
    message = null;
    error = null;
    try {
      if (await shareFile(file, 'KerzenInventar-Backup')) message = 'Backup geteilt.';
    } catch (e) {
      error = `Teilen hat nicht geklappt: ${String(e)}`;
    }
  }

  function download() {
    message = null;
    error = null;
    downloadFile(file);
    message = 'Backup wird heruntergeladen.';
  }
</script>

<Modal title="Backup exportieren" onclose={() => ui.close()}>
  <p>
    Das Backup enthält das gesamte Inventar: {counts.prices} Preis-Kategorien,
    {counts.categories} Unterkategorien und {counts.items} Items.
    Fotos sind nicht enthalten, sie liegen bei eingerichteter Synchronisation in Google Drive.
  </p>
  <p class="form-info">
    Tipp: Speichere das Backup z. B. in Google Drive. Auf dem Handy geht das über „Teilen“.
  </p>

  <div class="buttons">
    {#if canShareFile(file)}
      <button class="btn btn-primary" onclick={share}>Teilen / Speichern unter …</button>
    {/if}
    <button class={['btn', { 'btn-primary': !canShareFile(file) }]} onclick={download}>
      Herunterladen
    </button>
  </div>

  {#if message}<p class="form-info" role="status">{message}</p>{/if}
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
</Modal>

<style>
  p {
    margin: 0 0 0.75rem;
  }

  .buttons {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }
</style>
