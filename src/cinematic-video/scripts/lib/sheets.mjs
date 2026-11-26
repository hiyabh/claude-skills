// Contact-sheet composition. Runs inside the page on a 2D canvas, so no native image library is needed.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SHEET_COLUMNS = 3;
const TILE_LANDSCAPE = { w: 640, h: 360 };
const TILE_PORTRAIT = { w: 360, h: 640 };
const SHEET_JPEG_QUALITY = 0.88;

export function tileSizeFor(viewport) {
  return viewport.height > viewport.width ? TILE_PORTRAIT : TILE_LANDSCAPE;
}

const STRIP_HEIGHT = 22;

// The functions below are serialised and executed inside the page (they cannot use Node scope).
async function drawTile(ctx, tile, box, strip) {
  const img = new Image();
  img.src = tile.url;
  await img.decode();
  const scale = Math.min(box.w / img.width, (box.h - strip) / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, box.x + (box.w - w) / 2, box.y + strip + (box.h - strip - h) / 2, w, h);
  ctx.fillStyle = '#1b1b1b';
  ctx.fillRect(box.x, box.y, box.w, strip);
  ctx.fillStyle = '#fff';
  ctx.fillText(tile.label, box.x + 6, box.y + strip / 2);
  ctx.strokeStyle = '#444';
  ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
}

async function drawSheet({ tiles, cols, tw, th, quality, strip }) {
  const rows = Math.max(1, Math.ceil(tiles.length / cols));
  const canvas = document.createElement('canvas');
  canvas.width = cols * tw;
  canvas.height = rows * th;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = '14px monospace';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < tiles.length; i++) {
    const box = { x: (i % cols) * tw, y: Math.floor(i / cols) * th, w: tw, h: th };
    await drawTile(ctx, tiles[i], box, strip);
  }
  return canvas.toDataURL('image/jpeg', quality);
}

function browserSource(args) {
  return `(async () => { ${drawTile}
${drawSheet}
return drawSheet(${JSON.stringify(args)}); })()`;
}

export function dataUrlToBuffer(dataUrl) {
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
}

/** Builds one contact sheet from [{ url, label }] tiles and writes it to outDir/fileName. */
export async function writeSheet(page, tiles, viewport, outDir, fileName) {
  if (!tiles.length) return null;
  const { w, h } = tileSizeFor(viewport);
  const url = await page.evaluate(browserSource({
    tiles, cols: SHEET_COLUMNS, tw: w, th: h, quality: SHEET_JPEG_QUALITY, strip: STRIP_HEIGHT,
  }));
  const file = join(outDir, fileName);
  writeFileSync(file, dataUrlToBuffer(url));
  return file;
}
