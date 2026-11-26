// Pre-warm: draw every beat of every scene and every transition once, off screen, so shaders compile
// and textures upload behind the loading bar instead of stuttering in front of an audience.

const TINY_DT = 1e-4;
const TRANSITION_SAMPLES = [0.2, 0.5, 0.8];
const KEEP_UNPARKED = 2; // scenes at the start of the deck stay live after warming

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

function warmBeats(runner, scratch) {
  const s = runner.s;
  for (let beat = 0; beat < s.n; beat++) {
    for (const halfway of [true, false]) {
      runner.reset(beat, true);
      if (halfway) s.p[beat] = 0.5;
      if (beat === 0 && halfway) runner.enter();
      runner.step(TINY_DT);
      runner.render(scratch);
    }
  }
}

function warmTransition(D, runner, scratch) {
  const entry = D.transitionFor(runner.def.enterWith || 'fade');
  runner.reset(0);
  runner.s.enter = 0.5;
  runner.step(TINY_DT);
  if (entry.inst.start) entry.inst.start();
  for (const p of TRANSITION_SAMPLES) {
    entry.inst.render({ A: scratch, B: scratch, p, out: D.frame.out, a: runner, b: runner, sa: runner.s, sb: runner.s, time: 0 });
  }
}

export function installWarm(D) {
  D.warmRunner = async (runner) => {
    if (runner.warm || D.frozen) return;
    runner.warm = true;
    D.audio.quiet = true;
    try {
      await runner.init();
      runner.park(false);
      warmBeats(runner, D.frame.b);
      warmTransition(D, runner, D.frame.b);
      runner.reset(runner.s.n - 1, true);
      runner.step(TINY_DT);
      D.snapshot(runner.index);
    } catch (error) {
      D.errors.push(`warm ${runner.def.id}: ${error.message}`);
    } finally {
      runner.reset(0);
      D.audio.quiet = false;
    }
  };

  D.api.warmAll = async (onProgress = () => {}) => {
    D.resize();
    for (const [i, runner] of D.runners.entries()) {
      await nextTask();
      await D.warmRunner(runner);
      D.gfx.gl.finish();
      if (i >= KEEP_UNPARKED) runner.park(true);
      onProgress((i + 1) / D.runners.length);
      if (!D.headless) await nextFrame();
    }
  };
}
