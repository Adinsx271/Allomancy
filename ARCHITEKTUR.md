# Allomancy 0.3 · Architektur und Refactoring

Die technische Reihenfolge baut auf dem geprüften Stand der Stabilisierung (`399605a`) auf. Jeder Schritt bleibt einzeln testbar. Die Simulation läuft weiter mit 60 Hz. Spielregeln, Level-JSON und Eingaben bleiben erhalten.

## Erster Schritt · Spielzustand pro Sitzung

Bisher konnten Levelindex, aktives Raster und Manifest unabhängig voneinander wechseln. Schon das Laden eines zweiten Projekts änderte das globale Manifest. Die Tests mussten dafür Browserfunktionen und globale Spielreferenzen ersetzen.

Jetzt lädt `loadLevelProject` in `level.js` Manifest und Level gemeinsam. Erst nach erfolgreicher Validierung baut `createGameSession` in `gameSession.js` die Sitzung auf. `game.currentLevel` ergibt sich stets aus `game.levels[game.levelIndex]`. Das Startlevel bestimmt der Dateiname im Manifest. Start und Wechsel nutzen dieselbe Kameraberechnung.

| Zuständigkeit    | Abhängigkeiten und verbleibende Kopplung                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser          | `main.js` verbindet Sitzung, Canvas, Grafiken, Audio und Eingaben. `gameRuntime.js` hält die aktive Browserreferenz und führt bei Zustandswechseln noch Audioaktionen aus.     |
| Eingabe          | `InputController` erhält die Sitzung und eine Ereignisquelle. Tastendrücke lösen teilweise direkt Spielaktionen aus. Bewegung und Metallauswahl laufen im Simulationsschritt.  |
| Simulation       | `gameStates.js` koordiniert Eingabe, Figur, Metallkräfte, Kollisionen, Objekte und Übergänge. `hero.js`, `metal.js` und `coins.js` enthalten auch Zeichenfunktionen.           |
| Darstellung      | `gameStates.js` zeichnet Szene, HUD und Einblendungen. Kamera und Darstellung greifen auf die Sitzung zu.                                                                      |
| Level und Editor | `levelCore.js` validiert gemeinsame Daten. `level.js` ordnet Rastern ihre Laufzeitobjekte per WeakMap zu. Der Editor nutzt das gemeinsame Modell und eigene Bearbeitungsdaten. |

Die Node-Tests erzeugen Sitzungen mit einer lokalen JSON-Lesefunktion und getrennten Ereignisquellen. Sie prüfen parallele Projekte, getrennte Türzustände, Neustarts, abweichende Startindizes und Ladefehler. Im Browser gibt es weiterhin genau eine aktive Sitzung.

## Vorgeschlagene Folgearbeiten und Abnahme

1. **Darstellung auslagern.** Zuerst HUD, Titel und Einblendungen, dann Szenenzeichnung in eigene Module verschieben. Vorher und nachher dieselben Kamerapositionen und Canvas-Zeichenaufrufe für feste Testzustände vergleichen. Zeichnen darf die Simulation nicht verändern.
2. **Zustandswechsel von Audio trennen.** Audioaktionen im Browser anbinden. Start, Pause, Fortsetzen, Tod und Abschluss müssen auch ohne Audioobjekt testbar sein. Im Browser die Wiedergabe nach Nutzerinteraktion prüfen.
3. **Eingabe und Spielaktionen trennen.** Tastatur und Zeiger auf dieselben bestehenden Aktionen abbilden. Auslösezeitpunkt, Halten, Loslassen, Fokusverlust und gleichzeitige Eingaben mit Tests absichern.
4. **Simulation in kleine Komponenten teilen.** Bewegung, Metallreserven und Trefferverarbeitung einzeln herauslösen. Reihenfolge der Teilschritte erhalten. Position, Geschwindigkeit, Ressourcen und Objektzustände nach festen Eingabefolgen vergleichen.
5. **Levelzugriff bündeln.** Abfragen für feste Zellen und interaktive Objekte hinter gemeinsamen Funktionen sammeln. Erst Speicherbedarf und Laufzeit messen. Später abschnittsweises Laden prüfen, einschließlich Kollisionen an Abschnittsgrenzen und unveränderter Editor-Rundläufe. Derzeit werden alle Raster vollständig aufgebaut.

Neue Verzeichnisse entlang dieser Modulgrenzen schrittweise einführen. Bei jedem Umzug ESLint, Syntaxprüfung, Modulpfade und Browserstart mitprüfen. Ein Enginewechsel oder ein vollständiges Entity-Component-System ist dafür nicht erforderlich.

Jede Gruppe muss `npm test`, `npm run lint`, `npm run format:check` und zwei vollständige Browserdurchläufe bestehen. Die Demo und die Objektprüfung müssen über die bisherigen Einstiege spielbar bleiben. Zusätzlich gehören Editorimport und -export, Luftimpuls, Ducken, Schlittern, Metallkräfte und Ressourcenübergänge zur Regression. Die einzelnen Folgearbeiten benötigen jeweils ihre oben genannten Zusatzprüfungen.
