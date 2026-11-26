#!/usr/bin/env node
// Static checks on a deck project. Exit code 1 when any problem is found.
//
//   node scripts/lint-deck.mjs <deckDir>
//
// Checks: file length, headline length, banned dashes and emoji in script.he.js, ASCII-only deck path,
// and a deck.config.json with a title.

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const MAX_LINES = 500;
const MAX_HEADLINE_WORDS = 8;
const SKIP_DIRS = new Set(['vendor', 'dist', 'node_modules']);
const NON_ASCII = /[^\x00-\x7F]/;
const BANNED = [
  ...['\u2014', '\u2013'].map((ch) => [ch, 'dash (use a plain hyphen "-")']),
  ...['\u271D', '\u2626', '\u26EA', '\u{1F384}', '\u{1F385}', '\u262A', '\u{1F54C}', '\u{1F549}', '\u2638', '\u262F', '\u{1F6D0}']
    .map((ch) => [ch, 'forbidden emoji (religious symbol, remove it)']),
];
const QUOTES = new Set(['"', "'", '`']);
const ESCAPES = { n: '\n', t: '\t' };
const HEADLINE_KEY = /([A-Za-z_$][\w$]*)\s*[:=]\s*/g;

async function listJs(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && !SKIP_DIRS.has(entry.name)) found.push(...await listJs(full));
    else if (entry.isFile() && entry.name.endsWith('.js')) found.push(full);
  }
  return found;
}

// Read one quoted string starting at text[i]; returns { value, end } or null. Escapes: \n, \t, \x.
function readString(text, i) {
  const quote = text[i];
  if (!QUOTES.has(quote)) return null;
  let value = '';
  for (let j = i + 1; j < text.length; j++) {
    if (text[j] === quote) return { value, end: j + 1 };
    if (text[j] === '\\') {
      j++;
      value += ESCAPES[text[j]] ?? text[j];
    } else {
      value += text[j];
    }
  }
  return null;
}

function skipSpace(text, i) {
  while (i < text.length && /[\s,]/.test(text[i])) i++;
  return i;
}

// Strings of an array literal starting at text[i] === '['. Stops at ']' or at the first non-string item.
function readStringArray(text, i) {
  const values = [];
  let at = skipSpace(text, i + 1);
  for (let item = readString(text, at); item; item = readString(text, at)) {
    values.push({ value: item.value, offset: at });
    at = skipSpace(text, item.end);
  }
  return values;
}

// Tolerant scan, not a JS parser. It finds `<name containing "headline">: 'text'` or `= [ 'a', 'b' ]` and
// ignores anything else (functions, template substitutions, concatenations, computed values).
function findHeadlines(text) {
  const found = [];
  for (const match of text.matchAll(HEADLINE_KEY)) {
    if (!/headline/i.test(match[1])) continue;
    const start = match.index + match[0].length;
    if (text[start] === '[') found.push(...readStringArray(text, start));
    else {
      const single = readString(text, start);
      if (single) found.push({ value: single.value, offset: start });
    }
  }
  return found;
}

const lineOf = (text, offset) => text.slice(0, offset).split('\n').length;
const countWords = (value) => value.split(/\s+/).filter(Boolean).length;

async function checkLengths(deckDir) {
  const problems = [];
  for (const file of await listJs(deckDir)) {
    const lines = (await readFile(file, 'utf8')).split('\n').length - 1;
    if (lines > MAX_LINES) {
      problems.push(`${file}: ${lines} lines, over the ${MAX_LINES} limit. Split it by responsibility into smaller modules.`);
    }
  }
  return problems;
}

async function checkScript(deckDir) {
  const file = path.join(deckDir, 'script.he.js');
  const text = await readFile(file, 'utf8').catch(() => null);
  if (text === null) return [`${file}: missing. Every deck keeps its copy and speaker notes in script.he.js.`];
  const problems = [];
  for (const [char, what] of BANNED) {
    for (let at = text.indexOf(char); at !== -1; at = text.indexOf(char, at + 1)) {
      problems.push(`${file}:${lineOf(text, at)}: ${what} "${char}". Replace or remove it.`);
    }
  }
  for (const { value, offset } of findHeadlines(text)) {
    const words = countWords(value);
    if (words > MAX_HEADLINE_WORDS) {
      problems.push(`${file}:${lineOf(text, offset)}: headline has ${words} words (max ${MAX_HEADLINE_WORDS}): "${value.replace(/\n/g, ' ')}". Shorten it; the speaker note carries the detail.`);
    }
  }
  return problems;
}

async function checkConfig(deckDir) {
  const file = path.join(deckDir, 'deck.config.json');
  try {
    const config = JSON.parse(await readFile(file, 'utf8'));
    return typeof config.title === 'string' && config.title.trim() ? [] : [`${file}: "title" is empty. Set the deck title.`];
  } catch (error) {
    return [`${file}: cannot read (${error.message}). Create it from the skill template.`];
  }
}

function checkPath(deckDir) {
  return NON_ASCII.test(deckDir)
    ? [`${deckDir}: the deck path has non-ASCII characters; headless rendering breaks. Move the deck to an ASCII path such as C:\\projects\\<name>.`]
    : [];
}

async function main() {
  const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!arg) throw new Error('Missing deck folder. Usage: node scripts/lint-deck.mjs <deckDir>');
  const deckDir = path.resolve(arg);
  const problems = [
    ...checkPath(deckDir),
    ...await checkConfig(deckDir),
    ...await checkLengths(deckDir),
    ...await checkScript(deckDir),
  ];
  problems.forEach((problem) => process.stdout.write(`PROBLEM ${problem}\n`));
  process.stdout.write(problems.length ? `RESULT: ${problems.length} problem(s)\n` : 'RESULT: OK\n');
  process.exit(problems.length ? 1 : 0);
}

main().catch((error) => {
  process.stderr.write(`lint-deck failed: ${error.message}\n`);
  process.exit(1);
});
