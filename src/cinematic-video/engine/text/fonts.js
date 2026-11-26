// Fonts are inlined into the bundle as data URLs (no network) and registered through the FontFace API,
// because canvas text does not trigger lazy font loading by itself.

import FONT_FILES from 'cdeck:fonts';

const FALLBACK = '"Segoe UI", "Arial Hebrew", Arial, sans-serif';

// Style keys used by scenes: ctx.text('...', { font: 'display' }).
export const FONT_STYLES = {
  display: { family: 'Heebo', weight: 300 },
  displayBold: { family: 'Heebo', weight: 800 },
  text: { family: 'Heebo', weight: 400 },
  textMed: { family: 'Heebo', weight: 500 },
  serif: { family: 'Frank Ruhl Libre', weight: 500 },
  mono: { family: 'JetBrains Mono', weight: 500 },
  // Deliberately generic system face, for the "ordinary software" look.
  ui: { family: 'Segoe UI', weight: 400, system: true },
  uiBold: { family: 'Segoe UI', weight: 600, system: true },
};

export function cssFont(styleKey, px) {
  const style = FONT_STYLES[styleKey] ?? FONT_STYLES.text;
  return `${style.weight} ${px}px "${style.family}", ${FALLBACK}`;
}

// Resolves when every inlined face is usable by canvas. A face that fails to decode is reported and
// skipped, so the deck still opens with the fallback face.
export async function loadFonts() {
  const failures = [];
  const jobs = FONT_FILES.map(async (file) => {
    const face = new FontFace(file.family, `url(${file.data})`, {
      weight: String(file.weight), style: file.style, unicodeRange: file.range,
    });
    try {
      document.fonts.add(await face.load());
    } catch (error) {
      failures.push(`${file.family} ${file.weight}: ${error.message}`);
    }
  });
  await Promise.all(jobs);
  return failures;
}
