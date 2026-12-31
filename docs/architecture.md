# Architektur

## Vom Browser zum Simulationsschritt

1. `index.html` lädt `src/main.js`. Die Initialisierung verbindet DOM, Eingabe, Medien und Sitzung. Der Spieltest aus dem Editor verwendet dieselben Spielmodule.
2. `src/world/LevelLoader.js` lädt die Projektdaten. `src/core/GameSession.js` hält Level und aktuellen Index zusammen. Beim Wechsel koordiniert `LevelManager.js` den Eintritt ins nächste Level.
3. `src/input/` übersetzt Tastatur, Maus und Gamepad in Spielaktionen. `src/core/GameLoop.js` fragt das Gamepad ab und verarbeitet die aufgelaufene Zeit in festen 60-Hz-Schritten. Nur im Zustand `playing` läuft die Simulation.
4. `src/core/Game.js` ordnet die Verarbeitung. Metallkräfte, Kampf, Münzen, Wachen, Zielabgleich und Weltobjekte haben eine feste Reihenfolge. Beispielsweise kann ein Treffer eine Wache ausschalten, bevor sie selbst angreift. Änderungen an dieser Reihenfolge benötigen einen Regressionstest.
5. `src/rendering/Renderer.js` zeichnet pro Browserbild. Kamera, Hintergrund, Kacheln, Figuren und Effekte haben eigene Module. Menüs und HUD liegen unter `src/ui/`, die Audioausgabe unter `src/audio/`.

## Zuständigkeiten

- `entities/` enthält die Laufzeitdaten und das Verhalten von Spieler, Wache, Ausrüstung und Münze. Die Münze dient auch als Projektil. Alle Wachen nutzen dieselbe KI unter `ai/`.
- `components/` bündelt Gesundheit, Bewegung und Animation. `physics/` behandelt Geometrie, Kollisionen und Kräfte. `combat/` trennt Angriffe, Trefferbereiche und Schaden.
- `abilities/` trennt Zielauswahl und Kraftanwendung von den einzelnen Metallfähigkeiten. Die Anzeige liest den wirksamen Zustand.
- `world/World.js` verarbeitet zusammengehörige Objektkontakte in ihrer bisherigen Reihenfolge. `persistence/` trennt Weltkopie, dauerhaften Spielstand und Einstellungen.
- `shared/` darf keine laufende Spielsitzung oder Editoroberfläche benötigen. Beide Anwendungen verwenden dieselbe Konfiguration und dieselben Levelregeln. Der Editor organisiert Werkzeuge, Verlauf, Projekt, Modell, Darstellung, Oberfläche und Speicherung separat.

## Kosten großer Karten

`world/SpatialIndex.js` gruppiert mehr als 64 ortsfeste Einträge in Zellen von 16 × 16 Tiles. Abfragen liefern Kandidaten in Originalreihenfolge. Die Aufrufer prüfen weiterhin die genauen Grenzen. Bei kleinen Listen oder sehr großen Suchfenstern signalisiert `null` den vollständigen Durchlauf. Eine leere Trefferliste bedeutet dagegen keine Kandidaten. Bewegliche Münzen und Ausrüstung werden separat berücksichtigt. Beim Verschieben ortsfester Objekte müsste der Index neu aufgebaut werden.

### Gelände zur Laufzeit

Bis einschließlich 65.536 Zellen verwendet das Spiel das bisherige Zeilenraster mit gemeinsam genutzten Leerzeilen. Bei größeren Flächen speichert `shared/levels/terrainChunks.js` die normalisierten Rechtecke in einem räumlichen Baum. Der Schwellenwert wählt die Darstellung im Speicher. Breite und Höhe bleiben unverändert.

- Nur `src/world/LevelAccess.js` muss beide Speicherformen kennen. Für Geländeabfragen innerhalb der Karte dienen `hasSolidTerrain` und `visualTileAt`. `isSolidTile` prüft zusätzlich die Seitenränder und dynamische Hindernisse.
- Beim ersten Zugriff auf einen Abschnitt von 32 × 32 Tiles werden die überlappenden Rechtecke in Dateireihenfolge eingetragen. Spätere Grafiken überschreiben frühere. Der Wert 0 im Uint16-Raster steht für Luft, Grafikindizes werden um eins versetzt gespeichert.
- Pro Level bleiben höchstens 64 Abschnitte in Einfügereihenfolge gespeichert. Leere Abschnitte brauchen keinen eigenen Zellpuffer. Die Zellpuffer belegen zusammen höchstens 128 KiB pro Level. Index, Rechtecke, temporäre Trefferlisten und Objekte kommen hinzu. Viele überlappende Flächen oder häufige Ortswechsel können die Abfrage verteuern.
- Das Gelände bleibt während der Simulation statisch. Türen, Gegner und Metallziele liegen außerhalb dieses Speichers. Das Entfernen eines Abschnitts ändert weder Objektidentitäten noch die Simulation. Spielstände enthalten keinen Abschnittsindex.

Das Spiel lädt alle Projektdateien zu Beginn. Im Editor sind die Maße am Level verbindlich. Ab 65.536 Zellen beginnen beide Raster mit kurzen, unabhängigen Zeilen. Fehlende Werte entsprechen Leerraum bzw. keiner Grafik. Die Schwelle bestimmt allein die interne Darstellung. Import, Export und Verlauf behalten die Reihenfolge und die Objekt-IDs. Lokale Verlaufseinträge sichern nur betroffene Zeilen. Vor Änderungen an diesen Grenzen die [Messungen](testing.md) wiederholen.

### Horizontale Abschnitte im Editor

Der Editor behält den direkten Zugriff über Zeile und Spalte. Bei Zeilen mit mehr als 16.384 Positionen ermitteln Statistik und Export aus den tatsächlich gesetzten Array-Indizes Abschnitte zu je 256 Spalten. Benachbarte Abschnitte werden zusammengefasst. Die Bereiche entstehen bei jedem Durchlauf neu, damit Pinsel, Radierer und direkte Änderungen sofort sichtbar sind. Rasterkopien übernehmen bei diesen Zeilen nur vorhandene Einträge.

Bekannt dicht gefüllte Zeilen nutzen weiterhin lineare Durchläufe und Array-Kopien. Eine WeakMap merkt sich dafür die Länge beim Befüllen. Bei einer Verlängerung greift wieder der Abschnittspfad. Für die Flächenzusammenfassung nutzt der Export oberhalb von 65.536 Spalten ein dünn belegtes Array mit exklusiven Unterkanten. Die Schwellen wählen interne Verfahren. Im Level- und Spielstandformat erscheinen sie nicht.

Die Rasterlinien werden nur im sichtbaren Bereich gezeichnet. Die Höhe bestimmt weiterhin die Zahl der Zeilen. Ein großes markiertes Rechteck speichert beim Kopieren bewusst auch seine leeren Zellen, weil diese vorhandene Ziele beim Einfügen überschreiben können. Sehr breite, durch viele Einzelstriche dicht belegte Zeilen können beim Auflisten der Indizes zusätzlichen Speicher brauchen. Vorhandene Speicherwarnungen bleiben konservativ.
