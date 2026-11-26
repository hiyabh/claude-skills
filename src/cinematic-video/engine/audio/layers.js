import { loopNoise, lfo, startOsc } from './synth.js';

const EPSILON = 0.001;
const DISPOSE_AFTER_SEC = 4;
const LEVEL_TIME_CONSTANT = 0.4;
const SLOW_TIME_CONSTANT = 1.5;
const STOP_PAD_SEC = 0.1;

function layerOutput(graph, level) {
  const gain = graph.ctx.createGain();
  gain.gain.value = 0;
  gain.connect(graph.buses.bed);
  return { gain, level, sources: [] };
}

function glide(graph, param, target, timeConstant = LEVEL_TIME_CONSTANT) {
  param.setTargetAtTime(target, graph.now(), timeConstant);
}

function wind(graph) {
  const { ctx } = graph;
  const layer = layerOutput(graph, 0.22);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 0.6;
  const source = loopNoise(ctx, 'pink', graph.now());
  source.connect(band).connect(layer.gain);
  layer.sources.push(source, lfo(ctx, 0.11, 180, band.frequency, graph.now()));
  layer.apply = (v) => {
    glide(graph, layer.gain.gain, v * layer.level);
    glide(graph, band.frequency, 350 + v * 1100);
  };
  return layer;
}

function hum(graph) {
  const { ctx } = graph;
  const layer = layerOutput(graph, 0.16);
  for (const [freq, level] of [[55, 0.5], [55.35, 0.5], [82.6, 0.25], [110.2, 0.12]]) {
    const osc = startOsc(ctx, 'sine', freq, 0, graph.now());
    const gain = ctx.createGain();
    gain.gain.value = level;
    osc.connect(gain).connect(layer.gain);
    layer.sources.push(osc);
  }
  layer.apply = (v) => glide(graph, layer.gain.gain, v * layer.level);
  return layer;
}

function tension(graph) {
  const { ctx } = graph;
  const layer = layerOutput(graph, 0.1);
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.Q.value = 2;
  lowpass.connect(layer.gain);
  for (const [freq, cents] of [[55, 0], [55, 11], [82.5, -7]]) {
    const osc = startOsc(ctx, 'sawtooth', freq, cents, graph.now());
    osc.connect(lowpass);
    layer.sources.push(osc);
  }
  layer.apply = (v) => {
    glide(graph, layer.gain.gain, v * layer.level, SLOW_TIME_CONSTANT);
    glide(graph, lowpass.frequency, 140 + v * 1600, SLOW_TIME_CONSTANT);
  };
  return layer;
}

function air(graph) {
  const { ctx } = graph;
  const layer = layerOutput(graph, 0.05);
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 6500;
  const source = loopNoise(ctx, 'white', graph.now());
  source.connect(highpass).connect(layer.gain);
  layer.sources.push(source);
  layer.apply = (v) => glide(graph, layer.gain.gain, v * layer.level);
  return layer;
}

const BUILDERS = { wind, hum, tension, air };

export function createLayers(graph) {
  const live = new Map();
  return {
    set(name, value, now) {
      let layer = live.get(name);
      if (!layer) {
        if (value <= EPSILON || !BUILDERS[name]) return;
        layer = BUILDERS[name](graph);
        live.set(name, layer);
      }
      layer.apply(value);
      layer.zeroSince = value <= EPSILON ? (layer.zeroSince ?? now) : null;
    },
    tick(now) {
      for (const [name, layer] of live) {
        if (layer.zeroSince === null || now - layer.zeroSince < DISPOSE_AFTER_SEC) continue;
        for (const source of layer.sources) source.stop(now + STOP_PAD_SEC);
        layer.gain.disconnect();
        live.delete(name);
      }
    },
  };
}
