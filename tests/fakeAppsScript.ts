import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';

/** Führt das echte apps-script/Code.gs mit nachgebildeten Google-Diensten im Speicher aus. */
export function createFakeAppsScript({ withImages = true } = {}) {
  const cells: string[][] = [];
  const properties = new Map<string, string>();
  const log: string[] = [];
  let maxRows = 3; // klein, damit auch das Vergrößern des Blatts getestet wird
  let exists = false;
  let ids = 0;

  const range = (row: number, col: number, rows = 1, cols = 1) => {
    if (row + rows - 1 > maxRows) throw new Error('Bereich außerhalb des Tabellenblatts');
    const self = {
      getValue: () => cells[row - 1]?.[col - 1] ?? '',
      getValues: () =>
        Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => cells[row - 1 + r]?.[col - 1 + c] ?? ''),
        ),
      setNumberFormat: () => self,
      setValues: (values: string[][]) => {
        if (values.length !== rows) throw new Error('Falsche Zeilenzahl');
        values.forEach((v, r) => (cells[row - 1 + r] = [...v]));
        return self;
      },
      clearContent: () => {
        for (let r = 0; r < rows; r++) cells[row - 1 + r] = [];
        return self;
      },
    };
    return self;
  };
  const sheet = {
    getRange: range,
    getMaxRows: () => maxRows,
    insertRowsAfter: (_after: number, count: number) => (maxRows += count),
    getLastRow: () => cells.findLastIndex((row) => row?.some(Boolean)) + 1,
  };

  /** nachgebildetes Google Drive */
  const files = new Map<string, { name: string; parents?: string[]; trashed: boolean; bytes?: Buffer }>();
  const drive = { failing: false };
  const Drive = {
    Files: {
      create: (meta: { name: string; parents?: string[] }, blob: Buffer | null) => {
        const id = `drive-${++ids}`;
        files.set(id, { ...meta, trashed: false, ...(blob ? { bytes: blob } : {}) });
        return { id };
      },
      get: (id: string) => {
        if (drive.failing) throw new Error('Backend Error');
        const file = files.get(id);
        if (!file) throw new Error('File not found');
        return { id, trashed: file.trashed };
      },
      list: ({ q }: { q: string }) => {
        const name = /^name = '([^']+)' (?:and mimeType = '[^']+' )?and trashed = false$/.exec(q)?.[1];
        if (!name) throw new Error(`Unbekannte Abfrage: ${q}`);
        return { files: [...files].filter(([, f]) => f.name === name && !f.trashed).map(([id]) => ({ id })) };
      },
      update: (meta: { trashed: boolean }, id: string) => {
        const file = files.get(id);
        if (!file) throw new Error('File not found');
        Object.assign(file, meta);
      },
      remove: (id: string) => void files.delete(id),
    },
  };

  const context = createContext({
    ...(withImages ? { Drive } : {}),
    ScriptApp: { getOAuthToken: () => 'token' },
    UrlFetchApp: {
      fetch: (url: string) => {
        const file = files.get(/files\/([^?]+)\?alt=media$/.exec(url)?.[1] ?? '');
        return { getResponseCode: () => (file ? 200 : 404), getContent: () => file?.bytes };
      },
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: () => (exists ? sheet : null),
        insertSheet: () => ((exists = true), sheet),
      }),
      flush: () => {},
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key: string) => properties.get(key) ?? null,
        setProperty: (key: string, value: string) => properties.set(key, value),
      }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Utilities: {
      getUuid: () => `uuid-${++ids}`,
      base64Encode: (data: string | Buffer) => Buffer.from(data as string).toString('base64'),
      base64Decode: (text: string) => Buffer.from(text, 'base64'),
      newBlob: (data: Buffer) => data,
    },
    Logger: { log: (text: string) => log.push(text) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text: string) => ({ text, setMimeType: () => ({ text }) }),
    },
  });
  runInContext(readFileSync(fileURLToPath(new URL('../apps-script/Code.gs', import.meta.url)), 'utf8'), context);
  const script = context as unknown as {
    einrichten(): void;
    doPost(e: { postData: { contents: string } }): { text: string };
  };

  return {
    cells,
    log,
    files,
    drive,
    properties,
    einrichten: () => script.einrichten(),
    getSecret: () => properties.get('SECRET') ?? '',
    post: (contents: string) => script.doPost({ postData: { contents } }).text,
  };
}
