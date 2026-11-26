---
name: cinematic-video
description: >-
  שם בעברית - סרטון קולנועי תלת-ממדי. Make a cinematic video (MP4) on any topic, where every scene is
  a 3D or motion-graphics world drawn in code (three.js): Hebrew RTL text that animates per word, shader
  transitions, Hebrew narration with niqqud control, music, ambience, word-timed burned-in subtitles and
  an end card. Renders landscape 16:9 and a real portrait 9:16 layout from the same scenes, frame by
  frame and deterministically. Ships its own engine, scene parts, render, narration, mix and
  verification scripts.
  TRIGGER on Hebrew - "סרטון קולנועי", "סרטון תלת מימד", "סרטון שיווק לקורס", "סרטון כמו האדריכל
  והקבלן", "סרטון הסבר בתלת מימד", "ריל תלת מימד", "סרטון עם עולמות".
  English - "cinematic video", "3D explainer video", "WebGL video", "marketing video in 3D".
  USE THIS when the user wants a short video (20 to 90 seconds) that should impress, built from coded
  3D scenes rather than footage. NOT for editing filmed
  footage (talking-head-fx), NOT for a 2D HTML motion video (hyperframes), NOT for a slide deck or .pptx
  (anthropic-skills:pptx), NOT for a single 3D model viewer (threejs-viewer).
---

# Cinematic video

A video made with this skill is a small film: each scene is a world built in code, and a hand-written
timeline plays its beats against a narration. The deliverable is an MP4, in landscape and in portrait.
The interactive HTML the scenes run in is the workbench (instant preview, exact seeking), not the product.

The method comes from studying one outstanding WebGL deck in depth (`references/reference-analysis.md`);
the engine here is original code. **Never copy** code, scenes or visual ideas from another work. Learn
the technique and design your own metaphor for the user's topic.

`<SKILL_DIR>` = the folder that contains this SKILL.md (normally `~/.claude/skills/cinematic-video`).
Resolve it once to an absolute path before running commands.

**First run:** `npm install` in `<SKILL_DIR>` (three.js, esbuild, Playwright, fonts), then
`npx playwright install chromium` once, and make sure `ffmpeg` is on PATH.

**Honest scope.** Three scenes and about a minute of film is one long session. The look is stylised
(clean geometry, light, haze), not photoreal. Say both before starting.

## Layout of the skill

| Path | What it is |
|---|---|
| `engine/` | Runtime: beats and state, HDR rendering and post, Hebrew text, sound, transitions, film mode |
| `kit/` | Reusable scene parts: sky, skyline, camera track with lens shift, projection, cues, end card |
| `scripts/new-deck.mjs` | Scaffold a video project from `template/` |
| `scripts/build.mjs` | Bundle the scenes into one HTML file (`dist/deck.html`) |
| `scripts/qa.mjs` | Photograph every beat and transition into contact sheets |
| `scripts/narrate.py` | Hebrew narration (Gemini TTS), Whisper pronunciation check, word timings |
| `scripts/make-cut.mjs` | Timeline + narration -> `video/cut.json` (frame-snapped, beat-snapped, subtitles) |
| `scripts/film.mjs` | Render the cut frame by frame to a silent MP4 plus the engine's own sound |
| `scripts/mix.mjs` | Narration, sound, ambience and ducked music -> -14 LUFS -> final MP4 |
| `scripts/verify-video.mjs` | Frame count, A/V length, frame 0, loudness, contact sheet |
| `scripts/lint-deck.mjs`, `vendor.mjs`, `smoke.mjs` | Copy and path checks, freezing the engine, live walk-through |
| `references/` | Read on demand: storytelling, scene authoring, cookbook, Hebrew text, film, QA, delivery |
| `lessons.md` | What the user liked and disliked before. Read it first, append after delivery |

Run every script with `node` from this skill folder (packages resolve from its `node_modules`; run
`npm install` here once if it is missing). Work in an ASCII path: Hebrew folder names break headless
rendering.

