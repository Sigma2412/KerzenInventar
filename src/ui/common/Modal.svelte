<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    title,
    onclose,
    dirty = false,
    children,
  }: {
    title: string;
    onclose: () => void;
    /** Es gibt ungespeicherte Eingaben: Ein Tipp daneben schließt den Dialog dann nicht. */
    dirty?: boolean;
    children: Snippet;
  } = $props();

  let dialog: HTMLDialogElement;

  $effect(() => {
    const element = dialog;
    // Der Browser kann den Dialog auch selbst schließen (Zurück-Geste unter Android)
    const closedByBrowser = () => onclose();
    element.showModal();
    element.addEventListener('close', closedByBrowser);
    return () => {
      element.removeEventListener('close', closedByBrowser);
      element.close();
    };
  });

  function handleCancel(event: Event) {
    // Auch eine abgebrochene Dateiauswahl im Dialog löst „cancel“ aus und darf ihn nicht schließen
    if (event.target !== dialog) return;
    // Escape-Taste / Zurück-Geste
    event.preventDefault();
    onclose();
  }

  function handleClick(event: MouseEvent) {
    // Klick auf den abgedunkelten Hintergrund schließt den Dialog
    if (event.target === dialog && !dirty) onclose();
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} oncancel={handleCancel} onclick={handleClick} aria-labelledby="modal-title">
  <div class="sheet">
    <header>
      <h2 id="modal-title">{title}</h2>
      <button type="button" class="close" aria-label="Schließen" onclick={onclose}>✕</button>
    </header>
    <div class="body">
      {@render children()}
    </div>
  </div>
</dialog>

<style>
  dialog {
    width: min(100% - 1rem, 32rem);
    max-height: calc(100dvh - 2rem);
    padding: 0;
    border: none;
    border-radius: 16px;
    background: var(--color-surface);
    color: var(--color-text);
    box-shadow: 0 8px 32px rgb(0 0 0 / 0.25);
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 0.4);
  }

  .sheet {
    display: flex;
    flex-direction: column;
    max-height: calc(100dvh - 2rem);
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 0.75rem 0.5rem 1rem;
    border-bottom: 1px solid var(--color-border);
  }

  h2 {
    flex: 1;
    margin: 0;
    font-size: 1.1rem;
    overflow-wrap: anywhere;
  }

  .close {
    width: 2.5rem;
    height: 2.5rem;
    border: none;
    border-radius: 50%;
    background: transparent;
    font-size: 1.1rem;
    cursor: pointer;
  }

  .body {
    padding: 1rem;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
</style>
