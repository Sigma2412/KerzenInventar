# KerzenInventar – Projektplan

Stand: 2026-12-23 (alle Etappen umgesetzt; Test auf echten Handys anhand von `docs/handy-checkliste.md`)

Private Inventar-App für zwei (oder mehr) Personen. Läuft als **Progressive Web App (PWA)**
auf Android und iOS, funktioniert offline und synchronisiert über ein Google Sheet im
eigenen Google Drive. Keine Kosten, keine Installation über App-Stores.

---

## 1. Rahmenbedingungen

| Anforderung | Umsetzung |
|---|---|
| Android + iOS, ohne Store | PWA, im Browser öffnen → „Zum Home-Bildschirm hinzufügen“ |
| Keine Kosten | Hosting auf GitHub Pages, Sync über Google Apps Script (beides kostenlos) |
| Offline nutzbar | Service Worker (App-Dateien) + IndexedDB (Daten, Bilder) |
| Synchronisation | Ein Google Sheet im Google Drive der Nutzer, Zugriff über ein daran gebundenes Apps Script |
| Kein Google-Cloud-Projekt | Apps-Script-Web-App statt eigener OAuth-Client |
| Weitergabe an andere | Jede Nutzergruppe richtet ihr **eigenes** Drive + Script ein; das Repo enthält keine persönlichen Daten |
| Paketmanager | yarn (Yarn 4 über Corepack) |

**Im Repository dürfen nie auftauchen:** API-Keys, Tokens, Script-URLs, Drive-Datei-IDs,
Links zu persönlichen Drives, Inventardaten. Alle diese Werte werden ausschließlich lokal
auf dem Gerät (in den App-Einstellungen) bzw. in den Script-Properties gespeichert.

---

## 2. Synchronisation über Google Apps Script

### Warum Apps Script statt Drive API

Ein direkter Zugriff auf die Drive API aus dem Browser erfordert zwingend einen OAuth-Client
und damit ein Google-Cloud-Projekt. Ein Apps Script (script.google.com) braucht das nicht
sichtbar: Google verwaltet das Projekt im Hintergrund. Weitere Vorteile:

- Kein Google-Login-Popup in der App → umgeht die bekannten Probleme mit OAuth in iOS-PWAs.
- Kein Ablauf von Tokens, kein „App nicht verifiziert“-Dialog auf den Geräten (nur einmal beim
  Einrichten des Scripts).
- Andere Haushalte können das Projekt nutzen, ohne dass der Entwickler irgendetwas für sie
  freigeben muss: Sie richten ihr eigenes Script in ihrem eigenen Drive ein.

### Google Sheet statt JSON-Datei

Ursprünglich war eine Datei `inventar.json` geplant. Dafür hätte das Script Zugriff auf das ganze
Drive gebraucht. Ein an ein Google Sheet **gebundenes** Script kommt mit dem Zugriff auf dieses
eine Dokument aus (`@OnlyCurrentDoc`). Deshalb liegen die Daten im Tabellenblatt `Daten`: Zeile 1
enthält Revision und Anzahl, danach folgt je Zeile ein Knoten (ID und JSON).

Für die Fotos kommt die Berechtigung `drive.file` dazu: Sie gilt nur für Dateien, die das Script
selbst angelegt hat. Alle Berechtigungen stehen in `apps-script/appsscript.json`.

### Einrichtung (pro Haushalt, einmalig)

Siehe `docs/apps-script-setup.md`: Google Sheet anlegen, Code einfügen, Funktion `einrichten`
ausführen (erzeugt den Zugangsschlüssel), als Web-App bereitstellen (*Ausführen als: Ich*,
*Zugriff: Jeder*), URL und Schlüssel auf jedem Gerät eintragen.

Web-App-URL plus Schlüssel sind der Zugang zu den Daten. Wer beides kennt, kann lesen und
schreiben; deshalb beides nicht öffentlich teilen.

### Script-Schnittstelle

Alle Aufrufe per `POST` mit `Content-Type: text/plain` (vermeidet CORS-Preflight),
Body ist JSON mit `secret` und `action`. Fehler: `{ ok: false, error }`.

