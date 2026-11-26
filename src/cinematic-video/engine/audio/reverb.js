import { mulberry32 } from './util.js';

const SEED_STEP = 7919;
const BASE_SEED = 0x2f6e2b1;
const CHANNELS = 2;
// decay is the exponent reaching about -60 dB at the end of the tail
const HALL = { seconds: 2.4, decay: 6.9, startHz: 9000, endHz: 1100, predelay: 0.02, seed: 1 };
const ROOM = { seconds: 0.45, decay: 6.9, startHz: 7500, endHz: 2400, predelay: 0.004, seed: 2 };

function fillChannel(data, sampleRate, spec, rng) {
  const pre = Math.floor(spec.predelay * sampleRate);
  const span = data.length - pre;
  let lowpassed = 0;
  for (let i = pre; i < data.length; i++) {
    const x = (i - pre) / span;
    const hz = spec.startHz + (spec.endHz - spec.startHz) * x;
    const coeff = 1 - Math.exp((-2 * Math.PI * hz) / sampleRate);
    lowpassed += coeff * (rng() * 2 - 1 - lowpassed);
    data[i] = lowpassed * Math.exp(-spec.decay * x);
  }
}

function makeImpulse(ctx, spec) {
  const length = Math.floor(ctx.sampleRate * spec.seconds);
  const buffer = ctx.createBuffer(CHANNELS, length, ctx.sampleRate);
  for (let ch = 0; ch < CHANNELS; ch++) {
    const rng = mulberry32(BASE_SEED + spec.seed * SEED_STEP + ch);
    fillChannel(buffer.getChannelData(ch), ctx.sampleRate, spec, rng);
  }
  return buffer;
}

export const hallImpulse = (ctx) => makeImpulse(ctx, HALL);
export const roomImpulse = (ctx) => makeImpulse(ctx, ROOM);
