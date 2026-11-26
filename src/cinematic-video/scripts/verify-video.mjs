#!/usr/bin/env node
// Verify a rendered video: frame count, A/V sync, first frame, loudness, size, contact sheet.
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { findFfmpeg, run, probe, measureLoudness } from './lib/ffmpeg.mjs';

const LUFS_TARGET = -14;
const LUFS_TOLERANCE = 1.5;
const TRUE_PEAK_MAX = -1;
const MAX_SIZE_MB = 60;
const FRAME_TOLERANCE = 1;
const BLANK_VARIANCE_MIN = 4;
const THUMB = { w: 64, h: 36 };
const SHEET_COLUMNS = 4;
const SHEET_THUMB_WIDTH = 480;
const BYTES_PER_MB = 1048576;

const results = [];
const report = (status, msg) => { results.push(status); console.log(`${status.padEnd(4)} ${msg}`); };
const check = (ok, msg) => report(ok ? 'PASS' : 'FAIL', msg);

function parseArgs(argv) {
  const opts = { fps: 30, every: 2 };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]);
  }
  opts.fps = Number(opts.fps);
  opts.every = Number(opts.every);
  return { file: pos[0], opts };
}

function checkFrames(info, opts) {
  const dur = info.video.duration;
  const expected = Math.round(dur * opts.fps);
  const n = info.video.frames;
  check(Math.abs(n - expected) <= FRAME_TOLERANCE, `frame count ${n} vs round(${dur.toFixed(3)}s x ${opts.fps}) = ${expected}`);
  if (!opts.cut) return;
  const cut = JSON.parse(readFileSync(resolve(opts.cut), 'utf8'));
  const want = Math.round(cut.duration * opts.fps);
  check(Math.abs(n - want) <= FRAME_TOLERANCE, `frame count ${n} vs cut.json ${cut.duration}s x ${opts.fps} = ${want}`);
}

function checkSync(info, opts) {
  if (!info.audio) return report('WARN', 'no audio stream');
  const frame = 1 / opts.fps;
  const diff = Math.abs(info.audio.duration - info.video.duration);
  check(diff < frame, `audio/video duration diff ${(diff * 1000).toFixed(1)} ms (limit ${(frame * 1000).toFixed(1)} ms)`);
}

async function checkFirstFrame(ffmpeg, file) {
  const args = ['-v', 'error', '-i', file, '-frames:v', '1', '-vf', `scale=${THUMB.w}:${THUMB.h}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'];
  const { stdout } = await run(ffmpeg, args);
  const mean = stdout.reduce((a, b) => a + b, 0) / stdout.length;
  const variance = stdout.reduce((a, b) => a + (b - mean) ** 2, 0) / stdout.length;
  check(variance > BLANK_VARIANCE_MIN, `frame 0 content: luma mean ${mean.toFixed(1)}, variance ${variance.toFixed(1)} (min ${BLANK_VARIANCE_MIN})`);
}

async function checkLoudness(file, info) {
  if (!info.audio) return report('WARN', 'loudness not measured (no audio)');
  const m = await measureLoudness(file);
  check(Math.abs(m.I - LUFS_TARGET) <= LUFS_TOLERANCE, `integrated loudness ${m.I.toFixed(1)} LUFS (target ${LUFS_TARGET} +/- ${LUFS_TOLERANCE})`);
  check(m.TP < TRUE_PEAK_MAX, `true peak ${m.TP.toFixed(1)} dBTP (limit ${TRUE_PEAK_MAX})`);
}

function checkSize(file) {
  const mb = statSync(file).size / BYTES_PER_MB;
  const msg = `file size ${mb.toFixed(2)} MB`;
  if (mb > MAX_SIZE_MB) report('WARN', `${msg} (over ${MAX_SIZE_MB} MB: too big for WhatsApp)`); else check(true, msg);
}

async function makeSheet(ffmpeg, file, info, opts) {
  const frames = Math.ceil(info.video.duration / opts.every);
  const rows = Math.ceil(frames / SHEET_COLUMNS);
  const vf = `fps=1/${opts.every},scale=${SHEET_THUMB_WIDTH}:-1,tile=${SHEET_COLUMNS}x${rows}`;
  await run(ffmpeg, ['-y', '-v', 'error', '-i', file, '-vf', vf, '-frames:v', '1', '-q:v', '3', resolve(opts.sheet)]);
  console.log(`INFO contact sheet ${SHEET_COLUMNS}x${rows} (${frames} frames): ${resolve(opts.sheet)}`);
}

async function main() {
  const { file, opts } = parseArgs(process.argv.slice(2));
  if (!file) { console.error('Usage: node verify-video.mjs <final.mp4> [--cut cut.json] [--fps 30] [--sheet out.jpg] [--every 2]'); process.exit(2); }
  const ffmpeg = findFfmpeg();
  const info = await probe(file);
  if (!info.video) { check(false, 'no video stream'); process.exit(1); }
  console.log(`${file}: ${info.video.width}x${info.video.height} @ ${info.video.fps.toFixed(2)} fps, ${info.duration.toFixed(2)} s`);
  checkFrames(info, opts);
  checkSync(info, opts);
  await checkFirstFrame(ffmpeg, file);
  await checkLoudness(file, info);
  checkSize(file);
  if (opts.sheet) await makeSheet(ffmpeg, file, info, opts);
  const failed = results.filter((r) => r === 'FAIL').length;
  console.log(failed ? `RESULT: ${failed} FAIL` : 'RESULT: all checks passed');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(`verify failed: ${e.message}`); process.exit(1); });
