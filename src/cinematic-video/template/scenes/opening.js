// Scene 1, a flat 2D opening: a backdrop pass, a paper card, a title that types itself with a caret,
// and a subtitle that rises in on the second beat.

import * as THREE from 'three';
import { ease, lerp, hexToRgb } from '@cdeck';
import { createCues } from '@cdeck-kit/cues.js';
import { OPENING } from '../script.he.js';
import { ACCENT, INK, PAPER, NAVY_TOP, NAVY_BOTTOM, TYPE } from '../palette.js';

const BEATS = [
  { dur: 3.4, hold: 2 },
  { dur: 2.6, hold: 3 },
];
// The card on the wide frame (1920x1080) and on the tall frame (1080x1920).
const CARD_WIDE = { x: 360, y: 290, w: 1200, h: 500, radius: 36 };
const CARD_TALL = { x: 60, y: 600, w: 960, h: 520, radius: 36 };
const TEXT_INSET = 90; // right-aligned: Hebrew starts at the right edge
const TITLE_DROP = 130;
const SUBTITLE_DROP = 330;
// Negative start times: the card and the first letters are already there in frame 0, the frame that
// messaging apps show as the preview of the video.
const TYPE_WINDOW = [-0.6, 1.6]; // seconds into beat 0
const CARD_IN = [-0.8, 0.2];
const CARET = { w: 8, lead: 4, blinkSpeed: 3.2 };
const CARD_RISE = 40;

const BACKDROP = `
uniform vec3 uTop;
uniform vec3 uBottom;
void main() {
  vec3 c = mix(uBottom, uTop, vUv.y);
  o = vec4(c * (1.0 - 0.18 * length(vUv - 0.5)), 1.0);
}`;

function createCard(ctx, overlay, CARD) {
  const textRight = CARD.x + CARD.w - TEXT_INSET;
  const card = ctx.rect({ ...CARD, color: PAPER, shadow: 0.45, shadowBlur: 90, shadowY: -34 });
  const title = ctx.text(OPENING.title, { x: textRight, y: CARD.y + TITLE_DROP, size: TYPE.headline, font: 'displayBold', color: INK });
  const subtitle = ctx.text(OPENING.subtitle, { x: textRight, y: CARD.y + SUBTITLE_DROP, size: TYPE.body, font: 'text', color: '#4a4f5c' });
  const caret = ctx.rect({ color: ACCENT, radius: 3, w: CARET.w });
  overlay.add(card, title, subtitle, caret);
  return { card, title, subtitle, caret };
}

function placeCaret(s, parts, typed) {
  const at = parts.title.caret(typed);
  const typing = s.at(0) < TYPE_WINDOW[1];
  const blink = 0.5 + 0.5 * Math.sign(Math.sin(s.t * CARET.blinkSpeed));
  parts.caret.x = parts.title.x + at.x - CARET.w - CARET.lead;
  parts.caret.y = parts.title.y + at.top;
  parts.caret.h = at.bottom - at.top;
  parts.caret.alpha = s.k(0, ...CARD_IN) * (typing ? 1 : blink) * (1 - s.k(1, 0.2, 0.8));
}

function playSounds(s, cues, typed) {
  const letters = OPENING.title.length;
  for (let i = 0; i < letters; i++) cues.fire(s, `key${i}`, typed > i, 'type', { gain: 0.6, pan: 0.2 });
  cues.fire(s, 'subtitle', s.at(1) > 0.3, 'pop', { gain: 0.5 });
}

export const opening = {
  id: 'opening',
  title: OPENING.sceneTitle,
  enterWith: 'fade',
  beats: BEATS,
  notes: OPENING.notes,
  create(ctx) {
    const backdrop = ctx.gfx.pass(BACKDROP, {
      uTop: new THREE.Vector3(...hexToRgb(NAVY_TOP)),
      uBottom: new THREE.Vector3(...hexToRgb(NAVY_BOTTOM)),
    });
    const overlay = ctx.overlay();
    const CARD = ctx.view.portrait ? CARD_TALL : CARD_WIDE;
    const parts = createCard(ctx, overlay, CARD);
    const cues = createCues(ctx);
    ctx.audio.defineBed('opening', { pads: [{ kind: 'low', freq: 55, gain: 0.3 }, { kind: 'air', freq: 1200, gain: 0.05 }] });

    return {
      update(s) {
        parts.card.alpha = s.k(0, ...CARD_IN, ease.out3);
        parts.card.y = lerp(CARD.y + CARD_RISE, CARD.y, parts.card.alpha);
        const progress = s.k(0, ...TYPE_WINDOW, ease.lin);
        const typed = progress * parts.title.items.length;
        parts.title.show(progress, { style: 'type', by: 'glyph', stagger: 0 });
        parts.title.alpha = parts.card.alpha;
        parts.subtitle.show(s.k(1, 0.3, 1.5, ease.lin), { by: 'word', stagger: 0.1 });
        placeCaret(s, parts, typed);
        playSounds(s, cues, typed);
      },
      render(target) {
        backdrop.render(target);
        overlay.render(target);
      },
    };
  },
};
