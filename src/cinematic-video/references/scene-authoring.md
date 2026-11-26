# Scene authoring

A smaller working example of everything below: `template/scenes/`.

## The scene contract

```js
export const myScene = {
  id: 'site',                    // lowercase letters and digits; used in the URL hash
  title: 'אתר הבנייה',
  enterWith: 'portal-in',        // registered transition name; default 'fade'
  hud: { color: '#aebce0', font: 'text', alpha: 0.7 },   // corner readout style; values may be (s) => value
  beats: [{ dur: 5.5, delay: 1.0, hold: 3, page: 'טקסט לפינה' }, ...],
  notes: ['הערת דובר לשלב 1', ...],   // exactly one per beat (validated at load)
  create(ctx) { return { update(s) {}, render(target, s) {} }; },
};
```

`create(ctx)` runs once. It returns the instance:

| Member | When |
|---|---|
| `init()` | optional, may be async; after create |
| `enter(s)` | each time the scene becomes current |
| `update(s)` | every frame, before render; all animation is computed here from `s` |
| `render(target, s)` | draw the finished frame into `target` (display-ready sRGB) |
| `resize()` | after the window or quality changed |
| `pointer(kind, x, y, s)` | 'move' / 'down' / 'up' in logical pixels; return true on 'down' to claim the gesture |
| `page(s)` | return a string to override the HUD text |
| `portal: { in(s) }` | landing place for the `portal-in` transition: `{ c: [[x,y] x4] clip corners TL,TR,BR,BL, a, shade }` |

## State `s`: write animation as a function of time, never with timers

- `s.beat` current beat index; `s.p[i]` progress 0..1 of beat i; `s.at(i)` seconds into beat i.
- **`s.k(i, t0, t1, ease)`** eased 0..1 for the window t0..t1 seconds inside beat i. This is the main
  tool. Everything that appears, moves or changes is `something = s.k(beat, start, end)`.
- `s.enter` / `s.exit` 0..1 during a linked transition; `s.t` scene clock; `s.dt`; `s.dir` (+1 / -1);
  `s.mouse` smoothed pointer (-1..1); `s.q` quality scale.
- Going back drains `p`, so a scene written with `s.k` replays in reverse for free. Do not keep your own
  mutable animation state, except smoothing that is safe to restart.
- Sound: fire cues with `createCues(ctx).fire(s, id, condition, 'knock', options)`; it plays once when
  the condition turns true while playing forward.

Chained moves read well as a list of pulls from wherever the object was:

```js
out.set(...start);
out.lerp(pointA, s.k(1, 0.3, 1.2));
out.lerp(pointB, s.k(2, 0.2, 1.6));
```

A camera timeline is one playhead built from all beats:
`const playhead = ease.io3(s.enter) + beats.reduce((sum, b, i) => sum + s.k(i, 0, b.dur), 0);`

## The context `ctx`

| Member | Use |
|---|---|
| `ctx.THREE` | three.js (also `import * as THREE from 'three'`) |
| `ctx.gfx.target({ samples: 4, depth: true })` | HDR render target; sized with the window |
| `ctx.gfx.pass(fragmentBody, uniforms)` | full-screen shader pass: `pass.u.name.value = ...; pass.render(target)` |
| `ctx.gfx.draw(scene, camera, target, { clear })` | draw a three.js scene |
| `ctx.gfx.post(src, dst, options)` | bloom + tone map + grade + vignette + grain. Options: `tone: 'aces'|'soft'|'none'`, `exposure`, `bloom`, `threshold`, `contrast`, `saturation`, `vignette`, `grain`, `lift`, `gain`, `fade`, `fadeColor` |
| `ctx.overlay()` | 2D layer in logical pixels (1920x1080, y down): `.add(textOrRect)`, `.render(target, { clip })` |
| `ctx.text(str, options)` | text block: `x, y, size, font, color, dir, align, valign, maxWidth, leading` |
| `ctx.rect(options)` | rounded rect: `x, y, w, h, radius, color, alpha, fill, stroke, strokeColor, shadow, shadowColor, shadowBlur, shadowY, rotation`; fields are live |
| `ctx.sfx(name, { gain, pitch, pan })` | one-shot sound |
| `ctx.audio.defineBed(sceneId, { pads, onBeat })` | background bed of the scene |
| `ctx.audio.param(name, 0..1)` | continuous layers: 'wind', 'hum', 'tension', 'air' |
| `ctx.snapshots[sceneId]` | render target with the last frame of another scene (use `.texture`) |
| `ctx.view` | logical view: `x0, y0, x1, y1, scale`, `toClip`, `fromClip` |

## Standard render order of a 3D scene

```js
render(target) {
  sky.render(hdr, camera);                              // backdrop pass
  ctx.gfx.draw(scene, camera, hdr, { clear: false });   // world on top
  ctx.gfx.post(hdr, target, POST);                      // filmic finish
  overlay.render(target);                               // text and UI last, in display colours
}
```

Colours in the 3D world are linear and may exceed 1 (that is what blooms). Colours in the overlay are
display hex values.

## Text

`block.show(p, { style, by, stagger, q })`: `p` entrance 0..1, `q` exit 0..1.
Styles: `rise` (default, climbs out of its line), `blur`, `fade`, `drop`, `type` (use `by: 'glyph'`,
`stagger: 0`; `block.caret(count)` gives the caret position). `by`: `word` (default for Hebrew), `glyph`,
`line`. `block.set(text)`, `block.restyle({...})`, `block.x / y / alpha`, `block.width`.
Break headlines by hand with `\n` for balanced lines. Put a soft shadow rect behind text that sits on a
busy or bright background (`fill: 0, shadow: 0.5, shadowBlur: 150`).

## Transitions

Registered in `boot({ transitions: { 'portal-in': portalIn, blueprint } })`. Shipped: `fade`,
`portalIn` (previous slide becomes a card that lands where the next scene's `portal.in` says),
`blueprint` (drafting-paper redraw). A new transition is `{ dur, create(ctx) { return { render({ A, B,
p, out, a, b, sa, sb, time }) {} }; } }`; start with `if (p <= 0) copy(A); if (p >= 1) copy(B)`.

## Performance

Every beat is pre-rendered once at load (warm-up). Keep per-frame work light: instanced meshes, no
geometry rebuilds, text `set()` only when the string changes. Check `ms/frame` in the QA report; aim
under 10 ms on the build machine. The engine lowers internal resolution by itself on slow machines.
