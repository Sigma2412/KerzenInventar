/**
 * KerzenInventar – Sync-Script
 *
 * Gehört in ein Google Sheet (Erweiterungen → Apps Script). Die App speichert das Inventar im
 * Tabellenblatt "Daten". Einrichtung: siehe docs/apps-script-setup.md
 *
 * Die folgende Zeile beschränkt den Zugriff des Scripts auf dieses eine Google Sheet:
 * @OnlyCurrentDoc
 */

var SHEET_NAME = 'Daten';
var SCHEMA_VERSION = 1;

/**
 * Einmal von Hand ausführen: legt das Tabellenblatt an und erzeugt den Zugangsschlüssel.
 * Der Schlüssel erscheint im Ausführungsprotokoll. Erneutes Ausführen zeigt ihn wieder an.
 */
function einrichten() {
  var properties = PropertiesService.getScriptProperties();
  var secret = properties.getProperty('SECRET');
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '');
    properties.setProperty('SECRET', secret);
  }
  getSheet_();
  Logger.log('Zugangsschlüssel für die App: ' + secret);
}

/** Zum Testen der Web-App-Adresse im Browser. Gibt keine Daten preis. */
function doGet() {
  return ContentService.createTextOutput('KerzenInventar-Sync ist erreichbar.');
}

function doPost(e) {
  var response;
  try {
    response = handle_(JSON.parse(e.postData.contents));
  } catch (error) {
    response = { ok: false, error: 'internal', message: String(error) };
  }
  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function handle_(request) {
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret) return { ok: false, error: 'not-configured' };
  if (request.secret !== secret) return { ok: false, error: 'unauthorized' };

  // Nur ein Gerät gleichzeitig
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    switch (request.action) {
      case 'pull':
        return success_(read_());
      case 'push':
        return push_(request);
      default:
        return { ok: false, error: 'unknown-action' };
    }
  } finally {
    lock.releaseLock();
  }
}

function success_(state) {
  return {
    ok: true,
    revision: state.revision,
    schemaVersion: state.schemaVersion,
    nodes: state.nodes,
  };
}

/** Schreibt nur, wenn sich der Stand seit dem letzten Lesen des Geräts nicht geändert hat. */
function push_(request) {
  if (request.schemaVersion !== SCHEMA_VERSION || !Array.isArray(request.nodes)) {
    return { ok: false, error: 'invalid-data' };
  }
  var current = read_();
  if (request.baseRevision !== current.revision) {
    var conflict = success_(current);
    conflict.ok = false;
    conflict.error = 'outdated';
    return conflict;
  }
  var revision = Utilities.getUuid();
  write_(revision, request.nodes);
  return { ok: true, revision: revision };
}

function getSheet_() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error('Das Script muss im Google Sheet über Erweiterungen → Apps Script angelegt sein.');
  }
  return spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
}

/**
 * Aufbau des Blatts: Zeile 1 enthält Hinweis und Kopfdaten (Revision, Anzahl), danach steht je
 * Zeile ein Eintrag: Spalte A die ID, Spalte B der Eintrag als JSON.
 */
function read_() {
  var sheet = getSheet_();
  var header = sheet.getRange(1, 2).getValue();
  if (!header) return { revision: '', schemaVersion: SCHEMA_VERSION, nodes: [] };
  var meta = JSON.parse(header);
  var nodes =
    meta.count === 0
      ? []
      : sheet
          .getRange(2, 2, meta.count, 1)
          .getValues()
          .map(function (row) {
            return JSON.parse(row[0]);
          });
  return { revision: meta.revision, schemaVersion: meta.schemaVersion, nodes: nodes };
}

function write_(revision, nodes) {
  var sheet = getSheet_();
  var meta = { revision: revision, schemaVersion: SCHEMA_VERSION, count: nodes.length };
  var rows = [['Bitte nicht von Hand bearbeiten', JSON.stringify(meta)]].concat(
    nodes.map(function (node) {
      return [node.id, JSON.stringify(node)];
    })
  );

  var missing = rows.length - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);

  // Kopfzeile und Einträge in einem Schritt schreiben, damit nie ein halber Stand entsteht
  sheet.getRange(1, 1, rows.length, 2).setNumberFormat('@').setValues(rows);

  var surplus = sheet.getLastRow() - rows.length;
  if (surplus > 0) sheet.getRange(rows.length + 1, 1, surplus, 2).clearContent();
  SpreadsheetApp.flush();
}
