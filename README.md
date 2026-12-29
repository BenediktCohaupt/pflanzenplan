# Pflanzenplan

Unsere Wohnung von oben mit allen Pflanzen: Pflanzen per Foto erkennen, am richtigen Platz anlegen, prüfen, ob dort genug Sonne ankommt, und auf Wunsch per Push ans Gießen erinnert werden.

**App öffnen:** https://benediktcohaupt.github.io/pflanzenplan/

## Funktionen
- **Wohnung:** Draufsicht aus dem magicplan-Scan (Wände, Fenster, Türen, Balkon). Antippen eines Raums öffnet ihn, ebenso der Titel oben links (Raumwahl).
- **Lichtverteilung pro Raum:** Karte der mittleren Sonnenstunden pro Tag, Monat für Monat durchklickbar (bei klarem Himmel, mit Verschattung durch den Balkon darüber und den Sichtschutz). Der Sonnenlauf eines Tages lässt sich zur Veranschaulichung einblenden.
- **Scannen:** Foto → Erkennung mit Pl@ntNet → Raum und Platz antippen → Standort-Prüfung (zu dunkel / passt / zu viel Sonne) mit Vorschlag für einen besseren Platz → Gießplan.
- **Pflanzenkarte:** antippen dreht sie um, seitlich wischen blättert zur nächsten Pflanze der Liste. Wischen vom linken Rand geht überall eine Stufe zurück.
- **Gießplan:** fällige Pflanzen abhaken, Gießabstand je nach Pflanze, Jahreszeit und Licht.
- **Gieß-Mitteilungen (ab Werk ausgeschaltet):** einmal am Tag, frühestens zur eingestellten Uhrzeit, gesendet vom GitHub-Zeitplan im privaten Repo `pflanzenplan-daten`. GitHub startet den Zeitplan oft ein bis zweieinhalb Stunden später.

## Auf dem iPhone installieren
Safari → App öffnen → Share → „Add to Home Screen“. Mitteilungen gehen nur in der so installierten App (iOS 16.4 oder neuer).

## Einrichtung (einmalig, auf Julias iPhone)
1. **Pl@ntNet:** Konto auf https://my.plantnet.org anlegen, API-Schlüssel kopieren, „Expose my API key“ anhaken, bei „Authorized domains“ `https://benediktcohaupt.github.io` eintragen. In der App: Optionen → Pflanzenerkennung → „Schlüssel eintragen“.
2. **Synchronisierung:** Schlüssel erstellen auf https://github.com/settings/personal-access-tokens/new
   - Name: `pflanzenplan-daten`, Ablaufdatum z. B. 1 Jahr
   - Repository access: **Only select repositories** → `pflanzenplan-daten`
   - Permissions → Repository permissions → **Contents: Read and write**
   - In der App: Optionen → Synchronisierung → Schlüssel einfügen → **Verbinden**
3. **Push-Schlüssel** (nur für Mitteilungen, kann später folgen): Optionen → „Push-Schlüssel erzeugen“. Den privaten Schlüssel im Repo `pflanzenplan-daten` als Secret `VAPID_PRIVATE_KEY`, den öffentlichen als `VAPID_PUBLIC_KEY` speichern (Settings → Secrets and variables → Actions).
4. **Mitteilungen einschalten:** Optionen → Schalter „Ans Gießen erinnern“ → erlauben. Das gilt für das Gerät, auf dem du es antippst; andere Geräte ändern daran nichts. Ausschalten geht an derselben Stelle. Test: im Repo `pflanzenplan-daten` → Actions → „Gieß-Mitteilung“ → Run workflow.

**Was synchronisiert wird:** `state.json` (Pflanzen, Plätze, Gießtage) und je Pflanze ein kleines Vorschaubild unter `fotos/`. Große Fotos bleiben auf dem Handy.

Ohne Schlüssel funktioniert die App auch, speichert dann aber nur auf dem Gerät und schickt keine Mitteilungen.

## Quellen
- Grundriss: magicplan-Scan (IFC), 19.12.2026. Fenster, Türen, Wandstärken aus dem Scan; Glastür kleines Bad, Tür Arbeitszimmer und Balkonmaße nach Angabe.
- Ausrichtung: Balkon 100° (Kompass), Standort Dortmund (auf ca. 1 km gerundet).
- Sonnenstand: NOAA-Näherung; Licht: grobe Näherung aus direkter Sonne und Himmelslicht durch die Fenster.
- Pflanzenerkennung: Pl@ntNet API (kostenlos, 500 Erkennungen pro Tag).
- Pflegewerte: eingebaute Tabelle für gängige Zimmerpflanzen, je Pflanze anpassbar.

## Dateien
- `index.html` – die App (Grundriss-Daten, Sonnenberechnung, Pflegetabelle eingebaut)
- `sw.js`, `manifest.webmanifest`, `icon-*.png` – Installation, Offline-Start, Push-Empfang

## Rechtliches
Private App für den eigenen Haushalt (Stufe A): ohne Impressum, für Suchmaschinen gesperrt (`noindex`). Beim Öffnen wird nichts von fremden Servern geladen. Sollen andere sie nutzen, vorher neu einstufen. Technischer Check, keine Rechtsberatung.

## Sicherheit
Siehe [SECURITY.md](SECURITY.md).

## Gestaltung: verschachtelte Ecken
Innerer Radius = äußerer Radius − Rahmen − Abstand, nie unter der Hälfte des äußeren Radius. Die Werte stehen kommentiert am Ende des ersten Stilblocks in `index.html`.
