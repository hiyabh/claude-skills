import { createBed } from './beds.js';
import { buildGraph, setMuted } from './context.js';
import { CUES, playCue } from './cues.js';
import { createLayers } from './layers.js';
import { makeLimiter } from './limiter.js';
import { playTransition } from './transitions.js';
import { clamp, num } from './util.js';

const BED_FADE_SEC = 1.2;
const BEAT_TICK_GAIN = 0.2;
const BACK_PAPER_GAIN = 0.45;

function buildOn(s, ctx, clock) {
  s.ctx = ctx;
  s.graph = buildGraph(ctx, s.muted, clock);
  s.layers = createLayers(s.graph);
}

function createContext(s) {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (Ctor) buildOn(s, new Ctor(), null);
}

// An injected (offline) context never reports 'running' but is schedulable from the start.
const isReady = (s) => Boolean(s.ctx) && (s.injected || s.ctx.state === 'running');

function switchScene(s, id) {
  const now = s.graph.now();
  if (s.bed) s.bed.release(now, BED_FADE_SEC);
  s.scene = id;
  const def = s.beds.get(id);
  s.bed = def ? createBed(s.graph, def, now, BED_FADE_SEC) : null;
}

function makeHit(api, s) {
  return (name, opts) => {
    const { gain = 1, pitch = 1, pan = 0, delay = 0 } = opts || {};
    if (api.quiet || !isReady(s) || !CUES[name]) return;
    const now = s.graph.now();
    const when = now + Math.max(0, num(delay, 0));
    if (!s.limiter.allow(name, when, CUES[name].gap, now)) return;
    playCue(s.graph, name, when, { gain, pitch, pan });
  };
}

function makeEmit(api, s, hit) {
  const handlers = {
    beat: (data) => {
      hit('tick', { gain: BEAT_TICK_GAIN });
      if (s.bed) s.bed.beat(num(data.beat, 0));
    },
    back: () => hit('paper', { gain: BACK_PAPER_GAIN }),
    transition: (data) => playTransition(s.graph, hit, data),
  };
  return (event, data) => {
    if (api.quiet || !isReady(s) || !handlers[event]) return;
    handlers[event](data || {});
  };
}

function methods(api, s) {
  const hit = makeHit(api, s);
  return {
    unlock() {
      if (s.injected) return;
      if (!s.ctx) createContext(s);
      if (s.ctx && s.ctx.state !== 'running') s.ctx.resume().catch((e) => { api.lastError ??= e; });
    },
    mute(force) {
      s.muted = typeof force === 'boolean' ? force : !s.muted;
      if (s.graph) setMuted(s.graph, s.muted);
      return s.muted;
    },
    hit,
    param(name, value) {
      if (isReady(s)) s.layers.set(name, clamp(num(value, 0), 0, 1), s.graph.now());
    },
    defineBed(id, def) {
      s.beds.set(id, def || {});
    },
    emit: makeEmit(api, s, hit),
    update(_dt, state) {
      if (!isReady(s) || !state) return;
      if (state.scene !== s.scene || (!s.bed && s.beds.has(state.scene))) switchScene(s, state.scene);
      s.layers.tick(s.graph.now());
    },
  };
}

// A throwing method must never reach the render loop: remember the first error and carry on.
function guard(api, s, fn) {
  return (...args) => {
    try {
      return fn(...args);
    } catch (error) {
      api.lastError ??= error;
      return s.muted;
    }
  };
}

export function makeAudio({ ctx, clock } = {}) {
  const s = { ctx: null, graph: null, layers: null, bed: null, scene: null, muted: false, injected: Boolean(ctx), beds: new Map(), limiter: makeLimiter() };
  if (ctx) buildOn(s, ctx, clock || null);
  const api = { quiet: false, lastError: undefined };
  Object.defineProperty(api, 'muted', { get: () => s.muted, enumerable: true });
  for (const [name, fn] of Object.entries(methods(api, s))) api[name] = guard(api, s, fn);
  return api;
}

export function nullAudio() {
  const noop = () => {};
  return { quiet: false, muted: true, lastError: undefined, unlock: noop, mute: () => true, hit: noop, param: noop, defineBed: noop, emit: noop, update: noop };
}

// Same surface as nullAudio(), but remembers every call so a run can be re-rendered offline.
// Only JSON-safe data is logged; bed definitions (they hold an onBeat function) stay in api.beds.
export function makeRecordingAudio(getTime) {
  const noop = () => {};
  let lastScene;
  const api = { quiet: false, muted: false, lastError: undefined, events: [], beds: new Map(), unlock: noop, mute: () => false };
  const log = (m, a) => api.events.push({ t: getTime(), m, a });
  api.hit = (...a) => { if (!api.quiet) log('hit', a); };
  api.emit = (...a) => { if (!api.quiet) log('emit', a); };
  api.param = (...a) => log('param', a);
  api.defineBed = (id, def) => {
    api.beds.set(id, def || {});
    log('defineBed', [id]);
  };
  api.update = (_dt, state) => {
    if (!state || state.scene === lastScene) return;
    lastScene = state.scene;
    log('update', [0, { scene: state.scene, beat: state.beat }]);
  };
  return api;
}
