import { hallImpulse, roomImpulse } from './reverb.js';

const BUS_LEVELS = { bed: 0.7, hit: 0.9, transition: 0.8 };
const MASTER_LEVEL = 0.8;
const MUTE_TIME_CONSTANT = 0.06;
const HALL_RETURN = 0.55;
const ROOM_RETURN = 0.4;
const SOFT_CLIP_DRIVE = 1.4;
const CURVE_SIZE = 2048;
const COMPRESSOR = { threshold: -18, knee: 12, ratio: 3, attack: 0.01, release: 0.25 };

function makeGain(ctx, value) {
  const node = ctx.createGain();
  node.gain.value = value;
  return node;
}

function softClipCurve() {
  const curve = new Float32Array(CURVE_SIZE);
  const norm = Math.tanh(SOFT_CLIP_DRIVE);
  for (let i = 0; i < CURVE_SIZE; i++) {
    const x = (i / (CURVE_SIZE - 1)) * 2 - 1;
    curve[i] = Math.tanh(SOFT_CLIP_DRIVE * x) / norm;
  }
  return curve;
}

function makeCompressor(ctx) {
  const comp = ctx.createDynamicsCompressor();
  for (const [key, value] of Object.entries(COMPRESSOR)) comp[key].value = value;
  return comp;
}

function makeSend(ctx, impulse, level, sum) {
  const input = makeGain(ctx, 1);
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  input.connect(convolver).connect(makeGain(ctx, level)).connect(sum);
  return input;
}

export function buildGraph(ctx, muted = false, clock = null) {
  const sum = makeGain(ctx, 1);
  const buses = {};
  for (const [name, level] of Object.entries(BUS_LEVELS)) {
    buses[name] = makeGain(ctx, level);
    buses[name].connect(sum);
  }
  const shaper = ctx.createWaveShaper();
  shaper.curve = softClipCurve();
  shaper.oversample = '2x';
  const master = makeGain(ctx, muted ? 0 : MASTER_LEVEL);
  sum.connect(makeCompressor(ctx)).connect(shaper).connect(master).connect(ctx.destination);
  const graph = {
    ctx,
    clock,
    buses,
    master,
    hallIn: makeSend(ctx, hallImpulse(ctx), HALL_RETURN, sum),
    roomIn: makeSend(ctx, roomImpulse(ctx), ROOM_RETURN, sum),
  };
  // The one place that decides "now": an offline render injects its own clock because
  // ctx.currentTime stays at 0 while everything is scheduled up front.
  graph.now = () => (graph.clock ? graph.clock() : ctx.currentTime);
  return graph;
}

export function setMuted(graph, muted) {
  const now = graph.now();
  graph.master.gain.setTargetAtTime(muted ? 0 : MASTER_LEVEL, now, MUTE_TIME_CONSTANT);
}
