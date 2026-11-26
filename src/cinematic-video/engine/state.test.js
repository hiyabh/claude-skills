import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, resetState, stepState, autoDue } from './state.js';
import { ease, track } from './ease.js';

const BEATS = [{ dur: 2 }, { dur: 4, delay: 1 }, { dur: 1, hold: 0.5 }];
const FRAME = 1 / 60;
const run = (s, seconds) => {
  for (let t = 0; t < seconds - 1e-9; t += FRAME) stepState(s, BEATS, FRAME);
};

test('current beat ramps 0..1 over its duration', () => {
  const s = createState(BEATS);
  run(s, 1);
  assert.ok(Math.abs(s.p[0] - 0.5) < 0.02);
  run(s, 1.1);
  assert.equal(s.p[0], 1);
  assert.equal(s.p[1], 0);
});

test('delay postpones progress', () => {
  const s = createState(BEATS);
  resetState(s, 1);
  run(s, 0.9);
  assert.equal(s.p[1], 0);
  run(s, 2.1);
  assert.ok(Math.abs(s.p[1] - 0.5) < 0.03);
});

test('skipping ahead finishes earlier beats three times faster', () => {
  const s = createState(BEATS);
  s.beat = 1;
  run(s, 0.7);
  assert.equal(s.p[0], 1);
});

test('going back drains the abandoned beat', () => {
  const s = createState(BEATS);
  resetState(s, 1, true);
  assert.equal(s.p[1], 1);
  s.beat = 0;
  run(s, 1);
  assert.ok(s.p[1] < 0.45 && s.p[1] > 0.3);
  run(s, 1);
  assert.equal(s.p[1], 0);
  assert.equal(s.p[0], 1);
});

test('k() eases a time window inside a beat', () => {
  const s = createState(BEATS);
  run(s, 1);
  assert.equal(s.k(0, 2, 3), 0);
  assert.ok(Math.abs(s.k(0, 0, 2, ease.lin) - 0.5) < 0.02);
  assert.equal(s.k(0, 0, 0.5), 1);
});

test('auto-play becomes due after delay + dur + hold', () => {
  const s = createState(BEATS);
  resetState(s, 2);
  run(s, 1.4);
  assert.equal(autoDue(s, BEATS), false);
  run(s, 0.2);
  assert.equal(autoDue(s, BEATS), true);
});

test('track() hits its keys and rests at the ends', () => {
  const cam = track([[0, [0, 0]], [1, [10, 5]], [3, [10, 20]]]);
  assert.deepEqual(cam(-1), [0, 0]);
  assert.deepEqual(cam(1).map(Math.round), [10, 5]);
  assert.deepEqual(cam(9), [10, 20]);
  const scalar = track([[0, 1], [2, 3]]);
  assert.equal(scalar(2), 3);
});
