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

### Editorzeilen bei großen Karten

`node --expose-gc tools/measure-editor-rows.mjs` misst das Einlesen eines normalisierten Entwurfs, eine unabhängige Kopie beider Raster und die Rückwandlung ins Levelmodell. Jede Karte hat ein Ziel am rechten Rand. Der Heapwert ist die Differenz nach Speicherbereinigung einschließlich der gehaltenen Rasterkopie. Er erfasst weder Spitzenverbrauch noch Browserdarstellung oder JSON-Text. Für den Vergleich dasselbe Messskript auch unter `tools/` der Basis `dc34d62` ausführen.

Median aus fünf Läufen je Karte mit Node 24.22.3 im Cloud-Workspace, jeweils vorher → nachher.

| Breite × Höhe, Bodenzeilen |    Heap (MiB) |  Import (ms) |    Kopie (ms) |   Export (ms) |
| -------------------------- | ------------: | -----------: | ------------: | ------------: |
| 8192 × 512, 0              | 128,11 → 0,20 | 36,99 → 0,24 |  44,07 → 0,54 |  26,86 → 0,56 |
| 8192 × 512, 4              | 128,12 → 1,20 | 33,68 → 0,39 |  44,06 → 0,73 |  28,63 → 2,26 |
| 512 × 8192, 4              | 129,75 → 1,33 | 44,20 → 1,20 |  63,91 → 0,74 |  35,06 → 0,21 |
| 4096 × 512, 508            | 64,11 → 63,67 | 18,72 → 8,46 | 27,65 → 31,52 | 33,50 → 34,36 |

Dichte Karten sparen kaum Speicher. Die Kopie und der Export waren dort etwas langsamer. Die Messwerte hängen von Laufzeit und Systemlast ab. Die Zeilenanzahl bleibt proportional zur Höhe. Weit rechts gesetzte oder wieder entfernte Zellen können lange Zeilen hinterlassen. Export benötigt zusätzlich einen Spaltenpuffer. Bereichskopien erfassen auch Leerraum im ausgewählten Rechteck. Bei Karten mit verstreuten Einzelzellen über die gesamte Breite wäre eine Aufteilung in Spaltenabschnitte separat zu messen.

### Horizontale Editorabschnitte

`node --expose-gc tools/measure-editor-sections.mjs` prüft entfernte Objekte und breite Bodenflächen. Für den Vergleich das identische Skript in einem separaten Checkout der Basis `2037092` unter `tools/` ausführen. Jeweils fünf Durchläufe pro Fall, Median, Node 24.22.3, ohne parallele Browserprüfung. Der Heap enthält Entwurf und eine Kopie beider Raster nach Speicherbereinigung. Die Zeiten messen Modelloperationen ohne Dateizugriff, DOM oder JSON-Text.

| Karte                    |    Heap (MiB) |   Import (ms) |    Kopie (ms) |   Export (ms) |
| ------------------------ | ------------: | ------------: | ------------: | ------------: |
| 1.048.576 × 16.384, Rand |  66,51 → 2,52 |   2,27 → 2,70 | 342,11 → 3,20 |  38,26 → 0,70 |
| 4096 × 512, Voll         | 63,48 → 63,48 |   7,22 → 8,68 | 26,51 → 31,84 |  37,42 → 9,81 |
| 32.768 × 64, Voll        | 59,01 → 59,01 | 19,46 → 17,25 | 15,31 → 13,10 |  31,52 → 7,13 |
| 32.768 × 64, Hälften     | 59,01 → 59,01 | 25,73 → 24,47 | 22,72 → 19,60 | 29,65 → 37,99 |

Die Randkarte enthält Schalter und Tür beidseits einer Abschnittsgrenze, acht feste Zellen und ein Ziel rechts unten. Die dichten Karten sind ab der sechsten Zeile über die ganze Breite gefüllt. Bei „Hälften“ haben die zwei Seiten unterschiedliche Grafiken. Nur zusammenhängende, einheitliche Rechtecke über die gesamte Breite erlauben das Überspringen bereits geprüfter Zeilen. Beim geteilten Boden war der Export in diesem Lauf langsamer. Zeitmessungen schwanken mit Speicherbereinigung und Systemlast.

`node --test tests/integration/editorSections.test.js` prüft Kopie, Referenzen, Größenwechsel, Verlauf und Flächengrenzen. Der große Fall in `tests/browser/playtest.spec.mjs` importiert eine Karte dieser Randgröße mit einem Metallobjekt rechts unten, zählt Zeichenoperationen bei 100 Prozent Zoom und prüft im zweimaligen Direkttest dessen Position. Die Speicherwarnung wird für diese synthetische Karte bestätigt.

### Tutorialstart und Schreibschutz in mehreren Tabs

`tests/browser/title.mjs` wartet auf die sichtbare, aktivierte Startschaltfläche im Titelzustand. In der bisher eingesetzten Playwright-Version wertete `waitForFunction` das Promise der asynchronen Prüfbedingung sofort als wahr. Das später aufgelöste Ergebnis konnte trotzdem `false` sein. Die Tasteneingabe erreichte dann eine Seite ohne fertiges Spielmenü.

- Kontrollversuch unter Chromium auf Basis `6ce349b`. Die Antwort auf `**/levels/tutorial/manifest.json` per Playwright-Route um 800 ms verzögern. Beim ersten Start bzw. nach Freigabe des ersten Tabs und Neuladen des zweiten den alten Rückgabewert über `JSHandle.jsonValue()` prüfen. In je vier Durchläufen lieferte die alte Prüfung vorzeitig `false`. Enter bzw. Entf blieb wirkungslos. Mit sichtbarem Startknopf gelangen 15 Übergaben einschließlich drei mit 3400 ms Verzögerung.
- Die Mehrtab-Prüfung kontrolliert per `navigator.locks.query()` genau eine exklusive Sperre, den Schreibschutz des zweiten Tabs trotz eines neueren manuellen Spielstands, die Freigabe beim Schließen sowie die Übernahme nach Neuladen. Vor der Übernahme dürfen auch direkte Speicher- und Löschversuche den gespeicherten Text nicht ändern.
- Wiederholen mit `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser -- tests/browser/tabs.spec.mjs tests/browser/tutorial.spec.mjs --grep 'Zweiter Tab|Zehn Lektionen' --repeat-each=3 --workers=1`.
- Auf diesem Runner fehlen Playwright Firefox 1589 und WebKit 2413. Der HTTPS-Proxy lehnte bereits den Verbindungsaufbau für beide offiziellen Playwright-Downloadadressen mit HTTP 403 ab. Auf einem entsprechend ausgestatteten Runner ohne gesetztes `CHROMIUM_PATH` die Tests für Menüs, Viewport, Tutorial und Tabs mit `--browser=firefox` bzw. `--browser=webkit` wiederholen.
