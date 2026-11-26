// Burned-in subtitles for film mode: each phrase appears word by word in time with the narration,
// on a soft dark pill, inside the frame's safe area. Drawn with the engine's own text system, so
// Hebrew, niqqud and mixed Latin words behave exactly as in the scenes.

import { Overlay, createRect } from './overlay.js';
import { clamp, ease } from './ease.js';

const STYLE = {
  landscape: { size: 50, bottom: 84, maxWidth: 1300 },
  portrait: { size: 58, bottom: 440, maxWidth: 900 }, // clear of the app chrome of reels and stories
};
const FONT = 'textMed';
const TEXT_COLOR = '#ffffff';
const PILL = { color: '#0a0f1e', fill: 0.66, padX: 34, padY: 18, radius: 22 };
const LEAD_IN = 0.12; // seconds a phrase shows before its first word
const LINGER = 0.28; // seconds it stays after its last word
const FADE_OUT = 0.18;
const SWAP_FADE = 0.06; // a phrase clears this fast when the next one follows straight after it
const WORD_IN = 0.16;
const WORD_RISE = 14;

function createPhrase(D, phrase, style) {
  const text = phrase.words.map((word) => word.w).join(' ');
  const block = D.type.block(text, {
    size: style.size, font: FONT, color: TEXT_COLOR, align: 'center', valign: 'middle', maxWidth: style.maxWidth,
  });
  const pill = createRect({ ...PILL, w: block.width + PILL.padX * 2, h: block.height + PILL.padY * 2 });
  return { ...phrase, block, pill };
}

export function createSubtitles(D, phrases) {
  const { view } = D;
  const style = view.portrait ? STYLE.portrait : STYLE.landscape;
  const overlay = new Overlay(D.gfx, view);
  const items = phrases.map((phrase) => createPhrase(D, phrase, style));
  items.forEach((item) => overlay.add(item.pill, item.block));
  // Two phrases never share the screen: a phrase is gone before the next one starts to appear.
  items.forEach((item, i) => {
    const natural = item.t1 + LINGER;
    const tight = i + 1 < items.length ? items[i + 1].t0 - LEAD_IN - SWAP_FADE : Infinity;
    item.outAt = Math.min(natural, tight);
    item.outFor = natural <= tight ? FADE_OUT : SWAP_FADE;
  });

  function place(item, t) {
    const visible = t >= item.t0 - LEAD_IN && t <= item.outAt + item.outFor;
    const gone = clamp((t - item.outAt) / item.outFor);
    const shown = visible ? ease.out3(clamp((t - item.t0 + LEAD_IN) / LEAD_IN)) * (1 - gone) : 0;
    const cx = (view.x0 + view.x1) / 2;
    const cy = view.y1 - style.bottom;
    item.pill.x = cx - item.pill.w / 2;
    item.pill.y = cy - item.pill.h / 2;
    item.pill.alpha = shown;
    item.block.x = cx;
    item.block.y = cy;
    item.block.alpha = visible ? 1 - gone : 0;
    if (!visible) return;
    item.block.animate((glyph, m) => {
      const word = item.words[Math.min(glyph.word, item.words.length - 1)];
      const e = ease.out3(clamp((t - word.t0 + WORD_IN / 2) / WORD_IN));
      m.alpha = e;
      m.dy = (1 - e) * WORD_RISE;
    });
  }

  return {
    draw(target, t) {
      items.forEach((item) => place(item, t));
      overlay.render(target);
    },
  };
}
