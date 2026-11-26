import { makeOutput } from './route.js';
import { noiseBurst, oscVoice } from './synth.js';
import { clamp, num, rand, random } from './util.js';

const DEFAULT_DUR = 1;
const MIN_DUR = 0.2;
const MAX_DUR = 6;
const SCRATCH_SPAN = 0.6;
const SCRATCH_MIN = 6;
const SCRATCH_EXTRA = 4;
const SCRATCH_SLOT_FILL = 0.8;
const SCRATCH_PAN = 0.8;

const transitionOut = (graph, room, hall) => makeOutput(graph, { bus: 'transition', room, hall });
const spec = (noise, freq, freqEnd, q, attack, decay, level) =>
  ({ noise, filter: 'bandpass', freq, freqEnd, q, attack, decay, level });

function neutral(graph, hit, t) {
  noiseBurst(graph.ctx, transitionOut(graph, 0.1, 0), spec('white', 700, 2600, 0.8, 0.08, 0.22, 0.12), t);
}

function fade(graph, hit, t, dur) {
  const out = transitionOut(graph, 0.1, 0.25);
  noiseBurst(graph.ctx, out, spec('white', 5500, 0, 0.5, dur * 0.5, dur * 0.5, 0.06), t);
}

function portalIn(graph, hit, t, dur) {
  const out = transitionOut(graph, 0.1, 0.3);
  noiseBurst(graph.ctx, out, spec('pink', 6000, 380, 1.1, dur * 0.35, dur * 0.65, 0.26), t);
  hit('sub', { delay: dur * 0.15, gain: 0.8 });
  hit('shimmer', { delay: dur * 0.8 });
}

function blueprint(graph, hit, t, dur) {
  const count = SCRATCH_MIN + Math.floor(random() * SCRATCH_EXTRA);
  for (let i = 0; i < count; i++) {
    const delay = ((i + random() * SCRATCH_SLOT_FILL) / count) * dur * SCRATCH_SPAN;
    hit('scratch', { delay, pan: rand(-SCRATCH_PAN, SCRATCH_PAN), pitch: rand(0.9, 1.15), gain: rand(0.6, 0.9) });
  }
  const out = transitionOut(graph, 0.05, 0.15);
  oscVoice(graph.ctx, out, { type: 'sine', freq: 220, freqEnd: 660, attack: dur * 0.9, decay: dur * 0.1, level: 0.03 }, t);
  hit('pop', { delay: dur * 0.92, gain: 0.7 });
}

const RECIPES = { fade, 'portal-in': portalIn, blueprint };

// hit(name, opts) is the engine's own cue trigger, so limiter and quiet rules still apply.
export function playTransition(graph, hit, data = {}) {
  const dur = clamp(num(data.dur, DEFAULT_DUR), MIN_DUR, MAX_DUR);
  const recipe = data.reverse ? neutral : RECIPES[data.name] || neutral;
  recipe(graph, hit, graph.now(), dur);
}
