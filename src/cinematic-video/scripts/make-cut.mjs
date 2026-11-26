// Build the cut of a video from its hand-written timeline and the recorded narration.
//
//   node <skill>/scripts/make-cut.mjs <deckDir>
//
// Reads  <deckDir>/video/timeline.json   { fps, duration, seed, beats: [{ at, scene, beat }],
//                                          speed: [[t, v]], narration: [{ id, at, subs? }], music?, beatGrid? }
//        ("subs": false on a narration line leaves it without subtitles, for when the screen already says it)
//        <deckDir>/video/build/words.json (from narrate.py)
// Writes <deckDir>/video/cut.json: every time snapped to a whole frame, narration files and offsets,
// and word-timed subtitle phrases. Fails on anything that would be heard or seen as a mistake.

import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const MAX_PHRASE_WORDS = 5;
const PHRASE_BREAK = /[.,?!:;]$/;
const MIN_GAP_BETWEEN_LINES = 0.15; // seconds of silence between two narration lines
const BEAT_SNAP_WINDOW = 0.3; // seconds a scene change may move to land on a music beat

async function readJson(file, hint) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${error.message}. ${hint}`);
  }
}

// Before any narration is recorded the cut is silent: enough for an animatic of the picture.
async function readWords(videoDir, timeline) {
  const file = path.join(videoDir, 'build', 'words.json');
  if (existsSync(file)) return readJson(file, 'Run scripts/narrate.py again.');
  process.stdout.write('no narration recorded yet (video/build/words.json is missing): making a silent cut\n');
  timeline.narration = [];
  return { lines: [] };
}

const toFrame = (t, fps) => Math.round(t * fps) / fps;

// Move a time to the nearest beat of the music when one is close enough.
function snapToBeat(t, grid) {
  if (!grid?.length) return t;
  const nearest = grid.reduce((best, beat) => (Math.abs(beat - t) < Math.abs(best - t) ? beat : best), grid[0]);
  return Math.abs(nearest - t) <= BEAT_SNAP_WINDOW ? nearest : t;
}

function planBeats(timeline, grid) {
  const beats = timeline.beats.map((beat, i) => {
    const sceneChange = i > 0 && beat.scene !== timeline.beats[i - 1].scene;
    const at = sceneChange || beat.onBeat ? snapToBeat(beat.at, grid) : beat.at;
    return { at: toFrame(at, timeline.fps), scene: beat.scene, beat: beat.beat };
  });
  beats.forEach((beat, i) => {
    if (i && beat.at <= beats[i - 1].at) throw new Error(`Beat ${beat.scene}:${beat.beat} at ${beat.at}s does not come after the previous beat.`);
  });
  if (beats[0].at !== 0) throw new Error('The first beat must start at 0.');
  return beats;
}

function planNarration(timeline, words) {
  const byId = new Map(words.lines.map((line) => [line.id, line]));
  const placed = timeline.narration.map((entry) => {
    const line = byId.get(entry.id);
    if (!line) throw new Error(`Narration "${entry.id}" is in the timeline but not in words.json. Run narrate.py.`);
    return { id: entry.id, at: toFrame(entry.at, timeline.fps), file: line.file, duration: line.duration, words: line.words, subs: entry.subs !== false };
  });
  placed.forEach((line, i) => {
    const end = line.at + line.duration;
    const next = placed[i + 1];
    if (next && end + MIN_GAP_BETWEEN_LINES > next.at) {
      throw new Error(`Narration "${line.id}" ends at ${end.toFixed(2)}s and runs into "${next.id}" at ${next.at}s. Move "${next.id}" later or shorten the text.`);
    }
    if (end > timeline.duration) throw new Error(`Narration "${line.id}" ends at ${end.toFixed(2)}s, after the video ends (${timeline.duration}s).`);
  });
  return placed;
}

// Split a narration line into short subtitle phrases with absolute word times.
function phrasesOf(line) {
  const phrases = [];
  let current = [];
  const flush = () => {
    if (!current.length) return;
    phrases.push({ t0: current[0].t0, t1: current[current.length - 1].t1, words: current });
    current = [];
  };
  for (const word of line.words) {
    current.push({ w: word.w, t0: +(line.at + word.t0).toFixed(3), t1: +(line.at + word.t1).toFixed(3) });
    if (PHRASE_BREAK.test(word.w) || current.length >= MAX_PHRASE_WORDS) flush();
  }
  flush();
  return phrases;
}

async function main() {
  const deckDir = path.resolve(process.argv[2] ?? '.');
  const videoDir = path.join(deckDir, 'video');
  const timeline = await readJson(path.join(videoDir, 'timeline.json'), 'Write the timeline first (see references/film.md).');
  const words = await readWords(videoDir, timeline);
  const grid = timeline.beatGrid ? await readJson(path.join(videoDir, timeline.beatGrid), 'Check the beatGrid path.') : null;
  const beats = planBeats(timeline, grid);
  const narration = planNarration(timeline, words);
  const cut = {
    fps: timeline.fps, duration: toFrame(timeline.duration, timeline.fps), seed: timeline.seed ?? 1,
    beats, speed: timeline.speed ?? [[0, 1]],
    narration: narration.map(({ id, at, file }) => ({ id, at, file })),
    subs: narration.filter((line) => line.subs).flatMap(phrasesOf), music: timeline.music ?? null,
    ambience: timeline.ambience ?? [],
  };
  await writeFile(path.join(videoDir, 'cut.json'), `${JSON.stringify(cut, null, 1)}\n`);
  const speech = narration.reduce((sum, line) => sum + line.duration, 0);
  process.stdout.write(`cut: ${cut.duration}s, ${beats.length} beats, ${narration.length} narration lines (${speech.toFixed(1)}s of speech), ${cut.subs.length} subtitle phrases\n`);
  beats.forEach((beat) => process.stdout.write(`  ${beat.at.toFixed(2).padStart(6)}s  ${beat.scene}:${beat.beat}\n`));
  narration.forEach((line) => process.stdout.write(`  voice ${line.at.toFixed(2).padStart(6)}s - ${(line.at + line.duration).toFixed(2)}s  ${line.id}\n`));
}

main().catch((error) => {
  process.stderr.write(`make-cut failed: ${error.message}\n`);
  process.exit(1);
});
