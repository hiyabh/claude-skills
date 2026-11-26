import { HE } from './he.js';
import { el, shieldStage } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const IDLE_MS = 2600;
const ACTIVITY_EVENTS = ['pointermove', 'pointerdown', 'touchstart'];

const path = (d, cls) => ({ d, cls });
const ICONS = {
  prev: [path('M9 5l7 7-7 7')],
  next: [path('M15 5l-7 7 7 7')],
  captions: [
    path('M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z'),
    path('M7 11h3M13 11h4M7 15h6'),
  ],
  auto: [path('M8 5l11 7-11 7z')],
  sound: [
    path('M4 9v6h4l5 4V5L8 9H4z'),
    path('M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11', 'wave'),
    path('M17 9l5 6M22 9l-5 6', 'slash'),
  ],
  fullscreen: [path('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')],
  help: [
    path('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z'),
    path('M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 17h.01'),
  ],
};
// Pressed buttons show an on/off state; the sound button crosses out its waves when muted.
const BUTTONS = [
  { id: 'prev' },
  { id: 'next' },
  { id: 'captions', kind: 'pressed' },
  { id: 'auto', kind: 'pressed' },
  { id: 'sound', kind: 'sound' },
  { id: 'fullscreen' },
  { id: 'help' },
];

function createIcon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const part of ICONS[name]) {
    const shape = document.createElementNS(SVG_NS, 'path');
    shape.setAttribute('d', part.d);
    if (part.cls) shape.setAttribute('class', part.cls);
    svg.append(shape);
  }
  return svg;
}

function createButton(def, handler) {
  const button = el('button', 'ui-btn');
  const label = HE.buttons[def.id];
  button.type = 'button';
  button.dataset.id = def.id;
  button.title = label;
  button.setAttribute('aria-label', label);
  if (def.kind === 'pressed') button.setAttribute('aria-pressed', 'false');
  button.append(createIcon(def.id));
  button.addEventListener('click', (event) => {
    handler();
    if (event.detail) button.blur();
  });
  return button;
}

/** Icon bar for people who do not know the keys. `handlers` is keyed by button id. */
export function createControlBar(parent, handlers) {
  const bar = el('div', 'ui-bar');
  const buttons = new Map();
  bar.dir = 'rtl';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', HE.controlsLabel);
  for (const def of BUTTONS) {
    const button = createButton(def, handlers[def.id]);
    buttons.set(def.id, { def, button });
    bar.append(button);
  }
  shieldStage(bar);
  parent.append(bar);
  return {
    node: bar,
    setState(id, on) {
      const { def, button } = buttons.get(id);
      if (def.kind === 'pressed') button.setAttribute('aria-pressed', String(on));
      if (def.kind === 'sound') button.toggleAttribute('data-off', !on);
    },
    dispose() { bar.remove(); },
  };
}

/** Hide the cursor (body.idle) and let the bar fade after a spell without pointer activity. */
export function installIdle(target = document.body) {
  let timer = 0;
  const wake = () => {
    target.classList.remove('idle');
    clearTimeout(timer);
    timer = setTimeout(() => target.classList.add('idle'), IDLE_MS);
  };
  const options = { capture: true, passive: true };
  for (const name of ACTIVITY_EVENTS) window.addEventListener(name, wake, options);
  wake();
  return () => {
    clearTimeout(timer);
    target.classList.remove('idle');
    for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, wake, options);
  };
}
