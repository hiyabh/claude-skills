const NEXT_CODES = new Set(['ArrowRight', 'ArrowDown', 'Space', 'PageDown', 'Enter', 'NumpadEnter']);
const BACK_CODES = new Set(['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace']);
const CODE_ACTIONS = {
  Home: 'first',
  End: 'last',
  Escape: 'closeHelp',
  KeyF: 'fullscreen',
  KeyA: 'auto',
  KeyM: 'mute',
  KeyN: 'notes',
  KeyC: 'captions',
  KeyH: 'help',
  KeyB: 'black',
  Period: 'black',
};
const ACTIVATION_CODES = new Set(['Space', 'Enter', 'NumpadEnter']);
const NATIVE_ACTIVATORS = new Set(['BUTTON', 'A', 'SUMMARY']);
const SILENT_ACTIONS = new Set(['closeHelp']);

/** Map a keyboard event to an action name, or null. Letters match on event.code. */
export function resolveKey(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) return null;
  if (NEXT_CODES.has(event.code)) return 'next';
  if (BACK_CODES.has(event.code)) return 'back';
  if (event.key === '?' || (event.code === 'Slash' && event.shiftKey)) return 'help';
  return CODE_ACTIONS[event.code] || null;
}

function yieldsToFocusedControl(event) {
  const tag = event.target && event.target.tagName;
  return ACTIVATION_CODES.has(event.code) && NATIVE_ACTIVATORS.has(tag);
}

/** Build the window keydown handler. `actions` maps action names to functions. */
export function createKeyHandler(deck, actions) {
  return function onKeyDown(event) {
    if (deck.audio) deck.audio.unlock();
    const action = resolveKey(event);
    if (!action || yieldsToFocusedControl(event)) return;
    if (!SILENT_ACTIONS.has(action)) event.preventDefault();
    if (event.repeat) return;
    actions[action]();
  };
}
