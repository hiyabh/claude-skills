// Corner readout: a short text per beat (a page number, a counter, a label). Scenes set it with
// `beats[i].page` or by returning a string from `page(state)`; `hud: { color, font, alpha }` styles it.

import { Overlay } from './overlay.js';

const HUD_SIZE = 22;
const HUD_INSET_X = 60;
const HUD_INSET_Y = 44;
const HUD_ALPHA = 0.75;
const HUD_FONT = 'mono';
const HUD_COLOR = '#ffffff';

const resolve = (value, s, fallback) => (typeof value === 'function' ? value(s) : value) ?? fallback;

export function createHud(D) {
  const { gfx, view, type } = D;
  const overlay = new Overlay(gfx, view);
  // Bottom-left: the trailing corner of a right-to-left page.
  const block = type.block(' ', { size: HUD_SIZE, font: HUD_FONT, color: HUD_COLOR, align: 'left', valign: 'bottom' });
  overlay.add(block);
  const shown = { text: ' ', font: HUD_FONT, color: HUD_COLOR };

  return {
    render(target, runner) {
      if (!runner.ready) return;
      const hud = runner.def.hud ?? {};
      const s = runner.s;
      const text = String(runner.inst.page?.(s) ?? runner.def.beats[s.beat].page ?? '') || ' ';
      const font = resolve(hud.font, s, HUD_FONT);
      const color = resolve(hud.color, s, HUD_COLOR);
      if (font !== shown.font || color !== shown.color) block.restyle({ font, color });
      if (text !== shown.text) block.set(text);
      Object.assign(shown, { text, font, color });
      block.x = view.x0 + HUD_INSET_X;
      block.y = view.y1 - HUD_INSET_Y;
      block.alpha = hud.alpha ?? HUD_ALPHA;
      overlay.render(target);
    },
  };
}
