# Allomancy Level-Editor

Der Editor ist in native ES-Module aufgeteilt. Sein Datenmodell verwendet dieselbe Normalisierung und Validierung aus `shared/levels/levelModel.js` wie das Hauptspiel. Dadurch wird ein importiertes Level beim Export nicht mehr durch eine zweite, abweichende Formatimplementierung verarbeitet.

Der Editor ist ein eigenständiges Browserprogramm für das JSON-Levelsystem des Hauptspiels. Er benötigt keine zusätzlichen Bibliotheken und kann über denselben lokalen Webserver unter `/level-editor/` geöffnet werden.

## Entwurf direkt spielen

Mit **▶ Testen** startet das aktuell geöffnete Level direkt im Editor. Ein Export ist dafür nicht nötig. Mit **Esc** pausiert das Spiel. **Zurück zum Editor** beendet die Testsitzung und behält den Entwurf. Jeder neue Test startet mit frischen Spielwerten.

Der Test übernimmt eine Kopie des Entwurfs und aller über Ausgänge erreichbaren Projektlevel. Das eingestellte Startlevel bleibt unverändert. Bei fehlenden Folgeleveln, blockiertem Spawn oder ungültigen Türverweisen erscheint eine Fehlermeldung. Ein Entwurf ohne Ausgang lässt sich zum Ausprobieren starten. Unverbundene Dateien blockieren den Test nicht. Große Karten benötigen zusätzlich Speicher für die Spielraster.

## Arbeitsablauf

1. Ein neues Level anlegen oder in „Projekt“ eine vorhandene Datei aus `../levels/` öffnen.
2. Geometrie und Objekte auf dem Raster platzieren.
3. Die Meldungen unter „Validierung“ prüfen.
4. Das Level exportieren und die JSON-Datei in `../levels/` ablegen.
5. Das Level zum Projekt hinzufügen, das Startlevel wählen und `manifest.json` exportieren.

Der Editor lädt beim Start das Manifest und die darin aufgeführten Level. Die Projektansicht erlaubt das Hinzufügen und Entfernen von Leveldateien, die Auswahl des Startlevels und den Wechsel zwischen geladenen Leveln. Der Verbindungsgraph zeigt die mit Ausgängen erzeugten Übergänge. Die Projektvalidierung meldet fehlende Dateien und Ziele, ungültige Schalter-Tür-Zuordnungen, Zyklen und vom Start aus unerreichbare Level.

Browser können bestehende Projektdateien nicht ohne zusätzliche Dateisystemberechtigung direkt überschreiben. Deshalb werden Level und Manifest weiterhin als Downloads exportiert und anschließend in `../levels/` abgelegt. Der aktuelle Levelentwurf wird zusätzlich automatisch im lokalen Browserspeicher gesichert.

## Tileset und Varianten

Alle 640 Rasterzellen aus `assets/tilesets/Tileset.png` sind verfügbar. Sie sind nach ihrem tatsächlichen Bildinhalt in 40 aufklappbare Familien mit jeweils 16 Varianten sortiert, beispielsweise „Gras- und Erdkanten“, „Verliesmauern und Pflaster“, „Steinrahmen und Runen“ oder „Waffen und Werkzeuge“. Jede Vorschau besitzt den Namen ihrer Familie und eine eindeutige Variantennummer. Die Pipette übernimmt neben dem Blocktyp auch die konkrete Tileset-Variante. Beim Start prüft der Editor automatisch, dass jeder Tileset-Index genau einem Untermenü zugeordnet ist und kein Tile fehlt.

Beim Export erhält jede Fläche beziehungsweise jedes Objekt einen `tile`-Index. Der Index bezeichnet die Position im Tileset von links nach rechts und anschließend von oben nach unten. Fehlt `tile` in einer älteren Datei, verwenden Editor und Hauptspiel weiterhin die bisherigen Standardgrafiken.

## Levelübergänge

Jeder Ausgang erscheint in der Objektliste mit einem Feld „Folgelevel“. Dort wird der Dateiname aus `levels/manifest.json` eingetragen, beispielsweise `level-03.json`. Läuft der Editor über den lokalen Webserver, werden die Manifest-Einträge als Vorschläge angezeigt und unbekannte Namen als Validierungsfehler markiert. Mehrere Ausgänge dürfen auf unterschiedliche Level verweisen.

