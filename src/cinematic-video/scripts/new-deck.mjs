#!/usr/bin/env node
// Create a new video project from the skill template.
//
//   node scripts/new-deck.mjs <targetDir> [--title "..."]
//
// Refuses a non-empty target and any target path with non-ASCII characters (headless rendering
// breaks on Hebrew paths).

import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE_DIR = path.join(SKILL_ROOT, 'template');
const NON_ASCII = /[^\x00-\x7F]/;
const EXTRA_DIRS = ['docs/memory', 'qa', 'video/music', 'video/ambience'];
const USAGE = 'Usage: node scripts/new-deck.mjs <targetDir> [--title "..."]';

function parseArgs(argv) {
  const opts = { target: null, title: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--title') opts.title = argv[++i];
    else if (argv[i].startsWith('--')) throw new Error(`Unknown option ${argv[i]}. ${USAGE}`);
    else opts.target = argv[i];
  }
  if (!opts.target) throw new Error(`Missing target folder. ${USAGE}`);
  if (opts.title !== null && !opts.title.trim()) throw new Error(`--title needs a non-empty value. ${USAGE}`);
  return opts;
}

function assertAsciiPath(target) {
  if (!NON_ASCII.test(target)) return;
  throw new Error(
    `The target path contains non-ASCII characters: ${target}\n`
    + 'Headless rendering (build, QA, screenshots) breaks on Hebrew paths. '
    + 'Use an ASCII folder, for example C:\\projects\\<name>.',
  );
}

async function assertEmpty(target) {
  const entries = await readdir(target).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  if (entries.length) {
    throw new Error(`Folder ${target} already exists and is not empty. Pick a new folder, or empty it first.`);
  }
}

async function setTitle(target, title) {
  const file = path.join(target, 'deck.config.json');
  const config = JSON.parse(await readFile(file, 'utf8'));
  config.title = title;
  await writeFile(file, `${JSON.stringify(config, null, 2)}\n`);
}

function printNext(target) {
  const build = path.join(SKILL_ROOT, 'scripts', 'build.mjs');
  const qa = path.join(SKILL_ROOT, 'scripts', 'qa.mjs');
  const html = path.join(target, 'dist', 'deck.html');
  process.stdout.write([
    `Created ${target}`,
    'Next: fill in story.md, script.he.js and video/narration.he.json, then build and look:',
    `  node ${build} ${target}`,
    `  node ${qa} ${html}`,
    `  node ${path.join(SKILL_ROOT, 'scripts', 'make-cut.mjs')} ${target}`,
    `  node ${path.join(SKILL_ROOT, 'scripts', 'film.mjs')} ${target} --draft`,
    '',
  ].join('\n'));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const target = path.resolve(opts.target);
  assertAsciiPath(target);
  await assertEmpty(target);
  await mkdir(target, { recursive: true });
  await cp(TEMPLATE_DIR, target, { recursive: true });
  if (opts.title) await setTitle(target, opts.title.trim());
  for (const dir of EXTRA_DIRS) await mkdir(path.join(target, dir), { recursive: true });
  printNext(target);
}

main().catch((error) => {
  process.stderr.write(`new-deck failed: ${error.message}\n`);
  process.exit(1);
});
