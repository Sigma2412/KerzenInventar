import { parseInventoryData } from '../domain/backup';
import { SCHEMA_VERSION, type InventoryNode } from '../domain/model';

export interface SyncSettings {
  /** Adresse der Apps-Script-Web-App (…/exec) */
  url: string;
  secret: string;
}

export interface RemoteState {
  revision: string;
  nodes: InventoryNode[];
}

export type PushResult = { ok: true } | { ok: false; current: RemoteState };

export interface SyncClient {
  pull(): Promise<RemoteState>;
  /** Schreibt nur, wenn `baseRevision` noch aktuell ist; sonst kommt der neue Stand zurück. */
  push(baseRevision: string, nodes: readonly InventoryNode[]): Promise<PushResult>;
}

export interface ImageClient {
  uploadImage(id: string, data: ArrayBuffer): Promise<void>;
  /** Entfernt unbenutzte Bilder aus Drive. Gibt die zurück, die laut Google Sheet noch benutzt werden. */
  deleteImages(ids: readonly string[]): Promise<string[]>;
  /** null, wenn das Bild (noch) nicht in Drive liegt */
  getImage(id: string): Promise<ArrayBuffer | null>;
}

/** Höchstzahl je Aufruf von `deleteImages`, siehe MAX_DELETIONS in Code.gs */
export const MAX_DELETIONS = 10;

/** Fehler mit verständlicher Meldung für die Oberfläche */
export class SyncError extends Error {}

/**
 * Prüft die eingegebene Adresse. Nur echte Apps-Script-Adressen sind erlaubt, damit
 * Zugangsschlüssel und Daten nicht versehentlich woanders landen.
 */
export function normalizeScriptUrl(input: string, allowLocalhost = false): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new SyncError('Das ist keine gültige Adresse.');
  }
  if (allowLocalhost && url.hostname === 'localhost') return url.href;
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com') {
    throw new SyncError('Die Adresse muss mit https://script.google.com/ beginnen.');
  }
  if (!url.pathname.endsWith('/exec')) {
    throw new SyncError('Die Adresse muss auf /exec enden (Web-App-URL aus „Bereitstellen“).');
  }
  return url.origin + url.pathname;
}

const MESSAGES: Record<string, string> = {
  'not-configured': 'Im Script wurde die Funktion „einrichten“ noch nicht ausgeführt.',
  unauthorized: 'Der Zugangsschlüssel ist falsch.',
  busy: 'Gerade synchronisiert ein anderes Gerät. Bitte gleich noch einmal versuchen.',
  'invalid-data': 'App und Script passen nicht zusammen. Bitte den Script-Code aktualisieren.',
  'unknown-action': 'App und Script passen nicht zusammen. Bitte den Script-Code aktualisieren.',
  'images-not-configured':
    'Im Script fehlt der Zugriff für Bilder. Bitte appsscript.json wie in der Anleitung eintragen.',
};

function toBase64(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data);
  let binary = '';
  // in Stücken, weil die Zahl der Funktionsargumente begrenzt ist
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(text: string): ArrayBuffer {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
}

export function createScriptClient(
  settings: SyncSettings,
  fetchFn: typeof fetch = fetch,
): SyncClient & ImageClient {
  async function call(body: object): Promise<Record<string, unknown>> {
    let text: string;
    try {
      // Ein Text-Body wird als text/plain gesendet. Das ist nötig, weil Apps Script die
      // CORS-Voranfrage nicht beantwortet, die der Browser bei application/json stellen würde.
      const response = await fetchFn(settings.url, {
        method: 'POST',
        body: JSON.stringify({ ...body, secret: settings.secret }),
        credentials: 'omit',
        signal: AbortSignal.timeout(60_000),
      });
      text = await response.text();
    } catch {
      throw new SyncError(
        'Google Drive ist nicht erreichbar. Prüfe die Internetverbindung und ob die Web-App für „Jeder“ freigegeben ist.',
      );
    }
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new SyncError(
        'Unerwartete Antwort von Google. Prüfe die Adresse und ob die Web-App für „Jeder“ freigegeben ist.',
      );
    }
  }

  function fail(response: Record<string, unknown>): never {
    const code = String(response.error);
    throw new SyncError(MESSAGES[code] ?? `Fehler im Script: ${String(response.message ?? code)}`);
  }

  function readState(response: Record<string, unknown>): RemoteState {
    return { revision: String(response.revision), nodes: parseInventoryData(response).nodes };
  }

  return {
    async pull() {
      const response = await call({ action: 'pull' });
      return response.ok === true ? readState(response) : fail(response);
    },
    async push(baseRevision, nodes) {
      const response = await call({
        action: 'push',
        baseRevision,
        schemaVersion: SCHEMA_VERSION,
        nodes,
      });
      if (response.ok === true) return { ok: true };
      if (response.error === 'outdated') return { ok: false, current: readState(response) };
      return fail(response);
    },
    async uploadImage(id, data) {
      const response = await call({ action: 'uploadImage', id, data: toBase64(data) });
      if (response.ok !== true) fail(response);
    },
    async deleteImages(ids) {
      const response = await call({ action: 'deleteImages', ids });
      return response.ok === true ? (response.kept as string[]) : fail(response);
    },
    async getImage(id) {
      const response = await call({ action: 'getImage', id });
      if (response.ok === true) return fromBase64(String(response.data));
      return response.error === 'image-not-found' ? null : fail(response);
    },
  };
}
