#!/usr/bin/env node
// Audio mix: narration + sfx + ducked music -> loudnorm -> mux onto the silent video.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { findFfmpeg, run, probe, asciiTemp, measureLoudness, secToMs } from './lib/ffmpeg.mjs';

const SAMPLE_RATE = 48000;
const TARGET = { I: -14, TP: -1.5, LRA: 9 };
const MUSIC_FADE_IN = 1.5;
const MUSIC_FADE_OUT = 2.5;
const AMBIENCE = { fadeIn: 1.2, fadeOut: 1.6, gain: 0.2 };
const DUCK = { threshold: 0.04, ratio: 8, attack: 20, release: 400 };
const DEFAULTS = { 'music-gain': 0.5, 'music-offset': 0, 'sfx-gain': 0.8 };
const CHAIN_SEP = ';' + String.fromCharCode(10);
const FLAG_ONLY = new Set(['no-loudnorm']);

function parseArgs(argv) {
  const opts = { ...DEFAULTS };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { pos.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    opts[k] = FLAG_ONLY.has(k) ? true : argv[++i];
  }
  for (const k of Object.keys(DEFAULTS)) opts[k] = Number(opts[k]);
  return { deckDir: pos[0], opts };
}

function usage(msg) {
  console.error(`${msg}\nUsage: node mix.mjs <deckDir> --video <silent.mp4> --out <final.mp4> [--sfx f.wav] [--music f] [--music-gain 0.5] [--music-offset 0] [--sfx-gain 0.8] [--no-loudnorm]`);
  process.exit(2);
}

function loadCut(deckDir) {
  const p = join(deckDir, 'video', 'cut.json');
  try { return JSON.parse(readFileSync(p, 'utf8')); }
  catch (e) { throw new Error(`Cannot read ${p}: ${e.message}. Build the cut first (cut.json with narration[] and duration).`); }
}

function narrationChains(lines, withSidechain) {
  const inputs = [];
  const chains = lines.map((l, i) => {
    inputs.push('-i', resolve(l.abs));
    return `[${i}:a]aresample=${SAMPLE_RATE},aformat=channel_layouts=stereo,adelay=${secToMs(l.at)}:all=1[n${i}]`;
  });
  const ins = lines.map((_, i) => `[n${i}]`).join('');
  const tail = withSidechain ? ',asplit=2[narr][narrsc]' : '[narr]';
  chains.push(`${ins}amix=inputs=${lines.length}:normalize=0:duration=longest${tail}`);
  return { inputs, chains };
}

// One looped, faded bed per entry of cut.ambience: { file, from, to, gain? }.
function ambienceChains(beds, deckDir, firstIndex) {
  const inputs = [];
  const chains = beds.map((bed, i) => {
    const length = bed.to - bed.from;
    if (!(length > 0)) throw new Error(`Ambience "${bed.file}" must end after it starts (from ${bed.from}, to ${bed.to}).`);
    inputs.push('-stream_loop', '-1', '-t', String(length), '-i', resolve(deckDir, 'video', bed.file));
    return `[${firstIndex + i}:a]aresample=${SAMPLE_RATE},aformat=channel_layouts=stereo,volume=${bed.gain ?? AMBIENCE.gain},`
      + `afade=t=in:d=${AMBIENCE.fadeIn},afade=t=out:st=${Math.max(0, length - AMBIENCE.fadeOut)}:d=${AMBIENCE.fadeOut},`
      + `adelay=${secToMs(bed.from)}:all=1[amb${i}]`;
  });
  return { inputs, chains, buses: beds.map((_, i) => `[amb${i}]`) };
}

/** Builds { inputs: [args...], graph: string } for the pre-master mix. */
function buildGraph({ cut, deckDir, opts, duration }) {
  const lines = (cut.narration || []).map((l) => ({ ...l, abs: resolve(deckDir, 'video', l.file) }));
  const hasNarr = lines.length > 0;
  let inputs = [];
  const chains = [];
  const buses = [];
  if (hasNarr) {
    const n = narrationChains(lines, Boolean(opts.music));
    inputs = n.inputs; chains.push(...n.chains); buses.push('[narr]');
  }
  let idx = lines.length;
  if (opts.sfx) {
    inputs.push('-i', resolve(opts.sfx));
    chains.push(`[${idx}:a]aresample=${SAMPLE_RATE},aformat=channel_layouts=stereo,volume=${opts['sfx-gain']}[sfx]`);
    buses.push('[sfx]'); idx++;
  }
  const beds = ambienceChains(cut.ambience || [], deckDir, idx);
  inputs.push(...beds.inputs); chains.push(...beds.chains); buses.push(...beds.buses); idx += beds.buses.length;
  if (opts.music) {
    inputs.push('-ss', String(opts['music-offset']), '-stream_loop', '-1', '-t', String(duration), '-i', resolve(opts.music));
    chains.push(musicChain(idx, opts, duration, hasNarr));
    buses.push('[mus]');
  }
  if (!buses.length) throw new Error('Nothing to mix: cut.json has no narration and no --sfx/--music was given.');
  chains.push(finalBus(buses, duration));
  return { inputs, graph: chains.join(CHAIN_SEP) };
}

