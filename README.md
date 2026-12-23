# KerzenInventar

Private Inventar-App als **Progressive Web App (PWA)** für Android und iOS.

- läuft im Browser und lässt sich wie eine App auf den Home-Bildschirm legen – ohne App-Store
- funktioniert offline
- synchronisiert über ein Google Sheet im **eigenen** Google Drive
- kommt mit kostenlosen Diensten aus (GitHub Pages, Google Drive, Google Apps Script)

> **⚠ Beta:** Das Projekt ist noch in der Erprobung. Fehler, Datenverlust und Änderungen am
> Datenformat sind möglich. Bitte regelmäßig ein [Backup](#menü--oben-rechts) exportieren und den
> [Haftungsausschluss](docs/haftungsausschluss.md) beachten.
>
> **Mit der Hilfe von KI erstellt:** Code und Dokumentation sind mit Hilfe von Claude, dem KI-Assistenten von
> Anthropic, entstanden.

Details zu Architektur und Planung: [PLAN.md](PLAN.md)

Inhalt: [App nutzen](#app-nutzen-ohne-entwicklungsumgebung) ·
[Synchronisation einrichten](docs/apps-script-setup.md) ·
[Hilfe bei Problemen](#hilfe-bei-problemen) · [Entwicklung](#entwicklung) ·
[Veröffentlichen](#veröffentlichen-auf-github-pages) · [Datenschutz](#datenschutz) ·
[Haftungsausschluss](docs/haftungsausschluss.md)

---

## App nutzen (ohne Entwicklungsumgebung)

Wer die App nur benutzen möchte, braucht nichts zu installieren außer einem aktuellen Browser.

1. Die veröffentlichte Adresse öffnen, z. B. `https://<github-benutzer>.github.io/KerzenInventar/`
2. Zum Home-Bildschirm hinzufügen:
   - **Android (Chrome):** Menü ⋮ → *App installieren* bzw. *Zum Startbildschirm hinzufügen*
   - **iOS (Safari):** Teilen-Symbol → *Zum Home-Bildschirm*
     (unter iOS unbedingt über Safari und den Home-Bildschirm nutzen – nur so bleiben die
     Daten dauerhaft gespeichert)
3. Die App einmal online über das neue Symbol öffnen. Danach startet sie auch ohne Internet.
4. Mit anderen Geräten verbinden: *⋮ → Synchronisation*, Script-Adresse und Zugangsschlüssel
   eintragen. Beides liefert die Person, die das Google Sheet
   [eingerichtet](docs/apps-script-setup.md) hat. **Auf dem iPhone unbedingt in der installierten
   App eintragen**, denn Safari und die installierte App haben getrennte Speicher.

Gibt es eine neue Version, erscheint unten ein Hinweis mit dem Knopf *Aktualisieren*. Welche Version
ein Gerät hat, steht unten im Menü ⋮. Ob alles funktioniert, zeigt die
[Checkliste für das Handy](docs/handy-checkliste.md).

### Bedienung

Das Inventar ist ein Baum:

```
2,00 €                 ← Preis-Kategorie (oberste Ebene, Pflicht)
  Tiere                ← Unterkategorie (beliebig verschachtelbar)
    Vögel
      Spatz            ← Item
  Rose                 ← Items dürfen auch direkt unter einem Preis liegen
```

- **Preis-Kategorie anlegen:** Knopf *+ Preis*. Jeder Preis kommt nur einmal vor.
- **Aufklappen / Zuklappen:** auf eine Kategorie tippen. *Alle aufklappen* und
  *Alle einklappen* gelten für den ganzen Baum.
- **Aktionen:** das Menü **⋮** rechts an jedem Eintrag bietet je nach Art
  *Unterkategorie anlegen*, *Item anlegen*, *Bearbeiten/Umbenennen/Preis ändern*,
  *Verschieben* und *Löschen*.
- **Leere Kategorie:** Ein Tipp auf *+ Eintrag hinzufügen* bietet direkt *Unterkategorie anlegen* und
  *Item anlegen* an.
- **Item bearbeiten:** auf das Item tippen (oder ⋮ → *Bearbeiten*).
- **Preis eines Items:** wird automatisch von der Preis-Kategorie übernommen. Ändert sich der Preis,
  das Item einfach in den passenden Preis-Zweig verschieben.
- **Verschieben:** durch den Baum zum Ziel navigieren (oben über die Pfadleiste zurück),
  bei Bedarf unterwegs neue Kategorien anlegen, dann *Hierher verschieben*.
- **Löschen:** Kategorien lassen sich nur löschen, wenn darin keine Items mehr im Sortiment sind.
  Ausgelistete Items und leere Unterkategorien werden dabei mitgelöscht.
- **Ausgelistete Items** („aus dem Sortiment genommen“) sind ausgeblendet. Der Schalter
  *Ausgelistete anzeigen* unter *Filter* blendet sie durchgestrichen ein. Sie zählen nicht in die Summen.

- **Notiz:** Jedes Item hat ein freies Textfeld (höchstens 2000 Zeichen). Der Anfang steht mit 📝 in
  der Liste.
- **Herstellung:** Der zweite Tab im Item-Formular nimmt Gewicht (in Gramm, höchstens eine
  Nachkommastelle), Kosten, Anzahl der Formen und Docht (15 mm, 18 mm, 21 mm, winzig) auf. Alles ist
  optional.
- **Gewicht pro Preis:** Unter jedem Preis steht das kleinste und größte Gewicht der Items in diesem
  Zweig, sobald mindestens eines eingetragen ist. Ausgelistete Items zählen nicht mit.

**Suchen, filtern, sortieren**

- **Suche:** durchsucht Name, Größe, Notiz, Kategorien und Preis. Mehrere Wörter müssen alle
  vorkommen, z. B. `vögel groß`. Groß-/Kleinschreibung und Umlautpunkte sind egal (`vogel` findet
  *Vögel*). Das ✕ im Suchfeld leert die Suche.
- **Filter → Bestand:** nur Items, bei denen etwas fehlt, nichts vorhanden ist oder die vollständig
  sind.
- **Filter → Sortieren nach:** Name, Größe oder Fehlmenge (größte zuerst). Das gilt für die Items
  innerhalb einer Kategorie; Kategorien bleiben alphabetisch. Jedes Gerät merkt sich seine Sortierung.
- Die Summen an den Kategorien zählen immer alle Items, auch wenn gerade gefiltert wird.

**Bestände** werden als *Haben/Soll* angezeigt:

| Farbe | Bedeutung |
|---|---|
| rot | nichts vorhanden (Haben = 0) |
| gelb | angebrochen (Haben kleiner als Soll) |
| grün | vollständig (Haben mindestens Soll) |
| grau | weder Soll noch Haben |

Kategorien zeigen die Summe aller enthaltenen Items. Dabei zählt pro Item höchstens das Soll,
damit ein Überbestand bei einem Item keine Lücke bei einem anderen verdeckt.

### Fotos

Im Formular eines Items lässt sich ein Foto *aufnehmen* oder aus der Galerie *auswählen*. Die App
verkleinert es (längste Seite höchstens 1280 Pixel) und entfernt dabei Zusatzdaten wie den
Aufnahmeort. Das funktioniert auch offline: Das Foto bleibt auf dem Gerät und wird beim nächsten
Abgleich hochgeladen. Umgekehrt lädt die App alle Fotos auf jedes Gerät, damit sie ohne Internet
sichtbar sind. „…“ in der Liste bedeutet, dass ein Foto noch nicht angekommen ist.

Wird ein Foto ersetzt oder entfernt oder sein Item gelöscht, legt der nächste Abgleich die Datei in
den **Papierkorb von Google Drive**. Dort löscht Google sie nach 30 Tagen endgültig. Braucht ein
anderes Gerät das Foto nach einem Konflikt doch noch, lädt die App es wieder hoch. Ein sehr altes
Backup kann dagegen auf Fotos verweisen, die es nicht mehr gibt.

Backup-Dateien enthalten keine Fotos, nur den Verweis darauf. Ohne Synchronisation gibt es Fotos
also nur auf dem jeweiligen Gerät.

### Menü (⋮ oben rechts)

- **Synchronisation:** Verbindung zum Google Sheet einrichten, Stand ansehen, sofort abgleichen.
- **Fehlliste exportieren:** ermittelt alle Items im Sortiment, bei denen Haben kleiner als Soll
  ist, gruppiert nach Preis und Kategorie. Möglich sind *Als Text teilen* (z. B. per Messenger,
  nur auf Geräten mit Teilen-Funktion), *Text kopieren*, *CSV teilen* und *CSV herunterladen*
  (öffnet sich in Excel oder Google Tabellen).
- **Backup exportieren:** speichert das gesamte Inventar als JSON-Datei
  (`kerzen-inventar-backup-JJJJ-MM-TT.json`). Auf dem Handy über *Teilen* direkt in Google Drive
  oder „Dateien“ ablegen.
- **Backup importieren:** stellt das Inventar aus einer Backup-Datei wieder her. Vorher werden
  Inhalt und Datum des Backups mit dem aktuellen Stand verglichen. **Der aktuelle Stand auf dem
  Gerät wird dabei vollständig ersetzt**, bei eingerichteter Synchronisation danach auch der auf
  allen anderen Geräten.

### Synchronisation

Einrichtung Schritt für Schritt: [docs/apps-script-setup.md](docs/apps-script-setup.md)

Abgeglichen wird automatisch: beim Start, beim Zurückkehren in die App, sobald wieder Internet da
ist, wenige Sekunden nach einer Änderung und alle zwei Minuten, solange die App geöffnet ist. Ohne Internet lässt sich normal weiterarbeiten. Die
Anzeige oben rechts zeigt den Zustand, ein Tipp darauf öffnet die Details:

| Anzeige | Bedeutung |
|---|---|
| ✓ Synchron | alles übertragen |
| ● Ausstehend | auf diesem Gerät gespeichert, wird gleich übertragen |
| ⚠ Konflikte | dieselbe Angabe wurde auf zwei Geräten unterschiedlich geändert |
| ⚠ Sync-Fehler | Details durch Antippen |
| Offline | kein Internet, Abgleich folgt später |

**Konflikte:** Änderungen an verschiedenen Einträgen oder verschiedenen Feldern desselben Items
werden automatisch zusammengeführt. Nur bei widersprüchlichen Änderungen zeigt die App beide
Versionen, und du wählst je Angabe „Meine Version“ oder „Andere Version“. Bis dahin wird nichts
übertragen. Haben beide unabhängig voneinander dieselbe Preis-Kategorie angelegt, werden diese
automatisch zusammengelegt.

### Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| Installierte App auf dem iPhone ist leer | Zugang in der installierten App eintragen, nicht nur in Safari |
| *⚠ Sync-Fehler* | auf die Anzeige tippen, die Meldung in der [Fehlersuche](docs/apps-script-setup.md#fehlersuche) nachschlagen |
| Ein Foto zeigt dauerhaft „…“ | Das Gerät mit dem Foto muss die App einmal online öffnen, danach hier *Jetzt synchronisieren* |
| Änderungen des anderen Geräts fehlen | Dort prüfen, ob oben *✓ Synchron* steht |
| Eine neue Funktion fehlt | App ganz schließen, neu öffnen und *Aktualisieren* antippen |
| Handy verloren | [Zugang sperren](docs/apps-script-setup.md#zugang-sperren) und den neuen Schlüssel auf den übrigen Geräten eintragen |
| Neues Handy | App installieren und verbinden, das Inventar kommt aus dem Google Sheet |

---

## Entwicklung

### Voraussetzungen

| Werkzeug | Version | Zweck |
|---|---|---|
| Git | aktuell | Versionsverwaltung |
| Node.js | 26 (siehe `.node-version`) | Laufzeitumgebung für Build-Werkzeuge |
| Corepack | aktuell | stellt die im Projekt festgelegte yarn-Version bereit |
| yarn | 4.x (automatisch über Corepack) | Paketmanager |

yarn muss **nicht** separat installiert werden: Corepack lädt automatisch die Version, die in
`package.json` unter `packageManager` steht.

### Installation unter Windows

1. **Git** installieren:
   ```powershell
   winget install Git.Git
   ```
2. **nvm-windows** (Node-Versionsverwaltung) installieren. Ein bereits installiertes Node.js
   vorher über *Einstellungen → Apps* deinstallieren.
   ```powershell
   winget install CoreyButler.NVMforWindows
   ```
3. Ein **neues Terminal als Administrator** öffnen und Node.js installieren:
   ```powershell
   nvm install 26
   ```
   ```powershell
   nvm use 26
   ```
4. PowerShell erlauben, lokale Skripte auszuführen (`npm` und `yarn` starten über Skripte).
   Einmalig, ohne Administratorrechte:
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
   ```
5. **Corepack** installieren und aktivieren (ab Node 25 nicht mehr enthalten). Falls
   `corepack enable` einen Rechtefehler meldet, im Administrator-Terminal ausführen.
   ```powershell
   npm install -g corepack
   ```
   ```powershell
   corepack enable
   ```
6. Neues Terminal öffnen und prüfen:
   ```powershell
   node --version
   ```

*Alternative ohne nvm:* `winget install OpenJS.NodeJS` und danach ab Schritt 4 weiter.

### Installation unter Linux

1. **Git** über den Paketmanager installieren, z. B. Debian/Ubuntu:
   ```bash
   sudo apt install git curl
   ```
2. **nvm** installieren (Anleitung und aktueller Befehl: https://github.com/nvm-sh/nvm#installing-and-updating),
   danach das Terminal neu öffnen.
3. Node.js installieren:
   ```bash
   nvm install 26
   ```
4. **Corepack** installieren und aktivieren:
   ```bash
   npm install -g corepack
   ```
   ```bash
   corepack enable
   ```

### Projekt starten

Im Projektordner:

```bash
yarn install
```

| Befehl | Wirkung |
|---|---|
| `yarn dev` | Entwicklungsserver unter http://localhost:5173 (mit automatischem Neuladen) |
| `yarn build` | Produktions-Build in den Ordner `dist/` |
| `yarn preview` | den Build lokal ansehen (inkl. Service Worker / Offline-Verhalten) |
| `yarn check` | Typprüfung (TypeScript + Svelte) |
| `yarn test` | Unit-Tests einmalig ausführen |
| `yarn test:watch` | Unit-Tests bei jeder Änderung ausführen |

Hinweise:
- Der Service Worker (Offline-Funktion) ist nur im Build aktiv. Offline-Verhalten daher mit
  `yarn build` und `yarn preview` testen.
- Zum Testen auf dem Handy im selben WLAN: `yarn dev --host` und die angezeigte
  Netzwerk-Adresse öffnen. Offline-Funktion und Installation funktionieren dort nicht, weil
  Browser dafür HTTPS verlangen – das klappt erst über GitHub Pages.

### Projektstruktur

```
├─ .github/workflows/deploy.yml   Build + Veröffentlichung auf GitHub Pages
├─ apps-script/                   Script für das Google Sheet und seine Berechtigungen
├─ docs/                          Einrichtung der Synchronisation, Handy-Checkliste, Haftungsausschluss
├─ public/icon.svg                App-Icon (daraus werden beim Build alle PNG-Icons erzeugt)
├─ src/
│  ├─ main.ts                     Einstiegspunkt
│  ├─ app/                        App-Shell, globale Styles, Inventar- und UI-Zustand
│  ├─ ui/                         Svelte-Komponenten (tree/, dialogs/, common/)
│  ├─ domain/                     Fachlogik ohne UI (Datenmodell, Baumregeln, Merge, Formatierung)
│  ├─ data/                       lokale Speicherung (IndexedDB)
│  └─ sync/                       Verbindung zum Apps Script und Ablauf der Synchronisation
├─ tests/                         Unit-Tests (Vitest)
├─ index.html
├─ vite.config.ts                 Build- und PWA-Konfiguration
└─ PLAN.md                        Projektplan
```

---

## Veröffentlichen auf GitHub Pages

1. Repository auf GitHub anlegen (öffentlich) und den Code nach `main` pushen.
2. Einmalig: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Jeder Push auf `main` baut die App, führt Typprüfung und Tests aus und veröffentlicht sie.
   Den Fortschritt zeigt der Reiter **Actions**.
4. Adresse: `https://<github-benutzer>.github.io/<repository-name>/`

Ein Fork funktioniert genauso. Der Pfad wird automatisch aus dem Repository-Namen gebildet.

## Datenschutz

Im Repository stehen keine persönlichen Daten: keine Zugangsschlüssel, keine Script-Adressen,
keine Drive-Links und keine Inventardaten. Diese Angaben werden nur lokal auf dem jeweiligen Gerät
gespeichert. Jede Nutzergruppe verwendet ihr eigenes Google Drive.

## Haftungsausschluss

Die Nutzung erfolgt auf eigene Verantwortung, soweit gesetzlich zulässig ohne Gewährleistung und
Haftung, z. B. für Datenverlust oder Kosten. Der vollständige Text steht in
[docs/haftungsausschluss.md](docs/haftungsausschluss.md).

## Lizenz

[MIT-Lizenz](LICENSE): Der Code darf frei genutzt, verändert und weitergegeben werden, solange der
Lizenztext erhalten bleibt. Rechtlich maßgeblich für Gewährleistung und Haftung ist der Lizenztext.
