// Minimal bidirectional text handling for presentation headlines. This is not the full Unicode
// bidi algorithm: it works at word level, which is enough for Hebrew sentences that contain Latin brand
// names and numbers. Each word is drawn whole by the browser, so shaping inside a word is always right.

const HEBREW = /[\u0590-\u05FF\uFB1D-\uFB4F]/;
const LATIN_OR_DIGIT = /[A-Za-z0-9]/;
// Brackets, quotes and sentence punctuation around a Latin word belong to the Hebrew flow.
const LEADING_MARKS = /^([(\["'“״]+)(.+)$/;
const TRAILING_MARKS = /^(.*?[A-Za-z0-9%])([.,!?:;…)\]"'”״]+)$/;

// A Hebrew prefix joined to a Latin word, as in "ב-Claude": the prefix stays in the Hebrew flow and
// the Latin part joins the Latin run that follows it.
const PREFIXED_LATIN = /^([\u0590-\u05FF]+[-\u05BE])([A-Za-z0-9].*)$/;

// A token is one drawable word.
//   dir       direction the browser draws it in
//   sliceable true when it is safe to cut the word bitmap into per-letter quads
//   glue      true when it attaches to the previous token with no space (split-off punctuation)
const token = (text, dir, sliceable, glue = false) => ({ text, dir, sliceable, glue });

function splitWordRtl(word) {
  const prefixed = PREFIXED_LATIN.exec(word);
  if (prefixed && !HEBREW.test(prefixed[2])) {
    const [latin, ...rest] = splitWordRtl(prefixed[2]);
    return [token(prefixed[1], 'rtl', false), { ...latin, glue: true }, ...rest];
  }
  const hasHebrew = HEBREW.test(word);
  const hasLatin = LATIN_OR_DIGIT.test(word);
  if (hasHebrew) return [token(word, 'rtl', !hasLatin)];
  if (!hasLatin) return [token(word, 'rtl', false)];
  // A Latin word or number: peel surrounding marks off so they sit on the correct, mirrored side.
  const out = [];
  let core = word;
  const lead = LEADING_MARKS.exec(core);
  if (lead) {
    out.push(token(lead[1], 'rtl', false));
    core = lead[2];
  }
  const trail = TRAILING_MARKS.exec(core);
  out.push(token(trail ? trail[1] : core, 'ltr', true, Boolean(lead)));
  if (trail) out.push(token(trail[2], 'rtl', false, true));
  return out;
}

function splitWordLtr(word) {
  return [HEBREW.test(word) ? token(word, 'rtl', !LATIN_OR_DIGIT.test(word)) : token(word, 'ltr', true)];
}

// One line of text -> tokens in reading (logical) order.
export function tokenize(line, base) {
  const split = base === 'rtl' ? splitWordRtl : splitWordLtr;
  return line.split(/\s+/).filter(Boolean).flatMap(split);
}

// Group tokens into runs that share a direction. In an RTL line, a run of Latin words keeps its own
// left-to-right order while the run as a whole takes its place in the right-to-left flow.
export function runs(tokens, base) {
  const out = [];
  for (const t of tokens) {
    const opposite = t.dir !== base;
    const last = out[out.length - 1];
    if (opposite && last && last.opposite) last.tokens.push(t);
    else out.push({ opposite, tokens: [t] });
  }
  return out;
}

const segmenter = new Intl.Segmenter('he', { granularity: 'grapheme' });

// Letters with their combining marks (niqqud) stay together.
export function clusters(text) {
  return Array.from(segmenter.segment(text), (part) => part.segment);
}
