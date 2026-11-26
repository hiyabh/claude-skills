// Rasterises each word of a text block once into a canvas atlas. Words are drawn whole so the browser
// shapes them (kerning, niqqud placement, bidi inside a word); per-letter quads later sample horizontal
// slices of the word bitmap.

import { cssFont } from './fonts.js';

const ATLAS_MIN_WIDTH = 1024;
const ATLAS_MAX_WIDTH = 4096;
const PAD_EMS = 0.32; // room for marks and overhang around every word

const nextPow2 = (n) => 2 ** Math.ceil(Math.log2(Math.max(1, n)));

function planSlots(tokens, pad, rowHeight, atlasWidth) {
  let x = 0;
  let y = 0;
  for (const tok of tokens) {
    const w = Math.ceil(tok.pxW) + pad * 2;
    if (x + w > atlasWidth && x > 0) {
      x = 0;
      y += rowHeight;
    }
    tok.slot = { x, y, w, h: rowHeight };
    x += w;
  }
  return y + rowHeight;
}

function drawToken(ctx, tok, pad, ascentPx) {
  const baseline = tok.slot.y + pad + ascentPx;
  ctx.direction = tok.dir;
  ctx.textAlign = tok.dir === 'rtl' ? 'right' : 'left';
  const x = tok.dir === 'rtl' ? tok.slot.x + pad + tok.pxW : tok.slot.x + pad;
  ctx.fillText(tok.text, x, baseline);
}

// Draw every token of `laidOut` at `ppu` device pixels per logical pixel.
// Returns { canvas, pad } and stores tok.slot (atlas pixels) on each token.
export function rasterize(laidOut, style, ppu, canvas = document.createElement('canvas')) {
  const tokens = laidOut.lines.flatMap((line) => line.tokens);
  const pad = Math.ceil(style.size * PAD_EMS * ppu);
  const ascentPx = laidOut.metrics.ascent * ppu;
  const rowHeight = Math.ceil((laidOut.metrics.ascent + laidOut.metrics.descent) * ppu) + pad * 2;
  tokens.forEach((tok) => { tok.pxW = tok.w * ppu; });
  const widest = tokens.reduce((max, tok) => Math.max(max, tok.pxW + pad * 2), 0);
  const atlasWidth = Math.min(ATLAS_MAX_WIDTH, Math.max(ATLAS_MIN_WIDTH, nextPow2(widest)));
  const atlasHeight = nextPow2(planSlots(tokens, pad, rowHeight, atlasWidth));

  canvas.width = atlasWidth;
  canvas.height = atlasHeight;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, atlasWidth, atlasHeight);
  ctx.font = cssFont(style.font, style.size * ppu);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  tokens.forEach((tok) => drawToken(ctx, tok, pad, ascentPx));
  return { canvas, pad, padLogical: pad / ppu };
}
