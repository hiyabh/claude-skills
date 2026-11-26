# Cookbook

Techniques that have worked, with the file to copy from. Add a section whenever a deck teaches something.
The paths below (`chat/`, `site/`, `city/`) refer to the scenes of the demo video described in
`references/storytelling.md`; `template/scenes/` holds a smaller working example.

## Look

- **Start from the light.** Pick a time of day and build the palette from it: dusk (deep blue zenith,
  warm band at the horizon, warm practical lights) or sunrise (gold haze, long shadows). Two or three hues
  plus one accent.
- **Exposure discipline.** Emissive colours of 1.5 to 2.5 bloom gently; 3 and above burn to white and eat
  detail. First test render: check that the brightest object still shows its shape.
- **Post values that held up:** dusk `{ tone: 'aces', exposure: 1.15, bloom: 0.34, threshold: 1.0,
  vignette: 0.42, grain: 0.028, contrast: 1.08, lift: [0.01, 0.014, 0.03] }`; sunrise `{ exposure: 1.0,
  bloom: 0.42, vignette: 0.32, grain: 0.024, saturation: 1.08, gain: [1.03, 1, 0.96] }`; flat 2D scenes
  skip `post` and draw straight into the target.
- **Depth comes from haze.** `scene.fog = new THREE.FogExp2(horizonColour, 0.003..0.007)` and a far
  skyline. An empty horizon looks like a test render.
- **Context sells the subject.** A hero object alone on a plane reads as a demo. Add a far ring
  (`kit/skyline.js`), one tall thin thing (a crane, a mast), and small props near the camera.
- **Grain and vignette on every 3D scene.** They hide banding and unify the frame.

## Kit

| File | Gives | Notes |
|---|---|---|
| `kit/sky.js` | `createSky(ctx)`: gradient, sun glow that hugs the horizon, clouds, stars | `set({ zenith, horizon, ground, sunColor, sunPower, sunDisc, clouds, stars, sunDir })`; `render(hdr, camera)` first |
| `kit/skyline.js` | `createSkyline(scene, options)`: instanced towers with shader windows, sun shading, haze | `clear(x, z)` reserves ground; `towers: [{x,z,w,d,h}]` adds named ones; `set({ lit, fog, fogDensity, ... })`; casts shadows |
| `kit/camera-track.js` | `createCameraTrack(camera, keys)`: keyframed position/look/fov with hand-held drift and mouse parallax | keys `[t, { pos, look, fov }]`; widens the lens on narrow windows |
| `kit/project.js` | `toClip(camera, point)`, `toLogical(view, camera, point)` | portal corners; labels that follow 3D objects |
| `kit/cues.js` | `createCues(ctx).fire(s, id, condition, name, options)` | one-shot sounds tied to animation thresholds |

## Recipes from the Claude Code deck

- **Self-assembling structure** (`site/building.js`): instanced pieces, each with a slot on a 0..1 build
  timeline; a piece drops from above with `out4` and scales in. One `build` value drives everything.
- **Windows as a shader** (`site/building.js`): instanced planes with per-instance `aLit`, `aBad`,
  `aSeed`; glass reflection by fresnel, warm interior with blinds, a flickering failure state.
- **Lattice from beams** (`site/crane.js`): a `beam(a, b, thickness)` matrix helper turns point pairs into
  one instanced mesh; a crane is about 150 beams.
- **Self-drawing blueprint** (`site/sheet.js`): draw every stroke to two canvases, the ink and the moment
  it appears; the shader reveals ink where `order < progress`. Works for any diagram or handwriting.
- **Portal landing** (`site/index.js`): start the camera so the landing sheet fills the frame, return its
  projected corners from `portal.in`, and texture the sheet with `ctx.snapshots.<previousScene>`.
- **Scrolling panel** (`chat/feed.js`): lay items out top to bottom, subtract a damped scroll, render the
  overlay with `{ clip: [x, y, w, h] }`.
- **Typing with a caret** (`chat/index.js`): `show(p, { style: 'type', by: 'glyph', stagger: 0 })` and
  `block.caret(count)`; one `type` sound per letter through cues.
- **Labels on 3D objects** (`city/labels.js`): `toLogical` each frame, text with `align: 'center',
  valign: 'bottom'`, a 2 px stem rect under it.
- **Headline legibility** (`site/labels.js`): a shadow-only rect behind the text, removed with it.

## Composition checklist

- Right-aligned headline at the top right (x = 1800, y about 112); keep the subject in the left two thirds.
- A building or tall object shows its roof and its base in every frame where it is the subject.
- Final frames of each scene are the ones people photograph: compose them deliberately.
- The tall frame is its own layout, not a crop: see "Wide and tall" below.

## Known limits

- Text shadows are faked with a shadow rect; there is no per-glyph outline.
- Three transitions exist (fade, portal-in, blueprint). Paper folds, tears and flap boards are not built.
- No depth of field, no soft contact shadows beyond the shadow map.
- Sound is synthesised and has been tested for errors, not tuned by ear.

## Wide and tall (16:9 and 9:16)

A project that passes `portrait: true` to `boot()` gets a 1080x1920 logical stage on a tall window, and
`ctx.view.portrait` is true when its scenes are created. Every scene then picks one of two layouts.

- **Overlay**: keep two layout objects per scene and choose once, in `create`:
  `const layout = ctx.view.portrait ? PORTRAIT : LANDSCAPE`. Pass it to the helpers; do not read
  module-level positions (`chat/layout.js` builds both from one `build()` function).
- **Bands of the tall frame**: headline at y 250, subject from about 600 to 1350, subtitles centred at
  1480. Keep the top 220 px and everything under the subtitles free of text.
- **Camera**: `createCameraTrack` widens the lens on a narrow frame by itself. The subject that sat in
  the left two thirds of the wide frame then lands off-centre: add `shift: [x, y]` to the keys of the
  tall frame (lens shift in clip units, 1 = half the frame; positive is right and up). A building left
  of centre in the wide frame needed `[0.5, -0.05]` (`site/index.js`, `TALL_SHIFT`).
- **Rows of boxes** (three mode buttons): shrink them to fit 1080 and move the row over a calm area, such
  as the sky under the headline, instead of over the subject.
- Check with `film.mjs --draft --size 360x640` and a contact sheet after every layout change.

## Parts added for video

- **End card** (`kit/end-card.js`): `createEndCard(ctx, overlay, { copy, colours })`, then
  `endCard.update(s, beat)`. Dims the scene, raises the name word by word, one line, a glowing pill with
  the call to action. Has both layouts. Fade the scene's own bright props (a glowing caret) as it comes.
- **Content in frame 0**: give the first elements a negative start, `s.k(0, -0.5, 0.6)`, so they are
  already on screen when the film starts.
- **Scale figures** (`site/people.js`, `site/scaffold.js` in the demo): tiny workers and a scaffold that
  climb with the same `build` value as the building. They make the size readable and the peak feel alive.
- **Reading time**: text that types itself must be complete for at least 0.7 s before its beat ends.
  Raise the speed of that stretch of the timeline or start the typing earlier.
