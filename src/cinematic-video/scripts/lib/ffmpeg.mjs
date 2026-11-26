// Shared ffmpeg/ffprobe helpers: binary discovery, spawn without a shell, probing.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const STDERR_TAIL_LINES = 20;
const WINGET_PREFIX = 'Gyan.FFmpeg';
const MS_PER_SEC = 1000;

function onPath(name) {
  const r = spawnSync(name, ['-version'], { stdio: 'ignore' });
  return !r.error && r.status === 0;
}

function findWinget(exe) {
  const base = process.env.LOCALAPPDATA;
  if (!base) return null;
  const pkgs = join(base, 'Microsoft', 'WinGet', 'Packages');
  if (!existsSync(pkgs)) return null;
  for (const pkg of readdirSync(pkgs).filter((d) => d.startsWith(WINGET_PREFIX))) {
    const found = walkForBin(join(pkgs, pkg), exe, 4);
    if (found) return found;
  }
  return null;
}

function walkForBin(dir, exe, depth) {
  if (depth < 0) return null;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isFile() && e.name.toLowerCase() === exe) return p;
    if (e.isDirectory()) {
      const r = walkForBin(p, exe, depth - 1);
      if (r) return r;
    }
  }
  return null;
}

function findBin(name) {
  if (onPath(name)) return name;
  const found = findWinget(`${name}.exe`);
  if (found) return found;
  throw new Error(`${name} not found on PATH or in WinGet packages. Install: winget install Gyan.FFmpeg`);
}

export const findFfmpeg = () => findBin('ffmpeg');
export const findFfprobe = () => findBin('ffprobe');

/** Run a binary without a shell. Resolves { stdout, stderr }; rejects with stderr tail. */
export function run(bin, args, { input } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { shell: false, windowsHide: true });
    let stdout = Buffer.alloc(0);
    let stderr = '';
    p.stdout.on('data', (d) => { stdout = Buffer.concat([stdout, d]); });
    p.stderr.on('data', (d) => { stderr += d.toString(); });
    p.on('error', (e) => reject(new Error(`Cannot start ${bin}: ${e.message}`)));
    p.on('close', (code) => {
      if (code === 0) return resolve({ stdout, stderr });
      const tail = stderr.split(/\r?\n/).filter(Boolean).slice(-STDERR_TAIL_LINES).join('\n');
      reject(new Error(`${bin} exited with code ${code}:\n${tail}`));
    });
    if (input !== undefined) p.stdin.end(input); else p.stdin.end();
  });
}

function parseRate(r) {
  const [n, d] = String(r || '0/1').split('/').map(Number);
  return d ? n / d : 0;
}

/** probe(file) -> { duration, video, audio } (video/audio are null when absent). */
export async function probe(file) {
  const args = ['-v', 'error', '-count_frames', '-show_format', '-show_streams', '-of', 'json', file];
  const { stdout } = await run(findFfprobe(), args);
  const j = JSON.parse(stdout.toString('utf8'));
  const v = j.streams.find((s) => s.codec_type === 'video');
  const a = j.streams.find((s) => s.codec_type === 'audio');
  return {
    duration: Number(j.format.duration),
    size: Number(j.format.size),
    video: v && {
      width: v.width, height: v.height, fps: parseRate(v.avg_frame_rate),
      frames: Number(v.nb_read_frames ?? v.nb_frames), duration: Number(v.duration ?? j.format.duration),
    },
    audio: a && {
      sampleRate: Number(a.sample_rate), channels: a.channels, duration: Number(a.duration ?? j.format.duration),
    },
  };
}

/** ASCII-only temp folder (filter files, scratch audio). */
export function asciiTemp(prefix = 'cdeck-') {
  return mkdtempSync(join(tmpdir(), prefix));
}

export const secToMs = (s) => Math.round(s * MS_PER_SEC);

/** Measure integrated loudness / true peak with the loudnorm analysis pass. */
export async function measureLoudness(file, target = {}) {
  const { I = -14, TP = -1.5, LRA = 9 } = target;
  const af = `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:print_format=json`;
  const { stderr } = await run(findFfmpeg(), ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', af, '-f', 'null', '-']);
  const m = stderr.match(/\{[^{}]*"input_i"[^{}]*\}/);
  if (!m) throw new Error(`loudnorm produced no measurement for ${file} (does it have an audio stream?)`);
  const j = JSON.parse(m[0]);
  return {
    I: Number(j.input_i), TP: Number(j.input_tp), LRA: Number(j.input_lra),
    thresh: Number(j.input_thresh), offset: Number(j.target_offset), raw: j,
  };
}
