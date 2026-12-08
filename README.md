# Snow Globe of Chaos

A tacky website contest entry. Grandma's treasured snow globe sits on her coffee table with a tiny town inside. There is one button. It says Shake.

Every press stirs up the glitter, sends the townsfolk running in circles, speeds up the music, and makes the website a little worse. Grandma's verdict goes from "Lovely, dear." to "Out of the will." At 30 presses the glass shatters, the living room tears open into a cosmic portal with an eye staring back, glitter and glowing red runes pour out over the whole page, and the button turns into a crystal full of swirling runes. Ten presses later the crystal shatters too, and something comes through.

**Play:** https://nergalactic.github.io/snowglobe/

## How it escalates

| Presses | Grandma's verdict | What changes |
|---|---|---|
| 0–4 | Lovely, dear. | Classy page, white glitter, warm twinkling lights, a music-box Jingle Bells |
| 5–9 | Careful now. | Glitter starts turning brown, yellow, and chartreuse; cursor glitter trail; lights start blinking |
| 10–14 | That was a gift. | Comic Sans, the title becomes "The Snow Globe of CHAOS", a marquee warning, chiptune music |
| 15–19 | Put it DOWN. | Popups from Grandma, a carpet-striped page border |
| 20–24 | I'm calling your mother. | The page wobbles, the verdict blinks, buzzsaw music with a sour harmony |
| 25–29 | Out of the will. | The glass cracks a little more with every press |
| 30–39 | Out of the will. | The globe shatters, the room becomes a portal, the button becomes a rune crystal, and every press pours more glitter and red runes onto the page |
| 40 | | The crystal shatters, its runes drift up into what's coming through the portal, the music dies, a voice wishes you a Merry Christmas, and everything is wiped away except the final panorama |

The runes appear only after the crack. All flashing stays at or under 3 flashes per second.

## Running locally

It's a static site with no build step. Serve the folder with any web server (ES modules don't load from `file://`):

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

In the browser console, `__globe.shake()` presses the button for you.

## Layout

| Path | What it is |
|---|---|
| `index.html`, `style.css` | The page and its stage-by-stage decline |
| `src/main.js` | The Three.js room, globe, town, townsfolk, glitter, cracking, and shattering |
| `src/page.js` | Grandma's verdicts, popups, and the cursor trail |
| `src/audio.js` | Jingle Bells synthesized live with the Web Audio API (no sound files) |
| `src/flood.js` | The glitter and runes that escape and bury the page |
| `src/runes.js` | Eight invented glowing rune glyphs |
| `content/panoramas/` | The 360° panoramas: Grandma's living room, the portal, and the finale |
| `src/crystal.js` | The 3D rune crystal that replaces the button after the crack |
| `art-masters/` | Unused alternate art |
| `art-prompts.md` | The Panopulse prompts for those panoramas |
| `content/audio/finale_line.mp3` | The voice at the finale, with cavern reverb and echoes baked in |
| `scripts/cavern.py` | Adds that reverb and echo to a dry recording (`art-masters/finale_line_dry.mp3` is the original) |
| `fonts/` | Comic Neue, so Comic Sans-style text looks right on phones too |

## Credits

- Built by Nergalactic with Claude
- Panoramas: AI-generated with Panopulse
- Finale voice: generated with ElevenLabs
- Jingle Bells by James Lord Pierpont (1857), public domain; arrangement synthesized in the browser
- Three.js, vendored under its MIT license
- Comic Neue, under the SIL Open Font License

## License

Copyright (c) 2026 Nergalactic. All rights reserved. See [LICENSE](LICENSE).
