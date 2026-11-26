// Deterministic test hooks (window.__deck.test) used by scripts/qa.mjs to photograph any moment of
// the deck. Calling any of them freezes the live loop.

const STEP = 1 / 60;
const SETTLE_HOLD = 1.5; // seconds earlier beats are held before moving on

async function seekRunner(D, runner, beat, seconds) {
  await runner.init();
  runner.park(false);
  D.tr = null;
  D.cur = runner.index;
  runner.reset(0);
  runner.enter();
  for (let b = 0; b <= beat; b++) {
    runner.s.beat = b;
    const { dur, delay = 0, hold = SETTLE_HOLD } = runner.def.beats[b];
    const length = b < beat ? delay + dur + Math.min(SETTLE_HOLD, hold) : seconds;
    for (let t = 0; t < length; t += STEP) {
      D.time += STEP;
      D.gfx.time = D.time;
      runner.step(Math.min(STEP, length - t));
    }
  }
}

export function installTestApi(D) {
  const byId = (id) => {
    const runner = D.runners.find((r) => r.def.id === id);
    if (!runner) throw new Error(`Unknown scene id "${id}". Known: ${D.defs.map((d) => d.id).join(', ')}`);
    return runner;
  };

  const test = { errors: D.errors };

  // Play scene `id` up to `seconds` into `beat` (earlier beats run to completion), then draw one frame.
  test.seek = async (id, beat, seconds) => {
    D.frozen = true;
    D.audio.quiet = true;
    await seekRunner(D, byId(id), beat, seconds);
    D.draw();
  };

  // Draw the transition into scene `id` at progress p.
  test.trans = async (id, p) => {
    D.frozen = true;
    D.audio.quiet = true;
    const to = byId(id);
    const from = D.runners[to.index - 1];
    if (!from) throw new Error(`Scene "${id}" is the first scene and has no entering transition.`);
    const lastBeat = from.def.beats.length - 1;
    await seekRunner(D, from, lastBeat, from.def.beats[lastBeat].dur + 1);
    await to.init();
    to.park(false);
    D.snapshot(from.index);
    const name = to.def.enterWith || 'fade';
    const T = D.transitionFor(name);
    to.reset(0);
    to.enter();
    D.tr = { from: from.index, to: to.index, T, name, p: 0, t: 0, dur: T.def.dur, speed: 1, reverse: false, linked: name !== 'fade' };
    if (T.inst.start) T.inst.start();
    while (D.tr && D.tr.p < p - 1e-6) D.update(Math.min(STEP, (p - D.tr.p) * D.tr.dur + 1e-5));
    D.draw();
    D.tr = null;
  };

  // Average milliseconds to render one frame of scene `id`.
  test.perf = async (id, frames = 60) => {
    D.frozen = true;
    const runner = byId(id);
    await seekRunner(D, runner, runner.def.beats.length - 1, 1);
    return D.gfx.measure(() => {
      runner.s.t += STEP;
      runner.render(D.frame.a);
      D.gfx.present(D.frame.a, 0);
    }, frames);
  };

  D.api.test = test;
}
