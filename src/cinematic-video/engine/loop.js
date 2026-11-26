// Frame loop: sizing, per-frame update, compositing (scene or transition + HUD), and adaptive quality.

import * as THREE from 'three';
import { clamp, damp } from './ease.js';
import { autoDue } from './state.js';

const DPR_CAP = 2;
const PIXEL_BUDGET = 2560 * 1600; // never render more pixels than this, whatever the display
const MAX_DT = 0.05;
const MOUSE_RATE = 5;
const BLACK_RATE = 6;
const SNAPSHOT_W = 1280;
const SNAPSHOT_H = 720;
const NEIGHBOUR_WARM_DELAY_MS = 300;

// Adaptive quality: drop the internal resolution when frames run long, climb back when they are short.
const QUALITY_LADDER = [1, 0.84, 0.7, 0.58];
const SLOW_FRAME_MS = 21;
const FAST_FRAME_MS = 18.5;
const SLOW_WINDOW_MS = 1200;
const FAST_WINDOW_MS = 5000;
const COOLDOWN_MS = 6000;
const MAX_CLIMBS = 3;
const SKIP_FRAME_MS = 200;

function installSizing(D) {
  const { canvas, gfx, view, type, runners, query } = D;
  D.resize = () => {
    const cssW = canvas.clientWidth || innerWidth;
    const cssH = canvas.clientHeight || innerHeight;
    let dpr = query.has('px') ? Number(query.get('px')) : Math.min(devicePixelRatio || 1, DPR_CAP);
    dpr *= Math.min(1, Math.sqrt(PIXEL_BUDGET / (cssW * dpr * cssH * dpr)));
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);
    view.resize(pxW, pxH);
    gfx.q = D.quality;
    gfx.resize(Math.round(pxW * D.quality), Math.round(pxH * D.quality), pxW, pxH);
    type.refresh();
    for (const runner of runners) if (runner.ready && !runner.parked && runner.inst.resize) runner.inst.resize();
  };
}

function installHousekeeping(D) {
  const { gfx, runners, defs, ctx } = D;

  // Keep a small copy of a scene's current frame; the next scene may use it as a texture.
  D.snapshot = (index) => {
    const id = defs[index].id;
    ctx.snapshots[id] ??= gfx.target({ w: SNAPSHOT_W, h: SNAPSHOT_H, type: THREE.UnsignedByteType });
    runners[index].render(D.frame.a);
    gfx.copy(D.frame.a, ctx.snapshots[id]);
  };

  // After arriving at a scene: free scenes that are far away and prepare the neighbours.
  D.settle = () => {
    runners.forEach((runner, i) => runner.park(Math.abs(i - D.cur) > 1));
    if (D.headless) return;
    [1, 2].forEach((step) => {
      const next = runners[D.cur + step];
      if (next && !next.warm) setTimeout(() => D.warmRunner(next), NEIGHBOUR_WARM_DELAY_MS * step);
    });
  };
}

function stepTransition(D, dt) {
  const tr = D.tr;
  tr.t += dt * tr.speed;
  tr.p = clamp(tr.t / tr.dur);
  const from = D.runners[tr.from];
  const to = D.runners[tr.to];
  const forward = tr.reverse ? 1 - tr.p : tr.p;
  const outgoing = tr.reverse ? to : from; // the scene that is "A" when the transition plays forward
  const incoming = tr.reverse ? from : to;
  outgoing.s.exit = tr.linked ? forward : 0;
  incoming.s.enter = tr.linked ? forward : 1;
  from.s.q = D.quality;
  to.s.q = D.quality;
  from.step(dt);
  to.step(dt);
  if (tr.p >= 1) D.finishTransition();
}

