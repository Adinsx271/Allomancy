# 0.4 · Physik und Metallfähigkeiten

Bestand auf `8e7e995`. Alle Zahlen beschreiben den Prototyp in Pixeln und Sekunden. Die Primärquellen liefern qualitative Regeln. Sie legen weder die Spielfaktoren noch eine eindeutige Kraftformel fest.

## Literarische Grundlage

- [The Well of Ascension, Kapitel 2](https://www.brandonsanderson.com/blogs/blog/mistborn-2-chapter-two) zeigt radiales Ziehen mit Eisen und Stoßen mit Stahl, den Einfluss des relativen Gewichts und der Abstützung sowie mehrere Ziele und verstärktes Verbrennen.
- [Anmerkung zu Kapitel 8](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-2-chapter-eight) unterscheidet Metallmenge und Verankerung. Eine größere Metallquelle ermöglicht stärkere Kräfte. Kleine Späne taugen schlecht als Anker.
- [Anmerkungen zu Kapitel 12](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-2-chapter-twelve) und [Kapitel 58](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-2-chapter-fifty-eight) erläutern, wie feruchemische Gewichtsänderung mit allomantischen Kräften zusammenwirkt. [Kapitel 19, Anmerkung](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-2-chapter-nineteen) beschreibt den Verbrauch gespeicherter Geschwindigkeit.
- [Mistborn, Anmerkung zu Kapitel 5](https://www.brandonsanderson.com/blogs/blog/annotation-mistborn-chapter-five) unterscheidet körperliche Verstärkung durch Pewter von der Sinnesverstärkung durch Tin. Das Spiel nennt Pewter „Weißblech“. Tin ist nicht implementiert.

## Kräfte und Ziele

`gameActions.js`, `MathLib.js`, `metal.js` und `hero.js` verwenden die Körpermitte, beim Ducken entsprechend tiefer. Links stößt, rechts zieht. Beim Drücken und pro Schritt wird genau ein Ziel innerhalb von 520 px und ±30° gewählt. Entscheidend ist die kürzeste Entfernung zum Cursor. Bei Gleichstand gewinnt der erste Eintrag, feste Blöcke in Levelreihenfolge vor Münzen in Projektilreihenfolge. Es gibt keine Sichtprüfung. Linien erscheinen auch außerhalb der Reichweite abgeschwächt.

Für Abstand d und r = d / 520 gilt bei 60 Hz vor der Geschwindigkeitsbegrenzung jeweils Δv = a / 60 entlang der Verbindungslinie.

- Festes Metall oder abgestützte Münze bewegt die Figur ab 24 px mit a = (1300 − 546r) / Gewichtsfaktor. Das Geschwindigkeitslimit bei Kraftanwendung beträgt 560. Schwerkraft und Kollisionen folgen danach.
- Eine freie Münze bewegt sich ab 1 px mit a = (1500 − 630r) / 0,5 und Limit 850. Die Figur erhält dabei keinen Gegenimpuls. Im aktiven Schritt entfällt die Münzgravitation. Der Gewichtsfaktor der Figur beeinflusst diese Münzbeschleunigung nicht.
- Boden- oder Deckenkontakt aus der letzten Kontaktprüfung und eine normierte Kraftkomponente von mehr als 0,05 in die Fläche fixieren die Münze in beiden Achsen. Wände dienen bisher nur als Hindernisse. Alle Anker haben dieselbe Kraftkurve. Metallmenge und bewegte Masse sind noch keine getrennten Eigenschaften.
- Die Formeln sind Spielnäherungen. Es gibt weder eine gemeinsame Impulsbilanz noch eine aus den Quellen ableitbare konkrete Distanzkurve. Mehrfachziele und verstärktes Verbrennen fehlen.

## Münzen und Kollisionen

`coins.js` und `collisions.js` starten mit fünf Münzen. Leertaste kostet eine Münze bei erfolgreichem Angriff. Schussrichtung zum Cursor, sonst Blickrichtung. Ausgangshöhe 58 % der Körperhöhe über den Füßen, horizontaler Versatz 20 × Richtungskomponente. Starttempo 540 plus 25 % der horizontalen Figurgeschwindigkeit auf der X-Achse. Kein Schussrückstoß.

Radius 6, Teilschritte höchstens 8 px pro Achse, zuerst X dann Y. Wände kehren 12 % der horizontalen Geschwindigkeit um, unter 55 wird sie null. Boden stoppt beide Achsen, Decke nur Y. Kontaktprobe 0,5 px. Ab einem Alter über 0,25 s reicht Berührung mit 3 px Zugabe zum Einsammeln, auch ohne Ziehen. Kein Zeitablauf. Seitliche Kartenränder blockieren, vertikale sind offen.

## Speicher und Wechselwirkungen

`simulation/reserves.js`, `simulation/movement.js`, `hero.js` und `health.js` unterscheiden drei Vorräte mit Maximum 100.

| Art                   | Start | Speichern / Abrufen je Sekunde          | Wirkung beim Speichern / Abrufen                                                                                                                          |
| --------------------- | ----: | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feruchemisches Eisen  |    50 | E +20 / Q −25                           | Gewicht 0,55 / 1,9, Fallbeschleunigungsfaktor 0,84 / 1,18, Sprungfaktor 1,18 / 0,82                                                                       |
| Feruchemischer Stahl  |    50 | C +25 / Shift −32                       | Tempo 0,45 / 1,75 für Laufen, Beschleunigung, normale Bodenbremsung, Angriffstempo und reguläre Bewegungsanimation. Sprung skaliert mit der Quadratwurzel |
| Allomantisches Pewter |   100 | Taste 1 −11, keine automatische Füllung | Faktor 1,22 für Laufbeschleunigung, Lauftempo, Sprung, Angriffstempo und gezeichneten Nahkampfbogen. Regeneration 4 statt 2 LP/s, Fallschaden ×0,55       |

Speichern und Abrufen schließen sich je Metall aus. Volle Speicher beenden das Speichern. Bei Restvorrat wirkt der letzte Abrufschritt vollständig. Allomantisches Ziehen und Stoßen verbrauchen keinen Vorrat. Die Eisen- und Stahlbalken zeigen ausschließlich Feruchemie.

Grundwerte sind 900 Fallbeschleunigung, 345 Sprungtempo, 210 Lauftempo, 900 Laufbeschleunigung und 1100 Bodenbremsung. Aktive Faktoren multiplizieren sich. Fallschaden ist der Anteil des Aufpralltempos über 420 mal 0,12 mal Gewichtsfaktor mal Pewter-Faktor. Gewichtswechsel skalieren die vorhandene Geschwindigkeit nicht direkt. Die unterschiedliche Fallbeschleunigung ist eine Spielregel. Masse allein verändert im Vakuum die Fallbeschleunigung nicht.

Keine direkte Luftsteuerung. Duckhöhe 35 statt 58, halbes Lauftempo, Gleitbremsung 275. Normale Übergänge erhalten Gesundheit, drei Vorräte und Münzinventar, löschen aber fliegende und liegende Münzen und setzen Modi zurück. Tod beendet den Versuch, Neustart stellt Startwerte her.

## Befunde und Reihenfolge

1. **Technische Konsistenz.** Mit zwei Münzen und ausgewählter erster Münze verweist nach deren Einsammeln der alte Index bis zur nächsten Zielsuche auf die zweite. Das kann die Anzeige verfälschen. Vor der nächsten Kraftberechnung wird neu gewählt. Bei einem Stoß auf eine Bodenmünze 23 px direkt unter der Körpermitte wird die Münze fixiert, obwohl die Figur unter 24 px keine Kraft erhält. Das HUD meldet dann fälschlich ein fehlendes Ziel im Kegel. Zuerst Anzeige und Zielidentität absichern, Nahbereich erst nach Regelklärung ändern.
2. **Kraftmodell abstimmen.** Empfehlung für einen Prototyp sind getrennte Metallmenge, bewegte Masse und Abstützung sowie ein kleiner Gegenimpuls bei freien Münzen. Das bildet die literarische Wechselwirkung besser ab, kann aber Flugbahnen und Sprungweiten verändern. Die bisherige Umschaltung ist einfacher und bewahrt das Spielgefühl.
3. **Abstützung abstimmen.** Empfehlung ist eine richtungsabhängige Prüfung auch an Wänden und ein gemeinsamer Wirksamkeitstest vor Fixierung und Rückstoß. Dies vermeidet wirkungslose Fixierung und ermöglicht seitliche Anker, eröffnet aber neue Routen. Alternativ nur die Nahbereichslücke schließen und Boden und Decke beibehalten.
4. **Vorräte abstimmen.** Empfehlung ist vorerst unbegrenztes allomantisches Eisen und Stahl bei klar getrennter Anzeige der Feruchemie. Das erhält die Demo. Getrennte verbrauchbare Brennreserven wären werkgetreuer, erfordern jedoch eine Nachschubregel und Tests gegen unlösbare Situationen. Mehrfachziele und verstärktes Verbrennen separat zurückstellen.

## Abnahme für 0.4

Erst nach Entscheidungen die gewählten Varianten einzeln umsetzen. Beide Kraftrichtungen, Distanzgrenzen, leichte und schwere Figur, freie und abgestützte Münzen, Kontaktwechsel, Zielverlust beim Einsammeln und Reservegrenzen mit festen Eingabefolgen prüfen. Keine falsche Markierung nach Entfernen eines Ziels. Abgestimmte Nahbereichsregel in HUD und Simulation identisch. Demo und Objektprüfung zweimal in Chromium inklusive Tod, Pause, Neustart und Ressourcenübergang, zusätzlich Editor-Rundlauf, Node-Tests, Lint, Format und Diff. Die Bestandsaufnahme allein schließt 0.4 noch nicht ab.
