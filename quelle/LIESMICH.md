# Quellen der App

`index.html` wird aus diesen Dateien gebaut (kein Framework, nur Zusammenfügen):

    python3 quelle/build.py quelle .

- `src.html` – Gerüst, Stil, Bildschirme
- `app.js` – App-Logik (Ebenen, Scan, Gießplan, Sync, Push)
- `sun.js` – Sonnenstand und Licht-/Schattenberechnung
- `care.js` – Pflegetabelle
- `plan.json` – Grundriss (aus dem magicplan-IFC mit `ifc-auslesen.py` und `plan-erzeugen.py`, Räume und Hindernisse von Hand ergänzt)
