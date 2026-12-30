# Allomancy 0.3 · Architektur und Refactoring

Die technische Reihenfolge baut auf dem geprüften Stand der Stabilisierung (`399605a`) auf. Jeder Schritt bleibt einzeln testbar. Die Simulation läuft weiter mit 60 Hz. Spielregeln, Level-JSON und Eingaben bleiben erhalten.

## Erster Schritt · Spielzustand pro Sitzung

Bisher konnten Levelindex, aktives Raster und Manifest unabhängig voneinander wechseln. Schon das Laden eines zweiten Projekts änderte das globale Manifest. Die Tests mussten dafür Browserfunktionen und globale Spielreferenzen ersetzen.

Jetzt lädt `loadLevelProject` in `src/world/World.js` Manifest und Level gemeinsam. Erst nach erfolgreicher Validierung baut `createGameSession` in `src/core/GameSession.js` die Sitzung auf. `game.currentLevel` ergibt sich stets aus `game.levels[game.levelIndex]`. Das Startlevel bestimmt der Dateiname im Manifest. Start und Wechsel nutzen dieselbe Kameraberechnung.

| Zuständigkeit    | Abhängigkeiten und verbleibende Kopplung                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser          | `src/main.js` verbindet Sitzung, Canvas, Grafiken, Audio und Eingaben. `src/core/GameState.js` hält die aktive Browserreferenz und meldet Zustandswechsel optional an `src/audio/AudioManager.js`.                                                           |
| Eingabe          | `InputController` erhält die Sitzung und eine Ereignisquelle. `src/input/GameActions.js` verarbeitet einmalige Aktionen sofort und gehaltene Eingaben im Simulationsschritt. Das Metallziel wird beim Drücken und danach pro Schritt bestimmt. |
| Simulation       | `src/core/Game.js` koordiniert Eingabe, Figur, Metallkräfte, Kollisionen, Objekte und Übergänge. `src/entities/Player.js`, `src/abilities/MetalPushPull.js` und `src/entities/Coin.js` enthalten auch Zeichenfunktionen.                                                                 |
| Darstellung      | `src/rendering/Renderer.js` koordiniert die Szene. `src/ui/HUD.js` zeichnet Titel, Anzeigen und Einblendungen. Die Kamera wird weiterhin im Simulationsschritt aktualisiert.                                                                          |
| Level und Editor | `shared/levels/levelModel.js` validiert gemeinsame Daten. `src/world/LevelAccess.js` ordnet Rastern ihre Laufzeitobjekte per WeakMap zu. Der Editor nutzt das gemeinsame Modell und eigene Bearbeitungsdaten.                                                 |

Die Node-Tests erzeugen Sitzungen mit einer lokalen JSON-Lesefunktion und getrennten Ereignisquellen. Sie prüfen parallele Projekte, getrennte Türzustände, Neustarts, abweichende Startindizes und Ladefehler. Im Browser gibt es weiterhin genau eine aktive Sitzung.

## Umgesetzte Trennungen

1. **Darstellung.** Die Hauptschleife ruft Simulation und Darstellung separat auf. Für beide Projekte wurden die Canvas-Aufrufe und Bilder vor und nach der Auslagerung in fünf festen Zuständen verglichen. Die Reihenfolge von Hintergrund, Welt, Figur und Anzeigen bleibt erhalten. Zeichenfunktionen einzelner Objekte bleiben vorerst in ihren Fachmodulen.
2. **Audio.** Die Browseranbindung registriert ihre Ereignisse vor dem Eingabecontroller. Dadurch startet Enter am Titel das Spiel und erst die nächste Spielgeste die Wiedergabe. Der Zustand der Wiedergabe gehört zur jeweiligen Audioanbindung. Tests decken den Betrieb ohne Audio, blockierten Start, erneuten Versuch, Pause und Fortsetzen ab.
3. **Eingabe.** Nur der Eingabecontroller kennt Tastencodes, Maustasten und Canvas-Skalierung. Die Aktionsfunktionen arbeiten mit der Sitzung und den Eingabedaten. Gehaltene Tasten, Zeigerposition und umgeschaltete Fähigkeiten bleiben pro Controller getrennt. Tests prüfen unter anderem Gegenrichtungen, Wiederholungen, Fokusverlust und Zeigerabbruch.

