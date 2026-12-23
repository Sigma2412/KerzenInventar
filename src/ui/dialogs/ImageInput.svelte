<script lang="ts" module>
  export type PreparedImage = { full: ArrayBuffer; thumb: ArrayBuffer };
</script>

<script lang="ts">
  import ItemImage from '../common/ItemImage.svelte';
  import { prepareImage } from '../../app/resizeImage';
  import { errorMessage } from './errors';

  let {
    imageId = $bindable(),
    added = $bindable(),
    busy = $bindable(),
  }: {
    /** bereits gespeichertes Foto */
    imageId: string | undefined;
    /** neu ausgewähltes, noch nicht gespeichertes Foto */
    added: PreparedImage | null;
    busy: boolean;
  } = $props();

  let error = $state<string | null>(null);
  let preview = $state<string | null>(null);

  $effect(() => {
    if (!added) return;
    const url = URL.createObjectURL(new Blob([added.full], { type: 'image/jpeg' }));
    preview = url;
    return () => {
      URL.revokeObjectURL(url);
      preview = null;
    };
  });

  async function select(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    busy = true;
    error = null;
    try {
      added = await prepareImage(file);
    } catch (e) {
      error = errorMessage(e);
    } finally {
      busy = false;
      input.value = ''; // dieselbe Datei soll erneut wählbar sein
    }
  }

  function remove() {
    if (added) added = null;
    else imageId = undefined;
  }
</script>

<div class="field">
  <span>Foto (optional)</span>
  {#if preview}
    <img src={preview} alt="Neues Foto" />
  {:else if imageId}
    <ItemImage id={imageId} size="full" alt="Foto" />
  {/if}
  <div class="buttons">
    <label class={['btn', { disabled: busy }]}>
      Aufnehmen
      <input type="file" accept="image/*" capture="environment" onchange={select} disabled={busy} />
    </label>
    <label class={['btn', { disabled: busy }]}>
      Auswählen
      <input type="file" accept="image/*" onchange={select} disabled={busy} />
    </label>
    {#if added || imageId}
      <button type="button" class="btn" onclick={remove} disabled={busy}>
        {added ? 'Verwerfen' : 'Entfernen'}
      </button>
    {/if}
  </div>
  {#if busy}<p class="form-info" role="status">Foto wird verkleinert …</p>{/if}
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
</div>

<style>
  img {
    width: 100%;
    max-height: 16rem;
    border-radius: 8px;
    background: #f6efe5;
    object-fit: contain;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .buttons .btn {
    flex: 1 1 auto;
    padding-inline: 0.75rem;
  }

  .buttons label:focus-within {
    outline: 2px solid var(--color-primary);
    outline-offset: 1px;
  }

  .disabled {
    opacity: 0.5;
  }

  /* unsichtbar, aber per Tastatur erreichbar */
  .buttons input {
    position: absolute;
    width: 1px;
    height: 1px;
    min-height: 0;
    padding: 0;
    border: 0;
    opacity: 0;
    overflow: hidden;
  }
</style>
