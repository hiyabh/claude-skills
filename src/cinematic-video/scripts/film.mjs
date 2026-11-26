// Render a built deck to video, frame by frame, from its cut.
//
//   node <skill>/scripts/film.mjs <deckDir> [--size 1920x1080] [--draft] [--name landscape]
//                                 [--crf 20] [--no-subs] [--no-audio]
//
// Reads <deckDir>/dist/deck.html and <deckDir>/video/cut.json. Writes, under <deckDir>/video/build/:
//   <name>-silent.mp4   the picture
//   <name>-sfx.wav      the engine's own sound for the same timeline (mixed later by mix.mjs)
// The run is deterministic: the same cut and seed give the same frames at any size.

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchWithGpu } from './lib/chrome.mjs';
import { findFfmpeg } from './lib/ffmpeg.mjs';

const FULL = { size: '1920x1080', quality: 0.95, crf: 20, preset: 'slow' };
const DRAFT = { size: '640x360', fps: 15, quality: 0.72, crf: 28, preset: 'veryfast' };
const BATCH = 6; // frames per round trip to the browser
const READY_TIMEOUT_MS = 180_000;
const AUDIO_RATE = 48000;

function parseArgs(argv) {
  const value = (name, fallback) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
  };
  const draft = argv.includes('--draft');
  const base = draft ? DRAFT : FULL;
  const [width, height] = value('size', base.size).split('x').map(Number);
  return {
    deckDir: path.resolve(argv.find((a) => !a.startsWith('--')) ?? '.'),
    draft, width, height, quality: base.quality, preset: base.preset,
    crf: Number(value('crf', base.crf)), name: value('name', draft ? 'draft' : 'film'),
    subtitles: !argv.includes('--no-subs'), audio: !argv.includes('--no-audio'),
  };
}

// Seeded Math.random before any deck code runs, so stray randomness cannot differ between renders.
function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function loadCut(deckDir, draft) {
  const file = path.join(deckDir, 'video', 'cut.json');
  let cut;
  try {
    cut = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${error.message}. Run scripts/make-cut.mjs first.`);
  }
  return draft ? { ...cut, fps: DRAFT.fps } : cut;
}

function startEncoder(opts, fps, outFile) {
  const args = ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', opts.preset, '-crf', String(opts.crf), '-pix_fmt', 'yuv420p',
    '-r', String(fps), '-movflags', '+faststart', outFile];
  const child = spawn(findFfmpeg(), args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = once(child, 'close');
  return { child, closed };
}

async function pumpFrames(page, encoder, total, quality) {
  let written = 0;
  while (written < total) {
    const frames = await page.evaluate(async ([count, q]) => {
      const film = window.__deck.film;
      const out = [];
      for (let i = 0; i < count; i++) {
        const state = await film.step();
        out.push(film.capture(q));
        if (state.done) break;
      }
      return out;
    }, [Math.min(BATCH, total - written), quality]);
    for (const frame of frames) {
      if (!encoder.child.stdin.write(Buffer.from(frame, 'base64'))) await once(encoder.child.stdin, 'drain');
    }
    written += frames.length;
    if (written % 150 < BATCH) process.stdout.write(`  ${written}/${total} frames\n`);
  }
  encoder.child.stdin.end();
  const [code] = await encoder.closed;
  if (code !== 0) throw new Error(`ffmpeg exited with code ${code} while encoding. See its message above.`);
  return written;
}

async function openDeck(browser, opts, cut) {
  const page = await browser.newPage({ viewport: { width: opts.width, height: opts.height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(seedRandom, cut.seed ?? 1);
  const url = `${pathToFileURL(path.join(opts.deckDir, 'dist', 'deck.html')).href}?headless&film&px=1`;
  await page.goto(url);
  await page.waitForFunction(() => window.__deck && window.__deck.ready, null, { timeout: READY_TIMEOUT_MS });
  await page.evaluate(() => window.__deck.ready);
  return { page, errors };
}

async function render(opts) {
  const cut = await loadCut(opts.deckDir, opts.draft);
  const outDir = path.join(opts.deckDir, 'video', 'build');
  await mkdir(outDir, { recursive: true });
  const silent = path.join(outDir, `${opts.name}-silent.mp4`);
  const { browser, renderer } = await launchWithGpu('auto');
  try {
    const { page, errors } = await openDeck(browser, opts, cut);
    const info = await page.evaluate(([c, o]) => window.__deck.film.start(c, o), [cut, { subtitles: opts.subtitles }]);
    process.stdout.write(`rendering ${info.frames} frames at ${opts.width}x${opts.height}, ${cut.fps} fps (${renderer})\n`);
    const started = Date.now();
    const frames = await pumpFrames(page, startEncoder(opts, cut.fps, silent), info.frames, opts.quality);
    let sfx = null;
    if (opts.audio) {
      sfx = path.join(outDir, `${opts.name}-sfx.wav`);
      await writeFile(sfx, Buffer.from(await page.evaluate((rate) => window.__deck.film.audio(rate), AUDIO_RATE), 'base64'));
    }
    if (errors.length) throw new Error(`The deck logged errors during the render:\n- ${errors.join('\n- ')}`);
    return { silent, sfx, frames, seconds: (Date.now() - started) / 1000 };
  } finally {
    await browser.close();
  }
}

render(parseArgs(process.argv.slice(2))).then((result) => {
  process.stdout.write(`picture: ${result.silent}\n${result.sfx ? `sound:   ${result.sfx}\n` : ''}`
    + `${result.frames} frames in ${result.seconds.toFixed(0)} s\nRESULT: OK\n`);
}).catch((error) => {
  process.stderr.write(`film render failed: ${error.message}\nRESULT: FAIL\n`);
  process.exit(1);
});
