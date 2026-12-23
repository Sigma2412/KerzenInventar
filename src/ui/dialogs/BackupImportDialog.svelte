<script lang="ts">
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { sync } from '../../app/sync.svelte';
  import { ui } from '../../app/ui.svelte';
  import type { InventoryFile } from '../../domain/model';
  import { describeNodes, parseBackup } from '../../domain/backup';
  import { errorMessage } from './errors';

  let fileName = $state<string | null>(null);
  let backup = $state.raw<InventoryFile | null>(null);
  let error = $state<string | null>(null);
  let busy = $state(false);

  const current = $derived(describeNodes(inventory.nodes));
  const incoming = $derived(backup ? describeNodes(backup.nodes) : null);
  const exportedAt = $derived(
    backup?.exportedAt
      ? new Date(backup.exportedAt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
      : 'unbekannt',
  );

  async function selectFile(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    backup = null;
    error = null;
    if (!file) return;
    fileName = file.name;
    try {
      backup = parseBackup(await file.text());
    } catch (e) {
      error = errorMessage(e);
    }
  }

  async function confirmImport() {
    if (!backup) return;
    busy = true;
    try {
      await inventory.replaceAll(backup.nodes);
      ui.close();
    } catch (e) {
      error = `Import fehlgeschlagen: ${String(e)}`;
    } finally {
      busy = false;
    }
  }
</script>

<Modal title="Backup importieren" onclose={() => ui.close()}>
  <label class="field">
    <span>Backup-Datei auswählen (.json)</span>
    <input type="file" accept=".json,application/json,text/plain" onchange={selectFile} />
  </label>

  {#if error}<p class="form-error" role="alert">{error}</p>{/if}

  {#if backup && incoming}
    <div class="summary">
      <p><strong>{fileName}</strong><br />Erstellt: {exportedAt}</p>
      <table>
        <thead>
          <tr><th></th><th>Backup</th><th>Aktuell</th></tr>
        </thead>
        <tbody>
          <tr><td>Preis-Kategorien</td><td>{incoming.prices}</td><td>{current.prices}</td></tr>
          <tr><td>Unterkategorien</td><td>{incoming.categories}</td><td>{current.categories}</td></tr>
          <tr><td>Items</td><td>{incoming.items}</td><td>{current.items}</td></tr>
        </tbody>
      </table>
    </div>
    <p class="form-error">
      Achtung: Der aktuelle Stand auf diesem Gerät wird vollständig durch das Backup ersetzt.
      {#if sync.settings}Über die Synchronisation gilt das auch für alle anderen verbundenen Geräte.{/if}
      Exportiere vorher ein Backup, falls du den aktuellen Stand behalten möchtest.
    </p>
  {/if}

  <div class="form-actions">
    <button class="btn" onclick={() => ui.close()}>Abbrechen</button>
    <button class="btn btn-danger" disabled={!backup || busy} onclick={confirmImport}>Ersetzen</button>
  </div>
</Modal>

<style>
  .field {
    margin-bottom: 0.75rem;
  }

  .field input[type='file'] {
    padding: 0.5rem;
  }

  .summary p {
    margin: 0 0 0.5rem;
    overflow-wrap: anywhere;
  }

  table {
    width: 100%;
    margin-bottom: 0.75rem;
    border-collapse: collapse;
    font-size: 0.9rem;
  }

  th,
  td {
    padding: 0.3rem 0.4rem;
    border-bottom: 1px solid var(--color-border);
    text-align: right;
  }

  th:first-child,
  td:first-child {
    text-align: left;
  }

  .form-error {
    margin-bottom: 0.5rem;
  }
</style>
