// Beat state: pure logic, no graphics. A scene is a list of beats; the presenter advances the beat index,
// and each beat has a progress p[i] that ramps 0..1 over its duration. Going back drains progress, so the
// scene replays in reverse.

import { clamp, ease } from './ease.js';

const CATCH_UP_RATE = 3; // earlier beats finish faster when the presenter skips ahead
const REWIND_RATE = 2.4; // un-reached beats drain faster than they filled
const SETTLED_SINCE = 30; // seconds: marks a beat as entered long ago when jumping into mid-scene
const MIN_SPAN = 1e-4;

export const AUTO_HOLD_DEFAULT = 3;

export function createState(beats, shared = {}) {
  const n = beats.length;
  const s = {
    t: 0, dt: 0, beat: 0, n,
    p: new Array(n).fill(0),
    _since: new Array(n).fill(0),
    enter: 1, exit: 0, dir: 1, q: 1,
    mouse: shared.mouse, view: shared.view,
  };
  // Seconds elapsed inside beat i (after its delay).
  s.at = (i) => s.p[i] * beats[i].dur;
  // Eased 0..1 for the window [t0, t1] seconds inside beat i. The core authoring primitive.
  s.k = (i, t0, t1, fn = ease.io3) => fn(clamp((s.at(i) - t0) / Math.max(MIN_SPAN, t1 - t0)));
  s.since = (i) => s._since[i];
  return s;
}

// Position the state at `beat`. Earlier beats are complete; the current beat is complete only when
// `settled` is true (used when arriving backwards from the next scene).
export function resetState(s, beat = 0, settled = false) {
  s.t = 0;
  s.beat = clamp(beat, 0, s.n - 1);
  s.enter = 1;
  s.exit = 0;
  for (let i = 0; i < s.n; i++) {
    const done = i < s.beat || (settled && i === s.beat);
    s.p[i] = done ? 1 : 0;
    s._since[i] = done ? SETTLED_SINCE : 0;
  }
}

export function stepState(s, beats, dt) {
  s.dt = dt;
  s.t += dt;
  for (let i = 0; i < s.n; i++) {
    const { dur, delay = 0 } = beats[i];
    if (i > s.beat) {
      s._since[i] = 0;
      s.p[i] = Math.max(0, s.p[i] - (dt / dur) * REWIND_RATE);
      continue;
    }
    s._since[i] += dt;
    if (s._since[i] < delay) continue;
    const rate = i < s.beat ? CATCH_UP_RATE : 1;
    s.p[i] = Math.min(1, s.p[i] + (dt / dur) * rate);
  }
}

// True once auto-play should move on from the current beat.
export function autoDue(s, beats) {
  const { dur, delay = 0, hold = AUTO_HOLD_DEFAULT } = beats[s.beat];
  return s._since[s.beat] > delay + dur + hold;
}
