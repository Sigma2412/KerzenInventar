# Synchronisation einrichten

Einmalig pro Haushalt, geht am besten am PC. **Eine** Person richtet das Google Sheet mit dem
Script ein. Danach werden auf jedem Gerät nur noch Adresse und Zugangsschlüssel eingetragen. Die
anderen Personen brauchen dafür kein Google-Konto.

## 1. Google Sheet mit Script anlegen

1. In Google Drive ein leeres Google Sheet anlegen, z. B. `KerzenInventar`.
2. **Im geöffneten Sheet** *Erweiterungen → Apps Script* wählen. Das Script muss auf diesem Weg
   entstehen, damit es mit dem Sheet verbunden ist. Ein Script, das direkt in Drive oder auf
   script.google.com angelegt wurde, funktioniert nicht.
3. Im Editor den vorhandenen Code in `Code.gs` vollständig löschen, den Inhalt von
   [`apps-script/Code.gs`](../apps-script/Code.gs) einfügen und speichern (Strg + S).

## 2. Zugangsschlüssel erzeugen

1. Oben in der Funktionsauswahl `einrichten` wählen und auf *Ausführen* klicken.
2. Google fragt nach der Berechtigung. Dabei kann der Hinweis erscheinen, dass Google die App
   nicht überprüft hat. Das ist bei eigenen Scripts normal: *Erweitert → … öffnen* und dann
   zulassen. Angefragt wird nur der Zugriff auf dieses eine Google Sheet.
3. Unten im Ausführungsprotokoll steht jetzt `Zugangsschlüssel für die App: …`. Diesen Schlüssel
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

Ändert sich `Code.gs` im Repository, den neuen Code einfügen und speichern. Danach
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
| Das Script muss im Google Sheet … angelegt sein | Script ist nicht mit einem Sheet verbunden, siehe Schritt 1 |

Das Tabellenblatt `Daten` nicht von Hand bearbeiten. Zum Sichern und Wiederherstellen ist
*Backup exportieren/importieren* in der App gedacht.
