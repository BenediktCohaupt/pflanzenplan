# Arbeitsprotokoll

## Projektauftrag
Die Wohnung als Draufsicht mit allen Pflanzen: Pflanzen erkennen, am passenden Platz anlegen (Sonne je Raum und Monat), ans Gießen erinnern. Läuft nur auf einem Handy im Haushalt.

**Messlatte** (aus den bisherigen Wünschen abgeleitet)
- Grundriss, Fenster und Türen stimmen mit dem Scan überein; Fehlendes wird erfragt, nicht erfunden.
- Die Lichtverteilung pro Monat steht im Vordergrund, der Sonnenlauf startet nie von selbst.
- Keine laufenden Kosten, Daten nur auf dem Gerät und im privaten Daten-Repo.
- Mitteilungen bleiben aus, bis sie jemand bewusst einschaltet.

**Rechtsstufe:** A, privat (Stand 29.12.2026). Bei neuem Nutzerkreis neu einstufen.

## 29.12.2026 – v10: aktuelle Regeln aus appbuilder, design-check, technik-check
- Kopf zeigt links den geöffneten Raum und öffnet die Raumwahl, rechts Stand und Prozent.
- Karte und Ebenen folgen beim Wischen dem Finger, nehmen Schwung mit und lassen sich greifen. Schließen läuft denselben Weg zurück.
- Alles Drückbare gibt nach; Hover nur mit Maus; weniger Bewegung und weniger Transparenz werden beachtet.
- Optionen als Gruppen mit einem Hauptknopf, Schalter für Mitteilungen, „Halten: Trennen“.
- Regler und Namensfeld ohne Browser-Standardteile; Schrittzähler beim Anlegen.
- Unveränderliche Bildteile des Sonnenlaufs und die Sonnenstände der Platzsuche werden nur einmal berechnet.
- `noindex`; Zeitplan mit festgelegten Actions und Paketen.

**Selbst entschieden**
- Blättern in der Karte folgt der Reihenfolge der offenen Liste.
- Kein ⋯-Menü je Listenzeile: Alle Aktionen stehen auf der Kartenrückseite.
- `web-push` bleibt bei 3.6.7 (keine bekannte Lücke), kein Wechsel auf Version 4 ohne Anlass.

## Offen
- Auf echtem iPhone ungetestet (Gesten, Kamera, Installation).
- Möbelpositionen sind aus Fotos abgelesen und nicht bestätigt.
