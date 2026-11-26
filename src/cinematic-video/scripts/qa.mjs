#!/usr/bin/env node
// Visual QA for a built scene file (dist/deck.html): captures frames, builds contact sheets, checks health.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchWithGpu } from './lib/chrome.mjs';
import { writeSheet, dataUrlToBuffer } from './lib/sheets.mjs';
import { capture, describeBlank, planBeatFrames, planTransition, TRANSITION_STEPS } from './lib/frames.mjs';

const READY_TIMEOUT_MS = 120_000;
const PERF_FRAMES = 60;
const DESKTOP = { width: 1920, height: 1080, deviceScaleFactor: 1 };
const MOBILE = { width: 400, height: 800, deviceScaleFactor: 2 };
const FATAL_MESSAGE = /Shader Error|GLSL|WebGL: INVALID/i;
const ERROR_KEYS = ['consoleErrors', 'pageErrors', 'deckErrors'];
const USAGE = 'Usage: node scripts/qa.mjs <deck.html> [--out dir] [--scene id] [--width 1920] [--height 1080] [--mobile] [--no-perf] [--gpu d3d11|swiftshader|auto]';

function parseArgs(argv) {
  const opts = { gpu: 'auto', perf: true, mobile: false, width: null, height: null, scene: null, out: null, deck: null };
  const valued = { '--out': 'out', '--scene': 'scene', '--width': 'width', '--height': 'height', '--gpu': 'gpu' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (valued[a]) opts[valued[a]] = argv[++i];
    else if (a === '--mobile') opts.mobile = true;
    else if (a === '--no-perf') opts.perf = false;
    else if (a.startsWith('--')) throw new Error(`Unknown option ${a}. ${USAGE}`);
    else opts.deck = a;
  }
  if (!opts.deck) throw new Error(`Missing deck path. ${USAGE}`);
  return opts;
}

function resolveViewport(opts) {
  const base = opts.mobile ? MOBILE : DESKTOP;
  return {
    width: Number(opts.width) || base.width,
    height: Number(opts.height) || base.height,
    deviceScaleFactor: base.deviceScaleFactor,
  };
}

async function captureScene(page, scene, ctx) {
  const tiles = [];
  const blank = [];
  const calls = planBeatFrames(scene);
  for (const call of calls) {
    const shot = await capture(page, call);
    if (shot.blank) blank.push(describeBlank(call, shot));
    if (!shot.url) continue;
    tiles.push({ url: shot.url, label: call.label });
    if (call.final) writeFileSync(join(ctx.out, `${scene.id}-b${call.beat}${ctx.suffix}.jpg`), dataUrlToBuffer(shot.url));
  }
  await writeSheet(page, tiles, ctx.viewport, ctx.out, `${scene.id}-sheet${ctx.suffix}.jpg`);
  return { frames: calls.length, blank };
}

/** Captures transitions into every selected scene except the first scene of the deck. */
async function captureTransitions(page, all, wanted, ctx) {
  const tiles = [];
  const blankByScene = {};
  for (const scene of wanted) {
    const idx = all.findIndex((s) => s.id === scene.id);
    if (idx === 0) continue;
    for (const p of TRANSITION_STEPS) {
      const call = planTransition(all[idx - 1], scene, p);
      const shot = await capture(page, call);
      if (shot.blank) (blankByScene[scene.id] ||= []).push(`into-${describeBlank(call, shot)}`);
      if (shot.url) tiles.push({ url: shot.url, label: call.label });
    }
  }
  await writeSheet(page, tiles, ctx.viewport, ctx.out, `transitions-sheet${ctx.suffix}.jpg`);
  return blankByScene;
}

async function openDeck(browser, opts, viewport, log) {
  const { width, height, deviceScaleFactor } = viewport;
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' || FATAL_MESSAGE.test(m.text())) log.consoleErrors.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => log.pageErrors.push(String((e && e.stack) || e)));
  const url = `${pathToFileURL(resolve(opts.deck)).href}?headless`;
  await page.goto(url, { waitUntil: 'load' });
  await waitForDeck(page, url);
  return page;
}

