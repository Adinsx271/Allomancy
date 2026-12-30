# Technische Prüfpunkte für 0.7 bis 1.0

## Lokale Prüfung

- Mit `npm ci` die Abhängigkeiten aus der Lockdatei installieren. `npm test`, `npm run lint` und `npm run format:check` ausführen.
- `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser -- --repeat-each=2` prüft auf diesem System die Spiel- und Editorabläufe zweimal. Ohne die Variable verwendet Playwright den installierten Standardbrowser. Andere Engines separat prüfen.
- Mit `node --expose-gc tools/measure-editor.mjs` den Export dreier Karten messen. Ein Aufwärmlauf und fünf Messungen pro Größe, jeweils Median. Der Wert für Speicher ist die Differenz von Heap und ArrayBuffer vor und nach der Serialisierung. Er ist weder der Spitzenwert noch der Gesamtverbrauch der Karte.

Bei einem lokalen Vergleich unter Node 24.22.3 sank bei 4096 × 512 Zellen mit durchgehendem Boden die Exportzeit von 24,51 auf 12,60 ms, die gemessene Speicherdifferenz von 36,56 auf 0,02 MiB. Das Hilfsraster wurde durch eine Spaltengrenze ersetzt. Für Vollraster, Undo-Kopien, viele einzelne Objekte und die gleichzeitige Editor-/Spielansicht gelten weiterhin praktische RAM- und Laufzeitgrenzen. Der Verlauf teilt unveränderte Zeilen. Weitere Optimierungen sind Änderungslisten für Objekte und abschnittsweises Laden größerer Karten. Kein neues numerisches Kartenlimit.

## Offene Integrationen

- `simulation/worldSnapshot.js` erfasst einen prüfbaren Zustand der aktuellen Karte. Objekt-IDs ersetzen Trefferreferenzen. Getestet sind verbrauchte Phiolen, Türen, Schalter, getragene Waffen, Ressourcen und Münzen. Das Modul ist nicht in die Spielschleife eingebunden. Vor einem Speicherformat sind Aktivierung, Rücksetzpunkt, Umgang mit laufenden Aktionen, Versionsmigration und Wiederherstellung der Referenzen zu klären. Der Abzug ist kein vollständiger Spielstand.
- `simulation/pathGeometry.js` berechnet nur die umschließende Fläche einer geraden Translation. Bei diagonalen Bahnen ist das eine Vorauswahl. Exakte Kollisionen, Mitnahme, Quetschfälle, Ankerwirkung und Zeitverlauf sind offen.
- `InputController` akzeptiert optional eine Belegung pro Sitzung. Menü, Persistenz, Hinweise zu geänderten Tasten, Browser-Sondertasten und Gamepad bleiben offen. Es gibt keine neue Standardbelegung. Bei kurzen Fenstern wird das Bild proportional verkleinert.
- Vor einer Freigabe über die Demo hinaus in Firefox und WebKit testen, lange Sitzungen und Ressourcenverbrauch messen und Spielbarkeit mit echten Eingabegeräten prüfen.

## Medien und Nutzungsrechte

`node tools/audit-assets.mjs` listet Dateigröße und SHA-256 der vorhandenen Dateien sowie fehlende direkte Referenzen aus dem Spiel-HTML und der Tileset-Zuweisung im Editor. Der Befund umfasst direkte Pfade, keine rechtliche Freigabe. Aktueller Stand sind 22 referenzierte Medien mit 2 999 921 Bytes. Drei weitere Dateien liegen im Assetordner.

| Bestand                    | Nachweis und nächster Schritt                                                                                                                                                                                                                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fünf Bergkulissen          | `assets/parallax_mountain_pack/license.txt` nennt Luis Zuno (@ansimuz) und CC0. Nachweis erhalten. Die PSD ist eine Arbeitsdatei.                                                                                                                                                                                                    |
| Figuren und Tileset        | Das lokale Archiv `assets/HTML5_Platformer-master.zip` nennt in seiner README GothicVania Cemetery Pack und Dungeon Crawl 32x32 Tiles als Quellen des Beispiels. Es enthält keine entsprechenden Bilddateien für einen Abgleich. Herkunft, Bearbeitungen, Lizenz und nötige Namensnennungen je tatsächlich verwendeter Datei prüfen. |
| Titelbild `background.png` | Kein separater Nachweis im Repository gefunden. Herkunft klären.                                                                                                                                                                                                                                                                     |
| `moonlight.mp3`            | Die Archiv-README nennt Joth als Urheber der Beispielmusik. Die Zuordnung und Nutzungsrechte der konkreten Datei sind offen.                                                                                                                                                                                                         |
| Beispielarchiv             | MIT-Hinweis im Archiv mit Copyright 2023 zerodayarcade.com. Bei Übernahmen des Codes den Hinweis berücksichtigen. Daraus ergibt sich keine pauschale Medienlizenz.                                                                                                                                                                   |

ZIP und PSD bei einer späteren Auslieferung aus dem Paket ausschließen, Lizenznachweise separat mitführen. Vor Veröffentlichung außerdem die Rechte an Titel, Welt und verwendeten Bezeichnungen klären. Keine Dateien wurden entfernt.
