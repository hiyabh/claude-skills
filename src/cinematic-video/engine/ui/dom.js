const STAGE_EVENTS = ['click', 'dblclick', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel'];

/** Create an element with an optional class and text content. */
export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Keep pointer interaction on this node from reaching the stage underneath. */
export function shieldStage(node) {
  const stop = (event) => event.stopPropagation();
  for (const name of STAGE_EVENTS) node.addEventListener(name, stop, { passive: true });
}

/** Restart a CSS fade-in animation on a node. */
export function replayFade(node) {
  node.classList.remove('is-fading');
  void node.offsetWidth;
  node.classList.add('is-fading');
}
