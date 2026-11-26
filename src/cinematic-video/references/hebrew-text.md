# Hebrew text in the canvas

Text is drawn by the browser into a canvas atlas and animated as GPU quads. The engine handles direction
at word level, which covers presentation headlines. Know its limits when writing copy.

## What works (verified by screenshot)

- Right-to-left lines, right-aligned by default (`dir: 'rtl'`, `align: 'right'`).
- Latin words and numbers inside Hebrew: "Claude Code עובד על המחשב שלכם 2026". Consecutive Latin words
  stay in left-to-right order as one unit.
- Punctuation after a Latin word at the end of a sentence, and brackets around numbers: "(מאי 2026)."
- A Hebrew prefix joined to a Latin word with a hyphen: "ב-Claude Code".
- Niqqud: marks stay attached to their letters ("שָׁלוֹם").
- Manual line breaks with `\n`; automatic wrapping with `maxWidth`.
- Per-word and per-letter animation, typing with a caret, per-line reveal.

## Limits

- This is not the full Unicode bidi algorithm. A word that mixes Hebrew and Latin without a hyphen is
  drawn whole by the browser and animates as one piece.
- Quotes or brackets that open before a Latin word and close after a later Latin word may land on the
  wrong side. Rephrase, or keep the bracketed part Hebrew.
- One colour and one font per block. Use two blocks for a coloured word.
- Letters are slices of the word bitmap. `by: 'glyph'` motion with large offsets can show a hairline at
  slice edges in some fonts; `by: 'word'` never does.

## Fonts

Declared in `deck.config.json` and inlined from the `@fontsource` packages installed in the skill:

```json
{ "package": "heebo", "family": "Heebo", "weights": [300, 400, 500, 800], "subsets": ["hebrew", "latin"] }
```

Style keys for `ctx.text(..., { font })`: `display` (Heebo 300), `displayBold` (800), `text` (400),
`textMed` (500), `serif` (Frank Ruhl Libre 500, add the package to the config), `mono` (JetBrains Mono,
Latin only), `ui` / `uiBold` (system face, for deliberately ordinary screens).
To add a family: `npm install @fontsource/<name>` in the skill folder, add it to the config, and add a
style key in `engine/text/fonts.js`. All fonts must carry an open licence (OFL).

## Copy rules

- Headlines: at most eight words, broken by hand into balanced lines.
- No em dash or en dash; use a comma or a full stop.
- Write numbers as digits with their unit; give the source in a small line.
- Hebrew wording follows the user's natural-writing rules (no staccato pairs, no rhetorical question and
  answer). Speaker notes are spoken language, one idea per beat.
- Any verse or quotation from Jewish sources is verified against Sefaria before it goes on screen.

## Checking

After any text change, run the QA script and read the sheet. Look for: reversed word order around Latin
words, punctuation on the wrong side, cut marks under letters, a headline covered by the subject.
