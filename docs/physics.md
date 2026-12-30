# 0.4 · Physik und Metallfähigkeiten

Entwicklungsstand auf Basis von `8e7e995`. Alle Zahlen beschreiben den Prototyp in Pixeln und Sekunden. Die Primärquellen liefern qualitative Regeln. Sie legen weder die Spielfaktoren noch eine eindeutige Kraftformel fest.

## Literarische Grundlage

- [The Well of Ascension, Kapitel 2](https://www.brandonsanderson.com/blogs/blog/mistborn-2-chapter-two) zeigt radiales Ziehen mit Eisen und Stoßen mit Stahl, den Einfluss des relativen Gewichts und der Abstützung sowie mehrere Ziele und verstärktes Verbrennen.
- [Anmerkung zu Kapitel 8](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-2-chapter-eight) unterscheidet Metallmenge und Verankerung. Eine größere Metallquelle ermöglicht stärkere Kräfte. Kleine Späne taugen schlecht als Anker.
- [Anmerkungen zu Kapitel 12](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-2-chapter-twelve) und [Kapitel 58](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-2-chapter-fifty-eight) erläutern, wie feruchemische Gewichtsänderung mit allomantischen Kräften zusammenwirkt. [Kapitel 19, Anmerkung](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-2-chapter-nineteen) beschreibt den Verbrauch gespeicherter Geschwindigkeit.
- [Mistborn, Anmerkung zu Kapitel 5](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-chapter-five) unterscheidet körperliche Verstärkung durch Pewter von der Sinnesverstärkung durch Tin. Das Spiel nennt Pewter „Weißblech“. Tin ist nicht implementiert.

## Kräfte und Ziele

`src/input/GameActions.js`, `shared/math/angles.js`, `src/abilities/MetalPushPull.js` und `src/entities/Player.js` verwenden die Körpermitte, beim Ducken entsprechend tiefer. Links stößt, rechts zieht. Im Einzelmodus wird beim Drücken und pro Schritt genau ein Ziel innerhalb von 520 px und ±30° gewählt. Entscheidend ist die kürzeste Entfernung zum Cursor. Bei Gleichstand gewinnt der erste Eintrag, zuerst feste Blöcke, dann Wachen in Levelreihenfolge (Rüstung vor Waffe), zuletzt Münzen in Projektilreihenfolge. Es gibt keine Sichtprüfung. Linien erscheinen auch außerhalb der Reichweite abgeschwächt.

Für Abstand d und r = d / 520 gilt bei 60 Hz vor der Geschwindigkeitsbegrenzung jeweils Δv = a / 60 entlang der Verbindungslinie.

- Spielparameter sind der Gewichtsfaktor G, die Masse der Figur 60 × G, die Münzmasse m = 0,5 und die relative Metallmenge M = 1 für einen Block bzw. 0,8 für eine Münze. Die Metallmenge beschreibt die Stärke der Kopplung. Die Klassenwerte sind keine physikalischen Masseangaben.
- Festes Metall oder eine abgestützte Münze bewegt die Figur ab 24 px mit a = (1300 − 546r) × M / G. Das Geschwindigkeitslimit dieses Kraftschritts beträgt 560. Eine nähere abgestützte Münze wird weder fixiert noch berechnet.
- Eine freie Münze bewegt sich ab 1 px mit a = (1500 − 630r) × M / m und Limit 850. Der Gegenimpuls verändert die Geschwindigkeit der Figur um −Δv der Münze × m / (60 × G), mit dem tatsächlichen Geschwindigkeitsunterschied nach Begrenzung. Die Impulsbilanz gilt für diesen Teilschritt. Kontakte, Tempoobergrenzen und die während aktiver Kraft ausgesetzte Münzgravitation bleiben Spielnäherungen.
- Vor der Kraftberechnung werden Kontakte an allen vier Seiten neu geprüft. Eine normierte Kraftkomponente über 0,05 in mindestens eine berührte Fläche stützt die Münze ab. Nur eine wirksame Ankerkraft fixiert sie in beiden Achsen. Das ermöglicht Wandanker und löst den Kontakt bei einer offenen Tür. Die Abstützung ist weiterhin binär, ohne tangentiales Gleiten.
- Auswahl und Kraftanwendung sind getrennt. Beim Einsammeln bindet die Objektidentität die Markierung an die richtige Münze. Wird eine Münze eingesammelt, wird nur ihre Markierung gelöscht.

## Mehrfachauswahl

`X` wechselt einmal je Tastendruck zwischen Einzelziel und allen Zielen im selben Kegel. Die Simulation bestimmt erst für jedes Ziel die Wirksamkeit einschließlich Abstützung und Mindestabstand. Für n wirksame Ziele gilt bei n > 0 der Verbrauch 7,5 × (1 + 0,5 × (n − 1)) pro Sekunde. Bei null wirksamen Zielen oder leerem Brennvorrat entfällt die Kraft. Nur das verwendete Brennmetall wird belastet. Der Zuschlag ist ein Spielwert in `GAMEPLAY.extraTargetBurn`.

Ein Restvorrat verkürzt die Wirkzeit aller Ziele anteilig im selben Schritt. Ankerbeiträge und Rückstöße freier Münzen werden vektoriell addiert. Bei mindestens einem Anker greift die Geschwindigkeitsgrenze der Figur einmal nach der Summe. Ohne Anker bleibt die bisherige freie Impulsübertragung erhalten. Gegenläufige Komponenten können sich aufheben, obwohl beide Ziele Kraft übertragen und daher zum Verbrauch zählen.

Für die Praxis bleiben die Lesbarkeit vieler Linien, Flugweiten mit mehreren Ankern bei niedrigem Gewicht und die Reichweite eines Vorrats bei häufigem Mehrfacheinsatz zu prüfen. Es gibt keinen Flare. Die Taste V bleibt frei. Duraluminium ist ein späterer, separat abzustimmender Entwicklungsschritt.

## Münzen und Kollisionen

`src/entities/Coin.js` und `src/physics/Collision.js` starten mit fünf Münzen. Leertaste kostet eine Münze bei erfolgreichem Angriff. Schussrichtung zum Cursor, sonst Blickrichtung. Ausgangshöhe 58 % der Körperhöhe über den Füßen, horizontaler Versatz 20 × Richtungskomponente. Starttempo 540 plus 25 % der horizontalen Figurgeschwindigkeit auf der X-Achse. Kein Schussrückstoß.

Radius 6, Teilschritte höchstens 8 px pro Achse, zuerst X dann Y. Wände kehren 12 % der horizontalen Geschwindigkeit um, unter 55 wird sie null. Boden stoppt beide Achsen, Decke nur Y. Kontaktprobe 0,5 px. Ab einem Alter über 0,25 s reicht Berührung mit 3 px Zugabe zum Einsammeln, auch ohne Ziehen. Kein Zeitablauf. Seitliche Kartenränder blockieren, vertikale sind offen.

## Speicher und Wechselwirkungen

`src/abilities/AbilityController.js`, `src/components/Movement.js`, `src/entities/Player.js` und `src/components/Health.js` unterscheiden drei Vorräte mit Maximum 100.

| Art                   | Start | Speichern / Abrufen je Sekunde          | Wirkung beim Speichern / Abrufen                                                                                                                          |
| --------------------- | ----: | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feruchemisches Eisen  |    50 | E +20 / Q −25                           | Gewicht 0,55 / 1,9, Fallbeschleunigungsfaktor 0,84 / 1,18, Sprungfaktor 1,18 / 0,82                                                                       |
| Feruchemischer Stahl  |    50 | C +25 / Shift −32                       | Tempo 0,45 / 1,75 für Laufen, Beschleunigung, normale Bodenbremsung, Angriffstempo und reguläre Bewegungsanimation. Sprung skaliert mit der Quadratwurzel |
| Allomantisches Pewter |   100 | Taste 1 −11, keine automatische Füllung | Faktor 1,22 für Laufbeschleunigung, Lauftempo, Sprung, Angriffstempo und gezeichneten Nahkampfbogen. Regeneration 4 statt 2 LP/s, Fallschaden ×0,55       |

Speichern und Abrufen schließen sich je Metall aus. Volle Speicher beenden das Speichern. Bei Restvorrat wirkt der letzte Abrufschritt vollständig. Die beiden Feruchemiebalken bleiben von den Brennvorräten unabhängig.

Grundwerte sind 900 Fallbeschleunigung, 345 Sprungtempo, 210 Lauftempo, 900 Laufbeschleunigung und 1100 Bodenbremsung. Aktive Faktoren multiplizieren sich. Fallschaden ist der Anteil des Aufpralltempos über 420 mal 0,12 mal Gewichtsfaktor mal Pewter-Faktor. Gewichtswechsel skalieren die vorhandene Geschwindigkeit nicht direkt. Die unterschiedliche Fallbeschleunigung ist eine Spielregel. Masse allein verändert im Vakuum die Fallbeschleunigung nicht.

Keine direkte Luftsteuerung. Duckhöhe 35 statt 58, halbes Lauftempo, Gleitbremsung 275. Normale Übergänge erhalten Gesundheit, drei Vorräte und Münzinventar, löschen aber fliegende und liegende Münzen und setzen Modi zurück. Tod beendet den Versuch, Neustart stellt Startwerte her.

## Brennvorräte und Metallphiolen

`GAMEPLAY` in `shared/config/config.js` setzt Start und Maximum je Brennmetall auf 100, den Verbrauch auf 7,5/s und die Nachfüllmenge auf 50. Das ergibt bei 60 Hz bei einem Ziel 0,125 pro aktivem Schritt bzw. gut 13 Sekunden Dauerbetrieb. Ziehen verbraucht Eisen, Stoßen Stahl. Solange die Kraft wirksam angelegt wird, kostet sie auch bei einer Geschwindigkeitsbegrenzung Vorrat. Ohne Ziel, bei zu geringem Abstand oder leerem Speicher entsteht keine Abbuchung. Der letzte Rest wirkt zeitanteilig. Der separate Schuss mit Leertaste kostet weiterhin nur eine Münze.

Eine Phiole (`type: "vial"`) füllt bei Berührung beide Brennmetalle bis zur Obergrenze auf. Bei zwei vollen Vorräten bleibt sie liegen. Andernfalls wird sie vollständig verbraucht, auch bei geringem Bedarf. Pewter und Feruchemie bleiben unabhängig. Ein tödlicher Gefahrenkontakt beendet den Schritt vor dem Einsammeln. Nach erneutem Levelaufbau sind Phiolen wie die übrigen interaktiven Objekte zurückgesetzt. Bei normalen Übergängen bleiben die beiden Brennvorräte erhalten. Erst der Neustart, auch nach Tod, stellt die Startwerte wieder her.

## Prüfung und Grenzen

Die Kraftparameter sind erste Spielwerte. Die Demo ist ohne Nachschub lösbar, die Objektprüfung enthält eine Phiole. Die Laufwege der beiden Projekte, der Vorratsübertrag, die Nachfüllung, der Editor-Rundlauf und Grenzfälle der Kraftberechnung sind automatisiert prüfbar. Das belegt keine allgemeine Lösbarkeit beliebiger Editorlevel. Die Spielbalance bei langem Dauerbetrieb und neue Routen über Wandanker erfordern Spieltests.

## Ausrüstung der Wache (0.6)

Rüstung und Metallwaffe sind getrennte Ziele. Es gelten die radiale Kraftkurve der Blöcke, 24 px Mindestabstand, die gemeinsame Geschwindigkeitsgrenze der Figur und der bestehende Brennverbrauch pro wirksamem Ziel. Eine Rüstung verändert Masse und Metallmenge, ohne einen Schadensbonus oder Schutz zu gewähren.

Die Gegenkraft entspricht der negativen Beschleunigung der Figur durch das jeweilige Ziel mal ihrer feruchemisch veränderten Masse. Vor der Geschwindigkeitsbegrenzung sind die Impulse beider Achsen entgegengesetzt gleich. Der Körper trägt die zu Schrittbeginn befestigte Masse. Übersteigt die aufwärts gerichtete Beschleunigung die Schwerkraft, hebt die Wache ab. Boden, Decke und Wände stoppen nur die in den Kontakt gerichtete Komponente. Die KI läuft ausschließlich am Boden und meidet dort Plattformkanten. In der Luft wirken Schwerkraft und äußere Impulse. Wie bei freien Waffen endet die Simulation einer abgestürzten Wache 160 px unter dem Level. Die horizontale Metallgeschwindigkeit klingt mit dem Faktor exp(−3 Δt) ab. Die Grenzen von 850 px/s für Metallbewegung der Wache und freie Waffen dienen der Kollisionsstabilität.

Ab der Haltekraft wirkt der Gegenimpuls auf die Waffe allein. Dieselbe Waffe bewegt sich dann unter Schwerkraft mit einem 10 × 10 px großen Kollisionskörper. Sie kann weiter gezogen oder gestoßen werden. Nur die Münzlogik kennt eine Fixierung am Kontaktpunkt. Beim Tod verschwinden getragene Ziele. Bereits gelöste Waffen bleiben eigenständig, bis sie aus der Karte fallen oder das Level zurückgesetzt wird.

Das Ziehen an getragenem Metall orientiert sich an [Sandersons zweitem Kapitel von Mistborn 2](https://www.brandonsanderson.com/blogs/blog/mistborn-2-chapter-two). Haltekraft, Massen, Reichweiten und Dämpfung sind Spielparameter.
