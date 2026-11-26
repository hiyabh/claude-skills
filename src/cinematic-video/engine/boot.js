// Entry point a deck calls: boot({ scenes, transitions }). Loads fonts, builds the deck, warms it up
// behind the loading bar, opens at the scene named in the URL hash, and installs the Hebrew UI.

import { createDeck } from './deck.js';
import { loadFonts } from './text/fonts.js';
import { makeAudio, nullAudio, makeRecordingAudio } from './audio/index.js';
import { installUI, createLoader, showFatal, parseHash } from './ui/index.js';
import { fade } from './transitions/fade.js';
import { HE } from './ui/he.js';

function startPosition(scenes) {
  const parsed = parseHash(location.hash || '');
  const known = parsed && scenes.some((def) => def.id === parsed.id);
  return known ? parsed : { id: scenes[0].id, beat: 0 };
}

async function warm(deck, root, quick) {
  if (quick) return;
  const loader = createLoader(root);
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await deck.warmAll((progress) => loader.set(progress));
  loader.done();
}

function pickAudio(query, headless, filmClock) {
  if (query.has('film')) return makeRecordingAudio(() => filmClock.now());
  return headless || query.has('mute') ? nullAudio() : makeAudio();
}

async function open({ scenes, transitions, portrait, canvas, root, query, headless }) {
  const fontFailures = await loadFonts();
  // Film mode records every sound event with its film time, to render the soundtrack offline.
  const filmClock = { now: () => 0 };
  const audio = pickAudio(query, headless, filmClock);
  let deck;
  try {
    deck = await createDeck({ canvas, scenes, transitions: { fade, ...transitions }, audio, headless, portrait, query });
  } catch (error) {
    showFatal(root, /WebGL/.test(error.message) ? HE.fatalWebgl : HE.fatalDeck);
    throw error;
  }
  filmClock.now = () => deck.film.time;
  deck.test.errors.push(...fontFailures.map((failure) => `font ${failure}`));
  if (headless) await deck.warmAll();
  else await warm(deck, root, query.has('quick'));
  const at = startPosition(scenes);
  await deck.start(at.id, at.beat);
  if (!headless) installUI(deck, { root });
  return deck;
}

// portrait: true when every scene has a layout for a tall (9:16) frame; the stage is then 1080x1920 there.
export function boot({ scenes, transitions = {}, portrait = false }) {
  const query = new URLSearchParams(location.search);
  const options = {
    scenes, transitions, portrait, query, headless: query.has('headless'),
    canvas: document.getElementById('stage'), root: document.getElementById('ui'),
  };
  // QA awaits window.__deck.ready, so a handle exists before the deck does.
  const ready = open(options).then((deck) => {
    deck.ready = ready;
    window.__deck = deck;
    return deck;
  });
  window.__deck = { ready, scenes, test: { errors: [] } };
  return ready;
}