function installUpdate(D) {
  const { mouse, runners, defs, audio } = D;
  D.update = (dt) => {
    D.time += dt;
    D.gfx.time = D.time;
    const follow = damp(MOUSE_RATE, dt);
    mouse.x += (mouse.tx - mouse.x) * follow;
    mouse.y += (mouse.ty - mouse.y) * follow;
    D.black += (D.blackTarget - D.black) * damp(BLACK_RATE, dt);
    if (D.tr) stepTransition(D, dt);
    else if (D.cur >= 0) {
      const runner = runners[D.cur];
      runner.s.q = D.quality;
      runner.step(dt);
      if (D.auto && autoDue(runner.s, runner.def.beats)) {
        const last = D.cur === runners.length - 1 && runner.s.beat === runner.s.n - 1;
        if (last) D.api.setAuto(false);
        else D.api.advance();
      }
    }
    const shown = D.cur >= 0 ? runners[D.tr ? D.tr.to : D.cur] : null;
    audio.update(dt, { scene: shown ? defs[shown.index].id : '', beat: shown ? shown.s.beat : 0 });
  };
}

function installDraw(D) {
  const { gfx, runners, frame } = D;
  D.draw = () => {
    if (D.cur < 0) return;
    let final = frame.a;
    let hudRunner = runners[D.cur];
    if (D.tr) {
      const { tr } = D;
      const outgoing = runners[tr.reverse ? tr.to : tr.from];
      const incoming = runners[tr.reverse ? tr.from : tr.to];
      const forward = tr.reverse ? 1 - tr.p : tr.p;
      outgoing.render(frame.a);
      incoming.render(frame.b);
      tr.T.inst.render({ A: frame.a, B: frame.b, p: forward, out: frame.out, a: outgoing, b: incoming,
        sa: outgoing.s, sb: incoming.s, time: D.time });
      final = frame.out;
      hudRunner = tr.p > 0.5 ? runners[tr.to] : runners[tr.from];
    } else {
      runners[D.cur].render(frame.a);
    }
    if (!D.hudOff) D.hud.render(final, hudRunner);
    if (D.filmOverlay) D.filmOverlay(final); // subtitles in film mode
    gfx.present(final, D.black);
  };
}

function installQuality(D) {
  const q = { ema: 16, sinceChange: 0, fastFor: 0, climbs: QUALITY_LADDER.map(() => 0) };
  const change = (level) => {
    D.quality = QUALITY_LADDER[level];
    q.sinceChange = 0;
    q.fastFor = 0;
    D.resize();
  };
  D.adapt = (ms) => {
    if (D.headless || document.hidden || ms > SKIP_FRAME_MS) return;
    q.ema = q.ema * 0.94 + ms * 0.06;
    q.sinceChange += ms;
    q.fastFor = ms < FAST_FRAME_MS ? q.fastFor + ms : 0;
    const level = QUALITY_LADDER.indexOf(D.quality);
    if (q.ema > SLOW_FRAME_MS && q.sinceChange > SLOW_WINDOW_MS && level < QUALITY_LADDER.length - 1) {
      q.ema = 14;
      change(level + 1);
    } else if (level > 0 && q.fastFor > FAST_WINDOW_MS && q.sinceChange > COOLDOWN_MS && !D.tr
      && q.climbs[level - 1] < MAX_CLIMBS) {
      q.climbs[level - 1]++;
      change(level - 1);
    }
  };
}

export function installLoop(D) {
  installSizing(D);
  installHousekeeping(D);
  installUpdate(D);
  installDraw(D);
  installQuality(D);

  let last = 0;
  const tick = (now) => {
    requestAnimationFrame(tick);
    if (D.frozen) return;
    const ms = now - last;
    last = now;
    D.adapt(ms);
    D.update(clamp(ms / 1000, 0, MAX_DT));
    D.draw();
  };

  // Begin at a scene (by id) and beat; starts the animation loop unless running headless.
  D.api.start = async (id, beat = 0) => {
    D.resize();
    const index = Math.max(0, D.defs.findIndex((def) => def.id === id));
    await D.api.go(index, { beat });
    if (D.headless) return;
    addEventListener('resize', D.resize);
    last = performance.now();
    requestAnimationFrame(tick);
  };
}