Bleibt das Feld leer, beendet dieser Ausgang das Spiel. Es gibt keinen automatischen Wechsel zum nächsten Manifest-Eintrag; dadurch bleiben Übergänge auch nach einer Neusortierung des Manifests eindeutig.

## Levelobjekte

Feste Flächen bilden ausschließlich die kollidierende Grundgeometrie. Metallblöcke, Ausgänge, Türen, Schalter und Gefahren werden separat unter `objects` gespeichert und besitzen eindeutige IDs. Ein Schalter kann über „Zieltür-ID“ eine Tür im selben Level dauerhaft öffnen. Türen dürfen anfangs geöffnet sein. Gefahren beenden bei Berührung den aktuellen Versuch.

Mit dem Eigenschaften-Werkzeug lässt sich ein Feld dauerhaft auswählen. Der Bereich „Eigenschaften“ zeigt Position, Typ, Tileset-Grafik und Kollisionsverhalten. Dort können der Typ und der Tileset-Index sowie die objektspezifischen Werte wie ID, Folgelevel, Zieltür, Türzustand und Gefahrenschaden geändert werden. Die Änderungen unterstützen Rückgängig und Wiederholen.

## Bedienung

- Linke Maustaste: zeichnen oder Werkzeug anwenden
- Rechte Maustaste: temporär radieren
- Mausrad: um den Cursor zoomen
- Mittlere Maustaste oder Leertaste: Ansicht verschieben
- `B`: Pinsel
- `R`: Rechteck
- `E`: Radierer
- `I`: Pipette
- `P`: Eigenschaften eines Feldes anzeigen und bearbeiten
- `H`: Handwerkzeug
- `1` bis `7`: festen Block, Metall, Ausgang, Spawnpunkt, Tür, Schalter oder Gefahr wählen
- `F`: Level in die Ansicht einpassen
- `Strg+Z` / `Strg+Y`: rückgängig / wiederholen
- `Strg+S`: JSON exportieren

Import ist über die Schaltfläche oder per Drag-and-drop möglich. Der Export fasst zusammenhängende feste Tiles automatisch zu rechteckigen `areas` zusammen und schreibt alle interaktiven Levelobjekte separat unter `objects`.

## Trainingsziele

Mit `9` oder **Trainingsziel** eine stationäre Scheibe auswählen und auf ein freies Feld setzen. Im Level wird sie als Objekt vom Typ `training` gespeichert. Sie blockiert weder die Figur noch Münzen. Für einen Test `levels/test/combat/training.json` importieren, den Export lokal unter diesem Namen ins Trainingsverzeichnis legen und `/?test=combat` neu laden. Trefferzustände sind nur während des Spiels aktiv und gehören nicht zum Export.

## Wache

Mit `0` oder **Wache** das Feld für die Füße setzen. Direkt darunter muss fester Boden liegen, im Feld darüber darf nichts den Körper blockieren. Ein „W“ markiert die Position. Die Wache ist kein fester Block.

Unter **Wachenwerte** in der Objektliste oder im Eigenschaftenwerkzeug lassen sich die Startwerte je Wache ändern. Für die Entfernungen gilt Reichweite ≤ Sicht ≤ Verfolgung. Den Standard für neue Wachen legt `GUARD` in `shared/config/config.js` fest.

| Feld im JSON | Standard | Bedeutung                                                                            |
| ------------ | -------: | ------------------------------------------------------------------------------------ |
| health       |        6 | Lebenspunkte                                                                         |
| sight        |      300 | Erkennung in Pixeln                                                                  |
| pursuit      |      420 | Verfolgung in Pixeln                                                                 |
| reach        |       48 | Schlagweite in Pixeln                                                                |
| windup       |     0,35 | Vorbereitung in Sekunden                                                             |
| damage       |       15 | Schaden je Treffer                                                                   |
| recovery     |      1,2 | Pause in Sekunden                                                                    |
| patrolTiles  |        3 | Patrouillenradius in Feldern je Seite, 0 für einen festen Wachposten ohne Patrouille |

Zum Testen `levels/test/guards/watch.json` importieren und die exportierte Datei lokal unter diesem Namen speichern. Anschließend `/?test=guards` neu laden. Die Objektart heißt `guard`. Laufende Treffer, Position und KI-Zustand werden beim Export nicht gespeichert.

### Ausrüstung kombinieren

