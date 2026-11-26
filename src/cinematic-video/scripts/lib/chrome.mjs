// Chromium launcher for the QA and film scripts.
//
// GPU findings (probed on Windows 11, headless Chromium 156):
// - `--headless=new` plus `--use-angle=d3d11 --enable-gpu-rasterization --ignore-gpu-blocklist`
//   gives a hardware WebGL2 renderer:
//   "ANGLE (Intel, Intel(R) Arc(TM) 140T GPU (16GB) (0x00007D51) Direct3D11 vs_5_0 ps_5_0, D3D11)".
// - Playwright's full chrome.exe (chromium-NNNN\chrome-win64) already picks the same D3D11 GPU with
//   no GPU flags at all, so the d3d11 flags are belt and braces rather than a requirement.
// - `--use-angle=swiftshader --enable-unsafe-swiftshader` gives the software fallback:
//   "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) ...), SwiftShader driver)".
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const BROWSER_DIR_PATTERN = /^chromium-(\d+)$/;
const WIN_DIR_PATTERN = /^chrome-win(64)?$/;
const FALLBACK_CHANNEL = 'msedge';
const GPU_FLAGS = {
  d3d11: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
  swiftshader: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
};
const BASE_ARGS = ['--headless=new', '--hide-scrollbars', '--mute-audio'];

export function findChromium() {
  const root = join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (!existsSync(root)) return null;
  const builds = readdirSync(root)
    .map((name) => ({ name, m: BROWSER_DIR_PATTERN.exec(name) }))
    .filter((e) => e.m)
    .sort((a, b) => Number(b.m[1]) - Number(a.m[1]));
  for (const { name } of builds) {
    const winDir = readdirSync(join(root, name)).find((d) => WIN_DIR_PATTERN.test(d));
    const exe = winDir && join(root, name, winDir, 'chrome.exe');
    if (exe && existsSync(exe)) return exe;
  }
  return null;
}

export async function launch(gpu) {
  const flags = GPU_FLAGS[gpu];
  if (!flags) throw new Error(`Unknown GPU mode "${gpu}". Use d3d11, swiftshader or auto.`);
  const opts = { headless: true, args: [...BASE_ARGS, ...flags] };
  const exe = findChromium();
  if (exe) return chromium.launch({ ...opts, executablePath: exe });
  console.warn(`No ms-playwright Chromium found; falling back to channel "${FALLBACK_CHANNEL}".`);
  return chromium.launch({ ...opts, channel: FALLBACK_CHANNEL });
}

/** Returns the unmasked WebGL2 renderer string, or null when WebGL2 is unavailable. */
export async function probeRenderer(browser) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return null;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
  } finally {
    await page.close();
  }
}

/** Launches a browser for the requested GPU mode. Returns { browser, renderer, mode }. */
export async function launchWithGpu(gpu) {
  const order = gpu === 'auto' ? ['d3d11', 'swiftshader'] : [gpu];
  for (const mode of order) {
    const browser = await launch(mode);
    const renderer = await probeRenderer(browser);
    if (renderer) return { browser, renderer, mode };
    await browser.close();
  }
  throw new Error(`WebGL2 is unavailable with GPU mode(s) ${order.join(', ')}. Update the GPU driver or rerun with --gpu swiftshader.`);
}