4. **Simulation.** Die Methoden von `Hero` delegieren an `src/components/Movement.js`, `src/abilities/AbilityController.js` und `src/combat/DamageSystem.js`. Die Komponenten arbeiten direkt am Zustand der jeweiligen Figur. Eingabe, Regeneration, Metallkräfte, Bewegung mit Fallschaden, Projektile, Objektkontakte, Ziele und Kamera behalten ihre Reihenfolge. Der Vergleich mit `575411a` prüft nach 12, 20 und 30 Schritten Position, Geschwindigkeit, Gesundheit, Eisenreserve, Schalter und Tür.
5. **Levelzugriff.** `src/world/LevelAccess.js` kapselt Rastermaße, Gelände, Grafikzellen, Blockaden, Spawn und Objektabfragen. Gefahren und Schalter behalten ihre Dateireihenfolge. Die Türsuche per ID und die Kollision lesen dasselbe Objekt. Die Indizes setzen voraus, dass Typ, Position und ID der festen Levelobjekte während des Spiels unverändert bleiben.

## Technische Abnahme 0.3.0

Die geplanten Trennungen sind umgesetzt. Für die lokale Abnahme müssen `npm test`, `npm run lint`, `npm run format:check`, `git diff --check` und `npm run test:browser -- --repeat-each=2` bestehen. Die beiden Chromium-Durchläufe umfassen Demo, Objektprüfung, Neustart, Tod, Pause, Audio und Editorimport und -export. Node prüft zusätzlich Sitzungsisolation, Impulse, Ducken und Schlittern, Metallkräfte, Ressourcenübergänge, Kartenränder und Türzustände.

Die lokale Prüfung auf Basis von `575411a` bestand mit 78 von 78 Node-Tests und zweimal 11 von 11 Chromium-Tests. Lint, Formatprüfung und Diff-Prüfung waren erfolgreich. Damit sind die technischen Kriterien für 0.3.0 lokal erfüllt.

Neue Simulationsmodule liegen zusammen in einem eigenen Verzeichnis. ESLint und die Syntaxprüfung erfassen es. Die bisherigen Einstiegspfade und Exporte bleiben für Spiel, Editor und Tests erhalten. Weitere Umzüge würden zahlreiche Importpfade ändern, ohne eine zusätzliche fachliche Trennung zu schaffen. Klettern und Animation bleiben bei der Figur, Zeichenfunktionen teilweise in den Fachmodulen.

## Grenzen großer Karten

Eine Einzelmessung mit Node 24.22.3 und `--expose-gc` ergab für ein leeres Level mit Spawn bei [4.5, 10] aus dem Speicher bei 512 × 128 Zellen rund 3 ms und 1,2 MiB zusätzlichen Heap, bei 4096 × 128 rund 13 ms und 7 MiB. Gemessen wurden der Aufruf von `loadLevelProject` und die Heap-Differenz nach Speicherbereinigung bei gehaltenem Projekt. Die Werte sind Größenordnungen für den Aufbau, keine Browser- oder Leistungszusage.

Alle Levelraster werden weiterhin vollständig geladen. Objektlisten werden teils vollständig durchlaufen. Die verfügbare Speichermenge, Arraygrenzen und Rechenzeit begrenzen die Praxis. Vor abschnittsweisem Laden sind räumliche Abfragen, dauerhafte Türzustände, stabile Metallzielreihenfolge, grenzüberschreitende Kollisionen und verlustfreie Editor-Rundläufe mit großen Projekten zu testen.
