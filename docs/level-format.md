# Levelformat

Ein Projekt besteht aus einem Manifest und den dort aufgeführten JSON-Dateien. Das [Demo-Manifest](../levels/manifest.json) benennt mit `startLevel` das erste Level. Ein [Beispiel](../levels/level-01.json) zeigt Raster und Objekte.

- Version 1 trägt `formatVersion: 1`. Bestehende Dateien ohne Versionsfeld bleiben lesbar.
- `width` und `height` zählen ganze positive Tiles. `spawn` enthält zwei Tilekoordinaten. Die stehende Figur muss vollständig Platz haben.
- `areas` enthält feste Rechtecke. `objects` enthält Einzelobjekte. Schalter verweisen mit `targetDoor` auf eine Tür-ID im selben Level. Ein Ausgang mit `targetLevel` benötigt eine Datei aus dem Projekt. Ohne Ziel endet der Lauf.
- Das [JSON-Schema](../shared/levels/levelSchema.json) beschreibt die Struktur. Die verbindliche Prüfung erfolgt in `shared/levels/` mit `levelModel.js`, `levelValidation.js`, `levelGraph.js` und `levelTransitions.js`. Das Schema allein prüft weder freie Spawnflächen noch projektweite Verweise.

Nach Formatänderungen ältere Projekte importieren, exportieren und erneut öffnen. Auch Bereichskopien und den direkten Spieltest prüfen. Das Speicherformat für laufende Spielstände ist separat versioniert.
