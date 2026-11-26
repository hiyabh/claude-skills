// The closing card of a video: a name, one line under it and a call-to-action pill, over the dimmed
// last scene. It has a layout for the wide frame and one for the tall frame. Keep prices and counts
// out of the copy, so the video does not go stale when they change.

import { ease } from '@cdeck';

const DIM = { color: '#070b18', alpha: 0.72 };
const LANDSCAPE = { cx: 960, title: { y: 380, size: 168 }, line: { y: 610, size: 52 }, cta: { y: 740, w: 520, h: 96, size: 44 } };
const PORTRAIT = { cx: 540, title: { y: 640, size: 132 }, line: { y: 900, size: 46 }, cta: { y: 1060, w: 500, h: 100, size: 46 } };
const HUGE = 9000; // the dim layer covers any aspect ratio
const BLINK_SPEED = 3.2;
const CARET = { w: 6, gap: 26, height: 0.56, top: 0.22 };
const POP_RISE = 26;
// Seconds into the card's beat: [start, end] of each part's entrance.
const TIMES = { dim: [0, 1.0], title: [0.4, 1.6], line: [1.4, 2.4], cta: [2.2, 2.9] };

function createParts(ctx, layout, copy, colours) {
  const { cx, cta } = layout;
  return {
    dim: ctx.rect({ x: -HUGE / 2, y: -HUGE / 2, w: HUGE, h: HUGE, color: DIM.color, alpha: 0 }),
    title: ctx.text(copy.title, { x: cx, y: layout.title.y, size: layout.title.size, font: 'displayBold', color: colours.title, align: 'center' }),
    line: ctx.text(copy.line, { x: cx, y: layout.line.y, size: layout.line.size, font: 'text', color: colours.line, align: 'center' }),
    pill: ctx.rect({ x: cx - cta.w / 2, y: cta.y, w: cta.w, h: cta.h, radius: cta.h / 2, color: colours.pill, shadow: 0.5, shadowColor: colours.pill, shadowBlur: 46, shadowY: 0 }),
    label: ctx.text(copy.cta, { x: cx, y: cta.y + cta.h / 2, size: cta.size, font: 'displayBold', color: colours.ink, align: 'center', valign: 'middle' }),
    caret: ctx.rect({ w: CARET.w, h: cta.h * CARET.height, radius: 3, color: colours.ink }),
  };
}

// copy: { title, line, cta }. colours: { title, line, pill, ink } as hex strings.
export function createEndCard(ctx, overlay, { copy, colours }) {
  const layout = ctx.view.portrait ? PORTRAIT : LANDSCAPE;
  const parts = createParts(ctx, layout, copy, colours);
  const { dim, title, line, pill, label, caret } = parts;
  overlay.add(dim, title, line, pill, label, caret);
  const { cx, cta } = layout;

  return {
    // s: the scene state. beat: the index of the beat that shows the card.
    update(s, beat) {
      dim.alpha = DIM.alpha * s.k(beat, ...TIMES.dim);
      title.show(s.k(beat, ...TIMES.title, ease.lin), { style: 'rise', by: 'word', stagger: 0.16 });
      line.show(s.k(beat, ...TIMES.line, ease.lin), { style: 'fade' });
      const pop = s.k(beat, ...TIMES.cta, ease.out3);
      pill.alpha = pop;
      pill.y = cta.y + (1 - pop) * POP_RISE;
      label.y = pill.y + cta.h / 2;
      label.alpha = pop;
      caret.x = cx - label.width / 2 - CARET.gap;
      caret.y = pill.y + cta.h * CARET.top;
      caret.alpha = pop * (0.5 + 0.5 * Math.sign(Math.sin(s.t * BLINK_SPEED)));
    },
  };
}
