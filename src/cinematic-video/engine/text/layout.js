// Text layout in logical pixels. Output coordinates are relative to the block anchor: x grows right,
// y grows down, and the anchor is the right/left/centre edge of each line according to `align`.

import { tokenize, runs, clusters } from './bidi.js';
import { cssFont } from './fonts.js';

const FALLBACK_ASCENT = 0.95; // in ems, used when the browser reports no font box
const FALLBACK_DESCENT = 0.3;
const METRIC_SAMPLE = 'אלקHg';

const measurer = document.createElement('canvas').getContext('2d');

function fontMetrics(style) {
  measurer.font = cssFont(style.font, style.size);
  const m = measurer.measureText(METRIC_SAMPLE);
  return {
    ascent: m.fontBoundingBoxAscent || style.size * FALLBACK_ASCENT,
    descent: m.fontBoundingBoxDescent || style.size * FALLBACK_DESCENT,
    space: measurer.measureText(' ').width,
  };
}

function measureToken(tok) {
  measurer.direction = tok.dir;
  tok.w = measurer.measureText(tok.text).width;
  if (!tok.sliceable) {
    tok.parts = [{ offset: 0, w: tok.w }];
    return;
  }
  const letters = clusters(tok.text);
  let before = 0;
  tok.parts = letters.map((_, i) => {
    const after = measurer.measureText(letters.slice(0, i + 1).join('')).width;
    const part = { offset: before, w: after - before };
    before = after;
    return part;
  });
}

function wrap(tokens, maxWidth, space) {
  if (!maxWidth) return [tokens];
  const lines = [[]];
  let width = 0;
  for (const tok of tokens) {
    const gap = tok.glue || width === 0 ? 0 : space;
    if (width + gap + tok.w > maxWidth && width > 0 && !tok.glue) {
      lines.push([]);
      width = 0;
    }
    width += (width === 0 ? 0 : gap) + tok.w;
    lines[lines.length - 1].push(tok);
  }
  return lines;
}

// Assign x (left edge, relative to the line start edge) to every token; returns the line width.
function placeLine(tokens, base, space) {
  let cursor = 0; // distance travelled from the start edge of the line
  const gapBefore = (tok, first) => (first || tok.glue ? 0 : space);
  runs(tokens, base).forEach((run, r) => {
    const widths = run.tokens.reduce((sum, t, i) => sum + t.w + (i ? gapBefore(t, false) : 0), 0);
    cursor += gapBefore(run.tokens[0], r === 0);
    let inner = 0;
    for (const [i, tok] of run.tokens.entries()) {
      inner += i ? gapBefore(tok, false) : 0;
      // Within an opposite-direction run the order is reversed relative to the line flow.
      tok.along = run.opposite ? cursor + widths - inner - tok.w : cursor + inner;
      inner += tok.w;
    }
    cursor += widths;
  });
  return cursor;
}

const ALIGN_SHIFT = { start: 0, center: 0.5, end: 1 };

function toStartSide(align, base) {
  if (align === 'center') return 'center';
  const startIsRight = base === 'rtl';
  return (align === 'right') === startIsRight ? 'start' : 'end';
}

// `along` is measured from the start edge in reading direction; convert to a left-edge x.
function resolveX(tokens, width, base, align) {
  const shift = ALIGN_SHIFT[toStartSide(align, base)] * width;
  for (const tok of tokens) {
    tok.x = base === 'rtl' ? -(tok.along - shift) - tok.w : tok.along - shift;
  }
}

function partBoxes(tok) {
  return tok.parts.map((part) => ({
    x: tok.dir === 'rtl' ? tok.x + tok.w - part.offset - part.w : tok.x + part.offset,
    w: part.w,
  }));
}

// style: { font, size, leading, maxWidth, dir, align }
export function layout(text, style) {
  const metrics = fontMetrics(style);
  const lineHeight = style.size * style.leading;
  const lines = [];
  let width = 0;
  for (const raw of String(text).split('\n')) {
    const tokens = tokenize(raw, style.dir);
    tokens.forEach(measureToken);
    for (const lineTokens of wrap(tokens, style.maxWidth, metrics.space)) {
      const lineWidth = placeLine(lineTokens, style.dir, metrics.space);
      resolveX(lineTokens, lineWidth, style.dir, style.align);
      const top = lines.length * lineHeight;
      lineTokens.forEach((tok) => { tok.boxes = partBoxes(tok); });
      lines.push({ top, baseline: top + metrics.ascent, bottom: top + metrics.ascent + metrics.descent,
        width: lineWidth, tokens: lineTokens });
      width = Math.max(width, lineWidth);
    }
  }
  const height = lines.length ? (lines.length - 1) * lineHeight + metrics.ascent + metrics.descent : 0;
  return { lines, width, height, metrics };
}
