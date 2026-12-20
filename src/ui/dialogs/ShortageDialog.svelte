<script lang="ts">
  import { untrack } from 'svelte';
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { ui } from '../../app/ui.svelte';
  import {
    computeShortages,
    shortageFileName,
    shortagesToCsv,
    shortagesToText,
    totalMissing,
  } from '../../domain/shortageList';
  import { canShareFile, canShareText, copyText, downloadFile, shareFile, shareText } from '../common/files';

  // Die Liste wird beim Öffnen einmalig bestimmt.
  const list = untrack(() => computeShortages(inventory.index));
  const text = shortagesToText(list);
  const csvFile = new File([shortagesToCsv(list)], shortageFileName(), { type: 'text/csv' });

  let message = $state<string | null>(null);
  let error = $state<string | null>(null);
  /** Text sichtbar machen, falls automatisches Kopieren nicht erlaubt ist */
  let showText = $state(false);

  async function copy() {
    message = null;
    error = null;
    if (await copyText(text)) {
      message = 'Text in die Zwischenablage kopiert.';
    } else {
      showText = true;
      error = 'Automatisches Kopieren ist hier nicht erlaubt. Bitte den Text unten markieren und kopieren.';
    }
  }

  function selectAll(event: Event & { currentTarget: HTMLTextAreaElement }) {
    event.currentTarget.select();
  }

  async function run(action: () => Promise<unknown>, success: string) {
    message = null;
    error = null;
    try {
      const result = await action();
      if (result !== false) message = success;
    } catch (e) {
      error = `Das hat nicht geklappt: ${String(e)}`;
    }
  }
</script>

<Modal title="Fehlliste" onclose={() => ui.close()}>
  {#if list.length === 0}
    <p>Es fehlt nichts – alle Items im Sortiment sind vollständig.</p>
    <div class="form-actions">
      <button class="btn btn-primary" onclick={() => ui.close()}>OK</button>
    </div>
  {:else}
    <p>
      Bei <strong>{list.length}</strong> {list.length === 1 ? 'Item fehlen' : 'Items fehlen'} insgesamt
      <strong>{totalMissing(list)}</strong> Stück.
    </p>

    <div class="buttons">
      {#if canShareText()}
        <button class="btn btn-primary" onclick={() => run(() => shareText(text, 'Fehlliste'), 'Geteilt.')}>
          Als Text teilen
        </button>
      {/if}
      <button class="btn" onclick={copy}>Text kopieren</button>
      {#if canShareFile(csvFile)}
        <button class="btn" onclick={() => run(() => shareFile(csvFile, 'Fehlliste'), 'Geteilt.')}>
          CSV teilen
        </button>
      {/if}
      <button class="btn" onclick={() => run(async () => downloadFile(csvFile), 'CSV-Datei wird heruntergeladen.')}>
        CSV herunterladen
      </button>
    </div>

    {#if message}<p class="form-info" role="status">{message}</p>{/if}
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    {#if showText}
      <textarea class="text" readonly rows="8" value={text} onfocus={selectAll}></textarea>
    {/if}

    <p class="hint">
      Ausgelistete Items sind nicht enthalten. Die CSV-Datei lässt sich mit Excel oder Google Tabellen öffnen.
    </p>
  {/if}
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

  .text {
    width: 100%;
    margin-bottom: 0.75rem;
    padding: 0.5rem;
    border: 1px solid var(--color-border);
    border-radius: 8px;
    font-family: inherit;
    font-size: 0.85rem;
  }

  .hint {
    font-size: 0.85rem;
    color: var(--color-text-muted);
  }
</style>