| action | Eingabe | Antwort |
|---|---|---|
| `pull` | – | `{ ok, revision, schemaVersion, nodes }` (leeres Sheet → `revision: ""`) |
| `push` | `{ baseRevision, schemaVersion, nodes }` | `{ ok, revision }` oder `{ ok: false, error: "outdated", revision, nodes, … }` |
| `uploadImage` | `{ id, data }` (JPEG als Base64) | `{ ok }` (mehrfaches Hochladen ist unschädlich) |
| `deleteImages` | `{ ids }` (höchstens 10) | `{ ok, kept }` (`kept`: noch benutzt, nicht gelöscht) |
| `getImage` | `{ id }` | `{ ok, data }` oder `{ ok: false, error: "image-not-found" }` |

Die Revision ist eine zufällige Kennung, kein Zähler. So fällt es auch auf, wenn das Sheet über den
Versionsverlauf zurückgesetzt wurde.

`push` nutzt den `LockService` und schreibt nur, wenn `baseRevision` der aktuellen Revision
entspricht (optimistisches Sperren). Sonst muss die App erst neu holen und zusammenführen.

---

## 3. Zusammenführen und Konflikte (wie ein Merge in Git)

Jedes Gerät speichert neben seinem aktuellen Stand den **zuletzt synchronisierten Stand**
(„Basis“). Beim Sync wird ein Drei-Wege-Vergleich pro Knoten und pro Feld gemacht:

| Basis → Lokal | Basis → Remote | Ergebnis |
|---|---|---|
| unverändert | unverändert | nichts zu tun |
| geändert | unverändert | lokale Version übernehmen |
| unverändert | geändert | Remote-Version übernehmen |
| geändert | geändert, gleiche Felder gleich | automatisch zusammenführen |
| geändert | geändert, verschiedene Felder | automatisch zusammenführen (feldweise) |
| geändert | **dasselbe Feld unterschiedlich** | **Konflikt** |
| gelöscht | geändert (oder umgekehrt) | **Konflikt** |
| neu angelegt | neu angelegt | kein Konflikt (unterschiedliche IDs); gleiche Preis-Kategorien werden zusammengelegt |

- Gelöschte Knoten bleiben als „Grabstein“ (`deleted: true`) erhalten, damit sie beim Merge
  nicht wieder auftauchen.
- Jeder Knoten hat `updatedAt` (Zeitstempel) – zur Anzeige im Konfliktdialog und zur
  Information, nicht zur automatischen Entscheidung.
- **Konfliktdialog:** Zeigt pro betroffenem Knoten beide Versionen nebeneinander, abweichende
  Felder hervorgehoben. Pro Konflikt wählt man „meine Version“, „andere Version“ oder
  (feldweise) eine Mischung. Erst wenn alle Konflikte gelöst sind, wird hochgeladen.
- Bis zur Lösung bleibt der lokale Stand unverändert nutzbar; der Sync-Status zeigt
  „Konflikte offen“.
- Strukturelle Folgekonflikte (z. B. Item in Kategorie verschoben, die der andere gelöscht hat)
  werden ebenfalls als Konflikt angezeigt.

- Entscheidungen gelten nur für die angezeigten Werte. Ändert sich eine Seite zwischenzeitlich,
  wird neu gefragt.
- Felder, die eine App-Version nicht kennt (aus einer neueren Version), gibt sie beim Sync und im
  Backup unverändert weiter. So löscht ein noch nicht aktualisiertes Gerät keine neuen Angaben.
- Fehlen Einträge im Google Sheet ganz (z. B. versehentlich geleert), gelten sie nicht als gelöscht,
  sondern werden wieder hochgeladen.

Sync wird ausgelöst beim Start der App, beim Zurückkehren in die App, wenn das Gerät wieder online
ist, 3 Sekunden nach einer Änderung, alle 2 Minuten bei geöffneter App und manuell per Knopf.

---

## 4. Baumstruktur und Regeln

