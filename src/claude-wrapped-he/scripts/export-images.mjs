#!/usr/bin/env node
// Exports every slide of the built page as PNG: 1080x1920 (9:16) and 1080x1080 (1:1).
// Runs the user's own Chrome (or Edge) headless through playwright-core, so no browser download is needed.
// Usage: node export-images.mjs [--year 2026] [--safe] [--only 9:16|1:1]
//   --safe skips the slides that show private text (first prompt, project names, chat title, longest session).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ENGINE, ROOT, OUT_PORTRAIT, OUT_SQUARE, say, fail } from './paths.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const SAFE = argv.includes('--safe');
const ONLY = opt('only', null);
const SETTLE_MS = 5200;      // longest slide animation (typed prompt, count-ups, trait bars) finishes by ~4s
const PRIVATE = new Set(['first', 'projects', 'chat', 'bigday']);
const NAMES = {
  cover: 'פתיחה', intro: 'שנה גדולה', first: 'הפרומפט הראשון', days: 'ימים פעילים', quiz: 'חידון', hours: 'שעות',
  words: 'פרומפטים ומילים', 'model-tease': 'המודל - רמז', model: 'המודל המוביל', projects: 'פרויקטים', chat: 'האפליקציה',
  skills: 'סקילים', tools: 'כלים', usecases: "ז'אנרים", langs: 'שפות', clock: 'השעון', bigday: 'היום הגדול',
  receipts: 'הקבלות', value: 'שווי', toppct: 'דירוג', 'persona-tease': 'האישיות - רמז', persona: 'האישיות',
};

const EXPORT_CSS = `.bars,.chrome .btns,.nav,.paused-ind,#startBtn{display:none!important}
.slide[data-i="0"] .small{display:none!important}`;
const SQUARE_CSS = `.stage{width:calc(100vh*9/16)!important;height:100vh!important;aspect-ratio:auto!important;max-width:none!important;
overflow:visible!important;border-radius:0!important;box-shadow:none!important}
.slide,.slide .shapes{overflow:visible!important}
.grain{left:-80vw!important;right:-80vw!important}
#backdrop{display:none!important}`;

function findPage() {
  const year = opt('year', null);
  const files = fs.existsSync(ROOT) ? fs.readdirSync(ROOT).filter(f => /^claude-wrapped-\d{4}\.html$/.test(f)) : [];
  const pick = year ? `claude-wrapped-${year}.html` : files.sort().pop();
  if (!pick || !fs.existsSync(path.join(ROOT, pick))) fail('לא מצאתי דף סיכום. הרץ קודם: node build.mjs');
  return path.join(ROOT, pick);
}

async function launch() {
  let chromium;
  try { ({ chromium } = createRequire(path.join(ENGINE, 'package.json'))('playwright-core')); }
  catch { fail('חסר playwright-core. הרץ: node setup.mjs'); }
  let reason = '';
  for (const channel of ['chrome', 'msedge']) {
    try { return await chromium.launch({ channel, headless: true }); } catch (e) { reason ||= String(e.message || e).split('\n')[0]; }
  }
  fail(`לא הצלחתי להפעיל Google Chrome או Microsoft Edge, וצריך אחד מהם כדי לצלם את השקפים.\nהסיבה: ${reason}`);
}

async function openPage(browser, url, size, css) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 2 });
  await page.goto(url);
  await page.addStyleTag({ content: css });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  return page;
}

const matchBackground = page => page.evaluate(() => {
  const s = document.querySelector('.slide.active');
  if (s) document.body.style.background = getComputedStyle(s).backgroundColor;
});

async function shootSlides(page, dir, square) {
  const ids = await page.evaluate(() => S.map(s => s.id));
  let n = 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (id === 'summary' || (SAFE && PRIVATE.has(id))) continue;
    if (i > 0) {
      await page.evaluate(k => Player.go(k), i);
      if (n === 1) await page.keyboard.press('p'); // pause once, right after the story starts
      if (id === 'quiz') await page.evaluate(() => document.querySelector('.slide.active .opt[data-right="true"]')?.click());
    }
    if (square) await matchBackground(page);
    await page.waitForTimeout(i === 0 ? 1200 : SETTLE_MS);
    n++;
    await page.screenshot({ path: path.join(dir, `${String(n).padStart(2, '0')} - ${NAMES[id] || id}.png`) });
  }
  return n;
}

// The share card itself, drawn by the page on a 1080x1920 canvas; the square version gets a blurred fill.
async function saveCard(page, dir, n, square) {
  const idx = await page.evaluate(() => S.findIndex(s => s.id === 'summary'));
  await page.evaluate(k => Player.go(k), idx);
  await page.waitForFunction(() => document.querySelector('#cardImg')?.complete && document.querySelector('#cardImg').naturalWidth > 0);
  await page.waitForTimeout(600);
  const b64 = await page.evaluate(async sq => {
    const img = document.querySelector('#cardImg');
    if (!sq) { const buf = await (await fetch(img.src)).arrayBuffer(); let s = ''; new Uint8Array(buf).forEach(b => { s += String.fromCharCode(b); }); return btoa(s); }
    const c = document.createElement('canvas'); c.width = c.height = 1080; const x = c.getContext('2d');
    x.filter = 'blur(48px) brightness(.55)'; x.drawImage(img, -60, -(1920 * 1200 / 1080 - 1080) / 2, 1200, 1920 * 1200 / 1080);
    x.filter = 'none'; const h = 1000, w = h * 1080 / 1920; x.drawImage(img, (1080 - w) / 2, 40, w, h);
    return c.toDataURL('image/png').split(',')[1];
  }, square);
  fs.writeFileSync(path.join(dir, `${String(n + 1).padStart(2, '0')} - כרטיס סיכום.png`), Buffer.from(b64, 'base64'));
}

async function exportFormat(browser, url, label, dir, size, square) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.png')) fs.rmSync(path.join(dir, f));
  const page = await openPage(browser, url, size, EXPORT_CSS + (square ? SQUARE_CSS : ''));
  const n = await shootSlides(page, dir, square);
  await saveCard(page, dir, n, square);
  await page.close();
  say(`${label}: ${n + 1} תמונות ב-${dir}`);
}

async function main() {
  const url = pathToFileURL(findPage()).href + '?mute=1';
  const browser = await launch();
  try {
    if (ONLY !== '1:1') await exportFormat(browser, url, '9:16', OUT_PORTRAIT, { width: 540, height: 960 }, false);
    if (ONLY !== '9:16') await exportFormat(browser, url, '1:1', OUT_SQUARE, { width: 540, height: 540 }, true);
  } finally { await browser.close(); }
  if (SAFE) say('מצב בטוח: דילגתי על השקפים עם הפרומפט הראשון, שמות הפרויקטים וכותרות השיחות.');
}

main();
