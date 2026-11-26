// Sound cues tied to moments of an animation. A cue fires once when its condition becomes true while
// the scene plays forward; it re-arms when the condition goes false (after going back).

export function createCues(ctx) {
  const fired = new Map();
  return {
    // s: scene state. id: unique key. on: boolean condition. name/options: sound cue.
    fire(s, id, on, name, options) {
      const was = fired.get(id) ?? false;
      if (on && !was && s.dir > 0 && s.dt > 0) ctx.sfx(name, options);
      fired.set(id, on);
    },
  };
}
