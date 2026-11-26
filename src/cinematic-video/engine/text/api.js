// Text blocks: what scenes use to put words on screen. A block lays out Hebrew or Latin text, rasterises
// it once per resolution, and animates per letter, word or line on the GPU.

import { layout } from './layout.js';
import { rasterize } from './atlas.js';
import { createGlyphMesh } from './glyphs.js';
import { STYLES, applyOut } from './styles.js';
import { clamp, hexToRgb } from '../ease.js';

const MAX_PPU = 3;
const MIN_PPU = 0.5;
const CLIP_OPEN = 1e6;
const DEFAULTS = {
  x: 0, y: 0, size: 64, font: 'display', color: '#ffffff', dir: 'rtl', align: null, valign: 'top',
  maxWidth: 0, leading: 1.15,
};
const VALIGN = { top: () => 0, middle: (l) => -l.height / 2, bottom: (l) => -l.height, baseline: (l) => -l.metrics.ascent };
const UNIT = { glyph: (it) => it.i, word: (it) => it.word, line: (it) => it.line };

const restMotion = () => ({ dx: 0, dy: 0, scale: 1, rot: 0, alpha: 1, blur: 0, clipTop: -CLIP_OPEN, clipBottom: CLIP_OPEN });

// Build one record per letter slice, in reading order.
function collectItems(laidOut, raster, ppu, dy, size) {
  const items = [];
  let word = 0;
  laidOut.lines.forEach((line, lineIndex) => {
    for (const tok of line.tokens) {
      const minX = Math.min(...tok.boxes.map((b) => b.x));
      const maxX = Math.max(...tok.boxes.map((b) => b.x + b.w));
      for (const box of tok.boxes) {
        const left = box.x === minX ? box.x - raster.padLogical : box.x;
        const right = box.x + box.w === maxX ? box.x + box.w + raster.padLogical : box.x + box.w;
        items.push({
          i: items.length, word, line: lineIndex, size, dir: tok.dir,
          box: { x: box.x, w: box.w }, pivot: [tok.x + tok.w / 2, dy + (line.top + line.bottom) / 2],
          rect: [left, dy + line.top - raster.padLogical, right - left, tok.slot.h / ppu],
          uv: [tok.slot.x + raster.pad + (left - tok.x) * ppu, tok.slot.y,
            tok.slot.x + raster.pad + (right - tok.x) * ppu, tok.slot.y + tok.slot.h],
          lineTop: dy + line.top - raster.padLogical * 0.5, lineBottom: dy + line.bottom,
        });
      }
      word++;
    }
  });
  return { items, words: word };
}

export class TextBlock {
  constructor(sys, text, options) {
    this.sys = sys;
    this.style = { ...DEFAULTS, ...options };
    this.style.align ??= this.style.dir === 'rtl' ? 'right' : 'left';
    this.glyphs = createGlyphMesh();
    this.mesh = this.glyphs.mesh;
    this.mesh.position.set(this.style.x, this.style.y, 0);
    this.items = [];
    this.text = null;
    this.set(text);
  }

  get x() { return this.mesh.position.x; }
  set x(v) { this.mesh.position.x = v; }
  get y() { return this.mesh.position.y; }
  set y(v) { this.mesh.position.y = v; }
  get alpha() { return this.glyphs.material.uniforms.uAlpha.value; }
  set alpha(v) { this.glyphs.material.uniforms.uAlpha.value = v; }

  set(text) {
    if (text === this.text) return this;
    this.text = text;
    this.build();
    return this;
  }

  restyle(patch) {
    Object.assign(this.style, patch);
    this.build();
    return this;
  }

  // Lay out, rasterise at the current resolution, and upload the static attributes.
  build() {
    const ppu = clamp(this.sys.ppu, MIN_PPU, MAX_PPU);
    const laidOut = layout(this.text, this.style);
    const raster = rasterize(laidOut, this.style, ppu, this.glyphs.canvas);
    const dy = VALIGN[this.style.valign](laidOut);
    const { items, words } = collectItems(laidOut, raster, ppu, dy, this.style.size);
    Object.assign(this, { items, words, lines: laidOut.lines.length, width: laidOut.width, height: laidOut.height, ppu });
    this.glyphs.resize(items.length);
    this.uploadStatic();
    this.flush(items.map(restMotion));
  }

  uploadStatic() {
    const { canvas } = this.glyphs;
    const color = hexToRgb(this.style.color);
    const rect = this.glyphs.attr('aRect');
    const uv = this.glyphs.attr('aUv');
    const pivot = this.glyphs.attr('aPivot');
    const tint = this.glyphs.attr('aColor');
    this.items.forEach((it, i) => {
      rect.setXYZW(i, ...it.rect);
      uv.setXYZW(i, it.uv[0] / canvas.width, it.uv[1] / canvas.height, it.uv[2] / canvas.width, it.uv[3] / canvas.height);
      pivot.setXY(i, ...it.pivot);
      tint.setXYZ(i, ...color);
    });
    [rect, uv, pivot, tint].forEach((attr) => { attr.needsUpdate = true; });
  }

  flush(motions) {
    const move = this.glyphs.attr('aMove');
    const look = this.glyphs.attr('aLook');
    motions.forEach((m, i) => {
      move.setXYZW(i, m.dx, m.dy, m.scale, m.rot);
      look.setXYZW(i, m.alpha, m.blur, m.clipTop, m.clipBottom);
    });
    move.needsUpdate = true;
    look.needsUpdate = true;
  }

  // p: entrance progress 0..1, q: exit progress 0..1. Units (letters, words or lines) are staggered.
  show(p, { style = 'rise', by = 'word', stagger = 0.08, q = 0 } = {}) {
    const count = { glyph: this.items.length, word: this.words, line: this.lines }[by];
    const span = 1 + stagger * Math.max(0, count - 1);
    const apply = STYLES[style];
    this.flush(this.items.map((it) => {
      const unit = UNIT[by](it);
      const m = restMotion();
      const local = style === 'type' ? p * count - unit : clamp(p * span - stagger * unit);
      apply(it, local, m, this.ppu);
      applyOut(it, clamp(q * span - stagger * unit), m);
      return m;
    }));
    return this;
  }

  // Full control: fn(item, motion) for every letter slice.
  animate(fn) {
    this.flush(this.items.map((it) => {
      const m = restMotion();
      fn(it, m);
      return m;
    }));
    return this;
  }

  // Where a typing caret sits after `typed` letters: { x, top, bottom } in block coordinates.
  caret(typed) {
    const first = this.items[0];
    if (!first) return { x: 0, top: 0, bottom: this.style.size };
    const index = clamp(Math.floor(typed), 0, this.items.length);
    const it = this.items[Math.max(0, index - 1)];
    const before = index === 0;
    const startEdge = it.dir === 'rtl' ? it.box.x + it.box.w : it.box.x;
    const endEdge = it.dir === 'rtl' ? it.box.x : it.box.x + it.box.w;
    return { x: before ? startEdge : endEdge, top: it.lineTop, bottom: it.lineBottom };
  }

  dispose() {
    this.sys.blocks.delete(this);
    this.glyphs.dispose();
  }
}

export function createType(view) {
  const sys = { ppu: 1, blocks: new Set() };
  sys.block = (text, options) => {
    const block = new TextBlock(sys, text, options);
    sys.blocks.add(block);
    return block;
  };
  // Re-rasterise every block after the window or quality changed.
  sys.refresh = () => {
    sys.ppu = view.scale;
    sys.blocks.forEach((block) => block.build());
  };
  return sys;
}
