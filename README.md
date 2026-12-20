# KerzenInventar

Private Inventar-App als **Progressive Web App (PWA)** für Android und iOS.

- läuft im Browser und lässt sich wie eine App auf den Home-Bildschirm legen – ohne App-Store
- funktioniert offline
- synchronisiert über eine Datei im **eigenen** Google Drive (ab Etappe 4)
- verursacht keine Kosten

Details zu Architektur und Planung: [PLAN.md](PLAN.md)

> **Stand:** Etappe 1 (Grundgerüst). Die App startet, ist offline-fähig und installierbar,
> enthält aber noch keine Inventar-Funktionen.

---

## App nutzen (ohne Entwicklungsumgebung)

Wer die App nur benutzen möchte, braucht nichts zu installieren außer einem aktuellen Browser.

1. Die veröffentlichte Adresse öffnen, z. B. `https://<github-benutzer>.github.io/KerzenInventar/`
2. Zum Home-Bildschirm hinzufügen:
   - **Android (Chrome):** Menü ⋮ → *App installieren* bzw. *Zum Startbildschirm hinzufügen*
   - **iOS (Safari):** Teilen-Symbol → *Zum Home-Bildschirm*
     (unter iOS unbedingt über Safari und den Home-Bildschirm nutzen – nur so bleiben die
     Daten dauerhaft gespeichert)
3. Die App einmal online öffnen. Danach startet sie auch ohne Internet.

Gibt es eine neue Version, erscheint unten ein Hinweis mit dem Knopf *Aktualisieren*.

Die Einrichtung der Synchronisation über Google Drive wird mit Etappe 4 beschrieben.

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
├─ public/icon.svg                App-Icon (daraus werden beim Build alle PNG-Icons erzeugt)
├─ src/
│  ├─ main.ts                     Einstiegspunkt
│  ├─ app/                        App-Shell, globale Styles, globaler Zustand
│  ├─ ui/                         Svelte-Komponenten
│  └─ domain/                     Fachlogik ohne UI (Baum, Merge, Formatierung)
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
