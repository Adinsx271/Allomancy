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
| `source/HTML5_Platformer-master.zip`                                          | 69e3a52       | Archiv  | nein      |
| `tilesets/Tileset.png`                                                          | 69e3a52       | Kacheln | ja        |
| `backgrounds/background.png`                                                       | 69e3a52       | Titel   | ja        |
| `sprites/player/hero-attack-left.png`                                                 | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-attack-right.png`                                                | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-coin-attack-left.png`                                            | 07350de       | Figur   | ja        |
| `sprites/player/hero-coin-attack-right.png`                                           | 07350de       | Figur   | ja        |
| `sprites/player/hero-crouch-left.png`                                                 | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-crouch-right.png`                                                | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-hurt-left.png`                                                   | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-hurt-right.png`                                                  | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-idle-left.png`                                                   | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-idle-right.png`                                                  | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-jump-left.png`                                                   | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-jump-right.png`                                                  | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-run-left.png`                                                    | 69e3a52       | Figur   | ja        |
| `sprites/player/hero-run-right.png`                                                   | 69e3a52       | Figur   | ja        |
| `audio/music/moonlight.mp3`                                                        | 69e3a52       | Ton     | ja        |
| `backgrounds/parallax-mountain-bg.png`               | 69e3a52       | Berg    | ja        |
| `backgrounds/parallax-mountain-foreground-trees.png` | 69e3a52       | Berg    | ja        |
| `backgrounds/parallax-mountain-montain-far.png`      | 69e3a52       | Berg    | ja        |
| `backgrounds/parallax-mountain-mountains.png`        | 69e3a52       | Berg    | ja        |
| `backgrounds/parallax-mountain-trees.png`            | 69e3a52       | Berg    | ja        |
| `licenses/parallax-mountain.txt`                                   | 69e3a52       | Berg    | ja        |
| `source/parallax-mountain.psd`                         | 69e3a52       | Berg    | nein      |

Die synthetischen Effekte in `src/rendering/Effects.js` benötigen keine externen Samples.
Vor öffentlicher Weitergabe zusätzlich die Rechte an Titel, Welt, Begriffen und
Mistborn-Bezügen für die konkrete Nutzung klären. Dieses Inventar ist keine rechtliche Freigabe.
