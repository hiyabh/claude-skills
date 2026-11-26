import { clamp, num } from './util.js';

function send(ctx, from, to, amount) {
  if (!(amount > 0)) return;
  const node = ctx.createGain();
  node.gain.value = amount;
  from.connect(node).connect(to);
}

// Returns the input node of a small strip: gain -> optional pan -> bus + reverb sends.
export function makeOutput(graph, opts = {}) {
  const { ctx } = graph;
  const input = ctx.createGain();
  input.gain.value = num(opts.gain, 1);
  let tail = input;
  const pan = clamp(num(opts.pan, 0), -1, 1);
  if (pan !== 0) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    input.connect(panner);
    tail = panner;
  }
  tail.connect(graph.buses[opts.bus || 'hit']);
  send(ctx, tail, graph.roomIn, opts.room);
  send(ctx, tail, graph.hallIn, opts.hall);
  return input;
}
