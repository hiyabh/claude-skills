---
name: claude-wrapped-he
description: >-
  שם בעברית - סיכום השנה שלי עם Claude. Builds a Hebrew, right-to-left "Spotify Wrapped" style story of the
  user's own year with Claude, from the Claude Code history on this computer plus an optional claude.ai data
  export: hours, active days, top model, projects, skills, genres, the receipts, API-price value and a Claude
  personality, with music and a share card. Then exports every slide as PNG images, 1080x1920 (9:16) and
  1080x1080 (1:1). Runs locally, nothing is uploaded.
  TRIGGER on Hebrew - "סיכום השנה שלי עם קלוד", "קלוד רטרו", "claude wrapped בעברית", "ספוטיפיי רטרו לקלוד",
  "סיכום שנתי של קלוד", "תעשה לי את הסיכום של השנה עם קלוד", "שקופיות של סיכום השנה".
  English - "claude wrapped", "/claude-wrapped-he", "my year with Claude in Hebrew".
---

# סיכום השנה עם Claude (Claude Wrapped בעברית)

A Hebrew layer over the open-source Claude Wrapped (MIT, nateherkai). `scripts/setup.mjs` downloads the upstream
engine at a pinned commit into `~/claude-wrapped/.engine` and patches it: full Hebrew translation, RTL layout,
Hebrew keywords for genres and receipts, and a mirrored share card. Talk to the user in Hebrew throughout.

All scripts are Node (18+). Resolve this skill's folder once and call scripts by absolute path:
`node "<SKILL>/scripts/<name>.mjs"`. Outputs go to `~/claude-wrapped/` (override with `CLAUDE_WRAPPED_HOME`).

## Flow

1. **Preflight.** `node preflight.mjs`. Show the user the result lines as they are.
   - Node missing or older than 18: tell them to install the LTS from nodejs.org, and stop.
   - No Claude Code history: the page still works from a claude.ai export alone (step 3).
2. **Install (first run only, needs internet).** `node setup.mjs`. It is idempotent. If it stops with a message
   that the upstream code changed, relay the message; do not patch around it.
3. **claude.ai chats (optional, ask once).** Claude Code history covers only this computer, and by default only
   the last 30 days. Chats from the Claude app live on claude.ai. Ask whether they want them included. If yes,
   give these steps in Hebrew:
   - claude.ai or Claude Desktop (not the phone app) → Settings → Privacy → Export data.
   - An email arrives with a download link (valid 24 hours). New exports come as a `manifest-*.json` with
     several one-time links. Only `conversations-*.zip` (all parts) and `projects-*.zip` are needed.
     Open each link once, in the browser where they are signed in to claude.ai, and let it finish downloading.
   - Then run `node merge-export.mjs <file or folder> [...]` on the downloaded files (preflight lists what it
     found in Downloads). It writes a merged copy to `~/claude-wrapped/.export/`.
   - These files hold all their private chats. Never upload, print or quote them.
4. **Name.** Ask how their first name should appear (Hebrew is fine). Default: their git user name.
5. **Build.** `node build.mjs --name "<name>"` (also `--year 2025`, `--no-chat`). It picks up the merged export
   automatically. Scanning takes about a minute for tens of GB. It prints `PAGE=<path>`.
6. **Images.** `node export-images.mjs` (about 4 minutes; run it in the background if possible). It uses the
   installed Chrome or Edge, headless, and writes `~/claude-wrapped/תמונות 9-16/` and `~/claude-wrapped/תמונות 1-1/`,
   one PNG per slide plus the share card, named `NN - <slide>.png`. `--safe` skips the four slides that show
   private text (first prompt, project names, longest chat title, longest session's project). `--only 9:16` or
   `--only 1:1` exports one format.
7. **Deliver.** Open the page for them. Read `~/claude-wrapped/claude-wrapped-<year>.json` and give a short teaser
   (hours, top model, "your personality waits at the end") without spoiling the rest. Give the full paths of the
   page and both image folders. Then say, in one or two lines each:
   - The share card is safe to post: no prompts, project names or chat titles. The full slides are not; suggest
     `--safe` for public posting.
   - The dollar value is list-price API cost, not what a subscriber paid.
   - If `coverage.partial` is true: Claude Code deletes sessions after 30 days. `"cleanupPeriodDays": 400` in
     `~/.claude/settings.json` keeps a full year next time, but heavy users can reach tens of GB a month. Let
     them decide; never change the setting yourself.

## Notes

- Slides with no data are skipped, so the count varies (about 20 to 24).
- The page plays music and animates; the images capture each slide after its animation settles.
- Personality, genres and receipts are scored by the upstream rules, plus Hebrew keywords
  (`scripts/he/common-patch.mjs`). Short prompts with no keyword land in "כל השאר".
- Editing the Hebrew: texts live in `scripts/he/template-patch.mjs` (page) and `scripts/he/he.mjs` (personalities,
  genres, clock). After a change, delete `~/claude-wrapped/.engine/installed.json` and run `setup.mjs` again.
- Credits and license: `NOTICE.md`.
