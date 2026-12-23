<script lang="ts">
  import Modal from '../common/Modal.svelte';
  import { ui, type DialogState } from '../../app/ui.svelte';

  const DISCLAIMER_URL =
    'https://github.com/Sigma2412/KerzenInventar/blob/main/docs/haftungsausschluss.md';

  const version = new Date(__BUILD_TIME__).toLocaleString('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const entries: { label: string; icon: string; hint: string; dialog: DialogState }[] = [
    {
      label: 'Synchronisation',
      icon: '🔄',
      hint: 'Mit anderen Geräten über Google Drive abgleichen',
      dialog: { kind: 'sync' },
    },
    {
      label: 'Fehlliste exportieren',
      icon: '📋',
      hint: 'Alle Items, bei denen Haben kleiner als Soll ist',
      dialog: { kind: 'shortages' },
    },
    {
      label: 'Backup exportieren',
      icon: '💾',
      hint: 'Gesamtes Inventar als Datei sichern',
      dialog: { kind: 'backup-export' },
    },
    {
      label: 'Backup importieren',
      icon: '📂',
      hint: 'Inventar aus einer Backup-Datei wiederherstellen',
      dialog: { kind: 'backup-import' },
    },
  ];
</script>

<Modal title="Menü" onclose={() => ui.close()}>
  <ul class="entries">
    {#each entries as entry (entry.label)}
      <li>
        <button class="entry" onclick={() => ui.open(entry.dialog)}>
          <span class="icon" aria-hidden="true">{entry.icon}</span>
          <span class="text">
            <span>{entry.label}</span>
            <span class="hint">{entry.hint}</span>
          </span>
        </button>
      </li>
    {/each}
  </ul>
  <p class="version">
    Beta – Nutzung auf eigene Verantwortung<br />
    <a href={DISCLAIMER_URL} target="_blank" rel="noopener noreferrer">Haftungsausschluss</a><br />
    App-Version vom {version}
  </p>
</Modal>

<style>
  .entries {
    margin: -0.5rem -1rem;
    padding: 0;
    list-style: none;
  }

  .entry {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    min-height: 3.5rem;
    padding: 0.5rem 1rem;
    border: none;
    background: transparent;
    color: var(--color-text);
    text-align: left;
    cursor: pointer;
  }

  .entry:hover {
    background: rgb(0 0 0 / 0.04);
  }

  .icon {
    width: 1.5rem;
    text-align: center;
  }

  .text {
    display: flex;
    flex-direction: column;
  }

  .version {
    margin: 1rem 0 0;
    font-size: 0.8rem;
    line-height: 1.8;
    text-align: center;
    color: var(--color-text-muted);
  }

  .version a {
    color: var(--color-primary);
  }

  .hint {
    font-size: 0.8rem;
    color: var(--color-text-muted);
  }
</style>
