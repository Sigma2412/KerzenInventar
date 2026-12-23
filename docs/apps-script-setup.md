# Synchronisation einrichten

Einmalig pro Haushalt, geht am besten am PC. **Eine** Person richtet das Google Sheet mit dem
Script ein. Danach werden auf jedem Gerät nur noch Adresse und Zugangsschlüssel eingetragen. Die
anderen Personen brauchen dafür kein Google-Konto.

> **Beta, Nutzung auf eigene Verantwortung:** Das Script schreibt in dein Google Sheet und legt
> Dateien in deinem Google Drive an. Bitte ein neues, leeres Sheet verwenden und den
> [Haftungsausschluss](haftungsausschluss.md) beachten.

## 1. Google Sheet mit Script anlegen

1. In Google Drive ein leeres Google Sheet anlegen, z. B. `KerzenInventar`.
2. **Im geöffneten Sheet** *Erweiterungen → Apps Script* wählen. Das Script muss auf diesem Weg
   entstehen, damit es mit dem Sheet verbunden ist. Ein Script, das direkt in Drive oder auf
   script.google.com angelegt wurde, funktioniert nicht.
3. Im Editor den vorhandenen Code in `Code.gs` vollständig löschen, den Inhalt von
   [`apps-script/Code.gs`](../apps-script/Code.gs) einfügen und speichern (Strg + S).
4. Links beim Zahnrad *Projekteinstellungen* das Häkchen bei *Manifestdatei „appsscript.json“ im
   Editor anzeigen* setzen. Zurück im Editor die Datei `appsscript.json` öffnen, den Inhalt durch
   den von [`apps-script/appsscript.json`](../apps-script/appsscript.json) ersetzen und speichern.
   Diese Datei legt fest, worauf das Script zugreifen darf.

## 2. Zugangsschlüssel erzeugen

1. Oben in der Funktionsauswahl `einrichten` wählen und auf *Ausführen* klicken.
2. Google fragt nach der Berechtigung. Dabei kann der Hinweis erscheinen, dass Google die App
   nicht überprüft hat. Das ist bei eigenen Scripts normal: *Erweitert → … öffnen* und dann
   zulassen. Alle angezeigten Berechtigungen müssen angehakt sein:
   - dieses eine Google Sheet lesen und bearbeiten
   - nur Drive-Dateien, die das Script selbst angelegt hat (für die Fotos)
   - Verbindung zu einem externen Dienst. Gemeint ist Google Drive selbst, zum Herunterladen der
     Fotos; andere Adressen sind in `appsscript.json` ausgeschlossen.
3. Dabei entsteht in Google Drive der Ordner `KerzenInventar_Bilder`. Im Protokoll muss
   `Bilder: Test erfolgreich` stehen, dahinter ein Link zum Ordner. Er liegt zunächst direkt in
   *Meine Ablage*. Wer ihn neben dem Google Sheet haben möchte, verschiebt ihn einmal dorthin, z. B.
   nach `KerzenInventar/KerzenInventar_Bilder`. Das Script findet ihn trotzdem und legt neue Fotos
   dort ab. Automatisch geht das nicht, weil das Script den Ordner des Sheets nicht sehen darf.
4. Unten im Ausführungsprotokoll steht außerdem `Zugangsschlüssel für die App: …`. Diesen Schlüssel
   kopieren. Erneutes Ausführen von `einrichten` zeigt denselben Schlüssel wieder an.

## 3. Als Web-App bereitstellen

1. Oben rechts *Bereitstellen → Neue Bereitstellung*.
2. Beim Zahnrad *Web-App* auswählen und einstellen:
   - **Ausführen als:** Ich
   - **Zugriff:** Jeder (nicht „Jeder mit Google-Konto“)
3. *Bereitstellen* klicken und die **Web-App-URL** kopieren. Sie endet auf `/exec`.
4. Zum Prüfen die URL im Browser öffnen. Es erscheint „KerzenInventar-Sync ist erreichbar.“

„Jeder“ bedeutet: Das Script ist ohne Google-Anmeldung aufrufbar. Daten gibt es nur mit dem
richtigen Zugangsschlüssel heraus. **URL und Schlüssel deshalb nicht veröffentlichen** und nicht
ins Repository eintragen.

## 4. Geräte verbinden

1. In der App *⋮ → Synchronisation* öffnen, URL und Zugangsschlüssel einfügen, *Verbinden*.
2. Auf jedem weiteren Gerät wiederholen. Am einfachsten schickt man sich beides über einen
   privaten Messenger.

Zuerst das Gerät verbinden, auf dem das aktuelle Inventar liegt. Vorhandene Daten auf weiteren
Geräten werden mit dem Google Sheet zusammengeführt, nicht überschrieben.

## Script später aktualisieren

Ändert sich `Code.gs` oder `appsscript.json` im Repository, den neuen Inhalt einfügen und
speichern. Dann `einrichten` ausführen und eventuell neue Berechtigungen bestätigen. Der
Zugangsschlüssel bleibt dabei gleich. Danach
*Bereitstellen → Bereitstellungen verwalten → Bearbeiten (Stift) → Version: Neue Version →
Bereitstellen*. So bleibt die URL gleich. Über *Neue Bereitstellung* entstünde eine neue URL.

## Zugang sperren

Im Script-Editor unter *Projekteinstellungen → Script-Eigenschaften* den Eintrag `SECRET` löschen
und `einrichten` erneut ausführen. Danach gilt nur noch der neue Schlüssel.

## Fehlersuche

| Meldung in der App | Ursache |
|---|---|
| Der Zugangsschlüssel ist falsch | Schlüssel neu kopieren (`einrichten` ausführen) |
| „einrichten“ noch nicht ausgeführt | Schritt 2 nachholen |
| Google Drive ist nicht erreichbar | kein Internet, oder *Zugriff* steht nicht auf „Jeder“ |
| Unerwartete Antwort von Google | falsche URL, oder *Zugriff* steht nicht auf „Jeder“ |
| Fotos: Im Script fehlt der Zugriff für Bilder | `appsscript.json` fehlt oder ist veraltet: Schritt 1.4 und „Script später aktualisieren“ |
| … Fotos konnten noch nicht aus Google Drive entfernt werden: App und Script passen nicht zusammen | alter Stand von `Code.gs`: siehe „Script später aktualisieren“ |
| Fotos: App und Script passen nicht zusammen | alter Stand von `Code.gs`, oder es wurde keine *Neue Version* bereitgestellt |
| Das Script muss im Google Sheet … angelegt sein | Script ist nicht mit einem Sheet verbunden, siehe Schritt 1 |

Dateien im Ordner `KerzenInventar_Bilder` nicht umbenennen, sonst findet die App die Fotos nicht
mehr. Das Tabellenblatt `Daten` nicht von Hand bearbeiten. Zum Sichern und Wiederherstellen ist
*Backup exportieren/importieren* in der App gedacht.
