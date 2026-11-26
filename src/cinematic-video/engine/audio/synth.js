import { rand, random } from './util.js';

const SILENT = 0.0001;
const NOISE_SECONDS = 4;
const STOP_PAD = 0.05;
const MIN_HZ = 20;
const MAX_HZ_RATIO = 0.45;
const DEFAULT_Q = 0.7;
const WOBBLE_RANGE = [0.8, 1.25];
const FLUTTER_RANGE = [0.25, 1];
const PINK_STAGES = [
  [0.99886, 0.0555179], [0.99332, 0.0750759], [0.969, 0.153852],
  [0.8665, 0.3104856], [0.55, 0.5329522], [-0.7616, -0.016898],
];
const PINK_DIRECT = 0.5362;
const PINK_TAIL = 0.115926;
const PINK_SCALE = 0.11;
const BROWN_LEAK = 1.02;
const BROWN_STEP = 0.02;
const BROWN_SCALE = 3.5;

const noiseCache = new WeakMap();

function fillWhite(data) {
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
}

// Economy pink filter (Kellet): a bank of leaky integrators over white noise.
function fillPink(data) {
  const tail = PINK_STAGES.length;
  const state = new Float64Array(tail + 1);
  for (let i = 0; i < data.length; i++) {
    const white = random() * 2 - 1;
    let sum = white * PINK_DIRECT + state[tail];
    for (let k = 0; k < tail; k++) {
      state[k] = PINK_STAGES[k][0] * state[k] + white * PINK_STAGES[k][1];
      sum += state[k];
    }
    state[tail] = white * PINK_TAIL;
    data[i] = sum * PINK_SCALE;
  }
}

function fillBrown(data) {
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + BROWN_STEP * (random() * 2 - 1)) / BROWN_LEAK;
    data[i] = last * BROWN_SCALE;
  }
}

const FILLERS = { white: fillWhite, pink: fillPink, brown: fillBrown };

export function noiseBuffer(ctx, kind = 'white') {
  if (!noiseCache.has(ctx)) noiseCache.set(ctx, {});
  const byKind = noiseCache.get(ctx);
  if (!byKind[kind]) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * NOISE_SECONDS, ctx.sampleRate);
    (FILLERS[kind] || fillWhite)(buffer.getChannelData(0));
    byKind[kind] = buffer;
  }
  return byKind[kind];
}

export const hz = (ctx, freq) => Math.min(Math.max(freq, MIN_HZ), ctx.sampleRate * MAX_HZ_RATIO);

export function envelope(param, t, attack, peak, decay) {
  param.setValueAtTime(SILENT, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.exponentialRampToValueAtTime(SILENT, t + attack + decay);
}

export function loopNoise(ctx, kind, t) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, kind);
  source.loop = true;
  source.start(t, random() * NOISE_SECONDS);
  return source;
}

export function startOsc(ctx, type, freq, cents, t) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = hz(ctx, freq);
  osc.detune.value = cents || 0;
  osc.start(t);
  return osc;
}

export function lfo(ctx, rate, depth, target, t) {
  const osc = startOsc(ctx, 'sine', rate, 0, t);
  const amount = ctx.createGain();
  amount.gain.value = depth;
  osc.connect(amount).connect(target);
  return osc;
}

function stepJitter(param, t, total, steps, base, range) {
  for (let i = 0; i < steps; i++) {
    param.setValueAtTime(base * rand(range[0], range[1]), t + (total * i) / steps);
  }
}

export function oscVoice(ctx, dest, spec, t, pitch = 1) {
  const total = spec.attack + spec.decay;
  const osc = ctx.createOscillator();
  osc.type = spec.type || 'sine';
  osc.frequency.setValueAtTime(hz(ctx, spec.freq * pitch), t);
  if (spec.freqEnd) osc.frequency.exponentialRampToValueAtTime(hz(ctx, spec.freqEnd * pitch), t + total);
  osc.detune.value = spec.detune || 0;
  const amp = ctx.createGain();
  envelope(amp.gain, t, spec.attack, spec.level, spec.decay);
  osc.connect(amp).connect(dest);
  osc.start(t);
  osc.stop(t + total + STOP_PAD);
}

function shapeFilter(ctx, filter, spec, t, total, pitch) {
  const start = hz(ctx, spec.freq * pitch);
  filter.frequency.setValueAtTime(start, t);
  if (spec.freqEnd) {
    filter.frequency.exponentialRampToValueAtTime(hz(ctx, spec.freqEnd * pitch), t + total);
  } else if (spec.wobble) {
    stepJitter(filter.frequency, t, total, spec.wobble, start, WOBBLE_RANGE);
  }
}

export function noiseBurst(ctx, dest, spec, t, pitch = 1) {
  const total = spec.attack + spec.decay;
  const source = loopNoise(ctx, spec.noise, t);
  const filter = ctx.createBiquadFilter();
  filter.type = spec.filter || 'bandpass';
  filter.Q.value = spec.q ?? DEFAULT_Q;
  shapeFilter(ctx, filter, spec, t, total, pitch);
  const amp = ctx.createGain();
  envelope(amp.gain, t, spec.attack, spec.level, spec.decay);
  source.connect(filter).connect(amp);
  if (spec.flutter) {
    const flutter = ctx.createGain();
    stepJitter(flutter.gain, t, total, spec.flutter, 1, FLUTTER_RANGE);
    amp.connect(flutter).connect(dest);
  } else {
    amp.connect(dest);
  }
  source.stop(t + total + STOP_PAD);
}

// Modal voice: a sum of decaying sines at inharmonic ratios, like a struck bar.
export function struck(ctx, dest, spec, t, pitch = 1) {
  for (const [ratio, level, decayScale] of spec.partials) {
    oscVoice(ctx, dest, {
      type: 'sine',
      freq: spec.freq * ratio,
      attack: spec.attack,
      decay: spec.decay * decayScale,
      level: spec.level * level,
      detune: spec.detuneCents ? rand(-spec.detuneCents, spec.detuneCents) : 0,
    }, t, pitch);
  }
}
