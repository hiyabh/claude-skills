# What the reference deck taught us

On 2026-11-26 the user shared "The Last Boring Slide" (a public claude.ai Artifact, 13 scenes about the
future of AI) and asked for a skill that reaches that level. It was studied by opening it in the browser,
reading its 22,000 lines of bundled code and photographing every beat. This file records the findings.
The code itself was not copied; the engine in this skill is original and follows the same architecture.

## What it is

- One HTML file, about 5 MB, no network requests. One `<canvas>`, one DOM overlay for UI. three.js r187
  used as a thin WebGL2 layer; almost everything is custom GLSL. Fonts and images inlined as base64.
- 13 scenes, 43 beats, about 1,000 lines of code per scene. Every world is procedural: no models.
- 10 bespoke shader transitions, about 150 synthesised sounds, a per-scene sound bed.

## Architecture worth keeping (and kept)

- **Scene contract**: `{ id, title, enterWith, hud, beats: [{ dur, delay, hold, page }], notes, create }`.
- **State**: per-beat progress `p[i]` and the helper `k(beat, t0, t1, ease)`. Beats advance on a key
  press; going back drains progress so scenes replay in reverse.
- **Rendering**: HalfFloat targets, hand-written full-screen passes, one post chain (bloom pyramid, tone
  map, grade, vignette, grain), final dither.
- **Transitions** receive both scenes as textures and a progress value; the incoming scene can name a
  landing rectangle for the outgoing frame (the "portal").
- **Warm-up**: every beat and transition is drawn once behind a loading bar, so nothing compiles on stage.
- **Parking**: scenes more than one away shrink their targets. **Adaptive quality**: resolution ladder
  driven by frame time. Pixel budget cap.
- **Test hooks**: deterministic `seek(scene, beat, seconds)` for screenshots.
- **Presenter tools**: notes, notes window, overview, auto-play, black screen, hash per beat.

## Why it feels premium

- Restraint: one idea per scene, one headline per beat, one recurring UI motif, sources on screen.
- A deliberately boring opening so the first real motion lands; an ending that returns to it.
- Seamless hand-overs: the previous frame becomes an object in the next world.
- A small vocabulary of easing (ease-in-out cubic, ease-out quartic), long holds, tiny camera drift and
  mouse parallax.
- Filmic finish on every 3D scene: tone mapping, mild bloom, grain 0.02 to 0.03, vignette.
- Sound on almost every visual event, pitched and panned, never on reverse playback.
- A running gag in the corner readout (the page number grows exponentially with the story).

## Where this skill stands against it (v0.1, honest)

| Area | Reference | This skill |
|---|---|---|
| Engine architecture | complete | same contract, working |
| Hebrew RTL text | none (English) | built and verified |
| Captions for solo viewers | none | built |
| Transitions | 10 | 3 (fade, portal-in, blueprint) |
| World detail | photoreal oceans, planets, raymarched terrain | stylised: instanced geometry, shader windows, sky, haze |
| Sound | about 150 cues, composed beds | 14 cues, simple beds, untested by ear |
| Overview grid, notes window | yes | not built |

The gap that matters most is world detail. Closing it is a matter of building richer kit pieces
(water, clouds, terrain, materials), one deck at a time.
