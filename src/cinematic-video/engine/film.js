// Film mode: play the deck as a video, one output frame at a time. A "cut" says when each beat starts
// and how fast time runs; scripts/film.mjs calls step() and capture() for every frame, so the result
// is identical on every machine and at every render size.

import { createSubtitles } from './film-subs.js';
import { renderOffline, wavBase64 } from './audio/offline.js';

const SIM_RATE = 60; // scenes were tuned at 60 steps per second; keep that inside each video frame
const TIME_EPSILON = 1e-6;
const DEFAULT_SAMPLE_RATE = 48000;

// Playback speed at time t from keys [[time, speed], ...], linear between keys.
function speedAt(keys, t) {
  if (!keys || !keys.length) return 1;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t > t1) continue;
    const [t0, v0] = keys[i - 1];
    return v0 + ((v1 - v0) * (t - t0)) / Math.max(TIME_EPSILON, t1 - t0);
  }
  return keys[keys.length - 1][1];
}

function checkCut(D, cut) {
  if (!cut.beats?.length) throw new Error('The cut has no beats. Generate cut.json with scripts/make-cut.mjs.');
  const known = new Set(D.defs.map((def) => def.id));
  for (const beat of cut.beats) {
    if (!known.has(beat.scene)) throw new Error(`The cut names scene "${beat.scene}", which is not in the deck.`);
  }
}

async function openFirstScene(D, cut) {
  const runner = D.runners.find((r) => r.def.id === cut.beats[0].scene);
  await runner.init();
  runner.park(false);
  runner.reset(0);
  runner.enter();
  D.tr = null;
  D.cur = runner.index;
  D.settle();
}

export function installFilm(D) {
  const film = { frame: 0, fps: 30, cut: null, next: 1, frames: 0, subs: null };
  const time = () => film.frame / film.fps;

  // cut: { fps, duration, seed, beats: [{ at, scene, beat }], speed: [[t, v]], subs: [...] }
  film.start = async (cut, { hud = false, subtitles = true } = {}) => {
    checkCut(D, cut);
    Object.assign(film, { cut, fps: cut.fps, frame: 0, next: 1, frames: Math.round(cut.duration * cut.fps) });
    D.frozen = true;
    D.hudOff = !hud;
    D.gfx.frozenGrain = true; // moving grain does not compress; a still pattern keeps the look
    D.time = 0;
    D.resize();
    await openFirstScene(D, cut);
    if (D.audio.events) D.audio.events.length = 0;
    film.subs = subtitles ? createSubtitles(D, cut.subs ?? []) : null;
    D.filmOverlay = film.subs ? (target) => film.subs.draw(target, time()) : null;
    return { frames: film.frames, duration: cut.duration };
  };

  // Advance one output frame: fire the beats that are due, simulate, draw.
  film.step = async () => {
    const { cut } = film;
    const now = time();
    while (film.next < cut.beats.length && cut.beats[film.next].at <= now + TIME_EPSILON) {
      await D.api.advance();
      film.next++;
    }
    const substeps = Math.max(1, Math.round(SIM_RATE / film.fps));
    const dt = speedAt(cut.speed, now) / film.fps / substeps;
    for (let i = 0; i < substeps; i++) D.update(dt);
    D.draw();
    film.frame++;
    return { frame: film.frame, done: film.frame >= film.frames };
  };

  // The frame just drawn, as base64 JPEG without the data-URL prefix.
  film.capture = (quality) => D.canvas.toDataURL('image/jpeg', quality).split(',')[1];

  // The engine's own sound for the whole film, rendered offline from the recorded events (base64 WAV).
  film.audio = async (sampleRate = DEFAULT_SAMPLE_RATE) => {
    const { events = [], beds = new Map() } = D.audio;
    const buffer = await renderOffline({ events, beds, duration: film.cut.duration, sampleRate, seed: film.cut.seed ?? 1 });
    return wavBase64(buffer);
  };

  Object.defineProperty(film, 'time', { get: time });
  D.api.film = film;
}