function finalBus(buses, duration) {
  return `${buses.join('')}amix=inputs=${buses.length}:normalize=0:duration=longest,apad=whole_dur=${duration},atrim=0:${duration},asetpts=N/SR/TB[mix]`;
}

function musicChain(idx, opts, duration, hasNarr) {
  const fadeOutAt = Math.max(0, duration - MUSIC_FADE_OUT);
  const base = `[${idx}:a]aresample=${SAMPLE_RATE},aformat=channel_layouts=stereo,volume=${opts['music-gain']},` +
    `atrim=0:${duration},afade=t=in:d=${MUSIC_FADE_IN},afade=t=out:st=${fadeOutAt}:d=${MUSIC_FADE_OUT}`;
  if (!hasNarr) return `${base}[mus]`;
  const d = DUCK;
  return `${base}[musraw];[musraw][narrsc]sidechaincompress=threshold=${d.threshold}:ratio=${d.ratio}:attack=${d.attack}:release=${d.release}[mus]`;
}

async function renderPremix(ffmpeg, tmp, spec) {
  const filterFile = join(tmp, 'mix.filter');
  writeFileSync(filterFile, spec.graph);
  const out = join(tmp, 'premix.wav');
  await run(ffmpeg, ['-y', '-hide_banner', '-nostats', ...spec.inputs, '-/filter_complex', filterFile,
    '-map', '[mix]', '-ar', String(SAMPLE_RATE), '-ac', '2', '-c:a', 'pcm_f32le', out]);
  return out;
}

async function normalize(ffmpeg, tmp, premix) {
  const m = await measureLoudness(premix, TARGET);
  const af = `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}:measured_I=${m.I}:measured_TP=${m.TP}` +
    `:measured_LRA=${m.LRA}:measured_thresh=${m.thresh}:offset=${m.offset}:linear=true,aresample=${SAMPLE_RATE}`;
  const out = join(tmp, 'normed.wav');
  await run(ffmpeg, ['-y', '-hide_banner', '-nostats', '-i', premix, '-af', af, '-ar', String(SAMPLE_RATE), '-ac', '2', '-c:a', 'pcm_f32le', out]);
  return out;
}

async function mux(ffmpeg, video, audio, out, duration) {
  await run(ffmpeg, ['-y', '-hide_banner', '-nostats', '-i', video, '-i', audio, '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', String(SAMPLE_RATE), '-ac', '2',
    '-t', duration.toFixed(3), '-movflags', '+faststart', out]);
}

async function main() {
  const { deckDir, opts } = parseArgs(process.argv.slice(2));
  if (!deckDir || !opts.video || !opts.out) usage('Missing <deckDir>, --video or --out.');
  const cut = loadCut(deckDir);
  const info = await probe(opts.video);
  const duration = info.video?.duration ?? info.duration;
  const ffmpeg = findFfmpeg();
  const tmp = asciiTemp();
  const spec = buildGraph({ cut, deckDir, opts, duration });
  const premix = await renderPremix(ffmpeg, tmp, spec);
  const master = opts['no-loudnorm'] ? premix : await normalize(ffmpeg, tmp, premix);
  await mux(ffmpeg, resolve(opts.video), master, resolve(opts.out), duration);
  const lm = await measureLoudness(resolve(opts.out), TARGET);
  console.log(`narration lines placed: ${(cut.narration || []).length}`);
  console.log(`sfx: ${opts.sfx ? 'yes' : 'no'} | music: ${opts.music ? 'yes' : 'no'} | ambience beds: ${(cut.ambience || []).length}`);
  console.log(`loudness: ${lm.I.toFixed(1)} LUFS, true peak ${lm.TP.toFixed(1)} dBTP`);
  console.log(`output: ${resolve(opts.out)} (${(statSync(opts.out).size / 1048576).toFixed(2)} MB)`);
}

main().catch((e) => { console.error(`mix failed: ${e.message}`); process.exit(1); });
