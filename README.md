# Allomancy

Allomancy ist ein früher Prototyp eines seitlich scrollenden 2D-Plattformspiels im Browser. Die geplante Kernmechanik ist das Ziehen und Stoßen an Metallobjekten.

## Start

Das Projekt benötigt zur Laufzeit keine Bibliotheken. Da die Level als JSON-Dateien geladen werden, muss es über einen lokalen Webserver geöffnet werden, zum Beispiel nach Installation von Node.js:

```sh
npx serve .
```

Anschließend die angezeigte lokale Adresse im Browser öffnen.

Der umfangreiche Level-Editor ist unter `/level-editor/` erreichbar. Er kann vorhandene Leveldateien importieren, bearbeiten, validieren und wieder im Format des Hauptspiels exportieren; Details stehen in `level-editor/README.md`.

## Checkpointprobe (0.7)

Unter `/?test=checkpoints` mit **Enter** starten und **D** halten. Die erste Gefahr kostet Gesundheit. Der Schalter öffnet die Tür. Die erste Flagge wechselt bei Berührung von Gold zu Türkis. Hinter ihr eine Münze werfen und in die tödliche Gefahr laufen. Beim Tod kehrt der Zustand vom Eintritt in die Flagge zurück, einschließlich offener Tür und damaligem Münzbestand. Beim zweiten Versuch kurz vor der Gefahr mit **W** springen, die zweite Flagge berühren und rechts an der Wache vorbei zum Ausgang laufen.

Beim Verlassen und erneuten Berühren speichert eine Flagge erneut. Stehenbleiben überschreibt den Zustand nicht. Position, Bewegung, Lebenspunkte, Metallvorräte, Gegner, Waffen, Projektile, Trefferlisten, Schalter, Türen, Phiolen, Zeit und Punkte gehören zum selben Simulationsschritt. Die aktuelle Mausaktion endet beim Tod. Der normale Levelwechsel übernimmt wie bisher die Ressourcen und verwirft die Flagge. Ohne aktive Flagge gilt der bisherige Todesbildschirm. **R** startet vollständig neu. Der Checkpoint überlebt kein Neuladen der Seite.

## Wachposten (0.6)

Das separate Testprojekt unter `/?test=guards` mit **Enter** starten. Auf der rechten Seite patrouilliert eine Wache mit Holzkeule. Sie dreht an Wänden und Abgründen um und bleibt auf ihrer Plattform. Die beiden Kampagnenlevel sind unverändert.

- **Beobachten** – Stehen bleiben. Bei freier Sicht nähert sich die Wache. Ein gelbes Ausrufezeichen und ein wachsender Balken kündigen den Schlag an. Die Vorbereitung lässt sich mit `Esc` pausieren. Bei der Ausführung prüft die Wache erneut Sicht, Richtung und Entfernung. Wer sich rechtzeitig entfernt, weicht aus.
- **Nahkampf** – Mit `R` neu starten, mit `1` Weißblech aktivieren. Beim ersten Ausrufezeichen `F` drücken. Die Wache wird zurückgestoßen. Beim nächsten angekündigten Angriff erneut kontern. Zwei solche Treffer besiegen die Wache. Rechts liegt der Ausgang.
- **Fernkampf** – Auf Höhe der Körpermitte nach rechts zielen. Sobald die Wache näher kommt, linke Maustaste halten und mit der Leertaste werfen. Nach dem Treffer loslassen und bei Bedarf wiederholen. Nur die Münzen sind Metallziele. Der anfängliche Wurf bleibt rückstoßfrei.

Die Sichtprüfung verläuft zwischen den Körpermitten in beide Richtungen. Feste Zellen, Metallblöcke und geschlossene Türen verdecken die Sicht. Die Wache erkennt die Figur bis 300 px und verfolgt sie bis 420 px. Nach Sichtverlust kehrt sie zum Ausgangspunkt zurück, soweit der Weg frei ist. Sie springt und klettert nicht. Sie plant keine Umwege und kann an einer Kante stehen bleiben, solange sie die Figur sieht.

