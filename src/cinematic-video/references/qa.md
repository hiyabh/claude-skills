# QA

The deck is checked by looking at it. Numbers and a green result line are not enough.

## Commands (run from the skill folder)

```bash
node scripts/build.mjs <deckDir>                      # dist/deck.html
node scripts/qa.mjs <deckDir>/dist/deck.html          # contact sheets + report.json in <deckDir>/qa/out
node scripts/qa.mjs <deckDir>/dist/deck.html --mobile # 400x800 portrait
node scripts/qa.mjs <deckDir>/dist/deck.html --scene site --no-perf   # one scene, faster
node scripts/smoke.mjs <deckDir>/dist/deck.html       # live deck: keyboard, UI, hash, sound errors
node scripts/lint-deck.mjs <deckDir>                  # headline length, file size, characters, path
node --test engine/                                   # engine unit tests
```

`qa.mjs` opens the deck with `?headless`, waits for warm-up, and uses `window.__deck.test.seek(scene,
beat, seconds)` and `test.trans(scene, p)` to draw exact moments. It exits 1 on a console error, a shader
compile error, a deck error or a blank frame.

Output per scene: `<scene>-sheet.jpg` (all frames, labelled) and `<scene>-b<N>.jpg` (the final frame of
each beat at full size). Transitions: `transitions-sheet.jpg` at 25%, 50%, 75%.

## What to look for, every time

1. **Text**: readable, right-to-left, not covered by the subject, not overlapping other text, Latin words
   in the right order.
2. **Framing**: subject fully visible; a building shows its roof and base; nothing important at the edge.
3. **Exposure**: no blown-out white areas, no crushed black frames. The brightest object keeps its shape.
4. **Continuity**: mid-beat frames look intentional; nothing pops, floats or intersects.
5. **Transitions**: the three samples show a clear progression from A to B.
6. **Forbidden content**: no symbols of other religions, in the subject or the background.
7. **Final frames**: open `<scene>-b<last>.jpg` at full size. That is the frame that stays on screen.

Then compare against the reference screenshots in the user's lessons and be honest about the gap.

## Performance

The report prints `ms/frame` per scene, measured on the real GPU. Under 10 ms is comfortable. Above 16 ms,
simplify: fewer instances, cheaper shaders, lower shadow map size.

## Headless on this machine (verified)

Playwright's Chromium (`%LOCALAPPDATA%\ms-playwright\chromium-*`) in `--headless=new` uses the real GPU
through ANGLE D3D11. The script falls back to SwiftShader when no GPU is available. Build and test from an
ASCII path: Hebrew folder names break headless rendering.

## Not covered by scripts

- Sound quality: the smoke test proves the audio graph runs without errors. Somebody has to listen.
- Full screen, and behaviour inside the Artifact frame: check by opening the published link.

## The video itself

The sheets above check the scenes. The film is checked again after it is rendered, in both aspect
ratios (`references/film.md`, section 6):

1. `verify-video.mjs` passes: frame count, audio and video length, frame 0, loudness, true peak.
2. The contact sheet of the MP4, opened and looked at. Extract full-size frames where it raises a doubt.
3. **Subtitles**: readable, never two phrases at once, nothing important under the pill, and no
   subtitle repeating a line the screen already shows.
4. **Tall frame**: headline, subject and subtitles each have their own band; nothing that must be read
   in the top 220 px or the bottom 440 px, where reels and stories draw their own buttons.
5. **Frame 0** has content. **The last frame** is the end card, clean, held for at least two seconds
   after the voice ends.
6. Draft renders (`film.mjs --draft`) take seconds. Use them after every change of timing or layout.
