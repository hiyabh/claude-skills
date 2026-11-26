import { HE } from './he.js';
import { el, shieldStage, replayFade } from './dom.js';

const TOAST_FADE_MS = 1300;
const TOAST_REMOVE_MS = 1800;
const ELAPSED_TICK_MS = 1000;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECOND_DIGITS = 2;
const WHOLE_LINE_DIRECTION = /^\s*\(.*\)\s*$/;
const LINE_END_DIRECTION = /\s*\([^()]*\)\s*$/;

/** Strip presenter stage directions: whole parenthesised lines and parenthesised line endings. */
export function cleanCaption(note) {
  const lines = String(note || '')
    .split('\n')
    .filter((line) => !WHOLE_LINE_DIRECTION.test(line))
    .map((line) => line.replace(LINE_END_DIRECTION, '').trim())
    .filter((line) => line.length > 0);
  return lines.join('\n');
}

function formatElapsed(ms) {
  const total = Math.floor(ms / MS_PER_SECOND);
  const minutes = Math.floor(total / SECONDS_PER_MINUTE);
  const seconds = String(total % SECONDS_PER_MINUTE).padStart(SECOND_DIGITS, '0');
  return `${minutes}:${seconds}`;
}

/** Small pill message at the bottom; a new toast replaces the old one. */
export function createToast(parent) {
  let node = null;
  let fadeTimer = 0;
  let removeTimer = 0;
  function clear() {
    clearTimeout(fadeTimer);
    clearTimeout(removeTimer);
    if (node) node.remove();
    node = null;
  }
  function show(text) {
    clear();
    const current = el('div', 'ui-toast', text);
    current.setAttribute('role', 'status');
    node = current;
    parent.prepend(current);
    fadeTimer = setTimeout(() => current.classList.add('is-leaving'), TOAST_FADE_MS);
    removeTimer = setTimeout(clear, TOAST_REMOVE_MS);
  }
  return { show, dispose: clear };
}

/** Subtitles for viewers watching alone. */
export function createCaptions(parent) {
  const node = el('p', 'ui-caption');
  node.dir = 'rtl';
  node.hidden = true;
  let enabled = false;
  let current = '';
  const render = () => { node.hidden = !(enabled && current); };
  parent.append(node);
  return {
    node,
    get enabled() { return enabled; },
    setNote(note) {
      const next = cleanCaption(note);
      if (next !== current) {
        current = next;
        node.textContent = next;
        replayFade(node);
      }
      render();
    },
    toggle() {
      enabled = !enabled;
      render();
      if (enabled) replayFade(node);
      return enabled;
    },
  };
}

function buildNotesDom() {
  const panel = el('section', 'ui-notes');
  panel.dir = 'rtl';
  panel.hidden = true;
  panel.setAttribute('aria-label', HE.notesLabel);
  const text = el('p', 'ui-notes-text');
  const meta = el('div', 'ui-notes-meta');
  const fields = { elapsed: el('span'), scene: el('span'), beat: el('span'), text };
  meta.append(fields.elapsed, fields.scene, fields.beat);
  panel.append(text, meta);
  shieldStage(panel);
  return { panel, fields };
}

/** Speaker-notes panel docked at the bottom, with elapsed time and position. */
export function createNotes(parent) {
  const { panel, fields } = buildNotesDom();
  parent.append(panel);
  let startedAt = 0;
  const renderElapsed = () => {
    fields.elapsed.textContent = HE.elapsed(formatElapsed(startedAt ? Date.now() - startedAt : 0));
  };
  const timer = setInterval(renderElapsed, ELAPSED_TICK_MS);
  renderElapsed();
  return {
    node: panel,
    start() { if (!startedAt) startedAt = Date.now(); },
    update(info) {
      fields.text.textContent = info.notes || '';
      fields.scene.textContent = HE.sceneOf(info.index + 1, info.sceneCount);
      fields.beat.textContent = HE.beatOf(info.beat + 1, info.beatCount);
      renderElapsed();
    },
    toggle() { panel.hidden = !panel.hidden; },
    dispose() { clearInterval(timer); panel.remove(); },
  };
}

function buildHelpRow(row) {
  const line = el('div', 'ui-help-row');
  const keys = el('span', 'ui-help-keys');
  for (const key of row.keys) keys.append(el('kbd', '', key));
  line.append(el('span', 'ui-help-label', row.label), keys);
  return line;
}

/** Compact shortcut list; clicking the backdrop or the close button hides it. */
export function createHelp(parent) {
  const backdrop = el('div', 'ui-help-backdrop');
  const panel = el('section', 'ui-help');
  const head = el('div', 'ui-help-head');
  const close = el('button', 'ui-btn ui-help-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', HE.close);
  head.append(el('h2', 'ui-help-title', HE.helpTitle), close);
  panel.append(head, ...HE.helpRows.map(buildHelpRow));
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', HE.helpTitle);
  backdrop.hidden = true;
  backdrop.append(panel);
  parent.append(backdrop);
  const hide = () => { backdrop.hidden = true; };
  backdrop.addEventListener('click', (event) => { if (event.target === backdrop) hide(); });
  close.addEventListener('click', hide);
  shieldStage(backdrop);
  return {
    node: backdrop,
    hide,
    toggle() { backdrop.hidden = !backdrop.hidden; },
    dispose() { backdrop.remove(); },
  };
}
