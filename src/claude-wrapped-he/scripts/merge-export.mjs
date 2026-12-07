#!/usr/bin/env node
// Merges a claude.ai data export into one conversations.json (+ projects.json) the engine can read.
// Accepts the new split export (conversations-000.zip, conversations-001.zip, projects-000.zip ...),
// the older single data-*.zip, a folder holding any of these, or a loose conversations.json.
// Usage: node merge-export.mjs <file-or-folder> [more ...]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { EXPORT_DIR, say, fail } from './paths.mjs';

const EOCD = 0x06054b50, CENTRAL = 0x02014b50;

// Minimal zip reader: returns [name, () => Buffer] for every entry.
function zipEntries(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== EOCD) e--;
  if (e < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(e + 10);
  let off = buf.readUInt32LE(e + 16);
  const out = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(off) !== CENTRAL) throw new Error('damaged zip directory');
    const method = buf.readUInt16LE(off + 10), size = buf.readUInt32LE(off + 20);
    const nlen = buf.readUInt16LE(off + 28), xlen = buf.readUInt16LE(off + 30), clen = buf.readUInt16LE(off + 32);
    const local = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nlen);
    out.push([name, () => {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      return method === 0 ? data : zlib.inflateRawSync(data);
    }]);
    off += 46 + nlen + xlen + clen;
  }
  return out;
}

const asList = v => (Array.isArray(v) ? v : Array.isArray(v?.conversations) ? v.conversations : v ? [v] : []);

function collect(inputs) {
  const files = [];
  for (const p of inputs) {
    if (!fs.existsSync(p)) fail(`לא מצאתי את ${p}`);
    if (fs.statSync(p).isDirectory()) {
      for (const f of fs.readdirSync(p)) if (/\.(zip|json)$/i.test(f) && !/^manifest/i.test(f)) files.push(path.join(p, f));
    } else files.push(p);
  }
  return files;
}

function main() {
  const inputs = process.argv.slice(2);
  if (!inputs.length) fail('שימוש: node merge-export.mjs <קובץ או תיקייה של הייצוא>');
  const convs = new Map(), projects = new Map();
  const addConv = list => asList(list).forEach(c => convs.set(c.uuid || `${convs.size}`, c));
  const addProj = list => asList(list).forEach(p => projects.set(p.uuid || `${projects.size}`, p));
  for (const file of collect(inputs)) {
    const name = path.basename(file);
    if (/\.json$/i.test(file)) {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      /^projects/i.test(name) ? addProj(data) : /^conversations/i.test(name) ? addConv(data) : null;
      continue;
    }
    let entries;
    try { entries = zipEntries(fs.readFileSync(file)); } catch (e) { say(`דילגתי על ${name}: ${e.message}`); continue; }
    for (const [entry, read] of entries) {
      if (/(^|\/)conversations\.json$/.test(entry)) addConv(JSON.parse(read().toString('utf8')));
      else if (/(^|\/)projects\.json$/.test(entry) || /^projects\/[^/]+\.json$/.test(entry)) addProj(JSON.parse(read().toString('utf8')));
    }
  }
  if (!convs.size) fail('לא נמצאו שיחות בקבצים. צריך את קובצי conversations-*.zip (או data-*.zip) מהייצוא של claude.ai.');
  fs.mkdirSync(EXPORT_DIR, { recursive: true });
  const target = path.join(EXPORT_DIR, 'conversations.json');
  const fd = fs.openSync(target, 'w');
  fs.writeSync(fd, '[');
  let first = true;
  for (const c of convs.values()) { fs.writeSync(fd, (first ? '' : ',') + JSON.stringify(c)); first = false; }
  fs.writeSync(fd, ']');
  fs.closeSync(fd);
  fs.writeFileSync(path.join(EXPORT_DIR, 'projects.json'), JSON.stringify([...projects.values()]));
  say(`אוחדו ${convs.size} שיחות ו-${projects.size} פרויקטים.`, `CHAT_EXPORT=${target}`);
}

main();
