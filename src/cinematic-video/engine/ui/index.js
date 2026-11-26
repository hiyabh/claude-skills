import css from './ui.css';
import { HE } from './he.js';
import { el } from './dom.js';
import { installHash, parseHash } from './hash.js';
import { createKeyHandler } from './keys.js';
import { createToast, createCaptions, createNotes, createHelp } from './panels.js';
import { createControlBar, installIdle } from './controls.js';

export { parseHash };

const STYLE_ID = 'ui-style';
const START_HINT_DELAY_MS = 1200;
const LOADER_REMOVE_MS = 600;

// The stylesheet is shared by the loader, the fatal panel and the full UI, so it stays once injected.
function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  document.head.append(style);
}

function toggleFullscreen() {
  try {
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    if (request && request.catch) request.catch(() => {});
  } catch {
    // Fullscreen can be refused inside a sandboxed frame.
  }
}

function syncBar(deck, ui) {
  ui.bar.setState('auto', Boolean(deck.auto));
  ui.bar.setState('sound', !deck.muted);
  ui.bar.setState('captions', ui.captions.enabled);
}

function createActions(deck, ui) {
  const sync = () => syncBar(deck, ui);
  return {
    next: () => deck.advance(),
    back: () => deck.back(),
    first: () => deck.jump(0),
    last: () => deck.jump(deck.scenes.length - 1),
    black: () => deck.toggleBlack(),
    fullscreen: toggleFullscreen,
    notes: () => ui.notes.toggle(),
    help: () => ui.help.toggle(),
    closeHelp: () => ui.help.hide(),
    captions: () => { ui.captions.toggle(); sync(); },
    auto: () => {
      deck.setAuto(!deck.auto);
      ui.toast.show(deck.auto ? HE.autoOn : HE.autoOff);
      sync();
    },
    mute: () => {
      deck.mute();
      ui.toast.show(deck.muted ? HE.soundOff : HE.soundOn);
      sync();
    },
  };
}

function buildPanels(root) {
  const stack = el('div', 'ui-stack');
  const toast = createToast(stack);
  const captions = createCaptions(stack);
  const notes = createNotes(stack);
  const help = createHelp(root);
  root.append(stack);
  return { stack, toast, captions, notes, help };
}

function refresh(deck, ui) {
  const info = deck.info();
  ui.notes.update(info);
  ui.captions.setNote(info.notes);
}

function bindDeck(deck, ui, state) {
  deck.on('move', () => {
    if (!state.alive) return;
    ui.notes.start();
    refresh(deck, ui);
  });
  const onToggle = () => { if (state.alive) syncBar(deck, ui); };
  deck.on('auto', onToggle);
  deck.on('mute', onToggle);
}

function bindWindow(deck, actions) {
  const onKeyDown = createKeyHandler(deck, actions);
  const onPointerDown = () => { if (deck.audio) deck.audio.unlock(); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('pointerdown', onPointerDown, true);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('pointerdown', onPointerDown, true);
  };
}

function buildBar(root, actions) {
  return createControlBar(root, {
    prev: actions.back,
    next: actions.next,
    captions: actions.captions,
    auto: actions.auto,
    sound: actions.mute,
    fullscreen: actions.fullscreen,
    help: actions.help,
  });
}

/** Install the whole DOM layer into `root`. Returns { dispose }. */
export function installUI(deck, { root }) {
  ensureStyle();
  const ui = buildPanels(root);
  const actions = createActions(deck, ui);
  ui.bar = buildBar(root, actions);
  const state = { alive: true };
  bindDeck(deck, ui, state);
  const unbindWindow = bindWindow(deck, actions);
  const hash = installHash(deck);
  const stopIdle = installIdle();
  refresh(deck, ui);
  syncBar(deck, ui);
  const hintTimer = setTimeout(() => ui.toast.show(HE.startHint), START_HINT_DELAY_MS);
  return {
    dispose() {
      state.alive = false;
      clearTimeout(hintTimer);
      unbindWindow();
      hash.dispose();
      stopIdle();
      ui.toast.dispose();
      ui.notes.dispose();
      ui.help.dispose();
      ui.bar.dispose();
      ui.stack.remove();
    },
  };
}

/** Full-cover loading panel with a thin progress bar. */
export function createLoader(root) {
  ensureStyle();
  const panel = el('div', 'ui-loader');
  const fill = el('div', 'ui-loader-fill');
  const track = el('div', 'ui-loader-track');
  panel.dir = 'rtl';
  panel.setAttribute('role', 'status');
  track.append(fill);
  panel.append(el('p', 'ui-loader-text', HE.loading), track);
  root.append(panel);
  return {
    set(progress) {
      const clamped = Math.min(1, Math.max(0, Number(progress) || 0));
      fill.style.setProperty('--p', String(clamped));
    },
    done() {
      panel.classList.add('is-done');
      setTimeout(() => panel.remove(), LOADER_REMOVE_MS);
    },
  };
}

/** Centred panel for unrecoverable errors, such as a missing WebGL2. */
export function showFatal(root, message) {
  ensureStyle();
  const panel = el('div', 'ui-fatal');
  const box = el('div', 'ui-fatal-box');
  panel.dir = 'rtl';
  panel.setAttribute('role', 'alert');
  box.append(el('h2', 'ui-fatal-title', HE.fatalTitle), el('p', 'ui-fatal-text', message));
  panel.append(box);
  root.append(panel);
  return panel;
}