Die Wache hat 6 LP und beginnt ab 48 px Abstand oder näher eine 0,35 s lange Vorbereitung. Ein Treffer kostet 15 LP und stößt die Figur zurück. Danach folgt eine Pause von 1,2 s, auch wenn der Schlag verfehlt. Bloße Berührung verursacht keinen Schaden. Die bisherige Schadenssperre gilt auch bei mehreren Wachen. Nach dem Tod ist der Trefferbereich sofort inaktiv. `R` stellt den Anfangszustand wieder her.

### Technischer Stand

`src/entities/Enemy.js` verbindet die Fußposition der Geländekollision mit der Körpermitte für Treffer. `src/ai/EnemyAI.js` entscheidet über Patrouille, Verfolgung, Angriff, Erholung und Rückkehr. `src/ai/GuardSystem.js` bewegt die Wachen. Die vorhandenen Trefferlisten, die Schadensbegrenzung und der Münzschaden gelten auch für diese Gegner. Treffer des Spielers werden vor dem Angriff der Wache verarbeitet. Der gemeinsame Trefferbereich ist ein Kreis um die Körpermitte. Der Rückstoß der Wache wirkt horizontal.

### Ausrüstung testen

Unter `/?test=gear` mit **Enter** starten. Mit **X** die Mehrfachauswahl einschalten und auf Brusthöhe nach rechts stoßen. Die erste Wache trägt einen silbernen Brustpanzer. Für einen Hebetest nach einem Neustart die Wache herankommen lassen, beim Ausrufezeichen mit **W** springen und nahe dem höchsten Punkt mit der rechten Maustaste die Rüstung ziehen. Nach dem Loslassen landet die Wache wieder. Dafür hat der Panzer im Testlevel 1,5 Einheiten Metall statt des Editorstandards 1. Die zweite hält eine Metallwaffe. Für die Entwaffnung die Maustaste loslassen, mit **D** näher herangehen und erneut stoßen. Die Waffe bleibt nach dem Lösen ein Metallziel. Mit **R** lässt sich der Versuch wiederholen.

Alle Wachen verwenden denselben Objekttyp `guard` und dieselbe KI. Im Editor lassen sich beide Ausrüstungen einzeln und zusammen aktivieren. Eine entwaffnete Wache greift weiterhin mit derselben Warnzeit an und verursacht standardmäßig 5 statt 15 Schaden. Nur die lebende Besitzerin kann ihre Waffe in Sicht- und Griffweite wieder aufnehmen, sobald keine Kraft mehr auf sie wirkt. Ein bereits als Faustschlag angekündigter Angriff bleibt schwach. Eine gelöste Waffe verursacht keinen eigenen Projektilschaden. Die Wache läuft zu ihrer abgelegten Waffe, wenn der Boden bis dorthin durchgehend eben und der Weg frei ist. Ein möglicher Nahkampfangriff hat Vorrang. Bei Hindernissen verfolgt sie die Figur weiter.

Die technischen Kriterien für 0.6 umfassen Platzierung, Patrouille, Erkennung, Verfolgung, angekündigte Angriffe, Rückkehr, Trefferreaktion, Tod und Metallinteraktion mit unterschiedlichen Ausrüstungsprofilen. Die beiden Prüflevel decken diese Abläufe ab. Balance und Lesbarkeit mehrerer nah beieinanderliegender Ziele bleiben im Spiel zu beurteilen.

## Kampftraining (0.5)

Unter `/?test=combat` das separate Trainingslevel öffnen und mit **Enter** beginnen. Die Figur steht bereits in Schlagweite. Der Ausgang rechts bleibt frei. Die Kampagne und die Objektprüfung verwenden weiterhin ihre eigenen Manifeste.

1. **Nahkampf** – Zweimal `F` mit etwa 0,6 s Abstand drücken. Der hell gezeichnete Teil der Bewegung ist die aktive Phase. Das Ziel federt nach einem Treffer zurück und zeigt den abgezogenen Schaden an. Mit aktivem Weißblech verursacht ein Schlag 3 statt 2 Punkte.
2. **Normaler Wurf** – Mit `R` neu starten. Ohne Maustaste etwa waagerecht nach rechts zielen und viermal mit jeweils mindestens einer halben Sekunde Abstand die Leertaste drücken. Jeder Treffer zieht genau 1 der 4 Lebenspunkte ab.
3. **Beschleunigter Wurf** – Mit `R` zurücksetzen. Auf Höhe der Körpermitte weit nach rechts zielen, die linke Maustaste halten und die Leertaste drücken. Der rückstoßfreie Wurf und der anschließende Stahlstoß sind getrennte Vorgänge. Bei dieser Flugbahn kann ein beschleunigter Treffer das Ziel besiegen.

