#!/usr/bin/env node
// Builds the Hebrew Wrapped page. Passes --name/--year/--chat through to the upstream engine.
// Uses the merged claude.ai export automatically when merge-export.mjs already ran.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { APP, ROOT, EXPORT_DIR, say, fail } from './paths.mjs';

const engine = path.join(APP, 'scripts', 'wrapped.mjs');
if (!fs.existsSync(path.join(APP, 'assets', 'template.he.html'))) fail('המנוע לא מותקן עדיין. הרץ קודם: node setup.mjs');

const args = process.argv.slice(2);
const merged = path.join(EXPORT_DIR, 'conversations.json');
if (!args.includes('--chat') && !args.includes('--no-chat') && fs.existsSync(merged)) {
  args.push('--chat', merged);
  say('משתמש בייצוא השיחות מ-claude.ai שאוחד קודם.');
}
const clean = args.filter(a => a !== '--no-chat');
const run = spawnSync(process.execPath, [engine, '--lang', 'he', '--no-open', '--out', ROOT, ...clean], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
if (run.status !== 0) fail('הבנייה נכשלה. הפלט למעלה מסביר למה.');
const page = run.stdout.trim().split(/\r?\n/).pop();
say(`PAGE=${page}`);
