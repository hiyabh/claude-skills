// Build a deck project into one self-contained HTML file (three.js, engine, scenes and fonts inlined).
//
//   node <skill>/scripts/build.mjs <deckDir> [--dev] [--watch]
//
// Output: <deckDir>/dist/deck.html (open offline, present from it) and dist/deck.fragment.html
// (same page without the document skeleton, for publishing as an Artifact).

import { build, context } from 'esbuild';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BYTES = 14 * 1024 * 1024; // Artifact pages are limited to 16 MB; leave headroom
const FONT_MODULE = 'cdeck:fonts';
const VENDOR_DIR = 'vendor/cdeck';

// Unicode ranges of the @fontsource subsets, so each inlined file only answers for its own script.
const SUBSET_RANGES = {
  hebrew: 'U+0307-0308, U+0590-05FF, U+200C-2010, U+20AA, U+25CC, U+FB1D-FB4F',
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2212',
};

const BASE_CSS = [
  'html,body{height:100%}',
  'body{margin:0;overflow:hidden;background:#000}',
  '#stage{position:fixed;inset:0;width:100%;height:100%;display:block;outline:none;touch-action:none}',
  '#ui{position:fixed;inset:0;pointer-events:none}',
  '#ui>*{pointer-events:auto}',
].join('');

const exists = (file) => access(file).then(() => true, () => false);
const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

async function readConfig(deckDir) {
  const file = path.join(deckDir, 'deck.config.json');
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${error.message}. Create it from the skill template (title, fonts).`);
  }
}

async function fontEntries(config) {
  const entries = [];
  for (const font of config.fonts ?? []) {
    for (const weight of font.weights) {
      for (const subset of font.subsets) {
        const file = path.join(SKILL_ROOT, 'node_modules', '@fontsource', font.package, 'files',
          `${font.package}-${subset}-${weight}-normal.woff2`);
        if (!(await exists(file))) {
          throw new Error(`Font file missing: ${file}. Run "npm install" in ${SKILL_ROOT} or fix deck.config.json fonts.`);
        }
        const data = `data:font/woff2;base64,${(await readFile(file)).toString('base64')}`;
        entries.push({ family: font.family, weight, style: 'normal', range: SUBSET_RANGES[subset], data });
      }
    }
  }
  return entries;
}

const fontsPlugin = (config) => ({
  name: 'cdeck-fonts',
  setup(api) {
    api.onResolve({ filter: /^cdeck:fonts$/ }, () => ({ path: FONT_MODULE, namespace: 'cdeck' }));
    api.onLoad({ filter: /.*/, namespace: 'cdeck' }, async () => ({
      contents: `export default ${JSON.stringify(await fontEntries(config))};`, loader: 'js',
    }));
  },
});

async function engineRoot(deckDir) {
  const vendored = path.join(deckDir, VENDOR_DIR);
  return (await exists(path.join(vendored, 'engine', 'index.js'))) ? vendored : SKILL_ROOT;
}

async function bundleOptions(deckDir, config, dev) {
  const root = await engineRoot(deckDir);
  return {
    entryPoints: [path.join(deckDir, 'deck.js')],
    bundle: true, format: 'iife', write: false, minify: !dev, target: 'es2022',
    sourcemap: dev ? 'inline' : false, legalComments: 'none', logLevel: 'warning',
    alias: { '@cdeck': path.join(root, 'engine'), '@cdeck-kit': path.join(root, 'kit') },
    nodePaths: [path.join(SKILL_ROOT, 'node_modules')],
    loader: { '.glsl': 'text', '.css': 'text' },
    plugins: [fontsPlugin(config)],
  };
}

function assemble(config, script) {
  const title = escapeHtml(config.title ?? 'Deck');
  const head = `<title>${title}</title>\n<style>${BASE_CSS}</style>\n`;
  const body = `<canvas id="stage" tabindex="0" aria-label="${title}"></canvas>\n<div id="ui"></div>\n`
    + `<script>${script.replace(/<\/script/g, '<\\/script')}</script>\n`;
  const lang = config.lang ?? 'he';
  const dir = config.dir ?? 'rtl';
  const full = `<!doctype html>\n<html lang="${lang}" dir="${dir}">\n<head>\n<meta charset="utf-8">\n`
    + '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    + `${head}</head>\n<body>\n${body}</body>\n</html>\n`;
  return { full, fragment: head + body };
}

async function emit(deckDir, config, result) {
  const { full, fragment } = assemble(config, result.outputFiles[0].text);
  const bytes = Buffer.byteLength(full);
  if (bytes > MAX_BYTES) {
    throw new Error(`Deck is ${(bytes / 1048576).toFixed(1)} MB, above the ${MAX_BYTES / 1048576} MB limit. Remove fonts or assets.`);
  }
  const dist = path.join(deckDir, 'dist');
  await mkdir(dist, { recursive: true });
  await writeFile(path.join(dist, 'deck.html'), full);
  await writeFile(path.join(dist, 'deck.fragment.html'), fragment);
  process.stdout.write(`built ${path.join(dist, 'deck.html')}  ${(bytes / 1024).toFixed(0)} KB\n`);
}

async function main() {
  const args = process.argv.slice(2);
  const deckDir = path.resolve(args.find((arg) => !arg.startsWith('--')) ?? '.');
  const dev = args.includes('--dev') || args.includes('--watch');
  const config = await readConfig(deckDir);
  const options = await bundleOptions(deckDir, config, dev);
  if (!args.includes('--watch')) {
    await emit(deckDir, config, await build(options));
    return;
  }
  const emitPlugin = { name: 'cdeck-emit', setup: (api) => api.onEnd((result) => (result.errors.length ? null : emit(deckDir, config, result))) };
  const watcher = await context({ ...options, plugins: [...options.plugins, emitPlugin] });
  await watcher.watch();
  process.stdout.write('watching for changes (Ctrl+C to stop)\n');
}

main().catch((error) => {
  process.stderr.write(`build failed: ${error.message}\n`);
  process.exit(1);
});