### Trefferregeln und Grenzen

Die Startwerte stehen in `src/combat/CombatSystem.js`. Der Nahkampf trifft zwischen 25 % und 75 % der Angriffsdauer alle berührten Zielscheiben höchstens einmal pro Schlag. Der Trefferbereich folgt dem gezeichneten Bogen einschließlich Linienstärke. Der feruchemische Stahlfaktor beeinflusst das Angriffstempo, keinen Schadenswert. Die Figur und die Scheiben nutzen dieselbe Begrenzung des Schadens auf verbleibende Lebenspunkte.

Jede Münze führt eine eigene Trefferliste bis zum Einsammeln. Die Scheiben sind nicht blockierend. Der Kontakt wird auf jedem Bewegungsteilstück geprüft. Nur wenn eine allomantische Kraft das tatsächliche Münztempo nach der Geschwindigkeitsbegrenzung erhöht hat, ist ein Bonus möglich. Eine reine Zielauswahl, ein wirkungsloser Stoß oder Schwerkraft allein genügen nicht. Allomantisches Bremsen baut den Tempogewinn wieder ab. Geländekontakt, Fixierung und ein neuer Wurf setzen ihn zurück. Solange ein Gewinn besteht, beträgt der Schaden 1 plus den abgerundeten Wert von `Münzmasse × Relativtempo / 100`. Das Relativtempo berücksichtigt die Bewegung der federnden Scheibe. Das sind Spielwerte ohne realweltliche Schadensentsprechung.

Die Zielscheibe bleibt an ihrem Standfuß befestigt. Sie hat keine KI und greift nicht an. Die Tests prüfen die drei beschriebenen Wege zum Sieg. Die Balance für bewegliche Gegner, das Treffergefühl und die Wirkung sehr kleiner Tempogewinne sind noch praktisch zu prüfen.

## Separates Testlevel für interaktive Objekte

