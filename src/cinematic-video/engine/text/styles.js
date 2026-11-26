// Entrance and exit styles for text. Each style writes the motion of one letter into `m` for a local
// progress 0..1 (after staggering). Sizes are in logical pixels except blur, which is in atlas pixels.

import { ease, lerp } from '../ease.js';

const RISE_DISTANCE = 1.1; // in font sizes
const DROP_DISTANCE = 0.9;
const BLUR_AMOUNT = 0.22;
const BLUR_SCALE_FROM = 1.06;
const OUT_LIFT = 0.25;

export const STYLES = {
  // Letters climb out of the baseline, clipped by their own line box.
  rise(item, t, m) {
    m.dy = (1 - ease.out4(t)) * item.size * RISE_DISTANCE;
    m.alpha = t > 0 ? 1 : 0;
    if (t >= 1) return; // at rest the clip opens, so marks below the line box are never cut
    m.clipTop = item.lineTop;
    m.clipBottom = item.lineBottom;
  },
  blur(item, t, m, ppu) {
    const e = ease.out3(t);
    m.blur = (1 - e) * item.size * BLUR_AMOUNT * ppu;
    m.scale = lerp(BLUR_SCALE_FROM, 1, e);
    m.alpha = e;
  },
  fade(item, t, m) {
    m.alpha = ease.io2(t);
  },
  drop(item, t, m) {
    m.dy = -(1 - ease.outBack(t)) * item.size * DROP_DISTANCE;
    m.alpha = ease.out2(t * 2);
  },
  // Typing: a letter is either there or not. Use with by: 'glyph' and stagger: 0.
  type(item, t, m) {
    m.alpha = t >= 1 ? 1 : 0;
  },
};

// Shared exit: fade while drifting up a little.
export function applyOut(item, out, m) {
  if (out <= 0) return;
  const e = ease.io2(out);
  m.alpha *= 1 - e;
  m.dy -= e * item.size * OUT_LIFT;
}