- **Oberste Ebene = Preis-Kategorien** (Pflicht). Jede hat einen Preis, z. B. „2,50 €“.
- Darunter beliebig verschachtelte Unterkategorien (z. B. Tiere → Vögel).
- Items können in jeder Kategorie liegen, auch direkt in einer Preis-Kategorie.
- Auf oberster Ebene liegen keine Items.
- **Der Preis eines Items wird aus seiner Preis-Kategorie abgeleitet** (nicht separat gespeichert).
  Verschieben in einen anderen Preis-Zweig ändert damit automatisch den Preis; ändert man den
  Preis einer Preis-Kategorie, gilt er für alle Items darin.
- Der Preis steht an den Preis-Kategorien und zur Übersicht an jedem **Item**
  (nicht zusätzlich an Unterkategorien).
- Jeder Preis existiert nur einmal als Preis-Kategorie.
- Sortierung (Standard): Preise aufsteigend; innerhalb einer Kategorie erst Unterkategorien, dann Items,
  jeweils alphabetisch.
- **Löschen einer Kategorie** ist nur erlaubt, wenn sie (inkl. Unterkategorien) keine Items
  mehr enthält, die noch im Sortiment sind. Enthaltene ausgelistete Items werden nach Rückfrage
  mitgelöscht.
- **Aktionen** (Bearbeiten, Verschieben, Löschen) über ein Kebab-Menü (⋮) am Knoten.
- **Verschieben:** Man navigiert durch den Baum zum Ziel-Zweig; unterwegs können neue
  Unterkategorien angelegt werden. Kategorien lassen sich ebenso verschieben (nicht in sich
  selbst oder eigene Unterkategorien; eine Preis-Kategorie bleibt auf oberster Ebene).

---

## 5. Bestände und Darstellung

- Soll und Haben sind ganze Zahlen ≥ 0.
- **Farben pro Item:**
  - rot: Haben = 0 (und Soll > 0)
  - gelb: 0 < Haben < Soll
  - grün: Haben ≥ Soll
  - neutral: Soll = 0 und Haben = 0
- **Kategorien** zeigen die Summe ihrer Items (nur Items im Sortiment), z. B. `2 € (5/10)`,
  in derselben Farblogik. Pro Item wird dabei höchstens das Soll gezählt
  (Summe von `min(Haben, Soll)`), damit ein Überbestand bei einem Item keine Lücke bei einem
  anderen verdeckt.
- **Ausgelistete Items** sind ausgeblendet; ein Schalter blendet sie ausgegraut ein. Sie
  zählen nicht in die Summen.
- **Fehlliste exportieren** (Menü ⋮ in der Kopfzeile): erzeugt eine Liste aller Items im
  Sortiment mit Haben < Soll, gruppiert nach Preis und Kategorie, mit fehlender Menge. Ausgabe als
  Text (teilen oder kopieren) und als CSV (Semikolon, UTF-8 mit BOM für Excel; teilen oder
  herunterladen). Die Liste wird nicht in der App angezeigt, nur die Anzahl.
- **Backup:** Export des kompletten Stands (inkl. Grabsteine) im Format `InventoryFile`; Import
  prüft die Datei vollständig und ersetzt nach Bestätigung den lokalen Stand.
- **Suche und Filter:** Suchwörter treffen Name, Größe, Notiz und die Kategorien darüber; dazu ein
  Filter nach Bestand. Treffer werden samt Kategorien und aufgeklappt gezeigt. Beides gilt nur auf
  dem Gerät und wird nicht gespeichert.
- **Sortierung** der Items je Kategorie nach Name, Größe oder Fehlmenge, gespeichert je Gerät.
- **Angaben zur Herstellung** (zweiter Tab am Item, alle optional): Gewicht, Kosten, Anzahl Formen,
  Docht. Sie werden synchronisiert und feldweise zusammengeführt.
- **Gewichtsspanne:** An Preis-Kategorien stehen kleinstes und größtes Gewicht aller Items im
  Sortiment darunter, sofern mindestens eines eingetragen ist.
- **Notizen:** freies Textfeld am Item, wird synchronisiert und feldweise zusammengeführt.
- **Vorgemerkt für später:** Feld „Herzustellen“ (für Bestellungen).

---

## 6. Bilder

- Aufnahme direkt mit der Handykamera (`<input type="file" accept="image/*" capture>`),
  alternativ Auswahl aus der Galerie.
