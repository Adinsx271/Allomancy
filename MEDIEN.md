# Mediennachweise für die Abnahme

Pfade ab `assets/`. Der erste Git-Eintrag belegt nur die Aufnahme in dieses Repository.
`node tools/audit-assets.mjs` liefert Dateigröße, SHA-256 und direkte Referenzen.
Die Kennungen unten benennen die jeweils noch erforderliche Prüfung.

- **Berg** – Luis Zuno (@ansimuz), CC0 gemäß der mitgelieferten license.txt. Diese mitführen.
- **Figur** – Ursprung und Bearbeitungsrechte offen. Die README des Beispielarchivs erwähnt GothicVania Cemetery Pack. Originaldateien und Lizenz der tatsächlich benutzten Figuren einschließlich der später hinzugefügten Münzanimationen zuordnen.
- **Kacheln** – das Archiv erwähnt Dungeon Crawl 32x32 Tiles. Quelle, Lizenz und Urheber je übernommener Kachel sowie Änderungen belegen.
- **Titel** – Herkunft, Urheber und Nutzungsumfang des Titelbilds offen.
- **Ton** – die Beispiel-README nennt Joth. Die lokale Datei enthält laut ffprobe keine Zuordnung über artist, title oder copyright. Aufnahme, Komposition und Verbreitungsrechte ausdrücklich klären.
- **Archiv** – Arbeitsmaterial. MIT-Hinweis im Archiv von zerodayarcade.com (2023) für übernommene Codeanteile prüfen und erforderliche Hinweise beilegen. Medienrechte separat klären.

| Datei                                                                  | Erster Commit | Prüfung | Testpaket |
| ---------------------------------------------------------------------- | ------------- | ------- | --------- |
| `HTML5_Platformer-master.zip`                                          | 69e3a52       | Archiv  | nein      |
| `Tileset.png`                                                          | 69e3a52       | Kacheln | ja        |
| `background.png`                                                       | 69e3a52       | Titel   | ja        |
| `hero-attack-left.png`                                                 | 69e3a52       | Figur   | ja        |
| `hero-attack-right.png`                                                | 69e3a52       | Figur   | ja        |
| `hero-coin-attack-left.png`                                            | 07350de       | Figur   | ja        |
| `hero-coin-attack-right.png`                                           | 07350de       | Figur   | ja        |
| `hero-crouch-left.png`                                                 | 69e3a52       | Figur   | ja        |
| `hero-crouch-right.png`                                                | 69e3a52       | Figur   | ja        |
| `hero-hurt-left.png`                                                   | 69e3a52       | Figur   | ja        |
| `hero-hurt-right.png`                                                  | 69e3a52       | Figur   | ja        |
| `hero-idle-left.png`                                                   | 69e3a52       | Figur   | ja        |
| `hero-idle-right.png`                                                  | 69e3a52       | Figur   | ja        |
| `hero-jump-left.png`                                                   | 69e3a52       | Figur   | ja        |
| `hero-jump-right.png`                                                  | 69e3a52       | Figur   | ja        |
| `hero-run-left.png`                                                    | 69e3a52       | Figur   | ja        |
| `hero-run-right.png`                                                   | 69e3a52       | Figur   | ja        |
| `moonlight.mp3`                                                        | 69e3a52       | Ton     | ja        |
| `parallax_mountain_pack/layers/parallax-mountain-bg.png`               | 69e3a52       | Berg    | ja        |
| `parallax_mountain_pack/layers/parallax-mountain-foreground-trees.png` | 69e3a52       | Berg    | ja        |
| `parallax_mountain_pack/layers/parallax-mountain-montain-far.png`      | 69e3a52       | Berg    | ja        |
| `parallax_mountain_pack/layers/parallax-mountain-mountains.png`        | 69e3a52       | Berg    | ja        |
| `parallax_mountain_pack/layers/parallax-mountain-trees.png`            | 69e3a52       | Berg    | ja        |
| `parallax_mountain_pack/license.txt`                                   | 69e3a52       | Berg    | ja        |
| `parallax_mountain_pack/parallax-mountain.psd`                         | 69e3a52       | Berg    | nein      |

Die synthetischen Effekte in `feedback.js` benötigen keine externen Samples.
Vor öffentlicher Weitergabe zusätzlich die Rechte an Titel, Welt, Begriffen und
Mistborn-Bezügen für die konkrete Nutzung klären. Dieses Inventar ist keine rechtliche Freigabe.
