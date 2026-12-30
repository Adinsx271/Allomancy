# Technische Prüfpunkte für 0.7 bis 1.0

## Lokale Prüfung

- Mit `npm ci` die Abhängigkeiten aus der Lockdatei installieren. `npm test`, `npm run lint` und `npm run format:check` ausführen.
- `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser -- --repeat-each=2` prüft auf diesem System die Spiel- und Editorabläufe zweimal. Ohne die Variable verwendet Playwright den installierten Standardbrowser. Andere Engines separat prüfen.
- Mit `node --expose-gc tools/measure-editor.mjs` den Export dreier Karten messen. Ein Aufwärmlauf und fünf Messungen pro Größe, jeweils Median. Der Wert für Speicher ist die Differenz von Heap und ArrayBuffer vor und nach der Serialisierung. Er ist weder der Spitzenwert noch der Gesamtverbrauch der Karte.

Bei einem lokalen Vergleich unter Node 24.22.3 sank bei 4096 × 512 Zellen mit durchgehendem Boden die Exportzeit von 24,51 auf 12,60 ms, die gemessene Speicherdifferenz von 36,56 auf 0,02 MiB. Das Hilfsraster wurde durch eine Spaltengrenze ersetzt. Für Vollraster, Undo-Kopien, viele einzelne Objekte und die gleichzeitige Editor-/Spielansicht gelten weiterhin praktische RAM- und Laufzeitgrenzen. Der Verlauf teilt unveränderte Zeilen. Weitere Optimierungen sind Änderungslisten für Objekte und abschnittsweises Laden größerer Karten. Kein neues numerisches Kartenlimit.

## Offene Integrationen

- Tutorialstände verwenden Schema 1 und Web Locks. Vor inkompatiblen Änderungen an Karten oder Ressourcen Migration und Versionswechsel prüfen.
- Bewegliche Plattformen sind zurückgestellt. Die vorhandene Pfadgeometrie ist inaktiv.
- Tastaturprofile, Menü und Standard-Gamepad mit den Browserprüfungen abdecken. An echten Geräten insbesondere Totzone, Verbindungswechsel, Autoplay und Lautstärke prüfen. Die synthetischen Effekte verwenden keine zusätzlichen Mediendateien. Die Lizenzfragen der bestehenden Assets bleiben offen.
- Vor einer Freigabe über die Demo hinaus in Firefox und WebKit testen, lange Sitzungen und Ressourcenverbrauch messen und Spielbarkeit mit echten Eingabegeräten prüfen.

## Medien und Nutzungsrechte

`node tools/audit-assets.mjs` listet Dateigröße und SHA-256 der vorhandenen Dateien sowie fehlende direkte Referenzen aus dem Spiel-HTML und der Tileset-Zuweisung im Editor. Der Befund umfasst direkte Pfade, keine rechtliche Freigabe. Aktueller Stand sind 22 referenzierte Medien mit 2 999 921 Bytes. Drei weitere Dateien liegen im Assetordner.

| Bestand                    | Nachweis und nächster Schritt                                                                                                                                                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fünf Bergkulissen          | `assets/licenses/parallax-mountain.txt` nennt Luis Zuno (@ansimuz) und CC0. Nachweis erhalten. Die PSD ist eine Arbeitsdatei.                                                                                                                                                                                                               |
| Figuren und Tileset        | Das lokale Archiv `assets/source/HTML5_Platformer-master.zip` nennt in seiner README GothicVania Cemetery Pack und Dungeon Crawl 32x32 Tiles als Quellen des Beispiels. Es enthält keine entsprechenden Bilddateien für einen Abgleich. Herkunft, Bearbeitungen, Lizenz und nötige Namensnennungen je tatsächlich verwendeter Datei prüfen. |
| Titelbild `background.png` | Kein separater Nachweis im Repository gefunden. Herkunft klären.                                                                                                                                                                                                                                                                            |
| `moonlight.mp3`            | Die Archiv-README nennt Joth als Urheber der Beispielmusik. Die Zuordnung und Nutzungsrechte der konkreten Datei sind offen.                                                                                                                                                                                                                |
| Beispielarchiv             | MIT-Hinweis im Archiv mit Copyright 2023 zerodayarcade.com. Bei Übernahmen des Codes den Hinweis berücksichtigen. Daraus ergibt sich keine pauschale Medienlizenz.                                                                                                                                                                          |

ZIP und PSD bei einer späteren Auslieferung aus dem Paket ausschließen, Lizenznachweise separat mitführen. Vor Veröffentlichung außerdem die Rechte an Titel, Welt und verwendeten Bezeichnungen klären. Keine Dateien wurden entfernt.

## Lokale Probe für 1.0

Nach `npm ci` im Projektordner ausführen. Die Skripte ändern keine Level.
Die Browserprüfungen benötigen Python 3 und Chromium. Für Playwright-eigenes
Chromium die Variable CHROMIUM_PATH weglassen.

