# Sicherheitsanforderungen

Pflanzenplan ist eine statische Web-App (GitHub Pages) ohne eigenen Server. Sie spricht nur diese Dienste an: Pl@ntNet (`my-api.plantnet.org`, Pflanzenerkennung) und die GitHub-API (`api.github.com`, Synchronisierung mit dem privaten Repo `pflanzenplan-daten`). Die Push-Mitteilungen verschickt ein GitHub-Actions-Zeitplan im privaten Repo. Die Schrift Rubik liegt im Repo selbst, es gibt keine Aufrufe bei Google Fonts.

## 1. Begrenzung von Anfragen (Rate Limiting)
- Alle ausgehenden API-Aufrufe laufen über den Begrenzer `RL`: Pl@ntNet max. 2 Anfragen je 3 s, GitHub max. 5/s.
- Antworten 503 und das GitHub-Limit werden mit Pause (Retry-After bzw. Reset-Zeit, sonst 0,8 s / 1,6 s / 3,2 s) höchstens dreimal wiederholt. Ein 429 von Pl@ntNet (Tageskontingent 500) wird nicht wiederholt, sondern erklärt.
- „Pflanze erkennen“ hat eine Abklingzeit von 4 s; Änderungen werden 1,5 s gesammelt, bevor sie hochgeladen werden.
- Der Zeitplan läuft höchstens 19-mal am Tag und sendet höchstens eine Mitteilung pro Tag (`sent.json`).
- Kein kostenpflichtiger Dienst.

## 2. Eingabeprüfung
- Alle Daten von außen – lokaler Speicher, synchronisierter Stand, eingefügte Sicherung, Pl@ntNet-Antworten, Push-Abo – werden vor der Nutzung bereinigt (`cleanS`, `cleanP`, `cleanPush`, `cleanRes`): nur bekannte Felder, IDs nach festem Muster, Zahlen begrenzt, Texte gekürzt, Datumswerte geprüft.
- Push-Endpunkte nur von bekannten Push-Diensten (Apple, Google, Mozilla, Microsoft), Schlüssel nur Base64url mit fester Länge.
- Eingabefelder haben Längenbegrenzungen; Gießabstände 1–60 bzw. 1–90 Tage.
- Fremde Texte werden vor der Anzeige maskiert (`esc`), Bilder nur als eigene JPEG-Vorschaubilder (`okImg`). Eine Content-Security-Policy erlaubt Verbindungen nur zu den oben genannten Diensten.

## 3. Keine Schlüssel im Code
- Im Quellcode und in der Git-Historie stehen keine API-Schlüssel oder Tokens (geprüft am 19.12.2026).
- Pl@ntNet-Schlüssel und GitHub-Token werden nur auf dem Gerät eingetragen, liegen nur im lokalen Speicher und werden nie hochgeladen oder in Sicherungen aufgenommen.
- Das VAPID-Schlüsselpaar wird im Browser erzeugt; der private Schlüssel wird nur angezeigt und als GitHub-Secret gespeichert, nie in der App.
- Empfohlen: Fine-grained Token nur für `pflanzenplan-daten`, nur „Contents: Read and write“, mit Ablaufdatum.

## Prüfliste vor jeder Änderung
- [ ] Neue Anfrage an einen Dienst? → in `RL` und in der Content-Security-Policy eintragen.
- [ ] Neues gespeichertes Feld? → in `cleanP`/`cleanS` aufnehmen und begrenzen.
- [ ] Neue Anzeige von fremden Texten? → `esc()` verwenden, Bilder über `okImg()`.
- [ ] Kein Schlüssel, Token oder Passwort im Code.
- [ ] `sw.js`-Version hochgezählt.