Am lokalen Server `/?test=objects` öffnen und mit **Enter** starten. Bei Port 8000 ist das [die Objektprüfung](http://127.0.0.1:8000/?test=objects). Der normale Einstieg `/` lädt weiterhin die beiden Demolevel. Die Objektprüfung besitzt ein eigenes Manifest unter `levels/test/`.

1. **Plattform** – Mit `E` Gewicht speichern, kurz mit `A` nach links anlaufen und mit `W` zur erhöhten Plattform springen. Mit `R` zurück zum Start.
2. **Metall** – Auf den Metallblock rechts oberhalb der Figur zielen und die rechte Maustaste halten. Die Figur hebt ab. Loslassen und mit `R` neu starten.
3. **Schalter und Gefahr** – Mit `D` bis ins rot umrandete Feld laufen und dort stehen bleiben. Die Figur berührt gleichzeitig den Schalter darüber. Der Schalter wird grün, die blau markierte Tür verschwindet und die Figur verliert 40 Lebenspunkte pro Treffer.
4. **Pause und Tod** – `Esc` hält auch den Schaden an. Mit `Esc` fortsetzen und im Feld bleiben, bis der Versuch endet. Nach `R` müssen die Tür wieder geschlossen, der Schalter inaktiv und die Gesundheit voll sein.
5. **Metallphiole** – Nach einem Neustart kurz mit der linken Maustaste vom oberen Metallblock abstoßen. Mit `D` durch das Gefahrenfeld zur türkisfarbenen Phiole laufen. Der Stahlvorrat steigt wieder. Bei vollen Vorräten bleibt die Phiole liegen.
6. **Abschluss** – Vom Start aus `D` durchgehend halten. Ohne Sprung über das Gefahrenfeld laufen und durch die geöffnete Tür den Ausgang rechts erreichen.

Unter `/level-editor/` einen vorhandenen Entwurf zuerst exportieren. Dann über **Importieren** die Datei `levels/test/objects/objects.json` öffnen. Zum Probespielen einer Änderung die exportierte Datei lokal unter diesem Namen im Testordner speichern und die Objektprüfung neu laden. Das Demomanifest bleibt unverändert.

## Steuerung

Die direkte Charaktersteuerung mit `A`, `D`, `W` und `S` ist testweise nur bei Bodenkontakt aktiv. In der Luft behält der Charakter seinen vorhandenen Impuls; Richtungsänderungen müssen dort über Allomantie erfolgen.

Mit `S` duckt sich die Figur am Boden auf 35 Pixel Kollisionshöhe. Sie läuft dann mit halber Geschwindigkeit. Wer schneller ins Ducken wechselt, schlittert mit verringerter Reibung weiter. Nach dem Loslassen steht die Figur erst bei ausreichend Platz auf. Erst dann ist ein Sprung möglich.

Trifft der Charakter beim Aufsteigen seitlich auf die oberen zwanzig Prozent einer freien Blockkante, greift er sie automatisch und zieht sich mit einer kurzen Animation auf den Block. Das Hochziehen wird nur gestartet, wenn über der Zielposition genügend Platz ist.

| Taste                   | Aktion                                                |
| ----------------------- | ----------------------------------------------------- |
| A / D                   | Nach links / rechts laufen                            |
| W                       | Springen                                              |
| S                       | Ducken                                                |
| F                       | Nahkampfangriff                                       |
| Leertaste               | Eine Münze aus dem Vorrat allomantisch abfeuern       |
| Linke Maustaste halten  | Vom Metallblock oder der Münze wegstoßen              |
| Rechte Maustaste halten | Zum Metallblock oder zur Münze ziehen                 |
| X                       | Zwischen Einzelziel und Mehrfachauswahl umschalten    |
| Q                       | Gespeichertes Gewicht abrufen ein-/ausschalten        |
| E                       | Gewicht speichern ein-/ausschalten                    |
| C                       | Geschwindigkeit speichern ein-/ausschalten            |
| Shift                   | Gespeicherte Geschwindigkeit abrufen ein-/ausschalten |
| 1                       | Weißblechverbrennung ein-/ausschalten                 |
| Esc                     | Pause ein-/ausschalten                                |
| R                       | Aktuellen Versuch neu starten                         |

Links halten zum Stoßen, rechts halten zum Ziehen. Der Zielkegel reicht 520 Pixel weit und umfasst 30 Grad auf jeder Seite der Richtung zum Cursor. Im Einzelmodus gewinnt das Ziel im Kegel mit dem geringsten Abstand zum Cursor.

**X** schaltet auf alle Ziele im Kegel um. Ein weiterer Tastendruck kehrt zum Einzelziel zurück. Der Modus bleibt nach dem Loslassen der Maustaste erhalten. Neustart und Levelwechsel setzen ihn wie die anderen Fähigkeiten zurück. Das HUD zeigt den Modus neben dem Münzvorrat. „Aktive Ziele: 2 / 3“ bedeutet, dass zwei der drei erfassten Ziele gerade Kraft übertragen. Kräftigere Linien markieren die aktiven Ziele.

Beim Loslassen endet die Kraft sofort. Die Stärke nimmt mit wachsender Entfernung ab. Das Kontextmenü des Browsers ist über der Spielfläche deaktiviert, damit der Rechtsklick ungestört zum Ziehen verwendet werden kann. Ziel des ersten Demolevels ist das gelb markierte Ausgangs-Tile am rechten Ende. Es führt in ein zweites, weitgehend leeres Level; dessen Ausgang schließt die Demo ab.

Ziehen verbraucht allomantisches Eisen, Stoßen allomantischen Stahl. Die unteren beiden HUD-Balken zeigen je 100 Starteinheiten. Ein wirksames Ziel kostet 7,5 Einheiten pro Sekunde, jedes weitere zusätzlich 3,75. Ohne wirksame Kraft ruht der Verbrauch. Bei leerem Vorrat bleibt das Ziel erfasst. Die Feruchemiespeicher sind davon unabhängig.

Im Editor mit **8** die Metallphiole wählen und per Pinsel platzieren. Eine Phiole füllt Eisen und Stahl bei Berührung jeweils um bis zu 50 auf. Normale Levelwechsel erhalten die Vorräte, ein Neustart füllt sie vollständig. Berechnungen und Grenzen stehen in [docs/physics.md](docs/physics.md).

Der Spieler beginnt jeden Versuch mit fünf Münzen. Jeder Fernkampfschuss verbraucht eine Münze; bei leerem Vorrat kann nicht geschossen werden. Die Münze fliegt in Richtung des Cursors, hinterlässt eine kurze allomantische Spur und wird von der Schwerkraft beeinflusst. Während sie aktiv gezogen oder gestoßen wird, ist die Gravitation ausgesetzt. Bei Bodenkontakt bleibt sie sofort liegen; an seitlichen Wänden prallt sie leicht ab. Münzen besitzen eine geringe allomantische Masse und reagieren dadurch deutlich stärker als der Charakter auf Ziehen und Stoßen. Schnelle Bewegungen werden für stabile Kollisionen in kleine Physikschritte aufgeteilt. Eine lose Münze bewegt sich unter Ziehen oder Stoßen und überträgt einen kleinen Gegenimpuls auf die Figur. Bei ausreichendem Abstand und Druck gegen Boden, Decke oder Seitenwand dient sie als Anker. Dieser Kontakt bleibt auch bei einer ruhenden Münze zuverlässig erhalten. Wird sie zum Spieler gezogen und erreicht ihn, wird sie eingesammelt und dem Vorrat zurückgegeben. Münzen verschwinden nicht mehr zeitbasiert.

Der Spieler besitzt 100 Lebenspunkte und regeneriert automatisch 2 Lebenspunkte pro Sekunde. Landungen bis 420 Pixel pro Sekunde sind sicher; oberhalb dieser Geschwindigkeit steigt der Fallschaden proportional zur Aufprallgeschwindigkeit. Beim Speichern von Gewicht ist der Charakter leichter und erleidet weniger Fallschaden, beim Abrufen von Gewicht ist er schwerer und erleidet mehr. Aktives Weißblech verdoppelt die Lebensregeneration auf 4 Punkte pro Sekunde und reduziert den Fallschaden um 45 Prozent.

## Weitere metallische Künste

Feruchemisches Eisen verändert das Gewicht des Charakters. Beim Speichern ist er leichter, springt höher, fällt langsamer und wird durch Metallkräfte stärker beschleunigt. Beim Abrufen wird er schwerer, fällt schneller und lässt sich weniger stark durch Metall bewegen. Die gespeicherte Gewichtsreserve reicht von 0 bis 100.

Allomantisches Weißblech erhöht Laufbeschleunigung, Höchstgeschwindigkeit, Sprungkraft, Angriffsgeschwindigkeit und Nahkampfreichweite, solange der Modus mit `1` eingeschaltet ist und noch Metallreserve vorhanden ist. Die Weißblechreserve regeneriert sich nicht automatisch.

Feruchemischer Stahl speichert körperliche Geschwindigkeit. Ist der Speichermodus mit `C` eingeschaltet, bewegt sich der Charakter langsamer und füllt seinen Speicher. Mit `Shift` wird der Abrufmodus für schnellere Bewegung, höhere Sprünge und beschleunigte Animationen ein- oder ausgeschaltet. Bei Eisen ruft `Q` Gewicht ab und `E` speichert es; die beiden Zustände schließen sich gegenseitig aus. Erreicht ein Eisen- oder Stahlspeicher sein Maximum, wird der jeweilige Speichermodus automatisch ausgeschaltet.

## Code-Struktur

Die Anwendung verwendet native ES-Module. `src/core/GameSession.js` erstellt den Spielzustand pro Sitzung. `src/core/Game.js` steuert den Spielfluss und `shared/config/config.js` bündelt Konstanten. `src/entities/Coin.js` verwaltet Lebenszyklus und Darstellung der Münzen, `src/abilities/MetalPushPull.js` übernimmt Metallziele und Kräfte, und `src/physics/Collision.js` enthält die Münz-Tile-Kollisionen. Levelaufbau, Eingaben und Charakterlogik bleiben in ihren jeweiligen Dateien.

## Entwicklung

### Architekturphase 0.3

[Modulgrenzen, Umbaufolge und Abnahmekriterien](docs/architecture.md) beschreiben den aktuellen Stand und die geplanten Folgearbeiten.

### Prüfstand für 0.2.0

Die automatisierten Prüfungen decken Bewegung, Kollisionen, Ducken und Schlittern, Metallkräfte, Gefahren, Türen sowie die Übernahme von Gesundheit, Metallreserven und Münzen beim Levelwechsel ab. Ein Neustart beginnt mit den Startressourcen. Die Browsertests spielen die Demo und die Objektprüfung über Tastatur und Maus. In der Demo lösen verstärkte Sprünge mit anschließendem Gewichtsabruf tödlichen Fallschaden aus. Der separate Absturztest verwendet eine temporäre offene Kante.

Für die Wiederholungsprüfung nach der Installation `npm run test:browser -- --repeat-each=2 --workers=1` ausführen. Die Tests verwenden Chromium und steuern bei zeitkritischen Abläufen die Browseruhr. Änderungen an Plattformpositionen oder Sprungwerten können eine Anpassung der Laufwege erfordern.

### Installation und Tests

Die Browserprüfungen benötigen Python 3 (`python3`) für einen lokalen Server auf Port 4173. Mit `CHROMIUM_PATH` kann ein vorhandener Chromium-Browser verwendet und die Browserinstallation übersprungen werden.

```sh
npm ci
npm test
npm run lint
npm run format:check
npx playwright install chromium
npm run test:browser
```

Levelmaße sind positive ganze Tilezahlen ohne feste Spielgrenze. Der aktuelle Rasteraufbau benötigt darstellbare JavaScript-Arraylängen, sichere Zellindizes und Speicher für die gesamte Fläche. Sehr große Karten können den Browser überlasten. Für spätere große Spielwelten sollten Spiel und Editor nur benötigte Kartenabschnitte laden und Bearbeitungen abschnittsweise speichern. Eine solche Aufteilung ist noch nicht implementiert. Ein Entwurf ist erst spielbar, wenn die stehende Figur am Spawnpunkt vollständig Platz hat.

Die Simulation nutzt einen festen Zeitschritt von 60 Hz. Das Zeichnen wird mit `requestAnimationFrame` an den Browser gekoppelt. `levels/manifest.json` führt alle Leveldateien auf und bestimmt über `startLevel` den Einstiegspunkt. Jedes Level besitzt eine eigene JSON-Datei mit Name, Größe und Spawnpunkt in Tile-Koordinaten. Rechteckige feste Geometrie steht unter `areas`; Metall, Ausgänge, Türen, Schalter und Gefahren sind eigenständige Einträge unter `objects`. Der optionale Wert `tile` wählt eine der 640 Grafiken aus `Tileset.png`; ohne ihn wird die jeweilige Standardgrafik verwendet.

Ein Ausgang wechselt nur dann in ein anderes Level, wenn sein `targetLevel` explizit auf eine Datei aus dem Manifest zeigt. Ein Ausgang ohne `targetLevel` beendet das Spiel. Schalter verweisen mit `targetDoor` auf die eindeutige ID einer Tür im selben Level. `shared/levels/levelModel.js` enthält die gemeinsam von Spiel, Editor und Tests verwendete Normalisierung, Validierung und Übergangslogik; `src/world/World.js` baut daraus die Laufzeitgeometrie und die getrennten Levelobjekte auf.

Die beiden Sprunglücken des Testlevels sind sechs Tiles tiefe Gruben mit festem Boden. Die linken und rechten Levelgrenzen sind für Spieler und Physikobjekte undurchlässig.

## Projektstruktur

- `src/main.js`: Browserinitialisierung, Anbindung der Sitzung und Hauptschleife
- `shared/config/config.js`: zentrale Bildschirm-, Physik- und Gameplay-Konfiguration
- `src/core/GameSession.js`: Sitzungsaufbau, Levelprojekt und Startkamera
- `src/core/GameState.js`: aktive Browsersitzung und Benachrichtigung bei Zustandswechseln
- `src/core/Game.js`: Simulationsschritt, Kamera und Levelwechsel
- `src/rendering/Renderer.js`, `src/ui/HUD.js`: Szenenaufbau, Titel, Anzeigen und Einblendungen
- `src/audio/AudioManager.js`: Anbindung der bestehenden Tonspur an Nutzereingaben und Spielzustände
- `src/input/GameActions.js`: sofortige und gehaltene Spielaktionen sowie Metallzielauswahl
- `src/entities/Coin.js`: Münz-Lebenszyklus, Physikaktualisierung und Darstellung
- `src/abilities/MetalPushPull.js`: Metallziele, Allomantiekräfte und Verbindungslinien
- `src/physics/Collision.js`: Kollisionen zwischen Münzen und Level-Tiles
- `src/components/Health.js`: Lebensregeneration und Berechnung des Fallschadens
- `src/entities/Player.js` und `simulation/`: Figur, Bewegung, Reserven, Schaden und Darstellung
- `src/input/InputManager.js`: Tastatur- und Mauseingaben
- `shared/levels/levelModel.js`: gemeinsame Levelvalidierung, Objektmodell und Übergangslogik
- `src/world/World.js`: Laufzeitaufbau, Darstellung und Kollision der Levelgeometrie und -objekte
- `src/world/LevelAccess.js`: Rasterzugriff und Indizes der Laufzeitobjekte
- `levels/manifest.json`: Leveldateien und explizites Startlevel
- `levels/level-*.json`: Geometrie, Objekte, Metadaten und Spawnpunkte der einzelnen Level
- `level-editor/editor.js`: Oberfläche und Interaktionssteuerung des Editors
- `level-editor/model/editor-model.js`: Import, Export und internes Editormodell
- `level-editor/project/editor-project.js`: Laden zusammengehöriger Levelprojekte
- `level-editor/storage/editor-storage.js`: Downloads und lokale Entwürfe
- `level-editor/model/tileset-catalog.js`: eindeutige Tileset-Gruppen und Namen
- `level-editor/rendering/project-graph.js`: Darstellung der Levelverbindungen
- `shared/math/angles.js`: testbare Winkel- und Umrechnungsfunktionen
- `tests/`: Tests für Mathematik, Leveldaten, Übergänge, Kollisionen und Metallkräfte

## Assets und Herkunft

Die Bergkulisse stammt von Luis Zuno (`@ansimuz`) und steht laut beiliegender Datei unter CC0; siehe `assets/licenses/parallax-mountain.txt`.

Das lokale Beispielarchiv enthält Hinweise auf ZeroDayArcade und die dort verwendeten Medien. Siehe [Prüfabläufe und Rechteübersicht](docs/testing.md). Für Tileset, Figuren-Sprites und Musik sind im Projekt aktuell keine eindeutigen Lizenzangaben hinterlegt. Diese sollten vor einer Veröffentlichung geklärt und ergänzt werden.

## Lineares Tutorial und lokaler Fortschritt

Am Titel startet **Enter** die bisherige Demo. **T** öffnet das separate Tutorial
(`?campaign=tutorial`). Dort beginnt **Enter** die Reise oder setzt den letzten Stand fort.
Nach dem letzten Ausgang führt Fortsetzen zur Abschlussanzeige. Es gibt keine Levelauswahl.

1. Bewegung mit A/D, S und W
2. Eisen und Stahl am festen Träger mit rechter und linker Maustaste
3. Münzwurf mit Leertaste und Stoß gegen eine abgestützte Münze
4. Gewicht mit E speichern, bei vollem Speicher mit Q Gewicht abrufen
5. Tempo mit C speichern, mit Shift abrufen und mit Anlauf springen
6. Gefahren überspringen und Fahnen berühren
7. Wache bekämpfen oder umgehen
8. Schalter auf einer Anhöhe und Tor kombinieren
9. Gefahren, Graben und ausgerüstete Wache überwinden
10. Beide Tore nacheinander öffnen und den Ausgang erreichen

Die Hinweise beschreiben mögliche Lösungen. Der Ausgang überprüft keine vorgeschriebene
Tastenfolge. Münzen und Brennmetalle sind keine Pflichtressourcen.

### Speichern und Löschen

Das Tutorial nutzt einen Platz im lokalen Browserspeicher desselben Ursprungs
(`allomancy.tutorial`, Version 1). Beim Betreten einer Fahne wird die Welt gesichert,
beim Levelwechsel der Eintritt ins nächste Level mit den übernommenen Vorräten und am Ende
der abgeschlossene Lauf. Tod lädt die aktive Fahne gemäß der bestehenden Checkpointregel.
Neuladen und Enter setzen am letzten Autosave fort. **R** startet den gesamten Lauf neu
und löscht nach Bestätigung den vorhandenen Stand. **Entf** löscht am Tutorialtitel nach
Bestätigung. Demo, Editor und Testprojekte greifen nicht auf diesen Platz zu.

Bei Speicherfehlern erscheint ein Hinweis. Ungültige Daten werden bis zur Löschung
geschützt. Der erste Tutorialtab hält eine exklusive Schreibsperre. Weitere
Tabs lesen nur. Nach Schließen des ersten Tabs die Seite neu laden. Ohne Web Locks bleibt der Stand schreibgeschützt. Die Prüfsumme erkennt versehentliche
Beschädigungen. Bei inkompatiblen Änderungen an Welt oder Regeln die Version anheben.
Gelöschte Browserdaten gehen verloren, es gibt keine Cloudkopie.

## Einstellungen

Am Titel oder in der Pause **Einstellungen** wählen. **F2** öffnet das Menü auch
im Spiel und pausiert dabei. Mit Tab zwischen Feldern wechseln, mit den Pfeiltasten
auswählen und mit **Übernehmen** speichern. **Standard** lädt die Vorgaben ins Formular.
**Schließen** oder Escape verwirft offene Änderungen. Anschließend mit der Pausentaste fortsetzen.

Die Belegung nutzt physische Tastencodes. T, Entf und F2 bleiben für die Menüs reserviert.
Doppelte Tasten werden abgewiesen. Musik startet wie bisher bei 1 Prozent. Der Effektpegel
wird separat gespeichert. Die Einstellungen
liegen unabhängig vom Spielstand unter `allomancy.settings.v1`.
Im Hochformat ergänzt eine lesbare Statuszeile den unveränderten Kameraausschnitt.

## Effekte und Standard-Gamepad

Kurze gefilterte Rauschimpulse begleiten Münzwurf und Aufheben, das Einsetzen wirksamer
Metallkräfte, Treffer und Checkpoints. Unter F2 schaltet der Effektpegel bei null diese
Geräusche stumm. Funken sind unabhängig abschaltbar. Blockiert der Browser die Tonausgabe,
einmal klicken oder eine Taste drücken. Die Kamera bleibt ruhig.

Ein Standard-Gamepad über HTTPS oder localhost verbinden, eine Taste drücken und loslassen.
Das erste erkannte Standardgerät wird nach Rückkehr in Neutralstellung aktiv.

| Eingabe                    | Funktion                                 |
| -------------------------- | ---------------------------------------- |
| Linker Stick horizontal    | Laufen                                   |
| Rechter Stick              | Zielrichtung für Münzen und Metallkräfte |
| LB / RB                    | Ziehen / Stoßen                          |
| A / B halten               | Springen (A drücken) / Ducken (B halten) |
| X / Y                      | Nahkampf / Münzwurf                      |
| LT / RT                    | Gewicht abrufen / speichern              |
| Steuerkreuz links / rechts | Tempo speichern / abrufen                |
| Steuerkreuz oben / unten   | Weißblech / Mehrfachziel umschalten      |
| Start / Zurück             | Start oder Pause / Neustart              |

Die Bezeichnungen entsprechen der Xbox-Anordnung. Die Sticks haben eine Totzone von 23 Prozent.
Mausbewegung auf dem Spielfeld übernimmt das Zielen. Nach einem Wechsel die Sticks und
Tasten kurz loslassen. Einstellungen, Tutorialauswahl und Löschbestätigung bleiben über
Tastatur und Maus bedienbar.