## Workflow

The user approves at four gates. Do not pass a gate without the user's answer; keep working on whatever does
not depend on it.

1. **Read first.** `lessons.md` here. Complete the five-part brief (type and
   aspect ratios, message and audience, style, sound, script). Ask only what changes the result.
2. **Verify the facts.** Every number, price, date and product claim is checked against a current
   source. Prefer an end card with no price and no counts, so the video does not go stale.
3. **Gate 1, script and effects.** Read `references/storytelling.md`. Show one table: time, scene,
   narration line, what is on screen. Under it, the effects offer in three tiers (basic, cinematic, wow)
   with cost. Narration follows the user's natural-writing rules. Nothing is built before he picks.
4. **Scaffold and build the scenes.** `node scripts/new-deck.mjs <PROJECTS_DIR>/video-<topic>` (an ASCII path).
   Write `script.he.js` first, then the richest scene. Read `references/scene-authoring.md` and
   `references/cookbook.md`. After every meaningful change: build, `qa.mjs`, open the sheets and look.
   Every scene gets both layouts (wide and tall) from the start; see the cookbook.
5. **Gate 2, narration and music.** Write `video/narration.he.json`, run `narrate.py`, and put the
   audio and two or three music candidates in the user's folder with Hebrew file names. Give full paths.
   Fix pronunciation with the `spoken` field (niqqud and stress marks), never by changing the subtitle
   text. See `references/film.md`.
6. **Timeline and draft.** Write `video/timeline.json`, run `make-cut.mjs`, then
   `film.mjs --draft` (seconds), look at the sheet, fix. Add ambience beds (CC0 or CC BY, for example from Freesound).
7. **Gate 3, draft with sound.** Render both aspect ratios at full size, mix, run `verify-video.mjs`,
   look at the contact sheets, and send both files. The user checks what you cannot: how the voice,
   music and pacing feel.
8. **Gate 4, final.** Apply the notes, render, mix, verify, and deliver (`references/delivery.md`):
   descriptive Hebrew file names, full absolute paths, a lighter copy for messaging apps, credits for
   CC BY sounds, and a plain statement of what was not verified.
9. **Lessons.** Ask what worked and what did not. Append to `lessons.md` here. Add any new reusable scene part to `kit/` and the cookbook.

The four commands of a render, from this folder:

```bash
node scripts/build.mjs <dir>
node scripts/make-cut.mjs <dir>
node scripts/film.mjs <dir> --name landscape              # add --size 1080x1920 --name portrait
node scripts/mix.mjs <dir> --video <dir>/video/build/landscape-silent.mp4 --out <dir>/video/build/landscape.mp4 \
     --sfx <dir>/video/build/landscape-sfx.wav --music <dir>/video/music/<track>
node scripts/verify-video.mjs <dir>/video/build/landscape.mp4 --cut <dir>/video/cut.json --sheet <sheet.jpg> --every 2
```

## Hard rules

- **Hook in the first two seconds, content in frame 0.** Messaging apps show frame 0 as the preview.
- One idea per scene, one headline per beat, one recurring visual motif across the film.
- **Never stretch a beat more than 30% to fit the voice.** Shorten the line or add a hold.
- Subtitles never repeat what the screen already says: mark that narration line `"subs": false`.
- One narration voice per video. Check names and loan words by ear on a short take before the full run.
- Portrait is a layout, not a crop: a 1080x1920 stage with its own positions and camera shifts.
- Text is Hebrew and RTL unless asked otherwise; see `references/hebrew-text.md` for the engine's limits.
- Respect the user's content restrictions in picture, sound and wording (for example religious
  symbols or sounds he does not want). Read the title and tags of every sound before using it.
- No paid generation without an explicit cost and a yes. Narration here costs cents; say so once.
- Music and ambience: only CC0, public domain or CC BY, with the source recorded for the credits.
- Report honestly. Picture is verified by looking at frames; sound is verified for levels and sync, not
  for taste. Say where the result falls short of what was asked.
