// Pointer input on the stage: click or tap to advance, swipe to move, right-click to go back.
// A scene may claim a gesture by returning true from pointer('down', ...).

const SWIPE_MIN_PX = 50;
const TAP_MAX_PX = 12;
const TAP_MAX_MS = 600;
const RIGHT_BUTTON = 2;

export function installInput(D) {
  if (D.headless) return;
  const { canvas, mouse, view, runners } = D;
  const current = () => (D.cur >= 0 ? runners[D.cur] : null);
  const sceneHook = (kind) => {
    const runner = current();
    return Boolean(runner?.inst?.pointer && runner.inst.pointer(kind, mouse.px, mouse.py, runner.s));
  };
  const track = (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.tx = ((event.clientX - box.left) / box.width) * 2 - 1;
    mouse.ty = 1 - ((event.clientY - box.top) / box.height) * 2;
    [mouse.px, mouse.py] = view.fromClip(mouse.tx, mouse.ty);
  };

  let down = { x: 0, y: 0, at: 0, claimed: false };

  addEventListener('pointermove', (event) => {
    track(event);
    sceneHook('move');
  });

  canvas.addEventListener('pointerdown', (event) => {
    track(event);
    mouse.down = true;
    down = { x: event.clientX, y: event.clientY, at: performance.now(), claimed: sceneHook('down') };
    if (down.claimed) canvas.setPointerCapture(event.pointerId);
    D.audio.unlock();
  });

  canvas.addEventListener('pointerup', (event) => {
    track(event);
    mouse.down = false;
    sceneHook('up');
    if (down.claimed) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
      // Right-to-left reading: swiping right moves forward, like turning a Hebrew page.
      if (dx > 0) D.api.advance();
      else D.api.back();
      return;
    }
    const tap = Math.abs(dx) < TAP_MAX_PX && Math.abs(dy) < TAP_MAX_PX && performance.now() - down.at < TAP_MAX_MS;
    if (tap && event.button !== RIGHT_BUTTON) D.api.advance();
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    D.api.back();
  });
}