- Das Foto wird im Browser verkleinert (max. 1280 px, JPEG), dazu entsteht ein Vorschaubild für die
  Liste. Zusatzdaten wie der Aufnahmeort fallen dabei weg.
- Die App vergibt jedem Foto eine Kennung (UUID) und speichert sie am Item. Ein neues Foto bekommt
  immer eine neue Kennung. So funktioniert das Zuordnen auch offline, und Inhalte ändern sich nie.
- Neue Fotos werden lokal in IndexedDB abgelegt, vorgemerkt und beim nächsten Sync **vor** dem
  Inventar hochgeladen. Fehler bei Fotos halten den Abgleich des Inventars nicht auf.
- Nach jedem Sync lädt die App fehlende Fotos im Hintergrund, danach sind sie offline sichtbar.
- Haben beide das Foto geändert, zeigt der Konfliktdialog beide Bilder.
- Nicht mehr verwendete Fotos kommen nach einem erfolgreichen Sync in den Papierkorb von Drive. Das
  Script prüft vorher, dass kein Item im Google Sheet sie noch benutzt. Lokal bleiben sie 30 Tage.
- Lokal bedeutet `pending`: Das Foto liegt nicht in Drive. Wird ein entferntes Foto wieder
  gebraucht (Konflikt, Backup-Import), lädt der nächste Sync es dadurch erneut hoch.
- Backups enthalten keine Fotos, nur die Kennungen.

---

## 7. Architektur

```
┌──────────────────── PWA (Browser / Home-Bildschirm) ─────────────────────┐
│  UI (Svelte): Baumansicht, Kebab-Menü, Formulare, Verschieben-Dialog,     │
│               Konfliktdialog, Einstellungen                               │
│        │                                                                  │
│  Domain: Baum aufbauen, Regeln (Löschen/Verschieben), Summen, Farben,     │
│          Drei-Wege-Merge, Fehlliste                                       │
│        │                                                                  │
│  Repository ──► IndexedDB (aktueller Stand, Basis-Stand, Bilder, Queue)   │
│        │                                                                  │
│  SyncService ──► ScriptClient ──► Apps Script Web-App ──► Google Drive    │
│                                                                           │
│  Service Worker: App-Dateien offline verfügbar                            │
└───────────────────────────────────────────────────────────────────────────┘
```

### Datenmodell

Flache Liste von Knoten mit `parentId`; der Baum wird in der UI aufgebaut.

```ts
type Size = "Klein" | "Mittel" | "Groß" | "Riesig";

interface BaseNode {
  id: string;              // UUID (crypto.randomUUID)
  parentId: string | null; // null nur bei Preis-Kategorien
  sortIndex: number;       // für spätere manuelle Sortierung
  updatedAt: string;       // ISO-Zeitstempel
  deleted?: boolean;       // Grabstein
}

interface PriceCategory extends BaseNode {
  type: "price";
  parentId: null;
  priceCents: number;      // Preis in Cent, z. B. 250 für 2,50 €; Anzeigename = Preis
}

interface Category extends BaseNode {
  type: "category";
  parentId: string;
  name: string;
}

interface Item extends BaseNode {
  type: "item";
  parentId: string;
  name: string;
  size?: Size;
  imageFileId?: string;    // Kennung des Fotos (UUID); Datei in Drive: <Kennung>.jpg
  notes?: string;          // freier Text, höchstens 2000 Zeichen
  weightGrams?: number;    // Gewicht in Gramm, > 0
  costCents?: number;      // Kosten in Cent
  moldCount?: number;      // Anzahl Formen, ganzzahlig ≥ 0
  wick?: "15 mm" | "18 mm" | "21 mm" | "winzig";
  target: number;          // Soll, ganzzahlig ≥ 0
  actual: number;          // Haben, ganzzahlig ≥ 0
  discontinued: boolean;   // aus dem Sortiment genommen
  // Preis: abgeleitet aus der Preis-Kategorie
}

type InventoryNode = PriceCategory | Category | Item;

interface InventoryFile {
  schemaVersion: 1;
  exportedAt?: string;     // nur in Backups
  nodes: InventoryNode[];
}
```

