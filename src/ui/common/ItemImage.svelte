<script lang="ts">
  import { images } from '../../app/images.svelte';
  import { loadImage } from '../../data/imageRepository';

  let { id, size, alt = '' }: { id: string; size: 'full' | 'thumb'; alt?: string } = $props();

  let url = $state<string | null>(null);

  $effect(() => {
    if (!images.available.has(id)) {
      images.request(id);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    void loadImage(id).then((image) => {
      if (!image || cancelled) return;
      objectUrl = URL.createObjectURL(new Blob([image[size]], { type: 'image/jpeg' }));
      url = objectUrl;
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      url = null;
    };
  });
</script>

{#if url}
  <img class={size} src={url} {alt} />
{:else}
  <span class={['placeholder', size]} title="Foto ist noch nicht auf diesem Gerät">
    {size === 'full' ? 'Foto ist noch nicht auf diesem Gerät' : '…'}
  </span>
{/if}

<style>
  img,
  .placeholder {
    flex: none;
    border-radius: 8px;
    background: #f6efe5;
  }

  .thumb {
    width: 2.5rem;
    height: 2.5rem;
    object-fit: cover;
  }

  .full {
    width: 100%;
    max-height: 16rem;
    object-fit: contain;
  }

  .placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
    font-size: 0.85rem;
  }

  .placeholder.full {
    height: 6rem;
  }
</style>
