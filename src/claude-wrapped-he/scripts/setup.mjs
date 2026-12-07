#!/usr/bin/env node
// Installs the pinned upstream Claude Wrapped engine into ~/claude-wrapped/.engine and applies the Hebrew layer.
// Safe to run again: it skips work that is already done for this pinned version.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { UPSTREAM, UPSTREAM_SHA, SKILL_VERSION, ENGINE, APP, say, fail } from './paths.mjs';
import * as tplPatch from './he/template-patch.mjs';
import * as commonPatch from './he/common-patch.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILES = ['scripts/wrapped.mjs', 'scripts/scan-worker.mjs', 'scripts/chat-export.mjs', 'scripts/common.mjs',
  'assets/template.html', 'assets/ais-logo-on-dark.png', 'assets/ais-logo-on-light.png', 'LICENSE'];
const MARKER = path.join(ENGINE, 'installed.json');
const PLAYWRIGHT = 'playwright-core@1.65.1';

// The upstream renderer always reads template.html; this switch adds a Hebrew mode next to it.
const WRAPPED_OLD = `const tpl = fs.readFileSync(path.join(SKILL, 'assets', 'template.html'), 'utf8');
const b64 = f => fs.readFileSync(path.join(SKILL, 'assets', f)).toString('base64');
const html = tpl
  .replace('/*__WRAPPED_DATA__*/null', JSON.stringify(data).replace(/</g, '\\\\u003c'))`;
const WRAPPED_NEW = `const HEBREW = arg('lang', 'en') === 'he';
const pageData = HEBREW ? (await import('./he/he.mjs')).localizeHe(data) : data;
const tpl = fs.readFileSync(path.join(SKILL, 'assets', HEBREW ? 'template.he.html' : 'template.html'), 'utf8');
const b64 = f => fs.readFileSync(path.join(SKILL, 'assets', f)).toString('base64');
const html = tpl
  .replace('/*__WRAPPED_DATA__*/null', JSON.stringify(pageData).replace(/</g, '\\\\u003c'))`;

function replaceExact(text, pairs, label) {
  for (const [oldText, newText, expected = 1] of pairs) {
    const found = text.split(oldText).length - 1;
    if (found !== expected) fail(`ההתקנה נעצרה: הקוד של ${label} השתנה (${found}/${expected}).\nהסקיל נעול לגרסה ${UPSTREAM_SHA.slice(0, 7)}. מחק את ${ENGINE} ונסה שוב.`);
    text = text.split(oldText).join(newText);
  }
  return text;
}

async function download() {
  for (const rel of FILES) {
    const url = `https://raw.githubusercontent.com/${UPSTREAM}/${UPSTREAM_SHA}/${rel}`;
    let res;
    try { res = await fetch(url); } catch (e) { fail(`לא הצלחתי להוריד את ${rel}: אין חיבור לאינטרנט? (${e.message})`); }
    if (!res.ok) fail(`לא הצלחתי להוריד את ${rel} מ-GitHub (קוד ${res.status}). נסה שוב בעוד כמה דקות.`);
    const dest = path.join(APP, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  }
}

function applyHebrew() {
  const common = path.join(APP, 'scripts', 'common.mjs');
  let c = fs.readFileSync(common, 'utf8');
  if (!c.includes(commonPatch.MARK)) fs.writeFileSync(common, replaceExact(c, commonPatch.REPLACEMENTS, 'common.mjs'));

  const wrapped = path.join(APP, 'scripts', 'wrapped.mjs');
  const w = fs.readFileSync(wrapped, 'utf8');
  if (!w.includes("arg('lang'")) fs.writeFileSync(wrapped, replaceExact(w, [[WRAPPED_OLD, WRAPPED_NEW]], 'wrapped.mjs'));

  fs.mkdirSync(path.join(APP, 'scripts', 'he'), { recursive: true });
  fs.copyFileSync(path.join(HERE, 'he', 'he.mjs'), path.join(APP, 'scripts', 'he', 'he.mjs'));

  let t = replaceExact(fs.readFileSync(path.join(APP, 'assets', 'template.html'), 'utf8'), tplPatch.REPLACEMENTS, 'template.html');
  const start = t.indexOf('  async function draw() {'), end = t.indexOf('  function roundRect(');
  if (start < 0 || end < start) fail('ההתקנה נעצרה: לא נמצא כרטיס השיתוף בתבנית.');
  fs.writeFileSync(path.join(APP, 'assets', 'template.he.html'), t.slice(0, start) + tplPatch.CARD_DRAW + t.slice(end));
}

function installBrowserDriver() {
  if (fs.existsSync(path.join(ENGINE, 'node_modules', 'playwright-core'))) return true;
  fs.writeFileSync(path.join(ENGINE, 'package.json'), JSON.stringify({ name: 'claude-wrapped-he-engine', private: true }, null, 2));
  try {
    execSync(`npm install --no-audit --no-fund --loglevel=error ${PLAYWRIGHT}`, { cwd: ENGINE, stdio: 'inherit', shell: true });
    return true;
  } catch {
    say('אזהרה: לא הצלחתי להתקין את playwright-core, ולכן ייצוא התמונות לא יעבוד. הדף עצמו כן ייבנה.');
    return false;
  }
}

async function main() {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 18) fail(`צריך Node 18 ומעלה, ומותקן ${process.versions.node}. אפשר להוריד מ-https://nodejs.org (גרסת LTS).`);
  const done = fs.existsSync(MARKER) && JSON.parse(fs.readFileSync(MARKER, 'utf8'));
  const fresh = !(done && done.sha === UPSTREAM_SHA && done.skill === SKILL_VERSION);
  if (fresh) {
    fs.rmSync(APP, { recursive: true, force: true });
    say(`מוריד את מנוע Claude Wrapped (גרסה ${UPSTREAM_SHA.slice(0, 7)})...`);
    await download();
    applyHebrew();
  }
  const images = installBrowserDriver();
  fs.writeFileSync(MARKER, JSON.stringify({ sha: UPSTREAM_SHA, skill: SKILL_VERSION, images, at: new Date().toISOString() }, null, 2));
  say(fresh ? 'ההתקנה הושלמה.' : 'המנוע כבר מותקן.', `מנוע: ${APP}`);
}

main();
