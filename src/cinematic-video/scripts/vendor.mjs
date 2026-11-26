#!/usr/bin/env node
// Freeze the engine and kit into a deck project, so the deck keeps building the same after the skill changes.
//
//   node scripts/vendor.mjs <deckDir>
//
// Copies engine/ and kit/ (without *.test.js) to <deckDir>/vendor/cdeck, writes vendor/cdeck/VERSION and
// updates "engine" in deck.config.json. build.mjs prefers vendor/cdeck when it exists.

import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR_DIR = path.join('vendor', 'cdeck');
const COPIED = ['engine', 'kit'];
const TEST_FILE = /\.test\.js$/;
const USAGE = 'Usage: node scripts/vendor.mjs <deckDir>';

async function countFiles(dir) {
  let count = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    count += entry.isDirectory() ? await countFiles(path.join(dir, entry.name)) : 1;
  }
  return count;
}

async function readVersion() {
  return (await readFile(path.join(SKILL_ROOT, 'VERSION'), 'utf8')).trim();
}

async function updateConfig(deckDir, version) {
  const file = path.join(deckDir, 'deck.config.json');
  const config = JSON.parse(await readFile(file, 'utf8').catch(() => {
    throw new Error(`Cannot read ${file}. Is ${deckDir} a deck project (made by new-deck.mjs)?`);
  }));
  config.engine = version;
  await writeFile(file, `${JSON.stringify(config, null, 2)}\n`);
}

async function main() {
  const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!arg) throw new Error(`Missing deck folder. ${USAGE}`);
  const deckDir = path.resolve(arg);
  const target = path.join(deckDir, VENDOR_DIR);
  const version = await readVersion();
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  for (const name of COPIED) {
    await cp(path.join(SKILL_ROOT, name), path.join(target, name), { recursive: true, filter: (src) => !TEST_FILE.test(src) });
  }
  await writeFile(path.join(target, 'VERSION'), `${version}\n`);
  await updateConfig(deckDir, version);
  const files = (await countFiles(target)) - 1; // the VERSION file is not engine code
  process.stdout.write(`vendored engine ${version}: ${files} files into ${target}\n`);
}

main().catch((error) => {
  process.stderr.write(`vendor failed: ${error.message}\n`);
  process.exit(1);
});
