import { makeOutput } from './route.js';
import { noiseBurst, oscVoice, struck } from './synth.js';
import { num, random } from './util.js';

// Numeric synthesis data. Per cue: gap = minimum seconds between plays, room/hall = reverb sends,
// jitter = random pitch spread, layers (or variants = alternative layer sets).
const osc = (type, freq, freqEnd, attack, decay, level) => ({ kind: 'osc', type, freq, freqEnd, attack, decay, level });
const noise = (kind, filter, freq, freqEnd, q, attack, decay, level, extra = {}) =>
  ({ kind: 'noise', noise: kind, filter, freq, freqEnd, q, attack, decay, level, ...extra });
const key = (clickHz, bodyHz) => [
  noise('white', 'bandpass', clickHz, 0, 1.4, 0.001, 0.025, 0.16),
  osc('sine', bodyHz, bodyHz * 0.6, 0.002, 0.05, 0.12),
];
const modal = (freq, partials, attack, decay, level, detuneCents = 0) =>
  ({ kind: 'modal', freq, partials, attack, decay, level, detuneCents });

const WOOD_PARTIALS = [[1, 1, 1], [2.76, 0.45, 0.45], [5.4, 0.2, 0.25], [8.9, 0.08, 0.15]];
const GLASS_PARTIALS = [[1, 1, 1], [2.32, 0.5, 0.7], [4.25, 0.3, 0.5], [6.63, 0.14, 0.3]];
const SHIMMER_PARTIALS = [[1, 1, 1], [1.5, 0.7, 0.9], [2.01, 0.55, 0.8], [2.99, 0.4, 0.7], [4.02, 0.25, 0.6]];

export const CUES = {
  tick: { gap: 0.02, room: 0.1, jitter: 0.03, layers: [osc('sine', 2600, 1900, 0.001, 0.035, 0.12)] },
  click: {
    gap: 0.03, room: 0.12, jitter: 0.02,
    layers: [noise('white', 'bandpass', 3400, 0, 1.2, 0.001, 0.03, 0.2), osc('triangle', 1300, 700, 0.001, 0.04, 0.12)],
  },
  type: { gap: 0.025, room: 0.1, jitter: 0.04, variants: [key(2200, 190), key(2700, 220), key(3100, 250)] },
  pop: { gap: 0.04, room: 0.15, jitter: 0.03, layers: [osc('sine', 520, 900, 0.004, 0.11, 0.22)] },
  whoosh: { gap: 0.15, room: 0.12, layers: [noise('pink', 'bandpass', 350, 3200, 0.9, 0.16, 0.34, 0.3)] },
  thud: {
    gap: 0.08, room: 0.12,
    layers: [osc('sine', 95, 45, 0.003, 0.32, 0.5), noise('brown', 'lowpass', 220, 0, 0.7, 0.002, 0.15, 0.35)],
  },
  rise: {
    gap: 0.4, room: 0.1, hall: 0.35,
    layers: [noise('white', 'bandpass', 300, 5200, 1.5, 1, 0.2, 0.16), osc('sine', 220, 880, 1, 0.2, 0.05)],
  },
  shimmer: { gap: 0.15, room: 0.1, hall: 0.55, layers: [modal(1760, SHIMMER_PARTIALS, 0.02, 1.8, 0.06, 9)] },
  snap: {
    gap: 0.05, room: 0.12, jitter: 0.03,
    layers: [noise('white', 'bandpass', 1800, 0, 1, 0.001, 0.04, 0.22), osc('sine', 900, 300, 0.001, 0.05, 0.18)],
  },
  paper: { gap: 0.1, room: 0.1, layers: [noise('pink', 'bandpass', 4000, 0, 0.6, 0.012, 0.17, 0.18, { flutter: 6 })] },
  sub: { gap: 0.2, room: 0.05, layers: [osc('sine', 70, 38, 0.01, 0.8, 0.55)] },
  knock: {
    gap: 0.04, room: 0.14, jitter: 0.02,
    layers: [modal(520, WOOD_PARTIALS, 0.001, 0.22, 0.28), noise('white', 'bandpass', 2400, 0, 1.2, 0.001, 0.012, 0.1)],
  },
  glass: { gap: 0.08, room: 0.08, hall: 0.4, jitter: 0.02, layers: [modal(1760, GLASS_PARTIALS, 0.002, 0.9, 0.12)] },
  scratch: {
    gap: 0.04, room: 0.1,
    layers: [noise('white', 'bandpass', 3200, 0, 2, 0.01, 0.14, 0.2, { wobble: 7, flutter: 9 })],
  },
};

const PLAYERS = { osc: oscVoice, noise: noiseBurst, modal: struck };
const jitterFactor = (spread) => 1 + (random() * 2 - 1) * (spread || 0);

function pickLayers(def) {
  if (!def.variants) return def.layers;
  return def.variants[Math.floor(random() * def.variants.length)];
}

export function playCue(graph, name, t, opts = {}) {
  const def = CUES[name];
  if (!def) return false;
  const out = makeOutput(graph, { bus: 'hit', pan: opts.pan, room: def.room, hall: def.hall, gain: opts.gain });
  const pitch = num(opts.pitch, 1) * jitterFactor(def.jitter);
  for (const layer of pickLayers(def)) PLAYERS[layer.kind](graph.ctx, out, layer, t, pitch);
  return true;
}
