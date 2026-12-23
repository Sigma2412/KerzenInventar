import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';

/** Führt das echte apps-script/Code.gs mit nachgebildeten Google-Diensten im Speicher aus. */
export function createFakeAppsScript() {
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

  const context = createContext({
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
    Utilities: { getUuid: () => `uuid-${++ids}` },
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
    einrichten: () => script.einrichten(),
    getSecret: () => properties.get('SECRET') ?? '',
    post: (contents: string) => script.doPost({ postData: { contents } }).text,
  };
}