```sh
CHROMIUM_PATH=/usr/bin/chromium node tools/stage-check.mjs
node --expose-gc tools/soak.mjs
node --expose-gc tools/measure-editor.mjs
CHROMIUM_PATH=/usr/bin/chromium node tools/measure-browser.mjs
node tools/audit-assets.mjs
```

- Das temporäre Paket enthält Spiel, Editor, Testkarten, direkte Medien und den CC0-Hinweis. Nur dieses Verzeichnis wird auf der lokalen Loopback-Adresse für die Browser-Suite bereitgestellt und danach entfernt. Vor einer Veröffentlichung müssen Rechte und endgültiger Lieferumfang separat geprüft werden.
- Der Simulationslauf verwendet eine Minute zum Aufwärmen und 60 simulierte Minuten mit Neustart alle 15 Sekunden, Wache, Trainingsziel, Fahne, Angriffen und Sprüngen. Er prüft endliche Spielerwerte, Spielzustand und Münzobergrenze. Zeitangaben messen CPU-nahe Verarbeitung ohne Rendering, Speicherwerte sind Bytes nach expliziter Speicherbereinigung.
- Die Browserprobe startet das Ausrüstungslevel über den Titel und wiederholt 30 Eingabefolgen mit Neustart. Sechs Fenster à mindestens 15 Sekunden liefern Bildabstände in ms (95. Perzentil), JS-Heap nach Bereinigung, DOM-Knoten und Listener. Keine feste Leistungsschwelle. Für Vergleichsmessungen möglichst ohne parallele Last laufen lassen.
- [Persönliche Prüfung](acceptance.md) und [Dateinachweise](asset-licenses.md) ergänzen die automatisierten Tests.

### Messprotokoll für Spielstand 432e3c7

Linux, Node 24.22.3 und Chromium 156.0.8078.79 im Headless-Betrieb, teilweise mit parallelen Tests.
97 Dateien im Testpaket, 46 Browserfälle und 181 Node-Tests bestanden.

- Simulation nach Aufwärmen bis Minute 60 mit 216 000 Schritten und 240 Neustarts. Heap nach GC von 6,06 auf 6,23 MB, Prozessspeicher von 50,59 auf 64,90 MB. Median 27,2 ms pro simulierter Minute, p95 83,4 ms.
- Chromium über mindestens 90 Sekunden mit 30 Neustarts. Nach dem ersten Messfenster 2,59 MB JS-Heap, am Ende 2,65 MB, maximal 2,71 MB. Durchgehend 37 Listener, 4656 bis 4657 DOM-Knoten. Bildabstand p95 je Fenster zwischen 16,8 und 50 ms. Längere Sitzungen auf Zielhardware bleiben zu prüfen.
- Editor mit 4096 × 512 Feldern und einfachem Boden. Median 37,11 ms Export und 0,02 MiB zusätzliche Heap- und ArrayBuffer-Belegung während des Exports. Das bestehende Raster ist darin nicht enthalten.
- Kein lokaler Firefox oder Playwright-WebKit verfügbar. Der offizielle WebKit-Download antwortete mit HTTP 403. Die Abnahme über mehrere Browser bleibt offen.

## Ortsfeste Objekte

`node tools/measure-spatial.mjs` vergleicht 2.000 Ausschnitte in einer synthetischen Reihe mit 50.000 Objekten. Der Test prüft die exakte Reihenfolge der Treffer und meldet Aufbau und Suchzeiten separat. Er misst weder Zeichnen noch Bildrate.

## Gelände und Abschnittsgrenzen

`node --expose-gc tools/measure-runtime-grid.mjs` misst Aufbau, Abfragen an 128 Positionen und 100.000 lokale Kollisionstests mit Grafikabfrage bei festem Boden. Der Median aus fünf Läufen nach einem Aufwärmlauf enthält getrennte Zeiten und die ungefähre Differenz von Heap und ArrayBuffer nach Garbage Collection. Die Speicherdifferenz ist kein Spitzenwert. Bei kleinen Werten kann Messrauschen überwiegen. Zum Vergleich denselben Skriptstand im alten Checkout ohne Zusatzoption verwenden.

`node --expose-gc tools/measure-runtime-grid.mjs --large` ergänzt sehr breite, hohe und flächige Karten. Die dichten Fälle bestehen aus einem einzigen großen Rechteck. Sie prüfen die Abhängigkeit von der Fläche. Für stark fragmentiertes Gelände sind zusätzliche Messungen mit repräsentativen Projektdaten nötig.

`node --test tests/integration/terrainChunks.test.js` vergleicht Rasterwerte und Zeichenaufrufe, prüft die Wiederherstellung verdrängter Abschnitte, Editor-Rundlauf, Türzustände und eine entfernte Wache. `npm run test:browser -- largeTerrain.spec.mjs` verschiebt die Checkpointprobe nur im Browser-Test über zwei Abschnittsgrenzen.