`levels/test/gear/watch.json` enthält zwei Wachen für `/?test=gear`. In **Wachenwerte** lassen sich **Metallrüstung** und **Metallwaffe** unabhängig aktivieren. Beide Häkchen aus ergibt die bisherige metallfreie Wache mit Holzkeule. Jeder Export verwendet denselben Typ `guard`. Bei alten Wachen ohne Ausstattung bleiben die Zusatzfelder aus.

- Körpermasse `bodyMass` startet bei 60. Die Rüstung ergänzt `armorMass` 30 und `armorMetal` 1.
- Die Waffe ergänzt `weaponMass` 5 und `weaponMetal` 0,5. Die Haltekraft `grip` beginnt bei 30 000 Simulationseinheiten, die Aufnahmereichweite `pickupRange` bei 36 px.
- `unarmedDamage` startet bei 5 und muss eine positive ganze Zahl unter dem bewaffneten Schaden sein. Alle Ausrüstungswerte sind positiv. Die Standardwerte stehen in `EQUIPMENT` in `shared/config/config.js`.

## Bereiche und Dateiversion

Mit **C** oder **Kopieren** ein Rechteck aufziehen. Danach markiert die Maus die linke obere Ecke der Kopie. Klicken fügt alle Zellen inklusive leerer Felder ein. **V** wählt den letzten Bereich erneut, **Esc** beendet das Werkzeug. Die Kopie bleibt nur während der Editorsitzung verfügbar. Der Spawn bleibt unverändert. **Strg+Z** macht das Einfügen in einem Schritt rückgängig.

Kopierte Objekte erhalten neue IDs. Ein mitkopierter Schalter verweist auf seine mitkopierte Tür. Externe Türverweise bleiben bei passender ID erhalten. Fehlende Türen, blockierte Spawnpunkte, ungültige Wachenpositionen oder ein Überstand verhindern die gesamte Änderung.

Exporte und lokale Entwürfe enthalten `formatVersion: 1`. Frühere Level ohne Versionsfeld bleiben lesbar. Unbekannte Versionen werden vor dem Rasteraufbau abgewiesen.

Die **Metallmenge** eines festen Metallblocks ist positiv. Der bisherige Standard 1 bleibt ohne Eintrag erhalten. Der Wert skaliert die vorhandene Kraftkurve. Der Block bleibt fest. Beim Umbenennen einer Tür übernimmt der Editor die neue ID für alle zugehörigen Schalter. Doppelte IDs werden abgewiesen.

## Schutz des Entwurfs

Der Editor behält die Priorität bereits vorhandener Objekte bei Import und Export bei. Kann eine lokale Sicherung etwa wegen einer unbekannten Formatversion nicht gelesen werden, bleibt sie erhalten. Das automatische Speichern ist dann für diese Sitzung gesperrt. Neue Arbeiten über **Exportieren** separat sichern.

Bei großen Karten sparen leere Zeilen und unbeschriebene Zeilenenden Speicher. Einzelne entfernte Objekte lassen sich bearbeiten, ohne beim Sichern der Zeile alle dazwischenliegenden Leerstellen zu kopieren. Große rechteckige Auswahlen enthalten weiterhin alle Felder im markierten Bereich. Die Warnung kalkuliert weiterhin vorsichtig mit vollständig belegten Zeilen.

Vor speicherintensiven Rasteroperationen erscheint eine Warnung mit einer Schätzung. Der Editor nutzt dafür verfügbare Browserangaben oder bei fehlenden Angaben eine Warnschwelle von 256 MiB. Abbrechen erhält den aktuellen Entwurf. Die Warnung ist kein Größenlimit und garantiert nicht, dass der Browser genug Speicher hat. Rückgängig-Schritte teilen unveränderte Rasterzeilen. Änderungen vieler Zeilen oder sehr viele Objekte können weiterhin erheblichen Speicher beanspruchen.

## Checkpoints

**Checkpoint** auswählen, eine Flagge auf ein freies Feld setzen und mit **▶ Testen** starten. Die Flagge blockiert keine Bewegung. Der Eintritt speichert die tatsächliche Position und Geschwindigkeit. Für sichere Wiedereinstiege am besten ebenen Boden mit Auslauf wählen. Überlappen mehrere neue Flaggen gleichzeitig die Figur, gilt die letzte in der Objektliste der Leveldatei. Ein tödlicher Kontakt im selben Schritt aktiviert keine Flagge. Der Export enthält nur das Objekt `checkpoint`, keine laufenden Spielwerte. `levels/test/checkpoints/trial.json` enthält zwei Flaggen, einen Schalter, eine Tür und eine ausgerüstete Wache.
