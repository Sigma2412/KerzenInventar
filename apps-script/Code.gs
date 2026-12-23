/**
 * KerzenInventar – Sync-Script
 *
 * Gehört in ein Google Sheet (Erweiterungen → Apps Script). Die App speichert das Inventar im
 * Tabellenblatt "Daten" und Fotos als Dateien in einem eigenen Drive-Ordner.
 * Einrichtung: siehe docs/apps-script-setup.md
 *
 * Die Berechtigungen stehen in appsscript.json: nur dieses eine Google Sheet und nur
 * Drive-Dateien, die das Script selbst angelegt hat.
 * @OnlyCurrentDoc
 */

var SHEET_NAME = 'Daten';
var SCHEMA_VERSION = 1;
var IMAGE_FOLDER_NAME = 'KerzenInventar_Bilder';
var MAX_DELETIONS = 10; // je Aufruf, damit andere Geräte nicht lange warten
var MAX_IMAGE_LENGTH = 5000000; // Zeichen in Base64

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
  testImages_();
}

/** Prüft beim Einrichten, ob Bilder gespeichert und gelesen werden können. */
function testImages_() {
  if (!imagesConfigured_()) {
    Logger.log('Bilder: noch nicht eingerichtet. Es fehlt der Inhalt von appsscript.json.');
    return;
  }
  var id = Utilities.getUuid();
  var data = Utilities.base64Encode('Test');
  uploadImage_({ id: id, data: data });
  var result = getImage_({ id: id });
  Drive.Files.remove(findImage_(id));
  if (result.data !== data) throw new Error('Bilder: Test fehlgeschlagen.');
  Logger.log(
    'Bilder: Test erfolgreich. Der Ordner darf in Google Drive verschoben werden: ' +
      'https://drive.google.com/drive/folders/' +
      getImageFolder_()
  );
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

  // Bilder ändern sich nach dem Hochladen nie, Lesen braucht daher keine Sperre
  if (request.action === 'getImage') return getImage_(request);

  // Nur ein Gerät gleichzeitig
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    switch (request.action) {
      case 'pull':
        return success_(read_());
      case 'push':
        return push_(request);
      case 'uploadImage':
        return uploadImage_(request);
      case 'deleteImages':
        return deleteImages_(request);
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

// ---------------------------------------------------------------------------
// Bilder: je Foto eine Datei "<ID>.jpg". Die ID vergibt die App.
// ---------------------------------------------------------------------------

function imagesConfigured_() {
  return typeof Drive !== 'undefined';
}

function isImageId_(id) {
  return typeof id === 'string' && /^[0-9a-zA-Z-]{1,64}$/.test(id);
}

/** Drive-ID der Bilddatei oder null */
function findImage_(id) {
  var files = Drive.Files.list({
    q: "name = '" + id + ".jpg' and trashed = false",
    fields: 'files(id)',
    pageSize: 1,
  }).files;
  return files && files.length > 0 ? files[0].id : null;
}

/**
 * Ordner für die Bilder. Gesucht wird erst über die gemerkte ID (so darf er umbenannt und
 * verschoben werden), dann über den Namen. Nur wenn es ihn nicht gibt, wird er angelegt.
 */
function getImageFolder_() {
  var properties = PropertiesService.getScriptProperties();
  var id = properties.getProperty('IMAGE_FOLDER_ID');
  if (id) {
    try {
      if (!Drive.Files.get(id, { fields: 'id,trashed' }).trashed) return id;
    } catch (error) {
      // Nur bei endgültig gelöschtem Ordner weitermachen. Eine vorübergehende Störung darf
      // nicht zu einem zweiten Ordner führen.
      if (!/not found/i.test(String(error))) throw error;
    }
  }
  var type = 'application/vnd.google-apps.folder';
  var existing = Drive.Files.list({
    q: "name = '" + IMAGE_FOLDER_NAME + "' and mimeType = '" + type + "' and trashed = false",
    fields: 'files(id)',
    pageSize: 1,
  }).files;
  var folder =
    existing && existing.length > 0
      ? existing[0]
      : Drive.Files.create({ name: IMAGE_FOLDER_NAME, mimeType: type }, null, { fields: 'id' });
  properties.setProperty('IMAGE_FOLDER_ID', folder.id);
  return folder.id;
}

/** Speichert ein Bild. Wiederholtes Hochladen derselben ID ist unschädlich. */
function uploadImage_(request) {
  if (!imagesConfigured_()) return { ok: false, error: 'images-not-configured' };
  if (
    !isImageId_(request.id) ||
    typeof request.data !== 'string' ||
    request.data.length > MAX_IMAGE_LENGTH
  ) {
    return { ok: false, error: 'invalid-data' };
  }
  if (!findImage_(request.id)) {
    var name = request.id + '.jpg';
    var blob = Utilities.newBlob(Utilities.base64Decode(request.data), 'image/jpeg', name);
    Drive.Files.create(
      { name: name, mimeType: 'image/jpeg', parents: [getImageFolder_()] },
      blob,
      { fields: 'id' }
    );
  }
  return { ok: true };
}

/**
 * Legt nicht mehr verwendete Bilder in den Papierkorb von Google Drive (dort noch 30 Tage
 * wiederherstellbar). Bilder, die im aktuellen Stand noch vorkommen, bleiben erhalten und werden
 * als "kept" gemeldet.
 */
function deleteImages_(request) {
  if (!imagesConfigured_()) return { ok: false, error: 'images-not-configured' };
  if (
    !Array.isArray(request.ids) ||
    request.ids.length > MAX_DELETIONS ||
    !request.ids.every(isImageId_)
  ) {
    return { ok: false, error: 'invalid-data' };
  }
  var used = {};
  read_().nodes.forEach(function (node) {
    if (!node.deleted && node.imageFileId) used[node.imageFileId] = true;
  });
  var kept = [];
  request.ids.forEach(function (id) {
    if (used[id]) {
      kept.push(id);
      return;
    }
    var fileId = findImage_(id);
    if (fileId) Drive.Files.update({ trashed: true }, fileId);
  });
  return { ok: true, kept: kept };
}

function getImage_(request) {
  if (!imagesConfigured_()) return { ok: false, error: 'images-not-configured' };
  if (!isImageId_(request.id)) return { ok: false, error: 'invalid-data' };
  var fileId = findImage_(request.id);
  if (!fileId) return { ok: false, error: 'image-not-found' };
  // Der Drive-Dienst von Apps Script kann keine Inhalte herunterladen, daher der direkte Aufruf
  var response = UrlFetchApp.fetch(
    'https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true }
  );
  if (response.getResponseCode() !== 200) {
    throw new Error('Bild konnte nicht gelesen werden (' + response.getResponseCode() + ')');
  }
  return { ok: true, data: Utilities.base64Encode(response.getContent()) };
}
