// Shared locations. Everything the skill creates lives under ~/claude-wrapped (override: CLAUDE_WRAPPED_HOME).
import os from 'node:os';
import path from 'node:path';

export const UPSTREAM = 'nateherkai/claude-wrapped';
export const UPSTREAM_SHA = '83ac1a55bb032adff4013f70aed72f4f346928f4';
export const SKILL_VERSION = '1.0.0';

export const ROOT = path.resolve(process.env.CLAUDE_WRAPPED_HOME || path.join(os.homedir(), 'claude-wrapped'));
export const ENGINE = path.join(ROOT, '.engine');
export const APP = path.join(ENGINE, 'app');
export const EXPORT_DIR = path.join(ROOT, '.export');
export const OUT_PORTRAIT = path.join(ROOT, 'תמונות 9-16');
export const OUT_SQUARE = path.join(ROOT, 'תמונות 1-1');
export const CLAUDE_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

export const say = (...lines) => process.stdout.write(lines.join('\n') + '\n');
export const fail = (msg, code = 1) => { process.stderr.write(msg + '\n'); process.exit(code); };