async function waitForDeck(page, url) {
  await page.waitForFunction(() => window.__deck, null, { timeout: READY_TIMEOUT_MS }).catch(() => {
    throw new Error(`window.__deck never appeared on ${url}. Check the console errors for a startup failure and that the deck exposes the __deck API.`);
  });
  await page.evaluate((ms) => Promise.race([
    window.__deck.ready,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`__deck.ready did not resolve within ${ms} ms; a scene failed to warm up`)), ms)),
  ]), READY_TIMEOUT_MS);
}

async function collect(page, opts, ctx, report) {
  const all = await page.evaluate(() => window.__deck.scenes.map((s) => ({ id: s.id, beats: s.beats })));
  const wanted = opts.scene ? all.filter((s) => s.id === opts.scene) : all;
  if (!wanted.length) throw new Error(`Scene "${opts.scene}" not found. Available scenes: ${all.map((s) => s.id).join(', ')}.`);
  const transBlank = await captureTransitions(page, all, wanted, ctx);
  for (const scene of wanted) {
    const res = await captureScene(page, scene, ctx);
    const blank = [...res.blank, ...(transBlank[scene.id] || [])];
    const ms = opts.perf ? await page.evaluate(([id, n]) => window.__deck.test.perf(id, n), [scene.id, PERF_FRAMES]) : null;
    report.scenes.push({ id: scene.id, beats: scene.beats.length, frames: res.frames, blank, msPerFrame: ms === null ? null : Math.round(ms * 100) / 100 });
  }
}

function isHealthy(report) {
  const noErrors = ERROR_KEYS.every((k) => report[k].length === 0);
  return noErrors && !report.fatal && report.scenes.every((s) => s.blank.length === 0);
}

function summarize(report) {
  const v = report.viewport;
  const lines = [`Deck: ${report.deck}`, `Renderer: ${report.renderer}`, `Viewport: ${v.width}x${v.height} @${v.deviceScaleFactor}x`];
  for (const s of report.scenes) {
    lines.push(`  ${s.id.padEnd(14)} beats=${s.beats} frames=${s.frames} blank=${s.blank.length} ms/frame=${s.msPerFrame ?? 'n/a'}`);
  }
  lines.push(ERROR_KEYS.map((k) => `${k}=${report[k].length}`).join(' '));
  for (const k of ERROR_KEYS) report[k].slice(0, 5).forEach((e) => lines.push(`  ${k}: ${String(e).split('\n')[0]}`));
  for (const s of report.scenes) s.blank.slice(0, 5).forEach((b) => lines.push(`  blank ${s.id}: ${b}`));
  if (report.fatal) lines.push(`FATAL: ${report.fatal}`);
  lines.push(report.ok ? 'RESULT: OK' : 'RESULT: FAIL');
  return lines.join('\n');
}

async function runQa(opts) {
  if (!existsSync(opts.deck)) throw new Error(`Deck file not found: ${opts.deck}. Pass the path to a built deck .html file.`);
  const viewport = resolveViewport(opts);
  const out = resolve(opts.out || join(dirname(resolve(opts.deck)), 'qa', 'out'));
  mkdirSync(out, { recursive: true });
  const ctx = { out, viewport, suffix: opts.mobile ? '-mobile' : '' };
  const { browser, renderer, mode } = await launchWithGpu(opts.gpu);
  console.log(`GPU mode ${mode}: ${renderer}`);
  const report = { deck: resolve(opts.deck), renderer, viewport, scenes: [], consoleErrors: [], pageErrors: [], deckErrors: [], ok: false };
  await runInBrowser(browser, opts, ctx, report);
  report.ok = isHealthy(report);
  writeFileSync(join(out, `report${ctx.suffix}.json`), JSON.stringify(report, null, 2));
  return report;
}

async function runInBrowser(browser, opts, ctx, report) {
  const log = { consoleErrors: [], pageErrors: [] };
  let page = null;
  try {
    page = await openDeck(browser, opts, ctx.viewport, log);
    await collect(page, opts, ctx, report);
  } catch (err) {
    report.fatal = err.message;
  }
  report.consoleErrors = log.consoleErrors;
  report.pageErrors = log.pageErrors;
  report.deckErrors = page ? await page.evaluate(() => [...window.__deck.test.errors]).catch(() => []) : [];
  await browser.close();
}

async function main() {
  const report = await runQa(parseArgs(process.argv.slice(2)));
  console.log(summarize(report));
  process.exit(report.ok ? 0 : 1);
}

main().catch((err) => {
  console.error(`QA failed: ${err.message}`);
  process.exit(1);
});
