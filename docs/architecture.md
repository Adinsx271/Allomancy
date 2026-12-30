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

Der Editor verwendet eine gemeinsame Auswertung pro Aktualisierung. Vollständige Raster, Verlauf, aktive Gegner und Spielstandkopien kosten weiterhin Speicher oder Rechenzeit. Vor einer Umstellung auf abschnittsweises Laden die [Messungen](testing.md) auf repräsentativen Karten wiederholen.
