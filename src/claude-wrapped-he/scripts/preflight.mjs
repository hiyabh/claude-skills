#!/usr/bin/env node
// Checks what the user has before building, and reports in Hebrew. Never changes anything.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CLAUDE_DIR, ENGINE, say } from './paths.mjs';

const ok = (good, text) => say(`${good ? '✓' : '✗'} ${text}`);

function countSessions(dir) {
  let n = 0;
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) walk(path.join(d, e.name)); else if (e.name.endsWith('.jsonl')) n++; } };
  try { walk(dir); } catch {}
  return n;
}

function browserFound() {
  const candidates = process.platform === 'win32'
    ? ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].flatMap(v => process.env[v] ? [
        path.join(process.env[v], 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(process.env[v], 'Microsoft', 'Edge', 'Application', 'msedge.exe')] : [])
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app', '/Applications/Microsoft Edge.app']
      : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/opt/google/chrome/chrome', '/usr/bin/microsoft-edge'];
  return candidates.some(p => fs.existsSync(p));
}

function exportFiles() {
  const dl = path.join(os.homedir(), 'Downloads');
  try { return fs.readdirSync(dl).filter(f => /^(conversations-\d+|projects-\d+|data-.*)\.zip$|^manifest-.*\.json$/i.test(f)).map(f => path.join(dl, f)); }
  catch { return []; }
}

function retentionDays() {
  try { return JSON.parse(fs.readFileSync(path.join(CLAUDE_DIR, 'settings.json'), 'utf8')).cleanupPeriodDays ?? 30; }
  catch { return 30; }
}

const node = Number(process.versions.node.split('.')[0]);
ok(node >= 18, `Node ${process.versions.node}${node >= 18 ? '' : ' - צריך 18 ומעלה, מ-https://nodejs.org'}`);
const sessions = countSessions(path.join(CLAUDE_DIR, 'projects'));
ok(sessions > 0, sessions ? `היסטוריית Claude Code: ${sessions} קובצי סשן` : 'לא נמצאה היסטוריית Claude Code במחשב הזה');
ok(browserFound(), browserFound() ? 'נמצא Chrome או Edge (לצילום התמונות)' : 'לא נמצא Chrome או Edge - הדף ייבנה, אבל התמונות לא');
ok(fs.existsSync(path.join(ENGINE, 'installed.json')), fs.existsSync(path.join(ENGINE, 'installed.json')) ? 'המנוע מותקן' : 'המנוע עוד לא מותקן (setup.mjs יתקין אותו)');
const days = retentionDays();
say(`• Claude Code שומר סשנים ${days} יום${days <= 30 ? ' - לכן הסיכום יכסה בעיקר את החודש האחרון' : ''}.`);
const files = exportFiles();
say(files.length ? `• נמצאו קבצים של ייצוא claude.ai בהורדות:\n${files.map(f => '  ' + f).join('\n')}` : '• לא נמצא ייצוא של claude.ai בהורדות (לא חובה).');
