import type { Conflict, Resolutions } from '../domain/merge';
import type { InventoryNode } from '../domain/model';
import {
  loadLastSync,
  loadSyncSettings,
  saveLastSync,
  saveSyncSettings,
} from '../data/repository';
import { createScriptClient, normalizeScriptUrl, type SyncSettings } from '../sync/scriptClient';
import { synchronize } from '../sync/syncService';
import { inventory } from './inventory.svelte';
import { onlineState } from './online.svelte';

export type SyncStatus =
  | 'off'
  | 'running'
  | 'conflicts'
  | 'offline'
  | 'error'
  | 'pending'
  | 'synced';

/** Zustand der Synchronisation */
class SyncState {
  settings = $state.raw<SyncSettings | null>(null);
  running = $state(false);
  error = $state<string | null>(null);
  /** Zeitpunkt des letzten erfolgreichen Syncs (ISO) */
  lastSync = $state<string | null>(null);
  /** offene Konflikte samt Stand der anderen Geräte */
  open = $state.raw<{ conflicts: Conflict[]; remote: InventoryNode[] } | null>(null);

  status = $derived.by((): SyncStatus => {
    if (!this.settings) return 'off';
    if (this.running) return 'running';
    if (this.open) return 'conflicts';
    if (!onlineState.online) return 'offline';
    if (this.error) return 'error';
    return inventory.hasChanges ? 'pending' : 'synced';
  });

  /** Durchläufe laufen immer nacheinander */
  #queue: Promise<void> = Promise.resolve();

  async load(): Promise<void> {
    if (inventory.status !== 'ready') return;
    [this.settings, this.lastSync] = await Promise.all([loadSyncSettings(), loadLastSync()]);
    await this.run();
  }

  /** Prüft die Zugangsdaten, speichert sie und gleicht das erste Mal ab. Wirft bei Fehlern. */
  async connect(urlInput: string, secretInput: string): Promise<void> {
    const url = normalizeScriptUrl(urlInput, import.meta.env.DEV);
    const settings: SyncSettings = { url, secret: secretInput.trim() };
    await createScriptClient(settings).pull();
    if (url !== this.settings?.url) await inventory.resetBase();
    await saveSyncSettings(settings);
    this.settings = settings;
    this.error = null;
    this.open = null;
    await this.run();
  }

  /** Trennt die Verbindung. Das Inventar bleibt auf dem Gerät und im Google Sheet erhalten. */
  async disconnect(): Promise<void> {
    await Promise.all([saveSyncSettings(null), saveLastSync(null), inventory.resetBase()]);
    this.settings = null;
    this.lastSync = null;
    this.error = null;
    this.open = null;
  }

  run(resolutions?: Resolutions): Promise<void> {
    this.#queue = this.#queue.then(() => this.#runOnce(resolutions));
    return this.#queue;
  }

  async #runOnce(resolutions?: Resolutions): Promise<void> {
    const settings = this.settings;
    if (!settings || !navigator.onLine) return;
    this.running = true;
    try {
      const snapshot = inventory.nodes;
      const result = await synchronize(
        createScriptClient(settings),
        inventory.base,
        snapshot,
        resolutions,
      );
      if (this.settings !== settings) return; // inzwischen getrennt oder neu verbunden
      this.error = null;
      if (result.kind === 'conflicts') {
        this.open = { conflicts: result.conflicts, remote: result.remote };
        return;
      }
      await inventory.applySync(snapshot, result.nodes);
      this.open = null;
      this.lastSync = new Date().toISOString();
      await saveLastSync(this.lastSync);
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
    } finally {
      this.running = false;
    }
  }
}

export const sync = new SyncState();
