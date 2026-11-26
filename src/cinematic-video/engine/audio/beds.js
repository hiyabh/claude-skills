import { loopNoise, lfo, startOsc } from './synth.js';

const PAD_LEVEL = 0.12;
const BED_HALL_SEND = 0.18;
const MIN_TIME_CONSTANT = 0.005;
const STOP_AFTER_FADES = 2.2;
const DEFAULT_RAMP = 0.5;
const CUTOFFS = { warm: 1400, air: 9000, glass: 7000, low: 260 };
const MOTION_RATE = 0.05;
const MOTION_DEPTH = 0.15;

function tone(ctx, parts, type, freq, level, cents = 0) {
  const osc = startOsc(ctx, type, freq, cents, parts.t);
  const gain = ctx.createGain();
  gain.gain.value = level;
  osc.connect(gain).connect(parts.mix);
  parts.sources.push(osc);
}

function warm(ctx, freq, parts) {
  for (const cents of [-9, 0, 9]) tone(ctx, parts, 'sawtooth', freq, 0.2, cents);
  tone(ctx, parts, 'triangle', freq / 2, 0.3);
}

function air(ctx, freq, parts) {
  const source = loopNoise(ctx, 'pink', parts.t);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = freq;
  band.Q.value = 0.5;
  source.connect(band).connect(parts.mix);
  parts.sources.push(source, lfo(ctx, 0.07, freq * 0.3, band.frequency, parts.t));
}

function glass(ctx, freq, parts) {
  tone(ctx, parts, 'sine', freq, 0.4);
  tone(ctx, parts, 'sine', freq, 0.3, 4);
  tone(ctx, parts, 'sine', freq * 2.003, 0.2);
  tone(ctx, parts, 'sine', freq * 3.01, 0.09);
}

function low(ctx, freq, parts) {
  tone(ctx, parts, 'sine', freq, 0.5);
  tone(ctx, parts, 'sine', freq * 1.004, 0.4);
  tone(ctx, parts, 'sine', freq / 2, 0.4);
}

const BUILDERS = { warm, air, glass, low };

function createPad(ctx, spec, out, t) {
  const build = BUILDERS[spec.kind];
  if (!build) return null;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = CUTOFFS[spec.kind];
  const mix = ctx.createGain();
  const gain = ctx.createGain();
  gain.gain.value = (spec.gain ?? 1) * PAD_LEVEL;
  mix.connect(filter).connect(gain).connect(out);
  const parts = { mix, sources: [], t };
  build(ctx, spec.freq, parts);
  parts.sources.push(lfo(ctx, MOTION_RATE, CUTOFFS[spec.kind] * MOTION_DEPTH, filter.frequency, t));
  return { gain, filter, sources: parts.sources };
}

const timeConstant = (seconds) => Math.max(seconds / 3, MIN_TIME_CONSTANT);

export function createBed(graph, def, t, fade) {
  const { ctx } = graph;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(1, t, timeConstant(fade));
  const hallSend = ctx.createGain();
  hallSend.gain.value = BED_HALL_SEND;
  out.connect(graph.buses.bed);
  out.connect(hallSend).connect(graph.hallIn);
  const pads = (def.pads || []).map((spec) => createPad(ctx, spec, out, t));
  const bed = {
    set(index, gain, ramp = DEFAULT_RAMP) {
      if (pads[index]) pads[index].gain.gain.setTargetAtTime(gain * PAD_LEVEL, graph.now(), timeConstant(ramp));
    },
    cut(index, lowpassHz, ramp = DEFAULT_RAMP) {
      if (pads[index]) pads[index].filter.frequency.setTargetAtTime(lowpassHz, graph.now(), timeConstant(ramp));
    },
    beat(index) {
      if (def.onBeat) def.onBeat(index, bed);
    },
    release(at, seconds) {
      out.gain.setTargetAtTime(0, at, timeConstant(seconds));
      const stopAt = at + seconds * STOP_AFTER_FADES;
      for (const pad of pads) if (pad) for (const source of pad.sources) source.stop(stopAt);
    },
  };
  return bed;
}
