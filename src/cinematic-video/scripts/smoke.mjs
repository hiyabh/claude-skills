// Behaviour check of a built deck in a real (headless) browser, with the live loop, UI and sound on:
// walks every beat with the keyboard, goes back, toggles notes, captions and help, jumps by hash, and
// fails on any console error. Saves screenshots of the UI states for a visual check.
//
//   node <skill>/scripts/smoke.mjs <path-to-deck.html> [--out <dir>]

import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { launchWithGpu } from './lib/chrome.mjs';

const VIEWPORT = { width: 1440, height: 810 };
const READY_TIMEOUT_MS = 120_000;
const TRANSITION_WAIT_MS = 4200;
const BEAT_WAIT_MS = 350;
const UI_WAIT_MS = 500;

const info = (page) => page.evaluate(() => window.__deck.info());

async function walkForward(page, deck) {
  const visited = [];
  for (const scene of deck.scenes) {
    for (let beat = 0; beat < scene.beats; beat++) {
      const at = await info(page);
      visited.push(`${at.scene}:${at.beat}`);
      if (at.scene !== scene.id || at.beat !== beat) throw new Error(`Expected ${scene.id}:${beat} but the deck is at ${at.scene}:${at.beat}.`);
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(beat === scene.beats - 1 ? TRANSITION_WAIT_MS : BEAT_WAIT_MS);
    }
  }
  return visited;
}

async function checkUi(page, outDir) {
  await page.keyboard.press('KeyN');
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(UI_WAIT_MS);
  await page.screenshot({ path: path.join(outDir, 'smoke-notes-captions.png') });
  await page.keyboard.press('KeyN');
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(UI_WAIT_MS);
  await page.screenshot({ path: path.join(outDir, 'smoke-help.png') });
  await page.keyboard.press('Escape');
}

async function checkNavigation(page, deck) {
  const last = deck.scenes[deck.scenes.length - 1];
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(BEAT_WAIT_MS);
  const back = await info(page);
  if (back.scene !== last.id || back.beat !== last.beats - 2) throw new Error(`Back did not step one beat: at ${back.scene}:${back.beat}.`);
  const second = deck.scenes[Math.min(1, deck.scenes.length - 1)];
  await page.evaluate((id) => { location.hash = `#${id}-2`; }, second.id);
  await page.waitForTimeout(TRANSITION_WAIT_MS);
  const jumped = await info(page);
  if (jumped.scene !== second.id || jumped.beat !== 1) throw new Error(`Hash jump failed: at ${jumped.scene}:${jumped.beat}.`);
  return page.evaluate(() => location.hash);
}

async function run(deckPath, outDir) {
  const { browser } = await launchWithGpu('auto');
  const page = await browser.newPage({ viewport: VIEWPORT });
  const errors = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(pathToFileURL(deckPath).href);
    await page.waitForFunction(() => window.__deck && window.__deck.ready, null, { timeout: READY_TIMEOUT_MS });
    await page.evaluate(() => window.__deck.ready);
    const deck = await page.evaluate(() => ({ scenes: window.__deck.scenes.map((s) => ({ id: s.id, beats: s.beats.length })) }));
    await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2, { button: 'right' }); // unlock audio, no advance
    const visited = await walkForward(page, deck);
    await checkUi(page, outDir);
    const hash = await checkNavigation(page, deck);
    const audioError = await page.evaluate(() => String(window.__deck.audio.lastError ?? ''));
    if (audioError) errors.push(`audio: ${audioError}`);
    return { visited, hash, errors };
  } finally {
    await browser.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const deckPath = path.resolve(args.find((arg) => !arg.startsWith('--')) ?? '');
  const outIndex = args.indexOf('--out');
  const outDir = path.resolve(outIndex >= 0 ? args[outIndex + 1] : path.join(path.dirname(deckPath), 'qa', 'out'));
  await mkdir(outDir, { recursive: true });
  const result = await run(deckPath, outDir);
  process.stdout.write(`visited ${result.visited.length} beats: ${result.visited.join(' ')}\nhash after jump: ${result.hash}\n`);
  if (result.errors.length) {
    process.stdout.write(`errors:\n- ${result.errors.join('\n- ')}\nRESULT: FAIL\n`);
    process.exit(1);
  }
  process.stdout.write(`screenshots: ${outDir}\nRESULT: OK\n`);
}

main().catch((error) => {
  process.stderr.write(`smoke test failed: ${error.message}\nRESULT: FAIL\n`);
  process.exit(1);
});
