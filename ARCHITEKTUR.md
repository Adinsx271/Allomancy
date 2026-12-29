# Allomancy 0.3 · Architektur und Refactoring

Die technische Reihenfolge baut auf dem geprüften Stand der Stabilisierung (`399605a`) auf. Jeder Schritt bleibt einzeln testbar. Die Simulation läuft weiter mit 60 Hz. Spielregeln, Level-JSON und Eingaben bleiben erhalten.

## Erster Schritt · Spielzustand pro Sitzung

Bisher konnten Levelindex, aktives Raster und Manifest unabhängig voneinander wechseln. Schon das Laden eines zweiten Projekts änderte das globale Manifest. Die Tests mussten dafür Browserfunktionen und globale Spielreferenzen ersetzen.

Jetzt lädt `loadLevelProject` in `level.js` Manifest und Level gemeinsam. Erst nach erfolgreicher Validierung baut `createGameSession` in `gameSession.js` die Sitzung auf. `game.currentLevel` ergibt sich stets aus `game.levels[game.levelIndex]`. Das Startlevel bestimmt der Dateiname im Manifest. Start und Wechsel nutzen dieselbe Kameraberechnung.

| Zuständigkeit    | Abhängigkeiten und verbleibende Kopplung                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser          | `main.js` verbindet Sitzung, Canvas, Grafiken, Audio und Eingaben. `gameRuntime.js` hält die aktive Browserreferenz und meldet Zustandswechsel optional an `gameAudio.js`.                                                           |
| Eingabe          | `InputController` erhält die Sitzung und eine Ereignisquelle. `gameActions.js` verarbeitet einmalige Aktionen sofort und gehaltene Eingaben im Simulationsschritt. Das Metallziel wird beim Drücken und danach pro Schritt bestimmt. |
| Simulation       | `gameStates.js` koordiniert Eingabe, Figur, Metallkräfte, Kollisionen, Objekte und Übergänge. `hero.js`, `metal.js` und `coins.js` enthalten auch Zeichenfunktionen.                                                                 |
| Darstellung      | `gameRenderer.js` koordiniert die Szene. `hud.js` zeichnet Titel, Anzeigen und Einblendungen. Die Kamera wird weiterhin im Simulationsschritt aktualisiert.                                                                          |
| Level und Editor | `levelCore.js` validiert gemeinsame Daten. `level.js` ordnet Rastern ihre Laufzeitobjekte per WeakMap zu. Der Editor nutzt das gemeinsame Modell und eigene Bearbeitungsdaten.                                                       |

Die Node-Tests erzeugen Sitzungen mit einer lokalen JSON-Lesefunktion und getrennten Ereignisquellen. Sie prüfen parallele Projekte, getrennte Türzustände, Neustarts, abweichende Startindizes und Ladefehler. Im Browser gibt es weiterhin genau eine aktive Sitzung.

## Umgesetzte Trennungen

1. **Darstellung.** Die Hauptschleife ruft Simulation und Darstellung separat auf. Für beide Projekte wurden die Canvas-Aufrufe und Bilder vor und nach der Auslagerung in fünf festen Zuständen verglichen. Die Reihenfolge von Hintergrund, Welt, Figur und Anzeigen bleibt erhalten. Zeichenfunktionen einzelner Objekte bleiben vorerst in ihren Fachmodulen.
2. **Audio.** Die Browseranbindung registriert ihre Ereignisse vor dem Eingabecontroller. Dadurch startet Enter am Titel das Spiel und erst die nächste Spielgeste die Wiedergabe. Der Zustand der Wiedergabe gehört zur jeweiligen Audioanbindung. Tests decken den Betrieb ohne Audio, blockierten Start, erneuten Versuch, Pause und Fortsetzen ab.
3. **Eingabe.** Nur der Eingabecontroller kennt Tastencodes, Maustasten und Canvas-Skalierung. Die Aktionsfunktionen arbeiten mit der Sitzung und den Eingabedaten. Gehaltene Tasten, Zeigerposition und umgeschaltete Fähigkeiten bleiben pro Controller getrennt. Tests prüfen unter anderem Gegenrichtungen, Wiederholungen, Fokusverlust und Zeigerabbruch.

## Nächste Schritte und Abnahme

4. **Simulation in kleine Komponenten teilen.** Bewegung, Metallreserven und Trefferverarbeitung einzeln herauslösen. Reihenfolge der Teilschritte erhalten. Position, Geschwindigkeit, Ressourcen und Objektzustände nach festen Eingabefolgen vergleichen.
5. **Levelzugriff bündeln.** Abfragen für feste Zellen und interaktive Objekte hinter gemeinsamen Funktionen sammeln. Erst Speicherbedarf und Laufzeit messen. Später abschnittsweises Laden prüfen, einschließlich Kollisionen an Abschnittsgrenzen und unveränderter Editor-Rundläufe. Derzeit werden alle Raster vollständig aufgebaut.

Neue Verzeichnisse entlang dieser Modulgrenzen schrittweise einführen. Bei jedem Umzug ESLint, Syntaxprüfung, Modulpfade und Browserstart mitprüfen. Ein Enginewechsel oder ein vollständiges Entity-Component-System ist dafür nicht erforderlich.

Jede Gruppe muss `npm test`, `npm run lint`, `npm run format:check` und zwei vollständige Browserdurchläufe bestehen. Die Demo und die Objektprüfung müssen über die bisherigen Einstiege spielbar bleiben. Zusätzlich gehören Editorimport und -export, Luftimpuls, Ducken, Schlittern, Metallkräfte und Ressourcenübergänge zur Regression. Die einzelnen Folgearbeiten benötigen jeweils ihre oben genannten Zusatzprüfungen.
