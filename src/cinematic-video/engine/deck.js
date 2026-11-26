// The deck: scene list, navigation, and the transition between scenes. Rendering lives in loop.js,
// pre-warming in warm.js; this file is the public API the UI and the scenes talk to.

import * as THREE from 'three';
import { createGfx } from './gfx/gfx.js';
import { installPost } from './gfx/post.js';
import { createView } from './view.js';
import { createType } from './text/api.js';
import { Overlay, createRect } from './overlay.js';
import { Runner } from './runner.js';
import { validateScenes } from './validate.js';
import { installLoop } from './loop.js';
import { installWarm } from './warm.js';
import { installInput } from './input.js';
import { installTestApi } from './testapi.js';
import { installFilm } from './film.js';
import { createHud } from './hud.js';

const REVERSE_SPEED = 0.55; // going back plays the transition shorter
const SKIP_SPEED = 3.5; // pressing next during a transition hurries it
const START_MOUSE = { x: 0, y: 0, tx: 0, ty: 0, px: 960, py: 540, down: false };

function createContext(D) {
  const { gfx, view, type, audio } = D;
  return {
    THREE, gfx, view, type, audio, mouse: D.mouse, headless: D.headless, snapshots: {},
    overlay: () => new Overlay(gfx, view),
    text: (str, options) => type.block(str, options),
    rect: createRect,
    sfx: (name, options) => audio.hit(name, options),
    deck: null,
  };
}

function transitionFor(D, name) {
  const entry = D.transitions[name] ?? D.transitions.fade;
  if (!entry.inst) {
    D.gfx.owner = entry;
    try {
      entry.inst = entry.def.create(D.ctx);
    } finally {
      D.gfx.owner = null;
    }
  }
  return entry;
}

function finishTransition(D) {
  if (!D.tr) return;
  const { from, to } = D.tr;
  D.runners[from].s.exit = 0;
  D.runners[to].s.enter = 1;
  D.cur = to;
  D.tr = null;
  D.emit('move');
  D.settle();
  if (D.queuedAdvance) {
    D.queuedAdvance = false;
    D.api.advance();
  }
}

function navigation(D) {
  const { runners, defs, audio } = D;

  async function go(index, { with: name = 'fade', reverse = false, beat = 0 } = {}) {
    if (index === D.cur || index < 0 || index >= runners.length) return;
    const next = runners[index];
    await next.init();
    next.park(false);
    next.reset(beat, reverse);
    next.enter();
    if (D.cur < 0) {
      D.cur = index;
      D.emit('move');
      D.settle();
      return;
    }
    D.snapshot(D.cur);
    const T = transitionFor(D, name);
    const dur = T.def.dur * (reverse ? REVERSE_SPEED : 1);
    D.tr = { from: D.cur, to: index, T, name, p: 0, t: 0, dur, speed: 1, reverse, linked: name !== 'fade' };
    if (T.inst.start) T.inst.start();
    audio.emit('transition', { name, from: defs[D.cur].id, to: defs[index].id, dur, reverse });
    D.emit('move');
  }

  // Returns a promise when it starts a scene change, so film mode can wait for the exact frame.
  function advance() {
    D.queuedAdvance = false;
    if (D.tr) {
      D.tr.speed = SKIP_SPEED;
      D.queuedAdvance = true;
      return undefined;
    }
    const runner = runners[D.cur];
    if (runner.s.beat < runner.s.n - 1) {
      runner.s.beat++;
      runner.s.dir = 1;
      audio.emit('beat', { scene: runner.def.id, beat: runner.s.beat });
      D.emit('move');
    } else if (D.cur < runners.length - 1) {
      return go(D.cur + 1, { with: defs[D.cur + 1].enterWith || 'fade' });
    }
    return undefined;
  }

  function back() {
    if (D.tr) {
      D.tr.speed = SKIP_SPEED;
      return;
    }
    const runner = runners[D.cur];
    runner.s.dir = -1;
    if (runner.s.beat > 0) {
      runner.s.beat--;
      audio.emit('back', {});
      D.emit('move');
    } else if (D.cur > 0) {
      go(D.cur - 1, { with: defs[D.cur].enterWith || 'fade', reverse: true, beat: defs[D.cur - 1].beats.length - 1 });
    }
  }

  function jump(target, beat = 0) {
    const index = typeof target === 'number' ? target : defs.findIndex((def) => def.id === target);
    if (index < 0) return;
    if (index === D.cur && !D.tr) {
      runners[index].reset(beat);
      runners[index].enter();
      D.emit('move');
      return;
    }
    finishTransition(D);
    go(index, { with: 'fade', beat });
  }

  return { go, advance, back, jump };
}

function info(D) {
  const runner = D.runners[D.tr ? D.tr.to : Math.max(0, D.cur)];
  return {
    scene: runner.def.id, index: runner.index, beat: runner.s.beat, title: runner.def.title,
    notes: (runner.def.notes ?? [])[runner.s.beat] ?? '',
    sceneCount: D.runners.length, beatCount: runner.s.n,
  };
}

export async function createDeck({ canvas, scenes, transitions, audio, headless = false, portrait = false, query = new URLSearchParams() }) {
  validateScenes(scenes, transitions);
  const gfx = createGfx(canvas, { headless });
  installPost(gfx);
  const view = createView({ tallStage: portrait });
  view.resize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight); // scenes read view.portrait when created
  const D = {
    canvas, gfx, view, type: createType(view), audio, headless, query, defs: scenes,
    mouse: { ...START_MOUSE }, cur: -1, tr: null, time: 0, auto: false, muted: false,
    black: 0, blackTarget: 0, quality: 1, frozen: false, queuedAdvance: false, listeners: {}, errors: [],
    transitions: Object.fromEntries(Object.entries(transitions).map(([name, def]) => [name, { def, inst: null }])),
  };
  D.emit = (event, data) => (D.listeners[event] ?? []).forEach((fn) => fn(data));
  D.transitionFor = (name) => transitionFor(D, name);
  D.ctx = createContext(D);
  D.runners = scenes.map((def, index) => new Runner(def, index, D.ctx));
  D.frame = { a: gfx.target(), b: gfx.target(), out: gfx.target() };
  D.hud = createHud(D);
  D.finishTransition = () => finishTransition(D);

  const nav = navigation(D);
  const api = {
    ctx: D.ctx, gfx, view, audio, scenes, runners: D.runners,
    get cur() { return D.cur; },
    get auto() { return D.auto; },
    get muted() { return D.muted; },
    on(event, fn) {
      (D.listeners[event] ??= []).push(fn);
      return api;
    },
    ...nav,
    setAuto(on) {
      D.auto = on;
      D.emit('auto');
    },
    toggleBlack() {
      D.blackTarget = D.blackTarget ? 0 : 1;
    },
    mute(force) {
      D.muted = audio.mute(force);
      D.emit('mute');
      return D.muted;
    },
    info: () => info(D),
  };
  D.api = api;
  D.ctx.deck = api;

  installWarm(D);
  installLoop(D);
  installInput(D);
  installTestApi(D);
  installFilm(D);
  return api;
}