### Technik

- Vite + TypeScript + Svelte
- `vite-plugin-pwa` (Service Worker, Manifest)
- `idb` (IndexedDB)
- Vitest (Unit-Tests für Baumlogik und Merge)
- Yarn 4 über Corepack, `nodeLinker: node-modules`
- Deployment auf GitHub Pages über GitHub Actions

---

## 8. Projektstruktur

```
KerzenInventar/
├─ README.md                  # Installation, Einrichtung, Nutzung
├─ PLAN.md                    # dieses Dokument
├─ docs/
│  ├─ apps-script-setup.md    # Schritt-für-Schritt-Anleitung Drive + Script
│  ├─ handy-checkliste.md     # Testpunkte für Android und iOS
│  └─ haftungsausschluss.md   # wird auch im Menü der App verlinkt
├─ apps-script/
│  ├─ Code.gs                 # Script für Google Apps Script (ohne Schlüssel)
│  └─ appsscript.json         # Berechtigungen des Scripts
├─ .github/workflows/
│  └─ deploy.yml              # Build + Deployment auf GitHub Pages
├─ public/
│  └─ icons/
├─ src/
│  ├─ main.ts
│  ├─ app/                    # App-Shell, Navigation, Layout
│  ├─ ui/
│  │  ├─ tree/                # TreeView, TreeNode, KebabMenu
│  │  ├─ dialogs/             # ItemForm, MoveDialog, SyncDialog, ConflictDialog, …
│  │  └─ common/              # Buttons, Sync-Status, Farb-Badges
│  ├─ domain/
│  │  ├─ model.ts
│  │  ├─ tree.ts              # Baum, Regeln, Summen, Farben
│  │  ├─ filter.ts            # Suche, Bestandsfilter, Sortierung
│  │  ├─ merge.ts             # Drei-Wege-Merge
│  │  ├─ backup.ts            # Backup-Format und Prüfung
│  │  └─ shortageList.ts      # Fehlliste
│  ├─ data/
│  │  ├─ db.ts                # IndexedDB
│  │  ├─ imageRepository.ts   # Fotos
│  │  └─ repository.ts
│  └─ sync/
│     ├─ scriptClient.ts      # Aufrufe der Apps-Script-Web-App
│     └─ syncService.ts       # holen → zusammenführen → hochladen
├─ tests/
├─ index.html
├─ vite.config.ts
├─ package.json
└─ .yarnrc.yml
```

---

## 9. Hosting auf GitHub Pages

- Öffentliches Repo auf GitHub (kostenlos).
- Ein GitHub-Actions-Workflow (`.github/workflows/deploy.yml`) baut die App bei jedem Push auf
  `main` mit yarn und veröffentlicht sie.
- Einmalig im Repo: *Settings → Pages → Build and deployment → Source: GitHub Actions*.
- Adresse danach: `https://<github-benutzer>.github.io/KerzenInventar/`
- Andere Haushalte können diese Adresse mitbenutzen (ihre Daten laufen über ihr eigenes Script)
  oder das Repo forken und selbst hosten.

---

## 10. Etappen

1. **Grundgerüst:** Vite/Svelte/TS mit yarn, PWA-Manifest, Offline-Start, Deploy-Workflow,
   erste Version der README (Voraussetzungen für Windows/Linux)
2. **Lokales Inventar:** Datenmodell, IndexedDB, Baumansicht, Kebab-Menü, Hinzufügen,
   Bearbeiten, Löschen (mit Regeln), Verschieben, Summen und Farben, Ausgelistete-Schalter
3. **Export/Import** als JSON (Backup) und **Fehlliste** exportieren
4. **Sync:** Apps Script, Einstellungen, Drei-Wege-Merge, Konfliktdialog, Sync-Status
5. **Bilder:** Kamera, Verkleinern, Upload, Cache, Offline-Warteschlange
6. **Feinschliff:** Test auf Android und iOS, README und Setup-Anleitung fertigstellen

---

## 11. Arbeitsweise

- Git-Operationen (commit, push, Branches) führt der Projektinhaber selbst aus.
- Claude Code bearbeitet nur Dateien im Projektordner.
