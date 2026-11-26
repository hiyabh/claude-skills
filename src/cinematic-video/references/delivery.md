# Delivery

## Before delivering

1. `node scripts/lint-deck.mjs <dir>` passes, and `qa.mjs` sheets of every scene were looked at.
2. Both aspect ratios rendered from the same build, mixed, and `verify-video.mjs` passes for each.
3. The contact sheet of each final MP4 was opened and looked at, and frame 0 was extracted from the MP4
   itself (that frame is the preview in messaging apps).
4. `node scripts/vendor.mjs <dir>` then rebuild: the project now carries its own copy of the engine in
   `vendor/cdeck`, so it keeps rendering after the skill changes. While `vendor/cdeck` exists the
   project builds from it: run `vendor.mjs` again after every engine change.

## Files

Copy the finals to the folder the user works in, under descriptive Hebrew names:

- `<שם> - סרטון (רוחבי).mp4` and `<שם> - סרטון (אנכי).mp4`: full quality, for upload.
- A lighter copy of each for messaging apps (see `film.md`), named with `(קל לווטסאפ)`.
- A credits file when a CC BY sound or track was used, and a line telling the user where the credit goes (the video description).

Keep absolute paths under 200 characters. Write the full absolute path of every file in the message.

## Hand-over message (Hebrew)

- Full absolute paths of the files, and what each one is for.
- What was verified: frames looked at in both aspect ratios, frame count, sync, loudness.
- What was not: how the voice, music and pacing feel. The user is the one who hears it.
- Where it falls short of what was asked, plainly (the look is stylised, not photoreal).
- Anything added beyond the approved script, so he can veto it.
- Ask what worked and what did not; write the answer to `lessons.md` here.

## After approval

Delete drafts and temporary files (`video/build/*draft*`, extracted frames, old takes). Keep the source,
`video/narration.he.json`, `video/timeline.json`, the music and ambience with their sources, and the
final MP4s.

## Project hygiene

The project is its own git repo: `.gitignore` covers `dist/`, `qa/out/`, `node_modules/` and
`video/build/`. Scan for secrets before the first push, then
`gh repo create <you>/<name> --private --source=. --push`. Update the project's own docs.

## The interactive file

`dist/deck.html` still opens in a browser and can be stepped with the keyboard. It is the workbench, not
a deliverable. Hand it over only when the user asks for an interactive version.
