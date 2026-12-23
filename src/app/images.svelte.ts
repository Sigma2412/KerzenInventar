import { SvelteSet } from 'svelte/reactivity';
import {
  loadImage,
  loadImageIds,
  loadPendingIds,
  markAllPending,
  markNotInDrive,
  markUploaded,
  removeUnusedImages,
  saveImage,
} from '../data/imageRepository';
import { usedImageIds, type InventoryNode } from '../domain/model';
import { MAX_DELETIONS, type ImageClient } from '../sync/scriptClient';
import { inventory } from './inventory.svelte';
import { createThumb } from './resizeImage';

const MAX_PARALLEL = 2;
const RETRY_MISSING = 5 * 60_000;
const RETRY_FAILED = 30_000;

/** Hält mehrere offene Fenster der App auf demselben Stand */
const channel = new BroadcastChannel('kerzen-inventar-bilder');

/** Fotos: lokal gespeichert, im Hintergrund mit Google Drive abgeglichen */
class ImageStore {
  /** Bilder, die auf diesem Gerät liegen */
  available = new SvelteSet<string>();
  /** davon nicht in Drive: noch nicht hochgeladen oder dort entfernt */
  #pending = new SvelteSet<string>();
  error = $state<string | null>(null);
  /** Aufräumen in Drive fehlgeschlagen; stört den Abgleich nicht und wird später wiederholt */
  cleanupError = $state<string | null>(null);

  /** Bilder vorhandener Items */
  #used = $derived(usedImageIds(inventory.nodes));
  waiting = $derived([...this.#pending].filter((id) => this.#used.has(id)));

  #client: ImageClient | null = null;
  #queue: string[] = [];
  #active = new Set<string>();
  /** erst ab diesem Zeitpunkt erneut versuchen */
  #retryAt = new Map<string, number>();

  async load(): Promise<void> {
    try {
      await removeUnusedImages(this.#used);
      await this.#read();
      channel.onmessage = () => void this.#read();
    } catch (e) {
      this.error = `Bilder konnten nicht geladen werden: ${String(e)}`;
    }
  }

  async #read(): Promise<void> {
    const [ids, pending] = await Promise.all([loadImageIds(), loadPendingIds()]);
    for (const id of ids) this.available.add(id);
    this.#pending.clear();
    for (const id of pending) this.#pending.add(id);
  }

  /** Verbindung festlegen (null = getrennt) */
  setClient(client: ImageClient | null): void {
    this.#client = client;
    this.#queue = [];
    this.#retryAt.clear();
    this.error = null;
    this.cleanupError = null;
  }

  /** Alle Bilder erneut hochladen, weil ein anderes Google Sheet verbunden wurde */
  async uploadAllAgain(): Promise<void> {
    await markAllPending();
    await this.#read();
  }

  /** Speichert ein neues Foto auf dem Gerät und merkt es zum Hochladen vor. */
  async add(image: { full: ArrayBuffer; thumb: ArrayBuffer }): Promise<string> {
    const id = crypto.randomUUID();
    await saveImage({ id, ...image, savedAt: Date.now(), pending: 1 });
    this.available.add(id);
    this.#pending.add(id);
    channel.postMessage('changed');
    return id;
  }

  /**
   * Lädt vorgemerkte Fotos hoch. Läuft vor dem Abgleich des Inventars, damit andere Geräte das
   * Foto schon finden. Fehler verhindern den Abgleich nicht.
   */
  async upload(): Promise<void> {
    const client = this.#client;
    if (!client) return;
    try {
      for (const id of this.waiting) {
        const image = await loadImage(id);
        if (!image) continue;
        await client.uploadImage(id, image.full);
        if (this.#client !== client) return; // inzwischen getrennt oder neu verbunden
        await markUploaded(id);
        this.#pending.delete(id);
        channel.postMessage('changed');
      }
      this.error = null;
    } catch (e) {
      if (this.#client === client) this.error = e instanceof Error ? e.message : String(e);
    }
  }

  /**
   * Nach einem Sync: Fotos retten, die ein anderes Gerät nicht mehr benutzt (und deshalb aus Drive
   * entfernt haben kann), die hier nach dem Zusammenführen aber weiter gebraucht werden.
   */
  async restore(
    base: readonly InventoryNode[],
    remote: readonly InventoryNode[],
    synced: readonly InventoryNode[],
  ): Promise<void> {
    const usedRemote = usedImageIds(remote);
    const usedNow = usedImageIds(synced);
    const ids = [...usedImageIds(base)].filter(
      (id) => !usedRemote.has(id) && usedNow.has(id) && this.available.has(id),
    );
    if (ids.length > 0) await this.#setNotInDrive(ids);
    // Auch Fotos, die hier schon entfernt waren und durch den Sync wieder gebraucht werden
    if (this.waiting.length > 0 && !this.error) await this.upload();
  }

  /**
   * Entfernt Fotos aus Drive, die zu keinem Item mehr gehören. Das Script prüft zusätzlich den
   * Stand im Google Sheet. Hier bleiben sie noch eine Weile gespeichert (siehe removeUnusedImages).
   */
  async cleanUp(): Promise<void> {
    const client = this.#client;
    if (!client) return;
    try {
      const unused = [...this.available].filter((id) => !this.#used.has(id) && !this.#pending.has(id));
      for (let i = 0; i < unused.length; i += MAX_DELETIONS) {
        const ids = unused.slice(i, i + MAX_DELETIONS);
        const kept = new Set(await client.deleteImages(ids));
        if (this.#client !== client) return; // inzwischen getrennt oder neu verbunden
        await this.#setNotInDrive(ids.filter((id) => !kept.has(id)));
      }
      this.cleanupError = null;
    } catch (e) {
      if (this.#client === client) this.cleanupError = e instanceof Error ? e.message : String(e);
    }
  }

  async #setNotInDrive(ids: readonly string[]): Promise<void> {
    await markNotInDrive(ids);
    for (const id of ids) this.#pending.add(id);
    channel.postMessage('changed');
  }

  /** Lädt alle Fotos im Hintergrund auf das Gerät, damit sie auch offline sichtbar sind. */
  downloadMissing(): void {
    for (const id of this.#used) this.request(id);
  }

  /** Lädt ein einzelnes Foto, falls es auf diesem Gerät fehlt. */
  request(id: string): void {
    if (this.available.has(id) || this.#active.has(id) || this.#queue.includes(id)) return;
    if ((this.#retryAt.get(id) ?? 0) > Date.now()) return;
    this.#queue.push(id);
    this.#next();
  }

  #next(): void {
    while (this.#client && navigator.onLine && this.#active.size < MAX_PARALLEL) {
      const id = this.#queue.shift();
      if (id === undefined) return;
      this.#active.add(id);
      void this.#download(this.#client, id).finally(() => {
        this.#active.delete(id);
        this.#next();
      });
    }
    // Ohne Verbindung nichts aufstauen; der nächste Sync fordert Fehlendes erneut an
    if (!this.#client || !navigator.onLine) this.#queue = [];
  }

  async #download(client: ImageClient, id: string): Promise<void> {
    try {
      const full = await client.getImage(id);
      if (!full) {
        this.#retryAt.set(id, Date.now() + RETRY_MISSING);
        return;
      }
      await saveImage({ id, full, thumb: await createThumb(full), savedAt: Date.now() });
      this.available.add(id);
      channel.postMessage('changed');
    } catch (e) {
      this.#retryAt.set(id, Date.now() + RETRY_FAILED);
      if (this.#client === client) this.error = e instanceof Error ? e.message : String(e);
    }
  }
}

export const images = new ImageStore();
